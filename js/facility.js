// =====================================================================
// 제4장 「격리동」: 구조될 줄 알았다. 내려온 것은 청소부였다.
//  세 번째 「그것」을 가두고 기억을 되찾은 뒤 → 관리청이 나를 '관측 개체 M-06'으로 회수 → 지하 격리동 탈출
//  · 낮과 밤 대신 '정전 주기': 불이 켜지면 청소부와 카메라, 불이 꺼지면 「그것」
//  · 보안도 나를 배움: 들킨 자리에 카메라가 늘어남
//  · B4 수용동 → B3 실험동 → B2 관측·기록동 → B1 격납고 → 지상
//  이 세계는 저장하지 않음. 층에 들어설 때마다 체크포인트(층 · 가방 · 진행)를 따로 저장
// =====================================================================
(function () {
  'use strict';
  const TS = G.TS, FAC = G.facility = {}, SEED = 7331;
  const $ = (id) => document.getElementById(id);
  const I = G.input;
  let W, MN, game, api;
  const HOME = 65536 / 2;

  // ---------------- 사람들 ----------------
  const NAME = { me: '나', seo: '의무관 서도현', spk: '스피커', han: '대장 한서진', radio: '무전', kid: '아이', chief: '반장 차건우', cleaner: '청소부', res: '연구원', hq: '무전 · 상황실', sys: '' };
  const COL = { me: '#e06a70', seo: '#f4f0e4', spk: '#a8c8d8', han: '#d8d0c0', radio: '#c8b890', kid: '#f8e090', chief: '#c0c4c8', cleaner: '#9aa0a6', res: '#d8e0e8', hq: '#c8b890' };
  const VOICE = { seo: 'seo', spk: 'spk', han: 'han', radio: 'radio', kid: 'kid', chief: 'chief', cleaner: 'cleaner', res: 'res', hq: 'radio' };
  const AG = { me: 'mep', seo: 'seoLab', han: 'hanField', chief: 'chief', cleaner: 'cleaner', res: 'res' };
  const KIDPAL = { c: '#a8b8c8', cL: '#c0ccd8', cD: '#8898a8', cDD: '#687888', sc: '#a8b8c8', scL: '#c0ccd8', scD: '#8898a8', pa: '#a8b8c8', paD: '#8898a8', bp: '#a8b8c8', bpL: '#c0ccd8', bpD: '#8898a8', roll: '#a8b8c8', rollD: '#8898a8' }; // 환자복
  const sets = {};
  const sprOf = (key, lit) => { const k = key + (lit ? 1 : 0); return sets[k] || (sets[k] = key === 'kid' ? G.spr.playerSet(lit, KIDPAL) : G.spr.agentSet(lit, AG[key] || 'cleaner')); };
  FAC.cold = () => !!(R || (F && F.cfg && F.cfg.t >= 240)); // 구조 장면 · 바깥 밤(고속도로 · 휴게소 · 요금소)에서만 입김
  FAC.playerSprite = (lit) => (FAC.rescue ? (lit ? G.spr.player : G.spr.playerDark) : sprOf('me', lit)); // 구조 장면의 나는 지금 차림 그대로

  // ---------------- 상태 ----------------
  let S = null;                 // 진행 (체크포인트로 저장)
  let F = null;                 // 지금 층
  const FL = {};                // 층들
  let npcs = [], targets = [], items = [], props = [], cams = [], obj = null, timerObj = null;
  const P = { st: 'none', t: 0 };  // 전력: on · warn · off · dead · none
  const ON = 150, WARN = 8, OFF = 75;
  let clock = 0;

  // ---------------- 대사 ----------------
  const dlg = { q: [], cur: null, lock: false, done: null };
  function say(lines, done, free) { dlg.q = lines.slice(); dlg.lock = !free; dlg.done = done || null; nextLine(); }
  function nextLine() {
    const l = dlg.q.shift(), el = $('mdlg');
    if (!l) { dlg.cur = null; el.classList.add('hidden'); dlg.lock = false; const d = dlg.done; dlg.done = null; if (d) d(); return; }
    dlg.cur = l; dlg.at = performance.now(); el.classList.remove('hidden'); el.querySelector('.nx').textContent = '▼ Space · 클릭';
    const who = l[0];
    el.querySelector('.who').textContent = NAME[who] || ''; el.querySelector('.who').style.color = COL[who] || '#aaa';
    el.querySelector('.tx').textContent = l[1];
    el.className = who === 'sys' ? 'sys' : ''; el.style.left = el.style.top = '';
    game.bubbleSrc = who === 'me' ? game.p : (npcs.find((n) => n.key === who && !n.hidden) || null);
    if (who !== 'sys' && who !== 'me') G.audio.play('talk', 0, 0);
    if (who === 'spk' || who === 'radio' || who === 'hq') G.audio.play('static', 0, 0);
    if (l[2]) l[2]();
  }
  function sayMore(lines) { if (dlg.cur) dlg.q.push(...lines); else say(lines, null, true); }
  FAC.locked = () => dlg.lock || S && S.busy;
  FAC.talking = () => !!(dlg.cur || dlg.lock || FAC.modal); // 대화 · 선택창이 떠 있는 동안: 그것도 경비도 잡지 못함
  // 고르기: 말풍선 대신 가운데 창
  function choose(title, opts) {
    dlg.lock = true; FAC.modal = true;
    api.panel(`<h2>${title}</h2><div class="menu-col">${opts.map((o, i) => `<button data-c="${i}">${o.t}</button>`).join('')}</div>`, (e) => {
      const b = e.target.closest('button[data-c]'); if (!b) return;
      FAC.modal = false; api.closePanel(); dlg.lock = false; const o = opts[+b.dataset.c]; if (o.f) o.f();
    });
    $('panel').querySelector('.close').style.display = 'none';
  }

  // ---------------- 목표 ----------------
  function setObj(title, rows) { obj = title ? { title, rows: rows || [] } : null; drawObj(); }
  function drawObj() {
    const el = $('mobj'); if (!obj) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    let h = `<div class="ot">${obj.title}</div>`;
    for (const r of obj.rows) { if (r.hide && !r.hide()) continue; const done = r.of ? r.n >= r.of : r.doneFn ? r.doneFn() : r.done; h += `<div class="or${done ? ' done' : ''}">${done ? '■' : '□'} ${r.t}${r.of ? ` (${Math.min(r.n, r.of)}/${r.of})` : ''}</div>`; }
    if (timerObj) { const s = Math.max(0, Math.ceil(timerObj.t)); h += `<div class="or timer">${timerObj.label} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</div>`; }
    el.innerHTML = h;
  }
  function target(o) { targets.push(Object.assign({ r: 20, marker: true }, o)); return o; }
  function untarget(o) { targets = targets.filter((t) => t !== o); }

  // ---------------- 작은 그림들 ----------------
  const pic = {};
  function mk(w, h, fn) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); fn(x, (X, Y, W2, H2, col) => { x.fillStyle = col; x.fillRect(X, Y, W2, H2); }); return cv; }
  function pics() {
    if (pic.body) return;
    pic.body = mk(30, 14, (x, r) => { r(2, 10, 26, 3, 'rgba(0,0,0,0.35)'); r(4, 4, 16, 6, '#d8dcd8'); r(4, 4, 16, 1, '#f0f2f0'); r(20, 5, 5, 4, '#e0b18c'); r(21, 5, 3, 1, '#2a2420'); r(6, 10, 6, 2, '#3a3e44'); r(12, 10, 6, 2, '#3a3e44'); r(19, 9, 6, 2, '#1a1a1a'); r(22, 8, 2, 1, '#0a0a0a'); for (let i = 0; i < 8; i++) r(22 + (i % 3), 3 + (i % 4), 1, 1, '#141014'); }); // 목 뒤에 검은 재가 묻은 연구원
    pic.ash = mk(40, 24, (x, r) => { for (let i = 0; i < 160; i++) { const a = Math.random() * 6.28, d = Math.pow(Math.random(), 0.6) * 16; r(20 + Math.cos(a) * d * 1.2 | 0, 12 + Math.sin(a) * d * 0.6 | 0, 2, 1, Math.random() < 0.5 ? 'rgba(20,18,20,0.7)' : 'rgba(60,56,58,0.6)'); } });
    pic.scratch = mk(24, 14, (x, r) => { for (let k = 0; k < 7; k++) for (let i = 0; i < 9; i++) r(2 + k * 3 + (i > 4 ? 1 : 0), 2 + i, 1, 1, 'rgba(40,30,30,0.8)'); });
    pic.hand7 = mk(24, 20, (x, r) => { r(2, 2, 20, 16, 'rgba(220,235,245,0.35)'); r(5, 10, 4, 5, 'rgba(240,248,255,0.7)'); for (let i = 0; i < 4; i++) r(5 + i, 7, 1, 3, 'rgba(240,248,255,0.7)'); r(13, 4, 7, 2, 'rgba(255,255,255,0.9)'); for (let i = 0; i < 9; i++) r(18 - (i >> 1), 6 + i, 2, 1, 'rgba(255,255,255,0.9)'); }); // 입김 서린 창에 작은 손자국과 숫자 7
    pic.whiteboard = mk(40, 30, (x, r) => { r(2, 28, 36, 2, 'rgba(0,0,0,0.3)'); r(1, 0, 38, 24, '#e8ece8'); r(1, 0, 38, 1, '#ffffff'); r(0, 0, 1, 24, '#8a8e92'); r(39, 0, 1, 24, '#8a8e92'); for (let i = 0; i < 5; i++) { r(4, 3 + i * 4, 18, 1, '#3a4a8a'); r(24, 3 + i * 4, 6 + i * 2, 1, i === 4 ? '#c83030' : '#3a4a8a'); } r(4, 22, 28, 1, '#c83030'); r(8, 24, 2, 6, '#5a5e62'); r(30, 24, 2, 6, '#5a5e62'); });
    pic.bigmap = mk(44, 30, (x, r) => { r(0, 0, 44, 26, '#c8c0a0'); r(0, 0, 44, 1, '#e0d8b8'); for (let i = 0; i < 30; i++) r(Math.random() * 42 | 0, Math.random() * 24 | 0, 3, 1, 'rgba(60,90,50,0.5)'); r(6, 14, 30, 1, '#8a6a4a'); r(20, 2, 1, 22, '#4a6a9a'); for (let a = 0; a < 6.28; a += 0.15) r(22 + Math.cos(a) * 9 | 0, 12 + Math.sin(a) * 7 | 0, 1, 1, '#c82020'); r(19, 11, 6, 1, '#c82020'); });
    pic.car2 = mk(76, 40, (x, r) => { r(4, 34, 70, 6, 'rgba(0,0,0,0.4)'); r(2, 10, 72, 24, '#3a4030'); r(2, 10, 72, 3, '#4c5440'); r(52, 4, 20, 10, '#343a2c'); r(55, 6, 12, 5, '#1a2026'); for (const wx of [8, 28, 56]) { r(wx, 30, 12, 9, '#121212'); r(wx + 3, 33, 6, 3, '#3a3a3a'); } r(16, 16, 20, 10, '#d8d0b8'); r(18, 18, 16, 6, '#3a4030'); }); // 관리청 장갑차
    pic.radio = mk(14, 10, (x, r) => { r(1, 3, 12, 6, '#3a3e34'); r(1, 3, 12, 1, '#5a5e54'); r(3, 5, 4, 2, '#1a1a1a'); r(9, 4, 2, 2, '#c8a040'); r(11, 0, 1, 4, '#8a8a8a'); });
    pic.heli = mk(120, 90, (x, r) => { x.fillStyle = 'rgba(0,0,0,0.45)'; x.beginPath(); x.ellipse(60, 50, 34, 18, 0, 0, 6.28); x.fill(); x.fillRect(80, 46, 38, 6); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, 48, 120, 3); x.fillRect(58, 0, 3, 90); }); // 헬기 그림자 (위에서)
  }
  // 화면에 놓는 소품 (타일이 아닌 것)
  function prop(name, lx, ly, ox, oy, extra) { const f = B || F, p = Object.assign({ pic: name, x: f.wx(lx), y: f.wy(ly), ox, oy, floor: f.id }, extra || {}); props.push(p); return p; }

  // =====================================================================
  // 층 짓기: 바닥을 파내면 벽은 저절로 둘러짐
  // =====================================================================
  function Floor(id, ox, oy, w, h, name) {
    const f = { id, ox, oy, w, h, name, pts: {}, lamps: [], elamps: [], always: [], vents: [], cams0: [], guards0: [], start: null, safe: null, nest: null, search: [], docs: [], doors: [] };
    f.wx = (lx) => (ox + lx + 0.5) * TS; f.wy = (ly) => (oy + ly + 0.5) * TS;
    f.T = (lx, ly) => ({ x: f.wx(lx), y: f.wy(ly) });
    f.inside = (tx, ty) => tx >= ox - 2 && ty >= oy - 2 && tx < ox + w + 2 && ty < oy + h + 2;
    FL[id] = f; return f;
  }
  let B = null; // 짓는 중인 층
  const GX = (lx) => B.ox + lx, GY = (ly) => B.oy + ly;
  function clearTile(X, Y) { W.so(W.idx(X, Y), 0); W.data.delete(W.idx(X, Y)); }
  const ROOMS = []; // 작은 방들 (세계 칸 좌표): 여기 있으면 잡히지 않음
  function carve(x, y, w, h, gr) { if (Math.min(w, h) >= 4 && w * h <= 80 && (gr == null || w * h <= 25)) ROOMS.push({ x0: GX(x), y0: GY(y), x1: GX(x + w), y1: GY(y + h) }); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const X = GX(i), Y = GY(j); W.setG(X, Y, gr == null ? W.GR.tile : gr); clearTile(X, Y); } }
  function put(x, y, id, data) { const X = GX(x), Y = GY(y); W.so(W.idx(X, Y), id); if (data) W.data.set(W.idx(X, Y), data); }
  function door(x, y, card, extra) { carve(x, y, 1, 1, W.GR.conc); put(x, y, 53, Object.assign({ open: false, card }, extra || {})); B.doors.push({ x: GX(x), y: GY(y) }); }
  function glass(x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(i, j, 52); }
  function lamp(x, y) { B.lamps.push({ x: B.wx(x), y: B.wy(y) }); }
  function elamp(x, y) { B.elamps.push({ x: B.wx(x), y: B.wy(y) }); }
  function pt(name, x, y) { B.pts[name] = B.T(x, y); return B.pts[name]; }
  function vent(ax, ay, bx, by) { put(ax, ay, 54); put(bx, by, 54); B.vents.push([B.T(ax, ay), B.T(bx, by)]); }
  function item(x, y, id, n) { B.items = B.items || []; B.items.push({ x: B.wx(x), y: B.wy(y) + 4, id, n: n || 1, floor: B.id }); }
  function search(x, y, give, label) { B.search.push({ x: B.wx(x), y: B.wy(y), give, label: label || 'E 뒤진다', floor: B.id }); }
  function term(x, y, doc) { put(x, y, 55); B.docs.push({ x: B.wx(x), y: B.wy(y), doc, floor: B.id }); }
  function cam(x, y, a, amp, range) { B.cams0.push({ x: B.wx(x), y: B.wy(y) - 10, a0: a, amp: amp == null ? 1 : amp, range: range || 6 }); }
  function guardDef(key, route, o) { B.guards0.push(Object.assign({ key, route }, o || {})); }
  // 파낸 곳 둘레의 빈 칸 → 콘크리트 벽
  function walls() {
    const f = B, GR = W.GR;
    for (let Y = f.oy - 1; Y <= f.oy + f.h; Y++) for (let X = f.ox - 1; X <= f.ox + f.w; X++) {
      if (W.ground_(X, Y) !== GR.void || W.ot(X, Y) !== 63) continue;
      let nb = false; for (let dy = -1; dy <= 1 && !nb; dy++) for (let dx = -1; dx <= 1; dx++) { const g = W.ground_(X + dx, Y + dy); if (g !== GR.void) { nb = true; break; } }
      if (nb) W.so(W.idx(X, Y), 51);
    }
  }
  // 층 자리를 통째로 채움 (둘레 30칸까지: 그것이 바깥 숲에 나타나지 않게)
  function fillArea(f) { const M = 30; for (let Y = f.oy - M; Y < f.oy + f.h + M; Y++) for (let X = f.ox - M; X < f.ox + f.w + M; X++) { W.setG(X, Y, W.GR.void); W.so(W.idx(X, Y), 63); W.data.delete(W.idx(X, Y)); } }

  function buildAll() {
    ROOMS.length = 0; W.generate(SEED, true); W.ruins = []; W.homeRuin = null; props = [];
    W.forceTemperate = (x, y) => x > HOME + 260 && x < HOME + 1560 && y > HOME - 80 && y < HOME + 60;
    const y0 = HOME - 20;
    buildB4(Floor('B4', HOME + 300, y0, 70, 30, 'B4 개체 수용동'));
    buildB3(Floor('B3', HOME + 440, y0, 72, 32, 'B3 실험동'));
    buildB2(Floor('B2', HOME + 580, y0, 72, 32, 'B2 관측 · 기록동'));
    buildB1(Floor('B1', HOME + 720, y0, 70, 38, 'B1 청소부 격납고'));
    buildSurf(Floor('S', HOME + 860, y0, 64, 34, '지상'));
    buildH1(Floor('H1', HOME + 1000, y0, 150, 26, '고속도로 무월 나들목 · 하행선'));
    buildH2(Floor('H2', HOME + 1220, y0, 80, 44, '휴게소 청하 휴게소 (하행)'));
    buildH3(Floor('H3', HOME + 1340, y0, 72, 30, '요금소 청하 요금소 · 관리청 검문소'));
    buildH4(Floor('H4', HOME + 1460, y0, 64, 40, '청하시 시내'));
    W.chunks.clear();
  }
  FAC.urgent = () => !!(timerObj && FAC._hold) || npcs.some((g) => g.role && !g.hidden && (g.sus > 0.35 || (g.st === 'inv' && Math.hypot(g.x - game.p.x, g.y - game.p.y) < 8 * TS))) || cams.some((c) => c.sus > 0.3); // 들키는 중 · 버티는 중
  FAC.roomOf = (p) => { if (!p) return -1; const tx = Math.floor(p.x / TS), ty = Math.floor(p.y / TS); return ROOMS.findIndex((r) => tx >= r.x0 && tx < r.x1 && ty >= r.y0 && ty < r.y1); };
  FAC.inRoom = (p) => FAC.roomOf(p) >= 0;

  // ---------------- B4 개체 수용동 ----------------
  function buildB4(f) {
    B = f; fillArea(f); const GR = W.GR;
    carve(2, 8, 58, 3);                                   // 수용동 복도
    for (let k = 0; k < 7; k++) { const cx = 4 + 8 * k; carve(cx, 3, 6, 4); }
    carve(2, 13, 10, 7); carve(5, 11, 2, 2);             // 정비실
    carve(14, 15, 40, 3, GR.conc); carve(20, 11, 2, 4, GR.conc); carve(46, 11, 2, 4, GR.conc); carve(12, 16, 2, 1, GR.conc); // 아래 복도
    carve(26, 19, 9, 6); carve(30, 18, 1, 1);             // 경비실
    carve(38, 19, 7, 5); carve(41, 18, 1, 1);             // 약품실
    carve(14, 19, 9, 7, GR.conc); carve(18, 18, 1, 1, GR.conc); // 창고 (불 없음: 그것의 둥지)
    carve(48, 19, 6, 5); carve(50, 18, 1, 1);             // 안전실
    carve(61, 7, 5, 5, GR.conc);                          // 계단실
    walls();
    for (let k = 0; k < 7; k++) { const cx = 4 + 8 * k; glass(cx, 7, 6, 1); door(cx + 2, 7, 'cell', { cell: 'M-0' + (k + 1) }); put(cx + 5, 3, 57); pt('cell' + (k + 1), cx + 2, 5); pt('cellv' + (k + 1), cx + 2, 8); }
    door(60, 9, 'white'); put(64, 9, 60); pt('up', 64, 9);
    // 정비실
    put(3, 14, 56); put(11, 14, 66); put(11, 15, 66); term(7, 13, 'b4map'); vent(3, 19, 27, 23);
    item(4, 16, 'torch'); item(9, 17, 'battery'); item(6, 18, 'tape'); item(3, 17, 'wire'); item(10, 18, 'part');
    // 경비실
    put(28, 20, 59); term(33, 20, 'power'); item(29, 21, 'card_white'); put(34, 24, 66);
    // 약품실
    put(38, 19, 58); put(39, 19, 58); put(40, 19, 58); put(44, 23, 66);
    item(42, 21, 'sedative'); item(39, 22, 'sedative'); item(43, 22, 'battery'); item(44, 20, 'chem'); item(38, 22, 'mag');
    // 창고
    put(15, 20, 62); put(15, 22, 62); put(22, 19, 58); put(20, 24, 65); put(21, 24, 65); search(20, 24, { part: 1, wire: 1 }); search(21, 24, { mag: 1, tape: 1 }); item(21, 20, 'part');
    // 안전실 · 복도 사물함
    put(53, 19, 66); put(59, 10, 66); put(2, 10, 62); put(14, 17, 66);
    // 빛
    for (const x of [6, 14, 22, 30, 38, 46, 54]) lamp(x, 9); for (const x of [18, 28, 38, 48]) lamp(x, 16);
    lamp(6, 16); lamp(30, 21); lamp(41, 21); lamp(50, 21); lamp(63, 9); lamp(46, 4);
    for (const [x, y] of [[10, 8], [34, 8], [58, 9], [24, 16], [44, 16], [3, 14], [63, 8], [50, 20], [31, 23]]) elamp(x, y);
    cam(22, 8, Math.PI / 2, 1.2); cam(34, 15, Math.PI / 2, 1.1); cam(58, 8, Math.PI, 0.5);
    guardDef('cleaner', [[30, 17]], { baseA: -Math.PI / 2, sweep: 1.4, id: 'g1' });
    guardDef('cleaner', [[8, 9], [57, 9]], { id: 'g2' });
    f.start = f.T(46, 5); f.stairsIn = f.T(63, 10); f.safe = f.T(51, 21); f.nest = f.T(17, 24);
    pt('maint', 6, 16); pt('guardDoor', 30, 18); pt('stairDoor', 58, 9); pt('farA', 8, 9);
    prop('body', 8, 18, 15, 12);
    for (let k = 0; k < 3; k++) prop('ash', 4 + 8 * k + 2, 5, 20, 14);
    prop('scratch', 4 + 8 * 3 + 1, 3, 12, 20);
    f.hand7 = prop('hand7', 54, 7, 12, 28, { hidden: true });
  }

  // ---------------- B3 실험동 ----------------
  function buildB3(f) {
    B = f; fillArea(f); const GR = W.GR;
    carve(1, 16, 5, 5, GR.conc); carve(6, 18, 1, 1, GR.conc);   // 내려온 계단실
    carve(7, 17, 56, 3);                                        // 복도
    carve(14, 4, 26, 12);                                       // 실험실
    carve(3, 5, 8, 8); carve(6, 13, 2, 4);                      // 검사 기록실
    carve(43, 4, 11, 8); carve(47, 12, 1, 5);                   // 통제실
    carve(56, 5, 6, 6); carve(58, 11, 1, 6);                    // 안전실
    carve(12, 21, 12, 7, GR.conc); carve(18, 20, 1, 1, GR.conc); // 창고 (둥지)
    carve(30, 21, 8, 6); carve(33, 20, 1, 1);                   // 정비실
    carve(42, 21, 10, 6); carve(46, 20, 1, 1);                  // 표본실
    carve(64, 16, 5, 5, GR.conc);                               // 올라가는 계단실
    walls();
    glass(14, 16, 26, 1); door(26, 16, 'red', { deco: true });
    door(47, 12, 'white'); door(63, 18, 'blue');
    put(2, 18, 60); pt('down', 2, 18); put(67, 18, 60); pt('up', 67, 18);
    for (let j = 8; j <= 10; j++) for (let i = 25; i <= 27; i++) put(i, j, 61);
    f.cage = prop('bigCage0', 26, 10, 36, 56);
    // 검사 기록실
    term(4, 5, 'obs'); term(7, 5, 'extract'); term(10, 7, 'shadow'); vent(3, 12, 53, 10);
    // 통제실
    for (let i = 43; i <= 53; i++) if (i !== 48) put(i, 4, 64); term(48, 4, 'unlock'); put(52, 10, 59); pt('desk', 52, 10);
    // 안전실
    put(61, 5, 66); put(61, 10, 66);
    // 창고
    put(13, 22, 62); put(13, 24, 62); put(23, 21, 58); put(22, 27, 65); search(22, 27, { battery: 1, part: 1 }); item(20, 23, 'wire'); item(16, 26, 'tape');
    // 정비실
    put(31, 22, 56); put(37, 21, 66); item(35, 24, 'mag'); item(32, 25, 'battery'); search(36, 25, { wire: 1, part: 1 }, 'E 공구함을 뒤진다');
    // 표본실
    for (let i = 42; i <= 51; i++) if (i % 3) put(i, 21, 58); term(50, 25, 'specimen'); item(44, 24, 'sedative'); item(48, 23, 'chem'); put(42, 26, 66);
    // 복도 사물함 · 카트
    put(7, 19, 66); put(40, 19, 62); put(62, 17, 66);
    for (const x of [10, 18, 26, 34, 42, 50, 58]) lamp(x, 18);
    lamp(20, 7); lamp(32, 7); lamp(20, 13); lamp(32, 13); lamp(6, 8); lamp(47, 7); lamp(51, 7); lamp(58, 7); lamp(33, 23); lamp(46, 23); lamp(3, 18); lamp(66, 18);
    for (const [x, y] of [[14, 17], [30, 17], [46, 17], [62, 18], [31, 21], [9, 11], [58, 14], [3, 17]]) elamp(x, y);
    cam(22, 17, Math.PI / 2, 1.2); cam(40, 17, Math.PI / 2, 1.0); cam(44, 11, -Math.PI / 4, 0.7, 5); cam(62, 17, Math.PI, 0.6);
    guardDef('cleaner', [[10, 18], [60, 18]], { id: 'g1' });
    guardDef('cleaner', [[47, 16]], { baseA: Math.PI / 2, sweep: 1.5, id: 'g2' });
    guardDef('res', [[45, 6]], { baseA: -Math.PI / 2, sweep: 0.6, range: 4.5, fov: 0.7, id: 'r1' });
    guardDef('res', [[50, 7]], { baseA: -Math.PI / 2, sweep: 0.9, range: 4.5, fov: 0.7, id: 'r2' });
    guardDef('res', [[52, 6]], { baseA: Math.PI, sweep: 0.8, range: 4.5, fov: 0.7, id: 'r3' });
    guardDef('res', [[20, 10]], { baseA: 0, sweep: 1.2, range: 4.5, fov: 0.7, id: 'r4' });
    guardDef('res', [[32, 9]], { baseA: Math.PI, sweep: 1.2, range: 4.5, fov: 0.7, id: 'r5' });
    f.start = f.T(4, 18); f.stairsIn = f.T(66, 19); f.safe = f.T(58, 8); f.nest = f.T(14, 26);
    pt('window', 26, 18); pt('records', 6, 9); pt('control', 48, 6);
  }

  // ---------------- B2 관측 · 기록동 ----------------
  function buildB2(f) {
    B = f; fillArea(f); const GR = W.GR;
    carve(1, 18, 5, 5, GR.conc); carve(6, 20, 1, 1, GR.conc);
    carve(7, 19, 56, 3);                                     // 복도
    carve(6, 4, 14, 11); carve(12, 15, 2, 4);                // 관측실
    carve(23, 3, 18, 13); carve(31, 16, 2, 3);               // 기록 보관소
    carve(43, 4, 10, 9); carve(41, 8, 2, 1);                 // 정리과
    carve(46, 23, 8, 6); carve(49, 22, 1, 1);                // 의무관 사무실
    carve(10, 23, 12, 7, GR.conc); carve(15, 22, 1, 1, GR.conc); // 창고 (둥지)
    carve(26, 23, 8, 6); carve(29, 22, 1, 1);                // 정비실
    carve(65, 18, 5, 5, GR.conc); carve(63, 20, 1, 1, GR.conc);
    walls();
    door(64, 20, 'red'); put(68, 20, 60); pt('up', 68, 20); put(2, 20, 60); pt('down', 2, 20);
    for (let i = 7; i <= 18; i++) put(i, 4, 64);
    for (const y of [5, 8, 11]) for (let i = 25; i <= 38; i++) if (i !== 31 && i !== 32) put(i, y, 58);
    // 정리과
    for (let i = 44; i <= 51; i++) put(i, 12, 67); put(52, 5, 58); put(52, 6, 58); put(47, 6, 59);
    prop('bigmap', 45, 4, 22, 28); prop('whiteboard', 50, 4, 20, 28);
    // 의무관 사무실
    put(50, 24, 59); f.always.push({ x: f.wx(50), y: f.wy(24), r: 3.2 * TS, col: [255, 225, 160], k: 0.85 });
    // 창고 · 정비실
    put(11, 24, 62); put(11, 26, 62); put(21, 23, 58); put(20, 29, 65); search(20, 29, { battery: 1, mag: 1 }); item(18, 25, 'part'); item(14, 24, 'wire');
    put(27, 24, 56); put(33, 23, 66); item(31, 27, 'battery'); item(28, 27, 'tape'); search(32, 27, { part: 1, chem: 1 }, 'E 공구함을 뒤진다');
    put(7, 21, 66); put(44, 21, 62); put(62, 19, 66); put(24, 14, 66); put(19, 14, 62);
    item(36, 14, 'sedative'); item(8, 13, 'battery');
    for (const x of [10, 18, 26, 34, 42, 50, 58]) lamp(x, 20);
    lamp(9, 9); lamp(16, 9); lamp(28, 7); lamp(36, 7); lamp(28, 13); lamp(36, 13); lamp(47, 8); lamp(45, 5); lamp(51, 6); lamp(48, 11); lamp(29, 25); lamp(3, 20); lamp(67, 20);
    for (const [x, y] of [[14, 19], [38, 19], [56, 19], [24, 4], [9, 13], [29, 23]]) elamp(x, y);
    cam(30, 19, Math.PI / 2, 1.1); cam(40, 15, -Math.PI * 0.75, 0.6); cam(54, 19, Math.PI / 2, 1.0); cam(7, 14, -Math.PI / 4, 0.6, 5);
    guardDef('cleaner', [[10, 20], [60, 20]], { id: 'g1' });
    guardDef('cleaner', [[24, 14], [39, 14], [39, 4], [24, 4]], { id: 'g2' });
    f.start = f.T(3, 20); f.safe = f.T(49, 20); f.nest = f.T(12, 28);
    pt('obs', 12, 10); pt('office', 49, 25); pt('east', 58, 20); pt('west', 12, 17); pt('arch', 31, 14); pt('clean', 47, 8);
    f.screens = [[8, 5, 'clip1'], [11, 5, 'clip2'], [14, 5, 'clip3'], [17, 5, 'clipHan']];
    f.shelves = [[26, 6, 'roster'], [35, 6, 'mine94'], [26, 9, 'kidrec'], [35, 9, 'sealed'], [26, 12, 'watch'], [35, 12, 'complaint'], [29, 14, 'letters'], [37, 14, 'death']];
    f.cleanItems = [[45, 5, 'cMap'], [47, 7, 'cPress'], [52, 7, 'cPaid'], [44, 9, 'cUnpaid'], [50, 9, 'cReporters'], [50, 5, 'cBoard'], [47, 11, 'cUrns']];
  }

  // ---------------- B1 청소부 격납고 ----------------
  function buildB1(f) {
    B = f; fillArea(f); const GR = W.GR;
    carve(1, 18, 5, 5, GR.conc); carve(6, 20, 1, 1, GR.conc);
    carve(7, 6, 50, 28, GR.conc);                            // 격납고
    carve(58, 8, 6, 6); carve(57, 11, 1, 1);                 // 승강기 통제실
    carve(58, 22, 9, 8, GR.conc); carve(57, 24, 1, 4, GR.conc); // 화물 승강기 앞
    walls();
    door(57, 11, 'black'); put(2, 20, 60); pt('down', 2, 20);
    put(64, 26, 60); pt('lift', 64, 26);
    // 기둥 · 장갑차 · 상자 · 사물함
    for (const [x, y] of [[16, 12], [16, 26], [30, 12], [30, 26], [44, 12], [44, 26]]) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) put(x + i, y + j, 51);
    for (const [x, y] of [[20, 18], [36, 8], [40, 29]]) { for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) put(x + i, y + j, 61); prop('car2', x + 2, y + 1, 38, 38); }
    for (const [x, y] of [[10, 30], [11, 30], [10, 29], [25, 8], [26, 8], [50, 18], [50, 19], [51, 18], [34, 20], [24, 31], [52, 31]]) put(x, y, 65);
    for (const x of [8, 9, 12, 13, 48, 49, 54, 55]) put(x, 6, 66);
    search(25, 8, { battery: 2 }); search(50, 18, { mag: 1, part: 1 }); search(24, 31, { sedative: 1, tape: 1 }); search(52, 31, { battery: 1, wire: 1 });
    put(14, 10, 59); prop('radio', 14, 10, 7, 16); f.always.push({ x: f.wx(14), y: f.wy(10), r: 2.2 * TS, col: [200, 230, 160], k: 0.6 });
    put(61, 9, 64); put(62, 9, 64); term(60, 9, 'lift');
    vent(53, 32, 62, 12);
    f.start = f.T(3, 20); f.nest = f.T(40, 20);
    pt('radio', 14, 11); pt('ctrlDoor', 56, 11); pt('liftArea', 61, 26); pt('ventKid', 53, 31); pt('chief', 62, 25); pt('hanDrop', 59, 24);
    for (const [x, y] of [[20, 10], [40, 16], [26, 24], [48, 28], [12, 22], [36, 32]]) elamp(x, y); // (작동 안 함: 빛 감옥 붕괴 후 전부 꺼짐)
    f.wander = [[12, 14], [24, 14], [38, 14], [52, 14], [52, 24], [38, 22], [24, 22], [12, 26], [30, 30], [46, 32], [20, 30], [48, 8]];
  }

  // ---------------- 지상 ----------------
  function buildSurf(f) {
    B = f; fillArea(f); const GR = W.GR;
    carve(22, 2, 12, 6, GR.conc);                            // 승강기 복도
    carve(14, 8, 28, 10);                                    // 로비
    carve(26, 18, 4, 1);                                     // 정문
    carve(0, 19, 64, 3, GR.conc); carve(0, 22, 64, 8, GR.asph); carve(0, 30, 64, 3, GR.conc); // 인도 · 차도 · 인도
    walls();
    pt('liftOut', 28, 3); put(28, 2, 60);
    put(18, 10, 59); put(19, 10, 59); put(38, 10, 59); put(16, 15, 70); put(17, 15, 61);
    put(10, 24, 68); put(11, 24, 61); put(36, 26, 68); put(37, 26, 61); put(50, 23, 68); put(51, 23, 61);
    put(33, 20, 69); put(44, 31, 70); put(45, 31, 61);
    f.start = f.T(28, 4); pt('lobby', 28, 12); pt('street', 28, 21); pt('pole', 33, 21); pt('bench', 44, 30);
  }


  // =====================================================================
  // 제5장 — 남쪽으로 (고속도로 → 휴게소 → 요금소 → 청하시)
  // 「그것」이 걸어 내려간 길. 사람은 거의 사라졌고, 가끔 관리청 사람들만 지나다닌다.
  // =====================================================================
  function srng(seed) { let v = seed >>> 0; return () => ((v = (v * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function woods(x0, y0, w, h, dens, seed) { const R = srng(seed); for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const r = R(); if (r < dens) put(x, y, 1); else if (r < dens + 0.07) put(x, y, 3); } }
  function car(x, y) { put(x, y, 68); put(x + 1, y, 61); }
  function box(x, y, w, h, gaps) { // 건물: 둘레는 콘크리트 벽, 안은 타일 (gaps: 문 자리)
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const edge = i === x || j === y || i === x + w - 1 || j === y + h - 1; W.setG(GX(i), GY(j), W.GR.tile); clearTile(GX(i), GY(j)); if (edge && !(gaps || []).some((g) => g[0] === i && g[1] === j)) put(i, j, 51); }
  }
  function buildH1(f) {
    B = f; fillArea(f); const GR = W.GR;
    carve(0, 0, 150, 26, GR.grass);
    carve(0, 7, 150, 5, GR.asph); carve(0, 12, 150, 1, GR.conc); carve(0, 13, 150, 5, GR.asph); // 하행 · 중앙분리대 · 상행
    walls();
    woods(0, 0, 150, 5, 0.22, 11); woods(0, 20, 150, 6, 0.24, 12);
    for (let x = 0; x < 150; x++) if (x % 24 >= 4) put(x, 12, 61); // 중앙분리대 (군데군데 끊김)
    for (const [x, y] of [[9, 9], [16, 14], [22, 8], [31, 16], [38, 10], [47, 14], [55, 8], [63, 15], [71, 10], [79, 16], [88, 9], [96, 14], [104, 8], [113, 16], [121, 10], [129, 14], [137, 9], [143, 15]]) car(x, y);
    for (let x = 44; x < 146; x += 3) prop('ash', x, 10 + ((x * 7) % 3), 20, 14); // 하행선을 따라 남쪽으로 이어진 검은 재
    f.start = f.T(3, 15); pt('radioCar', 22, 9); pt('ash', 48, 10); pt('van', 74, 12); pt('sign', 146, 11);
    f.always.push({ x: f.wx(146), y: f.wy(9), r: 3 * TS, col: [230, 220, 170], k: 0.6 });
    guardDef('cleaner', [[140, 10], [110, 10], [80, 10], [50, 10], [80, 10], [110, 10]], { id: 'h1a', range: 6 });
    guardDef('cleaner', [[142, 15], [112, 15], [82, 15], [112, 15]], { id: 'h1b', range: 6 });
    f.vans = [{ y: f.wy(9), x0: f.wx(-8), x1: f.wx(158), spd: 95, gap: 45 }];
    f.cfg = { t: 250, power: 'none', dark: 0.62, amb: 0.3 };
  }
  function buildH2(f) {
    B = f; fillArea(f); const GR = W.GR;
    carve(0, 0, 80, 44, GR.grass);
    carve(4, 17, 72, 12, GR.asph); carve(0, 30, 80, 5, GR.asph); carve(30, 28, 20, 2, GR.asph); // 주차장 · 본선 · 진입로
    walls();
    box(18, 3, 44, 14, [[39, 16], [40, 16], [18, 9]]);                // 휴게소 건물
    for (let j = 4; j < 16; j++) put(44, j, 51); put(44, 9, 0); put(44, 10, 0); // 안쪽 벽: 푸드코트 | 편의점
    box(64, 5, 8, 8, [[64, 9]]);                                      // 화장실
    woods(0, 0, 80, 3, 0.3, 21); woods(0, 36, 80, 8, 0.3, 22); woods(0, 3, 16, 14, 0.18, 23); woods(73, 14, 7, 16, 0.2, 24);
    for (const [x, y] of [[22, 6], [26, 6], [30, 6], [34, 6], [22, 11], [26, 11], [30, 11], [34, 11]]) put(x, y, 59); // 푸드코트 탁자
    for (const x of [48, 52, 56]) for (let j = 6; j < 13; j++) put(x, j, 58); // 편의점 진열대
    put(60, 5, 66); put(60, 14, 66); put(67, 7, 66); put(69, 7, 66); put(20, 14, 66);
    for (const [x, y] of [[8, 19], [14, 19], [20, 19], [26, 19], [52, 19], [58, 19], [64, 19], [70, 19], [8, 25], [20, 25], [32, 25], [46, 25], [58, 25], [70, 25], [12, 31], [40, 33], [62, 31]]) car(x, y);
    // 관리청 임시 지휘소 (주차장 동쪽 끝)
    for (const [x, y] of [[66, 22], [67, 22], [68, 22], [66, 23]]) put(x, y, 65); put(69, 23, 59); prop('radio', 69, 23, 7, 16); prop('car2', 62, 26, 38, 38); for (let i = 0; i < 4; i++) put(60 + i, 26, 61);
    term(69, 22, 'spread'); term(40, 6, 'restInfo');
    search(50, 7, { battery: 1 }, 'E 진열대를 뒤진다'); search(54, 11, { sedative: 1 }, 'E 진열대를 뒤진다'); search(58, 8, { battery: 1, tape: 1 }, 'E 진열대를 뒤진다'); search(24, 14, { sedative: 1 }, 'E 주방을 뒤진다'); search(66, 23, { flash: 1 }, 'E 관리청 상자를 연다');
    for (const [x, y] of [[10, 22], [24, 22], [38, 22], [52, 22], [66, 20], [30, 9], [52, 9], [40, 14], [68, 9]]) lamp(x, y);
    for (const [x, y] of [[40, 15], [68, 8], [66, 24]]) elamp(x, y);
    guardDef('cleaner', [[10, 21], [36, 21], [60, 21], [36, 27]], { id: 'h2a' });
    guardDef('cleaner', [[66, 25]], { baseA: Math.PI, sweep: 1.3, id: 'h2b' });
    f.start = f.T(2, 32); f.safe = f.T(67, 24); f.nest = f.T(8, 40); pt('court', 30, 9); pt('tent', 68, 24); pt('exit', 78, 32);
    f.wander = [[10, 20], [30, 20], [50, 20], [70, 22], [20, 26], [44, 26], [60, 32], [30, 9], [52, 10]];
    f.cfg = { t: 330, power: 'on', dark: 0.9, amb: 0.03 };
  }
  function buildH3(f) {
    B = f; fillArea(f); const GR = W.GR;
    carve(0, 0, 72, 30, GR.grass); carve(0, 7, 72, 16, GR.asph); carve(0, 24, 72, 2, GR.dirt); // 도로 · 남쪽 배수로
    walls();
    woods(0, 0, 72, 5, 0.28, 31); woods(0, 27, 72, 3, 0.3, 32);
    for (let j = 7; j < 23; j += 4) { for (let i = 0; i < 3; i++) put(38 + i, j, 51); put(39, j + 1, 52); } // 요금소 부스 섬 (사이로 차로)
    for (let j = 7; j < 23; j++) if (j % 4 === 2) put(30, j, 65); // 바리케이드 (칸마다 하나)
    for (const [x, y] of [[24, 9], [24, 19]]) { prop('car2', x + 2, y + 1, 38, 38); for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) put(x + i, y + j, 61); }
    for (const [x, y] of [[8, 10], [12, 17], [16, 13], [50, 11], [56, 18], [62, 9]]) car(x, y);
    put(20, 6, 65); put(21, 6, 65); put(34, 23, 65); search(20, 6, { battery: 1 }, 'E 보급 상자를 뒤진다'); search(34, 23, { sedative: 1 }, 'E 보급 상자를 뒤진다');
    term(41, 8, 'toll');
    vent(6, 24, 64, 24);                                              // 도로 밑 배수관
    for (const [x, y] of [[28, 8], [28, 21], [34, 14], [44, 10], [44, 19]]) lamp(x, y);
    cam(37, 10, Math.PI, 0.9, 7); cam(37, 19, Math.PI, 0.9, 7);
    guardDef('cleaner', [[27, 12], [27, 17]], { id: 'h3a' });
    guardDef('cleaner', [[33, 8], [33, 21]], { id: 'h3b' });
    guardDef('cleaner', [[18, 15]], { baseA: Math.PI, sweep: 1.5, id: 'h3c' });
    f.start = f.T(2, 15); f.safe = f.T(20, 7); pt('booth', 41, 9); pt('exit', 70, 15);
    f.cfg = { t: 350, power: 'on', hold: true, dark: 0.88, amb: 0.04 };
  }
  // 위에서 본 건물: 칸은 막고(보이지 않는 벽), 옥상 · 정면 창문 그림을 얹음
  function building(x, y, w, h, seed) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { clearTile(GX(i), GY(j)); put(i, j, 61); }
    const RS = G.RS, key = 'roof' + seed;
    if (!pic[key]) pic[key] = mk(w * RS, h * RS, (c, r) => {
      const R = srng(seed * 97), W2 = w * RS, H2 = h * RS, face = RS * 1.5;
      r(0, 0, W2, H2 - face, '#44474c'); r(0, 0, W2, 3, '#6a6e74'); r(0, 0, 3, H2 - face, '#5c6066'); r(W2 - 3, 0, 3, H2 - face, '#2e3034'); // 옥상 · 난간
      for (let yy = 8; yy < H2 - face - 4; yy += 12) r(4, yy, W2 - 8, 1, 'rgba(0,0,0,0.18)');
      for (let k = 0; k < 900; k++) r(R() * W2 | 0, R() * (H2 - face) | 0, 2, 1, R() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)');
      for (let k = 0; k < 3 + (seed % 3); k++) { const ax = 10 + R() * (W2 - 50) | 0, ay = 10 + R() * (H2 - face - 40) | 0; r(ax + 2, ay + 18, 26, 4, 'rgba(0,0,0,0.35)'); r(ax, ay, 26, 18, '#8a8e92'); r(ax, ay, 26, 2, '#a8acb0'); for (let q = 0; q < 4; q++) r(ax + 3 + q * 6, ay + 5, 3, 9, '#5a5e62'); } // 실외기
      { const tx = W2 - 60 - R() * 40 | 0, ty = 14; r(tx + 3, ty + 30, 34, 5, 'rgba(0,0,0,0.35)'); r(tx, ty, 34, 30, '#4a6a8a'); r(tx, ty, 34, 3, '#6a8aaa'); } // 물탱크
      r(0, H2 - face, W2, face, '#6a6660'); r(0, H2 - face, W2, 3, '#8a867e'); // 정면
      for (let wx = 10; wx < W2 - 20; wx += 22) { const lit = R() < 0.12; r(wx, H2 - face + 8, 14, 14, lit ? '#c8b070' : '#1e2228'); r(wx, H2 - face + 8, 14, 2, lit ? '#e0d090' : '#3a4048'); }
      { const dx = W2 / 2 - 12 | 0; r(dx, H2 - face + 4, 24, face - 4, '#2a2624'); r(dx + 2, H2 - face + 6, 20, face - 8, '#3e4a52'); r(dx + 11, H2 - face + 6, 2, face - 8, '#22282c'); } // 현관 유리문
      r(0, H2 - 4, W2, 4, 'rgba(0,0,0,0.4)');
    });
    prop(key, x, y + h - 1, RS / 2, h * RS - RS / 2);
  }
  function buildH4(f) {
    B = f; fillArea(f); const GR = W.GR;
    carve(0, 0, 64, 40, GR.conc);
    carve(0, 16, 64, 6, GR.asph); carve(28, 0, 6, 40, GR.asph);        // 큰길 두 개가 만나는 사거리
    walls();
    for (const [x, y, w, h, seed] of [[2, 2, 22, 11, 1], [38, 2, 24, 11, 2], [2, 26, 22, 12, 3], [38, 26, 24, 12, 4]]) building(x, y, w, h, seed);
    for (const [x, y] of [[4, 17], [12, 20], [40, 18], [52, 20], [29, 6], [31, 30], [58, 17]]) car(x, y);
    for (const [x, y] of [[26, 14], [36, 23], [26, 24]]) put(x, y, 69);
    put(44, 24, 70); put(45, 24, 61); put(20, 24, 70); put(21, 24, 61);
    f.start = f.T(31, 38); pt('cross', 31, 19); pt('shop', 50, 11); pt('apt', 13, 38); pt('bench', 44, 25); pt('pole', 36, 23);
    f.cfg = { t: 120, power: 'none', dark: 0.22, amb: 0.55 };
  }

  // =====================================================================
  // 시작 · 층 이동 · 체크포인트
  // =====================================================================
  const facKey = () => 'shadow-remembers-fac' + (G.game.slot || 0); // 페이지를 새로 연 직후(begin 전)에도 찾을 수 있게
  function freshState() { return { floor: 'B4', flags: {}, sec: 0, shadow: 0.30, inv: {}, cards: {}, kid: false, kidLeft: false, lan: 70, sed: 80, busy: false }; }
  FAC.autosave = function (force) { // 지금 자리 · 손전등 · 진정제까지 저장
    if (!G.game.fac || !S || !F || R || S.busy || dlg.lock) return false;
    const p = game.p, m = game.monster;
    if (!force && (dlg.cur || (m.alive && m.mode === 'chase') || npcs.some((g) => g.role && !g.hidden && g.sus > 0.2) || (!p.hidden && !game.api.freeAt(p.x, p.y)))) return false;
    const at = p.hidden && p.hideFrom ? p.hideFrom : p; S.ck = { floor: F.id, x: at.x, y: at.y }; S.lan = p.lan.fuel; S.sed = p.food; saveCk(); return true;
  };
  FAC.hasCheckpoint = () => { try { return !!localStorage.getItem(facKey()); } catch (e) { return false; } };
  function saveCk() { try { const c = Object.assign({}, S, { busy: false }); localStorage.setItem(facKey(), JSON.stringify(c)); } catch (e) { /* 무시 */ } }
  FAC.clearCk = () => { try { localStorage.removeItem(facKey()); } catch (e) { /* 무시 */ } };

  // opt: { rescue: true } 구조 장면부터 · { resume: true } 체크포인트에서 · { floor: 'B3' } 개발용
  FAC.begin = function (opt) {
    opt = opt || {};
    game = G.game; W = G.world; MN = G.monster; api = game.api;
    pics(); css();
    game.fac = true; game.story.facPending = true; if (game.facMark) game.facMark(); // 격리동에 들어왔다는 것을 본 저장에도 남김 (껐다 켜면 여기로)
    if (opt.rescue) { FAC.rescue = true; S = freshState(); return rescue(); }
    let ck = null; if (opt.resume) { try { ck = JSON.parse(localStorage.getItem(facKey())); } catch (e) { ck = null; } }
    S = ck ? Object.assign(freshState(), ck, { busy: false }) : freshState();
    if (opt.floor) { S.floor = opt.floor; if (opt.floor !== 'B4') { S.cards.white = true; S.flags.gotTorch = true; S.inv = { battery: 2, flash: 1, recorder: 1, sedative: 1 }; } if (['B2', 'B1', 'S'].includes(opt.floor)) { S.cards.blue = true; S.kid = true; S.flags.kidFreed = true; } if (['B1', 'S', 'H1', 'H2', 'H3', 'H4'].includes(opt.floor)) { S.cards.red = true; S.inv.uvlight = 1; S.flags.medic = true; } if (opt.floor[0] === 'H') { S.cards.blue = true; S.kid = true; S.flags.kidFreed = true; S.cards.white = true; S.flags.gotTorch = true; } }
    FAC.rescue = false;
    buildAll(); enterFloor(S.floor, opt.resume ? 'resume' : 'start');
  };
  function freshPlayer(pos) {
    if (!S.winv || !S.winvClean) { S.winv = {}; S.winvClean = 1; } // 격리동에 끌려오면 바깥에서 들고 있던 것은 모두 빼앗김 (예전 저장의 가방도 비움)
    game.p = { x: pos.x, y: pos.y, dir: 0, f: 0, hp: 100, food: S.sed, sanity: 100, sta: 100, lan: { on: !!S.flags.gotTorch, fuel: S.lan }, hidden: false, noise: 0, inv: S.winv, bed: { x: 0, y: 0 }, _fac: true };
  }
  function enterFloor(id, how) {
    F = FL[id]; S.floor = id; setObj(null); dlg.q = []; dlg.done = null; if (dlg.cur) nextLine(); S.cameDown = how === 'down';
    const pos = how === 'down' ? F.stairsIn || F.start : how === 'resume' && S.ck && S.ck.floor === id ? S.ck : F.start; // 이어하기: 마지막으로 저장한 자리
    freshPlayer(pos);
    game.monster = MN.fresh(4); Object.assign(game.monster.stats, { speed: 70, stalk: 46, hear: 180, see: 105, tol: 0.5, smart: 3 }); game.monster.alive = false; MN.crawlers.length = 0;
    game.traces = []; game.flares = []; game.lure = null; game.popups = []; game.danger = 0; game.puffs = [];
    npcs = []; targets = []; cams = []; timerObj = null;
    items = (F.items || []).filter((it) => !S.flags['got_' + F.id + '_' + it.x + '_' + (it.y - 4)]).map((it) => Object.assign({}, it));
    for (const c of F.cams0) cams.push(Object.assign({ sus: 0, off: 0, dead: false, ph: Math.random() * 6 }, c));
    for (const c of (S.extraCams || []).filter((c) => c.floor === F.id)) cams.push(Object.assign({ sus: 0, off: 0, dead: false, ph: Math.random() * 6 }, c));
    spawnGuards();
    if (S.kid && !S.kidAway) { const k = npc('kid', pos.x + 14, pos.y + 6); k.follow = game.p; k.fo = 2.2; }
    genericTargets();
    game.t = 300; P.st = F.id === 'S' ? 'none' : F.id === 'B1' || S.flags.cageBroken ? 'dead' : 'on'; P.t = 0;
    if (F.id === 'S') { game.t = 120; game.p.lan.on = false; }
    P.hold = false; vans = (F.vans || []).map((v) => Object.assign({ x: v.x0, dir: 1, t: -8, sus: 0 }, v));
    if (F.cfg) { game.t = F.cfg.t; P.st = F.cfg.power; P.hold = !!F.cfg.hold; if (F.cfg.dark < 0.5) game.p.lan.on = false; }
    api.start(true); hudFac(true);
    if (how !== 'resume' || true) saveCk();
    api.banner(F.name.split(' ')[0], F.name.split(' ').slice(1).join(' '));
    const fn = { B4: b4, B3: b3, B2: b2, B1: b1, S: surface, H1: h1, H2: h2, H3: h3, H4: h4 }[id];
    const tok = FAC._tok = (FAC._tok || 0) + 1;
    setTimeout(() => { if (FAC._tok === tok && game.fac && F && F.id === id) fn(how); }, 900);
  }
  function goFloor(id, how) {
    if (S.busy) return; S.busy = true; api.fadeOut(); G.audio.play(how === 'lift' ? 'lift' : 'step', 0, 0);
    setTimeout(() => { S.busy = false; S.lan = game.p.lan.fuel; S.sed = game.p.food; enterFloor(id, how); api.fadeIn(); }, 900);
  }
  function spawnGuards() {
    for (const g0 of F.guards0) {
      if (S.flags['gone_' + F.id + g0.id]) continue;
      const r0 = F.T(g0.route[0][0], g0.route[0][1]), n = npc(g0.key, r0.x, r0.y);
      Object.assign(n, { role: g0.key === 'res' ? 'res' : 'guard', gid: g0.id, route: g0.route.map((q) => F.T(q[0], q[1])), ri: 0, wait: 1 + Math.random() * 2, a: g0.baseA || 0, baseA: g0.baseA || 0, sweep: g0.sweep || 0.9, sus: 0, st: 'patrol', range: g0.range || 6.5, fov: g0.fov || 0.62, stun: 0, seed: Math.random() * 6, home: r0 });
    }
  }

  // ---------------- 사람 (NPC) ----------------
  function npc(key, x, y) { const n = { key, x, y, tx: x, ty: y, dir: 0, f: 0, lit: true, hidden: false, follow: null, fo: 0, stuck: 0, small: key === 'kid', a: 0 }; npcs.push(n); return n; }
  const byKey = (k) => npcs.find((n) => n.key === k);
  function goTo(n, pos) { n.follow = null; n.tx = pos.x; n.ty = pos.y; }

  // =====================================================================
  // 상호작용: 아이템 · 문 · 환기구 · 숨을 곳 · 작업대 · 단말기 · 뒤질 곳
  // =====================================================================
  const INAME = { torch: '손전등', battery: '배터리', tape: '테이프', wire: '전선', part: '부품', chem: '화학약품', mag: '마그네슘', sedative: '진정제', flash: '섬광탄', hacker: '문 따개', recorder: '소음 녹음기', uvlight: '자외선 손전등', card_white: '흰 카드', card_blue: '파란 카드', card_red: '붉은 카드', card_black: '검은 카드' };
  const CARDN = { white: '흰', blue: '파란', red: '붉은', black: '검은' };
  function give(id, n) {
    if (id === 'torch') { S.flags.gotTorch = true; game.p.lan.on = true; game.p.lan.fuel = Math.max(game.p.lan.fuel, 70); api.popup('손전등을 얻었다 (F 켜기 · R 배터리 갈기)', '#e8d8a0'); G.audio.play('click'); return; }
    if (id.startsWith('card_')) { S.cards[id.slice(5)] = true; api.popup(INAME[id] + '를 얻었다', '#e8d8a0'); G.audio.play('card'); return; }
    S.inv[id] = (S.inv[id] || 0) + (n || 1); api.popup(`${INAME[id]} +${n || 1}`, '#e8d8a0'); G.audio.play('click');
  }
  function genericTargets() {
    for (const it of items) target({ x: it.x, y: it.y - 4, r: 16, marker: false, prompt: `E ${INAME[it.id]} 줍기`, act: (tg) => { give(it.id, it.n); S.flags['got_' + F.id + '_' + it.x + '_' + (it.y - 4)] = 1; it.done = true; untarget(tg); } });
    for (const s of F.search) if (!S.flags['srch_' + s.x + '_' + s.y]) target({ x: s.x, y: s.y, r: 20, marker: false, prompt: s.label, act: (tg) => { G.audio.play('rummage'); S.flags['srch_' + s.x + '_' + s.y] = 1; untarget(tg); for (const k in s.give) give(k, s.give[k]); } });
    for (const d of F.docs) target({ x: d.x, y: d.y + 6, r: 20, marker: false, prompt: 'E 단말기를 본다', act: () => doc(d.doc) });
    for (const [a, b] of F.vents) for (const [p, q] of [[a, b], [b, a]]) target({ x: p.x, y: p.y, r: 14, marker: false, prompt: 'E 환기구로 기어 들어간다', when: () => !S.noVent, act: () => crawl(q) });
    for (const dd of F.doors) target({ x: (dd.x + 0.5) * TS, y: (dd.y + 0.5) * TS, r: 22, marker: false, door: dd, when: () => { const D = W.data.get(W.idx(dd.x, dd.y)); return D && !D.open && !D.deco; }, promptFn: () => doorPrompt(dd), act: () => useDoor(dd) });
    // 숨을 곳 · 작업대
    for (let Y = F.oy; Y < F.oy + F.h; Y++) for (let X = F.ox; X < F.ox + F.w; X++) {
      const d = W.def(X, Y); if (!d) continue;
      if (d.hide) target({ x: (X + 0.5) * TS, y: (Y + 1) * TS, r: 18, marker: false, hideSpot: { x: X, y: Y, d }, prompt: 'E 숨는다', when: () => !game.p.hidden, act: (tg) => hideIn(tg.hideSpot) });
      if (d.id === 'fbench') target({ x: (X + 0.5) * TS, y: (Y + 1) * TS, r: 20, marker: false, prompt: 'E 정비 작업대', act: craftPanel });
    }
  }
  function doorPrompt(dd) {
    const D = W.data.get(W.idx(dd.x, dd.y)) || {};
    if (D.card === 'cell') return 'E 문을 연다';
    if (S.cards[D.card]) return `E ${CARDN[D.card]} 카드를 댄다`;
    if (S.inv.hacker) return 'E 문 따개를 쓴다 (소리가 난다)';
    return `E 문 (${CARDN[D.card] || ''} 카드 필요)`;
  }
  function openDoor(X, Y, silent) { const D = W.data.get(W.idx(X, Y)); if (!D || D.open) return; D.open = true; W.dirty = true; if (!silent) G.audio.play('door', Math.hypot((X + 0.5) * TS - game.p.x, (Y + 0.5) * TS - game.p.y), 0); }
  function useDoor(dd) {
    const D = W.data.get(W.idx(dd.x, dd.y)) || {};
    if (D.card === 'cell') { G.audio.play('lock'); api.popup(D.cell === 'M-07' ? '「격리 해제는 B3 통제실에서만.」' : '잠겨 있다.', '#c8a890'); return; }
    if (S.cards[D.card]) { G.audio.play('card'); D.lit = true; setTimeout(() => openDoor(dd.x, dd.y), 300); return; }
    if (S.inv.hacker) { S.inv.hacker--; G.audio.play('static'); noiseAt(game.p.x, game.p.y, 8); setTimeout(() => openDoor(dd.x, dd.y), 900); api.popup('문 따개가 지직거린다…', '#c8a890'); return; }
    G.audio.play('lock'); api.popup(`${CARDN[D.card]} 카드가 필요하다.`, '#c8a890');
  }
  function crawl(to) {
    if (S.busy) return; S.busy = true; G.audio.play('vent'); api.fadeOut();
    setTimeout(() => {
      const p = game.p; p.x = to.x; p.y = to.y + 4; p.hidden = false;
      const k = byKey('kid'); if (k && k.follow) { k.x = p.x + 10; k.y = p.y + 4; k.path = null; }
      S.busy = false; api.fadeIn();
      if (!S.flags.ventSaid) { S.flags.ventSaid = 1; say([['me', '…좁다. 그것은 여기까지 못 들어온다. 청소부들도 환기구 안은 안 본다.']], null, true); }
    }, 800);
  }
  function hideIn(h) {
    const p = game.p, key = h.x + ',' + h.y, m = game.monster;
    p.hideFrom = { x: p.x, y: p.y }; p.hidden = true; p.hideKey = key; p.hideKind = 'locker'; p.x = (h.x + 0.5) * TS; p.y = (h.y + 1) * TS - 1;
    G.audio.play('locker'); m.mem.hides[key] = (m.mem.hides[key] || 0) + 1;
  }
  // 소리: 가까운 청소부가 확인하러 옴
  function noiseAt(x, y, tiles) { for (const g of npcs) if (g.role === 'guard' && !g.hidden && g.st !== 'safe' && Math.hypot(g.x - x, g.y - y) < tiles * TS) { g.st = 'inv'; g.inv = { x, y }; g.look = 0; } }

  // ---------------- 정비 작업대 ----------------
  const RECIPES = [
    { id: 'flash', need: { mag: 1, part: 1, tape: 1 }, desc: '던지면 눈부신 빛. 청소부가 잠시 눈이 멀고, 카메라가 멎고, 「그것」이 물러난다. (1 던지기)' },
    { id: 'recorder', need: { part: 1, battery: 1 }, desc: '내려놓으면 발소리를 틀어 청소부와 「그것」을 끌어간다. (2 놓기)' },
    { id: 'hacker', need: { wire: 2, part: 2 }, desc: '카드가 없는 문을 한 번 연다. 지직거리는 소리가 난다.' },
    { id: 'battery', need: { chem: 1, wire: 1 }, desc: '손전등 배터리. (R 갈기)' }
  ];
  function craftPanel() {
    const inv = S.inv, has = (need) => Object.keys(need).every((k) => (inv[k] || 0) >= need[k]);
    const cost = (need) => Object.keys(need).map((k) => `<span class="${(inv[k] || 0) >= need[k] ? '' : 'no'}">${INAME[k]} ${need[k]}</span>`).join(' · ');
    const stock = ['battery', 'wire', 'part', 'tape', 'chem', 'mag', 'sedative', 'flash', 'recorder', 'hacker'].map((k) => `${INAME[k]} ${inv[k] || 0}`).join(' · ');
    const h = `<h2>정비 작업대</h2><div class="sub">${stock}</div>` + RECIPES.map((r, i) => `<div class="recipe"><b>${INAME[r.id]}</b> <span class="cost">${cost(r.need)}</span><div class="sub">${r.desc}</div><button data-r="${i}" ${has(r.need) ? '' : 'disabled'}>만들기</button></div>`).join('');
    api.panel(h, (e) => { const b = e.target.closest('button[data-r]'); if (!b) return; const r = RECIPES[+b.dataset.r]; if (!has(r.need)) return; for (const k in r.need) inv[k] -= r.need[k]; inv[r.id] = (inv[r.id] || 0) + 1; G.audio.play('build'); craftPanel(); });
  }

  // ---------------- 문서 ----------------
  function doc(key) {
    const d = DOCS[key]; if (!d) return;
    if (d.fn) return d.fn();
    S.flags['read_' + key] = 1;
    const extra = d.after ? d.after() : '';
    api.panel(`<h2>${d.title}</h2><div class="note"><div class="tx">${d.text.replace(/\n/g, '<br>')}${extra}</div></div>`, () => {});
    if (d.then) FAC._afterDoc = d.then;
  }
  FAC.panelClosed = () => { const f = FAC._afterDoc; FAC._afterDoc = null; if (f) setTimeout(f, 200); };

  // =====================================================================
  // 문서 · 쪽지 · 영상 (제4장)
  // =====================================================================
  const DOCS = {
    b4map: { title: '격리동 층 안내도', text: 'B4 개체 수용동 — 격리실 M-01 ~ M-07 · 정비실 · 경비실 · 약품실 · 창고 · 안전실\nB3 실험동 — 실험실 · 검사 기록실 · 통제실 · 표본실\nB2 관측 · 기록동 — 관측실 · 기록 보관소 · 정리과\nB1 격납고 — 청소부 대기 · 화물 승강기\n\n※ 소등 시 전 인원 안전실 대피. 소등 중 창고 출입 금지.' },
    power: { title: '격리동 전력 일정표', text: '실험동 전력 전환 주기: 점등 약 2분 30초 → 경고 → 소등 약 1분 15초.\n소등 중 감시 카메라 정지 · 전 인원 안전실 대피.\n비상등(붉은 등)은 소등 중에만 켜짐.\n\n— 메모 (손글씨): 「소등 때 복도에서 뭔가 걷는 소리. 창고 쪽. 보고했는데 ‘기록 오류’래.」', then: () => { S.flags.sched = 1; say([['me', '…정전은 정해진 시간에 온다. 이제 시간을 잴 수 있다.']], null, true); } },
    obs: { title: '관측 일지 — 개체 M-06', text: '보급 투하는 구조 목적이 아님. 생존 시간을 늘려 관측 기간을 확보하기 위한 것.\n개체가 「그것」과 접촉한 뒤 살아남는 조건을 관찰할 것.\n\n관측 38일. 접촉 11회. 생존 11회.\n개체는 자신이 관측되고 있다는 사실을 모름.', after: () => hieut() },
    extract: { title: '기억 추출 실험 기록', text: '수면 중 기억 추출 시도 7회.\n추출된 기록은 기록 장치에 남는 즉시 지워짐.\n개체의 기억은 「그것」과 같은 방식으로 보호되고 있는 것으로 보임.\n\n담당: 서도현 (연구직 전환)\n비고: 7회 모두 담당자 입회. 장비 이상 없음. 원인 불명.', after: () => hieut() },
    shadow: { title: '그림자 측정', text: '조명 변화 후 피검체 그림자 지연: 0.3초.\n정상인 0초.\n지연은 소등 시간이 길수록 커짐.\n\n지연이 0.5초를 넘으면 정밀 해부 절차로 전환.', after: () => hieut() },
    specimen: { title: '표본 목록', text: 'M-01 ~ M-03 : 무월리 주민 회수분. 빛 노출 시 소멸. (재)\nM-04 : 이송 중 소실. 격리실 벽에 긁힌 자국 7개.\nM-05 : 빈 격리실. 소등 중 콧노래 반복 보고. 「기록 오류」.\nM-06 : 무월리 건 생존자 (조사대 막내).\nM-07 : 생존 아동. 어머니 목소리에 대한 기억 잔존.' },
    unlock: { fn: () => unlockM07() },
    lift: { title: '화물 승강기 통제', text: '화물 승강기 — 지상 직통.\n전원: 통제실 수동 투입 필요.\n출입: 검은 카드 (청소부 반장 전용).' },
    // B2 기록 보관소
    roster: { title: '특수조사대 명단 — 무월리 건', text: '대장 한서진 — 귀환 · 사직 · 감시 대상\n의무관 서도현 — 귀환 · 기록 봉인 · 연구직 전환\n측량사 미나 — 소실\n정비사 강 — 소실\n통신 도윤 — 소실\n기록 윤시우 (막내) — 관측 개체 전환 (M-06)' },
    mine94: { title: '1994년 무월 광업소 사고 (관리청 사본)', text: '구조대 보고: 7번 막장 붕락. 매몰자 여섯 명.\n구조 첫날 밤, 매몰자 여섯이 벽 너머에서 차례로 대답함.\n굴착 결과: 아무도 없음.\n\n같은 해 제3지대로 분류. 무월리 관측 시작.', then: () => say([['me', '…30년. 관리청은 30년 전부터 알고 있었다.']], null, true) },
    kidrec: { title: '주민 회수 기록', text: '생존 아동 1명 회수. 개체 번호 M-07.\n어머니의 목소리에 대한 기억이 남아 있음.\n표본 가치 높음. 기억 유지 상태로 관측할 것.', then: () => { if (S.kid) say([['kid', '…저 여기 있어요? 저 종이에?'], ['me', '응. 근데 이제 저기 없어. 여기 있지.']], null, true); } },
    sealed: { title: '봉인된 보고서', text: '조사대 귀환자 두 명의 진술:\n「막내가 스스로 기억을 지움. 의무관이 약을 투여.」\n\n한서진, 생존자 즉시 구조를 요구. 기각.\n같은 날 사직서 제출.' },
    watch: { title: '감시 보고 — 전 조사대장 한서진', text: '봉쇄선 외곽(검문소 반경 2km)에서 반복 목격.\n관측 영상 회선 무단 접속 흔적 3회.\n발견 시 구금.', then: () => { S.flags.watchRead = 1; say([['me', '…대장님이 밖에서 나를 보고 있었다.']], null, true); } },
    complaint: { title: '민원 대응 기록', text: '검문소 앞 가족 농성 17일째. 촛불 약 40개.\n대응: 언론 보도 차단. 가족별 개별 보상 합의 진행.\n외부 발표 유지 — 「지반 침하 · 유독가스 유출. 주민 전원 격리 치료 중.」' },
    letters: { title: '반송된 편지 묶음', text: '격리 치료 중인 줄 알고 가족들이 보낸 편지. 뜯기지도 않았다.\n\n「○○야, 이모가 데리러 갈게. 밥 잘 먹고 있어.」', then: () => { if (S.kid) say([['kid', '…이모 글씨예요.'], ['me', '……'], ['kid', '이모가 나 데리러 온대요.']], null, true); } },
    death: { title: '사망 통지서 사본', text: '수신: 조사대 기록 담당 윤시우 가족\n「훈련 중 사고 사망. 유해 수습 불가.」\n수령인 서명: 어머니.', then: () => say([['me', '…밖에 나가도, 나는 이미 죽은 사람이다.']], null, true) },
    // 영상
    clip1: { fn: () => clip('관측 27일째 · 개체가 「그것」에게 접촉됨 · 생존', ['화면 속 내가 어둠 속에서 쓰러졌다가 일어난다.', '일어난 뒤, 그림자가 한 박자 늦게 따라 일어난다.'], 'clip1') },
    clip2: { fn: () => clip('관측 12일째 · 야간', ['모닥불 앞에 앉은 내가 수첩에 뭔가를 적는다.', '화면 구석에 자막: 「개체, 기록 행동 반복. 기억 회복 징후 없음.」'], 'clip2') },
    clip3: { fn: () => clip('실험동 · 빛 감옥 내부', ['빛 감옥 안. 그것이 웅크리고 있다.', '그런데 그 그림자 안에, 사람 모양이 여럿 겹쳐 있다.'], 'clip3', [['kid', '저 안에 사람들 있어요.']]) },
    clipHan: { fn: () => clip('회수 작전 당일 새벽 · 숲 가장자리', ['헬기가 오기 전. 화면 구석으로 사람 하나가 지나간다.', '낡은 야전 외투. 손에 등불.', '카메라를 한 번 올려다보고, 렌즈 앞에 손바닥을 댄다. 영상이 끊긴다.'], 'clipHan', [['me', '…그 불빛. 그날 숲에 누가 있었어.']]) },
    // 정리과
    cMap: { title: '벽의 큰 지도', text: '무월리 일대에 붉은 원.\n메모: 「다음 판 지도부터 삭제. 도로명 변경. 버스 노선 폐지.」', then: () => cleanRead('cMap') },
    cPress: { title: '보도자료 초안', text: '「무월리 지반 침하 · 유독가스 유출」 초안이 다섯 가지.\n사망자 수만 빈칸이다.\n\n빨간 펜: 「숫자는 가족 합의 끝난 뒤에」', then: () => cleanRead('cPress') },
    cPaid: { title: '서류함 — 보상 합의', text: '가족별 서약서 수십 장.\n금액. 서명. 「무월리에 관한 일체의 발언 금지」.\n서명한 이름 옆마다 작은 체크 표시.', then: () => cleanRead('cPaid') },
    cUnpaid: { title: '서류함 — 미합의', text: '얇다. 세 가족.\n각 장에 도장: 「기억 처리 후 귀가」.\n처리 약품명 칸: 의무관이 마지막 새벽에 내게 주었던, 그 약.\n\n맨 뒤 한 장은 아직 도장이 없다. 「처리 예정」.', then: () => { if (S.kid) sayMore([['sys', '아이가 맨 뒤 한 장을 빼 든다. 이모 이름이다.'], ['kid', '…이모 잊어버려요? 나를?'], ['me', '안 그렇게 할 거야. 우리가 먼저 나가서.']]); cleanRead('cUnpaid'); } },
    cReporters: { title: '기자 명단', text: '취재를 시도한 기자 일곱 명.\n넷 옆에 「기사 철회」. 하나 옆에 「전보 처리」.\n둘 옆은 빈칸.', then: () => cleanRead('cReporters') },
    cBoard: { title: '화이트보드 — 무월리 건 정리 진행률', text: '주민 42/42\n가족 39/42\n언론 5/7\n조사대 4/6\n\n맨 아래, 새로 쓴 글씨:\n「M-06 · M-07 — 격납 실패 시 정리」', then: () => { ach('c4board'); cleanRead('cBoard'); } },
    restInfo: { title: '휴게소 안내소 — 관리청 공지', text: '관리청 임시 통제 안내\n본 휴게소는 가스 누출 대응을 위해 임시 폐쇄합니다.\n차량 · 소지품은 그대로 두고 안내 요원을 따라 대피하십시오.\n\n(안내 요원은 없다. 대피 버스 정류장 표지판만 있다.)' },
    spread: { title: '관리청 현장 지휘소 — 확산 기록', text: '현상 전선 이동 기록 (하행선)\n무월리 → 무월 나들목: 2일\n무월 나들목 → 청하 휴게소: 3일\n이동 속도 시속 약 4km. 사람이 걷는 속도와 같음.\n지나간 구간 인원 소실 약 97%. 차량 · 소지품 그대로.\n\n청하시 도달 예상: 오늘 새벽.\n조치: 청하 요금소 봉쇄. 상행(밖으로 나가는) 차량 전부 회차.\n외부 발표: 「가스 누출 · 광역 대피 완료」\n\n추가: 격리동 탈출 개체 M-06이 같은 경로로 이동 중.', then: () => { ach('c5spread'); h2Obj(); say([['me', '…그것은 나보다 먼저, 같은 길을 걸어 내려갔다.'], ['me', '그리고 관리청은 사람들이 빠져나가지 못하게 길을 막았다.']].concat(S.kid ? [['kid', '이모…']] : []), () => { h2Obj(); saveCk(); }, true); } },
    toll: { title: '요금소 통과 기록', text: '최근 3일\n하행(청하시 방향) 통과 차량: 0대\n상행(청하시 → 밖) 차량: 412대 — 전부 검문소에서 회차 조치\n\n메모: 「외부로 나간 인원 없음. 정리 범위 유지.」', then: () => { S.flags.read_toll = 1; ach('c5toll'); say([['me', '…사백 열두 대. 전부 돌려보냈다. 그것이 오는 쪽으로.']], null, true); } },
    cUrns: { title: '유골함 선반', text: '똑같은 흰 유골함 마흔여덟 개.\n하나만 뚜껑에 이름표가 아직 안 붙어 있다.\n옆 서류에 내 이름.', then: () => cleanRead('cUrns') }
  };
  function hieut() {
    const n = ['obs', 'extract', 'shadow'].filter((k) => S.flags['read_' + k]).length;
    if (n < 3 || S.flags.hieut) return '';
    FAC._afterDoc = () => { S.flags.hieut = 1; ach('c4hieut'); say([['sys', '조사대가 수첩에 서명하던 방식이다. 대장은 「ㅎ」, 의무관은 「ㅅ」.'], ['me', '…ㅎ.']], null, true); };
    return '<br><br><span style="color:#8af0a0">▌ M-07 꺼내. 혼자 나오지 마라.<br>▌ — ㅎ</span>';
  }
  function clip(title, lines, key, more) {
    S.flags['clip_' + key] = 1;
    say([['sys', '「' + title + '」']].concat(lines.map((l) => ['sys', l])).concat(more || []), null, true);
  }
  function cleanRead(k) {
    S.flags['c_' + k] = 1;
    const n = FL.B2.cleanItems.filter((q) => S.flags['c_' + q[2]]).length;
    if (n >= 5 && !S.flags.cleanMono) { S.flags.cleanMono = 1; sayMore([['me', '그것은 사람을 먹고 기억을 가져간다.'], ['me', '여기 사람들은 기억을 지우고, 사람은 돌려보낸다.'], ['me', '…어느 쪽이 더 무서운지 모르겠다.']]); }
  }
  const ach = (id) => game.ach && game.ach(id);

  // =====================================================================
  // 1. 구조 — 붉은 연막 (지금의 숲에서)
  // =====================================================================
  let R = null; // 구조 장면 상태
  function rescue() {
    const p = game.p; game.t = 396; game.monster.alive = false; MN.crawlers.length = 0;
    npcs = []; targets = []; props = []; cams = []; F = null; P.st = 'none';
    hudFac(false); api.start(true);
    R = { t: 0, step: 0, start: null };
    setTimeout(() => say([
      ['hq', '상황실에서 생존자에게. 무월리 건 생존자, 응답 바람.'],
      ['hq', '구조 헬기 출발. 오두막 남쪽 공터에서 붉은 연막으로 위치를 알려라.'],
      ['me', '…구조. 그 단어를 관리청 무전에서 처음 들었다.'],
      (game.p.inv.smoke > 0 ? ['me', '상자에서 찾아 두었던 붉은 연막탄. 아무 때나 피울 수 없어서 아껴 둔 것이다.'] : ['me', '연막탄이 없다… 오두막 상자 맨 밑을 뒤지자, 한 번도 안 쓴 붉은 연막탄이 하나 나왔다.', () => { game.p.inv.smoke = 1; }])
    ], () => {
      setObj('구조', [{ t: '오두막 남쪽 공터에서 붉은 연막탄을 피운다 (E · 또는 가방에서)' }]);
      const h = W.home, spot = { x: (h.x + 0.5) * TS, y: (h.y + 7.5) * TS };
      R.tg = target({ x: spot.x, y: spot.y, r: 22, prompt: 'E 붉은 연막탄을 피운다', act: (tg) => { untarget(tg); smoke(spot); } });
    }), 1200);
  }
  // 가방에서 연막탄을 쓸 때: 구조를 기다리는 지금만 (공터 근처면 그 자리에서)
  FAC.useSmoke = function () { if (!R || R.step || !R.tg) return false; const p = game.p; if (Math.hypot(p.x - R.tg.x, p.y - R.tg.y) > 8 * TS) { api.popup('오두막 남쪽 공터로 가서 피워야 헬기가 본다', '#c8a890'); return false; } untarget(R.tg); smoke({ x: p.x, y: p.y + 4 }); return true; };
  function smoke(spot) {
    if (game.p.inv.smoke > 0) game.p.inv.smoke--;
    game.flares.push({ x: spot.x, y: spot.y, t: 9999 }); G.audio.play('flare'); ach('c4rescue');
    setObj('구조', [{ t: '붉은 연막을 피웠다', done: true }, { t: '헬기를 기다린다' }]);
    R.spot = spot; R.step = 1; R.t = 0; R.heli = { x: spot.x + 420, y: spot.y - 300 };
  }
  function rescueTick(dt) {
    if (!R || !R.step) return;
    R.t += dt; const sp = R.spot, p = game.p;
    if (R.heli) { R.heliS = (R.heliS || 0) - dt; if (R.heliS <= 0) { R.heliS = 1.4; G.audio.play('heli', Math.hypot(R.heli.x - p.x, R.heli.y - p.y) * 0.5, G.clamp((R.heli.x - p.x) / 200, -1, 1)); } const k = Math.min(1, dt * 0.5); R.heli.x += (sp.x + 20 - R.heli.x) * k; R.heli.y += (sp.y - 60 - R.heli.y) * k; }
    if (R.step === 1 && R.t > 7) {
      R.step = 2; R.t = 0; game.shake = 2;
      for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.4, c = npc('cleaner', sp.x + Math.cos(a) * 70, sp.y + Math.sin(a) * 50); c.look = p; goTo(c, { x: sp.x + Math.cos(a) * 36, y: sp.y + Math.sin(a) * 26 }); }
      say([['sys', '밧줄을 타고 사람들이 내려온다. 회색 방호복, 방독면, 어깨에 관리청 표식.'], ['sys', '반원으로 나를 둘러싸며 총을 겨눈다.'], ['cleaner', '개체 확인. M-06. 움직이지 마라.'], ['me', '…구조대는 총을 이렇게 들지 않는다.']], () => { R.step = 3; R.t = 0; R.start = { x: p.x, y: p.y }; setObj('구조', [{ t: '…' }]); });
    }
    if (R.step === 3 && (R.t > 6 || Math.hypot(p.x - R.start.x, p.y - R.start.y) > 50)) {
      R.step = 4; R.t = 0; G.audio.play('shot', 40, 0); game.flash = 0.8; game.shake = 3; dlg.lock = true;
      R.blink = { x: sp.x + 13 * TS, y: sp.y - 5 * TS, t: 0 };
      setTimeout(() => say([['sys', '목덜미가 따끔하다. 화면이 기운다.'], ['sys', '흐려지는 시야 속에서 청소부들이 빛 감옥에 사슬을 걸어 헬기로 끌어올린다.'], ['chief', '표본 상태 양호. 실어.'], ['sys', '정신을 잃기 직전, 멀리 숲 가장자리에서 작은 불빛 하나가 깜빡인다. 세 번 짧게, 한 번 길게.'], ['sys', '조사대가 쓰던 신호다.']], () => {
        api.fadeOut();
        setTimeout(() => api.showStory({ ch: '관리청 문서', lines: ['「무월리 건 — 생존자 1명 회수.」', '「분류 변경: 생존자 → 관측 개체. 개체 번호 M-06.」', '「보급 투하 48회. 관측 기간 종료.」', '「특이 사항: 피검체의 그림자가 조명 변화보다 0.3초 늦게 움직임.」', '「정밀 검사를 위해 격리동 B4로 이송.」'] }, () => {
          api.showStory({ ch: '제4장', title: '격리동', lines: ['살아남은 것은, 살아남은 이유가 있다.'] }, () => { FAC.rescue = false; R = null; setObj(null); buildAll(); enterFloor('B4', 'start'); });
        }), 1500);
      }), 900);
    }
    if (R.blink) R.blink.t += dt;
  }

  // =====================================================================
  // 3. B4 개체 수용동
  // =====================================================================
  function b4Obj() {
    setObj('B4 — 개체 수용동', [
      { t: '격리실을 빠져나간다', doneFn: () => !!S.flags.b4out },
      { t: '정비실에서 손전등을 찾는다 (복도 서쪽 끝 아래)', doneFn: () => !!S.flags.gotTorch },
      { t: '경비실에서 흰 카드를 얻는다', doneFn: () => !!S.cards.white },
      { t: '동쪽 끝 계단 문을 연다', doneFn: () => !!S.flags.b4up },
      { t: 'B4로 돌아와 M-07을 데려온다', hide: () => S.flags.kidFreed && !S.kid, doneFn: () => S.kid }
    ]);
  }
  function b4(how) {
    const cells = (k) => F.T(4 + 8 * (k - 1) + 2, 7);
    // 격리실 들여다보기
    const look = {
      1: [['sys', '안이 검은 재로 덮여 있다. 문패 아래 메모: 「무월리 주민 회수분. 빛 노출 시 소멸.」']],
      2: [['sys', '여기도 재. 침대 위에 사람 모양으로 쌓인 재.']],
      3: [['sys', '재. 그리고 벽에 작은 손바닥 자국 하나.'], ['me', '…무월리 사람들이다.']],
      4: [['sys', '비어 있다. 벽에 손톱으로 긁은 선 일곱 개.']],
      5: [['sys', '창에 입김 자국. 안에서 콧노래가 들린다.'], ['me', '…미나가 측량할 때 흥얼거리던 노래.'], ['sys', '손전등을 비추자 뚝 멈춘다. 아무도 없다.']],
      7: [['sys', '문이 닫혀 있다. 창 안쪽에 작은 손자국. 안은 너무 어두워 보이지 않는다.']]
    };
    for (const k of [1, 2, 3, 4, 5, 7]) target({ x: F.pts['cellv' + k].x, y: F.pts['cellv' + k].y, r: 18, marker: false, prompt: 'E 들여다본다', when: () => !(k === 7 && S.kid), act: () => { if (k === 5) G.audio.play('whisper', 30, 0); say(look[k], null, true); S.flags['look' + k] = 1; if ([1, 2, 3, 4, 5].every((q) => S.flags['look' + q])) ach('c4cells'); } });
    target({ x: F.pts.maint.x, y: F.pts.maint.y, r: 40, marker: false, reach: (tg) => { untarget(tg); if (S.flags.maintSaid) return; S.flags.maintSaid = 1; say([['sys', '정비실. 작업대, 전선, 테이프.'], ['sys', '연구원 하나가 환기구 앞에 쓰러져 있다. 목 뒤에 검은 재. 카드 줄만 끊겨 있다.'], ['me', '여기서 뭔가 만들 수 있겠다. 환기구는… 어디로 이어지지.']], null, true); } });
    target({ x: F.pts.stairDoor.x, y: F.pts.stairDoor.y, r: 30, marker: false, reach: () => { if (!S.cards.white || S.flags.seven) return; S.flags.seven = 1; seven(); } });
    target({ x: F.pts.up.x, y: F.pts.up.y, r: 18, prompt: 'E 계단을 오른다 (B3)', when: () => W.data.get(W.idx(F.ox + 60, F.oy + 9)).open && !(S.flags.kidFreed && !S.kid && !S.kidLeft), act: () => { S.flags.b4up = 1; goFloor('B3', 'start'); } });
    target({ x: F.pts.up.x, y: F.pts.up.y, r: 18, marker: false, prompt: 'E 계단을 오른다 (B3)', when: () => S.flags.kidFreed && !S.kid && !S.kidLeft, act: () => choose('아이를 두고 갈까?', [{ t: 'M-07에게 간다' }, { t: '혼자 간다', f: () => { S.kidLeft = true; goFloor('B3', 'start'); } }]) });
    b4Obj();
    // 돌아온 길: M-07 해제됨 → 아이
    if (S.flags.kidFreed && !S.kid) {
      const c7 = F.T(54, 7); openDoor(Math.floor(c7.x / TS), Math.floor(c7.y / TS), true);
      const k = npc('kid', F.wx(55), F.wy(4)); k.look = game.p; k.dir = 0;
      target({ who: k, r: 22, prompt: 'E 아이에게 다가간다', act: (tg) => { untarget(tg); kidMeet(k); } });
    }
    if (how === 'start' && !S.flags.b4intro) {
      P.st = 'on'; P.t = 0; P.hold = true;
      say([
        ['sys', '하얀 방. 하얀 천장. 손목에 플라스틱 띠. 「M-06」.'],
        ['me', '…여긴 어디야.'],
        ['sys', '벽 단말기에 글자: 「개체 M-06 · 무월리 건 생존자 · 관측 기간 38일 · 「그것」 접촉 11회 · 생존」'],
        ['sys', '팔에 주사 자국이 여럿이다.'],
        ['spk', '…일어났구나.'],
        ['spk', '말하지 마. 이 방은 녹음돼. 그냥 들어.'],
        ['spk', '곧 전력 전환이 있어. 그때 잠금이 90초 동안 풀려. 나가.'],
        ['spk', '미안해. …또.'],
        ['me', '(…서도현. 살아 있었어.)']
      ], () => { S.flags.b4intro = 1; ach('c4m06'); P.hold = false; P.t = ON - 5; S.firstOff = true; });
    } else if (S.flags.b4intro && !S.flags.b4out) { const c6 = F.T(46, 7); openDoor(Math.floor(c6.x / TS), Math.floor(c6.y / TS), true); S.flags.b4out = 1; }
  }
  function seven() {
    F.hand7.hidden = false; G.audio.play('whisper', 50, 0);
    say([['sys', '계단 문 옆 창으로 M-07 격리실이 비스듬히 보인다.'], ['sys', '창에 입김이 서리더니, 작은 손가락이 숫자를 쓴다.'], ['sys', '7'], ['me', '…열까지 세자고 했을 때, 그 아이는 일곱까지 세다 잠들었다.'], ['me', '그 아이다.']], () => ach('c4seven'));
  }
  function kidMeet(k) {
    say([
      ['sys', '환자복 차림의 아이가 구석에 웅크리고 있다. 회상 때보다 야위었다. 손목 띠에 「M-07」.'],
      ['kid', '…아저씨. 엄마 찾으러 온 아저씨.'],
      ['me', '기억해?'],
      ['kid', '일곱까지 셌어요. 그다음은 기억 안 나요.'],
      ['kid', '여기 사람들이 매일 물어봐요. 엄마 목소리 기억나냐고. 기억난다고 하면 주사 놔요.'],
      ['me', '그럼 뭐라고 했어?'],
      ['kid', '기억 안 난다고 했어요. 그러면 안 아파요.'],
      ['me', '……같이 나가자.']
    ], () => { S.kid = true; k.look = null; k.follow = game.p; k.fo = 2.2; ach('c4kid'); saveCk(); b4Obj(); say([['me', '(밝은 불빛이랑 흰 가운을 무서워한다. 작아서 환기구도 지나갈 수 있겠다.)']], null, true); });
  }

  // =====================================================================
  // 4. B3 실험동
  // =====================================================================
  function b3Obj() {
    setObj('B3 — 실험동', [
      { t: '통제실에서 M-07의 잠금을 푼다', doneFn: () => !!S.flags.unlockDone },
      { t: '검사 기록실의 기록 (선택)', of: 3, get n() { return ['obs', 'extract', 'shadow'].filter((k) => S.flags['read_' + k]).length; } },
      { t: 'B4로 내려가 M-07을 데려온다', hide: () => !!S.flags.kidFreed, doneFn: () => S.kid },
      { t: '파란 카드로 동쪽 끝 B2 계단 문을 연다', doneFn: () => !!S.flags.b3up }
    ]);
  }
  function b3(how) {
    b3Obj();
    target({ x: F.pts.window.x, y: F.pts.window.y, r: 44, marker: false, reach: (tg) => { untarget(tg); if (S.flags.windowSaid) return; S.flags.windowSaid = 1; say([
      ['sys', '복도 한쪽이 전부 유리다. 큰 실험실 한가운데, 빛 감옥.'],
      ['sys', '숲에서 가둔 그것이다. 연구원들이 조명을 켰다 껐다 하며 기록한다.'],
      ['sys', '조명을 끌 때마다 격리동 전체가 정전된다.'],
      ['me', '…정전의 이유가 저거였어.'],
      ['sys', '빛 감옥 안의 그것이 유리 너머의 나를 본다. 입 모양만 움직인다.'],
      ['mimic', '막내야. 너도 잡혔구나.']
    ], null, true); } });
    target({ x: F.pts.down.x, y: F.pts.down.y, r: 16, marker: false, prompt: 'E 계단을 내려간다 (B4)', act: () => goFloor('B4', 'down') });
    target({ x: F.pts.up.x, y: F.pts.up.y, r: 18, prompt: 'E 계단을 오른다 (B2)', when: () => W.data.get(W.idx(F.ox + 63, F.oy + 18)).open, act: () => {
      if (S.flags.kidFreed && !S.kid && !S.kidLeft) return choose('M-07을 두고 갈까?', [{ t: 'B4로 돌아가 데려온다' }, { t: '혼자 간다', f: () => { S.kidLeft = true; S.flags.b3up = 1; goFloor('B2', 'start'); } }]);
      S.flags.b3up = 1; goFloor('B2', 'start');
    } });
    if (S.flags.unlockDone && !S.cards.blue) placeBlue();
    if (how === 'start' && !S.flags.b3intro) { S.flags.b3intro = 1; say([['sys', '실험동. 소독약 냄새. 흰 가운들.'], ['me', 'M-07의 문은 여기 통제실에서만 열린다. 통제실은… 연구원이 늘 지키고 있겠지.']], null, true); }
  }
  function unlockM07() {
    if (S.flags.unlockDone) return api.popup('M-07 격리: 해제됨', '#8af0a0');
    choose('M-07 격리 해제 시 관측 데이터 손실.<br>계속하시겠습니까?', [
      { t: '해제한다', f: () => { S.flags.kidFreed = 1; S.flags.unlockDone = 1; G.audio.play('card'); say([['sys', '「M-07 격리 해제됨.」'], ['me', '관리자 책상 서랍. 파란 카드가 있을 거다. 그리고… B4로 내려가야 한다.']], null, true); placeBlue(); b3Obj(); saveCk(); } },
      { t: '그만둔다', f: () => { S.flags.unlockDone = 1; S.kidLeft = true; say([['me', '…혼자 가는 게 빠르다.'], ['sys', '손이 떨린다. 관리자 책상 서랍에 파란 카드.']], null, true); placeBlue(); b3Obj(); saveCk(); } }
    ]);
  }
  function placeBlue() { if (S.cards.blue) return; const d = F.pts.desk, it = { x: d.x, y: d.y + 10, id: 'card_blue', n: 1 }; items.push(it); target({ x: it.x, y: it.y - 4, r: 16, marker: true, prompt: 'E 서랍을 연다', act: (tg) => { give('card_blue'); it.done = true; untarget(tg); } }); }

  // =====================================================================
  // 5. B2 관측 · 기록동
  // =====================================================================
  function b2Obj() {
    setObj('B2 — 관측 · 기록동', [
      { t: '의무관을 찾는다', doneFn: () => !!S.flags.medic },
      { t: '관측실 영상 (선택)', of: 4, get n() { return FL.B2.screens.filter((q) => S.flags['clip_' + q[2]]).length; } },
      { t: '기록 보관소 문서 (선택)', of: 8, get n() { return FL.B2.shelves.filter((q) => S.flags['read_' + q[2]]).length; } },
      { t: '정리과 (선택)', of: 7, get n() { return FL.B2.cleanItems.filter((q) => S.flags['c_' + q[2]]).length; } },
      { t: '붉은 카드로 동쪽 끝 B1 계단 문을 연다', hide: () => !!S.flags.medic, doneFn: () => !!S.flags.b2up }
    ]);
  }
  function b2(how) {
    b2Obj();
    for (const [x, y, k] of F.screens) target({ x: F.wx(x), y: F.wy(y) + 6, r: 18, marker: false, prompt: 'E 영상을 본다', act: () => doc(k) });
    for (const [x, y, k] of F.shelves) target({ x: F.wx(x), y: F.wy(y) + 8, r: 18, marker: false, prompt: 'E 문서철을 꺼낸다', act: () => doc(k) });
    for (const [x, y, k] of F.cleanItems) target({ x: F.wx(x), y: F.wy(y) + 8, r: 18, marker: false, prompt: 'E 살펴본다', act: () => doc(k) });
    target({ x: F.pts.clean.x, y: F.pts.clean.y, r: 44, marker: false, reach: (tg) => { untarget(tg); if (!S.flags.cleanIn) { S.flags.cleanIn = 1; say([['sys', '기록 보관소 안쪽, 문패에 「정리과」라고만 적힌 사무실.'], ['sys', '관리청이 무월리를 어떻게 지웠는지, 이 방에 다 있다.']], null, true); } } });
    target({ x: F.pts.down.x, y: F.pts.down.y, r: 16, marker: false, prompt: 'E 계단을 내려간다 (B3)', act: () => goFloor('B3', 'down') });
    target({ x: F.pts.up.x, y: F.pts.up.y, r: 18, prompt: 'E 계단을 오른다 (B1)', when: () => W.data.get(W.idx(F.ox + 64, F.oy + 20)).open, act: () => { S.flags.b2up = 1; goFloor('B1', 'start'); } });
    if (!S.flags.cageBroken) {
      const seo = npc('seo', F.wx(50), F.wy(25) + 4); seo.look = game.p; seo.dir = 0;
      if (!S.flags.medic) target({ who: seo, r: 24, prompt: 'E 의무관에게 말을 건다', act: (tg) => { untarget(tg); medic(seo); } });
    }
    if (S.flags.medic && !S.flags.cageBroken) fakeCall();
    if (how === 'start' && !S.flags.b2intro) { S.flags.b2intro = 1; say([['sys', '관측 · 기록동. 벽마다 모니터 불빛.'], ['me', '스피커로 말을 걸어 준 사람. 어딘가에 있을 거다.']], null, true); }
  }
  function medic(seo) {
    const L = [
      ['sys', '기록 보관소 건너편 사무실. 한 방만 책상 스탠드가 켜져 있다. 흰 가운.'],
      ['seo', '…왔구나. 문 닫아. 여긴 카메라 없어.'],
      ['me', '살아 있었네요.'],
      ['seo', '응. 대장이랑 나. 그것을 북쪽 끝까지 끌고 갔다가, 봉쇄선을 넘어서 나왔어. 너를 두고.'],
      ['seo', '대장은 당장 너를 데리러 가자고 했어. 관리청은 안 된다고 했고. 그 사람은 그날 사직서를 냈어.'],
      ['seo', '나는 남았어. 기록을 봉인하는 조건으로. 그랬더니 나한테 너를 맡기더라. 연구원으로.'],
      ['me', '대장님은 지금 어디 있어요.'],
      ['seo', '몰라. …아니, 알아. 밖에 있어. 그 사람이 널 포기했을 리 없잖아.']
    ];
    if (S.flags.helpCam) L.push(['me', '카메라 꺼 준 거. 고마워요.'], ['seo', '(굳는다) …나 아니야. 나는 스피커밖에 못 건드려.'], ['me', '그럼 누가…'], ['seo', '(작게 웃는다) …거봐. 안 포기했잖아.']);
    L.push(
      ['me', '주사 놓은 게 당신이에요?'],
      ['seo', '……기억 추출은 전부 실패하게 했어. 그게 내가 할 수 있는 전부였어.'],
      ['seo', '들어. 관리청은 너를 해부할 거야. 그림자 지연이 0.5초를 넘으면. 지금 ' + S.shadow.toFixed(2) + '초야.'],
      ['me', '그림자가 왜 늦게 움직여요.'],
      ['seo', '모르겠어. 네가 그것에게 잡힐 때마다, 그것이 너한테서 뭔가를 가져갔어. 그런데 너도 그것한테서 뭔가를 가져왔을지 몰라.']
    );
    if (S.kid) L.push(['sys', '아이가 내 뒤로 숨는다. 흰 가운이 무섭다.'], ['seo', '…M-07. 데려왔구나. 잘했어. 정말 잘했어.']);
    L.push(
      ['seo', '이거 받아. 자외선 손전등. 그것이 제일 싫어하는 빛이야. (3 쏘기)'],
      ['seo', '빛 감옥의 금이 한계야. 다음 소등이나 그다음에 깨질 거야. 그 전에 나가.'],
      ['seo', '붉은 카드는 내 거 가져가. 나는… 여기 남아서 문을 막을게.']
    );
    say(L, () => { S.flags.medic = 1; S.inv.uvlight = 1; give('card_red'); ach('c4medic'); S.ck = { floor: 'B2', x: F.pts.office.x, y: F.pts.office.y + 18 }; saveCk(); b2Obj(); fakeCall(); });
  }
  function fakeCall() {
    const c = target({ x: F.wx(49), y: F.wy(21), r: 20, marker: false, reach: (tg) => {
      untarget(tg);
      const L = [['spk', '막내야, 그쪽 아니야. 동쪽 계단은 청소부가 막았어. 서쪽 관측실로 돌아와.']];
      if (S.kid) L.push(['sys', '아이가 내 손을 잡아당긴다.'], ['kid', '…방금 그 선생님, 안에 있었잖아요. 사무실에. 스피커 쓰러 나간 적 없는데.']);
      else L.push(['me', '(…의무관은 방금 사무실에 있었다. 스피커 앞으로 갈 틈이 없었다.)']);
      say(L, () => {
        setObj('B2 — 어느 쪽으로?', [{ t: '서쪽 관측실로 간다 (스피커의 말)' }, { t: '동쪽 계단으로 간다 (원래 가던 길)' }]);
        const w = target({ x: F.pts.west.x, y: F.pts.west.y, r: 30, marker: false, reach: (t2) => { untarget(t2); untarget(e); trap(); } });
        const e = target({ x: F.pts.east.x, y: F.pts.east.y, r: 30, marker: false, reach: (t2) => { untarget(t2); untarget(w); S.flags.rightWay = 1; ach('c4voice'); say([['me', '…그때 그 무전도, 이렇게 왔었지.'], ['me', '「의무관이다… 나는 보낸 적이 없어.」']], () => cageBreak()); } });
      });
    } });
    return c;
  }
  function trap() {
    const m = game.monster, o = F.pts.obs; m.x = o.x; m.y = o.y; m.alive = true; m.mode = 'chase'; m.path = []; m.lastSeen = { x: game.p.x, y: game.p.y }; m.lastSeenT = m.t;
    G.audio.play('stinger'); game.shake = 3;
    say([['sys', '관측실의 불이 전부 꺼져 있다. 모니터만 깜빡인다.'], ['sys', '그 빛 사이로, 길고 마른 것이 일어선다.'], ['me', '…속았다. 동쪽으로!']], () => { const e = target({ x: F.pts.east.x, y: F.pts.east.y, r: 30, marker: false, reach: (t2) => { untarget(t2); cageBreak(); } }); }, true);
  }
  function cageBreak() {
    S.flags.cageBroken = 1; P.st = 'dead';
    G.audio.play('alarm'); setTimeout(() => G.audio.play('glass', 200, 0), 1200); setTimeout(() => G.audio.play('powerdown'), 1700);
    game.shake = 4;
    const seo = byKey('seo'); if (seo) seo.hidden = true;
    say([['spk', '실험동 격납 실패. 실험동 격납 실패. 전 구역 봉쇄.'], ['sys', '아래층에서 유리 깨지는 소리가 울린다. 조명이 전부 나간다.'], ['sys', '이번에는 비상등도 켜지지 않는다.'], ['me', '손전등과 자외선 손전등. 남은 빛은 이것뿐이다.']], () => {
      const m = game.monster; if (!m.alive) spawnMonster(18);
      setObj('B2 — 완전한 어둠', [{ t: '붉은 카드로 동쪽 끝 B1 계단 문을 연다', doneFn: () => !!S.flags.b2up }]);
      S.ck = { floor: 'B2', x: F.pts.east.x - 20, y: F.pts.east.y }; saveCk();
    }, true);
  }

  // =====================================================================
  // 6. B1 청소부 격납고
  // =====================================================================
  function b1(how) {
    P.st = 'dead';
    // 허둥대는 청소부들: 손전등을 휘두르며 돌아다님
    if (!S.flags.liftScene) for (let i = 0; i < 4; i++) {
      if (S.flags['eaten' + i]) continue;
      const w0 = F.wander[(i * 3) % F.wander.length], q = F.T(w0[0], w0[1]), n = npc('cleaner', q.x, q.y);
      Object.assign(n, { role: 'guard', gid: 'p' + i, idx: i, route: [q], ri: 0, wait: 0, a: 0, baseA: 0, sweep: 1.4, sus: 0, st: 'panic', range: 6, fov: 0.6, stun: 0, seed: Math.random() * 6, home: q });
    }
    setTimeout(() => { if (F.id === 'B1') spawnMonster(20); }, 6000);
    b1Obj();
    target({ x: F.pts.radio.x, y: F.pts.radio.y, r: 22, prompt: 'E 무전기를 든다', when: () => !S.flags.radioDone, act: () => radio() });
    target({ x: F.pts.ctrlDoor.x, y: F.pts.ctrlDoor.y, r: 30, marker: false, reach: (tg) => { if (!S.flags.radioDone || S.flags.ctrlSaid) return; untarget(tg); S.flags.ctrlSaid = 1; ctrlDoor(); } });
    target({ x: F.pts.lift.x, y: F.pts.lift.y, r: 20, prompt: 'E 화물 승강기를 탄다', when: () => !!S.cards.black && !!S.flags.liftReady, act: () => { ach(S.kid ? 'c4together' : 'c4alone'); goFloor('S', 'lift'); } });
    if (how === 'start' && !S.flags.b1intro) {
      S.flags.b1intro = 1;
      say([['sys', '격납고. 장갑차, 헬기 부품, 무기 보관함. 그리고 어둠.'], ['sys', '청소부들의 손전등이 허둥댄다. 무전이 뒤엉킨다.'], ['radio', 'B3 인원 응답 없음!'], ['radio', '2반, 위치 보고!'], ['radio', '…여기 2반. 이상 없음. 이상 없음. 이상 없음.'], ['me', '같은 말을 되풀이하는 무전. …그것이 청소부를 하나씩 먹고 있다.'], ['me', '청소부들의 손전등은 방패가 된다. 들키지만 않으면.']], null, true);
    }
    if (S.flags.liftReady && !S.flags.liftScene) liftScene();
  }
  function b1Obj() {
    setObj('B1 — 청소부 격납고', [
      { t: '책상 위 무전기에서 나는 소리를 확인한다', doneFn: () => !!S.flags.radioDone },
      { t: '동쪽 승강기 통제실로 간다', hide: () => !!S.flags.radioDone, doneFn: () => !!S.flags.ctrlSaid },
      { t: '통제실 문이 열릴 때까지 버틴다', hide: () => !!S.flags.ctrlSaid, doneFn: () => !!S.flags.liftReady },
      { t: '화물 승강기로 간다', hide: () => !!S.flags.liftReady, doneFn: () => !!S.cards.black }
    ]);
  }
  function radio() {
    const asked = [];
    const Q = [
      { t: '「불가에서 제가 수첩에 뭘 적었죠?」', a: [['radio', '우리 이름. 여섯 개. 의무관이 그걸 보고, 제일 많이 적는 사람이 제일 위험하다고 했지.']] },
      { t: '「미나가 마지막으로 가리킨 방향은요?」', a: [['radio', '동남쪽. 숲 경계가 지도랑 안 맞는다던 데.']] },
      { t: '「도윤 등불이 어떻게 돼 있었죠?」', a: [['radio', '아직 따뜻했다. 유리가 깨져 있었고.']] }
    ];
    const ask = () => choose('무엇을 물을까', Q.filter((q) => !asked.includes(q)).map((q) => ({ t: q.t, f: () => {
      asked.push(q);
      if (asked.length === 1) say([['me', q.t]].concat(q.a).concat([['me', '(…바로 대답했다.)']]), ask);
      else say([['me', q.t], ['sys', '…잡음. 대답이 늦다.']].concat(q.a).concat([['radio', '…그만 물어. 그것도 곧 이걸 배운다.'], ['radio', '승강기 통제실로 가. 화물 승강기 앞에서 보자.'], ['me', '…숲 가장자리에서 깜빡이던 불빛. 대장님이었어.']]), () => { S.flags.radioDone = 1; ach('c4radio'); S.ck = { floor: 'B1', x: F.pts.radio.x + 16, y: F.pts.radio.y + 10 }; saveCk(); b1Obj(); });
    } })));
    say([['sys', '무전기에서 잡음 사이로 낯익은 호출음. 조사대가 쓰던 채널이다.'], ['radio', '…막내. 들리면 두 번 두드려.'], ['sys', '똑. 똑.'], ['me', '(대장님 목소리. …그런데 이 건물에는 흉내 내는 것이 돌아다니고 있다.)'], ['radio', '의심하는 거 안다. 물어봐.']], ask);
  }
  function ctrlDoor() {
    const L = S.kid ? [
      ['sys', '통제실 문이 잠겨 있다. 검은 카드.'],
      ['kid', '저기, 환기구요. 저는 들어갈 수 있어요.'],
      ['me', '…혼자?'],
      ['kid', '깜깜한 거 괜찮아요. 그거, 깜깜한 데서는 저 안 잡아요. 제가 기억 안 나는 척하니까.'],
      ['me', '……'],
      ['kid', '열고 올게요.']
    ] : [['sys', '통제실 문이 잠겨 있다. 검은 카드.'], ['radio', '통제실 문은 내가 연다. 60초. 버텨라.']];
    say(L, () => {
      if (S.kid) { const v = F.pts.ventKid; target({ x: v.x, y: v.y, r: 26, prompt: 'E 아이를 환기구로 들여보낸다', act: (tg) => { untarget(tg); const k = byKey('kid'); if (k) { k.follow = null; goTo(k, v); setTimeout(() => { k.hidden = true; G.audio.play('vent'); }, 1200); } S.kidAway = true; hold(); } }); }
      else hold();
    });
  }
  function hold() {
    timerObj = { t: 60, label: '문이 열릴 때까지' }; b1Obj();
    spawnMonster(12); const m = game.monster; m.mode = 'stalk'; m.stats.stalk = 60;
    FAC._hold = true;
  }
  function holdDone() {
    FAC._hold = false; timerObj = null; S.flags.liftReady = 1; G.audio.play('door', 120, 0.5);
    openDoor(F.ox + 57, F.oy + 11);
    if (S.kid) { const k = byKey('kid'), la = F.pts.liftArea; if (k) { k.hidden = false; k.x = la.x + 10; k.y = la.y; k.follow = null; k.look = game.p; } S.kidAway = false; say([['kid', '(멀리서) …열었어요!']], null, true); }
    else say([['radio', '열었다. 승강기 앞으로.']], null, true);
    b1Obj(); S.ck = { floor: 'B1', x: F.pts.liftArea.x - 60, y: F.pts.liftArea.y }; saveCk();
    target({ x: F.pts.liftArea.x, y: F.pts.liftArea.y, r: 40, marker: true, reach: (tg) => { untarget(tg); liftScene(); } });
  }
  function liftScene() {
    if (S.flags.liftScene) return; S.flags.liftScene = 1;
    const k = byKey('kid'); if (k && S.kid) { k.follow = game.p; k.fo = 2.4; }
    for (const g of npcs) if (g.role === 'guard') g.hidden = true;
    const m = game.monster; if (m.alive) { m.mode = 'flee'; m.fleeT = 20; }
    const c = F.pts.chief, chief = npc('chief', c.x, c.y); chief.look = game.p;
    const cl = [npc('cleaner', c.x + 22, c.y - 14), npc('cleaner', c.x + 24, c.y + 16), npc('cleaner', c.x - 4, c.y + 24)]; for (const q of cl) q.look = game.p;
    FAC.spot = { x: c.x, y: c.y - 6 };
    say([
      ['sys', '승강기 앞. 탐조등 하나가 켜진다. 그 빛 속에 청소부 반장이 서 있다. 목에 검은 카드.'],
      ['chief', 'M-06. 여기까지 온 건 칭찬하지. 관측 기록에 남겨 주마.'],
      ['chief', S.kid ? '그 아이 내려놔. 둘 다 격리실로 돌아가면 아무도 안 다친다.' : '격리실로 돌아가라. 그러면 아무도 안 다친다.'],
      ['cleaner', '반장님, 상부 명령입니다. 격납 실패 시 M-06, M-07 사살 후 소각.'],
      ['chief', '…들었지. 선택은 지금뿐이다.'],
      ['sys', '그때, 격납고 천장에서 무언가 떨어진다.', () => { game.jolt = 1.2; G.audio.play('bang2'); for (const q of cl) q.stunT = 6; }],
      ['sys', '하얀 빛. 청소부들이 눈을 가린다. 환기구 철망이 걷어차이고, 누군가 내려온다.', () => { const h = F.pts.hanDrop, han = npc('han', h.x, h.y); han.look = game.p; G.audio.play('thud'); }],
      ['sys', '관리청 외투가 아니다. 낡은 야전 외투, 등에 조사대 가방, 손에 등불.'],
      ['han', '…늦었다. 미안하다, 시우야.'],
      ['sys', '막내가 아니라, 이름으로. 그 사람이 내 이름을 부른 건 처음이었다.'],
      ['chief', '한서진. 사직한 사람이 여긴 어떻게 들어왔지.'],
      ['han', '너희가 지은 건물이다. 너희가 모르는 구멍이 있을 리 없다고 생각하나.'],
      ['me', '숲에서, 그 불빛. 대장님이었죠.'],
      ['han', '38일. 매일 화면으로 봤다. 봉쇄선에서는 산밖에 안 보이더군. 들어갈 방법이 없었다. 저놈들이 너를 꺼내 줄 때까지 기다리는 수밖에.'],
      ['me', '카메라 꺼 준 것도, 그 글씨도.'],
      ['han', '관리청 회선은 내가 깔았다. 사직할 때 열쇠를 안 돌려줬지.'],
      ['han', '살아서 나가라고 했지. 이번엔 내가 그 말을 지키러 왔다.'],
      ['me', '의무관님이 안에서 문 막겠다고 남았어요.'],
      ['han', '(눈을 감는다) …그 사람답군.'],
      ['sys', '반장이 총을 든다. 그 순간, 격납고 어둠 속에서 목소리가 난다. 반장 자신의 목소리로.'],
      ['mimicChief', '사격 중지. 물러서. 명령이다.'],
      ['sys', '청소부들의 총구가 흔들린다. 어느 쪽이 진짜 반장인지 모른다. 대장이 반장 목에서 검은 카드를 낚아챈다.']
    ], () => { ach('c4han'); liftChoice(chief, cl); });
  }
  function liftChoice(chief, cl) {
    const han = byKey('han'), dark = { x: F.wx(30), y: F.wy(20) };
    const leave = () => { for (const q of [chief].concat(cl)) { goTo(q, dark); setTimeout(() => { q.hidden = true; }, 3500); } G.audio.play('scream', 160, -0.5); };
    if (S.kidLeft) {
      say([['han', '그 아이는.'], ['sys', '대답하지 못한다.'], ['han', '(오래 나를 본다) …네가 안 데려왔으면, 내가 간다.'], ['sys', '대장이 카드를 주지 않고 어둠 속 계단 쪽으로 걸어간다.'], ['sys', '반장이 그것에게 끌려가며 비명을 지른다. 바닥에 검은 카드가 떨어진다.']], () => {
        S.flags.hanChoice = 'alone'; goTo(han, { x: F.wx(4), y: F.wy(20) }); setTimeout(() => { han.hidden = true; }, 5000); leave();
        const it = { x: chief.x, y: chief.y + 8, id: 'card_black', n: 1 }; items.push(it); target({ x: it.x, y: it.y - 4, r: 16, prompt: 'E 검은 카드를 줍는다', act: (tg) => { give('card_black'); it.done = true; untarget(tg); b1Obj(); } });
        FAC.spot = null;
      });
      return;
    }
    choose('대장에게', [
      { t: '「같이 가요.」', f: () => say([['me', '같이 가요.'], ['han', '먼저 올라가라. 위에서 보자.'], ['sys', '대장이 검은 카드를 건네고, 승강기 앞에 등불을 내려놓는다.'], ['han', '불은 꺼뜨리지 마라. 여기서도.']], () => { S.flags.hanChoice = 'go'; give('card_black'); b1Obj(); leave(); goTo(han, { x: F.wx(50), y: F.wy(24) }); han.look = null; FAC.spot = null; F.always.push({ x: han.x, y: han.y, r: 3.4 * TS, col: [255, 190, 110], k: 0.9 }); }) },
      { t: '「의무관님을 데려와 주세요.」', f: () => say([['me', '의무관님을 데려와 주세요.'], ['sys', '대장이 고개를 끄덕이고 카드를 던져 준다.'], ['han', '둘 다 데리고 나간다. 이번엔.'], ['sys', '대장이 계단 쪽 어둠으로 달려 들어간다.']], () => { S.flags.hanChoice = 'medic'; give('card_black'); b1Obj(); leave(); goTo(han, { x: F.wx(4), y: F.wy(20) }); setTimeout(() => { han.hidden = true; }, 5000); FAC.spot = null; }) }
    ]);
  }

  // =====================================================================
  // 7. 지상 — 밖도 비어 있다
  // =====================================================================
  function surface() {
    P.st = 'none'; game.monster.alive = false;
    setObj('지상', [{ t: '밖으로 나간다' }]);
    const L = [['sys', '승강기가 올라간다. B1 → 1F.']];
    if (S.kid) L.push(['sys', '아이가 내 손을 잡는다.']);
    L.push(['sys', '승강기 안 거울. 조명이 한 번 깜빡인다.'], ['sys', '거울 속 내 그림자가, 조명보다 늦게 돌아온다.']);
    say(L, null, true);
    target({ x: F.pts.lobby.x, y: F.pts.lobby.y, r: 44, marker: false, reach: (tg) => { untarget(tg); say([['sys', '관리청 건물 1층 로비. 아침 햇빛이 들어온다.'], ['sys', '아무도 없다. 접수대에 커피잔. 의자에 걸린 외투. 출입 기록 단말기가 켜져 있다.']], null, true); } });
    target({ x: F.pts.street.x, y: F.pts.street.y, r: 40, marker: true, reach: (tg) => { untarget(tg); street(); } });
  }
  function street() {
    const L = [['sys', '차가 길 한가운데 문이 열린 채 서 있다. 가게 문이 열려 있고, 사람이 없다.'], ['me', '…조용하군. 짐은 그대로, 사람만 없다.'], ['sys', '회상 첫날, 대장이 무월리에서 한 말이다.']];
    if (S.kid) L.push(['kid', '여기도 무월리예요?']);
    L.push(['sys', '거리의 확성기에서 방송이 나온다. 여러 사람의 목소리가 섞여 있다.'], ['sys', '도윤. 강. 미나. 청소부들.']);
    if (S.flags.hanChoice === 'medic') L.push(['sys', '그리고 그 안에, 대장과 의무관의 목소리도.']);
    else if (S.flags.hanChoice === 'go') L.push(['sys', '대장과 의무관의 목소리는 없다. …살아 있을지도 모른다.']);
    L.push(['spk', '…이상 없음. 이상 없음. 이상 없음.']);
    if (!S.kid) L.push(['sys', '확성기 목소리 속에 아이 목소리가 하나 더 섞여 있다.'], ['spk', '…일곱.']);
    say(L, () => {
      setObj('지상', [{ t: '밖으로 나왔다', done: true }, { t: '확성기 전봇대의 전단 (선택)' }, { t: '벤치에 앉는다' }]);
      target({ x: F.pts.pole.x, y: F.pts.pole.y + 6, r: 20, marker: false, prompt: 'E 전단을 본다', act: (tg) => { untarget(tg); const L2 = [['sys', '빛바랜 전단. 「무월리 주민 가족 모임 — 우리 가족은 가스로 죽지 않았습니다」.'], ['sys', '그 위에 관리청 출입 통제 딱지가 덧붙어 있다.']]; if (S.kid) L2.push(['sys', '아이가 전단 아래 작은 글씨를 손가락으로 짚는다. 연락처. 이모 이름.'], ['kid', '…이모가 찾고 있었어요.']); say(L2, () => ach('c4flyer'), true); } });
      setObj('지상', [{ t: '밖으로 나왔다', done: true }, { t: '확성기 전봇대의 전단 (선택)' }, { t: '큰길 동쪽 끝 — 고속도로 쪽으로 간다' }]);
      const east = F.T(62, 24);
      target({ x: east.x, y: east.y, r: 30, marker: true, reach: (tg) => { untarget(tg); toHighway(); } });
    });
  }
  function toHighway() {
    const L = [['sys', '큰길 끝에 고속도로 표지판. 「↓ 청하 42km」.'], ['sys', '표지판 기둥 아래, 검은 재가 한 줄 남쪽으로 나 있다.']];
    if (S.kid) L.push(['kid', '…이모는 청하시에 살아요. 전단에 그렇게 써 있었어요.'], ['me', '그럼 가자. 걸어서.']);
    else L.push(['me', '…벤치에 앉아 있을 수는 없다. 이 재가 어디까지 가는지 봐야 한다.']);
    say(L, () => { ach('c5road'); goFloor('H1', 'walk'); }, true);
  }
  // ---- H1 고속도로 ----
  function h1() {
    setObj('고속도로', [{ t: '하행선을 따라 남쪽(동쪽)으로 걷는다' }]);
    say([['sys', '무월 나들목. 하행선 네 차로에 차들이 멈춰 서 있다. 문이 전부 열려 있다.'], ['sys', '해가 진다. 가로등은 꺼져 있다.']].concat(S.kid ? [['kid', '사람이 하나도 없어요.']] : []), null, true);
    target({ x: F.pts.radioCar.x, y: F.pts.radioCar.y + 8, r: 26, marker: false, reach: (tg) => { untarget(tg); G.audio.play('static', 30, 0);
      say([['sys', '문 열린 승용차에서 라디오가 켜져 있다.'], ['radio', '…청하시 일대 유독가스 누출로 광역 대피 명령이 내려졌습니다. 주민 여러분은 관리 요원의 안내에—'], ['radio', '(잡음) …이상 없음. 이상 없음.'], ['me', '대피한 게 아니다. 가방도, 휴대전화도 그대로다.']], null, true); } });
    target({ x: F.pts.ash.x, y: F.pts.ash.y, r: 30, marker: false, reach: (tg) => { untarget(tg);
      say([['sys', '검은 재가 하행선 가운데를 따라 길게 이어진다. 발자국 모양의 얼룩이 섞여 있다. 맨발.'], ['me', '…그것도 이 길로 내려갔다. 걸어서. 사람 걸음으로.']].concat(S.kid ? [['kid', '우리보다 먼저요?']] : []).concat([['me', '지나간 자리마다 사람이 없다.']]), null, true); } });
    target({ x: F.pts.van.x, y: F.pts.van.y, r: 40, marker: false, reach: (tg) => { untarget(tg); S.flags.vanOn = 1; vans.forEach((v) => { v.t = -3; v.x = v.x0; });
      say([['sys', '등 뒤에서 엔진 소리. 탐조등 불빛이 차선을 훑으며 다가온다.'], ['me', '관리청 장갑차. 숨어야 한다. 덤불이든 차 뒤든.']], () => setObj('고속도로', [{ t: '관리청 장갑차 · 순찰조 눈에 띄지 않게' }, { t: '하행선을 따라 남쪽(동쪽)으로 걷는다' }]), true); } });
    target({ x: F.pts.sign.x, y: F.pts.sign.y, r: 30, marker: true, reach: (tg) => { untarget(tg); say([['sys', '「청하 휴게소 1km」. 표지판 불빛만 혼자 켜져 있다.']], () => goFloor('H2', 'walk'), true); } });
  }
  // ---- H2 휴게소 ----
  function h2Obj() { setObj('청하 휴게소', [{ t: '먹을 것 · 배터리를 찾는다 (선택)' }, { t: '관리청 임시 지휘소의 단말기를 본다', done: !!S.flags.read_spread }, { t: '동쪽 진입로로 빠져나간다', done: false }]); }
  function h2() {
    h2Obj();
    say([['sys', '청하 휴게소. 주차장에 차가 가득하다. 시동이 걸린 채 멈춘 차도 있다.'], ['sys', '푸드코트 식판 위 국수가 말라붙어 있다. 젓가락이 그대로 꽂혀 있다.'], ['sys', '주차장 끝에 관리청 천막. 불이 켜져 있다.']].concat(S.kid ? [['kid', '…배고파요.'], ['me', '편의점에 뭐가 남아 있을 거야. 불 꺼지면 바로 숨고.']] : [['me', '불이 나가면 그것이 온다. 숨을 곳부터 봐 두자.']]), null, true);
    target({ x: F.pts.court.x, y: F.pts.court.y, r: 30, marker: false, reach: (tg) => { untarget(tg); say([['sys', '푸드코트 텔레비전에서 뉴스가 반복된다. 소리는 없다.'], ['sys', '자막: 「청하시 가스 누출 — 광역 대피 완료. 인명 피해 없음」'], ['me', '…인명 피해 없음.']], null, true); } });
    target({ x: F.pts.exit.x, y: F.pts.exit.y, r: 30, marker: true, when: () => !!S.flags.read_spread, reach: (tg) => { untarget(tg); say([['sys', '진입로 너머로 요금소 불빛이 보인다. 탐조등이 하늘을 긋는다.']], () => goFloor('H3', 'walk'), true); } });
  }
  // ---- H3 요금소 ----
  function h3() {
    setObj('청하 요금소', [{ t: '검문소를 들키지 않고 지나간다' }, { t: '(길) 요금소 부스 사이 차로 · 남쪽 배수관' }, { t: '요금소 부스 단말기 (선택)', done: !!S.flags.read_toll }]);
    say([['sys', '청하 요금소. 바리케이드와 장갑차 두 대. 탐조등.'], ['cleaner', '(무전) …청하시 쪽 전선 오늘 새벽 도달. 날 밝기 전에 전원 철수.'], ['radio', '…확인. 남은 인원은 정리 대상.']].concat(S.kid ? [['kid', '정리가 뭐예요?'], ['me', '…몰라도 돼.']] : []), null, true);
    target({ x: F.pts.exit.x, y: F.pts.exit.y, r: 30, marker: true, reach: (tg) => { untarget(tg); say([['sys', '요금소를 지났다. 등 뒤로 탐조등이 꺼진다. 철수가 시작됐다.'], ['sys', '동쪽 하늘이 밝아 온다.']], () => goFloor('H4', 'walk'), true); } });
  }
  // ---- H4 청하시 ----
  function h4() {
    setObj('청하시', [{ t: '사거리로 간다' }]);
    say([['sys', '청하시. 해가 뜬다. 신호등이 혼자 바뀐다. 건너는 사람이 없다.']], null, true);
    target({ x: F.pts.cross.x, y: F.pts.cross.y, r: 34, marker: true, reach: (tg) => { untarget(tg); G.audio.play('static', 40, 0);
      const L = [['sys', '편의점 커피 머신에서 아직 김이 난다. 방금까지 누가 있었다.'], ['sys', '전봇대 확성기에서 방송이 나온다. 수많은 목소리가 섞여 있다. 처음 듣는 목소리들.'], ['spk', '…이상 없음. 이상 없음. 이상 없음.'], ['me', '…늦었다. 그것이 먼저 왔다.']];
      say(L, () => {
        const rows = [{ t: '사거리로 간다', done: true }]; if (S.kid) rows.push({ t: '이모네 아파트 (남서쪽 건물)' }); rows.push({ t: '벤치에 앉는다' });
        setObj('청하시', rows);
        if (S.kid) target({ x: F.pts.apt.x, y: F.pts.apt.y, r: 22, prompt: 'E 아파트 현관', act: (t2) => { untarget(t2);
          say([['sys', '현관 유리문에 종이가 테이프로 붙어 있다.'], ['sys', '「혹시 이걸 보면, 여기서 기다려. 이모는 무월리 쪽으로 너 찾으러 간다.」'], ['kid', '…이모가 거꾸로 갔어요.'], ['sys', '아이가 종이를 접어 주머니에 넣는다. 울지 않는다.'], ['me', '…찾을 거야. 그것보다 먼저.']], () => ach('c5aunt'), true); } });
        target({ x: F.pts.bench.x, y: F.pts.bench.y - 4, r: 22, prompt: 'E 벤치에 앉는다', act: (t2) => { untarget(t2); ending(); } });
      }, true); } });
  }

  function ending() {
    setObj(null); dlg.lock = true;
    const p = game.p, b = F.pts.bench; p.x = b.x - 4; p.y = b.y - 2; p.dir = 0; p.f = 0;
    const k = byKey('kid'); if (k) { k.follow = null; k.x = b.x + 12; k.y = b.y - 2; k.tx = k.x; k.ty = k.y; k.dir = 0; }
    api.fadeOut();
    setTimeout(() => api.showStory({ ch: '', lines: ['대장 한서진 · 의무관 서도현 · 측량사 미나 · 정비사 강 · 통신 도윤 · 기록 윤시우', '개체 M-07', '그리고 무월리 주민 마흔두 명', '청하시 시민들', '', '그림자는 기억한다'] }, () => {
      api.fadeIn(); FAC.shadowT = 0; // 크레디트 뒤: 벤치에 앉은 나 · 내 그림자가 일어섬
      setTimeout(() => { api.showStory({ ch: '', lines: ['그림자는 기억한다.', '이제, 나도.', '…그리고 그림자도.', '', '사건 기록 02 — 청하시'] }, () => { ach('c4end'); ach('c4shadow'); ach('c5end'); finish(); }); }, 7000);
    }), 1400);
  }
  function finish() {
    FAC.clearCk(); game.fac = false; FAC.shadowT = null; hudFac(false, true); W.forceTemperate = null;
    game.facDone();
  }
  // 회상 도중 · 제4장 도중 처음 화면으로 나갈 때
  FAC.abort = function () { if (!G.game.fac) return; G.game.fac = false; if (W) W.forceTemperate = null; FAC.rescue = false; R = null; targets = []; npcs = []; obj = null; dlg.q = []; dlg.cur = null; dlg.lock = false; hudFac(false, true); };

  // =====================================================================
  // 한 프레임
  // =====================================================================
  const WALK = 46, RUN = 78;
  function spawnMonster() {
    const m = game.monster, n = F.nest || F.start;
    m.x = n.x; m.y = n.y; m.alive = true; m.t = 0; m.path = []; m.stun = 0; MN.emerge(m, n.x, n.y, true);
  }
  function powerTick(dt) {
    if (!F || P.hold || P.st === 'none' || P.st === 'dead') return;
    P.t += dt;
    if (P.st === 'on' && P.t >= ON) { P.st = 'warn'; G.audio.play('warn'); api.popup('전력 전환 경고', '#e0a060'); }
    else if (P.st === 'warn' && P.t >= ON + WARN) {
      P.st = 'off'; G.audio.play('powerdown'); game.shake = 1.5;
      for (const g of npcs) if (g.role && !g.hidden) { g.st = 'safe'; goTo(g, F.safe); g.sus = 0; }
      spawnMonster();
      if (S.firstOff && F.id === 'B4') {
        S.firstOff = false; S.flags.b4out = 1; const c6 = F.T(46, 7); openDoor(Math.floor(c6.x / TS), Math.floor(c6.y / TS));
        say([['sys', '딸깍. 격리실 문이 열린다. 복도엔 붉은 비상등뿐.'], ['spk', '(작게) 지금이야. 정비실에 손전등이 있어. 서쪽 끝, 아래.'], ['me', '…어둠 속에 뭔가 걷는 소리가 난다. 창고 쪽에서.']], () => { b4Obj(); saveCk(); }, true);
      }
    } else if (P.st === 'off' && P.t >= ON + WARN + OFF) {
      P.st = 'on'; P.t = 0; G.audio.play('poweron'); MN.leave(game.monster);
      for (const g of npcs) if (g.role && !g.hidden && g.st === 'safe') { g.st = 'patrol'; g.wait = 1; }
    }
  }
  // ---- 청소부 · 연구원 ----
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; return Math.abs(d); };
  function sees(g, range, fov) {
    const p = game.p; if (p.hidden || g.stun > 0) return 0;
    const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy);
    const lit = G.light.at(p.x, p.y - 6, true) > 0.22 || (p.lan.on && p.lan.fuel > 0);
    const R = range * TS * (lit ? 1 : 0.5);
    if (d > R || angDiff(Math.atan2(dy, dx), g.a) > fov) return 0;
    if (!MN.los(g.x, g.y - 6, p.x, p.y - 6)) return 0;
    return 1 - d / R * 0.6;
  }
  function guardTick(g, dt) {
    if (g.hidden) return;
    const p = game.p, m = game.monster;
    g.stun = Math.max(0, g.stun - dt); if (g.stunT) { g.stunT -= dt; return; }
    const ox = g.x, oy = g.y;
    // 그것이 닿으면 (완전한 어둠일 때만)
    if (P.st === 'dead' && m.alive && m.mode !== 'flee' && Math.hypot(m.x - g.x, m.y - g.y) < 16) {
      g.hidden = true; G.audio.play('scream', Math.hypot(g.x - p.x, g.y - p.y), G.clamp((g.x - p.x) / 200, -1, 1)); m.mode = 'flee'; m.fleeT = 4;
      if (g.idx != null) S.flags['eaten' + g.idx] = 1; else S.flags['gone_' + F.id + g.gid] = 1;
      if (!S.flags.eatSaid) { S.flags.eatSaid = 1; sayMore([['radio', '…으악— (잡음)'], ['radio', '…이상 없음. 이상 없음.']]); }
      return;
    }
    if (g.st === 'safe') { moveNpc(g, dt, 42); }
    else if (g.st === 'panic') {
      g.wait -= dt;
      if (g.wait <= 0 || Math.hypot(g.tx - g.x, g.ty - g.y) < 4) { const w = F.wander[Math.floor(Math.random() * F.wander.length)]; const q = F.T(w[0], w[1]); g.tx = q.x; g.ty = q.y; g.wait = 5 + Math.random() * 4; }
      moveNpc(g, dt, 58);
      if (Math.random() < dt * 0.6) g.a += (Math.random() - 0.5) * 2.5;
    } else if (g.st === 'inv' && FAC.roomOf(game.p) >= 0 && FAC.roomOf(g.inv) === FAC.roomOf(game.p)) { g.st = 'patrol'; g.wait = 0; g.invLong = 0; // 내가 숨은 방 안까지는 들어오지 않음
    } else if (g.st === 'inv') {
      g.tx = g.inv.x; g.ty = g.inv.y; moveNpc(g, dt, 50);
      if (Math.hypot(g.inv.x - g.x, g.inv.y - g.y) < 10) { g.look += dt; g.a += dt * 2.2; if (g.look > (g.invLong || 3.5)) { g.st = 'patrol'; g.wait = 0; g.invLong = 0; g.tx = g.route[g.ri].x; g.ty = g.route[g.ri].y; } }
    } else { // 순찰
      { const pr = FAC.roomOf(game.p); if (pr >= 0) for (let k = 0; k < g.route.length && FAC.roomOf(g.route[g.ri]) === pr; k++) g.ri = (g.ri + 1) % g.route.length; } // 내가 있는 방 안의 순찰 지점은 건너뜀
      const r = g.route[g.ri];
      if (g.route.length > 1) {
        if (Math.hypot(r.x - g.x, r.y - g.y) < 4) { g.wait -= dt; g.a += Math.sin(clock * 1.6 + g.seed) * dt * 1.6; if (g.wait <= 0) { g.ri = (g.ri + 1) % g.route.length; g.wait = 2 + Math.random() * 2; } }
        else { g.tx = r.x; g.ty = r.y; moveNpc(g, dt, 36); }
      } else {
        if (Math.hypot(r.x - g.x, r.y - g.y) > 4) { g.tx = r.x; g.ty = r.y; moveNpc(g, dt, 36); }
        else g.a = g.baseA + Math.sin(clock * 0.55 + g.seed) * g.sweep * 0.6;
      }
    }
    const mv = Math.hypot(g.x - ox, g.y - oy); if (mv > 0.3) g.a = Math.atan2(g.y - oy, g.x - ox);
    g.dir = angDir(g.a);
    if (g.st === 'safe' || FAC.talking()) { g.sus = Math.max(0, g.sus - dt); return; } // 대화 중엔 의심이 쌓이지 않음
    // 시야
    const v = sees(g, g.range, g.fov);
    if (v > 0 && FAC.inRoom(p)) { g.sus = Math.max(0, g.sus - dt * 0.5); } // 방 안에 있으면 들키지 않음
    else if (v > 0) { g.sus += dt * (0.55 + v * 1.4) * (1 + S.sec * 0.12) * 0.67; if (g.sus > 0.35 && !g.saidQ) { g.saidQ = true; G.audio.play('suspect', Math.hypot(g.x - p.x, g.y - p.y), 0); } if (g.sus > 0.5 && g.st !== 'panic') { g.st = 'inv'; g.inv = { x: p.x, y: p.y }; g.look = 0; } }
    else { g.sus = Math.max(0, g.sus - dt * 0.5); if (g.sus < 0.1) g.saidQ = false; }
    // 달리는 소리
    if (p.noise >= 1 && !p.hidden && Math.hypot(p.x - g.x, p.y - g.y) < 5 * TS && g.st !== 'panic') { g.st = 'inv'; g.inv = { x: p.x, y: p.y }; g.look = 0; }
    if (g.sus >= 1) busted(g);
  }
  function angDir(a) { const c = Math.cos(a), s2 = Math.sin(a); return Math.abs(c) > Math.abs(s2) * 2 ? (c < 0 ? 2 : 3) : Math.abs(s2) > Math.abs(c) * 2 ? (s2 < 0 ? 1 : 0) : s2 > 0 ? (c > 0 ? 4 : 5) : (c > 0 ? 6 : 7); }
  // 들킴: 격리실로 끌려감 → 체크포인트에서 다시 · 보안 등급 상승 · 들킨 자리에 카메라
  function busted(g) {
    if (S.busy || FAC.talking() || FAC.inRoom(game.p)) return; S.busy = true; dlg.lock = true;
    const p = game.p, spot = { x: p.x, y: p.y };
    G.audio.play('alarm'); game.flash = 0.6; S.sec = Math.min(5, S.sec + 1); ach('c4caught');
    const line = g && g.role === 'res' ? [['res', '여기! 개체가 나와 있어요!']] : [['cleaner', 'M-06 발견. 제압한다.']];
    say(line.concat([['sys', '바닥에 눌리고, 목덜미가 따끔하다.']]), () => {
      addCam(spot); api.fadeOut();
      setTimeout(() => { S.busy = false; respawn('보안 등급 ' + S.sec + ' — 들킨 자리에 카메라가 늘었다'); }, 1000);
    });
  }
  function addCam(spot) {
    S.extraCams = S.extraCams || [];
    if (S.extraCams.filter((c) => c.floor === F.id).length >= 6) return;
    for (let k = 0; k < 30; k++) { // 근처 벽 앞자리
      const a = Math.random() * 6.283, d = (2 + Math.random() * 2) * TS, x = spot.x + Math.cos(a) * d, y = spot.y + Math.sin(a) * d;
      if (W.blockPx(x, y, 'player') || !MN.los(x, y, spot.x, spot.y)) continue;
      S.extraCams.push({ floor: F.id, x, y: y - 10, a0: Math.atan2(spot.y - y, spot.x - x), amp: 0.9, range: 6 }); return;
    }
  }
  function respawn(msg) {
    const p = game.p, ck = S.ck && S.ck.floor === F.id ? S.ck : null, pos = ck || (S.cameDown ? F.stairsIn || F.start : F.start);
    p.x = pos.x; p.y = pos.y; p.hidden = false; p.hideFrom = null; game.unstick(p);
    p.sanity = Math.max(p.sanity, 60);
    for (const g of npcs) if (g.role && !g.hidden && g.home) { g.x = g.home.x; g.y = g.home.y; g.tx = g.x; g.ty = g.y; g.sus = 0; g.st = P.st === 'off' ? 'safe' : g.st === 'panic' ? 'panic' : 'patrol'; g.ri = 0; g.stun = 0; }
    const k = byKey('kid'); if (k && k.follow) { k.x = p.x + 12; k.y = p.y + 4; k.path = null; }
    cams = cams.filter((c) => !c.extra); for (const c of (S.extraCams || []).filter((c) => c.floor === F.id)) if (!cams.some((q) => q.x === c.x && q.y === c.y)) cams.push(Object.assign({ sus: 0, off: 0, dead: false, ph: Math.random() * 6 }, c));
    const m = game.monster; if (m.alive) { m.mode = 'flee'; m.fleeT = 8; }
    dlg.lock = false; api.fadeIn(); api.popup(msg, '#e0a060'); saveCk();
  }
  // ---- 카메라 ----
  function camTick(c, dt) {
    if (c.dead) return;
    c.off = Math.max(0, c.off - dt);
    c.a = c.a0 + Math.sin(clock * 0.5 + c.ph) * c.amp * 0.6;
    if (P.st !== 'on' && P.st !== 'warn' || c.off > 0 || FAC.talking()) { c.sus = 0; return; }
    const v = sees(c, c.range, 0.42);
    if (v > 0) { c.sus += dt * (0.7 + v) * (1 + S.sec * 0.1) * 0.67; if (c.sus > 0.3 && !c.beep) { c.beep = true; G.audio.play('bleep', Math.hypot(c.x - game.p.x, c.y - game.p.y), 0); } }
    else { c.sus = Math.max(0, c.sus - dt * 0.5); if (c.sus < 0.1) c.beep = false; }
    if (c.sus >= 1) { // 경보: 가까운 청소부가 달려옴
      c.sus = 0; c.off = 6; G.audio.play('alarm'); S.sec = Math.min(5, S.sec + 1); api.popup('카메라 경보! 보안 등급 ' + S.sec, '#e06050');
      const p = game.p; let best = null, bd = 1e9; for (const g of npcs) if (g.role === 'guard' && !g.hidden && g.st !== 'safe') { const d = Math.hypot(g.x - p.x, g.y - p.y); if (d < bd) { bd = d; best = g; } }
      if (best) { best.st = 'inv'; best.inv = { x: p.x, y: p.y }; best.look = 0; best.sus = Math.max(best.sus, 0.5); }
    }
  }
  // ---- 도구 ----
  let fx = [];
  function throwFlash() {
    const p = game.p, d = [[0, 1], [0, -1], [-1, 0], [1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]][p.dir], L = Math.hypot(d[0], d[1]);
    let x = p.x, y = p.y; for (let i = 0; i < 20; i++) { const nx = x + d[0] / L * 4, ny = y + d[1] / L * 4; if (W.blockPx(nx, ny, 'player')) break; x = nx; y = ny; }
    S.inv.flash--; G.audio.play('swish');
    fx.push({ k: 'fl', x, y, t: 0.6 });
  }
  function bang(x, y) {
    G.audio.play('bang2', Math.hypot(x - game.p.x, y - game.p.y) * 0.3, 0); fx.push({ k: 'glow', x, y, t: 0.5 });
    if (Math.hypot(x - game.p.x, y - game.p.y) < 3 * TS) game.jolt = 1.2;
    for (const g of npcs) if (g.role && !g.hidden && Math.hypot(g.x - x, g.y - y) < 5 * TS) { g.stun = 6; g.sus = 0; g.st = g.st === 'panic' ? 'panic' : 'inv'; g.inv = { x, y }; g.look = -3; }
    for (const c of cams) if (Math.hypot(c.x - x, c.y - y) < 5 * TS) c.off = 10;
    const m = game.monster; if (m.alive && Math.hypot(m.x - x, m.y - y) < 6 * TS) { m.mode = 'flee'; m.fleeT = 7; G.audio.play('growl', 60, 0); }
    if (!S.flags.flashUsed) { S.flags.flashUsed = 1; ach('c4flash'); }
  }
  function dropRecorder() {
    const p = game.p; S.inv.recorder--; game.lure = { x: p.x, y: p.y, t: 14 }; G.audio.play('click'); api.popup('소음 녹음기를 내려놓았다', '#e8d8a0');
    for (const g of npcs) if (g.role === 'guard' && !g.hidden && g.st !== 'safe' && Math.hypot(g.x - p.x, g.y - p.y) < 9 * TS) { g.st = 'inv'; g.inv = { x: p.x, y: p.y }; g.look = -4; }
  }
  // ---- 사람 걷기 (회상과 같은 길찾기) ----
  const tileFree = (x, y) => !W.blockPx(x * TS + TS / 2, y * TS + TS / 2, 'player');
  function findPath(sx, sy, gx, gy) {
    if (sx === gx && sy === gy) return [];
    const Rr = 40, key = (x, y) => (x - sx + Rr) * 100 + (y - sy + Rr), prev = new Map(), q = [[sx, sy]];
    prev.set(key(sx, sy), -1); let found = false;
    for (let h = 0; h < q.length && q.length < 6000; h++) {
      const [x, y] = q[h]; if (x === gx && y === gy) { found = true; break; }
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + ax, ny = y + ay;
        if (Math.abs(nx - sx) > Rr || Math.abs(ny - sy) > Rr || prev.has(key(nx, ny))) continue;
        if (!(nx === gx && ny === gy) && !tileFree(nx, ny)) continue;
        prev.set(key(nx, ny), key(x, y)); q.push([nx, ny]);
      }
    }
    if (!found) return null;
    const out = []; let k = key(gx, gy);
    while (k !== key(sx, sy)) { out.push([Math.floor(k / 100) - Rr + sx, (k % 100) - Rr + sy]); k = prev.get(k); }
    return out.reverse();
  }
  function moveNpc(n, dt, spd) {
    if (n.hidden) return;
    let tx = n.tx, ty = n.ty;
    if (n.follow) { const L = n.follow; tx = L.x + Math.cos(n.fo) * 16; ty = L.y + Math.sin(n.fo) * 10 + 4; if (W.blockPx(tx, ty, 'player')) { tx = L.x; ty = L.y + 6; } }
    const d = Math.hypot(tx - n.x, ty - n.y);
    if (d > (n.follow ? 10 : 2.5)) {
      const stx = Math.floor(n.x / TS), sty = Math.floor(n.y / TS), gtx = Math.floor(tx / TS), gty = Math.floor(ty / TS);
      n.pathT = (n.pathT || 0) - dt;
      if (n.pathT <= 0 || n.pathG !== gtx + ',' + gty) { n.pathT = 0.7; n.pathG = gtx + ',' + gty; n.path = (Math.abs(stx - gtx) + Math.abs(sty - gty) > 1) ? findPath(stx, sty, gtx, gty) : null; }
      let wx = tx, wy = ty;
      if (n.path && n.path.length) { while (n.path.length && n.path[0][0] === stx && n.path[0][1] === sty) n.path.shift(); if (n.path.length > 1) { wx = n.path[0][0] * TS + TS / 2; wy = n.path[0][1] * TS + TS / 2; } }
      const dx = wx - n.x, dy = wy - n.y, dd = Math.hypot(dx, dy) || 1;
      const sp = (spd || (n.follow && d > 60 ? 80 : 48)) * dt, vx = dx / dd * Math.min(sp, dd), vy = dy / dd * Math.min(sp, dd), ox = n.x, oy = n.y;
      if (!W.blockPx(n.x + vx, n.y, 'player')) n.x += vx; if (!W.blockPx(n.x, n.y + vy, 'player')) n.y += vy;
      const mv = Math.hypot(n.x - ox, n.y - oy);
      if (mv < sp * 0.3) { n.stuck += dt; if (n.stuck > 4) { for (let k = 0; k < 20; k++) { const rx = tx + (Math.random() - 0.5) * 30, ry = ty + (Math.random() - 0.5) * 30; if (!W.blockPx(rx, ry, 'player')) { n.x = rx; n.y = ry; n.stuck = 0; n.path = null; break; } } } }
      else n.stuck = 0;
      n.f += mv / 26 * G.spr.WALK_N + 0.0001;
      if (!n.role) n.dir = Math.abs(vx) > Math.abs(vy) * 2 ? (vx < 0 ? 2 : 3) : Math.abs(vy) > Math.abs(vx) * 2 ? (vy < 0 ? 1 : 0) : vy > 0 ? (vx > 0 ? 4 : 5) : (vx > 0 ? 6 : 7);
    } else {
      n.f = 0; n.stuck = 0;
      if (!n.role) { const lk = n.look || (Math.hypot(game.p.x - n.x, game.p.y - n.y) < 60 ? game.p : null); if (lk) { const lx = lk.x - n.x, ly = lk.y - n.y; n.dir = Math.abs(lx) > Math.abs(ly) ? (lx < 0 ? 2 : 3) : (ly < 0 ? 1 : 0); } }
    }
  }

  FAC.step = function (dt) {
    const p = game.p, m = game.monster, api2 = game.api;
    FAC._autoT = (FAC._autoT || 0) + dt; if (FAC._autoT > 15) { FAC._autoT = 0; FAC.autosave(false); } // 15초마다 (안전할 때만) 자동 저장
    clock += dt; game.playT = (game.playT || 0) + dt;
    if (!p.hidden && !api2.freeAt(p.x, p.y)) game.unstick(p);
    if (!R) powerTick(dt);
    if (FAC._hold && timerObj) { timerObj.t -= dt; if (timerObj.t <= 0) holdDone(); }
    // 빛
    const lights = FAC.lights([]);
    if (m.alive) for (const s of lights) { if (s.r < 2 * TS) continue; const dm = Math.hypot(s.x - m.x, s.y - m.y); if (dm < 8 * TS && Math.random() < 0.2 * (1 - dm / (8 * TS)) + 0.03) s.k = (s.k || 1) * (0.5 + Math.random() * 0.3); }
    G.light.set(lights);
    G.light.ambient = R ? 0.35 : F && F.cfg && P.st !== 'off' ? F.cfg.amb : F && F.id === 'S' ? 0.55 : 0.02;
    // 숨기
    const locked = FAC.locked() || game.panel;
    if (p.hidden) {
      $('prompt').textContent = '숨어 있다 — E 나오기'; $('prompt').classList.remove('hidden');
      if (!locked && (I.hit('KeyE') || I.hit('KeyW') || I.hit('KeyS') || I.hit('KeyA') || I.hit('KeyD'))) { I.pressed.KeyE = false; game.unhide(); }
    } else if (!locked) {
      let mx = 0, my = 0;
      if (I.down('KeyW') || I.down('ArrowUp')) my -= 1; if (I.down('KeyS') || I.down('ArrowDown')) my += 1;
      if (I.down('KeyA') || I.down('ArrowLeft')) mx -= 1; if (I.down('KeyD') || I.down('ArrowRight')) mx += 1;
      const run = (I.down('ShiftLeft') || I.down('ShiftRight')) && p.sta > 5 && (mx || my), sp = run ? RUN : WALK;
      if (mx || my) {
        const L = Math.hypot(mx, my), ox = p.x, oy = p.y; api2.tryMove(p, mx / L * sp * dt, my / L * sp * dt);
        p.f = (p.f || 0) + Math.hypot(p.x - ox, p.y - oy) / 26 * G.spr.WALK_N + 0.0001;
        const nd = mx && my ? (my > 0 ? (mx > 0 ? 4 : 5) : (mx > 0 ? 6 : 7)) : mx ? (mx < 0 ? 2 : 3) : (my < 0 ? 1 : 0);
        if (nd >= 4 || p.dir < 4) { p.dir = nd; p.diagT = 0.1; } else { p.diagT = (p.diagT || 0) - dt; if (p.diagT <= 0) p.dir = nd; }
        p.stepT = (p.stepT || 0) - dt; if (p.stepT <= 0) { p.stepT = run ? 0.3 : 0.5; G.audio.play('step', run ? 20 : 60, 0); }
      } else p.f = 0;
      p.sta = G.clamp(p.sta + (run ? -22 : 14) * dt, 0, 100);
      p.noise = run ? 1 : (mx || my) ? 0.18 : 0;
      if (!R) {
        if (I.hit('KeyF') && S.flags.gotTorch) { p.lan.on = !p.lan.on; G.audio.play('click'); }
        if (I.hit('KeyR')) { if (S.inv.battery > 0 && p.lan.fuel < 95) { S.inv.battery--; p.lan.fuel = 100; G.audio.play('click'); api.popup('배터리를 갈았다', '#e8d8a0'); } else if (!S.inv.battery) api.popup('배터리가 없다', '#c8a890'); }
        if (I.hit('KeyQ')) { if (S.inv.sedative > 0) { S.inv.sedative--; p.food = Math.min(100, p.food + 45); p.sanity = Math.min(100, p.sanity + 20); G.audio.play('eat'); api.popup('진정제를 삼켰다', '#e8d8a0'); } else api.popup('진정제가 없다', '#c8a890'); }
        if (I.hit('Digit1')) { if (S.inv.flash > 0) throwFlash(); else api.popup('섬광탄이 없다 — 정비 작업대에서 만든다', '#c8a890'); }
        if (I.hit('Digit2')) { if (S.inv.recorder > 0) dropRecorder(); else api.popup('소음 녹음기가 없다 — 정비 작업대에서 만든다', '#c8a890'); }
        if (I.hit('Digit3') && S.inv.uvlight) { if (p.lan.fuel > 10 && !FAC.uvT) { FAC.uvT = 1.4; p.lan.fuel -= 10; G.audio.play('click'); } else if (p.lan.fuel <= 10) api.popup('배터리가 모자란다', '#c8a890'); }
      }
    } else p.f = 0;
    // 손전등 · 진정제 · 정신력
    if (!R) {
      if (p.lan.on && p.lan.fuel > 0) { p.lan.fuel = Math.max(0, p.lan.fuel - dt * 0.32); if (p.lan.fuel <= 0) { p.lan.on = false; api.popup('손전등이 꺼졌다 — R 배터리', '#c8a890'); } }
      if (F && F.id !== 'S') p.food = Math.max(0, p.food - dt * 0.11);
      const dark = G.light.at(p.x, p.y - 6, true) < 0.2 && !p.hidden && (P.st === 'off' || P.st === 'dead');
      if (dark) p.sanity = Math.max(0, p.sanity - dt * 1.6); else p.sanity = Math.min(100, p.sanity + dt * 0.8);
      if (p.food <= 0) p.sanity = Math.max(0, p.sanity - dt * 1.2);
      if (p.sanity <= 0 && !S.busy) { p.sanity = 50; faint(); }
      if (FAC.uvT) { FAC.uvT -= dt; if (FAC.uvT <= 0) FAC.uvT = 0; }
    }
    // 대사
    if (dlg.cur && performance.now() - (dlg.at || 0) < 1000) { FAC._clickNext = false; I.pressed.Space = false; if (!dlg.lock) game.autoSkip(dlg.at, document.getElementById('mdlg')); } // 뜬 지 1초가 지나야 넘길 수 있음
    else if (dlg.cur) { if (I.hit('Space') || FAC._clickNext || (!dlg.lock && game.autoSkip(dlg.at, document.getElementById('mdlg')))) { I.pressed.Space = false; FAC._clickNext = false; nextLine(); } }
    FAC._clickNext = false;
    // 사람들
    for (const n of npcs.slice()) { if (n.role) { if (!dlg.lock || n.st === 'panic') guardTick(n, dt); } else moveNpc(n, dt); }
    if (!dlg.lock) for (const c of cams) camTick(c, dt);
    if (F) floorEvents(dt);
    if (vans.length) vanTick(dt);
    if (R) rescueTick(dt);
    // 도구 효과
    for (const e of fx) { e.t -= dt; if (e.k === 'fl' && e.t <= 0) bang(e.x, e.y); }
    fx = fx.filter((e) => e.t > 0);
    if (game.lure) { game.lure.t -= dt; if (game.lure.t <= 0) game.lure = null; else { game._lureBeep = (game._lureBeep || 0) - dt; if (game._lureBeep <= 0) { game._lureBeep = 0.9; G.audio.play('step', Math.hypot(game.lure.x - p.x, game.lure.y - p.y), G.clamp((game.lure.x - p.x) / 200, -1, 1)); } } }
    // 목표
    let near = null, nd = 1e9;
    if (!p.hidden) for (const tg of targets.slice()) {
      const o = tg.who || tg; if (!o || o.hidden || (tg.when && !tg.when())) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (tg.reach && d < tg.r) { if (!dlg.lock) tg.reach(tg); continue; }
      const pr = tg.promptFn ? tg.promptFn() : tg.prompt;
      if (pr && d < tg.r + 6 && d < nd) { near = tg; nd = d; }
    }
    if (!p.hidden) {
      const el = $('prompt');
      if (near && !FAC.locked() && !game.panel) { el.textContent = near.promptFn ? near.promptFn() : near.prompt; el.classList.remove('hidden'); if (I.hit('KeyE')) { I.pressed.KeyE = false; near.act(near); } }
      else el.classList.add('hidden');
    }
    // 그것
    if (m.alive) MN.update(m, dt, game);
    api2.stepFx(dt);
    for (const q of game.puffs) { q.x += q.vx * dt; q.y += q.vy * dt; q.t -= dt; } game.puffs = game.puffs.filter((q) => q.t > 0);
    game.shake = Math.max(0, game.shake - dt * 8); game.flash = Math.max(0, (game.flash || 0) - dt * 2); game.jolt = Math.max(0, (game.jolt || 0) - dt * 3);
    const md = m.alive ? Math.hypot(m.x - p.x, m.y - p.y) : 1e9;
    game.danger = G.clamp(1 - md / 220, 0, 1);
    game._beat = (game._beat || 0) - dt;
    if (game.danger > 0.15 && game._beat <= 0) { game._beat = 1.1 - game.danger * 0.65; G.audio.play('heart'); }
    if (!R) hudTick();
    if (obj) { FAC._objT = (FAC._objT || 0) - dt; if (FAC._objT <= 0) { FAC._objT = 0.5; drawObj(); } }
  };
  // 관리청 장갑차: 차선을 따라 지나가며 전조등 · 탐조등으로 훑음
  let vans = [];
  function vanTick(dt) {
    if (!S.flags.vanOn) return;
    for (const v of vans) {
      if (v.t < 0) { v.t += dt; if (v.t >= 0) G.audio.play('lift', 200, 0); continue; }
      v.x += v.spd * dt * v.dir; v.sweep = (v.sweep || 0) + dt;
      if (v.x > v.x1) { v.x = v.x0; v.t = -v.gap; v.sus = 0; continue; }
      if (FAC.talking() || S.busy) continue;
      const head = { x: v.x + 30, y: v.y, a: 0, stun: 0 }, spot = { x: v.x + 10, y: v.y, a: Math.sin(v.sweep * 0.9) * 1.3 + (Math.sin(v.sweep * 0.37) > 0 ? 0.6 : -0.6), stun: 0 };
      const vis = Math.max(sees(head, 10, 0.45), sees(spot, 9, 0.22));
      if (vis > 0) { v.sus += dt * (1.2 + vis * 2); if (v.sus > 0.3 && !v.beep) { v.beep = true; G.audio.play('suspect', 60, 0); } } else { v.sus = Math.max(0, v.sus - dt * 0.6); if (v.sus < 0.1) v.beep = false; }
      if (v.sus >= 1) { v.sus = 0; v.x = v.x0; v.t = -v.gap; busted(null); }
    }
  }
  function faint() {
    if (S.busy) return; S.busy = true; api.fadeOut(); G.audio.play('thud');
    setTimeout(() => { S.busy = false; S.shadow = +(S.shadow + 0.01).toFixed(2); respawn('어둠 속에서 정신을 잃었다 — 진정제를 챙겨라'); }, 1000);
  }
  // 층마다 한 번 일어나는 일들 (대장의 흔적)
  function floorEvents() {
    const p = game.p;
    if (F.id === 'B4') {
      // 경비실 앞: 무전이 청소부를 불러냄
      if (!S.flags.radioHelp && !S.cards.white && S.flags.gotTorch && Math.hypot(p.x - F.pts.guardDoor.x, p.y - F.pts.guardDoor.y) < 7 * TS && !dlg.cur) {
        S.flags.radioHelp = 1; const g = npcs.find((n) => n.gid === 'g1' && !n.hidden);
        sayMore([['radio', '…경비실, 창고 쪽 이상 소음. 확인 바람.'], ['cleaner', '(투덜대며) 또 창고야.']]);
        if (g) { g.st = 'inv'; g.inv = F.nest; g.look = 0; g.invLong = 25; }
        setTimeout(() => sayMore([['me', '(…방금 그 무전. 상황실 목소리가 아니었다.)']]), 7000);
      }
      // 복도 카메라가 저절로 꺼짐
      if (!S.flags.helpCam && S.flags.gotTorch && cams[0] && Math.hypot(p.x - cams[0].x, p.y - cams[0].y) < 6 * TS && P.st === 'on') {
        S.flags.helpCam = 1; cams[0].dead = true; G.audio.play('static', 40, 0); api.popup('카메라 불빛이 혼자 꺼졌다', '#a8c8d8');
      }
    }
    if (F.id === 'B3' && !S.flags.b3door && S.flags.read_obs && !S.cards.blue) { /* 대장이 통제실 문을 잠깐 염 */
      if (Math.hypot(p.x - F.wx(47), p.y - F.wy(14)) < 3 * TS && !S.cards.white) { S.flags.b3door = 1; openDoor(F.ox + 47, F.oy + 12); api.popup('문이 혼자 열렸다', '#a8c8d8'); }
    }
  }

  // =====================================================================
  // 그리기 고리
  // =====================================================================
  FAC.darkness = () => (R ? null : F && F.cfg && P.st !== 'off' ? F.cfg.dark : F && F.id === 'S' ? 0.2 : P.st === 'on' || P.st === 'warn' ? 0.9 : 0.965); // 불이 켜진 격리동은 형광등 아래처럼 조금 더 보임
  FAC.lights = function (list) {
    const p = game.p;
    if (R) {
      for (const s of W.lights()) list.push(Object.assign(s, { flick: true }));
      if (R.heli) list.push({ x: R.heli.x, y: R.heli.y + 30, r: 4 * TS, col: [230, 240, 255], k: 0.9 });
      if (R.blink) { const ph = R.blink.t % 2.4, on = ph < 0.2 || (ph > 0.4 && ph < 0.6) || (ph > 0.8 && ph < 1.0) || (ph > 1.2 && ph < 1.8); if (on) list.push({ x: R.blink.x, y: R.blink.y, r: 1.4 * TS, col: [255, 200, 120], k: 0.9, vis: true }); }
      for (const f of game.flares) list.push({ x: f.x, y: f.y, r: 7 * TS, col: [255, 90, 70], flick: true, k: 1 });
    } else if (F) {
      if (P.st === 'on' || P.st === 'warn' || P.st === 'none') for (const l of F.lamps) list.push({ x: l.x, y: l.y, r: 4.1 * TS, col: [225, 235, 250], k: P.st === 'warn' && Math.random() < 0.35 ? 0.15 : 0.9 });
      if (P.st === 'off') for (const l of F.elamps) list.push({ x: l.x, y: l.y, r: 2.3 * TS, col: [255, 50, 40], k: 0.32, flick: true });
      for (const l of F.always) list.push(Object.assign({ flick: true }, l));
      if (FAC.spot) list.push({ x: FAC.spot.x, y: FAC.spot.y, r: 5 * TS, col: [240, 245, 255], k: 1 });
      for (const v of vans) if (v.t >= 0) { list.push({ x: v.x + 44, y: v.y, r: 4.5 * TS, col: [250, 245, 220], k: 0.95 }); const a = Math.sin((v.sweep || 0) * 0.9) * 1.3 + (Math.sin((v.sweep || 0) * 0.37) > 0 ? 0.6 : -0.6); list.push({ x: v.x + 10 + Math.cos(a) * 80, y: v.y + Math.sin(a) * 80, r: 3 * TS, col: [235, 240, 255], k: 0.9 }); }
      for (const n of npcs) if (!n.hidden && (n.key === 'cleaner' || n.key === 'chief') && (n.role ? n.st !== 'safe' : true) && !n.stunT) list.push({ x: n.x + Math.cos(n.a || 0) * 14, y: n.y - 6 + Math.sin(n.a || 0) * 10, r: 2.4 * TS, col: [235, 240, 255], k: 0.75 });
      if (byKey('han') && !byKey('han').hidden) { const h = byKey('han'); list.push({ x: h.x, y: h.y - 8, r: 3.4 * TS, col: [255, 190, 110], flick: true, k: 0.85 }); }
      for (const e of fx) if (e.k === 'glow') list.push({ x: e.x, y: e.y, r: 9 * TS * (e.t / 0.5), col: [255, 255, 255], k: 1 });
    }
    const bob = p.f ? 0 : G.breathBob(0.5);
    if (p.lan.on && p.lan.fuel > 0 && !p.hidden) list.push({ x: p.x, y: p.y - 8 - bob, r: (R ? 4.3 : 4.6) * TS * (1 + bob * 0.012) * (p.lan.fuel < 12 ? 0.7 + Math.random() * 0.2 : 1), col: R ? [255, 190, 110] : [240, 235, 215], flick: !!R, k: 0.95, hand: true });
    if (FAC.uvT) list.push({ x: p.x, y: p.y - 8, r: 4.2 * TS, col: [150, 90, 255], k: 0.9, uv: true });
    if (!p.hidden) list.push({ x: p.x, y: p.y - 6, r: 1.3 * TS, k: 0.5, vis: true }); // 숨으면 내 자리 둘레 빛도 꺼짐
    return list;
  };
  FAC.ents = function (ents, ctx, camX, camY, t) {
    const K = G.K;
    if (R && R.heli) ents.push({ y: 1e9, f: () => ctx.drawImage(pic.heli, Math.round(R.heli.x * K - camX - 60), Math.round((R.heli.y + 60) * K - camY - 45)) });
    if (!F) return addNpcs(ents, ctx, camX, camY);
    for (const q of props) if (q.floor === F.id && !q.hidden) { const im = pic[q.pic] || G.spr[q.pic] || (q.pic === 'bigCage0' ? G.spr.bigCage[S.flags.cageBroken ? 1 : 0] : null); if (im) ents.push({ y: q.y, f: () => ctx.drawImage(im, Math.round(q.x * K - camX - q.ox), Math.round(q.y * K - camY - q.oy)) }); }
    for (const it of items) if (!it.done) { const s = G.spr.icon[it.id]; if (s) ents.push({ y: it.y - 4, f: () => { const bob = Math.sin(t * 3 + it.x) * 1; ctx.drawImage(s, Math.round(it.x * K - camX - s.width / 2), Math.round(it.y * K - camY - s.height + bob)); } }); }
    for (const c of cams) ents.push({ y: c.y + 10, f: () => { const s = G.spr.camera; ctx.drawImage(s, Math.round(c.x * K - camX - s.width / 2), Math.round(c.y * K - camY - s.height / 2)); if (!c.dead && (P.st === 'on' || P.st === 'warn') && !c.off) { ctx.fillStyle = c.sus > 0.3 ? '#ff3a2a' : (Math.floor(t * 2) % 2 ? '#c83a2a' : '#501010'); ctx.fillRect(Math.round(c.x * K - camX) - 1, Math.round(c.y * K - camY) - 1, 2, 2); } } });
    for (const v of vans) if (v.t >= 0) ents.push({ y: v.y + 8, f: () => ctx.drawImage(pic.car2, Math.round(v.x * K - camX - 38), Math.round(v.y * K - camY - 30)) });
    if (game.lure) ents.push({ y: game.lure.y, f: () => { const s = G.spr.icon.recorder; if (s) ctx.drawImage(s, Math.round(game.lure.x * K - camX - s.width / 2), Math.round(game.lure.y * K - camY - s.height)); } });
    addNpcs(ents, ctx, camX, camY);
    // 크레디트 뒤: 벤치 옆에서 내 그림자가 혼자 일어섬
    if (FAC.shadowT != null) { FAC.shadowT += 1 / 60; const p = game.p, k = G.clamp((FAC.shadowT - 2) / 3, 0, 1); ents.push({ y: p.y + 1, f: () => { ctx.globalAlpha = 0.8; ctx.fillStyle = '#050308'; const X = Math.round(p.x * K - camX), Y = Math.round(p.y * K - camY); ctx.fillRect(X + 8, Y - 2, 18, 3); if (k > 0) { const h = Math.round(28 * k); ctx.fillRect(X + 18, Y - h, 6, h); ctx.fillRect(X + 17, Y - h - 6, 8, 7); if (k >= 1 && Math.floor(FAC.shadowT * 2) % 3) { ctx.fillStyle = '#e8e0d0'; ctx.fillRect(X + 19, Y - h - 3, 1, 1); ctx.fillRect(X + 22, Y - h - 3, 1, 1); } } ctx.globalAlpha = 1; } }); }
  };
  function addNpcs(ents, ctx, camX, camY) {
    const K = G.K;
    for (const n of npcs) {
      if (n.hidden) continue;
      ents.push({ y: n.y, f: () => {
        const set = sprOf(n.key, n.key !== 'kid'), s = set[n.dir][n.f ? 1 + (Math.floor(n.f) % G.spr.WALK_N) : 0];
        if (n.small) G.drawChar(ctx, s, Math.round(n.x * K - camX - 9), Math.round(n.y * K - camY - 23), !n.f, G.seedOf(n.key + (n.seed || '')), 19, 25);
        else G.drawChar(ctx, s, Math.round(n.x * K - camX - 12), Math.round(n.y * K - camY - 30), !n.f, G.seedOf(n.key + (n.seed || '')));
      } });
    }
  }
  function cone(ctx, x, y, a, r, fov, col) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y);
    for (let i = 0; i <= 10; i++) { const aa = a - fov + (2 * fov * i) / 10; ctx.lineTo(x + Math.cos(aa) * r, y + Math.sin(aa) * r); }
    ctx.closePath(); ctx.fill();
  }
  FAC.overlay = function (ctx, camX, camY, t) {
    const K = G.K, p = game.p;
    if (F && !R && F.id !== 'S') {
      // 시야 부채꼴
      for (const g of npcs) {
        if (!g.role || g.hidden || g.st === 'safe' || g.stun > 0 || g.stunT) continue;
        const lit = G.light.at(p.x, p.y - 6, true) > 0.22 || (p.lan.on && p.lan.fuel > 0);
        const X = g.x * K - camX, Y = (g.y - 6) * K - camY, r = g.range * TS * K * (lit ? 1 : 0.5);
        cone(ctx, X, Y, g.a, r, g.fov, g.sus > 0.5 ? 'rgba(255,70,50,0.12)' : g.sus > 0.05 ? 'rgba(255,200,80,0.09)' : 'rgba(210,225,255,0.045)');
        if (g.sus > 0.05) { ctx.font = '10px Galmuri9'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(g.sus > 0.5 ? '!' : '?', X + 1, Y - 27); ctx.fillStyle = g.sus > 0.5 ? '#ff5040' : '#ffd060'; ctx.fillText(g.sus > 0.5 ? '!' : '?', X, Y - 28); ctx.fillRect(X - 6, Y - 24, 12 * Math.min(1, g.sus), 2); ctx.textAlign = 'left'; }
      }
      for (const c of cams) { if (c.dead || c.off || !(P.st === 'on' || P.st === 'warn')) continue; cone(ctx, c.x * K - camX, c.y * K - camY, c.a, c.range * TS * K, 0.42, c.sus > 0.3 ? 'rgba(255,60,40,0.13)' : 'rgba(255,90,70,0.05)'); }
    }
    // 이름
    ctx.font = '9px Galmuri9'; ctx.textAlign = 'center';
    for (const n of npcs) {
      if (n.hidden || n.role || Math.hypot(n.x - p.x, n.y - p.y) > 70) continue;
      const X = Math.round(n.x * K - camX), Y = Math.round(n.y * K - camY - (n.small ? 27 : 35));
      void X; void Y; // 머리 위 이름표는 표시하지 않음
    }
    ctx.textAlign = 'left';
    if (dlg.lock) return;
    for (const tg of targets) {
      if (!tg.marker || (tg.when && !tg.when())) continue;
      const o = tg.who || tg; if (!o || o.hidden) continue;
      let X = o.x * K - camX, Y = o.y * K - camY - (tg.who ? 44 : 22) + Math.sin(t * 4) * 2;
      const off = X < 8 || Y < 8 || X > G.VW - 8 || Y > G.VH - 8;
      if (off) { const cx = G.VW / 2, cy = G.VH / 2, ax = X - cx, ay = Y - cy, k2 = Math.min((G.VW / 2 - 14) / Math.abs(ax || 1), (G.VH / 2 - 14) / Math.abs(ay || 1)); X = cx + ax * k2; Y = cy + ay * k2; const a = Math.atan2(ay, ax); ctx.fillStyle = 'rgba(232,195,90,0.85)'; for (let i = 0; i < 6; i++) ctx.fillRect(Math.round(X + Math.cos(a) * (i - 3) * 1.2), Math.round(Y + Math.sin(a) * (i - 3) * 1.2), 2 + (6 - i) * 0.5 | 0, 2); }
      else { ctx.fillStyle = '#000'; ctx.fillRect(Math.round(X) - 3, Math.round(Y) - 1, 7, 5); ctx.fillStyle = '#e8c35a'; ctx.fillRect(Math.round(X) - 2, Math.round(Y), 5, 1); ctx.fillRect(Math.round(X) - 1, Math.round(Y) + 1, 3, 1); ctx.fillRect(Math.round(X), Math.round(Y) + 2, 1, 1); }
    }
  };
  // 그것에게 잡힘: 죽지 않음. 기억 대신 그림자가 조금 더 늦어짐
  FAC.caught = function (m) {
    if (S.busy || FAC.talking() || FAC.inRoom(game.p)) return; S.busy = true;
    G.audio.play('scream'); game.shake = 6; game.flash = 1;
    S.shadow = +(S.shadow + 0.02).toFixed(2); m.mode = 'flee'; m.fleeT = 12;
    api.fadeOut();
    setTimeout(() => { S.busy = false; respawn('그것이 너를 만졌다 — 그림자 지연 ' + S.shadow.toFixed(2) + '초'); if (S.shadow >= 0.5 && !S.flags.half) { S.flags.half = 1; sayMore([['me', '…0.5초. 의무관이 말한 숫자다.'], ['me', '관리청이 나를 찾으면, 이제 해부대다.']]); } }, 1000);
  };
  // 흉내 목소리 (격리동): 잡아먹힌 사람들
  const FVOICE = [{ t: '막내야, 이쪽이야.', who: '— 미나의 목소리' }, { t: '이상 없음. 이상 없음.', who: '— 청소부의 목소리' }, { t: '문 열어 줄게. 나와.', who: '— 의무관의 목소리' }, { t: '엄마 여기 있어.', who: '— 누군가의 목소리' }, { t: '불 꺼. 들킨다.', who: '— 강의 목소리' }];
  FAC.invHTML = function () { // 가방 창에 붙는 격리동 물건 · 카드
    if (!S) return '';
    const it = Object.keys(S.inv || {}).filter((k) => S.inv[k] > 0).map((k) => `<div class="fac-it">${INAME[k] || k} × ${S.inv[k]}</div>`).join('');
    const CN = { white: '흰 카드', blue: '파란 카드', red: '빨간 카드', black: '검은 카드' };
    const cd = ['white', 'blue', 'red', 'black'].filter((c) => S.cards[c]).map((c) => `<div class="fac-it"><i class="cd ${c}"></i>${CN[c]}</div>`).join('');
    return `<div class="inv-h">격리동에서 주운 것</div><div class="fac-inv">${it || '<div class="fac-it dim">아직 없다</div>'}</div>` + (cd ? `<div class="inv-h">출입 카드</div><div class="fac-inv">${cd}</div>` : '') + '<div class="sub" style="margin-top:6px">R 배터리 · Q 진정제 · 1 섬광탄 · 2 녹음기 — 바깥에서 가져온 물건은 여기서는 쓸 수 없다</div>';
  };
  FAC.voice = function (m, d, pan) { const v = FVOICE[Math.floor(Math.random() * FVOICE.length)]; game.voiceText(v.t, v.who, d, pan); };

  // =====================================================================
  // 화면 표시
  // =====================================================================
  function hudFac(on, remove) {
    let el = $('fhud');
    if (!el) { el = document.createElement('div'); el.id = 'fhud'; document.body.appendChild(el); }
    document.body.classList.toggle('fac', !!on);
    el.classList.toggle('hidden', !on);
    if (remove) { el.remove(); document.body.classList.remove('fac'); }
  }
  let hudT = 0;
  function hudTick() {
    hudT -= 1 / 60; if (hudT > 0) return; hudT = 0.15;
    const el = $('fhud'); if (!el || !F) return;
    const p = game.p, bar = (v, col) => `<span class="fb"><i style="width:${Math.max(0, Math.min(100, v))}%;background:${col}"></i></span>`;
    const pw = P.st === 'on' ? `점등 · 전환까지 ${Math.max(0, Math.ceil(ON - P.t))}초` : P.st === 'warn' ? '<b class="warn">전력 전환 경고</b>' : P.st === 'off' ? `<b class="off">소등</b> · 점등까지 ${Math.max(0, Math.ceil(ON + WARN + OFF - P.t))}초` : P.st === 'dead' ? '<b class="off">전력 없음</b>' : '';
    const pwShow = S.flags.sched || P.st !== 'on' ? pw : P.st === 'on' ? '점등' : '';
    const inv = ['flash', 'recorder', 'hacker', 'battery', 'sedative'].filter((k) => S.inv[k]).map((k) => `${INAME[k]} ${S.inv[k]}`).join(' · ');
    const cards = ['white', 'blue', 'red', 'black'].filter((c) => S.cards[c]).map((c) => `<i class="cd ${c}"></i>`).join('');
    el.innerHTML = `<div class="fl">${F.name}</div>` + (pwShow ? `<div class="pw">${pwShow}</div>` : '') +
      (F.id !== 'S' ? `<div class="row">손전등 ${bar(p.lan.fuel, '#e8d8a0')}</div><div class="row">진정제 ${bar(p.food, '#8ac0e0')}</div><div class="row">정신 ${bar(p.sanity, '#b090e0')}</div>` : '') +
      (inv ? `<div class="row sm">${inv}${S.inv.uvlight ? ' · 자외선 (3)' : ''}</div>` : '') + (cards ? `<div class="row">${cards}</div>` : '') +
      (F.id !== 'S' ? `<div class="row sm">보안 등급 ${'■'.repeat(S.sec)}${'□'.repeat(5 - S.sec)} · 그림자 지연 ${S.shadow.toFixed(2)}초</div>` : '') +
      (F.id !== 'S' ? '<div class="row sm key">F 손전등 · R 배터리 · Q 진정제 · 1 섬광탄 · 2 녹음기 · E 상호작용 · Shift 달리기</div>' : '');
  }
  function css() {
    if ($('fac-css')) return;
    const st = document.createElement('style'); st.id = 'fac-css';
    st.textContent = `
body.fac #hud, body.fac #hot { display: none !important; }
#fhud { position: fixed; left: 14px; top: 12px; z-index: 6; font-family: Galmuri9, monospace; font-size: 12px; color: #d8d4c8; text-shadow: 0 1px 0 #000, 0 0 4px #000; pointer-events: none; min-width: 230px; }
#fhud .fl { font-size: 15px; color: #e8e2d0; letter-spacing: 1px; margin-bottom: 4px; }
#fhud .pw { margin-bottom: 6px; color: #a8c0d0; }
#fhud .pw .warn { color: #e0a060; } #fhud .pw .off { color: #e05a4a; }
#fhud .row { margin: 2px 0; display: flex; align-items: center; gap: 6px; }
#fhud .row.sm { font-size: 11px; color: #a8a498; } #fhud .row.key { color: #6a685e; margin-top: 6px; }
#fhud .fb { display: inline-block; width: 110px; height: 5px; background: rgba(0,0,0,0.6); border: 1px solid #3a3a34; }
#fhud .fb i { display: block; height: 100%; }
#fhud .cd { display: inline-block; width: 16px; height: 10px; border: 1px solid #222; margin-right: 2px; }
#fhud .cd.white { background: #e8e8e4; } #fhud .cd.blue { background: #3a6ad0; } #fhud .cd.red { background: #c83a32; } #fhud .cd.black { background: #18181a; border-color: #888; }
#mobj .or.timer { color: #e0a060; }
.fac-inv { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 4px 0 8px; font-size: 12px; } .fac-it { display: flex; align-items: center; gap: 5px; color: #d8d4c8; } .fac-it.dim { color: #6a6470; }
#panel .cd { display: inline-block; width: 16px; height: 10px; border: 1px solid #222; }
body.fac #mobj { left: auto; right: 14px; top: 14px; } /* 할 일 목록은 오른쪽 위 (왼쪽 위 상태창과 겹치지 않게) */
`;
    document.head.appendChild(st);
  }
  FAC._dbg = () => ({ S, F, P, npcs, targets, cams, dlg, skip: nextLine, busted, holdDone, cageBreak, spawnMonster, vans, doc });
})();
