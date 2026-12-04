#!/usr/bin/env node
// dcfy(구 decisionfy) 빌드: decisions.json → 단독 실행 HTML (템플릿 assets/template.html 고정).
// 사용: node build.cjs <decisions.json> [<출력.html>]
//   출력 생략 시 JSON과 같은 폴더·같은 이름의 .html.
// 하는 일: 스키마 점검(references/schema.md) → 원본 경로를 문서 허브 URL로 변환 → favicon data URI·데이터 주입.
'use strict';
const fs = require('fs');
const path = require('path');

const SKILL = path.resolve(__dirname, '..');
let env;
try { env = require(path.join(__dirname, '..', '..', 'htmlfy', 'scripts', 'lib', 'skills-env.cjs')); }
catch (e) { console.error('htmlfy 스킬이 이 스킬과 같은 폴더(예: ~/.claude/skills/htmlfy)에 있어야 한다: ' + e.message); process.exit(2); }
// 설정(환경 변수 > ~/.config/agent-skills/config.json > 기본값): 등록부 projectsJson, 허브 hubUrl(옛 DECISION_DOC_HUB), taskIdPattern.
const cfg = env.resolve({ skill: 'dcfy' });

function fail(msg) { console.error('build 실패: ' + msg); process.exit(1); }

const input = process.argv[2];
if (!input || !fs.existsSync(input)) { console.error('usage: node build.cjs <decisions.json> [out.html]'); process.exit(2); }
const out = path.resolve(process.argv[3] || input.replace(/\.json$/i, '') + '.html');

let data;
try { data = JSON.parse(fs.readFileSync(input, 'utf8')); } catch (e) { fail('JSON 파싱 오류 ' + e.message); }

// ---- 등록 프로젝트 (허브 URL 계산용) — 등록부가 없으면 현재 저장소·출력 파일 저장소 기준, 허브가 없으면 링크 자동 변환 생략 ----
const proj = env.loadProjects(cfg, [out]);
const { projects } = proj;
env.warnConfig(cfg, 'dcfy build', [env.projectsWarning(proj)]);
const hubUrl = env.makeHubUrl(cfg.values.hubUrl, projects);
const TASK_ID = env.taskIdRegex(cfg);

// ---- 스키마 점검 ----
const errs = [];
const warns = [];
const EXPLAIN = ['pros', 'cons', 'considerations'];
const RES_STATUS = ['decided', 'deferred', 'in_progress', 'done', 'blocked'];
const IMG_DATA = /^data:image\/(png|jpe?g|gif|webp|svg\+xml)[;,]/i;
const DATA_WARN_BYTES = 300 * 1024;
const meta = data.meta || (errs.push('meta 없음'), {});
['title', 'date', 'taskId'].forEach((k) => { if (!meta[k]) errs.push(`meta.${k} 필요`); });
if (meta.taskId && !TASK_ID.test(meta.taskId)) errs.push(`meta.taskId 형식 아님(설정 taskIdPattern ${TASK_ID.source})`);
const decs = Array.isArray(data.decisions) ? data.decisions : (errs.push('decisions 배열 필요'), []);
const ids = new Set();
decs.forEach((d, i) => {
  const at = `decisions[${i}]${d.id ? ' ' + d.id : ''}`;
  ['id', 'project', 'title'].forEach((k) => { if (!d[k]) errs.push(`${at}: ${k} 필요`); });
  if (ids.has(d.id)) errs.push(`${at}: id 중복`);
  ids.add(d.id);
  d.type = d.type || 'single';
  if (!['single', 'multi', 'text'].includes(d.type)) errs.push(`${at}: type은 single|multi|text`);
  d.urgency = d.urgency || 'normal';
  if (!['high', 'normal', 'low'].includes(d.urgency)) errs.push(`${at}: urgency는 high|normal|low`);
  if (d.type === 'text') {
    if (!Array.isArray(d.fields) || !d.fields.length) errs.push(`${at}: text 유형은 fields 필요`);
  } else {
    if (!Array.isArray(d.options) || !d.options.length) errs.push(`${at}: options 필요`);
    const keys = new Set();
    (d.options || []).forEach((o, j) => {
      if (!o.key || !o.label) errs.push(`${at}: options[${j}] key·label 필요`);
      if (String(o.key).startsWith('__')) errs.push(`${at}: options[${j}] key는 __로 시작할 수 없음`);
      if (keys.has(o.key)) errs.push(`${at}: options key 중복 ${o.key}`);
      keys.add(o.key);
      // 장점·단점·고려할 점: 문자열 또는 문자열 배열 → 배열로 정규화(빈 값 제거)
      EXPLAIN.forEach((k) => {
        if (o[k] == null) return;
        const arr = Array.isArray(o[k]) ? o[k] : [o[k]];
        if (!arr.every((x) => typeof x === 'string')) { errs.push(`${at}: options[${j}].${k}는 문자열 또는 문자열 배열`); return; }
        const clean = arr.map((x) => x.trim()).filter(Boolean);
        if (clean.length) o[k] = clean; else delete o[k];
      });
    });
    const recN = (d.options || []).filter((o) => o.recommended).length;
    if (d.type === 'single' && recN > 1) errs.push(`${at}: single 유형 추천은 1개`);
    if (recN && !d.recommendReason) errs.push(`${at}: 추천이 있으면 recommendReason(한 줄) 필요`);
    // 경고(빌드는 계속): 선택지 2개 이상인 결정의 추천안에는 설명(pros·cons·considerations) 1개 이상
    if ((d.options || []).length >= 2) {
      (d.options || []).filter((o) => o.recommended && !EXPLAIN.some((k) => o[k])).forEach((o) => {
        warns.push(`${at}: 추천안 "${o.label}"에 pros·cons·considerations가 없음`);
      });
    }
  }
  if (!Array.isArray(d.sources) || !d.sources.length) errs.push(`${at}: sources(원본 경로·링크) 1개 이상 필요`);
  if (d.resolution != null) checkResolution(d.resolution, at);
  checkMedia(d, at);
  (d.options || []).forEach((o, j) => checkMedia(o, `${at}: options[${j}]`));
  if (d.noImage != null && (typeof d.noImage !== 'string' || !d.noImage.trim())) errs.push(`${at}: noImage는 이미지가 의미 없는 사유(문자열)`);
});

// ---- 예시 이미지 기본 포함(2026-12-01 OPS-AGENCY-DECISION_DOC_SKILL-0014, 사용자 "lookfy dcfy htmlfy는 각 예시 이미지도 같이 넣으면 좋겠어") ----
// 미결(resolution 없음) 선택형 결정에 이미지(media type image)가 항목·선택지 어디에도 없고 noImage 사유도 없으면 경고 한 줄(빌드는 계속).
const hasImage = (d) => [d, ...(d.options || [])].some((o) => (o.media || []).some((m) => m && m.type === 'image'));
const imageless = decs.filter((d) => !d.resolution && d.type !== 'text' && !hasImage(d) && !d.noImage).map((d) => d.id);
if (imageless.length) {
  const head = `예시 이미지 없는 미결 결정 ${imageless.length}건 — 화면·시안·도식 이미지를 media로 붙이거나, 이미지가 의미 없으면 noImage에 사유`;
  if (imageless.length <= 8) warns.push(`${head}: ${imageless.join(', ')}`);
  else { // 많으면 요약(2026-12-01 QA): 프로젝트별 건수 + 앞 5개
    const by = {}; decs.filter((d) => imageless.includes(d.id)).forEach((d) => { by[d.project] = (by[d.project] || 0) + 1; });
    warns.push(`${head}. 프로젝트별 ${Object.entries(by).map(([k, v]) => `${k} ${v}`).join(' · ')}. 예: ${imageless.slice(0, 5).join(', ')} 외 ${imageless.length - 5}건(전체 목록은 출력 imagelessIds)`);
  }
}

// ---- media[] (2026-11-30 추가, 선택) — 결정 항목·선택지에 표·이미지 ----
// 표 { type:'table', columns?:[문자열], rows:[[문자열|숫자]], caption? }
// 이미지 { type:'image', src, alt(필수), caption?, width?(px) }
//   src: 문서(출력 html) 폴더 기준 상대 경로(하위 폴더 허용, .. 금지) 또는 data:image/(png|jpeg|gif|webp|svg+xml) URI.
//   http(s)·// 주소·절대 경로·file: 는 외부 요청·단독 실행 위반이라 빌드 실패.
function checkMedia(o, at) {
  if (o.media == null) return;
  if (!Array.isArray(o.media)) { errs.push(`${at}.media는 배열`); return; }
  o.media.forEach((m, k) => {
    const mat = `${at}.media[${k}]`;
    if (!m || typeof m !== 'object') { errs.push(`${mat}: 객체 필요`); return; }
    if (m.caption != null && typeof m.caption !== 'string') errs.push(`${mat}.caption은 문자열`);
    if (m.type === 'table') {
      if (m.columns != null && !(Array.isArray(m.columns) && m.columns.every((c) => typeof c === 'string'))) errs.push(`${mat}.columns는 문자열 배열`);
      if (!Array.isArray(m.rows) || !m.rows.length) { errs.push(`${mat}.rows(행 배열) 필요`); return; }
      m.rows.forEach((r, ri) => {
        if (!Array.isArray(r) || !r.every((c) => c == null || typeof c === 'string' || typeof c === 'number')) errs.push(`${mat}.rows[${ri}]는 문자열·숫자 배열`);
      });
    } else if (m.type === 'image') {
      if (typeof m.alt !== 'string' || !m.alt.trim()) errs.push(`${mat}.alt(대체 텍스트) 필요`);
      if (m.width != null && !(Number.isFinite(m.width) && m.width > 0)) errs.push(`${mat}.width는 양수(px)`);
      const src = typeof m.src === 'string' ? m.src.trim() : '';
      if (!src) { errs.push(`${mat}.src 필요`); return; }
      if (/^data:/i.test(src)) {
        if (!IMG_DATA.test(src)) errs.push(`${mat}.src data URI는 image/png·jpeg·gif·webp·svg+xml만`);
        else if (src.length > DATA_WARN_BYTES) warns.push(`${mat}: data URI ${Math.round(src.length / 1024)}KB — 큰 이미지는 문서 옆 상대 경로 권장`);
      } else if (/^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith('//') || src.startsWith('/') || src.startsWith('\\')) {
        errs.push(`${mat}.src는 문서 폴더 기준 상대 경로 또는 data:image URI만(외부 주소·절대 경로 금지): ${src}`);
      } else {
        // 디코드한 뒤 경로를 해석해 문서(출력 html) 폴더 안인지 확인한다 — %2e%2e·%2f·역슬래시 우회 차단
        const dir = path.resolve(path.dirname(out));
        let rel = src.split(/[?#]/)[0];
        let dec = null;
        try { dec = decodeURIComponent(rel); } catch (e) { errs.push(`${mat}.src의 % 인코딩이 잘못됨: ${src}`); }
        if (dec != null && /[\u0000-\u001f\u007f]/.test(dec)) { errs.push(`${mat}.src에 제어 문자(탭·줄바꿈 등)가 있음: ${JSON.stringify(src)}`); dec = null; }
        if (dec != null) {
          dec = dec.replace(/\\/g, '/');
          const abs = path.resolve(dir, dec);
          if (/^[a-z][a-z0-9+.-]*:/i.test(dec) || dec.startsWith('/') || (abs !== dir && !abs.startsWith(dir + path.sep))) {
            errs.push(`${mat}.src는 문서 폴더 안이어야 함(.. ·절대 경로·인코딩 우회 금지): ${src}`);
          } else if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
            errs.push(`${mat}.src 파일 없음(출력 html 폴더 기준): ${src}`);
          }
        }
      }
      m.src = src;
    } else errs.push(`${mat}.type은 table|image`);
  });
}

// ---- resolution (2026-11-20 추가, 선택) — 사용자가 답한 항목을 읽기 전용 확정 카드로 ----
// { status, decided_at?, response_doc?, user_answer, instruction?, actions?[{date, what, who?, evidence?}], result?, remaining? }
function checkResolution(r, at) {
  at += '.resolution';
  if (!r || typeof r !== 'object' || Array.isArray(r)) { errs.push(`${at}: 객체 필요`); return; }
  if (!RES_STATUS.includes(r.status)) errs.push(`${at}.status는 ${RES_STATUS.join('|')}`);
  if (typeof r.user_answer !== 'string' || !r.user_answer.trim()) errs.push(`${at}.user_answer(사용자 응답 원문) 필요`);
  ['decided_at', 'response_doc', 'instruction', 'result'].forEach((k) => { if (r[k] != null && typeof r[k] !== 'string') errs.push(`${at}.${k}는 문자열`); });
  if (r.remaining != null) {
    const arr = Array.isArray(r.remaining) ? r.remaining : [r.remaining];
    if (!arr.every((x) => typeof x === 'string')) errs.push(`${at}.remaining은 문자열 또는 문자열 배열`);
    else { const clean = arr.map((x) => x.trim()).filter(Boolean); if (clean.length) r.remaining = clean; else delete r.remaining; }
  }
  if (r.actions != null && !Array.isArray(r.actions)) { errs.push(`${at}.actions는 배열`); return; }
  (r.actions || []).forEach((a, j) => {
    const aat = `${at}.actions[${j}]`;
    if (!a || typeof a !== 'object') { errs.push(`${aat}: 객체 필요`); return; }
    ['date', 'what'].forEach((k) => { if (typeof a[k] !== 'string' || !a[k].trim()) errs.push(`${aat}.${k} 필요`); });
    if (a.who != null && typeof a.who !== 'string') errs.push(`${aat}.who는 문자열`);
    if (a.evidence == null) return;
    const ev = Array.isArray(a.evidence) ? a.evidence : [a.evidence];
    if (!ev.every((e) => (typeof e === 'string' && e.trim()) || (e && typeof e === 'object' && (e.label || e.path || e.url)))) { errs.push(`${aat}.evidence는 문자열 또는 {label,path?,url?} 배열`); return; }
    a.evidence = ev;
  });
}
// ---- todos[] 상세 필드 (2026-11-18 추가, 모두 선택 — 문자열만 있는 기존 todo도 그대로 통과) ----
// 문자열: what, why, done, eta, report, note / 문자열 또는 배열: steps, caution, where(문자열 또는 {label,url?,path?})
const TODO_STR = ['what', 'why', 'done', 'eta', 'report', 'note'];
const TODO_LIST = ['steps', 'caution'];
if (data.todos != null && !Array.isArray(data.todos)) errs.push('todos는 배열');
(Array.isArray(data.todos) ? data.todos : []).forEach((t, i) => {
  const at = `todos[${i}]`;
  if (!t || typeof t !== 'object') { errs.push(`${at}: 객체 필요`); return; }
  ['project', 'title'].forEach((k) => { if (!t[k]) errs.push(`${at}: ${k} 필요`); });
  TODO_STR.forEach((k) => { if (t[k] != null && typeof t[k] !== 'string') errs.push(`${at}.${k}는 문자열`); });
  TODO_LIST.forEach((k) => {
    if (t[k] == null) return;
    const arr = Array.isArray(t[k]) ? t[k] : [t[k]];
    if (!arr.every((x) => typeof x === 'string')) { errs.push(`${at}.${k}는 문자열 또는 문자열 배열`); return; }
    const clean = arr.map((x) => x.trim()).filter(Boolean);
    if (clean.length) t[k] = clean; else delete t[k];
  });
  if (t.where != null) {
    const arr = Array.isArray(t.where) ? t.where : [t.where];
    if (!arr.every((x) => typeof x === 'string' || (x && typeof x === 'object' && (x.label || x.url || x.path)))) errs.push(`${at}.where는 문자열 또는 {label,url?,path?} 배열`);
    else t.where = arr.filter((x) => typeof x !== 'string' || x.trim());
  }
});
if (errs.length) fail('\n- ' + errs.join('\n- '));
if (warns.length) console.error('build 경고 ' + warns.length + '건(빌드는 계속):\n- ' + warns.join('\n- '));

// ---- 허브 URL 채우기 ----
const fill = (s) => { if (s && !s.url && s.path) { const u = hubUrl(s.path); if (u) s.url = u; } };
decs.forEach((d) => (d.sources || []).forEach(fill));
// 확정 기록 증거: http(s) → 링크, 허브가 서빙하는 절대 경로 → 허브 링크, 그 밖(커밋 SHA·작업 ID·기타 경로) → 텍스트
decs.forEach((d) => {
  const r = d.resolution; if (!r) return;
  if (r.response_doc && !r.response_doc_url) { const u = hubUrl(r.response_doc); if (u) r.response_doc_url = u; }
  (r.actions || []).forEach((a) => {
    if (!a.evidence) return;
    a.evidence = a.evidence.map((e) => {
      const o = typeof e === 'string' ? { label: e.trim() } : { ...e };
      if (!o.url && !o.path && /^https?:\/\//.test(o.label || '')) o.url = o.label;
      if (!o.url && !o.path && path.isAbsolute(o.label || '')) o.path = o.label;
      fill(o);
      return o;
    });
  });
});
(data.todos || []).forEach((t) => {
  (t.sources || []).forEach(fill);
  (t.where || []).forEach((w) => { if (w && typeof w === 'object') fill(w); });
  if (!t.url && t.path) t.url = hubUrl(t.path) || undefined;
});

// 문서 자신의 경로·허브 URL
if (!meta.docPath) meta.docPath = out;
const selfUrl = hubUrl(out);

// ---- 주입 ----
const tpl = fs.readFileSync(path.join(SKILL, 'assets/template.html'), 'utf8');
const svg = fs.readFileSync(path.join(SKILL, 'assets/favicon.svg'), 'utf8').trim();
const favicon = 'data:image/svg+xml,' + encodeURIComponent(svg);
const json = JSON.stringify(data).replace(/</g, '\\u003c');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 제목 복사 부품(OPS-AGENCY-HTMLFY_SKILL-0001, htmlfy·lookfy와 같은 htmlfy/assets/title-copy.*): 제목·저장소 안 경로·허브 URL 복사
const titleCopy = require(path.join(__dirname, '..', '..', 'htmlfy', 'scripts', 'lib', 'title-copy.cjs'));
const tcLoc = titleCopy.locate(out);
// GIF 진행 바 부품(OPS-AGENCY-HTMLFY_SKILL-0002, htmlfy/assets/gif-progress.*): media에 GIF가 있을 때만 넣는다(확대 창 포함)
const gifProgress = require(path.join(__dirname, '..', '..', 'htmlfy', 'scripts', 'lib', 'gif-progress.cjs'));
const gpBlock = gifProgress.blockFor(path.dirname(path.resolve(out)), json);
const html = tpl
  .replace('__TITLE_COPY__', () => titleCopy.metas(tcLoc) + '\n' + titleCopy.block())
  .replace('__GIF_PROGRESS__', () => gpBlock)
  .replace('__TITLE__', () => esc(meta.title))
  .replace('__FAVICON__', () => favicon)
  .replace('__DATA__', () => json);

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(JSON.stringify({
  ok: true, out, hubUrl: selfUrl,
  decisions: decs.length, urgent: decs.filter((d) => d.urgency === 'high').length,
  byProject: decs.reduce((m, d) => ((m[d.project] = (m[d.project] || 0) + 1), m), {}),
  todos: (data.todos || []).length,
  media: decs.reduce((n, d) => n + (d.media || []).length + (d.options || []).reduce((m, o) => m + (o.media || []).length, 0), 0),
  images: decs.reduce((n, d) => n + [d, ...(d.options || [])].reduce((m, o) => m + (o.media || []).filter((x) => x.type === 'image').length, 0), 0),
  imagelessOpen: imageless.length,
  imagelessIds: imageless,
  explainedOptions: decs.reduce((n, d) => n + (d.options || []).filter((o) => EXPLAIN.some((k) => o[k])).length, 0),
  warnings: warns.length,
  resolved: decs.filter((d) => d.resolution).length,
  resolvedByStatus: decs.filter((d) => d.resolution).reduce((m, d) => ((m[d.resolution.status] = (m[d.resolution.status] || 0) + 1), m), {}),
}, null, 2));
