#!/usr/bin/env node
// 문서를 사용자 브라우저로 띄운다(OS별 명령 또는 설정 openCommand).
// 사용: node open.cjs <URL | 문서 파일> [--serve] [--print] [--skill dcfy|lookfy|htmlfy]
//   URL이면 그대로 연다.
//   파일이면: 허브(hubUrl)가 설정돼 있고 응답하며 등록 프로젝트의 docs/·knowledge/ 아래 파일이면 허브 URL,
//            아니면 file:// URL로 연다.
//   --serve: 허브 대신 그 파일 폴더를 임시 로컬 서버(127.0.0.1, 빈 포트)로 서빙해 연다. 보안 컨텍스트라
//            클립보드 '복사' 버튼(dcfy·lookfy)이 동작한다. Ctrl+C(또는 프로세스 종료)까지 서버가 떠 있으므로 백그라운드로 실행한다.
//   --print: 열지 않고 결정한 URL·명령만 출력한다.
//   --force: 최근 연 기록을 무시하고 다시 연다.
//   같은 문서(같은 파일 또는 같은 URL)를 10분 안에 다시 열지 않는다(문서가 크롬에 두 번 열리는 문제, OPS-AGENCY-HTMLFY_SKILL-0004).
//            기록: ~/.cache/agent-skills/recent-opens.json(환경 변수 AGENT_SKILLS_RECENT_OPENS로 바꿀 수 있음),
//            간격: 환경 변수 AGENT_SKILLS_REOPEN_WINDOW_SEC(초, 기본 600, 0이면 막지 않음). 건너뛰면 opened:false, skipped:'recently-opened'.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { pathToFileURL, fileURLToPath } = require('url');
const env = require('./lib/skills-env.cjs');

const args = process.argv.slice(2);
const skillAt = args.indexOf('--skill');
const skill = skillAt >= 0 ? args[skillAt + 1] : undefined;
const target = args.find((a, i) => !a.startsWith('--') && (skillAt < 0 || i !== skillAt + 1));
if (!target) { console.error('usage: node open.cjs <URL | file> [--serve] [--print] [--skill <name>]'); process.exit(2); }
const print = args.includes('--print');
const serve = args.includes('--serve');
const force = args.includes('--force');

// ── 최근 연 기록(같은 문서 재열기 방지) ──
const RECENT_FILE = process.env.AGENT_SKILLS_RECENT_OPENS || path.join(os.homedir(), '.cache', 'agent-skills', 'recent-opens.json');
// 빈 값·숫자 아님·음수는 설정하지 않은 것으로 본다(600초). 0이면 막지 않는다.
const WINDOW_MS = (() => { const raw = (process.env.AGENT_SKILLS_REOPEN_WINDOW_SEC || '').trim(); const v = raw === '' ? NaN : Number(raw); return (Number.isFinite(v) && v >= 0 ? v : 600) * 1000; })();
function readRecent() { try { const j = JSON.parse(fs.readFileSync(RECENT_FILE, 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; } }
function writeRecent(rec) {
  try {
    fs.mkdirSync(path.dirname(RECENT_FILE), { recursive: true });
    const tmp = RECENT_FILE + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(rec, null, 1));
    fs.renameSync(tmp, RECENT_FILE);
  } catch (e) { console.error('최근 연 기록 저장 실패(' + RECENT_FILE + '): ' + e.message); }
}
// 같은 문서를 가리키는 키: 파일이면 실제 경로(허브 URL·file:// 어느 쪽으로 열어도 같은 키), URL이면 해시를 뺀 URL.
// 허브 URL(<hubUrl>/f/<project-id>/<경로>)이면 등록부로 파일 경로를 되찾는다. 프로젝트 밖으로 나가는 경로는 무시.
function hubUrlToPath(cfg, url) {
  const hub = (cfg.values.hubUrl || '').replace(/\/$/, '');
  if (!hub || !url || !url.startsWith(hub + '/f/')) return null;
  try {
    const segs = url.slice(hub.length + 3).split(/[?#]/)[0].split('/').map(decodeURIComponent);
    const id = segs.shift();
    const proj = env.loadProjects(cfg).projects.find((x) => x.id === id);
    if (!proj || !segs.length) return null;
    const root = path.resolve(proj.path), abs = path.resolve(root, ...segs);
    return abs.startsWith(root + path.sep) ? abs : null;
  } catch { return null; }
}
function keysFor(abs, url, cfg) {
  const keys = new Set();
  if (!abs && cfg) abs = hubUrlToPath(cfg, url);
  if (abs) { try { keys.add('file:' + fs.realpathSync(abs)); } catch { keys.add('file:' + abs); } }
  if (/^file:/i.test(url)) { try { const p = fileURLToPath(url.split('#')[0]); keys.add('file:' + (fs.existsSync(p) ? fs.realpathSync(p) : p)); } catch {} }
  else if (url) keys.add('url:' + url.split('#')[0]);
  return [...keys];
}

(async () => {
  const cfg = env.resolve({ skill });
  env.warnConfig(cfg, 'open');
  let url, via, server = null, abs = null;
  if (/^https?:\/\//.test(target) || /^file:/.test(target)) { url = target; via = 'url'; }
  else {
    abs = path.resolve(target);
    if (!fs.existsSync(abs)) { console.error('파일 없음: ' + abs); process.exit(2); }
    if (serve) {
      ({ server, url } = await env.serveFile(abs));
      via = 'temporary-server';
    } else {
      const hub = cfg.values.hubUrl;
      const hubState = hub ? await env.probe(hub + '/') : { ok: false, reason: 'not-configured' };
      const hubLink = hubState.ok ? env.makeHubUrl(hub, env.loadProjects(cfg, [abs]).projects)(abs) : null;
      if (hubLink) { url = hubLink; via = 'hub'; }
      else {
        url = pathToFileURL(abs).href; via = 'file';
        if (hub && !hubState.ok) console.error(`허브(${hub}) 응답 없음(${hubState.reason || hubState.status}) → file://로 연다.` + (cfg.values.hubStartCommand ? ` 허브 시작: ${cfg.values.hubStartCommand}` : ''));
        else if (hub) console.error('허브가 서빙하지 않는 위치(등록 프로젝트의 docs/·knowledge/ 밖) → file://로 연다.');
      }
    }
  }
  // 임시 서버는 매번 새 주소라 기록하지 않는다(열지 않으면 서버를 띄운 의미가 없다).
  const keys = server ? [] : keysFor(abs, url, cfg);
  const now = Date.now();
  const rec = readRecent();
  // 미래 시각(시계 되돌림·손으로 고친 기록)과 오래된 기록은 버린다.
  for (const k of Object.keys(rec)) if (!(typeof rec[k] === 'number' && rec[k] <= now && now - rec[k] < Math.max(WINDOW_MS, 600000))) delete rec[k];
  const hit = !print && !force && WINDOW_MS > 0 ? keys.find((k) => now - rec[k] < WINDOW_MS) : undefined;
  if (hit) {
    const lastOpenedAt = new Date(rec[hit]).toISOString();
    console.log(JSON.stringify({ url, via, opened: false, skipped: 'recently-opened', lastOpenedAt, windowSec: WINDOW_MS / 1000, key: hit, hint: '다시 열려면 --force' }, null, 2));
    console.error(`같은 문서를 ${Math.round((now - rec[hit]) / 1000)}초 전에 열었다 → 다시 열지 않는다(이미 열린 탭을 쓰세요, 강제로 열기: --force).`);
    return;
  }
  const command = print ? env.openArgs(cfg, url) : env.openUrl(cfg, url);
  if (!print && keys.length) { for (const k of keys) rec[k] = now; writeRecent(rec); }
  console.log(JSON.stringify({ url, via, opened: !print, command, openCommandSource: cfg.sources.openCommand }, null, 2));
  if (server) {
    if (print) { server.close(); return; }
    console.error('임시 서버 실행 중: ' + url + ' (종료: Ctrl+C)');
    const stop = () => { server.close(); process.exit(0); };
    process.on('SIGINT', stop); process.on('SIGTERM', stop);
  }
})().catch((e) => { console.error(e); process.exit(2); });
