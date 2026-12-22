/* Satro — bottom terminal tabs: ~/home · ~/lessons · ~/board · ~/me.
   Injected into every page so the build scripts stay untouched. */
(function () {
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text) { n.textContent = text; }
    return n;
  }

  function here() {
    var p = location.pathname || '/';
    if (p === '/' || p === '/index.html' || p === '/about') { return 'home'; }
    if (p.indexOf('/board') === 0 || p.indexOf('/room') === 0) { return 'board'; }
    if (p.indexOf('/account') === 0 || p.indexOf('/teacher') === 0) { return 'me'; }
    return 'lessons';
  }

  function build() {
    var bar = el('div', 'topbar');
    var inner = el('div', 'topbar-inner');
    var nav = el('div', 'topbar-nav');
    var active = here();
    var tabs = [
      ['home', '~/home', '/'],
      ['lessons', '~/lessons', '/python'],
      ['board', '~/board', '/board'],
      ['me', '~/me', '/account']
    ];
    for (var i = 0; i < tabs.length; i++) {
      var a = el('a', 'topbar-btn' + (tabs[i][0] === active ? ' on' : ''), tabs[i][1]);
      a.href = tabs[i][2];
      a.dir = 'ltr';
      nav.appendChild(a);
    }
    inner.appendChild(nav);
    bar.appendChild(inner);
    document.body.insertBefore(bar, document.body.firstChild);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else {
    build();
  }
})();
