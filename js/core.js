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

G.rng = function (seed) {
  let a = seed >>> 0;
  return function () { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
G.hash = function (x, y, s) { let h = (s | 0) ^ 0x9e3779b9; h = Math.imul(h ^ (x | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h ^ (y | 0), 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
G.lerp = (a, b, t) => a + (b - a) * t;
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
