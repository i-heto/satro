/* Satro — الساحة كشات: فقاعات + اقتباس + صندوق كتابة ثابت. ES5 only (iOS 15). */
(function () {
  'use strict';

  var feed = document.getElementById('feed');
  var composer = document.getElementById('composer');
  var loginHint = document.getElementById('loginHint');
  var postBody = document.getElementById('postBody');
  var postBtn = document.getElementById('postBtn');
  var postError = document.getElementById('postError');
  var emptyNote = document.getElementById('emptyNote');
  var quoteChip = document.getElementById('quoteChip');
  var quoteName = document.getElementById('quoteName');
  var quoteText = document.getElementById('quoteText');
  var quoteCancel = document.getElementById('quoteCancel');

  var code = (window.SatroAccount && SatroAccount.code()) || '';
  var teacher = '';
  try { teacher = localStorage.getItem('satro_teacher') || ''; } catch (e) { teacher = ''; }

  var quote = null;
  var byId = {};
  var lastId = 0;
  var pollTimer = null;
  var typingLine = document.getElementById('typingLine');
  var lastTypingPing = 0;
  var readers = [];
  var readSent = 0;
  var joinCode = '';
  try { joinCode = new URLSearchParams(location.search).get('join') || ''; } catch (e) { joinCode = ''; }


  /* ---------- photo ---------- */
  var photoBtn = document.getElementById('photoBtn');
  var photoInput = document.getElementById('photoInput');
  var photoChip = document.getElementById('photoChip');
  var photoPreview = document.getElementById('photoPreview');
  var photoCancel = document.getElementById('photoCancel');
  var pendingPhoto = '';

  /* the phone sends a big picture: shrink it here so the upload stays small
     and the free storage lasts */
  function shrink(file, done) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1100;
        var w = img.width;
        var h = img.height;
        if (w > max || h > max) {
          if (w >= h) { h = Math.round(h * max / w); w = max; }
          else { w = Math.round(w * max / h); h = max; }
        }
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#111114';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        var url = canvas.toDataURL('image/jpeg', 0.72);
        if (url.length > 1000000) { url = canvas.toDataURL('image/jpeg', 0.55); }
        done(url);
      };
      img.onerror = function () { done(''); };
      img.src = String(reader.result);
    };
    reader.onerror = function () { done(''); };
    reader.readAsDataURL(file);
  }

  function setPhoto(url) {
    pendingPhoto = url || '';
    if (pendingPhoto) {
      photoPreview.src = pendingPhoto;
      photoChip.hidden = false;
    } else {
      photoPreview.removeAttribute('src');
      photoChip.hidden = true;
    }
  }

  if (photoBtn && photoInput) {
    photoBtn.addEventListener('click', function () { photoInput.click(); });
    photoInput.addEventListener('change', function () {
      var file = photoInput.files && photoInput.files[0];
      if (!file) { return; }
      showError('بنجهز الصورة…');
      shrink(file, function (url) {
        photoInput.value = '';
        if (!url) { showError('الصورة دي مش بتفتح. جرّب صورة تانية.'); return; }
        showError('');
        setPhoto(url);
      });
    });
    photoCancel.addEventListener('click', function () { setPhoto(''); });
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (text !== undefined && text !== null) { node.textContent = text; }
    return node;
  }

  function showError(text) {
    postError.textContent = text || '';
    postError.hidden = !text;
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function clockText(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) { return ''; }
    var now = new Date();
    var t = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) {
      return t;
    }
    var y = new Date(now.getTime() - 86400000);
    if (d.getFullYear() === y.getFullYear() && d.getMonth() === y.getMonth() && d.getDate() === y.getDate()) {
      return 'امبارح ' + t;
    }
    return d.getDate() + '/' + (d.getMonth() + 1) + ' ' + t;
  }

  function errorText(err) {
    if (err === 'duplicate') { return 'انت لسه باعت نفس الكلام. استنى دقيقة وجرب تاني.'; }
    if (err === 'too_fast') { return 'بتبعت بسرعة زيادة. استنى شوية.'; }
    if (err === 'too_long') { return 'الكلام أطول من 500 حرف. اختصره شوية.'; }
    if (err === 'too_short') { return 'اكتب كلمتين على الأقل.'; }
    if (err === 'login_required') { return 'لازم تدخل بكودك الأول.'; }
    return 'مش قادر أبعت دلوقتي. جرّب تاني.';
  }

  function send(text, parentId, image) {
    return fetch('/api/board/post', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: code, body: text, parent: parentId || null, lesson: null, image: image || '' })
    }).then(function (res) { return res.json(); });
  }

  function remove(id) {
    return fetch('/api/board/delete', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: id, code: code, teacher: teacher })
    }).then(function (res) { return res.json(); });
  }

  function startQuote(item) {
    quote = { id: item.id, name: item.name, text: item.body };
    quoteName.textContent = item.name;
    quoteText.textContent = item.body;
    quoteChip.hidden = false;
    try { postBody.focus(); } catch (e) {}
  }

  function clearQuote() {
    quote = null;
    quoteChip.hidden = true;
    quoteName.textContent = '';
    quoteText.textContent = '';
  }

  /* A code line inside an answer has to read left-to-right and wrap as one unit,
     otherwise its Arabic comment jumps to the wrong side of the line. */
  var CODEISH = /[=(){}\[\];<>]|(^|\s)(print|def|for|while|if|elif|else|return|import|console\.log)\b|\/\/|#/;
  var ARABIC = /[\u0600-\u06FF]/;

  function isCodeLine(line) {
    var t = line.replace(/\s+$/, '');
    if (!t) { return false; }
    if (/^\s{2,}/.test(t)) { return true; }
    if (!/[A-Za-z]/.test(t)) { return false; }
    return CODEISH.test(t);
  }

  function bodyNode(text) {
    var wrap = el('div', 'bubble-text');
    var lines = String(text || '').split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line.replace(/\s+/g, '')) {
        wrap.appendChild(el('span', 'bubble-gap'));
        continue;
      }
      if (isCodeLine(line)) {
        var codeEl = el('span', 'bubble-code' + (ARABIC.test(line) ? ' ar' : ''), line);
        codeEl.setAttribute('dir', 'ltr');
        wrap.appendChild(codeEl);
      } else {
        wrap.appendChild(el('span', 'bubble-line', line));
      }
    }
    return wrap;
  }

  function messageNode(item) {
    var box = el('div', 'msg ' + (item.mine ? 'mine' : 'other') + (item.bot ? ' bot' : ''));
    box.setAttribute('data-msg-id', String(item.id));

    var head = el('div', 'msg-head');
    head.appendChild(el('span', 'msg-name', item.name));
    head.appendChild(el('span', 'msg-time', clockText(item.created_at)));
    box.appendChild(head);

    var bubble = el('div', 'bubble');
    var parent = item.parent_id ? byId[item.parent_id] : null;
    if (parent) {
      var q = el('div', 'msg-quote');
      q.appendChild(el('span', 'msg-quote-name', parent.name));
      q.appendChild(el('span', 'msg-quote-text', parent.body));
      bubble.appendChild(q);
    }
    if (item.image_id) {
      var photo = document.createElement('img');
      photo.className = 'bubble-photo';
      photo.setAttribute('src', '/api/image?id=' + item.image_id);
      photo.setAttribute('alt', 'صورة');
      photo.setAttribute('loading', 'lazy');
      bubble.appendChild(photo);
    }
    if (item.body) { bubble.appendChild(bodyNode(item.body)); }
    box.appendChild(bubble);

    if (item.mine) {
      var seen = el('span', 'msg-seen', '');
      seen.hidden = true;
      box.appendChild(seen);
    }

    var actions = el('div', 'msg-actions');
    if (code) {
      var replyBtn = el('button', 'msg-btn', 'رد');
      replyBtn.type = 'button';
      replyBtn.addEventListener('click', function () { startQuote(item); });
      actions.appendChild(replyBtn);
    }
    if (teacher || (code && item.mine)) {
      var del = el('button', 'msg-btn', 'امسح');
      del.type = 'button';
      del.addEventListener('click', function () {
        del.disabled = true;
        remove(item.id).then(function (data) {
          if (data && data.deleted) { load(true); return; }
          del.disabled = false;
        }).catch(function () { del.disabled = false; });
      });
      actions.appendChild(del);
    }
    box.appendChild(actions);
    return box;
  }

  function messagesFrom(data) {
    if (data && data.messages && data.messages.length) { return data.messages; }
    var out = [];
    var posts = (data && data.posts) || [];
    for (var i = 0; i < posts.length; i++) {
      var p = posts[i];
      out.push({
        id: p.id, parent_id: null, name: p.name, bot: p.bot, body: p.body,
        created_at: p.created_at, mine: p.mine
      });
      var replies = p.replies || [];
      for (var j = 0; j < replies.length; j++) {
        var r = replies[j];
        out.push({
          id: r.id, parent_id: p.id, name: r.name, bot: r.bot, body: r.body,
          created_at: r.created_at, mine: r.mine
        });
      }
    }
    out.sort(function (a, b) {
      if (a.created_at === b.created_at) { return a.id - b.id; }
      return a.created_at < b.created_at ? -1 : 1;
    });
    return out;
  }

  function render(list) {
    byId = {};
    lastId = 0;
    for (var k = 0; k < list.length; k++) {
      byId[list[k].id] = list[k];
      if (list[k].id > lastId) { lastId = list[k].id; }
    }
    feed.textContent = '';
    for (var i = 0; i < list.length; i++) {
      feed.appendChild(messageNode(list[i]));
    }
    emptyNote.hidden = list.length > 0;
  }

  /* the reader stays where he is unless he was already at the bottom */
  function atBottom() {
    return (window.innerHeight + window.pageYOffset) >= (document.body.scrollHeight - 160);
  }

  function appendNew(list) {
    if (!list || !list.length) { return; }
    var stick = atBottom();
    var added = 0;
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (byId[item.id]) { continue; }
      byId[item.id] = item;
      feed.appendChild(messageNode(item));
      if (item.id > lastId) { lastId = item.id; }
      added++;
    }
    if (added) {
      emptyNote.hidden = true;
      if (stick) { scrollDown(); }
    }
  }

  function scrollDown() {
    window.scrollTo(0, document.body.scrollHeight);
  }

  function load(scroll, after) {
    var qs = [];
    if (code) { qs.push('code=' + encodeURIComponent(code)); }
    if (after) { qs.push('after=' + after); }
    var url = '/api/board' + (qs.length ? '?' + qs.join('&') : '');
    return fetch(url).then(function (res) {
      if (!res.ok) { throw new Error('http ' + res.status); }
      return res.json();
    }).then(function (data) {
      if (after) {
        appendNew(messagesFrom(data));
        paintPresence(data);
        markRead();
        return true;
      }
      render(messagesFrom(data));
      if (scroll !== false) { scrollDown(); }
      return true;
    }).catch(function () {
      if (!after) { showError('النت فصل. جرّب تحديث الصفحة.'); }
      return false;
    });
  }

  function paintPresence(data) {
    var pres = data && data.presence;
    if (typingLine) {
      var who = (pres && pres.typing) || [];
      if (who.length === 1) { typingLine.textContent = who[0] + ' بيكتب…'; typingLine.hidden = false; }
      else if (who.length > 1) { typingLine.textContent = who[0] + ' و' + who[1] + ' بيكتبوا…'; typingLine.hidden = false; }
      else { typingLine.hidden = true; }
    }
    readers = (pres && pres.readers) || [];
    var marks = feed.querySelectorAll('.msg.mine');
    for (var i = 0; i < marks.length; i++) {
      var id = parseInt(marks[i].getAttribute('data-msg-id'), 10);
      var label = marks[i].querySelector('.msg-seen');
      if (!label) { continue; }
      var readBy = [];
      for (var k = 0; k < readers.length; k++) {
        if (readers[k].last >= id && readers[k].name) { readBy.push(readers[k].name); }
      }
      if (readBy.length === 1) { label.textContent = 'شافها ' + readBy[0]; label.hidden = false; }
      else if (readBy.length > 1) { label.textContent = 'شافها ' + readBy.length + ' من الأعضاء'; label.hidden = false; }
      else { label.textContent = ''; label.hidden = true; }
    }
  }

  /* one read ping per member per room: only when the last id grows */
  function markRead() {
    if (!code || !lastId || readSent >= lastId) { return; }
    readSent = lastId;
    fetch('/api/read', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: code, scope: 'board', last: lastId })
    }).catch(function () {});
  }

  /* typing is a timestamp that goes stale by itself: one ping every 2.5s */
  function pingTyping() {
    if (!code) { return; }
    var now = Date.now();
    if (now - lastTypingPing < 2500) { return; }
    lastTypingPing = now;
    fetch('/api/typing', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: code, scope: 'board' })
    }).catch(function () {});
  }

  /* live: ask only for what came after the last message on screen. The tab
     stops asking while it is hidden, so a phone in a pocket costs nothing. */
  /* Live updates without burning the free limits: the tab asks only for what
     came after the last message, never while it is hidden, slows down when
     nothing is happening, sleeps after ten quiet minutes, and backs off hard
     when the server answers with an error (429 included) instead of retrying
     every three seconds. Any tap, focus or new message wakes it again. */
  var polling = false;
  var lastActive = 0;
  var failures = 0;

  function touch() {
    lastActive = Date.now();
    if (!pollTimer) { loop(); }
  }

  function nextDelay() {
    if (failures > 0) { return Math.min(120000, 3000 * Math.pow(2, failures)); }
    var idle = Date.now() - lastActive;
    if (idle > 600000) { return 0; }
    if (idle > 120000) { return 20000; }
    if (idle > 30000) { return 10000; }
    return 6000;
  }

  function poll() {
    if (document.hidden || polling) { return; }
    polling = true;
    var before = lastId;
    load(false, lastId || 1).then(function (ok) {
      polling = false;
      if (!ok) { failures = failures + 1; return; }
      failures = 0;
      if (lastId > before) { lastActive = Date.now(); }
    });
  }

  function loop() {
    clearTimeout(pollTimer);
    var delay = nextDelay();
    if (delay === 0) { pollTimer = null; return; }
    pollTimer = setTimeout(function () { poll(); loop(); }, delay);
  }

  function startPolling() {
    if (!lastActive) { lastActive = Date.now(); }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { touch(); }
    });
    document.addEventListener('focus', function () { touch(); });
    document.addEventListener('click', function () { touch(); });
    if (!pollTimer) { loop(); }
  }

  function autoGrow() {
    postBody.style.height = 'auto';
    postBody.style.height = Math.min(120, postBody.scrollHeight) + 'px';
  }

  if (code) {
    composer.hidden = false;
    loginHint.hidden = true;
  } else {
    composer.hidden = true;
    loginHint.hidden = false;
  }

  postBody.addEventListener('input', function () { autoGrow(); pingTyping(); touch(); });
  quoteCancel.addEventListener('click', clearQuote);

  postBtn.addEventListener('click', function () {
    var text = postBody.value.trim();
    if (text.length < 2 && !pendingPhoto) { showError('اكتب كلمتين على الأقل أو حط صورة.'); return; }
    showError('');
    postBtn.disabled = true;
    send(text, quote ? quote.id : null, pendingPhoto).then(function (data) {
      postBtn.disabled = false;
      if (data && data.id) {
        postBody.value = '';
        autoGrow();
        clearQuote();
        setPhoto('');
        load(true);
        return;
      }
      showError(errorText(data && data.error));
    }).catch(function () {
      postBtn.disabled = false;
      showError(errorText(''));
    });
  });

  function joinFromLink() {
    if (!joinCode) { return false; }
    if (!code) {
      location.href = '/account?next=' + encodeURIComponent('/board?join=' + joinCode);
      return true;
    }
    showError('بندخلك الساحة…');
    fetch('/api/rooms/join', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: code, invite: joinCode.toUpperCase() })
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (data && data.id) { location.href = '/room?r=' + data.id; return; }
      if (data && data.error === 'room_closed') { showError('الساحة دي اتقفلت.'); return; }
      showError('لينك الدعوة مش صحيح.');
    }).catch(function () { showError('النت فصل. جرّب تاني.'); });
    return true;
  }

  if (!joinFromLink()) { load(true).then(startPolling); }
})();
