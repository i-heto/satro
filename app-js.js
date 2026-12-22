/* Satro — JavaScript runtime. No engine to download: the browser runs it. */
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

  function codeText() {
    return (window.SatroCode ? window.SatroCode.get() : editor.value) || '';
  }
  function setCodeText(value) {
    if (window.SatroCode) { window.SatroCode.set(value); } else { editor.value = value; }
  }

  var START_CODE = codeText(); /* the page decides the starting code */
  var READY_TEXT = 'جاهز. دوس «شغّل الكود».';

  var state = 'ready';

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

  function format(value) {
    if (typeof value === 'string') { return value; }
    if (value === undefined) { return 'undefined'; }
    if (value === null) { return 'null'; }
    if (typeof value === 'object') {
      try { return JSON.stringify(value); } catch (e) { return String(value); }
    }
    return String(value);
  }

  function hintFor(message) {
    if (message.indexOf('is not defined') >= 0) { return 'استخدمت اسم مش موجود. اتأكد إنك كتبته صح وعرّفته قبل ما تستخدمه.'; }
    if (message.indexOf('SyntaxError') >= 0) { return 'في غلطة في كتابة السطر نفسه. بص على الأقواس وعلامات التنصيص.'; }
    if (message.indexOf('Unexpected token') >= 0) { return 'في غلطة في كتابة السطر نفسه. بص على الأقواس وعلامات التنصيص.'; }
    if (message.indexOf('is not a function') >= 0) { return 'بتنده على حاجة على إنها دالة وهي مش دالة.'; }
    if (message.indexOf('Cannot read') >= 0) { return 'بتاخد حاجة من قيمة فاضية (null أو undefined).'; }
    return '';
  }

  function showRunError(technical) {
    var text = String(technical || '');
    var hint = hintFor(text);
    showNotice(hint ? 'خطأ في الكود: ' + hint : 'خطأ في الكود.', text);
    setStatus('الكود فيه خطأ. التفاصيل تحت في النتيجة.', true);
  }

  function run() {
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

    var lines = [];
    var oldLog = console.log;

    function collect() {
      var parts = [];
      for (var i = 0; i < arguments.length; i++) { parts.push(format(arguments[i])); }
      lines.push(parts.join(' '));
      outEl.textContent = lines.join('\n') + '\n';
    }

    var slowWarn = setTimeout(function () {
      if (state === 'running') {
        setStatus('الكود واخد وقت طويل… لو فيه لفة مش بتخلص، اقفل الصفحة وافتحها تاني.', true);
      }
    }, 5000);

    console.log = collect;
    try {
      /* eslint-disable no-new-func */
      var fn = new Function(String(codeText()));
      fn();
    } catch (err) {
      console.log = oldLog;
      clearTimeout(slowWarn);
      state = 'ready';
      runBtn.setAttribute('data-state', 'ready');
      runBtn.disabled = false;
      runBtn.textContent = 'شغّل الكود';
      showRunError(String((err && err.message) || err));
      return;
    }
    console.log = oldLog;
    clearTimeout(slowWarn);

    state = 'ready';
    runBtn.setAttribute('data-state', 'ready');
    runBtn.disabled = false;
    runBtn.textContent = 'شغّل الكود';
    setStatus(READY_TEXT, false);
  }

  /* first paint */
  progressEl.hidden = true;
  runBtn.setAttribute('data-state', 'ready');
  runBtn.disabled = false;
  runBtn.removeAttribute('aria-disabled');
  runBtn.textContent = 'شغّل الكود';
  outEl.hidden = false;
  hideNotice();
  setStatus(READY_TEXT, false);

  runBtn.addEventListener('click', run);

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
    hideNotice();
    setStatus(READY_TEXT, false);
  });
})();
