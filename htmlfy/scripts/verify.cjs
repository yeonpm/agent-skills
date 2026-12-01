#!/usr/bin/env node
// htmlfy 검증: 데스크톱(1280)·휴대폰(390) 폭에서 콘솔 오류, 외부 요청, 가로 넘침을 확인하고 스크린샷 1장을 저장한다.
// 사용: node verify.cjs <문서.html> [스크린샷.png]
// playwright-core·브라우저 위치는 lib/skills-env.cjs가 찾는다(설정 playwrightModule·browserExecutable, 진단: doctor.cjs).
const path = require('path');
const fs = require('fs');

const html = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(html)) {
  console.error('usage: node verify.cjs <file.html> [shot.png]');
  process.exit(2);
}
const shot = path.resolve(process.argv[3] || html.replace(/\.html?$/i, '.png'));

const env = require('./lib/skills-env.cjs');

(async () => {
  const browser = await env.launchBrowser({ skill: 'htmlfy' });
  const url = 'file://' + html;
  const results = [];
  for (const vp of [{ name: 'desktop', width: 1280, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    const errors = [];
    const external = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('request', (r) => { if (!/^(file|data|blob|about):/.test(r.url())) external.push(r.url()); });
    await page.goto(url, { waitUntil: 'load' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    // 예시 이미지(2026-12-01 OPS-AGENCY-DECISION_DOC_SKILL-0014): 지연 로딩 이미지도 모두 불러와 깨진 이미지를 센다.
    // 닫힌 <dialog> 안처럼 열 때 만드는 이미지는 없으므로 세지 않는다. 시각 요소 0개는 실패가 아닌 안내(visualsNote).
    const img = await page.evaluate(async () => {
      const imgs = [...document.images];
      imgs.forEach((i) => { if (i.loading === 'lazy') i.loading = 'eager'; });
      await Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); setTimeout(r, 5000); }))));
      const broken = imgs.filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => (i.getAttribute('src') || '').slice(0, 120));
      const svgs = [...document.querySelectorAll('svg')].filter((s) => { const r = s.getBoundingClientRect(); return r.width >= 48 && r.height >= 48; }).length;
      return { images: imgs.length, svgs, broken };
    });
    if (vp.name === 'mobile') await page.screenshot({ path: shot, fullPage: false });
    results.push({ viewport: vp.name, consoleErrors: errors, externalRequests: external, horizontalOverflowPx: overflow, images: img.images, inlineSvgs: img.svgs, brokenImages: img.broken });
    await page.close();
  }
  await browser.close();
  const ok = results.every((r) => r.consoleErrors.length === 0 && r.externalRequests.length === 0 && r.horizontalOverflowPx <= 0 && r.brokenImages.length === 0);
  const visuals = results[0].images + results[0].inlineSvgs;
  const report = { ok, screenshot: shot, visuals, results };
  if (!visuals) report.visualsNote = '예시 이미지·도식 0개 — 설명 대상의 화면·도식을 넣는다(이미지가 의미 없는 순수 텍스트 문서면 무시, SKILL.md 2절 예시 이미지)';
  console.log(JSON.stringify(report, null, 2));
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
