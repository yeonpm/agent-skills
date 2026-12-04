#!/usr/bin/env node
// add-title-copy.cjs 시험(OPS-AGENCY-HTMLFY_SKILL-0003 후속, 2026-12-05 결함 회귀 방지).
// 결함: 이미 넣은 부품(title-copy.js) 주석 안의 meta 예시를 진짜 meta로 착각해 head에 경로 meta를 넣지 않았다.
// 확인(브라우저 없이 node만): 진짜 meta(주석·script·style 밖, head 안)가 항목마다 정확히 1개인지, 부품 블록이 1개인지.
//   1 새 문서에 --path·--repo → meta 1개씩, 블록 1개
//   2 부품만 먼저 넣은(--path 없이) 문서에 --path → meta 1개(결함 사례)
//   3 다시 실행(값 바꿈) → meta 1개, 새 값, 블록 1개
//   4 본문 주석·script 문자열 안의 meta 예시는 건드리지 않음
//   5 진짜 meta가 2개 있던 문서 → 1개로 정리
//   6 --path 없이 실행 → 기존 meta 값 유지
//   7 출력 htmlfyPath가 진짜 meta 기준(부품 주석만 있으면 false)
// 사용: node htmlfy/tests/test-add-title-copy.cjs [검사할 add-title-copy.cjs]
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const SCRIPT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'scripts', 'add-title-copy.cjs'));
const { START } = require('../scripts/lib/title-copy.cjs');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'htmlfy-atc-'));
// 실행할 스크립트 옆의 lib를 쓰도록 사본 스크립트도 같은 폴더 구조에서 돌린다
const run = (f, ...a) => JSON.parse(execFileSync(process.execPath, [SCRIPT, f, ...a], { encoding: 'utf8' }).trim().split('\n').pop());
const strip = (h) => h.replace(/<!--[\s\S]*?-->/g, '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
function metas(h, name) {
  const s = strip(h); const head = s.slice(0, s.search(/<\/head>/i));
  return [...head.matchAll(new RegExp(`<meta\\s+name="${name}"\\s+content="([^"]*)"\\s*>`, 'g'))].map((m) => m[1]);
}
const blocks = (h) => h.split(START).length - 1;
const doc = (extraHead = '', body = '') => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>t</title>${extraHead}</head><body><h1>제목</h1>${body}</body></html>`;
const res = [];
const add = (n, ok, info = '') => res.push([n, !!ok, info]);
const file = (name, html) => { const f = path.join(T, name); fs.writeFileSync(f, html); return f; };

let f = file('1.html', doc());
run(f, '--path', 'docs/a.html', '--repo', 'r1');
let h = fs.readFileSync(f, 'utf8');
add('1 새 문서 meta 1개씩·블록 1개', metas(h, 'htmlfy-path').join() === 'docs/a.html' && metas(h, 'htmlfy-repo').join() === 'r1' && blocks(h) === 1, [metas(h, 'htmlfy-path'), blocks(h)]);

f = file('2.html', doc());
run(f);
let o = run(f, '--path', 'docs/b.html', '--repo', 'r2');
h = fs.readFileSync(f, 'utf8');
add('2 부품 먼저 → --path 넣으면 meta 1개(결함 사례)', metas(h, 'htmlfy-path').join() === 'docs/b.html' && metas(h, 'htmlfy-repo').join() === 'r2' && o.htmlfyPath === true, [metas(h, 'htmlfy-path'), o.htmlfyPath]);

o = run(f, '--path', 'docs/c.html', '--repo', 'r3');
h = fs.readFileSync(f, 'utf8');
add('3 다시 실행 → 1개·새 값·블록 1개', metas(h, 'htmlfy-path').join() === 'docs/c.html' && metas(h, 'htmlfy-repo').join() === 'r3' && blocks(h) === 1, [metas(h, 'htmlfy-path'), blocks(h)]);

const sample = '<!-- 예: <meta name="htmlfy-path" content="x.html"> --><script>var s=\'<meta name="htmlfy-path" content="y.html">\';</script>';
f = file('4.html', doc('', sample));
run(f, '--path', 'docs/d.html');
h = fs.readFileSync(f, 'utf8');
add('4 본문 주석·script 안 예시는 그대로', h.includes(sample) && metas(h, 'htmlfy-path').join() === 'docs/d.html', metas(h, 'htmlfy-path'));

f = file('5.html', doc('<meta name="htmlfy-path" content="old1.html"><meta name="htmlfy-path" content="old2.html">'));
run(f, '--path', 'docs/e.html');
h = fs.readFileSync(f, 'utf8');
add('5 중복 meta → 1개', metas(h, 'htmlfy-path').join() === 'docs/e.html' && !h.includes('old2.html') && !h.includes('old1.html'), metas(h, 'htmlfy-path'));

f = file('6.html', doc('<meta name="htmlfy-path" content="keep.html">'));
run(f); run(f);
h = fs.readFileSync(f, 'utf8');
add('6 --path 없이 실행 → 기존 값 유지', metas(h, 'htmlfy-path').join() === 'keep.html' && blocks(h) === 1, metas(h, 'htmlfy-path'));

f = file('7.html', doc());
o = run(f);
add('7 부품 주석만 있으면 htmlfyPath=false', o.htmlfyPath === false && metas(fs.readFileSync(f, 'utf8'), 'htmlfy-path').length === 0, o.htmlfyPath);

for (const [n, ok, i] of res) console.log((ok ? 'ok   ' : 'FAIL ') + n, JSON.stringify(i));
const ok = res.every((r) => r[1]);
console.log(JSON.stringify({ ok, cases: res.length, script: SCRIPT }));
process.exit(ok ? 0 : 1);
