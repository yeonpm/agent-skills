#!/usr/bin/env node
// GIF 진행 바 부품 시험(OPS-AGENCY-HTMLFY_SKILL-0002). playwright 필요.
// 사용: node htmlfy/tests/test-gif-progress.cjs [문서.html ...]
//   기본: htmlfy/examples/example-report.html(정적 img) + dcfy/examples/example-decisions.html(확대 창 dialog)
// 확인
//  - 파서: 프레임 수·한 바퀴 길이·반복 횟수(지연 0·1 → 100ms, NETSCAPE 반복 값 +1, 확장 없음 → 1회), 문자열에서 GIF 주소 찾기
//  - 문서: 움직이는 GIF마다 바 1개, aria-hidden, 누르기 통과, PNG·한 프레임 GIF·data-gif-progress="off"에는 바 없음
//  - 위치: 바가 GIF 아래 가장자리(테두리 안쪽) 안에 정확히 겹침, 폭 = GIF 폭, 레이아웃 변화(폭 변경) 뒤 다시 맞춤
//  - 동기화: 같은 스크린샷에서 GIF의 맨 위 프레임 띠(예시 GIF)와 바 채움을 읽어 오차(ms)를 잰다
//    (처음, 화면 밖으로 스크롤했다 돌아온 뒤, 확대 창). 한 프레임(120ms) + 여유 120ms 이내면 통과
//  - 1280·390 × 라이트·다크: 가로 넘침 0, 외부 요청 0, 콘솔 오류 0
//  - file://에서도 manifest로 바가 생김
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const env = require('../scripts/lib/skills-env.cjs');
const gp = require('../scripts/lib/gif-progress.cjs');
const { encodeGif, demoFrames } = require('../references/make-example-gif.cjs');

const ROOT = path.join(__dirname, '..', '..');
const files = process.argv.slice(2).length ? process.argv.slice(2).map((f) => path.resolve(f))
  : [path.join(ROOT, 'htmlfy/examples/example-report.html'), path.join(ROOT, 'dcfy/examples/example-decisions.html')];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const add = (step, ok, extra = {}) => results.push({ step, ok: !!ok, ...extra });

// ---- PNG(8비트 RGB/RGBA) 디코더: 스크린샷 픽셀 읽기용 ----
function decodePng(buf) {
  let p = 8, w, h, ct, idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp;
  const out = Buffer.alloc(w * h * 4); let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      line[i] = v & 255;
    }
    for (let x = 0; x < w; x++) { out[(y * w + x) * 4] = line[x * bpp]; out[(y * w + x) * 4 + 1] = line[x * bpp + 1]; out[(y * w + x) * 4 + 2] = line[x * bpp + 2]; out[(y * w + x) * 4 + 3] = 255; }
    prev = line;
  }
  return { w, h, px: out };
}
const near = (px, i, c, tol = 40) => Math.abs(px[i] - c[0]) <= tol && Math.abs(px[i + 1] - c[1]) <= tol && Math.abs(px[i + 2] - c[2]) <= tol;
const MAGENTA = [214, 51, 132], TEAL = [95, 211, 196];

// 같은 스크린샷에서 GIF 프레임 띠 비율과 바 채움 비율을 읽어 오차(ms)를 낸다.
async function syncError(page, imgSel, N = 20, loopMs = 2400) {
  const box = await page.evaluate((sel) => {
    const img = document.querySelector(sel); const it = img && img.__gp; if (!it || !it.bar) return null;
    const r = img.getBoundingClientRect(), b = it.bar.getBoundingClientRect(), cs = getComputedStyle(img);
    const bl = parseFloat(cs.borderLeftWidth), bt = parseFloat(cs.borderTopWidth);
    return { x: r.left + bl, y: r.top + bt, w: img.clientWidth, h: img.clientHeight, bx: b.left, by: b.top, bw: b.width, bh: b.height };
  }, imgSel);
  if (!box) return null;
  const clip = { x: Math.floor(Math.min(box.x, box.bx)), y: Math.floor(box.y), width: Math.ceil(Math.max(box.w, box.bw)) + 1, height: Math.ceil(box.by + box.bh - box.y) + 1 };
  const png = decodePng(await page.screenshot({ clip, type: 'png', scale: 'css', animations: 'allow' }));
  const rowFrac = (yCss, x0, w, color) => { const y = Math.round(yCss - clip.y); let n = 0, tot = 0; for (let x = Math.ceil(x0 - clip.x) + 1; x < Math.floor(x0 - clip.x + w) - 1; x++) { tot++; if (near(png.px, (y * png.w + x) * 4, color)) n++; } return tot ? n / tot : 0; };
  const strip = rowFrac(box.y + 1.5, box.x, box.w, MAGENTA);
  const bar = rowFrac(box.by + box.bh / 2, box.bx, box.bw, TEAL);
  const f = Math.max(0, Math.round(strip * N) - 1); // 지금 프레임 번호
  const lo = f / N, hi = (f + 1) / N;
  let d = bar < lo ? lo - bar : bar > hi ? bar - hi : 0;
  d = Math.min(d, 1 - d); // 고리 거리(경계 넘김)
  return { frame: f, strip: +strip.toFixed(3), bar: +bar.toFixed(3), errMs: Math.round(d * loopMs) };
}
const TOL = 120 + 120;

(async () => {
  // ---- 파서 단위 ----
  const d = demoFrames(40, 20, 3);
  const a = gp.parseGif(encodeGif({ ...d, delayCs: [0, 1, 50], loop: 2 }));
  const b = gp.parseGif(encodeGif({ ...d, delayCs: 5, loop: null }));
  const c = gp.parseGif(encodeGif({ ...d, delayCs: 12, loop: 0 }));
  add('파서: 지연 0·1→100ms, 반복 2 → 3회', a && a.frames === 3 && a.ms === 700 && a.loops === 3, { a });
  add('파서: 반복 확장 없음 → 1회', b && b.ms === 150 && b.loops === 1, { b });
  add('파서: 반복 0 → 무한(0)', c && c.loops === 0 && c.ms === 360, { c });
  add('파서: GIF 아님 → null', gp.parseGif(Buffer.from('not a gif at all')) === null);
  // 이미지 기술자가 중간에 잘린 GIF(경계 검사 N3) — Node·브라우저 파서 모두 null
  const full = encodeGif({ ...d, delayCs: 12, loop: 0 });
  const gce = full.indexOf(Buffer.from([0x21, 0xf9, 4]));
  const cut = [...full.subarray(0, gce + 8 + 4)];
  add('파서: 잘린 이미지 기술자 → null(Node)', gp.parseGif(Buffer.from(cut)) === null && full[gce + 8] === 0x2c);
  const found = gp.findGifSrcs('<img src="a/b.gif"> "https://x/y.gif" /abs.gif {"src":"img/c.gif?v=1"}');
  add('주소 찾기: 상대 경로만', JSON.stringify(found) === JSON.stringify(['a/b.gif', 'img/c.gif?v=1']), { found });

  const browser = await env.launchBrowser({ skill: 'htmlfy' });
  try {
    for (const file of files) {
      const name = path.relative(ROOT, file);
      const { server, url } = await env.serveFile(file);
      try {
        const origin = new URL(url).origin;
        for (const vp of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
          for (const scheme of ['light', 'dark']) {
            const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme, deviceScaleFactor: 1 });
            const page = await ctx.newPage();
            const errors = [], external = [];
            page.on('pageerror', (e) => errors.push(String(e)));
            page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
            page.on('request', (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
            await page.goto(url, { waitUntil: 'load' });
            await page.evaluate(async () => { for (const i of document.querySelectorAll('img[loading="lazy"]')) i.loading = 'eager'; await new Promise((r) => setTimeout(r, 300)); });
            await sleep(400);
            const tag = `${name} ${vp.width} ${scheme}`;
            const st = await page.evaluate(() => {
              const gifs = [...document.querySelectorAll('img')].filter((i) => /\.gif(?:[?#]|$)|^data:image\/gif/i.test(i.getAttribute('src') || ''));
              const bars = [...document.querySelectorAll('.gp-bar')];
              const pos = gifs.map((img) => {
                const it = img.__gp; if (!it || !it.bar) return { none: true, src: img.getAttribute('src') };
                const r = img.getBoundingClientRect(), b = it.bar.getBoundingClientRect(), cs = getComputedStyle(img);
                const bl = parseFloat(cs.borderLeftWidth), bb = parseFloat(cs.borderBottomWidth);
                return { dx: Math.abs(b.left - (r.left + bl)), dw: Math.abs(b.width - img.clientWidth), dy: Math.abs(b.bottom - (r.bottom - bb)), h: b.height,
                  aria: it.bar.getAttribute('aria-hidden'), pe: getComputedStyle(it.bar).pointerEvents, on: it.bar.classList.contains('gp-on') };
              });
              const nonGifBars = bars.filter((x) => !(x.previousElementSibling && /\.gif|image\/gif/i.test(x.previousElementSibling.getAttribute('src') || ''))).length;
              return { gifs: gifs.length, bars: bars.length, pos, nonGifBars, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, manifest: !!document.getElementById('gp-manifest') };
            });
            add(`${tag}: GIF마다 바 1개(manifest 있음)`, st.gifs > 0 && st.bars === st.gifs && st.manifest && st.nonGifBars === 0, { gifs: st.gifs, bars: st.bars });
            add(`${tag}: 바가 GIF 아래 가장자리 안·폭 같음·장식`, st.pos.every((q) => !q.none && q.dx <= 1 && q.dw <= 1 && q.dy <= 1 && q.h === 4 && q.aria === 'true' && q.pe === 'none' && q.on), { pos: st.pos });
            add(`${tag}: 가로 넘침 0·외부 요청 0·콘솔 오류 0`, st.overflow <= 0 && !external.length && !errors.length, { overflow: st.overflow, external, errors });
            if (vp.width === 1280 && scheme === 'light') {
              const sel = 'img[src*="progress-demo.gif"]';
              await page.locator(sel).first().scrollIntoViewIfNeeded();
              await sleep(300);
              const s1 = [];
              for (let i = 0; i < 4; i++) { s1.push(await syncError(page, sel)); await sleep(530); }
              add(`${name}: 동기화(처음) 오차 ≤ ${TOL}ms`, s1.every((x) => x && x.errMs <= TOL), { samples: s1 });
              await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await sleep(2700);
              await page.locator(sel).first().scrollIntoViewIfNeeded(); await sleep(200);
              const s2 = [];
              for (let i = 0; i < 3; i++) { s2.push(await syncError(page, sel)); await sleep(410); }
              add(`${name}: 동기화(화면 밖 다녀온 뒤) 오차 ≤ ${TOL}ms`, s2.every((x) => x && x.errMs <= TOL), { samples: s2 });
              // 레이아웃 변화: GIF 폭을 바꾸면 바가 따라감
              const re = await page.evaluate(async (s) => {
                const img = document.querySelector(s); img.style.maxWidth = '200px'; await new Promise((r) => setTimeout(r, 120));
                const r = img.getBoundingClientRect(), b = img.__gp.bar.getBoundingClientRect(); const ok = Math.abs(b.width - img.clientWidth) <= 1 && Math.abs(b.left - r.left - img.clientLeft) <= 1;
                img.style.maxWidth = ''; return ok;
              }, sel);
              add(`${name}: 폭이 바뀌면 바가 다시 맞춤`, re);
              // 확대 창(dcfy)
              const hasZoom = await page.evaluate((s) => !!(document.querySelector(s) || {}).closest && !!document.querySelector(s).closest('[data-zoom]'), sel);
              if (hasZoom) {
                await page.locator(sel).first().click(); await sleep(400);
                const z = await page.evaluate(() => { const zi = document.getElementById('zoom-img'); const it = zi && zi.__gp; if (!it || !it.bar) return null; const r = zi.getBoundingClientRect(), b = it.bar.getBoundingClientRect(); return { dx: Math.abs(b.left - r.left - zi.clientLeft), dw: Math.abs(b.width - zi.clientWidth), dy: Math.abs(b.bottom - (r.bottom - zi.clientTop)), inDialog: !!it.bar.closest('dialog[open]') }; });
                add(`${name}: 확대 창에서도 바(위치·dialog 안)`, z && z.dx <= 1 && z.dw <= 1 && z.dy <= 1 && z.inDialog, { z });
                const s3 = [];
                for (let i = 0; i < 3; i++) { s3.push(await syncError(page, '#zoom-img', 20, 2400)); await sleep(470); }
                add(`${name}: 확대 창 동기화 오차 ≤ ${TOL}ms`, s3.every((x) => x && x.errMs <= TOL), { samples: s3 });
                await page.keyboard.press('Escape'); await sleep(200);
                const left = await page.evaluate(() => ({ zoomImg: !!document.getElementById('zoom-img'), orphan: [...document.querySelectorAll('dialog .gp-bar')].length }));
                add(`${name}: 확대 창 닫으면 바도 사라짐`, !left.zoomImg && left.orphan === 0, left);
              }
            }
            await ctx.close();
          }
        }
      } finally { server.close(); }
    }

    // ---- 대상 아닌 이미지·끄기·file:// ----
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gp-test-'));
    try {
      fs.mkdirSync(path.join(tmp, 'img'));
      fs.writeFileSync(path.join(tmp, 'img', 'anim.gif'), encodeGif({ ...demoFrames(), delayCs: 12, loop: 0 }));
      const one = demoFrames(); one.frames = one.frames.slice(0, 1);
      fs.writeFileSync(path.join(tmp, 'img', 'still.gif'), encodeGif({ ...one, delayCs: 12, loop: 0 }));
      fs.copyFileSync(path.join(ROOT, 'htmlfy/examples/example-report-img/before.png'), path.join(tmp, 'img', 'p.png'));
      // 읽기 권한 없는 GIF(N2): 빌드·주입이 예외로 끝나지 않고 그 GIF만 건너뛴다
      const locked = path.join(tmp, 'img', 'locked.gif');
      fs.writeFileSync(locked, encodeGif({ ...demoFrames(), delayCs: 12, loop: 0 }));
      fs.chmodSync(locked, 0o000);
      let lockedReadable = true; try { fs.readFileSync(locked); } catch (e) { lockedReadable = false; }
      const dataGif = 'data:image/gif;base64,' + encodeGif({ ...demoFrames(40, 20, 4), delayCs: 25, loop: 0 }).toString('base64');
      const doc = path.join(tmp, 'doc.html');
      fs.writeFileSync(doc, `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>t</title></head><body>
<p><img id="a" src="img/anim.gif" width="240" height="120" alt="a"></p>
<p><img id="s" src="img/still.gif" width="240" height="120" alt="s"></p>
<p><img id="o" src="img/anim.gif" data-gif-progress="off" width="240" height="120" alt="o"></p>
<p><img id="p" src="img/p.png" width="160" height="150" alt="p"></p>
<p><img id="d" src="${dataGif}" width="40" height="20" style="width:160px;height:80px" alt="d"></p>
<p><img id="l" src="img/locked.gif" width="240" height="120" alt="l"></p>
</body></html>`);
      const r = JSON.parse(require('child_process').execFileSync(process.execPath, [path.join(ROOT, 'htmlfy/scripts/add-gif-progress.cjs'), doc]).toString());
      add('주입: 움직이는 GIF만 manifest(한 프레임 GIF 제외)', r.injected && r.gifs['img/anim.gif'] && !r.gifs['img/still.gif'], { gifs: r.gifs });
      add('주입: 읽기 권한 없는 GIF는 건너뜀(예외 없음)', !lockedReadable && r.injected && !r.gifs['img/locked.gif'], { lockedReadable });
      const lb = gp.blockFor(tmp, '<img src="img/locked.gif">');
      add('blockFor: 읽기 권한 없는 GIF만 있으면 manifest 비움', lb.includes(gp.START) && lb.includes('id="gp-manifest">{}<'));
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      await page.goto('file://' + doc); await sleep(500);
      const st = await page.evaluate(() => ['a', 's', 'o', 'p', 'd', 'l'].map((id) => { const i = document.getElementById(id); return id + ':' + !!(i.__gp && i.__gp.bar); }).join(' '));
      add('file://: 움직이는 GIF·data URI에만 바(한 프레임·off·PNG·읽기 불가 없음)', st === 'a:true s:false o:false p:false d:true l:false', { st });
      const bp = await page.evaluate((u) => window.__gp.parse(new Uint8Array(u)), cut);
      add('파서: 잘린 이미지 기술자 → null(브라우저)', bp === null, { bp });
      // 동적 추가(나중에 생긴 img)
      const dyn = await page.evaluate(async () => { const im = document.createElement('img'); im.src = 'img/anim.gif'; im.width = 240; im.height = 120; document.body.appendChild(im); await new Promise((r) => setTimeout(r, 400)); return !!(im.__gp && im.__gp.bar && im.__gp.bar.classList.contains('gp-on')); });
      add('나중에 추가된 GIF에도 바', dyn);
      await ctx.close();
      // fetch는 같은 출처 GIF만(N5): manifest에 없는 절대 주소 GIF — 같은 출처는 읽어서 바, 다른 출처(localhost)는 요청하지 않고 바 없음
      {
        const { server, url } = await env.serveFile(doc);
        try {
          const sctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
          const sp = await sctx.newPage();
          const gifReq = [];
          sp.on('request', (q) => { if (/\.gif/i.test(q.url()) && q.resourceType() === 'fetch') gifReq.push(q.url()); });
          await sp.goto(url); await sleep(300);
          const same = new URL('img/anim.gif?same=1', url).href;
          const cross = same.replace('127.0.0.1', 'localhost').replace('same=1', 'cross=1');
          const so = await sp.evaluate(async ([a, c]) => {
            const mk = (src) => { const im = document.createElement('img'); im.src = src; im.width = 240; im.height = 120; document.body.prepend(im); return im; };
            const A = mk(a), C = mk(c);
            await new Promise((r) => setTimeout(r, 800));
            return { same: !!(A.__gp && A.__gp.bar), cross: !!(C.__gp && C.__gp.bar), crossLoaded: C.naturalWidth > 0 };
          }, [same, cross]);
          add('fetch: 같은 출처 GIF만 읽음(다른 출처는 요청·바 없음)', same.includes('127.0.0.1') && so.same && !so.cross && so.crossLoaded && gifReq.includes(same) && !gifReq.some((u) => u.includes('localhost')), { so, gifReq });
          await sctx.close();
        } finally { server.close(); }
      }
      // lookfy: 시안 목업(mock.img)이 GIF면 build가 부품을 넣고, 바가 목업 영역(.fp-stage) 높이·포인트 영역을 바꾸지 않음
      const lk = JSON.parse(fs.readFileSync(path.join(ROOT, 'lookfy/references/example-5.json'), 'utf8'));
      lk.variants[0].mock = { img: 'img/anim.gif', alt: '움직이는 시안', width: 240, height: 120 };
      lk.current = { ...lk.current, mock: { img: 'img/p.png', alt: '현재안', width: 160, height: 150 } };
      fs.writeFileSync(path.join(tmp, 'lk.json'), JSON.stringify(lk));
      require('child_process').execFileSync(process.execPath, [path.join(ROOT, 'lookfy/scripts/build.cjs'), path.join(tmp, 'lk.json'), path.join(tmp, 'lk.html')]);
      const lctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const lp = await lctx.newPage();
      await lp.goto('file://' + path.join(tmp, 'lk.html'));
      const lr = await lp.evaluate(async () => {
        const img = document.querySelector('.fp-stage img[src="img/anim.gif"]'); img.loading = 'eager'; img.scrollIntoView();
        await new Promise((r) => setTimeout(r, 600));
        const st = img.closest('.fp-stage'), it = img.__gp; if (!it || !it.bar) return { bar: false };
        const r = img.getBoundingClientRect(), b = it.bar.getBoundingClientRect(), sr = st.getBoundingClientRect();
        return { bar: true, inside: b.bottom <= r.bottom + 0.5 && b.top >= r.top, stageExtra: Math.round(sr.height - r.height), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      add('lookfy build: GIF 시안에 바(목업 영역 높이 불변·넘침 0)', lr.bar && lr.inside && lr.stageExtra <= 2 && lr.overflow <= 0, { lr });
      const lhtml = fs.readFileSync(path.join(tmp, 'lk.html'), 'utf8');
      add('lookfy build: manifest에 GIF 길이', lhtml.includes('"img/anim.gif":{"frames":20,"ms":2400,"loops":0}'));
      await lctx.close();
      // lookfy 검사 스크립트도 GIF 시안 문서에서 통과(시안 수·목업 글자 넘침·포인트 버튼)
      const runOk = (args) => { try { require('child_process').execFileSync(process.execPath, args, { stdio: 'pipe' }); return true; } catch (e) { return String(e.stdout || '') + String(e.stderr || ''); } };
      const cc = runOk([path.join(ROOT, 'lookfy/scripts/check-count.cjs'), path.join(tmp, 'lk.html'), '5']);
      const cf = runOk([path.join(ROOT, 'lookfy/scripts/check-focus.cjs'), path.join(tmp, 'lk.html'), path.join(tmp, 'lk-focus.png')]);
      add('lookfy GIF 시안 문서: check-count·check-focus 통과', cc === true && cf === true, cc === true && cf === true ? {} : { cc, cf });
      // GIF가 없으면 넣지 않고 기존 블록 제거
      fs.writeFileSync(doc, fs.readFileSync(doc, 'utf8').replace(/<p><img[^>]*\.gif[^>]*><\/p>\n?/g, '').replace(/<p><img id="d"[^>]*><\/p>\n?/, ''));
      const r2 = JSON.parse(require('child_process').execFileSync(process.execPath, [path.join(ROOT, 'htmlfy/scripts/add-gif-progress.cjs'), doc]).toString());
      add('GIF 없으면 부품 빼기', !r2.injected && !fs.readFileSync(doc, 'utf8').includes(gp.START));
    } finally {
      try { fs.chmodSync(path.join(tmp, 'img', 'locked.gif'), 0o644); } catch (e) {}
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  } finally { await browser.close(); }

  const ok = results.every((r) => r.ok);
  for (const r of results) console.log((r.ok ? 'ok   ' : 'FAIL ') + r.step + (r.ok && !r.samples ? '' : ' ' + JSON.stringify(Object.fromEntries(Object.entries(r).filter(([k]) => !['step', 'ok'].includes(k))))));
  console.log(JSON.stringify({ ok, passed: results.filter((r) => r.ok).length, total: results.length }));
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
