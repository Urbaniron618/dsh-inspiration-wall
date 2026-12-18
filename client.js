/*!
 * dsh-inspiration-wall — browser client (one plain-JS bundle, loaded by the
 * DSH shell's module loader). No build step, no external dependencies: React
 * comes from the shell's module table.
 *
 * Registers: one sidebar panel row, its main panel, and a full-window
 * `shell.overlay` quick-capture sheet bound to the right Alt key.
 */
window.__ModuleLoader__.load({
  id: 'dsh-inspiration-wall',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    var React = require('react')
    var h = React.createElement
    var useState = React.useState
    var useEffect = React.useEffect
    var useRef = React.useRef
    var useMemo = React.useMemo
    var useCallback = React.useCallback
    var useLayoutEffect = React.useLayoutEffect

    var API = '/api/inspiration-wall'
    var PANEL_ID = 'inspiration-wall'
    var PANEL_ORDER = 26
    var MAX_TEXT = 40000
    var GRILL_MAX_ROUNDS = 6
    var REVISE_MAX_ROUNDS = 3
    var COLORS = ['butter', 'peach', 'rose', 'mint', 'sky']
    var ZH = typeof navigator !== 'undefined' && /^zh/i.test(navigator.language || '')
    var activeSpeech = null

    function T(zh, en) { return ZH ? zh : (en || zh) }

    var M = {
      app: T('灵感妙记墙', 'Inspiration Wall'),
      kicker: T('灵感妙记墙 · 每一念都值得留一张纸', 'INSPIRATION WALL'),
      count: function (n) { return T('共 ' + n + ' 张纸条', n + ' note' + (n === 1 ? '' : 's')) },
      archive: T('档案', 'Archive'),
      archiveTip: T('查看收进档案的纸条', 'Open the archive'),
      importBtn: T('导入', 'Import'),
      exportBtn: T('导出', 'Export'),
      search: T('搜一搜你的灵感…', 'Search your ideas…'),
      searchLabel: T('搜索灵感', 'Search ideas'),
      clear: T('清空', 'Clear'),
      filterAll: T('全部', 'All'),
      filterPrompted: T('已优化', 'Prompted'),
      filterFresh: T('还没优化', 'Fresh'),
      sortLabel: T('排序', 'Sort'),
      sortNew: T('新的在前', 'Newest first'),
      sortOld: T('旧的在前', 'Oldest first'),
      tidy: T('整理一下', 'Tidy up'),
      tidyTip: T('把所有纸条轻轻码齐，回到整齐的纸页', 'Lay every note back into neat columns'),
      tagAll: T('全部标签', 'All tags'),
      tagsLabel: T('标签', 'Tags'),
      capturePlaceholder: T('把此刻的想法记下来…', 'Write down what just clicked…'),
      captureTip: T('一颗念头，一行字也好。', 'A spark, a line — enough.'),
      addNote: T('贴到墙上', 'Stick it up'),
      addNoteHint: T('Ctrl + Enter 收起', 'Ctrl + Enter to stick'),
      composerHint: T('新纸条会落在最上面。先记下来，之后可以慢慢改。', 'It lands at the top. Jot it first; refine it later.'),
      shortcutTip: T('随时按右 Alt 键快速记一笔', 'Press Right Alt anytime to jot a note'),
      shortcutLabel: T('右 Alt', 'Right Alt'),
      quickTitle: T('记下这一念', 'Catch the thought'),
      quickHint: T('右 Alt 呼出 · Ctrl + Enter 收进墙里 · Esc 收起', 'Right Alt opens · Ctrl + Enter saves · Esc closes'),
      quickSave: T('收进墙里', 'Stick it up'),
      quickClose: T('先收起', 'Not now'),
      quickKept: T('草稿还留着，下次按右 Alt 继续写。', 'Your draft is kept for the next Right Alt.'),
      quickEmpty: T('先写点什么，再收进墙里。', 'Write something first.'),
      quickCloseTip: T('收起（草稿保留）', 'Close (draft is kept)'),
      colorNames: {
        butter: T('奶油黄', 'Butter'), peach: T('蜜桃', 'Peach'), rose: T('豆沙粉', 'Rose'),
        mint: T('薄荷绿', 'Mint'), sky: T('雾蓝', 'Sky'),
      },
      paperColor: T('换一张纸', 'Paper colour'),
      edit: T('编辑', 'Edit'),
      editTip: T('改文字、换颜色、加标签', 'Edit text, colour and tags'),
      save: T('保存', 'Save'),
      cancel: T('取消', 'Cancel'),
      delete: T('删除', 'Delete'),
      pin: T('钉在最上面', 'Pin to top'),
      unpin: T('取下钉子', 'Unpin'),
      archiveNote: T('收进档案', 'Move to archive'),
      editPlaceholder: T('把你的灵感写下来…', 'Write your idea down…'),
      emptySave: T('纸条上总得留下点什么呀。', 'A note needs at least a little something.'),
      tagsEmpty: T('还没有标签。加一个吧，以后好找。', 'No tags yet. Add one to find it later.'),
      tagAddPlaceholder: T('加标签，回车', 'Add a tag, Enter'),
      tagAdd: T('加标签', 'Add tag'),
      tagRemove: T('移除标签', 'Remove tag'),
      tagTip: T('按这个标签看看', 'Show notes with this tag'),
      changedAfter: T('原文后改过', 'Original edited later'),
      promptBadge: T('已优化', 'Prompted'),
      pendingBadge: T('待补充', 'Needs details'),
      promptLabel: T('提示词', 'Prompt'),
      promptOpen: T('打开提示词', 'Open prompt'),
      noPromptYet: T('还没把这张纸条写成提示词', 'No prompt written from this note yet'),
      optimize: T('优化成提示词', 'Turn into a prompt'),
      answering: T('去回答问题', 'Answer the questions'),
      resume: T('继续回答', 'Continue questions'),
      moreQuestions: function (n) { return T('还留着 ' + n + ' 个小问题没答完', n + ' question' + (n === 1 ? '' : 's') + ' still open') },
      generating: T('正在写…', 'Writing…'),
      copy: T('复制', 'Copy'),
      copied: T('已复制到剪贴板', 'Copied to clipboard'),
      copyFailed: T('复制没成功，请手动选中文字复制。', 'Copy failed — select the text and copy it manually.'),
      useDSH: T('在 DSH 中使用', 'Use in DSH'),
      useDSHFailed: T('没能打开新会话，已把提示词复制到剪贴板。', 'Could not open a new session; the prompt was copied instead.'),
      useDSHDone: T('已填进新会话的输入框，检查一下再发送吧。', 'Filled into a fresh session — review it before sending.'),
      regenerate: T('换一版', 'Regenerate'),
      regenerateTip: T('按最新的原文重新写一版，旧版本会留着', 'Rewrite from the current note; older versions are kept'),
      versionLabel: T('版本', 'Version'),
      versionOf: function (n) { return T('第 ' + n + ' 版', 'v' + n) },
      saveChanges: T('保存修改', 'Save changes'),
      savedChanges: T('修改已保存', 'Changes saved'),
      unsaved: T('有未保存的修改', 'Unsaved changes'),
      unsavedClose: T('提示词还有修改没保存，仍要关闭吗？', 'Your prompt edits are unsaved. Close anyway?'),
      studioTitle: T('把这张纸条，写成一份提示词', 'Turn this note into a prompt'),
      studioSub: T('这是写给 AI 看的完整说明。你可以随手改，改完记得保存。', 'A complete brief for an AI. Edit freely — and save.'),
      originalLabel: T('最初的灵感', 'The original spark'),
      promptPH: T('提示词会出现在这里…', 'The prompt will appear here…'),
      writingPrompt: T('正在替你把它写成提示词…', 'Writing the prompt…'),
      writeAgain: T('正在换一种写法…', 'Writing another version…'),
      regenerateFailed: T('这一版没写成：', 'Could not write a new version: '),
      editorHint: T('Ctrl + Enter 保存修改', 'Ctrl + Enter saves'),
      close: T('关闭', 'Close'),
      back: T('返回', 'Back'),
      next: T('下一步', 'Next'),
      questionOf: function (i, n) { return T('问题 ' + i + ' / ' + n, 'Question ' + i + ' of ' + n) },
      qaTitle: T('先问清楚，再下笔', 'A couple of questions first'),
      qaAssessTitle: T('正在读你的灵感…', 'Reading your idea…'),
      qaReading: T('看看信息够不够写出一份好提示词。', 'Checking whether there is enough to write a good prompt.'),
      qaFirstMaybe: T('有时一个念头已经够完整，我就不多问了。', 'Sometimes a spark is already complete — then I will not ask.'),
      qaHint: T('选一个最接近的，或者用自己的话写。也可以跳过，我会把没想清的地方标成「待确认」。', 'Pick the closest one or use your own words. Skip, and anything unclear gets marked as open.'),
      qaFreeText: T('或者，用你自己的话补充（可选）', 'Or add it in your own words (optional)'),
      qaAnswerPH: T('比如：我想让它更……', 'For example: I want it to be more…'),
      qaSkipAll: T('先按现有内容写', 'Write with what I have'),
      qaSkipAllTip: T('跳过剩下的问题，直接写。没想清的地方会标「待确认」', 'Skip the rest and write directly; unclear parts are marked as open'),
      qaSkipOne: T('这题先跳过', 'Skip this one'),
      qaNext: T('下一题', 'Next'),
      qaWrite: T('开始写提示词', 'Write the prompt'),
      qaGeneratingTitle: T('正在把想法写成提示词…', 'Writing your prompt…'),
      qaGeneratingSub: T('灵感原文还留在墙上，这次没成功也不会丢。', 'Your original stays on the wall even if this fails.'),
      qaNoAnswer: T('还没回答这道题。选一个，或写几句；也可以跳过。', 'No answer yet. Pick one, write a few words, or skip.'),
      qaNoModel: T('现在没有可用的模型。请先在 DSH 里配置模型。', 'No model is available. Configure one in DSH first.'),
      qaFailedTitle: T('这次没写成', 'That did not work'),
      qaRetry: T('再试一次', 'Try again'),
      qaWriteDirect: T('不问了，直接写', 'No more questions — just write'),
      qaClosed: T('已收起。原文还好好地在墙上。', 'Closed. Your original is still safe on the wall.'),
      qaAnswersKept: T('答到一半也没关系：关掉后，问题会留在纸条上，等你回来。', 'Halfway is fine: close it and the questions stay on the note for later.'),
      qaPendingTitle: T('还有几个小问题想问你', 'A few questions for you'),
      qaPendingSub: T('答完这些，我就能把它写成更贴切的提示词。', 'Once answered, I can write a much better prompt.'),
      qaSourceUpdated: T('原文在这之后又改过。我会按最新的原文来写。', 'The note changed since these questions were asked. I will use the current text.'),
      modelFollowDefault: T('跟随 DSH 默认', 'Follow DSH default'),
      modelLabel: T('用哪个模型来写', 'Model'),
      modelEffort: T('用多少思考', 'Reasoning effort'),
      modelNone: T('还没有可用模型', 'No model available'),
      modelNoneTip: T('请先在 DSH 里配置模型，再回来优化。', 'Configure a model in DSH, then come back.'),
      modelError: T('模型列表没读全：', 'Model list incomplete: '),
      archiveTitle: T('档案', 'Archive'),
      archiveSub: T('从墙上取下来的纸条还留在这里，随时可以拿回去。', 'Notes taken off the wall rest here — bring one back anytime.'),
      archiveEmpty: T('档案里还是空的', 'The archive is empty'),
      archiveEmptySub: T('在纸条上点「收进档案」，它就会来到这里。', 'Use “Move to archive” on a note and it will rest here.'),
      restore: T('拿回墙上', 'Put back on the wall'),
      restored: T('回到墙上了', 'Back on the wall'),
      archived: T('收进档案了', 'Moved to archive'),
      archivedToast: T('已收进档案 · 档案里随时可以取回', 'Moved to archive — bring it back anytime'),
      archiveRemove: T('彻底删除', 'Delete forever'),
      archiveRemoveConfirm: T('这张纸条会从档案里彻底删除，无法恢复。确定吗？', 'This note will be permanently deleted from the archive. Continue?'),
      archivePrompted: T('带提示词', 'with prompt'),
      archivedOn: T('收于', 'Archived'),
      deleted: T('纸条删掉了', 'Note deleted'),
      undo: T('撤销', 'Undo'),
      undone: T('纸条回来了', 'Note restored'),
      importTitle: T('把另一面墙的纸条带过来', 'Bring notes from another wall'),
      importSub: T('选一个从这个插件导出的 JSON 文件。原来的内容不会被动到，除非你选「替换」。', 'Pick a JSON file exported from this plugin. Nothing changes unless you choose “Replace”.'),
      importChoose: T('选择 JSON 文件', 'Choose JSON file'),
      importFile: T('文件', 'File'),
      importMerge: T('合并进来', 'Merge in'),
      importMergeDesc: T('保留现在墙上的纸条，把文件里的纸条也贴上去。', 'Keep what is on the wall and add the notes from the file.'),
      importReplace: T('替换现有的墙', 'Replace the wall'),
      importReplaceDesc: T('现在墙上的纸条（包括档案）会被文件里的内容替换。', 'Current notes — archive included — will be replaced by the file.'),
      importInvalid: T('这个文件看起来不是灵感妙记墙导出的 JSON。', 'That file does not look like an Inspiration Wall export.'),
      importEmpty: T('这个文件里没有纸条。', 'The file contains no notes.'),
      importing: T('正在读文件…', 'Reading file…'),
      importDone: function (n) { return T('带进来 ' + n + ' 张纸条', 'Imported ' + n + ' note' + (n === 1 ? '' : 's')) },
      importNoNotes: T('文件里没有可导入的纸条。', 'There were no notes to import.'),
      exportDone: T('已导出整面墙的 JSON 备份', 'Exported the whole wall as a JSON backup'),
      exportFailed: T('导出没成功', 'Export failed'),
      saveSaving: T('正在落盘…', 'Saving…'),
      saveSaved: T('已落盘', 'Saved'),
      saveError: T('没存上', 'Not saved'),
      saveErrorTip: T('刚才的修改还没存到本地文件，会自动再试。', 'Your latest edits are not on disk yet; I will retry.'),
      loadTitle: T('这面墙暂时没能打开', 'The wall could not be opened'),
      loadRetry: T('再试一次', 'Try again'),
      loadAuth: T('需要重新登录这个 DSH 才能读取灵感墙。请刷新页面后再试。', 'Sign in to this DSH again to load the wall, then retry.'),
      conflictTitle: T('墙在别处被更新过了', 'The wall was updated elsewhere'),
      conflictSub: T('为了不盖掉别的改动，我重新载入了最新的内容。如果刚才的修改还在，请再补一下。', 'I reloaded the latest version so nothing is overwritten. If you just made an edit, please add it again.'),
      conflictOk: T('知道了', 'Got it'),
      emptyTitle: T('这面墙还空着', 'This wall is still blank'),
      emptySub: T('写下一闪而过的念头，贴到墙上。它会像一张真的便签一样，留在这里等你回来。', 'Write down the fleeting thought and stick it up. It stays here like a real note, waiting for you.'),
      emptyStart: T('从上面写下第一张', 'Start with the line above'),
      emptyShortcut: T('或者随时按右 Alt 记一笔', 'Or press Right Alt anytime'),
      noMatchTitle: T('没找到这样的纸条', 'No notes match that'),
      noMatchSub: T('换个词试试，或者把筛选清掉。', 'Try another word, or clear the filters.'),
      clearFilters: T('清掉筛选', 'Clear filters'),
      filteredNote: T('筛选结果由系统码放；清空筛选后，纸条会回到你摆的位置。', 'Filtered notes are arranged for you; clear filters to return to your own layout.'),
      hiddenCount: function (n) { return T('另有 ' + n + ' 张不在这个筛选里', n + ' more hidden by this filter') },
      cardCount: function (shown, total) { return shown === total ? M.count(total) : T('看到 ' + shown + ' / ' + total + ' 张', 'Showing ' + shown + ' of ' + total) },
      floatingHint: T('拖动纸条可以随手摆位；「整理一下」会让它们回到整齐的列里。', 'Drag a note to place it; “Tidy up” lays them back into neat columns.'),
      dblClickTip: T('双击纸条上的文字可以编辑', 'Double-click the text to edit'),
      footerPrivacy: T('所有纸条只保存在这台电脑上', 'All notes stay on this computer'),
      footerShortcut: T('右 Alt 记一笔', 'Right Alt for a quick note'),
      created: T('记于 ', 'Written '),
      markdownHint: T('支持 Markdown', 'Markdown welcome'),
      loading: T('正在展开这面墙…', 'Unrolling the wall…'),
      retry: T('再试一次', 'Retry'),
      noModelShort: T('尚无可用模型', 'No model available'),
      closeTip: T('关闭', 'Close'),
    }

    // ---------------------------------------------------------------------
    // Small utilities
    // ---------------------------------------------------------------------

    function uid(prefix) {
      var rnd = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
      return prefix + '_' + rnd
    }

    function nowIso() { return new Date().toISOString() }

    function normText(value) { return String(value == null ? '' : value).replace(/\r\n?/g, '\n') }

    function hashOf(text) {
      var h = 2166136261
      for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) }
      return h >>> 0
    }

    function rotationOf(id) {
      var step = hashOf(String(id)) % 201
      return (step - 100) / 100 * 1.18
    }

    function pad2(n) { return n < 10 ? '0' + n : String(n) }

    function fmtDateTime(iso) {
      var d = new Date(iso)
      if (!d || Number.isNaN(d.getTime())) return ''
      var now = new Date()
      var hm = pad2(d.getHours()) + ':' + pad2(d.getMinutes())
      if (d.getFullYear() === now.getFullYear()) {
        return (d.getMonth() + 1) + T(' 月 ', '/') + d.getDate() + T(' 日 ', '/') + hm
      }
      return d.getFullYear() + '/' + pad2(d.getMonth() + 1) + '/' + pad2(d.getDate()) + ' ' + hm
    }

    function fmtShortDate(iso) {
      var d = new Date(iso)
      if (!d || Number.isNaN(d.getTime())) return ''
      var now = new Date()
      return d.getFullYear() === now.getFullYear()
        ? (d.getMonth() + 1) + T(' 月 ', '/') + d.getDate() + T(' 日', '')
        : d.getFullYear() + '/' + pad2(d.getMonth() + 1) + '/' + pad2(d.getDate())
    }

    function monthsYears(iso) {
      var d = new Date(iso)
      if (!d || Number.isNaN(d.getTime())) return ''
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes())
    }

    function clamp(n, lo, hi) { return n < lo ? lo : (n > hi ? hi : n) }

    function stripHash(value) { return String(value || '').trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 32).trim() }

    function currentVersionOf(note) {
      var prompt = note && note.prompt
      if (!prompt || !Array.isArray(prompt.versions) || !prompt.versions.length) return null
      for (var i = 0; i < prompt.versions.length; i++) {
        if (prompt.versions[i].id === prompt.currentVersionId) return prompt.versions[i]
      }
      return prompt.versions[prompt.versions.length - 1]
    }

    function hasPrompt(note) { return !!currentVersionOf(note) }

    function sourceChanged(note) {
      var v = currentVersionOf(note)
      if (!v) return false
      return normText(v.sourceText).trim() !== normText(note.text).trim()
    }

    function pendingOf(note) {
      var p = note && note.pending
      return p && Array.isArray(p.questions) && p.questions.length ? p : null
    }

    function safeParse(text, fallback) {
      try { var v = JSON.parse(text); return v == null ? fallback : v } catch (e) { return fallback }
    }

    function readLS(key, fallback) {
      try { var v = window.localStorage.getItem(key); return v == null ? fallback : JSON.parse(v) } catch (e) { return fallback }
    }

    function writeLS(key, value) {
      try {
        if (value == null) window.localStorage.removeItem(key)
        else window.localStorage.setItem(key, JSON.stringify(value))
      } catch (e) { /* private mode: a preference that does not stick is fine */ }
    }

    function copyText(text) {
      var value = String(text == null ? '' : text)
      // A synchronous selection copy works inside a click gesture in the
      // desktop webview. navigator.clipboard may stay pending there without
      // ever resolving or rejecting, so try the synchronous path first.
      if (legacyCopy(value)) return Promise.resolve(true)
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          return new Promise(function (resolve) {
            var settled = false
            var timer = setTimeout(function () {
              if (settled) return
              settled = true
              resolve(false)
            }, 1200)
            navigator.clipboard.writeText(value).then(function () {
              if (settled) return
              settled = true
              clearTimeout(timer)
              resolve(true)
            }, function () {
              if (settled) return
              settled = true
              clearTimeout(timer)
              resolve(false)
            })
          })
        }
      } catch (e) { /* fall through */ }
      return Promise.resolve(false)
    }

    function legacyCopy(value) {
      try {
        var area = document.createElement('textarea')
        area.value = value
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.left = '-9999px'
        area.style.top = '0'
        document.body.appendChild(area)
        area.select()
        var ok = document.execCommand('copy')
        area.remove()
        return !!ok
      } catch (e) { return false }
    }

    function downloadText(filename, text) {
      var blob = new Blob([text], { type: 'application/json;charset=utf-8' })
      var url = URL.createObjectURL(blob)
      var a = document.createElement('a')
      a.href = url
      a.download = filename
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      setTimeout(function () { try { a.remove(); URL.revokeObjectURL(url) } catch (e) { /* noop */ } }, 800)
    }

    async function apiJson(path, init) {
      var options = init || {}
      var headers = Object.assign({ 'Content-Type': 'application/json', 'x-inspiration-wall': '1' }, options.headers || {})
      var res
      try {
        res = await fetch(API + path, {
          method: options.method || 'GET',
          headers: headers,
          body: options.body,
          signal: options.signal,
          credentials: 'same-origin',
          cache: 'no-store',
        })
      } catch (error) {
        if (error && error.name === 'AbortError') throw error
        var netErr = new Error(T('网络好像断了一下，稍后再试。', 'The connection hiccuped — try again in a moment.'))
        netErr.network = true
        throw netErr
      }
      var data = null
      try { data = await res.json() } catch (e) { data = null }
      if (!res.ok) {
        var err = new Error((data && data.message) || T('请求没有成功（' + res.status + '）', 'The request failed (' + res.status + ')'))
        err.status = res.status
        err.code = data && data.error
        throw err
      }
      return data
    }
    // ---------------------------------------------------------------------
    // Model selection helpers
    // ---------------------------------------------------------------------

    function findModelInfo(models, provider, model) {
      if (!models || !Array.isArray(models.groups)) return null
      for (var i = 0; i < models.groups.length; i++) {
        var g = models.groups[i]
        if (g.id !== provider) continue
        for (var j = 0; j < g.models.length; j++) {
          if (g.models[j].id === model) return { group: g, model: g.models[j] }
        }
      }
      return null
    }

    function resolveModelChoice(pref, models) {
      if (!models) return null
      var base = null
      if (pref && pref.provider && pref.model) {
        var hit = findModelInfo(models, pref.provider, pref.model)
        if (hit) base = { provider: pref.provider, model: pref.model, info: hit.model, groupName: hit.group.name, isDefault: false }
      }
      if (!base && models.default && models.default.provider && models.default.model) {
        var dh = findModelInfo(models, models.default.provider, models.default.model)
        base = {
          provider: models.default.provider, model: models.default.model,
          info: dh ? dh.model : null, groupName: dh ? dh.group.name : models.default.provider,
          isDefault: true, preferredEffort: models.default.reasoningEffort || '',
        }
      }
      if (!base) {
        // Last resort: the first listed model.
        for (var gi = 0; gi < models.groups.length && !base; gi++) {
          var g = models.groups[gi]
          if (g.models.length) base = { provider: g.id, model: g.models[0].id, info: g.models[0], groupName: g.name, isDefault: false }
        }
      }
      if (!base) return null
      var info = base.info
      var effort = base.isDefault ? (base.preferredEffort || '') : ''
      var efforts = info && info.reasoning && Array.isArray(info.reasoning.efforts) ? info.reasoning.efforts : []
      if (efforts.length) {
        var ids = efforts.map(function (e) { return e.id })
        if (!effort && pref && pref.reasoningEffort && !base.isDefault) effort = pref.reasoningEffort
        if (!effort && base.isDefault && models.default && models.default.reasoningEffort) effort = models.default.reasoningEffort
        if (!effort) effort = (info.reasoning && info.reasoning.defaultEffort) || ids[0]
        if (ids.indexOf(effort) === -1) effort = (info.reasoning && info.reasoning.defaultEffort) || ids[0]
      } else {
        effort = ''
      }
      var effortName = ''
      for (var ei = 0; ei < efforts.length; ei++) if (efforts[ei].id === effort) effortName = efforts[ei].name
      var modelName = info ? info.name : base.model
      var label = base.groupName + ' / ' + modelName + (effortName ? ' · ' + effortName : '')
      return {
        provider: base.provider, model: base.model, reasoningEffort: effort || undefined,
        label: label, groupName: base.groupName, modelName: modelName, effortName: effortName,
        efforts: efforts, isDefault: base.isDefault, info: info,
      }
    }

    function modelPayloadOf(resolved) {
      var out = { provider: resolved.provider, model: resolved.model, label: resolved.label }
      if (resolved.reasoningEffort) out.reasoningEffort = resolved.reasoningEffort
      return out
    }

    function ModelPicker(props) {
      var models = props.models
      var resolved = resolveModelChoice(props.pref, models)
      if (!resolved) {
        return h('div', { className: 'iw-model iw-model-empty' },
          h(Icon, { name: 'alert', size: 15 }),
          h('span', null, (models && models.error) || M.modelNone))
      }
      function onModel(e) {
        var value = e.target.value
        if (value === '__default__') { props.onChange(null); return }
        var parts = value.split('\u0001')
        var chosenProvider = decodeURIComponent(parts[0])
        var chosenModel = decodeURIComponent(parts[1])
        var hit = findModelInfo(models, chosenProvider, chosenModel)
        if (!hit) { props.onChange(null); return }
        var efforts = hit.model.reasoning && hit.model.reasoning.efforts ? hit.model.reasoning.efforts : []
        var effort = ''
        if (efforts.length) effort = hit.model.reasoning.defaultEffort || efforts[0].id
        var next = { provider: chosenProvider, model: chosenModel }
        if (effort) next.reasoningEffort = effort
        // Re-derive the label through the same resolver.
        props.onChange(next)
      }
      function onEffort(e) {
        var next = { provider: resolved.provider, model: resolved.model, reasoningEffort: e.target.value }
        props.onChange(next)
      }
      var optionValue = encodeURIComponent(resolved.provider) + '\u0001' + encodeURIComponent(resolved.model)
      var groups = []
      if (models && models.default && models.default.provider) {
        var def = resolveModelChoice(null, models)
        groups.push(h('option', { key: '__default__', value: '__default__' },
          M.modelFollowDefault + (def ? '（' + def.label + '）' : '')))
      }
      if (models && Array.isArray(models.groups)) {
        models.groups.forEach(function (g) {
          groups.push(h('optgroup', { key: 'g:' + g.id, label: g.name },
            g.models.map(function (m) {
              return h('option', { key: g.id + ':' + m.id, value: encodeURIComponent(g.id) + '\u0001' + encodeURIComponent(m.id) }, m.name)
            })))
        })
      }
      if (!resolved.isDefault && !resolved.info) {
        // Keep a custom selection visible even when the catalogue omits it.
        groups.push(h('option', { key: '__current__', value: optionValue }, resolved.label))
      }
      return h('div', { className: 'iw-model' },
        h('label', { className: 'iw-model-part' },
          h('span', { className: 'iw-model-cap' }, M.modelLabel),
          h('select', {
            className: 'iw-select iw-model-select', value: optionValue, disabled: props.disabled,
            onChange: onModel, 'aria-label': M.modelLabel,
          }, groups)),
        resolved.efforts.length > 0 ? h('label', { className: 'iw-model-part iw-model-effort' },
          h('span', { className: 'iw-model-cap' }, M.modelEffort),
          h('select', {
            className: 'iw-select iw-select-sm', value: resolved.reasoningEffort || '', disabled: props.disabled,
            onChange: onEffort, 'aria-label': M.modelEffort,
          }, resolved.efforts.map(function (e) {
            return h('option', { key: e.id, value: e.id }, e.name)
          }))) : null,
        models && models.error && models.groups && models.groups.length ? h('span', { className: 'iw-model-warn' }, M.modelError + models.error) : null)
    }

    // ---------------------------------------------------------------------
    // Wall store: optimistic local state + serial, revision-checked saves
    // ---------------------------------------------------------------------

    function useWallStore() {
      var st = useState('loading'), status = st[0], setStatus = st[1]
      var w = useState(null), wall = w[0], setWall = w[1]
      var ms = useState(null), models = ms[0], setModels = ms[1]
      var es = useState(''), loadError = es[0], setLoadError = es[1]
      var sv = useState('idle'), saveState = sv[0], setSaveState = sv[1]
      var se = useState(''), saveError = se[0], setSaveError = se[1]
      var cf = useState(false), conflict = cf[0], setConflict = cf[1]
      var wallRef = useRef(null)
      var statusRef = useRef('loading')
      var revRef = useRef(0)
      var dirtyRef = useRef(false)
      var savingRef = useRef(false)
      var timerRef = useRef(null)
      var retryRef = useRef(null)
      var flushRef = useRef(null)
      var aliveRef = useRef(true)

      function setLocal(next) { wallRef.current = next; if (aliveRef.current) setWall(next) }

      function schedule(delay) {
        if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
        timerRef.current = setTimeout(function () {
          timerRef.current = null
          if (flushRef.current) flushRef.current()
        }, Math.max(0, delay == null ? 180 : delay))
      }

      async function flushNow() {
        if (savingRef.current || !dirtyRef.current) return
        if (statusRef.current !== 'ready') return
        if (retryRef.current) { clearTimeout(retryRef.current); retryRef.current = null }
        savingRef.current = true
        dirtyRef.current = false
        if (aliveRef.current) { setSaveState('saving'); setSaveError('') }
        var snapshot = wallRef.current
        try {
          var data = await apiJson('/state', { method: 'PUT', body: JSON.stringify({ rev: revRef.current, wall: snapshot }) })
          revRef.current = Math.max(revRef.current || 0, data.wall.rev)
          var current = wallRef.current
          // Keep any edits made while the request was in flight; only take the new revision.
          setLocal(Object.assign({}, current, { rev: data.wall.rev }))
          savingRef.current = false
          if (aliveRef.current) setSaveState(dirtyRef.current ? 'saving' : 'saved')
          if (dirtyRef.current) schedule(30)
        } catch (error) {
          savingRef.current = false
          if (error && error.status === 409) {
            try {
              var boot = await apiJson('/bootstrap')
              revRef.current = boot.wall.rev
              dirtyRef.current = false
              setLocal(boot.wall)
              if (boot.models) setModels(boot.models)
              if (aliveRef.current) { setSaveState('idle'); setConflict(true) }
            } catch (e2) {
              if (aliveRef.current) { setSaveState('error'); setSaveError(e2 && e2.message || '') }
            }
            return
          }
          dirtyRef.current = true
          if (aliveRef.current) { setSaveState('error'); setSaveError(error && error.message || '') }
          // Client-side rejections will not get better by retrying; transient
          // failures get another go on their own.
          var permanent = error && error.status && error.status >= 400 && error.status < 500
          if (!permanent) {
            retryRef.current = setTimeout(function () {
              retryRef.current = null
              if (flushRef.current) flushRef.current()
            }, 3500)
          }
        }
      }
      flushRef.current = flushNow

      async function load() {
        if (aliveRef.current) { setStatus('loading'); setLoadError('') }
        statusRef.current = 'loading'
        try {
          var boot = await apiJson('/bootstrap')
          revRef.current = boot.wall.rev
          dirtyRef.current = false
          setLocal(boot.wall)
          if (aliveRef.current) { setModels(boot.models); setSaveState('idle'); setConflict(false) }
          statusRef.current = 'ready'
          if (aliveRef.current) setStatus('ready')
        } catch (error) {
          statusRef.current = 'error'
          if (aliveRef.current) {
            setLoadError(error && error.status === 401 ? M.loadAuth : ((error && error.message) || ''))
            setStatus('error')
          }
        }
      }

      function updateWall(mutator, options) {
        if (!wallRef.current) return
        var prev = wallRef.current
        var next = typeof mutator === 'function' ? mutator(prev) : mutator
        if (!next || next === prev) return
        setLocal(next)
        dirtyRef.current = true
        if (aliveRef.current) { setSaveState('saving'); setSaveError('') }
        schedule(options && options.immediate ? 0 : 160)
      }

      function adoptExternal(note, rev) {
        if (!wallRef.current || !note || !note.id) return
        if (typeof rev === 'number' && rev > revRef.current) revRef.current = rev
        var exists = wallRef.current.notes.some(function (n) { return n.id === note.id })
        if (exists) return
        updateWall(function (w) { return Object.assign({}, w, { notes: w.notes.concat([note]) }) }, { immediate: true })
      }

      useEffect(function () {
        aliveRef.current = true
        load()
        return function () {
          aliveRef.current = false
          if (timerRef.current) clearTimeout(timerRef.current)
          if (retryRef.current) clearTimeout(retryRef.current)
        }
      }, [])

      return {
        status: status, wall: wall, models: models, loadError: loadError,
        saveState: saveState, saveError: saveError, conflict: conflict,
        retryLoad: load, updateWall: updateWall, adoptExternal: adoptExternal, dismissConflict: function () { setConflict(false) },
      }
    }

    function sortNotes(list, sort) {
      var arr = list.slice()
      arr.sort(function (a, b) {
        if ((a.pinned === true) !== (b.pinned === true)) return a.pinned === true ? -1 : 1
        var ta = Date.parse(a.createdAt) || 0
        var tb = Date.parse(b.createdAt) || 0
        var order = sort === 'old' ? ta - tb : tb - ta
        if (order !== 0) return order
        return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0)
      })
      return arr
    }

    function estimateHeight(note) {
      var lines = Math.max(2, Math.ceil(normText(note.text).length / 18))
      var base = 118 + Math.min(lines, 12) * 24
      if (hasPrompt(note) || pendingOf(note)) base += 112
      if (note.tags && note.tags.length) base += 34
      return Math.min(base, 520)
    }

    function computeLayout(notes, wallWidth, sort) {
      var PAD = 28, GAP = 22, MIN = 248
      var width = Math.max(280, wallWidth || 1000)
      var inner = width - PAD * 2
      var cols = Math.max(1, Math.floor((inner + GAP) / (MIN + GAP)))
      var colW = Math.floor((inner - GAP * (cols - 1)) / cols)
      var heights = []
      for (var i = 0; i < cols; i++) heights.push(PAD)
      var sorted = sortNotes(notes, sort)
      var positions = {}
      for (var k = 0; k < sorted.length; k++) {
        var n = sorted[k]
        var best = 0
        for (var c = 1; c < cols; c++) if (heights[c] < heights[best] - 0.5) best = c
        var hEst = estimateHeight(n)
        positions[n.id] = { x: PAD + best * (colW + GAP), y: heights[best] }
        heights[best] += hEst + GAP
      }
      var maxH = PAD
      for (var q = 0; q < cols; q++) if (heights[q] > maxH) maxH = heights[q]
      return { positions: positions, height: Math.max(maxH + PAD - GAP, 340), colW: colW, cols: cols }
    }

    function placeNewNote(all, note, wallWidth, sort) {
      var m = computeLayout(all, wallWidth, sort)
      var p = m.positions[note.id] || { x: 28, y: 28 }
      var my = p.y, tries = 0, mustEnd = m.height - 100
      while (tries < 40) {
        var clash = false
        for (var i = 0; i < all.length; i++) {
          var o = all[i]
          if (!o || !o.pos || o.archived) continue
          if (Math.abs(o.pos.x - p.x) < m.colW * 0.6 && my < o.pos.y + estimateHeight(o) + 10 && my + estimateHeight(note) + 10 > o.pos.y) { clash = true; break }
        }
        if (!clash) break
        my += 30
        tries++
      }
      if (tries >= 40) my = Math.max(my, mustEnd)
      return { x: Math.round(p.x), y: Math.round(Math.max(0, my)) }
    }

    // ---------------------------------------------------------------------
    // Icons & paper
    // ---------------------------------------------------------------------

    var ICON_PATHS = {
      plus: ['M12 5v14', 'M5 12h14'],
      search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M20 20l-4.2-4.2'],
      x: ['M6 6l12 12', 'M18 6L6 18'],
      sparkle: ['M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.5l-1.9-5.4L5 10.2l5.1-1.9L12 3z', 'M19 15.5l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7.7-1.9z'],
      pin: ['M9 4h6l-1 5 3 3H7l3-3-1-5z', 'M12 12v8'],
      archive: ['M4 8h16v12H4z', 'M3 4h18v4H3z', 'M9 12h6'],
      import: ['M12 3v12', 'M7 10l5 5 5-5', 'M4 19h16'],
      export: ['M12 16V4', 'M7 9l5-5 5 5', 'M4 20h16'],
      edit: ['M4 20h4L19 9l-4-4L4 16v4z', 'M13.5 6.5l4 4'],
      trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13', 'M10 11v6', 'M14 11v6'],
      copy: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'],
      send: ['M21 3L10 14', 'M21 3l-7 18-4-7-7-4 18-7z'],
      check: ['M5 12l5 5 9-10'],
      'arrow-right': ['M5 12h14', 'M13 6l6 6-6 6'],
      'arrow-left': ['M19 12H5', 'M11 6l-6 6 6 6'],
      refresh: ['M20 11a8 8 0 1 0-2.3 6.1', 'M20 4v7h-7'],
      alert: ['M12 4l9 16H3L12 4z', 'M12 10v4', 'M12 17h.01'],
      tag: ['M20 12l-8 8-8-8V4h8l8 8z', 'M8 8h.01'],
      clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 7v5l3 2'],
      restore: ['M4 12a8 8 0 1 0 2.3-5.6', 'M4 4v5h5'],
      undo: ['M9 14L4 9l5-5', 'M4 9h10a6 6 0 0 1 0 12h-4'],
      mic: ['M12 4a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3z', 'M5.5 11a6.5 6.5 0 0 0 13 0', 'M12 17.5V21', 'M9 21h6'],
      stop: ['M7 7h10v10H7z'],
    }

    function Icon(props) {
      var raw = ICON_PATHS[props.name] || ICON_PATHS.alert
      var paths = Array.isArray(raw) ? raw : [raw]
      var size = props.size || 18
      return h('svg', {
        className: 'iw-ic' + (props.className ? ' ' + props.className : ''),
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': 'true', focusable: 'false',
      }, paths.map(function (d, i) { return h('path', { key: i, d: d }) }))
    }

    function Swatches(props) {
      return h('div', { className: 'iw-swatches', role: 'group', 'aria-label': M.paperColor },
        COLORS.map(function (c) {
          return h('button', {
            key: c, type: 'button', title: M.colorNames[c], 'aria-label': M.colorNames[c],
            'aria-pressed': props.value === c,
            className: 'iw-swatch iw-p-' + c + (props.value === c ? ' is-on' : ''),
            onClick: function () { props.onChange(c) },
          }, props.value === c ? h(Icon, { name: 'check', size: 13 }) : null)
        }))
    }

    function NoteCard(props) {
      var note = props.note
      var editingState = useState(false), editing = editingState[0], setEditing = editingState[1]
      var draftState = useState(note.text), draft = draftState[0], setDraft = draftState[1]
      var tagEditState = useState(false), tagEditing = tagEditState[0], setTagEditing = tagEditState[1]
      var tagInputState = useState(''), tagInput = tagInputState[0], setTagInput = tagInputState[1]
      var snapRef = useRef(null)
      var cardRef = useRef(null)
      var version = currentVersionOf(note)
      var pending = pendingOf(note)
      var changed = sourceChanged(note)
      var tags = Array.isArray(note.tags) ? note.tags : []

      useEffect(function () { if (!editing) setDraft(note.text) }, [note.text, editing])

      function beginEdit() {
        setDraft(note.text)
        snapRef.current = { color: note.color, tags: tags.slice(), updatedAt: note.updatedAt }
        setEditing(true)
        setTagEditing(false)
        setTagInput('')
      }
      function handleSave() {
        var t = normText(draft).trim()
        if (!t) { props.toast(M.emptySave, 'warn'); return }
        if (t !== note.text) props.patch(note.id, { text: t, updatedAt: nowIso() })
        snapRef.current = null
        setEditing(false)
      }
      function cancelEdit() {
        var snap = snapRef.current
        if (snap) {
          var sameColor = snap.color === note.color
          var sameTags = snap.tags.length === tags.length && snap.tags.every(function (t, i) { return t === tags[i] })
          if (!sameColor || !sameTags) props.patch(note.id, { color: snap.color, tags: snap.tags, updatedAt: snap.updatedAt })
          snapRef.current = null
        }
        setDraft(note.text)
        setEditing(false)
        setTagEditing(false)
        setTagInput('')
      }
      function addTag() {
        var tag = stripHash(tagInput)
        if (!tag) { setTagEditing(false); return }
        if (tags.indexOf(tag) === -1 && tags.length < 24) {
          props.patch(note.id, { tags: tags.concat([tag]), updatedAt: nowIso() })
        }
        setTagInput('')
      }
      function removeTag(tag) {
        props.patch(note.id, { tags: tags.filter(function (t) { return t !== tag }), updatedAt: nowIso() })
      }
      function onTextKeyDown(e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); handleSave() }
        else if (e.key === 'Escape' && editing) { e.preventDefault(); cancelEdit() }
      }
      function onPointerDown(e) {
        if (editing) return
        if (e.button !== 0) return
        if (e.target && e.target.closest && e.target.closest('button, a, input, textarea, select, label')) return
        var el = cardRef.current
        if (!el) return
        var startX = e.clientX, startY = e.clientY
        var rect = el.getBoundingClientRect()
        var parent = el.parentElement ? el.parentElement.getBoundingClientRect() : null
        if (!parent) return
        var originLeft = rect.left - parent.left
        var originTop = rect.top - parent.top
        var nx = originLeft, ny = originTop, moved = false
        function move(ev) {
          var dx = ev.clientX - startX, dy = ev.clientY - startY
          if (!moved && Math.sqrt(dx * dx + dy * dy) < 5) return
          if (!moved) {
            moved = true
            el.classList.add('iw-dragging')
            document.body.classList.add('iw-dragging-body')
          }
          if (ev.cancelable) ev.preventDefault()
          nx = clamp(originLeft + dx, 0, Math.max(0, parent.width - rect.width))
          ny = Math.max(0, originTop + dy)
          el.style.left = nx + 'px'
          el.style.top = ny + 'px'
        }
        function up() {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          window.removeEventListener('pointercancel', up)
          if (!moved) return
          el.classList.remove('iw-dragging')
          document.body.classList.remove('iw-dragging-body')
          props.patch(note.id, { pos: { x: Math.round(nx), y: Math.round(ny) } })
        }
        window.addEventListener('pointermove', move, { passive: false })
        window.addEventListener('pointerup', up)
        window.addEventListener('pointercancel', up)
      }

      var cls = 'iw-note iw-p-' + (COLORS.indexOf(note.color) === -1 ? 'butter' : note.color)
        + (editing ? ' iw-editing' : '') + (note.pinned ? ' is-pinned' : '') + (props.isNew ? ' iw-is-new' : '')

      var tools = editing ? null : h('div', { className: 'iw-note-tools' },
        h('button', {
          type: 'button', className: 'iw-tool' + (note.pinned ? ' is-on' : ''), title: note.pinned ? M.unpin : M.pin,
          'aria-label': note.pinned ? M.unpin : M.pin, 'aria-pressed': !!note.pinned,
          onClick: function () { props.patch(note.id, { pinned: !note.pinned, updatedAt: nowIso() }) },
        }, h(Icon, { name: 'pin', size: 14 })),
        h('button', { type: 'button', className: 'iw-tool', title: M.editTip, 'aria-label': M.edit, onClick: beginEdit }, h(Icon, { name: 'edit', size: 14 })),
        h('button', { type: 'button', className: 'iw-tool', title: M.archiveNote, 'aria-label': M.archiveNote, onClick: function () { props.archive(note.id) } }, h(Icon, { name: 'archive', size: 14 })),
        h('button', { type: 'button', className: 'iw-tool iw-tool-danger', title: M.delete, 'aria-label': M.delete, onClick: function () { props.remove(note.id) } }, h(Icon, { name: 'trash', size: 14 })))

      var tagRow = (tags.length || tagEditing || editing) ? h('div', { className: 'iw-tags' },
        tags.map(function (tag) {
          if (editing || tagEditing) {
            return h('span', { key: tag, className: 'iw-tag iw-tag-editing' }, '#' + tag,
              h('button', { type: 'button', 'aria-label': M.tagRemove + ' ' + tag, title: M.tagRemove, onClick: function () { removeTag(tag) } }, h(Icon, { name: 'x', size: 11 })))
          }
          return h('button', {
            key: tag, type: 'button', className: 'iw-tag', title: M.tagTip,
            onClick: function (e) { e.stopPropagation(); props.onTagClick(tag) },
          }, '#' + tag)
        }),
        editing || tagEditing ? h('span', { className: 'iw-tag-add' },
          h('input', {
            type: 'text', value: tagInput, maxLength: 32, placeholder: M.tagAddPlaceholder, 'aria-label': M.tagAdd,
            onChange: function (e) { setTagInput(e.target.value) },
            onKeyDown: function (e) {
              if (e.key === 'Enter') { e.preventDefault(); addTag() }
              else if (e.key === 'Escape') { setTagInput(''); setTagEditing(false) }
            },
            onBlur: function () { if (tagInput.trim()) addTag(); else setTagEditing(false) },
          })) : h('button', { type: 'button', className: 'iw-tag-add-btn', title: M.tagAdd, onClick: function () { setTagEditing(true) } },
          h(Icon, { name: 'plus', size: 11 }), M.tagAdd)) : h('button', {
          type: 'button', className: 'iw-tag-add-btn iw-tag-add-hidden', title: M.tagAdd, onClick: function () { setTagEditing(true) },
        }, h(Icon, { name: 'tag', size: 11 }), M.tagAdd)

      var promptBlock = version ? h('div', { className: 'iw-prompt-card' },
        h('button', { type: 'button', className: 'iw-prompt-head', onClick: function () { props.openStudio(note.id) }, title: M.promptOpen },
          h(Icon, { name: 'sparkle', size: 14 }),
          h('span', { className: 'iw-prompt-title' }, M.promptLabel),
          h('span', { className: 'iw-prompt-by' }, version.model && version.model.label ? version.model.label : '') ),
        h('p', { className: 'iw-prompt-snippet', onClick: function () { props.openStudio(note.id) } }, version.text),
        changed ? h('div', { className: 'iw-changed' }, h(Icon, { name: 'alert', size: 12 }), h('span', null, M.changedAfter)) : null,
        h('div', { className: 'iw-prompt-foot' },
          h('button', { type: 'button', className: 'iw-chipbtn', onClick: function () { props.onCopy(version.text) } }, h(Icon, { name: 'copy', size: 13 }), M.copy),
          h('button', { type: 'button', className: 'iw-chipbtn', onClick: function () { props.onUse(version.text) } }, h(Icon, { name: 'send', size: 13 }), M.useDSH),
          h('button', { type: 'button', className: 'iw-chipbtn iw-chipbtn-ghost iw-push', onClick: function () { props.openStudio(note.id) } }, M.promptOpen, h(Icon, { name: 'arrow-right', size: 12 })))) : null

      var pendingBlock = pending ? h('div', { className: 'iw-pending-card' },
        h('div', { className: 'iw-pending-copy' },
          h('strong', null, M.moreQuestions(pending.questions.length)),
          h('span', null, M.qaPendingSub)),
        h('button', { type: 'button', className: 'iw-btn iw-btn-small iw-btn-ink', onClick: function () { props.openQA(note.id) } }, version ? M.resume : M.answering)) : null

      var optimizeBlock = (!version && !pending) ? h('div', { className: 'iw-optimize-row' },
        h('button', { type: 'button', className: 'iw-btn iw-btn-spark', onClick: function () { props.startOptimize(note.id) } },
          h(Icon, { name: 'sparkle', size: 15 }), M.optimize),
        h('span', { className: 'iw-optimize-hint' }, M.noPromptYet)) : null

      return h('article', {
        ref: cardRef, className: cls, style: props.style, 'data-note-id': note.id,
        onPointerDown: onPointerDown, 'aria-label': T('灵感纸条', 'Inspiration note') + ' ' + fmtShortDate(note.createdAt),
      },
        h('span', { className: 'iw-tape', 'aria-hidden': 'true' }),
        h('header', { className: 'iw-note-head' },
          h('span', { className: 'iw-note-date' }, fmtDateTime(note.createdAt)),
          version ? h('span', { className: 'iw-badge iw-badge-done' }, h(Icon, { name: 'check', size: 11 }), M.promptBadge)
            : (pending ? h('span', { className: 'iw-badge iw-badge-pending' }, M.pendingBadge) : null),
          tools),
        editing ? h('textarea', {
          className: 'iw-note-edit', value: draft, maxLength: MAX_TEXT, autoFocus: true,
          'aria-label': M.edit,
          onChange: function (e) { setDraft(e.target.value) }, onKeyDown: onTextKeyDown,
          ref: function (el) { if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight + 2, 420) + 'px' } },
        }) : h('div', { className: 'iw-note-text', onDoubleClick: function (e) { e.preventDefault(); beginEdit() }, title: M.dblClickTip }, note.text),
        tagRow,
        editing ? h('div', { className: 'iw-edit-panel' },
          h('div', { className: 'iw-edit-row' }, h('span', { className: 'iw-edit-cap' }, M.paperColor), h(Swatches, { value: note.color, onChange: function (c) { props.patch(note.id, { color: c, updatedAt: nowIso() }) } })),
          h('div', { className: 'iw-edit-actions' },
            h('button', { type: 'button', className: 'iw-btn iw-btn-small iw-btn-ghost', onClick: cancelEdit }, M.cancel),
            h('button', { type: 'button', className: 'iw-btn iw-btn-small iw-btn-ink', onClick: handleSave }, h(Icon, { name: 'check', size: 13 }), M.save))) : null,
        version ? promptBlock : null,
        pendingBlock,
        optimizeBlock)
    }

    // ---------------------------------------------------------------------
    // Prompt studio
    // ---------------------------------------------------------------------

    function useCloseOnEscape(onClose) {
      useEffect(function () {
        function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); onClose() } }
        window.addEventListener('keydown', onKey)
        return function () { window.removeEventListener('keydown', onKey) }
      }, [onClose])
    }

    function PromptStudio(props) {
      var note = props.note
      var versions = note.prompt && Array.isArray(note.prompt.versions) ? note.prompt.versions : []
      var current = currentVersionOf(note)
      var draftState = useState(current ? current.text : ''), draft = draftState[0], setDraft = draftState[1]
      var busyState = useState(''), busy = busyState[0], setBusy = busyState[1]
      var errState = useState(''), err = errState[0], setErr = errState[1]
      var aliveRef = useRef(true)
      var ctrlRef = useRef(null)
      var curId = current ? current.id : ''
      var dirty = draft.trim() !== (current ? current.text : '')

      useEffect(function () {
        setDraft(current ? current.text : '')
        setErr('')
      }, [curId])
      useEffect(function () {
        aliveRef.current = true
        return function () { aliveRef.current = false; if (ctrlRef.current) ctrlRef.current.abort() }
      }, [])
      useCloseOnEscape(requestClose)

      function requestClose() {
        if (dirty && !window.confirm(M.unsavedClose)) return
        props.onClose()
      }

      function appendVersion(text, label, modelObj) {
        var v = {
          id: uid('v'), text: text, createdAt: nowIso(),
          model: modelObj || { provider: 'manual', model: 'manual', label: label || T('手动编辑', 'Edited by hand') },
          sourceText: note.text,
        }
        props.patch(note.id, { prompt: { versions: versions.concat([v]), currentVersionId: v.id } })
        return v
      }
      function saveEdits() {
        var t = draft.trim()
        if (!t) { props.toast(T('提示词不能为空', 'The prompt cannot be empty'), 'warn'); return }
        if (current && t === current.text) return
        appendVersion(t, '', { provider: (current && current.model && current.model.provider) || 'manual', model: (current && current.model && current.model.model) || 'manual', label: T('手动编辑', 'Edited by hand') })
        props.toast(T('已保存为新的版本', 'Saved as a new version'), 'ok')
      }
      function regenerate() {
        if (busy) return
        if (!current || !current.text) { props.toast(T('还没有可以改的提示词。', 'There is no prompt to revise yet.'), 'warn'); return }
        if (dirty && !window.confirm(T('提示词还有修改没保存。仍要让它先问问你想改哪里吗？', 'Your prompt edits are unsaved. Still let AI ask what you want to change?'))) return
        if (props.onRevise) props.onRevise(note.id, current.id)
      }
      function pickVersion(v) {
        if (busy) return
        if (current && v.id === current.id) return
        if (dirty && !window.confirm(T('提示词还有修改没保存，仍要切换版本吗？', 'Your prompt edits are unsaved. Switch versions anyway?'))) return
        props.patch(note.id, { prompt: { versions: versions, currentVersionId: v.id } })
      }

      var listed = versions.slice().reverse()
      return h('div', { className: 'iw-backdrop', onMouseDown: function (e) { if (e.target === e.currentTarget) requestClose() } },
        h('div', { className: 'iw-modal iw-studio', role: 'dialog', 'aria-modal': 'true', 'aria-label': T('提示词工坊', 'Prompt studio') },
          h('div', { className: 'iw-studio-main' },
            h('div', { className: 'iw-modal-top' },
              h('div', null,
                h('div', { className: 'iw-eyebrow' }, h(Icon, { name: 'sparkle', size: 13 }), ' ', T('灵感妙记墙 · 提示词工坊', 'Inspiration wall · Prompt studio')),
                h('h2', { className: 'iw-modal-title' }, T('把好想法，说清楚', 'Say it clearly'))),
              h('button', { type: 'button', className: 'iw-iconbtn', 'aria-label': T('关闭', 'Close'), title: T('关闭', 'Close'), onClick: requestClose }, h(Icon, { name: 'x', size: 18 }))),
            h('div', { className: 'iw-studio-meta' },
              current ? h('span', { className: 'iw-meta-pill' }, h(Icon, { name: 'clock', size: 12 }) || null,
                T('当前版本', 'Current') + ' · ' + fmtDateTime(current.createdAt) + (current.model && current.model.label ? ' · ' + current.model.label : '')) : null,
              note.text ? h('span', { className: 'iw-meta-note' }, T('源灵感', 'Source') + '：' + normText(note.text).replace(/\s+/g, '').slice(0, 26) + (normText(note.text).length > 26 ? '…' : '')) : null),
            h('label', { className: 'iw-srlabel', htmlFor: 'iw-studio-text' }, T('提示词内容', 'Prompt text')),
            h('textarea', {
              id: 'iw-studio-text', className: 'iw-studio-text', value: draft, spellCheck: false,
              onChange: function (e) { setDraft(e.target.value); setErr('') },
              onKeyDown: function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); saveEdits() } },
            }),
            err ? h('div', { className: 'iw-inline-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, err)) : null,
            h('div', { className: 'iw-studio-model' },
              h(ModelPicker, { models: props.models, pref: props.modelPref, onChange: props.onChangeModel, disabled: !!busy }),
              h('span', { className: 'iw-model-tip' }, T('仅影响“换一版”', 'Used for “another draft” only'))),
            h('div', { className: 'iw-studio-actions' },
              h('button', {
                type: 'button', className: 'iw-btn iw-btn-ghost', disabled: !!busy || !current || draft.trim() === current.text,
                onClick: saveEdits, title: T('Ctrl+S 保存', 'Ctrl+S to save'),
              }, h(Icon, { name: 'check', size: 14 }), T('保存修改', 'Save edits')),
              h('button', {
                type: 'button', className: 'iw-btn iw-btn-ghost', disabled: !!busy, onClick: regenerate,
              }, busy === 'again' ? h('span', { className: 'iw-spin' }) : h(Icon, { name: 'refresh', size: 14 }),
                busy === 'again' ? T('正在重写…', 'Rewriting…') : T('换一版', 'Revise it')),
              h('div', { className: 'iw-grow' }),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ghost', disabled: !draft.trim(), onClick: function () { props.onCopy(draft.trim()) } },
                h(Icon, { name: 'copy', size: 14 }), T('复制', 'Copy')),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ink', disabled: !draft.trim(), onClick: function () { props.onUse(draft.trim()) } },
                h(Icon, { name: 'send', size: 14 }), T('在 DSH 中使用', 'Use in DSH')))),
          h('aside', { className: 'iw-studio-side' },
            h('div', { className: 'iw-side-title' }, T('版本记录', 'Versions'), h('span', { className: 'iw-count' }, String(versions.length))),
            h('div', { className: 'iw-versions' },
              listed.map(function (v, idx) {
                var isOn = current && v.id === current.id
                return h('button', {
                  key: v.id, type: 'button', className: 'iw-ver' + (isOn ? ' is-on' : ''), 'aria-pressed': !!isOn,
                  disabled: !!busy, onClick: function () { pickVersion(v) },
                },
                  h('div', { className: 'iw-ver-top' }, h('span', null, 'v' + (versions.length - idx)), h('span', null, fmtDateTime(v.createdAt))),
                  h('div', { className: 'iw-ver-by' }, (v.model && v.model.label) || ''),
                  h('div', { className: 'iw-ver-snippet' }, v.text.slice(0, 90) + (v.text.length > 90 ? '…' : '')),
                  sourceChanged({ text: note.text, prompt: note.prompt }) && v.id === current.id
                    ? h('div', { className: 'iw-ver-warn' }, T('原文后来改过，这一版仍是按旧原文写的', 'The source changed after this version was written')) : null)
              })),
            h('p', { className: 'iw-side-foot' }, T('原文会一直保留；每一次重写都会留下旧版本。', 'Your original note is always kept, and every rewrite leaves the old versions here.')))))
    }

    // ---------------------------------------------------------------------
    // ---------------------------------------------------------------------
    // One question at a time — prompt grilling and prompt revision interviews
    // ---------------------------------------------------------------------

    function QADialog(props) {
      return h(InterviewDialog, Object.assign({}, props, { mode: 'grill' }))
    }

    function InterviewDialog(props) {
      var mode = props.mode === 'revise' ? 'revise' : 'grill'
      var isRevise = mode === 'revise'
      var maxCap = isRevise ? REVISE_MAX_ROUNDS : GRILL_MAX_ROUNDS
      var note = props.note
      var baseVersion = isRevise ? props.currentVersion : null
      var baseVersionId = baseVersion ? baseVersion.id : ''
      var pending0 = note.pending
      var initialPending = pending0 && pending0.flow === mode && pending0.question && pending0.question.question
        && (!isRevise || pending0.baseVersionId === baseVersionId) ? pending0 : null
      var initialRef = useRef(initialPending)
      var initial = initialRef.current
      var questionState = useState(initial ? initial.question : null), question = questionState[0], setQuestion = questionState[1]
      var historyState = useState(initial && Array.isArray(initial.history) ? initial.history : []), history = historyState[0], setHistory = historyState[1]
      var answerState = useState(''), answer = answerState[0], setAnswer = answerState[1]
      var phaseState = useState(initial ? 'qa' : 'loading'), phase = phaseState[0], setPhase = phaseState[1]
      var roundState = useState(initial ? (initial.round || 1) : 1), round = roundState[0], setRound = roundState[1]
      var maxState = useState(initial ? Math.min(maxCap, initial.maxRounds || maxCap) : maxCap), maxRounds = maxState[0], setMaxRounds = maxState[1]
      var errState = useState(''), err = errState[0], setErr = errState[1]
      var busyState = useState(initial ? '' : (isRevise
        ? T('AI 正在读这一版提示词，想该先从哪里问起…', 'AI is reading this version and thinking where to begin…')
        : T('AI 正在读你的灵感，想第一个问题…', 'AI is reading your idea and thinking of the first question…'))), busyMsg = busyState[0], setBusyMsg = busyState[1]
      var aliveRef = useRef(true)
      var ctrlRef = useRef(null)
      var noteRef = useRef(note); noteRef.current = note
      var usedModelRef = useRef(null)
      var retryRef = useRef(null)

      useCloseOnEscape(function () { props.onClose() })
      useEffect(function () {
        aliveRef.current = true
        if (!initialRef.current) runAsk([], 0)
        return function () { aliveRef.current = false; if (ctrlRef.current) ctrlRef.current.abort() }
      }, [])

      function pairs(hist) {
        return (hist || []).map(function (item) {
          return { question: String(item && item.question || ''), answer: String(item && item.answer || '') }
        })
      }
      function pickModel() {
        var resolved = resolveModelChoice(props.modelPref, props.models)
        usedModelRef.current = resolved ? { provider: resolved.provider, model: resolved.model, label: resolved.label } : null
        return resolved ? modelPayloadOf(resolved) : undefined
      }
      function persist(q, hist, roundOut, maxOut) {
        var resolved = usedModelRef.current
        var p = {
          flow: mode,
          question: { id: (q && q.id) || ('q' + (hist.length + 1)), question: q.question, options: Array.isArray(q.options) ? q.options : [] },
          history: pairs(hist),
          round: roundOut || (hist.length + 1),
          maxRounds: maxOut || maxCap,
          askedAt: nowIso(),
        }
        if (isRevise) p.baseVersionId = baseVersionId
        if (resolved) p.model = { provider: resolved.provider, model: resolved.model, label: resolved.label }
        props.patch(noteRef.current.id, { pending: p })
      }
      function fail(e, ctrl) {
        if (!aliveRef.current || ctrl !== ctrlRef.current) return
        if (e && e.name === 'AbortError') return
        setErr((e && e.message) || T('没连上模型，请稍后再试。', 'The model could not be reached. Please try again.'))
        setPhase('error')
      }
      function runAsk(hist, count) {
        if (!aliveRef.current) return
        if (ctrlRef.current) ctrlRef.current.abort()
        var ctrl = new AbortController(); ctrlRef.current = ctrl
        setPhase('loading'); setErr(''); setQuestion(null)
        setBusyMsg(count === 0
          ? (isRevise ? T('AI 正在读这一版提示词，想该先从哪里问起…', 'AI is reading this version and thinking where to begin…')
            : T('AI 正在读你的灵感，想第一个问题…', 'AI is reading your idea and thinking of the first question…'))
          : T('AI 正在顺着你的回答想下一个问题…', 'AI is thinking of the next question…'))
        var body = { mode: isRevise ? 'revise-ask' : 'assess', text: noteRef.current.text, clarifications: pairs(hist) }
        if (isRevise) body.previous = baseVersion ? baseVersion.text : ''
        var mb = pickModel(); if (mb) body.model = mb
        retryRef.current = function () { runAsk(hist, count) }
        apiJson('/optimize', { method: 'POST', body: JSON.stringify(body), signal: ctrl.signal }).then(function (data) {
          if (!aliveRef.current || ctrlRef.current !== ctrl) return
          if (data && data.kind === 'ask' && data.question && data.question.question) {
            var q = data.question
            var hr = Array.isArray(hist) ? hist : []
            setHistory(hr)
            setQuestion(q)
            setRound(data.round || (hr.length + 1))
            setMaxRounds(data.maxRounds || maxCap)
            setAnswer(''); setPhase('qa')
            persist(q, hr, data.round, data.maxRounds)
            return
          }
          if (data && data.kind === 'ready') { runWrite(Array.isArray(hist) ? hist : [], false); return }
          throw new Error(T('模型这次没有给出可用的问题，请再试一次。', 'The model did not return a usable question. Please try again.'))
        }).catch(function (e) { fail(e, ctrl) })
      }
      function runWrite(hist, skipped) {
        if (!aliveRef.current) return
        if (ctrlRef.current) ctrlRef.current.abort()
        var ctrl = new AbortController(); ctrlRef.current = ctrl
        setPhase('generating'); setErr(''); setQuestion(null)
        var hr = Array.isArray(hist) ? hist : []
        setBusyMsg(isRevise ? T('正在按你的意见修改提示词…', 'Revising your prompt…') : T('正在把灵感写成完整提示词…', 'Writing your idea into a complete prompt…'))
        var body = {
          mode: isRevise ? 'revise' : 'generate', text: noteRef.current.text,
          clarifications: pairs(hr), skipped: !!skipped,
        }
        if (isRevise) body.previous = baseVersion ? baseVersion.text : ''
        var mb = pickModel(); if (mb) body.model = mb
        retryRef.current = function () { runWrite(hr, skipped) }
        apiJson('/optimize', { method: 'POST', body: JSON.stringify(body), signal: ctrl.signal }).then(function (data) {
          if (!aliveRef.current || ctrlRef.current !== ctrl) return
          if (!data || !data.text) throw new Error(T('模型返回了空内容，请再试一次。', 'The model returned an empty prompt. Please try again.'))
          finishWithPrompt(data, hr, skipped)
        }).catch(function (e) { fail(e, ctrl) })
      }
      function finishWithPrompt(data, hist, skipped) {
        var current = noteRef.current
        var versions = current.prompt && Array.isArray(current.prompt.versions) ? current.prompt.versions : []
        var model = usedModelRef.current || { provider: 'unknown', model: 'unknown', label: '' }
        var v = {
          id: uid('v'), text: data.text, createdAt: nowIso(),
          model: { provider: model.provider || 'unknown', model: model.model || 'unknown', label: model.label || '' },
          sourceText: current.text,
        }
        if (isRevise) {
          props.patch(current.id, {
            prompt: { versions: versions.concat([v]), currentVersionId: v.id },
            pending: null, updatedAt: nowIso(),
          })
          props.toast(T('已按你的意见生成新版本', 'A revised version is ready'), 'ok')
        } else {
          props.patch(current.id, {
            prompt: { versions: versions.concat([v]), currentVersionId: v.id },
            pending: null, clarifications: pairs(hist), skippedClarifications: !!skipped, updatedAt: nowIso(),
          })
          props.toast(T('提示词已生成', 'Your prompt is ready'), 'ok')
        }
        if (props.onDone) props.onDone(current.id)
      }
      function submitAnswer() {
        if (phase !== 'qa' || !question) return
        var a = normText(answer).trim()
        if (!a) { setErr(T('写一句回答，或者点“跳过”直接生成。', 'Write an answer, or skip ahead.')); return }
        var next = history.concat([{ question: question.question, answer: a.slice(0, 4000) }])
        setHistory(next); setAnswer(''); setErr(''); setQuestion(null)
        runAsk(next, next.length)
      }
      function skipAll() {
        if (phase === 'generating' || phase === 'loading') return
        runWrite(history, true)
      }
      function stopBusy() {
        if (ctrlRef.current) ctrlRef.current.abort()
        setErr(T('已停止本次生成，可以点“再试一次”接着来。', 'Stopped. You can try again when ready.'))
        setPhase('error')
      }
      function cancelPending() {
        if (ctrlRef.current) ctrlRef.current.abort()
        var p = noteRef.current.pending
        if (p && p.flow === mode && (!isRevise || p.baseVersionId === baseVersionId)) props.patch(noteRef.current.id, { pending: null })
        props.onClose()
      }

      var headerTitle = phase === 'loading'
        ? (isRevise ? T('先听我问问，哪里想改', 'First, let me ask what to change') : T('先听我把问题问清', 'Let me ask a few things first'))
        : phase === 'generating'
          ? (isRevise ? T('正在按你的意见修改', 'Revising with your feedback') : T('正在写成完整提示词', 'Writing your complete prompt'))
          : phase === 'qa'
            ? (isRevise ? T('再问一句，把修改方向问准', 'One more question to aim the revision') : T('再问一句，把想法问清楚', 'One more question to sharpen the idea'))
            : T('这一问卡住了', 'We hit a snag')
      var eyebrow = isRevise ? T('灵感妙记墙 · 换个说法', 'Inspiration wall · Revise') : T('灵感妙记墙 · 聊清楚再写', 'Inspiration wall · Let’s talk it through')

      return h('div', { className: 'iw-backdrop', onMouseDown: function (e) { if (e.target === e.currentTarget) props.onClose() } },
        h('div', { className: 'iw-modal iw-qa', role: 'dialog', 'aria-modal': 'true', 'aria-label': eyebrow },
          h('div', { className: 'iw-modal-top' },
            h('div', null,
              h('div', { className: 'iw-eyebrow' }, h(Icon, { name: 'sparkle', size: 13 }), ' ', eyebrow),
              h('h2', { className: 'iw-modal-title' }, headerTitle)),
            h('button', { type: 'button', className: 'iw-iconbtn', 'aria-label': T('关闭', 'Close'), title: T('关闭', 'Close'), onClick: props.onClose }, h(Icon, { name: 'x', size: 18 }))),
          (phase === 'loading' || phase === 'generating') ? h('div', { className: 'iw-qa-busy', 'aria-live': 'polite' },
            h('span', { className: 'iw-spark-big' }, h(Icon, { name: 'sparkle', size: 26 })),
            h('p', null, busyMsg || (isRevise ? T('AI 正在想该先从哪里问起…', 'AI is thinking where to begin…') : T('AI 正在想第一个问题…', 'AI is thinking of the first question…'))),
            h('p', { className: 'iw-qa-busy-sub' }, T('你的原文已经保存好了，请稍等片刻。', 'Your note is already saved — hang tight for a moment.')),
            phase === 'generating' ? h('button', { type: 'button', className: 'iw-btn iw-btn-ghost iw-btn-small', onClick: stopBusy }, T('停止生成', 'Stop')) : null) : null,
          phase === 'error' ? h('div', { className: 'iw-qa-error', role: 'alert' },
            h(Icon, { name: 'alert', size: 18 }),
            h('p', null, err),
            h('div', { className: 'iw-qa-error-actions' },
              h('button', { type: 'button', className: 'iw-btn iw-btn-ghost', onClick: props.onClose }, T('先关掉', 'Close')),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ink', onClick: function () { if (retryRef.current) retryRef.current() } }, h(Icon, { name: 'refresh', size: 14 }), T('再试一次', 'Try again')))) : null,
          phase === 'qa' && question ? h('div', { className: 'iw-qa-body' },
            h('p', { className: 'iw-qa-lead' }, isRevise
              ? T('已经聊了 ' + history.length + ' 轮。AI 想再确认一个关键问题，然后照着你的意见改。每次只问一个，最多 ' + maxRounds + ' 问；也可以直接让它改。', 'We have talked for ' + history.length + ' round(s). One key question at a time, up to ' + maxRounds + '; you can also skip ahead.')
              : T('AI 想一步一步问清楚你的想法：每次只问一个，最多 ' + maxRounds + ' 问。答得越具体，最后的提示词越贴近你真正想要的。也可以随时跳过，直接生成。', 'One question at a time, up to ' + maxRounds + '. Your answers shape the prompt. You can skip ahead at any time.')),
            err ? h('div', { className: 'iw-inline-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, err)) : null,
            h('div', { className: 'iw-qa-list' },
              h('div', { className: 'iw-q' },
                h('div', { className: 'iw-q-title' },
                  h('span', { className: 'iw-q-num' }, ('0' + round).slice(-2)),
                  h('span', null, question.question)),
                (question.options && question.options.length) ? h('div', { className: 'iw-q-opts', role: 'group', 'aria-label': question.question }, question.options.map(function (opt) {
                  var on = answer === opt
                  return h('button', {
                    key: opt, type: 'button', className: 'iw-q-opt' + (on ? ' is-on' : ''), 'aria-pressed': !!on,
                    onClick: function () { setAnswer(opt); setErr('') },
                  }, h('span', { className: 'iw-q-radio' }), h('span', null, opt))
                })) : null,
                h('input', {
                  type: 'text', className: 'iw-q-other', value: answer, maxLength: 2000,
                  placeholder: (question.options && question.options.length) ? T('或者，用我自己的话回答…', 'Or answer in your own words…') : T('写下你的回答…', 'Write your answer…'),
                  'aria-label': question.question + ' — ' + T('你的回答', 'your answer'),
                  onChange: function (e) { setAnswer(e.target.value); setErr('') },
                  onKeyDown: function (e) { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); submitAnswer() } },
                }))),
            h('div', { className: 'iw-qa-model' },
              h(ModelPicker, { models: props.models, pref: props.modelPref, onChange: props.onChangeModel, disabled: false }),
              h('span', { className: 'iw-model-tip' }, T('会记住你的选择，下次直接用', 'We will remember this choice next time'))),
            h('div', { className: 'iw-qa-actions' },
              h('button', { type: 'button', className: 'iw-linkbtn', onClick: cancelPending }, isRevise ? T('先不改了', 'Not now') : T('取消本次优化', 'Cancel this request')),
              h('div', { className: 'iw-grow' }),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ghost', onClick: skipAll }, isRevise ? T('跳过，直接改', 'Skip and revise') : T('跳过追问，直接生成', 'Skip and generate')),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ink', onClick: submitAnswer },
                h(Icon, { name: 'sparkle', size: 14 }), T('回答，继续', 'Answer & continue') + ' · ' + round + '/' + maxRounds)))
          : null))
    }

    function ArchiveDrawer(props) {
      useCloseOnEscape(props.onClose)
      var list = props.wall.notes.filter(function (n) { return n.archived }).slice().sort(function (a, b) {
        return (Date.parse(b.archivedAt) || 0) - (Date.parse(a.archivedAt) || 0)
      })
      return h('div', { className: 'iw-backdrop', onMouseDown: function (e) { if (e.target === e.currentTarget) props.onClose() } },
        h('div', { className: 'iw-modal iw-archive', role: 'dialog', 'aria-modal': 'true', 'aria-label': T('回收站', 'Archive') },
          h('div', { className: 'iw-modal-top' },
            h('div', null,
              h('div', { className: 'iw-eyebrow' }, h(Icon, { name: 'archive', size: 13 }), ' ', T('灵感妙记墙 · 回收站', 'Inspiration wall · Archive')),
              h('h2', { className: 'iw-modal-title' }, T('先收在这里，想不起来也不丢', 'Set aside — nothing is lost'))),
            h('button', { type: 'button', className: 'iw-iconbtn', 'aria-label': T('关闭', 'Close'), onClick: props.onClose }, h(Icon, { name: 'x', size: 18 }))),
          list.length === 0 ? h('div', { className: 'iw-archive-empty' },
            h(Icon, { name: 'archive', size: 28 }),
            h('p', null, T('回收站是空的', 'The archive is empty')),
            h('span', null, T('不想挂在这面墙上的纸条，可以随时收到这里。', 'Notes you want off the wall can wait here.')))
          : h('div', { className: 'iw-archive-list' }, list.map(function (n) {
            return h('div', { className: 'iw-archive-row', key: n.id },
              h('div', { className: 'iw-archive-body' },
                h('div', { className: 'iw-archive-meta' }, fmtDateTime(n.createdAt), ' · ', T('收入回收站于', 'Archived') + ' ' + fmtShortDate(n.archivedAt || n.updatedAt)),
                h('p', { className: 'iw-archive-text' }, n.text),
                (n.tags || []).length ? h('div', { className: 'iw-archive-tags' }, n.tags.map(function (t) { return h('span', { className: 'iw-tag', key: t }, '#' + t) })) : null),
              h('div', { className: 'iw-archive-actions' },
                h('button', { type: 'button', className: 'iw-btn iw-btn-small iw-btn-ink', onClick: function () { props.restore(n.id) } }, h(Icon, { name: 'restore', size: 13 }), T('取回墙上', 'Put back')),
                h('button', { type: 'button', className: 'iw-btn iw-btn-small iw-btn-ghost iw-btn-danger', 'aria-label': T('彻底删除', 'Delete permanently'), onClick: function () { props.remove(n.id) } }, h(Icon, { name: 'trash', size: 13 }), T('彻底删除', 'Delete'))))
          })),
          h('p', { className: 'iw-side-foot' }, T('“取回墙上”会回到原来的位置；“彻底删除”后还能在几秒内撤销。', '“Put back” restores the note; a permanent delete can still be undone for a few seconds.'))))
    }

    function validDateOr(value, fallbackIso) {
      var n = Date.parse(value)
      return isFinite(n) ? new Date(n).toISOString() : fallbackIso
    }

    function normalizeImportedModel(raw) {
      if (!raw || typeof raw !== 'object' || !raw.label) return { provider: 'unknown', model: 'unknown', label: '' }
      return { provider: String(raw.provider || 'unknown'), model: String(raw.model || 'unknown'), label: String(raw.label).slice(0, 160) }
    }

    function normalizeImported(obj) {
      var w = obj && obj.wall && !obj.notes ? obj.wall : obj
      if (!w || !Array.isArray(w.notes)) throw new Error(T('这不是灵感妙记墙导出的文件。', 'This is not an Inspiration Wall export.'))
      var out = [], skipped = 0
      var now = nowIso()
      for (var i = 0; i < w.notes.length; i++) {
        var raw = w.notes[i]
        if (!raw || typeof raw !== 'object' || typeof raw.text !== 'string' || !raw.text.trim()) { skipped++; continue }
        var noteText = normText(raw.text).trim().slice(0, MAX_TEXT)
        if (!noteText) { skipped++; continue }
        var created = validDateOr(raw.createdAt, now)
        var note = {
          id: typeof raw.id === 'string' && raw.id ? raw.id : uid('n'),
          text: noteText, createdAt: created, updatedAt: validDateOr(raw.updatedAt, created),
          color: COLORS.indexOf(raw.color) >= 0 ? raw.color : COLORS[out.length % COLORS.length],
          tags: Array.isArray(raw.tags) ? raw.tags.map(function (t) { return stripHash(String(t)) }).filter(Boolean).slice(0, 24) : [],
          pinned: raw.pinned === true, archived: raw.archived === true,
          archivedAt: raw.archivedAt ? validDateOr(raw.archivedAt, now) : null,
          pos: raw.pos && typeof raw.pos === 'object' && isFinite(raw.pos.x) && isFinite(raw.pos.y) && raw.pos.x >= 0 && raw.pos.y >= 0
            ? { x: Math.round(raw.pos.x), y: Math.round(raw.pos.y) } : null,
          prompt: null, pending: null, clarifications: [], skippedClarifications: raw.skippedClarifications === true,
        }
        if (raw.prompt && Array.isArray(raw.prompt.versions)) {
          var vs = []
          raw.prompt.versions.forEach(function (v, vi) {
            if (!v || typeof v.text !== 'string' || !v.text.trim()) return
            vs.push({
              id: typeof v.id === 'string' && v.id ? v.id : uid('v') + '_' + vi,
              text: v.text.trim(), createdAt: validDateOr(v.createdAt, created),
              model: normalizeImportedModel(v.model),
              sourceText: typeof v.sourceText === 'string' ? v.sourceText : noteText,
            })
          })
          if (vs.length) {
            var cur = raw.prompt.currentVersionId
            if (!vs.some(function (v) { return v.id === cur })) cur = vs[vs.length - 1].id
            note.prompt = { versions: vs, currentVersionId: cur }
          }
        }
        if (raw.pending && typeof raw.pending === 'object') {
          var p = raw.pending
          var flow = p.flow === 'revise' ? 'revise' : (p.flow === 'grill' ? 'grill' : '')
          var q = p.question
          if (flow && q && typeof q === 'object' && typeof q.question === 'string' && q.question.trim()) {
            var pMax = flow === 'revise' ? REVISE_MAX_ROUNDS : GRILL_MAX_ROUNDS
            var pHist = Array.isArray(p.history) ? p.history.filter(function (c) {
              return c && typeof c.question === 'string' && typeof c.answer === 'string'
            }).map(function (c) {
              return { question: c.question.slice(0, 500), answer: c.answer.slice(0, 1000) }
            }).slice(0, pMax - 1) : []
            var pRound = pHist.length + 1
            note.pending = {
              flow: flow,
              question: {
                id: typeof q.id === 'string' && q.id ? q.id.slice(0, 40) : 'q' + pRound,
                question: q.question.trim().slice(0, 500),
                options: Array.isArray(q.options) ? q.options.filter(function (x) { return typeof x === 'string' && x.trim() }).map(function (x) { return x.trim().slice(0, 200) }).slice(0, 6) : [],
              },
              history: pHist,
              round: pRound,
              maxRounds: pMax,
              baseVersionId: flow === 'revise' && typeof p.baseVersionId === 'string' ? p.baseVersionId : null,
              askedAt: validDateOr(p.askedAt, now),
              model: normalizeImportedModel(p.model),
            }
            if (flow === 'revise' && (!note.pending.baseVersionId || !note.prompt || !note.prompt.versions.some(function (v) { return v.id === note.pending.baseVersionId }))) {
              note.pending = null
            }
          }
        }
        if (Array.isArray(raw.clarifications)) {
          note.clarifications = raw.clarifications.filter(function (c) { return c && typeof c.question === 'string' && typeof c.answer === 'string' }).map(function (c) {
            return { question: c.question.slice(0, 500), answer: c.answer.slice(0, 1000) }
          }).slice(0, 20)
        }
        out.push(note)
      }
      return { notes: out, skipped: skipped, total: w.notes.length }
    }

    function ImportDialog(props) {
      useCloseOnEscape(props.onClose)
      var st = useState(null), parsed = st[0], setParsed = st[1]
      var er = useState(''), error = er[0], setError = er[1]
      var nm = useState(''), name = nm[0], setName = nm[1]
      function read(e) {
        var file = e.target.files && e.target.files[0]
        if (!file) return
        setError(''); setParsed(null); setName(file.name || '')
        if (file.size > 24 * 1024 * 1024) { setError(T('文件太大了，无法导入（最大 24 MB）。', 'That file is too large to import (24 MB max).')); return }
        file.text().then(function (text) {
          var obj
          try { obj = JSON.parse(text) } catch (err) { throw new Error(T('读不出这个文件：它不是合法的 JSON。', 'The file could not be read: it is not valid JSON.')) }
          var result = normalizeImported(obj)
          if (!result.notes.length) throw new Error(T('文件里没有找到可以导入的灵感。', 'No notes were found in that file.'))
          setParsed(result)
        }).catch(function (err) { setError((err && err.message) || T('读取失败，请换一个文件。', 'Could not read it. Try another file.')) })
      }
      function importNow(mode) {
        if (!parsed) return
        if (mode === 'replace' && props.wall.notes.length > 0) {
          if (!window.confirm(T('替换会用文件里的内容覆盖现在这面墙（' + props.wall.notes.length + ' 条）。确定继续吗？', 'Replace will overwrite all ' + props.wall.notes.length + ' notes on this wall. Continue?'))) return
        }
        props.onImport(parsed, mode)
      }
      var activeCount = parsed ? parsed.notes.filter(function (n) { return !n.archived }).length : 0
      var archivedCount = parsed ? parsed.notes.length - activeCount : 0
      var withPrompt = parsed ? parsed.notes.filter(function (n) { return n.prompt }).length : 0
      return h('div', { className: 'iw-backdrop', onMouseDown: function (e) { if (e.target === e.currentTarget) props.onClose() } },
        h('div', { className: 'iw-modal iw-import', role: 'dialog', 'aria-modal': 'true', 'aria-label': T('导入灵感', 'Import notes') },
          h('div', { className: 'iw-modal-top' },
            h('div', null,
              h('div', { className: 'iw-eyebrow' }, h(Icon, { name: 'import', size: 13 }), ' ', T('灵感妙记墙 · 导入', 'Inspiration wall · Import')),
              h('h2', { className: 'iw-modal-title' }, T('把之前导出的墙带回来', 'Bring a wall back'))),
            h('button', { type: 'button', className: 'iw-iconbtn', 'aria-label': T('关闭', 'Close'), onClick: props.onClose }, h(Icon, { name: 'x', size: 18 }))),
          h('p', { className: 'iw-import-lead' }, T('选择从灵感妙记墙导出的 JSON 文件。原文、标签、优化过的提示词、问答记录和版本都会尽量一并还原。', 'Pick a JSON file exported from Inspiration Wall. Notes, tags, prompts, Q&A and versions will be restored as far as possible.')),
          h('label', { className: 'iw-filepick' },
            h(Icon, { name: 'export', size: 18 }),
            h('span', null, name ? T('重新选择文件', 'Choose another file') : T('选择一个 JSON 文件', 'Choose a JSON file')),
            h('input', { type: 'file', accept: 'application/json,.json', onChange: read, 'aria-label': T('选择要导入的 JSON 文件', 'Choose a JSON file to import') })),
          name && !parsed && !error ? h('div', { className: 'iw-import-loading' }, h('span', { className: 'iw-spin' }), name) : null,
          error ? h('div', { className: 'iw-inline-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, error)) : null,
          parsed ? h('div', { className: 'iw-import-preview' },
            h('div', { className: 'iw-import-file' }, h(Icon, { name: 'check', size: 14 }), h('span', null, name || T('已选取文件', 'File selected'))),
            h('div', { className: 'iw-import-stats' },
              h('span', null, T('可导入 ', 'Found '), h('strong', null, parsed.notes.length), T(' 条', ' notes')),
              h('span', null, T('墙上 ', 'On wall '), h('strong', null, activeCount)),
              h('span', null, T('回收站 ', 'Archived '), h('strong', null, archivedCount)),
              h('span', null, T('带提示词 ', 'With prompts '), h('strong', null, withPrompt))),
            parsed.skipped ? h('p', { className: 'iw-import-skip' }, T('有 ' + parsed.skipped + ' 条内容为空或格式不完整，会被略过。', parsed.skipped + ' empty or malformed entries will be skipped.')) : null,
            h('div', { className: 'iw-import-actions' },
              h('button', { type: 'button', className: 'iw-btn iw-btn-ghost', onClick: props.onClose }, T('先不导入', 'Not now')),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ghost', onClick: function () { importNow('merge') } }, h(Icon, { name: 'plus', size: 14 }), T('合并到当前墙', 'Merge into this wall')),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ink', onClick: function () { importNow('replace') } }, h(Icon, { name: 'import', size: 14 }), T('替换整面墙', 'Replace the wall'))),
            h('p', { className: 'iw-side-foot' }, T('合并会保留现在的所有纸条，同名的导入条目会作为新纸条加入；目前的墙不会被删除。', 'Merge keeps everything already here; an imported note that collides with an existing id is added as a new note.')) ) : null))
    }

    // ---------------------------------------------------------------------
    // Quick capture (lives in shell.overlay, independent of the wall panel)
    // ---------------------------------------------------------------------

    async function quickSaveNote(rawText) {
      var text = normText(rawText).trim().slice(0, MAX_TEXT)
      var lastError = null
      for (var attempt = 0; attempt < 2; attempt++) {
        var boot = await apiJson('/bootstrap')
        var wall = boot.wall
        var n = {
          id: uid('n'), text: text, createdAt: nowIso(), updatedAt: nowIso(),
          color: COLORS[wall.notes.length % COLORS.length], tags: [], pinned: false, archived: false,
        }
        var next = Object.assign({}, wall, { notes: wall.notes.concat([n]) })
        try {
          var data = await apiJson('/state', { method: 'PUT', body: JSON.stringify({ rev: wall.rev, wall: next }) })
          return { note: n, rev: data.wall.rev }
        } catch (e) {
          lastError = e
          if (e && e.status === 409) continue
          throw e
        }
      }
      throw lastError || new Error(T('刚才那面墙正忙，再按一次 Ctrl + Enter 试试。', 'The wall is busy. Press Ctrl + Enter again.'))
    }

    function bytesToBase64(bytes) {
      var chunk = 0x8000
      var binary = ''
      for (var i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
      }
      return btoa(binary)
    }

    function encodeSpeechWave(audioBuffer) {
      var frames = audioBuffer.length
      var channels = audioBuffer.numberOfChannels
      var bytes = new ArrayBuffer(44 + frames * 2)
      var view = new DataView(bytes)
      function textAt(offset, text) { for (var i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)) }
      textAt(0, 'RIFF'); view.setUint32(4, 36 + frames * 2, true); textAt(8, 'WAVE'); textAt(12, 'fmt ')
      view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
      view.setUint32(24, audioBuffer.sampleRate, true); view.setUint32(28, audioBuffer.sampleRate * 2, true)
      view.setUint16(32, 2, true); view.setUint16(34, 16, true); textAt(36, 'data'); view.setUint32(40, frames * 2, true)
      var left = audioBuffer.getChannelData(0)
      var right = channels > 1 ? audioBuffer.getChannelData(1) : null
      for (var j = 0; j < frames; j++) {
        var sample = right ? (left[j] + right[j]) / 2 : left[j]
        sample = Math.max(-1, Math.min(1, sample))
        view.setInt16(44 + j * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      }
      return new Uint8Array(bytes)
    }

    function speechResultMessage(error) {
      var detail = error && error.details && error.details.code ? error.details.code : ''
      if (detail === 'sign-in-required') return T('DSH 的语音转写需要先登录对应账号。', 'Sign in to the account behind DSH voice input first.')
      if (detail === 'service-unavailable') return T('语音转写服务暂时不可用，等一下再试。', 'The voice transcription service is unavailable right now.')
      if (detail === 'quota-exceeded') return T('语音转写额度用完了，可以到 DSH 的语音设置里换一个服务。', 'The voice transcription quota is used up. Pick another service in DSH voice settings.')
      if (error && error.code === 'speech/invalid-audio') return T('这段录音没有通过语音服务的格式检查，请再录一次。', 'The recording was not accepted by the speech service. Please try again.')
      return (error && (error.message || error.code)) || T('语音转写没有成功，请再试一次。', 'Voice transcription did not succeed. Please try again.')
    }

    // Microphone button backed by DSH's own speech Remote. Audio is captured as
    // 16 kHz mono PCM16 WAV, transcribed by the configured DSH voice service,
    // and handed back as plain text for the caller's draft.
    function VoiceMic(props) {
      var phaseState = useState('idle'), phase = phaseState[0], setPhase = phaseState[1]
      var secState = useState(0), sec = secState[0], setSec = secState[1]
      var sessionRef = useRef(null)
      var aliveRef = useRef(true)

      function releaseStream(session) {
        if (session && session.timer) { clearInterval(session.timer); session.timer = null }
        if (session && session.stream) { try { session.stream.getTracks().forEach(function (track) { track.stop() }) } catch (e) { /* ignore */ } }
        if (session && session.rec) { try { session.rec.ondataavailable = null; session.rec.onstop = null; session.rec.onerror = null } catch (e) { /* ignore */ } }
      }
      useEffect(function () {
        aliveRef.current = true
        return function () {
          aliveRef.current = false
          var session = sessionRef.current
          sessionRef.current = null
          if (!session) return
          if (session.ctrl) { try { session.ctrl.abort() } catch (e) { /* ignore */ } }
          if (session.rec) { try { if (session.rec.state !== 'inactive') { session.rec.onstop = null; session.rec.stop() } } catch (e) { /* ignore */ } }
          releaseStream(session)
        }
      }, [])

      function failureMessage(error) {
        var name = error && error.name ? error.name : ''
        if (name === 'NotAllowedError' || name === 'SecurityError') return T('DSH 还没有拿到麦克风权限。请允许使用麦克风后再试一次。', 'DSH needs microphone permission. Allow it, then try again.')
        if (name === 'NotFoundError' || name === 'OverconstrainedError') return T('没有找到可用的麦克风。', 'No microphone was found.')
        if (name === 'NotReadableError') return T('麦克风正被别的程序占用，先关掉它再试。', 'The microphone is busy in another app.')
        return (error && error.message) || T('语音转写没有成功，请再试一次。', 'Voice input did not work. Please try again.')
      }

      function stop() {
        var session = sessionRef.current
        if (!session || !session.rec || session.stopping) return
        session.stopping = true
        if (session.timer) { clearInterval(session.timer); session.timer = null }
        try { if (session.rec.state !== 'inactive') session.rec.stop(); else finish(session) } catch (e) { finish(session) }
      }

      async function finish(session) {
        if (!aliveRef.current || sessionRef.current !== session) return
        releaseStream(session)
        setPhase('transcribing')
        try {
          var blob = new Blob(session.chunks, { type: session.mime || 'audio/webm' })
          if (!blob.size) throw new Error(T('没录到声音。再按一下麦克风，靠近一点说话试试。', 'No audio was captured. Try again, a little closer to the microphone.'))
          var raw = await blob.arrayBuffer()
          var AudioConstructor = window.AudioContext || window.webkitAudioContext
          if (!AudioConstructor) throw new Error(T('这个环境无法处理录音。', 'This environment cannot process recordings.'))
          var decoder = new AudioConstructor()
          var decoded
          try { decoded = await decoder.decodeAudioData(raw.slice(0)) } finally { try { decoder.close() } catch (e) { /* ignore */ } }
          var seconds = Math.min(decoded.duration, 60)
          if (!(seconds > 0.05)) throw new Error(T('录音太短了，再说一句试试。', 'That recording was too short — try one more sentence.'))
          var OfflineConstructor = window.OfflineAudioContext || window.webkitOfflineAudioContext
          if (!OfflineConstructor) throw new Error(T('这个环境无法转换录音格式。', 'This environment cannot resample the recording.'))
          var targetRate = 16000
          var frames = Math.max(1, Math.floor(seconds * targetRate))
          var resampler = new OfflineConstructor(1, frames, targetRate)
          var source = resampler.createBufferSource()
          source.buffer = decoded
          source.connect(resampler.destination)
          source.start(0)
          var rendered = await resampler.startRendering()
          var base64 = bytesToBase64(encodeSpeechWave(rendered))
          session.ctrl = new AbortController()
          var result = await session.speech.transcribe({ audioBase64: base64 }, session.ctrl.signal)
          if (!aliveRef.current || sessionRef.current !== session) return
          if (!result || !result.ok) throw new Error(speechResultMessage(result && result.error))
          var spoken = result.value && typeof result.value.text === 'string' ? result.value.text.trim() : ''
          if (!spoken) throw new Error(T('没有听清内容，再说一次试试。', 'Nothing was recognized — please try again.'))
          sessionRef.current = null
          setPhase('idle'); setSec(0)
          if (props.onText) props.onText(spoken)
        } catch (error) {
          if (!aliveRef.current || sessionRef.current !== session) return
          sessionRef.current = null
          setPhase('idle'); setSec(0)
          if (!(error && (error.name === 'AbortError' || error.code === 'aborted'))) {
            if (props.onError) props.onError(failureMessage(error))
          }
        }
      }

      async function start() {
        if (phase !== 'idle' || props.disabled) return
        var speech = activeSpeech
        if (!speech || typeof speech.transcribe !== 'function') {
          if (props.onError) props.onError(T('当前 DSH 里没有启用语音转文字。请先在 DSH 中打开语音输入，再来用麦克风。', 'Voice-to-text is not available in DSH right now. Enable voice input in DSH first.'))
          return
        }
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof window.MediaRecorder === 'undefined') {
          if (props.onError) props.onError(T('这个环境无法使用麦克风录音。', 'Recording is not available in this environment.'))
          return
        }
        if (props.onError) props.onError('')
        setPhase('starting'); setSec(0)
        try {
          var stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false })
          if (!aliveRef.current) { try { stream.getTracks().forEach(function (track) { track.stop() }) } catch (e) { /* ignore */ } return }
          var mime = ''
          if (window.MediaRecorder.isTypeSupported) {
            var kinds = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
            for (var k = 0; k < kinds.length; k++) if (window.MediaRecorder.isTypeSupported(kinds[k])) { mime = kinds[k]; break }
          }
          var recorder = mime ? new window.MediaRecorder(stream, { mimeType: mime }) : new window.MediaRecorder(stream)
          var session = { speech: speech, stream: stream, rec: recorder, chunks: [], timer: null, ctrl: null, mime: recorder.mimeType || mime || 'audio/webm', stopping: false }
          sessionRef.current = session
          recorder.ondataavailable = function (event) { if (event.data && event.data.size > 0) session.chunks.push(event.data) }
          recorder.onerror = function (event) {
            if (sessionRef.current !== session) return
            sessionRef.current = null
            releaseStream(session)
            setPhase('idle'); setSec(0)
            if (props.onError) props.onError(failureMessage((event && event.error) || new Error('MediaRecorder failed')))
          }
          recorder.onstop = function () { finish(session) }
          recorder.start(250)
          setPhase('recording'); setSec(0)
          var startedAt = Date.now()
          session.timer = setInterval(function () {
            if (!aliveRef.current || sessionRef.current !== session) return
            var elapsed = Date.now() - startedAt
            setSec(Math.floor(elapsed / 1000))
            if (elapsed >= 60000) stop()
          }, 500)
        } catch (error) {
          if (aliveRef.current) { setPhase('idle'); if (props.onError) props.onError(failureMessage(error)) }
        }
      }

      var recording = phase === 'recording'
      var waiting = phase === 'starting' || phase === 'transcribing'
      var label
      if (recording) label = T('停止 · ', 'Stop · ') + Math.floor(sec / 60) + ':' + pad2(sec % 60)
      else if (phase === 'starting') label = T('打开麦克风…', 'Opening mic…')
      else if (phase === 'transcribing') label = T('正在转写…', 'Transcribing…')
      else label = T('语音输入', 'Voice')
      return h('button', {
        type: 'button', className: 'iw-mic' + (recording ? ' is-rec' : ''),
        disabled: !!props.disabled || waiting, 'aria-label': recording ? T('停止录音并转成文字', 'Stop recording and transcribe') : T('语音输入转成文字', 'Dictate with your voice'),
        title: recording ? T('再按一下停止，然后自动转成文字', 'Press again to stop; it will become text') : T('说话转成文字，填进输入框（由 DSH 语音转写提供）', 'Speak and let DSH voice input fill the text in'),
        onClick: function () { if (phase === 'idle') start(); else if (phase === 'recording') stop() },
      },
        recording ? h('span', { className: 'iw-mic-dot', 'aria-hidden': 'true' }) : waiting ? h('span', { className: 'iw-spin iw-spin-sm' }) : h(Icon, { name: 'mic', size: 15 }),
        h('span', null, label))
    }

    function QuickOverlay(props) {
      var draftState = useState(function () { return normText(readLS('iw.quickDraft', '')) }), draft = draftState[0], setDraft = draftState[1]
      var busyState = useState(false), busy = busyState[0], setBusy = busyState[1]
      var errState = useState(''), err = errState[0], setErr = errState[1]
      var savedState = useState(false), saved = savedState[0], setSaved = savedState[1]
      var aliveRef = useRef(true)
      var textRef = useRef(null)
      useEffect(function () {
        aliveRef.current = true
        if (textRef.current) textRef.current.focus()
        return function () { aliveRef.current = false }
      }, [])
      useEffect(function () { writeLS('iw.quickDraft', draft) }, [draft])

      function submit() {
        var t = normText(draft).trim()
        if (!t) { setErr(T('先写一句，再收进墙里。', 'Write a line first.')); return }
        if (busy || saved) return
        setBusy(true); setErr('')
        quickSaveNote(t).then(function (result) {
          if (!aliveRef.current) return
          writeLS('iw.quickDraft', '')
          setDraft('')
          setSaved(true)
          try { window.dispatchEvent(new CustomEvent('iw:quick-saved', { detail: result })) } catch (e) { /* ignore */ }
          setTimeout(function () { if (aliveRef.current) props.onClose() }, 520)
        }).catch(function (e) {
          if (!aliveRef.current) return
          setBusy(false)
          setErr((e && e.message) || T('没收进去，草稿还在，再试一次。', 'Not saved — your draft is safe here. Try again.'))
        })
      }
      return h('div', {
        className: 'iw-backdrop iw-quick-backdrop',
        onMouseDown: function (e) { if (e.target === e.currentTarget && !busy) props.onClose() },
        onKeyDown: function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!busy) props.onClose() } },
      },
        h('div', { className: 'iw-quick iw-p-butter', role: 'dialog', 'aria-modal': 'true', 'aria-label': T('速记一条灵感', 'Quick capture') },
          h('span', { className: 'iw-tape', 'aria-hidden': 'true' }),
          saved ? h('div', { className: 'iw-quick-saved', role: 'status' },
            h('span', { className: 'iw-quick-saved-ic' }, h(Icon, { name: 'check', size: 28 })),
            h('h2', null, T('已收进墙里', 'Stuck on the wall')),
            h('p', null, T('回到灵感妙记墙就能看到它。', 'It will be waiting on your Inspiration Wall.')))
          : h('div', { className: 'iw-quick-inner' },
            h('div', { className: 'iw-quick-head' },
              h('div', { className: 'iw-quick-kicker' }, h(Icon, { name: 'sparkle', size: 13 }), ' ', T('灵感妙记墙 · 速记', 'Inspiration wall · Quick capture')),
              h('button', { type: 'button', className: 'iw-iconbtn iw-iconbtn-ink', 'aria-label': T('关闭，草稿会保留', 'Close — your draft stays saved'), title: T('关闭（草稿会保留）', 'Close (draft is kept)'), onClick: props.onClose }, h(Icon, { name: 'x', size: 18 }))),
            h('h2', { className: 'iw-quick-title' }, T('刚才那一下，快写下来。', 'That flash of an idea — catch it now.')),
            h('label', { className: 'iw-srlabel', htmlFor: 'iw-quick-text' }, T('记下你的灵感', 'Write your idea')),
            h('textarea', {
              id: 'iw-quick-text', ref: textRef, className: 'iw-quick-text', value: draft, maxLength: MAX_TEXT, rows: 5,
              placeholder: T('比如：如果备忘录会自己把灵感追问成提示词……', 'e.g. What if a memo could turn a spark into a prompt by asking back…'),
              'aria-label': T('记下你的灵感', 'Write your idea'), disabled: busy,
              onChange: function (e) { setDraft(e.target.value); setErr('') },
              onKeyDown: function (e) {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); submit() }
              },
            }),
            h('div', { className: 'iw-quick-voiceline' },
              h(VoiceMic, {
                ctx: props.ctx, disabled: busy || saved,
                onText: function (text) {
                  setDraft(function (old) { var joiner = old && !/\s$/.test(old) ? ' ' : ''; return normText(String(old || '') + joiner + text).slice(0, MAX_TEXT) })
                  setErr('')
                },
                onError: function (msg) { setErr(msg || '') },
              }),
              h('span', { className: 'iw-quick-voicehint' }, T('点一下说话，再点一下停止。转好的文字会填进上面的框里，你可以改完再收进墙里。', 'Tap to speak, tap again to stop. The text lands in the box above — edit it, then save.'))),
            err ? h('div', { className: 'iw-inline-error', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), h('span', null, err)) : null,
            h('div', { className: 'iw-quick-foot' },
              h('span', { className: 'iw-quick-hint' }, h('kbd', null, 'Ctrl'), ' + ', h('kbd', null, 'Enter'), ' ', T('收进墙里 · Esc 合上，草稿自动留着', 'to save · Esc closes and keeps the draft')),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ink iw-btn-stick', disabled: busy || !draft.trim(), onClick: submit },
                busy ? h('span', { className: 'iw-spin' }) : h(Icon, { name: 'plus', size: 15 }),
                busy ? T('正在收进墙里…', 'Saving…') : T('收进墙里', 'Save to wall'))),
            h('p', { className: 'iw-quick-footnote' }, h('kbd', null, '右 Alt'), ' ', T('在 DSH 的任意页面呼出；再按一下合上。', 'opens this anywhere in DSH; press again to close.')))))
    }

    function QuickHost(props) {
      var openState = useState(false), open = openState[0], setOpen = openState[1]
      useEffect(function () {
        function isAlt(e) { return e.code === 'AltRight' || e.key === 'AltGraph' }
        function modified(e) { return e.ctrlKey || e.shiftKey || e.metaKey }
        function down(e) {
          if (!isAlt(e) || modified(e)) return
          e.preventDefault()
          if (e.repeat) return
          e.stopPropagation()
          setOpen(function (v) { return !v })
        }
        function up(e) {
          if (!isAlt(e) || modified(e)) return
          e.preventDefault(); e.stopPropagation()
        }
        window.addEventListener('keydown', down, true)
        window.addEventListener('keyup', up, true)
        return function () { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true) }
      }, [])
      return open ? h(QuickOverlay, { ctx: props && props.ctx, onClose: function () { setOpen(false) } }) : null
    }

    // ---------------------------------------------------------------------
    // Theme detection
    // ---------------------------------------------------------------------

    function parseRgb(s) {
      var m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(s || '')
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
    }
    function detectTheme() {
      var root = document.documentElement, body = document.body
      function attrs(el) {
        return ['data-theme', 'data-ds-theme', 'data-color-scheme', 'data-mode', 'data-ds-dark-theme', 'data-appearance']
          .map(function (a) { return el.getAttribute && el.getAttribute(a) || '' }).join(' ') + ' ' + (el.className && typeof el.className === 'string' ? el.className : '')
      }
      var marks = attrs(root) + ' ' + attrs(body)
      if (/dark/i.test(marks) && !/light/i.test(marks)) return 'dark'
      if (/light/i.test(marks) && !/dark/i.test(marks)) return 'light'
      try {
        var rgb = parseRgb(getComputedStyle(body).backgroundColor) || parseRgb(getComputedStyle(root).backgroundColor)
        if (rgb) {
          var lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255
          if (lum < 0.42) return 'dark'
          if (lum > 0.6) return 'light'
        }
      } catch (e) { /* ignore */ }
      try { if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark' } catch (e) { /* ignore */ }
      return 'light'
    }
    function useThemeMode() {
      var ts = useState(detectTheme), theme = ts[0], setTheme = ts[1]
      useEffect(function () {
        function update() { var t = detectTheme(); setTheme(function (old) { return old === t ? old : t }) }
        update()
        var obs = null
        try {
          obs = new MutationObserver(update)
          var opts = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-ds-theme', 'data-color-scheme', 'data-mode', 'data-ds-dark-theme', 'data-appearance'] }
          obs.observe(document.documentElement, opts)
          if (document.body) obs.observe(document.body, opts)
        } catch (e) { /* ignore */ }
        var mq = null
        try { mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', update) } catch (e) { /* ignore */ }
        var timer = setInterval(update, 2000)
        return function () {
          if (obs) obs.disconnect()
          try { if (mq && mq.removeEventListener) mq.removeEventListener('change', update) } catch (e) { /* ignore */ }
          clearInterval(timer)
        }
      }, [])
      return theme
    }

    function noteMatches(note, kw) {
      if (!kw) return true
      var parts = [note.text]
      if (Array.isArray(note.tags)) parts = parts.concat(note.tags)
      var vs = note.prompt && Array.isArray(note.prompt.versions) ? note.prompt.versions : []
      vs.forEach(function (v) { parts.push(v.text || '') })
      if (Array.isArray(note.clarifications)) note.clarifications.forEach(function (c) { parts.push((c.question || '') + ' ' + (c.answer || '')) })
      if (note.pending && Array.isArray(note.pending.questions)) note.pending.questions.forEach(function (q) { parts.push(q.question || '') })
      return parts.join('\n').toLowerCase().indexOf(kw) !== -1
    }

    // ---------------------------------------------------------------------
    // The wall
    // ---------------------------------------------------------------------

    function App(props) {
      var appCtx = props && props.ctx
      var store = useWallStore()
      var theme = useThemeMode()
      var stSearch = useState(''), query = stSearch[0], setQuery = stSearch[1]
      var stFilter = useState('all'), filter = stFilter[0], setFilter = stFilter[1]
      var stSort = useState('new'), sort = stSort[0], setSort = stSort[1]
      var stTag = useState(''), activeTag = stTag[0], setActiveTag = stTag[1]
      var stQa = useState(null), qaId = stQa[0], setQaId = stQa[1]
      var stRevise = useState(null), revise = stRevise[0], setRevise = stRevise[1]
      var stStudio = useState(null), studioId = stStudio[0], setStudioId = stStudio[1]
      var stArchive = useState(false), archiveOpen = stArchive[0], setArchiveOpen = stArchive[1]
      var stImport = useState(false), importOpen = stImport[0], setImportOpen = stImport[1]
      var stToast = useState(null), toast = stToast[0], setToast = stToast[1]
      var stComposer = useState(function () { return normText(readLS('iw.composer', '')) }), composer = stComposer[0], setComposer = stComposer[1]
      var stModel = useState(function () { return readLS('iw.modelPref', null) }), modelPref = stModel[0], setModelPref = stModel[1]
      var stNew = useState(''), newId = stNew[0], setNewId = stNew[1]
      var stWidth = useState(0), wallWidth = stWidth[0], setWallWidth = stWidth[1]
      var wallRef = useRef(null)
      var toastTimer = useRef(null)
      var newTimer = useRef(null)
      var aliveRef = useRef(true)
      var storeRef = useRef(store); storeRef.current = store
      var toastRef = useRef(null)
      var compRef = useRef(null)

      useEffect(function () {
        aliveRef.current = true
        return function () {
          aliveRef.current = false
          if (toastTimer.current) clearTimeout(toastTimer.current)
          if (newTimer.current) clearTimeout(newTimer.current)
        }
      }, [])
      useEffect(function () { writeLS('iw.composer', composer) }, [composer])

      function showToast(text, tone, action) {
        if (!aliveRef.current) return
        if (toastTimer.current) clearTimeout(toastTimer.current)
        var t = { id: Date.now() + Math.random(), text: text, tone: tone || 'ok', action: action || null }
        setToast(t)
        toastTimer.current = setTimeout(function () {
          if (!aliveRef.current) return
          setToast(null); toastTimer.current = null
        }, action ? 6500 : (tone === 'error' ? 4200 : 2600))
      }
      toastRef.current = showToast

      // Quick-capture saves reach us as an event with the fresh note + rev.
      useEffect(function () {
        function onQuick(e) {
          var d = e.detail
          if (!d || !d.note) return
          var s = storeRef.current
          s.adoptExternal(d.note, d.rev)
          if (toastRef.current) toastRef.current(T('已从速记收进墙里', 'Added from quick capture'), 'ok')
        }
        window.addEventListener('iw:quick-saved', onQuick)
        return function () { window.removeEventListener('iw:quick-saved', onQuick) }
      }, [])

      useLayoutEffect(function () {
        if (store.status !== 'ready') return
        var el = wallRef.current
        if (!el) return
        function measure() {
          var w = el.clientWidth
          if (w > 0) setWallWidth(function (old) { return Math.abs(old - w) > 1 ? w : old })
        }
        measure()
        var ro = null
        try { ro = new ResizeObserver(measure); ro.observe(el) } catch (e) { window.addEventListener('resize', measure) }
        return function () { if (ro) ro.disconnect(); else window.removeEventListener('resize', measure) }
      }, [store.status])

      function patchNote(id, partial) {
        store.updateWall(function (w) {
          return Object.assign({}, w, { notes: w.notes.map(function (n) { return n.id === id ? Object.assign({}, n, partial) : n }) })
        })
      }
      function closeModals() { setQaId(null); setRevise(null); setStudioId(null); setArchiveOpen(false); setImportOpen(false) }
      function openQA(id) { closeModals(); setQaId(id) }
      function openStudio(id) { closeModals(); setStudioId(id) }
      function openRevise(noteId, versionId) { closeModals(); setRevise({ noteId: noteId, versionId: versionId }) }
      function onRuleGenerated(id) { closeModals(); setStudioId(id) }

      function archiveNote(id) {
        var at = nowIso()
        patchNote(id, { archived: true, archivedAt: at })
        if (qaId === id) setQaId(null)
        if (revise && revise.noteId === id) setRevise(null)
        if (studioId === id) setStudioId(null)
        showToast(T('已移到回收站，随时可以取回。', 'Moved to the archive — you can bring it back anytime.'), 'ok', {
          label: T('撤销', 'Undo'),
          run: function () {
            storeRef.current.updateWall(function (w) {
              return Object.assign({}, w, { notes: w.notes.map(function (n) { return n.id === id ? Object.assign({}, n, { archived: false, archivedAt: null }) : n }) })
            })
            showToast(T('已取回墙上。', 'Back on the wall.'), 'ok')
          },
        })
      }
      function restoreNote(id) {
        patchNote(id, { archived: false, archivedAt: null })
        showToast(T('已取回墙上。', 'Back on the wall.'), 'ok')
      }
      function removeNote(id) {
        var w0 = store.wall
        if (!w0) return
        var idx = -1
        for (var i = 0; i < w0.notes.length; i++) if (w0.notes[i].id === id) { idx = i; break }
        if (idx === -1) return
        var removed = w0.notes[idx]
        store.updateWall(function (w) { return Object.assign({}, w, { notes: w.notes.filter(function (n) { return n.id !== id }) }) }, { immediate: true })
        if (qaId === id) setQaId(null)
        if (revise && revise.noteId === id) setRevise(null)
        if (studioId === id) setStudioId(null)
        showToast(removed.archived ? T('已彻底删除这条灵感。', 'Deleted that note permanently.') : T('已从墙上取下这条灵感。', 'Removed that note from the wall.'), 'ok', {
          label: T('撤销', 'Undo'),
          run: function () {
            storeRef.current.updateWall(function (w) {
              if (w.notes.some(function (n) { return n.id === id })) return w
              var arr = w.notes.slice()
              arr.splice(Math.min(idx, arr.length), 0, removed)
              return Object.assign({}, w, { notes: arr })
            }, { immediate: true })
            showToast(T('已恢复。', 'Restored.'), 'ok')
          },
        })
      }
      function organize() {
        var w0 = store.wall
        if (!w0) return
        var prev = w0.notes.map(function (n) { return Object.assign({}, n) })
        store.updateWall(function (w) { return Object.assign({}, w, { notes: w.notes.map(function (n) { return Object.assign({}, n, { pos: null }) }) }) }, { immediate: true })
        showToast(T('重新排好了。', 'Wall tidied.'), 'ok', {
          label: T('撤销', 'Undo'),
          run: function () { storeRef.current.updateWall(function (w) { return Object.assign({}, w, { notes: prev }) }, { immediate: true }) },
        })
      }
      function setModelPrefAndStore(pref) {
        setModelPref(pref)
        writeLS('iw.modelPref', pref)
      }
      function copyPrompt(text) {
        copyText(text).then(function (ok) {
          if (ok) showToast(T('已复制提示词', 'Prompt copied'), 'ok')
          else showToast(T('复制没有成功，请打开提示词手动选择复制。', 'Copy failed — open the prompt and copy it by hand.'), 'warn')
        })
          .catch(function () { showToast(T('复制没有成功，请打开提示词手动选择复制。', 'Copy failed — open the prompt and copy it by hand.'), 'warn') })
      }
      function scheduleDraftFill(ui, text, beforeRef) {
        if (typeof window === 'undefined' || typeof window.setInterval !== 'function') return
        var startedAt = Date.now()
        var needle = text.slice(0, 48)
        var timer = window.setInterval(function () {
          try {
            if (Date.now() - startedAt > 8000) { window.clearInterval(timer); return }
            // Wait until DSH has actually switched the main view to the target session.
            if (!ui.mainReference || ui.mainReference === beforeRef) return
            if (!document.querySelector('[contenteditable="true"]')) return
            var conv = appCtx && typeof appCtx.get === 'function' ? appCtx.get('conversation') : null
            var input = conv && conv.input
            if (!input || typeof input.requestDraftInitialization !== 'function' || typeof input.shellFor !== 'function') { window.clearInterval(timer); return }
            var binding = ui.sessions && typeof ui.sessions.binding === 'function' ? ui.sessions.binding(ui.mainReference.sessionId) : null
            if (!binding) return
            var currentText = ''
            try {
              var sh = input.shellFor(binding)
              currentText = sh && sh.snapshot && sh.snapshot.draft != null ? String(sh.snapshot.draft) : ''
            } catch (readError) { currentText = '' }
            if (currentText.indexOf(needle) >= 0) { window.clearInterval(timer); return }
            // DSH's own startSession prefill can be lost while the new view is mounting.
            // Once the composer is on screen, writing the draft through the session shell sticks.
            input.requestDraftInitialization(binding, { prompt: text, whenDraftExists: 'replace' })
            try {
              var again = input.shellFor(binding)
              var afterText = again && again.snapshot && again.snapshot.draft != null ? String(again.snapshot.draft) : ''
              if (afterText.indexOf(needle) >= 0) window.clearInterval(timer)
            } catch (verifyError) { /* the next tick will check again */ }
          } catch (e) {
            window.clearInterval(timer)
          }
        }, 180)
      }
      function useInDSH(text) {
        var handled = false
        try {
          var ui = appCtx && typeof appCtx.get === 'function' ? appCtx.get('uiWorkspace') : null
          if (ui && typeof ui.startSession === 'function') {
            var beforeRef = ui.mainReference || null
            showToast(T('已放进新对话的输入框，没有替你发送。', 'Put into a new chat’s input — not sent for you.'), 'ok')
            setStudioId(null)
            ui.startSession(undefined, { prompt: text, whenDraftExists: 'replace' })
            handled = true
            scheduleDraftFill(ui, text, beforeRef)
            return
          }
        } catch (e) {
          if (window.console && console.warn) console.warn('[inspiration-wall] could not start a session', e)
        }
        if (!handled) {
          copyText(text).then(function (ok) {
            if (ok) showToast(T('没找到新对话入口，已把提示词复制到剪贴板。', 'Could not open a chat, so the prompt was copied instead.'), 'warn')
            else showToast(T('没能打开对话，也没能复制。请打开提示词手动复制。', 'Could not open a chat or copy. Please copy the prompt manually.'), 'error')
          })
            .catch(function () { showToast(T('没能打开对话，也没能复制。请打开提示词手动复制。', 'Could not open a chat or copy. Please copy the prompt manually.'), 'error') })
        }
      }
      function addComposerNote(raw) {
        var w = store.wall
        if (!w) return
        var text = normText(raw).trim()
        if (!text) { showToast(T('先写一点什么，再贴上墙。', 'Write something first.'), 'warn'); return }
        var active = w.notes.filter(function (n) { return !n.archived })
        var n = {
          id: uid('n'), text: text.slice(0, MAX_TEXT), createdAt: nowIso(), updatedAt: nowIso(),
          color: COLORS[active.length % COLORS.length], tags: [], pinned: false, archived: false,
        }
        store.updateWall(function (cur) { return Object.assign({}, cur, { notes: cur.notes.concat([n]) }) }, { immediate: true })
        setComposer(''); writeLS('iw.composer', '')
        setQuery(''); setFilter('all'); setActiveTag('')
        setNewId(n.id)
        if (newTimer.current) clearTimeout(newTimer.current)
        newTimer.current = setTimeout(function () { if (aliveRef.current) setNewId('') }, 4200)
        showToast(T('贴到墙上了。双击纸条上的文字，随时能改。', 'On the wall. Double-click the text to edit it anytime.'), 'ok')
      }
      function appendComposerSpeech(text) {
        setComposer(function (old) {
          var base = String(old || '')
          var joiner = base && !/\s$/.test(base) ? ' ' : ''
          return normText(base + joiner + text).slice(0, MAX_TEXT)
        })
        if (compRef.current) { try { compRef.current.focus() } catch (e) { /* ignore */ } }
      }
      function importNotes(parsed, mode) {
        setImportOpen(false)
        if (!parsed || !parsed.notes.length) { showToast(T('文件里没有可以导入的灵感。', 'No importable notes were found.'), 'warn'); return }
        store.updateWall(function (cur) {
          if (mode === 'replace') return Object.assign({}, cur, { notes: parsed.notes })
          var seen = {}
          cur.notes.forEach(function (n) { seen[n.id] = true })
          var added = parsed.notes.map(function (n) {
            var copy = Object.assign({}, n)
            if (seen[copy.id]) copy.id = uid('n')
            seen[copy.id] = true
            return copy
          })
          return Object.assign({}, cur, { notes: cur.notes.concat(added) })
        }, { immediate: true })
        showToast(mode === 'replace' ? T('已用文件里的内容替换整面墙。', 'The wall was replaced with the imported notes.')
          : T('已导入 ' + parsed.notes.length + ' 条灵感。', 'Imported ' + parsed.notes.length + ' notes.'), 'ok')
      }
      function exportWall() {
        var w = store.wall
        if (!w) return
        var now = new Date()
        function p(n) { return (n < 10 ? '0' : '') + n }
        var fname = 'inspiration-wall-' + now.getFullYear() + p(now.getMonth() + 1) + p(now.getDate()) + '-' + p(now.getHours()) + p(now.getMinutes()) + '.json'
        var payload = Object.assign({}, w, { exportedAt: now.toISOString(), app: 'dsh-inspiration-wall' })
        try { downloadText(fname, JSON.stringify(payload, null, 2)); showToast(T('已导出整面墙（连同提示词与问答）。', 'Exported the whole wall, prompts and Q&A included.'), 'ok') }
        catch (e) { showToast(T('导出没有成功。', 'Export failed.'), 'error') }
      }
      function retrySave() {
        store.updateWall(function (w) { return Object.assign({}, w, { notes: w.notes.slice() }) }, { immediate: true })
      }
      function clearFilters() { setQuery(''); setActiveTag(''); setFilter('all') }

      if (store.status === 'loading') {
        return h('div', { className: 'iw-app iw-theme-' + theme, 'data-iw-theme': theme },
          h('div', { className: 'iw-loading' },
            h('span', { className: 'iw-loading-mark' }, h(Icon, { name: 'sparkle', size: 28 })),
            h('p', null, T('正在翻开你的灵感墙…', 'Opening your wall…'))))
      }
      if (store.status === 'error' || !store.wall) {
        return h('div', { className: 'iw-app iw-theme-' + theme, 'data-iw-theme': theme },
          h('div', { className: 'iw-load-error', role: 'alert' },
            h('span', { className: 'iw-load-error-ic' }, h(Icon, { name: 'alert', size: 26 })),
            h('h2', null, T('暂时没能打开灵感墙', 'Could not open Inspiration Wall')),
            h('p', null, store.loadError || T('本机服务没有回应。', 'The local service did not answer.')),
            h('button', { type: 'button', className: 'iw-btn iw-btn-ink', onClick: function () { store.retryLoad() } }, h(Icon, { name: 'refresh', size: 14 }), T('再试一次', 'Try again')),
            h('p', { className: 'iw-load-error-sub' }, T('如果一直失败，请确认 DSH 的「灵感妙记墙」插件已启用。', 'If this keeps happening, check that the Inspiration Wall plugin is enabled in DSH.'))))
      }

      var wall = store.wall
      var active = wall.notes.filter(function (n) { return !n.archived })
      var archivedCount = wall.notes.length - active.length
      var kw = query.trim().toLowerCase()
      var filtered = active.filter(function (n) {
        if (filter === 'todo' && hasPrompt(n)) return false
        if (filter === 'done' && !hasPrompt(n)) return false
        if (filter === 'pinned' && !n.pinned) return false
        if (activeTag && !(Array.isArray(n.tags) && n.tags.indexOf(activeTag) !== -1)) return false
        return noteMatches(n, kw)
      })
      var counts = { all: active.length, todo: 0, done: 0, pinned: 0 }
      var tagMap = {}
      active.forEach(function (n) {
        if (hasPrompt(n)) counts.done++; else counts.todo++
        if (n.pinned) counts.pinned++
        if (Array.isArray(n.tags)) n.tags.forEach(function (t) { tagMap[t] = (tagMap[t] || 0) + 1 })
      })
      var tagEntries = Object.keys(tagMap).map(function (t) { return { tag: t, count: tagMap[t] } }).sort(function (a, b) { return b.count - a.count || a.tag.localeCompare(b.tag) })
      if (activeTag && !tagMap[activeTag]) tagEntries.unshift({ tag: activeTag, count: 0 })
      var shownTags = tagEntries.slice(0, 12)
      var hasFilters = !!(kw || activeTag || filter !== 'all')
      var effWidth = wallWidth || 960
      var layout = computeLayout(filtered, effWidth, sort)
      var anyManual = filtered.some(function (n) { return !!n.pos })
      var canvasHeight = layout.height
      if (anyManual) {
        filtered.forEach(function (n) {
          var p = n.pos || layout.positions[n.id]
          if (p) canvasHeight = Math.max(canvasHeight, p.y + estimateHeight(n) + 56)
        })
      }
      var activeCountText = active.length + ' ' + T('张纸条', active.length === 1 ? 'note' : 'notes')
      var nextColor = COLORS[active.length % COLORS.length]
      var qaNote = qaId ? wall.notes.filter(function (n) { return n.id === qaId })[0] : null
      var studioNote = studioId ? wall.notes.filter(function (n) { return n.id === studioId })[0] : null
      var reviseNote = revise ? wall.notes.filter(function (n) { return n.id === revise.noteId })[0] : null
      var reviseVersion = null
      if (reviseNote && reviseNote.prompt && Array.isArray(reviseNote.prompt.versions)) {
        for (var rvi = 0; rvi < reviseNote.prompt.versions.length; rvi++) {
          if (reviseNote.prompt.versions[rvi].id === revise.versionId) { reviseVersion = reviseNote.prompt.versions[rvi]; break }
        }
      }
      var toastIcon = toast && (toast.tone === 'error' || toast.tone === 'warn') ? 'alert' : 'check'
      var showComposer = true

      var filterBtns = h('div', { className: 'iw-filters', role: 'group', 'aria-label': T('筛选纸条', 'Filter notes') },
        [['all', T('全部', 'All')], ['todo', T('待优化', 'To refine')], ['done', T('已优化', 'Optimized')], ['pinned', T('已置顶', 'Pinned')]].map(function (pair) {
          var key = pair[0], on = filter === key
          return h('button', { key: key, type: 'button', className: 'iw-filter' + (on ? ' is-on' : ''), 'aria-pressed': on, onClick: function () { setFilter(key) } },
            pair[1], h('span', { className: 'iw-filter-n' }, String(counts[key])))
        }))

      var composerEl = showComposer ? h('section', { className: 'iw-composer iw-p-' + nextColor, 'aria-label': T('记一条新灵感', 'Write a new note') },
        h('span', { className: 'iw-tape', 'aria-hidden': 'true' }),
        h('div', { className: 'iw-composer-in' },
          h('label', { className: 'iw-composer-label', htmlFor: 'iw-composer-text' },
            h('span', { className: 'iw-composer-dot' }, h(Icon, { name: 'sparkle', size: 13 })),
            T('记一条', 'Jot it down'),
            h('span', { className: 'iw-composer-sub' }, T('灵光来了，先接住', 'Catch the spark before it fades'))),
          h('textarea', {
            id: 'iw-composer-text', ref: compRef, className: 'iw-composer-text', value: composer, rows: 2, maxLength: MAX_TEXT,
            placeholder: T('脑子里刚闪过什么？用一两句话写下来就好。', 'What just flashed through your mind? One or two sentences is plenty.'),
            'aria-label': T('记一条新灵感', 'Write a new note'),
            onChange: function (e) { setComposer(e.target.value) },
            onKeyDown: function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addComposerNote(composer) } },
          }),
          h('div', { className: 'iw-composer-foot' },
            h('span', { className: 'iw-composer-hint' }, h('kbd', null, 'Ctrl'), ' + ', h('kbd', null, 'Enter'), ' ', T('贴上墙', 'to stick it up'), ' · ', T('右 Alt 在任意页面速记', 'Right Alt opens quick capture anywhere')),
            h(VoiceMic, { ctx: props.ctx, onText: appendComposerSpeech, onError: function (msg) { if (msg) showToast(msg, 'error') } }),
            h('span', { className: 'iw-char-count' }, composer.length + '/' + MAX_TEXT),
            h('button', { type: 'button', className: 'iw-btn iw-btn-ink iw-btn-stick', disabled: !composer.trim(), onClick: function () { addComposerNote(composer) } },
              h(Icon, { name: 'plus', size: 15 }), T('贴上墙', 'Stick it up'))))) : null

      var wallContent
      if (filtered.length === 0) {
        wallContent = h('div', { className: 'iw-empty' },
          active.length === 0
            ? h('div', { className: 'iw-empty-card' },
              h('span', { className: 'iw-empty-spark' }, h(Icon, { name: 'sparkle', size: 26 })),
              h('h2', null, T('脑子里刚闪过的那一下，', 'That flash of an idea —'), h('br'), T('先贴在这里。', 'stick it here first.')),
              h('p', null, T('不用整理成句子，也不用想好怎么用。记下来，之后可以让它变成一条完整的提示词。', 'No need to polish it or know how you will use it. Capture it now; turn it into a full prompt later.')),
              h('span', { className: 'iw-empty-key' }, h('kbd', null, '右 Alt'), ' ', T('随时速记 · 写下第一张纸条', 'Quick capture anywhere · write your first note')))
            : h('div', { className: 'iw-empty iw-empty-filter' },
              h(Icon, { name: 'search', size: 26 }),
              h('p', null, T('这面墙上暂时没有符合条件的纸条。', 'Nothing on this wall matches those filters yet.')),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ghost', onClick: clearFilters }, T('清除筛选，看看全部', 'Clear filters and see all'))))
      } else {
        wallContent = h('div', { className: 'iw-wall', style: { height: canvasHeight + 'px' } },
          filtered.map(function (n) {
            var p = n.pos || layout.positions[n.id] || { x: 28, y: 28 }
            var safeTop = p.y
            var safeLeft = clamp(p.x, 0, Math.max(0, effWidth - layout.colW))
            return h(NoteCard, {
              key: n.id, note: n, isNew: n.id === newId, autoLayout: !anyManual,
              style: { left: safeLeft + 'px', top: safeTop + 'px', width: layout.colW + 'px', '--iw-rot': rotationOf(n.id) + 'deg', zIndex: n.pinned ? 2 : (n.id === newId ? 6 : undefined) },
              patch: patchNote, archive: archiveNote, remove: removeNote, openStudio: openStudio, openQA: openQA, startOptimize: openQA,
              onTagClick: function (tag) { setActiveTag(activeTag === tag ? '' : tag) },
              onCopy: copyPrompt, onUse: useInDSH, toast: showToast,
            })
          }))
      }

      return h('div', { className: 'iw-app iw-theme-' + theme, 'data-iw-theme': theme },
        h('div', { className: 'iw-topwrap' },
          h('header', { className: 'iw-head' },
            h('div', { className: 'iw-brand' },
              h('span', { className: 'iw-logo', 'aria-hidden': 'true' }, h(Icon, { name: 'sparkle', size: 20 })),
              h('div', { className: 'iw-brand-text' },
                h('h1', { className: 'iw-title' }, T('灵感妙记墙', 'Inspiration Wall')),
                h('p', { className: 'iw-sub' }, T('把灵光乍现的想法贴下来，攒成你的巧思', 'Pin down a flash of an idea and turn it into a prompt when you are ready')))),
            h('div', { className: 'iw-head-actions' },
              h('span', { className: 'iw-hotkey-hint' }, h('kbd', null, '右 Alt'), ' ', T('速记', 'Quick capture')),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ghost iw-headbtn', 'aria-label': T('导入', 'Import'), title: T('导入 JSON', 'Import JSON'), onClick: function () { closeModals(); setImportOpen(true) } },
                h(Icon, { name: 'import', size: 15 }), h('span', { className: 'iw-btn-label' }, T('导入', 'Import'))),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ghost iw-headbtn', 'aria-label': T('导出', 'Export'), title: T('导出整面墙为 JSON', 'Export the whole wall as JSON'), onClick: exportWall },
                h(Icon, { name: 'export', size: 15 }), h('span', { className: 'iw-btn-label' }, T('导出', 'Export'))),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ghost iw-headbtn', 'aria-label': T('回收站', 'Archive'), title: T('回收站', 'Archive'), onClick: function () { closeModals(); setArchiveOpen(true) } },
                h(Icon, { name: 'archive', size: 15 }), h('span', { className: 'iw-btn-label' }, T('回收站', 'Archive')),
                archivedCount ? h('span', { className: 'iw-count' }, String(archivedCount)) : null),
              h('button', { type: 'button', className: 'iw-btn iw-btn-ghost iw-headbtn', 'aria-label': T('整理一下', 'Tidy up'), title: T('重新整理纸条的位置', 'Smartly rearrange the wall'), disabled: active.length === 0, onClick: organize },
                h(Icon, { name: 'undo', size: 15 }), h('span', { className: 'iw-btn-label' }, T('整理一下', 'Tidy up'))))),
          h('div', { className: 'iw-metarow' },
            h('span', { className: 'iw-meta-left' }, T('墙上现在有 ', 'On the wall: '), h('strong', null, activeCountText), anyManual ? h('span', { className: 'iw-hint-dot' }, T(' · 位置已按你的拖动记住', ' · positions remember your drags')) : (active.length > 0 ? h('span', { className: 'iw-hint-dot' }, T(' · 位置会自动排好，拖一张试试', ' · auto-arranged; try dragging one')) : null)),
            h('span', { className: 'iw-savestate' },
              store.saveState === 'saving' ? h('span', { className: 'iw-saving' }, h('span', { className: 'iw-spin iw-spin-sm' }), T('正在收好…', 'Saving…')) : null,
              (store.saveState === 'saved' || (store.saveState === 'idle' && false)) ? h('span', { className: 'iw-saved' }, h(Icon, { name: 'check', size: 12 }), T('已保存到本机', 'Saved locally')) : null,
              store.saveState === 'error' ? h('span', { className: 'iw-saveerr', role: 'alert' }, h(Icon, { name: 'alert', size: 13 }), T('没保存上：', 'Not saved: '), store.saveError || '', ' ', h('button', { type: 'button', className: 'iw-linkbtn', onClick: retrySave }, T('再试一次', 'Retry'))) : null)),
          store.conflict ? h('div', { className: 'iw-banner iw-banner-warn', role: 'status' },
            h(Icon, { name: 'alert', size: 15 }),
            h('span', null, T('这面墙刚刚在别处有了更新，已为你载入最新内容。刚才未保存的改动可能需要重新做一次。', 'This wall was just updated elsewhere, so the latest copy has been loaded. Any unsaved change from a moment ago may need redoing.')),
            h('button', { type: 'button', className: 'iw-linkbtn', onClick: store.dismissConflict }, T('知道了', 'Got it'))) : null,
          h('div', { className: 'iw-toolbar' },
            h('label', { className: 'iw-search' },
              h(Icon, { name: 'search', size: 16 }),
              h('input', { type: 'search', value: query, placeholder: T('搜原文、提示词、标签…', 'Search notes, prompts, tags…'), 'aria-label': T('搜索纸条', 'Search notes'), onChange: function (e) { setQuery(e.target.value) } }),
              query ? h('button', { type: 'button', className: 'iw-search-clear', 'aria-label': T('清空搜索', 'Clear search'), onClick: function () { setQuery('') } }, h(Icon, { name: 'x', size: 13 })) : null),
            filterBtns,
            h('label', { className: 'iw-sort' }, T('排序', 'Sort'),
              h('select', { className: 'iw-select iw-select-sm', value: sort, 'aria-label': T('排序', 'Sort'), onChange: function (e) { setSort(e.target.value) } },
                h('option', { value: 'new' }, T('最新在前', 'Newest first')),
                h('option', { value: 'old' }, T('最早在前', 'Oldest first'))))),
        shownTags.length ? h('div', { className: 'iw-tagrow', role: 'group', 'aria-label': T('按标签筛选', 'Filter by tag') },
            h('span', { className: 'iw-tagrow-cap' }, h(Icon, { name: 'tag', size: 12 }), ' ', T('标签', 'Tags')),
            shownTags.map(function (t) {
              var on = activeTag === t.tag
              return h('button', { key: t.tag, type: 'button', className: 'iw-tag iw-tag-filter' + (on ? ' is-on' : ''), 'aria-pressed': on, onClick: function () { setActiveTag(on ? '' : t.tag) } },
                '#' + t.tag, h('span', { className: 'iw-tag-count' }, String(t.count)))
            }),
            tagEntries.length > 12 ? h('span', { className: 'iw-tag-more' }, T('另有 ', 'and ') + (tagEntries.length - 12) + T(' 个', ' more')) : null,
            activeTag || kw ? h('button', { type: 'button', className: 'iw-linkbtn iw-clear', onClick: clearFilters }, T('清除筛选', 'Clear filters')) : null) : null),
        h('main', { className: 'iw-main', ref: wallRef, 'aria-label': T('灵感纸条墙', 'Notes on the wall') },
          composerEl,
          wallContent),
        qaNote ? h(QADialog, { note: qaNote, models: store.models, modelPref: modelPref, onChangeModel: setModelPrefAndStore, patch: patchNote, toast: showToast, onClose: function () { setQaId(null) }, onDone: onRuleGenerated }) : null,
        reviseNote && reviseVersion ? h(InterviewDialog, { mode: 'revise', note: reviseNote, currentVersion: reviseVersion, models: store.models, modelPref: modelPref, onChangeModel: setModelPrefAndStore, patch: patchNote, toast: showToast, onClose: function () { setRevise(null) }, onDone: onRuleGenerated }) : null,
        studioNote ? h(PromptStudio, { note: studioNote, models: store.models, modelPref: modelPref, onChangeModel: setModelPrefAndStore, patch: patchNote, toast: showToast, onCopy: copyPrompt, onUse: useInDSH, onRevise: openRevise, onClose: function () { setStudioId(null) } }) : null,
        archiveOpen ? h(ArchiveDrawer, { wall: wall, onClose: function () { setArchiveOpen(false) }, restore: restoreNote, remove: removeNote }) : null,
        importOpen ? h(ImportDialog, { wall: wall, onClose: function () { setImportOpen(false) }, onImport: importNotes }) : null,
        toast ? h('div', { className: 'iw-toast iw-toast-' + (toast.tone || 'ok'), role: toast.tone === 'error' ? 'alert' : 'status', 'aria-live': 'polite', key: toast.id },
          h(Icon, { name: toastIcon, size: 16 }),
          h('span', { className: 'iw-toast-text' }, toast.text),
          toast.action ? h('button', { type: 'button', className: 'iw-toast-action', onClick: function () { if (toastTimer.current) { clearTimeout(toastTimer.current); toastTimer.current = null } setToast(null); toast.action.run() } }, toast.action.label) : null,
          h('button', { type: 'button', className: 'iw-toast-x', 'aria-label': T('关闭提示', 'Dismiss'), onClick: function () { if (toastTimer.current) { clearTimeout(toastTimer.current); toastTimer.current = null } setToast(null) } }, h(Icon, { name: 'x', size: 13 }))) : null)
    }

    function InspirationIcon(props) {
      return h('span', { className: 'iw-sideicon' + (props && props.active ? ' is-active' : ''), 'aria-hidden': 'true' }, h(Icon, { name: 'sparkle', size: 19 }))
    }

    var CSS_TEXT = `
/* ------------------------------------------------------------------ *
 * Inspiration Wall — styles
 * Everything is scoped under .iw-app / .iw-backdrop / .iw-quick / .iw-toast
 * so the DSH shell keeps its own look. Warm ink + paper, not glassmorphism.
 * ------------------------------------------------------------------ */
.iw-app, .iw-quick-backdrop {
  --iw-sans: var(--dsw-font-family, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif);
  --iw-serif: "Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif;
      --iw-ink: #2f251c; --iw-ink-soft: #6f6050; --iw-ink-faint: #75624e;
  --iw-page: #f3ece1; --iw-page-2: #ece2d3;
  --iw-panel: #fcf8f0; --iw-surface-1: #fbf7ef; --iw-surface-2: #f2eadd; --iw-hover: rgba(90, 60, 30, .07);
  --iw-line: rgba(80, 56, 30, .16);
      --iw-accent: #b15b2d; --iw-accent-hover: #9d4d24; --iw-accent-deep: #7f411e; --iw-accent-soft: #f2ddca; --iw-on-accent: #fff8ef;
  --iw-accent-line: rgba(160, 86, 42, .38); --iw-accent-glow: rgba(180, 96, 48, .16);
  --iw-ok: #416b4e; --iw-danger: #9a392b; --iw-warn-ink: #7c511f;
  --iw-warn-bg: #f6ead4; --iw-warn-line: #e1c99f; --iw-err-bg: #f8e3db; --iw-err-line: #e6b9a9;
  --iw-focus: #b66638; --iw-tag-bg: rgba(110, 78, 40, .09); --iw-tag-ink: #6e5436;
  --iw-backdrop: rgba(28, 20, 14, .48); --iw-tape: rgba(247, 234, 196, .66);
}
.iw-app.iw-theme-dark {
      --iw-ink: #f0e6d8; --iw-ink-soft: #b8a895; --iw-ink-faint: #9b8a75;
  --iw-page: #1b1714; --iw-page-2: #15110f; --iw-panel: #241e19; --iw-surface-1: #2a231d; --iw-surface-2: #211b16;
  --iw-hover: rgba(255, 234, 205, .06); --iw-line: rgba(236, 211, 178, .14);
      --iw-accent: #d17a47; --iw-accent-hover: #de8852; --iw-accent-deep: #f0a874; --iw-accent-soft: #3c2a1d; --iw-on-accent: #241a10;
  --iw-accent-line: rgba(224, 142, 87, .45); --iw-accent-glow: rgba(214, 132, 78, .16);
  --iw-ok: #8fbf99; --iw-danger: #ea9b86; --iw-warn-ink: #e6b97e;
  --iw-warn-bg: #33261a; --iw-warn-line: #5d4427; --iw-err-bg: #3a231c; --iw-err-line: #6f3c2e;
  --iw-focus: #e39b65; --iw-tag-bg: rgba(255, 225, 190, .09); --iw-tag-ink: #d3bca0;
  --iw-backdrop: rgba(6, 5, 3, .62); --iw-tape: rgba(240, 224, 189, .35);
  color-scheme: dark;
}
.iw-app *, .iw-app *::before, .iw-app *::after,
.iw-quick *, .iw-quick *::before, .iw-quick *::after { box-sizing: border-box; }
.iw-app {
  height: 100%; width: 100%; min-height: 0; display: flex; flex-direction: column; overflow: hidden;
  background: var(--iw-page); color: var(--iw-ink); font-family: var(--iw-sans); font-size: 14px; line-height: 1.55;
  -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility;
}
.iw-app button, .iw-app input, .iw-app textarea, .iw-app select { font-family: inherit; }
.iw-app :is(button, input, textarea, select, a):focus-visible { outline: 2px solid var(--iw-focus); outline-offset: 2px; }
.iw-sideicon { display: inline-flex; align-items: center; justify-content: center; width: 100%; height: 100%; color: inherit; }
.iw-ic { display: inline-block; flex: 0 0 auto; vertical-align: middle; }

/* ---------- shared controls ---------- */
.iw-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  border: 1px solid transparent; border-radius: 10px; padding: 8px 13px;
  font: inherit; font-weight: 600; font-size: 13px; line-height: 1.4; white-space: nowrap;
  cursor: pointer; background: transparent; color: var(--iw-ink);
  transition: background .15s ease, border-color .15s ease, color .15s ease, transform .08s ease;
}
.iw-btn:hover:not(:disabled) { background: var(--iw-hover); }
.iw-btn:active:not(:disabled) { transform: translateY(1px); }
.iw-btn:disabled { opacity: .45; cursor: not-allowed; }
.iw-btn-ghost { border-color: var(--iw-line); background: var(--iw-surface-1); }
    .iw-btn-ink { background: var(--iw-accent); border-color: var(--iw-accent); color: var(--iw-on-accent); box-shadow: 0 4px 10px -6px rgba(130, 58, 25, .7); }
.iw-btn-ink:hover:not(:disabled) { background: var(--iw-accent-hover); border-color: var(--iw-accent-hover); }
.iw-btn-spark { background: var(--iw-accent-soft); border-color: var(--iw-accent-line); color: var(--iw-accent-deep); }
.iw-btn-small { padding: 5px 10px; font-size: 12px; border-radius: 8px; }
.iw-btn-danger { color: var(--iw-danger); }
.iw-btn-stick { padding: 7px 15px; }
.iw-btn-label { display: inline; }
.iw-iconbtn {
  display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto;
  width: 32px; height: 32px; border-radius: 9px; border: 0; background: transparent; color: var(--iw-ink-soft); cursor: pointer;
}
.iw-iconbtn:hover { background: var(--iw-hover); color: var(--iw-ink); }
.iw-linkbtn {
  border: 0; background: transparent; color: var(--iw-accent-deep); font: inherit; font-size: 12px; font-weight: 600;
  cursor: pointer; padding: 2px 0; text-decoration: underline; text-decoration-color: transparent; text-underline-offset: 3px;
}
.iw-linkbtn:hover { text-decoration-color: currentColor; }
.iw-grow { flex: 1 1 auto; }
.iw-push { margin-left: auto; }
.iw-select {
  font: inherit; font-size: 12.5px; height: 32px; max-width: 100%; padding: 0 8px;
  border: 1px solid var(--iw-line); border-radius: 8px; background: var(--iw-surface-1); color: var(--iw-ink);
}
.iw-select-sm { height: 30px; }
.iw-inline-error {
  display: flex; gap: 6px; align-items: flex-start; margin: 10px 0; padding: 8px 10px;
  background: var(--iw-err-bg); border: 1px solid var(--iw-err-line); color: var(--iw-danger);
  border-radius: 9px; font-size: 12.5px; line-height: 1.6;
}
.iw-srlabel { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.iw-spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; display: inline-block; animation: iw-rotate .8s linear infinite; flex: 0 0 auto; opacity: .8; }
.iw-spin-sm { width: 11px; height: 11px; border-width: 1.5px; }
@keyframes iw-rotate { to { transform: rotate(360deg); } }
@keyframes iw-breathe { 0%, 100% { transform: rotate(-4deg) scale(1); } 50% { transform: rotate(2deg) scale(1.05); } }
@keyframes iw-pop {
  0% { opacity: 0; transform: translateY(14px) rotate(calc(var(--iw-rot, 0deg) - 2deg)) scale(.97); }
  100% { opacity: 1; transform: rotate(var(--iw-rot, 0deg)) scale(1); }
}

/* ---------- loading / error ---------- */
.iw-loading, .iw-load-error {
  flex: 1 1 auto; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 12px; padding: 40px 24px; text-align: center; color: var(--iw-ink-soft);
}
.iw-loading-mark {
  width: 52px; height: 52px; display: inline-flex; align-items: center; justify-content: center;
  border-radius: 16px 16px 16px 5px; background: var(--iw-accent-soft); color: var(--iw-accent-deep);
  animation: iw-breathe 1.8s ease-in-out infinite;
}
.iw-loading p { margin: 0; font-family: var(--iw-serif); font-size: 16px; color: var(--iw-ink-soft); }
.iw-load-error { max-width: 480px; margin: 0 auto; }
.iw-load-error-ic { width: 50px; height: 50px; border-radius: 14px; display: inline-flex; align-items: center; justify-content: center; background: var(--iw-warn-bg); color: var(--iw-warn-ink); }
.iw-load-error h2 { margin: 4px 0 0; font-family: var(--iw-serif); font-size: 20px; color: var(--iw-ink); font-weight: 700; }
.iw-load-error p { margin: 0; font-size: 13px; line-height: 1.7; color: var(--iw-ink-soft); }
.iw-load-error-sub { font-size: 11.5px !important; color: var(--iw-ink-faint) !important; margin-top: 4px !important; }

/* ---------- header ---------- */
.iw-topwrap { flex: 0 0 auto; padding: 18px 28px 0; }
.iw-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.iw-brand { display: flex; align-items: center; gap: 12px; min-width: 0; }
.iw-brand-text { min-width: 0; }
.iw-logo {
  width: 44px; height: 44px; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center;
  border-radius: 14px 14px 14px 4px; background: var(--iw-accent); color: #fff8ef;
  box-shadow: 0 5px 12px -6px rgba(160, 70, 30, .7); transform: rotate(-3deg);
}
.iw-theme-dark .iw-logo { color: #21150e; }
.iw-title { margin: 0; font-family: var(--iw-serif); font-size: 24px; font-weight: 700; letter-spacing: .03em; line-height: 1.2; color: var(--iw-ink); }
.iw-sub { margin: 4px 0 0; color: var(--iw-ink-soft); font-size: 12.5px; }
.iw-head-actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 2px 4px; }
.iw-headbtn { padding: 7px 10px; font-size: 12.5px; background: transparent; border-color: transparent; color: var(--iw-ink-soft); }
.iw-headbtn:hover:not(:disabled) { background: var(--iw-surface-1); color: var(--iw-ink); }
.iw-headbtn .iw-count { margin-left: 1px; }
.iw-hotkey-hint { display: inline-flex; align-items: center; gap: 5px; margin-right: 8px; color: var(--iw-ink-faint); font-size: 11.5px; white-space: nowrap; }
.iw-count {
  display: inline-flex; min-width: 20px; height: 18px; padding: 0 6px; border-radius: 99px;
  align-items: center; justify-content: center; background: var(--iw-tag-bg); color: var(--iw-ink-soft);
  font-size: 10.5px; font-weight: 700; font-variant-numeric: tabular-nums;
}
.iw-metarow { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px 12px; margin-top: 12px; font-size: 12px; color: var(--iw-ink-soft); }
.iw-meta-left { line-height: 1.6; }
.iw-meta-left strong { color: var(--iw-ink); font-weight: 700; }
.iw-hint-dot { color: var(--iw-ink-faint); }
.iw-savestate { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; min-height: 18px; font-size: 11.5px; }
.iw-saved { display: inline-flex; gap: 4px; align-items: center; color: var(--iw-ok); }
.iw-saving { display: inline-flex; gap: 6px; align-items: center; color: var(--iw-ink-soft); }
.iw-saveerr { display: inline-flex; gap: 6px; align-items: center; flex-wrap: wrap; color: var(--iw-danger); }
.iw-banner { display: flex; align-items: center; gap: 8px; margin-top: 10px; padding: 8px 12px; border-radius: 10px; font-size: 12.5px; line-height: 1.6; }
.iw-banner-warn { background: var(--iw-warn-bg); border: 1px solid var(--iw-warn-line); color: var(--iw-warn-ink); }

/* ---------- toolbar ---------- */
.iw-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
.iw-search {
  flex: 1 1 220px; min-width: 170px; height: 36px; display: flex; align-items: center; gap: 8px;
  padding: 0 10px; border: 1px solid var(--iw-line); border-radius: 11px;
  background: var(--iw-surface-1); color: var(--iw-ink-faint);
}
.iw-search:focus-within { border-color: var(--iw-accent-line); box-shadow: 0 0 0 3px var(--iw-accent-glow); }
.iw-search input {
  flex: 1 1 auto; min-width: 0; height: 100%; padding: 0 !important; margin: 0;
  border: 0 !important; outline: 0 !important; box-shadow: none !important;
  background: transparent !important; color: var(--iw-ink) !important; font: inherit; font-size: 13px;
}
.iw-search input::placeholder { color: var(--iw-ink-faint); }
.iw-search input::-webkit-search-cancel-button { display: none; }
.iw-search-clear { border: 0; background: transparent; color: var(--iw-ink-faint); padding: 2px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; cursor: pointer; }
.iw-search-clear:hover { background: var(--iw-hover); color: var(--iw-ink); }
.iw-filters { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 2px; padding: 3px; border: 1px solid var(--iw-line); border-radius: 11px; background: var(--iw-surface-2); }
.iw-filter {
  display: inline-flex; align-items: center; gap: 5px; border: 0; background: transparent; border-radius: 8px;
  padding: 6px 10px; font: inherit; font-size: 12.5px; font-weight: 600; white-space: nowrap; color: var(--iw-ink-soft); cursor: pointer;
}
.iw-filter:hover { color: var(--iw-ink); }
.iw-filter.is-on { background: var(--iw-surface-1); color: var(--iw-ink); box-shadow: 0 1px 4px rgba(70, 45, 25, .14); }
.iw-filter-n { font-size: 11px; font-weight: 500; color: var(--iw-ink-faint); font-variant-numeric: tabular-nums; }
.iw-filter.is-on .iw-filter-n { color: var(--iw-accent-deep); }
.iw-sort { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; font-size: 12px; color: var(--iw-ink-soft); white-space: nowrap; }
.iw-tagrow { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 10px; font-size: 12px; color: var(--iw-ink-soft); }
.iw-tagrow-cap { display: inline-flex; align-items: center; gap: 4px; margin-right: 2px; color: var(--iw-ink-faint); }
.iw-tag-more { color: var(--iw-ink-faint); font-size: 11.5px; }
.iw-tag {
  display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px; border: 0; border-radius: 6px 7px 7px 6px;
  background: var(--iw-tag-bg); color: var(--iw-tag-ink); font-family: inherit; font-size: 11.5px; font-weight: 600; line-height: 1.5;
}
.iw-tag-filter { cursor: pointer; border: 1px solid transparent; }
.iw-tag-filter:hover { border-color: var(--iw-accent-line); }
    .iw-tag-filter.is-on { background: var(--iw-accent); color: var(--iw-on-accent); }
.iw-tag-count { font-size: 10.5px; font-weight: 500; opacity: .65; }

/* ---------- main scroll area ---------- */
.iw-main { flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: hidden; position: relative; scrollbar-gutter: stable; }
.iw-main::-webkit-scrollbar, .iw-qa-list::-webkit-scrollbar, .iw-archive-list::-webkit-scrollbar,
.iw-studio-main::-webkit-scrollbar, .iw-studio-side::-webkit-scrollbar, .iw-modal::-webkit-scrollbar, .iw-quick::-webkit-scrollbar { width: 9px; height: 9px; }
.iw-main::-webkit-scrollbar-thumb, .iw-qa-list::-webkit-scrollbar-thumb, .iw-archive-list::-webkit-scrollbar-thumb,
.iw-studio-main::-webkit-scrollbar-thumb, .iw-studio-side::-webkit-scrollbar-thumb, .iw-modal::-webkit-scrollbar-thumb, .iw-quick::-webkit-scrollbar-thumb {
  background: var(--iw-line); border-radius: 99px; border: 2px solid transparent; background-clip: padding-box;
}

/* ---------- paper palette (notes stay paper-coloured in both themes) ---------- */
.iw-p-butter { --iw-paper: #f8edb2; --iw-note-accent: #b58b2d; }
.iw-p-peach  { --iw-paper: #f8dcc0; --iw-note-accent: #c1713b; }
.iw-p-rose   { --iw-paper: #f6d3d1; --iw-note-accent: #b25e5e; }
.iw-p-mint   { --iw-paper: #d7ebc8; --iw-note-accent: #5f8b56; }
.iw-p-sky    { --iw-paper: #cfe4f4; --iw-note-accent: #4d7da0; }
.iw-p-butter, .iw-p-peach, .iw-p-rose, .iw-p-mint, .iw-p-sky {
      --iw-note-ink: #32261b; --iw-note-soft: #6a5742; --iw-link: #83461f;
  --iw-note-shadow: 0 12px 22px -14px rgba(76, 54, 22, .48), 0 2px 4px rgba(76, 54, 22, .13);
}

/* ---------- quick composer (a fresh sticky note on top of the wall) ---------- */
.iw-composer {
  position: relative; margin: 22px 28px 0; padding: 18px 20px 12px;
  background: var(--iw-paper); color: var(--iw-note-ink);
  border: 1px solid rgba(76, 52, 25, .10); border-radius: 4px 7px 5px 8px;
  box-shadow: var(--iw-note-shadow); transform: rotate(-.35deg);
}
.iw-composer .iw-btn-ink { background: #9d4f24; border-color: #9d4f24; color: #fff8ef; }
.iw-composer .iw-btn-ink:hover:not(:disabled) { background: #8d4420; border-color: #8d4420; }
.iw-composer .iw-btn-ink:disabled { background: rgba(62, 43, 26, .28); border-color: transparent; box-shadow: none; }
.iw-tape {
  position: absolute; top: -11px; left: 50%; width: 86px; height: 23px; margin-left: -43px; z-index: 3;
  background: rgba(248, 235, 196, .68); box-shadow: 0 1px 2px rgba(50, 30, 10, .12);
  clip-path: polygon(3% 0, 97% 4%, 100% 34%, 97% 100%, 2% 95%, 0 38%);
  pointer-events: none;
}
.iw-composer > .iw-tape { transform: rotate(-2.2deg); }
.iw-composer-in { display: flex; flex-direction: column; }
.iw-composer-label { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; font-family: var(--iw-serif); font-size: 14px; font-weight: 700; letter-spacing: .02em; color: #3a2e22; }
.iw-composer-dot { display: inline-flex; color: var(--iw-note-accent); }
.iw-composer-sub { margin-left: 4px; font-family: var(--iw-sans); font-size: 11.5px; font-weight: 400; color: #7c6a55; }
.iw-composer-text {
  display: block; width: 100%; min-height: 62px; margin: 8px 0 8px; padding: 0 !important;
  border: 0 !important; outline: 0 !important; box-shadow: none !important; resize: vertical;
  background: transparent !important; color: #2a221b !important;
  font-family: var(--iw-serif) !important; font-size: 17px; line-height: 1.7;
}
.iw-composer-text::placeholder { color: rgba(80, 62, 40, .42); }
.iw-composer-text:focus-visible { outline: 2px solid var(--iw-focus) !important; outline-offset: 2px !important; border-radius: 8px; }
.iw-composer-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 10px; padding-top: 8px; border-top: 1px dashed rgba(80, 58, 35, .22); }
.iw-composer-hint { flex: 1 1 200px; font-size: 11px; line-height: 1.65; color: #7c6b57; }
.iw-char-count { font-size: 11px; color: #8a7862; font-variant-numeric: tabular-nums; }
.iw-mic { display: inline-flex; align-items: center; justify-content: center; gap: 5px; height: 30px; padding: 0 10px; border: 1px solid rgba(85, 60, 35, .25); border-radius: 9px; background: rgba(255, 255, 255, .42); color: #4a3a2b; font: inherit; font-size: 11.5px; font-weight: 600; line-height: 1.4; white-space: nowrap; cursor: pointer; }
.iw-mic:hover:not(:disabled) { background: rgba(255, 255, 255, .7); }
.iw-mic:focus-visible { outline: 2px solid var(--iw-focus); outline-offset: 2px; }
.iw-mic:disabled { opacity: .55; cursor: not-allowed; }
.iw-mic.is-rec { color: #7d2e1c; border-color: #c9775c; background: #f8dbce; }
.iw-mic-dot { width: 8px; height: 8px; border-radius: 50%; background: #c43a2a; flex: 0 0 auto; box-shadow: 0 0 0 2px rgba(196, 58, 42, .18); }
.iw-quick-voiceline { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 8px 0 0; }
.iw-quick-voicehint { flex: 1 1 220px; font-size: 10.5px; line-height: 1.6; color: #7b6852; }
.iw-app kbd {
  font-family: var(--iw-sans); font-size: 10.5px; line-height: 1; padding: 3px 5px;
  border: 1px solid var(--iw-line); border-bottom-width: 2px; border-radius: 5px;
  background: var(--iw-surface-1); color: var(--iw-ink-soft);
}
.iw-composer kbd { border-color: rgba(70, 48, 28, .25); background: rgba(255, 255, 255, .35); color: #5f4d39; }

/* ---------- the wall ---------- */
.iw-wall { position: relative; width: 100%; margin-top: 10px; }
.iw-note {
  position: absolute; display: flex; flex-direction: column; gap: 8px; padding: 18px 16px 11px;
      --iw-note-soft: #6a5742; --iw-note-ink: #32261b; --iw-tag-bg: rgba(74, 50, 28, .10); --iw-tag-ink: #5c4632;
  background: var(--iw-paper); background-image: linear-gradient(180deg, rgba(255, 255, 255, .24), rgba(255, 255, 255, 0) 26%);
  color: var(--iw-note-ink); border: 1px solid rgba(76, 52, 25, .10); border-radius: 3px 6px 4px 7px;
  box-shadow: var(--iw-note-shadow); transform: rotate(var(--iw-rot, 0deg));
  transition: box-shadow .18s ease, transform .18s ease; cursor: grab; user-select: none; touch-action: none;
}
.iw-note:hover {
  box-shadow: 0 18px 28px -16px rgba(70, 48, 22, .46), 0 3px 6px rgba(70, 48, 22, .14);
  transform: rotate(var(--iw-rot, 0deg)) translateY(-2px); z-index: 5;
}
.iw-note > .iw-tape { transform: rotate(-2.6deg); width: 76px; height: 21px; margin-left: -38px; top: -10px; }
.iw-note:nth-child(3n+2) > .iw-tape { transform: rotate(2.3deg); }
.iw-note.iw-dragging {
  cursor: grabbing; transition: none; z-index: 80 !important;
  box-shadow: 0 28px 38px -18px rgba(58, 36, 14, .5), 0 5px 10px rgba(58, 36, 14, .16);
  transform: rotate(0deg) scale(1.025) !important;
}
.iw-dragging-body, .iw-dragging-body * { cursor: grabbing !important; user-select: none !important; }
.iw-note.iw-is-new { animation: iw-pop .4s cubic-bezier(.2, .85, .3, 1.15) both; }
.iw-note-head { display: flex; align-items: center; gap: 4px; min-height: 22px; min-width: 0; }
.iw-note-date { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-size: 11px; color: var(--iw-note-soft); letter-spacing: .01em; white-space: nowrap; font-variant-numeric: tabular-nums; }
.iw-badge { display: inline-flex; align-items: center; gap: 3px; padding: 1px 6px; border-radius: 99px; font-size: 10px; font-weight: 600; line-height: 1.6; letter-spacing: .01em; white-space: nowrap; }
.iw-badge-done { background: rgba(54, 93, 64, .13); color: #34603d; }
.iw-badge-pending { background: rgba(147, 87, 28, .13); color: #8a4e17; }
.iw-note-tools { flex: 0 0 auto; margin-left: auto; display: flex; gap: 0; opacity: .85; transition: opacity .15s ease; }
.iw-note:hover .iw-note-tools, .iw-note:focus-within .iw-note-tools { opacity: 1; }
.iw-note-head .iw-badge { flex: 0 0 auto; padding: 0 5px; }
.iw-tool { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--iw-note-soft); cursor: pointer; }
.iw-tool:hover { background: rgba(70, 48, 28, .11); color: var(--iw-note-ink); }
.iw-tool.is-on { color: #a05120; }
.iw-tool-danger:hover { color: #962d20; background: rgba(154, 45, 32, .1); }
.iw-note-text {
  font-family: var(--iw-serif); font-size: 15px; line-height: 1.68; color: var(--iw-note-ink);
  white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; min-height: 1.7em; cursor: grab;
}
.iw-note-text::selection { background: rgba(150, 95, 45, .25); }
.iw-note-edit {
  width: 100%; min-height: 90px; padding: 7px 8px; resize: vertical;
  border: 0; outline: 0; border-radius: 6px; background: rgba(255, 255, 255, .42);
  box-shadow: inset 0 0 0 1px rgba(80, 55, 25, .18);
  font-family: var(--iw-serif); font-size: 15px; line-height: 1.65; color: var(--iw-note-ink);
}
.iw-note .iw-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; min-height: 20px; }
.iw-note .iw-tag { font-size: 11px; padding: 1px 6px; border-radius: 5px; }
.iw-tag-editing { padding-right: 2px !important; }
.iw-tag-editing button { border: 0; background: transparent; color: inherit; cursor: pointer; display: inline-flex; align-items: center; padding: 0 1px; opacity: .7; }
.iw-tag-add { display: inline-flex; align-items: center; }
.iw-tag-add input {
  width: 96px; height: 22px; padding: 2px 4px; font: inherit; font-size: 11px; color: var(--iw-note-ink);
  border: 0; border-bottom: 1px dashed rgba(80, 58, 35, .4); border-radius: 4px 4px 0 0; background: rgba(255, 255, 255, .25); outline: none;
}
.iw-tag-add-btn { display: inline-flex; align-items: center; gap: 2px; border: 0; background: transparent; border-radius: 5px; padding: 2px 4px; font: inherit; font-size: 11px; color: var(--iw-note-soft); cursor: pointer; white-space: nowrap; }
.iw-tag-add-btn:hover { background: rgba(70, 48, 28, .09); color: var(--iw-note-ink); }
.iw-tag-add-hidden { opacity: .85; }
.iw-note:hover .iw-tag-add-hidden, .iw-note:focus-within .iw-tag-add-hidden { opacity: 1; }
.iw-edit-panel { display: flex; flex-direction: column; gap: 8px; padding: 8px; border: 1px dashed rgba(80, 55, 25, .24); border-radius: 8px; background: rgba(255, 255, 255, .26); }
.iw-edit-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.iw-edit-cap { font-size: 11px; color: var(--iw-note-soft); }
.iw-edit-actions { display: flex; justify-content: flex-end; gap: 6px; }
.iw-swatches { display: inline-flex; align-items: center; gap: 6px; }
.iw-swatch {
  width: 20px; height: 20px; padding: 0; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  border: 1.5px solid rgba(70, 48, 28, .24); background: var(--iw-paper); color: rgba(50, 35, 20, .85); cursor: pointer;
}
.iw-swatch.is-on { box-shadow: 0 0 0 2px rgba(255, 253, 245, .7), 0 0 0 3.5px rgba(70, 48, 28, .42); }
.iw-note .iw-btn { padding: 5px 9px; font-size: 11.5px; border-radius: 7px; }
.iw-note .iw-btn-ghost { background: rgba(255, 255, 255, .32); border-color: rgba(70, 48, 28, .22); color: var(--iw-note-ink); }
.iw-note .iw-btn-ghost:hover:not(:disabled) { background: rgba(255, 255, 255, .52); }
.iw-note .iw-btn-ink { background: #3b2d22; border-color: #3b2d22; color: #fff5e7; box-shadow: none; }

/* prompt card tucked into the note */
.iw-prompt-card { margin-top: 2px; border-radius: 7px 8px 6px 7px; border: 1px solid rgba(80, 55, 25, .14); background: rgba(255, 252, 242, .58); overflow: hidden; }
.iw-prompt-head { display: flex; align-items: center; gap: 5px; width: 100%; padding: 7px 9px 4px; border: 0; background: transparent; color: #7d4a25; font: inherit; font-size: 11px; font-weight: 700; letter-spacing: .02em; text-align: left; cursor: pointer; }
.iw-prompt-title { white-space: nowrap; display: inline-flex; align-items: center; gap: 4px; }
.iw-prompt-by { margin-left: auto; min-width: 0; max-width: 55%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; font-weight: 500; color: #85715a; }
.iw-prompt-snippet { margin: 0; padding: 0 9px 6px; font-family: var(--iw-sans); font-size: 12px; line-height: 1.55; color: #4c4034; white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; cursor: pointer; }
.iw-changed { display: flex; gap: 4px; align-items: flex-start; margin: 0 9px 6px; font-size: 10.5px; line-height: 1.5; color: #8a521f; }
.iw-prompt-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; padding: 5px 7px 6px; border-top: 1px dashed rgba(80, 55, 25, .16); }
.iw-chipbtn { display: inline-flex; align-items: center; gap: 3px; padding: 3px 6px; border: 0; border-radius: 6px; background: rgba(255, 255, 255, .38); font: inherit; font-size: 10.5px; font-weight: 600; color: #624d39; cursor: pointer; white-space: nowrap; }
.iw-chipbtn:hover { background: rgba(255, 255, 255, .62); color: #3d2d20; }
.iw-chipbtn-ghost { background: transparent; font-weight: 500; }
.iw-pending-card { display: flex; align-items: center; gap: 8px; padding: 7px 8px; border: 1px dashed rgba(130, 83, 40, .36); border-radius: 7px; background: rgba(255, 250, 238, .62); }
.iw-pending-copy { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.iw-pending-copy strong { font-size: 11.5px; font-weight: 700; color: #6e4522; }
.iw-pending-copy span { font-size: 10.5px; color: #806b56; }
.iw-optimize-row { display: flex; flex-direction: column; gap: 3px; margin-top: 2px; }
.iw-btn-spark { width: 100%; padding: 7px 10px; justify-content: center; gap: 6px; border: 1px solid rgba(120, 76, 32, .26); border-radius: 8px; background: rgba(255, 255, 255, .5); box-shadow: 0 2px 4px rgba(90, 55, 20, .08); color: #6a3e1d; font-size: 12.5px; font-weight: 700; }
.iw-btn-spark:hover:not(:disabled) { background: rgba(255, 255, 255, .74); }
.iw-btn-spark:disabled { background: rgba(255, 255, 255, .28); color: var(--iw-note-soft); box-shadow: none; }
.iw-optimize-hint { font-size: 10.5px; text-align: center; color: var(--iw-note-soft); }

/* ---------- empty states ---------- */
.iw-empty { display: flex; align-items: center; justify-content: center; min-height: 300px; padding: 28px 28px 56px; }
.iw-empty-card {
  position: relative; max-width: 560px; padding: 30px 34px 26px; text-align: center;
  border-radius: 4px 8px 6px 9px; background: #f7edd0; color: #34281d;
  box-shadow: 0 18px 34px -20px rgba(76, 54, 22, .5), 0 3px 6px rgba(76, 54, 22, .12); transform: rotate(-.5deg);
}
.iw-empty-card > .iw-tape { transform: rotate(1.5deg); width: 84px; height: 24px; margin-left: -42px; }
.iw-empty-spark { display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; margin-bottom: 8px; border-radius: 15px 15px 15px 5px; background: #b85b2c; color: #fff7ea; transform: rotate(-4deg); box-shadow: 0 6px 12px -7px rgba(120, 60, 25, .6); }
.iw-empty-card h2 { margin: 6px 0 8px; font-family: var(--iw-serif); font-size: 22px; font-weight: 700; line-height: 1.45; letter-spacing: .02em; color: #30241a; }
.iw-empty-card p { max-width: 420px; margin: 0 auto 14px; font-size: 13px; line-height: 1.7; color: #6b5846; }
.iw-empty-key { font-size: 11.5px; color: #7a6652; }
.iw-empty-key kbd { border-color: rgba(80, 55, 25, .25); background: rgba(255, 255, 255, .5); color: #5f4d3a; }
.iw-empty-filter { flex-direction: column; align-items: center; gap: 10px; padding: 40px 28px; text-align: center; color: var(--iw-ink-soft); font-size: 13px; }
.iw-empty-filter p { margin: 0; }

/* ---------- modal shell ---------- */
.iw-backdrop {
  position: fixed; inset: 0; z-index: 2400; display: flex; align-items: center; justify-content: center; padding: 24px;
  background: var(--iw-backdrop); -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px);
}
.iw-modal {
  position: relative; width: min(720px, 100%); max-height: calc(100vh - 48px); overflow: auto;
  padding: 24px 26px; color: var(--iw-ink); font-family: var(--iw-sans); font-size: 14px; line-height: 1.55;
  background: var(--iw-panel); border: 1px solid var(--iw-line); border-radius: 16px;
  box-shadow: 0 30px 80px -30px rgba(20, 12, 6, .55), 0 6px 18px rgba(20, 12, 6, .18);
}
.iw-modal *, .iw-modal *::before, .iw-modal *::after { box-sizing: border-box; }
.iw-modal :is(button, input, textarea, select):focus-visible { outline: 2px solid var(--iw-focus); outline-offset: 2px; }
.iw-modal-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
.iw-eyebrow { display: flex; align-items: center; gap: 4px; margin: 0; color: var(--iw-accent-deep); font-size: 11.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.iw-modal-title { margin: 6px 0 0; font-family: var(--iw-serif); font-size: 22px; font-weight: 700; line-height: 1.35; letter-spacing: .02em; color: var(--iw-ink); }
.iw-modal .iw-iconbtn { color: var(--iw-ink-soft); }
.iw-modal .iw-iconbtn:hover { background: var(--iw-hover); color: var(--iw-ink); }

/* ---------- prompt studio ---------- */
.iw-studio {
  width: min(1030px, 100%); padding: 0; display: grid; grid-template-columns: minmax(0, 1fr) 296px;
  overflow: hidden; max-height: calc(100vh - 48px);
}
.iw-studio-main { min-width: 0; max-height: calc(100vh - 48px); overflow-y: auto; padding: 24px 26px 20px; display: flex; flex-direction: column; }
.iw-studio-side { max-height: calc(100vh - 48px); overflow-y: auto; padding: 22px 18px 18px; border-left: 1px solid var(--iw-line); background: var(--iw-surface-2); }
.iw-studio-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 12px; margin-top: 10px; font-size: 11.5px; color: var(--iw-ink-soft); }
.iw-meta-pill { display: inline-flex; align-items: center; gap: 4px; }
.iw-meta-note { overflow-wrap: anywhere; }
.iw-studio-text {
  flex: 1 1 auto; width: 100%; min-height: 270px; margin-top: 12px; padding: 14px 16px; resize: vertical;
  border: 1px solid var(--iw-line); border-radius: 12px; background: var(--iw-surface-1); color: var(--iw-ink);
  font-family: var(--iw-serif); font-size: 15px; line-height: 1.8; box-shadow: none; outline: none;
}
.iw-studio-text:focus { border-color: var(--iw-accent-line); box-shadow: 0 0 0 3px var(--iw-accent-glow); }
.iw-studio-model { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.iw-studio-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.iw-side-title { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 700; letter-spacing: .03em; color: var(--iw-ink); }
.iw-versions { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.iw-ver { display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; text-align: left; font: inherit; color: var(--iw-ink); cursor: pointer; border: 1px solid var(--iw-line); border-radius: 10px; background: var(--iw-panel); }
.iw-ver:hover:not(:disabled) { border-color: var(--iw-accent-line); }
.iw-ver.is-on { border-color: var(--iw-accent-line); box-shadow: inset 3px 0 0 var(--iw-accent); }
.iw-ver-top { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; font-weight: 700; color: var(--iw-ink-soft); }
.iw-ver-by { font-size: 10.5px; color: var(--iw-ink-faint); overflow-wrap: anywhere; }
.iw-ver-snippet { font-size: 11.5px; line-height: 1.55; color: var(--iw-ink-soft); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.iw-ver-warn { font-size: 10.5px; color: var(--iw-warn-ink); }
.iw-side-foot { margin: 14px 0 0; font-size: 11px; line-height: 1.65; color: var(--iw-ink-faint); }

/* model picker (shared by studio + QA) */
.iw-model { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; min-width: 0; font-size: 12px; color: var(--iw-ink-soft); }
.iw-model-part { display: inline-flex; align-items: center; gap: 5px; min-width: 0; }
.iw-model-cap { font-size: 11px; color: var(--iw-ink-soft); white-space: nowrap; }
.iw-model-select { max-width: 250px; }
.iw-model-tip, .iw-model-empty { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: var(--iw-ink-faint); }
.iw-model-warn { flex-basis: 100%; font-size: 10.5px; color: var(--iw-warn-ink); }

/* ---------- question & answer ---------- */
.iw-qa { width: min(720px, 100%); }
.iw-qa-lead { margin: 10px 0 14px; font-size: 13px; line-height: 1.75; color: var(--iw-ink-soft); }
.iw-qa-lead strong { color: var(--iw-ink); font-weight: 700; }
.iw-qa-body { min-height: 0; }
.iw-qa-list { display: flex; flex-direction: column; gap: 14px; max-height: 44vh; overflow-y: auto; padding: 2px 4px 2px 2px; }
.iw-q { padding: 12px 13px 11px; border: 1px solid var(--iw-line); border-radius: 12px; background: var(--iw-surface-1); }
.iw-q-title { display: flex; gap: 8px; align-items: flex-start; font-size: 13.5px; font-weight: 600; line-height: 1.6; color: var(--iw-ink); }
.iw-q-num { flex: 0 0 auto; margin-top: 1px; padding: 2px 5px; font-size: 10.5px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--iw-accent-deep); background: var(--iw-accent-soft); border-radius: 5px; }
.iw-q-opts { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 0 31px; }
.iw-q-opt { display: inline-flex; align-items: center; gap: 5px; padding: 5px 9px; text-align: left; font: inherit; font-size: 12px; line-height: 1.5; color: var(--iw-ink-soft); cursor: pointer; border: 1px solid var(--iw-line); border-radius: 8px; background: var(--iw-panel); }
.iw-q-opt:hover { border-color: var(--iw-accent-line); color: var(--iw-ink); }
.iw-q-opt.is-on { border-color: var(--iw-accent); background: var(--iw-accent-soft); color: var(--iw-accent-deep); }
.iw-q-radio { flex: 0 0 auto; width: 10px; height: 10px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; border: 1.5px solid currentColor; }
.iw-q-opt.is-on .iw-q-radio::after { content: ""; width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.iw-q-other { display: block; width: calc(100% - 31px); height: 32px; margin: 8px 0 0 31px; padding: 6px 9px; font: inherit; font-size: 12px; color: var(--iw-ink); border: 1px solid var(--iw-line); border-radius: 8px; background: var(--iw-panel); outline: none; }
.iw-q-other:focus { border-color: var(--iw-accent-line); box-shadow: 0 0 0 3px var(--iw-accent-glow); }
.iw-qa-model { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-top: 14px; padding-top: 12px; border-top: 1px dashed var(--iw-line); }
.iw-qa-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.iw-qa-busy { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 28px 12px 22px; text-align: center; }
.iw-qa-busy p { margin: 0; max-width: 440px; font-size: 13.5px; line-height: 1.7; color: var(--iw-ink); }
.iw-spark-big { display: inline-flex; align-items: center; justify-content: center; width: 50px; height: 50px; margin-bottom: 4px; border-radius: 15px; background: var(--iw-accent-soft); color: var(--iw-accent-deep); animation: iw-breathe 2.2s ease-in-out infinite; }
.iw-qa-error { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 24px 8px 12px; text-align: center; color: var(--iw-danger); }
.iw-qa-error p { margin: 0; font-size: 13px; line-height: 1.7; color: var(--iw-ink); }
.iw-qa-error-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }

/* ---------- archive ---------- */
.iw-archive { width: min(720px, 100%); }
.iw-archive-list { display: flex; flex-direction: column; gap: 8px; max-height: 55vh; overflow-y: auto; margin-top: 14px; }
.iw-archive-row { display: flex; align-items: flex-start; gap: 10px; padding: 11px 12px; border: 1px solid var(--iw-line); border-radius: 11px; background: var(--iw-surface-1); }
.iw-archive-body { flex: 1 1 auto; min-width: 0; }
.iw-archive-meta { margin-bottom: 2px; font-size: 10.5px; color: var(--iw-ink-faint); }
.iw-archive-text { margin: 0; font-family: var(--iw-serif); font-size: 14px; line-height: 1.65; color: var(--iw-ink); white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.iw-archive-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 5px; }
.iw-archive-actions { flex: 0 0 auto; display: flex; flex-direction: column; gap: 6px; }
.iw-archive-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 36px 10px 26px; text-align: center; color: var(--iw-ink-soft); }
.iw-archive-empty p { margin: 0; font-family: var(--iw-serif); font-size: 16px; color: var(--iw-ink); }
.iw-archive-empty span { font-size: 12px; line-height: 1.7; }

/* ---------- import ---------- */
.iw-import { width: min(640px, 100%); }
.iw-import-lead { margin: 10px 0 14px; font-size: 13px; line-height: 1.75; color: var(--iw-ink-soft); }
.iw-filepick { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 20px 14px; border: 1.5px dashed var(--iw-accent-line); border-radius: 12px; background: var(--iw-accent-soft); color: var(--iw-accent-deep); font-size: 13px; font-weight: 600; cursor: pointer; }
.iw-filepick:hover { filter: brightness(.985); }
.iw-filepick input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.iw-filepick:focus-within { outline: 2px solid var(--iw-focus); outline-offset: 2px; }
.iw-import-loading { display: flex; align-items: center; gap: 6px; margin-top: 10px; font-size: 12px; color: var(--iw-ink-soft); }
.iw-import-preview { margin-top: 14px; }
.iw-import-file { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; color: var(--iw-ok); overflow-wrap: anywhere; }
.iw-import-stats { display: flex; flex-wrap: wrap; gap: 6px 12px; margin-top: 8px; font-size: 12px; color: var(--iw-ink-soft); }
.iw-import-stats strong { color: var(--iw-ink); }
.iw-import-skip { margin: 6px 0 0; font-size: 11.5px; color: var(--iw-warn-ink); }
.iw-import-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-top: 14px; }

/* ---------- toast ---------- */
.iw-toast {
  position: fixed; left: 50%; bottom: 26px; z-index: 2800; transform: translateX(-50%);
  display: flex; align-items: center; gap: 8px; max-width: min(680px, calc(100vw - 32px));
  padding: 10px 12px 10px 14px; border-radius: 12px; background: #2d241d; color: #fff7ec;
  box-shadow: 0 12px 30px -12px rgba(20, 10, 5, .6); font-family: var(--iw-sans); font-size: 12.5px; line-height: 1.5;
}
.iw-toast *, .iw-toast *::before, .iw-toast *::after { box-sizing: border-box; }
.iw-toast-ok { background: #2f2a22; }
.iw-toast-warn { background: #58401f; }
.iw-toast-error { background: #5a2c22; }
.iw-toast-text { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.iw-toast-action { border: 0; background: rgba(255, 255, 255, .16); color: #fff5e6; border-radius: 7px; padding: 4px 9px; font: inherit; font-weight: 700; cursor: pointer; white-space: nowrap; }
.iw-toast-action:hover { background: rgba(255, 255, 255, .25); }
.iw-toast-x { border: 0; background: transparent; color: rgba(255, 247, 236, .7); display: inline-flex; padding: 3px; border-radius: 6px; cursor: pointer; }
.iw-toast-x:hover { color: #fff7ec; }

/* ---------- right-Alt quick capture (shell.overlay — outside .iw-app) ---------- */
.iw-quick-backdrop { z-index: 3000; align-items: flex-start; padding-top: 13vh; background: var(--iw-backdrop); font-family: var(--iw-sans); }
.iw-quick {
  position: relative; width: min(560px, 100%); max-height: calc(100vh - 48px); overflow: auto;
  padding: 30px 26px 18px; background: var(--iw-paper); color: #2d241c;
  border: none; border-radius: 4px 8px 5px 9px;
  box-shadow: 0 34px 74px -22px rgba(8, 5, 2, .66), 0 8px 18px rgba(8, 5, 2, .26);
  transform: rotate(-.4deg);
}
.iw-quick > .iw-tape { top: -12px; transform: rotate(1.6deg); width: 94px; margin-left: -47px; height: 25px; }
.iw-quick-inner { display: flex; flex-direction: column; }
.iw-quick-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.iw-quick-kicker { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; font-weight: 700; letter-spacing: .05em; color: #7e4b23; }
.iw-quick .iw-iconbtn { color: #6f5b45; }
.iw-quick .iw-iconbtn:hover { background: rgba(70, 48, 25, .1); color: #3c2b1c; }
.iw-quick-title { margin: 8px 0 12px; font-family: var(--iw-serif); font-size: 21px; font-weight: 700; line-height: 1.45; letter-spacing: .01em; color: #2c2118; }
.iw-quick-text {
  display: block; width: 100%; min-height: 150px; padding: 10px 12px; resize: vertical;
  font-family: var(--iw-serif); font-size: 17.5px; line-height: 1.75; color: #2d2319;
  background: rgba(255, 253, 241, .42); border: 0; border-radius: 7px; outline: 0;
  box-shadow: inset 0 0 0 1px rgba(74, 50, 26, .16);
}
.iw-quick-text:focus { box-shadow: inset 0 0 0 1.5px rgba(125, 70, 30, .45); }
.iw-quick-text::placeholder { color: rgba(75, 58, 40, .42); }
.iw-quick-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
.iw-quick-hint { flex: 1 1 220px; font-size: 11px; line-height: 1.7; color: #74614c; }
.iw-quick-footnote { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; margin: 10px 0 0; padding-top: 8px; border-top: 1px dashed rgba(70, 48, 25, .2); font-size: 10.5px; color: #83705a; }
.iw-quick kbd { border: 1px solid rgba(80, 55, 30, .24); border-bottom-width: 2px; border-radius: 5px; padding: 3px 5px; font-family: var(--iw-sans); font-size: 10.5px; line-height: 1; background: rgba(255, 255, 255, .4); color: #5f4d39; }
.iw-quick .iw-btn-ink { background: #9d4f24; border-color: #9d4f24; color: #fff8ef; }
.iw-quick .iw-btn-ink:hover:not(:disabled) { background: #8d4420; border-color: #8d4420; }
.iw-quick .iw-btn-ink:disabled { background: rgba(62, 43, 26, .28); border-color: transparent; box-shadow: none; color: #f4e6d3; }
.iw-quick-saved { display: flex; flex-direction: column; align-items: center; gap: 7px; padding: 30px 8px 22px; text-align: center; }
.iw-quick-saved-ic { display: inline-flex; align-items: center; justify-content: center; width: 58px; height: 58px; margin-bottom: 4px; border-radius: 50%; background: rgba(71, 119, 79, .15); color: #2c6d42; }
.iw-quick-saved h2 { margin: 0; font-family: var(--iw-serif); font-size: 22px; color: #2c2318; }
.iw-quick-saved p { margin: 0; font-size: 12.5px; color: #6b5a45; }

/* ---------- narrow layouts ---------- */
@media (max-width: 980px) {
  .iw-studio { grid-template-columns: minmax(0, 1fr); overflow-y: auto; max-height: calc(100vh - 48px); }
  .iw-studio-main { max-height: none; overflow: visible; }
  .iw-studio-side { max-height: 32vh; border-left: 0; border-top: 1px solid var(--iw-line); }
}
@media (max-width: 760px) {
  .iw-topwrap { padding: 14px 16px 0; }
  .iw-head { flex-wrap: wrap; gap: 10px; }
  .iw-title { font-size: 21px; }
  .iw-sub { font-size: 11.5px; }
  .iw-head-actions { width: 100%; justify-content: space-between; gap: 2px 4px; }
  .iw-hotkey-hint { margin-right: 0; font-size: 11px; }
  .iw-headbtn { padding: 6px 8px; }
  .iw-metarow { margin-top: 8px; gap: 4px 10px; font-size: 11px; }
  .iw-toolbar { gap: 8px; }
  .iw-search { flex: 1 1 100%; }
  .iw-composer { margin: 16px 16px 0; padding: 16px 14px 10px; }
  .iw-composer-sub { display: none; }
  .iw-tagrow { margin-top: 8px; }
  .iw-empty { padding: 22px 16px 44px; }
  .iw-empty-card { padding: 26px 20px 22px; }
  .iw-empty-card h2 { font-size: 20px; }
  .iw-backdrop { padding: 10px; }
  .iw-modal { max-height: calc(100vh - 20px); padding: 18px 16px; border-radius: 14px; }
  .iw-modal-title { font-size: 19px; }
  .iw-studio { max-height: calc(100vh - 20px); }
  .iw-studio-main { padding: 18px 16px 14px; }
  .iw-studio-side { padding: 14px 16px; max-height: 30vh; }
  .iw-qa-list { max-height: 40vh; }
  .iw-q-opts { margin-left: 0; }
  .iw-q-other { width: 100%; margin-left: 0; }
  .iw-archive-row { flex-direction: column; gap: 8px; }
  .iw-archive-actions { flex-direction: row; flex-wrap: wrap; }
  .iw-toast { bottom: 14px; font-size: 12px; }
  .iw-quick-backdrop { padding-top: 9vh; }
  .iw-quick { padding: 26px 18px 16px; }
  .iw-quick-title { font-size: 19px; }
}
@media (max-width: 480px) {
  .iw-filter { padding: 5px 8px; font-size: 12px; }
  .iw-filter-n { display: none; }
  .iw-filters { width: 100%; justify-content: space-between; }
  .iw-sort { margin-left: 0; }
  .iw-btn-label { display: none; }
}
@media (hover: none) {
  .iw-note-tools { opacity: .85; }
  .iw-tag-add-hidden { opacity: .8; pointer-events: auto; }
}
@media (prefers-reduced-motion: reduce) {
  .iw-app *, .iw-app *::before, .iw-app *::after, .iw-quick *, .iw-quick *::before, .iw-quick *::after, .iw-toast * {
    animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important;
  }
}
`

    function apply(ctx) {
      ctx.inject(['remote.speech'], function (scope) {
        scope.effect(function () {
          var speech = scope.remote.speech
          activeSpeech = speech
          return function () { if (activeSpeech === speech) activeSpeech = null }
        }, 'inspiration-wall speech remote')
      })

      if (typeof document !== 'undefined') {
        ctx.effect(function () {
          var style = document.createElement('style')
          style.setAttribute('data-dsh-plugin', 'dsh-inspiration-wall')
          style.textContent = CSS_TEXT
          document.head.appendChild(style)
          return function () { style.remove() }
        }, 'inspiration-wall styles')
      }

      ctx.slots.inject('sidebar.panellist', function () {
        return ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: PANEL_ORDER,
          label: function () { return T('灵感妙记墙', 'Inspiration Wall') },
        }, InspirationIcon)
      })

      ctx.slots.inject('main', function () {
        return ctx.slots.register({
          name: 'main', key: PANEL_ID,
        }, function MainPanel() { return h(App, { ctx: ctx }) })
      })

      ctx.effect(function () {
        return ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register({
            name: 'shell.overlay', id: 'inspiration-wall-quick', order: 70,
            label: function () { return T('灵感速记', 'Quick capture') },
          }, function QuickOverlayHost() { return h(QuickHost, { ctx: ctx }) })
        })
      }, 'inspiration-wall quick capture overlay')
    }

    exports.inject = ['slots', 'remote']
    exports.apply = apply

    return module.exports
  },
})
