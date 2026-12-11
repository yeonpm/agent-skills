/*
 * agent-skills 문서 사이트: 해시 라우터(#/dcfy)와 화면 그리기.
 * 정적 호스트에서 서버 설정 없이 동작한다. 테마는 index.html 머리의 로더가 정한다(?theme=01..10).
 */
(function () {
  'use strict';
  var D = window.DOCS;
  var order = [];
  D.groups.forEach(function (g) { g.pages.forEach(function (id) { order.push(id); }); });
  var byPath = {};
  order.forEach(function (id) { byPath[D.pages[id].path] = id; });

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var side = $('#side');
  var article = $('#page');
  var toc = $('#toc');
  var pager = $('#pager');
  var menuBtn = $('#menu-btn');
  var groupOf = {};
  D.groups.forEach(function (g) { g.pages.forEach(function (id) { groupOf[id] = g.title; }); });

  function href(id) { var p = D.pages[id].path; return p ? '#/' + p : '#/'; }

  // 사이드 내비게이션(그룹 → 페이지)
  side.innerHTML = D.groups.map(function (g, gi) {
    return '<div class="nav-group"><p class="nav-title" id="ng' + gi + '">' + g.title + '</p><ul aria-labelledby="ng' + gi + '">' +
      g.pages.map(function (id, i) {
        return '<li><a class="nav-link" data-id="' + id + '" href="' + href(id) + '"><span class="nav-no">' +
          String(order.indexOf(id) + 1).padStart(2, '0') + '</span><span class="nav-text">' + D.pages[id].nav + '</span></a></li>';
      }).join('') + '</ul></div>';
  }).join('');

  function current() {
    var h = location.hash.replace(/^#\/?/, '');
    var path = h.split('#')[0].replace(/\/$/, '');
    return byPath.hasOwnProperty(path) ? byPath[path] : null;
  }

  function render() {
    var id = current();
    var notFound = id === null;
    if (notFound) id = 'intro';
    var p = D.pages[id];
    var crumbs = '<p class="crumbs"><a href="#/">agent-skills</a><span aria-hidden="true">/</span><span>' + groupOf[id] + '</span>' +
      (id === 'intro' ? '' : '<span aria-hidden="true">/</span><span aria-current="page">' + p.nav + '</span>') + '</p>';
    article.innerHTML = crumbs +
      (notFound ? '<p class="notice" role="status">찾는 페이지가 없어 소개로 왔습니다.</p>' : '') +
      '<header class="page-head"><p class="eyebrow">' + groupOf[id] + '</p><h1>' + p.title + '</h1><p class="lead">' + p.lead + '</p></header>' +
      '<div class="body">' + p.html + '</div>';

    // h2마다 섹션으로 묶는다(테마가 카드·구획으로 꾸밀 수 있게)
    var body = $('.body', article);
    var nodes = Array.prototype.slice.call(body.childNodes);
    var sec = null;
    nodes.forEach(function (n) {
      if (n.nodeType === 1 && n.tagName === 'H2') {
        sec = document.createElement('section');
        sec.className = 'sec';
        sec.setAttribute('aria-labelledby', n.id);
        body.insertBefore(sec, n);
      }
      if (sec) sec.appendChild(n);
    });

    // 이 페이지 목차
    var hs = Array.prototype.slice.call(article.querySelectorAll('h2[id]'));
    toc.innerHTML = '<p class="toc-title">이 페이지</p><ul>' + hs.map(function (h) {
      return '<li><a href="' + href(id) + '#' + h.id + '" data-target="' + h.id + '">' + h.textContent + '</a></li>';
    }).join('') + '</ul>';

    // 이전·다음
    var i = order.indexOf(id);
    var prev = order[i - 1], next = order[i + 1];
    pager.innerHTML =
      (prev ? '<a class="prev" href="' + href(prev) + '"><small>이전</small><span>' + D.pages[prev].nav + '</span></a>' : '<span></span>') +
      (next ? '<a class="next" href="' + href(next) + '"><small>다음</small><span>' + D.pages[next].nav + '</span></a>' : '<span></span>');

    // 코드 복사 버튼
    Array.prototype.forEach.call(article.querySelectorAll('pre'), function (pre) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'copy';
      b.textContent = '복사';
      b.addEventListener('click', function () {
        var text = pre.querySelector('code').innerText;
        var done = function (ok) {
          b.textContent = ok ? '복사됨' : '복사 실패';
          setTimeout(function () { b.textContent = '복사'; }, 1600);
        };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallback(text)); });
        else done(fallback(text));
      });
      pre.appendChild(b);
    });

    Array.prototype.forEach.call(side.querySelectorAll('.nav-link'), function (a) {
      if (a.getAttribute('data-id') === id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = (id === 'intro' ? 'agent-skills 문서' : p.nav + ' · agent-skills 문서');
    document.documentElement.setAttribute('data-page', id);
    setMenu(false);

    // 페이지 안 앵커(#/dcfy#build)면 그 절로, 아니면 맨 위로
    var anchor = location.hash.split('#')[2];
    var target = anchor && document.getElementById(anchor);
    if (target) target.scrollIntoView();
    else { window.scrollTo(0, 0); $('#doc').scrollTop = 0; }
  }

  function fallback(text) {
    var t = document.createElement('textarea');
    t.value = text;
    t.setAttribute('readonly', '');
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(t);
    return ok;
  }

  function setMenu(open) {
    document.documentElement.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  menuBtn.addEventListener('click', function () {
    setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') { setMenu(false); menuBtn.focus(); }
  });

  window.addEventListener('hashchange', render);
  render();
})();
