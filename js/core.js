// =====================================================================
// 그림자는 기억한다 — 기본 도구 (난수 · 수학 · 입력 · 화면)
// =====================================================================
'use strict';
const G = window.G = {};
G.TS = 16;            // 게임 안 거리 단위 (한 칸 = 16)
G.RS = 24;            // 화면에 그리는 한 칸 크기 (픽셀) — 그림이 더 촘촘함
G.K = G.RS / G.TS;    // 게임 좌표 → 화면 좌표
G.VW = 640;           // 내부 해상도 (픽셀 그대로 키워서 보여 줌)
G.VH = 360;
G.SS = 2;             // 화면을 실제로는 두 배 촘촘하게 그림 (좌표는 그대로 640×360 기준, 고해상도 그림은 반 크기로 찍어 두 배 디테일)
// 고해상도(hd) 그림이면 반 크기로 찍음
G.blit = (ctx, s, x, y) => { const k = s.hd || 1; if (k === 1) ctx.drawImage(s, x, y); else ctx.drawImage(s, x, y, s.width / k, s.height / k); };
G.sw = (s) => s.width / (s.hd || 1); G.sh = (s) => s.height / (s.hd || 1);

G.rng = function (seed) {
  let a = seed >>> 0;
  return function () { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
G.hash = function (x, y, s) { let h = (s | 0) ^ 0x9e3779b9; h = Math.imul(h ^ (x | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h ^ (y | 0), 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
G.lerp = (a, b, t) => a + (b - a) * t;
// 사람 그리기: 가만히 서 있으면 숨 쉼 (4프레임)
//  1 기본(잠시 머묾) → 2 들이마심: 머리·몸통·팔이 1px 위로, 발·바지 끝은 바닥에 그대로 (허리 1px 늘어남), 손끝 1px 바깥으로
//  → 3 정점: 2와 같고 머리카락 끝만 1px 옆으로 → 4 내쉼: 기본 자세 (입김)
const BR_HOLD = 2.5, BR_F = 0.225, BR_T = BR_HOLD + BR_F * 3; // 프레임 2·3·4는 0.225초씩, 1은 2.5초 머묾 → 약 3.2초에 한 번
G.breathT = (seed) => (performance.now() / 1000 + (seed || 0) * BR_T) % BR_T;
G.breathFrame = (seed) => { const t = G.breathT(seed); return t < BR_HOLD ? 1 : t < BR_HOLD + BR_F ? 2 : t < BR_HOLD + BR_F * 2 ? 3 : 4; };
G.breathBob = (seed) => { const f = G.breathFrame(seed); return f === 2 || f === 3 ? 1.5 : 0; }; // 들이마실 때 손전등 빛도 1~2px 올라감
G.cold = false; // 추운 곳(밤 · 눈밭 · 바깥 밤): 내쉴 때 입김
G.drawChar = function (ctx, s, x, y, idle, seed, w, h) {
  w = w || s.width / (s.hd || 1); h = h || s.height / (s.hd || 1);
  const f = idle ? G.breathFrame(seed) : 1, SW = s.width, SH = s.height, kx = w / SW, ky = h / SH;
  if (f === 1 || f === 4) ctx.drawImage(s, x, y, w, h);
  else {
    const sp = Math.round(SH * 0.66), low = SH - sp; // 허리: 이 아래(바지 끝 · 발)는 고정
    ctx.drawImage(s, 0, sp, SW, low, x, y + sp * ky, w, low * ky);                       // 다리 · 발
    ctx.drawImage(s, 0, sp - (s.hd || 1), SW, s.hd || 1, x, y + sp * ky - 1, w, 1);       // 늘어난 허리 1px
    const hair = f === 3 ? Math.round(SH * 0.08) : 0, hi = hair * ky;
    if (hair) ctx.drawImage(s, 0, 0, SW, hair, x + (Math.floor((seed || 0) * 10) % 2 ? 1 : -1), y - 1, w, hi); // 머리카락 끝 1px 옆으로
    ctx.drawImage(s, 0, hair, SW, sp - hair, x, y - 1 + hi, w, (sp - hair) * ky);        // 머리 · 몸통 · 팔: 1px 위로
    // 손끝: 양쪽 가장자리 줄만 1px 바깥으로 (어깨가 들썩이는 느낌)
    const hy = Math.round(SH * 0.5), hh = Math.round(SH * 0.16), ew = Math.round(SW * 0.2);
    ctx.drawImage(s, 0, hy, ew, hh, x - 1, y - 1 + hy * ky, ew * kx, hh * ky);
    ctx.drawImage(s, SW - ew, hy, ew, hh, x + w - ew * kx + 1, y - 1 + hy * ky, ew * kx, hh * ky);
  }
  // 입김: 내쉴 때(4) 입 근처에서 흰 점 2~3개가 스르르 올라가며 사라짐
  if (idle && G.cold) {
    const te = (G.breathT(seed) - (BR_HOLD + BR_F * 2) + BR_T) % BR_T, D = 1.3;
    if (te < D) {
      const mx = x + w * 0.5, my = y + h * 0.33, sc = w / 24;
      for (let i = 0; i < 3; i++) {
        const v = te / D - i * 0.14; if (v <= 0 || v >= 1) continue;
        const a = (1 - v) * Math.min(1, v / 0.1) * 0.8;
        ctx.fillStyle = `rgba(238,242,250,${a.toFixed(3)})`;
        const px = mx + (Math.sin((seed || 0) * 40 + i * 2.1) * 1.5 + v * 4 * (i % 2 ? 1 : -0.7)) * sc, py = my - v * 11 * sc;
        const sz = Math.max(1, Math.round((1.2 + v * 1.6) * sc));
        ctx.fillRect(Math.round(px), Math.round(py), sz, sz);
      }
    }
  }
};
G.seedOf = (k) => { let h = 7; for (const c of String(k)) h = (h * 31 + c.charCodeAt(0)) % 997; return h / 997; };
G.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
G.pick = (r, arr) => arr[Math.floor(r() * arr.length)];
// 값 노이즈 (지형 생성용)
G.noise = function (x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = G.hash(xi, yi, s), b = G.hash(xi + 1, yi, s), c = G.hash(xi, yi + 1, s), d = G.hash(xi + 1, yi + 1, s);
  return G.lerp(G.lerp(a, b, u), G.lerp(c, d, u), v);
};
G.fbm = (x, y, s) => G.noise(x, y, s) * 0.55 + G.noise(x * 2.1, y * 2.1, s + 7) * 0.3 + G.noise(x * 4.3, y * 4.3, s + 13) * 0.15;

// ---------------- 입력 ----------------
G.input = {
  keys: Object.create(null), pressed: Object.create(null), mouse: { x: 0, y: 0, wx: 0, wy: 0, down: false, clicked: false, right: false },
  down(c) { return !!this.keys[c]; },
  hit(c) { return !!this.pressed[c]; },
  end() { this.pressed = Object.create(null); this.mouse.clicked = false; this.mouse.rclicked = false; }
};
addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (!G.input.keys[e.code]) G.input.pressed[e.code] = true;
  G.input.keys[e.code] = true;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => { G.input.keys[e.code] = false; });
addEventListener('blur', () => { G.input.keys = Object.create(null); });
// 우클릭 메뉴가 뜨면 키를 뗀 신호(keyup)가 안 와서 계속 걷는 문제: 게임 화면에서는 메뉴를 막고, 혹시 떠도 키를 모두 뗀 것으로 처리
addEventListener('contextmenu', (e) => { G.input.keys = Object.create(null); if (!(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) e.preventDefault(); });
addEventListener('visibilitychange', () => { if (document.hidden) G.input.keys = Object.create(null); });

G.fmt = (n) => Math.floor(n).toLocaleString();
