// =====================================================================
// 회상: 「그것」을 세 번째로 가두면 잃었던 기억이 돌아옴 → 무월리에 처음 들어온 날을 직접 플레이
//  제3지대 관리청 특수조사대 여섯 명 (대장 한서진 · 의무관 서도현 · 측량사 미나 · 정비사 강 · 도윤 · 막내 윤시우=나)
//  임무: 구조가 아니라 원인 규명과 흔적 정리(은폐)
//  이 세계는 저장하지 않음. 시작할 때 지금 세계를 저장해 두고, 끝나면 그대로 되돌림
// =====================================================================
(function () {
  'use strict';
  const TS = G.TS, MEM = G.memory = {}, SEED = 4242;
  const $ = (id) => document.getElementById(id);
  const I = G.input;
  let W, MN, game, api, C0 = 0;

  // ---------------- 사람들 ----------------
  const PAL = {
    me: { c: '#2c3038', cL: '#3e4450', cD: '#1f2228', cDD: '#15171b', bp: '#3a3a34', bpL: '#50504a', bpD: '#262622', roll: '#4a4a44', rollD: '#34342f' }, // 관리청 제복 + 늘 하던 붉은 목도리
    han: { c: '#1e1f24', cL: '#30323a', cD: '#141519', cDD: '#0c0d10', sc: '#3a3c44', scL: '#50525c', scD: '#24262c', hair: '#151515', bp: '#2a2a2a', bpL: '#3a3a3a', bpD: '#1a1a1a' },
    seo: { c: '#b8b4a8', cL: '#d4d0c4', cD: '#8e8a80', cDD: '#66625a', sc: '#e8e4dc', scL: '#ffffff', scD: '#b0aca4', bp: '#8a2a2a', bpL: '#aa4040', bpD: '#5a1a1a' },
    mina: { c: '#5c5a3a', cL: '#767450', cD: '#424028', cDD: '#2c2b1a', sc: '#c8a040', scL: '#e8c460', scD: '#8a6c24' },
    kang: { c: '#5a4030', cL: '#745840', cD: '#3e2c20', cDD: '#2a1e16', sc: '#c86a30', scL: '#e88a48', scD: '#8a441c' },
    doyun: { c: '#2a3450', cL: '#3c4868', cD: '#1c2438', cDD: '#121828', sc: '#4a6aa0', scL: '#6a8ac4', scD: '#2e4670' },
    kid: { c: '#a04848', cL: '#c06060', cD: '#783434', cDD: '#502222', sc: '#e0c070', scL: '#f8e090', scD: '#a08840', pa: '#4a5a8a', paD: '#34406a', bp: '#a04848', bpL: '#c06060', bpD: '#783434', roll: '#a04848', rollD: '#783434' }
  };
  const NAME = { han: '대장 한서진', seo: '의무관 서도현', mina: '측량사 미나', kang: '정비사 강', doyun: '도윤', me: '나', kid: '아이', hq: '무전 · 관리청 상황실', sys: '' };
  const COL = { han: '#d8d0c0', seo: '#f4f0e4', mina: '#e8c460', kang: '#e88a48', doyun: '#8aa8e0', me: '#e06a70', kid: '#f8e090', hq: '#7fb0a0' };
  const sets = {};
  const sprOf = (key, lit) => sets[key + (lit ? 1 : 0)] || (sets[key + (lit ? 1 : 0)] = G.spr.AGENT[key] ? G.spr.agentSet(lit, key) : G.spr.playerSet(lit, PAL[key]));
  MEM.playerSprite = (lit) => sprOf('me', lit);

  let npcs = {}, items = [], targets = [], obj = null, timer = null, tween = null, props = [], decals = [];
  const T = (tx, ty) => ({ x: (tx + 0.5) * TS, y: (ty + 0.5) * TS });
  const c = () => C0;

  function npc(key, tx, ty) { const p = T(tx, ty); return (npcs[key] = { key, x: p.x, y: p.y, tx: p.x, ty: p.y, dir: 0, f: 0, lit: true, hidden: false, follow: null, fo: 0, stuck: 0, look: null, small: key === 'kid' }); }
  function freeNear(p) { if (!W.blockPx(p.x, p.y, 'player')) return p; for (let r = 4; r <= 40; r += 4) for (let a = 0; a < 8; a++) { const x = p.x + Math.cos(a / 8 * 6.283) * r, y = p.y + Math.sin(a / 8 * 6.283) * r; if (!W.blockPx(x, y, 'player')) return { x, y }; } return p; }
  // 안테나 자리(= 그날 밤 도윤이 끌려가는 자리): 울타리 · 소품에서 두 칸 이상 떨어진 탁 트인 곳
  let antSpot = null;
  function antennaAt() {
    if (antSpot) return antSpot;
    const C = c(), ok = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (W.blockPx((x + i) * TS + TS / 2, (y + j) * TS + TS / 2, 'player')) return false; return true; };
    for (let r = 0; r <= 12 && !antSpot; r++) for (let j = -r; j <= r && !antSpot; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; if (ok(C - 11 + i, C - 2 + j)) { antSpot = T(C - 11 + i, C - 2 + j); break; } }
    return antSpot || (antSpot = T(C - 11, C - 2));
  }
  function goTo(key, tx, ty) { const n = npcs[key], p = freeNear(T(tx, ty)); n.follow = null; n.tx = p.x; n.ty = p.y; }
  function follow(key, who, ang) { const n = npcs[key]; n.follow = who; n.fo = ang; }

  // ---------------- 대사 ----------------
  const dlg = { q: [], cur: null, t: 0, lock: false, done: null };
  function say(lines, done, free) { dlg.q = lines.slice(); dlg.lock = !free; dlg.done = done || null; nextLine(); }
  function nextLine() {
    const l = dlg.q.shift(), el = $('mdlg');
    if (!l) { dlg.cur = null; el.classList.add('hidden'); dlg.lock = false; const d = dlg.done; dlg.done = null; if (d) d(); return; }
    dlg.cur = l; dlg.at = performance.now(); el.querySelector('.nx').textContent = '▼ Space · 클릭';
    const who = l[0];
    el.querySelector('.who').textContent = NAME[who] || ''; el.querySelector('.who').style.color = COL[who] || '#aaa';
    el.querySelector('.tx').textContent = l[1];
    el.className = who === 'sys' ? 'sys' : ''; el.style.left = el.style.top = ''; G.game.bubbleSrc = who === 'me' ? G.game.p : npcs[who] || null; // 말풍선은 말하는 사람 머리 위
    if (who !== 'sys' && who !== 'me') G.audio.play('talk', 0, 0); // 웅얼거리는 합성 목소리는 괴물 소리처럼 들려서 뺌
    if (l[2]) l[2]();
  }
  MEM.locked = () => dlg.lock;
  MEM.talking = () => !!dlg.cur;

  // ---------------- 목표 ----------------
  function setObj(title, rows) { obj = title ? { title, rows: rows || [] } : null; drawObj(); }
  function drawObj() {
    const el = $('mobj'); if (!obj) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    let h = `<div class="ot">${obj.title}</div>`;
    for (const r of obj.rows) { const done = r.of ? r.n >= r.of : r.done; h += `<div class="or${done ? ' done' : ''}">${done ? '■' : '□'} ${r.t}${r.of ? ` (${Math.min(r.n, r.of)}/${r.of})` : ''}</div>`; }
    if (timer) { const s = Math.max(0, Math.ceil(timer.t)); h += `<div class="or timer">새벽까지 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</div>`; }
    el.innerHTML = h;
  }
  // 목표 지점: prompt 가 있으면 E로 상호작용, 없으면 가까이 가기만 하면 됨
  function target(o) { targets.push(Object.assign({ r: 20, marker: true }, o)); return o; }
  function clearTargets() { targets = []; }
  const at = (who) => (typeof who === 'string' ? npcs[who] : who);

  // ---------------- 시간 ----------------
  function setTime(t) { game.t = t; }
  function timeTo(t, dur, done) { tween = { a: game.t, b: t, d: dur, k: 0, done }; }

  // ---------------- 작은 그림들 ----------------
  const pic = {};
  function mk(w, h, fn) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); fn(x, (X, Y, W2, H2, col) => { x.fillStyle = col; x.fillRect(X, Y, W2, H2); }); return G.hdMark(cv); }
  function pics() {
    if (pic.truck) return;
    pic.truck = mk(84, 50, (x, r) => { // 짐칸에 천막을 씌운 군용 트럭 (옆모습)
      r(4, 44, 76, 4, 'rgba(0,0,0,0.4)');
      r(2, 10, 56, 28, '#3a4030'); r(2, 10, 56, 3, '#4c5440'); r(2, 35, 56, 3, '#262a20'); for (let i = 8; i < 56; i += 10) r(i, 12, 1, 24, '#2e3326');
      r(58, 20, 22, 18, '#343a2c'); r(58, 20, 22, 2, '#485040'); r(62, 23, 12, 7, '#1a2026'); r(63, 24, 5, 3, '#4a5a66'); r(76, 30, 4, 3, '#c8b060');
      r(0, 38, 82, 4, '#20221c'); r(14, 18, 14, 10, '#d8d0b8'); r(16, 20, 10, 6, '#3a4030'); r(19, 21, 4, 4, '#d8d0b8'); // 관리청 표식
      for (const wx of [12, 40, 66]) { r(wx, 38, 12, 10, '#121212'); r(wx + 3, 41, 6, 4, '#3a3a3a'); }
    });
    pic.board = mk(22, 30, (x, r) => { r(3, 10, 2, 20, '#4a3424'); r(17, 10, 2, 20, '#4a3424'); r(1, 2, 20, 14, '#5e4430'); r(2, 3, 18, 12, '#8a6a48'); r(4, 4, 9, 8, '#e0d8c0'); r(5, 5, 7, 1, '#6a6050'); r(5, 7, 6, 1, '#6a6050'); r(5, 9, 7, 1, '#6a6050'); r(14, 5, 4, 5, '#d0c8b0'); });
    pic.boardTorn = mk(22, 30, (x, r) => { r(3, 10, 2, 20, '#4a3424'); r(17, 10, 2, 20, '#4a3424'); r(1, 2, 20, 14, '#5e4430'); r(2, 3, 18, 12, '#8a6a48'); r(4, 4, 3, 3, '#e0d8c0'); r(14, 5, 4, 5, '#d0c8b0'); });
    pic.paper = mk(12, 10, (x, r) => { r(1, 2, 10, 7, '#d8d0b8'); r(2, 3, 7, 1, '#7a7060'); r(2, 5, 6, 1, '#7a7060'); r(1, 8, 10, 1, '#a8a088'); });
    pic.photo = mk(12, 12, (x, r) => { r(1, 1, 10, 10, '#5a4030'); r(2, 2, 8, 8, '#c8c0a8'); r(3, 5, 2, 4, '#4a4440'); r(6, 4, 2, 5, '#4a4440'); r(8, 6, 1, 3, '#4a4440'); });
    pic.book = mk(12, 10, (x, r) => { r(1, 2, 10, 7, '#6a2a24'); r(1, 2, 10, 1, '#8a3a30'); r(2, 8, 9, 1, '#e0d8c0'); });
    pic.stake = mk(10, 18, (x, r) => { r(4, 2, 2, 15, '#8a6a44'); r(3, 2, 4, 3, '#e04030'); r(2, 16, 6, 1, 'rgba(0,0,0,0.4)'); });
    pic.lantern = mk(10, 10, (x, r) => { r(3, 1, 4, 1, '#26262c'); r(2, 2, 6, 6, '#26262c'); r(3, 3, 4, 4, '#4a4a52'); r(1, 8, 8, 1, 'rgba(0,0,0,0.4)'); });
    pic.trapSpot = mk(14, 8, (x, r) => { r(1, 3, 12, 3, 'rgba(200,180,120,0.35)'); });
  }

  // ---------------- 마을 짓기 ----------------
  function house(x0, y0, w, h) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      W.setG(x, y, W.GR.floor); W.so(W.idx(x, y), 0); W.data.delete(W.idx(x, y));
      const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1, door = y === y0 + h - 1 && x === x0 + (w >> 1);
      if (edge && !door) W.place(x, y, 20);
    }
    const R = { x0, y0, w, h, home: false, tiles: new Map() }; W.ruins.push(R); return R;
  }
  function build() {
    decals = [];
    W.generate(SEED, true); // 회상 속에는 지금의 폐허 마을이 없음
    const C = C0 = W.N / 2, GR = W.GR;
    { // 숲에서 마을로 들어온 발자국 두 줄 (미나의 측량 말뚝 옆): 장화 · 같은 보폭의 맨발
      const E = G.evidence, A = [(C0 + 27) * TS, (C0 + 24) * TS], B = [(C0 + 13) * TS, (C0 + 12) * TS];
      E.trail(decals, A[0], A[1], B[0], B[1], 7, ['boot'], 1.7, { seed: 5, bend: 0.07 });
      E.trail(decals, A[0] + 7, A[1] - 8, B[0] + 7, B[1] - 8, 7, ['bareL', 'bare'], 1.7, { seed: 5, bend: 0.07 }); // 같은 굽이를 그대로 따라 걸음
    }
    W.homeRuin = null;
    for (let y = C - 36; y <= C + 42; y++) for (let x = C - 36; x <= C + 36; x++) {
      const d = Math.hypot((x - C) / 34, (y - C - 3) / 38); if (d > 0.9) continue;
      W.so(W.idx(x, y), 0); W.data.delete(W.idx(x, y));
      const g = W.ground_(x, y); if (g !== GR.grass && g !== GR.dirt) W.setG(x, y, GR.grass);
    }
    W.ruins = [];
    for (let y = C + 3; y <= C + 42; y++) for (let x = C - 1; x <= C + 1; x++) W.setG(x, y, GR.dirt); // 마을로 들어오는 길
    for (let y = C - 4; y <= C + 5; y++) for (let x = C - 5; x <= C + 5; x++) if (Math.hypot(x - C, (y - C) * 1.1) < 4.6) W.setG(x, y, GR.dirt); // 광장
    // 집: 1 일기 · 2 가족사진 · 3 아이가 숨은 집 · 4 편지 · 5 이장 집
    const H = [house(C - 14, C - 10, 7, 6), house(C + 7, C - 11, 7, 6), house(C - 15, C + 6, 7, 6), house(C + 8, C + 6, 7, 6), house(C - 5, C - 21, 10, 7)];
    MEM.H = H;
    W.place(H[2].x0 + 1, H[2].y0 + 1, 8); // 아이가 숨은 사물함
    for (const k of [0, 1, 3]) W.place(H[k].x0 + H[k].w - 2, H[k].y0 + 1, 9); // 마지막 날 쪽지를 넣을 상자
    W.place(H[4].x0 + 2, H[4].y0 + 1, 27); W.place(H[4].x0 + 7, H[4].y0 + 1, 30);
    // 지금의 폐허 마을과 같은 자리에: 우물 · 표지석 · 집마다 마당 울타리 (이때는 멀쩡함)
    W.place(C - 3, C - 2, 38); W.place(C + 3, C + 15, 36);
    for (const h of H) { const fy = h.y0 + h.h + 2, gx = h.x0 + (h.w >> 1); for (let x = h.x0 - 1; x <= h.x0 + h.w; x++) if (x !== gx && x !== gx + 1 && !W.ot(x, fy)) W.place(x, fy, 37); for (let y = h.y0 + h.h; y < fy; y++) for (const x of [h.x0 - 1, h.x0 + h.w]) if (!W.ot(x, y)) W.place(x, y, 37); }
    W.chunks.clear();
  }

  // ---------------- 시작 ----------------
  MEM.begin = function (replay) {
    game = G.game; W = G.world; MN = G.monster; api = game.api;
    MEM.replay = !!replay; DS = null; wire = null; MEM.pole = null; antSpot = null;
    if (!replay) { game.story.memPending = true; api.saveGame(); } // 지금 세계를 저장해 둠 (회상이 끝나면 되돌아옴)
    game.memory = true; if (G.audio.hush) G.audio.hush(2); // 가둔 괴물의 울음 · 밤 음악이 회상으로 이어지지 않게
    api.showStory({ ch: '돌아온 기억', lines: ['기억이 거꾸로 흘렀다.', '흔들리는 트럭 짐칸. 산길.', '무릎 위에 작전 지시서.', '「제3지대 관리청 — 무월리 건. 분류: 비공개. 외부 발표: 산사태로 인한 도로 통제.」', '나는 그날을 처음부터 다시 걷는다.'] }, () => {
      pics(); build();
      const C = C0, s = T(C + 1, C + 33);
      game.p = { x: s.x, y: s.y, dir: 1, f: 0, hp: 100, food: 100, sanity: 100, sta: 100, lan: { on: true, fuel: 100 }, hidden: false, noise: 0, inv: {}, bed: { x: C, y: C } };
      game.monster = MN.fresh(1); game.monster.alive = false; MN.crawlers.length = 0;
      if (G.audio.hush) G.audio.hush(1); if (G.audio.setWind) G.audio.setWind(false); // 가둔 밤의 거센 바람 소리가 회상까지 이어지지 않게
      game.traces = []; game.flares = []; game.lure = null; game.popups = []; game.danger = 0;
      npcs = {}; items = []; targets = []; props = []; timer = null; tween = null;
      npc('han', C, C + 31); npc('seo', C + 3, C + 32); npc('mina', C - 2, C + 32); npc('kang', C + 2, C + 34); npc('doyun', C - 1, C + 34);
      for (const k in npcs) npcs[k].dir = 1;
      props.push({ pic: 'truck', x: (C + 4) * TS, y: (C + 33) * TS, ox: 42, oy: 46 });
      props.push({ pic: 'board', id: 'board', x: (C + 4.5) * TS, y: (C + 4.5) * TS, ox: 11, oy: 29 });
      setTime(80);
      hudMemory(true); api.start(true);
      api.banner('회상', '무월리 — 작전 1일째');
      setTimeout(act1, 1800);
    });
  };
  function hudMemory(on) {
    for (const id of ['bars', 'hot', 'log']) $(id).style.display = on ? 'none' : '';
    $('clock').style.display = on ? 'none' : '';
    if (!on) { $('mobj').classList.add('hidden'); $('mdlg').classList.add('hidden'); }
  }

  // ---------------- 1막: 투입 ----------------
  function act1() {
    say([
      ['han', '제3지대 관리청 특수조사대. 무월리 건, 지금부터 작전 기록 시작한다.'],
      ['seo', '일상은 제1지대, 재난은 제2지대가 맡는다. 그 둘로 설명이 안 되는 곳이 우리 몫이고.'],
      ['han', '관측되어서는 안 되는 현상이다. 관찰하고, 격리하고, 없었던 일로 만든다.'],
      ['han', '외부 발표는 산사태로 인한 도로 통제. 우리가 여기 온 일은 없다.'],
      ['han', '임무는 둘. 원인 규명. 그리고 흔적 정리.'],
      ['doyun', '구조는요? 주민이 마흔둘이라고 들었습니다.'],
      ['han', '지시서에 구조라는 단어는 없다.'],
      ['seo', '생존자를 발견하면 격리. 외부 접촉 금지. …잘 기억해 둬, 도윤.'],
      ['han', '막내는 기록 담당. 보는 건 전부 적는다. 이동.']
    ], () => {
      const C = c();
      goTo('han', C + 1, C + 2); goTo('seo', C + 3, C + 30); goTo('mina', C - 2, C + 3); goTo('kang', C + 3, C + 3); goTo('doyun', C - 1, C + 5);
      setObj('작전 1일째 — 투입', [{ t: '대원들과 마을 광장으로 간다' }]);
      target({ ...T(C, C + 4), r: 34, reach: () => { clearTargets(); act2(); } });
    });
  }

  // ---------------- 2막: 흔적 정리 ----------------
  const ev = { docs: 0, notice: false, traps: 0, talkedKang: false, survey: false };
  function act2() {
    const C = c(), H = MEM.H;
    say([
      ['han', '조용하군. 짐은 그대로, 사람만 없다.'],
      ['han', '막내, 빈집부터 돈다. 사람이 살았던 흔적은 전부 거둬. 사진, 일기, 편지. 하나도 남기지 마.'],
      ['kang', '나는 서쪽 숲 가에 덫 놓는다. 손 좀 빌려줘, 막내.'],
      ['mina', '동남쪽에서 측량할게. 숲 경계가 지도랑 안 맞아. 시간 나면 와 봐.'],
      ['doyun', '저는 막내랑 같이 돌게요. 혼자 빈집 도는 거, 기분 안 좋잖아요.']
    ], () => {
      goTo('kang', C - 21, C + 2); goTo('mina', C + 17, C + 15); follow('doyun', game.p, 2.4);
      Object.assign(ev, { docs: 0, notice: false, traps: 0, talkedKang: false, survey: false });
      const rows = [{ t: '빈집에서 사람이 살던 흔적을 거둔다', n: 0, of: 4 }, { t: '게시판의 공고문을 떼어 낸다' }, { t: '강을 도와 덫을 놓는다', n: 0, of: 3 }, { t: '미나의 측량을 돕는다' }];
      setObj('작전 1일째 — 흔적 정리', rows);
      const docDone = () => { ev.docs++; rows[0].n = ev.docs; drawObj(); checkAct2(); };
      const doc = (h, dx, dy, picName, label, lines, more) => {
        let ev = null; if (lines[0] === 'ev') { ev = lines; lines = more; }
        const p = T(h.x0 + dx, h.y0 + dy), it = { pic: picName, x: p.x, y: p.y };
        items.push(it);
        target({ x: p.x, y: p.y, prompt: 'E ' + label + ' 거두기', act: (tg) => { it.done = true; targets.splice(targets.indexOf(tg), 1); G.audio.play('rustle', 0, 0); if (ev) G.evidence.show(ev[1], ev[2], () => say(lines, docDone)); else say(lines, docDone); } });
      };
      doc(H[0], 2, 2, 'book', '일기장', ['ev', 'diary', '부엌 찬장 위의 일기장.'], [
        ['sys', '마지막 장은 글씨가 심하게 흔들려 있다.'],
        ['me', '거둠. 소각 대상.'],
        ['doyun', '…이 집, 밥상이 차려져 있어. 숟가락이 네 개야.']
      ]);
      doc(H[1], 3, 2, 'photo', '가족사진', ['ev', 'family', '벽에 걸린 가족사진.'], [
        ['sys', '벽에 걸린 가족사진. 네 사람이 웃고 있다.'],
        ['sys', '그림자는 다섯 개다.'],
        ['me', '거둠. 소각 대상.']
      ]);
      doc(H[3], 2, 3, 'paper', '편지', ['ev', 'letter', '우표까지 붙여 놓고 부치지 못한 편지.'], [
        ['sys', '봉투에 주소가 적혀 있다. 서울. 받는 사람, 은주.'],
        ['me', '거둠. 소각 대상.'],
        ['doyun', '이 딸은 어떻게 되는 거야. 엄마가 산사태로 죽었다고 듣게 되는 거야?']
      ]);
      doc(H[4], 4, 3, 'book', '주민 명부', ['ev', 'register', '이장 집 책상 위의 주민 명부.'], [
        ['sys', '무월리 주민 명부. 마흔두 명.'],
        ['sys', '이름마다 연필로 줄이 그어져 있다. 맨 아래 한 줄만 남았다.'],
        ['sys', '그어지지 않은 마지막 이름은 이장 자신의 것이다.'],
        ['me', '거둠. 원본은 관리청으로. 사본은 소각.']
      ]);
      // 게시판 공고문: 떼어 내다 찢어짐 → 한쪽이 남아 나중에 「찢어진 마을 공고문」이 됨
      const board = props.find((q) => q.id === 'board');
      target({ x: board.x, y: board.y + 4, prompt: 'E 공고문 떼어 내기', act: (tg) => {
        targets.splice(targets.indexOf(tg), 1); board.pic = 'boardTorn'; G.audio.play('rustle', 0, 0);
        G.evidence.show('notice', '게시판에서 떼어 낸 공고문.', () => say([
          ['sys', '떼어 내다 종이가 찢어졌다. 한쪽 귀퉁이가 게시판에 남았다.'],
          ['me', '…나머지는 나중에 치우자.']
        ], () => { ev.notice = true; rows[1].done = true; drawObj(); checkAct2(); }));
      } });
      // 강: 말을 걸면 덫 놓을 자리 세 곳이 생김
      const kangAt = T(C - 21, C + 2);
      target({ who: 'kang', when: () => Math.hypot(npcs.kang.x - kangAt.x, npcs.kang.y - kangAt.y) < 12, prompt: 'E 강에게 말 걸기', act: (tg) => { // 강이 서쪽 숲 가에 도착한 뒤에만
        targets.splice(targets.indexOf(tg), 1);
        say([
          ['kang', '왔네. 이 근처에 세 개만 놓자. 표시해 둔 자리에 놓으면 돼.'],
          ['kang', '곰 잡는 덫이야. 사람이든 뭐든 걸리면 못 빠져나가.'],
          ['kang', '…사람이 걸리면 어떡하냐고? 여기 이제 사람 없어.']
        ], () => {
          for (const [dx, dy] of [[-24, -3], [-23, 7], [-19, 12]]) {
            const p = T(C + dx, C + dy), spot = { pic: 'trapSpot', x: p.x, y: p.y }; items.push(spot);
            target({ x: p.x, y: p.y, prompt: 'E 덫 놓기', act: (t2) => {
              targets.splice(targets.indexOf(t2), 1); spot.done = true; W.place(C + dx, C + dy, 25); game.unstick(game.p); G.audio.play('build', 0, 0);
              ev.traps++; rows[2].n = ev.traps; drawObj();
              if (ev.traps === 3) say([['kang', '됐다. 오늘 밤에 뭐가 걸리는지 보자.']], checkAct2, true); else checkAct2();
            } });
          }
        });
      } });
      // 미나: 측량 말뚝
      const stakeP = T(C + 19, C + 17); items.push({ pic: 'stake', x: stakeP.x, y: stakeP.y });
      target({ x: stakeP.x, y: stakeP.y, prompt: 'E 측량 말뚝 잡아 주기', act: (tg) => {
        targets.splice(targets.indexOf(tg), 1);
        say([
          ['mina', '고마워. 그대로 잡고 있어.'],
          ['mina', '…이상하다. 지난달 지도보다 숲이 열두 걸음 더 마을 쪽으로 와 있어.'],
          ['mina', '나무가 걸어온 것처럼.'],
          ['mina', '…그리고 발밑 좀 봐.']
        ], () => G.evidence.show('prints', '숲에서 마을로 들어오는 발자국 두 줄.', () => say([
          ['mina', '하나는 이 마을 사람 장화. 하나는 맨발이야. 보폭이 똑같고.'],
          ['mina', '무언가가 마을 사람 뒤를 밟으면서, 걸음을 흉내 냈어.']
        ], () => { ev.survey = true; rows[3].done = true; drawObj(); checkAct2(); })));
      } });
    });
  }
  function checkAct2() { if (ev.docs >= 4 && ev.notice && ev.traps >= 3 && ev.survey && !dlg.cur) kidEvent(); else if (ev.docs >= 4 && ev.notice && ev.traps >= 3 && ev.survey) setTimeout(checkAct2, 500); }

  // ---------------- 살아남은 아이 ----------------
  function kidEvent() {
    const C = c(), H = MEM.H, lk = T(H[2].x0 + 1, H[2].y0 + 1);
    G.audio.play('sob', 60, -0.3);
    say([['sys', '…어디선가 흐느끼는 소리가 들린다.'], ['doyun', '들었어? 저 집이야. 남서쪽.']], () => {
      setObj('작전 1일째 — 흔적 정리', [{ t: '울음소리가 나는 집을 살핀다' }]);
      let sobT = 0; MEM._tick = (dt) => { sobT -= dt; if (sobT <= 0) { sobT = 3.5; G.audio.play('sob', Math.hypot(game.p.x - lk.x, game.p.y - lk.y), G.clamp((lk.x - game.p.x) / 150, -1, 1)); } };
      target({ x: lk.x, y: lk.y + 14, prompt: 'E 사물함 열기', act: (tg) => {
        clearTargets(); MEM._tick = null; G.audio.play('lockerOut', 0, 0);
        const k = npc('kid', H[2].x0 + 2, H[2].y0 + 2); k.dir = 0;
        say([
          ['kid', '…아저씨들, 엄마 찾으러 온 거예요?'],
          ['kid', '엄마가 숲에 들어갔어요. 누가 엄마 이름을 불렀어요. 아빠 목소리로.'],
          ['doyun', '대장님! 애가 살아 있습니다! 어린애예요!'],
          ['han', '(무전) …격리한다. 트럭으로 데려와.'],
          ['doyun', '……예.']
        ], () => {
          follow('kid', game.p, 3.6); follow('doyun', game.p, 2.2);
          setObj('작전 1일째 — 흔적 정리', [{ t: '아이를 트럭으로 데려간다' }]);
          target({ ...T(C + 3, C + 31), r: 30, reach: () => { clearTargets(); atTruck(); } });
        });
      } });
    }, true);
  }
  function atTruck() {
    const C = c(); goTo('kid', C + 2, C + 31); goTo('doyun', C, C + 30); goTo('han', C + 1, C + 29);
    say([
      ['seo', '이리 온. 괜찮아, 하나도 안 아파.'],
      ['kid', '엄마 찾아 줄 거죠?'],
      ['seo', '…응. 눈 감고 열까지 세 볼까.'],
      ['sys', '아이는 일곱까지 세다가 잠들었다. 의무관이 아이를 짐칸에 눕혔다.'],
      ['han', '기록에서 뺀다. 생존자는 없었다.'],
      ['doyun', '대장님.'],
      ['han', '도윤. 우리가 여기 온 일도 없다. 기억해 둬.']
    ], () => {
      npcs.kid.hidden = true;
      setObj('작전 1일째 — 흔적 정리', [{ t: '작전 수첩에 오늘을 기록한다' }]);
      target({ ...T(C + 2, C + 32), prompt: 'E 적는다 — 「1일째. 생존자 없음.」', act: () => {
        clearTargets(); G.audio.play('rustle', 0, 0);
        say([['sys', '「1일째. 주민 흔적 회수 완료. 생존자 없음.」'], ['sys', '글씨가 조금 떨렸다.']], dusk);
      } });
    });
  }
  // 해 질 녘: 도윤과 숲 가장자리(그날 밤 도윤이 끌려갈 자리)에 안테나를 세우고 줄을 광장까지 끌어옴
  let wire = null; // { a: 안테나, b: 무전기 쪽 끝 (null이면 내가 들고 있음), cut }
  function dusk() {
    const C = c(), far = antennaAt(), rad = T(C - 2, C);
    desertPics();
    timeTo(240, 4, () => say([
      ['doyun', '대장님, 해 지기 전에 안테나 하나 세워 둘게요. 광장은 골짜기라 본부 신호가 안 잡혀요.'],
      ['han', '멀리 가지 마. 불빛 닿는 데까지만.'],
      ['doyun', '막내야, 같이 좀 세우자. 숲 가장자리 저 둔덕이 신호가 제일 잘 잡혀.']
    ], () => {
      const rows = [{ t: '도윤과 숲 가장자리에 안테나 기둥을 세운다' }, { t: '안테나 줄을 광장 무전기에 잇는다' }];
      setObj('작전 1일째 — 해 질 녘', rows);
      goTo('doyun', Math.floor(far.x / TS) + 1, Math.floor(far.y / TS) + 1); npcs.doyun.look = far;
      items.push({ pic: 'radio', x: rad.x, y: rad.y, id: 'sqradio' });
      target({ x: far.x, y: far.y, prompt: 'E 안테나 기둥 세우기', act: (tg) => {
        targets.splice(targets.indexOf(tg), 1); G.audio.play('build', 0, 0); rows[0].done = true; drawObj();
        MEM.pole = { pic: 'mast', x: far.x, y: far.y + 2, ox: 8, oy: 60 }; props.push(MEM.pole);
        wire = { a: { x: far.x, y: far.y - 40 / G.K }, b: null };
        say([['doyun', '좋아. 줄은 내가 기둥에 감아 둘게. 끝은 네가 들고 가서 광장 무전기에 꽂아 줘.']], () => {
          target({ x: rad.x, y: rad.y, prompt: 'E 줄 꽂기', act: (tg2) => {
            targets.splice(targets.indexOf(tg2), 1); wire.b = { x: rad.x, y: rad.y - 6 }; rows[1].done = true; drawObj(); G.audio.play('bleep', 0, 0);
            goTo('doyun', C - 3, C + 1); npcs.doyun.look = rad;
            say([['doyun', '……잡혔다. 지직거리긴 해도 본부 목소리 들려. 고생했어, 막내.'], ['doyun', '대장님, 줄이 숲 가로 나 있어서 밤에 끊기면 제가 가서 봐야 합니다.'], ['han', '해 진다. 광장에 불 피워. 오늘 밤은 전원 한자리에 있는다.']], lightFire);
          } });
        }, true);
      } });
    }));
  }
  function lightFire() {
    const C = c(); timeTo(262, 3);
        for (const k of ['han', 'seo', 'mina', 'kang', 'doyun']) goTo(k, C + (Math.random() * 6 - 3), C + 2 + Math.random() * 3);
        setObj('작전 1일째 — 밤', [{ t: '광장에 모닥불을 피운다' }]);
        target({ ...T(C, C + 1), prompt: 'E 모닥불 피우기', act: () => { clearTargets(); W.place(C, C + 1, 23, { fuel: 600 }); G.audio.play('build', 0, 0); game.unstick(game.p, T(C, C + 3)); campfire(); } });
  }

  // ---------------- 3막: 첫날 밤 ----------------
  function campfire() {
    const C = c(), ring = [['han', 0, -2], ['seo', 2, -1], ['mina', 2, 2], ['kang', -2, 2], ['doyun', -2, -1]];
    for (const [k, dx, dy] of ring) { goTo(k, C + dx, C + 1 + dy); npcs[k].look = T(C, C + 1); }
    setObj('작전 1일째 — 밤', [{ t: '불가에 앉는다' }]);
    target({ ...T(C, C + 3), r: 18, reach: () => {
      clearTargets(); setObj('작전 1일째 — 밤', []);
      timeTo(275, 4);
      say([
        ['kang', '덫 하나가 벌써 물었어. 근데 남은 게 검은 재뿐이야.'],
        ['mina', '측량하다 본 발자국, 계속 마음에 걸려. 뭔가가 마을 사람 걸음을 흉내 냈어.'],
        ['seo', '짐승은 흉내를 안 내. …흉내 내는 건, 뭔가를 배우는 거야.'],
        ['doyun', '그 애는 어떻게 됩니까.'],
        ['han', '통신. 거기까지.'],
        ['doyun', '……예.'],
        ['sys', '여섯 명이 불 앞에 둘러앉아 있었다.'],
        ['doyun', '어이, 시우야. 너도 한 입 해. 기록은 내일 하고.'],
        ['sys', '도윤이 내 이름을 불렀다. 윤시우. …그래, 그게 내 이름이었다.'],
        ['han', '이름 부르지 마라. 여기선 밤에 이름 부르는 거 아니다. 서로 직책으로 불러.'],
        ['seo', '…흉내 내는 거라면, 이름부터 배울 테니까.'],
        ['kang', '숲 가에 놓은 덫 말이야. 아까부터 줄이 계속 흔들려.'],
        ['doyun', '거기 제 안테나 줄도 걸려 있어요. 저거 끊기면 본부랑 연락 끊깁니다. 제가 보고 올게요.'],
        ['han', '혼자 가지 마.'],
        ['doyun', '바로 앞이에요. 불빛 보이는 데까지만 갈게요.'],
        ['sys', '도윤은 왼발을 조금 끌며 어둠 쪽으로 걸어갔다.']
      ], nightWatch);
    } });
  }
  // 첫날 밤: 살아남는 장면이 아니라, 불빛 바로 밖에서 「그것」이 도윤을 끌고 가는 장면
  function nightWatch() {
    const C = c(), d = npcs.doyun, far = antennaAt(), m = game.monster, CREW = ['han', 'seo', 'mina', 'kang'];
    timeTo(285, 3);
    Object.assign(m.stats, { speed: 60, stalk: 40, tol: 0.22 });
    let stage = 0, t = 0, grab = null;
    d.look = null; d.tx = far.x; d.ty = far.y;
    setObj('작전 1일째 — 밤', [{ t: '불 곁에 있는다' }]);
    MEM._tick = (dt) => {
      t += dt;
      if (stage === 0 && Math.hypot(d.x - far.x, d.y - far.y) < 6) { // 도윤이 어둠 가장자리에 닿음 → 등불이 흔들림
        stage = 1; t = 0; d.look = T(C - 20, C - 3);
        for (const k of CREW) npcs[k].look = d;
        say([['kang', '…도윤이 등불이 왜 저러지?']], null, true);
      }
      if (stage === 1) {
        d.lit = Math.random() < 0.6;
        if (t > 2) { // 어둠 속에서 그것이 걸어 나옴 (AI는 멈춰 두고 직접 움직임)
          stage = 2; t = 0; MN.spawn(m, game.p);
          m.alive = true; m.x = far.x - 7 * TS; m.y = far.y - TS; m.stun = 999; m.mode = 'stalk'; m.dir = 1; m.path = [{ x: far.x, y: far.y }];
          G.audio.play('stinger', Math.hypot(m.x - game.p.x, m.y - game.p.y), -0.6);
          for (const k of CREW) npcs[k].look = m;
          say([['mina', '…도윤 뒤에. 저거, 뭐야.']], null, true);
        }
      }
      if (stage === 2) {
        d.lit = Math.random() < 0.6; d.look = m;
        const dx = d.x - m.x, dy = d.y - m.y, L = Math.hypot(dx, dy);
        if (L > 12) { m.x += dx / L * 46 * dt; m.y += dy / L * 46 * dt; m.dir = dx < 0 ? -1 : 1; }
        else { // 붙잡음
          stage = 3; t = 0; d.lit = false; m.dir = -1;
          const pd = Math.hypot(d.x - game.p.x, d.y - game.p.y);
          G.audio.play('scream', pd, -0.6); G.audio.play('growl', pd, -0.6); game.shake = 4;
          items.push({ pic: 'lantern', x: far.x, y: far.y, id: 'dlan' }); // 떨어뜨린 등불
          if (MEM.pole) { MEM.pole.pic = 'mastOff'; MEM.pole.ox = 8; MEM.pole.oy = 8; } if (wire) wire.cut = true; // 안테나 기둥이 쓰러지고 줄이 끊김
          goTo('kang', C - 5, C + 2); // 강이 벌떡 일어나 뛰쳐나가려 함
          goTo('han', C - 4, C + 2); npcs.han.look = npcs.kang; // 대장이 뒤쫓아 가 강을 붙잡음
          say([['doyun', '으아악—! 대장님! 대장—'], ['kang', '도윤!!']], null, true);
        }
      }
      if (stage === 4 && grab) { // 몸싸움: 처음엔 거세게, 말이 오갈수록 힘이 빠짐
        const hk = npcs.kang, hn = npcs.han, amp = 5 * Math.max(0.2, 1 - t / 9), ph = Math.sin(t * 6.5) + 0.35 * Math.sin(t * 17);
        const lunge = Math.max(0, ph) * amp;
        hk.x = grab.x - lunge; hk.y = grab.y + Math.sin(t * 11) * 0.6; hk.tx = hk.x; hk.ty = hk.y; hk.dir = 2; hk.f = lunge > amp * 0.5 ? 1 + (Math.floor(t * 8) % 2) : 0;
        hn.x = hk.x + 10 + lunge * 0.35; hn.y = grab.y + 2; hn.tx = hn.x; hn.ty = hn.y; hn.dir = 2; hn.f = 0; // 뒤로 버티며 끌어당김
      }
      if (stage === 3) { // 어둠 속으로 끌고 감
        m.x -= 40 * dt; m.path = [{ x: m.x - 50, y: m.y }];
        if (!d.hidden) { d.x = m.x + 9; d.y = m.y + 2; d.dir = 2; }
        if (t > 1.6 && !d.hidden) d.hidden = true; // 도윤이 어둠에 삼켜짐
        if (t > 3.2) {
          stage = 4; t = 0; m.alive = false; m.stun = 0; m.path = [];
          const kp = T(C - 2, C + 3);
          const hk = npcs.kang; npcs.han.tx = hk.x + 9; npcs.han.ty = hk.y + 2; npcs.han.look = hk; hk.look = far; // 강 바로 곁에 붙음
          grab = { x: hk.x, y: hk.y }; npcs.han.grab = hk; // 몸싸움: 강이 어둠 쪽으로 몸을 던지고, 대장이 팔을 잡아 끌어당김
          say([
            ['sys', '대장이 뛰쳐나가려는 강의 팔을 뒤에서 붙잡았다.'],
            ['kang', '놔! 내가 간다고!'],
            ['han', '앉아! 불 밖으로 한 발짝도 나가지 마.'],
            ['kang', '도윤이 끌려갔다고요! 바로 눈앞에서!'],
            ['seo', '…강. 지금 나가면 너도 끌려가. 저건 빛 밖에서만 움직여.'],
            ['han', '불 곁에 붙어. 아침이 오면 찾는다. 그 전엔 아무도 못 나가.']
          ], () => {
            grab = null; npcs.han.grab = null;
            npcs.kang.tx = kp.x; npcs.kang.ty = kp.y; goTo('han', C, C - 1); // 강을 불가로 끌고 돌아옴
            for (const k of CREW) npcs[k].look = far;
            setTimeout(() => {
              MEM.voice('막내야… 이쪽이야. 왼발이 좀 아파서 그래.', '도윤의 목소리', far); G.audio.play('whisper', 200, -0.6);
              say([['kang', '…저거, 도윤이 목소리잖아.'], ['han', '대답하지 마. 아무도.']], () => {
                // 숲에서 무언가가 돌아 나옴: 오른발은 성큼, 왼발은 질질 — 도윤의 걸음으로
                const a = { x: far.x - 13 * TS, y: far.y + 14 }, b = { x: far.x + 2, y: far.y + 12 };
                m.alive = true; m.mode = 'stalk'; m.stun = 999; m.x = a.x; m.y = a.y; m.dir = 1; m.path = [];
                for (const k of CREW) npcs[k].look = m;
                let wt = 0, prev = 0.9;
                MEM._tick = (dt) => {
                  wt += dt; const ph = (wt * 0.9) % 1, pm = Math.hypot(m.x - game.p.x, m.y - game.p.y);
                  m.x += (ph < 0.45 ? 30 : 7) * dt; m.y = a.y + (b.y - a.y) * G.clamp((m.x - a.x) / (b.x - a.x), 0, 1); m.dir = 1;
                  if (ph < 0.45 && prev >= 0.45) G.audio.play('step', pm, -0.6); else if (ph >= 0.45 && prev < 0.45) G.audio.play('drag', pm, -0.6);
                  prev = ph;
                  if (m.x >= b.x) {
                    m.alive = false; m.stun = 0; MEM._tick = null;
                    // 그 밤에 생긴 자국: 숲 쪽(서쪽)으로 끌려간 두 줄 고랑 + 숲에서 돌아 나온, 왼발을 끄는 맨발 걸음
                    G.evidence.trail(decals, far.x, far.y, far.x - 13 * TS, far.y - 2 * TS, 3, ['drag'], 0, { seed: 8, bend: 0.06, wobble: 1.2, gaps: 0.12 });
                    G.evidence.trail(decals, a.x, a.y, b.x, b.y, 6, ['bareDrag', 'bare'], 1.7, { seed: 3, bend: 0.06 });
                    say([['mina', '…왼발을 끌어. 도윤이처럼.'], ['sys', '그것은 도윤이 서 있던 자리까지 걸어 나왔다가, 다시 어둠 속으로 물러났다.'], ['sys', '그 밤, 아무도 잠들지 못했다.']], () => {
                      api.fadeOut();
                      setTimeout(() => { setTime(396); api.fadeIn(); dawn1(); }, 1600);
                    });
                  }
                };
              });
            }, 2200);
          });
        }
      }
    };
  }
  MEM.caught = function (m) {
    const C = c(), p = game.p;
    G.audio.play('scream', 0, 0); game.shake = 6; game.flash = 1; api.fadeOut();
    MN.leave(m);
    setTimeout(() => {
      const s = T(C, C + 3); p.x = s.x; p.y = s.y; api.fadeIn();
      say([['sys', '…기억이 흐려진다. 다시.'], ['han', '불빛 밖으로 나가지 마라. 그것은 어둠에서만 움직인다.']], null, true);
      if (timer) { timer.t = Math.max(timer.t, 60); setTimeout(() => { if (timer) MN.spawn(m, p); }, 4000); }
    }, 900);
  };
  // 그것이 노리는 사람: 나보다 가까이 있는 대원이 있으면 그쪽 (숨은 사람 · 사라진 사람은 빼고)
  MEM.prey = function (m, p) {
    let best = null, bd = Math.hypot(p.x - m.x, p.y - m.y) * 0.9;
    for (const k in npcs) { const n = npcs[k]; if (n.hidden || n.small) continue; const d = Math.hypot(n.x - m.x, n.y - m.y); if (d < bd) { bd = d; best = { x: n.x, y: n.y, key: k }; } }
    return best;
  };
  MEM.npcNear = function (m, r) { for (const k in npcs) { const n = npcs[k]; if (!n.hidden && Math.hypot(n.x - m.x, n.y - m.y) < r) return k; } return null; };
  // 대원이 붙잡힘: 비명 → 다른 대원들이 불 쪽으로 끌어당김 (이야기상 이 밤엔 아무도 더 잃지 않음)
  MEM.npcCaught = function (k, m) {
    const n = npcs[k], p = game.p, C = c(), d = Math.hypot(n.x - p.x, n.y - p.y);
    G.audio.play('scream', d, G.clamp((n.x - p.x) / 200, -1, 1)); game.shake = 3;
    const f = T(C, C + 1), a = Math.atan2(f.y - n.y, f.x - n.x); n.x += Math.cos(a) * 22; n.y += Math.sin(a) * 22;
    if (W.blockPx(n.x, n.y, 'player')) { n.x = f.x + 20; n.y = f.y + 20; }
    const lines = { han: [['han', '큭…! 불 쪽으로 붙어!']], seo: [['seo', '아악! …괜찮아, 괜찮아. 안 물렸어.'], ['han', '의무관, 불 곁으로!']], mina: [['mina', '꺄악! 뭐, 뭐가 내 어깨를—'], ['kang', '이쪽으로! 손 잡아!']], kang: [['kang', '으아악! 놔, 이거 놔!'], ['han', '끌어당겨! 불빛 안으로!']], doyun: [['doyun', '으악!']] };
    say(lines[k] || [[k, '으악!']], null, true);
  };
  MEM.voice = function (text, who, from) { const p = game.p, d = Math.hypot(from.x - p.x, from.y - p.y); game.voiceText(text, who, d, G.clamp((from.x - p.x) / 150, -1, 1)); };

  // ---------------- 4막: 사라진 도윤 · 기록을 먹는 것 ----------------
  function dawn1() {
    const C = c();
    timeTo(405, 5, () => {
      say([['kang', '……날 밝았어. 도윤 찾으러 가.'], ['han', '간다. 막내랑 미나는 도윤이 끌려간 자리. 강은 북쪽 숲 가.']], () => {
        setObj('작전 2일째 — 새벽', [{ t: '도윤을 찾는다' }]);
        const far = antennaAt();
        goTo('mina', Math.floor(far.x / TS) + 1, Math.floor(far.y / TS) + 1);
        target({ x: far.x, y: far.y, prompt: 'E 살펴보기', act: () => {
          clearTargets(); const l = items.find((q) => q.id === 'dlan'); if (l) l.done = true;
          say([['sys', '도윤의 등불. 아직 따뜻하다. 유리가 깨져 있다.'], ['sys', '어제 함께 세운 안테나 기둥이 쓰러져 있다. 줄은 중간에서 끊겼다.']], () => G.evidence.show('drag', '숲 쪽으로 끌려간 자국. 그 옆으로 돌아 나온 발자국 한 줄.', () => say([
            ['sys', '무언가 끌려간 자국이 숲으로 길게 이어진다.'],
            ['sys', '그 옆에, 숲에서 마을 쪽으로 돌아 나온 발자국이 한 줄 있다. 어젯밤 그것이 걸어 나온 길이다.'],
            ['sys', '맨발이다. 오른발은 또렷하고, 왼발은 질질 끌려 길게 번져 있다.'],
            ['mina', '끌려간 건 도윤이야. 그런데 돌아 나온 이 걸음은… 왼발을 끄는 게, 도윤 걸음이야.'],
            ['mina', '근데 맨발이야. 도윤은 장화를 신고 있었어. 걸음만 흉내 낸 거야.']
          ], () => {
            // 둘째 날엔 아직 아무도 정체를 모름 → 사흘 동안 이상한 일이 쌓인 뒤 4일째에 깨달음
            say([['han', '…자국은 여기서 끊긴다. 오늘은 돌아간다.'], ['mina', '대장님, 저 걸음—'], ['han', '안다. 적어 둬, 막내. 본 건 전부.']], () => {
              setObj(null); api.fadeOut();
              setTimeout(() => api.showStory({ ch: '사흘', lines: [
                '사흘 동안 도윤을 찾았다. 끌린 자국은 매번 숲 가에서 끊겼다.',
                '밤마다 숲에서 왼발을 끄는 걸음 소리가 났다. 도윤의 목소리가 우리를 불렀다.',
                '대장은 같은 길로 두 번 다니지 말라고 명령했다. 숨는 자리도 매일 바꿨다.',
                '나는 전부 적었다. 기록 담당이니까.',
                '그런데 적어 둔 줄이, 하룻밤에 한 줄씩 사라지기 시작했다.'
              ] }, () => day4(C)), 900);
            });
          })));
        } });
      });
    });
  }
  // 작전 4일째 새벽: 수첩에서 기록이 사라진 걸 확인하고 정체를 깨달음
  function day4(C) {
    for (const k of ['han', 'seo', 'mina', 'kang']) { const n = npcs[k]; n.follow = null; }
    goTo('han', C, C - 1); goTo('seo', C + 2, C); goTo('mina', C + 2, C + 2); goTo('kang', C - 2, C + 2);
    for (const k of ['han', 'seo', 'mina', 'kang']) { const n = npcs[k]; n.x = n.tx; n.y = n.ty; n.look = T(C, C + 1); }
    const s = T(C, C + 3); game.p.x = s.x; game.p.y = s.y; game.p.dir = 1;
    setTime(408); api.fadeIn(); api.banner('작전 4일째', '새벽');
    setTimeout(() => say([['seo', '막내야, 요즘 수첩이 이상하다고 했지? 줘 봐.']], () => {
      setObj('작전 4일째 — 새벽', [{ t: '의무관에게 작전 수첩을 건넨다' }]);
      target({ who: 'seo', prompt: 'E 수첩 건네기', act: () => {
        clearTargets(); setObj(null);
        say([
          ['sys', '의무관이 수첩을 넘겼다. 도윤에 대해 적은 줄이 전부 하얗게 비어 있다.'],
          ['sys', '밤의 걸음 소리를 적은 줄도, 목소리를 적은 줄도. 분명히 적었던 것들이다.'],
          ['seo', '사흘 동안 지켜봤어. 그게 도윤 목소리를 낼 때마다, 여기서 한 줄씩 사라졌어.'],
          ['seo', '…그것은 기억을 먹어. 사람 머릿속에 있는 것도, 종이에 적힌 것도.'],
          ['seo', '먹은 만큼 자라. 도윤을 먹었으니 이제 도윤처럼 걷고, 도윤처럼 말하는 거야.'],
          ['han', '그럼 제일 많이 적는 사람이 제일 맛있는 먹이겠군. 그게 먹으면 제일 많이 배우고.'],
          ['seo', '…막내. 넌 우리 전부를 적었잖아. 이름도, 버릇도, 작전도.'],
          ['sys', '모두가 나를 봤다.']
        ], splitDay);
      } });
    }), 2200);
  }
  // ---------------- 4.5막: 남쪽 모래땅 — 강과 미나가 사라진 날 (직접 임무 수행) ----------------
  let DS = null; // 모래땅 상태: 전원 · 투광등 · 측정 중인 일 · 주파수 맞추기
  function desertPics() {
    if (pic.mast) return;
    pic.mast = mk(16, 62, (x, r) => { r(7, 6, 2, 54, '#8a8e94'); r(8, 6, 1, 54, '#b4b8bc'); for (let y = 12; y < 58; y += 9) { r(4, y, 8, 1, '#6a6e74'); } r(2, 2, 12, 3, '#c8ccd0'); r(3, 0, 1, 3, '#c8ccd0'); r(12, 0, 1, 3, '#c8ccd0'); r(9, 4, 1, 1, '#e04030'); r(3, 60, 10, 2, 'rgba(0,0,0,0.35)'); });
    pic.mastOff = mk(16, 10, (x, r) => { r(1, 5, 14, 3, '#8a8e94'); r(1, 5, 14, 1, '#b4b8bc'); r(2, 8, 12, 2, 'rgba(0,0,0,0.35)'); });
    pic.gen = mk(26, 20, (x, r) => { r(1, 17, 24, 3, 'rgba(0,0,0,0.4)'); r(2, 6, 22, 12, '#5a6a3a'); r(2, 6, 22, 2, '#74864c'); r(2, 16, 22, 2, '#3e4a28'); r(5, 9, 7, 5, '#2a3020'); r(6, 10, 5, 1, '#c8a040'); r(15, 9, 7, 6, '#3a4428'); for (let i = 16; i < 22; i += 2) r(i, 10, 1, 4, '#222818'); r(20, 2, 2, 5, '#44403a'); r(19, 1, 4, 2, '#5a564e'); r(3, 4, 5, 2, '#a83a2a'); });
    pic.radio = mk(18, 14, (x, r) => { r(1, 11, 16, 3, 'rgba(0,0,0,0.35)'); r(2, 4, 14, 8, '#3a3e34'); r(2, 4, 14, 1, '#545a4a'); r(4, 6, 6, 4, '#1c2a22'); r(5, 7, 4, 1, '#5ad08a'); r(11, 6, 2, 2, '#8a8a80'); r(14, 6, 1, 2, '#8a8a80'); r(14, 0, 1, 5, '#6a6a64'); });
    pic.probe = mk(10, 18, (x, r) => { r(4, 6, 2, 11, '#8a6a44'); r(2, 3, 6, 5, '#d8b030'); r(3, 4, 4, 1, '#1a1a18'); r(2, 16, 6, 2, 'rgba(0,0,0,0.35)'); });
    pic.probeDone = mk(10, 18, (x, r) => { r(4, 6, 2, 11, '#8a6a44'); r(2, 3, 6, 5, '#d8b030'); r(3, 4, 4, 1, '#5ad08a'); r(2, 16, 6, 2, 'rgba(0,0,0,0.35)'); });
    pic.shrub = mk(18, 14, (x, r) => { r(2, 12, 14, 2, 'rgba(0,0,0,0.35)'); for (const [a, b, c2, d] of [[8, 3, 2, 10], [4, 6, 2, 7], [12, 5, 2, 8], [6, 2, 1, 4], [11, 2, 1, 4]]) r(a, b, c2, d, '#6a5a34'); for (const [a, b] of [[3, 5], [13, 4], [7, 1], [10, 2], [5, 8], [14, 8]]) r(a, b, 2, 2, '#e8e4d4'); }); // 잎 끝이 하얗게 탈색
    pic.cactus = mk(18, 24, (x, r) => { r(3, 22, 12, 2, 'rgba(0,0,0,0.35)'); for (let y = 4; y < 22; y++) { const dx = Math.round(Math.pow((22 - y) / 18, 2) * 7); r(6 - dx, y, 4, 1, '#4a6a3a'); r(6 - dx, y, 1, 1, '#6a8a52'); } r(2, 10, 2, 4, '#4a6a3a'); r(1, 6, 2, 5, '#4a6a3a'); }); // 해를 등지고 그늘 쪽으로 휜 선인장
    pic.roots = mk(22, 12, (x, r) => { r(2, 10, 18, 2, 'rgba(0,0,0,0.3)'); r(12, 3, 6, 4, '#6a5a34'); r(14, 1, 2, 3, '#e8e4d4'); for (const [a, b, c2] of [[2, 6, 10], [4, 8, 8], [6, 4, 6], [1, 9, 6]]) r(a, b, c2, 1, '#8a7650'); });
    pic.lizard = mk(14, 6, (x, r) => { r(2, 2, 8, 2, '#8a7a50'); r(10, 2, 3, 1, '#8a7a50'); r(0, 3, 3, 1, '#7a6a44'); r(3, 1, 1, 1, '#6a5a3a'); r(7, 1, 1, 1, '#6a5a3a'); r(3, 4, 1, 1, '#6a5a3a'); r(7, 4, 1, 1, '#6a5a3a'); r(11, 2, 1, 1, '#101010'); }); // 그림자가 없음
    pic.sensor = mk(12, 16, (x, r) => { r(2, 14, 8, 2, 'rgba(0,0,0,0.35)'); r(5, 7, 1, 8, '#5a5a5a'); r(2, 13, 2, 2, '#5a5a5a'); r(8, 13, 2, 2, '#5a5a5a'); r(2, 2, 8, 6, '#3a4a5a'); r(3, 3, 6, 3, '#1a2028'); r(4, 4, 2, 1, '#e04030'); });
    pic.flood = mk(12, 30, (x, r) => { r(5, 8, 2, 21, '#5a5e64'); r(2, 2, 8, 6, '#2a2c30'); r(3, 3, 6, 4, '#d8d8c8'); r(3, 28, 6, 2, 'rgba(0,0,0,0.35)'); });
    pic.floodSpot = mk(12, 8, (x, r) => { r(2, 3, 8, 3, 'rgba(230,220,160,0.35)'); });
    pic.cage = mk(56, 40, (x, r) => { r(2, 36, 52, 3, 'rgba(0,0,0,0.3)'); for (const px of [2, 52]) for (const py of [8, 30]) r(px, py - 6, 2, 8, '#8a8e94'); r(2, 2, 52, 2, '#8a8e94'); r(2, 24, 52, 2, '#8a8e94'); r(2, 2, 2, 24, '#6a6e74'); r(52, 2, 2, 24, '#6a6e74'); for (let i = 8; i < 52; i += 6) r(i, 3, 1, 22, 'rgba(160,166,172,0.55)'); r(24, 30, 8, 4, '#3a3e34'); r(26, 31, 4, 1, '#5ad08a'); }); // 빛 감옥 시제품 (가운데: 강의 무전기 = 미끼)
    pic.wrench = mk(12, 6, (x, r) => { r(1, 2, 8, 2, '#9a9ea4'); r(8, 1, 3, 4, '#9a9ea4'); r(9, 2, 1, 2, '#2a2a2a'); });
    pic.fuel = mk(12, 14, (x, r) => { r(1, 12, 10, 2, 'rgba(0,0,0,0.35)'); r(2, 3, 8, 10, '#a83a2a'); r(2, 3, 8, 1, '#c8543e'); r(7, 1, 3, 2, '#2a2a2a'); r(3, 6, 2, 5, '#7a2a1e'); });
    pic.tower = mk(64, 112, (x, r) => { // 옛 기상 관측탑: 콘크리트 기둥 + 꼭대기 관측실 + 난간, 북서쪽으로 늘어진 그림자
      x.fillStyle = 'rgba(20,14,8,0.32)'; x.beginPath(); x.moveTo(26, 108); x.lineTo(38, 108); x.lineTo(14, 70); x.lineTo(2, 70); x.closePath(); x.fill();
      r(24, 30, 16, 78, '#8e887a'); r(24, 30, 3, 78, '#aaa496'); r(37, 30, 3, 78, '#6e685c'); for (let y = 40; y < 104; y += 12) { r(24, y, 16, 1, '#7a7468'); r(30, y + 3, 4, 5, '#2a2c30'); }
      r(28, 100, 8, 8, '#3a3026'); r(29, 101, 6, 7, '#221c16'); // 아래 문
      r(16, 14, 32, 16, '#9a9486'); r(16, 14, 32, 2, '#bab4a6'); r(16, 28, 32, 2, '#6e685c'); for (let i = 19; i < 46; i += 7) r(i, 18, 5, 7, '#2e3a44'); r(20, 19, 2, 2, '#6a8aa0');
      r(13, 12, 38, 2, '#5a5a5e'); for (let i = 13; i < 51; i += 4) r(i, 8, 1, 4, '#5a5a5e'); r(13, 8, 38, 1, '#5a5a5e'); // 난간
      r(31, 0, 2, 12, '#7a7e84'); r(27, 3, 10, 1, '#7a7e84'); r(36, 2, 3, 3, '#c8ccd0'); // 풍향계
      r(22, 106, 20, 4, 'rgba(0,0,0,0.3)');
    });
    pic.rubble = mk(20, 10, (x, r) => { r(1, 8, 18, 2, 'rgba(0,0,0,0.3)'); r(2, 4, 6, 4, '#8a7e68'); r(9, 5, 5, 3, '#766c58'); r(14, 3, 4, 5, '#9a8e76'); });
  }
  function desertSite(SX, SY) {
    const GR = W.GR, RC = 28;
    // 이 일대엔 원래 지도의 폐허가 생기지 않게 (격자 칸을 비워 둠) + 이미 생긴 것도 치움
    for (let ry = Math.floor((SY - 40) / RC); ry <= Math.floor((SY + 40) / RC); ry++) for (let rx = Math.floor((SX - 52) / RC); rx <= Math.floor((SX + 52) / RC); rx++) W.ruinCache.set(ry * 4096 + rx, null);
    W.ruins = W.ruins.filter((R) => R.x0 + R.w < SX - 52 || R.x0 > SX + 52 || R.y0 + R.h < SY - 40 || R.y0 > SY + 40);
    for (let y = SY - 34; y <= SY + 34; y++) for (let x = SX - 46; x <= SX + 46; x++) {
      const e = ((x - SX) / 46) ** 2 + ((y - SY) / 34) ** 2; if (e > 1) continue;
      W.so(W.idx(x, y), 0); W.data.delete(W.idx(x, y));
      const ridge = Math.sin(x * 0.3 + Math.sin(y * 0.19) * 2.2) + Math.sin(y * 0.45 + x * 0.07) * 0.6;
      W.setG(x, y, ridge < -1.05 || (e > 0.92 && G.hash(x, y, 77) < 0.5) ? GR.sand : GR.dune); // 밝은 모래 언덕이 대부분, 골짜기 · 가장자리만 어두운 모래
    }
    const tw = house(SX - 3, SY - 10, 7, 5); // 옛 관측탑 1층 (문은 남쪽)
    DS.tower = tw;
  }
  function desertDay() {
    const C = c(), SX = C, SY = C + 90;
    desertPics();
    DS = { SX, SY, power: false, lamps: [], job: null, tune: null, cage: null, cageOn: false, done: {} };
    desertSite(SX, SY); W.chunks.clear();
    props.push({ pic: 'tower', ...T(SX - 8, SY - 7), ox: 32, oy: 108 }); DS.towerAt = T(SX - 8, SY - 7);
    for (const k of ['han', 'seo', 'doyun', 'kid']) if (npcs[k]) npcs[k].hidden = true;
    const place = (k, x, y) => { const n = npcs[k], p = T(x, y); n.hidden = false; n.x = n.tx = p.x; n.y = n.ty = p.y; n.follow = null; n.look = null; n.lit = false; n.grab = null; };
    place('kang', SX - 2, SY + 12); place('mina', SX + 2, SY + 12);
    props.push({ pic: 'truck', ...T(SX - 6, SY + 15), ox: 42, oy: 46 });
    { const f = T(SX - 2, SY - 9); DS.fuelIt = { pic: 'fuel', x: f.x, y: f.y, id: 'fuel' }; items.push(DS.fuelIt); }
    const s = T(SX, SY + 13); game.p.x = s.x; game.p.y = s.y; game.p.dir = 0; game.p.lan.on = false;
    const put = (p, x, y, id) => { const q = T(x, y); const it = { pic: p, x: q.x, y: q.y, id }; items.push(it); return it; };
    DS.it = {
      mastBase: put('mastOff', SX + 5, SY - 6, 'mast'), gen: put('gen', SX + 6, SY - 2, 'gen'), radio: put('radio', SX, SY - 8, 'radio'),
      p1: put('probe', SX - 15, SY - 3, 'p1'), p2: put('probe', SX + 12, SY + 4, 'p2'), p3: put('probe', SX + 9, SY - 13, 'p3'),
      sensor: put('sensor', SX - 11, SY + 8, 'sensor'), lizard: put('lizard', SX + 18, SY + 7, 'lizard'),
      s1: put('shrub', SX - 7, SY + 9, 's1'), s2: put('cactus', SX + 2, SY - 13, 's2'), s3: put('roots', SX - 18, SY + 4, 's3')
    };
    setTime(110); api.fadeIn(); api.banner('작전 9일째', '남쪽 모래땅 · 옛 관측탑');
    setTimeout(() => say([
      ['kang', '여기가 옛 관측탑이야. 기상청이 버린 거. 발전기는 살아 있을 거야, 아마.'],
      ['mina', '모래땅은 그림자가 짧아. 한낮엔 그것도 숨을 데가 없을 거야.'],
      ['mina', '관리청 조사 항목대로 가자. 통신부터 살리고, 방사선, 생명 반응, 식생, 그리고 그림자.'],
      ['kang', '막내, 도윤이 하던 거 할 줄 알지? 안테나 세우고 주파수 잡는 거.'],
      ['me', '배운 대로 해 볼게요.']
    ], desertTasks), 2000);
  }
  // E를 한 번 누르면 시작, 곁에 머무는 동안 진행 (멀어지면 끊김)
  function hold(tg, sec, label, done) { DS.job = { tg, t: 0, sec, label, done }; }
  function desertTasks() {
    const { SX, SY } = DS, it = DS.it;
    const R = { ant: { t: '통신: 관측탑 옆에 안테나를 세운다' }, gen: { t: '통신: 발전기를 돌린다' }, tune: { t: '통신: 무전기 주파수를 맞춰 본부를 부른다' },
      rad: { t: '방사선 농도를 잰다', n: 0, of: 3 }, life: { t: '생명 반응을 조사한다', n: 0, of: 2 }, plant: { t: '식물 시료를 채취한다', n: 0, of: 3 }, shadow: { t: '미나와 관측탑 그림자 길이를 잰다' } };
    DS.rows = R; setObj('작전 9일째 — 모래땅 조사', Object.values(R));
    const check = () => { drawObj(); if (R.ant.done && R.gen.done && R.tune.done && R.rad.n >= 3 && R.life.n >= 2 && R.plant.n >= 3 && R.shadow.done) setTimeout(desertReport, 1200); };
    const talk = (lines, then) => say(lines, () => { if (then) then(); check(); }, true);
    const gone = (tg) => { const k = targets.indexOf(tg); if (k >= 0) targets.splice(k, 1); };
    // 통신: 안테나 → 발전기 → 주파수
    target({ x: it.mastBase.x, y: it.mastBase.y, prompt: 'E 안테나 세우기', act: (tg) => hold(tg, 2.5, '안테나 세우는 중', () => {
      gone(tg); it.mastBase.done = true; props.push({ pic: 'mast', x: it.mastBase.x, y: it.mastBase.y + 2, ox: 8, oy: 60 }); R.ant.done = true; G.audio.play('build', 0, 0);
      goTo('kang', SX + 8, SY - 2); npcs.kang.look = it.gen;
      talk([['kang', '좋아. 케이블은 내가 발전기에 물려 놨어. 시동은 네가 걸어. 줄 세게 당겨.']]);
    }) });
    let pulls = 0;
    target({ x: it.gen.x, y: it.gen.y, when: () => R.ant.done, prompt: 'E 시동줄 당기기', act: (tg) => {
      pulls++; G.audio.play('rummage', 0, 0); game.shake = 1;
      if (pulls === 1) talk([['sys', '털털털… 푸스스. 꺼졌다.']]);
      else if (pulls === 2) talk([['kang', '초크 닫고! 한 번만 더!']]);
      else { gone(tg); DS.power = true; R.gen.done = true; G.audio.play('door', 0, 0); talk([['sys', '발전기가 부르릉 살아났다. 관측소 창에 불이 들어왔다.'], ['kang', '살았네. 기상청 놈들, 물건 하나는 튼튼하게 만들었어.']]); }
    } });
    target({ x: it.radio.x, y: it.radio.y, when: () => R.gen.done, prompt: 'E 주파수 맞추기', act: (tg) => {
      DS.tune = { n: 0, need: 3, ph: 0, zc: 0.3 + Math.random() * 0.4, done: () => {
        gone(tg); R.tune.done = true; G.audio.play('bleep', 0, 0);
        talk([
          ['me', '여기는 특수조사대. 본부, 들립니까.'],
          ['hq', '……지지직… 본부 수신. 조사대, 도윤 통신관은 어떻게 됐나.'],
          ['me', '도윤은… 실종입니다. 통신은 제가 인수했습니다.'],
          ['hq', '수신. 조사 항목 측정치를 정리해 보고할 것. 이상.']
        ]);
      } };
    } });
    // 방사선 (세 곳)
    const RAD = {
      p1: [['sys', '계측기 바늘이 가만히 있다. 0.11 μSv/h. 자연 방사선 수준. 정상.']],
      p2: [['sys', '0.12 μSv/h. 정상. 모래도, 공기도 깨끗하다.']],
      p3: [['sys', '모래 언덕 그늘. 0.11 μSv/h… 수치는 정상이다.'], ['sys', '그런데 그늘에 들어서자 계측기 화면이 어둡게 흐려진다. 조도계를 꺼냈다.'], ['sys', '그늘 안이 바깥보다 마흔 배 어둡다. 해가 바로 머리 위에 있는데.'], ['mina', '방사선이 아니야. 빛이… 먹히고 있어. 그늘 안에서.']]
    };
    for (const k of ['p1', 'p2', 'p3']) target({ x: it[k].x, y: it[k].y, prompt: 'E 방사선 측정', act: (tg) => hold(tg, 3, '측정 중', () => { gone(tg); it[k].pic = 'probeDone'; R.rad.n++; G.audio.play('pick', 0, 0); talk(RAD[k]); }) });
    // 생명 반응
    target({ x: it.sensor.x, y: it.sensor.y, prompt: 'E 생체 감지기 돌리기', act: (tg) => hold(tg, 3, '탐지 중', () => {
      gone(tg); R.life.n++; G.audio.play('bleep', 0, 0);
      talk([['sys', '반경 50미터. 곤충 0. 설치류 0. 조류 0. 모래 속 미생물 반응… 없음.'], ['sys', '살아 있는 것이 하나도 없다.'], ['kang', '사막이라도 개미 한 마리는 있어야 정상이야.']]);
    }) });
    target({ x: it.lizard.x, y: it.lizard.y, prompt: 'E 살펴보기', act: (tg) => {
      gone(tg); R.life.n++;
      talk([['sys', '도마뱀 한 마리. 살아 있다. 눈을 깜빡인다. 그런데 움직이지 않는다.'], ['sys', '…그림자가 없다. 한낮의 해 아래, 이 도마뱀 밑에만 그림자가 없다.'], ['mina', '몸은 두고 그림자만 가져간 거야. …생명 반응이 안 잡힌 이유가 그거야.']]);
    } });
    // 식물 시료
    const PL = {
      s1: [['sys', '마른 덤불. 잎 끝이 하얗게 탈색됐다. 엽록소가 빠져나간 것 같다.']],
      s2: [['sys', '선인장. 해를 등지고, 관측탑 그늘 쪽으로 휘어 자랐다.'], ['mina', '굴광성이 뒤집혔어. 빛이 아니라 그늘을 향해 자라.']],
      s3: [['sys', '뿌리째 뽑힌 덤불. 뿌리가 모래 위로, 그늘 쪽으로 기어 나와 있다.'], ['sys', '지난밤에 스스로 움직인 것처럼.']]
    };
    for (const k of ['s1', 's2', 's3']) target({ x: it[k].x, y: it[k].y, prompt: 'E 시료 채취', act: (tg) => hold(tg, 2, '채취 중', () => { gone(tg); R.plant.n++; G.audio.play('rustle', 0, 0); talk(PL[k]); }) });
    // 그림자 길이 (미나와 함께)
    target({ who: 'mina', prompt: 'E 그림자 재는 걸 돕는다', when: () => !DS.done.shadowGo, act: (tg) => {
      gone(tg); DS.done.shadowGo = true; goTo('mina', SX - 11, SY - 8); npcs.mina.look = T(SX - 13, SY - 10);
      const tip = T(SX - 13, SY - 10); // 탑 그림자 끝 (북서쪽)
      talk([['mina', '저 관측탑 높이 9미터. 지금 해 고도면 그림자는 3.2미터여야 해. 그림자 끝에 말뚝 박아 줘.']]);
      target({ x: tip.x, y: tip.y, prompt: 'E 말뚝 박고 줄자 당기기', act: (tg2) => hold(tg2, 2, '재는 중', () => {
        gone(tg2); items.push({ pic: 'stake', x: tip.x, y: tip.y, id: 'tip' }); R.shadow.done = true;
        talk([['sys', '줄자를 당겼다. 4.1미터.'], ['mina', '…90센티나 길어. 계산이 틀린 게 아니야. 그림자가 탑보다 먼저 자라고 있어.'], ['mina', '내 그림자도 그래. 아까 내가 멈췄는데, 그림자가 한 걸음 더 갔어.']]);
      }) });
    } });
  }
  function desertReport() {
    if (DS.reported) return; DS.reported = true;
    setObj('작전 9일째 — 모래땅 조사', [{ t: '무전기로 측정치를 보고한다' }]);
    target({ x: DS.it.radio.x, y: DS.it.radio.y, prompt: 'E 보고하기', act: () => {
      clearTargets(); setObj(null);
      say([
        ['me', '본부, 조사대 측정치 보고합니다.'],
        ['me', '방사선 정상. 반경 50미터 생명 반응 없음. 식생 이상, 빛 반대 방향으로 생장. 그림자 실측이 계산보다 28퍼센트 깁니다.'],
        ['hq', '……수신. 조사대에 지시한다.'],
        ['hq', '이상 개체 표본을 확보할 것. 확보 전까지 현장 봉쇄 유지. 철수 불허.'],
        ['kang', '표본? 저걸 잡아 오라고?'],
        ['mina', '대장님 설계도 있어. 빛 감옥. 탑 발전기면 돌릴 수 있어.'],
        ['kang', '…오늘 밤에 시험해 보자. 어차피 나가지도 못하는데.']
      ], desertDusk);
    } });
  }
  function desertDusk() {
    const { SX, SY } = DS, it = DS.it;
    goTo('kang', SX - 1, SY - 3); goTo('mina', SX + 1, SY - 3);
    timeTo(262, 6, () => {
      DS.flicker = 2.5; G.audio.play('bleep', 0, 0);
      say([['sys', '해가 지자 투광등이 깜빡였다.'], ['kang', '연료 필터야. 금방 보고 올게. 너희는 불빛 안에 있어.']], () => {
        goTo('kang', SX + 8, SY - 1); npcs.kang.lit = true;
        setTimeout(() => {
          DS.power = false; DS.flicker = 0; npcs.kang.hidden = true; G.audio.play('thud', 120, 0.6); game.p.lan.on = true; npcs.mina.lit = true;
          say([['sys', '발전기 소리가 멎었다. 강의 손전등 불빛도.'], ['mina', '강? …강!'], ['mina', '발전기 쪽이야. 같이 가.']], () => {
            follow('mina', game.p, 2.4);
            setObj('작전 9일째 — 해 진 뒤', [{ t: '발전기로 가 본다' }]);
            const g0 = it.gen;
            G.evidence.trail(decals, g0.x + 8, g0.y + 4, g0.x + 7 * TS, g0.y + 4 * TS, 6, ['boot', 'bootL'], 1.7, { seed: 11, bend: 0.05 });
            items.push({ pic: 'wrench', x: g0.x + 10, y: g0.y + 8, id: 'wrench' });
            target({ x: g0.x, y: g0.y, r: 26, reach: (tg) => {
              targets.splice(targets.indexOf(tg), 1);
              say([
                ['sys', '강은 없다. 렌치가 모래 위에 떨어져 있다.'],
                ['sys', '강의 장화 자국이 그늘진 모래 언덕 쪽으로 이어지다가, 뚝 끊겼다. 그 뒤로는 아무것도 없다.'],
                ['mina', '……발전기부터 살려. 어두우면 우리도 끝이야.']
              ], () => {
                let p2 = 0; setObj('작전 9일째 — 해 진 뒤', [{ t: '발전기를 다시 돌린다' }]);
                target({ x: g0.x, y: g0.y, prompt: 'E 시동줄 당기기', act: (tg2) => {
                  p2++; G.audio.play('rummage', 0, 0); game.shake = 1;
                  if (p2 < 2) { say([['sys', '털털… 꺼졌다. 손이 떨린다.']], null, true); return; }
                  targets.splice(targets.indexOf(tg2), 1); DS.power = true; G.audio.play('door', 0, 0); setObj(null);
                  const dune = T(SX + 14, SY + 3);
                  setTimeout(() => {
                    MEM.voice('어이, 막내. 이쪽 그늘 시원하다. 와 봐.', '강의 목소리', dune); G.audio.play('whisper', 180, 0.6);
                    say([['mina', '대답하지 마.'], ['sys', '어둠 속에서 누군가 웃었다. 강의 웃음소리였다.'], ['mina', '…오늘 밤에 빛 감옥을 켜. 강을 데려간 게 아직 근처에 있어.']], desertNight);
                  }, 1500);
                } });
              });
            } });
          });
        }, 3000);
      });
    });
  }
  function desertNight() {
    const { SX, SY } = DS, cx = SX - 10, cy = SY + 4, cc = T(cx, cy);
    DS.cage = { x: cc.x, y: cc.y }; props.push({ pic: 'cage', x: cc.x, y: cc.y + 14, ox: 28, oy: 38 });
    npcs.mina.follow = null; goTo('mina', cx + 5, cy + 4); npcs.mina.look = cc;
    timeTo(292, 4);
    const rows = [{ t: '빛 감옥 둘레에 투광등을 세운다', n: 0, of: 4 }];
    setObj('작전 9일째 — 밤', rows);
    const spots = [[-3, -2], [3, -2], [-3, 2], [3, 2]].map(([dx, dy]) => T(cx + dx, cy + dy));
    for (const p of spots) { const sp = { pic: 'floodSpot', x: p.x, y: p.y, id: 'fs' }; items.push(sp); target({ x: p.x, y: p.y, prompt: 'E 투광등 세우기', act: (tg) => hold(tg, 1.5, '세우는 중', () => {
      targets.splice(targets.indexOf(tg), 1); sp.done = true; props.push({ pic: 'flood', x: p.x, y: p.y, ox: 6, oy: 28 }); DS.lamps.push({ x: p.x, y: p.y - 10 }); rows[0].n++; drawObj(); G.audio.play('build', 0, 0);
      if (rows[0].n >= 4) cageWait();
    }) }); }
  }
  function cageWait() {
    const cc = DS.cage, m = game.monster, sw = T(Math.floor(cc.x / TS) + 5, Math.floor(cc.y / TS) + 3);
    say([
      ['mina', '미끼는 강의 무전기야. 강 목소리를 배웠으면, 강 물건에 끌려올 거야.'],
      ['mina', '감옥 불은 꺼 둬. 투광등은 바깥을 막는 벽이야. 스위치는 네가 잡아.'],
      ['mina', '그것이 감옥 한가운데 들어오면 올려. 너무 빨라도 안 되고, 너무 늦어도 안 돼.']
    ], () => {
      setObj('작전 9일째 — 밤', [{ t: '스위치 곁에서 기다린다. 그것이 감옥 한가운데 들어오면 올린다' }]);
      items.push({ pic: 'radio', x: sw.x, y: sw.y, id: 'switch' });
      let st = 0, t = 0;
      const come = () => { MN.spawn(m, game.p); m.alive = true; m.stun = 999; m.mode = 'stalk'; m.x = cc.x - 9 * TS; m.y = cc.y - 2 * TS; m.dir = 1; m.path = []; st = 1; t = 0; G.audio.play('growl', 200, -0.7); };
      setTimeout(come, 2500);
      target({ x: sw.x, y: sw.y, r: 18, prompt: 'E 스위치 올리기', when: () => st >= 1, act: () => {
        const d = Math.hypot(m.x - cc.x, m.y - cc.y);
        if (d < 14) { clearTargets(); st = 9; caged(); return; }
        // 너무 일찍: 빛에 놀라 물러남 → 다시 옴
        game.flash = 0.5; G.audio.play('growl', 120, -0.4); st = 3; t = 0;
        say([['mina', '빨라! 아직 밖에 있었어. …다시 와. 기다려.']], null, true);
      } });
      MEM._tick = (dt) => {
        t += dt;
        if (st === 1) { const dx = cc.x - m.x, dy = cc.y - m.y, L = Math.hypot(dx, dy); if (L > 2) { m.x += dx / L * 24 * dt; m.y += dy / L * 24 * dt; m.dir = dx < 0 ? -1 : 1; } else { st = 2; t = 0; G.audio.play('breath', 80, -0.3); MEM.voice('…막내야, 거기 있지? 무전 좀 받아 봐.', '강의 목소리', m); } }
        else if (st === 2 && t > 3.2) { st = 3; t = 0; say([['mina', '늦었어… 나간다. 다시 올 거야.']], null, true); } // 너무 늦음
        else if (st === 3) { m.x -= 30 * dt; m.dir = -1; if (t > 3) { m.alive = false; if (t > 5) come(); } }
      };
    });
  }
  function caged() {
    const cc = DS.cage, m = game.monster;
    MEM._tick = (dt) => { m.x = cc.x + Math.sin(performance.now() / 40) * 1.5; m.y = cc.y; }; // 빛 안에서 몸부림
    DS.cageOn = true; game.flash = 0.8; game.shake = 4; G.audio.play('stinger', 60, -0.3); G.audio.play('growl', 40, -0.3);
    setTimeout(() => { MEM.voice('하하… 막내야, 여기 시원하다니까.', '강의 웃음소리', m); }, 1600);
    say([
      ['sys', '빛 감옥이 작동했다. 그것이 갇혀서 울었다.'],
      ['sys', '울음 속에 강의 웃음소리가 섞여 있었다.'],
      ['mina', '기록할게. …너는 적지 마. 너한테서 배우면 안 돼.'],
      ['sys', '미나가 수첩을 꺼내 빠르게 적었다. 손이 떨렸다.'],
      ['mina', '발전기 연료가 반밖에 안 남았어. 관측소 건물 안에 예비 연료통 있어. 가져와 줘. 새벽까지 버텨야 해.']
    ], () => {
      const box = DS.fuelIt;
      setObj('작전 9일째 — 밤', [{ t: '관측소 건물 안에서 예비 연료통을 가져온다' }]);
      target({ x: box.x, y: box.y, prompt: 'E 연료통 꺼내기', act: () => {
        clearTargets(); setObj(null); MEM._tick = null; box.done = true;
        DS.flicker = 1.2; game.shake = 5; G.audio.play('bang2', 100, -0.5);
        setTimeout(() => {
          DS.power = false; DS.cageOn = false; DS.lamps = []; m.alive = false; G.audio.play('scream', 160, -0.6);
          npcs.mina.hidden = true;
          say([['sys', '쾅. 건물 전체가 흔들렸다. 불이 한꺼번에 나갔다.'], ['sys', '바깥에서 비명. 미나의 목소리.']], () => {
            setObj('작전 9일째 — 밤', [{ t: '미나에게 돌아간다' }]);
            const bk = { pic: 'book', x: cc.x + 18, y: cc.y + 20, id: 'mbook' }; items.push(bk);
            target({ x: bk.x, y: bk.y, prompt: 'E 모래에 반쯤 묻힌 수첩을 줍는다', act: () => {
              clearTargets(); bk.done = true; setObj(null);
              say([
                ['sys', '빛 감옥은 비어 있다. 쇠기둥 하나가 안쪽에서 휘어 있다.'],
                ['sys', '미나는 없다. 수첩만 모래에 반쯤 묻혀 있다.'],
                ['sys', '「빛 감옥이 작동했다. 그것이 갇혀서 울었다. 울음 속에 강의 웃음소리가 섞여 있었다.」'],
                ['sys', '마지막 줄은 글씨가 흔들렸다. 「숲 쪽 어둠에서 더 큰 것이 눈을 떴다.」']
              ], desertEnd);
            } });
          });
        }, 1400);
      } });
    });
  }
  function desertEnd() {
    api.fadeOut();
    setTimeout(() => api.showStory({ ch: '혼자', lines: [
      '날이 밝을 때까지 관측소 건물 안에서 혼자 불을 지켰다.',
      '밤새 어둠 속에서 미나의 목소리가 발자국 이야기를 했다. 강의 웃음소리가 그 뒤를 따랐다.',
      '둘 다, 거기 있을 리 없었다.',
      '아침에 나는 트럭을 몰아 마을로 돌아왔다. 수첩은 가슴 주머니에 넣었다. 읽지 않았다.'
    ] }, () => { DS = null; timeSkip(); }), 1600);
  }
  // 매 프레임: 측정 진행 · 주파수 맞추기 · 투광등 깜빡임
  function desertTick(dt) {
    if (!DS) return;
    const p = game.p;
    if (DS.flicker > 0) DS.flicker -= dt;
    if (DS.flash > 0) DS.flash -= dt;
    if (DS.job) {
      const j = DS.job, d = Math.hypot(j.tg.x - p.x, j.tg.y - p.y);
      if (d > (j.tg.r || 20) + 14) { DS.job = null; api.popup('멀어져서 끊겼다', '#b8a27a'); }
      else { j.t += dt; if (j.t >= j.sec) { DS.job = null; j.done(); } }
      I.pressed.KeyE = false;
    }
    if (DS.tune) {
      const u = DS.tune; u.ph += dt * (1.6 + u.n * 0.5);
      u.v = (Math.sin(u.ph) + 1) / 2;
      if (Math.random() < dt * 2) G.audio.play('talk', 0, 0);
      if (I.hit('KeyE') || I.hit('Space')) {
        I.pressed.KeyE = false; I.pressed.Space = false;
        if (Math.abs(u.v - u.zc) < 0.07) { u.n++; G.audio.play('pick', 0, 0); u.zc = 0.2 + Math.random() * 0.6; if (u.n >= u.need) { const f = u.done; DS.tune = null; f(); } }
        else { G.audio.play('bleep', 0, 0); u.miss = 0.4; }
      }
      if (u && u.miss > 0) u.miss -= dt;
      if (I.hit('Escape')) DS.tune = null;
    }
  }
  function desertOverlay(ctx, camX, camY) {
    if (!DS) return;
    const K = G.K;
    if (DS.job) {
      const j = DS.job, X = Math.round(j.tg.x * K - camX), Y = Math.round(j.tg.y * K - camY - 30), w = 40;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(X - w / 2 - 2, Y - 2, w + 4, 8);
      ctx.fillStyle = '#e8c35a'; ctx.fillRect(X - w / 2, Y, Math.round(w * j.t / j.sec), 4);
      ctx.font = '9px Galmuri9'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(j.label + '…', X + 1, Y - 3); ctx.fillStyle = '#e8e2d0'; ctx.fillText(j.label + '…', X, Y - 4); ctx.textAlign = 'left';
    }
    if (DS.tune) {
      const u = DS.tune, W2 = 220, H2 = 62, X = Math.round(G.VW / 2 - W2 / 2), Y = Math.round(G.VH / 2 - H2 / 2);
      ctx.fillStyle = 'rgba(8,10,8,0.92)'; ctx.fillRect(X, Y, W2, H2); ctx.fillStyle = '#3a4a3a'; ctx.fillRect(X, Y, W2, 1); ctx.fillRect(X, Y + H2 - 1, W2, 1);
      ctx.font = '9px Galmuri9'; ctx.fillStyle = '#9ad0a8'; ctx.fillText(`주파수 맞추기  ${u.n}/${u.need}   — 바늘이 초록 칸에 올 때 E`, X + 8, Y + 14);
      const bx = X + 10, bw = W2 - 20, by = Y + 24;
      ctx.fillStyle = '#121812'; ctx.fillRect(bx, by, bw, 18);
      for (let i = 0; i < bw; i += 4) { ctx.fillStyle = `rgba(120,180,130,${0.08 + Math.random() * 0.12})`; ctx.fillRect(bx + i, by + 2 + Math.random() * 14, 2, 1); } // 잡음
      ctx.fillStyle = 'rgba(90,208,138,0.45)'; ctx.fillRect(Math.round(bx + (u.zc - 0.07) * bw), by, Math.round(0.14 * bw), 18);
      ctx.fillStyle = u.miss > 0 ? '#e05040' : '#f0e8c8'; ctx.fillRect(Math.round(bx + u.v * bw) - 1, by - 3, 2, 24);
      ctx.fillStyle = '#6a7a6a'; ctx.fillText('Esc 그만두기', X + 8, Y + H2 - 7);
    }
  }
  function splitDay() {
    setObj(null); api.fadeOut();
    setTimeout(() => api.showStory({ ch: '갈라진 길', lines: [
      '며칠이 더 지났다.',
      '아이는 의무관이 보급 트럭에 태워 봉쇄선 밖 관리청 회수반으로 보냈다. 짐칸 포장 틈으로, 마지막까지 엄마를 찾았다.',
      '대장은 대를 둘로 나눴다. 그것이 한 번에 한쪽만 쫓기를 바랐다.',
      '대장과 의무관은 북쪽 눈밭으로. 강과 미나는 남쪽 모래땅의 옛 관측탑으로.',
      '도윤이 없으니 통신은 내 몫이 됐다. 나는 수첩 대신 계측기를 들고 강과 미나를 따라갔다.'
    ] }, desertDay), 900);
  }
  function timeSkip() {
    setObj(null); api.fadeOut();
    setTimeout(() => api.showStory({ ch: '그 뒤로', lines: [
      '마을로 돌아온 뒤 며칠이 지났다. 나는 혼자 불을 지켰다. 기록은 더 이상 쓰지 않았다.',
      '마을이 이상해졌다. 주민 명부에서 이름이 지워진 집부터, 하룻밤에 몇 년씩 낡아 갔다.',
      '그것이 기억을 먹을수록, 잊힌 것은 빨리 썩었다.',
      '대장과 의무관이 눈밭에서 돌아왔다. 관리청의 답신을 들고.',
      '「현장 봉쇄. 조사대 철수 불허.」'
    ] }, finalDawn), 900);
  }

  // ---------------- 5막: 마지막 새벽 ----------------
  function finalDawn() {
    const C = c(), H = MEM.H;
    for (const k of ['mina', 'kang', 'doyun', 'kid']) if (npcs[k]) npcs[k].hidden = true;
    for (const k of ['han', 'seo']) if (npcs[k]) { npcs[k].hidden = false; npcs[k].follow = null; npcs[k].grab = null; npcs[k].lit = false; } // 모래땅에 가 있는 동안 숨겨 뒀던 대장 · 의무관이 돌아옴
    const f = W.data.get(W.idx(C, C + 1)); if (f) f.fuel = 80;
    goTo('han', C - 1, C - 1); goTo('seo', C + 2, C); npcs.han.x = npcs.han.tx; npcs.han.y = npcs.han.ty; npcs.seo.x = npcs.seo.tx; npcs.seo.y = npcs.seo.ty;
    npcs.han.look = npcs.seo.look = T(C, C + 1);
    const s = T(C, C + 3); game.p.x = s.x; game.p.y = s.y; game.p.dir = 1;
    setTime(407); api.fadeIn(); api.banner('마지막 새벽', '남은 사람은 셋');
    setTimeout(() => say([
      ['han', '관리청에 보고했다. 답신은 읽었겠지.'],
      ['seo', '우리도 정리 대상이라는 뜻이야. 흔적 정리의 마지막 흔적.'],
      ['seo', '가설이 하나 남았어. 아무것도 기억하지 않는 사람에게서는, 그것이 배울 게 없어.'],
      ['han', '누군가는 전부 잊고 여기 남아야 한다는 뜻이지.'],
      ['sys', '내가 손을 들었다. 기록 담당은 나였다. 그것이 가장 많이 배운 사람도 나였다.'],
      ['han', '……막내.'],
      ['seo', '말려도 안 듣겠지. 너는 늘 그랬어.'],
      ['han', '우리 둘은 그것을 데리고 북쪽 눈밭 너머로 간다. 최대한 멀리.'],
      ['seo', '잊기 전에, 너한테 남길 말이 있으면 남겨 둬. 이름은 빼고.']
    ], () => {
      const rows = [{ t: '폐허가 될 집들의 상자에 쪽지를 남긴다', n: 0, of: 3 }];
      setObj('마지막 새벽', rows);
      const notes = ['「해가 지기 전에 불을 피워. 같은 길로 다니지 마.」', '「이걸 읽는 너는 나다. 너는 잘하고 있다.」', '「그것을 빛 감옥에 가두면 모든 게 돌아온다.」'];
      [0, 1, 3].forEach((k, i) => {
        const p = T(H[k].x0 + H[k].w - 2, H[k].y0 + 2);
        target({ x: p.x, y: p.y, prompt: 'E 쪽지 넣기', act: (tg) => {
          targets.splice(targets.indexOf(tg), 1); G.audio.play('rustle', 0, 0); rows[0].n++; drawObj();
          say([['sys', '쪽지를 접어 상자 깊숙이 넣었다. ' + notes[i]]], () => { if (rows[0].n >= 3) lastWords(); }, true);
        } });
      });
    }), 2200);
  }
  function lastWords() {
    setObj('마지막 새벽', [{ t: '의무관에게 간다' }]);
    target({ who: 'seo', prompt: 'E 약을 받는다', act: () => {
      clearTargets(); setObj(null);
      say([
        ['seo', '쓴맛은 없어. 조금 달 거야.'],
        ['seo', '네 주머니에 쪽지 하나 넣어 둘게. 낯익은 글씨일 거야. 네 글씨니까.'],
        ['han', '막내야.'],
        ['han', '미안하다. 그리고, 불은 꺼뜨리지 마라.'],
        ['sys', '눈꺼풀이 무거워졌다. 두 사람의 등불이 북쪽으로 멀어져 갔다.']
      ], () => {
        goTo('han', c() - 2, c() - 30); goTo('seo', c(), c() - 30);
        setTimeout(() => { api.fadeOut(); setTimeout(finish, 1600); }, 2600);
      });
    } });
  }
  // 회상 도중 처음 화면으로 나가 다른 기록을 열 때: 회상 상태를 모두 치움
  MEM.abort = function () { if (!G.game.memory) return; DS = null; wire = null; G.game.memory = false; MEM._tick = null; timer = null; tween = null; targets = []; obj = null; dlg.q = []; dlg.cur = null; dlg.lock = false; dlg.done = null; hudMemory(false); };
  function finish() {
    game.memory = false; MEM._tick = null; timer = null; targets = []; obj = null;
    hudMemory(false);
    game.memoryDone();
  }

  // ---------------- 매 프레임 ----------------
  MEM.update = function (dt) {
    const p = game.p;
    if (tween) { tween.k += dt / tween.d; game.t = G.lerp(tween.a, tween.b, Math.min(1, tween.k)); if (tween.k >= 1) { const d = tween.done; tween = null; if (d) d(); } }
    if (dlg.cur && performance.now() - (dlg.at || 0) < 1000) { MEM._clickNext = false; I.pressed.Space = false; if (!dlg.lock) game.autoSkip(dlg.at, document.getElementById('mdlg')); } // 뜬 지 1초가 지나야 넘길 수 있음
    else if (dlg.cur) { if (I.hit('Space') || MEM._clickNext || (!dlg.lock && game.autoSkip(dlg.at, document.getElementById('mdlg')))) { I.pressed.Space = false; MEM._clickNext = false; nextLine(); } } // 자막은 직접 넘김 (시간이 지나도 안 넘어감)
    for (const k in npcs) moveNpc(npcs[k], dt);
    if (MEM._tick) MEM._tick(dt);
    desertTick(dt);
    // 목표
    let near = null, nd = 1e9;
    for (const tg of targets.slice()) {
      const o = tg.who ? at(tg.who) : tg; if (!o || (tg.when && !tg.when())) continue; // when: 아직 때가 안 된 목표는 숨김
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (tg.reach && d < tg.r) { tg.reach(tg); continue; }
      if (tg.prompt && d < tg.r + 6 && d < nd) { near = tg; nd = d; }
    }
    const el = $('prompt');
    if (near && !dlg.lock && !(DS && (DS.tune || DS.job))) { el.textContent = near.prompt; el.classList.remove('hidden'); if (I.hit('KeyE')) { I.pressed.KeyE = false; near.act(near); } }
    else el.classList.add('hidden');
  };
  MEM._dbg = () => ({ targets, timer, obj, npcs, dlg, skip: nextLine, tween: () => tween, campfire, nightWatch, dawn1, day4, decals: () => decals, desertDay, splitDay, DS: () => DS, dusk, wire: () => wire, desertReport, desertNight, cageWait }); // 점검용
  // 타일 단위 길찾기 (BFS) — 벽을 돌아서 문으로 나간다
  const tileFree = (x, y) => !W.blockPx(x * TS + TS / 2, y * TS + TS / 2, 'player');
  function findPath(sx, sy, gx, gy) {
    if (sx === gx && sy === gy) return [];
    const R = 34, key = (x, y) => (x - sx + R) * 100 + (y - sy + R), prev = new Map(), q = [[sx, sy]];
    prev.set(key(sx, sy), -1);
    let found = false;
    for (let h = 0; h < q.length && q.length < 5000; h++) {
      const [x, y] = q[h];
      if (x === gx && y === gy) { found = true; break; }
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + ax, ny = y + ay;
        if (Math.abs(nx - sx) > R || Math.abs(ny - sy) > R || prev.has(key(nx, ny))) continue;
        if (!(nx === gx && ny === gy) && !tileFree(nx, ny)) continue;
        prev.set(key(nx, ny), key(x, y)); q.push([nx, ny]);
      }
    }
    if (!found) return null;
    const out = []; let k = key(gx, gy);
    while (k !== key(sx, sy)) { out.push([Math.floor(k / 100) - R + sx, (k % 100) - R + sy]); k = prev.get(k); }
    return out.reverse();
  }
  function moveNpc(n, dt) {
    if (n.hidden) return;
    let tx = n.tx, ty = n.ty;
    if (n.follow) { const L = n.follow; tx = L.x + Math.cos(n.fo) * 20; ty = L.y + Math.sin(n.fo) * 12 + 4; if (W.blockPx(tx, ty, 'player')) { tx = L.x; ty = L.y + 6; } }
    const dx0 = tx - n.x, dy0 = ty - n.y, d = Math.hypot(dx0, dy0);
    if (d > (n.follow ? 10 : 2.5)) {
      // 직선으로 막히면 경로를 따라감
      const stx = Math.floor(n.x / TS), sty = Math.floor(n.y / TS), gtx = Math.floor(tx / TS), gty = Math.floor(ty / TS);
      n.pathT = (n.pathT || 0) - dt;
      if (n.pathT <= 0 || n.pathG !== gtx + ',' + gty) { n.pathT = 0.6; n.pathG = gtx + ',' + gty; n.path = (Math.abs(stx - gtx) + Math.abs(sty - gty) > 1) ? findPath(stx, sty, gtx, gty) : null; }
      let wx = tx, wy = ty;
      if (n.path && n.path.length) {
        while (n.path.length && n.path[0][0] === stx && n.path[0][1] === sty) n.path.shift();
        if (n.path.length > 1) { wx = n.path[0][0] * TS + TS / 2; wy = n.path[0][1] * TS + TS / 2; }
      }
      const dx = wx - n.x, dy = wy - n.y, dd = Math.hypot(dx, dy) || 1;
      const sp = (d > 70 ? 74 : 44) * (n.small ? 0.95 : 1) * dt, vx = dx / dd * Math.min(sp, dd), vy = dy / dd * Math.min(sp, dd), ox = n.x, oy = n.y;
      // 소품(모닥불 · 통나무 · 우물 가장자리)에 걸렸거나 이미 그 안에 서 있으면 잠깐 비집고 지나감 — 멈춰 서 있지 않게
      if (n.stuck > 0.4) { n.sqT = 0.9; n.stuck = 0; } n.sqT = (n.sqT || 0) - dt;
      const squeeze = n.sqT > 0 || W.blockPx(n.x, n.y, 'player');
      if (squeeze) { n.x += vx; n.y += vy; }
      else { if (!W.blockPx(n.x + vx, n.y, 'player')) n.x += vx; if (!W.blockPx(n.x, n.y + vy, 'player')) n.y += vy; }
      const mv = Math.hypot(n.x - ox, n.y - oy);
      if (mv < sp * 0.3 && !squeeze) {
        n.stuck += dt;
        // 오래 막히면 화면 밖일 때만 목표 근처 빈 곳으로 옮김 (벽 통과 없음)
        if (n.stuck > 3) {
          const cam = game.p, off = Math.abs(n.x - cam.x) > 260 || Math.abs(n.y - cam.y) > 160;
          if (off || n.stuck > 8) for (let k = 0; k < 20; k++) { const rx = tx + (Math.random() - 0.5) * 30, ry = ty + (Math.random() - 0.5) * 30; if (!W.blockPx(rx, ry, 'player')) { n.x = rx; n.y = ry; n.stuck = 0; n.path = null; break; } }
        }
      } else n.stuck = 0;
      n.f += mv / 26 * G.spr.WALK_N + 0.0001;
      n.dir = Math.abs(vx) > Math.abs(vy) * 2 ? (vx < 0 ? 2 : 3) : Math.abs(vy) > Math.abs(vx) * 2 ? (vy < 0 ? 1 : 0) : vy > 0 ? (vx > 0 ? 4 : 5) : (vx > 0 ? 6 : 7);
    } else {
      n.f = 0; n.stuck = 0;
      const lk = n.look || (Math.hypot(game.p.x - n.x, game.p.y - n.y) < 60 ? game.p : null);
      if (lk) { const lx = lk.x - n.x, ly = lk.y - n.y; n.dir = Math.abs(lx) > Math.abs(ly) ? (lx < 0 ? 2 : 3) : (ly < 0 ? 1 : 0); }
    }
  }
  // 빛: 대원들이 든 등불
  MEM.lights = function (list) {
    if (DS) { // 모래땅: 관측탑 창 · 투광등 · 빛 감옥
      const on = DS.power && !(DS.flicker > 0 && Math.random() < 0.5);
      if (on) { const w = T(DS.SX, DS.SY - 8); list.push({ x: w.x, y: w.y, r: 4 * TS, col: [255, 220, 160], k: 0.9 }); for (const L of DS.lamps) list.push({ x: L.x, y: L.y, r: 4.2 * TS, col: [235, 240, 255], k: 0.95 }); }
      if (DS.cageOn && DS.cage) list.push({ x: DS.cage.x, y: DS.cage.y, r: 3.4 * TS, col: [255, 250, 225], k: 1 });
    }
    for (const k in npcs) { const n = npcs[k]; if (n.hidden || !n.lit || n.small) continue; list.push({ x: n.x, y: n.y - 8, r: 3.6 * TS, col: [255, 190, 110], flick: true, k: 0.85 }); }
  };
  // 그리기: 대원 · 소품 (y 순서대로 섞여 그려짐)
  MEM.ents = function (ents, ctx, camX, camY) {
    const K = G.K;
    if (decals.length) ents.push({ y: -1e9, f: () => G.evidence.drawDecals(ctx, decals, camX, camY) }); // 바닥 자국은 맨 아래
    if (wire) ents.push({ y: -1e9 + 1, f: () => { // 안테나 줄: 땅 위로 느슨하게 늘어진 선 (끊기면 중간이 비어 있음)
      const b = wire.b || { x: game.p.x + 4, y: game.p.y - 8 }, ax = wire.a.x * K - camX, ay = wire.a.y * K - camY, bx = b.x * K - camX, by = b.y * K - camY;
      const n = Math.max(20, Math.ceil(Math.hypot(bx - ax, by - ay)));
      for (let i = 0; i <= n; i++) { const u = i / n; if (wire.cut && u > 0.18 && u < 0.3) continue; const sag = Math.sin(u * Math.PI) * 14, X = ax + (bx - ax) * u, Y = ay + (by - ay) * u + sag;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(X, Y + 6, 1, 1); // 땅에 비친 그림자
        ctx.fillStyle = '#d8c070'; ctx.fillRect(X, Y, 1, 0.5); ctx.fillStyle = '#6a5420'; ctx.fillRect(X, Y + 0.5, 1, 0.5); } // 노란 피복 전선
    } });
    for (const q of props) ents.push({ y: q.y, f: () => ctx.drawImage(pic[q.pic], Math.round(q.x * K - camX - q.ox), Math.round(q.y * K - camY - q.oy)) });
    for (const it of items) if (!it.done) ents.push({ y: it.y - 4, f: () => { const s = pic[it.pic]; ctx.drawImage(s, Math.round(it.x * K - camX - s.width / 2), Math.round(it.y * K - camY - s.height + 2)); } });
    for (const k in npcs) {
      const n = npcs[k]; if (n.hidden) continue;
      if (n.grab && !n.grab.hidden) { const o = n.grab; ents.push({ y: Math.max(n.y, o.y) + 0.5, f: () => { // 붙잡은 팔: 소매 + 손
        const x0 = Math.round(o.x * K - camX + 3), x1 = Math.round(n.x * K - camX - 4), y = Math.round(n.y * K - camY - 17);
        if (x1 > x0) { ctx.fillStyle = '#2e3324'; ctx.fillRect(x0, y, x1 - x0, 3); ctx.fillStyle = '#1c2016'; ctx.fillRect(x0, y + 2, x1 - x0, 1); ctx.fillStyle = '#c9a27e'; ctx.fillRect(x0 - 2, y, 3, 3); }
      } }); }
      ents.push({ y: n.y, f: () => {
        const set = sprOf(k, n.lit && !n.small), s = set[n.dir][n.f ? 1 + (Math.floor(n.f) % G.spr.WALK_N) : 0];
        if (n.small) G.drawChar(ctx, s, Math.round(n.x * K - camX - 9), Math.round(n.y * K - camY - 23), !n.f, G.seedOf(k), 19, 25);
        else G.drawChar(ctx, s, Math.round(n.x * K - camX - 12), Math.round(n.y * K - camY - 30), !n.f, G.seedOf(k));
      } });
    }
  };
  // 어둠 위에 그리는 것: 목표 표시 · 가까운 대원 이름
  MEM.overlay = function (ctx, camX, camY, t) {
    const K = G.K, p = game.p;
    ctx.font = '9px Galmuri9'; ctx.textAlign = 'center';
    for (const k in npcs) {
      const n = npcs[k]; if (n.hidden || Math.hypot(n.x - p.x, n.y - p.y) > 70) continue;
      const X = Math.round(n.x * K - camX), Y = Math.round(n.y * K - camY - (n.small ? 27 : 35));
      void X; void Y; // 머리 위 이름표는 표시하지 않음
    }
    ctx.textAlign = 'left';
    desertOverlay(ctx, camX, camY);
    if (dlg.lock) return;
    for (const tg of targets) {
      if (!tg.marker) continue;
      const o = tg.who ? at(tg.who) : tg; if (!o || o.hidden) continue;
      let X = o.x * K - camX, Y = o.y * K - camY - (tg.who ? 44 : 22) + Math.sin(t * 4) * 2;
      const off = X < 8 || Y < 8 || X > G.VW - 8 || Y > G.VH - 8;
      if (off) { // 화면 밖: 가장자리에 방향 표시
        const cx = G.VW / 2, cy = G.VH / 2, ax = X - cx, ay = Y - cy, k2 = Math.min((G.VW / 2 - 14) / Math.abs(ax || 1), (G.VH / 2 - 14) / Math.abs(ay || 1));
        X = cx + ax * k2; Y = cy + ay * k2; const a = Math.atan2(ay, ax);
        ctx.fillStyle = 'rgba(232,195,90,0.85)';
        for (let i = 0; i < 6; i++) ctx.fillRect(Math.round(X + Math.cos(a) * (i - 3) * 1.2), Math.round(Y + Math.sin(a) * (i - 3) * 1.2), 2 + (6 - i) * 0.5 | 0, 2);
      } else {
        ctx.fillStyle = '#000'; ctx.fillRect(Math.round(X) - 3, Math.round(Y) - 1, 7, 5);
        ctx.fillStyle = '#e8c35a'; ctx.fillRect(Math.round(X) - 2, Math.round(Y), 5, 1); ctx.fillRect(Math.round(X) - 1, Math.round(Y) + 1, 3, 1); ctx.fillRect(Math.round(X), Math.round(Y) + 2, 1, 1);
      }
    }
  };
})();
