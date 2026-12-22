/* Shared client helper for Satro accounts. */
(function () {
  'use strict';
  var KEY = 'satro_code';

  window.SatroAccount = {
    code: function () {
      try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; }
    },
    setCode: function (code) {
      try {
        if (code) { localStorage.setItem(KEY, code); }
        else { localStorage.removeItem(KEY); }
      } catch (e) {}
    },
    post: function (path, body) {
      return fetch('/api/' + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (res) { return res.json(); });
    }
  };

  /* A signed session cookie is enough to be logged in. If the local copy of the
     code is missing (new phone, storage cleared), take it from the session once
     and reload, so the board and the rooms still know who you are. */
  try {
    if (!localStorage.getItem(KEY)) {
      fetch('/api/session').then(function (res) { return res.json(); }).then(function (info) {
        if (info && info.signed_in && info.code) {
          try { localStorage.setItem(KEY, info.code); } catch (e) { return; }
          location.reload();
        }
      }).catch(function () {});
    }
  } catch (e) {}
})();
