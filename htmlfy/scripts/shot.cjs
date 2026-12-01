#!/usr/bin/env node
// htmlfy 예시 이미지 캡처: HTML 파일(또는 로컬 주소)의 한 영역을 png로 저장하고, 저장 전에 이미지 안 글자 넘침을 검사한다.
// 문서에 넣을 예시 이미지(화면 캡처·도식·시안 렌더)를 만들 때 쓴다(2026-12-01 OPS-AGENCY-DECISION_DOC_SKILL-0014).
// 사용: node shot.cjs <입력.html | http://127.0.0.1:포트/경로> <출력.png> [--selector <CSS>] [--width 390] [--height 844] [--scale 2] [--dark] [--hide <CSS>]
//   --selector  캡처할 요소(기본: body 전체 = 전체 페이지). 넘침 검사도 이 요소 안만 본다.
//   --width/--height  뷰포트(기본 390×844, 휴대폰 폭). --scale  기기 배율(기본 2). --dark  다크 모드로 렌더. --hide  캡처 전 숨길 요소(예: 하단 고정 패널, 쉼표로 여러 개).
// 넘침(실패, png 저장 안 함):
//   - overflow가 visible이 아닌 상자에서 글자가 가로·세로로 넘침(scroll > client, auto·scroll 스크롤 상자 제외)
//   - 말줄임(text-overflow:ellipsis)·줄 수 제한(-webkit-line-clamp)으로 글자가 숨음
//   - 글자 줄이 캡처 영역 밖으로 나감(잘린 채 저장됨)
// 외부 요청(로컬 주소·file·data 외)이 있으면 실패. 입력 주소는 file·127.0.0.1·localhost·[::1]만 허용한다.
// 비밀값·개인정보·외부 이메일이 보이는 화면은 캡처하지 않는다(이 스크립트는 내용을 판단하지 않는다 — 캡처 전 확인은 작성자 몫).
'use strict';
const path = require('path');
const fs = require('fs');
const env = require('./lib/skills-env.cjs');

const LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|$)/i;

function parseArgs(argv) {
  const o = { width: 390, height: 844, scale: 2, selector: null, dark: false, hide: null, _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--selector') o.selector = argv[++i];
    else if (a === '--width') o.width = +argv[++i];
    else if (a === '--height') o.height = +argv[++i];
    else if (a === '--scale') o.scale = +argv[++i];
    else if (a === '--dark') o.dark = true;
    else if (a === '--hide') o.hide = argv[++i];
    else o._.push(a);
  }
  return o;
}

// 브라우저 안에서 실행: root 안 글자 넘침 목록
function findOverflow(sel) {
  const root = sel ? document.querySelector(sel) : document.body;
  if (!root) return { error: `selector 없음: ${sel}` };
  const rr = root.getBoundingClientRect();
  const out = [];
  const name = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].join('.') : '');
  const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const shown = (el) => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden'; };
  const all = [root, ...root.querySelectorAll('*')];
  for (const el of all) {
    if (!shown(el) || el instanceof SVGElement || hidden(el)) continue;
    const cs = getComputedStyle(el);
    const txt = (el.textContent || '').trim().slice(0, 30);
    const clipX = cs.overflowX === 'hidden' || cs.overflowX === 'clip';
    const clipY = cs.overflowY === 'hidden' || cs.overflowY === 'clip';
    const textInside = el.textContent && el.textContent.trim();
    if (textInside && ((clipX && el.scrollWidth > el.clientWidth + 1) || (clipY && el.scrollHeight > el.clientHeight + 1))) {
      // 이미지 크롭은 허용: 넘친 원인이 글자가 아니면 건너뜀
      const textOver = [...el.querySelectorAll('*'), el].some((c) => hasText(c) && (() => {
        const r = document.createRange(); r.selectNodeContents(c); const er = el.getBoundingClientRect();
        return [...r.getClientRects()].some((q) => q.width > 0 && (q.right > er.right + 1 || q.bottom > er.bottom + 1 || q.left < er.left - 1 || q.top < er.top - 1));
      })());
      if (textOver) out.push(`넘침 ${name(el)} "${txt}" sw${el.scrollWidth}/cw${el.clientWidth} sh${el.scrollHeight}/ch${el.clientHeight}`);
    }
    if (hasText(el) && cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.push(`말줄임 ${name(el)} "${txt}"`);
    if (hasText(el) && cs.webkitLineClamp && cs.webkitLineClamp !== 'none' && el.scrollHeight > el.clientHeight + 1) out.push(`줄 수 제한 ${name(el)} "${txt}"`);
  }
  // 캡처 영역 밖으로 나간 글자: 보이는 텍스트 노드만 본다(스크린리더 전용 .sr처럼 사실상 안 보이게 숨긴 글자는 제외).
  // 숨김 판정은 좁게(2026-12-01 QA FAIL): 요소(또는 조상)가 "사실상 면적 0"으로 가려졌을 때만.
  //   - display:none·visibility:hidden·opacity:0(dcfy .sr은 화면 밖 + opacity 0)
  //   - clip이 면적 0인 사각형(예: rect(0 0 0 0))
  //   - clip-path가 면적 0(inset(50%)·circle(0)·ellipse(0 0) 등)
  //   - 자기 상자가 1px 이하이면서 overflow hidden·clip이거나 clip이 걸림(.sr 패턴)
  //   둥근 카드 clip-path:inset(0 round 8px) 같은 일반 클립, display:contents(상자 0×0)는 숨김이 아니다.
  function zeroClip(v) {
    if (!v || v === 'auto') return false;
    const m = v.match(/rect\(([^)]*)\)/);
    if (!m) return false;
    const n = m[1].split(/[\s,]+/).map((x) => (x === 'auto' ? null : parseFloat(x)));
    const [t, r, b, l] = n;
    return (t != null && b != null && b <= t) || (l != null && r != null && r <= l);
  }
  function zeroClipPath(v) {
    if (!v || v === 'none') return false;
    if (/^inset\(\s*50%/.test(v)) return true;
    if (/^circle\(\s*0(px|%)?[\s)]/.test(v)) return true;
    if (/^ellipse\(\s*0(px|%)?\s+0(px|%)?[\s)]/.test(v) || /^ellipse\(\s*0(px|%)?[\s)]/.test(v)) return true;
    const poly = v.match(/^polygon\(([^)]*)\)/);
    if (poly) { const pts = poly[1].split(',').map((p) => p.trim().replace(/^(nonzero|evenodd)\s*/, '')).filter(Boolean); return new Set(pts).size <= 1; }
    return false;
  }
  function hidden(el) {
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return true;
      if (zeroClip(cs.clip) || zeroClipPath(cs.clipPath)) return true;
      if (cs.display === 'contents') continue; // 상자가 없어 크기 0×0 — 크기 검사 제외
      const r = e.getBoundingClientRect();
      const clipped = cs.overflowX === 'hidden' || cs.overflowX === 'clip' || cs.overflowY === 'hidden' || cs.overflowY === 'clip' || (cs.clip && cs.clip !== 'auto');
      if (r.width <= 1 && r.height <= 1 && clipped) return true;
    }
    return false;
  }
  if (sel) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (!n.textContent.trim() || hidden(n.parentElement)) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      if ([...r.getClientRects()].some((q) => q.width > 0 && (q.right > rr.right + 1 || q.bottom > rr.bottom + 1 || q.left < rr.left - 1 || q.top < rr.top - 1))) {
        out.push(`캡처 영역 밖 ${name(n.parentElement)} "${n.textContent.trim().slice(0, 30)}"`);
      }
    }
  }
  return { overflow: out, box: { w: Math.round(rr.width), h: Math.round(rr.height) } };
}

async function shoot(opts) {
  const { input, out, selector = null, width = 390, height = 844, scale = 2, dark = false, hide = null, browser: given } = opts;
  let url;
  if (LOCAL.test(input)) url = input;
  else if (/^[a-z][a-z0-9+.-]*:/i.test(input) && !/^file:/i.test(input)) throw new Error('입력은 HTML 파일 또는 127.0.0.1·localhost 주소만: ' + input);
  else { const f = path.resolve(input.replace(/^file:\/\//i, '')); if (!fs.existsSync(f)) throw new Error('입력 파일 없음: ' + f); url = 'file://' + f; }
  const browser = given || await env.launchBrowser({ skill: 'htmlfy' });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  const external = [], errors = [];
  // 외부 요청은 미리 끊고(2026-12-01 QA) 실패로도 판정한다 — 캡처 중 외부로 나가는 요청 0
  await page.route('**/*', (route) => { const u = route.request().url(); if (/^(file|data|blob|about):/.test(u) || LOCAL.test(u)) return route.continue(); external.push(u); return route.abort(); });
  page.on('pageerror', (e) => errors.push(String(e)));
  try {
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    if (hide) await page.addStyleTag({ content: `${hide}{display:none!important}` });
    const chk = await page.evaluate(findOverflow, selector);
    if (chk.error) throw new Error(chk.error);
    const ok = chk.overflow.length === 0 && external.length === 0 && errors.length === 0;
    if (ok) {
      fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
      if (selector) await page.locator(selector).first().screenshot({ path: out });
      else await page.screenshot({ path: out, fullPage: true });
    }
    return { ok, out: ok ? path.resolve(out) : null, size: chk.box, scale, textOverflow: chk.overflow, externalRequests: external, pageErrors: errors };
  } finally {
    await page.close();
    if (!given) await browser.close();
  }
}

module.exports = { shoot, findOverflow };

if (require.main === module) {
  const a = parseArgs(process.argv.slice(2));
  if (a._.length < 2) { console.error('usage: node shot.cjs <input.html|http://127.0.0.1:port/path> <out.png> [--selector css] [--width 390] [--height 844] [--scale 2] [--dark] [--hide css]'); process.exit(2); }
  shoot({ input: a._[0], out: a._[1], selector: a.selector, width: a.width, height: a.height, scale: a.scale, dark: a.dark, hide: a.hide })
    .then((r) => { console.log(JSON.stringify(r, null, 2)); process.exit(r.ok ? 0 : 1); })
    .catch((e) => { console.error('shot 실패: ' + e.message); process.exit(2); });
}
