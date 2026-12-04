#!/usr/bin/env node
// htmlfy 문서에 GIF 진행 바 부품(assets/gif-progress.css·js)을 인라인으로 넣는다(OPS-AGENCY-HTMLFY_SKILL-0002).
// 사용: node add-gif-progress.cjs <문서.html>
// - 문서 안 상대 경로 GIF를 찾아 프레임 지연을 읽고(한 바퀴 길이·반복 횟수) manifest로 함께 넣는다 → file://에서도 동작.
// - 표시 주석 <!-- htmlfy:gif-progress:start --> … end --> 사이를 최신 부품으로 바꾼다(여러 번 실행해도 하나만 남는다).
// - GIF가 없으면 넣지 않고, 전에 넣은 블록이 있으면 지운다. GIF를 바꾸거나 추가했으면 다시 실행한다.
'use strict';
const fs = require('fs');
const path = require('path');

const file = process.argv[2];
if (!file || !fs.existsSync(file)) {
  console.error('usage: node add-gif-progress.cjs <doc.html>');
  process.exit(2);
}
const gp = require('./lib/gif-progress.cjs');
const html = fs.readFileSync(file, 'utf8');
const s = html.indexOf(gp.START), e = html.indexOf(gp.END);
const body = s >= 0 && e > s ? html.slice(0, s) + html.slice(e + gp.END.length) : html;
const dir = path.dirname(path.resolve(file));
const srcs = gp.findGifSrcs(body);
const man = gp.manifest(dir, srcs);
const blk = gp.blockFor(dir, body);
fs.writeFileSync(file, gp.inject(html, blk));
const missing = srcs.filter((x) => !man[x]);
console.log(JSON.stringify({ ok: true, file: path.resolve(file), injected: !!blk, gifs: man, notAnimatedOrMissing: missing.length ? missing : undefined }));
