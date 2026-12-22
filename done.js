/* "خلصت الدرس ده" button for lesson pages. */
(function () {
  'use strict';
  var box = document.getElementById('doneBox');
  if (!box) { return; }

  var lesson = parseInt(box.getAttribute('data-lesson'), 10);
  var code = (window.SatroAccount && SatroAccount.code()) || '';

  function hint(text) {
    var p = document.createElement('p');
    p.className = 'hint-line';
    p.textContent = text;
    return p;
  }

  if (!code) {
    var p = document.createElement('p');
    p.className = 'hint-line';
    var a = document.createElement('a');
    a.href = '/account';
    a.textContent = 'اعمل كود باسمك';
    p.appendChild(a);
    p.appendChild(document.createTextNode(' عشان دروسك ودرجاتك تتحفظ.'));
    box.appendChild(p);
    return;
  }

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'done-btn';
  btn.textContent = 'خلصت الدرس ده';
  box.appendChild(btn);

  btn.addEventListener('click', function () {
    btn.disabled = true;
    btn.textContent = 'بيسجل…';
    SatroAccount.post('progress', { code: code, lesson: lesson }).then(function (data) {
      if (data && !data.error) {
        btn.textContent = 'متسجل ✓';
        return;
      }
      btn.disabled = false;
      btn.textContent = 'جرّب تاني';
    }).catch(function () {
      btn.disabled = false;
      btn.textContent = 'جرّب تاني';
    });
  });
})();
