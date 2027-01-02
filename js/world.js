// =====================================================================
// 세계: 끝없는 땅 (숲 · 사막 · 설원 · 호수 · 폐허). 다가가는 곳만 32×32칸씩 그때그때 만듦.
// 씨앗(seed)으로 똑같이 다시 만들고, 바뀐 칸만 저장
// =====================================================================
(function () {
  'use strict';
  const N = 65536, TS = G.TS, CS = 32, HOME = N / 2, RC = 28, MY0 = 49152; // MY0: 이 줄부터 남쪽은 땅속 갱도 (무월 광업소 안 · 끝없음) // N: 사실상 끝없음 (한쪽으로 3만 칸) · CS: 데이터 덩어리 · RC: 폐허 격자
  // 바닥
  const GR = { grass: 0, dirt: 1, floor: 2, water: 3, sand: 4, dune: 5, snow: 6, ice: 7, tile: 8, conc: 9, void: 10, asph: 11 };
  const GNAME = ['grass', 'dirt', 'floor', 'water', 'sand', 'dune', 'snow', 'ice', 'tile', 'conc', 'void', 'asph'];
  const BIOME = ['숲', '사막', '설원'];
  // 사물 정의: solid = 못 지나감, hide = 숨을 수 있음, hp = 캐는 횟수, drop = 얻는 것, light = 빛(칸), built = 지은 것
  const O = {
    1: { id: 'tree', name: '나무', solid: true, hp: 4, drop: { wood: 3 }, tool: '도끼질', after: 10, tall: true },
    2: { id: 'rock', name: '바위', solid: true, hp: 6, drop: { stone: 3 }, tool: '돌 깨기' },
    3: { id: 'bush', name: '덤불', hide: true, hp: 2, drop: { fiber: 2 }, tool: '풀 뜯기' },
    4: { id: 'berry', name: '산딸기 덤불', hide: true, hp: 1, drop: { berry: 3 }, tool: '열매 따기', after: 3, regrow: 4 },
    5: { id: 'scrap', name: '고철 더미', hp: 3, drop: { scrap: 2 }, tool: '뒤지기' },
    6: { id: 'barrel', name: '기름통', solid: true, hp: 2, drop: { oil: 2 }, tool: '기름 퍼내기' },
    7: { id: 'ruin', name: '무너진 벽', solid: true, wallish: true },
    8: { id: 'locker', name: '녹슨 사물함', solid: true, hide: true },
    9: { id: 'crate', name: '나무 상자', solid: true, hp: 2, drop: { wood: 1, scrap: 1 }, tool: '열어 보기', loot: true },
    10: { id: 'stump', name: '그루터기' },
    12: { id: 'sapling', name: '어린 나무', hp: 1, drop: { fiber: 1 }, tool: '뽑기' },
    11: { id: 'cactus', name: '선인장', solid: true, hp: 3, drop: { fiber: 2, berry: 1 }, tool: '선인장 베기' },
    20: { id: 'wall', name: '나무 벽', solid: true, built: true, bhp: 60, wallish: true },
    21: { id: 'door', name: '문', solid: true, door: true, built: true, bhp: 45 },
    22: { id: 'torch', name: '횃불', built: true, light: 4.5, fuel: 360, color: [255, 170, 80] },
    23: { id: 'campfire', name: '모닥불', solid: true, built: true, light: 6.5, fuel: 300, maxFuel: 600, refuel: 'wood', color: [255, 150, 60] },
    24: { id: 'lamp', name: '기름 램프', solid: true, built: true, light: 9, fuel: 500, maxFuel: 1000, refuel: 'oil', color: [255, 235, 170] },
    25: { id: 'trap', name: '덫', built: true, trap: true },
    26: { id: 'lure', name: '소음 미끼', built: true, lure: true },
    27: { id: 'bench', name: '작업대', solid: true, built: true },
    28: { id: 'lab', name: '연구대', solid: true, built: true },
    29: { id: 'bed', name: '침대', solid: true, built: true },
    30: { id: 'chest', name: '상자', solid: true, built: true },
    31: { id: 'uvlamp', name: '자외선 등', solid: true, built: true, light: 6, fuel: 400, maxFuel: 800, refuel: 'oil', color: [180, 130, 255], uv: true },
    32: { id: 'cage', name: '빛 감옥', solid: false, built: true, cage: true, light: 3, color: [200, 215, 255] },
    33: { id: 'truck', name: '관리청 트럭 잔해', solid: true, inspect: true, tall: true },
    34: { id: 'board', name: '마을 게시판', solid: true, inspect: true },
    35: { id: 'block', name: '관리청 트럭 잔해', solid: true, inspect: true },       // 큰 사물(트럭)이 차지하는 옆 칸 (그리지 않음)
    36: { id: 'sign', name: '마을 표지석', solid: true, inspect: true },
    37: { id: 'fence', name: '부서진 울타리', solid: true, hp: 2, drop: { wood: 1 }, tool: '뜯어내기' },
    38: { id: 'well', name: '마른 우물', solid: true, inspect: true },
    // 무월 광업소 (폐광산): 갱도 벽 · 광맥 · 화약 상자 · 광차 · 레일 · 갱목 · 안내판
    39: { id: 'minewall', name: '갱도 암벽', solid: true, wallish: true, pick: true, hp: 3, drop: { stone: 2 }, tool: '곡괭이질' },
    40: { id: 'coal', name: '석탄 광맥', solid: true, wallish: true, pick: true, hp: 3, drop: { coal: 2 }, tool: '곡괭이질' },
    41: { id: 'iron', name: '철광석 광맥', solid: true, wallish: true, pick: true, hp: 4, drop: { iron: 2 }, tool: '곡괭이질' },
    42: { id: 'copper', name: '구리 광맥', solid: true, wallish: true, pick: true, hp: 4, drop: { copper: 2 }, tool: '곡괭이질' },
    43: { id: 'sulfur', name: '유황 광맥', solid: true, wallish: true, pick: true, hp: 3, drop: { sulfur: 2 }, tool: '곡괭이질' },
    44: { id: 'silver', name: '은 광맥', solid: true, wallish: true, pick: true, hp: 5, drop: { silver: 1 }, tool: '곡괭이질' },
    45: { id: 'gold', name: '금 광맥', solid: true, wallish: true, pick: true, hp: 6, drop: { gold: 1 }, tool: '곡괭이질' },
    46: { id: 'powder', name: '화약 상자', solid: true, hp: 1, drop: { powder: 2 }, tool: '열어 보기' },
    47: { id: 'cart', name: '버려진 광차', solid: true, hp: 2, drop: { iron: 1, scrap: 2 }, tool: '뜯어내기' },
    48: { id: 'rail', name: '녹슨 레일' },
    49: { id: 'beam', name: '갱목', solid: true, wallish: true },
    50: { id: 'minesign', name: '광업소 안내판', solid: true, inspect: true },
    // 제4장 격리동 (관리청 지하): 벽 · 유리창 · 카드 문 · 환기구 · 단말기 · 정비 작업대 · 침대 · 서가 · 책상 · 계단 · 운반 카트
    51: { id: 'fwall', name: '콘크리트 벽', solid: true, wallish: true },
    52: { id: 'glass', name: '강화 유리', solid: true },
    53: { id: 'sdoor', name: '철문', solid: true, sdoor: true },
    54: { id: 'vent', name: '환기구' },
    55: { id: 'term', name: '단말기', solid: true },
    56: { id: 'fbench', name: '정비 작업대', solid: true },
    57: { id: 'fbed', name: '격리실 침대', solid: true },
    58: { id: 'fshelf', name: '서가', solid: true, wallish: true },
    59: { id: 'fdesk', name: '책상', solid: true },
    60: { id: 'stairs', name: '계단' },
    61: { id: 'fblock', name: '', solid: true },
    62: { id: 'fcart', name: '시신 운반 카트', solid: true, hide: true },
    63: { id: 'fill', name: '', solid: true, wallish: true },
    64: { id: 'monitors', name: '모니터 벽', solid: true, wallish: true },
    65: { id: 'fcrate', name: '보급 상자', solid: true },
    66: { id: 'flocker', name: '철제 사물함', solid: true, hide: true },
    67: { id: 'urn', name: '유골함 선반', solid: true, wallish: true },
    68: { id: 'car', name: '버려진 차', solid: true },
    69: { id: 'pole', name: '확성기 전봇대', solid: true },
    70: { id: 'bench2', name: '벤치', solid: true },
    71: { id: 'portal', name: '무월 광업소 갱구', solid: true, inspect: true },
    72: { id: 'shaft', name: '갱구 (밖으로)', solid: true, inspect: true },
    73: { id: 'ycart', name: '노란 인차', solid: true, hp: 2, drop: { iron: 1, scrap: 2 }, tool: '뜯어내기' }
  };
  const BUILD_ID = {}; for (const k in O) BUILD_ID[O[k].id] = +k;

  const W = G.world = { N, GR, O, BUILD_ID, BIOME, MY0 };
  W.cave = { x: HOME, y: MY0 + 24 }; // 갱도 안 입구 (여기로 들어오고, 여기서 나감)

  W.generate = function (seed, noVillage) {
    W.seed = seed; W.cells = new Map(); W.data = new Map(); W.chunks = new Map(); W.ruins = []; W.ruinCache = new Map(); W.pending = null;
    W.village = null; if (!noVillage) buildVillage(); // 칸을 만들기 전에 마을 자리부터 정함
    W.mine = null; if (!noVillage) buildMine();
    const c = HOME;
    W.homeRuin = buildRuin(c - 3, c - 3, 7, 6, null, true); W.ruins.push(W.homeRuin);
    // 시작 오두막 (가운데): 모닥불 · 침대 · 상자 · 작업대
    W.place(c, c + 4, 23); W.data.get(W.idx(c, c + 4)).fuel = 400;
    W.place(c - 2, c - 2, 29); W.place(c + 2, c - 2, 30); W.place(c + 2, c + 1, 27);
    const V = W.village; if (V) { W.place(V.cx, V.cy + 1, 23); W.data.get(W.idx(V.cx, V.cy + 1)).fuel = 0; } // 그날 밤 대원들이 둘러앉았던 모닥불 (꺼져 있음)
    for (const cell of W.cells.values()) cell.base = cell.o.slice(); // 처음 모습 (저장할 때 달라진 칸만 고르려고)
    W.spawn = { x: (c + 0.5) * TS, y: (c + 2.5) * TS };
    W.home = { x: c, y: c };
  };
  // 지형 종류: 아주 큰 노이즈로 숲 / 사막 / 설원. 시작 오두막 근처는 늘 숲
  W.biome = function (x, y) {
    if (y >= MY0) return 0; // 땅속
    if (W.forceTemperate && W.forceTemperate(x, y)) return 0; // 격리동 · 제5장 지역: 늘 보통 숲 (야자수 · 눈 소나무가 나오지 않게)
    const s = W.seed, dh = Math.hypot(x - HOME, y - HOME);
    // 좌표를 노이즈로 비틀어서 경계가 반듯한 직선이 아니라 구불구불하게
    const wx = x + (G.fbm(x / 45, y / 45, s + 221) - 0.5) * 80, wy = y + (G.fbm(x / 45, y / 45, s + 231) - 0.5) * 80;
    let t = G.fbm(wx / 120, wy / 120, s + 201) + (G.fbm(x / 9, y / 9, s + 211) - 0.5) * 0.07;
    const k = G.clamp((dh - 70) / 70, 0, 1); t = 0.5 + (t - 0.5) * k;
    return t > 0.585 ? 1 : t < 0.415 ? 2 : 0;
  };
  function groundAt(x, y, b) {
    const s = W.seed, lake = G.fbm(x / 26, y / 26, s + 5);
    if (b === 1) { if (lake < 0.21) return GR.water; if (lake < 0.255) return GR.grass; return GR.dune; } // 사막: 드문 오아시스
    if (b === 2) { if (lake < 0.3) return GR.ice; if (G.fbm(x / 9, y / 9, s + 3) > 0.73) return GR.dirt; return GR.snow; } // 설원: 호수는 얼음
    if (lake < 0.3) return GR.water;
    if (lake < 0.34) return GR.sand;
    if (G.fbm(x / 9, y / 9, s + 3) > 0.66) return GR.dirt;
    return GR.grass;
  }
  const isTrail = (x, y) => Math.abs(G.fbm(x / 24, y / 24, W.seed + 91) - 0.5) < 0.016;
  function treeCand(x, y, b, g) {
    const s = W.seed;
    if (b === 1) return g === GR.grass && G.hash(x, y, s + 7) < 0.2; // 오아시스 야자수
    if (g !== GR.grass && g !== GR.dirt && g !== GR.snow) return false;
    if (b === 0 && isTrail(x, y)) return false;
    if (G.fbm(x / 7, y / 7, s + 61) < 0.36) return false; // 숲 속 작은 빈터
    const forest = G.fbm(x / 20, y / 20, s + 9);
    const p = b === 2 ? (forest > 0.58 ? 0.42 : forest > 0.48 ? 0.24 : 0.05) : (forest > 0.62 ? 0.5 : forest > 0.5 ? 0.34 : 0.085);
    return G.hash(x, y, s + 7) < p;
  }
  const cactusC = (x, y) => G.hash(x, y, W.seed + 19) < 0.03;
  function rockC(x, y, b) {
    const h = G.hash(x, y, W.seed), rocky = G.fbm(x / 14, y / 14, W.seed + 17);
    return b === 1 ? (rocky > 0.7 && h < 0.12) || (h > 0.5 && h < 0.51) : (rocky > 0.72 && h < 0.1) || (h > 0.5 && h < 0.506);
  }
  // 32×32칸 하나 만들기
  function genCell(cx, cy, key) {
    const x0 = cx * CS, y0 = cy * CS, s = W.seed, g = new Uint8Array(CS * CS), o = new Uint8Array(CS * CS);
    if (y0 >= MY0) return finishCell(genCave(x0, y0, g, o), key);
    const PW = CS + 2, PH = CS + 1, B = new Uint8Array(PW * PH), GG = new Uint8Array(PW * PH), TC = new Uint8Array(PW * PH);
    for (let j = 0; j < PH; j++) for (let i = 0; i < PW; i++) { const x = x0 - 1 + i, y = y0 - 1 + j, b = W.biome(x, y), gr = groundAt(x, y, b), k = j * PW + i; B[k] = b; GG[k] = gr; TC[k] = treeCand(x, y, b, gr) ? 1 : 0; }
    for (let ly = 0; ly < CS; ly++) for (let lx = 0; lx < CS; lx++) {
      const x = x0 + lx, y = y0 + ly, pi = (ly + 1) * PW + lx + 1, li = ly * CS + lx, b = B[pi]; let gr = GG[pi];
      if (Math.hypot(x - HOME, y - HOME) < 8.5) { if (gr !== GR.dirt) gr = GR.grass; g[li] = gr; continue; } // 오두막 마당
      g[li] = gr;
      if (gr === GR.water || gr === GR.sand || gr === GR.ice) continue;
      if (b === 0 && isTrail(x, y)) { g[li] = GR.dirt; continue; } // 오솔길
      const h = G.hash(x, y, s);
      // 나무끼리 붙지 않게 (왼쪽 · 위 이웃이 나무 후보면 건너뜀) → 사이로 지나다닐 수 있음
      if (TC[pi] && !TC[pi - 1] && !TC[pi - PW] && !TC[pi - PW - 1] && !TC[pi - PW + 1]) { o[li] = 1; continue; }
      if (b === 1 && gr === GR.dune && cactusC(x, y) && !cactusC(x - 1, y) && !cactusC(x, y - 1) && !cactusC(x - 1, y - 1) && !cactusC(x + 1, y - 1)) { o[li] = 11; continue; }
      if (rockC(x, y, b) && !rockC(x - 1, y, b) && !rockC(x, y - 1, b)) { o[li] = 2; continue; } // 바위는 드문드문
      if (b === 0 ? (h > 0.6 && h < 0.64) || (G.fbm(x / 6, y / 6, s + 131) > 0.66 && h > 0.6 && h < 0.75) : (h > 0.6 && h < 0.625)) { o[li] = 3; continue; } // 덤불
      if (b === 0 && h > 0.7 && h < 0.712) o[li] = 4;
    }
    // 폐허 덮어쓰기
    const apply = (R) => { if (!R) return; for (const [ti, v] of R.tiles) { const tx = ti % N, ty = (ti - tx) / N; if (tx < x0 || ty < y0 || tx >= x0 + CS || ty >= y0 + CS) continue; const li = (ty - y0) * CS + tx - x0; g[li] = GR.floor; o[li] = v; } };
    for (let ry = Math.floor(y0 / RC); ry <= Math.floor((y0 + CS - 1) / RC); ry++) for (let rx = Math.floor(x0 / RC); rx <= Math.floor((x0 + CS - 1) / RC); rx++) apply(ruinAt(rx, ry));
    if (W.homeRuin) apply(W.homeRuin);
    if (W.village && Math.abs(x0 + CS / 2 - W.village.cx) < 60 && Math.abs(y0 + CS / 2 - W.village.cy) < 60) {
      for (const [ti, v] of W.village.tiles) { const tx = ti % N, ty = (ti - tx) / N; if (tx < x0 || ty < y0 || tx >= x0 + CS || ty >= y0 + CS) continue; o[(ty - y0) * CS + tx - x0] = v; }
      for (const [ti, v] of W.village.gnd) { const tx = ti % N, ty = (ti - tx) / N; if (tx < x0 || ty < y0 || tx >= x0 + CS || ty >= y0 + CS) continue; g[(ty - y0) * CS + tx - x0] = v; }
    }
    const M = W.mine;
    if (M && x0 + CS > M.x0 - 14 && x0 < M.x0 + M.w + 14 && y0 + CS > M.y0 - 14 && y0 < M.y0 + M.h + 14) {
      for (const [ti, v] of M.tiles) { const tx = ti % N, ty = (ti - tx) / N; if (tx < x0 || ty < y0 || tx >= x0 + CS || ty >= y0 + CS) continue; o[(ty - y0) * CS + tx - x0] = v; }
      for (const [ti, v] of M.gnd) { const tx = ti % N, ty = (ti - tx) / N; if (tx < x0 || ty < y0 || tx >= x0 + CS || ty >= y0 + CS) continue; g[(ty - y0) * CS + tx - x0] = v; }
    }
    return finishCell({ g, o }, key);
  }
  function finishCell(cell, key) {
    cell.base = cell.o.slice();
    const pe = W.pending && W.pending.get(key); // 불러온 저장에서 바뀐 칸
    if (pe) { for (let k = 0; k < pe.length; k += 2) cell.o[pe[k]] = pe[k + 1]; W.pending.delete(key); }
    return cell;
  }
  // ---------------- 땅속 갱도 (끝없이): 구불구불한 굴 + 군데군데 넓은 막장. 깊이(입구에서 먼 정도)에 따라 귀한 광맥 ----------------
  // 개미집: 12칸 격자마다 작은 방(노드) 하나, 이웃 방끼리 구불구불한 굴로 이음 (모든 방은 위 · 왼쪽 중 하나와 꼭 이어짐 + 덤 굴)
  const AG = 12;
  function antNode(i, j) {
    const s = W.seed, C = W.cave;
    const cx = Math.floor(C.x / AG), cy = Math.floor((C.y + 10) / AG);
    if (i === cx && j === cy) return { x: C.x, y: C.y + 10, r: 2.2 };
    return { x: i * AG + 3 + G.hash(i, j, s + 901) * (AG - 6), y: j * AG + 3 + G.hash(i, j, s + 907) * (AG - 6), r: 1.2 + G.hash(i, j, s + 911) * 2.2 };
  }
  const upParent = (i, j) => G.hash(i, j, W.seed + 919) < 0.5;
  const edgeR = (i, j) => !upParent(i + 1, j) || G.hash(i, j, W.seed + 929) < 0.3;
  const edgeD = (i, j) => upParent(i, j + 1) || G.hash(i, j, W.seed + 937) < 0.3;
  function segD(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = G.clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1); return Math.hypot(px - ax - dx * t, py - ay - dy * t); }
  function tunnelD(px, py, i, j, i2, j2) { // 두 방 사이 굴: 가운데가 옆으로 휜 꺾은선
    const A = antNode(i, j), B = antNode(i2, j2), h = G.hash(i + i2 * 7, j + j2 * 13, W.seed + 941) - 0.5;
    const mx = (A.x + B.x) / 2 + (B.y - A.y) * h * 0.6, my = (A.y + B.y) / 2 - (B.x - A.x) * h * 0.6;
    return Math.min(segD(px, py, A.x, A.y, mx, my), segD(px, py, mx, my, B.x, B.y));
  }
  const caveOpen = (x, y) => {
    const C = W.cave;
    if (y < MY0 + 3) return false;
    if (Math.hypot(x - C.x, (y - C.y - 3) * 1.2) < 5.2) return true; // 입구 방
    if (Math.abs(x - C.x) <= 1 && y > C.y && y <= C.y + 10) return true; // 입구에서 첫 방까지 본갱도
    const gi = Math.floor(x / AG), gj = Math.floor(y / AG);
    for (let j = gj - 1; j <= gj + 1; j++) for (let i = gi - 1; i <= gi + 1; i++) {
      const n = antNode(i, j); if (Math.hypot(x - n.x, (y - n.y) * 1.15) <= n.r + 0.3) return true;
      const w = 0.75 + G.hash(i, j, W.seed + 951) * 0.5; // 굴 너비 (반지름)
      if (edgeR(i, j) && tunnelD(x, y, i, j, i + 1, j) <= w) return true;
      if (edgeD(i, j) && tunnelD(x, y, i, j, i, j + 1) <= w) return true;
    }
    return false;
  };
  function genCave(x0, y0, g, o) {
    const s = W.seed, C = W.cave, P = CS + 2, open = new Uint8Array(P * P);
    for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) open[j * P + i] = caveOpen(x0 - 1 + i, y0 - 1 + j) ? 1 : 0;
    for (let ly = 0; ly < CS; ly++) for (let lx = 0; lx < CS; lx++) {
      const x = x0 + lx, y = y0 + ly, li = ly * CS + lx, pi = (ly + 1) * P + lx + 1;
      g[li] = GR.dirt;
      const h = G.hash(x, y, s + 771), dep = Math.hypot(x - C.x, y - C.y);
      if (open[pi]) { // 바닥: 드문드문 화약 상자 · 광차 · 고철 · 기름통 · 사물함
        if (dep < 6) continue;
        if (h < 0.004) o[li] = 46; else if (h < 0.0058) o[li] = 47; else if (h < 0.024) o[li] = 5; else if (h < 0.027) o[li] = 6; else if (h < 0.0278) o[li] = 8;
        continue;
      }
      let v = 39;
      const edge = open[pi - 1] || open[pi + 1] || open[pi - P] || open[pi + P];
      if (edge) {
        const vein = G.fbm(x / 5, y / 5, s + 781), q = G.hash(x, y, s + 791), d = G.clamp(dep / 260, 0, 1);
        if (vein > 0.56 || q < 0.12) {
          const t = G.hash(Math.floor(x / 4), Math.floor(y / 4), s + 797); // 광맥 한 덩이는 같은 종류
          const gold = 0.02 + 0.1 * d * d, silver = 0.04 + 0.12 * d, sulfur = 0.12, copper = 0.18;
          v = t < gold ? 45 : t < gold + silver ? 44 : t < gold + silver + sulfur ? 43 : t < gold + silver + sulfur + copper ? 42 : t < 0.72 ? 41 : 40;

        } else if (h > 0.985) v = 49; // 갱목
      }
      o[li] = v;
    }
    // 입구: 밖으로 나가는 갱구 + 본갱도 레일
    if (C.x >= x0 && C.x < x0 + CS && C.y >= y0 && C.y < y0 + CS) o[(C.y - y0) * CS + C.x - x0] = 72;
    for (let y = C.y + 2; y < C.y + 10; y++) if (C.x >= x0 && C.x < x0 + CS && y >= y0 && y < y0 + CS) o[(y - y0) * CS + C.x - x0] = 48;
    return { g, o };
  }
  // 무월리: 오두막 동쪽의 버려진 마을 (회상 속 마을과 같은 배치 — 집 다섯 채 · 광장 · 게시판 · 남쪽 길 끝의 트럭)
  function buildVillage() {
    const cx = HOME + 40, cy = HOME + 2, r = G.rng(((W.seed * 7 + 991) >>> 0) || 1), tiles = new Map(), gnd = new Map();
    const V = W.village = { cx, cy, R: 26, tiles, gnd, houses: [] };
    const setT = (x, y, o, g) => { const i = W.idx(x, y); if (o != null) tiles.set(i, o); if (g != null) gnd.set(i, g); };
    // 마을 터: 나무 · 바위를 걷어 내고 (덤불은 군데군데 남김) 물은 메움
    for (let y = cy - 26; y <= cy + 34; y++) for (let x = cx - 24; x <= cx + 24; x++) {
      const e = ((x - cx) / 24) ** 2 + ((y - cy - 4) / 30) ** 2; if (e > 1) continue;
      const gg = groundAt(x, y, 0), h = G.hash(x, y, W.seed + 515);
      setT(x, y, e > 0.7 && h < 0.12 ? 1 : h > 0.93 ? 3 : h > 0.91 ? 12 : 0, gg === GR.water || gg === GR.sand ? GR.grass : (h < 0.35 ? GR.dirt : null));
    }
    // 광장 + 남쪽으로 난 흙길
    for (let y = cy - 4; y <= cy + 5; y++) for (let x = cx - 5; x <= cx + 5; x++) if (Math.hypot(x - cx, (y - cy) * 1.1) < 5.5) setT(x, y, 0, GR.dirt);
    for (let y = cy + 3; y <= cy + 34; y++) for (let x = cx - 1; x <= cx + 1; x++) setT(x + Math.round(Math.sin(y * 0.2) * 1.2), y, 0, GR.dirt);
    // 무너진 집 다섯 채
    for (const [dx, dy, w, h] of [[-14, -10, 7, 6], [7, -11, 7, 6], [-15, 6, 7, 6], [8, 6, 7, 6], [-5, -21, 10, 7]]) {
      const x0 = cx + dx, y0 = cy + dy;
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1, door = y === y0 + h - 1 && x === x0 + (w >> 1);
        setT(x, y, edge && !door && r() > 0.16 ? 7 : 0, GR.floor);
      }
      const inner = () => W.idx(x0 + 1 + ((r() * (w - 2)) | 0), y0 + 1 + ((r() * (h - 2)) | 0));
      const put = (t) => { for (let k = 0; k < 8; k++) { const i = inner(); if (!tiles.get(i)) { tiles.set(i, t); return; } } };
      put(5); if (r() < 0.6) put(6); if (r() < 0.5) put(5);
      V.houses.push({ x0, y0, w, h, home: false, tiles: new Map() });
    }
    const H = V.houses;
    // 집 문 앞에서 광장까지 흙길
    for (const h of H) { let x = h.x0 + (h.w >> 1), y = h.y0 + h.h; for (let k = 0; k < 40 && Math.hypot(x - cx, y - cy) > 4; k++) { setT(x, y, 0, GR.dirt); if (r() < 0.5) setT(x + 1, y, 0, GR.dirt); if (Math.abs(x - cx) > Math.abs(y - cy)) x += Math.sign(cx - x); else y += Math.sign(cy - y); } }
    // 집마다 마당 울타리 (군데군데 빠짐)
    for (const h of H) { const fy = h.y0 + h.h + 2, fx0 = h.x0 - 1, fx1 = h.x0 + h.w; for (let x = fx0; x <= fx1; x++) if (x !== h.x0 + (h.w >> 1) && x !== h.x0 + (h.w >> 1) + 1 && r() > 0.3) setT(x, fy, 37); for (let y = h.y0 + h.h; y < fy; y++) { if (r() > 0.3) setT(fx0, y, 37); if (r() > 0.3) setT(fx1, y, 37); } }
    setT(cx - 3, cy - 2, 38); // 광장의 마른 우물
    tiles.set(W.idx(H[2].x0 + 1, H[2].y0 + 1), 8); // 아이가 숨어 있던 사물함
    for (const k of [0, 1, 3]) tiles.set(W.idx(H[k].x0 + H[k].w - 2, H[k].y0 + 1), 9); // 대원들이 뒤졌던 상자들
    tiles.set(W.idx(H[4].x0 + 2, H[4].y0 + 2), 9);
    // 게시판 · 표지석 · 트럭 잔해
    setT(cx + 4, cy + 4, 34); setT(cx + 3, cy + 15, 36);
    const tx = cx + 4, ty = cy + 33; setT(tx, ty, 33); // 회상 속에서 대원들이 트럭을 세운 자리 그대로 for (const ax of [-1, 1]) setT(tx + ax, ty, 35);
    V.truck = { x: tx, y: ty };
    for (const R of H) W.ruins.push(R);
  }

  // 무월 광업소: 오두막 서쪽 산자락의 폐광산. 밖에서는 바위산과 갱도 입구만 보이고, 들어가면 산이 걷힘
  // 갱도는 입구(남쪽)에서 북쪽으로 난 본갱도 + 좌우 곁갱도 + 막장(둥근 방). 깊이 들어갈수록 은 · 금
  function buildMine() {
    const ex = HOME - 40, ey = HOME + 6, tiles = new Map(), gnd = new Map(), key = (x, y) => y * N + x;
    const M = W.mine = { x0: ex - 10, y0: ey - 8, w: 21, h: 20, cx: ex, cy: ey, tiles, gnd, entrance: { x: ex, y: ey } };
    // 마당: 나무 · 바위를 걷고 흙바닥
    for (let y = ey - 7; y <= ey + 10; y++) for (let x = ex - 9; x <= ex + 9; x++) { const e = ((x - ex) / 9.5) ** 2 + ((y - ey - 1) / 9.5) ** 2; if (e > 1) continue; tiles.set(key(x, y), 0); if (y >= ey) gnd.set(key(x, y), G.hash(x, y, W.seed + 5) < 0.75 ? GR.dirt : GR.grass); }
    // 갱구 정면(7칸) 뒤쪽은 산: 보이지 않는 벽으로 막음, 가운데 아래가 입구
    for (let y = ey - 3; y <= ey; y++) for (let x = ex - 3; x <= ex + 3; x++) tiles.set(key(x, y), 61);
    tiles.set(key(ex, ey), 71);
    for (const [x, y] of [[ex - 6, ey - 4], [ex + 6, ey - 3], [ex - 5, ey - 6], [ex + 5, ey - 6], [ex - 7, ey - 1]]) tiles.set(key(x, y), 2); // 산자락 바위
    // 레일 두 줄: 가운데는 갱구로, 오른쪽엔 노란 인차가 줄지어 섬
    for (let y = ey + 1; y <= ey + 9; y++) tiles.set(key(ex, y), 48);
    for (let y = ey + 1; y <= ey + 8; y++) tiles.set(key(ex + 2, y), 48);
    for (const y of [ey + 2, ey + 3, ey + 4]) tiles.set(key(ex + 2, y), 73);
    tiles.set(key(ex - 3, ey + 2), 50); // 광업소 안내판
    tiles.set(key(ex - 2, ey + 4), 5); tiles.set(key(ex + 4, ey + 6), 6); // 고철 · 기름통
  }
  W.inMine = (x, y) => y >= MY0;
  W.inVillage = (x, y) => W.village && ((x - W.village.cx) / 24) ** 2 + ((y - W.village.cy - 4) / 30) ** 2 < 1;
  // 폐허: 28×28칸 격자마다 하나 있을 수도 (항상 같은 자리)
  function ruinAt(rx, ry) {
    const key = ry * 4096 + rx; if (W.ruinCache.has(key)) return W.ruinCache.get(key);
    let R = null; const r = G.rng((G.hash(rx, ry, W.seed + 333) * 4294967296) >>> 0);
    if (r() < 0.55) {
      const w = 6 + ((r() * 7) | 0), h = 5 + ((r() * 6) | 0), x0 = rx * RC + 1 + ((r() * (RC - w - 2)) | 0), y0 = ry * RC + 1 + ((r() * (RC - h - 2)) | 0);
      if (Math.hypot(x0 + w / 2 - HOME, y0 + h / 2 - HOME) > 20 && !(W.village && Math.hypot(x0 + w / 2 - W.village.cx, y0 + h / 2 - W.village.cy - 4) < 40) && !(W.mine && Math.hypot(x0 + w / 2 - W.mine.cx, y0 + h / 2 - W.mine.cy) < 36)) {
        let wet = 0; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const gg = groundAt(x, y, W.biome(x, y)); if (gg === GR.water || gg === GR.ice) wet++; }
        if (wet <= 3) R = buildRuin(x0, y0, w, h, r, false);
      }
    }
    W.ruinCache.set(key, R); if (R) W.ruins.push(R);
    return R;
  }
  // 바닥 + 둘레 벽(군데군데 무너짐) + 사물함 · 고철 · 기름통 · 상자
  function buildRuin(x0, y0, w, h, r, home) {
    const tiles = new Map(), R = { x0, y0, w, h, home: !!home, tiles };
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const i = W.idx(x, y), edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
      let v = 0;
      if (edge) { const doorway = (y === y0 + h - 1 && x === x0 + (w >> 1)) || (!home && r && r() < 0.18); if (!doorway) v = 7; }
      tiles.set(i, v);
    }
    if (home) return R;
    const put = (t, n) => { for (let k = 0; k < n; k++) { const i = W.idx(x0 + 1 + ((r() * (w - 2)) | 0), y0 + 1 + ((r() * (h - 2)) | 0)); if (!tiles.get(i)) tiles.set(i, t); } };
    put(8, r() < 0.7 ? 1 + (r() < 0.4 ? 1 : 0) : 0); put(5, 2 + ((r() * 3) | 0)); put(6, (r() * 3) | 0); put(9, 1 + ((r() * 2) | 0));
    return R;
  }

  // ---------------- 조회 ----------------
  function cellAt(x, y) { const k = (y >> 5) * 4096 + (x >> 5); let c = W.cells.get(k); if (!c) { c = genCell(x >> 5, y >> 5, k); W.cells.set(k, c); } return c; }
  W.idx = (x, y) => y * N + x;
  W.inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  W.ot = (x, y) => W.inside(x, y) ? cellAt(x, y).o[((y & 31) << 5) | (x & 31)] : 0;           // 칸의 사물
  W.ground_ = (x, y) => W.inside(x, y) ? cellAt(x, y).g[((y & 31) << 5) | (x & 31)] : GR.water; // 칸의 바닥
  W.o = (i) => { const x = i % N; return W.ot(x, (i - x) / N); };
  W.so = (i, v) => { const x = i % N, y = (i - x) / N; if (W.inside(x, y)) cellAt(x, y).o[((y & 31) << 5) | (x & 31)] = v; };
  W.def = (x, y) => O[W.ot(x, y)];
  W.setG = (x, y, v) => { if (W.inside(x, y)) cellAt(x, y).g[((y & 31) << 5) | (x & 31)] = v; }; // 바닥 바꾸기 (회상 속 마을을 지을 때)
  // 사람이 못 지나가는 칸 (문은 사람은 지나감)
  W.indoor = (p) => !G.game.memory && !G.game.fac && W.ground_(Math.floor(p.x / TS), Math.floor(p.y / TS)) === GR.floor;
  W.solid = function (x, y, who) {
    if (!W.inside(x, y)) return true;
    const i = y * N + x;
    if (W.ground_(x, y) === GR.water) return true;
    if (who === 'monster' && W.ground_(x, y) === GR.floor && !G.game.memory && !G.game.fac) return true; // 그것은 방(집 안)에 들어오지 못함
    const d = O[W.ot(x, y)];
    if (!d) return false;
    if (d.sdoor) return !(W.data.get(i) || {}).open; // 격리동 철문: 열려 있을 때만 지나감 (사람도 그것도)
    if (d.door) return who !== 'player' && !(W.data.get(i) || {}).open;
    return !!d.solid;
  };
  // 픽셀 단위로 막혔는지 (사람 이동용): 나무는 칸 전체가 아니라 줄기만 막음 → 나무 사이로 빠져나갈 수 있음
  W.blockPx = function (px, py, who) {
    const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
    if (!W.inside(tx, ty)) return true;
    const d = O[W.ot(tx, ty)], wet = W.ground_(tx, ty) === GR.water, lx = px - tx * TS, ly = py - ty * TS;
    if (d && d.id === 'tree' && !wet) return lx > 4.5 && lx < 11.5 && ly > 7;
    if (d && d.id === 'rock' && !wet) return lx > 2.5 && lx < 13.5 && ly > 5;
    if (d && d.id === 'cactus' && !wet) return lx > 4 && lx < 12 && ly > 7;
    if (d && d.id === 'campfire') return ((lx - 8) / 4.5) ** 2 + ((ly - 11) / 3) ** 2 < 1; // 모닥불은 가운데 돌무더기만 막음 (옆으로 비켜 지나갈 수 있게)
    return W.solid(tx, ty, who);
  };
  W.place = function (x, y, t, extra) {
    const i = y * N + x, d = O[t];
    W.so(i, t);
    if (d && d.built) W.data.set(i, Object.assign({ hp: d.bhp || 20, fuel: d.fuel || 0 }, extra || {}));
    W.dirty = true;
  };
  W.remove = function (x, y) { const i = y * N + x; W.so(i, 0); W.data.delete(i); W.dirty = true; };
  // 빛을 내는 지은 것들
  W.lights = function () {
    const out = [];
    for (const [i, dt] of W.data) {
      const d = O[W.o(i)]; if (!d || !d.light) continue;
      if (d.fuel && dt.fuel <= 0) continue;
      out.push({ x: (i % N + 0.5) * TS, y: (Math.floor(i / N) + 0.5) * TS, r: d.light * TS, col: d.color, uv: d.uv, i, vis: d.cage || undefined }); // 빛 감옥의 빛은 보이기만 함 (그것을 쫓지 않고 꾀어 들임)
    }
    return out;
  };

  // ---------------- 바닥 그리기 (16×16칸 덩어리를 미리 그려 둠) ----------------
  const CH = 16, RS = G.RS;
  const LANDPAL = { [GR.grass]: ['#27401f', '#2e4a24', '#355529'], [GR.dirt]: ['#3a2f24', '#46392b', '#30261d'], [GR.sand]: ['#463f31', '#514938', '#3c362a'], [GR.dune]: ['#6e5c3c', '#7a6644', '#62523a'], [GR.snow]: ['#a9b3bd', '#b6c0c9', '#9ca7b2'] };
  const WATERY = (g) => g === GR.water || g === GR.ice;
  function shore(x, tx, ty, gx, gy, gt) {
    const nb = []; // 둘레 8칸 중 물이 아닌 칸
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const g = W.ground_(gx + dx, gy + dy); if (!WATERY(g) || (gt === GR.water && g === GR.ice)) nb.push([dx, dy, g]); } // 물 옆 얼음도 땅처럼 섞음
    if (!nb.length) return;
    const im = x.getImageData(tx * RS, ty * RS, RS, RS), d = im.data, ice = gt === GR.ice, sd = W.seed || 0;
    const wet = ice ? [210, 222, 232] : [22, 34, 40], shallow = ice ? [128, 152, 172] : [26, 52, 70], hi = ice ? [226, 236, 244] : [52, 88, 108];
    for (let py = 0; py < RS; py++) for (let px = 0; px < RS; px++) {
      let best = 99, bg = 0;
      for (const [dx, dy, g] of nb) {
        let dist;
        if (dx && dy) { const cx2 = dx < 0 ? 0 : RS, cy2 = dy < 0 ? 0 : RS; dist = Math.hypot(px + 0.5 - cx2, py + 0.5 - cy2); }
        else if (dx) dist = dx < 0 ? px + 0.5 : RS - px - 0.5;
        else dist = dy < 0 ? py + 0.5 : RS - py - 0.5;
        if (dist < best) { best = dist; bg = g; }
      }
      if (best > 12) continue;
      const wx = gx * RS + px, wy = gy * RS + py;
      const t = 1.5 + G.noise(wx / 7, wy / 7, sd + 401) * 6 + G.noise(wx / 2.5, wy / 2.5, sd + 409) * 1.6; // 땅이 파고드는 깊이
      const j = (py * RS + px) * 4;
      let c = null;
      if (best < t) { const pal = LANDPAL[bg] || (bg === GR.ice ? ['#4f6a80', '#5a778e', '#46607a'] : ['#38373d', '#403f46', '#2f2e34']); const hx = pal[(G.hash(wx, wy, 7) * pal.length) | 0], n = parseInt(hx.slice(1), 16); c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; if (best > t - 1.2) c = c.map((v) => v * 0.72); } // 땅 (가장자리는 젖어서 어둡게)
      else if (best < t + 1.3) c = wet;
      else if (best < t + 4.5) { c = G.hash(wx, wy, 11) < 0.12 ? hi : shallow; }
      if (c) { d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; }
    }
    x.putImageData(im, tx * RS, ty * RS);
  }
  W.chunk = function (cx, cy) {
    const k = cx + ',' + cy; let c = W.chunks.get(k);
    if (c) { W.chunks.delete(k); W.chunks.set(k, c); return c; } // 최근에 쓴 것은 뒤로 (오래된 것부터 버림)
    if (W.chunks.size > 56) W.chunks.delete(W.chunks.keys().next().value);
    c = document.createElement('canvas'); c.width = c.height = CH * RS; const x = c.getContext('2d');
    for (let ty = 0; ty < CH; ty++) for (let tx = 0; tx < CH; tx++) {
      const gx = cx * CH + tx, gy = cy * CH + ty;
      const gt = W.ground_(gx, gy), name = GNAME[gt], set = G.spr.tile[name];
      x.drawImage(set[Math.floor(G.hash(gx, gy, 3) * set.length)], tx * RS, ty * RS);
      // 땅 종류 경계를 섞음 (풀 · 흙 · 모래 · 사막 · 눈이 칼같이 끊기지 않게)
      if (LANDPAL[gt]) {
        const rr = G.rng((gx * 2654435761) ^ (gy * 40503) ^ 9);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const other = W.ground_(gx + dx, gy + dy), col = LANDPAL[other];
          if (other === gt || !col) continue;
          for (let k = 0; k < 40; k++) {
            const d = Math.pow(rr(), 2) * RS * 0.45, along = rr() * RS;
            const X = dx < 0 ? d : dx > 0 ? RS - 1 - d : along, Y = dy < 0 ? d : dy > 0 ? RS - 1 - d : along;
            x.fillStyle = col[(rr() * 3) | 0]; x.fillRect(tx * RS + (X | 0), ty * RS + (Y | 0), rr() < 0.4 ? 2 : 1, 1);
          }
        }
      }
      // 물가: 흙 경계처럼 픽셀 단위로 구불구불하게 (땅이 물 안쪽으로 들쭉날쭉 파고들고, 젖은 테두리 · 얕은 물)
      if (gt === GR.water || gt === GR.ice) shore(x, tx, ty, gx, gy, gt);
    }
    // 2단계: 색 번짐 (부드러운 원으로 겹쳐 칠해서 칸 모양이 안 보이게) — 덩어리 바깥 한 칸까지 계산
    const blot = (px0, py0, r0, rgba) => { const gr = x.createRadialGradient(px0, py0, 0, px0, py0, r0); gr.addColorStop(0, rgba); gr.addColorStop(1, rgba.replace(/[\d.]+\)$/, '0)')); x.fillStyle = gr; x.fillRect(px0 - r0, py0 - r0, r0 * 2, r0 * 2); };
    for (let ty = -1; ty <= CH; ty++) for (let tx = -1; tx <= CH; tx++) {
      const gx = cx * CH + tx, gy = cy * CH + ty, gt = W.ground_(gx, gy);
      const mx = tx * RS + RS / 2, my = ty * RS + RS / 2, sd = (W.seed || 0);
      if (gt === GR.dune || gt === GR.snow) { // 사막 · 설원: 밝고 어두운 얼룩 (모래 언덕 · 눈 그림자)
        const v = G.fbm(gx / 6, gy / 6, sd + 71);
        if (gt === GR.dune) { if (v > 0.57) blot(mx, my, RS * 1.4, `rgba(200,170,110,${Math.min(0.16, (v - 0.57) * 0.5).toFixed(3)})`); else if (v < 0.42) blot(mx, my, RS * 1.4, `rgba(60,40,20,${Math.min(0.18, (0.42 - v) * 0.55).toFixed(3)})`); }
        else { if (v > 0.57) blot(mx, my, RS * 1.4, `rgba(240,246,255,${Math.min(0.16, (v - 0.57) * 0.5).toFixed(3)})`); else if (v < 0.42) blot(mx, my, RS * 1.4, `rgba(60,80,120,${Math.min(0.2, (0.42 - v) * 0.6).toFixed(3)})`); }
        let nt = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (W.ot(gx + dx, gy + dy) === 1) nt++;
        if (nt > 1 && gt === GR.snow) blot(mx, my, RS * 1.3, `rgba(40,60,90,${Math.min(0.2, nt * 0.03).toFixed(3)})`);
        continue;
      }
      if (gt !== GR.grass && gt !== GR.dirt) continue;
      const warm = G.fbm(gx / 16, gy / 16, sd + 81), v = G.fbm(gx / 6, gy / 6, sd + 71);
      if (warm > 0.56) blot(mx, my, RS * 1.4, `rgba(175,165,60,${Math.min(0.14, (warm - 0.56) * 0.45).toFixed(3)})`);
      else if (warm < 0.42) blot(mx, my, RS * 1.4, `rgba(20,70,80,${Math.min(0.14, (0.42 - warm) * 0.5).toFixed(3)})`);
      if (gt === GR.grass && v > 0.58) blot(mx, my, RS * 1.2, `rgba(150,190,90,${Math.min(0.12, (v - 0.58) * 0.4).toFixed(3)})`);
      else if (gt === GR.grass && v < 0.4) blot(mx, my, RS * 1.2, `rgba(5,20,8,${Math.min(0.18, (0.4 - v) * 0.55).toFixed(3)})`);
      let nt = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (W.ot(gx + dx, gy + dy) === 1) nt++;
      if (nt > 1) blot(mx, my, RS * 1.3, `rgba(28,18,6,${Math.min(0.22, nt * 0.028).toFixed(3)})`);
    }
    // 3단계: 낙엽 · 장식
    for (let ty = 0; ty < CH; ty++) for (let tx = 0; tx < CH; tx++) {
      const gx = cx * CH + tx, gy = cy * CH + ty, gt = W.ground_(gx, gy);
      // 나무 밑: 낙엽 · 잔가지 · 솔잎
      // 사막 · 설원 장식
      if ((gt === GR.dune || gt === GR.snow) && !W.ot(gx, gy) && G.decor !== false && gy < MY0) {
        const D = G.spr.decor, sd = W.seed || 0, dens = G.fbm(gx / 5, gy / 5, sd + 101);
        const put = (ds, k, flip) => { const X = tx * RS + ((G.hash(gx, gy, 32 + k * 9) * (RS - ds.width + 4)) | 0) - 2, Y = ty * RS + ((G.hash(gx, gy, 33 + k * 9) * (RS - ds.height + 4)) | 0) - 2; if (flip) { x.save(); x.translate(X * 2 + ds.width, 0); x.scale(-1, 1); x.drawImage(ds, X, Y); x.restore(); } else x.drawImage(ds, X, Y); };
        const n = dens > 0.6 ? 2 : G.hash(gx, gy, 59) < 0.45 ? 1 : 0;
        for (let k = 0; k < n; k++) {
          const h = G.hash(gx, gy, 31 + k * 9), j = (h * 997 | 0);
          let ds = null;
          if (gt === GR.dune) ds = h < 0.5 ? D.dry[j % 3] : h < 0.65 ? D.pebble[0] : h < 0.72 ? D.twig[j % 2] : h < 0.76 ? D.bone[j % 2] : null;
          else ds = h < 0.5 ? D.snowtuft[j % 3] : h < 0.62 ? D.twig[j % 2] : h < 0.74 ? D.mound[j % 2] : h < 0.78 ? D.pebble[0] : null;
          if (ds) put(ds, k, G.hash(gx, gy, 88 + k) < 0.5);
        }
        const big = G.hash(gx, gy, 123);
        if (gt === GR.dune && big < 0.004) put(D.skull[0], 7, big < 0.002);
        if (gt === GR.snow && big < 0.004) put(D.snowlog[0], 7, big < 0.002);
        if (gt === GR.snow && big > 0.99) { // 짐승 발자국
          const rr = G.rng((gx * 9176) ^ (gy * 7121)), ang = rr() * Math.PI, cs2 = Math.cos(ang), sn = Math.sin(ang);
          x.fillStyle = 'rgba(80,95,120,0.55)'; for (let i = -5; i <= 5; i++) { const X = tx * RS + 12 + cs2 * i * 3 + (i % 2 ? sn * 2 : -sn * 2), Y = ty * RS + 12 + sn * i * 3 + (i % 2 ? -cs2 * 2 : cs2 * 2); x.fillRect(X | 0, Y | 0, 2, 1); }
        }
      }
      if ((gt === GR.grass || gt === GR.dirt) && !W.ot(gx, gy)) {
        let nearT = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (W.ot(gx + dx, gy + dy) === 1) nearT++;
        if (nearT) {
          const rr = G.rng((gx * 73856093) ^ (gy * 19349663) ^ 5), cols = ['#5a4422', '#6e5226', '#3e3418', '#2f4a24', '#7a5a2a', '#24361f'];
          for (let i = 0; i < 10 + nearT * 6; i++) { const X = tx * RS + rr() * RS, Y = ty * RS + rr() * RS; x.fillStyle = cols[(rr() * cols.length) | 0]; x.fillRect(X | 0, Y | 0, rr() < 0.3 ? 2 : 1, 1); }
          if (rr() < 0.35) x.drawImage(G.spr.decor.twig[(rr() * 2) | 0], tx * RS + (rr() * 10 | 0), ty * RS + (rr() * 18 | 0));
        }
      }
      // 땅 장식: 지역마다 밀도가 다름 (무성한 풀숲 · 맨땅 · 한 가지 색 꽃밭이 뭉쳐 나옴)
      if ((gt === GR.grass || gt === GR.dirt) && !W.ot(gx, gy) && G.decor !== false && gy < MY0) {
        const D = G.spr.decor, sd = W.seed || 0;
        const dens = G.fbm(gx / 5, gy / 5, sd + 101), flowerF = G.fbm(gx / 7, gy / 7, sd + 111), flowerCol = Math.floor(G.hash(Math.floor(gx / 9), Math.floor(gy / 9), sd + 7) * 3);
        const n = gt === GR.dirt ? (dens > 0.55 ? 2 : 1) : dens > 0.62 ? 4 : dens > 0.5 ? 2 : dens > 0.4 ? 1 : (G.hash(gx, gy, 59) < 0.4 ? 1 : 0);
        const put = (ds, k, flip) => { const X = tx * RS + ((G.hash(gx, gy, 32 + k * 9) * (RS - ds.width + 4)) | 0) - 2, Y = ty * RS + ((G.hash(gx, gy, 33 + k * 9) * (RS - ds.height + 4)) | 0) - 2; if (flip) { x.save(); x.translate(X * 2 + ds.width, 0); x.scale(-1, 1); x.drawImage(ds, X, Y); x.restore(); } else x.drawImage(ds, X, Y); };
        for (let k = 0; k < n; k++) {
          const h = G.hash(gx, gy, 31 + k * 9), pick = (arr) => arr[(G.hash(gx, gy, 77 + k) * arr.length) | 0];
          let ds = null;
          if (gt === GR.grass) {
            if (flowerF > 0.6 && h < 0.65) ds = D.flower[flowerCol]; // 꽃밭
            else if (dens > 0.62) ds = h < 0.55 ? D.tall[(h * 997 | 0) % 2] : h < 0.7 ? D.fern[(h * 997 | 0) % 2] : pick(D.tuft); // 무성한 풀숲
            else if (h < 0.05) ds = D.fern[(h * 997 | 0) % 2]; else if (h < 0.08) ds = D.shroom[(h * 997 | 0) % 3]; else if (h < 0.13) ds = D.flower[(h * 997 | 0) % 3];
            else if (h < 0.24) ds = D.clover[(h * 997 | 0) % 2]; else if (h < 0.3) ds = D.tall[(h * 997 | 0) % 2]; else ds = pick(D.tuft);
          } else { if (h < 0.2) ds = D.pebble[0]; else if (h < 0.75) ds = pick(D.tuft); else ds = D.twig[(h * 997 | 0) % 2]; }
          if (ds) put(ds, k, G.hash(gx, gy, 88 + k) < 0.5);
        }
        // 드문 큰 볼거리: 쓰러진 통나무 · 이끼 낀 납작돌 · 물웅덩이
        const big = G.hash(gx, gy, 123);
        if (big < 0.0035) put(D.log[(big * 9999 | 0) % 2], 7, big < 0.0017);
        else if (big < 0.012) put(D.flat[(big * 9999 | 0) % 2], 7, false);
        else if (big < 0.016 && gt === GR.grass && dens < 0.45) put(D.puddle[(big * 9999 | 0) % 2], 7, false);
      }
    }
    G.hdMark(c); W.chunks.set(k, c); return c;
  };
  W.drawGround = function (ctx, camX, camY) {
    const c0 = Math.floor(camX / (CH * RS)), r0 = Math.floor(camY / (CH * RS));
    const c1 = Math.floor((camX + G.VW) / (CH * RS)), r1 = Math.floor((camY + G.VH) / (CH * RS));
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) ctx.drawImage(W.chunk(cx, cy), Math.round(cx * CH * RS - camX), Math.round(cy * CH * RS - camY));
  };
  // 나무 종류 (칸마다 항상 같게)
  W.treeKind = function (tx, ty) {
    const b = W.biome(tx, ty);
    if (b === 2) return G.hash(tx, ty, 77) < 0.12 ? 'snowdead' : 'snowpine';
    if (b === 1) return 'palm';
    const s = W.seed || 0, h = G.hash(tx, ty, 77), zone = G.fbm(tx / 28, ty / 28, s + 41), wet = G.fbm(tx / 18, ty / 18, s + 53);
    if (h < 0.07) return 'dead';
    if (h > 0.93) return 'broken';
    if (h > 0.8) return 'bent';
    if (h > 0.75) return 'fork';
    if (W.ground_(tx, ty) === W.GR.floor || W.ground_(tx, ty + 1) === W.GR.floor) return 'dead';
    if (zone > 0.56) return 'pine';
    if (wet > 0.6 && h < 0.7) return 'birch';
    return h < 0.12 ? 'pine' : 'oak';
  };
  // 사물 하나 그리기 (발밑 기준)
  // 칸마다 정해진 위치 흔들기 · 좌우 뒤집기 (그리기와 쓰러지는 효과가 같은 값을 씀)
  function jit(tx, ty) { return { jx: Math.round((G.hash(tx, ty, 21) - 0.5) * 14), jy: Math.round((G.hash(tx, ty, 22) - 0.5) * 8), flip: G.hash(tx, ty, 23) < 0.5 }; }
  // 큰 나무 그림을 줄인 것 (자라는 중인 어린 나무)
  const smallCache = new Map();
  function small(src, k) {
    const key = src; let m = smallCache.get(key); if (!m) smallCache.set(key, m = {});
    if (m[k]) return m[k];
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k));
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, c.width, c.height); return (m[k] = c);
  }
  // 나무 · 바위가 지금 그려지는 모습 (쓰러짐 · 부서짐 효과용): 그림과 화면(월드 픽셀) 위치
  W.lookOf = function (tx, ty) {
    const k = W.ot(tx, ty), d = O[k]; if (!d) return null;
    const S = G.spr, v = Math.floor(G.hash(tx, ty, 9) * 3); let s = null;
    let kind = null; if (d.id === 'tree') { kind = W.treeKind(tx, ty); const set = S.trees[kind]; s = set[v % set.length]; }
    else if (d.id === 'rock') { const b = W.biome(tx, ty), set = b === 1 ? S.rockSand : b === 2 ? S.rockSnow : S.rock; s = set[Math.floor(G.hash(tx, ty, 13) * set.length)]; }
    if (!s) return null;
    const j = jit(tx, ty), bx = tx * RS, by = (ty + 1) * RS;
    return { s, kind, flip: j.flip, x: Math.round(bx + (RS - s.width) / 2) + j.jx, y: Math.round(by - s.height) + j.jy };
  };
  // 나무를 자르는 높이 (그림 맨 아래에서 위로 몇 픽셀): 뿌리 · 밑동 퍼진 곳 바로 위. 부러진 나무는 누운 통나무 위
  const CUT = { oak: 18, bent: 18, fork: 20, birch: 15, pine: 8, snowpine: 8, dead: 10, snowdead: 10, broken: 19, palm: 10 };
  const RING = { birch: ['#e2cc9c', '#c4a878'], dead: ['#8a8070', '#6a6254'], snowdead: ['#8a8070', '#6a6254'], pine: ['#b07a48', '#8a5a34'], snowpine: ['#b07a48', '#8a5a34'], palm: ['#b09a68', '#8a7650'] };
  const cutCache = new Map();
  // 나무 그림을 잘린 자리에서 둘로 나눔: 넘어가는 윗부분 + 남는 그루터기(아랫부분 + 나이테)
  W.treeCut = function (s, kind) {
    let r = cutCache.get(s); if (r) return r;
    const w = s.width, h = s.height, cut = Math.min(h - 4, CUT[kind] || 16), cy = h - cut;
    const d = s.getContext('2d').getImageData(0, 0, w, h).data, A = (x, y) => d[(y * w + x) * 4 + 3];
    // 잘린 줄에서 줄기 폭 (가운데 가장 가까운 덩어리)
    let x0 = -1, x1 = -1; const mid = w / 2; let best = 1e9;
    for (let X = 0; X < w; X++) if (A(X, cy) > 200) { let e = X; while (e + 1 < w && A(e + 1, cy) > 200) e++; const c = (X + e) / 2; if (Math.abs(c - mid) < best) { best = Math.abs(c - mid); x0 = X; x1 = e; } X = e; }
    if (x0 < 0) { x0 = Math.floor(mid) - 2; x1 = x0 + 4; }
    const solid = (c) => { const x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height); for (let i = 3; i < im.data.length; i += 4) if (im.data[i] < 200) im.data[i] = 0; x.putImageData(im, 0, 0); }; // 땅 그림자는 지움
    const top = document.createElement('canvas'); top.width = w; top.height = cy; top.getContext('2d').drawImage(s, 0, 0, w, cy, 0, 0, w, cy); solid(top);
    const st = document.createElement('canvas'); st.width = w; st.height = cut + 2; const sx = st.getContext('2d');
    sx.fillStyle = 'rgba(0,0,0,0.3)'; sx.beginPath(); sx.ellipse((x0 + x1) / 2 + 1, cut + 2 - 2, (x1 - x0) / 2 + 5, 2.5, 0, 0, Math.PI * 2); sx.fill(); // 작은 그림자
    const low = document.createElement('canvas'); low.width = w; low.height = cut; low.getContext('2d').drawImage(s, 0, cy, w, cut, 0, 0, w, cut); solid(low);
    sx.drawImage(low, 0, 2);
    const [ring, ringD] = RING[kind] || ['#c8a070', '#94704a'], rw = (x1 - x0 + 1) / 2, rcx = (x0 + x1 + 1) / 2;
    for (let Y = -2; Y <= 2; Y++) for (let X = x0; X <= x1; X++) { const dx = (X + 0.5 - rcx) / rw, dy = Y / 2.2; const e = dx * dx + dy * dy; if (e > 1) continue; sx.fillStyle = e > 0.6 ? ringD : (Math.round(Math.sqrt(e) * 4) % 2 ? ringD : ring); sx.fillRect(X, 2 + Y, 1, 1); }
    if (kind && kind.startsWith('snow')) { sx.fillStyle = '#e6edf2'; sx.fillRect(Math.round(rcx - rw * 0.6), 1, Math.max(2, Math.round(rw * 1.1)), 2); }
    r = { top, stump: st, cut, cx: rcx }; cutCache.set(s, r); return r;
  };
  W.drawObj = function (ctx, tx, ty, camX, camY, t) {
    const i = ty * N + tx, k = W.ot(tx, ty), d = O[k]; if (!d) return;
    const dt = W.data.get(i) || {};
    const bx = tx * RS - camX, by = (ty + 1) * RS - camY;
    const v = Math.floor(G.hash(tx, ty, 9) * 3);
    let s = null;
    const S = G.spr, fr = Math.floor(t * 8 + i) % 3;
    switch (d.id) {
      case 'tree': { const set = S.trees[W.treeKind(tx, ty)]; s = set[v % set.length]; break; }
      case 'sapling': { const st = dt.st || 0; if (st < 2) s = (st ? S.sapling : S.sprout)[v % 2]; else { const set = S.trees[W.treeKind(tx, ty)]; s = small(set[v % set.length], st === 2 ? 0.5 : 0.72); } break; }
      case 'rock': { const b = W.biome(tx, ty), set = b === 1 ? S.rockSand : b === 2 ? S.rockSnow : S.rock; s = set[Math.floor(G.hash(tx, ty, 13) * set.length)]; break; }
      case 'bush': { const b = W.biome(tx, ty); s = (b === 1 ? S.drybush : b === 2 ? S.snowbush : S.bush)[v % 2]; break; }
      case 'cactus': s = S.cactus[v % 3]; break;
      case 'berry': s = (dt.empty ? S.bush : S.berry)[v % 2]; break;
      case 'scrap': s = S.scrap; break; case 'barrel': s = S.barrel; break;
      case 'ruin': s = S.ruin[v % 3]; break; case 'locker': s = S.locker; break; case 'crate': s = S.crate; break; case 'stump': { const kd = W.treeKind(tx, ty); if (dt.cut != null) { const set = S.trees[kd]; s = W.treeCut(set[v % set.length], kd).stump; } else s = S.stumps[kd] || S.stump; break; } // 벤 나무는 그 나무의 밑동이 그대로 남음
      case 'wall': s = S.wall; break; case 'door': s = S.door[dt.open ? 1 : 0]; break;
      case 'torch': s = dt.fuel > 0 ? S.torch[fr] : S.torch[0]; break;
      case 'campfire': s = dt.fuel > 0 ? S.campfire[fr] : S.campfireOut; break; // 꺼지면 불꽃 없이 숯 · 재만
      case 'lamp': s = S.lamp[dt.fuel > 0 ? 1 : 0]; break; case 'uvlamp': s = S.lamp[dt.fuel > 0 ? 1 : 0]; break;
      case 'trap': s = S.trap[dt.shut ? 1 : 0]; break; case 'lure': s = S.lure[dt.on > 0 && fr ? 1 : 0]; break;
      case 'fence': s = G.game && G.game.memory ? S.fenceNew : S.fence[v % 2]; break; case 'well': s = G.game && G.game.memory ? S.wellNew : S.well; break; // 회상 속에서는 멀쩡한 모습
      case 'minewall': s = S.mineWall[v % 3]; break; case 'beam': s = S.beam; break; case 'rail': s = S.rail; break;
      case 'coal': case 'iron': case 'copper': case 'sulfur': case 'silver': case 'gold': s = S.ore[d.id][v % 2]; break;
      case 'powder': s = S.powderCrate; break; case 'cart': s = S.cart; break; case 'minesign': s = S.mineSign; break;
      case 'truck': s = S.truckWreck; break; case 'board': s = S.boardTorn; break; case 'sign': s = S.villageSign; break;
      case 'fwall': s = S.fwall[v % 3]; break; case 'glass': s = S.glass; break; case 'vent': s = S.vent; break;
      case 'sdoor': { s = S.sdoor[dt.open ? 1 : 0]; break; }
      case 'term': s = S.term[(Math.floor(t * 2 + i) % 7) ? 0 : 1]; break; case 'fbench': s = S.fbench; break; case 'fbed': s = S.fbed; break;
      case 'fshelf': s = S.fshelf[v % 2]; break; case 'fdesk': s = S.fdesk; break; case 'stairs': s = S.stairs; break; case 'fcart': s = S.fcart; break;
      case 'monitors': s = S.monitors[(Math.floor(t * 3 + i) % 11) ? 0 : 1]; break; case 'fcrate': s = S.fcrate; break; case 'flocker': s = S.flocker; break;
      case 'portal': s = S.portal; break; case 'shaft': s = S.shaft; break; case 'ycart': s = S.ycart; break; case 'urn': s = S.urn; break; case 'car': s = S.car[v % 2]; break; case 'pole': s = S.pole; break; case 'bench2': s = S.bench2; break;
      case 'bench': s = S.bench; break; case 'lab': s = S.lab; break; case 'bed': s = S.bed; break; case 'chest': s = S.chest; break; case 'cage': s = S.cage; break;
    }
    if (!s) return;
    let jx = 0, jy = 0, flip = false;
    if (d.id === 'tree' || d.id === 'rock' || d.id === 'bush' || d.id === 'berry' || d.id === 'cactus' || d.id === 'sapling' || d.id === 'stump') ({ jx, jy, flip } = jit(tx, ty));
    // 맞은 순간 흔들림 (도끼질 · 곡괭이질)
    const hf = G.game && G.game.hitFx; if (hf && hf.i === i && hf.t > 0) jx += Math.round(Math.sin(hf.t * 70) * 2.5 * (hf.t / 0.25));
    const sx = Math.round(bx + (RS - s.width) / 2) + jx, sy = Math.round(by - s.height) + jy;
    // 큰 나무 뒤에 내가 가려지면 나무를 반투명하게
    let fade = false;
    // 나무 아래(뒤쪽)를 지나갈 때만: 내 발이 나무 밑동보다 뒤에 있고 잎 아래에 있을 때 → 살짝 흐리게
    if (d.tall && G.game && G.game.p && !G.game.p.hidden) {
      const p = G.game.p, ppx = p.x * G.K - camX, ppy = p.y * G.K - camY;
      fade = ppy < by - RS * 0.5 && ppy > sy + 10 && Math.abs(ppx - (sx + s.width / 2)) < s.width * 0.42;
    }
    if (fade) ctx.globalAlpha = 0.6;
    if (flip) { ctx.save(); ctx.translate(sx * 2 + s.width, 0); ctx.scale(-1, 1); ctx.drawImage(s, sx, sy); ctx.restore(); }
    else ctx.drawImage(s, sx, sy);
    if (fade) ctx.globalAlpha = 1;
    if (d.id === 'sdoor' && !dt.open && dt.card) { const CC = { white: '#e8ecf0', blue: '#4a8ae0', red: '#d84040', black: '#2a2a30', cell: '#c8a040' }; ctx.fillStyle = CC[dt.card] || '#888'; ctx.fillRect(sx + 3, sy + 13, s.width - 6, 2); ctx.fillStyle = dt.lit ? '#60e070' : '#e05040'; ctx.fillRect(sx + s.width - 5, sy + 18, 2, 2); }
    if (d.id === 'campfire' && dt.fuel <= 0 && dt.smoke > 0) { // 막 꺼진 모닥불: 가는 연기만 피어오름
      const now = performance.now() / 1000, A = Math.min(1, dt.smoke / 40);
      for (let k = 0; k < 7; k++) { const q = ((now * 0.35 + k / 7 + G.hash(tx, ty, k) * 0.1) % 1), rr = 1.5 + q * 4.5;
        ctx.fillStyle = `rgba(160,156,150,${(0.55 * (1 - q) * A).toFixed(3)})`; ctx.beginPath();
        ctx.arc(sx + 12 + Math.sin(now * 1.3 + k * 1.9) * (1 + q * 5) + q * 4, sy + 13 - q * 30, rr, 0, 6.283); ctx.fill(); }
    }
    if (d.id === 'uvlamp' && dt.fuel > 0) { ctx.fillStyle = '#b48aff'; ctx.fillRect(sx + 4, sy + 3, 8, 9); ctx.fillStyle = '#e8d8ff'; ctx.fillRect(sx + 5, sy + 4, 2, 6); }
    // 부서지는 중인 벽: 금
    if (d.built && d.bhp && dt.hp < d.bhp * 0.6) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; for (let k = 0; k < 7; k++) { ctx.fillRect(sx + 6 + (k % 2), sy + 10 + k * 2, 1, 2); ctx.fillRect(sx + 15 - (k % 2), sy + 14 + k * 2, 1, 2); } }
  };

  // ---------------- 지붕: 건물 밖에서는 덮여 있고, 들어가면 걷힘 ----------------
  function roofCanvas(R) {
    if (R._roof) return R._roof;
    if (R.mine) return (R._roof = G.hdMark(G.spr.mineHill(R.w * G.RS + 6, R.h * G.RS - Math.round(G.RS * 0.45), R.entrance.x - R.x0, R.seedR || 7)));
    const RS = G.RS, w = R.w * RS + 6, h = R.h * RS - Math.round(RS * 0.45), c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), r = G.rng((R.x0 * 73856093) ^ (R.y0 * 19349663));
    const base = R.home ? '#5a2e22' : G.pick(r, ['#3a3540', '#40372f', '#363b3a']);
    const sh = (hex, f) => { const n = parseInt(hex.slice(1), 16); return `rgb(${G.clamp(((n >> 16) & 255) * f, 0, 255) | 0},${G.clamp(((n >> 8) & 255) * f, 0, 255) | 0},${G.clamp((n & 255) * f, 0, 255) | 0})`; };
    // 기와 · 판자 줄 (위쪽이 밝고 아래쪽이 어두움)
    for (let Y = 0; Y < h; Y += 5) { const f = 1.1 - (Y / h) * 0.35; x.fillStyle = sh(base, f); x.fillRect(0, Y, w, 5); x.fillStyle = sh(base, f * 0.7); x.fillRect(0, Y + 4, w, 1); for (let X = (Y / 5 % 2) * 6; X < w; X += 12) { x.fillStyle = sh(base, f * 0.75); x.fillRect(X, Y, 1, 4); } }
    for (let i = 0; i < w * h / 40; i++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.05)'; x.fillRect(r() * w, r() * h, 1 + (r() * 2 | 0), 1); }
    // 용마루 (가운데 굵은 줄)
    const mid = Math.round(h * 0.42); x.fillStyle = sh(base, 0.55); x.fillRect(0, mid, w, 3); x.fillStyle = sh(base, 1.3); x.fillRect(0, mid - 1, w, 1);
    // 테두리
    x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(0, h - 2, w, 2); x.fillRect(0, 0, 2, h); x.fillRect(w - 2, 0, 2, h);
    // 무너진 구멍 (폐허만): 안이 살짝 보임 · 부러진 서까래
    if (!R.home) {
      const holes = 1 + (r() * 3 | 0);
      for (let k = 0; k < holes; k++) {
        const hx = 6 + r() * (w - 30), hy = 4 + r() * (h - 20), hw = 10 + r() * 18, hh = 8 + r() * 12;
        for (let Y = 0; Y < hh; Y++) for (let X = 0; X < hw; X++) { const dx = (X - hw / 2) / (hw / 2), dy = (Y - hh / 2) / (hh / 2); if (dx * dx + dy * dy < 1 - r() * 0.35) x.clearRect(hx + X, hy + Y, 1, 1); }
        x.fillStyle = '#2a1a0f'; for (let X = 0; X < hw; X += 6) x.fillRect(hx + X, hy - 1, 2, hh + 2);
      }
      for (let i = 0; i < 20; i++) { x.fillStyle = r() < 0.5 ? '#2d4a2a' : '#253e23'; x.fillRect(r() * w, r() * h, 2, 1); } // 지붕 위 이끼
    }
    const bio = W.biome(R.x0, R.y0);
    if (bio === 2) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(214,224,234,0.78)'; x.fillRect(0, 0, w, h - 3); for (let i = 0; i < w * h / 30; i++) { x.fillStyle = r() < 0.5 ? '#eef3f7' : '#a9b6c4'; x.fillRect(r() * w, r() * (h - 3), 2, 1); } x.globalCompositeOperation = 'source-over'; } // 눈 쌓인 지붕
    else if (bio === 1) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(150,120,70,0.35)'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; } // 모래 먼지
    R._roof = G.hdMark(c); return c;
  }
  // 프레임마다: 안에 있는지 보고 지붕을 천천히 걷거나 덮음
  W.updateRoofs = function (p, dt) {
    const ptx = Math.floor(p.x / TS), pty = Math.floor((p.y - 3) / TS);
    for (const R of W.ruins || []) {
      const inside = ptx >= R.x0 && ptx < R.x0 + R.w && pty >= R.y0 && pty < R.y0 + R.h;
      R._a = R._a == null ? (inside ? 0 : 1) : G.clamp(R._a + (inside ? -1 : 1) * dt * 4, 0, 1);
    }
  };
  // 건물 남쪽 벽 줄을 그린 직후에 지붕을 그림 → 건물 앞(아래쪽) 나무는 지붕보다 앞에 보임
  // below = true 이면: 남쪽 벽이 화면 아래로 벗어난 건물 (그 줄을 안 그려서 지붕이 빠지던 문제)
  W.drawRoofRow = function (ctx, ty, camX, camY, below) {
    if (G.game.fac) return; // 격리동: 바깥 세계 폐허의 지붕이 시설 위에 남지 않게
    const RS = G.RS;
    for (const R of W.ruins || []) {
      const row = R.y0 + R.h - 1;
      if ((below ? row <= ty : row !== ty) || !(R._a > 0.01)) continue;
      const X = R.x0 * RS - 3 - camX, Y = R.y0 * RS - 10 - camY;
      if (X > G.VW || Y > G.VH || X + R.w * RS + 6 < 0 || Y + R.h * RS < 0) continue;
      ctx.globalAlpha = R._a; ctx.drawImage(roofCanvas(R), Math.round(X), Math.round(Y)); ctx.globalAlpha = 1;
    }
  };

  // ---------------- 저장: 처음 만든 세계와 달라진 칸만 ----------------
  W.diff = function () {
    const save = { v: 2, seed: W.seed, obj: [], data: [] };
    for (const [k, c] of W.cells) { const cx = k % 4096, cy = (k - cx) / 4096; for (let li = 0; li < CS * CS; li++) if (c.o[li] !== c.base[li]) save.obj.push(W.idx(cx * CS + (li & 31), cy * CS + (li >> 5)), c.o[li]); }
    if (W.pending) for (const [k, pe] of W.pending) { const cx = k % 4096, cy = (k - cx) / 4096; for (let j = 0; j < pe.length; j += 2) save.obj.push(W.idx(cx * CS + (pe[j] & 31), cy * CS + (pe[j] >> 5)), pe[j + 1]); } // 아직 다시 안 가 본 곳
    for (const [i, d] of W.data) save.data.push([i, d]);
    return save;
  };
  W.restore = function (s) {
    W.generate(s.seed);
    W.pending = new Map();
    for (let k = 0; k < s.obj.length; k += 2) {
      const i = s.obj[k], v = s.obj[k + 1], x = i % N, y = (i - x) / N, ck = (y >> 5) * 4096 + (x >> 5), li = ((y & 31) << 5) | (x & 31), c = W.cells.get(ck);
      if (c) c.o[li] = v; else { if (!W.pending.has(ck)) W.pending.set(ck, []); W.pending.get(ck).push(li, v); }
    }
    W.data = new Map(s.data || []);
  };
})();
