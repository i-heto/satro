(function () {
  'use strict';

  var editor = document.getElementById('code');
  var runBtn = document.getElementById('run');
  var resetBtn = document.getElementById('reset');
  var statusEl = document.getElementById('status');
  var outEl = document.getElementById('out');
  var noticeEl = document.getElementById('notice');
  var noticeText = document.getElementById('noticeText');
  var noticeTech = document.getElementById('noticeTech');
  var progressEl = document.getElementById('progress');
  var inputRow = document.getElementById('inputRow');
  var inputField = document.getElementById('inputValue');
  var inputLines = [];
  var inputIndex = 0;

  var params = {};
  (function () {
    var q = location.search.replace(/^\?/, '').split('&');
    for (var i = 0; i < q.length; i++) {
      if (!q[i]) { continue; }
      var parts = q[i].split('=');
      params[decodeURIComponent(parts[0])] = decodeURIComponent(parts.slice(1).join('=') || '');
    }
  })();

  var SKULPT_BASE = params.skulpt || 'https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/';

  function codeText() {
    return (window.SatroCode ? window.SatroCode.get() : editor.value) || '';
  }
  function setCodeText(value) {
    if (window.SatroCode) { window.SatroCode.set(value); } else { editor.value = value; }
  }

  var START_CODE = codeText(); /* the page decides the starting code */
  var READY_TEXT = 'بايثون جاهز. دوس «شغّل الكود».';
  var DEFAULT_LOAD_MSG = 'بجهّز بايثون… أول مرة بس، التحميل ممكن ياخد شوية.';
  var RUN_TIMEOUT_MS = 15000;

  var state = 'loading';
  var ticker = null;
  var loadStart = 0;
  var loadMessage = DEFAULT_LOAD_MSG;
  var lastError = '';
  var pendingRun = false;
  var bootTried = false;

  /* ---------- UI ---------- */

  function setStatus(text, isError) {
    statusEl.textContent = text;
    if (isError) {
      statusEl.className = 'error';
    } else {
      statusEl.className = '';
    }
  }

  function showNotice(text, tech) {
    noticeEl.hidden = false;
    noticeText.textContent = text;
    if (tech) {
      noticeTech.textContent = tech;
      noticeTech.hidden = false;
    } else {
      noticeTech.textContent = '';
      noticeTech.hidden = true;
    }
  }

  function hideNotice() {
    noticeEl.hidden = true;
    noticeText.textContent = '';
    noticeTech.textContent = '';
    noticeTech.hidden = true;
  }

  function tick() {
    if (state !== 'loading') { return; }
    var secs = Math.floor((new Date().getTime() - loadStart) / 1000);
    runBtn.textContent = 'بجهّز بايثون… ' + secs + ' ث';
    noticeText.textContent = loadMessage + '\n(' + secs + ' ث)';
  }

  function startTicker() {
    loadStart = new Date().getTime();
    if (ticker) { clearInterval(ticker); }
    tick();
    ticker = setInterval(tick, 500);
  }

  function stopTicker() {
    if (ticker) { clearInterval(ticker); ticker = null; }
  }

  function enterLoading(message, tech) {
    state = 'loading';
    loadMessage = message || DEFAULT_LOAD_MSG;
    runBtn.setAttribute('data-state', 'loading');
    runBtn.disabled = false;
    runBtn.setAttribute('aria-disabled', 'true');
    progressEl.hidden = false;
    outEl.hidden = true;
    outEl.textContent = '';
    outEl.className = '';
    showNotice(loadMessage, tech);
    setStatus('بجهّز بايثون… تقدر تدوس على الزرار، وهشغّله أول ما يبقى جاهز.', false);
    startTicker();
  }

  function enterReady(keepNotice) {
    state = 'ready';
    stopTicker();
    progressEl.hidden = true;
    runBtn.setAttribute('data-state', 'ready');
    runBtn.disabled = false;
    runBtn.removeAttribute('aria-disabled');
    runBtn.textContent = 'شغّل الكود';
    if (!keepNotice) {
      hideNotice();
      setStatus(READY_TEXT, false);
    }
    outEl.hidden = false;
    if (pendingRun) {
      pendingRun = false;
      run();
    }
  }

  function arabicReason(technical) {
    var t = String(technical || '').toLowerCase();
    if (t.indexOf('memory') >= 0 || t.indexOf('allocation') >= 0) {
      return 'ذاكرة المتصفح مش كفاية. اقفل تابات تانية وجرّب تاني.';
    }
    if (t.indexOf('skulpt') >= 0) {
      return 'محرّك بايثون مش اتحمّل. اتأكد إن النت شغال، وبعدها دوس على الزرار وجرّب تاني.';
    }
    if (t.indexOf('http 4') >= 0 || t.indexOf('http 5') >= 0 || t.indexOf('failed') >= 0 ||
        t.indexOf('network') >= 0 || t.indexOf('timeout') >= 0 || t.indexOf('script') >= 0) {
      return 'التحميل من السيرفر فشل. اتأكد إن النت شغال، وبعدها دوس على الزرار وجرّب تاني.';
    }
    return 'حصلت مشكلة وأنا بجهّز بايثون. دوس على الزرار وجرّب تاني.';
  }

  function enterFailed(technical) {
    state = 'failed';
    stopTicker();
    progressEl.hidden = true;
    runBtn.setAttribute('data-state', 'failed');
    runBtn.disabled = false;
    runBtn.removeAttribute('aria-disabled');
    runBtn.textContent = 'جرّب تحميل بايثون تاني';
    outEl.hidden = true;
    var tech = (technical || 'مفيش تفاصيل.') + '\n\nالمتصفح: ' + navigator.userAgent;
    showNotice(arabicReason(technical), tech);
    setStatus('بايثون مش جاهز. التفاصيل تحت في النتيجة.', true);
  }

  /* ---------- the input() box ---------- */

  function syncInputRow() {
    if (!inputRow) { return; }
    inputRow.hidden = codeText().indexOf('input(') < 0;
  }

  function readInput() {
    if (inputIndex < inputLines.length) {
      var value = inputLines[inputIndex];
      inputIndex = inputIndex + 1;
      return value;
    }
    if (inputLines.length) { return inputLines[inputLines.length - 1]; }
    return '';
  }

  /* ---------- boot ---------- */

  function loadScript(src, ok, fail) {
    var s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = function () { ok(); };
    s.onerror = function () { fail('script load failed: ' + src); };
    document.head.appendChild(s);
  }

  function boot() {
    bootTried = true;
    lastError = '';
    enterLoading();

    if (typeof Sk !== 'undefined' && Sk.builtinFiles) {
      if (configureSkulpt()) { enterReady(); }
      return;
    }

    loadScript(SKULPT_BASE + 'skulpt.min.js', function () {
      if (typeof Sk === 'undefined') {
        lastError = 'skulpt.min.js loaded but Sk is undefined';
        enterFailed(lastError);
        return;
      }
      if (Sk.builtinFiles) {
        if (configureSkulpt()) { enterReady(); }
        return;
      }
      loadScript(SKULPT_BASE + 'skulpt-stdlib.js', function () {
        if (configureSkulpt()) { enterReady(); }
      }, function (message) {
        lastError = message;
        enterFailed(lastError);
      });
    }, function (message) {
      lastError = message;
      enterFailed(lastError);
    });
  }

  function builtinRead(path) {
    if (typeof Sk.builtinFiles === 'undefined' ||
        typeof Sk.builtinFiles.files[path] === 'undefined') {
      throw new Error("File not found: '" + path + "'");
    }
    return Sk.builtinFiles.files[path];
  }

  function configureSkulpt() {
    if (typeof Sk === 'undefined') {
      lastError = 'Skulpt is not loaded';
      enterFailed(lastError);
      return false;
    }
    try {
      Sk.configure({
        output: function (text) {
          if (text) { outEl.textContent += text; }
        },
        read: builtinRead,
        __future__: Sk.python3,
        execLimit: RUN_TIMEOUT_MS,
        inputfun: readInput,
        inputfunTakesPrompt: true,
        retainglobals: false
      });
    } catch (err) {
      lastError = 'Sk.configure failed: ' + String((err && err.message) || err);
      enterFailed(lastError);
      return false;
    }
    return true;
  }

  /* ---------- running ---------- */

  function hintFor(message) {
    if (message.indexOf('NameError') >= 0) { return 'استخدمت اسم مش موجود. اتأكد إنك كتبته صح وعّرّفته قبل ما تستخدمه.'; }
    if (message.indexOf('IndentationError') >= 0) { return 'السطر ده لازم يبدأ بمسافة، لأنه تابع للي قبله.'; }
    if (message.indexOf('SyntaxError') >= 0) { return 'في غلطة في كتابة السطر نفسه. بص على الأقواس وعلامات التنصيص.'; }
    if (message.indexOf('TypeError') >= 0) { return 'بتجمع حاجتين مش بينفع يجتمعوا، زي رقم مع كلام.'; }
    if (message.indexOf('ZeroDivisionError') >= 0) { return 'مينفعش تقسم على صفر.'; }
    if (message.indexOf('time limit') >= 0 || message.indexOf('TimeoutError') >= 0) { return 'الكود واخد وقت طويل، غالبًا فيه تكرار مش بيخلص. شيل التكرار وجرّب تاني.'; }
    return '';
  }

  /* Skulpt reports a missing indent as "bad input on line N", so point at the line. */
  function indentationProblem(code) {
    var lines = String(code || '').split('\n');
    for (var i = 0; i < lines.length - 1; i++) {
      var line = lines[i].replace(/\s+$/, '');
      if (line.length && line.charAt(line.length - 1) === ':') {
        var next = lines[i + 1];
        if (next && next.replace(/\s/g, '') && next.charAt(0) !== ' ' && next.charAt(0) !== '\t') {
          return i + 2;
        }
      }
    }
    return 0;
  }

  function showRunError(technical) {
    var text = String(technical || '');
    var lines = text.split('\n');
    var last = '';
    for (var i = lines.length - 1; i >= 0; i--) {
      if (lines[i].replace(/\s/g, '')) { last = lines[i]; break; }
    }
    if (!last) { last = 'مش عارف السبب'; }
    var hint = hintFor(text);
    var badLine = indentationProblem(codeText());
    if (badLine > 0 && (text.indexOf('bad input') >= 0 || text.indexOf('SyntaxError') >= 0 || !hint)) {
      hint = 'السطر رقم ' + badLine + ' لازم يبدأ بمسافة في الأول، لأنه تابع للسطر اللي قبله.';
    }
    showNotice(hint ? 'خطأ في الكود: ' + hint : 'خطأ في الكود.', last);
    setStatus('الكود فيه خطأ. التفاصيل تحت في النتيجة.', true);
  }

  function run() {
    if (state === 'loading') {
      pendingRun = true;
      showNotice('بجهّز بايثون… هشغّل الكود أول ما يبقى جاهز.\n(' +
        Math.floor((new Date().getTime() - loadStart) / 1000) + ' ث)');
      setStatus('هشغّل الكود أول ما بايثون يبقى جاهز.', false);
      return;
    }
    if (state === 'failed') { boot(); return; }
    if (state === 'running') { return; }

    state = 'running';
    runBtn.setAttribute('data-state', 'running');
    runBtn.disabled = true;
    runBtn.textContent = 'بيشتغل…';
    hideNotice();
    outEl.hidden = false;
    outEl.textContent = '';
    outEl.className = '';
    setStatus('بيشتغل…', false);

    inputLines = inputField ? inputField.value.split('\n') : [];
    inputIndex = 0;

    if (!configureSkulpt()) { return; }

    try {
      Sk.misceval.asyncToPromise(function () {
        return Sk.importMainWithBody('<stdin>', false, codeText(), true);
      }).then(function () {
        enterReady();
      })['catch'](function (err) {
        var message = String((err && err.message) || err);
        enterReady(true);
        showRunError(message);
      });
    } catch (err) {
      enterReady(true);
      showRunError(String((err && err.message) || err));
    }
  }

  /* ---------- error surfacing ---------- */

  window.satroShowError = function (text) {
    lastError = text;
    if (state === 'loading' || state === 'running') {
      enterFailed(text);
    } else {
      showNotice(arabicReason(text), text + '\n\nالمتصفح: ' + navigator.userAgent);
      setStatus('حصلت مشكلة في الصفحة. التفاصيل تحت.', true);
    }
  };

  /* errors captured before this script ran */
  (function () {
    var buffered = window.__satroErrors || [];
    for (var i = 0; i < buffered.length; i++) {
      window.satroShowError(buffered[i]);
    }
    window.__satroErrors = [];
  })();

  /* ---------- events ---------- */

  runBtn.addEventListener('click', run);

  editor.addEventListener('input', syncInputRow);

  syncInputRow();

  editor.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      run();
    }
  });

  resetBtn.addEventListener('click', function () {
    setCodeText(START_CODE);
    outEl.textContent = '';
    outEl.className = '';
    if (state === 'ready') { hideNotice(); setStatus(READY_TEXT, false); }
  });

  window.addEventListener('online', function () {
    if (state === 'failed') { boot(); }
  });

  boot();
})();
