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
const assets = path.join(__dirname, '..', 'assets');
const css = fs.readFileSync(path.join(assets, 'title-copy.css'), 'utf8').trim();
const js = fs.readFileSync(path.join(assets, 'title-copy.js'), 'utf8').trim();
const START = '<!-- htmlfy:title-copy:start -->';
const END = '<!-- htmlfy:title-copy:end -->';
const block = `${START}\n<style>\n${css}\n</style>\n<script>\n${js}\n</script>\n${END}`;

let html = fs.readFileSync(file, 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
function setMeta(name, value) {
  if (value === undefined) return;
  const tag = `<meta name="${name}" content="${esc(value)}">`;
  const re = new RegExp(`<meta name="${name}"[^>]*>`);
  if (re.test(html)) html = html.replace(re, tag);
  else if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, `${tag}\n</head>`);
  else throw new Error('no </head>');
}
setMeta('htmlfy-path', opt('--path'));
setMeta('htmlfy-repo', opt('--repo'));
const s = html.indexOf(START);
const e = html.indexOf(END);
if (s >= 0 && e > s) html = html.slice(0, s) + block + html.slice(e + END.length);
else if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, `${block}\n</head>`);
else throw new Error('no </head>');
fs.writeFileSync(file, html);
const hasPath = /<meta name="htmlfy-path"/.test(html);
console.log(JSON.stringify({ ok: true, file: path.resolve(file), htmlfyPath: hasPath, note: hasPath ? undefined : '경고: htmlfy-path meta가 없어 파일 이름만 복사된다(--path로 넣기)' }));
