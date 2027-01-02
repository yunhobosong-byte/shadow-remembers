// =====================================================================
// 빛과 어둠: 화면을 어둠으로 덮고, 빛이 있는 곳만 계단식(픽셀 느낌)으로 뚫음
//  G.light.at(x, y) = 그 자리의 밝기 0~1 (안전한지 · 괴물이 싫어하는지 판단)
// =====================================================================
(function () {
  'use strict';
  const L = G.light = { list: [] };
  let L_resize = null;
  const SC = 1; // 빛 지도: 화면 해상도 그대로 (고해상도 그림에 맞춰 잔 계단)
  const lc = document.createElement('canvas'); lc.width = G.VW / SC; lc.height = G.VH / SC;
  const lx = lc.getContext('2d'); lx.imageSmoothingEnabled = true;
  // 화면 크기가 바뀌면 빛 지도도 맞춤
  L_resize = () => { lc.width = Math.ceil(G.VW / SC); lc.height = Math.ceil(G.VH / SC); lx.imageSmoothingEnabled = true; };
  // 빛 도장: 가운데가 밝고 바깥으로 5단계
  function stamp(col) {
    const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
    const img = x.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let X = 0; X < n; X++) {
      const d = Math.hypot(X - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
      let a = G.clamp(1 - d, 0, 1); a = a * a * (3 - 2 * a); // 부드러운 감쇠
      const bay = ((X & 1) * 2 + (y & 1) * 3) % 4 / 4 - 0.375; a = a <= 0 ? 0 : Math.max(0, Math.ceil(a * 12 + bay * 0.9) / 12); a = G.clamp(a, 0, 1); // 원 바깥(모서리)은 완전히 0 → 사각형 테두리 안 생김 a = Math.pow(a, 0.75); // 12단계 + 잔 디더
      const k = (y * n + X) * 4;
      img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = a * 255;
    }
    x.putImageData(img, 0, 0); return c;
  }
  const cut = stamp([0, 0, 0]);
  const tints = new Map();
  const tint = (col) => { const k = col.join(','); let s = tints.get(k); if (!s) { s = stamp(col); tints.set(k, s); } return s; };

  L.resize = () => L_resize && L_resize();
  // 이번 프레임의 빛 목록 (세계 좌표)
  L.set = function (list) { L.list = list; };
  L.ambient = 0.05; // 낮이면 높아짐
  L.at = function (x, y, real, handK) { // real: 내 몸 둘레의 '보이게만 하는' 빛은 빼고 · handK: 손에 든 등불을 얼마나 셀지 (괴물용)
    let v = L.ambient; const hk = handK == null ? 1 : handK;
    for (const s of L.list) { if (real && s.vis) continue; const d = Math.hypot(x - s.x, y - s.y); if (d < s.r) v = Math.max(v, (1 - d / s.r) * (s.k || 1) * (s.hand ? hk : 1)); }
    return v;
  };
  L.srcAt = function (x, y) { let v = 0; for (const s of L.list) { const d = Math.hypot(x - s.x, y - s.y); if (d < s.r) v = Math.max(v, (1 - d / s.r) * (s.k || 1)); } return v; }; // 빛 기구만 (주변 밝기 빼고)
  L.uvAt = function (x, y) { let v = 0; for (const s of L.list) if (s.uv) { const d = Math.hypot(x - s.x, y - s.y); if (d < s.r) v = Math.max(v, 1 - d / s.r); } return v; };

  // ---------------- 분위기: 색 보정 · 안개 · 가장자리 어둠 · 필름 잡티 ----------------
  // 이어 붙여도 이음새가 없는 안개 무늬
  const FOG = (() => {
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), r = G.rng(777);
    for (let i = 0; i < 70; i++) {
      const cx = r() * n, cy = r() * n, rad = 20 + r() * 55, a = 0.05 + r() * 0.08;
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
        const g = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, rad); g.addColorStop(0, `rgba(190,200,195,${a})`); g.addColorStop(1, 'rgba(190,200,195,0)');
        x.fillStyle = g; x.fillRect(cx + ox - rad, cy + oy - rad, rad * 2, rad * 2);
      }
    }
    return c;
  })();
  const GRAIN = [0, 1, 2, 3].map((k) => {
    const w = 160, h = 90, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), r = G.rng(900 + k);
    for (let i = 0; i < w * h; i++) { const v = r() * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = r() < 0.5 ? 255 : 0; }
    x.putImageData(im, 0, 0); return c;
  });
  let vig = null, vigKey = '';
  function vignette() {
    const k = G.VW + 'x' + G.VH; if (vig && vigKey === k) return vig;
    vig = document.createElement('canvas'); vig.width = G.VW; vig.height = G.VH; vigKey = k; const x = vig.getContext('2d');
    const g = x.createRadialGradient(G.VW / 2, G.VH / 2, G.VH * 0.32, G.VW / 2, G.VH / 2, G.VW * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.75)');
    x.fillStyle = g; x.fillRect(0, 0, G.VW, G.VH); return vig;
  }
  // 어둠을 덮기 전: 색을 빼고 차갑게 + 흐르는 안개 (밤에는 어둠에 같이 묻힘)
  // 부드러운 빛 도장 (가장자리가 서서히): 불빛 안에서는 보정을 걷어 냄
  const SOFT = (() => { const n = 64, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); return c; })();
  const buf = document.createElement('canvas'), bx = buf.getContext('2d');
  // 어둠을 덮기 전: 색을 빼고 차갑게 + 흐르는 안개 — 단, 불빛 안은 예전처럼 따뜻하고 선명하게
  L.atmos = function (ctx, camX, camY, t, amt) {
    amt = amt === undefined ? 1 : amt; if (amt <= 0.01) return;
    const SS = G.SS || 1; if (buf.width !== G.VW * SS || buf.height !== G.VH * SS) { buf.width = G.VW * SS; buf.height = G.VH * SS; }
    bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalCompositeOperation = 'copy'; bx.globalAlpha = 1; bx.drawImage(ctx.canvas, 0, 0); bx.setTransform(SS, 0, 0, SS, 0, 0); bx.imageSmoothingEnabled = false;
    bx.globalCompositeOperation = 'saturation'; bx.globalAlpha = 0.42 * amt; bx.fillStyle = 'hsl(0,0%,50%)'; bx.fillRect(0, 0, G.VW, G.VH); // 채도 절반
    bx.globalCompositeOperation = 'multiply'; bx.globalAlpha = 1; bx.fillStyle = `rgb(${Math.round(255 - 79 * amt)},${Math.round(255 - 65 * amt)},${Math.round(255 - 71 * amt)})`; bx.fillRect(0, 0, G.VW, G.VH); // 흐리고 푸르스름하게
    bx.globalCompositeOperation = 'source-over';
    const n = FOG.width;
    for (const [sp, a, sc] of [[6, 0.55, 1], [11, 0.4, 1.6]]) { // 두 겹이 다른 속도로 흐름
      bx.globalAlpha = a * amt; const w = n * sc, ox = -(((camX * 0.9 + t * sp) % w) + w) % w, oy = -(((camY * 0.9 + t * sp * 0.35) % w) + w) % w;
      for (let X = ox; X < G.VW; X += w) for (let Y = oy; Y < G.VH; Y += w) bx.drawImage(FOG, Math.round(X), Math.round(Y), w, w);
    }
    // 불빛 자리를 지움 → 아래의 원래 장면(밝고 따뜻한 색)이 드러남
    bx.globalCompositeOperation = 'destination-out';
    for (const s of L.list) {
      if (s.vis) continue; const r = s.r * G.K * 0.95, X = s.x * G.K - camX, Y = s.y * G.K - camY;
      if (X < -r || Y < -r || X > G.VW + r || Y > G.VH + r) continue;
      bx.globalAlpha = Math.min(1, (s.k || 1) * 1.05); bx.drawImage(SOFT, X - r, Y - r, r * 2, r * 2);
    }
    bx.globalCompositeOperation = 'source-over'; bx.globalAlpha = 1;
    ctx.drawImage(buf, 0, 0, G.VW, G.VH);
  };
  // 맨 마지막: 가장자리 어둠 + 필름 잡티 + 아주 가끔 화면이 깜빡
  L.post = function (ctx, t) {
    ctx.save();
    ctx.drawImage(vignette(), 0, 0);
    ctx.globalAlpha = 0.07; ctx.globalCompositeOperation = 'overlay'; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(GRAIN[Math.floor(t * 18) % 4], 0, 0, G.VW, G.VH);
    ctx.globalCompositeOperation = 'source-over';
    const fl = Math.sin(t * 0.7) * Math.sin(t * 2.3 + 1) * Math.sin(t * 5.1); // 드물게 큰 값
    if (fl > 0.82) { ctx.globalAlpha = (fl - 0.82) * 1.6; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, G.VW, G.VH); }
    ctx.restore();
  };

  // 어둠 덮기 (darkness 0~1)
  L.draw = function (ctx, camX, camY, darkness, t) {
    lx.globalCompositeOperation = 'source-over';
    lx.clearRect(0, 0, lc.width, lc.height);
    lx.fillStyle = `rgba(2,2,8,${darkness})`;
    lx.fillRect(0, 0, lc.width, lc.height);
    lx.globalCompositeOperation = 'destination-out';
    for (const s of L.list) {
      const fl = s.flick ? 1 + Math.sin(t * 13 + s.x) * 0.03 + Math.sin(t * 7.3 + s.y) * 0.02 : 1;
      const r = s.r * G.K * fl / SC, X = (s.x * G.K - camX) / SC, Y = (s.y * G.K - camY) / SC;
      if (X < -r || Y < -r || X > lc.width + r || Y > lc.height + r) continue;
      lx.globalAlpha = s.k || 1;
      lx.drawImage(cut, Math.round(X - r), Math.round(Y - r), Math.round(r * 2), Math.round(r * 2));
    }
    lx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lc, 0, 0, G.VW, G.VH);
    ctx.imageSmoothingEnabled = false;
    // 빛 색 (따뜻한 주황 · 자외선 보라)
    ctx.globalCompositeOperation = 'lighter';
    for (const s of L.list) {
      if (!s.col) continue;
      const r = s.r * G.K, X = s.x * G.K - camX, Y = s.y * G.K - camY;
      if (X < -r || Y < -r || X > G.VW + r || Y > G.VH + r) continue;
      ctx.globalAlpha = s.uv ? 0.22 : 0.12;
      ctx.drawImage(tint(s.col), Math.round(X - r), Math.round(Y - r), Math.round(r * 2), Math.round(r * 2));
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  };
})();
