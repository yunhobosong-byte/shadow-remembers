// 증거물: 집에서 찾은 사진 · 바닥 발자국을 실제로 보여 주는 그림들
//  - EV.show(kind, caption, done) : 화면 가운데에 확대된 사진/근접 사진을 띄우고, 아무 키나 클릭으로 닫으면 done()
//  - EV.decal(kind) : 바닥에 찍히는 작은 발자국·끌린 자국 그림 (회상 장면의 바닥에 그림)
(function () {
  const EV = G.evidence = { open: false };

  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

  // 필름 느낌: 입자 · 바램 · 비네트 · 긁힘 · 접힌 자국
  function filmize(c, o) {
    const x = c.getContext('2d'), w = c.width, h = c.height, id = x.getImageData(0, 0, w, h), d = id.data, R = rng(o.seed || 7);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const i = (yy * w + xx) * 4, dx = (xx - w / 2) / (w / 2), dy = (yy - h / 2) / (h / 2);
      let r = d[i], g = d[i + 1], b = d[i + 2];
      if (o.sepia) { const l = r * 0.3 + g * 0.59 + b * 0.11; r = l * 1.08 + 24; g = l * 0.9 + 14; b = l * 0.66 + 4; }
      if (o.fade) { r = r * (1 - o.fade) + 196 * o.fade; g = g * (1 - o.fade) + 178 * o.fade; b = b * (1 - o.fade) + 150 * o.fade; }
      const n = (R() - 0.5) * (o.grain || 22), v = 1 - Math.max(0, dx * dx + dy * dy - 0.35) * (o.vig || 0.55);
      d[i] = clamp((r + n) * v); d[i + 1] = clamp((g + n) * v); d[i + 2] = clamp((b + n) * v);
    }
    x.putImageData(id, 0, 0);
    // 긁힘 · 먼지
    for (let k = 0; k < (o.scratch || 6); k++) {
      const sx = R() * w, sy = R() * h, len = 6 + R() * 30, a = R() * Math.PI;
      x.strokeStyle = `rgba(240,232,210,${0.25 + R() * 0.35})`; x.lineWidth = 1; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len); x.stroke();
    }
    for (let k = 0; k < 40; k++) { x.fillStyle = R() < 0.5 ? 'rgba(20,14,8,0.5)' : 'rgba(250,244,226,0.45)'; x.fillRect(R() * w | 0, R() * h | 0, 1, 1); }
    if (o.fold) { x.fillStyle = 'rgba(255,250,235,0.22)'; x.fillRect(0, (h * o.fold) | 0, w, 1); x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(0, ((h * o.fold) | 0) + 1, w, 1); }
  }
  // 흰 테두리 + 닳은 모서리 + 손글씨
  function frame(inner, note, seed) {
    const B = 8, c = canvas(inner.width + B * 2, inner.height + B * 2 + 12), x = c.getContext('2d'), R = rng(seed);
    x.fillStyle = '#e8e0cc'; x.fillRect(0, 0, c.width, c.height);
    for (let k = 0; k < 260; k++) { x.fillStyle = `rgba(120,96,60,${R() * 0.12})`; x.fillRect(R() * c.width | 0, R() * c.height | 0, 1 + (R() * 2 | 0), 1); }
    x.fillStyle = 'rgba(150,120,70,0.18)'; x.beginPath(); x.ellipse(c.width * 0.8, c.height * 0.25, 18, 12, 0.4, 0, 7); x.fill(); // 물 얼룩
    x.drawImage(inner, B, B);
    // 닳은 모서리
    x.fillStyle = '#0b0a09';
    for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [c.width, 0, -1, 1], [0, c.height, 1, -1], [c.width, c.height, -1, -1]]) {
      const k = 2 + (R() * 3 | 0); for (let i = 0; i < k; i++) x.fillRect(sx > 0 ? cx : cx - (k - i), sy > 0 ? cy + i : cy - i - 1, k - i, 1);
    }
    if (note) { x.fillStyle = 'rgba(40,34,60,0.8)'; x.font = '9px Galmuri9'; x.textAlign = 'left'; x.fillText(note, B + 2, c.height - 6); }
    return c;
  }

  // 사람 (사진 속, 정면)
  function person(x, px, py, s, o) {
    const sk = o.skin || '#d8b08c', sh = o.shirt, pa = o.pants || '#3a3430', hair = o.hair || '#2a2220';
    const P = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(Math.round(px + a * s), Math.round(py + b * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))); };
    // 다리 · 신발
    P(-3, 10, 2.6, 11, pa); P(0.4, 10, 2.6, 11, pa); P(-3.4, 20.5, 3.2, 1.6, '#1a1614'); P(0.2, 20.5, 3.2, 1.6, '#1a1614');
    if (o.skirt) P(-4, 9, 8, 6, o.skirt);
    // 몸 · 팔
    P(-4, 0, 8, 11, sh); P(-4, 0, 8, 1, 'rgba(255,255,255,0.15)'); P(-3.2, 10, 6.4, 1, 'rgba(0,0,0,0.25)');
    if (o.armUp) { P(-6, -2, 2, 8, sh); P(-6, -3.2, 2, 1.6, sk); } else { P(-5.6, 0.6, 1.8, 9, sh); P(-5.6, 9.4, 1.8, 1.8, sk); }
    P(3.8, 0.6, 1.8, 9, sh); P(3.8, 9.4, 1.8, 1.8, sk);
    if (o.belt) P(-4, 9, 8, 1.2, '#1e1a16');
    if (o.patch) { P(-3, 2, 2.4, 2, '#c8b060'); }
    // 목 · 머리
    P(-1, -1.5, 2, 2, sk); P(-3, -8.5, 6, 7.2, sk); P(-3, -2.5, 6, 1.2, 'rgba(0,0,0,0.12)');
    P(-3.3, -9.6, 6.6, 2.6, hair); if (o.longHair) { P(-3.6, -8, 1.3, 7, hair); P(2.3, -8, 1.3, 7, hair); } else { P(-3.3, -8, 1, 2.2, hair); P(2.3, -8, 1, 2.2, hair); }
    if (o.cap) { P(-3.6, -10.4, 7.2, 2.6, o.cap); P(-1, -8.2, 5.6, 1, o.cap); }
    if (o.face !== false) {
      P(-1.9, -5.8, 1, 1, '#1a1210'); P(0.9, -5.8, 1, 1, '#1a1210'); // 눈
      if (o.smile) { P(-1.4, -3.6, 2.8, 0.8, '#5a2a22'); P(-1.9, -4.2, 0.6, 0.6, '#5a2a22'); P(1.3, -4.2, 0.6, 0.6, '#5a2a22'); }
      else P(-1, -3.6, 2, 0.8, '#5a3a30');
      P(-2.6, -4.6, 1, 0.8, 'rgba(220,120,100,0.35)'); P(1.6, -4.6, 1, 0.8, 'rgba(220,120,100,0.35)');
    }
  }
  // 얼굴 긁기 (날카로운 것으로 여러 번 그은 흰 자국)
  function scratchFace(x, px, py, s, R) {
    x.strokeStyle = 'rgba(245,240,228,0.95)'; x.lineWidth = 1;
    for (let k = 0; k < 7; k++) { x.beginPath(); x.moveTo(px - 4 * s + R() * 2, py - 10 * s + R() * 3); x.lineTo(px + 4 * s - R() * 2, py - 1 * s - R() * 3); x.stroke(); }
    x.fillStyle = 'rgba(235,228,210,0.55)'; x.fillRect(Math.round(px - 3 * s), Math.round(py - 9 * s), Math.round(6 * s), Math.round(7 * s));
  }

  // ---------------- 사진들 ----------------
  function familyPhoto() {
    const c = canvas(176, 124), x = c.getContext('2d'), R = rng(41);
    // 하늘 · 산 · 흙마당
    const sky = x.createLinearGradient(0, 0, 0, 60); sky.addColorStop(0, '#9aa4a8'); sky.addColorStop(1, '#c8c8bc'); x.fillStyle = sky; x.fillRect(0, 0, 176, 60);
    x.fillStyle = '#5e6a52'; x.beginPath(); x.moveTo(0, 46); for (let i = 0; i <= 176; i += 8) x.lineTo(i, 36 + Math.sin(i * 0.05) * 6 + R() * 4); x.lineTo(176, 60); x.lineTo(0, 60); x.fill();
    x.fillStyle = '#434c3a'; for (let i = 0; i < 176; i += 3) x.fillRect(i, 44 + Math.sin(i * 0.09) * 4 + R() * 3, 2, 18); // 뒷산 나무
    x.fillStyle = '#9a8a6c'; x.fillRect(0, 84, 176, 40); for (let k = 0; k < 300; k++) { x.fillStyle = R() < 0.5 ? '#8a7a5e' : '#aa9a7a'; x.fillRect(R() * 176 | 0, 84 + R() * 40 | 0, 2, 1); }
    // 기와집 벽 · 마루 · 문
    x.fillStyle = '#d6ccb4'; x.fillRect(14, 40, 148, 46); x.fillStyle = '#6a5040'; for (let i = 14; i <= 162; i += 37) x.fillRect(i, 40, 3, 46);
    x.fillStyle = '#3a3634'; x.beginPath(); x.moveTo(6, 42); x.lineTo(88, 24); x.lineTo(170, 42); x.lineTo(164, 46); x.lineTo(12, 46); x.fill();
    x.fillStyle = '#8a6a4c'; x.fillRect(14, 76, 148, 8); x.fillStyle = '#6a5038'; x.fillRect(14, 83, 148, 2);
    x.fillStyle = '#e8e0cc'; x.fillRect(58, 50, 26, 24); x.fillRect(92, 50, 26, 24); x.fillStyle = '#7a6048'; for (const wx of [58, 92]) { x.fillRect(wx + 12, 50, 2, 24); for (let j = 0; j < 24; j += 6) x.fillRect(wx, 50 + j, 26, 1); }
    x.fillStyle = '#7a6a58'; x.fillRect(136, 60, 10, 16); x.fillStyle = '#4a3a2e'; x.fillRect(136, 60, 10, 2); // 장독
    // 그림자 (해가 왼쪽 위 → 오른쪽 아래로 길게). 네 사람 + 하나 더
    const people = [
      { px: 46, py: 104 - 21 * 1.5, s: 1.5, o: { shirt: '#4a4a52', pants: '#2e2c2a', hair: '#1e1a18', smile: true } },              // 아버지
      { px: 68, py: 105 - 21 * 1.35, s: 1.35, o: { shirt: '#b8a8a0', skirt: '#5a4a48', hair: '#201a18', longHair: true, smile: true } }, // 어머니
      { px: 88, py: 106 - 21 * 1.0, s: 1.0, o: { shirt: '#c8b890', pants: '#3a3a40', hair: '#2a2220', smile: true, armUp: true } },    // 아이
      { px: 106, py: 105 - 21 * 1.25, s: 1.25, o: { shirt: '#8a8478', skirt: '#4a4440', hair: '#a8a49c', smile: true } }              // 할머니
    ];
    x.fillStyle = 'rgba(26,20,14,0.72)';
    const shadow = (px, py, s, thin) => { x.save(); x.translate(px, py + 21 * s); x.transform(1, 0, -1.5, 0.42, 0, 0); x.fillRect(-3.5 * s, -32 * s, (thin ? 5 : 7) * s, 32 * s); if (thin) { x.fillRect(-7 * s, -28 * s, 2 * s, 22 * s); x.fillRect(3 * s, -28 * s, 2 * s, 22 * s); } x.restore(); };
    for (const q of people) shadow(q.px, q.py, q.s);
    shadow(128, 104 - 21 * 1.8, 1.8, true); // 다섯 번째 그림자: 그 자리엔 아무도 없다. 키가 크고 팔다리가 길다
    for (const q of people) person(x, q.px, q.py, q.s, q.o);
    const f = canvas(176, 124); f.getContext('2d').drawImage(c, 0, 0);
    filmize(f, { sepia: true, fade: 0.12, grain: 26, scratch: 9, vig: 0.7, fold: 0.58, seed: 11 });
    return frame(f, '1989. 여름. 우리 집 마당에서', 5);
  }
  function squadPhoto() {
    const c = canvas(176, 112), x = c.getContext('2d'), R = rng(77);
    x.fillStyle = '#7e8a8c'; x.fillRect(0, 0, 176, 50); x.fillStyle = '#3e4a36'; for (let i = 0; i < 176; i += 3) x.fillRect(i, 30 + R() * 10, 3, 24);
    x.fillStyle = '#6e6656'; x.fillRect(0, 76, 176, 36); for (let k = 0; k < 220; k++) { x.fillStyle = R() < 0.5 ? '#5e5648' : '#7e7664'; x.fillRect(R() * 176 | 0, 76 + R() * 36 | 0, 2, 1); }
    // 트럭
    x.fillStyle = '#3e4634'; x.fillRect(8, 22, 118, 50); x.fillStyle = '#4e5844'; x.fillRect(8, 22, 118, 4); x.fillStyle = '#343c2c'; for (let i = 14; i < 126; i += 12) x.fillRect(i, 26, 1, 44);
    x.fillStyle = '#384030'; x.fillRect(126, 36, 40, 36); x.fillStyle = '#1c2228'; x.fillRect(132, 40, 22, 12); x.fillStyle = '#5a6a74'; x.fillRect(134, 41, 8, 4);
    x.fillStyle = '#d8d0b8'; x.fillRect(40, 34, 22, 14); x.fillStyle = '#3e4634'; x.fillRect(43, 37, 16, 8); x.fillStyle = '#d8d0b8'; x.fillRect(48, 38, 6, 6); // 관리청 표식
    x.fillStyle = '#141414'; for (const wx of [37, 103, 160]) { x.beginPath(); x.arc(wx, 72, 7, 0, 7); x.fill(); }
    const crew = [ // 사진 속 차림도 게임 속 특수조사대 복장과 같게
      { px: 26, s: 1.34, o: { cap: '#111214', hair: '#141414', shirt: '#20232a' } },          // 대장: 베레모 · 긴 외투
      { px: 48, s: 1.18, o: { longHair: true, hair: '#1a1210', smile: true, shirt: '#c2beb2' } }, // 의무관: 흰 의무 조끼
      { px: 70, s: 1.08, o: { cap: '#6e6244', hair: '#2a1e14', smile: true, armUp: true } },  // 미나: 챙 모자
      { px: 92, s: 1.32, o: { hair: '#15110e', smile: true, shirt: '#5a3e2a' } },              // 강: 갈색 작업복
      { px: 114, s: 1.24, o: { cap: '#333944', hair: '#2a2420', smile: true } },              // 도윤: 헬멧
      { px: 136, s: 1.16, o: { cap: '#262b24', hair: '#1e1a18', smile: false } }              // 막내
    ];
    for (const q of crew) person(x, q.px, 84, q.s, Object.assign({ shirt: '#2c323e', pants: '#282d36', belt: true, patch: true, skin: '#d0a888' }, q.o));
    const f = canvas(176, 112); f.getContext('2d').drawImage(c, 0, 0);
    filmize(f, { fade: 0.3, grain: 20, scratch: 5, vig: 0.5, seed: 3 });
    const fx = f.getContext('2d'); for (let i = 0; i < 5; i++) scratchFace(fx, crew[i].px, 84, crew[i].s, R); // 맨 끝 한 명(나)만 빼고 얼굴이 긁혀 있다
    return frame(f, '무월리 투입 전. 다 같이.', 9);
  }

  // ---------------- 바닥 근접 사진 ----------------
  function dirt(w, h, seed, base) {
    const c = canvas(w, h), x = c.getContext('2d'), R = rng(seed), id = x.createImageData(w, h), d = id.data;
    for (let i = 0; i < w * h; i++) { const n = (R() - 0.5) * 30 + Math.sin(i % w * 0.13 + (i / w | 0) * 0.07) * 6; d[i * 4] = clamp(base[0] + n); d[i * 4 + 1] = clamp(base[1] + n * 0.9); d[i * 4 + 2] = clamp(base[2] + n * 0.7); d[i * 4 + 3] = 255; }
    x.putImageData(id, 0, 0);
    for (let k = 0; k < 140; k++) { x.fillStyle = `rgba(${R() < 0.5 ? '40,32,22' : '170,150,110'},0.6)`; x.fillRect(R() * w | 0, R() * h | 0, 1 + (R() * 2 | 0), 1); } // 잔돌
    for (let k = 0; k < 26; k++) { const gx = R() * w, gy = R() * h; x.fillStyle = '#4a5a30'; for (let j = 0; j < 4; j++) x.fillRect(gx + j - 2, gy - R() * 5, 1, 4); } // 풀
    return c;
  }
  // 움푹 파인 자국: 안쪽은 어둡고 아래 가장자리는 밝게 (빛이 왼쪽 위에서)
  function dent(x, path, fill) {
    x.save(); x.translate(1, 1); x.fillStyle = 'rgba(210,190,150,0.35)'; path(); x.fill(); x.restore();
    x.fillStyle = fill || 'rgba(34,26,18,0.72)'; path(); x.fill();
  }
  function bootPrint(x, px, py, a, s, smear) {
    x.save(); x.translate(px, py); x.rotate(a); x.scale(s, s);
    const sole = () => { x.beginPath(); x.ellipse(0, -5, 4.2, 6.4, 0, 0, 7); x.ellipse(0, 7, 3.4, 3.4, 0, 0, 7); };
    if (smear) { // 발을 들지 못하고 끌어서: 앞코는 얕게 뭉개지고, 뒤꿈치 뒤로 짧게 쓸린 흙
      dent(x, () => { x.beginPath(); x.ellipse(0.3, -4, 3.9, 5.6, 0.06, 0, 7); x.ellipse(0, 6.5, 3.2, 3.2, 0, 0, 7); }, 'rgba(34,26,18,0.5)');
      x.fillStyle = 'rgba(34,26,18,0.32)'; x.beginPath(); x.moveTo(-2.6, 8); x.lineTo(2.4, 8); x.lineTo(1.2, 14); x.lineTo(-1.4, 14.5); x.fill();
      x.fillStyle = 'rgba(150,126,90,0.55)'; x.fillRect(-2, -11, 4, 1); x.fillRect(-3, 9.5, 1, 3);
      x.restore(); return;
    }
    dent(x, sole);
    x.fillStyle = 'rgba(120,100,70,0.75)'; for (let i = -10; i < 1; i += 2.4) x.fillRect(-3.4, i, 6.8, 1); for (let i = 5; i < 10; i += 2.2) x.fillRect(-2.6, i, 5.2, 0.9); // 밑창 무늬
    x.restore();
  }
  function barePrint(x, px, py, a, s, left, smear) {
    x.save(); x.translate(px, py); x.rotate(a); x.scale(left ? -s : s, s);
    if (smear) { // 끄는 맨발: 발끝이 땅에서 떨어지지 않아 앞 걸음에서부터 가는 긁힌 줄 두 가닥이 이어짐 (엄지 · 새끼발가락 쪽)
      for (const [tx, w, al] of [[-2.2, 1.3, 0.7], [0.6, 0.8, 0.45], [3.4, 0.9, 0.55]]) for (let yy = -8; yy < 40; yy += 1) { if (((yy * 7 + 3) % 11) < 2) continue; const f = 1 - Math.max(0, yy - 10) / 34; x.fillStyle = `rgba(28,20,12,${(al * f).toFixed(2)})`; x.fillRect(tx + Math.sin(yy * 0.32 + tx) * 0.6 - w / 2, yy, w, 1.1); }
      x.fillStyle = 'rgba(160,136,98,0.7)'; x.fillRect(-3.4, -12.2, 8.4, 1.2); // 발끝 앞에 밀려 쌓인 흙
    }
    // 맨발 모양: 발볼 · 바깥 날 · 뒤꿈치 (안쪽 아치는 비어 있음) + 따로 떨어진 발가락 다섯
    dent(x, () => { x.beginPath(); x.ellipse(0.7, -3.6, 3.7, 3.1, 0.05, 0, 7); x.ellipse(2, 1.4, 1.9, 3.6, 0, 0, 7); x.ellipse(0.4, 6.4, 2.8, 3.1, 0, 0, 7); }); // 끄는 발은 발바닥 전체가 닿아 아치가 메워짐
    for (const [tx, ty, r] of [[-2.2, -9.2, 1.7], [0.2, -10, 1.15], [2, -9.5, 1.05], [3.4, -8.5, 0.95], [4.4, -7.1, 0.85]]) dent(x, () => { x.beginPath(); if (smear) x.ellipse(tx, ty + r * 0.8, r * 0.9, r * 1.9, 0, 0, 7); else x.arc(tx, ty, r, 0, 7); }); // 끄는 발은 발가락이 뒤로 뭉개져 길쭉함
    x.restore();
  }
  function footprintsClose() {
    const c = dirt(176, 118, 23, [112, 92, 64]), x = c.getContext('2d');
    // 같은 보폭으로 나란히: 장화(마을 사람) · 맨발(흉내 내는 것)
    const R = rng(31);
    for (let i = 0; i < 7; i++) {
      const t = i * 26 + R() * 4, lr = i % 2 ? 1 : -1, cy = Math.sin(i * 0.7) * 6, ca = Math.cos(i * 0.7) * 0.18;
      bootPrint(x, 10 + t, 38 + cy + lr * 5, Math.PI / 2 + ca + (R() - 0.5) * 0.25, 1.35);
      barePrint(x, 13 + t + R() * 2, 82 + cy + lr * 5, Math.PI / 2 + ca + (R() - 0.5) * 0.25, 1.35, lr < 0);
    }
    filmize(c, { grain: 10, scratch: 0, vig: 0.6, seed: 2 });
    return c;
  }
  function dragClose() {
    const c = dirt(176, 118, 61, [96, 80, 58]), x = c.getContext('2d'), R = rng(9);
    // 끌린 자국: 두 줄로 패인 고랑(발뒤꿈치) + 흙이 밀려 쌓인 가장자리 + 움켜쥔 손가락 자국
    for (const yy of [34, 46]) {
      dent(x, () => { x.beginPath(); x.moveTo(0, yy - 2); for (let i = 0; i <= 176; i += 8) x.lineTo(i, yy - 2 + Math.sin(i * 0.05 + yy) * 2); for (let i = 176; i >= 0; i -= 8) x.lineTo(i, yy + 3 + Math.sin(i * 0.05 + yy) * 2); x.closePath(); }, 'rgba(30,22,14,0.75)');
      x.fillStyle = 'rgba(150,126,90,0.7)'; for (let i = 0; i < 176; i += 2) x.fillRect(i, yy + 4 + Math.sin(i * 0.05 + yy) * 2 + R() * 1.5, 2, 1);
    }
    // 끌려간 방향(왼쪽 = 숲): 고랑 안에 밀려 쌓인 흙이 '<' 모양으로 왼쪽을 향함 · 손가락 자국은 오른쪽으로 길게 긁힘
    for (const yy of [34, 46]) for (let i = 12; i < 176; i += 22) { const y0 = yy + 0.5 + Math.sin(i * 0.05 + yy) * 2; x.fillStyle = 'rgba(160,136,98,0.75)'; for (let k = 0; k < 5; k++) { x.fillRect(i + k, y0 - k * 0.7 - 0.5, 1, 1); x.fillRect(i + k, y0 + k * 0.7 + 0.5, 1, 1); } }
    for (let i = 0; i < 4; i++) { const fx = 26 + i * 40 + R() * 10; for (let j = 0; j < 4; j++) dent(x, () => { x.beginPath(); x.ellipse(fx + j * 0.8 + 3, 20.5 + j * 2.2 + R(), 3.6, 0.75, 0.04, 0, 7); }); }
    // 돌아 나온 걸음: 맨발. 오른발은 또렷, 왼발은 질질 끌려 길게 번짐 (도윤의 걸음을 흉내 냄)
    for (let i = 0; i < 5; i++) {
      const t = 22 + i * 34;
      const cy = Math.sin(i * 0.8) * 3, j = (R() - 0.5) * 0.25;
      if (i % 2) barePrint(x, t, 96 + cy, Math.PI / 2 + j, 1.6, false); else barePrint(x, t, 80 + cy, Math.PI / 2 - 0.15 + j, 1.6, true, true); // 끌려간 쪽(왼쪽 = 숲)의 반대, 마을 쪽(오른쪽)으로 걸어 나옴 · 왼발은 바깥으로 틀어진 채 끌림
    }
    // 깨진 등불 유리
    for (let k = 0; k < 10; k++) { x.fillStyle = `rgba(230,220,180,${0.5 + R() * 0.4})`; x.fillRect(150 + R() * 18 | 0, 56 + R() * 8 | 0, 1 + (R() * 2 | 0), 1); }
    filmize(c, { grain: 10, scratch: 0, vig: 0.6, seed: 4 });
    return c;
  }

  // ---------------- 종이 문서 (편지 · 일기 · 명부 · 공고문 · 쪽지) — 픽셀이 아닌 고해상도 ----------------
  const HAND = 'NanumPen', PRINT = 'Batang, 바탕, "Noto Serif KR", "Nanum Myeongjo", serif';
  EV.fontsReady = () => !document.fonts || document.fonts.check('27px ' + HAND);
  if (document.fonts) document.fonts.load('27px ' + HAND).catch(() => {});
  // rows: 문자열('' = 빈 줄) 또는 { t, strike, blot, bold, right, center, color, size, indent, shake }
  function hdPaper(o) {
    const S = 2, W = o.w || 440, pad = o.pad || 34, hand = !o.print, R = rng(o.seed || 5);
    const font = (r) => hand ? `${r.size || 27}px ${HAND}, cursive` : `${r.bold ? 'bold ' : ''}${r.size || 16}px ${PRINT}`;
    const lh = o.lh || (hand ? 33 : 27);
    const m = canvas(4, 4).getContext('2d'), lines = [];
    for (const r0 of o.rows) {
      const r = typeof r0 === 'string' ? { t: r0 } : r0;
      if (r.cells) { lines.push(r); continue; }
      if (!r.t) { lines.push({ t: '' }); continue; }
      m.font = font(r); const maxW = W - pad * 2 - (r.indent || 0); let cur = '';
      for (const word of r.t.split(' ')) { const test = cur ? cur + ' ' + word : word; if (m.measureText(test).width > maxW && cur) { lines.push(Object.assign({}, r, { t: cur })); cur = word; } else cur = test; }
      lines.push(Object.assign({}, r, { t: cur }));
    }
    const top = o.top || pad + (hand ? 22 : 18), H = o.h || Math.ceil(top + (lines.length - 1) * lh + pad + 14);
    const c = canvas(W * S, H * S), x = c.getContext('2d'); c._hd = S; x.scale(S, S);
    // 종이: 바탕 · 섬유 · 얼룩
    x.fillStyle = o.bg || '#ece2c6'; x.fillRect(0, 0, W, H);
    for (let k = 0; k < W * H / 60; k++) { x.fillStyle = R() < 0.5 ? 'rgba(140,110,60,0.06)' : 'rgba(255,252,240,0.10)'; x.fillRect(R() * W, R() * H, 1 + R() * 4, 0.6); }
    for (let k = 0; k < 5; k++) { const cx = R() * W, cy = R() * H, rr = 20 + R() * 60, g = x.createRadialGradient(cx, cy, 0, cx, cy, rr); g.addColorStop(0, 'rgba(170,130,70,0.12)'); g.addColorStop(0.85, 'rgba(170,130,70,0.05)'); g.addColorStop(1, 'rgba(150,110,50,0)'); x.fillStyle = g; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); }
    if (o.lined) { x.fillStyle = o.lineCol || 'rgba(80,120,170,0.30)'; for (let y = top + 8; y < H - 10; y += lh) x.fillRect(pad - 14, y, W - pad * 2 + 28, 1); if (o.margin) { x.fillStyle = 'rgba(200,70,60,0.40)'; x.fillRect(pad - 8, 0, 1.2, H); } }
    if (o.ruled) { x.fillStyle = 'rgba(50,40,30,0.45)'; for (let i = o.ruled; i < lines.length; i++) x.fillRect(pad - 8, top + i * lh + 8, W - pad * 2 + 16, 0.8); if (o.cols) for (const cx of o.cols) x.fillRect(cx, top + (o.ruled - 1) * lh + 8, 0.8, (lines.length - o.ruled + 1) * lh); }
    if (o.holes) { for (let y = 30; y < H - 10; y += 52) { x.fillStyle = '#141210'; x.beginPath(); x.arc(14, y, 4.5, 0, 7); x.fill(); } }
    // 글씨
    lines.forEach((r, i) => {
      if (r.cells) { // 표 한 줄: 칸마다 정해진 자리에
        const y = top + i * lh; x.font = font(r); x.fillStyle = r.color || o.ink || '#1e1a16'; x.textBaseline = 'alphabetic'; let end = 0;
        for (const [t, cx] of r.cells) { x.globalAlpha = 0.9 + R() * 0.1; x.fillText(t, cx, y); end = cx + x.measureText(t).width; } x.globalAlpha = 1;
        if (r.strike) { x.strokeStyle = r.strikeCol || '#333'; x.lineWidth = 1.6; for (let k = 0; k < (r.strike > 1 ? 2 : 1); k++) { const sy = y - 5 + k * 3; x.beginPath(); x.moveTo(r.cells[0][1] - 4, sy + (R() - 0.5) * 2); for (let xx = r.cells[0][1]; xx < end + 6; xx += 8) x.lineTo(xx, sy + (R() - 0.5) * 2.6); x.stroke(); } }
        return;
      }
      if (!r.t) return;
      const y = top + i * lh; x.font = font(r); x.textBaseline = 'alphabetic';
      const ink = r.color || o.ink || (hand ? '#1d2b4f' : '#1e1a16'), shake = (r.shake || 1) * (hand ? 1 : 0);
      const tw = x.measureText(r.t).width; let px = pad + (r.indent || 0); if (r.right) px = W - pad - tw; if (r.center) px = (W - tw) / 2;
      const x0 = px, tilt = hand ? (R() - 0.5) * 0.012 : 0;
      x.save(); x.translate(x0, y); x.rotate(tilt); let cx = 0;
      for (const ch of r.t) {
        const w = x.measureText(ch).width;
        x.globalAlpha = hand ? 0.74 + R() * 0.26 : 0.9 + R() * 0.1; x.fillStyle = ink;
        x.fillText(ch, cx + (hand ? (R() - 0.5) * 0.6 * shake : 0), hand ? (R() - 0.5) * 1.4 * shake : 0);
        cx += w + (hand && shake > 1 ? (R() - 0.3) * shake : 0);
      }
      x.restore(); x.globalAlpha = 1;
      if (r.strike) { x.strokeStyle = r.strikeCol || ink; x.lineWidth = hand ? 1.8 : 1.3; for (let k = 0; k < (r.strike > 1 ? 2 : 1); k++) { const sy = y - (hand ? 8 : 5) + k * 3; x.beginPath(); x.moveTo(x0 - 3, sy + (R() - 0.5) * 2); for (let xx = x0; xx < x0 + cx + 4; xx += 8) x.lineTo(xx, sy + (R() - 0.5) * 2.4); x.stroke(); } }
      if (r.blot) { const bx = x0 + cx * (0.3 + R() * 0.5), by = y - 6, g = x.createRadialGradient(bx, by, 0, bx, by, 16); g.addColorStop(0, 'rgba(40,60,110,0.30)'); g.addColorStop(0.6, 'rgba(40,60,110,0.12)'); g.addColorStop(1, 'rgba(40,60,110,0)'); x.fillStyle = g; x.fillRect(bx - 18, by - 18, 36, 36); }
    });
    if (o.extra) o.extra(x, W, H, R);
    if (o.wet) for (let k = 0; k < 6; k++) { const cx = pad + R() * (W - pad * 2), cy = top + R() * (H - top - pad), rr = 18 + R() * 30, g = x.createRadialGradient(cx, cy, 0, cx, cy, rr); g.addColorStop(0, 'rgba(60,70,90,0.20)'); g.addColorStop(0.7, 'rgba(120,110,90,0.12)'); g.addColorStop(1, 'rgba(120,110,90,0)'); x.fillStyle = g; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); }
    if (o.frost) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(220,235,245,0.30)'); g.addColorStop(0.3, 'rgba(220,235,245,0)'); g.addColorStop(0.8, 'rgba(220,235,245,0)'); g.addColorStop(1, 'rgba(220,235,245,0.35)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    // 접힌 자국
    for (const f of o.folds || []) { const gy = f * H, g = x.createLinearGradient(0, gy - 4, 0, gy + 4); g.addColorStop(0, 'rgba(90,70,40,0)'); g.addColorStop(0.45, 'rgba(90,70,40,0.22)'); g.addColorStop(0.55, 'rgba(255,252,240,0.30)'); g.addColorStop(1, 'rgba(255,252,240,0)'); x.fillStyle = g; x.fillRect(0, gy - 4, W, 8); }
    // 가장자리 바램
    const vg = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(120,90,40,0)'); vg.addColorStop(1, 'rgba(110,75,35,0.32)'); x.fillStyle = vg; x.fillRect(0, 0, W, H);
    // 찢김 · 닳은 가장자리
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
    if (o.torn) { const t0 = typeof o.torn === 'number' ? o.torn : 0.45; x.beginPath(); x.moveTo(W + 2, H * t0); let yy = H * t0; for (let xx = W; xx > W * 0.3; xx -= 4) { yy += (H * (1 - t0) / (W * 0.7 / 4)) * (0.6 + R() * 0.8); x.lineTo(xx, Math.min(H + 2, yy)); } x.lineTo(W * 0.3, H + 2); x.lineTo(W + 2, H + 2); x.closePath(); x.fill(); }
    for (let i = 0; i < W; i += 2) { if (R() < 0.12) x.fillRect(i, 0, 2, R() * 1.6); if (R() < 0.12) x.fillRect(i, H - R() * 1.6, 2, 2); }
    for (let i = 0; i < H; i += 2) { if (R() < 0.12) x.fillRect(0, i, R() * 1.6, 2); if (R() < 0.12) x.fillRect(W - R() * 1.6, i, 2, 2); }
    x.globalCompositeOperation = 'source-over';
    return c;
  }
  EV.paper = hdPaper;
  function letterDoc() {
    return hdPaper({ seed: 71, lined: true, folds: [1 / 3, 2 / 3], rows: [
      '은주 보아라.',
      '밥은 거르지 말고 잘 지내지?',
      '',
      '요 며칠 동네가 뒤숭숭하다.',
      '뒷산에 없던 길이 하나 났는데,',
      '네 아빠가 그리로 나무하러 가서',
      { t: '나흘째 안 돌아온다.', blot: 1 },
      { t: '이장님은 산사태라고만 하더라.', strike: 1 },
      '',
      '밤이면 누가 바깥에서 이름을 부른다.',
      '처음엔 옆집 할매 목소리였고,',
      '그다음엔 네 아빠 목소리였다.',
      '대답하면 안 된다 해서 가만히 있었다.',
      '',
      '그런데 어젯밤엔 네 목소리였다.',
      '마당에서 「엄마」 하고 부르더라.',
      { t: '대답 안 했다. 잘했지?', blot: 1, shake: 1.6 },
      '',
      '추석엔 내려오지 마라.',
      { t: '절대 오지 마라.', size: 31 },
      { t: '— 엄마가. 7월 9일', right: 1 }
    ] });
  }
  function diaryDoc() {
    return hdPaper({ seed: 33, lined: true, margin: true, holes: true, pad: 44, ink: '#2a2622', rows: [
      { t: '7월 3일 흐림', color: '#5a3a22' },
      '뒷산 숲이 이상하다. 어제는 없던 길이 나 있다.',
      '애 아빠가 그 길로 나무하러 갔다. 저녁이 되도록 안 온다.',
      { t: '7월 4일 비', color: '#5a3a22' },
      '동네 사람들이랑 찾으러 갔다. 길이 자꾸 길어져서 끝까지 못 갔다.',
      '밤에 문밖에서 애 아빠 목소리가 났다. 문 열라고, 춥다고.',
      { t: '이장님이 절대 열지 말랬다. 열지 않았다.', blot: 1 },
      { t: '7월 5일', color: '#5a3a22' },
      '아침에 문 앞에 맨발 자국. 신발 신고 나간 사람인데.',
      '밥상에 숟가락 네 개 놓았다. 애 아빠 것까지.',
      { t: '애들한테는 아빠 곧 온다고', strike: 1 },
      { t: '7월 6일', color: '#5a3a22' },
      { t: '작은애가 밤에 「아빠?」 하고 대답했다.', shake: 2 },
      { t: '아침에 작은애 이불이 비어 있다.', shake: 2.4 },
      { t: '대답하지 마 대답하지 마', color: '#7a1c16', shake: 3.2, size: 30 }
    ] });
  }
  function registerDoc() {
    const P = [['김순례', '농업'], ['박정호', '농업'], ['이말순', '무직'], ['최영길', '광업'], ['박덕배', '농업'], ['정금자', '농업'], ['한동수', '광업'], ['오복희', '농업'], ['유재필', '운송'], ['김영자', '농업'], ['서만석', '광업'], ['조분이', '무직'], ['문태식', '농업']];
    const C3 = [46, 120, 300], rows = [{ t: '무월리 주민 명부', bold: 1, center: 1, size: 20 }, { t: '1994년 작성 · 42명 · 제3쪽', center: 1, color: '#5a5040', size: 13 }, { cells: [['번호', C3[0]], ['성명', C3[1]], ['직업', C3[2]]], bold: 1, size: 14 }];
    P.forEach(([n, j], i) => rows.push({ cells: [[String(29 + i), C3[0]], [n, C3[1]], [j, C3[2]]], strike: 1 + (i % 4 === 1 ? 1 : 0), strikeCol: 'rgba(40,40,40,0.8)' }));
    rows.push({ cells: [['42', C3[0]], ['박만수', C3[1]], ['이장', C3[2]]], bold: 1 });
    return hdPaper({ seed: 52, print: true, lh: 27, bg: '#e4dabb', ruled: 3, cols: [100, 280], rows });
  }
  function noticeDoc() {
    return hdPaper({ seed: 19, print: true, lh: 30, torn: 0.42, bg: '#eee6ce', rows: [
      { t: '알      림', bold: 1, center: 1, size: 24 },
      { t: '무월리 이장', center: 1, color: '#5a5040', size: 14 },
      '',
      '1. 해가 진 뒤에는 집집마다 등을 하나씩 반드시 켜 둘 것.',
      '2. 어둠 속에서 이름을 부르는 소리가 나도 대답하지 말 것.',
      '3. 뒷산에 새로 난 길로는 절대 들어가지 말 것.',
      '4. 집 나간 가족이 밤에 돌아와 문을 두드려도 날이 밝기 전에는 절대 문을 열지 말 것.',
      '',
      { t: '1994. 7. 5.', right: 1, size: 14 }
    ], extra: (x, W) => { x.save(); x.globalAlpha = 0.75; x.strokeStyle = '#a0281e'; x.lineWidth = 2; x.beginPath(); x.arc(W - 70, 74, 17, 0, 7); x.stroke(); x.fillStyle = '#a0281e'; x.font = `bold 13px ${PRINT}`; x.textAlign = 'center'; x.fillText('이장', W - 70, 79); x.restore(); } });
  }
  // 기록 조각(쪽지)을 종이로: 관리청 문서는 인쇄, 나머지는 손글씨
  const TYPED = { '작전 지시서': 1, '관리청 신입 교육 자료': 1, '보고서 사본': 1, '찢어진 마을 공고문': 1 };
  EV.notePaper = function (n, idx) {
    const typed = !!TYPED[n.title], rows = n.text.split('\n');
    rows.push(''); rows.push({ t: n.from, right: 1, size: typed ? 14 : 23, color: typed ? '#4a4034' : undefined });
    return hdPaper({ seed: 100 + idx * 7, print: typed, lined: !typed, w: 460, rows, torn: n.title === '찢어진 마을 공고문', wet: n.title === '젖은 종이', frost: n.title === '얼어붙은 편지', folds: typed ? [0.5] : [] });
  };

  const MAKERS = { family: familyPhoto, squad: squadPhoto, prints: footprintsClose, drag: dragClose, letter: letterDoc, diary: diaryDoc, register: registerDoc, notice: noticeDoc };
  const cache = {};
  function art(kind) { if (!cache[kind]) { const a = MAKERS[kind](); if (!a._hd || EV.fontsReady()) cache[kind] = a; return a; } return cache[kind]; }

  // 화면에 띄우기
  EV.show = function (kind, caption, done) {
    let el = document.getElementById('evidence');
    if (!el) {
      el = document.createElement('div'); el.id = 'evidence'; el.className = 'hidden';
      el.innerHTML = '<div class="ev-card"><canvas></canvas><div class="ev-cap"></div><div class="ev-next">Space · 닫기</div></div>';
      document.body.appendChild(el);
    }
    const src = art(kind), cv = el.querySelector('canvas');
    cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0);
    if (src._hd) { const bw = src.width / src._hd, bh = src.height / src._hd, k = Math.min(innerWidth * 0.8 / bw, (innerHeight - 90) / bh, 1.5); cv.style.width = bw * k + 'px'; cv.style.height = bh * k + 'px'; cv.style.imageRendering = 'auto'; }
    else { const sc = Math.max(1, Math.min(Math.floor(innerWidth * 0.7 / src.width), Math.floor((innerHeight - 90) / src.height), Math.max(2, Math.floor(innerHeight * 0.62 / src.height)))); cv.style.width = src.width * sc + 'px'; cv.style.height = src.height * sc + 'px'; cv.style.imageRendering = 'pixelated'; }
    cv.style.transform = kind === 'family' || kind === 'squad' ? 'rotate(-1.6deg)' : kind === 'letter' || kind === 'notice' ? 'rotate(1deg)' : 'none';
    el.querySelector('.ev-cap').textContent = caption || '';
    el.classList.remove('hidden'); EV.open = true;
    G.audio && G.audio.play && G.audio.play('rustle', 0, 0);
    const t0 = performance.now();
    const close = (e) => {
      if (e && e.type === 'keydown' && e.code !== 'Space' && e.code !== 'Escape') return; // 스페이스로 넘김
      if (performance.now() - t0 < 1000) return; // 읽을 틈 없이 바로 닫히지 않게 (1초)
      if (e) { e.preventDefault(); e.stopPropagation(); }
      removeEventListener('keydown', close, true); el.removeEventListener('mousedown', block, true);
      el.classList.add('hidden');
      setTimeout(() => { EV.open = false; G.input.pressed = Object.create(null); if (done) done(); }, 120);
    };
    const block = (e) => { e.preventDefault(); e.stopPropagation(); }; // 클릭으로는 안 닫힘 (뒤로 클릭이 새지도 않게)
    addEventListener('keydown', close, true); el.addEventListener('mousedown', block, true);
  };

  // ---------------- 바닥에 찍히는 작은 자국 ----------------
  const small = {};
  function mkSmall(kind) {
    const c = canvas(20, kind === 'bareDrag' ? 34 : 20), x = c.getContext('2d'); // 끄는 발은 뒤로 긴 고랑이 있어 더 길게
    x.translate(10, 10);
    if (kind !== 'drag') { x.fillStyle = 'rgba(56,40,24,0.38)'; x.beginPath(); x.ellipse(0, 0, 3.4, 5.6, 0, 0, 7); x.fill(); } // 풀이 눌리고 흙이 드러난 자리
    const S = 0.5;
    if (kind === 'boot') bootPrint(x, 0, 0, 0, S);
    else if (kind === 'bootL') bootPrint(x, 0, 0, 0, S, true);
    else if (kind === 'bare') barePrint(x, 0, 0, 0, S, false);
    else if (kind === 'bareL') barePrint(x, 0, 0, 0, S, true);
    else if (kind === 'bareDrag') barePrint(x, 0, 0, 0, S, true, true); // 끌리는 맨 왼발
    else if (kind === 'drag') { x.fillStyle = 'rgba(70,52,32,0.3)'; x.fillRect(-4, -4, 8, 8); x.fillStyle = 'rgba(26,18,10,0.7)'; x.fillRect(-4, -3, 8, 1.5); x.fillRect(-4, 1.5, 8, 1.5); x.fillStyle = 'rgba(170,146,106,0.5)'; x.fillRect(-4, -1.4, 8, 1); x.fillRect(-4, 3, 8, 1); }
    return c;
  }
  EV.decal = function (kind) { if (!small[kind]) small[kind] = mkSmall(kind); return small[kind]; };
  // 두 점 사이에 발자국 줄을 만든다 (a → b 방향으로 걸어간 자국)
  EV.trail = function (list, ax, ay, bx, by, step, kinds, side, opt) {
    opt = opt || {};
    const R = rng(opt.seed || ((ax * 7 + ay * 13) | 0)), dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    const bend = (opt.bend == null ? 0.18 : opt.bend) * L * (R() < 0.5 ? -1 : 1), wob = opt.wobble == null ? 1 : opt.wobble;
    const at = (u) => { const b = 4 * u * (1 - u) * bend + Math.sin(u * 9 + R.k) * 3 * wob; return [ax + dx * u + nx * b, ay + dy * u + ny * b]; };
    R.k = R() * 6;
    for (let d = 0, i = 0; d <= L; i++) {
      const u = d / L, [px, py] = at(u), [qx, qy] = at(Math.min(1, u + 0.02)), a = Math.atan2(qy - py, qx - px);
      const k = kinds[i % kinds.length], off = (i % 2 ? 1 : -1) * (side == null ? 2.2 : side) * (0.8 + R() * 0.4);
      const ca = Math.cos(a + Math.PI / 2), sa = Math.sin(a + Math.PI / 2);
      if (!(opt.gaps && R() < opt.gaps)) list.push({ kind: k, x: px + ca * off + (R() - 0.5) * wob, y: py + sa * off + (R() - 0.5) * wob, a: a + Math.PI / 2 + (R() - 0.5) * 0.3 * wob });
      d += step * (0.85 + R() * 0.3);
    }
  };
  EV.drawDecals = function (ctx, list, camX, camY) {
    const K = G.K;
    for (const q of list) {
      const s = EV.decal(q.kind); ctx.save(); ctx.translate(Math.round(q.x * K - camX), Math.round(q.y * K - camY)); ctx.rotate(q.kind === 'drag' ? q.a - Math.PI / 2 : q.a); ctx.drawImage(s, -10, -10); ctx.restore();
    }
  };
})();
