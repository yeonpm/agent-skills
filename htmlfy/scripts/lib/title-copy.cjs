// 제목 복사 부품 공용 도우미(OPS-AGENCY-HTMLFY_SKILL-0001). htmlfy add-title-copy·lookfy build·dcfy build가 같이 쓴다.
// 부품 원본: htmlfy/assets/title-copy.css·js(세 스킬이 같은 파일을 인라인한다 — 복사 형식·토스트·키보드·폴백이 같다).
'use strict';
const fs = require('fs');
const path = require('path');
const { gitRoot } = require('./skills-env.cjs');

const ASSETS = path.join(__dirname, '..', '..', 'assets');
const START = '<!-- htmlfy:title-copy:start -->';
const END = '<!-- htmlfy:title-copy:end -->';

function parts() {
  return {
    css: fs.readFileSync(path.join(ASSETS, 'title-copy.css'), 'utf8').trim(),
    js: fs.readFileSync(path.join(ASSETS, 'title-copy.js'), 'utf8').trim(),
  };
}

/** <style>·<script>를 표시 주석으로 감싼 블록(문서 head에 한 번만 넣는다) */
function block() {
  const { css, js } = parts();
  return `${START}\n<style>\n${css}\n</style>\n<script>\n${js}\n</script>\n${END}`;
}

/** 출력 파일의 저장소 이름·저장소 안 경로(git 저장소가 아니면 파일 이름만) */
function locate(file, repoName) {
  const abs = path.resolve(file);
  const root = gitRoot(path.dirname(abs));
  if (!root) return { path: path.basename(abs), repo: repoName || '' };
  return { path: path.relative(root, abs).split(path.sep).join('/'), repo: repoName || path.basename(root) };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** htmlfy-path·htmlfy-repo meta 태그 */
function metas(loc) {
  return [`<meta name="htmlfy-path" content="${esc(loc.path)}">`, loc.repo ? `<meta name="htmlfy-repo" content="${esc(loc.repo)}">` : ''].filter(Boolean).join('\n');
}

module.exports = { START, END, parts, block, locate, metas, esc };
