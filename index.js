// dsh-inspiration-wall — Host plugin.
//
// Owns the tiny HTTP API used by the browser-side wall:
//   GET  /api/inspiration-wall/bootstrap  -> { wall, models, storage }
//   PUT  /api/inspiration-wall/state       -> { wall } (optimistic revision check)
//   POST /api/inspiration-wall/optimize    -> { kind: 'ask', questions } | { kind: 'prompt', text }
//
// All wall data lives in a single JSON file under the DSH home directory. The
// prompt refinement calls go through DSH's own LLM runtime, so the wall uses
// whatever providers / models the user already configured. Nothing is uploaded
// anywhere else.
import { readFile, writeFile, rename, mkdir, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

export const name = 'dsh-inspiration-wall';
export const inject = ['webServer'];

const API_PREFIX = '/api/inspiration-wall';
const MAX_BODY_BYTES = 12 * 1024 * 1024;
const MAX_JSON_FILE = 6 * 1024 * 1024;
const MAX_NOTES = 5000;
const MAX_NOTE_TEXT = 40000;
const MAX_PROMPT_TEXT = 60000;
const MAX_VERSIONS = 200;
const MAX_TAGS = 24;
const MAX_TAG_LEN = 32;
const MAX_CLARIFICATIONS = 12;
const GRILL_MAX_ROUNDS = 6;
const REVISE_MAX_ROUNDS = 3;
const COLOR_IDS = ['butter', 'peach', 'rose', 'mint', 'sky'];

class ApiError extends Error {
  constructor(status, message, code, extra) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code || 'request_failed';
    this.extra = extra || {};
  }
}

function idOf(prefix) {
  return prefix + '_' + randomUUID().replace(/-/g, '').slice(0, 16);
}

function errorText(error) {
  if (error === undefined || error === null) return '未知错误';
  if (typeof error === 'string') return error.slice(0, 800);
  if (typeof error.message === 'string' && error.message.trim()) return error.message.slice(0, 800);
  try { return JSON.stringify(error).slice(0, 800); } catch { return '未知错误'; }
}

function abortError() {
  const error = new Error('已取消');
  error.name = 'AbortError';
  return error;
}

function validId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,96}$/.test(value) ? value : null;
}

function validDate(value, fallback) {
  if (typeof value === 'string' && value.length <= 48 && !Number.isNaN(Date.parse(value))) return value;
  return fallback;
}

function cleanModel(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const provider = typeof raw.provider === 'string' ? raw.provider.slice(0, 200) : '';
  const model = typeof raw.model === 'string' ? raw.model.slice(0, 200) : '';
  const label = typeof raw.label === 'string' ? raw.label.slice(0, 240) : '';
  if (!provider && !model && !label) return null;
  return { provider, model, label };
}

function cleanTags(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const tags = [];
  for (const value of raw.slice(0, 80)) {
    if (typeof value !== 'string') continue;
    const tag = value.trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, MAX_TAG_LEN).trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
    if (tags.length >= MAX_TAGS) break;
  }
  return tags;
}

function cleanClarifications(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw.slice(0, 40)) {
    if (!item || typeof item !== 'object') continue;
    const question = typeof item.question === 'string' ? item.question.trim().slice(0, 400) : '';
    const answer = typeof item.answer === 'string' ? item.answer.trim().slice(0, 4000) : '';
    if (!question || !answer) continue;
    out.push({ question, answer });
    if (out.length >= MAX_CLARIFICATIONS) break;
  }
  return out;
}

function cleanQuestions(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const item of raw.slice(0, 8)) {
    if (!item || typeof item !== 'object') continue;
    const question = String(item.question ?? '').replace(/\s+/g, ' ').trim().slice(0, 180);
    if (question.length < 2) continue;
    let id = validId(item.id) || ('q' + (out.length + 1));
    if (seen.has(id)) id = 'q' + (out.length + 1);
    while (seen.has(id)) id += 'x';
    let options = [];
    if (Array.isArray(item.options)) {
      const optSeen = new Set();
      for (const value of item.options.slice(0, 8)) {
        if (typeof value !== 'string') continue;
        const option = value
          .replace(/^[A-Da-d][.、:：)]\s*/, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 90);
        if (!option || optSeen.has(option)) continue;
        optSeen.add(option);
        options.push(option);
        if (options.length >= 4) break;
      }
    }
    seen.add(id);
    out.push({ id, question, options });
    if (out.length >= 3) break;
  }
  return out;
}

function cleanPending(raw, now) {
  if (!raw || typeof raw !== 'object') return null;
  const flow = raw.flow === 'revise' ? 'revise' : (raw.flow === 'grill' ? 'grill' : null);
  if (!flow) return null;
  const question = cleanQuestions(Array.isArray(raw.question) ? raw.question.slice(0, 1) : [raw.question])[0];
  if (!question) return null;
  const history = cleanClarifications(raw.history);
  const maxRounds = flow === 'revise' ? REVISE_MAX_ROUNDS : GRILL_MAX_ROUNDS;
  const round = Number.isInteger(raw.round) ? Math.max(1, Math.min(maxRounds, raw.round)) : Math.min(maxRounds, history.length + 1);
  const baseVersionId = flow === 'revise' ? validId(raw.baseVersionId) : null;
  if (flow === 'revise' && !baseVersionId) return null;
  return {
    flow,
    question,
    history,
    round,
    maxRounds,
    baseVersionId,
    askedAt: validDate(raw.askedAt, now),
    model: cleanModel(raw.model),
  };
}

function cleanPrompt(raw, fallbackSource, now) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.versions)) return null;
  const versions = [];
  for (const item of raw.versions.slice(-MAX_VERSIONS)) {
    if (!item || typeof item !== 'object') continue;
    const text = typeof item.text === 'string' ? item.text.trim() : '';
    if (!text) continue;
    const vid = validId(item.id) || idOf('v');
    if (versions.some((v) => v.id === vid)) continue;
    versions.push({
      id: vid,
      text: text.slice(0, MAX_PROMPT_TEXT),
      createdAt: validDate(item.createdAt, now),
      model: cleanModel(item.model),
      sourceText: typeof item.sourceText === 'string' ? item.sourceText.slice(0, MAX_NOTE_TEXT) : fallbackSource,
    });
  }
  if (!versions.length) return null;
  let currentVersionId = validId(raw.currentVersionId);
  if (!versions.some((v) => v.id === currentVersionId)) currentVersionId = versions[versions.length - 1].id;
  return { versions, currentVersionId };
}

function cleanWall(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ApiError(400, '灵感墙的数据格式不正确。', 'invalid_wall');
  }
  if (!Array.isArray(raw.notes)) {
    throw new ApiError(400, '灵感墙的数据里没有灵感列表。', 'invalid_wall');
  }
  let size = 0;
  try { size = JSON.stringify(raw).length; } catch { size = 0; }
  if (size > MAX_JSON_FILE) {
    throw new ApiError(413, '内容太多了，这次无法保存。可以先导出备份，再清理一部分灵感。', 'too_large');
  }
  if (raw.notes.length > MAX_NOTES) {
    throw new ApiError(413, '灵感数量超过了上限（' + MAX_NOTES + ' 条）。', 'too_many_notes');
  }
  const now = new Date().toISOString();
  const seen = new Set();
  const notes = [];
  for (let index = 0; index < raw.notes.length; index++) {
    const n = raw.notes[index];
    if (!n || typeof n !== 'object' || typeof n.text !== 'string' || !n.text.trim()) {
      throw new ApiError(400, '第 ' + (index + 1) + ' 条灵感缺少文字内容。', 'invalid_wall');
    }
    let nid = validId(n.id);
    if (!nid || seen.has(nid)) {
      do { nid = idOf('n'); } while (seen.has(nid));
    }
    seen.add(nid);
    const createdAt = validDate(n.createdAt, now);
    const updatedAt = validDate(n.updatedAt, createdAt);
    let pos = null;
    if (n.pos && typeof n.pos === 'object' && Number.isFinite(n.pos.x) && Number.isFinite(n.pos.y)) {
      pos = {
        x: Math.max(0, Math.min(200000, Math.round(n.pos.x))),
        y: Math.max(0, Math.min(200000, Math.round(n.pos.y))),
      };
    }
    const text = n.text.replace(/\r\n/g, '\n').trim().slice(0, MAX_NOTE_TEXT);
    notes.push({
      id: nid,
      text,
      color: COLOR_IDS.includes(n.color) ? n.color : 'butter',
      tags: cleanTags(n.tags),
      pinned: n.pinned === true,
      archived: n.archived === true,
      archivedAt: n.archivedAt ? validDate(n.archivedAt, null) : null,
      createdAt,
      updatedAt,
      pos,
      prompt: cleanPrompt(n.prompt, text, now),
      clarifications: cleanClarifications(n.clarifications),
      skippedClarifications: n.skippedClarifications === true,
      pending: cleanPending(n.pending, now),
    });
  }
  const cardWidth = Number.isFinite(raw.cardWidth) ? Math.round(Math.max(220, Math.min(520, raw.cardWidth))) : null;
  return { version: 1, free: raw.free === true, cardWidth, notes };
}

// ---------------------------------------------------------------------------
// Local storage
// ---------------------------------------------------------------------------

function storageDirectory() {
  const base = process.env.DSH_HOME || join(homedir(), '.dsh');
  return join(base, 'inspiration-wall');
}

async function readWall(file) {
  let raw;
  try {
    raw = await readFile(file, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return { version: 1, rev: 0, free: false, cardWidth: null, notes: [] };
    }
    throw error;
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ApiError(500, '本地灵感数据文件损坏了，无法读取：' + file + '。请修复或移走它后再试。', 'corrupt_wall');
  }
  const cleaned = cleanWall(parsed);
  const rev = Number.isInteger(parsed.rev) && parsed.rev >= 0 ? parsed.rev : 0;
  return { ...cleaned, rev };
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

function sendJson(res, status, payload) {
  if (!res || res.writableEnded || res.destroyed) return;
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(body);
}

function headerOf(headers, key) {
  if (!headers) return undefined;
  const value = headers[key];
  return Array.isArray(value) ? value[0] : value;
}

function parseAuthority(authority) {
  try {
    const url = new URL('http://' + authority);
    return { host: url.host, hostname: url.hostname };
  } catch {
    return null;
  }
}

function isLoopback(hostname) {
  const host = String(hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
}

function isTrustedRequest(request, expectedOrigin) {
  const host = headerOf(request.headers, 'host');
  if (host === undefined) return false;
  const hostUrl = parseAuthority(host);
  if (!hostUrl) return false;
  let serverHost;
  try { serverHost = new URL(expectedOrigin).host; } catch { serverHost = undefined; }
  const isSameAsServer = serverHost !== undefined && serverHost === hostUrl.host;
  if (!isLoopback(hostUrl.hostname) && !isSameAsServer) return false;
  if (headerOf(request.headers, 'sec-fetch-site') === 'cross-site') return false;
  const origin = headerOf(request.headers, 'origin');
  if (origin === undefined) return true;
  try { return new URL(origin).host === hostUrl.host; } catch { return false; }
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const chunks = [];
    let total = 0;
    request.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        settled = true;
        reject(new ApiError(413, '这次提交的内容太大了。', 'too_large'));
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    request.on('error', (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
    request.on('aborted', () => {
      if (settled) return;
      settled = true;
      reject(new ApiError(400, '请求中断了。', 'aborted_request'));
    });
  });
}

async function readJson(request) {
  const raw = await readBody(request);
  if (!raw.trim()) throw new ApiError(400, '请求内容为空。', 'empty_body');
  try {
    return JSON.parse(raw);
  } catch {
    throw new ApiError(400, '请求内容不是有效的 JSON。', 'invalid_json');
  }
}

function assertWriteRequest(request) {
  if (headerOf(request.headers, 'x-inspiration-wall') !== '1') {
    throw new ApiError(403, '请求缺少来源标记，已拒绝。', 'missing_marker');
  }
  const type = String(headerOf(request.headers, 'content-type') || '').toLowerCase();
  if (!type.startsWith('application/json')) {
    throw new ApiError(415, '请求格式必须是 JSON。', 'invalid_content_type');
  }
}

// ---------------------------------------------------------------------------
// Model catalogue (temporary selection inside the wall)
// ---------------------------------------------------------------------------

async function readModelCatalog(ctx) {
  const out = { default: null, groups: [], failures: [], error: null };
  const llm = ctx.get ? ctx.get('llm') : ctx.llm;
  if (!llm || typeof llm.listProviders !== 'function') {
    out.error = '当前 DSH 里没有可用的模型服务。';
    return out;
  }
  try {
    const providers = await llm.listProviders();
    for (const provider of Array.isArray(providers) ? providers : []) {
      if (!provider || typeof provider.id !== 'string') continue;
      try {
        const infos = await llm.listModels(provider.id);
        const models = [];
        for (const info of Array.isArray(infos) ? infos : []) {
          if (!info || typeof info.id !== 'string') continue;
          const entry = {
            id: info.id,
            name: typeof info.name === 'string' && info.name ? info.name : info.id,
            description: typeof info.description === 'string' ? info.description.slice(0, 400) : '',
          };
          // Reasoning levels live on the exact-route metadata, not the advertised list.
          if (typeof llm.resolveModelInfo === 'function') {
            try {
              const resolved = await llm.resolveModelInfo(provider.id, info.id);
              if (resolved && resolved.reasoning && Array.isArray(resolved.reasoning.efforts)) {
                entry.reasoning = {
                  efforts: resolved.reasoning.efforts
                    .filter(effort => effort && typeof effort.id === 'string')
                    .map(effort => ({
                      id: effort.id,
                      name: typeof effort.name === 'string' && effort.name ? effort.name : effort.id,
                      description: typeof effort.description === 'string' ? effort.description.slice(0, 200) : '',
                    })),
                  defaultEffort: typeof resolved.reasoning.defaultEffort === 'string' ? resolved.reasoning.defaultEffort : null,
                };
              }
            } catch {
              // A model that cannot describe its reasoning levels is still selectable.
            }
          }
          models.push(entry);
        }
        if (models.length) {
          out.groups.push({
            id: provider.id,
            name: typeof provider.name === 'string' && provider.name ? provider.name : provider.id,
            models,
          });
        }
      } catch (error) {
        out.failures.push({ id: provider.id, name: provider.name || provider.id, message: errorText(error) });
      }
    }
  } catch (error) {
    out.error = '读取可用模型失败：' + errorText(error);
  }
  try {
    const defaults = ctx.get ? ctx.get('agentDefaultModel') : ctx.agentDefaultModel;
    const selection = defaults && typeof defaults.currentSelection === 'function' ? defaults.currentSelection() : null;
    if (selection && typeof selection.provider === 'string' && typeof selection.model === 'string') {
      out.default = { provider: selection.provider, model: selection.model };
      if (typeof selection.reasoningEffort === 'string') out.default.reasoningEffort = selection.reasoningEffort;
    }
  } catch {
    // A missing default is fine: the user can still pick any listed model.
  }
  if (!out.groups.length && !out.error) {
    out.error = out.failures.length
      ? '读取可用模型失败：' + out.failures[0].message
      : '还没有可用的模型，请先在 DSH 里配置一个模型。';
  }
  return out;
}

function cleanModelPayload(raw) {
  if (!raw || typeof raw !== 'object') throw new ApiError(400, '请先选择一个可用的模型。', 'missing_model');
  const provider = typeof raw.provider === 'string' ? raw.provider.trim() : '';
  const model = typeof raw.model === 'string' ? raw.model.trim() : '';
  if (!provider || !model) throw new ApiError(400, '请先选择一个可用的模型。', 'missing_model');
  const out = { provider: provider.slice(0, 200), model: model.slice(0, 200) };
  if (typeof raw.reasoningEffort === 'string' && raw.reasoningEffort.trim()) {
    out.reasoningEffort = raw.reasoningEffort.trim().slice(0, 100);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Prompt construction
// ---------------------------------------------------------------------------

const GRILL_SYSTEM = [
  '你是「灵感妙记墙」的提示词访谈助手。用户的灵感还很零散，需要你像一位会追问的产品搭档一样，一次只问一个最关键的问题，把想法慢慢问清楚，最后再交给撰稿人写提示词。',
  '',
  '规则：',
  '1. 每轮只问一个问题，等用户回答后再决定下一个问什么。不要一次列出多个问题，也不要自己替用户回答。',
  '2. 问题要短、具体、口语化，顺着用户上一轮的回答往下追问；围绕使用场景、目标用户、最终产出形式、必须满足的约束、什么算好结果等会明显改变最终提示词的信息。',
  '3. 不要重复已经问过的问题，也不要把同样的问题换个说法再问。只问对最后结果真正重要的事，不要问执行时可灵活决定的琐碎细节。',
  '4. 若当前信息已经足够写出具体、可执行的提示词，就不要凑问题：返回 {"done":true}。',
  '5. 若还需要问，返回 {"done":false,"question":"……","options":["……","……"]}。有把握时给 2～4 个简短、可直接选择的可能方向（每个不超过 22 字）；没把握就返回空数组。用户也可以自由回答。',
  '6. 达到允许的最多问题数时，必须返回 {"done":true}。',
  '7. 用和灵感相同的语言提问（灵感通篇是别的语言就用那个语言）。',
  '8. 只输出一个 JSON 对象，不要输出解释、标题、Markdown 代码块或任何额外文字。',
  '输出格式：{"done":false,"question":"……","options":["……","……"]} 或 {"done":true}',
].join('\n');

const REVISE_ASK_SYSTEM = [
  '你是「灵感妙记墙」的提示词修订访谈助手。用户已经有一版提示词，但并不完全满意；在修改之前，你要先弄清他究竟对哪里不满意、想把哪些地方改成什么样。',
  '',
  '规则：',
  '1. 每次只问一个问题。不要一次列出多个问题，也不要自己动手修改提示词。',
  '2. 问得具体、好回答：可以是哪一部分不符合预期、哪些内容想保留、希望改成什么效果、有没有新的要求或边界。不要只问空泛的“你想怎么改”。',
  '3. 顺着用户上一轮的回答追问；不要重复已问过或已明确回答过的事。',
  '4. 如果已有信息还不足以让修改方向明确，返回 {"done":false,"question":"……","options":["……"]}；有把握时给 2～4 个简短选项，否则给空数组。',
  '5. 如果修改方向已经足够明确，返回 {"done":true}。达到允许的最多问题数时也必须返回 {"done":true}。',
  '6. 用和用户输入相同的语言提问。',
  '7. 只输出一个 JSON 对象，不要输出解释、Markdown 代码块或任何额外文字。',
  '输出格式：{"done":false,"question":"……","options":["……","……"]} 或 {"done":true}',
].join('\n');

const PROMPT_SYSTEM = [
  '你是「灵感妙记墙」的提示词撰稿人。请把用户的一闪而过的灵感，改写成一份完整、清楚、可以直接交给 AI 执行的提示词。',
  '',
  '写作要求：',
  '1. 完整保留用户的真实意图：不改变方向，不夸大，不编造用户没说过的事实、数据、资源、经历或限制。',
  '2. 把模糊的想法补成可操作的具体要求，但只补充让任务可执行所必需的细节，不要堆砌无关要求或空话。',
  '3. 用和用户灵感相同的语言写作（用户主要用中文就用中文）。',
  '4. 结构按需要选用，简洁有力：常用结构是「角色 / 背景 / 任务目标 / 具体要求 / 输出格式」，需要时也可以加「示例」。不需要为每份提示词强行加角色或示例，没有用处就省略。',
  '5. 信息不足、但你采用了合理默认值时，在提示词里写清楚这个假设；会影响最终结果却无法合理推断的地方，用「[待确认：……]」标出，并尽量在开头集中说明。',
  '6. 如果用户跳过补充问题、现有信息较少，请仍然基于已有信息写出一份可用的初稿，不要因此拒绝撰写。',
  '7. 如果用户选择了补充问答，请把回答自然融入提示词的要求中，不要逐条复述问答。',
  '8. 最终回复只是给 AI 阅读的提示词正文：不要写「好的」「这是你的提示词」这类开场白，不要解释你的改写过程，也不要用 Markdown 代码块包裹整份回复。',
  '9. 提示词正文可以使用 Markdown 小标题、列表和编号来组织，确保层次清楚。',
].join('\n');

const REVISE_SYSTEM = [
  PROMPT_SYSTEM,
  '',
  '本次不是从零重写，而是对上一版提示词做一次有明确反馈的修订：',
  '- 用户在访谈里说明了不满意的地方和想改的方向。必须优先、准确地落实这些修改。',
  '- 用户没有要求改的部分尽量保留原意和结构，不要整篇推倒重来，也不要做无意义的同义词替换来凑新版。',
  '- 如果用户要求删减，就删掉相应内容；如果用户的新要求和原文有冲突，要按用户的新要求调整并在提示词里自然体现。',
  '- 最终只输出修订后的完整提示词正文，不要写“我改了什么”的说明，不要输出差异列表，不要用代码块包起来。',
].join('\n');

function clarificationsToText(list) {
  if (!list.length) return '（没有补充信息）';
  return list.map((item, index) => (index + 1) + '. 问：' + item.question + '\n   答：' + item.answer).join('\n');
}

function buildGrillUserText(text, clarifications, round, maxRounds) {
  const parts = ['灵感原文：', '"""', text, '"""', '', '已经问过并回答的内容：', clarificationsToText(clarifications)];
  if (!clarifications.length) parts.push('（这是第一问，还没有任何补充回答。）');
  parts.push('', '已完成的问答轮数：' + round, '最多还可以再问：' + Math.max(0, maxRounds - round) + ' 个问题。',
    '请判断：现在的信息是否已经足够？若足够或已经问满，返回 {"done":true}；否则按格式返回下一个问题。');
  return parts.join('\n');
}

function buildPromptUserText(text, clarifications, skipped) {
  const parts = ['灵感原文：', '"""', text, '"""', '', '用户补充的问答：', clarificationsToText(clarifications)];
  if (skipped) parts.push('', '说明：用户选择跳过了可能进一步补充的问题，以上是现有全部信息。');
  return parts.join('\n');
}

function buildReviseAskUserText(text, previous, clarifications, round, maxRounds) {
  const parts = ['灵感原文：', '"""', text, '"""', '', '当前这一版提示词：', '"""', previous, '"""',
    '', '用户已经表达的修改意见：', clarificationsToText(clarifications)];
  if (!clarifications.length) parts.push('（用户还没有说明具体哪里不满意，这是第一问。）');
  parts.push('', '已完成的问答轮数：' + round, '最多还可以再问：' + Math.max(0, maxRounds - round) + ' 个问题。',
    '请判断：现在是否已经清楚用户对哪里不满意、想把哪里改成什么样？若是，或已经问满，返回 {"done":true}；否则按格式返回下一个问题。');
  return parts.join('\n');
}

function buildReviseUserText(text, previous, clarifications, skipped) {
  const parts = ['灵感原文：', '"""', text, '"""', '', '上一版提示词（需要在此基础上修订）：', '"""', previous, '"""',
    '', '用户在访谈里表达的修改意见：', clarificationsToText(clarifications)];
  if (skipped) parts.push('', '说明：用户没有回答完全部问题就要求直接修改；请只依据以上已经明确的信息来修改，不要凭空改变用户没有提到的部分。');
  parts.push('', '请输出修订后的完整提示词：把用户的不满之处改到位，没要求改的部分保持原样，不要只是换种说法重写整篇。');
  return parts.join('\n');
}

function nextQuestionFrom(parsed, answeredCount) {
  if (parsed && parsed.done === true) return null;
  const raw = parsed && parsed.question && typeof parsed.question === 'object' && !Array.isArray(parsed.question)
    ? parsed.question
    : { question: parsed && parsed.question, options: parsed && parsed.options };
  const cleaned = cleanQuestions([raw]);
  if (!cleaned.length) {
    throw new ApiError(502, '模型这次没有给出可用的问题，请再试一次。', 'no_questions');
  }
  return { id: 'q' + (answeredCount + 1), question: cleaned[0].question, options: cleaned[0].options };
}

function extractJson(text) {
  let source = String(text || '');
  source = source.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  source = source.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const tryParse = (candidate) => {
    try {
      const value = JSON.parse(candidate);
      return value && typeof value === 'object' ? value : undefined;
    } catch {
      return undefined;
    }
  };
  const direct = tryParse(source);
  if (direct !== undefined) return direct;
  if (source.length > 400000) source = source.slice(0, 400000);
  for (let start = 0; start < source.length; start++) {
    if (source[start] !== '{') continue;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < source.length; i++) {
      const ch = source[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') { inString = true; continue; }
      if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          const value = tryParse(source.slice(start, i + 1));
          if (value !== undefined) return value;
          break;
        }
      }
    }
  }
  throw new ApiError(502, '模型返回的内容不是可解析的 JSON。可以再试一次。', 'bad_model_json');
}

function cleanPromptOutput(raw) {
  let text = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  text = text.replace(/^```(?:markdown|md|text)?\s*\n?/i, '').replace(/\n?\s*```\s*$/, '').trim();
  if (text.length > MAX_PROMPT_TEXT) text = text.slice(0, MAX_PROMPT_TEXT).trim();
  return text;
}

// ---------------------------------------------------------------------------
// LLM streaming
// ---------------------------------------------------------------------------

async function runCompletion(ctx, model, system, userText, options) {
  const signal = options && options.signal;
  if (signal && signal.aborted) throw abortError();
  const llm = ctx.get ? ctx.get('llm') : ctx.llm;
  if (!llm || typeof llm.prepareCall !== 'function') {
    throw new ApiError(503, '当前 DSH 里没有可用的模型服务。请先配置模型后再试。', 'no_llm');
  }
  // Leave the output budget to the model/provider unless a caller really
  // needs a cap. Reasoning models spend part of this budget before they
  // write the answer, so a hard-coded small cap can cut a longer prompt off
  // mid-sentence (especially at high reasoning effort).
  const config = { provider: model.provider, model: model.model };
  if (options && options.maxTokens) config.maxTokens = options.maxTokens;
  if (model.reasoningEffort) config.reasoningEffort = model.reasoningEffort;
  let call;
  try {
    call = await llm.prepareCall(config, signal);
  } catch (error) {
    if (signal && signal.aborted) throw abortError();
    throw new ApiError(502, '模型调用失败：' + errorText(error), 'model_prepare_failed');
  }
  if (signal && signal.aborted) throw abortError();
  let output = '';
  let finish = null;
  try {
    const stream = call.stream({
      ...call.config,
      system,
      messages: [{ role: 'user', content: [{ type: 'text', text: userText }] }],
      signal,
    });
    for await (const chunk of stream) {
      if (signal && signal.aborted) throw abortError();
      if (!chunk || typeof chunk !== 'object') continue;
      if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
        output += chunk.text;
        if (output.length > 240000) {
          throw new ApiError(502, '模型的回复异常地长，已中止。请再试一次。', 'model_output_too_long');
        }
      } else if (chunk.type === 'finish') {
        finish = chunk.reason;
      }
    }
  } catch (error) {
    if (signal && signal.aborted) throw abortError();
    if (error && error.name === 'AbortError') throw error;
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, '模型调用中断了：' + errorText(error), 'model_stream_failed');
  }
  if (signal && signal.aborted) throw abortError();
  if (!finish) throw new ApiError(502, '模型连接提前结束了，没有拿到完整回复。可以再试一次。', 'model_incomplete');
  const kind = typeof finish === 'string' ? finish : finish.kind;
  const failure = typeof finish === 'object' && finish ? finish.failure : undefined;
  if (kind === 'aborted') {
    if (signal && signal.aborted) throw abortError();
    throw new ApiError(502, '模型调用被中断了：' + errorText(failure && failure.message), 'model_aborted');
  }
  if (kind === 'error') {
    throw new ApiError(502, '模型调用失败：' + errorText(failure && failure.message), 'model_error');
  }
  if (kind === 'max-tokens') {
    throw new ApiError(502, '模型这次写到一半就碰到了长度限制，没有写完。请再试一次。', 'model_truncated');
  }
  if (kind !== 'stop' && !output.trim()) {
    throw new ApiError(502, '模型没有返回文字内容，请再试一次。', 'model_empty');
  }
  if (!output.trim()) throw new ApiError(502, '模型没有返回文字内容，请再试一次。', 'model_empty');
  return output;
}

// ---------------------------------------------------------------------------
// Plugin entry
// ---------------------------------------------------------------------------

export function apply(ctx) {
  const directory = storageDirectory();
  const file = join(directory, 'wall.json');
  let writeChain = Promise.resolve();

  function enqueueSave(wall, rev) {
    const task = writeChain.then(async () => {
      const current = await readWall(file);
      if (!Number.isInteger(rev) || rev < 0) {
        throw new ApiError(400, '保存请求缺少有效的版本号。', 'missing_revision');
      }
      if (rev !== current.rev) {
        throw new ApiError(409,
          '这面墙刚刚在别处被更新过。你现在的改动还没保存。请重新载入最新内容后，再把改动补上。',
          'conflict', { rev: current.rev });
      }
      const cleaned = cleanWall(wall);
      const next = { ...cleaned, rev: current.rev + 1 };
      await mkdir(directory, { recursive: true });
      const temp = join(directory, 'wall.' + process.pid + '.' + Date.now() + '.' + Math.random().toString(36).slice(2, 8) + '.tmp');
      try {
        await writeFile(temp, JSON.stringify(next, null, 2) + '\n', 'utf8');
        await rename(temp, file);
      } catch (error) {
        try { await unlink(temp); } catch { /* best effort */ }
        throw error;
      }
      return next;
    });
    writeChain = task.then(() => undefined, () => undefined);
    return task;
  }

  async function handleOptimize(request, res, body) {
    const mode = body.mode === 'assess' || body.mode === 'generate' || body.mode === 'revise-ask' || body.mode === 'revise'
      ? body.mode
      : null;
    if (!mode) throw new ApiError(400, '未知的优化方式。', 'bad_mode');
    if (typeof body.text !== 'string' || !body.text.trim()) {
      throw new ApiError(400, '灵感原文是空的，先记下点什么吧。', 'empty_text');
    }
    const text = body.text.replace(/\r\n/g, '\n').trim().slice(0, MAX_NOTE_TEXT);
    const model = cleanModelPayload(body.model);
    const clarifications = cleanClarifications(body.clarifications);
    const skipped = body.skipped === true;
    const previous = typeof body.previous === 'string' ? body.previous.trim().slice(0, MAX_PROMPT_TEXT) : '';
    if ((mode === 'revise-ask' || mode === 'revise') && !previous) {
      throw new ApiError(400, '缺少要修改的那一版提示词。请重新打开提示词后再试。', 'missing_previous');
    }
    const controller = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.on('close', onClose);
    try {
      if (mode === 'assess' || mode === 'revise-ask') {
        const maxRounds = mode === 'assess' ? GRILL_MAX_ROUNDS : REVISE_MAX_ROUNDS;
        const answered = clarifications.length;
        if (answered >= maxRounds) {
          if (!controller.signal.aborted) sendJson(res, 200, { kind: 'ready', round: answered, maxRounds });
          return;
        }
        const system = mode === 'assess' ? GRILL_SYSTEM : REVISE_ASK_SYSTEM;
        const userText = mode === 'assess'
          ? buildGrillUserText(text, clarifications, answered, maxRounds)
          : buildReviseAskUserText(text, previous, clarifications, answered, maxRounds);
        const raw = await runCompletion(ctx, model, system, userText, { signal: controller.signal });
        const parsed = extractJson(raw);
        const question = nextQuestionFrom(parsed, answered);
        if (controller.signal.aborted) return;
        if (question) {
          sendJson(res, 200, { kind: 'ask', question, round: answered + 1, maxRounds });
          return;
        }
        sendJson(res, 200, { kind: 'ready', round: answered, maxRounds });
        return;
      }
      const system = mode === 'generate' ? PROMPT_SYSTEM : REVISE_SYSTEM;
      const userText = mode === 'generate'
        ? buildPromptUserText(text, clarifications, skipped)
        : buildReviseUserText(text, previous, clarifications, skipped);
      const raw = await runCompletion(ctx, model, system, userText, { signal: controller.signal });
      const promptText = cleanPromptOutput(raw);
      if (!promptText) throw new ApiError(502, '模型没有写出提示词内容，请再试一次。', 'empty_prompt');
      if (!controller.signal.aborted) sendJson(res, 200, { kind: 'prompt', text: promptText });
    } finally {
      res.off('close', onClose);
    }
  }

  async function handler(request, res) {
    let expectedOrigin;
    try { expectedOrigin = ctx.webServer.getOrigin(); } catch { expectedOrigin = undefined; }
    if (!isTrustedRequest(request, expectedOrigin)) {
      sendJson(res, 403, { error: 'forbidden', message: '只接受来自本机灵感墙页面的请求。' });
      return;
    }
    let url;
    try { url = new URL(request.url || '/', 'http://127.0.0.1'); } catch { url = null; }
    if (!url) { sendJson(res, 400, { error: 'bad_request', message: '请求地址不正确。' }); return; }
    let sub = url.pathname;
    if (sub === API_PREFIX || sub === API_PREFIX + '/') sub = '/';
    else if (sub.startsWith(API_PREFIX + '/')) sub = sub.slice(API_PREFIX.length);
    else { sendJson(res, 404, { error: 'not_found', message: '没有这个接口。' }); return; }
    const method = String(request.method || 'GET').toUpperCase();

    try {
      if (sub === '/bootstrap') {
        if (method !== 'GET') throw new ApiError(405, '这个接口只接受 GET 请求。', 'method_not_allowed');
        const [wall, models] = await Promise.all([readWall(file), readModelCatalog(ctx)]);
        sendJson(res, 200, { wall, models, storage: file });
        return;
      }

      if (sub === '/state') {
        if (method !== 'PUT') throw new ApiError(405, '这个接口只接受 PUT 请求。', 'method_not_allowed');
        assertWriteRequest(request);
        const body = await readJson(request);
        const next = await enqueueSave(body && body.wall, Number.isInteger(body && body.rev) ? body.rev : NaN);
        sendJson(res, 200, { wall: next });
        return;
      }

      if (sub === '/optimize') {
        if (method !== 'POST') throw new ApiError(405, '这个接口只接受 POST 请求。', 'method_not_allowed');
        assertWriteRequest(request);
        const body = await readJson(request);
        await handleOptimize(request, res, body && typeof body === 'object' ? body : {});
        return;
      }

      throw new ApiError(404, '没有这个接口。', 'not_found');
    } catch (error) {
      if (res.writableEnded || res.destroyed) return;
      if (error && error.name === 'AbortError') return;
      if (error instanceof ApiError) {
        sendJson(res, error.status, { error: error.code, message: error.message, ...error.extra });
        return;
      }
      sendJson(res, 500, { error: 'internal_error', message: errorText(error) || '服务器出了点问题。' });
    }
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: API_PREFIX,
    handler,
  }), 'inspiration-wall routes');
}
