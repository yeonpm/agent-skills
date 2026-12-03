#!/usr/bin/env node
// htmlfy 제목 복사 부품 시험(OPS-AGENCY-HTMLFY_SKILL-0001).
// 사용: node htmlfy/tests/test-title-copy.cjs [문서.html]   (기본: htmlfy/examples/example-report.html, playwright 필요)
// 확인: 부품 존재·접근성 라벨, 포커스만으로 복사 안 됨, 버튼 클릭·Enter·Space 복사, 제목 한 번 누르기 복사,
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
        btn: !!btn, label: btn && btn.getAttribute('aria-label'), sameRow: !!btn && btn.parentNode === h1.parentNode,
        path: (document.querySelector('meta[name="htmlfy-path"]') || {}).content || '',
        repo: (document.querySelector('meta[name="htmlfy-repo"]') || {}).content || '',
      };
    });
    add('부품 있음·접근성 라벨·제목과 같은 줄', info.btn && info.label && info.sameRow, { label: info.label });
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
            btn: [bs.color, bs.backgroundColor], toast: [ts.color, ts.backgroundColor],
            err: (() => { t.classList.add('err'); const es = getComputedStyle(t); const v = [es.color, es.backgroundColor]; t.classList.remove('err'); return v; })(),
          };
        });
        const rb = ratio(...m.btn), rt = ratio(...m.toast), re = ratio(...m.err);
        add(`${width} ${scheme}: 넘침 0·화면 안·대비 AA`, m.overflow <= 0 && m.btnInside && m.toastInside && rb >= 4.5 && rt >= 4.5 && re >= 4.5, { overflow: m.overflow, buttonContrast: +rb.toFixed(2), toastContrast: +rt.toFixed(2), errorToastContrast: +re.toFixed(2) });
        await c.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  const ok = results.every((r) => r.ok);
  console.log(JSON.stringify({ ok, file, results }, null, 2));
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
