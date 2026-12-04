// GIF 진행 바 부품 공용 도우미(OPS-AGENCY-HTMLFY_SKILL-0002). htmlfy add-gif-progress·lookfy build·dcfy build가 같이 쓴다.
// 부품 원본: htmlfy/assets/gif-progress.css·js. 문서에 GIF가 있을 때만 head에 표시 주석으로 감싸 인라인한다.
// 루프 길이는 빌드할 때 GIF 파일의 프레임 지연(Graphic Control Extension)을 읽어 합산하고 manifest(JSON)로 함께 넣는다.
// file://에서도 브라우저가 GIF 파일을 다시 읽을 필요가 없다.
'use strict';
const fs = require('fs');
const path = require('path');

const ASSETS = path.join(__dirname, '..', '..', 'assets');
const START = '<!-- htmlfy:gif-progress:start -->';
const END = '<!-- htmlfy:gif-progress:end -->';

/**
 * GIF 바이트에서 프레임 수·한 바퀴 길이(ms)·재생 횟수를 읽는다.
 * - 지연 0·1(1/100초 단위)은 100ms로 본다(Chrome 실측, Firefox는 알려진 동작·미측정).
 * - loops: 0 = 무한 반복, n = 총 재생 횟수(NETSCAPE 반복 값 + 1, 반복 확장이 없으면 1회).
 * GIF가 아니거나 깨졌으면 null.
 */
function parseGif(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (b.length < 13 || String.fromCharCode(b[0], b[1], b[2]) !== 'GIF') return null;
  let p = 13;
  if (b[10] & 0x80) p += 3 * (1 << ((b[10] & 7) + 1));
  let frames = 0, ms = 0, delay = null, loops = 1;
  const skipSub = () => { while (p < b.length) { const n = b[p++]; if (!n) return true; p += n; } return false; };
  while (p < b.length) {
    const t = b[p++];
    if (t === 0x3b) break;
    if (t === 0x21) {
      const label = b[p++];
      if (label === 0xf9 && b[p] >= 4) { delay = b[p + 2] | (b[p + 3] << 8); }
      else if (label === 0xff && b[p] === 11) {
        const id = String.fromCharCode(...b.subarray(p + 1, p + 12));
        if ((id === 'NETSCAPE2.0' || id === 'ANIMEXTS1.0') && b[p + 12] >= 3 && b[p + 13] === 1) {
          const n = b[p + 14] | (b[p + 15] << 8);
          loops = n === 0 ? 0 : n + 1;
        }
      }
      if (!skipSub()) return null;
    } else if (t === 0x2c) {
      if (p + 9 > b.length) return null;
      const packed = b[p + 8];
      p += 9;
      if (packed & 0x80) p += 3 * (1 << ((packed & 7) + 1));
      p += 1; // LZW 최소 코드 크기
      if (!skipSub()) return null;
      frames += 1;
      ms += (delay == null || delay <= 1 ? 10 : delay) * 10;
      delay = null;
    } else return null;
  }
  if (!frames) return null;
  return { frames, ms, loops };
}

/** 문서·데이터 문자열에서 상대 경로 GIF 주소를 찾는다(외부 주소·절대 경로·data URI 제외, data URI는 런타임이 직접 읽음). */
function findGifSrcs(text) {
  const out = new Set();
  const re = /[^"'\s()<>=,?#]+\.gif(?:[?#][^"'\s()<>,]*)?(?=["'\s)<>,]|$)/gi;
  let m;
  while ((m = re.exec(String(text)))) {
    const s = m[0];
    if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith('/') || s.startsWith('\\') || s.startsWith('//')) continue;
    out.add(s);
  }
  return [...out];
}

/** dir(출력 html 폴더) 기준으로 GIF를 읽어 manifest를 만든다. 움직이는 GIF(프레임 2개 이상)만 넣는다. */
function manifest(dir, srcs) {
  const m = {};
  for (const s of srcs) {
    let dec;
    try { dec = decodeURIComponent(s.split(/[?#]/)[0]); } catch (e) { continue; }
    const abs = path.resolve(dir, dec);
    if (!abs.startsWith(path.resolve(dir) + path.sep)) continue;
    // 읽을 수 없는 파일(EACCES 등)·깨진 GIF는 그 GIF만 건너뛴다(빌드를 멈추지 않음, 바 없음).
    let info = null;
    try {
      if (!fs.statSync(abs).isFile()) continue;
      info = parseGif(fs.readFileSync(abs));
    } catch (e) { continue; }
    if (info && info.frames > 1) m[s] = info;
  }
  return m;
}

function parts() {
  return {
    css: fs.readFileSync(path.join(ASSETS, 'gif-progress.css'), 'utf8').trim(),
    js: fs.readFileSync(path.join(ASSETS, 'gif-progress.js'), 'utf8').trim(),
  };
}

/** <style>·manifest·<script>를 표시 주석으로 감싼 블록 */
function block(man) {
  const { css, js } = parts();
  const json = JSON.stringify(man || {}).replace(/</g, '\\u003c');
  return `${START}\n<style>\n${css}\n</style>\n<script type="application/json" id="gp-manifest">${json}</script>\n<script>\n${js}\n</script>\n${END}`;
}

/**
 * 빌드용: 문서에 들어갈 텍스트(html·데이터 JSON)에서 GIF를 찾아 블록을 만든다.
 * GIF가 없으면 빈 문자열(부품을 넣지 않는다). data:image/gif URI만 있으면 manifest 없이 넣는다(런타임이 직접 읽음).
 */
function blockFor(dir, ...texts) {
  const all = texts.map(String).join('\n');
  const srcs = findGifSrcs(all);
  const hasDataGif = /data:image\/gif[;,]/i.test(all);
  if (!srcs.length && !hasDataGif) return '';
  return block(manifest(dir, srcs));
}

/** html 안 기존 블록을 바꾸거나 </head> 앞에 넣는다. 블록이 빈 문자열이면 기존 블록을 지운다. */
function inject(html, blk) {
  const s = html.indexOf(START);
  const e = html.indexOf(END);
  if (s >= 0 && e > s) return html.slice(0, s) + blk + html.slice(e + END.length).replace(blk ? /^/ : /^\n/, '');
  if (!blk) return html;
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, () => `${blk}\n</head>`);
  throw new Error('no </head>');
}

module.exports = { START, END, parseGif, findGifSrcs, manifest, parts, block, blockFor, inject };
