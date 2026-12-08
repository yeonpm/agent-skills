#!/usr/bin/env node
// htmlfy 제목 복사 부품 시험(OPS-AGENCY-HTMLFY_SKILL-0001).
// 사용: node htmlfy/tests/test-title-copy.cjs [문서.html]   (기본: htmlfy/examples/example-report.html, playwright 필요)
// 확인: 부품 존재·접근성 라벨, 커서 옆 '복사' 표시(마우스·버튼 위·드래그·스크롤·키보드·터치, OPS-AGENCY-HTMLFY_SKILL-0006), 버튼이 제목 마지막 글자 바로 옆(원래·긴 제목 × 1280·390 × 마우스·터치, OPS-AGENCY-HTMLFY_SKILL-0005), 아이콘 버튼 상태(기본 흐림·마우스 올림·Tab focus-visible·터치 항상 또렷·성공 체크·복귀·실패 시 체크 없음, OPS-AGENCY-HTMLFY_SKILL-0003), 포커스만으로 복사 안 됨, 버튼 클릭·Enter·Space 복사, 제목 한 번 누르기 복사,
//       드래그·두 번 누르기로 글자 선택 시 복사 안 됨, execCommand 폴백, file://에서 주소 줄 없음,
//       1280·390 × 라이트·다크 가로 넘침 0·버튼 화면 안·버튼/토스트 대비 AA 4.5 이상.
'use strict';
const fs = require('fs');
const path = require('path');
const env = require('../scripts/lib/skills-env.cjs');

const file = path.resolve(process.argv[2] || path.join(__dirname, '..', 'examples', 'example-report.html'));
if (!fs.existsSync(file)) { console.error('파일 없음: ' + file); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function lum(rgb) {
  const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

(async () => {
  const { server, url } = await env.serveFile(file);
  const browser = await env.launchBrowser({ skill: 'htmlfy' });
  const origin = new URL(url).origin;
  const results = [];
  const add = (step, ok, extra = {}) => results.push({ step, ok: !!ok, ...extra });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(url);
    const info = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      const btn = document.querySelector('[data-hf-tc-btn]');
      return {
        title: (h1.textContent || '').replace(/\s+/g, ' ').trim(),
        btn: !!btn, label: btn && btn.getAttribute('aria-label'),
        // 버튼은 제목 안, 마지막 단어와 같은 nowrap 묶음(.hf-tc-tail) 안에 있다(OPS-AGENCY-HTMLFY_SKILL-0005)
        inTail: !!btn && h1.contains(btn) && !!btn.parentNode.classList && btn.parentNode.classList.contains('hf-tc-tail'),
        h1Name: h1.getAttribute('aria-label') || '',
        path: (document.querySelector('meta[name="htmlfy-path"]') || {}).content || '',
        repo: (document.querySelector('meta[name="htmlfy-repo"]') || {}).content || '',
      };
    });
    add('부품 있음·접근성 라벨·제목 끝 묶음 안', info.btn && info.label && info.inTail, { label: info.label });
    add('제목 이름에 버튼 라벨이 섞이지 않음', info.h1Name === info.title, { h1Name: info.h1Name });
    const expected = [info.title, '문서: ' + (info.repo ? info.repo + ' ' : '') + info.path, '주소: ' + url.split('#')[0]].join('\n');
    const mark = async () => page.evaluate(() => navigator.clipboard.writeText('SENTINEL'));
    const clip = async () => page.evaluate(() => navigator.clipboard.readText());

    await mark(); await page.focus('[data-hf-tc-btn]'); await sleep(400);
    add('포커스만으로는 복사 안 됨', (await clip()) === 'SENTINEL');
    await page.keyboard.press('Enter'); await sleep(200);
    const c1 = await clip();
    add('버튼 Enter → 복사', c1 === expected, { copied: c1 });
    await mark(); await page.keyboard.press('Space'); await sleep(200);
    add('버튼 Space → 복사', (await clip()) === expected);
    await mark(); await page.click('[data-hf-tc-btn]'); await sleep(200);
    add('버튼 클릭 → 복사', (await clip()) === expected);
    const toast = await page.evaluate(() => { const t = document.querySelector('.hf-tc-toast'); return { show: t.classList.contains('show'), text: t.textContent, role: t.getAttribute('role') }; });
    add('성공 토스트', toast.show && toast.role === 'status', { toast: toast.text });

    await page.evaluate(() => window.getSelection().removeAllRanges());
    await mark(); await page.click('h1', { position: { x: 20, y: 10 } }); await sleep(500);
    add('제목 한 번 누르기 → 복사', (await clip()) === expected);

    // 드래그로 제목 글자 고르기
    await page.evaluate(() => window.getSelection().removeAllRanges());
    await mark();
    const box = await page.locator('h1').boundingBox();
    await page.mouse.move(box.x + 4, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + Math.min(160, box.width - 4), box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await sleep(500);
    const sel1 = await page.evaluate(() => window.getSelection().toString());
    add('드래그 선택 → 복사 안 됨·글자 선택 유지', (await clip()) === 'SENTINEL' && sel1.length > 0, { selected: sel1 });

    // 두 번 누르기(단어 선택)
    await page.evaluate(() => window.getSelection().removeAllRanges());
    await mark(); await page.dblclick('h1', { position: { x: 40, y: 10 } }); await sleep(500);
    const sel2 = await page.evaluate(() => window.getSelection().toString());
    add('두 번 누르기(단어 선택) → 복사 안 됨', (await clip()) === 'SENTINEL' && sel2.length > 0, { selected: sel2 });

    // execCommand 폴백
    await page.evaluate(() => { window.getSelection().removeAllRanges(); Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); });
    await page.click('[data-hf-tc-btn]'); await sleep(200);
    const fb = await page.evaluate(() => document.documentElement.getAttribute('data-hf-tc-state'));
    add('navigator.clipboard 없음 → execCommand 폴백', fb === 'ok');
    add('페이지 오류 0', errors.length === 0, { errors });
    await ctx.close();

    // file://: 주소 줄 없음
    const ctxF = await browser.newContext();
    const pf = await ctxF.newPage();
    await pf.goto('file://' + file);
    const tf = await pf.evaluate(() => window.__htmlfyTitleCopy.text());
    add('file://에서는 주소 줄 없음', !/\n주소: /.test(tf) && tf.startsWith(info.title), { text: tf });
    await ctxF.close();

    // 아이콘 버튼 상태(OPS-AGENCY-HTMLFY_SKILL-0003, 시안 09 '올리면 나타나는 아이콘')
    const st = (p) => p.evaluate(() => {
      const b = document.querySelector('[data-hf-tc-btn]');
      const cs = getComputedStyle(b);
      return {
        opacity: +cs.opacity, display: cs.display, visibility: cs.visibility, tab: b.tabIndex,
        svg: !!b.querySelector('svg[aria-hidden="true"]'), text: (b.textContent || '').trim(), label: b.getAttribute('aria-label'),
        icon: b.getAttribute('data-icon'), state: b.getAttribute('data-state'), focusVisible: b.matches(':focus-visible'),
        fg: cs.color, bg: cs.backgroundColor, w: b.offsetWidth, h: b.offsetHeight,
      };
    });
    for (const scheme of ['light', 'dark']) {
      const cI = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: scheme });
      await cI.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
      const pI = await cI.newPage();
      await pI.goto(url); await pI.mouse.move(1, 899); await sleep(250);
      const s0 = await st(pI);
      add(`${scheme} 기본: 흐린 아이콘·글자 없음·접근성 라벨 유지·탭 순서·화면 읽기 접근`, s0.opacity < 0.5 && s0.display !== 'none' && s0.visibility === 'visible' && s0.tab >= 0 && s0.svg && s0.text === '' && s0.label === '문서 제목과 파일 경로 복사' && s0.icon === 'copy', s0);
      const ax = await pI.locator('[data-hf-tc-btn]').ariaSnapshot().catch(() => '');
      add(`${scheme} 기본: 접근성 트리에 버튼 이름 있음`, /button "문서 제목과 파일 경로 복사"/.test(ax), { aria: ax });
      await pI.hover('h1', { position: { x: 10, y: 10 } }); await sleep(250);
      const s1 = await st(pI);
      add(`${scheme} 제목에 마우스 올림 → 아이콘 또렷·대비 AA`, s1.opacity === 1 && ratio(s1.fg, s1.bg) >= 4.5, { opacity: s1.opacity, contrast: +ratio(s1.fg, s1.bg).toFixed(2) });
      await pI.mouse.move(1, 899); await sleep(250);
      // 키보드 Tab으로 버튼까지 이동 → :focus-visible
      await pI.evaluate(() => { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });
      let reached = false;
      for (let i = 0; i < 40 && !reached; i++) { await pI.keyboard.press('Tab'); reached = await pI.evaluate(() => !!document.activeElement && document.activeElement.hasAttribute('data-hf-tc-btn')); }
      await sleep(250);
      const s2 = await st(pI);
      add(`${scheme} 키보드 Tab 포커스 → focus-visible·아이콘 또렷`, reached && s2.focusVisible && s2.opacity === 1, { reached, focusVisible: s2.focusVisible, opacity: s2.opacity });
      await pI.keyboard.press('Enter'); await sleep(200);
      const s3 = await st(pI);
      add(`${scheme} 복사 성공 → 체크 아이콘·또렷·대비 AA`, s3.icon === 'ok' && s3.state === 'ok' && s3.opacity === 1 && s3.svg && ratio(s3.fg, s3.bg) >= 4.5, { icon: s3.icon, contrast: +ratio(s3.fg, s3.bg).toFixed(2) });
      await pI.evaluate(() => document.activeElement.blur()); await sleep(2000);
      const s4 = await st(pI);
      add(`${scheme} 1.8초 뒤 복사 아이콘으로 돌아옴`, s4.icon === 'copy' && !s4.state && s4.opacity < 0.5, { icon: s4.icon, opacity: s4.opacity });
      // 실패하면 체크로 바뀌지 않음
      await pI.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); document.execCommand = () => false; });
      await pI.click('[data-hf-tc-btn]'); await sleep(200);
      const s5 = await st(pI);
      add(`${scheme} 복사 실패 → 체크 안 됨(오류 토스트만)`, s5.icon === 'copy' && !s5.state, { icon: s5.icon });
      await cI.close();
    }
    // 커서 옆 '복사' 표시(OPS-AGENCY-HTMLFY_SKILL-0006, 사용자 2026-12-07 "문서제목에 마우스 올리면 마우스 옆에 + 표시가 나와. 보사 표시 나오게 해줘."):
    // '+'(cursor:copy) 대신 pointer, 제목 위 마우스 → 커서 오른쪽 아래 '복사' 표시, 버튼 위·밖·누르는 중·스크롤 → 숨김,
    // 키보드 focus-visible → 버튼 옆 표시(버튼과 겹치지 않음), 터치 → 표시 없음, 1280·390 × 라이트·다크 화면 안·넘침 0·대비 AA·진한 그림자 없음.
    const hs = (p) => p.evaluate(() => {
      const t = document.querySelector('.hf-tc-hint'); const cs = getComputedStyle(t); const r = t.getBoundingClientRect();
      const b = document.querySelector('[data-hf-tc-btn]').getBoundingClientRect();
      return { shown: cs.visibility === 'visible' && +cs.opacity > 0.5, text: t.textContent, hidden: t.getAttribute('aria-hidden'), via: t.getAttribute('data-via'),
        x: r.left, y: r.top, r: r.right, b: r.bottom, vw: document.documentElement.clientWidth, vh: innerHeight, fg: cs.color, bg: cs.backgroundColor, shadow: cs.boxShadow,
        btnOverlap: Math.max(0, Math.min(b.right, r.right) - Math.max(b.left, r.left)) * Math.max(0, Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top)),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        cursor: [getComputedStyle(document.querySelector('[data-hf-tc="on"]')).cursor, getComputedStyle(document.querySelector('[data-hf-tc-btn]')).cursor] };
    });
    for (const width of [1280, 390]) for (const scheme of ['light', 'dark']) {
      const cH = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme });
      await cH.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
      const pH = await cH.newPage();
      await pH.goto(url); await pH.mouse.move(1, 843); await sleep(150);
      const h0 = await hs(pH);
      add(`표시 ${width} ${scheme}: 처음엔 숨김·'+' 커서 아님`, !h0.shown && !h0.cursor.includes('copy'), { cursor: h0.cursor });
      const hb = await pH.locator('[data-hf-tc="on"]').boundingBox();
      // 고정 지점이 복사 버튼 위에 떨어지면(제목이 짧거나 접힌 문서) 표시는 숨김이 맞으므로, 버튼 밖 제목 위 가장 가까운 지점으로 옮긴다
      const onBtnAt = ([x, y]) => pH.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return !e || !e.closest('[data-hf-tc="on"]') || !!e.closest('[data-hf-tc-btn]'); }, [x, y]);
      const pts = [];
      for (const base of [[hb.x + 12, hb.y + 12], [hb.x + hb.width - 60, hb.y + 12]]) {
        let pt = base;
        for (const dx of [0, -24, -48, 24, 48, -72, 72]) { const c = [Math.min(Math.max(base[0] + dx, hb.x + 2), hb.x + hb.width - 2), base[1]]; if (!(await onBtnAt(c))) { pt = c; break; } }
        pts.push(pt);
      }
      for (const [x, y] of pts) {
        await pH.mouse.move(x, y); await pH.mouse.move(x + 2, y + 1); await sleep(150);
        const h1s = await hs(pH);
        const near = ((h1s.y >= y && h1s.y - y <= 30) || (h1s.b <= y && y - h1s.b <= 30) || (h1s.y <= y && h1s.b >= y)) && Math.min(Math.abs(h1s.x - x), Math.abs(h1s.r - x)) <= 40;
        add(`표시 ${width} ${scheme}: 제목 위 마우스(${Math.round(x)}) → 커서 옆 '복사'·버튼과 겹침 0·화면 안·넘침 0·대비 AA·진한 그림자 없음`,
          h1s.shown && h1s.text === '복사' && h1s.hidden === 'true' && near && h1s.btnOverlap === 0 && h1s.x >= 0 && h1s.r <= h1s.vw && h1s.overflow <= 0 && ratio(h1s.fg, h1s.bg) >= 4.5 && /none|rgba\(0, 0, 0, 0\.0[0-6]\)/.test(h1s.shadow),
          { at: [Math.round(h1s.x), Math.round(h1s.y)], cursor: [Math.round(x), Math.round(y)], contrast: +ratio(h1s.fg, h1s.bg).toFixed(2), shadow: h1s.shadow });
      }
      // 클린트 QA 비차단 1(2026-12-07): 커서가 버튼 바로 왼쪽 위(왼쪽 3px·위 3px)에 있어도 표시가 버튼을 덮지 않음
      const bb = await pH.locator('[data-hf-tc-btn]').boundingBox();
      await pH.mouse.move(bb.x - 3, bb.y - 3); await pH.mouse.move(bb.x - 3, bb.y - 2); await sleep(150);
      const hn = await hs(pH);
      const onTitle = await pH.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return !!e && !!e.closest('[data-hf-tc="on"]') && !e.closest('[data-hf-tc-btn]'); }, [bb.x - 3, bb.y - 2]);
      add(`표시 ${width} ${scheme}: 버튼 바로 왼쪽 위 커서 → 표시가 버튼과 겹침 0·화면 안`, !onTitle ? !hn.shown || hn.btnOverlap === 0 : hn.shown && hn.btnOverlap === 0 && hn.x >= 0 && hn.y >= 0 && hn.r <= hn.vw && hn.b <= hn.vh, { onTitle, at: [Math.round(hn.x), Math.round(hn.y)], btnOverlap: hn.btnOverlap });
      await pH.hover('[data-hf-tc-btn]'); await sleep(150);
      add(`표시 ${width} ${scheme}: 복사 버튼 위 → 숨김(버튼과 헷갈리지 않게)`, !(await hs(pH)).shown);
      await pH.mouse.move(hb.x + 12, hb.y + 12); await sleep(100); await pH.mouse.down(); await pH.mouse.move(hb.x + 40, hb.y + 14, { steps: 4 }); await sleep(100);
      add(`표시 ${width} ${scheme}: 누르는 중(드래그) → 숨김`, !(await hs(pH)).shown);
      await pH.mouse.up(); await pH.mouse.move(1, 843); await sleep(150);
      await pH.evaluate(() => window.getSelection().removeAllRanges());
      add(`표시 ${width} ${scheme}: 제목 밖으로 나가면 숨김`, !(await hs(pH)).shown);
      await pH.mouse.move(hb.x + 12, hb.y + 12); await pH.mouse.move(hb.x + 14, hb.y + 13); await sleep(100);
      await pH.evaluate(() => window.dispatchEvent(new Event('scroll'))); await sleep(100);
      add(`표시 ${width} ${scheme}: 스크롤 → 숨김`, !(await hs(pH)).shown);
      await pH.mouse.move(1, 843);
      await pH.evaluate(() => { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });
      let reached = false;
      for (let i = 0; i < 40 && !reached; i++) { await pH.keyboard.press('Tab'); reached = await pH.evaluate(() => !!document.activeElement && document.activeElement.hasAttribute('data-hf-tc-btn')); }
      await sleep(150);
      const hf = await hs(pH);
      add(`표시 ${width} ${scheme}: 키보드 포커스 → 버튼 옆 '복사'·버튼과 겹침 0·화면 안`, reached && hf.shown && hf.via === 'focus' && hf.btnOverlap === 0 && hf.x >= 0 && hf.r <= hf.vw && hf.overflow <= 0, { reached, via: hf.via, btnOverlap: hf.btnOverlap });
      await pH.keyboard.press('Tab'); await sleep(150);
      add(`표시 ${width} ${scheme}: 포커스가 떠나면 숨김`, !(await hs(pH)).shown);
      await cH.close();
    }
    // 클린트 2차 QA 비차단(2026-12-07): 제목 전체를 4px 간격으로 훑어도 표시가 버튼과 겹치는 지점 0, 화면 밖 0(좁은 화면 왼쪽 위 구석 포함)
    for (const width of [390, 1280]) {
      const cS = await browser.newContext({ viewport: { width, height: 800 } });
      const pS = await cS.newPage();
      await pS.goto(url); await sleep(150);
      const sb = await pS.locator('[data-hf-tc="on"]').boundingBox();
      let shown = 0, overlap = 0, outside = 0; const bad = [];
      for (let yy = sb.y + 1; yy < sb.y + sb.height - 1; yy += 4) for (let xx = sb.x + 1; xx < Math.min(width - 1, sb.x + sb.width - 1); xx += 4) {
        await pS.mouse.move(xx, yy);
        const q = await hs(pS);
        if (!q.shown) continue;
        shown++;
        if (q.btnOverlap > 0) { overlap++; if (bad.length < 3) bad.push({ cur: [Math.round(xx), Math.round(yy)], at: [Math.round(q.x), Math.round(q.y)] }); }
        if (q.x < 0 || q.y < 0 || q.r > q.vw || q.b > q.vh) outside++;
      }
      add(`표시 ${width} 제목 전체 4px 훑기 → 버튼과 겹침 0·화면 밖 0`, shown > 50 && overlap === 0 && outside === 0, { shown, overlap, outside, bad });
      await cS.close();
    }
    // 고정 제목 바(OPS-AGENCY-HTMLFY_SKILL-0007, 사용자 2026-12-08 "문서 상단 제목이 스크롤해도 위에계속 있게 해줘. 공간 넘 차지하지는 않게. 한줄정도 높이로"):
    // 맨 위에서는 숨김 → 제목이 지나가면 한 줄 높이 바(제목 글자·title 속성·복사 버튼) → 버튼·제목 누르기 복사, 토스트는 바 아래,
    // '복사' 표시는 바 버튼·토스트와 겹침 0, 앵커 이동 시 바에 가려지지 않음, 하단 패널·포인트 강조와 겹침 0, 가로 넘침 0, 진한 그림자 없음.
    const bs = (p) => p.evaluate(() => {
      const bar = document.querySelector('[data-hf-tc-bar]'), t = bar.querySelector('.hf-tc-bar-title'), bb = bar.querySelector('[data-hf-tc-bar-btn]');
      const cs = getComputedStyle(bar), r = bar.getBoundingClientRect(), tr = t.getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(t); const lines = new Set([...range.getClientRects()].map((q) => Math.round(q.top))).size;
      const h1 = document.querySelector('[data-hf-tc="on"]');
      return { shown: cs.visibility === 'visible' && +cs.opacity > 0.5, top: r.top, h: r.height, b: r.bottom, w: r.width, lines, titleH: tr.height,
        text: t.textContent, title: t.title, h1Text: (h1.textContent || '').replace(/\s+/g, ' ').trim(), aria: t.getAttribute('aria-hidden'),
        btnLabel: bb.getAttribute('aria-label'), tab: bb.tabIndex, shadow: cs.boxShadow, border: cs.borderBottomWidth, bg: cs.backgroundColor, fg: cs.color,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, barOver: bar.scrollWidth - bar.clientWidth };
    });
    const hit = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    for (const width of [1280, 390]) for (const scheme of ['light', 'dark']) {
      const cB = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: scheme });
      await cB.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
      const pB = await cB.newPage();
      await pB.goto(url); await sleep(200);
      const b0 = await bs(pB);
      add(`바 ${width} ${scheme}: 맨 위에서는 숨김`, !b0.shown, { shown: b0.shown });
      const sc = await pB.evaluate(() => { document.body.style.paddingBottom = (innerHeight * 3) + 'px'; const h = document.querySelector('[data-hf-tc="on"]'); window.scrollTo(0, h.getBoundingClientRect().bottom + scrollY + 120); return Math.round(scrollY); });
      await pB.mouse.move(width / 2, 400); await sleep(250);
      const b1 = await bs(pB);
      add(`바 ${width} ${scheme}: 스크롤하면 맨 위 한 줄 바(높이 ≤48, 제목 1줄, 문구·title=제목, 글자 aria-hidden, 버튼 이름 같음)`,
        b1.shown && Math.abs(b1.top) < 1 && b1.h <= 48 && b1.lines === 1 && b1.text === b1.h1Text && b1.title === b1.h1Text && b1.aria === 'true' && b1.btnLabel === '문서 제목과 파일 경로 복사' && b1.tab >= 0,
        { scrollY: sc, h: b1.h, lines: b1.lines, text: b1.text.slice(0, 40), titleAttr: b1.title === b1.h1Text });
      add(`바 ${width} ${scheme}: 가로 넘침 0·진한 그림자 없음·아래 1px 선·글자 대비 AA`, b1.overflow <= 0 && b1.barOver <= 0 && /none|rgba\(0, 0, 0, 0\.0[0-6]\)/.test(b1.shadow) && b1.border === '1px' && ratio(b1.fg, b1.bg) >= 4.5,
        { overflow: b1.overflow, barOver: b1.barOver, shadow: b1.shadow, contrast: +ratio(b1.fg, b1.bg).toFixed(2) });
      // 긴 제목: 한 줄 말줄임, 넘침 0
      const lg = await pB.evaluate(() => { const t = document.querySelector('.hf-tc-bar-title'); const old = t.textContent; t.textContent = old + ' '.concat('아주 긴 제목 '.repeat(30)); const bar = t.parentNode; const r = { ell: t.scrollWidth > t.clientWidth, lines: new Set([...(() => { const g = document.createRange(); g.selectNodeContents(t); return g.getClientRects(); })()].map((q) => Math.round(q.top))).size, h: bar.getBoundingClientRect().height, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, barOver: bar.scrollWidth - bar.clientWidth, btnIn: bar.querySelector('[data-hf-tc-bar-btn]').getBoundingClientRect().right <= document.documentElement.clientWidth }; t.textContent = old; return r; });
      add(`바 ${width} ${scheme}: 긴 제목은 한 줄 말줄임·버튼 화면 안·넘침 0`, lg.ell && lg.lines === 1 && lg.h <= 48 && lg.over <= 0 && lg.barOver <= 0 && lg.btnIn, lg);
      // 바 복사 버튼 → 클립보드 = 제목 복사 내용, 체크 아이콘, 토스트는 바 아래·바와 겹침 0
      const expectedB = await pB.evaluate(() => window.__htmlfyTitleCopy.text());
      await pB.evaluate(() => navigator.clipboard.writeText('-'));
      await pB.click('[data-hf-tc-bar-btn]'); await sleep(250);
      const cb = await pB.evaluate(async () => { const bar = document.querySelector('[data-hf-tc-bar]').getBoundingClientRect(); const t = document.querySelector('.hf-tc-toast'); const tr = t.getBoundingClientRect(); return { clip: await navigator.clipboard.readText(), icon: document.querySelector('[data-hf-tc-bar-btn]').getAttribute('data-icon'), toastShown: t.classList.contains('show'), toastTop: tr.top, barBottom: bar.bottom, ov: Math.max(0, Math.min(bar.right, tr.right) - Math.max(bar.left, tr.left)) * Math.max(0, Math.min(bar.bottom, tr.bottom) - Math.max(bar.top, tr.top)), toastIn: tr.left >= 0 && tr.right <= document.documentElement.clientWidth }; });
      add(`바 ${width} ${scheme}: 바 복사 버튼 → 복사·체크 아이콘·토스트는 바 아래(겹침 0)`, cb.clip === expectedB && cb.icon === 'ok' && cb.toastShown && cb.toastTop >= cb.barBottom && cb.ov === 0 && cb.toastIn, { icon: cb.icon, toastTop: Math.round(cb.toastTop), barBottom: Math.round(cb.barBottom), ov: cb.ov });
      await sleep(2000);
      // 바 제목 한 번 누르기 → 복사
      await pB.evaluate(() => navigator.clipboard.writeText('-'));
      const tb = await pB.locator('.hf-tc-bar-title').boundingBox();
      await pB.mouse.click(tb.x + 10, tb.y + tb.height / 2); await sleep(500);
      add(`바 ${width} ${scheme}: 바 제목 누르기 → 복사`, (await pB.evaluate(() => navigator.clipboard.readText())) === expectedB);
      await sleep(2000); await pB.mouse.move(width / 2, 400); await sleep(100);
      // 바 제목 위 마우스 → '복사' 표시, 바 버튼·토스트와 겹침 0, 화면 안(4px 훑기, 토스트 있는 상태 포함)
      let shown = 0, ov = 0, out = 0, n = 0, below = 0;
      for (const withToast of [false, true]) for (let x = tb.x + 2; x < tb.x + tb.width - 2; x += 4) for (let y = tb.y + 2; y < tb.y + tb.height - 2; y += 4) {
        if (withToast && n++ % 25 === 0) await pB.evaluate(() => document.querySelector('[data-hf-tc-bar-btn]').click());
        await pB.mouse.move(x, y);
        const q = await pB.evaluate(() => { const h = document.querySelector('.hf-tc-hint'); const cs = getComputedStyle(h); if (!(cs.visibility === 'visible' && +cs.opacity > 0.5)) return null; const a = h.getBoundingClientRect(); const obs = [document.querySelector('[data-hf-tc-bar-btn]')]; for (const e of document.querySelectorAll('.hf-tc-toast, #toast, #mp-toast')) { const es = getComputedStyle(e); if (es.visibility === 'visible' && +es.opacity > 0.05) obs.push(e); } let o = 0; for (const e of obs) { const r = e.getBoundingClientRect(); o += Math.max(0, Math.min(a.right, r.right) - Math.max(a.left, r.left)) * Math.max(0, Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top)); } return { o, out: a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight, text: h.textContent, inBar: a.bottom <= document.querySelector('[data-hf-tc-bar]').getBoundingClientRect().bottom + 0.5 }; });
        if (!q) continue; shown++; if (q.o > 0) ov++; if (q.out) out++; if (!q.inBar) below++;
      }
      add(`바 ${width} ${scheme}: 바 제목 위 '복사' 표시(토스트 있을 때 포함) → 바 버튼·토스트와 겹침 0·화면 안`, shown > 10 && ov === 0 && out === 0, { shown, ov, out });
      // 클린트 QA N1: 바 위 표시는 바 안 같은 높이에 떠서 바 아래 본문을 덮지 않는다
      add(`바 ${width} ${scheme}: 바 제목 위 '복사' 표시가 바 안에 있음(본문 덮지 않음)`, shown > 10 && below === 0, { shown, below });
      await pB.hover('[data-hf-tc-bar-btn]'); await sleep(120);
      add(`바 ${width} ${scheme}: 바 복사 버튼 위 → 표시 숨김`, !(await hs(pB)).shown);
      // 앵커 이동: 본문 중간 요소(id)로 이동해도 바에 가려지지 않음
      const an = await pB.evaluate(async () => {
        let el = [...document.querySelectorAll('main [id], body [id]')].find((e) => !e.closest('[data-hf-tc-bar]') && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().top + scrollY > innerHeight * 1.2 && getComputedStyle(e).position !== 'fixed');
        if (!el) { el = document.createElement('div'); el.id = 'hf-tc-anchor-test'; el.textContent = '앵커 시험'; const kids = document.body.children; document.body.insertBefore(el, kids[Math.floor(kids.length / 2)] || null); }
        window.scrollTo(0, 0); await new Promise((r) => setTimeout(r, 80));
        location.hash = '#' + el.id; await new Promise((r) => setTimeout(r, 250));
        const bar = document.querySelector('[data-hf-tc-bar]'); const bcs = getComputedStyle(bar);
        return { id: el.id, top: el.getBoundingClientRect().top, barShown: bcs.visibility === 'visible', barBottom: bar.getBoundingClientRect().bottom };
      });
      add(`바 ${width} ${scheme}: 앵커(#${an.id}) 이동 → 내용이 바 아래에 보임(scroll-padding)`, !an.barShown || an.top >= an.barBottom - 0.5, an);
      // 클린트 QA B1(WCAG 2.4.11): Tab으로 앞으로, Shift+Tab으로 뒤로 이동할 때 초점 요소가 바 밑에 완전히 가려지지 않음
      await pB.evaluate(() => { window.scrollTo(0, 0); document.activeElement && document.activeElement.blur && document.activeElement.blur(); }); await sleep(150);
      const fo = { fwd: 0, back: 0, steps: 0, full: [], partial: 0 };
      const probe = () => pB.evaluate(() => {
        const a = document.activeElement; if (!a || a === document.body) return null;
        const bar = document.querySelector('[data-hf-tc-bar]'); if (getComputedStyle(bar).visibility !== 'visible' || bar.contains(a)) return { cov: 0 };
        const r = a.getBoundingClientRect(), b = bar.getBoundingClientRect(); if (r.width === 0 && r.height === 0) return { cov: 0 };
        const ix = Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)), iy = Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top));
        return { cov: ix * iy / Math.max(1, r.width * r.height), tag: a.tagName + (a.id ? '#' + a.id : '') };
      });
      const LIM = 70;
      for (const dir of ['Tab', 'Shift+Tab']) for (let k = 0; k < LIM; k++) {
        await pB.keyboard.press(dir); await sleep(30); const q = await probe(); fo.steps++;
        if (!q) continue; if (q.cov >= 0.999) { fo[dir === 'Tab' ? 'fwd' : 'back']++; if (fo.full.length < 3) fo.full.push(dir + ' ' + q.tag); } else if (q.cov > 0) fo.partial++;
      }
      add(`바 ${width} ${scheme}: Tab·Shift+Tab 초점 이동 → 초점 요소가 바 밑에 완전히 가려지지 않음(scroll-padding)`, fo.fwd === 0 && fo.back === 0, fo);
      // 하단 패널·하단 토스트·포인트 강조와 겹침 0
      const pn = await pB.evaluate(async () => {
        const bar = document.querySelector('[data-hf-tc-bar]').getBoundingClientRect(); const out = {};
        for (const sel of ['#panel', '#mp-panel', '#toast', '#mp-toast']) { const e = document.querySelector(sel); if (e) { const r = e.getBoundingClientRect(); out[sel] = Math.max(0, Math.min(bar.right, r.right) - Math.max(bar.left, r.left)) * Math.max(0, Math.min(bar.bottom, r.bottom) - Math.max(bar.top, r.top)); } }
        const fb = document.querySelector('.fp-btn');
        if (fb) { fb.click(); await new Promise((r) => setTimeout(r, 900)); const a = document.querySelector('.fp-area.on, .fp-area.is-on, .fp-area[data-on], .fp-area.active') || document.getElementById(fb.getAttribute('data-target')) || document.querySelector('[data-focus="' + fb.getAttribute('data-target') + '"]'); if (a) { const r = a.getBoundingClientRect(); const b2 = document.querySelector('[data-hf-tc-bar]'); const br = b2.getBoundingClientRect(); const vis = getComputedStyle(b2).visibility === 'visible'; out.focusArea = vis ? Math.max(0, Math.min(br.right, r.right) - Math.max(br.left, r.left)) * Math.max(0, Math.min(br.bottom, r.bottom) - Math.max(br.top, r.top)) : 0; } fb.click(); }
        return out;
      });
      add(`바 ${width} ${scheme}: 하단 패널·하단 토스트·포인트 강조 영역과 겹침 0`, Object.values(pn).every((v) => v === 0), pn);
      // 맨 위로 돌아가면 숨김
      await pB.evaluate(() => window.scrollTo(0, 0)); await sleep(250);
      add(`바 ${width} ${scheme}: 맨 위로 돌아가면 숨김`, !(await bs(pB)).shown);
      await cB.close();
    }
    // 터치 기기: 바 높이 44px 이하 한 줄, 버튼 누르기 영역 36px 이상, 넘침 0
    {
      const cT = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const pT = await cT.newPage(); await pT.goto(url); await sleep(200);
      await pT.evaluate(() => { document.body.style.paddingBottom = (innerHeight * 3) + 'px'; const h = document.querySelector('[data-hf-tc="on"]'); window.scrollTo(0, h.getBoundingClientRect().bottom + scrollY + 120); });
      await sleep(250);
      const bt = await bs(pT); const bbr = await pT.locator('[data-hf-tc-bar-btn]').boundingBox();
      add('바 터치 390: 높이 ≤48 한 줄·버튼 36px 이상·넘침 0', bt.shown && bt.h <= 48 && bt.lines === 1 && bbr.width >= 36 && bbr.height >= 36 && bt.overflow <= 0, { h: bt.h, btn: [bbr.width, bbr.height] });
      await cT.close();
    }
    // 클린트 3차 QA 비차단 N1·N2(2026-12-08): 스크롤 상태(제목이 화면 위 6px)와 토스트가 떠 있는 상태에서도 4px 훑기 겹침 0
    // 피할 대상: 복사 버튼, 보이는 토스트(.hf-tc-toast·#toast·#mp-toast). 피할 자리가 없으면 표시를 숨기는 것이 정상.
    const sweep = async (pg, w, opts = {}) => {
      const r0 = await pg.locator('[data-hf-tc="on"]').boundingBox();
      let shown = 0, overlap = 0, outside = 0, toastSeen = 0, n = 0; const bad = [];
      const y0 = Math.max(r0.y + 1, 1), y1 = Math.min(r0.y + r0.height - 1, 799);
      for (let yy = y0; yy < y1; yy += 4) for (let xx = r0.x + 1; xx < Math.min(w - 1, r0.x + r0.width - 1); xx += 4) {
        if (opts.toast && n++ % 25 === 0) await pg.evaluate(() => { const b = document.querySelector('[data-hf-tc-btn]'); b.click(); });
        await pg.mouse.move(xx, yy);
        const q = await pg.evaluate(() => {
          const t = document.querySelector('.hf-tc-hint'); const cs = getComputedStyle(t);
          if (!(cs.visibility === 'visible' && +cs.opacity > 0.5)) return null;
          const a = t.getBoundingClientRect(); const obs = [document.querySelector('[data-hf-tc-btn]')];
          let tv = 0;
          for (const e of document.querySelectorAll('.hf-tc-toast, #toast, #mp-toast')) { const es = getComputedStyle(e); const r = e.getBoundingClientRect(); if (es.display !== 'none' && es.visibility === 'visible' && +es.opacity > 0.05 && r.width && r.height) { obs.push(e); tv++; } }
          let ov = 0;
          for (const e of obs) { const r = e.getBoundingClientRect(); ov += Math.max(0, Math.min(a.right, r.right) - Math.max(a.left, r.left)) * Math.max(0, Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top)); }
          return { ov, tv, x: a.left, y: a.top, r: a.right, b: a.bottom, vw: document.documentElement.clientWidth, vh: innerHeight };
        });
        if (!q) continue;
        shown++; if (q.tv) toastSeen++;
        if (q.ov > 0) { overlap++; if (bad.length < 3) bad.push({ cur: [Math.round(xx), Math.round(yy)], at: [Math.round(q.x), Math.round(q.y)], ov: q.ov }); }
        if (q.x < 0 || q.y < 0 || q.r > q.vw || q.b > q.vh) outside++;
      }
      return { shown, overlap, outside, toastSeen, bad };
    };
    for (const width of [390, 1280]) {
      const cS = await browser.newContext({ viewport: { width, height: 800 } });
      await cS.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
      const pS = await cS.newPage();
      await pS.goto(url); await sleep(150);
      // 스크롤: 제목 윗변이 화면 위 6px에 오게 한다(문서가 짧으면 아래 여백을 붙여 스크롤이 되게 함)
      const sc = await pS.evaluate(() => {
        const h = document.querySelector('[data-hf-tc="on"]');
        document.body.style.paddingBottom = (innerHeight * 2) + 'px';
        window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 6);
        return Math.round(h.getBoundingClientRect().top);
      });
      await sleep(150);
      const rs = await sweep(pS, width);
      add(`표시 ${width} 스크롤(제목 위끝 ${sc}px) 4px 훑기 → 버튼과 겹침 0·화면 밖 0`, sc <= 8 && rs.shown > 20 && rs.overlap === 0 && rs.outside === 0, { top: sc, ...rs });
      await pS.evaluate(() => window.scrollTo(0, 0)); await sleep(150);
      const rt = await sweep(pS, width, { toast: true });
      add(`표시 ${width} 토스트 떠 있는 중 4px 훑기 → 버튼·토스트와 겹침 0·화면 밖 0`, rt.toastSeen > 20 && rt.overlap === 0 && rt.outside === 0, rt);
      await cS.close();
    }
    // 클린트 QA 비차단 1: 390에서 제목이 접혀 버튼이 아랫줄 앞쪽에 올 때, 첫째 줄 첫 글자 위 커서 → 표시가 버튼을 덮지 않음
    for (const scheme of ['light', 'dark']) {
      const cW = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
      const pW = await cW.newPage();
      await pW.goto(url); await pW.mouse.move(1, 843); await sleep(150);
      // 버튼이 둘째 줄 첫머리에 오도록 제목 폭을 줄인다(첫 글자 위 커서와 버튼이 세로로 가까운 경우)
      const geo = await pW.evaluate(() => {
        const h = document.querySelector('[data-hf-tc="on"]'), b = document.querySelector('[data-hf-tc-btn]');
        const tail = b.closest('.hf-tc-tail') || b;
        for (let w = 380; w >= 60; w -= 2) { h.style.maxWidth = w + 'px'; const hr = h.getBoundingClientRect(), br = tail.getBoundingClientRect(); if (br.left - hr.left < 70 && br.top > hr.top + 8) break; }
        const hr = h.getBoundingClientRect(), br = b.getBoundingClientRect();
        const rg = document.createRange(); const tw = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); let tn = tw.nextNode(); while (tn && !tn.textContent.trim()) tn = tw.nextNode();
        let c = null; if (tn) { const i = tn.textContent.search(/\S/); rg.setStart(tn, i); rg.setEnd(tn, i + 1); c = rg.getBoundingClientRect(); }
        return { wrapped: br.top > hr.top + 8, btnLeft: br.left - hr.left, c: c && { x: c.left + c.width / 2, y: c.top + c.height / 2 } };
      });
      await pW.mouse.move(geo.c.x, geo.c.y); await pW.mouse.move(geo.c.x + 1, geo.c.y); await sleep(150);
      const hw = await hs(pW);
      add(`표시 390 ${scheme}: 제목 두 줄·버튼 아랫줄 앞쪽 → 첫 글자 위 커서의 표시가 버튼과 겹침 0·화면 안`, geo.wrapped && hw.shown && hw.btnOverlap === 0 && hw.x >= 0 && hw.y >= 0 && hw.r <= hw.vw && hw.b <= hw.vh && hw.overflow <= 0, { ...geo, at: [Math.round(hw.x), Math.round(hw.y)], btnOverlap: hw.btnOverlap });
      await cW.close();
    }
    for (const scheme of ['light', 'dark']) {
      const cT = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: scheme });
      const pT = await cT.newPage();
      await pT.goto(url); await sleep(150);
      const tb = await pT.locator('[data-hf-tc="on"]').boundingBox();
      await pT.touchscreen.tap(tb.x + 12, tb.y + 12); await sleep(400);
      const ht = await hs(pT);
      add(`표시 터치 ${scheme}: 누른 뒤에도 '복사' 표시 남지 않음`, !ht.shown && ht.overflow <= 0, { via: ht.via });
      await cT.close();
    }
    // 터치 기기(pointer: coarse, hover: none 흉내) → 항상 또렷
    for (const scheme of ['light', 'dark']) {
      const cT = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: scheme });
      const pT = await cT.newPage();
      await pT.goto(url); await sleep(250);
      const mq = await pT.evaluate(() => ({ coarse: matchMedia('(pointer: coarse)').matches, noHover: matchMedia('(hover: none)').matches }));
      const sT = await st(pT);
      add(`${scheme} 터치 기기: 아이콘 항상 또렷·누르기 영역 40px·대비 AA`, (mq.coarse || mq.noHover) && sT.opacity === 1 && sT.w >= 40 && sT.h >= 40 && ratio(sT.fg, sT.bg) >= 4.5, { ...mq, opacity: sT.opacity, size: [sT.w, sT.h], contrast: +ratio(sT.fg, sT.bg).toFixed(2) });
      await cT.close();
    }

    // 레이아웃·대비
    for (const width of [1280, 390]) {
      for (const scheme of ['light', 'dark']) {
        const c = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme });
        await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
        const p = await c.newPage();
        await p.goto(url);
        await p.click('[data-hf-tc-btn]'); await sleep(250);
        const m = await p.evaluate(() => {
          const b = document.querySelector('[data-hf-tc-btn]');
          const t = document.querySelector('.hf-tc-toast');
          const r = b.getBoundingClientRect(); const tr = t.getBoundingClientRect();
          const bs = getComputedStyle(b); const ts = getComputedStyle(t);
          return {
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            btnInside: r.left >= 0 && r.right <= innerWidth, toastInside: tr.left >= 0 && tr.right <= innerWidth,
            // 토스트가 제목 글자(h1)를 가리지 않는다(OPS-AGENCY-HTMLFY_SKILL-0001 후속, 결정 문서에서 발견)
            titleOverlap: (() => { const h = document.querySelector('[data-hf-tc="on"]').getBoundingClientRect(); return Math.max(0, Math.min(h.right, tr.right) - Math.max(h.left, tr.left)) * Math.max(0, Math.min(h.bottom, tr.bottom) - Math.max(h.top, tr.top)); })(),
            btn: [bs.color, bs.backgroundColor], toast: [ts.color, ts.backgroundColor],
            err: (() => { t.classList.add('err'); const es = getComputedStyle(t); const v = [es.color, es.backgroundColor]; t.classList.remove('err'); return v; })(),
          };
        });
        const rb = ratio(...m.btn), rt = ratio(...m.toast), re = ratio(...m.err);
        add(`${width} ${scheme}: 넘침 0·화면 안·대비 AA·제목 가림 0`, m.overflow <= 0 && m.btnInside && m.toastInside && m.titleOverlap === 0 && rb >= 4.5 && rt >= 4.5 && re >= 4.5, { overflow: m.overflow, titleOverlap: m.titleOverlap, buttonContrast: +rb.toFixed(2), toastContrast: +rt.toFixed(2), errorToastContrast: +re.toFixed(2) });
        if (scheme === 'light') {
          // 제목이 반쯤 화면 위로 지나간 상태에서도 남은 제목 글자를 가리지 않는다
          await p.evaluate(() => { const h = document.querySelector('[data-hf-tc="on"]'); window.scrollTo(0, h.getBoundingClientRect().top + scrollY + h.offsetHeight / 2); });
          await sleep(100); await p.click('[data-hf-tc-btn]', { force: true }).catch(() => {}); await p.evaluate(() => window.__htmlfyTitleCopy.copy()); await sleep(250);
          const ov = await p.evaluate(() => { const h = document.querySelector('[data-hf-tc="on"]').getBoundingClientRect(); const tr = document.querySelector('.hf-tc-toast').getBoundingClientRect(); const top = Math.max(h.top, 0); return { overlap: Math.max(0, Math.min(h.right, tr.right) - Math.max(h.left, tr.left)) * Math.max(0, Math.min(h.bottom, tr.bottom) - Math.max(top, tr.top)), inside: tr.top >= 0 && tr.bottom <= innerHeight }; });
          add(`${width}: 스크롤로 제목 반쯤 가려져도 제목 가림 0`, ov.overlap === 0 && ov.inside, ov);
        }
        await c.close();
      }
    }
    // 버튼 위치(OPS-AGENCY-HTMLFY_SKILL-0005, 사용자 2026-12-06 "제목 문자열 마지막 바로 옆에 복사버튼이 위치하게 해줘"):
    // 원래 제목과 여러 줄로 넘어가는 긴 제목에서 1280·390 × 마우스·터치 모두, 버튼이 제목 마지막 글자와 같은 줄에 있고 사이 간격 0~16px, 가로 넘침 0.
    const geo = () => {
      const h = document.querySelector('[data-hf-tc="on"]'), b = document.querySelector('[data-hf-tc-btn]');
      const tw = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); let t, last = null;
      while ((t = tw.nextNode())) if (t.textContent.trim()) last = t;
      const n = last.textContent.replace(/\s+$/, '').length, r = document.createRange();
      r.setStart(last, n - 1); r.setEnd(last, n);
      const c = r.getBoundingClientRect(), br = b.getBoundingClientRect();
      const lines = new Set([...(() => { const q = document.createRange(); q.selectNodeContents(h); return q.getClientRects(); })()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size;
      return { gap: Math.round(br.left - c.right), sameLine: br.top < c.bottom && br.bottom > c.top, inView: br.right <= document.documentElement.clientWidth, overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth, lines };
    };
    const LONG = '아주 긴 문서 제목이 여러 줄로 넘어갈 때 복사 버튼이 마지막 글자 바로 옆에 붙는지 확인하는 예시 제목 — 소곤 PWA 백그라운드 송출과 음량키 모드 검토';
    const longFile = path.join(path.dirname(file), '.tc-long-test-' + process.pid + '.html');
    fs.writeFileSync(longFile, fs.readFileSync(file, 'utf8').replace(/(<h1\b[^>]*>)([\s\S]*?)(<\/h1>)/i, (m, a, b, c) => a + LONG + c));
    try {
      for (const [kind, u] of [['원래 제목', url], ['긴 제목', url.replace(/[^/]*$/, encodeURIComponent(path.basename(longFile)))]]) {
        for (const w of [1280, 390]) for (const touch of [false, true]) {
          const c = await browser.newContext({ viewport: { width: w, height: 800 }, hasTouch: touch, isMobile: touch });
          const p = await c.newPage();
          await p.goto(u); await sleep(150);
          const g = await p.evaluate(geo);
          add(`버튼 위치 ${kind} ${w}${touch ? ' 터치' : ''}: 마지막 글자 옆`, g.sameLine && g.gap >= 0 && g.gap <= 16 && g.inView && !g.overflowX && (kind === '원래 제목' || g.lines > 1), g);
          await c.close();
        }
      }
    } finally { fs.rmSync(longFile, { force: true }); }
    // 제목이 링크·코드로 끝날 때(QA 비차단 2026-12-06): 버튼은 그 요소 밖 바로 뒤, 링크 이름에 버튼 라벨이 섞이지 않음,
    // 마지막 글자와 같은 줄(앞 글자 수를 바꿔 줄바꿈 위치를 훑는다, 390·1280). [data-hf-title]이 제목 요소가 아니면 aria-label 없음.
    const variants = [];
    for (const k of [0, 3, 6, 9, 12, 15, 18, 21, 24]) {
      const pre = '여러 줄 제목 ' + '가나다라마바사아자차'.repeat(3).slice(0, k) + ' 끝은 ';
      variants.push(['링크 ' + k, '<h1>' + pre + '<a href="#x">링크로 끝나는 제목</a></h1>', 'a']);
      variants.push(['코드 ' + k, '<h1>' + pre + '<code>title-copy.js</code></h1>', 'code']);
    }
    variants.push(['div 제목', '<div data-hf-title>일반 요소 제목</div>', null]);
    const vFile = path.join(path.dirname(file), '.tc-variant-test-' + process.pid + '.html');
    const base = fs.readFileSync(file, 'utf8');
    try {
      for (const [name, markup, host] of variants) {
        fs.writeFileSync(vFile, base.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, markup));
        for (const w of [390, 1280]) {
          if (host === null && w === 1280) continue;
          const c = await browser.newContext({ viewport: { width: w, height: 800 } });
          const p = await c.newPage();
          await p.goto(url.replace(/[^/]*$/, encodeURIComponent(path.basename(vFile)))); await sleep(120);
          const g = await p.evaluate(({ geoSrc, host }) => {
            const out = eval('(' + geoSrc + ')')();
            const h = document.querySelector('[data-hf-tc="on"]'), b = document.querySelector('[data-hf-tc-btn]');
            out.outsideHost = !b.parentElement.closest('a,code,button');
            if (host) { const el = h.querySelector(host); out.hostClean = !el.contains(b) && el.nextElementSibling === b.parentElement; out.linkText = el.textContent; }
            out.ariaLabel = h.getAttribute('aria-label');
            out.isH1 = h.nodeName === 'H1';
            return out;
          }, { geoSrc: geo.toString(), host });
          const ok = host ? g.sameLine && g.gap >= 0 && g.gap <= 16 && g.outsideHost && g.hostClean && !g.overflowX : g.ariaLabel === null && g.sameLine;
          add(`버튼 위치 ${name} ${w}: ${host ? '요소 밖 바로 뒤·같은 줄' : 'aria-label 없음'}`, ok, g);
          await c.close();
        }
      }
    } finally { fs.rmSync(vFile, { force: true }); }
  } finally {
    await browser.close();
    server.close();
  }
  const ok = results.every((r) => r.ok);
  console.log(JSON.stringify({ ok, file, results }, null, 2));
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
