/* htmlfy GIF 진행 바 v1 (OPS-AGENCY-HTMLFY_SKILL-0002) — 문서 안 움직이는 GIF <img>마다 아래 가장자리에 재생 위치 바를 붙인다.
   - 대상: src가 .gif이거나 data:image/gif인 img(나중에 생기는 img도 — 예 dcfy 확대 창). 끄기: <img data-gif-progress="off">.
   - 한 바퀴 길이: ① img의 data-gif-ms(·data-gif-loops) ② 빌드가 넣은 #gp-manifest(GIF 파일의 프레임 지연 합) ③ data URI는 직접 파싱
     ④ http(s)에서는 같은 출처 GIF만 fetch 후 파싱(다른 출처는 요청하지 않음). 모두 실패하거나 프레임이 1개면 바를 만들지 않는다(틀린 바를 보이지 않음).
   - 동기화: 브라우저는 GIF 재생 위치를 알려 주지 않는다. 같은 주소 GIF는 같은 재생 시계를 공유하므로(Chrome 실측)
     주소별 시작 시각(처음 화면에 보인 때)을 기준으로 CSS 애니메이션 지연을 맞춘다. 확대 창의 같은 GIF도 같은 위치에서 이어진다.
   - 브라우저 범위: Chrome에서만 실측했다. Safari·Firefox는 미확인이며 바가 GIF와 어긋날 수 있다.
   - 위치: 바는 img 바로 뒤 형제로 들어가 절대 위치로 img의 아래 가장자리(테두리 안쪽)에 겹친다. 레이아웃이 바뀌면 다시 맞춘다. */
(function () {
  if (window.__gpInit) return; window.__gpInit = true;
  var MAN = {};
  try { var mEl = document.getElementById('gp-manifest'); if (mEl) MAN = JSON.parse(mEl.textContent || '{}') || {}; } catch (e) {}
  var T0 = {}, INFO = {}, PENDING = {}, items = [], queued = false;
  var now = function () { return (window.performance && performance.now) ? performance.now() : Date.now(); };

  function parseGif(b) {
    if (!b || b.length < 13 || b[0] !== 71 || b[1] !== 73 || b[2] !== 70) return null;
    var p = 13, frames = 0, ms = 0, delay = null, loops = 1;
    if (b[10] & 0x80) p += 3 * (1 << ((b[10] & 7) + 1));
    function skip() { while (p < b.length) { var n = b[p++]; if (!n) return true; p += n; } return false; }
    while (p < b.length) {
      var t = b[p++];
      if (t === 0x3b) break;
      if (t === 0x21) {
        var label = b[p++];
        if (label === 0xf9 && b[p] >= 4) delay = b[p + 2] | (b[p + 3] << 8);
        else if (label === 0xff && b[p] === 11) {
          var id = ''; for (var k = 1; k < 12; k++) id += String.fromCharCode(b[p + k]);
          if ((id === 'NETSCAPE2.0' || id === 'ANIMEXTS1.0') && b[p + 12] >= 3 && b[p + 13] === 1) { var n = b[p + 14] | (b[p + 15] << 8); loops = n === 0 ? 0 : n + 1; }
        }
        if (!skip()) return null;
      } else if (t === 0x2c) {
        if (p + 9 > b.length) return null;
        var packed = b[p + 8]; p += 9;
        if (packed & 0x80) p += 3 * (1 << ((packed & 7) + 1));
        p += 1; if (!skip()) return null;
        frames++; ms += (delay == null || delay <= 1 ? 10 : delay) * 10; delay = null;
      } else return null;
    }
    return frames ? { frames: frames, ms: ms, loops: loops } : null;
  }
  function isGif(src) { return /^data:image\/gif[;,]/i.test(src) || /\.gif(?:[?#]|$)/i.test(src); }
  function key(img) { return img.currentSrc || img.src; }
  function fromDataUri(src) {
    var i = src.indexOf(','); if (i < 0) return null;
    var meta = src.slice(0, i), body = src.slice(i + 1), bin;
    try { bin = /;base64/i.test(meta) ? atob(body) : decodeURIComponent(body); } catch (e) { return null; }
    var u = new Uint8Array(bin.length); for (var j = 0; j < bin.length; j++) u[j] = bin.charCodeAt(j) & 255;
    return parseGif(u);
  }
  function sameOrigin(u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } }
  // 한 바퀴 길이 찾기. 콜백은 정보(또는 null)로 한 번 불린다.
  function lookup(img, cb) {
    var ms = parseFloat(img.getAttribute('data-gif-ms'));
    if (ms > 0) return cb({ frames: 2, ms: ms, loops: parseInt(img.getAttribute('data-gif-loops') || '0', 10) || 0 });
    var raw = img.getAttribute('src') || '', k = key(img);
    if (MAN[raw]) return cb(MAN[raw]);
    if (INFO[k] !== undefined) return cb(INFO[k]);
    if (/^data:/i.test(raw)) { INFO[k] = fromDataUri(raw); return cb(INFO[k]); }
    if (!/^https?:/i.test(k) || !window.fetch || !sameOrigin(k)) { INFO[k] = null; return cb(null); }
    if (PENDING[k]) { PENDING[k].push(cb); return; }
    PENDING[k] = [cb];
    fetch(k, { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.arrayBuffer() : null; })
      .then(function (buf) { return buf ? parseGif(new Uint8Array(buf)) : null; }, function () { return null; })
      .then(function (info) { INFO[k] = info; var l = PENDING[k]; delete PENDING[k]; l.forEach(function (f) { f(info); }); });
  }
  // GIF 시계는 불러온 때가 아니라 처음 화면에 보인 때 시작한다(Chrome 측정: 화면 밖 GIF는 보일 때 시작, 그 뒤로는 화면 밖에서도 흐름).
  // 같은 주소는 시계를 공유하므로 주소별로 처음 보인 시각을 기록한다. 아직 안 보였으면 임시로 지금을 쓰고 보일 때 다시 맞춘다.
  function startOf(img) { var k = key(img); return T0[k] != null ? T0[k] : now(); }
  var io = window.IntersectionObserver ? new IntersectionObserver(function (ents) {
    var t = now();
    ents.forEach(function (e) {
      if (!e.isIntersecting) return;
      var k = key(e.target);
      io.unobserve(e.target);
      if (T0[k] != null) return;
      T0[k] = t;
      items.forEach(function (it) { if (key(it.img) === k) arm(it); });
    });
  }) : null;
  document.addEventListener('load', function (e) {
    var t = e.target; if (t && t.tagName === 'IMG' && isGif(t.getAttribute('src') || '')) attach(t);
  }, true);

  function arm(it) {
    var info = it.info, bar = it.bar, fill = bar.firstChild;
    var el = now() - startOf(it.img);
    var total = info.loops ? info.loops * info.ms : Infinity;
    bar.classList.toggle('gp-done', el >= total);
    bar.style.setProperty('--gp-ms', info.ms + 'ms');
    bar.style.setProperty('--gp-n', info.loops ? String(info.loops) : 'infinite');
    bar.style.setProperty('--gp-delay', (-Math.min(el, total)) + 'ms');
    // 애니메이션을 새로 시작해 지연 값을 반영한다.
    fill.style.animation = 'none'; void fill.offsetWidth; fill.style.animation = '';
  }
  function attach(img) {
    if (img.__gp || img.getAttribute('data-gif-progress') === 'off') return;
    var src = img.getAttribute('src') || '';
    if (!isGif(src)) return;
    img.__gp = { pending: true };
    lookup(img, function (info) {
      if (!info || info.frames < 2 || !(info.ms > 0) || !img.isConnected) { img.__gp = { none: true }; return; }
      var bar = document.createElement('span');
      bar.className = 'gp-bar'; bar.setAttribute('aria-hidden', 'true');
      bar.appendChild(document.createElement('i'));
      img.insertAdjacentElement('afterend', bar);
      var it = { img: img, bar: bar, info: info, src: src };
      img.__gp = it; items.push(it);
      if (T0[key(img)] == null) { if (io) io.observe(img); else T0[key(img)] = now(); }
      arm(it); schedule();
      if (window.ResizeObserver) { try { ro.observe(img); } catch (e) {} }
    });
  }
  function place(it) {
    var img = it.img, bar = it.bar;
    if (!img.isConnected) { if (bar.isConnected) bar.remove(); return false; }
    if ((img.getAttribute('src') || '') !== it.src) { bar.remove(); img.__gp = null; attach(img); return false; }
    if (bar.previousElementSibling !== img) img.insertAdjacentElement('afterend', bar);
    var r = img.getBoundingClientRect(), cs = getComputedStyle(img);
    var bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
    var w = r.width - bl - br, h = bar.offsetHeight || 4;
    if (!(w > 8) || r.height < 16 || cs.visibility === 'hidden' || cs.display === 'none') { bar.classList.remove('gp-on'); return true; }
    bar.classList.add('gp-on');
    bar.style.width = Math.round(w) + 'px';
    bar.style.borderRadius = '0 0 ' + cs.borderBottomRightRadius + ' ' + cs.borderBottomLeftRadius;
    // 담는 상자와 무관하게 맞춘다: 현재 바 위치와 목표 위치의 차이만큼 옮긴다(한 번이면 맞음).
    var b = bar.getBoundingClientRect();
    var tx = r.left + bl, ty = r.bottom - bb - h;
    var L = parseFloat(bar.style.left) || 0, T = parseFloat(bar.style.top) || 0;
    if (Math.abs(b.left - tx) > 0.5) bar.style.left = (L + tx - b.left) + 'px';
    if (Math.abs(b.top - ty) > 0.5) bar.style.top = (T + ty - b.top) + 'px';
    return true;
  }
  function flush() {
    queued = false;
    items = items.filter(function (it) { return place(it); });
  }
  function schedule() { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(flush); } }
  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.tagName === 'IMG') attach(root);
    var list = root.querySelectorAll('img'); for (var i = 0; i < list.length; i++) attach(list[i]);
  }
  var ro = window.ResizeObserver ? new ResizeObserver(schedule) : null;
  function start() {
    scan(document.body);
    if (ro) { try { ro.observe(document.documentElement); } catch (e) {} }
    if (window.MutationObserver) {
      new MutationObserver(function (recs) {
        var hit = false;
        for (var i = 0; i < recs.length; i++) {
          var r = recs[i];
          if (r.type === 'childList') {
            for (var j = 0; j < r.addedNodes.length; j++) { var n = r.addedNodes[j]; if (n.nodeType === 1 && !(n.classList && n.classList.contains('gp-bar'))) { scan(n); hit = true; } }
            if (r.removedNodes.length) hit = true;
          } else if (!(r.target.closest && r.target.closest('.gp-bar'))) {
            if (r.type === 'attributes' && r.attributeName === 'src' && r.target.tagName === 'IMG') attach(r.target);
            hit = true;
          }
        }
        if (hit) schedule();
      }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'open', 'hidden', 'src', 'width', 'height'] });
    }
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    document.addEventListener('toggle', schedule, true);
    document.addEventListener('transitionend', schedule, true);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    // 탭이 다시 보이면 경과 시간으로 다시 맞춘다(백그라운드에서 멈춘 CSS 애니메이션 보정).
    document.addEventListener('visibilitychange', function () { if (!document.hidden) items.forEach(arm); });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.__gp = { items: function () { return items; }, parse: parseGif, t0: T0 };
})();
