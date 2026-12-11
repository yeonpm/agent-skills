#!/usr/bin/env node
// lookfy 시안 선택·하단 프롬프트 클립보드 테스트(2026-11-27 수동 복사 기준; dcfy scripts/test-clipboard.cjs 방식 차용).
//   선택·입력만으로는 클립보드가 바뀌지 않고(자동 복사 없음, 600ms 이상 확인), '복사' 버튼을 눌러야 클립보드=프롬프트가 되는지 확인한다.
// 사용: node test-mockup-picker.cjs <허브 URL | 문서.html 경로>
//   파일 경로를 주면 그 폴더를 임시 로컬 http 서버(127.0.0.1, 운영체제가 고른 빈 포트)로 서빙해 보안 컨텍스트에서 시험하고 끝나면 닫는다.
// 시나리오(390 폭): ① 선택 클릭 → 프롬프트=클립보드 ② 다른 시안 클릭(단일: 하나만 / 복수: 둘 다) ③ 같은 버튼 재클릭 해제
//   ④ 의견 입력(자동 복사 없음 확인 후 복사 버튼) ⑤ 여러 줄 의견 ⑥ 전체 의견 ⑦ 새로고침 유지
//   ⑧ 하단 패널이 마지막 카드 버튼·입력·전체 의견을 가리지 않음(1280·390) ⑨ 처음 접힘·접힌 상태 복사·펼침 기억(새로고침)·다시 접기 ⑩ 초기화 ⑪ writeText 실패 시 execCommand 폴백.
//   ⑫ 선택 방식(OPS-AGENCY-LOOKFY_SKILL-0002): 문서 메타와 실제 방식이 맞는지, 그리고 같은 문서의 mp-multi 메타를
//      지운 판(기본 → 다중: 두 시안 모두 선택·프롬프트 '선택:' 두 줄)과 content="0" 판(multi:false → 단일: 마지막 하나만)을 응답 가로채기로 시험한다.
// 끝나면 localStorage를 지운다(헤드리스 프로필은 매번 새로 만든다).
'use strict';
const path = require('path');
const fs = require('fs');

const arg = process.argv[2];
if (!arg) { console.error('usage: node test-mockup-picker.cjs <http(s) URL | file.html>'); process.exit(2); }

let env;
try { env = require(path.join(__dirname, '..', '..', 'htmlfy', 'scripts', 'lib', 'skills-env.cjs')); }
catch (e) { console.error('htmlfy 스킬이 이 스킬과 같은 폴더(예: ~/.claude/skills/htmlfy)에 있어야 한다: ' + e.message); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  let server = null, url = arg;
  if (!/^https?:\/\//.test(arg)) {
    if (!fs.existsSync(arg)) { console.error('파일 없음: ' + arg); process.exit(2); }
    ({ server, url } = await env.serveFile(arg));
  }
  const browser = await env.launchBrowser({ skill: 'lookfy' });
  const origin = new URL(url).origin;
  const results = [], errors = [];
  const push = (step, ok, extra) => results.push(Object.assign({ step, ok: !!ok }, extra || {}));

  const snap = (page) => page.evaluate(async () => ({
    clip: await navigator.clipboard.readText(),
    prompt: document.getElementById('mp-prompt').textContent,
    copyState: document.documentElement.getAttribute('data-copy-state'),
    pressed: [...document.querySelectorAll('[data-mp-sel][aria-pressed="true"]')].map((b) => b.getAttribute('data-mp-sel')),
    secure: window.isSecureContext,
  }));
  // 자동 복사 없음: 클립보드에 표식을 쓰고 action 뒤 600ms가 지나도 표식이 그대로여야 한다.
  let sn = 0;
  async function noAuto(page, step, action) {
    const mark = 'SENTINEL-' + (++sn);
    await page.evaluate((m) => navigator.clipboard.writeText(m), mark);
    await action();
    await sleep(600);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    push(step, clip === mark, { clipboardUnchanged: clip === mark });
  }
  // 수동 복사: '복사' 버튼을 눌러 클립보드=프롬프트인지 확인
  async function check(page, step, expect) {
    await page.click('#mp-copy');
    await sleep(150);
    const r = await snap(page);
    const lines = r.prompt.split('\n');
    const fmt = /^시안 선택 /.test(lines[0]) && lines[lines.length - 1] === '이 선택으로 진행해줘';
    const exp = expect ? expect(r) : true;
    push(step, r.clip === r.prompt && r.copyState === 'ok' && fmt && exp, { secure: r.secure, pressed: r.pressed, lines: lines.length, sample: lines.slice(1, 4) });
    return r;
  }

  // ---- 기본 경로 (390 폭) ----
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('dialog', (d) => d.accept());
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'load' });
  const info = await page.evaluate(() => ({ multi: window.__mockupPicker.meta.multi, ids: [...document.querySelectorAll('.mp-card[data-mp-id]')].map((c) => c.getAttribute('data-mp-id')) }));
  push('load', info.ids.length > 0, { cards: info.ids.length, multi: info.multi, loadMs: Date.now() - t0 });
  // 문서 메타와 방식 일치: 메타 없음·1 → 다중, 0·false·no → 단일
  const metaMulti = await page.evaluate(() => { const m = document.querySelector('meta[name="mp-multi"]'); return m ? m.getAttribute('content') : null; });
  push('mode-matches-meta', info.multi === !/^(0|false|no)$/i.test((metaMulti || '').trim()), { metaMulti, multi: info.multi });
  // 처음 열면 접힘(OPS-AGENCY-LOOKFY_SKILL-0001, dcfy와 같음)
  const panelState = (pg) => pg.evaluate(() => ({ collapsed: document.getElementById('mp-panel').classList.contains('mp-collapsed'), hidden: getComputedStyle(document.getElementById('mp-prompt')).display === 'none', label: document.getElementById('mp-toggle').textContent, aria: document.getElementById('mp-toggle').getAttribute('aria-expanded'), copyVisible: !!document.getElementById('mp-copy').offsetParent }));
  const st0 = await panelState(page);
  push('default-collapsed', st0.collapsed && st0.hidden && st0.label === '펼치기' && st0.aria === 'false' && st0.copyVisible, st0);
  const [a, b2] = [info.ids[0], info.ids[1] || info.ids[0]];
  const last = info.ids[info.ids.length - 1];
  const sel = (id) => page.locator(`[data-mp-sel="${id}"]`);

  // 자동 복사·토글·안내 문구 없음
  const tg = await page.evaluate(() => ({ els: document.querySelectorAll('[id*="auto" i], [data-auto-copy], [role=switch]').length, text: /자동\s*복사|자동으로 복사/.test(document.body.innerText) }));
  push('no-auto-copy-toggle-or-text', tg.els === 0 && !tg.text, tg);
  await noAuto(page, 'no-auto-copy-select', () => sel(a).click());
  await check(page, 'select-first', (r) => r.pressed.join() === a && r.prompt.includes('\n선택: ' + a));
  // 접힌 줄에서도 복사·토스트가 동작(위 select-first는 접힌 상태에서 복사)
  const cc = await page.evaluate(() => ({ collapsed: document.getElementById('mp-panel').classList.contains('mp-collapsed'), toast: document.getElementById('mp-toast').classList.contains('mp-show') && document.getElementById('mp-toast').textContent.length > 0, state: document.documentElement.getAttribute('data-copy-state') }));
  push('copy-while-collapsed', cc.collapsed && cc.toast && cc.state === 'ok', cc);
  await sel(b2).click();
  await check(page, info.multi ? 'select-second-multi' : 'select-second-single', (r) => info.multi ? r.pressed.length === 2 : r.pressed.join() === b2);
  await sel(b2).click();
  await check(page, 'toggle-off', (r) => !r.pressed.includes(b2) && (info.multi || r.prompt.includes('\n선택 없음\n')));
  if ((await sel(a).getAttribute('aria-pressed')) !== 'true') await sel(a).click(); else await page.click('#mp-copy');
  await check(page, 'reselect', (r) => r.pressed.includes(a));

  // 의견 디바운스: 선택하지 않은 마지막 시안에 의견
  const note = page.locator(`[data-mp-note="${last}"]`);
  await note.scrollIntoViewIfNeeded();
  await note.click();
  await noAuto(page, 'no-auto-copy-note', () => note.pressSequentially('색이 좋아요', { delay: 20 }));
  await check(page, 'note-manual-copy', (r) => r.prompt.includes(`] 의견: 색이 좋아요`) && r.prompt.includes('[' + last));
  await note.press('Enter');
  await note.pressSequentially('버튼은 더 크게', { delay: 20 });
  await check(page, 'note-multiline', (r) => r.prompt.includes('색이 좋아요\n    버튼은 더 크게'));
  const ov = page.locator('#mp-overall-note');
  await ov.click();
  await noAuto(page, 'no-auto-copy-overall-note', () => ov.pressSequentially('다음 라운드는 다크 모드도', { delay: 15 }));
  await check(page, 'overall-note', (r) => r.prompt.includes('\n전체 의견: 다음 라운드는 다크 모드도'));

  // 새로고침 유지
  const before = await page.locator('#mp-prompt').textContent();
  await page.reload({ waitUntil: 'load' });
  const after = await page.evaluate(() => ({ p: document.getElementById('mp-prompt').textContent, pressed: [...document.querySelectorAll('[data-mp-sel][aria-pressed="true"]')].length, ov: document.getElementById('mp-overall-note').value }));
  push('persist-after-reload', before === after.p && after.pressed >= 1 && after.ov.length > 0);

  // 패널 가림: 마지막 카드 버튼·의견 입력·전체 의견이 패널 위로 보이게 스크롤할 수 있는지(1280·390)
  async function notCovered(pg, vpName) {
    const r = await pg.evaluate(async (lastId) => {
      const panelTop = () => document.getElementById('mp-panel').getBoundingClientRect().top;
      const out = [];
      for (const sel of [`[data-mp-sel="${lastId}"]`, `[data-mp-note="${lastId}"]`, '#mp-overall-note', 'footer']) {
        const el = document.querySelector(sel); if (!el) continue;
        el.scrollIntoView({ block: 'end' });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const rc = el.getBoundingClientRect();
        out.push({ sel, bottom: Math.round(rc.bottom), panelTop: Math.round(panelTop()), ok: rc.bottom <= panelTop() + 0.5 });
      }
      window.scrollTo(0, document.documentElement.scrollHeight);
      await new Promise((r) => requestAnimationFrame(r));
      const f = document.querySelector('footer').getBoundingClientRect();
      out.push({ sel: 'page-end', bottom: Math.round(f.bottom), panelTop: Math.round(panelTop()), ok: f.bottom <= panelTop() + 0.5 });
      return out;
    }, last);
    push('panel-not-covering-' + vpName, r.every((x) => x.ok), { checks: r });
  }
  await notCovered(page, 'mobile');

  // 펼치기/접기 + 펼침 기억(사용자가 직접 펼쳤을 때만)
  await page.click('#mp-toggle');
  const ex1 = await panelState(page);
  const expandedPad = await page.evaluate(() => ({ pad: parseInt(document.body.style.paddingBottom, 10), h: document.getElementById('mp-panel').offsetHeight }));
  await page.reload({ waitUntil: 'load' });
  const ex2 = await panelState(page);
  push('expanded-remembered-after-reload', !ex1.collapsed && !ex1.hidden && ex1.aria === 'true' && !ex2.collapsed && ex2.label === '접기' && expandedPad.pad === expandedPad.h + 16, { ex1, ex2, expandedPad });
  await notCovered(page, 'mobile-expanded');
  await page.click('#mp-toggle');
  const col = await page.evaluate(() => ({ hidden: getComputedStyle(document.getElementById('mp-prompt')).display === 'none', pad: parseInt(document.body.style.paddingBottom, 10), h: document.getElementById('mp-panel').offsetHeight }));
  await page.reload({ waitUntil: 'load' });
  const col2 = await panelState(page);
  push('collapse-expand', col.hidden && col.pad === col.h + 16 && col2.collapsed, { col, afterReload: col2 });

  // 제목 복사(OPS-AGENCY-HTMLFY_SKILL-0001, htmlfy·lookfy·dcfy 공용 부품): 제목 옆 버튼을 누르면 제목·경로가 복사되고 하단 프롬프트·시안 선택 저장값은 그대로
  {
    const snap = () => page.evaluate(() => ({ prompt: document.getElementById('mp-prompt').textContent, store: JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])) }));
    const b0 = await snap();
    await page.click('[data-hf-tc-btn]');
    await sleep(250);
    const r = await page.evaluate(async () => ({ clip: await navigator.clipboard.readText(), want: window.__htmlfyTitleCopy ? window.__htmlfyTitleCopy.text() : null, title: (document.querySelector('h1') || {}).textContent || '', state: document.documentElement.getAttribute('data-hf-tc-state') }));
    const b1 = await snap();
    push('title-copy-coexists', !!r.want && r.clip === r.want && r.clip.startsWith(r.title.trim()) && /\n문서: /.test(r.clip) && r.state === 'ok' && b0.prompt === b1.prompt && b0.store === b1.store, { firstLines: r.clip.split('\n').slice(0, 2), promptUnchanged: b0.prompt === b1.prompt, storageUnchanged: b0.store === b1.store });
  }
  // 초기화
  await noAuto(page, 'no-auto-copy-reset', () => page.click('#mp-reset'));
  await check(page, 'reset', (r) => r.pressed.length === 0 && r.prompt.includes('\n선택 없음\n') && !r.prompt.includes('의견:'));
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await ctx.close();

  // 데스크톱 폭 가림 확인
  const ctxD = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const pd = await ctxD.newPage();
  pd.on('pageerror', (e) => errors.push(String(e)));
  await pd.goto(url, { waitUntil: 'load' });
  await notCovered(pd, 'desktop');
  await ctxD.close();

  // ---- 폴백: writeText 거부 → execCommand('copy') ----
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx2.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await ctx2.addInitScript(() => {
    const orig = navigator.clipboard; const readText = orig.readText.bind(orig);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('blocked')), readText } });
  });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errors.push(String(e)));
  await p2.goto(url, { waitUntil: 'load' });
  await p2.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await p2.reload({ waitUntil: 'load' });
  await p2.locator(`[data-mp-sel="${b2}"]`).click();
  await check(p2, 'fallback-execCommand-manual-copy', (r) => r.pressed.includes(b2));
  await p2.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await ctx2.close();

  // ---- 선택 방식 두 판: mp-multi 메타 없음(기본 다중) / content="0"(multi:false 단일) ----
  async function modeCase(step, rewrite, expectMulti) {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const docUrl = url.split('#')[0];
    await c.route((u) => u.href.split('#')[0] === docUrl, async (route) => {
      const res = await route.fetch();
      const html = (await res.text()).replace(/<meta\s+name="mp-multi"[^>]*>/gi, '');
      await route.fulfill({ response: res, body: rewrite(html), headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    const p = await c.newPage();
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('dialog', (d) => d.accept());
    await p.goto(url, { waitUntil: 'load' });
    await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await p.reload({ waitUntil: 'load' });
    const two = info.ids.length > 1;
    await p.locator(`[data-mp-sel="${a}"]`).click();
    if (two) await p.locator(`[data-mp-sel="${b2}"]`).click();
    const r = await check(p, step, (s) => {
      const lines = s.prompt.split('\n').filter((l) => l.startsWith('선택: '));
      if (!two) return s.pressed.join() === a;
      return expectMulti ? s.pressed.length === 2 && lines.length === 2 : s.pressed.join() === b2 && lines.length === 1;
    });
    const m = await p.evaluate(() => ({ multi: window.__mockupPicker.meta.multi, cls: document.documentElement.classList.contains('mp-multi'), status: document.getElementById('mp-status').textContent }));
    results[results.length - 1].ok = results[results.length - 1].ok && m.multi === expectMulti && m.cls === expectMulti;
    Object.assign(results[results.length - 1], { multi: m.multi, status: m.status, selectLines: r.prompt.split('\n').filter((l) => l.startsWith('선택: ')) });
    await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await c.close();
  }
  await modeCase('mode-default-multi', (h) => h, true);
  await modeCase('mode-multi-false-single', (h) => h.replace(/<\/head>/i, '<meta name="mp-multi" content="0"></head>'), false);

  await browser.close();
  if (server) server.close();
  const ok = results.every((r) => r.ok) && errors.length === 0;
  console.log(JSON.stringify({ ok, url, server: server ? 'temporary 127.0.0.1 (closed)' : 'given', results, consoleErrors: errors }, null, 2));
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
