/* htmlfy 제목 복사 부품(OPS-AGENCY-HTMLFY_SKILL-0001, 사용자 지시 2026-12-03 "htmlfy의 문서 제목 클릭 및 제목 옆에 복사 버튼을 둬서
   어떤 문서인지 파일명과 문서 제목이 복사되게 해줘"). 원본은 이 파일 — htmlfy는 scripts/add-title-copy.cjs, lookfy·dcfy는 build가 인라인으로 넣는다.
   - 첫 h1(또는 [data-hf-title])을 제목으로 쓰고, 제목 마지막 글자 바로 뒤에 복사 버튼을 붙인다(OPS-AGENCY-HTMLFY_SKILL-0005).
   - 제목을 누르거나 버튼을 누를 때만(클릭·Enter·Space) 복사한다. 드래그·두 번 누르기로 글자를 고른 경우에는 복사하지 않는다.
   - 복사 내용: 제목 / 문서: <저장소> <경로> / 주소: <URL>(http·https로 열었을 때만).
     경로는 <meta name="htmlfy-path">, 저장소 이름은 <meta name="htmlfy-repo">(선택). meta가 없으면 파일 이름만 쓴다.
   - navigator.clipboard가 안 되면 execCommand('copy')로 다시 시도하고, 성공·실패를 토스트로 알린다. */
(function () {
  'use strict';
  var TEXT = {
    label: '문서 제목과 파일 경로 복사',
    ok: '문서 제목과 파일 경로를 복사했습니다',
    fail: '복사 실패 — 제목과 경로를 직접 선택해 복사하세요',
    hint: '복사'
  };
  // 아이콘(인라인 SVG, 외부 요청 없음). 화면 읽기 도구는 버튼의 aria-label을 읽는다(SVG는 aria-hidden).
  var ICON = {
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>'
  };
  var OK_MS = 1800;
  var DRAG_PX = 5;
  var DBL_MS = 280;
  function meta(name) {
    var m = document.querySelector('meta[name="' + name + '"]');
    return m ? (m.getAttribute('content') || '').trim() : '';
  }
  function fileName() {
    var p = decodeURIComponent(location.pathname || '');
    return p.slice(p.lastIndexOf('/') + 1) || p;
  }
  // 버튼을 제목 마지막 글자 바로 뒤에 둔다(OPS-AGENCY-HTMLFY_SKILL-0005). 마지막 단어(길면 마지막 글자)와 버튼을
  // .hf-tc-tail(nowrap)로 묶어 버튼만 다음 줄로 떨어지지 않게 한다. 글자가 없으면 제목 끝에 붙인다.
  var TAIL_MAX = 12;
  function placeButton(h1, btn) {
    var tw = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT, null), t, last = null;
    while ((t = tw.nextNode())) if (/\S/.test(t.data)) last = t;
    if (!last) { h1.appendChild(btn); return; }
    // 마지막 글자가 링크·코드·버튼 안이면(QA 비차단 2026-12-06) 버튼을 그 요소 안에 넣지 않고 바로 뒤에 붙인다.
    // 요소 끝과 버튼 사이 줄바꿈은 .hf-tc-wj::before의 단어 결합 문자(U+2060)가 막는다(textContent에는 들어가지 않음).
    var host = null;
    for (var n = last.parentNode; n && n !== h1; n = n.parentNode) if (/^(A|CODE|BUTTON)$/.test(n.nodeName)) host = n;
    if (host) {
      var wj = document.createElement('span');
      wj.className = 'hf-tc-tail hf-tc-wj';
      wj.appendChild(btn);
      host.parentNode.insertBefore(wj, host.nextSibling);
      return;
    }
    var text = last.data, end = text.replace(/\s+$/, '').length;
    var start = end;
    while (start > 0 && !/\s/.test(text.charAt(start - 1))) start--;
    if (end - start > TAIL_MAX) {
      start = end - 1;
      if (start > 0 && /[\uDC00-\uDFFF]/.test(text.charAt(start))) start--; // 서로게이트 쌍(이모지 등)은 함께
    }
    var tail = document.createElement('span');
    tail.className = 'hf-tc-tail';
    var after = last.splitText(start); // after = 마지막 단어 + 뒤 공백
    var rest = after.splitText(end - start);
    tail.appendChild(after);
    tail.appendChild(btn);
    rest.parentNode.insertBefore(tail, rest);
    if (!rest.data) rest.parentNode.removeChild(rest);
  }
  function init() {
    var h1 = document.querySelector('[data-hf-title]') || document.querySelector('h1');
    if (!h1 || h1.getAttribute('data-hf-tc') === 'on') return;
    h1.setAttribute('data-hf-tc', 'on');
    var row = h1.parentNode;
    if (!row.classList || !row.classList.contains('hf-tc-row')) {
      row = document.createElement('div');
      row.className = 'hf-tc-row';
      h1.parentNode.insertBefore(row, h1);
      row.appendChild(h1);
    }
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hf-tc-btn';
    btn.innerHTML = ICON.copy;
    btn.setAttribute('data-icon', 'copy');
    btn.setAttribute('aria-label', TEXT.label);
    btn.title = TEXT.label;
    btn.setAttribute('data-hf-tc-btn', '');
    // 화면 읽기 도구가 제목을 읽을 때 버튼 라벨이 섞이지 않게, 제목 글자로 이름을 고정한다(이미 이름이 있으면 둔다)
    // 이름은 제목 요소(h1~h6, role=heading)에만 붙인다. 일반 div·span([data-hf-title])에는 aria-label을 쓰지 않는다(QA 비차단 2026-12-06)
    var isHeading = /^H[1-6]$/.test(h1.nodeName) || h1.getAttribute('role') === 'heading';
    if (isHeading && !h1.hasAttribute('aria-label') && !h1.hasAttribute('aria-labelledby')) {
      var name = (h1.textContent || '').replace(/\s+/g, ' ').trim();
      if (name) h1.setAttribute('aria-label', name);
    }
    placeButton(h1, btn);
    // 고정 제목 바(OPS-AGENCY-HTMLFY_SKILL-0007, 사용자 2026-12-08 "문서 상단 제목이 스크롤해도 위에계속 있게 해줘. 공간 넘 차지하지는 않게. 한줄정도 높이로"):
    // 제목이 화면 위로 완전히 지나가면 화면 맨 위에 한 줄 높이 바(제목 글자 + 같은 복사 버튼)를 띄운다. 긴 제목은 한 줄 말줄임,
    // 전체 제목은 title 속성으로 본다. 바의 제목 글자는 aria-hidden(본문 h1이 제목이다), 버튼은 같은 이름(aria-label)으로 키보드·화면 읽기에 열린다.
    // 바가 숨어 있을 때는 visibility:hidden이라 탭 순서에 들어가지 않는다. 색은 문서 body의 배경·글자색을 따라간다(진한 그림자 없음, 아래 1px 선).
    var bar = document.createElement('div');
    bar.className = 'hf-tc-bar';
    bar.setAttribute('data-hf-tc-bar', '');
    var barTitle = document.createElement('span');
    barTitle.className = 'hf-tc-bar-title';
    barTitle.setAttribute('aria-hidden', 'true');
    var barBtn = btn.cloneNode(true);
    barBtn.removeAttribute('data-hf-tc-btn');
    barBtn.setAttribute('data-hf-tc-bar-btn', '');
    bar.appendChild(barTitle);
    bar.appendChild(barBtn);
    document.body.appendChild(bar);
    document.documentElement.classList.add('hf-tc-has-bar');
    function syncBarText() {
      var t = (h1.textContent || '').replace(/\s+/g, ' ').trim();
      barTitle.textContent = t;
      barTitle.title = t;
    }
    function syncBarColors() {
      var bg = '', fg = '', els = [document.body, document.documentElement], i, cs;
      for (i = 0; i < els.length && !bg; i++) {
        cs = getComputedStyle(els[i]);
        if (cs.backgroundColor && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor)) bg = cs.backgroundColor;
      }
      fg = getComputedStyle(document.body).color;
      if (bg) bar.style.setProperty('--hf-tc-bar-bg', bg); else bar.style.removeProperty('--hf-tc-bar-bg');
      if (fg) bar.style.setProperty('--hf-tc-bar-fg', fg);
    }
    function barOn() { return bar.classList.contains('show'); }
    var barRaf = 0;
    function updateBar() {
      barRaf = 0;
      var on = h1.getBoundingClientRect().bottom < 0;
      if (on === barOn()) return;
      bar.classList.toggle('show', on);
      document.documentElement.classList.toggle('hf-tc-bar-on', on);
      if (!on && document.activeElement === barBtn) barBtn.blur();
    }
    syncBarText();
    syncBarColors();
    updateBar();
    window.addEventListener('scroll', function () { if (!barRaf) barRaf = requestAnimationFrame(updateBar); }, { passive: true });
    window.addEventListener('resize', function () { if (!barRaf) barRaf = requestAnimationFrame(updateBar); });
    if (window.matchMedia) { var mqDark = window.matchMedia('(prefers-color-scheme: dark)'); if (mqDark.addEventListener) mqDark.addEventListener('change', function () { setTimeout(syncBarColors, 0); }); }
    var toastEl = document.createElement('div');
    toastEl.className = 'hf-tc-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);
    var timer;
    // 제목 글자를 가리지 않게: 제목 줄 아래, 버튼 오른쪽 끝에 맞춘다(화면 16px 안쪽으로 제한).
    // 제목 줄이 화면 위로 지나갔으면 화면 위쪽 16px, 아래 공간이 모자라면 제목 줄 위에 둔다.
    function place() {
      var gap = 8, edge = 16;
      var r = row.getBoundingClientRect();
      var b = (barOn() ? barBtn : btn).getBoundingClientRect();
      // 고정 제목 바가 떠 있으면 바 아래부터 쓴다(바와 겹치지 않게)
      var topMin = barOn() ? bar.getBoundingClientRect().bottom + gap : edge;
      var w = toastEl.offsetWidth, h = toastEl.offsetHeight;
      var vw = document.documentElement.clientWidth || window.innerWidth, vh = window.innerHeight;
      var left = Math.min(Math.max(b.right - w, edge), Math.max(edge, vw - edge - w));
      var top;
      if (r.bottom < topMin) top = topMin;
      else if (r.bottom + gap + h <= vh - edge) top = r.bottom + gap;
      else top = Math.max(edge, r.top - gap - h);
      toastEl.style.left = Math.round(left) + 'px';
      toastEl.style.top = Math.round(top) + 'px';
    }
    function toast(msg, err) {
      toastEl.textContent = msg;
      toastEl.classList.toggle('err', !!err);
      place();
      toastEl.classList.add('show');
      clearTimeout(timer);
      timer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
    }
    function titleText() {
      return (h1.textContent || '').replace(/\s+/g, ' ').trim();
    }
    function copyText() {
      var path = meta('htmlfy-path');
      var repo = meta('htmlfy-repo');
      var out = [titleText()];
      out.push('문서: ' + (path ? (repo ? repo + ' ' : '') + path : fileName()));
      if (/^https?:$/.test(location.protocol)) out.push('주소: ' + location.origin + location.pathname);
      return out.join('\n');
    }
    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.className = 'hf-tc-sr';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
    // 복사 성공 직후 OK_MS 동안 체크 아이콘(초록). 실패면 복사 아이콘 그대로 두고 오류 토스트만.
    var okTimer;
    function setIcon(ok) {
      [btn, barBtn].forEach(function (x) {
        x.innerHTML = ok ? ICON.ok : ICON.copy;
        x.setAttribute('data-icon', ok ? 'ok' : 'copy');
        if (ok) x.setAttribute('data-state', 'ok'); else x.removeAttribute('data-state');
      });
    }
    function done(ok) {
      document.documentElement.setAttribute('data-hf-tc-state', ok ? 'ok' : 'fail');
      clearTimeout(okTimer);
      setIcon(ok);
      if (ok) okTimer = setTimeout(function () { setIcon(false); }, OK_MS);
      if (ok) toast(TEXT.ok); else toast(TEXT.fail, true);
    }
    function copy() {
      var text = copyText();
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
      } else done(fallbackCopy(text));
    }
    // 버튼: <button>이라 클릭·Enter·Space 모두 click 이벤트로 온다
    // 버튼이 제목 안에 있으므로 제목의 누르기 처리로 번지지 않게 막는다(한 번만 복사)
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); copy(); });
    barBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); copy(); });
    // 제목: 글자 고르기를 방해하지 않게, 눌렀다 뗀 위치가 DRAG_PX 넘게 움직였거나(드래그),
    // 두 번·세 번 누르기(단어·줄 선택)거나, 제목 안에 선택된 글자가 있으면 복사하지 않는다.
    // 한 번 누르기는 DBL_MS 기다렸다가 복사한다: 그 사이 두 번째 누르기(단어 선택)가 오면 취소한다.
    var down = null;
    var pending = null;
    function selectedInTitle() {
      var sel = window.getSelection && window.getSelection();
      return !!(sel && !sel.isCollapsed && sel.toString().trim() && (sel.containsNode(h1, true) || sel.containsNode(barTitle, true)));
    }
    function pressDown(e) { down = { x: e.clientX, y: e.clientY }; }
    function pressClick(e) {
      var start = down; down = null;
      clearTimeout(pending); pending = null;
      if (e.detail > 1) return;
      if (start && (Math.abs(e.clientX - start.x) > DRAG_PX || Math.abs(e.clientY - start.y) > DRAG_PX)) return;
      if (selectedInTitle()) return;
      pending = setTimeout(function () { pending = null; if (!selectedInTitle()) copy(); }, DBL_MS);
    }
    [h1, barTitle].forEach(function (el) { el.addEventListener('pointerdown', pressDown); el.addEventListener('click', pressClick); });
    // 커서 옆 '복사' 표시(OPS-AGENCY-HTMLFY_SKILL-0006). 마우스·펜이 제목 글자 위에 있을 때 커서 오른쪽 아래(14, 18px)에 붙는다.
    // 그 자리가 화면 밖이거나 복사 버튼·떠 있는 토스트와 겹치면 다른 자리로 옮기고, 피할 자리가 없으면 숨긴다. 복사 버튼 위·누르는 중·글자 선택 중·스크롤·터치에서는 숨긴다.
    // 키보드로 버튼에 focus-visible이 가면 버튼 오른쪽(공간이 없으면 왼쪽)에 띄운다. 표시는 aria-hidden이고 복사 동작은 바꾸지 않는다.
    var hint = document.createElement('div');
    hint.className = 'hf-tc-hint';
    hint.textContent = TEXT.hint;
    hint.setAttribute('aria-hidden', 'true');
    document.body.appendChild(hint);
    var HX = 14, HY = 18, EDGE = 4;
    var fine = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
    function hideHint() { hint.classList.remove('show'); hint.removeAttribute('data-via'); }
    function showHintAt(x, y, via) {
      hint.setAttribute('data-via', via);
      hint.classList.add('show');
      var w = hint.offsetWidth, h = hint.offsetHeight;
      var vw = document.documentElement.clientWidth || window.innerWidth, vh = window.innerHeight;
      if (x + w > vw - EDGE) x = Math.max(EDGE, vw - EDGE - w);
      if (y + h > vh - EDGE) y = Math.max(EDGE, vh - EDGE - h);
      hint.style.left = Math.round(Math.max(EDGE, x)) + 'px';
      hint.style.top = Math.round(Math.max(EDGE, y)) + 'px';
    }
    function mouseHint(e) {
      if (e.pointerType === 'touch' || (fine && !fine.matches) || e.buttons || selectedInTitle() || btn.contains(e.target) || barBtn.contains(e.target)) { hideHint(); return; }
      var cx = e.clientX, cy = e.clientY;
      var w = hint.offsetWidth || 36, h = hint.offsetHeight || 20;
      var vw = document.documentElement.clientWidth || window.innerWidth, vh = window.innerHeight;
      var inBar = bar.contains(e.target);
      var b = (inBar ? barBtn : btn).getBoundingClientRect(), PAD = 2;
      // 피할 것: 복사 버튼과 지금 떠 있는 토스트(제목 복사·dcfy·lookfy). 토스트는 화면에 보일 때만 센다.
      // 고정 제목 바가 떠 있으면 바의 복사 버튼도 피한다.
      var avoid = [btn.getBoundingClientRect()], ts = document.querySelectorAll('.hf-tc-toast, #toast, #mp-toast'), k, tr, tcs;
      for (k = 0; k < ts.length; k++) {
        tcs = getComputedStyle(ts[k]); tr = ts[k].getBoundingClientRect();
        if (tcs.display !== 'none' && tcs.visibility === 'visible' && parseFloat(tcs.opacity) > 0.05 && tr.width > 0 && tr.height > 0) avoid.push(tr);
      }
      if (barOn()) avoid.push(barBtn.getBoundingClientRect());
      // 후보: 오른쪽 아래(기본) → 왼쪽 아래 → 오른쪽 위 → 왼쪽 위 → 오른쪽 같은 높이 → 왼쪽 같은 높이.
      // 그래도 막히면(좁은 화면 구석, 버튼 바로 위 가장자리) 화면 안으로 당긴 커서 위·아래, 버튼 오른쪽·왼쪽 옆을 본다.
      // 화면 안에 들어가고 피할 것과 겹치지 않는 첫 자리를 쓴다. 그런 자리가 없으면(스크롤로 제목이 화면 위 끝에 걸린 경우 등) 표시를 숨긴다.
      var xr = cx + HX, xl = cx - HX - w, up = cy - HY / 2 - h, mid = cy - h / 2;
      var xc = Math.min(Math.max(EDGE, cx - w / 2), vw - EDGE - w);
      var cand = [[xr, cy + HY], [xl, cy + HY], [xr, up], [xl, up], [xr, mid], [xl, mid],
        [xc, up], [xc, cy + HY], [b.right + PAD + 4, mid], [b.left - PAD - 4 - w, mid]];
      // 고정 제목 바 위에서는 바 안 같은 높이(오른쪽 → 왼쪽 → 바 버튼 오른쪽)를 먼저 쓴다. 바 아래 본문 링크를 덮지 않게(클린트 QA N1).
      // 짧은 제목에서 커서가 왼쪽 끝 가까이 있으면 오른쪽은 바 버튼, 왼쪽은 화면 밖이라 바 버튼 오른쪽 자리를 쓴다.
      if (inBar && barOn()) {
        var br = bar.getBoundingClientRect(), bm = Math.min(Math.max(br.top + EDGE, mid), br.bottom - h - 1);
        cand.unshift([xr, bm], [xl, bm], [b.right + PAD + 4, bm]);
      }
      function fits(p) { return p[0] >= EDGE && p[1] >= EDGE && p[0] + w <= vw - EDGE && p[1] + h <= vh - EDGE; }
      function hits(p) {
        for (var n = 0; n < avoid.length; n++) {
          var r = avoid[n];
          if (p[0] < r.right + PAD && p[0] + w > r.left - PAD && p[1] < r.bottom + PAD && p[1] + h > r.top - PAD) return true;
        }
        return false;
      }
      var pick = null, i;
      for (i = 0; i < cand.length && !pick; i++) if (fits(cand[i]) && !hits(cand[i])) pick = cand[i];
      if (!pick) { hideHint(); return; }
      showHintAt(pick[0], pick[1], 'mouse');
    }
    [h1, barTitle].forEach(function (el) {
      el.addEventListener('pointermove', mouseHint);
      el.addEventListener('pointerenter', mouseHint);
      el.addEventListener('pointerleave', function () { if (hint.getAttribute('data-via') === 'mouse') hideHint(); });
      el.addEventListener('pointerdown', hideHint);
    });
    window.addEventListener('scroll', function () { if (hint.getAttribute('data-via') === 'mouse') hideHint(); }, { passive: true });
    [btn, barBtn].forEach(function (bt) {
      bt.addEventListener('focus', function () {
        var fv = false; try { fv = bt.matches(':focus-visible'); } catch (e) { fv = false; }
        if (!fv) return;
        var r = bt.getBoundingClientRect(), w = hint.offsetWidth || 36;
        var vw = document.documentElement.clientWidth || window.innerWidth;
        var x = r.right + 8 + w <= vw - EDGE ? r.right + 8 : r.left - 8 - w;
        // 바 버튼은 화면 맨 위라 옆자리가 버튼과 같은 높이다. 바 안에 그대로 둔다.
        showHintAt(x, r.top + (r.height - (hint.offsetHeight || 20)) / 2, 'focus');
      });
      bt.addEventListener('blur', function () { if (hint.getAttribute('data-via') === 'focus') hideHint(); });
    });
    window.__htmlfyTitleCopy = { text: copyText, copy: copy, bar: bar };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
