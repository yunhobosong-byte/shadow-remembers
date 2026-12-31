// =====================================================================
// 픽셀 그림 (고해상도판: 한 칸 24픽셀) — 이미지 파일 없이 코드로 한 점씩
//  빛은 왼쪽 위에서 비춘다고 보고 밝은 면 · 그림자 면을 나눠 칠함
// =====================================================================
(function () {
  'use strict';
  const S = G.spr = {};
  const R = 24; // 한 칸
  function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return { c, x }; }
  const px = (x, X, Y, col) => { x.fillStyle = col; x.fillRect(X | 0, Y | 0, 1, 1); };
  const rect = (x, X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X | 0, Y | 0, w | 0, h | 0); };
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const hx = (hex, f) => { const [r, g, b] = rgb(hex); return '#' + [r, g, b].map((v) => (G.clamp(v * f, 0, 255) | 0).toString(16).padStart(2, '0')).join(''); };
  const sh = (hex, f) => { const [r, g, b] = rgb(hex); return `rgb(${G.clamp(r * f, 0, 255) | 0},${G.clamp(g * f, 0, 255) | 0},${G.clamp(b * f, 0, 255) | 0})`; };
  // 공 모양 덩어리 (빛 방향으로 밝게, 테두리 어둡게)
  function blob(x, cx, cy, rx, ry, base, r, rough) {
    for (let Y = Math.floor(cy - ry - 1); Y <= cy + ry + 1; Y++) for (let X = Math.floor(cx - rx - 1); X <= cx + rx + 1; X++) {
      const dx = (X - cx) / rx, dy = (Y - cy) / ry, d = dx * dx + dy * dy;
      if (d > 1 - (rough ? r() * rough : 0)) continue;
      const light = -dx * 0.6 - dy * 0.8; // 왼쪽 위가 밝음
      const f = d > 0.82 ? 0.62 : 0.9 + light * 0.28 + (r ? (r() - 0.5) * 0.12 : 0);
      px(x, X, Y, sh(base, f));
    }
  }
  function speck(x, w, h, cols, n, r) { for (let i = 0; i < n; i++) px(x, r() * w, r() * h, G.pick(r, cols)); }

  // ---------------- 바닥 타일 24×24 ----------------
  S.tile = {};
  S.tile.grass = [0, 1, 2, 3].map((v) => { const { c, x } = cv(R, R), r = G.rng(11 + v); rect(x, 0, 0, R, R, '#27401f'); speck(x, R, R, ['#2e4a24', '#22381b', '#355529', '#2a4521'], 220, r); for (let i = 0; i < 9; i++) { const X = r() * 22, Y = 3 + r() * 19, h = 2 + (r() * 3 | 0); for (let k = 0; k < h; k++) px(x, X + (k === h - 1 && r() < 0.5 ? 1 : 0), Y - k, k === h - 1 ? '#45683a' : '#34522c'); } if (v === 3) { px(x, 6, 7, '#8a8458'); px(x, 17, 15, '#6e5a7a'); } return c; });
  S.tile.dirt = [0, 1, 2, 3].map((v) => { const { c, x } = cv(R, R), r = G.rng(21 + v); rect(x, 0, 0, R, R, '#33291f'); speck(x, R, R, ['#3d3125', '#2a2119', '#45382a'], 200, r); for (let i = 0; i < 4; i++) { const X = 1 + r() * 21, Y = 1 + r() * 21; rect(x, X, Y, 2, 2, '#4d4336'); px(x, X, Y, '#62574a'); px(x, X + 1, Y + 1, '#2a231b'); } return c; });
  S.tile.floor = [0, 1, 2, 3].map((v) => { const { c, x } = cv(R, R), r = G.rng(31 + v); rect(x, 0, 0, R, R, '#38373d'); speck(x, R, R, ['#403f46', '#2f2e34', '#46454c'], 120, r); rect(x, 0, 0, R, 1, '#24232a'); rect(x, 0, 0, 1, R, '#24232a'); rect(x, 12, 0, 1, 12, '#2a292f'); rect(x, 0, 12, R, 1, '#2a292f'); rect(x, 1, 1, 11, 1, '#4a4950'); rect(x, 13, 13, 10, 1, '#4a4950'); if (v === 1) { for (let i = 0; i < 8; i++) px(x, 4 + i, 6 + (i % 3), '#1e1d22'); } if (v === 2) speck(x, R, R, ['#2c4428', '#355230'], 18, r); return c; });
  S.tile.water = [0, 1].map((v) => { const { c, x } = cv(R, R), r = G.rng(41 + v); rect(x, 0, 0, R, R, '#0d1d2b'); speck(x, R, R, ['#10233a', '#0a1824', '#142b44'], 90, r); for (let i = 0; i < 4; i++) { const X = (i * 7 + v * 4) % 20, Y = 3 + i * 6; rect(x, X, Y, 4, 1, '#25455f'); px(x, X + 1, Y - 1, '#1c3650'); } return c; });
  S.tile.sand = [0, 1, 2, 3].map((v) => { const { c, x } = cv(R, R), r = G.rng(51 + v); rect(x, 0, 0, R, R, '#463f31'); speck(x, R, R, ['#514938', '#3c362a', '#5a5240', '#4a4334'], 260, r); return c; });

  // ---------------- 자연물 ----------------
  // ---- 숲 지붕 (작은 잎이 촘촘히 박힌 둥근 덩어리) ----
  const LEAF = {
    oak: ['#0f2e1c', '#18492a', '#236236', '#327c40', '#4f9c4c', '#86c565', '#b8e08a'],
    deep: ['#0c2a20', '#143f2f', '#1d573c', '#2a7248', '#44925a', '#76b874', '#a8d898'],
    pine: ['#0b241a', '#123825', '#1b4e31', '#286a3c', '#3c8648', '#66a85c', '#94c878'],
    birch: ['#22351a', '#33501f', '#476c28', '#5e8a32', '#7eaa42', '#a8c860', '#d0e488'],
    dry: ['#1e1a10', '#3a2e18', '#5a4422', '#7a5c2a', '#9a7a3a', '#c8a860', '#e0c888']
  };
  // 덩어리 모양(원 여러 개의 합) → 밝기(위 · 왼쪽이 밝음) → 작은 잎 무늬 → 테두리
  function foliage(x, blobs, pal, r, W, H) {
    const mask = new Uint8Array(W * H), cy0 = Math.min(...blobs.map((b) => b[1] - b[2])), cy1 = Math.max(...blobs.map((b) => b[1] + b[2]));
    const cx0 = Math.min(...blobs.map((b) => b[0] - b[2])), cx1 = Math.max(...blobs.map((b) => b[0] + b[2]));
    for (const [bx, by, br] of blobs) for (let Y = Math.floor(by - br); Y <= by + br; Y++) for (let X = Math.floor(bx - br); X <= bx + br; X++) {
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const a = Math.atan2(Y - by, X - bx), d = Math.hypot(X - bx, Y - by) / (br * (1 + Math.sin(a * 7 + bx) * 0.06 + (r() - 0.5) * 0.05));
      if (d <= 1) mask[Y * W + X] = 1;
    }
    const inM = (X, Y) => X >= 0 && Y >= 0 && X < W && Y < H && mask[Y * W + X];
    // 밝기: 전체 덩어리에서의 위치 + 각 덩어리 안에서의 위치
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
      if (!mask[Y * W + X]) continue;
      const gy = (Y - cy0) / (cy1 - cy0 || 1), gx = (X - cx0) / (cx1 - cx0 || 1);
      let local = 0; for (const [bx, by, br] of blobs) { const d = Math.hypot(X - bx, Y - by); if (d < br) { local = Math.max(local, (-(X - bx) * 0.5 - (Y - by) * 0.9) / br); } }
      const v = 1 - gy * 0.95 - gx * 0.25 + local * 0.55 + (r() - 0.5) * 0.18;
      const k = v > 0.95 ? 4 : v > 0.6 ? 3 : v > 0.25 ? 2 : 1;
      px(x, X, Y, pal[k]);
    }
    // 작은 잎 무늬: 밝은 잎 (위쪽) · 어두운 잎 틈 (아래쪽)
    const N = Math.floor(W * H * 0.09);
    for (let i = 0; i < N; i++) {
      const X = Math.floor(r() * W), Y = Math.floor(r() * H); if (!inM(X, Y)) continue;
      const gy = (Y - cy0) / (cy1 - cy0 || 1);
      if (r() > gy * 0.9) { px(x, X, Y, pal[gy < 0.35 ? 6 : 5]); px(x, X + 1, Y, pal[gy < 0.35 ? 5 : 4]); if (inM(X, Y + 1)) px(x, X, Y + 1, pal[2]); }
      else { px(x, X, Y, pal[1]); if (inM(X + 1, Y)) px(x, X + 1, Y, pal[0]); }
    }
    // 덩어리 사이 골 (각 원의 아래 가장자리를 어둡게)
    for (const [bx, by, br] of blobs) for (let a = 0.25; a < Math.PI - 0.25; a += 0.06) { const X = Math.round(bx + Math.cos(a) * br * 0.96), Y = Math.round(by + Math.sin(a) * br * 0.96); if (inM(X, Y) && inM(X, Y + 2)) { px(x, X, Y, pal[1]); px(x, X, Y + 1, pal[0]); } }
    // 바깥 테두리
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) if (mask[Y * W + X] && (!inM(X - 1, Y) || !inM(X + 1, Y) || !inM(X, Y - 1) || !inM(X, Y + 1))) px(x, X, Y, pal[0]);
  }
  function trunk(x, cx, top, bottom, w, r, birchy) {
    const C = birchy ? ['#ece8dc', '#cfcbbf', '#a29e92', '#6e6a60'] : ['#7a5a3a', '#5a3f27', '#3e2918', '#24160c'];
    for (let Y = top; Y < bottom; Y++) {
      const flare = Y > bottom - 10 ? Math.pow((Y - (bottom - 10)) / 10, 1.6) * 9 : 0, ww = w + flare;
      for (let X = Math.round(cx - ww); X < Math.round(cx + ww); X++) { const t = (X - (cx - ww)) / (ww * 2); px(x, X, Y, t < 0.22 ? C[0] : t < 0.55 ? C[1] : t < 0.85 ? C[2] : C[3]); }
      if (!birchy) { if (r() < 0.5) px(x, cx - ww * 0.5 + r() * ww, Y, C[3]); if (r() < 0.3) px(x, cx - ww + 2 + r() * 2, Y, C[0]); }
      else if (r() < 0.28) { const X = cx - ww + r() * ww * 2; px(x, X, Y, '#2a2a2a'); px(x, X + 1, Y, '#3a3a3a'); }
    }
    // 뿌리: 땅 위로 구불구불 퍼짐
    if (!birchy) for (const s2 of [-1, 1]) for (let k = 0; k < 2; k++) { let X = cx + s2 * (w + 2), Y = bottom - 3 - k * 2; for (let i = 0; i < 9 + k * 3; i++) { X += s2; Y += (i % 3 === 0 ? 0.6 : 0.1); px(x, X, Y, C[1]); px(x, X, Y + 1, C[3]); } }
    if (!birchy) for (let i = 0; i < 10; i++) { px(x, cx - w + r() * w * 1.2, top + 4 + r() * (bottom - top) * 0.6, '#4f8a3e'); }
  }
  function hangMoss(x, blobs, r) { // 숲 지붕 아래로 늘어진 이끼 · 덩굴
    for (let i = 0; i < 6; i++) { const b = blobs[(r() * blobs.length) | 0], X = Math.round(b[0] + (r() - 0.5) * b[2]), Y = Math.round(b[1] + b[2] * 0.85); const L = 3 + (r() * 6 | 0); for (let k = 0; k < L; k++) px(x, X + (k > L / 2 && r() < 0.5 ? 1 : 0), Y + k, k < L - 1 ? '#3a6a34' : '#5a8a48'); }
  }
  function groundShadow(x, cx, cy, rw, rh) { for (let Y = -rh; Y <= rh; Y++) for (let X = -rw; X <= rw; X++) if ((X / rw) ** 2 + (Y / rh) ** 2 < 1) { x.fillStyle = 'rgba(0,12,6,0.3)'; x.fillRect(cx + X, cy + Y, 1, 1); } }
  // 둥근 숲 지붕용 원 배치
  function domeBlobs(cx, cy, rw, rh, n, r, big) {
    const out = [[cx, cy, Math.min(rw, rh) * 0.75]];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r() * 0.5, d = 0.55 + r() * 0.35; out.push([cx + Math.cos(a) * rw * d, cy + Math.sin(a) * rh * d * 0.9, (big || 9) * (0.75 + r() * 0.45)]); }
    return out;
  }
  // ---- 실제 나무처럼 자라게: 줄기 → 여러 갈래 가지 → 가지 끝마다 잎 무리 (사이사이 틈으로 가지가 보임) ----
  const BARK = ['#7a5a3a', '#5a3f27', '#3e2918', '#24160c'], BIRCH = ['#ece8dc', '#cfcbbf', '#a29e92', '#6e6a60'];
  function limb(x, ax, ay, bx, by, w0, w1, C) { // 굵기가 줄어드는 가지
    const n = Math.ceil(Math.hypot(bx - ax, by - ay));
    for (let i = 0; i <= n; i++) { const t = i / n, X = ax + (bx - ax) * t, Y = ay + (by - ay) * t, w = w0 + (w1 - w0) * t; for (let k = -w; k <= w; k++) { const tt = (k + w) / (2 * w + 0.01); px(x, X + k, Y, tt < 0.3 ? C[0] : tt < 0.65 ? C[1] : C[2]); } }
  }
  // 뿌리: 밑동에서 불룩 솟았다가 가늘어지며 땅속으로 파고듦 (길이 · 방향 제각각)
  function roots(x, cx, base, tw, r, C, sz) {
    const n = 3 + ((r() * 2) | 0);
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? 1 : -1, front = k >= 2; // 뒤 두 개는 옆으로, 나머지는 앞쪽(아래)으로
      const sx = cx + side * (tw * (front ? 0.3 : 0.75)), sy = base - 3 - r() * 2;
      const len = (front ? 3 + r() * 3 : 5 + r() * 4) * sz, dir = front ? side * 0.6 : side * (1.2 + r() * 0.4);
      for (let i = 0; i <= len; i++) {
        const t = i / len, X = sx + dir * i * 0.8, Y = sy + t * t * (front ? 5 : 3.5) + i * (front ? 0.45 : 0.1), w = (4.2 - t * 3.2) * sz; // 밑동 쪽은 굵고 끝은 가늘게
        for (let j = -w; j <= w; j += 1) px(x, X, Y + j * 0.6, j < -w * 0.3 ? C[0] : j < w * 0.4 ? C[1] : C[2]);
        if (t > 0.75) px(x, X, Y + w * 0.6 + 1, '#1a140c'); // 땅에 묻히는 끝
      }
    }
  }
  function grow(seed, o) {
    const r = G.rng(seed), sz = o.size || 1, W = Math.round(110 * Math.max(1, sz)), H = Math.round(130 * Math.max(1, sz)), { c, x } = cv(W, H);
    const C = o.birch ? BIRCH : BARK, pal = o.pal, cx = W / 2, base = H - 8;
    groundShadow(x, Math.round(cx + 4 * sz), base - 1, Math.round(26 * sz), Math.round(7 * sz)); // 숲 지붕이 드리운 그늘 (밑동 둘레)
    // 줄기: 살짝 휘며 위로
    const th = (o.trunkH || 46) * sz, lean = (o.lean || 0) * 22 * sz, tw = (o.trunkW || 6) * sz;
    const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push({ x: cx + lean * t * t + Math.sin(t * 2.5 + seed) * 0.6, y: base - th * t }); } // 곧게 서 있음
    for (let i = 0; i < 20; i++) limb(x, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, tw * (1 - i / 34), tw * (1 - (i + 1) / 34), C);
    // 밑동 · 뿌리
    for (let Y = base - 6; Y <= base; Y++) { const f = Math.pow((Y - (base - 6)) / 6, 2) * 2.5 * sz; for (let X = Math.round(cx - tw - f); X < cx + tw + f; X++) { const tt = (X - (cx - tw - f)) / (2 * (tw + f)); px(x, X, Y, tt < 0.25 ? C[0] : tt < 0.6 ? C[1] : tt < 0.86 ? C[2] : C[3]); } }
    if (!o.birch) roots(x, cx, base, tw, r, C, sz);
    // 나무껍질 결 · 이끼 · 자작나무 무늬
    for (let i = 0; i < th * 1.4; i++) { const q = pts[(r() * 18) | 0]; if (o.birch) { if (r() < 0.6) { px(x, q.x - tw + r() * tw * 2, q.y, '#2a2a2a'); } } else px(x, q.x - tw * 0.4 + r() * tw * 0.8, q.y + r() * 2, r() < 0.7 ? C[3] : '#4f8a3e'); }
    // 가지: 줄기 위쪽에서 여러 갈래
    const top = pts[20], blobs = [], tips = [];
    const nb = o.forks ? 2 : 3 + ((r() * 3) | 0);
    for (let k = 0; k < nb; k++) {
      const spread = o.forks ? (k ? 0.6 : -0.6) : -0.95 + (k / (nb - 1 || 1)) * 1.9 + (r() - 0.5) * 0.3;
      const ang = -Math.PI / 2 + spread + (o.lean || 0) * 0.3, len = (14 + r() * 8) * sz * (o.forks ? 1.35 : 1);
      const sy = top.y + r() * 10 * sz, sx = top.x + (r() - 0.5) * 3;
      const ex = sx + Math.cos(ang) * len, ey = sy + Math.sin(ang) * len;
      limb(x, sx, sy, ex, ey, tw * 0.55, 1.2, C); tips.push([ex, ey]);
      if (r() < 0.7) { const a2 = ang + (r() < 0.5 ? -0.6 : 0.6), l2 = len * 0.5; const mx = sx + (ex - sx) * 0.55, my = sy + (ey - sy) * 0.55; limb(x, mx, my, mx + Math.cos(a2) * l2, my + Math.sin(a2) * l2, 1.6, 0.8, C); tips.push([mx + Math.cos(a2) * l2, my + Math.sin(a2) * l2]); }
    }
    // 잎 무리: 가지 끝마다 크기가 다른 덩어리 몇 개 (틈이 남도록)
    for (const [tx, ty] of tips) { const n = 4 + ((r() * 3) | 0), R0 = (12 + r() * 5) * sz * (o.leafScale || 1); for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = r() * R0 * 0.8; blobs.push([tx + Math.cos(a) * d * 0.9, ty + Math.sin(a) * d - 8 * sz, R0 * (0.55 + r() * 0.45)]); } }
    blobs.push([top.x, top.y - 20 * sz, 18 * sz * (o.leafScale || 1)]); blobs.push([top.x + (r() - 0.5) * 6, top.y - 34 * sz, 13 * sz * (o.leafScale || 1)]); // 가운데 · 꼭대기 덩어리
    // 숲 지붕 무게중심을 줄기 꼭대기 위로 (한쪽으로 쏠려 누워 보이지 않게)
    { const mx = blobs.reduce((a, b) => a + b[0] * b[2], 0) / blobs.reduce((a, b) => a + b[2], 0), want = top.x + (o.lean || 0) * 6 * sz, dx = (want - mx) * 0.85; for (const b0 of blobs) b0[0] += dx; }
    // 가장자리에 삐져나온 작은 잎 덩어리 (들쭉날쭉한 윤곽)
    const extra = []; for (let i = 0; i < blobs.length * 1.5; i++) { const b0 = blobs[(r() * blobs.length) | 0], a = r() * Math.PI * 2; extra.push([b0[0] + Math.cos(a) * b0[2] * 0.95, b0[1] + Math.sin(a) * b0[2] * 0.95, 2 + r() * 2.5]); }
    foliage(x, blobs.concat(extra), pal, r, W, H);
    hangMoss(x, blobs, r);
    return c;
  }
  function tree(v) { return grow(61 + v * 17, { pal: v % 2 ? LEAF.deep : LEAF.oak, size: [1, 0.85, 1.15, 0.95, 1.05][v % 5], trunkH: 36 + (v % 3) * 3, trunkW: 7 }); }
  function pine(v) { // 침엽수: 층마다 좌우로 뻗은 가지 · 끝이 아래로 처짐 · 사이로 줄기가 보임
    const sz = [1, 0.85, 1.15][v % 3], W = Math.round(64 * sz), H = Math.round(112 * sz), { c, x } = cv(W, H), r = G.rng(161 + v * 13), cx = W / 2, base = H - 6, pal = LEAF.pine;
    groundShadow(x, Math.round(cx + 1), base - 1, Math.round(18 * sz), Math.round(5 * sz));
    limb(x, cx, base, cx, 6, 2.6 * sz, 0.8, BARK);
    roots(x, cx, base, 2.6 * sz, r, BARK, sz * 0.7);
    const blobs = [], tiers = 9;
    for (let k = 0; k < tiers; k++) {
      const t = k / (tiers - 1), y = base - 12 * sz - t * (base - 22 * sz), half = (4 + (1 - t) * 20) * sz * (0.85 + r() * 0.3);
      for (const s2 of [-1, 1]) {
        const ex = cx + s2 * half, ey = y + 4 * sz; // 끝이 처짐
        limb(x, cx, y, ex, ey, 1.2, 0.6, BARK);
        for (let i = 0; i <= 3; i++) { const tt = 0.35 + i * 0.22; blobs.push([cx + (ex - cx) * tt, y + (ey - y) * tt * tt + 1, (2.6 + (1 - t) * 2.4) * sz * (0.8 + r() * 0.4)]); }
      }
      blobs.push([cx, y - 1, (2.5 + (1 - t) * 2) * sz]);
    }
    blobs.push([cx, 8, 3 * sz]);
    foliage(x, blobs, pal, r, W, H);
    return c;
  }
  function birch(v) { return grow(261 + v * 19, { pal: LEAF.birch, birch: true, size: [0.9, 1][v % 2], trunkH: 40, trunkW: 4, leafScale: 0.85 }); }

  function dead(v) { // 죽은 나무: 위에서 보면 짧은 밑동 위로 앙상한 가지가 사방으로 뻗음
    const W = 64, H = 60, { c, x } = cv(W, H), r = G.rng(361 + v), cx = 32, base = 54;
    groundShadow(x, cx + 1, base - 1, 18, 5);
    for (let Y = base - 18; Y < base; Y++) { const w = 3 + (Y > base - 6 ? (Y - (base - 6)) * 0.9 : 0); for (let X = Math.round(cx - w); X < Math.round(cx + w); X++) px(x, X, Y, X < cx - 1 ? '#4a4440' : X > cx ? '#24201e' : '#36312d'); }
    const branch = (bx, by, ang, len, w) => {
      let X = bx, Y = by;
      for (let i = 0; i < len; i++) { X += Math.cos(ang); Y += Math.sin(ang) * 0.75; ang += (r() - 0.5) * 0.4; for (let k = 0; k < w; k++) px(x, X + k * 0.5, Y, '#3a3430'); px(x, X, Y - 1, '#57514c'); if (w > 1 && i > len * 0.4 && r() < 0.2) branch(X, Y, ang + (r() < 0.5 ? -0.8 : 0.8), len * 0.45, 1); }
    };
    for (let k = 0; k < 6; k++) branch(cx, base - 18, -Math.PI / 2 + (k - 2.5) * 0.62 + (r() - 0.5) * 0.3, 14 + r() * 8, 2);
    return c;
  }

  // 휜 나무: 줄기가 한쪽으로 굽어 자람
  function bent(v) { return grow(461 + v * 23, { pal: v > 1 ? LEAF.deep : LEAF.oak, lean: v % 2 ? 0.3 : -0.3, size: 0.95, trunkH: 38, trunkW: 6.5 }); }
  function broken(v) {
    const W = 60, H = 52, { c, x } = cv(W, H), r = G.rng(561 + v), cx = 24, side = v % 2 ? 1 : -1;
    rect(x, 10, 49, 44, 3, 'rgba(0,0,0,0.35)');
    // 남은 줄기 + 날카롭게 쪼개진 끝
    for (let Y = 22; Y < 50; Y++) { const w = 4.5 + (Y > 44 ? (Y - 44) * 0.8 : 0); for (let X = Math.round(cx - w); X < Math.round(cx + w); X++) px(x, X, Y, X < cx - 2 ? '#4d3420' : X > cx + 1 ? '#2a1a0f' : '#3a2618'); }
    for (let X = cx - 4; X < cx + 5; X++) { const h = 3 + ((X * 7) % 5) + (r() * 3 | 0); for (let k = 0; k < h; k++) px(x, X, 22 - k, k > h - 2 ? '#c8a878' : '#6b4b2e'); }
    // 쓰러진 윗부분 (옆으로 누움)
    const fx = cx + side * 6;
    for (let k = 0; k < 30; k++) { const X = fx + side * k, Y = 40 + k * 0.18; for (let j = -3; j <= 3; j++) px(x, X, Y + j, j < -1 ? '#4d3420' : j > 1 ? '#2a1a0f' : '#3a2618'); }
    for (const [qx, qy, rx, ry] of [[24, -3, 8, 5], [30, 0, 6, 5]]) blob(x, fx + side * qx, 40 + qy, rx, ry, '#2a3a1e', r, 0.3); // 시든 잎
    for (let i = 0; i < 10; i++) px(x, fx + side * (18 + r() * 14), 34 + r() * 8, '#5a5a2a');
    return c;
  }
  // 두 갈래로 갈라진 늙은 나무
  function fork(v) { return grow(661 + v * 29, { pal: v ? LEAF.deep : LEAF.oak, forks: true, size: 1.05, trunkH: 32, trunkW: 8 }); }
  S.trees = { oak: [0, 1, 2, 3, 4].map(tree), pine: [0, 1, 2].map(pine), birch: [0, 1].map(birch), dead: [0, 1].map(dead), bent: [0, 1, 2, 3].map(bent), broken: [0, 1].map(broken), fork: [0, 1].map(fork) };
  S.tree = S.trees.oak;
  S.rock = [0, 1, 2, 3, 4, 5].map((v) => {
    const { c, x } = cv(28, 30), r = G.rng(71 + v), base = ['#5a5862', '#5e5a54', '#55585e', '#5a5862', '#625e58', '#585a60'][v];
    const shadow = (w) => rect(x, 14 - w / 2, 27, w, 2, 'rgba(0,0,0,0.35)');
    if (v === 0) { shadow(20); blob(x, 14, 20, 10, 7.5, base, r, 0.08); blob(x, 10, 17, 4, 3, hx(base, 1.15), r, 0.1); } // 둥근 바위
    if (v === 1) { shadow(14); blob(x, 14, 16, 6.5, 11, base, r, 0.1); for (let Y = 8; Y < 24; Y += 3) px(x, 15, Y, sh(base, 0.5)); } // 우뚝 선 바위
    if (v === 2) { shadow(24); blob(x, 14, 22, 12, 5, base, r, 0.06); rect(x, 5, 19, 18, 2, sh(base, 1.25)); } // 납작한 넓은 돌
    if (v === 3) { shadow(22); blob(x, 9, 22, 6, 4.5, base, r, 0.1); blob(x, 19, 23, 5, 3.5, hx(base, 0.95), r, 0.1); blob(x, 14, 18, 5, 4, hx(base, 1.05), r, 0.1); } // 돌무더기
    if (v === 4) { shadow(20); blob(x, 9, 19, 6, 8, base, r, 0.1); blob(x, 19, 19, 6, 8, hx(base, 0.9), r, 0.1); for (let Y = 12; Y < 27; Y++) px(x, 14 + (Y % 2), Y, '#151418'); } // 쪼개진 바위
    if (v === 5) { shadow(20); blob(x, 14, 19, 10, 8, base, r, 0.08); for (let i = 0; i < 40; i++) { const X = 5 + r() * 18, Y = 11 + r() * 5; px(x, X, Y, r() < 0.5 ? '#3f6a3a' : '#2f5530'); } } // 이끼 낀 바위
    for (let i = 0; i < 5; i++) px(x, 7 + r() * 14, 16 + r() * 8, sh(base, 0.5)); // 금
    return c;
  });
  function bush(berries, v) {
    const W = 34, H = 26, { c, x } = cv(W, H), r = G.rng(81 + v + (berries ? 50 : 0)), pal = v ? LEAF.deep : LEAF.oak;
    groundShadow(x, 17, 23, 14, 2);
    foliage(x, [[17, 14, 8], [9, 16, 6.5], [25, 16, 6.5], [13, 10, 6], [21, 10, 6]], pal, r, W, H);
    if (berries) for (let k = 0; k < 10; k++) { const X = 6 + r() * 22, Y = 6 + r() * 13; rect(x, X, Y, 2, 2, '#a3203a'); px(x, X, Y, '#ff7a90'); }
    return c;
  }
  S.bush = [0, 1].map((v) => bush(false, v));
  S.berry = [0, 1].map((v) => bush(true, v));
  // 나무 종류마다 다른 그루터기 (껍질 색 · 나이테 색)
  function stumpOf(bark, barkD, ring, ringD, opt) {
    const { c, x } = cv(R, 14), r = G.rng(3 + bark.length);
    rect(x, 5, 11, 14, 2, 'rgba(0,0,0,0.3)');
    rect(x, 6, 4, 12, 8, bark); rect(x, 6, 4, 3, 8, barkD); rect(x, 15, 4, 3, 8, barkD);
    px(x, 5, 11, barkD); px(x, 18, 11, barkD); px(x, 4, 12, barkD); px(x, 19, 12, barkD); // 뿌리
    if (opt.marks) for (let k = 0; k < 5; k++) rect(x, 7 + Math.floor(r() * 9), 6 + Math.floor(r() * 5), 2 + Math.floor(r() * 2), 1, opt.marks); // 자작나무 검은 무늬
    blob(x, 12, 4, 6, 2.5, ring, r);
    for (let X = 9; X <= 15; X++) px(x, X, 4, (X & 1) ? ringD : ring); px(x, 12, 4, ringD); px(x, 11, 3, ringD); // 나이테
    if (opt.crack) { px(x, 10, 3, opt.crack); px(x, 9, 4, opt.crack); px(x, 14, 5, opt.crack); }
    if (opt.snow) { blob(x, 11, 3, 4, 1.6, '#e6edf2', r); px(x, 6, 11, '#dfe7ee'); px(x, 7, 11, '#dfe7ee'); px(x, 16, 11, '#dfe7ee'); }
    return c;
  }
  const BROWN = ['#3a2618', '#2c1c12', '#7a5634', '#5c3f26'];
  S.stumps = {
    oak: stumpOf(...BROWN, {}), bent: stumpOf(...BROWN, {}), fork: stumpOf(...BROWN, {}), broken: stumpOf(...BROWN, {}),
    pine: stumpOf('#4a2a1c', '#341c12', '#9a6a40', '#74502e', {}),
    birch: stumpOf('#d8d4c8', '#aaa598', '#e2cc9c', '#c4a878', { marks: '#2a2826' }),
    dead: stumpOf('#4a443c', '#36312b', '#8a8070', '#6a6254', { crack: '#2a2620' }),
    palm: stumpOf('#6a5638', '#4e3f28', '#b09a68', '#8a7650', {}),
    snowpine: stumpOf('#4a2a1c', '#341c12', '#9a6a40', '#74502e', { snow: true }),
    snowdead: stumpOf('#4a443c', '#36312b', '#8a8070', '#6a6254', { crack: '#2a2620', snow: true }),
  };
  S.stump = (() => { const { c, x } = cv(R, 14), r = G.rng(3); rect(x, 6, 4, 12, 8, '#3a2618'); rect(x, 6, 4, 3, 8, '#4a321f'); blob(x, 12, 4, 6, 2.5, '#7a5634', r); px(x, 12, 4, '#4a321f'); px(x, 11, 3, '#5c3f26'); return c; })();
  // 다시 자라는 나무: 새싹(0) → 묘목(1). 그 뒤 단계는 큰 나무 그림을 줄여서 씀
  S.sprout = [0, 1].map((v) => { const { c, x } = cv(R, 14), r = G.rng(40 + v);
    rect(x, 8, 12, 9, 2, 'rgba(0,0,0,0.28)'); // 그림자
    rect(x, 11 + v, 6, 1, 7, '#5a7a2e'); px(x, 11 + v, 5, '#7aa040');
    blob(x, 8 + v, 6, 3, 1.6, '#4f8a2c', r); blob(x, 15 + v, 5, 3, 1.6, '#5c9a34', r);
    if (v) blob(x, 12, 3, 2, 1.3, '#6aaa3c', r);
    px(x, 10, 12, '#3a5a22'); px(x, 14, 12, '#3a5a22'); return c; });
  S.sapling = [0, 1].map((v) => { const { c, x } = cv(R, 30), r = G.rng(50 + v);
    blob(x, 12, 28, 7, 1.8, '#1a2414', null); // 그림자
    for (let Y = 9; Y < 28; Y++) { const X = 11 + Math.round(Math.sin(Y * 0.35 + v) * 0.8); px(x, X, Y, '#5a3e26'); px(x, X + 1, Y, Y > 20 ? '#3e2a1a' : '#6e4e30'); }
    rect(x, 13, 17, 3, 1, '#5a3e26'); rect(x, 8, 14, 3, 1, '#5a3e26'); // 잔가지
    blob(x, 12, 8, 6, 5, '#3f7a28', r, 0.3); blob(x, 7, 13, 3.5, 3, '#356a22', r, 0.3); blob(x, 17, 16, 3.5, 3, '#3a7024', r, 0.3);
    blob(x, 13, 5, 3, 2.5, '#58a03a', r, 0.2); return c; });
  S.scrap = (() => { const { c, x } = cv(R, 18), r = G.rng(5); rect(x, 2, 15, 20, 2, 'rgba(0,0,0,0.3)'); for (let i = 0; i < 18; i++) { const col = G.pick(r, ['#5b5f66', '#7d8189', '#3e4147', '#8a5a3a', '#6b4630']); rect(x, 2 + r() * 17, 5 + r() * 10, 2 + r() * 6, 1 + (r() * 2 | 0), col); } blob(x, 15, 9, 3, 3, '#7d8189', r); px(x, 15, 9, '#2a2c30'); rect(x, 4, 7, 9, 2, '#6b6f77'); rect(x, 4, 7, 9, 1, '#9aa0a8'); return c; })();
  S.barrel = (() => { const { c, x } = cv(R, 26); rect(x, 5, 23, 15, 2, 'rgba(0,0,0,0.35)'); for (let Y = 4; Y < 24; Y++) { const b = Y > 6 && Y < 21 ? 1 : 0; for (let X = 6 - b; X < 18 + b; X++) px(x, X, Y, X < 9 ? '#7a3e26' : X > 15 ? '#3e1f13' : '#5a2e1c'); } for (const Y of [7, 13, 19]) rect(x, 5, Y, 14, 1, '#2b2b30'); rect(x, 6, 3, 12, 2, '#3a1f13'); rect(x, 7, 3, 10, 1, '#1c0f09'); rect(x, 10, 9, 3, 3, '#d1a23a'); px(x, 10, 9, '#ffe08a'); rect(x, 12, 15, 2, 5, '#1a1208'); return c; })();
  S.ruin = [0, 1, 2].map((v) => {
    const { c, x } = cv(R, 34), r = G.rng(101 + v);
    // 윗면 (밝은 뚜껑) + 앞면 벽돌
    rect(x, 0, 2, R, 6, '#5d5866'); speck(x, R, 6, ['#67626f', '#524d5a'], 30, r);
    for (let Y = 8; Y < 32; Y += 4) for (let X = (Y / 4 % 2) * 6 - 6; X < R; X += 12) { rect(x, X + 1, Y, 11, 3, r() < 0.5 ? '#4a4652' : '#433f4b'); rect(x, X + 1, Y, 11, 1, '#55505e'); }
    rect(x, 0, 8, R, 1, '#2b2830'); rect(x, 0, 31, R, 3, '#211e26');
    if (v === 1) { x.clearRect(14, 0, 10, 9); for (let i = 0; i < 6; i++) px(x, 14 + i, 8 + (i % 2), '#2b2830'); }
    if (v >= 1) for (let i = 0; i < 16; i++) { const X = r() * 22, Y = 4 + r() * 26; px(x, X, Y, '#2d4a2a'); px(x, X, Y + 1, '#253e23'); }
    for (let i = 0; i < 5; i++) px(x, 4 + r() * 16, 10 + r() * 18, '#1e1b22');
    return c;
  });
  S.locker = (() => { const { c, x } = cv(R, 38), r = G.rng(8); rect(x, 4, 35, 16, 2, 'rgba(0,0,0,0.35)'); rect(x, 4, 3, 16, 33, '#36434a'); rect(x, 4, 3, 2, 33, '#475761'); rect(x, 18, 3, 2, 33, '#263036'); rect(x, 4, 3, 16, 2, '#56666f'); rect(x, 12, 5, 1, 30, '#1f282d'); for (let Y = 8; Y < 15; Y += 2) { rect(x, 6, Y, 4, 1, '#1b2226'); rect(x, 14, Y, 4, 1, '#1b2226'); } rect(x, 10, 20, 1, 3, '#a8b3ba'); rect(x, 14, 20, 1, 3, '#a8b3ba'); speck(x, 24, 36, ['#6b4630', '#7a5038'], 22, r); return c; })();
  S.crate = (() => { const { c, x } = cv(R, 22); rect(x, 3, 19, 18, 2, 'rgba(0,0,0,0.35)'); rect(x, 3, 5, 18, 15, '#6b4b2e'); rect(x, 3, 5, 18, 2, '#87613d'); for (const Y of [9, 14]) rect(x, 3, Y, 18, 1, '#4a321f'); rect(x, 3, 5, 2, 15, '#4a321f'); rect(x, 19, 5, 2, 15, '#4a321f'); for (const [X, Y] of [[5, 7], [18, 7], [5, 17], [18, 17]]) px(x, X, Y, '#c9ced6'); return c; })();

  // ---------------- 땅 장식 (고사리 · 버섯 · 들꽃 · 풀 덤불 · 자갈) — 바닥에 그려 넣음 ----------------
  S.decor = {
    fern: [0, 1].map((v) => { const { c, x } = cv(18, 12), r = G.rng(901 + v); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.55; for (let i = 0; i < 8; i++) { const X = 9 + Math.cos(a) * i, Y = 11 + Math.sin(a) * i * 0.9; px(x, X, Y, i > 5 ? '#4f9a5e' : '#2d6e4e'); if (i % 2 && i > 1) { px(x, X - 1, Y + 1, '#1d5040'); px(x, X + 1, Y + 1, '#3a845a'); } } } return c; }),
    shroom: [0, 1, 2].map((v) => { const { c, x } = cv(14, 12), r = G.rng(911 + v), cap = ['#c0392b', '#d9762b', '#b8862e'][v]; const n = 1 + (v % 2) + 1; for (let k = 0; k < n; k++) { const X = 3 + k * 4 + (r() * 2 | 0), h = 3 + (r() * 3 | 0), w = 2 + (k === 0 ? 1 : 0); rect(x, X, 11 - h, 1, h, '#e8dcc0'); for (let i = -w; i <= w; i++) px(x, X + i, 10 - h - (Math.abs(i) < w ? 1 : 0), cap); for (let i = -w + 1; i < w; i++) px(x, X + i, 9 - h, sh(cap, 1.2)); if (v === 0) px(x, X - 1, 10 - h, '#f4efe0'); } return c; }),
    flower: [0, 1, 2].map((v) => { const { c, x } = cv(12, 10), r = G.rng(921 + v), col = ['#e8e4f0', '#f2c94c', '#b48ad8'][v]; for (let k = 0; k < 3; k++) { const X = 2 + r() * 8, Y = 3 + r() * 5; px(x, X, Y + 1, '#2d6e4e'); px(x, X, Y + 2, '#2d6e4e'); px(x, X - 1, Y, col); px(x, X + 1, Y, col); px(x, X, Y - 1, col); px(x, X, Y, '#f2c94c'); } return c; }),
    tuft: [0, 1, 2, 3, 4, 5].map((v) => { const W2 = 10 + v * 2, { c, x } = cv(W2, 12), r = G.rng(931 + v * 7); const tip = ['#6aae5e', '#7ab85e', '#5f9a4e', '#8ab860', '#6aa46a', '#9aa85a'][v], mid = ['#3f8a52', '#4a8a4a', '#36784a', '#4f8a44', '#3f8058', '#5f7a3a'][v]; const n = 4 + v; for (let k = 0; k < n; k++) { const X = 1 + r() * (W2 - 2), h = 3 + (r() * (4 + v) | 0), bend = r() < 0.5 ? -1 : 1; for (let i = 0; i < h; i++) px(x, X + (i > h * 0.6 ? bend : 0), 11 - i, i > h - 2 ? tip : i > h / 2 ? mid : '#2a6040'); } return c; }),
    clover: [0, 1].map((v) => { const { c, x } = cv(14, 10), r = G.rng(941 + v); for (let k = 0; k < 6; k++) { const X = 2 + r() * 10, Y = 2 + r() * 6; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 1]]) px(x, X + dx, Y + dy, (dx + dy) % 2 ? '#3f8a4a' : '#56a85a'); px(x, X, Y + 2, '#2a6040'); } if (v) { px(x, 6, 4, '#e8e4f0'); px(x, 7, 4, '#f0c8e0'); } return c; }),
    tall: [0, 1].map((v) => { const { c, x } = cv(12, 16), r = G.rng(951 + v); for (let k = 0; k < 6; k++) { const X = 2 + k * 1.5, h = 8 + (r() * 7 | 0), bend = r() < 0.5 ? -1 : 1; for (let i = 0; i < h; i++) px(x, X + (i > h * 0.6 ? bend : 0), 15 - i, i > h - 3 ? '#7ab85e' : i > h / 2 ? '#4a944e' : '#2d6a40'); } if (v) { px(x, 4, 2, '#d8c878'); px(x, 5, 1, '#d8c878'); } return c; }),
    twig: [0, 1].map((v) => { const { c, x } = cv(14, 6), r = G.rng(961 + v); for (let i = 0; i < 11; i++) { px(x, 1 + i, 3 + (i > 5 ? (v ? -1 : 1) : 0), '#5a3f27'); } px(x, 6, 2, '#3e2918'); px(x, 7, 1, '#5a3f27'); return c; }),
    log: [0, 1].map((v) => { const { c, x } = cv(44, 16), r = G.rng(971 + v); rect(x, 2, 12, 40, 3, 'rgba(0,10,5,0.3)'); for (let X = 3; X < 40; X++) { rect(x, X, 5, 1, 7, X % 5 ? '#5a3f27' : '#4a3220'); px(x, X, 5, '#7a5a3a'); px(x, X, 11, '#2a1a0f'); } for (let Y = 5; Y < 12; Y++) { px(x, 2, Y, '#c8a878'); px(x, 40, Y, '#a08058'); } px(x, 2, 8, '#6b4b2e'); px(x, 40, 8, '#6b4b2e'); for (let i = 0; i < 14; i++) px(x, 5 + r() * 32, 5 + r() * 3, r() < 0.6 ? '#4f8a3e' : '#3a6a34'); if (v) { rect(x, 18, 2, 2, 4, '#4a3220'); px(x, 18, 1, '#5a3f27'); } return c; }),
    flat: [0, 1].map((v) => { const { c, x } = cv(22, 12), r = G.rng(981 + v); for (let Y = 2; Y < 11; Y++) for (let X = 1; X < 21; X++) { const dx = (X - 11) / 10, dy = (Y - 6.5) / 4.5; if (dx * dx + dy * dy < 1 - r() * 0.1) px(x, X, Y, dy < -0.2 ? '#6e6c76' : dx > 0.4 ? '#45444c' : '#5a5862'); } for (let i = 0; i < 18; i++) px(x, 4 + r() * 14, 2 + r() * 4, r() < 0.6 ? '#4f8a3e' : '#3f6a3a'); return c; }),
    puddle: [0, 1].map((v) => { const { c, x } = cv(26, 12), r = G.rng(991 + v); for (let Y = 1; Y < 11; Y++) for (let X = 1; X < 25; X++) { const dx = (X - 13) / 12, dy = (Y - 6) / 4.6; const d = dx * dx + dy * dy; if (d < 1 - r() * 0.12) px(x, X, Y, d > 0.75 ? '#2a3a2e' : dy < -0.3 ? '#3a5a6a' : '#1c3040'); } rect(x, 8, 4, 5, 1, '#6a8a9a'); return c; }),
    pebble: [0].map(() => { const { c, x } = cv(12, 8); for (const [X, Y, w] of [[2, 4, 3], [6, 5, 2], [8, 3, 2]]) { rect(x, X, Y, w, 2, '#6a6872'); px(x, X, Y, '#8a8892'); } return c; })
  };
  // ---------------- 지은 것 ----------------
  S.wall = (() => { const { c, x } = cv(R, 34); for (let X = 0; X < R; X += 6) { const top = 2 + (X / 6 % 2); for (let Y = top + 3; Y < 34; Y++) rect(x, X, Y, 6, 1, Y > 31 ? '#2a1a0f' : '#5c3f26'); rect(x, X, top + 3, 2, 31 - top, '#7d5a37'); rect(x, X + 5, top + 3, 1, 31 - top, '#3a2618'); px(x, X + 2, top + 2, '#5c3f26'); px(x, X + 3, top + 1, '#4a321f'); } rect(x, 0, 12, R, 2, '#3a2618'); rect(x, 0, 24, R, 2, '#3a2618'); return c; })();
  S.door = [0, 1].map((open) => { const { c, x } = cv(R, 34); rect(x, 0, 3, 3, 31, '#3a2618'); rect(x, 21, 3, 3, 31, '#3a2618'); rect(x, 0, 3, R, 3, '#4a321f'); if (!open) { for (let X = 3; X < 21; X += 4) { rect(x, X, 6, 4, 28, '#7d5a37'); rect(x, X, 6, 1, 28, '#9a7246'); rect(x, X + 3, 6, 1, 28, '#5c3f26'); } rect(x, 3, 12, 18, 2, '#4a321f'); rect(x, 3, 25, 18, 2, '#4a321f'); rect(x, 17, 18, 2, 2, '#d1a23a'); } else rect(x, 3, 6, 4, 28, '#5c3f26'); return c; });
  S.torch = [0, 1, 2].map((f) => { const { c, x } = cv(12, 28); rect(x, 5, 9, 2, 19, '#4a321f'); rect(x, 5, 9, 1, 19, '#6b4b2e'); rect(x, 4, 8, 4, 3, '#5b4a3a'); const h = [7, 8, 6][f]; for (let Y = 0; Y < h; Y++) { const w = Math.max(1, Math.round((h - Y) * 0.7)); rect(x, 6 - w / 2 + (f === 2 && Y > 3 ? 1 : 0), 8 - Y, w, 1, Y < 2 ? '#ff7a1a' : Y < 4 ? '#ffb43a' : '#ffe9a0'); } return c; });
  S.campfire = [0, 1, 2].map((f) => { const { c, x } = cv(R, 22), r = G.rng(13 + f); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; blob(x, 12 + Math.cos(a) * 9, 17 + Math.sin(a) * 3.5, 2.2, 1.8, '#5a5862', r); } rect(x, 5, 14, 14, 3, '#4a321f'); rect(x, 7, 13, 10, 2, '#5c3f26'); for (let k = 0; k < 4; k++) { const cx = 12 + [0, -3, 3, 0][k] + (f === k % 3 ? 1 : 0), h = [10, 7, 7, 4][k]; for (let Y = 0; Y < h; Y++) { const w = Math.max(1, Math.round((h - Y) * 0.55)); rect(x, cx - w / 2, 14 - Y, w, 1, Y < h * 0.4 ? '#ff6a14' : Y < h * 0.75 ? '#ffaa30' : '#ffe8a0'); } } for (let i = 0; i < 3; i++) px(x, 8 + r() * 8, 2 + r() * 4, '#ffb43a'); return c; });
  S.lamp = [0, 1].map((on) => { const { c, x } = cv(16, 42); rect(x, 7, 12, 2, 29, '#2b2b30'); rect(x, 7, 12, 1, 29, '#45454d'); rect(x, 4, 39, 8, 3, '#1d1d22'); rect(x, 3, 2, 10, 11, '#2f2f36'); rect(x, 4, 3, 8, 9, on ? '#fff1b0' : '#3e3e48'); if (on) { rect(x, 5, 4, 2, 6, '#ffffff'); } rect(x, 2, 1, 12, 2, '#26262c'); rect(x, 6, 0, 4, 1, '#26262c'); rect(x, 3, 12, 10, 1, '#26262c'); return c; });
  S.trap = [0, 1].map((shut) => { const { c, x } = cv(R, 14); rect(x, 4, 7, 16, 3, '#4a4d54'); rect(x, 4, 7, 16, 1, '#7d8189'); for (let i = 0; i < 7; i++) { const X = 4 + i * 2.4; if (shut) { px(x, X, 6, '#c9ced6'); px(x, X + 1, 10, '#c9ced6'); } else { rect(x, X, 3, 1, 3, '#aab0b8'); rect(x, X + 1, 10, 1, 3, '#aab0b8'); } } rect(x, 10, 7, 4, 3, '#8a5a3a'); px(x, 11, 8, '#c49a63'); return c; });
  S.lure = [0, 1].map((f) => { const { c, x } = cv(18, 18); rect(x, 3, 7, 12, 10, '#6b4b2e'); rect(x, 3, 7, 12, 2, '#87613d'); blob(x, 9, 5, 3, 3, '#c9a64a'); px(x, 9, 8, '#7a5a1a'); if (f) { for (const [X, Y] of [[1, 2], [16, 2], [2, 6], [15, 6]]) px(x, X, Y, '#ffe08a'); } return c; });
  S.bench = (() => { const { c, x } = cv(R, 22); rect(x, 2, 7, 20, 4, '#7d5a37'); rect(x, 2, 7, 20, 1, '#9a7246'); rect(x, 3, 11, 3, 10, '#4a321f'); rect(x, 18, 11, 3, 10, '#4a321f'); rect(x, 4, 16, 16, 2, '#5c3f26'); rect(x, 5, 4, 6, 3, '#9aa0a8'); rect(x, 7, 2, 2, 2, '#6b4b2e'); for (let i = 0; i < 6; i++) px(x, 13 + i, 5 + (i % 2), '#c9ced6'); return c; })();
  S.lab = (() => { const { c, x } = cv(R, 26), r = G.rng(4); rect(x, 1, 11, 22, 4, '#36434a'); rect(x, 1, 11, 22, 1, '#56666f'); rect(x, 3, 15, 3, 11, '#263036'); rect(x, 18, 15, 3, 11, '#263036'); blob(x, 6, 8, 3, 3, '#5a9a8a', r); rect(x, 5, 3, 2, 3, '#a8b3ba'); rect(x, 11, 4, 3, 7, '#8a3a5a'); px(x, 12, 5, '#ff9ac0'); blob(x, 18, 8, 3.5, 3, '#6a3ab0', r); px(x, 17, 7, '#d8b0ff'); return c; })();
  S.bed = (() => { const { c, x } = cv(R, 22); rect(x, 1, 6, 22, 13, '#4a321f'); rect(x, 2, 7, 20, 10, '#7a2a36'); for (let X = 8; X < 22; X += 4) rect(x, X, 8, 1, 8, '#5e1f29'); rect(x, 2, 7, 6, 10, '#d8d2c4'); rect(x, 2, 7, 6, 2, '#efe9dc'); rect(x, 1, 19, 2, 3, '#2a1a0f'); rect(x, 21, 19, 2, 3, '#2a1a0f'); return c; })();
  S.chest = (() => { const { c, x } = cv(R, 20); rect(x, 3, 6, 18, 13, '#6b4b2e'); rect(x, 3, 6, 18, 5, '#87613d'); rect(x, 3, 11, 18, 1, '#3a2618'); for (const X of [6, 16]) rect(x, X, 6, 2, 13, '#4a4d54'); rect(x, 11, 10, 2, 3, '#d1a23a'); return c; })();
  S.cage = (() => { const { c, x } = cv(30, 40); rect(x, 0, 36, 30, 4, '#2b2b30'); rect(x, 0, 0, 30, 4, '#2b2b30'); for (let X = 1; X < 30; X += 4) { rect(x, X, 3, 2, 34, '#c9d6ff'); px(x, X, 3, '#ffffff'); } rect(x, 0, 18, 30, 1, '#8a9ad8'); return c; })();

  // ---------------- 사람 (24×30 · 방향 0 아래 1 위 2 왼쪽 3 오른쪽 · 걸음 3장) ----------------
  // ---- 그림 다듬기 도구: 외곽선 · 가장자리 빛 · 연기 ----
  function outlinePass(c, col, alphaMin) {
    const x = c.getContext('2d'), W2 = c.width, H2 = c.height, im = x.getImageData(0, 0, W2, H2), d = im.data, o = new Uint8ClampedArray(d);
    const solid = (X, Y) => X >= 0 && Y >= 0 && X < W2 && Y < H2 && d[(Y * W2 + X) * 4 + 3] >= (alphaMin || 200);
    const [r0, g0, b0] = rgb(col);
    for (let Y = 0; Y < H2; Y++) for (let X = 0; X < W2; X++) { if (solid(X, Y)) continue; if (solid(X - 1, Y) || solid(X + 1, Y) || solid(X, Y - 1) || solid(X, Y + 1)) { const j = (Y * W2 + X) * 4; o[j] = r0; o[j + 1] = g0; o[j + 2] = b0; o[j + 3] = 255; } }
    im.data.set(o); x.putImageData(im, 0, 0); return c;
  }
  function rimPass(c, col, col2) { // 왼쪽 · 위 가장자리에 차가운 빛
    const x = c.getContext('2d'), W2 = c.width, H2 = c.height, im = x.getImageData(0, 0, W2, H2), d = im.data, o = new Uint8ClampedArray(d);
    const solid = (X, Y) => X >= 0 && Y >= 0 && X < W2 && Y < H2 && d[(Y * W2 + X) * 4 + 3] >= 200;
    const A = rgb(col), B = rgb(col2);
    for (let Y = 0; Y < H2; Y++) for (let X = 0; X < W2; X++) {
      if (!solid(X, Y)) continue; const j = (Y * W2 + X) * 4, lum2 = d[j] + d[j + 1] + d[j + 2]; if (lum2 > 160) continue; // 뼈 · 눈은 그대로
      if (!solid(X - 1, Y) || !solid(X, Y - 1)) { o[j] = A[0]; o[j + 1] = A[1]; o[j + 2] = A[2]; }
      else if (!solid(X - 2, Y) || !solid(X, Y - 2)) { o[j] = B[0]; o[j + 1] = B[1]; o[j + 2] = B[2]; }
    }
    im.data.set(o); x.putImageData(im, 0, 0); return c;
  }
  function smokePass(c, seed, n) { // 몸에서 피어오르는 그림자 연기 (프레임마다 다름 → 일렁임)
    const x = c.getContext('2d'), W2 = c.width, H2 = c.height, im = x.getImageData(0, 0, W2, H2), d = im.data, r = G.rng(seed);
    const pts = []; for (let Y = 0; Y < H2; Y++) for (let X = 0; X < W2; X++) if (d[(Y * W2 + X) * 4 + 3] >= 200 && (Y === 0 || d[((Y - 1) * W2 + X) * 4 + 3] < 200 || X === 0 || d[(Y * W2 + X - 1) * 4 + 3] < 200 || d[(Y * W2 + X + 1) * 4 + 3] < 200)) pts.push([X, Y]);
    for (let k = 0; k < n && pts.length; k++) {
      const [X0, Y0] = pts[(r() * pts.length) | 0]; let X = X0, Y = Y0;
      const len = 2 + (r() * 6 | 0);
      for (let i = 0; i < len; i++) { X += (r() - 0.5) * 1.6; Y -= 0.6 + r() * 0.8; const xi = Math.round(X), yi = Math.round(Y); if (xi < 0 || yi < 0 || xi >= W2 || yi >= H2) break; const j = (yi * W2 + xi) * 4; if (d[j + 3] >= 200) continue; d[j] = 6; d[j + 1] = 4; d[j + 2] = 10; d[j + 3] = Math.max(d[j + 3], 190 - i * 28); }
    }
    x.putImageData(im, 0, 0); return c;
  }
  function glowPass(c, col, rad) { // 눈 같은 밝은 점 둘레에 은은한 빛
    const x = c.getContext('2d'), W2 = c.width, H2 = c.height, im = x.getImageData(0, 0, W2, H2), d = im.data, [R0, G0, B0] = rgb(col), spots = [];
    for (let Y = 0; Y < H2; Y++) for (let X = 0; X < W2; X++) { const j = (Y * W2 + X) * 4; if (d[j] === R0 && d[j + 1] === G0 && d[j + 2] === B0 && d[j + 3] === 255) spots.push([X, Y]); }
    for (const [X0, Y0] of spots) for (let Y = -rad; Y <= rad; Y++) for (let X = -rad; X <= rad; X++) {
      const xi = X0 + X, yi = Y0 + Y, dd = Math.hypot(X, Y); if (!dd || dd > rad || xi < 0 || yi < 0 || xi >= W2 || yi >= H2) continue; const j = (yi * W2 + xi) * 4, a = (1 - dd / rad) * 0.55;
      d[j] = d[j] * (1 - a) + R0 * a; d[j + 1] = d[j + 1] * (1 - a) + G0 * a; d[j + 2] = d[j + 2] * (1 - a) + B0 * a; d[j + 3] = Math.max(d[j + 3], a * 255);
    }
    x.putImageData(im, 0, 0); return c;
  }
  const mirror = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0); return c; };

  // ---------------- 플레이어: 후드 망토 · 목도리 · 배낭 · 손에 든 등불 (24×32) ----------------
  // dir 0 앞 · 1 뒤 · 2 왼쪽 · 3 오른쪽, 프레임 0 서기 · 1~4 걷기, lit = 등불 켜짐
  const WALK_N = 6; // 걷기 한 주기 프레임 수
  function drawPlayer(dir, f, lit) {
    const body = cv(24, 32), x = body.x;
    const C = { c: '#4a5a34', cL: '#647a48', cD: '#33402a', cDD: '#232b1c', in: '#140f0c', sk: '#e2b38e', skD: '#b98563', hair: '#3a2618', sc: '#9a3040', scL: '#c24c5a', scD: '#661c28', pa: '#353843', paD: '#24262e', bo: '#2b1f17', boL: '#4a3727', bp: '#6a4c2e', bpL: '#8a6a44', bpD: '#44301c', roll: '#7d6c58', rollD: '#5a4c3e', belt: '#2e2016', bk: '#c8a860', lf: '#26262c', lg: lit ? '#ffcf66' : '#4a4a52', lgL: lit ? '#fff3b8' : '#6a6a74' };
    const walk = f > 0, ph = walk ? (f - 1) / WALK_N * Math.PI * 2 : 0;
    const sw = walk ? Math.sin(ph) : 0;                       // 다리 앞뒤 (-1~1)
    const bob = walk && Math.abs(Math.cos(ph)) > 0.7 ? -1 : 0; // 두 다리가 엇갈려 지나갈 때 몸이 살짝 올라감
    const P = (X, Y, col) => px(x, X, Y + bob, col), Rr = (X, Y, w, h, col) => rect(x, X, Y + bob, w, h, col);
    const seg = (ax, ay, bx, by, w, col, col2) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2)); for (let i = 0; i <= n; i++) { const t = i / n, X = ax + (bx - ax) * t, Y = ay + (by - ay) * t; for (let k = 0; k < w; k++) px(x, Math.round(X) + k, Math.round(Y), k === 0 && col2 ? col2 : col); } };
    const lantern = (lx, ly, tilt) => { // 손에 매달려 흔들리는 등불
      const ox = Math.round(tilt || 0);
      px(x, lx + 1, ly - 1, C.lf); px(x, lx + 2, ly - 1, C.lf);
      rect(x, lx + ox, ly, 4, 1, C.lf); rect(x, lx + ox, ly + 1, 4, 4, C.lf); rect(x, lx + 1 + ox, ly + 1, 2, 3, C.lg); px(x, lx + 1 + ox, ly + 1, C.lgL); rect(x, lx + ox, ly + 5, 4, 1, C.lf);
    };
    if (dir === 4 || dir === 6) {
      // 대각선 (오른쪽 아래 = 4 · 오른쪽 위 = 6): 앞/뒷모습을 반쯤 돌린 3/4 모습. 왼쪽 두 방향은 거울로
      const front = dir === 4;
      // 다리: 대각선으로 내딛음 (앞발은 오른쪽 아래로, 뒷발은 왼쪽 위로) + 들어 올림
      for (const side of [-1, 1]) {
        const a = walk ? Math.sin(ph) * side : 0, lift = walk ? Math.max(0, a) * 2 : 0, stepX = Math.round(a * (front ? 1.2 : -1.2)), stepY = Math.round(a * (front ? 0.8 : -0.8));
        const lx = (side < 0 ? 9 : 13) + stepX, top = 22 + bob, footY = 29 - Math.round(lift) + (front ? Math.max(0, stepY) : Math.min(0, stepY));
        const col = side < 0 ? C.paD : C.pa;
        rect(x, lx, top, 3, Math.max(2, footY - top - 1), col); if (lift > 1) rect(x, lx, top + 3, 3, 1, C.paD);
        rect(x, lx, footY - 2, 4, 3, C.bo); px(x, lx + 3, footY - 2, side < 0 ? C.bo : C.boL);
      }
      // 등 뒤 팔 (왼쪽, 몸에 반쯤 가려짐)
      const armSw = walk ? -Math.sin(ph) : 0;
      seg(6, 12 + bob, 6 - armSw * 0.8, 12 + bob + 6 - Math.abs(armSw), 2, C.cDD);
      // 배낭: 앞모습이면 왼쪽 어깨 뒤로 삐죽, 뒷모습이면 등 가운데에서 왼쪽으로 치우쳐 크게
      if (front) { Rr(4, 11, 3, 9, C.bp); Rr(4, 11, 3, 1, C.bpL); Rr(4, 19, 3, 1, C.bpD); Rr(4, 9, 4, 3, C.roll); }
      // 몸통
      const hem = walk ? Math.round(Math.sin(ph)) : 0;
      for (let Y = 11; Y < 23; Y++) { const x0 = 7, x1 = Y < 19 ? 17 : 18, sx = Y >= 20 ? Math.round(hem * (Y - 19) * 0.34) : 0; for (let X = x0; X < x1; X++) { const t = (X - x0) / (x1 - x0); P(X + sx, Y, front ? (t < 0.25 ? C.cD : t > 0.8 ? C.cL : C.c) : (t < 0.2 ? C.cL : t > 0.75 ? C.cD : C.c)); } }
      Rr(7 + hem, 22, 11, 1, C.cDD);
      if (front) { Rr(13, 13, 1, 8, C.cD); Rr(8, 18, 9, 1, C.belt); Rr(13, 18, 2, 1, C.bk); P(15, 15, C.cD); }
      else { Rr(6, 12, 9, 9, C.bp); Rr(6, 12, 9, 1, C.bpL); Rr(6, 20, 9, 1, C.bpD); Rr(7, 15, 6, 3, C.bpD); Rr(8, 15, 4, 2, C.bp); Rr(5, 10, 11, 3, C.roll); Rr(5, 12, 11, 1, C.rollD); Rr(8, 10, 1, 3, C.belt); Rr(12, 10, 1, 3, C.belt); }
      // 목도리
      Rr(8, 10, 9, 2, C.sc); Rr(8, 10, 9, 1, C.scL); if (front) { Rr(9, 12, 2, 4, C.sc); P(10, 15, C.scD); } else { Rr(5, 11, 3, 3, C.sc); P(5, 13, C.scD); }
      // 후드
      for (let Y = 1; Y < 11; Y++) for (let X = 6; X < 18; X++) { const dx = (X - 11.8) / 5.5, dy = (Y - 5.6) / 4.9; if (dx * dx + dy * dy >= 1) continue; P(X, Y, dy < -0.45 ? C.cL : dx < -0.5 ? (front ? C.cD : C.cL) : dx > 0.55 ? (front ? C.cL : C.cD) : C.c); }
      if (front) { // 얼굴이 오른쪽으로 돌아가 있음
        Rr(11, 4, 6, 6, C.in); Rr(12, 5, 5, 5, C.sk); Rr(12, 5, 5, 1, C.hair); P(12, 6, C.hair); Rr(12, 9, 5, 1, C.skD);
        P(13, 7, '#1a1010'); P(16, 7, '#1a1010'); P(13, 6, C.skD); P(16, 6, C.skD); P(17, 8, C.sk); P(15, 8, C.skD);
      } else { Rr(10, 3, 5, 1, C.cD); P(16, 6, C.skD); P(16, 7, C.sk); } // 뒷모습: 볼이 살짝 보임
      // 앞쪽 팔 (오른쪽) + 등불
      const fa = walk ? Math.sin(ph) * 0.5 : 0.1, sx0 = 16, sy0 = 12 + bob, ex = sx0 + 1 + Math.sin(fa) * 3, ey = sy0 + 7 - Math.abs(fa);
      seg(sx0, sy0, ex, ey, 3, C.cD, C.c); rect(x, Math.round(ex), Math.round(ey), 3, 2, front ? C.sk : C.cDD);
      lantern(Math.round(ex), Math.round(ey) + 2, -fa * 1.6);
    } else if (dir === 0 || dir === 1) {
      const front = dir === 0;
      // 다리: 한쪽이 들리며 짧아지고 (무릎이 굽음) 다른 쪽은 땅을 디딤
      for (const side of [-1, 1]) {
        const lift = walk ? Math.max(0, Math.sin(ph) * side) * 2.2 : 0, lx = side < 0 ? 8 : 13;
        const footY = 29 - Math.round(lift), top = 22 + bob;
        rect(x, lx, top, 3, footY - top - 1, C.pa); px(x, lx + (side < 0 ? 0 : 2), top, C.paD);
        if (lift > 1) rect(x, lx, top + 3, 3, 1, C.paD); // 굽은 무릎 주름
        rect(x, lx - (front ? 0 : 0), footY - 2, 3, 3, C.bo); px(x, lx, footY - 2, C.boL);
        if (front && lift < 0.5) rect(x, lx, footY, 3, 1, C.bo); // 디딘 발은 앞코가 보임
      }
      // 팔: 앞뒤로 흔들림 → 앞으로 오면 손이 낮고 크게, 뒤로 가면 짧게 가려짐
      const armSw = -sw; // 다리와 반대로
      const armL = (front ? armSw : -armSw), armR = -armL;
      const drawArm = (ax, s1) => { const len = 7 + Math.round(s1 * 1.2), hx = ax + Math.round(s1 * 0.6); seg(ax + 1, 12 + bob, hx + 1, 12 + bob + len, 3, C.cD, C.c); if (s1 > -0.6) rect(x, hx, 12 + bob + len + 1, 3, 2, front ? C.sk : C.cDD); return { hx, hy: 12 + bob + len + 1 }; };
      const hL = drawArm(4, armL), hR = drawArm(17, armR);
      // 몸통 (외투) — 한 걸음마다 옷자락이 살짝 흔들림
      const hem = walk ? Math.round(sw) : 0;
      for (let Y = 11; Y < 23; Y++) { const w = Y < 19 ? 5 : 6, sx = Y >= 20 ? hem * (Y - 19) * 0.34 : 0; for (let X = 12 - w; X < 12 + w; X++) { const t = (X - (12 - w)) / (w * 2); P(X + Math.round(sx), Y, t < 0.22 ? C.cL : t > 0.78 ? C.cD : C.c); } }
      Rr(6 + hem, 22, 12, 1, C.cDD);
      if (front) { Rr(11, 13, 2, 8, C.cD); P(11, 13, C.cDD); Rr(7, 18, 10, 1, C.belt); Rr(11, 18, 2, 1, C.bk); P(8, 15, C.cD); P(15, 15, C.cD); Rr(14, 19, 2, 2, C.cD); }
      else {
        Rr(7, 12, 10, 9, C.bp); Rr(7, 12, 10, 1, C.bpL); Rr(7, 20, 10, 1, C.bpD); Rr(8, 15, 8, 3, C.bpD); Rr(9, 15, 6, 2, C.bp); P(11, 16, C.bk);
        Rr(6, 10, 12, 3, C.roll); Rr(6, 12, 12, 1, C.rollD); P(6, 11, C.rollD); P(17, 11, C.rollD); Rr(9, 10, 1, 3, C.belt); Rr(14, 10, 1, 3, C.belt);
      }
      Rr(7, 10, 10, 2, C.sc); Rr(7, 10, 10, 1, C.scL); P(16, 11, C.scD);
      if (front) { Rr(8, 12, 2, 4, C.sc); P(9, 15, C.scD); P(8, 12, C.scL); } else { Rr(14, 12, 2, 3, C.sc); P(15, 14, C.scD); }
      for (let Y = 1; Y < 11; Y++) for (let X = 6; X < 18; X++) { const dx = (X - 11.5) / 5.6, dy = (Y - 5.6) / 4.9; if (dx * dx + dy * dy >= 1) continue; P(X, Y, dy < -0.45 ? C.cL : dx < -0.55 ? C.cL : dx > 0.55 ? C.cD : C.c); }
      P(11, 1, C.cL); P(12, 1, C.cL);
      if (front) {
        Rr(9, 4, 6, 6, C.in); Rr(9, 5, 6, 5, C.sk); Rr(9, 5, 6, 1, C.hair); P(9, 6, C.hair); P(14, 6, C.hair); Rr(9, 9, 6, 1, C.skD); P(14, 7, C.skD); P(14, 8, C.skD);
        P(10, 7, '#1a1010'); P(13, 7, '#1a1010'); P(10, 6, C.skD); P(13, 6, C.skD); P(12, 8, C.skD);
      } else { Rr(9, 3, 6, 1, C.cD); P(11, 9, C.cD); P(12, 9, C.cD); }
      const h = front ? hR : hL; lantern(h.hx, h.hy + 1, (front ? armR : armL) * -0.8);
    } else {
      // 옆모습 (오른쪽을 봄): 허벅지 → 무릎 → 정강이로 다리를 굽혀 걸음
      const hipX = 11, hipY = 22 + bob;
      const leg = (off, near) => {
        const a = walk ? Math.sin(ph + off) : 0, swing = walk && Math.cos(ph + off) > 0; // 앞으로 나가는 다리는 무릎을 굽혀 들어 올림
        const th = a * 0.55, bend = swing ? 0.35 + Math.cos(ph + off) * 0.55 : 0.05;
        const kx = hipX + 1 + Math.sin(th) * 4.2, ky = hipY + Math.cos(th) * 4.2;
        const fx = kx + Math.sin(th - bend) * 4.2, fy = Math.min(29, ky + Math.cos(th - bend) * 4.2);
        const col = near ? C.pa : C.paD;
        seg(hipX, hipY, kx - 1, ky, 3, col); seg(kx - 1, ky, fx - 1, fy, 3, col);
        const by = Math.round(fy) - 1, bx = Math.round(fx) - 1, toeUp = swing && bend > 0.5 ? 1 : 0;
        rect(x, bx, by, 4, 2, C.bo); px(x, bx + 4, by + 1 - toeUp, C.bo); px(x, bx + 3, by, near ? C.boL : C.bo);
      };
      leg(Math.PI, false); // 뒷다리
      // 배낭 · 침낭
      Rr(4, 11, 5, 10, C.bp); Rr(4, 11, 5, 1, C.bpL); Rr(4, 20, 5, 1, C.bpD); P(4, 15, C.bpD); Rr(3, 9, 6, 3, C.roll); Rr(3, 11, 6, 1, C.rollD);
      // 뒤쪽 팔 (어둡게, 몸 뒤로 살짝 보임)
      const back = walk ? Math.sin(ph) * 0.6 : 0;
      seg(10, 12 + bob, 10 + Math.sin(back) * 6, 12 + bob + Math.cos(back) * 6, 2, C.cDD);
      // 몸통 — 앞으로 살짝 기울어짐
      for (let Y = 11; Y < 23; Y++) { const x0 = 8, x1 = Y < 19 ? 15 : 16, lean = walk ? Math.round((22 - Y) * 0.05) : 0; for (let X = x0; X < x1; X++) P(X + lean, Y, X < x0 + 2 ? C.cD : X > x1 - 2 ? C.cL : C.c); }
      Rr(8, 22, 9, 1, C.cDD); Rr(8, 18, 8, 1, C.belt);
      leg(0, true); // 앞다리
      // 목도리 (걸을 때 뒤로 더 날림)
      const fl = walk ? 1 + Math.round(Math.abs(Math.cos(ph))) : 0;
      Rr(8, 10, 8, 2, C.sc); Rr(8, 10, 8, 1, C.scL); Rr(6 - fl, 11, 3 + fl, 2, C.sc); P(5 - fl, 12, C.scD); P(6 - fl, 13, C.scD);
      for (let Y = 1; Y < 11; Y++) for (let X = 6; X < 17; X++) { const dx = (X - 11) / 5.4, dy = (Y - 5.6) / 4.9; if (dx * dx + dy * dy >= 1) continue; P(X + (walk ? 1 : 0) * (Y < 4 ? 0 : 0), Y, dy < -0.45 ? C.cL : dx < -0.5 ? C.cD : C.c); }
      Rr(12, 4, 4, 6, C.in); Rr(13, 5, 3, 5, C.sk); P(13, 5, C.hair); P(14, 5, C.hair); P(15, 7, '#1a1010'); P(16, 7, C.sk); P(16, 8, C.skD); Rr(13, 9, 3, 1, C.skD);
      // 앞쪽 팔: 어깨에서 흔들림 + 등불이 손끝에 매달려 반대로 흔들림
      const fa = walk ? -Math.sin(ph) * 0.55 : 0.15, sx0 = 12, sy0 = 12 + bob, ex = sx0 + Math.sin(fa) * 7, ey = sy0 + Math.cos(fa) * 7;
      seg(sx0, sy0, ex, ey, 3, C.cD, C.c); rect(x, Math.round(ex), Math.round(ey), 3, 2, C.sk);
      lantern(Math.round(ex), Math.round(ey) + 2, -fa * 2);
    }
    outlinePass(body.c, '#0c0a0e');
    const out = cv(24, 32); rect(out.x, 5, 29, 14, 2, 'rgba(0,0,0,0.38)'); rect(out.x, 7, 31, 10, 1, 'rgba(0,0,0,0.25)'); out.x.drawImage(body.c, 0, 0);
    return out.c;
  }
  const playerSet = (lit) => { const fr = Array.from({ length: WALK_N + 1 }, (_, i) => i), right = fr.map((f) => drawPlayer(3, f, lit)); const dr = fr.map((f) => drawPlayer(4, f, lit)), ur = fr.map((f) => drawPlayer(6, f, lit)); return [fr.map((f) => drawPlayer(0, f, lit)), fr.map((f) => drawPlayer(1, f, lit)), right.map(mirror), right, dr, dr.map(mirror), ur, ur.map(mirror)]; }; // 0 아래 · 1 위 · 2 왼 · 3 오 · 4 오른아래 · 5 왼아래 · 6 오른위 · 7 왼위
  S.WALK_N = WALK_N;
  S.player = playerSet(true);
  S.playerDark = playerSet(false);

  // ---------------- 괴물 「그것」 ----------------
  // 서 있는 모습: 구부정하고 아주 큼 (40×66) · 팔이 땅까지 · 갈라진 입 · 눈 여러 개
  // 프레임 0·1 걷기, 2 고개 꺾기(경련), 3 팔 벌리기(위협)
  S.monster = function (gen) {
    // 창백하고 마른 것: 비대칭 몸 · 관절이 하나 더 있는 팔 · 옆구리의 작은 팔 · 턱이 빠진 입 · 짝짝이 눈 · 벗겨진 살
    const P = gen >= 3 ? { s: '#aab6ba', m: '#7c8a8f', d: '#4b575b', dd: '#273033' } : gen >= 2 ? { s: '#adb28f', m: '#7d8264', d: '#4c513b', dd: '#292c20' } : { s: '#c0b59a', m: '#8c8168', d: '#574d3d', dd: '#2e281e' };
    const eye = gen >= 3 ? '#9cf3ff' : '#ffb4c8', hole = '#070203', gum = '#4a0a0c', tooth = '#e6ddc4', meat = ['#7a2a2a', '#5a1616', '#9a4a42'];
    const BLOOD = ['#5e0c0c', '#430707', '#7c1612', '#360505'];
    const limb = (x, ax, ay, bx, by, w0, w1, dark) => {
      const L = dark ? [P.m, P.d, P.dd] : [P.s, P.m, P.d], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2.5);
      for (let i = 0; i <= n; i++) { const t = i / n, X = ax + (bx - ax) * t, Y = ay + (by - ay) * t, w = w0 + (w1 - w0) * t;
        for (let dy = -Math.ceil(w); dy <= w; dy++) for (let dx = -Math.ceil(w); dx <= w; dx++) { if (dx * dx + dy * dy > w * w + 0.3) continue; px(x, X + dx, Y + dy, dx < -w * 0.2 ? L[0] : dx > w * 0.45 ? L[2] : L[1]); } }
    };
    const joint = (x, X, Y, dark) => { px(x, X, Y, dark ? P.d : P.m); px(x, X - 1, Y - 1, dark ? P.m : P.s); px(x, X + 1, Y, dark ? P.dd : P.d); };
    const fingers = (x, wx, wy, dirX, dirY, n, len, dark) => { for (let k = 0; k < n; k++) { const sp = (k - (n - 1) / 2) * 1.2; for (let j = 0; j < len; j++) { const bend = j > len * 0.6 ? 1 : 0; px(x, wx + dirX * j + sp * (dirY ? 0.5 + j * 0.12 : 0) + bend * dirX, wy + dirY * j + sp * (dirX ? 0.5 + j * 0.12 : 0), j >= len - 2 ? BLOOD[2] : dark ? P.m : P.s); } } };
    function skin(c, seed, splats, wounds) {
      const x = c.getContext('2d'), W2 = c.width, H2 = c.height, im = x.getImageData(0, 0, W2, H2), d = im.data, r = G.rng(seed);
      for (let Y = 0; Y < H2; Y++) for (let X = 0; X < W2; X++) { const j = (Y * W2 + X) * 4; if (d[j + 3] < 250 || d[j] + d[j + 1] + d[j + 2] < 200) continue;
        const n = G.noise(X / 3.2, Y / 3.2, seed); const f = n > 0.66 ? 0.78 : n < 0.25 ? 1.06 : 1; const g = r() < 0.07 ? 0.86 : 1; d[j] *= f * g; d[j + 1] *= f * g; d[j + 2] *= f * g * 0.97; }
      x.putImageData(im, 0, 0);
      x.globalCompositeOperation = 'source-atop';
      for (const [cx, cy, rw, rh] of wounds) { // 살이 벗겨진 자리: 붉은 근육 결 + 찢긴 가장자리
        for (let Y = -rh; Y <= rh; Y++) for (let X = -rw; X <= rw; X++) { const e = (X / rw) ** 2 + (Y / rh) ** 2; if (e > 1 - r() * 0.25) continue; x.fillStyle = e > 0.7 ? '#e0c8b0' : (X + Y * 2) % 3 === 0 ? meat[1] : r() < 0.2 ? meat[2] : meat[0]; x.fillRect(cx + X, cy + Y, 1, 1); }
      }
      for (const [cx, cy, rad, drip] of splats) {
        for (let Y = -rad; Y <= rad; Y++) for (let X = -rad; X <= rad; X++) { if (X * X + Y * Y > rad * rad * (0.55 + r() * 0.6)) continue; x.fillStyle = BLOOD[(r() * BLOOD.length) | 0]; x.fillRect(cx + X, cy + Y, 1, 1); }
        for (let k = 0; k < drip; k++) { const X = cx + Math.round((r() - 0.5) * rad * 1.6), len = 2 + (r() * 8 | 0); for (let j = 0; j < len; j++) { x.fillStyle = j > len - 2 ? BLOOD[3] : BLOOD[(r() * 3) | 0]; x.fillRect(X, cy + j, 1, 1); } }
      }
      x.globalCompositeOperation = 'source-over';
    }
    // 머리: 기울어지거나 거꾸로(inv) · 짝짝이 눈 + 이마의 작은 눈 · 턱이 빠져 아래로 길게 찢어진 입
    function head(x, hx, hy, tilt, open, eyes, inv) {
      const sk = (Y) => tilt * Y * 0.55, yy = (Y) => hy + (inv ? -Y : Y);
      for (let Y = -6; Y <= 6; Y++) for (let X = -5; X <= 5; X++) { const w = Y < 0 ? 4.3 : 4.3 - Y * 0.3, dx = X / w, dy = Y / 6.5; if (dx * dx + dy * dy >= 1) continue; px(x, hx + X + sk(Y), yy(Y), dx < -0.35 ? P.s : dx > 0.5 ? P.d : P.s); }
      for (let Y = -5; Y <= -3; Y++) px(x, hx + 3 + sk(Y), yy(Y), P.m); // 움푹 꺼진 관자놀이
      // 짝짝이 눈: 왼쪽은 크고 움푹, 오른쪽은 작고 아래로 처짐 + 이마에 작은 눈
      const E = [[-2, -3, 2, 2], [2, -2, 1, 1], [0, -5, 1, 1]];
      for (const [ex, ey, w, h] of E) { const X = Math.round(hx + ex + sk(ey)), Y = yy(ey); rect(x, X - (w > 1 ? 1 : 0), Math.min(Y, yy(ey + h - 1)), w + (w > 1 ? 1 : 0), h + 1, P.dd); px(x, X, Y, eye); eyes.push([X, Y]); }
      px(x, Math.round(hx - 3 + sk(-1)), yy(-1), BLOOD[0]); px(x, Math.round(hx - 3 + sk(0)), yy(0), BLOOD[1]); // 눈에서 흐르는 피
      // 입: 얼굴 아래로 길게 늘어진 턱 (벌리면 더 길게)
      const top = 1, len = open ? 13 : 9, rx0 = open ? 2.8 : 2.2;
      for (let Y = top; Y <= top + len; Y++) { const t = (Y - top) / len, rx = rx0 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) + 0.4; for (let X = -4; X <= 4; X++) { const Xp = Math.round(hx + X + sk(Y) + (Y > 6 ? (Y - 6) * 0.25 : 0)), Yp = yy(Y); const a = Math.abs(X); if (a < rx) px(x, Xp, Yp, t > 0.55 ? gum : hole); else if (a < rx + 1.2) px(x, Xp, Yp, (Y % 2 === 0) ? tooth : (Y > 6 ? P.m : P.d)); } }
      for (let k = 0; k < 3; k++) px(x, Math.round(hx - 1 + k + sk(top + len + 1)), yy(top + len + 1 + (k % 2)), BLOOD[k % 3]); // 턱 끝에서 떨어지는 피
    }
    const stand = [], eyeStand = [];
    for (let f = 0; f < 4; f++) {
      const W = 60, H = 92, { c, x } = cv(W, H), cx = 28, gy = 89, sw = f === 0 ? 1 : f === 1 ? -1 : 0, raise = f === 3, tw = f === 2;
      x.fillStyle = 'rgba(0,0,0,0.45)'; x.beginPath(); x.ellipse(cx + 2, gy + 1, 16, 2.5, 0, 0, Math.PI * 2); x.fill();
      // 다리: 무릎이 거꾸로 꺾인 다리 (짐승처럼) · 왼쪽이 더 짧아 몸이 기울어짐
      for (const side of [-1, 1]) {
        const dark = side < 0, hx = cx + side * 3, kx = cx + side * 3 - 3 + sw * side, ky = side < 0 ? 67 : 69, ax = cx + side * 4 + 2 - sw * side, ay = 79, fx = cx + side * 5 + sw * side * 0.5;
        limb(x, hx, 56, kx, ky, 2.3, 1.4, dark); limb(x, kx, ky, ax, ay, 1.4, 1.0, dark); limb(x, ax, ay, fx, gy, 1.0, 0.8, dark);
        joint(x, kx, ky, dark); joint(x, ax, ay, dark); for (let k = 0; k < 4; k++) px(x, fx + side * k, gy + 1, dark ? P.dd : P.d);
      }
      // 몸통: 앙상하고 오른쪽 어깨가 솟은 비뚤어진 몸 · 등뼈가 튀어나옴
      for (let Y = 28; Y <= 57; Y++) { const hw = Y < 32 ? 4 + (Y - 28) * 0.7 : Y < 48 ? 6.8 - (Y - 32) * 0.2 : 3.6 + (Y - 48) * 0.15, sx = cx + (Y - 42) * -0.12;
        for (let X = Math.round(sx - hw); X <= Math.round(sx + hw); X++) { const t = (X - (sx - hw)) / (hw * 2), lift = Y < 32 && X > sx ? -Math.round((X - sx) * 0.35) : 0; px(x, X, Y + lift, t < 0.3 ? P.s : t > 0.78 ? P.d : P.m); } }
      for (let k = 0; k < 5; k++) { const Y = 33 + k * 2.6; for (let X = -5 + k * 0.5; X <= 5 - k * 0.5; X++) if (Math.abs(X) > 0.8) px(x, cx + X, Y + Math.abs(X) * 0.4, P.d); }
      for (let Y = 46; Y < 52; Y++) for (let X = -2; X <= 2; X++) px(x, cx + X, Y, P.d);
      for (let Y = 30; Y < 56; Y += 3) px(x, cx - 7 + (Y - 42) * -0.12, Y, P.s); // 옆으로 튀어나온 등뼈 마디
      // 왼팔: 관절이 하나 더 있는 아주 긴 팔 — 땅에 손가락을 끌고 다님 (덮칠 때는 머리 위로 꺾여 올라감)
      {
        const sx = cx - 6, sy = 32;
        const j1 = raise ? [sx - 8, 22] : [sx - 4, 46 + sw], j2 = raise ? [sx - 4, 10] : [sx - 7, 62 - sw], wr = raise ? [sx - 12, 2] : [sx - 3, gy - 6];
        limb(x, sx, sy, j1[0], j1[1], 1.7, 1.3, true); limb(x, j1[0], j1[1], j2[0], j2[1], 1.3, 1.1, true); limb(x, j2[0], j2[1], wr[0], wr[1], 1.1, 0.9, true);
        joint(x, j1[0], j1[1], true); joint(x, j2[0], j2[1], true);
        if (raise) fingers(x, wr[0], wr[1], 0, -1, 4, 8, true); else fingers(x, wr[0], wr[1], 0, 1, 4, 6, true);
      }
      // 오른팔: 짧고 팔꿈치가 뒤로 꺾임
      {
        const sx = cx + 6, sy = 29, ex = raise ? sx + 10 : sx + 7, ey = raise ? 15 : 40 + sw, wx = raise ? sx + 9 : sx + 2, wy = raise ? 3 : 54 - sw;
        limb(x, sx, sy, ex, ey, 1.6, 1.2, false); limb(x, ex, ey, wx, wy, 1.2, 0.9, false); joint(x, ex, ey, false);
        fingers(x, wx, wy, raise ? 0 : -0.3, raise ? -1 : 1, 4, 7, false);
      }
      // 옆구리에서 돋아난 작은 팔 (덜 자란 팔이 꿈틀거림)
      { const bx = cx + 5, by = 44, ex = bx + 5, ey = 41 + (f % 2) * 3, wx = bx + 7, wy = 47 + (f % 2) * 2; limb(x, bx, by, ex, ey, 1.1, 0.8, false); limb(x, ex, ey, wx, wy, 0.8, 0.6, false); fingers(x, wx, wy, 0.4, 1, 3, 3, false); }
      // 목: 길고 꺾인 목 → 머리는 늘 옆으로 기울어 있음 (꿈틀할 땐 반대로 확 꺾임)
      const hx = cx + (tw ? -7 : 4), hy = 8 + (tw ? 4 : 0), tilt = tw ? -1.2 : 0.55;
      limb(x, cx, 30, cx + 1, 21, 1.5, 1.2, false); limb(x, cx + 1, 21, hx, hy + 5, 1.2, 1.1, false);
      for (let k = 0; k < 5; k++) { const t = k / 5; px(x, Math.round(cx + 1 + (hx - cx - 1) * t) + 1, Math.round(21 + (hy + 5 - 21) * t), P.m); }
      const eyes = []; head(x, hx, hy, tilt, f >= 2, eyes, false);
      skin(c, 600 + f * 7 + gen, [[cx - 2, 37, 3, 5], [cx + 3, 49, 2, 3], [cx - 4, 61, 2, 3], [cx + 5, 66, 1, 2]], [[cx + 3, 38, 2, 3], [cx - 3, 64, 1, 3], [cx - 1, 50, 1, 2]]);
      outlinePass(c, '#050303'); glowPass(c, eye, 2);
      stand.push(c); eyeStand.push(eyes);
    }
    // 쫓을 때: 다리 여섯 개로 높이 서서 달려옴 · 머리가 거꾸로 뒤집힌 채 목을 앞으로 뺌
    const crawl = [], eyeCrawl = [];
    for (let f = 0; f < 2; f++) {
      const W = 82, H = 56, { c, x } = cv(W, H), gy = 53, ph = f * Math.PI;
      x.fillStyle = 'rgba(0,0,0,0.45)'; x.beginPath(); x.ellipse(38, gy + 1, 29, 3, 0, 0, Math.PI * 2); x.fill();
      const leg = (ax, ay, kdx, fdx, dark, p) => { const step = Math.sin(p) * 5, lift = Math.max(0, Math.cos(p)) * 3, kx = ax + kdx + step * 0.4, ky = 4 + Math.sin(p) * 1.5, fx = ax + fdx + step;
        limb(x, ax, ay, kx, ky, 1.6, 1.1, dark); limb(x, kx, ky, fx, gy - lift, 1.1, 0.7, dark); joint(x, kx, ky, dark); for (let k = 0; k < 3; k++) px(x, fx + Math.sign(fdx || 1) * k, gy - lift + 1, dark ? P.dd : P.d); };
      leg(45, 24, 7, 11, true, ph + 1.6); leg(35, 25, 1, 3, true, ph + 3.1); leg(26, 24, -7, -10, true, ph + 4.7);
      for (let Y = 17; Y <= 31; Y++) { const hw = 13 - Math.abs(Y - 24) * 1.4; if (hw <= 0) continue; for (let X = Math.round(35 - hw); X <= Math.round(35 + hw); X++) px(x, X, Y + Math.round(Math.sin((X - 22) / 26 * Math.PI) * -2), Y < 21 ? P.s : Y > 28 ? P.d : P.m); }
      for (let k = 0; k < 6; k++) for (let j = 0; j < 4; j++) px(x, 26 + k * 3, 23 + j - Math.round(Math.sin((26 + k * 3 - 22) / 26 * Math.PI) * 2), P.d);
      for (let k = 0; k < 6; k++) px(x, 25 + k * 4, 16 - Math.round(Math.sin((25 + k * 4 - 22) / 26 * Math.PI) * 2), P.s); // 등뼈 돌기
      leg(43, 26, 8, 12, false, ph); leg(34, 27, 0, 2, false, ph + 1.5); leg(28, 26, -8, -11, false, ph + Math.PI);
      limb(x, 46, 21, 54, 12, 1.6, 1.2, false); limb(x, 54, 12, 62, 13, 1.2, 1.1, false);
      const eyes = []; head(x, 67, 17, -0.4, true, eyes, true); // 거꾸로 뒤집힌 머리: 입이 위, 눈이 아래
      skin(c, 700 + f * 7 + gen, [[36, 29, 3, 4], [48, 18, 2, 2]], [[30, 22, 2, 2], [42, 25, 2, 1]]);
      outlinePass(c, '#050303'); glowPass(c, eye, 2);
      crawl.push(c); eyeCrawl.push(eyes);
    }
    return { stand, crawl, eye, eyes: { stand: eyeStand, crawl: eyeCrawl } };
  };
  // 어둠 조각
  S.crawler = [0, 1].map((f) => { const { c, x } = cv(22, 14), r = G.rng(9 + f); for (let Y = 3; Y < 12; Y++) for (let X = 3; X < 19; X++) { const dx = (X - 11) / 8, dy = (Y - 8) / 4.5; if (dx * dx + dy * dy < 1 - r() * 0.2) px(x, X, Y, '#07060b'); } for (let i = 0; i < 4; i++) { const ph = f ? 1 : -1; for (let k = 0; k < 4; k++) { px(x, 3 - k + (i % 2) * ph, 6 + i * 2 + k * 0.4, '#07060b'); px(x, 18 + k - (i % 2) * ph, 6 + i * 2 + k * 0.4, '#07060b'); } } return c; });

  // ---------------- 아이템 아이콘 (12×12, HUD 용) ----------------
  function icon(draw) { const { c, x } = cv(12, 12); draw(x); return c; }

  // ---------------- 사막 · 설원 ----------------
  // 그림 색 바꾸기 (픽셀마다)
  function remap(src, fn) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.drawImage(src, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { const o = fn(d[i], d[i + 1], d[i + 2], (i >> 2) % c.width, ((i >> 2) / c.width) | 0); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; }
    x.putImageData(im, 0, 0); return c;
  }
  const lum = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
  const tint = (L, a, b2, c2) => [G.clamp(L * a[0] + b2, 0, 255), G.clamp(L * a[1] + c2, 0, 255), G.clamp(L * a[2], 0, 255)];
  // 눈 덮기: 위가 비어 있는 픽셀(윗면 · 가지 위)에 눈을 얹음
  function snowify(src, depth, seed) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.drawImage(src, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data, W2 = c.width, H2 = c.height, r = G.rng(seed || 7);
    const op = (X, Y) => X >= 0 && Y >= 0 && X < W2 && Y < H2 && d[(Y * W2 + X) * 4 + 3] > 200;
    const mark = new Uint8Array(W2 * H2);
    for (let Y = 0; Y < H2; Y++) for (let X = 0; X < W2; X++) {
      if (!op(X, Y) || op(X, Y - 1)) continue;
      const dep = depth + (r() < 0.4 ? 1 : 0);
      for (let k = 0; k < dep && op(X, Y + k); k++) mark[(Y + k) * W2 + X] = k + 1;
    }
    for (let i = 0; i < W2 * H2; i++) if (mark[i]) {
      const j = i * 4, k = mark[i], lit = (i % W2) < W2 * 0.55;
      const col = k === 1 ? (lit ? [232, 238, 244] : [206, 216, 226]) : (lit ? [200, 212, 224] : [170, 184, 200]);
      d[j] = col[0]; d[j + 1] = col[1]; d[j + 2] = col[2];
    }
    x.putImageData(im, 0, 0); return c;
  }
  S.tile.dune = [0, 1, 2, 3].map((v) => { const { c, x } = cv(R, R), r = G.rng(61 + v); rect(x, 0, 0, R, R, '#6e5c3c'); speck(x, R, R, ['#7a6644', '#62523a', '#84704a', '#5a4a33'], 240, r);
    for (let k = 0; k < 3; k++) { const Y0 = 4 + k * 7 + (r() * 3 | 0), ph = r() * 6; for (let X = 0; X < R; X++) { const Y = Y0 + Math.round(Math.sin(X / 4 + ph) * 1.2); px(x, X, Y, '#86724c'); px(x, X, Y + 1, '#55462f'); } } return c; });
  S.tile.snow = [0, 1, 2, 3].map((v) => { const { c, x } = cv(R, R), r = G.rng(71 + v); rect(x, 0, 0, R, R, '#a9b3bd'); speck(x, R, R, ['#b6c0c9', '#9ca7b2', '#c4ccd4', '#93a0ac'], 200, r);
    for (let i = 0; i < 3; i++) { const X = r() * 20, Y = r() * 20; rect(x, X, Y, 4, 2, '#97a3b0'); rect(x, X + 1, Y - 1, 3, 1, '#c6ced6'); } for (let i = 0; i < 5; i++) px(x, r() * R, r() * R, '#eef3f7'); return c; });
  S.tile.ice = [0, 1].map((v) => { const { c, x } = cv(R, R), r = G.rng(81 + v); rect(x, 0, 0, R, R, '#4f6a80'); speck(x, R, R, ['#5a778e', '#46607a', '#6a879c'], 110, r);
    let X = r() * R, Y = 0; for (let i = 0; i < 26; i++) { px(x, X, Y, '#9fb6c6'); X += (r() - 0.5) * 2.2; Y += 1; } for (let i = 0; i < 6; i++) rect(x, 3 + i * 3, 4 + i * 2, 3, 1, '#7d98ac'); return c; });
  // 선인장 (곧게 선 몸통 + 팔)
  S.cactus = [0, 1, 2].map((v) => {
    const W2 = 30, H2 = 42, { c, x } = cv(W2, H2), r = G.rng(501 + v), cx = 15, base = H2 - 3, th = v === 2 ? 22 : 32 + v * 3;
    for (let Y = 0; Y < 5; Y++) for (let X = 0; X < 20; X++) { const dx = (X - 10) / 10, dy = (Y - 2) / 2.5; if (dx * dx + dy * dy < 1) px(x, cx - 6 + X, base - 1 + Y - 2, 'rgba(10,8,0,0.35)'); }
    const col = (X0, Y0, Y1, w) => { for (let Y = Y0; Y <= Y1; Y++) for (let X = -w; X <= w; X++) { const e = Math.abs(X) === w, f = X / w; px(x, X0 + X, Y, e ? '#1f3a24' : f < -0.3 ? '#5e9a54' : f > 0.4 ? '#2f5634' : (X % 2 ? '#3f7444' : '#4a8250')); } for (let X = -w + 1; X < w; X++) px(x, X0 + X, Y0 - 1, X < 0 ? '#5e9a54' : '#3f7444'); };
    col(cx, base - th, base, 3);
    if (v !== 2) { const ay = base - th * 0.55, ay2 = base - th * 0.4; for (let X = 0; X < 6; X++) { px(x, cx - 3 - X, ay + 2, '#3f7444'); px(x, cx - 3 - X, ay + 3, '#2f5634'); px(x, cx - 3 - X, ay + 1, '#5e9a54'); } col(cx - 8, ay - 9, ay + 3, 2);
      if (v === 1) { for (let X = 0; X < 5; X++) { px(x, cx + 3 + X, ay2 + 2, '#3f7444'); px(x, cx + 3 + X, ay2 + 3, '#2f5634'); px(x, cx + 3 + X, ay2 + 1, '#5e9a54'); } col(cx + 8, ay2 - 7, ay2 + 3, 2); } }
    else { col(cx - 6, base - 14, base, 2); col(cx + 6, base - 11, base, 2); }
    for (let i = 0; i < 18; i++) { const X = cx - 9 + r() * 18, Y = base - th + r() * th; const im = x.getImageData(X | 0, Y | 0, 1, 1).data; if (im[3] > 200) px(x, X, Y, '#d8d2a0'); }
    if (v === 0) { px(x, cx - 1, base - th - 2, '#d0485a'); px(x, cx + 1, base - th - 2, '#e8c040'); }
    return c;
  });
  S.drybush = S.bush.map((b) => remap(b, (r2, g2, b2) => { const L = lum(r2, g2, b2); return tint(L, [1.35, 1.05, 0.62], 22, 12); }));
  S.snowbush = S.bush.map((b, i) => snowify(remap(b, (r2, g2, b2) => [r2 * 0.75, g2 * 0.85, b2 * 1.05]), 2, 31 + i));
  S.rockSand = S.rock.map((b) => remap(b, (r2, g2, b2) => { const L = lum(r2, g2, b2); return tint(L, [1.32, 1.0, 0.7], 18, 8); }));
  S.rockSnow = S.rock.map((b, i) => snowify(b, 3, 41 + i));
  S.trees.snowpine = S.trees.pine.map((b, i) => snowify(remap(b, (r2, g2, b2) => [r2 * 0.8, g2 * 0.88, b2 * 1.08]), 2, 51 + i));
  S.trees.snowdead = S.trees.dead.map((b, i) => snowify(b, 1, 61 + i));
  S.trees.palm = [0, 1].map((v) => {
    const W2 = 70, H2 = 80, { c, x } = cv(W2, H2), r = G.rng(701 + v), base = H2 - 4; let X = 35, lean = v ? 0.12 : -0.1;
    for (let Y = 0; Y < 5; Y++) for (let k = 0; k < 26; k++) { const dx = (k - 13) / 13, dy = (Y - 2) / 2.5; if (dx * dx + dy * dy < 1) px(x, 22 + k, base - 1 + Y - 2, 'rgba(10,8,0,0.35)'); }
    let tx = X, ty = base; for (let i = 0; i < 44; i++) { tx = X + lean * i + Math.sin(i / 12) * 1.5; ty = base - i; for (let k = -2; k <= 2; k++) px(x, tx + k, ty, k === -2 ? '#8a6a44' : k === 2 ? '#4a3420' : (i % 4 === 0 ? '#5a4028' : '#6e5232')); }
    const fr = (ang, len) => { for (let i = 0; i < len; i++) { const t = i / len, Xf = tx + Math.cos(ang) * i, Yf = ty + Math.sin(ang) * i + t * t * 9; px(x, Xf, Yf, '#3f7a3a'); px(x, Xf, Yf + 1, '#2a5430'); if (i % 2 === 0) { px(x, Xf + Math.sin(ang) * 2, Yf - Math.cos(ang) * 2 + 1, '#4f8a44'); px(x, Xf - Math.sin(ang) * 2, Yf + Math.cos(ang) * 2 + 1, '#2f6034'); } } };
    for (let k = 0; k < 8; k++) fr(-Math.PI + k * Math.PI / 7 + (r() - 0.5) * 0.2, 16 + r() * 6);
    rect(x, tx - 2, ty, 4, 3, '#5a4028'); px(x, tx - 1, ty + 2, '#3a2a18');
    return c;
  });
  {
    const D = S.decor;
    D.dry = [0, 1, 2].map((v) => { const W2 = 10 + v * 2, { c, x } = cv(W2, 11), r = G.rng(1101 + v); for (let k = 0; k < 4 + v; k++) { const X = 1 + r() * (W2 - 2), h = 3 + (r() * (3 + v) | 0), bend = r() < 0.5 ? -1 : 1; for (let i = 0; i < h; i++) px(x, X + (i > h * 0.5 ? bend * (i - h * 0.5) * 0.6 : 0), 10 - i, i > h - 2 ? '#c8b070' : i > h / 2 ? '#9a8450' : '#6e5a36'); } return c; });
    D.bone = [0, 1].map((v) => { const { c, x } = cv(12, 6); if (v) { rect(x, 2, 2, 8, 1, '#d8d2c0'); rect(x, 1, 1, 2, 3, '#e8e2d0'); rect(x, 9, 1, 2, 3, '#e8e2d0'); rect(x, 2, 3, 8, 1, '#9a9480'); } else { for (let i = 0; i < 4; i++) { rect(x, 2 + i * 2, 1, 1, 4, '#d8d2c0'); px(x, 2 + i * 2, 5, '#8a8470'); } rect(x, 1, 1, 9, 1, '#e8e2d0'); } return c; });
    D.skull = [0].map(() => { const { c, x } = cv(20, 12); rect(x, 6, 3, 8, 6, '#e0dac8'); rect(x, 7, 9, 6, 2, '#c8c2b0'); px(x, 8, 5, '#2a241c'); px(x, 11, 5, '#2a241c'); px(x, 8, 6, '#2a241c'); px(x, 11, 6, '#2a241c'); for (let i = 0; i < 5; i++) { px(x, 5 - i, 3 - (i > 2 ? 1 : 0), '#e8e2d0'); px(x, 14 + i, 3 - (i > 2 ? 1 : 0), '#e8e2d0'); } rect(x, 4, 10, 12, 1, 'rgba(0,0,0,0.25)'); return c; });
    D.snowtuft = [0, 1, 2].map((v) => { const W2 = 10 + v * 2, { c, x } = cv(W2, 11), r = G.rng(1201 + v); for (let k = 0; k < 3 + v; k++) { const X = 1 + r() * (W2 - 2), h = 3 + (r() * (3 + v) | 0); for (let i = 0; i < h; i++) px(x, X, 10 - i, i === h - 1 ? '#e8eef3' : i > h / 2 ? '#6a6a58' : '#4e4c40'); } rect(x, 0, 9, W2, 2, '#c8d0d8'); return c; });
    D.mound = [0, 1].map((v) => { const W2 = 16 + v * 6, { c, x } = cv(W2, 9); for (let Y = 0; Y < 8; Y++) for (let X = 0; X < W2; X++) { const dx = (X - W2 / 2) / (W2 / 2), dy = (Y - 4.5) / 3.5; const d = dx * dx + dy * dy; if (d < 1) px(x, X, Y, dy < -0.2 ? '#e4eaf0' : dy > 0.5 ? '#8e9aa8' : '#c4ccd6'); } return c; });
    D.snowlog = [0].map(() => snowify(D.log[0], 2, 77));
  }

  // ---------------- HUD 아이콘 (11×11) ----------------
  const hudIco = (rows, pal) => { const { c, x } = cv(11, 11); rows.forEach((row, Y) => { for (let X = 0; X < row.length; X++) { const ch = row[X]; if (ch !== '.') px(x, X, Y, pal[ch]); } }); return c; };
  S.hud = {
    hp: hudIco(['...........', '.oo...oo...', 'orro.orro..', 'orhrrrrrro.', 'orrrrrrrro.', 'orrrrrrrro.', '.orrrrrro..', '..orrrro...', '...orro....', '....oo.....', '...........'], { o: '#1a0608', r: '#c63a3a', h: '#ff9a8a' }),
    food: hudIco(['...........', '......oo...', '.....owwo..', '..oooowwo..', '.ommmmoo...', 'ommhmmmo...', 'ommmmmmo...', 'ommmmmdo...', '.ommddo....', '..oooo.....', '...........'], { o: '#1a0e06', m: '#c4703a', h: '#f0b070', d: '#8a4a26', w: '#e8e2d0' }),
    san: hudIco(['...........', '...........', '...ooooo...', '.oowwwwwoo.', 'owwwpppwwwo', 'owwpkkkpwwo', 'owwwpppwwwo', '.oowwwwwoo.', '...ooooo...', '...........', '...........'], { o: '#0e0818', w: '#d8d0e8', p: '#8a6ad8', k: '#140a24' }),
    lan: hudIco(['....oo.....', '...o..o....', '..oooooo...', '..oyyyyo...', '.oyhwhyyo..', '.oyywwyyo..', '.oyyyyyyo..', '..oyyyyo...', '..oooooo...', '...oooo....', '...........'], { o: '#1a1206', y: '#e8a43a', h: '#fff0b0', w: '#ffe070' }),
    sta: hudIco(['...........', '..bbbbb....', '.........b.', '.bbbbbbbbb.', '...........', '..bbbbbbb..', '........b..', 'bbbbbbbbb..', '...........', '....bbbb...', '...........'], { b: '#7ac0d8' })
  };
  S.icon = {
    wood: icon((x) => { rect(x, 1, 4, 10, 3, '#6b4b2e'); rect(x, 1, 7, 10, 3, '#5c3f26'); rect(x, 1, 4, 2, 6, '#c49a63'); px(x, 2, 5, '#8a6a43'); px(x, 2, 8, '#8a6a43'); }),
    stone: icon((x) => { rect(x, 2, 4, 8, 6, '#6a6872'); rect(x, 3, 3, 5, 1, '#7c7a85'); rect(x, 7, 8, 3, 2, '#4a4852'); }),
    scrap: icon((x) => { rect(x, 1, 6, 6, 2, '#7d8189'); rect(x, 4, 3, 2, 7, '#5b5f66'); rect(x, 7, 5, 4, 4, '#8a5a3a'); }),
    oil: icon((x) => { rect(x, 3, 3, 6, 8, '#3a2a12'); rect(x, 4, 1, 4, 2, '#6b6b72'); rect(x, 4, 5, 4, 3, '#d1a23a'); }),
    berry: icon((x) => { for (const [X, Y] of [[3, 5], [6, 4], [5, 7], [8, 6], [7, 8]]) { rect(x, X, Y, 2, 2, '#b3263a'); px(x, X, Y, '#e35a6a'); } rect(x, 5, 2, 2, 2, '#2a5232'); }),
    fiber: icon((x) => { for (let i = 0; i < 4; i++) rect(x, 2 + i * 2, 2, 1, 9, i % 2 ? '#7d9a4a' : '#5f7a38'); }),
    trace: icon((x) => { for (let i = 0; i < 3; i++) rect(x, 2 + i * 3, 2 + i, 1, 8 - i, '#8a5ad8'); px(x, 9, 9, '#c8f'); }),
    torch: icon((x) => { rect(x, 5, 4, 2, 8, '#4a321f'); rect(x, 4, 1, 4, 4, '#ff8a2a'); rect(x, 5, 2, 2, 2, '#ffe08a'); }),
    campfire: icon((x) => { rect(x, 1, 9, 10, 2, '#4a321f'); rect(x, 3, 4, 6, 5, '#ff7a1a'); rect(x, 4, 5, 4, 3, '#ffe08a'); }),
    wall: icon((x) => { for (let X = 0; X < 12; X += 3) rect(x, X, 2, 3, 9, X % 6 ? '#5c3f26' : '#7d5a37'); }),
    door: icon((x) => { rect(x, 2, 1, 8, 10, '#7d5a37'); rect(x, 2, 6, 8, 1, '#5c3f26'); px(x, 8, 7, '#d1a23a'); }),
    trap: icon((x) => { rect(x, 1, 6, 10, 2, '#5b5f66'); for (let i = 0; i < 5; i++) { px(x, 1 + i * 2, 4, '#9aa0a8'); px(x, 1 + i * 2, 9, '#9aa0a8'); } }),
    lure: icon((x) => { rect(x, 2, 4, 8, 7, '#6b4b2e'); rect(x, 3, 2, 6, 2, '#9aa0a8'); px(x, 1, 1, '#ffe08a'); px(x, 10, 1, '#ffe08a'); }),
    lamp: icon((x) => { rect(x, 5, 5, 2, 7, '#2b2b30'); rect(x, 2, 1, 8, 5, '#3a3a42'); rect(x, 3, 2, 6, 3, '#fff1b0'); }),
    bench: icon((x) => { rect(x, 0, 4, 12, 3, '#7d5a37'); rect(x, 1, 7, 2, 4, '#4a321f'); rect(x, 9, 7, 2, 4, '#4a321f'); }),
    lab: icon((x) => { rect(x, 0, 6, 12, 2, '#3d4a52'); rect(x, 2, 1, 3, 5, '#6a9b8a'); rect(x, 7, 2, 2, 4, '#a33a5a'); }),
    bed: icon((x) => { rect(x, 0, 4, 12, 6, '#8a2e3a'); rect(x, 0, 4, 4, 6, '#d8d2c4'); }),
    chest: icon((x) => { rect(x, 1, 3, 10, 8, '#6b4b2e'); rect(x, 1, 3, 10, 3, '#87613d'); rect(x, 5, 6, 2, 2, '#d1a23a'); }),
    flare: icon((x) => { rect(x, 4, 3, 4, 8, '#b3263a'); rect(x, 4, 1, 4, 2, '#fff1b0'); }),
    spear: icon((x) => { for (let i = 0; i < 9; i++) px(x, 1 + i, 10 - i, '#6b4b2e'); rect(x, 9, 1, 2, 2, '#c9ced6'); }),
    cage: icon((x) => { rect(x, 0, 0, 12, 1, '#2b2b30'); rect(x, 0, 11, 12, 1, '#2b2b30'); for (let X = 0; X < 12; X += 3) rect(x, X, 0, 1, 12, '#c9d6ff'); }),
    uvlamp: icon((x) => { rect(x, 5, 5, 2, 7, '#2b2b30'); rect(x, 2, 1, 8, 5, '#3a3a42'); rect(x, 3, 2, 6, 3, '#b48aff'); }),
    meal: icon((x) => { rect(x, 1, 6, 10, 4, '#d8d2c4'); rect(x, 3, 4, 6, 3, '#8a5a3a'); px(x, 5, 3, '#b3263a'); })
  };
})();
