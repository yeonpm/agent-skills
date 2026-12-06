#!/usr/bin/env node
// open.cjs 재열기 방지 회귀 테스트(브라우저 불필요, OPS-AGENCY-HTMLFY_SKILL-0004).
// 열기 명령을 기록 스크립트로 바꿔 실제로 몇 번 열었는지 센다.
// 사용: node htmlfy/tests/test-open-dedupe.cjs   (실패 시 exit 1)
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');

const OPEN = path.join(__dirname, '..', 'scripts', 'open.cjs');
const results = [];
const check = (name, ok, extra) => results.push({ name, ok: !!ok, ...(extra ? { extra } : {}) });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'open-dedupe-test-'));
try {
  const log = path.join(tmp, 'opened.log');
  const rec = path.join(tmp, 'recent.json');
  const fake = path.join(tmp, 'fake-open.sh');
  fs.writeFileSync(fake, '#!/bin/sh\necho "$1" >> "' + log + '"\n'); fs.chmodSync(fake, 0o755);
  const doc = path.join(tmp, 'doc.html'); fs.writeFileSync(doc, '<!doctype html><title>t</title>');
  const doc2 = path.join(tmp, 'doc2.html'); fs.writeFileSync(doc2, '<!doctype html><title>t2</title>');
  const cfgFile = path.join(tmp, 'config.json'); fs.writeFileSync(cfgFile, '{}');
  const baseEnv = { ...process.env, AGENT_SKILLS_OPEN_COMMAND: fake, AGENT_SKILLS_RECENT_OPENS: rec, AGENT_SKILLS_CONFIG: cfgFile, AGENT_SKILLS_HUB_URL: '' };
  delete baseEnv.AGENT_SKILLS_REOPEN_WINDOW_SEC;
  const run = (args, extraEnv) => {
    const r = spawnSync(process.execPath, [OPEN, ...args], { env: { ...baseEnv, ...(extraEnv || {}) }, encoding: 'utf8' });
    let out = null; try { out = JSON.parse(r.stdout); } catch {}
    return { code: r.status, out, err: r.stderr };
  };
  // 열기 명령은 분리 실행(detached)이라 기록이 늦게 생길 수 있다: 기대 수가 될 때까지 최대 3초 기다리고, 그 뒤 0.3초 더 봐서 넘치지 않는지 확인한다.
  const count = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).length : 0);
  const opened = (want) => {
    for (let t = 0; t < 30 && count() < want; t++) spawnSync('sleep', ['0.1']);
    spawnSync('sleep', ['0.3']);
    return count();
  };

  const a = run([doc]);
  check('first-open-opens', a.code === 0 && a.out && a.out.opened === true && opened(1) === 1, { a: a.out, err: a.err });
  const b = run([doc]);
  check('same-file-within-window-skipped', b.code === 0 && b.out && b.out.opened === false && b.out.skipped === 'recently-opened' && opened(1) === 1, { b: b.out });
  check('skip-message-on-stderr', /다시 열지 않는다/.test(b.err));
  const c = run([pathToFileURL(doc).href]);
  check('file-url-of-same-file-skipped', c.out && c.out.opened === false && opened(1) === 1, { c: c.out });
  const d = run([doc2]);
  check('different-file-opens', d.out && d.out.opened === true && opened(2) === 2, { d: d.out });
  const e = run([doc, '--force']);
  check('force-reopens', e.out && e.out.opened === true && opened(3) === 3, { e: e.out });
  const f = run([doc, '--print']);
  check('print-not-blocked-not-opened', f.out && f.out.opened === false && !f.out.skipped && opened(3) === 3, { f: f.out });
  const g = run(['http://127.0.0.1:9/x.html#a']);
  const h = run(['http://127.0.0.1:9/x.html#b']);
  check('same-url-ignoring-hash-skipped', g.out.opened === true && h.out.opened === false && opened(4) === 4, { g: g.out, h: h.out });
  const i = run([doc], { AGENT_SKILLS_REOPEN_WINDOW_SEC: '0' });
  check('window-0-disables', i.out && i.out.opened === true && opened(5) === 5, { i: i.out });
  // 기록이 창보다 오래됐으면 다시 연다
  const j0 = JSON.parse(fs.readFileSync(rec, 'utf8'));
  for (const k of Object.keys(j0)) j0[k] = Date.now() - 601 * 1000;
  fs.writeFileSync(rec, JSON.stringify(j0));
  const j = run([doc]);
  check('expired-record-reopens', j.out && j.out.opened === true && opened(6) === 6, { j: j.out });
  // 깨진 기록 파일은 무시하고 연다
  fs.writeFileSync(rec, '{broken');
  const k = run([doc2]);
  check('broken-record-file-tolerated', k.out && k.out.opened === true && opened(7) === 7, { k: k.out, err: k.err });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

const fails = results.filter((r) => !r.ok);
console.log(JSON.stringify({ ok: fails.length === 0, pass: results.length - fails.length, total: results.length, fails }, null, 2));
process.exit(fails.length ? 1 : 0);
