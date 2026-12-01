#!/usr/bin/env node
// htmlfy 예시 이미지 생성기: 가상의 메모 앱 검색 화면 "전"·"후"를 HTML로 그려 png로 캡처한다(실제 프로젝트와 무관).
// 결과: examples/example-report-img/{before,after}.png (320×300 CSS px, 2배). examples/example-report.html이 상대 경로로 넣는다.
// 실제 작업에서는 설명하는 대상 화면을 띄워(앱은 메모리 모드 등, 비밀값·개인정보·외부 이메일이 보이지 않게) 같은 shot.cjs로 캡처한다.
// 사용: node make-example-images.cjs
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { shoot } = require(path.join(__dirname, '..', 'scripts', 'shot.cjs'));

const css = `*{box-sizing:border-box;margin:0}body{background:#fff}
#s{width:320px;height:300px;background:#f6f7f9;color:#1f2430;font:13px/1.45 -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;overflow:hidden}
.top{height:44px;display:flex;align-items:center;padding:0 14px;background:#fff;border-bottom:1px solid #e4e7ec}.top b{font-size:16px}
.q{margin:10px 12px;padding:8px 12px;border-radius:8px;background:#fff;border:1px solid #2563eb}
.row{margin:8px 12px 0;padding:8px 12px;border-radius:8px;background:#fff;border:1px solid #e4e7ec}
.sub{font-size:11px;color:#667085}.hl{background:#fde68a;border-radius:3px;padding:0 2px}.empty{margin:28px 12px;text-align:center;color:#667085}`;
const screens = {
  before: `<div class="top"><b>메모 검색 (전)</b></div><div class="q">회의 자료</div><div class="empty">결과 없음<br><span class="sub">제목이 정확히 같아야 찾을 수 있습니다</span></div>`,
  after: `<div class="top"><b>메모 검색 (후)</b></div><div class="q">회의 자료</div><div class="row"><span class="hl">회의</span> 메모<div class="sub">본문: 발표 <span class="hl">자료</span> 준비</div></div><div class="row">주간 <span class="hl">회의</span> 안건<div class="sub">본문: 지난주 <span class="hl">자료</span> 검토</div></div><div class="row" style="border:0;background:none"><span class="sub">단어별·본문 검색 결과 2건</span></div>`,
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'htmlfy-ex-'));
  const outDir = path.join(__dirname, '..', 'examples', 'example-report-img');
  let ok = true;
  for (const [name, body] of Object.entries(screens)) {
    const src = path.join(tmp, name + '.html');
    fs.writeFileSync(src, `<!doctype html><meta charset="utf-8"><style>${css}</style><div id="s">${body}</div>`);
    const r = await shoot({ input: src, out: path.join(outDir, name + '.png'), selector: '#s', width: 360, height: 340, scale: 2 });
    console.log(name, r.ok ? 'ok' : 'FAIL', JSON.stringify(r.textOverflow));
    ok = ok && r.ok;
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
