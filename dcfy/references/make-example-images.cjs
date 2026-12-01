#!/usr/bin/env node
// dcfy 예시 이미지 생성기: 가상의 메모 앱 기능 화면 3개(검색·알림·다크모드)를 HTML로 그려 png로 캡처한다(실제 프로젝트와 무관).
// 결과: examples/example-decisions-img/feature-{search,notify,dark}.png (300×230 CSS px, 2배).
// references/example-decisions.json의 EX-FEATURES 선택지 media가 이 파일을 가리킨다(경로는 출력 html인 examples/ 기준).
// 캡처는 htmlfy scripts/shot.cjs(이미지 안 글자 넘침 검사 후 저장). 실제 작업에서는 대상 앱 화면·시안·도식을 같은 스크립트로 캡처한다.
// 사용: node make-example-images.cjs  → 이어서 node ../scripts/build.cjs example-decisions.json ../examples/example-decisions.html
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { shoot } = require(path.join(__dirname, '..', '..', 'htmlfy', 'scripts', 'shot.cjs'));

const base = (dark) => `*{box-sizing:border-box;margin:0}body{background:${dark ? '#111418' : '#fff'}}
#s{width:300px;height:230px;background:${dark ? '#181c22' : '#f6f7f9'};color:${dark ? '#e6e8eb' : '#1f2430'};font:13px/1.45 -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;overflow:hidden;position:relative}
.top{height:44px;display:flex;align-items:center;padding:0 14px;background:${dark ? '#20252c' : '#fff'};border-bottom:1px solid ${dark ? '#2c333c' : '#e4e7ec'}}
.top b{font-size:16px;flex:1}.row{margin:8px 12px 0;padding:8px 12px;border-radius:8px;background:${dark ? '#20252c' : '#fff'};border:1px solid ${dark ? '#2c333c' : '#e4e7ec'}}
.sub{font-size:11px;color:${dark ? '#9aa3ae' : '#667085'}}.hl{background:#fde68a;color:#1f2430;border-radius:3px;padding:0 2px}`;
const screens = {
  'feature-search': { dark: false, body: `<div class="top"><b>메모</b></div><div class="row" style="border-color:#2563eb">검색: 회의</div><div class="row"><span class="hl">회의</span> 메모<div class="sub">다음 주 화요일 10시</div></div><div class="row">주간 <span class="hl">회의</span> 안건<div class="sub">결과 3건 중 2건</div></div>` },
  'feature-notify': { dark: false, body: `<div class="top"><b>메모</b></div><div class="row" style="background:#eff6ff;border-color:#93c5fd">알림 · 오늘 9:00<div class="sub">장보기 목록 — 우유, 달걀</div></div><div class="row">회의 메모<div class="sub">알림: 화요일 9:50</div></div>` },
  'feature-dark': { dark: true, body: `<div class="top"><b>메모</b><span class="sub">다크 모드</span></div><div class="row">장보기 목록<div class="sub">우유, 달걀, 두부</div></div><div class="row">회의 메모<div class="sub">다음 주 화요일 10시</div></div>` },
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dcfy-ex-'));
  const outDir = path.join(__dirname, '..', 'examples', 'example-decisions-img');
  let ok = true;
  for (const [name, s] of Object.entries(screens)) {
    const src = path.join(tmp, name + '.html');
    fs.writeFileSync(src, `<!doctype html><meta charset="utf-8"><style>${base(s.dark)}</style><div id="s">${s.body}</div>`);
    const r = await shoot({ input: src, out: path.join(outDir, name + '.png'), selector: '#s', width: 340, height: 270, scale: 2 });
    console.log(name, r.ok ? 'ok' : 'FAIL', JSON.stringify(r.textOverflow));
    ok = ok && r.ok;
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
