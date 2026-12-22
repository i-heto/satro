/* Satro — "اسأل سؤال من الدرس ده" box on lesson pages. ES5 only. */
(function () {
  'use strict';

  var box = document.getElementById('askBox');
  if (!box) { return; }

  var lesson = parseInt(box.getAttribute('data-lesson'), 10);
  var code = (window.SatroAccount && SatroAccount.code()) || '';
  var text = document.getElementById('askText');
  var btn = document.getElementById('askBtn');
  var status = document.getElementById('askStatus');
  var counter = document.getElementById('askCounter');

  function setStatus(message, isError) {
    status.textContent = message || '';
    status.hidden = !message;
    status.className = isError ? 'notice-line' : 'hint-line';
  }

  if (!code) {
    box.innerHTML = '';
    var hint = document.createElement('p');
    hint.className = 'hint-line';
    var link = document.createElement('a');
    link.href = '/account';
    link.textContent = 'اعمل كود باسمك';
    hint.appendChild(link);
    hint.appendChild(document.createTextNode(' عشان تسأل، وسؤالك يظهر في ساحة الطلبة.'));
    box.appendChild(hint);
    return;
  }

  function updateCounter() {
    counter.textContent = String(text.value.length);
  }

  text.addEventListener('input', updateCounter);
  updateCounter();

  btn.addEventListener('click', function () {
    var body = text.value.trim();
    if (body.length < 2) { setStatus('اكتب سؤالك الأول.', true); return; }
    btn.disabled = true;
    setStatus('بيبعت…', false);
    fetch('/api/board/post', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: code, body: body, lesson: lesson })
    }).then(function (res) { return res.json(); }).then(function (data) {
      btn.disabled = false;
      if (data && data.id) {
        text.value = '';
        updateCounter();
        setStatus('سؤالك اتحفظ. هتلاقيه في ساحة الطلبة.', false);
        return;
      }
      if (data && data.error === 'duplicate') { setStatus('انت لسه باعت نفس السؤال. استنى دقيقة.', true); return; }
      if (data && data.error === 'too_fast') { setStatus('بتبعت بسرعة زيادة. استنى شوية.', true); return; }
      if (data && data.error === 'too_long') { setStatus('السؤال أطول من 500 حرف. اختصره.', true); return; }
      setStatus('مش قادر أبعت دلوقتي. جرّب تاني.', true);
    }).catch(function () {
      btn.disabled = false;
      setStatus('النت فصل. جرّب تاني.', true);
    });
  });
})();
