#!/usr/bin/env node
// htmlfy 문서에 제목 복사 부품(assets/title-copy.css·js)을 인라인으로 넣는다(OPS-AGENCY-HTMLFY_SKILL-0001).
// 사용: node add-title-copy.cjs <문서.html> --path <저장소 안 경로> [--repo <저장소 이름>]
//   예: node add-title-copy.cjs ~/repo/docs/research/2026-12-03-x.html --path docs/research/2026-12-03-x.html --repo sogon
// - 표시 주석 <!-- htmlfy:title-copy:start --> … end --> 사이를 최신 부품으로 바꾼다(여러 번 실행해도 하나만 남는다).
// - <meta name="htmlfy-path">·<meta name="htmlfy-repo">를 넣거나 값을 바꾼다. --path가 없으면 기존 meta를 그대로 둔다.
'use strict';
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const file = args[0];
const opt = (name) => { const i = args.indexOf(name); return i > 0 ? args[i + 1] : undefined; };
if (!file || !fs.existsSync(file)) {
  console.error('usage: node add-title-copy.cjs <doc.html> --path <repo-relative path> [--repo <name>]');
  process.exit(2);
}
const tc = require('./lib/title-copy.cjs');
const { START, END } = tc;
const block = tc.block();

let html = fs.readFileSync(file, 'utf8');
const esc = tc.esc;
// 주석·<script>·<style> 안은 글자 수를 유지한 채 공백으로 가린 사본에서만 meta를 찾는다.
// (2026-12-05 결함: 이미 넣은 부품 주석 안의 meta 예시를 진짜 meta로 착각해 head에 넣지 않음, OPS-AGENCY-HTMLFY_SKILL-0003 후속)
function masked(src) {
  const blank = (m) => m.replace(/[^\n]/g, ' ');
  return src.replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (m, a, b, c) => a + blank(b) + c)
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, a, b, c) => a + blank(b) + c);
}
function realMetas(name) {
  const m = masked(html);
  const headEnd = m.search(/<\/head>/i);
  const re = new RegExp(`<meta\\s+name=["']${name}["'][^>]*>`, 'gi');
  const out = [];
  let x;
  while ((x = re.exec(m))) if (headEnd < 0 || x.index < headEnd) out.push([x.index, x[0].length]);
  return out;
}
function setMeta(name, value) {
  if (value === undefined) return;
  const tag = `<meta name="${name}" content="${esc(value)}">`;
  const found = realMetas(name);
  if (found.length) {
    // 뒤에서부터 지워 위치가 어긋나지 않게 하고, 첫 번째 자리에 새 값 하나만 남긴다.
    for (let i = found.length - 1; i >= 0; i--) {
      const [at, len] = found[i];
      html = html.slice(0, at) + (i === 0 ? tag : '') + html.slice(at + len);
    }
  } else {
    const m = masked(html);
    const at = m.search(/<\/head>/i);
    if (at < 0) throw new Error('no </head>');
    html = html.slice(0, at) + `${tag}\n` + html.slice(at);
  }
}
setMeta('htmlfy-path', opt('--path'));
setMeta('htmlfy-repo', opt('--repo'));
const s = html.indexOf(START);
const e = html.indexOf(END);
if (s >= 0 && e > s) html = html.slice(0, s) + block + html.slice(e + END.length);
else if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, `${block}\n</head>`);
else throw new Error('no </head>');
fs.writeFileSync(file, html);
const hasPath = realMetas('htmlfy-path').length > 0;
console.log(JSON.stringify({ ok: true, file: path.resolve(file), htmlfyPath: hasPath, note: hasPath ? undefined : '경고: htmlfy-path meta가 없어 파일 이름만 복사된다(--path로 넣기)' }));
