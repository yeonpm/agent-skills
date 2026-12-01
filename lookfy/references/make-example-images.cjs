#!/usr/bin/env node
// lookfy 예시 이미지 생성기: 가상의 메모 앱 "현재 화면"을 HTML로 그려 png로 캡처한다(실제 화면 캡처 대신 쓰는 예시, 실제 프로젝트와 무관).
// 결과: examples/img/example-current.png (360×480 CSS px, 2배 = 720×960). example-5/30의 current.mock.img가 이 파일을 가리킨다.
// 캡처는 htmlfy scripts/shot.cjs(이미지 안 글자 넘침 검사 후 저장)를 쓴다. 실제 작업에서는 대상 앱 화면을 메모리 모드 등으로 띄워 같은 스크립트로 캡처한다.
// 사용: node make-example-images.cjs
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { shoot } = require(path.join(__dirname, '..', '..', 'htmlfy', 'scripts', 'shot.cjs'));

const notes = [['장보기 목록', '우유, 달걀, 두부, 대파'], ['회의 메모', '다음 주 화요일 10시 기획 회의'], ['읽을 책', '소설 두 권, 에세이 한 권'], ['운동 기록', '걷기 40분, 스트레칭 10분'], ['아이디어', '주말 사진 정리 방법']];
const html = `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{background:#fff}
#screen{width:360px;height:480px;background:#f6f7f9;font:14px/1.45 -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#1f2430;position:relative;overflow:hidden}
.top{height:56px;background:#fff;border-bottom:1px solid #e4e7ec;display:flex;align-items:center;padding:0 20px}
.top h1{font-size:20px;font-weight:700;flex:1}
.plus{position:absolute;left:300px;top:10px;width:40px;height:36px;border-radius:8px;background:#eef1f5;font-size:22px;line-height:36px;text-align:center;color:#1f2430}
ul{list-style:none;padding:16px 16px 0}
li{background:#fff;border:1px solid #e4e7ec;border-radius:10px;padding:8px 14px;margin-bottom:8px;height:56px}
li b{display:block;font-size:14px}li span{display:block;font-size:12px;color:#667085}
</style><div id="screen"><div class="top"><h1>메모</h1></div><div class="plus" aria-label="새 메모">+</div>
<ul>${notes.map(([t, s]) => `<li><b>${t}</b><span>${s}</span></li>`).join('')}</ul></div>`;

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lookfy-ex-'));
  const src = path.join(tmp, 'current.html');
  fs.writeFileSync(src, html);
  const out = path.join(__dirname, '..', 'examples', 'img', 'example-current.png');
  const r = await shoot({ input: src, out, selector: '#screen', width: 400, height: 520, scale: 2 });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
