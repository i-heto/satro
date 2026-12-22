/* Satro — HTML/CSS preview runtime. The browser renders the page, no engine to load. */
(function () {
  'use strict';

  var editor = document.getElementById('code');
  var runBtn = document.getElementById('run');
  var resetBtn = document.getElementById('reset');
  var statusEl = document.getElementById('status');
  var preview = document.getElementById('preview');

  function codeText() {
    return (window.SatroCode ? window.SatroCode.get() : editor.value) || '';
  }
  function setCodeText(value) {
    if (window.SatroCode) { window.SatroCode.set(value); } else { editor.value = value; }
  }

  var START_CODE = codeText(); /* the page decides the starting code */
  var READY_TEXT = 'عدّل الكود ودوس «شغّل الكود» عشان تشوف الصفحة تحت.';

  function setStatus(text, isError) {
    statusEl.textContent = text;
    if (isError) {
      statusEl.className = 'error';
    } else {
      statusEl.className = '';
    }
  }

  function render() {
    var source = String(codeText() || '');
    if (!source.replace(/\s/g, '')) {
      setStatus('المحرر فاضي. اكتب سطر HTML الأول.', true);
      return;
    }
    try {
      preview.setAttribute('srcdoc', source);
      setStatus('الصفحة اتعرضت تحت. عدّل وحاول تاني.', false);
    } catch (e) {
      setStatus('مش قادر أعرض الصفحة. بص على الوسوم مقفولة صح.', true);
    }
  }

  runBtn.addEventListener('click', render);

  resetBtn.addEventListener('click', function () {
    setCodeText(START_CODE);
    render();
  });

  editor.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      render();
    }
  });

  setStatus(READY_TEXT, false);
  render();
})();
