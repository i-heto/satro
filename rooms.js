/* Satro — ساحاتي: قايمة محادثات زي واتساب. ES5 only (iOS 15). */
(function () {
  'use strict';

  var code = (window.SatroAccount && SatroAccount.code()) || '';
  var roomName = document.getElementById('roomName');
  var inviteCode = document.getElementById('inviteCode');
  var createBtn = document.getElementById('createBtn');
  var joinBtn = document.getElementById('joinBtn');
  var createError = document.getElementById('createError');
  var joinError = document.getElementById('joinError');
  var roomList = document.getElementById('roomList');
  var roomsEmpty = document.getElementById('roomsEmpty');
  var createPanel = document.getElementById('createPanel');
  var joinPanel = document.getElementById('joinPanel');
  var newRoomBtn = document.getElementById('newRoomBtn');
  var joinToggle = document.getElementById('joinToggle');

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined && text !== null) { n.textContent = text; }
    return n;
  }

  function showError(node, text) {
    node.textContent = text || '';
    node.hidden = !text;
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function listTime(iso) {
    if (!iso) { return ''; }
    var d = new Date(iso);
    if (isNaN(d.getTime())) { return ''; }
    var now = new Date();
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) {
      return pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
    var y = new Date(now.getTime() - 86400000);
    if (d.getFullYear() === y.getFullYear() && d.getMonth() === y.getMonth() && d.getDate() === y.getDate()) {
      return 'امبارح';
    }
    return d.getDate() + '/' + (d.getMonth() + 1);
  }

  function post(path, body) {
    return fetch('/api/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json(); });
  }

  function row(room) {
    var a = el('a', 'chat-row');
    a.href = '/room?r=' + room.id;

    var av = el('span', 'chat-row-avatar', room.owner ? '#' : '@');
    av.setAttribute('dir', 'ltr');
    a.appendChild(av);

    var body = el('span', 'chat-row-body');
    var top = el('span', 'chat-row-top');
    top.appendChild(el('span', 'chat-row-name', room.name));
    top.appendChild(el('span', 'chat-row-time', listTime(room.last_at)));
    body.appendChild(top);

    var last = room.last_body
      ? (room.last_name ? room.last_name + ': ' + room.last_body : room.last_body)
      : (room.closed ? 'الساحة مقفولة' : 'لسه مفيش رسايل');
    body.appendChild(el('span', room.last_body ? 'chat-row-last' : 'chat-row-last muted', last));
    a.appendChild(body);

    if (room.unread > 0) {
      a.appendChild(el('span', 'chat-badge', String(room.unread)));
    }
    return a;
  }

  function render(data) {
    var rooms = (data && data.rooms) || [];
    roomList.textContent = '';
    roomsEmpty.hidden = rooms.length > 0;
    for (var i = 0; i < rooms.length; i++) {
      roomList.appendChild(row(rooms[i]));
    }
  }

  function load() {
    if (!code) {
      roomsEmpty.hidden = false;
      roomsEmpty.textContent = 'لازم تدخل بكودك الأول عشان تشوف ساحاتك.';
      return;
    }
    fetch('/api/rooms?code=' + encodeURIComponent(code)).then(function (r) { return r.json(); }).then(function (data) {
      if (data && data.rooms) { render(data); }
    }).catch(function () {});
  }

  newRoomBtn.addEventListener('click', function () {
    createPanel.hidden = !createPanel.hidden;
    if (!createPanel.hidden) { try { roomName.focus(); } catch (e) {} }
  });

  joinToggle.addEventListener('click', function (ev) {
    if (ev && ev.preventDefault) { ev.preventDefault(); }
    joinPanel.hidden = !joinPanel.hidden;
  });

  createBtn.addEventListener('click', function () {
    var name = roomName.value.trim();
    if (name.length < 2) { showError(createError, 'اكتب اسم للساحة (حرفين على الأقل).'); return; }
    showError(createError, '');
    createBtn.disabled = true;
    post('rooms/create', { code: code, name: name }).then(function (data) {
      createBtn.disabled = false;
      if (data && data.id) {
        roomName.value = '';
        createPanel.hidden = true;
        location.href = '/room?r=' + data.id;
        return;
      }
      if (data && data.error === 'too_many_rooms') { showError(createError, 'انت عامل 5 ساحات، ده الحد الأقصى.'); return; }
      showError(createError, 'مش قادر أعمل الساحة دلوقتي. جرّب تاني.');
    }).catch(function () {
      createBtn.disabled = false;
      showError(createError, 'النت فصل. جرّب تاني.');
    });
  });

  joinBtn.addEventListener('click', function () {
    var invite = inviteCode.value.trim().toUpperCase();
    if (!invite) { showError(joinError, 'اكتب كود الدعوة.'); return; }
    showError(joinError, '');
    joinBtn.disabled = true;
    post('rooms/join', { code: code, invite: invite }).then(function (data) {
      joinBtn.disabled = false;
      if (data && data.id) { location.href = '/room?r=' + data.id; return; }
      if (data && data.error === 'bad_invite') { showError(joinError, 'الكود غلط أو الساحة مش موجودة.'); return; }
      if (data && data.error === 'room_closed') { showError(joinError, 'الساحة دي اتقفلت.'); return; }
      showError(joinError, 'مش قادر أدخل دلوقتي. جرّب تاني.');
    }).catch(function () {
      joinBtn.disabled = false;
      showError(joinError, 'النت فصل. جرّب تاني.');
    });
  });

  load();
})();
