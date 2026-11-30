#!/usr/bin/env node
// lookfy 시안 문서 검사: details를 모두 펼친 뒤 시안 영역(.fp-stage) 안의
//   - 글자 넘침(HTML 요소 scroll>client, SVG text가 viewBox 밖)
//   - 잘림(stage 자체 scroll>client, 요소 오른쪽·아래가 stage 밖으로 나가 overflow:hidden에 가려짐)
//   - 글자 겹침(HTML 텍스트 줄 사각형끼리 작은 쪽 높이의 27% 넘게 겹침. 예: line-height:0 상속, 2026-11-30)
//   - 안쪽 클립 상자(overflow hidden·clip)에서 글자 줄이 가로·세로로 밖에 나간 잘림(이미지 크롭 허용, auto·scroll 상자 제외)
//   - 말줄임(text-overflow:ellipsis)·줄 수 제한(-webkit-line-clamp)으로 실제 글자가 숨은 경우
// 을 항상 세고,
// 포인트 버튼(.fp-btn)이 있으면 1280·390 폭에서 모두 눌러 강조 표시·위치·Esc 해제·재클릭·키보드(Enter)를 확인한다.
// 버튼이 있으면 휴대폰 폭 강조 스크린샷 1장 저장. 버튼이 없으면 넘침 검사만 한다(포인트 버튼은 필요한 경우에만, 2026-11-25).
// 사용: node check-focus.cjs <문서.html> [강조스크린샷.png]
const path = require('path');
const fs = require('fs');

const html = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(html)) {
  console.error('usage: node check-focus.cjs <file.html> [focus-shot.png]');
  process.exit(2);
}
const shot = path.resolve(process.argv[3] || html.replace(/\.html?$/i, '-focus.png'));

let env;
try { env = require(path.join(__dirname, '..', '..', 'htmlfy', 'scripts', 'lib', 'skills-env.cjs')); }
catch (e) { console.error('htmlfy 스킬이 이 스킬과 같은 폴더(예: ~/.claude/skills/htmlfy)에 있어야 한다: ' + e.message); process.exit(2); }

const state = (page, id) => page.evaluate((id) => {
  const act = [...document.querySelectorAll('.fp-area.fp-active')];
  const btn = document.querySelector(`.fp-btn[data-target="${id}"]`);
  const a = act[0];
  if (!a) return { active: 0, pressed: btn && btn.getAttribute('aria-pressed') };
  const st = a.closest('.fp-stage');
  const ar = a.getBoundingClientRect(), sr = st.getBoundingClientRect();
  return {
    active: act.length, id: a.dataset.focus, pressed: btn.getAttribute('aria-pressed'),
    stageOn: st.classList.contains('fp-on'), opacity: getComputedStyle(a).opacity,
    inside: ar.left >= sr.left - 1 && ar.top >= sr.top - 1 && ar.right <= sr.right + 1 && ar.bottom <= sr.bottom + 1 && ar.width > 4 && ar.height > 4,
    visible: ar.bottom > 0 && ar.top < innerHeight,
  };
}, id);

(async () => {
  const browser = await env.launchBrowser({ skill: 'lookfy' });
  const results = [];
  for (const vp of [{ name: 'desktop', width: 1280, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('file://' + html, { waitUntil: 'load' });
    const meta = await page.evaluate(() => {
      const btns = [...document.querySelectorAll('.fp-btn[data-target]')].map((b) => b.dataset.target);
      const areas = [...document.querySelectorAll('.fp-area[data-focus]')].map((a) => a.dataset.focus);
      const overflow = [], clipped = [], overlap = [];
      const OVERLAP_RATIO = 0.27; // 겹친 높이 / 두 줄 사각형 중 작은 높이(브라우저 안에서 평가되므로 여기 둔다). QA 실측(16px 한글): lh0.85 24% 통과, lh0.8 29% 실패
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const label = (st) => { const c = st.closest('[data-mp-id],[id]'); return c ? (c.dataset.mpId || c.id) : '?'; };
      const shown = (el) => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false; } return true; };
      document.querySelectorAll('.fp-stage').forEach((st) => {
        const id = label(st), sr = st.getBoundingClientRect();
        if (st.scrollWidth > st.clientWidth + 1 || st.scrollHeight > st.clientHeight + 1) clipped.push(`${id}:stage sw${st.scrollWidth}/cw${st.clientWidth} sh${st.scrollHeight}/ch${st.clientHeight}`);
        st.querySelectorAll('*').forEach((el) => {
          if (el.closest('svg') || el.classList.contains('fp-area')) return;
          const ecs = getComputedStyle(el), clipX = /hidden|clip/.test(ecs.overflowX), clipY = /hidden|clip/.test(ecs.overflowY);
          const txt = (el.textContent || '').trim().slice(0, 30);
          // auto·scroll은 사용자가 스크롤할 수 있으므로 잘림이 아니다(넓은 표 상자 허용). hidden·clip 상자만 보고,
          // 글자 줄 사각형이 상자 밖으로 나갈 때만 잘림으로 센다(글자 없는 이미지 크롭은 가로·세로 모두 허용).
          const escapes = (axis) => {
            const er = el.getBoundingClientRect(), w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            for (let n = w.nextNode(); n; n = w.nextNode()) {
              if (!n.textContent.trim() || (n.parentElement && n.parentElement.closest('svg'))) continue;
              const rg = document.createRange(); rg.selectNodeContents(n);
              for (const q of rg.getClientRects()) {
                if (q.width <= 1 || q.height <= 1) continue;
                if (axis === 'x' ? (q.right > er.right + 1 || q.left < er.left - 1) : (q.bottom > er.bottom + 1 || q.top < er.top - 1)) return true;
              }
            }
            return false;
          };
          // 말줄임·줄 수 제한은 목업에서 금지(SKILL.md). 명시적으로 검사한다.
          if (ecs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) overflow.push('ellipsis:' + txt);
          else if (ecs.webkitLineClamp && ecs.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1) overflow.push('line-clamp:' + txt);
          else {
            if (clipX && el.scrollWidth > el.clientWidth + 1 && escapes('x')) overflow.push(`html:${el.scrollWidth}/${el.clientWidth} ` + txt);
            if (clipY && el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 1 && escapes('y')) overflow.push(`html-v:${el.scrollHeight}/${el.clientHeight} ` + txt);
          }
          let inner = false; // stage 안쪽에 자체 스크롤·클립 상자가 있으면 그 상자의 넘침은 위 textOverflow가 맡는다(가로 캐러셀 등 의도된 스크롤 오탐 방지)
          for (let e = el.parentElement; e && e !== st; e = e.parentElement) if (getComputedStyle(e).overflowX !== 'visible') { inner = true; break; }
          const r = el.getBoundingClientRect();
          if (!inner && r.width > 0 && r.height > 0 && shown(el) && (r.right > sr.right + 1 || r.bottom > sr.bottom + 1 || r.left < sr.left - 1))
            clipped.push(`${id}:${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''} ${Math.round(r.left - sr.left)}..${Math.round(r.right - sr.left)}/${Math.round(sr.width)} "${(el.textContent || '').trim().slice(0, 20)}"`);
        });
        const rects = [];
        const tw = document.createTreeWalker(st, NodeFilter.SHOW_TEXT);
        for (let n = tw.nextNode(); n; n = tw.nextNode()) {
          if (!n.textContent.trim() || !n.parentElement || n.parentElement.closest('svg') || !shown(n.parentElement)) continue;
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const q of rg.getClientRects()) if (q.width > 1 && q.height > 1) rects.push({ n, q, t: n.textContent.trim().slice(0, 16) });
        }
        let cnt = 0;
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i].q, b = rects[j].q;
          // 같은 노드가 같은 자리에 두 번 보고되는 경우(말줄임 등)는 한 번만 센다
          if (rects[i].n === rects[j].n && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.right - b.right) < 0.5 && Math.abs(a.bottom - b.bottom) < 0.5) continue;
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          // 글자 상자가 줄 높이보다 큰 정상 디자인(line-height:1 제목 등 약 16%)은 통과, 줄이 포개진 경우(line-height:0 약 100%)만 실패
          const ratio = oy / Math.min(a.height, b.height);
          if (ox > 2 && ratio > OVERLAP_RATIO) { cnt++; if (cnt <= 3) overlap.push(`${id}: "${rects[i].t}" × "${rects[j].t}" ${Math.round(oy)}px(${Math.round(ratio * 100)}%)`); }
        }
        if (cnt > 3) overlap.push(`${id}: …총 ${cnt}쌍`); // 출력은 stage당 3쌍 + 총계
        st.querySelectorAll('svg').forEach((svg) => {
          const vb = svg.viewBox.baseVal;
          if (!vb || !vb.width) return;
          svg.querySelectorAll('text').forEach((t) => {
            const b = t.getBBox();
            if (b.x < vb.x - 0.5 || b.y < vb.y - 0.5 || b.x + b.width > vb.x + vb.width + 0.5 || b.y + b.height > vb.y + vb.height + 0.5) overflow.push('svg:' + t.textContent.slice(0, 30));
          });
        });
      });
      const cap = (a) => (a.length > 20 ? a.slice(0, 20).concat(`…총 ${a.length}개`) : a); // 출력 길이 제한
      return { btns, areas, missingArea: btns.filter((b) => !areas.includes(b)), orphanArea: areas.filter((a) => !btns.includes(a)), overflow: cap(overflow), clipped: cap(clipped), overlap: cap(overlap) };
    });
    const fails = [];
    for (const id of meta.btns) {
      await page.click(`.fp-btn[data-target="${id}"]`);
      await page.waitForTimeout(80);
      const s = await state(page, id);
      if (!(s.active === 1 && s.id === id && s.pressed === 'true' && s.stageOn && s.opacity === '1' && s.inside && s.visible)) fails.push({ id, step: 'click', s });
      await page.keyboard.press('Escape');
      const e = await state(page, id);
      if (!(e.active === 0 && e.pressed === 'false')) fails.push({ id, step: 'esc', e });
    }
    if (meta.btns.length) {
      const id = meta.btns[0];
      await page.click(`.fp-btn[data-target="${id}"]`);
      await page.click(`.fp-btn[data-target="${id}"]`);
      const t = await state(page, id);
      if (t.active !== 0) fails.push({ id, step: 'toggle', t });
      await page.focus(`.fp-btn[data-target="${id}"]`);
      await page.keyboard.press('Enter');
      const k = await state(page, id);
      if (k.active !== 1) fails.push({ id, step: 'keyboard-enter', k });
      if (vp.name === 'mobile') await page.screenshot({ path: shot });
      await page.keyboard.press('Escape');
    }
    results.push({ viewport: vp.name, buttons: meta.btns.length, areas: meta.areas.length, missingArea: meta.missingArea, orphanArea: meta.orphanArea, textOverflow: meta.overflow, clipped: meta.clipped, textOverlap: meta.overlap, consoleErrors: errors, fails });
    await page.close();
  }
  await browser.close();
  const ok = results.every((r) => !r.missingArea.length && !r.orphanArea.length && !r.textOverflow.length && !r.clipped.length && !r.textOverlap.length && !r.consoleErrors.length && !r.fails.length);
  console.log(JSON.stringify({ ok, screenshot: results.some((r) => r.buttons) ? shot : null, results }, null, 2));
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
