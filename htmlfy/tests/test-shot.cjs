#!/usr/bin/env node
// shot.cjs 넘침 판정 시험(2026-12-01 OPS-AGENCY-DECISION_DOC_SKILL-0014 QA FAIL 회귀 포함).
// 사용: node htmlfy/tests/test-shot.cjs   (playwright 필요, 없으면 exit 2)
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const env = require('../scripts/lib/skills-env.cjs');
const { shoot } = require('../scripts/shot.cjs');

const SR = 'position:absolute;width:1px;height:1px;overflow:hidden;white-space:nowrap';
const LONG = '아주아주 긴 한 줄 글자가 상자 밖으로 넘쳐서 잘립니다 정말 길게 길게';
const cases = {
  ok: ['pass', '짧은 글'],
  hidden: ['fail', `<div style="overflow:hidden;white-space:nowrap">${LONG}</div>`],
  ellipsis: ['fail', `<div style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${LONG}</div>`],
  clamp: ['fail', `<div style="display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden">${LONG} ${LONG}</div>`],
  outside: ['fail', `<div style="width:400px">${LONG}</div>`],
  imgcrop: ['pass', '<div style="overflow:hidden;height:40px"><svg width="400" height="200"><rect width="400" height="200" fill="teal"/></svg></div>'],
  // 숨김으로 볼 것(통과): 스크린리더 전용 패턴들
  srClipRect: ['pass', `보이는 글<span style="${SR};clip:rect(0 0 0 0)">${LONG}</span>`],
  srClipPath: ['pass', `보이는 글<span style="${SR};clip-path:inset(50%)">${LONG}</span>`],
  srOpacity: ['pass', `보이는 글<span style="position:absolute;left:-9999px;top:0;width:1px;height:1px;opacity:0">${LONG}</span>`],
  srNested: ['pass', `보이는 글<span style="${SR};clip:rect(0 0 0 0)"><b>${LONG}</b></span>`],
  // 숨김이 아닌 것(실패해야 함): QA FAIL 재현
  roundClipPath: ['fail', `<div style="clip-path:inset(0 round 8px)"><div style="overflow:hidden;white-space:nowrap;width:150px">${LONG}</div></div>`],
  displayContents: ['fail', `<div style="display:contents"><div style="overflow:hidden;white-space:nowrap;width:150px">${LONG}</div></div>`],
  zeroHeightParent: ['fail', `<div style="position:relative;height:0"><div style="position:absolute;top:0;overflow:hidden;white-space:nowrap;width:150px">${LONG}</div></div>`],
  button: ['fail', '<button style="width:60px;overflow:hidden;white-space:nowrap">아주 긴 버튼 글자</button>'],
  // 외부 요청: 미리 끊고 실패
  external: ['fail', '<img src="https://example.invalid/x.png" width="10" height="10" alt="">'],
};

(async () => {
  let browser;
  try { browser = await env.launchBrowser({ skill: 'htmlfy' }); } catch (e) { console.error('playwright 없음: ' + e.message); process.exit(2); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shot-test-'));
  const failed = [];
  try {
    for (const [id, [want, body]] of Object.entries(cases)) {
      const f = path.join(tmp, id + '.html');
      fs.writeFileSync(f, `<!doctype html><meta charset="utf-8"><style>body{font:16px sans-serif;margin:0;padding:10px}#c{width:200px;border:1px solid #999}</style><div id="c">${body}</div>`);
      const r = await shoot({ input: f, out: path.join(tmp, id + '.png'), selector: '#c', width: 600, height: 400, scale: 1, browser });
      const got = r.ok ? 'pass' : 'fail';
      const line = `${got === want ? 'ok  ' : 'FAIL'} ${id}: want=${want} got=${got}${r.externalRequests.length ? ' external=' + r.externalRequests.length : ''}`;
      console.log(line);
      if (got !== want) failed.push(id);
      if (got === 'fail' && fs.existsSync(path.join(tmp, id + '.png'))) failed.push(id + '(실패인데 png 저장됨)');
    }
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(JSON.stringify({ ok: failed.length === 0, cases: Object.keys(cases).length, failed }));
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
