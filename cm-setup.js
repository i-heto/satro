/* Satro — CodeMirror 5 on top of the lesson textarea.
   The page keeps its <textarea id="code"> as the source of truth, so the run
   scripts did not change: SatroCode.get() and SatroCode.set() read and write
   the editor, and fall back to the plain textarea if CodeMirror is missing. */
(function () {
  'use strict';

  var area = document.getElementById('code');
  if (!area || !window.CodeMirror) { return; }

  var mode = area.getAttribute('data-cm-mode') || 'python';
  var cm = CodeMirror.fromTextArea(area, {
    mode: mode,
    lineNumbers: true,
    lineWrapping: true,
    autoCloseBrackets: true,
    matchBrackets: true,
    indentUnit: 4,
    tabSize: 4,
    indentWithTabs: false,
    viewportMargin: 12,
    direction: 'ltr',
    theme: 'satro'
  });

  /* Python is indentation-sensitive: keep a new line at the same indent and add
     one level after a colon, so a phone keyboard does not fight the student. */
  if (mode === 'python') {
    cm.on('keypress', function (editor, event) {
      if (event.keyCode !== 13) { return; }
      var line = editor.getLine(editor.getCursor().line);
      var trimmed = line.replace(/\s+$/, '');
      var indent = trimmed.match(/^\s*/)[0];
      if (/:\s*$/.test(trimmed)) { indent += '    '; }
      if (!indent) { return; }
      event.preventDefault();
      editor.replaceSelection('\n' + indent);
    });
  }

  window.SatroEditor = cm;
  window.SatroCode = {
    get: function () { return cm.getValue(); },
    set: function (value) { cm.setValue(value == null ? '' : String(value)); },
    focus: function () { cm.focus(); }
  };

  /* the first render after the page settles measures the line heights correctly */
  setTimeout(function () { cm.refresh(); }, 60);
  window.addEventListener('resize', function () { cm.refresh(); });
})();
