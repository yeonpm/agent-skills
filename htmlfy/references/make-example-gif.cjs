#!/usr/bin/env node
// 예시 GIF 생성기(OPS-AGENCY-HTMLFY_SKILL-0002, 의존성 없음). GIF 진행 바 부품의 예시·시험용.
// 사용: node make-example-gif.cjs   → htmlfy/examples/example-report-img/progress-demo.gif, dcfy/examples/example-decisions-img/progress-demo.gif
// 그림: 공이 왼쪽→오른쪽으로 움직이고, 맨 위 4px 띠가 프레임 번호만큼 채워진다(시험이 이 띠로 GIF 재생 위치를 읽는다).
'use strict';
const fs = require('fs');
const path = require('path');

/** 최소 GIF89a 인코더: 프레임은 팔레트 색 번호 배열(Uint8Array w*h). */
function encodeGif({ width, height, palette, frames, delayCs, loop = 0 }) {
  const out = [];
  const u16 = (n) => out.push(n & 255, (n >> 8) & 255);
  const bits = Math.max(1, Math.ceil(Math.log2(palette.length)));
  const size = 1 << bits;
  out.push(...Buffer.from('GIF89a'));
  u16(width); u16(height);
  out.push(0x80 | 0x70 | (bits - 1), 0, 0);
  for (let i = 0; i < size; i++) { const c = palette[i] || [0, 0, 0]; out.push(c[0], c[1], c[2]); }
  if (loop != null) { out.push(0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1); u16(loop); out.push(0); }
  frames.forEach((px, fi) => {
    const d = Array.isArray(delayCs) ? delayCs[fi] : delayCs;
    out.push(0x21, 0xf9, 4, 0); u16(d); out.push(0, 0);
    out.push(0x2c); u16(0); u16(0); u16(width); u16(height); out.push(0);
    const min = Math.max(2, bits);
    out.push(min);
    const data = lzw(px, min);
    for (let i = 0; i < data.length; i += 255) { const c = data.slice(i, i + 255); out.push(c.length, ...c); }
    out.push(0);
  });
  out.push(0x3b);
  return Buffer.from(out);
}

function lzw(px, min) {
  const clear = 1 << min, eoi = clear + 1;
  let dict = new Map(), next = eoi + 1, cs = min + 1;
  const bytes = []; let acc = 0, n = 0;
  const emit = (code) => { acc |= code << n; n += cs; while (n >= 8) { bytes.push(acc & 255); acc >>= 8; n -= 8; } };
  emit(clear);
  let w = String(px[0]);
  for (let i = 1; i < px.length; i++) {
    const k = px[i], wk = w + ',' + k;
    if (dict.has(wk)) { w = wk; continue; }
    emit(w.includes(',') ? dict.get(w) : Number(w));
    if (next < 4096) { dict.set(wk, next++); if (next > (1 << cs) && cs < 12) cs++; }
    else { emit(clear); dict = new Map(); next = eoi + 1; cs = min + 1; }
    w = String(k);
  }
  emit(w.includes(',') ? dict.get(w) : Number(w));
  emit(eoi);
  if (n > 0) bytes.push(acc & 255);
  return bytes;
}

/** 예시 그림: 240×120, 20프레임 × 120ms = 2.4초 무한 반복 */
function demoFrames(W = 240, H = 120, N = 20) {
  const pal = [[246, 244, 251], [52, 47, 74], [95, 211, 196], [214, 51, 132], [210, 205, 226]];
  const frames = [];
  for (let f = 0; f < N; f++) {
    const px = new Uint8Array(W * H);
    const strip = Math.round(((f + 1) / N) * W);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let c = 0;
      if (y < 4) c = x < strip ? 3 : 4;            // 맨 위 프레임 띠(시험용)
      else if (y >= 76 && y < 80) c = 4;            // 바닥선
      const cx = 20 + (f / (N - 1)) * (W - 40), cy = 58, r = 14;
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) c = 2;
      if (y >= 92 && y < 104 && x >= 16 && x < 16 + Math.round(((f + 1) / N) * (W - 32))) c = 1;
      px[y * W + x] = c;
    }
    frames.push(px);
  }
  return { width: W, height: H, palette: pal, frames };
}

module.exports = { encodeGif, demoFrames };

if (require.main === module) {
  const root = path.join(__dirname, '..', '..');
  const gif = encodeGif({ ...demoFrames(), delayCs: 12, loop: 0 });
  for (const rel of ['htmlfy/examples/example-report-img/progress-demo.gif', 'dcfy/examples/example-decisions-img/progress-demo.gif']) {
    const f = path.join(root, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, gif);
    console.log(rel, gif.length, 'bytes');
  }
}
