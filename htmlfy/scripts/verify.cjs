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
    // 외부 요청은 미리 끊고(2026-12-01 QA) 실패로도 판정한다
    await page.route('**/*', (route) => { const u = route.request().url(); if (/^(file|data|blob|about):/.test(u)) return route.continue(); external.push(u); return route.abort(); });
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
      // HTML 목업(lookfy .fp-stage 안에 img·svg 없이 HTML로 그린 시안)도 시각 요소로 센다
      const htmlMocks = [...document.querySelectorAll('.fp-stage')].filter((s) => !s.querySelector('img,svg')).length;
      return { images: imgs.length, svgs, htmlMocks, broken };
    });
    // 제목 복사 부품(2026-12-03 OPS-AGENCY-HTMLFY_SKILL-0001): 버튼·제목 줄·경로 meta가 있는지. 없으면 실패가 아닌 안내(titleCopyNote).
    const titleCopy = await page.evaluate(() => {
      const btn = document.querySelector('[data-hf-tc-btn]');
      const h1 = document.querySelector('[data-hf-title]') || document.querySelector('h1');
      return { button: !!btn, nextToTitle: !!(btn && h1 && (h1.contains(btn) || btn.parentNode === h1.parentNode)) /* 제목 끝 인라인(0005) 또는 옛 배치 */, pathMeta: !!document.querySelector('meta[name="htmlfy-path"]') };
    });
    // GIF 진행 바(2026-12-04 OPS-AGENCY-HTMLFY_SKILL-0002): GIF img 수와 붙은 바 수. 모자라면 실패가 아닌 안내(gifProgressNote).
    const gifProgress = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 300));
      const gifs = [...document.images].filter((i) => /\.gif(?:[?#]|$)|^data:image\/gif[;,]/i.test(i.getAttribute('src') || '') && i.getAttribute('data-gif-progress') !== 'off');
      return { gifs: gifs.length, bars: gifs.filter((i) => i.nextElementSibling && i.nextElementSibling.classList.contains('gp-bar')).length, component: !!document.getElementById('gp-manifest') };
    });
    if (vp.name === 'mobile') await page.screenshot({ path: shot, fullPage: false });
    results.push({ viewport: vp.name, consoleErrors: errors, externalRequests: external, horizontalOverflowPx: overflow, images: img.images, inlineSvgs: img.svgs, htmlMockups: img.htmlMocks, brokenImages: img.broken, titleCopy, gifProgress });
    await page.close();
  }
  await browser.close();
  const ok = results.every((r) => r.consoleErrors.length === 0 && r.externalRequests.length === 0 && r.horizontalOverflowPx <= 0 && r.brokenImages.length === 0);
  const visuals = results[0].images + results[0].inlineSvgs + results[0].htmlMockups;
  const report = { ok, screenshot: shot, visuals, results };
  if (!visuals) report.visualsNote = '안내(실패 아님): 이미지·인라인 SVG(48px 이상)·HTML 목업(.fp-stage)이 0개다. 설명하는 화면·흐름이 있으면 캡처나 도식을 넣고, 승인 여부·글 시안처럼 이미지가 의미 없는 문서면 무시한다(htmlfy SKILL.md 2-2절)';
  const tc = results[0].titleCopy;
  report.titleCopy = tc.button && tc.nextToTitle && tc.pathMeta;
  if (!report.titleCopy) report.titleCopyNote = '안내(실패 아님): 제목 복사 부품이 없거나 경로 meta가 없다. htmlfy 문서는 node <htmlfy>/scripts/add-title-copy.cjs <문서.html> --path <저장소 안 경로> --repo <저장소>로 넣는다(SKILL.md 2절). lookfy·dcfy는 build가 자동으로 넣는다';
  const gpr = results[0].gifProgress;
  if (gpr.gifs) { report.gifProgress = gpr; if (gpr.bars < gpr.gifs) report.gifProgressNote = `안내(실패 아님): GIF ${gpr.gifs}개 중 진행 바 ${gpr.bars}개. 움직이는 GIF(프레임 2개 이상)인데 바가 없으면 htmlfy 문서는 node <htmlfy>/scripts/add-gif-progress.cjs <문서.html>로 부품을 넣거나 갱신한다(SKILL.md 2-2절, lookfy·dcfy는 build가 넣음). 한 프레임 GIF·data-gif-progress="off"는 바가 없는 게 맞다`; }
  console.log(JSON.stringify(report, null, 2));
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
