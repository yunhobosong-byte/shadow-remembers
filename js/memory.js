// =====================================================================
// 회상: 「그것」을 세 번째로 가두면 잃었던 기억이 돌아옴 → 무월리에 처음 들어온 날을 직접 플레이
//  제3지대 관리청 특수조사대 여섯 명 (대장 한서진 · 의무관 서도현 · 측량사 미나 · 정비사 강 · 도윤 · 막내=나)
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
  const NAME = { han: '대장 한서진', seo: '의무관 서도현', mina: '측량사 미나', kang: '정비사 강', doyun: '도윤', me: '나', kid: '아이', sys: '' };
  const COL = { han: '#d8d0c0', seo: '#f4f0e4', mina: '#e8c460', kang: '#e88a48', doyun: '#8aa8e0', me: '#e06a70', kid: '#f8e090' };
  const sets = {};
  const sprOf = (key, lit) => sets[key + (lit ? 1 : 0)] || (sets[key + (lit ? 1 : 0)] = G.spr.AGENT[key] ? G.spr.agentSet(lit, key) : G.spr.playerSet(lit, PAL[key]));
  MEM.playerSprite = (lit) => sprOf('me', lit);

  let npcs = {}, items = [], targets = [], obj = null, timer = null, tween = null, props = [], decals = [];
  const T = (tx, ty) => ({ x: (tx + 0.5) * TS, y: (ty + 0.5) * TS });
  const c = () => C0;

  function npc(key, tx, ty) { const p = T(tx, ty); return (npcs[key] = { key, x: p.x, y: p.y, tx: p.x, ty: p.y, dir: 0, f: 0, lit: true, hidden: false, follow: null, fo: 0, stuck: 0, look: null, small: key === 'kid' }); }
  function goTo(key, tx, ty) { const n = npcs[key], p = T(tx, ty); n.follow = null; n.tx = p.x; n.ty = p.y; }
  function follow(key, who, ang) { const n = npcs[key]; n.follow = who; n.fo = ang; }

  // ---------------- 대사 ----------------
  const dlg = { q: [], cur: null, t: 0, lock: false, done: null };
  function say(lines, done, free) { dlg.q = lines.slice(); dlg.lock = !free; dlg.done = done || null; nextLine(); }
  function nextLine() {
    const l = dlg.q.shift(), el = $('mdlg');
    if (!l) { dlg.cur = null; el.classList.add('hidden'); dlg.lock = false; const d = dlg.done; dlg.done = null; if (d) d(); return; }
    dlg.cur = l; el.querySelector('.nx').textContent = '▼ Space · 클릭';
    const who = l[0];
    el.querySelector('.who').textContent = NAME[who] || ''; el.querySelector('.who').style.color = COL[who] || '#aaa';
    el.querySelector('.tx').textContent = l[1];
    el.className = who === 'sys' ? 'sys' : ''; el.style.left = el.style.top = ''; G.game.bubbleSrc = who === 'me' ? G.game.p : npcs[who] || null; // 말풍선은 말하는 사람 머리 위
    if (who !== 'sys' && who !== 'me') { if (G.audio.murmur) G.audio.murmur(who, l[1].length); else G.audio.play('talk', 0, 0); }
    if (l[2]) l[2]();
  }
  MEM.locked = () => dlg.lock;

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
  function mk(w, h, fn) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); fn(x, (X, Y, W2, H2, col) => { x.fillStyle = col; x.fillRect(X, Y, W2, H2); }); return cv; }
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
    MEM.replay = !!replay;
    if (!replay) { game.story.memPending = true; api.saveGame(); } // 지금 세계를 저장해 둠 (회상이 끝나면 되돌아옴)
    game.memory = true;
    api.showStory({ ch: '돌아온 기억', lines: ['기억이 거꾸로 흘렀다.', '흔들리는 트럭 짐칸. 산길.', '무릎 위에 작전 지시서.', '「제3지대 관리청 — 무월리 건. 분류: 비공개. 외부 발표: 산사태로 인한 도로 통제.」', '나는 그날을 처음부터 다시 걷는다.'] }, () => {
      pics(); build();
      const C = C0, s = T(C + 1, C + 33);
      game.p = { x: s.x, y: s.y, dir: 1, f: 0, hp: 100, food: 100, sanity: 100, sta: 100, lan: { on: true, fuel: 100 }, hidden: false, noise: 0, inv: {}, bed: { x: C, y: C } };
      game.monster = MN.fresh(1); game.monster.alive = false; MN.crawlers.length = 0;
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
      doc(H[0], 2, 2, 'book', '일기장', [
        ['sys', '「7월 3일. 숲이 또 움직였다. 어제는 없던 길이 뒷산으로 나 있다.」'],
        ['sys', '「애 아빠가 그 길로 나무하러 갔다. 저녁이 되도록 안 온다.」'],
        ['me', '거둠. 소각 대상.'],
        ['doyun', '…이 집, 밥상이 차려져 있어. 숟가락이 네 개야.']
      ]);
      doc(H[1], 3, 2, 'photo', '가족사진', ['ev', 'family', '벽에 걸린 가족사진.'], [
        ['sys', '벽에 걸린 가족사진. 네 사람이 웃고 있다.'],
        ['sys', '그림자는 다섯 개다.'],
        ['me', '거둠. 소각 대상.']
      ]);
      doc(H[3], 2, 3, 'paper', '편지', [
        ['sys', '부치지 못한 편지. 「서울 사는 우리 딸에게.」'],
        ['sys', '「요즘 밤마다 누가 동네 사람 이름을 부른다. 대답하지 말라고들 한다.」'],
        ['sys', '「그런데 어젯밤엔 네 목소리였다.」'],
        ['me', '거둠. 소각 대상.'],
        ['doyun', '이 딸은 어떻게 되는 겁니까. 엄마가 산사태로 죽었다고 듣게 되나요.']
      ]);
      doc(H[4], 4, 3, 'book', '주민 명부', [
        ['sys', '무월리 주민 명부. 마흔두 명.'],
        ['sys', '이름마다 연필로 줄이 그어져 있다. 맨 아래 한 줄만 남았다.'],
        ['sys', '그어지지 않은 마지막 이름은 이장 자신의 것이다.'],
        ['me', '거둠. 원본은 관리청으로. 사본은 소각.']
      ]);
      // 게시판 공고문: 떼어 내다 찢어짐 → 한쪽이 남아 나중에 「찢어진 마을 공고문」이 됨
      const board = props.find((q) => q.id === 'board');
      target({ x: board.x, y: board.y + 4, prompt: 'E 공고문 떼어 내기', act: (tg) => {
        targets.splice(targets.indexOf(tg), 1); board.pic = 'boardTorn'; G.audio.play('rustle', 0, 0);
        say([
          ['sys', '「알림. 해가 진 뒤에는 집집마다 등을 하나씩 반드시 켜 둘 것.」'],
          ['sys', '「어둠 속에서 이름을 부르는 소리가 나도 대답하지 말 것.」'],
          ['sys', '떼어 내다 종이가 찢어졌다. 한쪽 귀퉁이가 게시판에 남았다.'],
          ['me', '…나머지는 나중에 치우자.']
        ], () => { ev.notice = true; rows[1].done = true; drawObj(); checkAct2(); });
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
    say([['sys', '…어디선가 흐느끼는 소리가 들린다.'], ['doyun', '들었어요? 저 집이에요. 남서쪽.']], () => {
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
  function dusk() {
    const C = c();
    timeTo(262, 6, () => {
      say([['han', '해 진다. 광장에 불 피워. 오늘 밤은 전원 한자리에 있는다.']], () => {
        for (const k of ['han', 'seo', 'mina', 'kang', 'doyun']) goTo(k, C + (Math.random() * 6 - 3), C + 2 + Math.random() * 3);
        setObj('작전 1일째 — 밤', [{ t: '광장에 모닥불을 피운다' }]);
        target({ ...T(C, C + 1), prompt: 'E 모닥불 피우기', act: () => { clearTargets(); W.place(C, C + 1, 23, { fuel: 600 }); G.audio.play('build', 0, 0); game.unstick(game.p, T(C, C + 3)); campfire(); } });
      });
    });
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
        ['han', '도윤.'],
        ['doyun', '……예.'],
        ['sys', '여섯 명이 불 앞에 둘러앉아 있었다.'],
        ['doyun', '어이, ■■. 너도 한 입 해. 기록은 내일 하고.', () => G.audio.play('bleep', 0, 0)],
        ['sys', '누군가 내 이름을 불렀다.'],
        ['han', '이름 부르지 마라. 여기선 밤에 이름 부르는 거 아니다.'],
        ['doyun', '…덫 확인하고 오겠습니다. 금방 와요.'],
        ['han', '혼자 가지 마.'],
        ['doyun', '바로 앞이에요. 불빛 보이는 데까지만 갈게요.'],
        ['sys', '도윤은 왼발을 조금 끌며 어둠 쪽으로 걸어갔다.']
      ], nightWatch);
    } });
  }
  // 첫날 밤: 살아남는 장면이 아니라, 불빛 바로 밖에서 「그것」이 도윤을 끌고 가는 장면
  function nightWatch() {
    const C = c(), d = npcs.doyun, far = T(C - 9, C - 3), m = game.monster, CREW = ['han', 'seo', 'mina', 'kang'];
    timeTo(285, 3);
    Object.assign(m.stats, { speed: 60, stalk: 40, tol: 0.22 });
    let stage = 0, t = 0;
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
          goTo('kang', C - 5, C + 2); // 강이 벌떡 일어나 뛰쳐나가려 함
          say([['doyun', '으아악—! 대장님! 대장—'], ['kang', '도윤!!']], null, true);
        }
      }
      if (stage === 3) { // 어둠 속으로 끌고 감
        m.x -= 40 * dt; m.path = [{ x: m.x - 50, y: m.y }];
        if (!d.hidden) { d.x = m.x + 9; d.y = m.y + 2; d.dir = 2; }
        if (t > 1.6 && !d.hidden) d.hidden = true; // 도윤이 어둠에 삼켜짐
        if (t > 3.2) {
          stage = 4; t = 0; m.alive = false; m.stun = 0; m.path = [];
          const kp = T(C - 2, C + 3);
          say([
            ['kang', '놔! 내가 간다고!'],
            ['han', '앉아! 불 밖으로 한 발짝도 나가지 마.'],
            ['kang', '도윤이 끌려갔다고요! 바로 눈앞에서!'],
            ['seo', '…강. 지금 나가면 너도 끌려가. 저건 빛 밖에서만 움직여.'],
            ['han', '불 곁에 붙어. 아침이 오면 찾는다. 그 전엔 아무도 못 나가.']
          ], () => {
            npcs.kang.tx = kp.x; npcs.kang.ty = kp.y;
            for (const k of CREW) npcs[k].look = far;
            setTimeout(() => {
              MEM.voice('막내야… 이쪽이야. 왼발이 좀 아파서 그래.', '도윤의 목소리', far); G.audio.play('whisper', 200, -0.6);
              say([['kang', '…저거, 도윤이 목소리잖아.'], ['han', '대답하지 마. 아무도.'], ['sys', '그 밤, 아무도 잠들지 못했다.']], () => {
                MEM._tick = null; api.fadeOut();
                setTimeout(() => { setTime(396); api.fadeIn(); dawn1(); }, 1600);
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
        const far = T(C - 9, C - 3);
        // 밤새 생긴 자국: 숲 쪽(서쪽)으로 끌려간 두 줄 고랑 + 숲에서 돌아 나온, 왼발을 끄는 걸음
        G.evidence.trail(decals, far.x, far.y, far.x - 13 * TS, far.y - 2 * TS, 3, ['drag'], 0, { seed: 8, bend: 0.06, wobble: 1.2, gaps: 0.12 });
        G.evidence.trail(decals, far.x - 13 * TS, far.y + 14, far.x + 2, far.y + 12, 6, ['bootL', 'boot'], 1.7, { seed: 3, bend: 0.06 });
        goTo('mina', C - 8, C - 2);
        target({ x: far.x, y: far.y, prompt: 'E 살펴보기', act: () => {
          clearTargets(); const l = items.find((q) => q.id === 'dlan'); if (l) l.done = true;
          say([['sys', '도윤의 등불. 아직 따뜻하다. 유리가 깨져 있다.']], () => G.evidence.show('drag', '숲 쪽으로 끌려간 자국. 그 옆으로 돌아 나온 발자국 한 줄.', () => say([
            ['sys', '무언가 끌려간 자국이 숲으로 길게 이어진다.'],
            ['sys', '그 옆에, 숲에서 마을 쪽으로 돌아 나온 발자국이 한 줄 있다. 왼발을 끈다.'],
            ['mina', '끌려간 건 도윤이야. 그런데 돌아 나온 이 걸음은… 도윤 걸음이야.'],
            ['mina', '그게 벌써 도윤처럼 걷고 있어.']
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
        ], timeSkip);
      } });
    }), 2200);
  }
  function timeSkip() {
    setObj(null); api.fadeOut();
    setTimeout(() => api.showStory({ ch: '그 뒤로', lines: [
      '며칠이 지났다.',
      '아이는 의무관이 봉쇄선까지 업고 가서 관리청 회수반에 넘겼다. 마지막까지 엄마를 찾았다.',
      '대장은 대를 둘로 나눴다. 강과 미나는 남쪽 모래땅의 옛 관측탑으로, 대장과 의무관은 북쪽 눈밭으로.',
      '나는 마을에 남아 불을 지켰다. 기록은 더 이상 쓰지 않았다.',
      '모래땅에서 강이 먼저 사라졌다. 미나는 관측탑에서 빛 감옥을 시험한 밤에 사라졌다.',
      '그날부터 밤마다 어둠 속에서 강의 웃음소리가 들렸다.',
      '미나의 목소리가 발자국 이야기를 했다. 둘 다, 거기 있을 리 없었다.',
      '마을도 이상해졌다. 주민 명부에서 이름이 지워진 집부터, 하룻밤에 몇 년씩 낡아 갔다.',
      '그것이 기억을 먹을수록, 잊힌 것은 빨리 썩었다.',
      '대장과 의무관이 눈밭에서 돌아왔다. 관리청의 답신을 들고.',
      '「현장 봉쇄. 조사대 철수 불허.」'
    ] }, finalDawn), 900);
  }

  // ---------------- 5막: 마지막 새벽 ----------------
  function finalDawn() {
    const C = c(), H = MEM.H;
    for (const k of ['mina', 'kang', 'doyun', 'kid']) if (npcs[k]) npcs[k].hidden = true;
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
      const notes = ['「해가 지기 전에 불을 피워. 같은 길로 다니지 마.」', '「이걸 읽는 너는 나다. 너는 잘하고 있다.」', '「세 번째 그것을 가두면 모든 게 돌아온다.」'];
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
  MEM.abort = function () { if (!G.game.memory) return; G.game.memory = false; MEM._tick = null; timer = null; tween = null; targets = []; obj = null; dlg.q = []; dlg.cur = null; dlg.lock = false; dlg.done = null; hudMemory(false); };
  function finish() {
    game.memory = false; MEM._tick = null; timer = null; targets = []; obj = null;
    hudMemory(false);
    game.memoryDone();
  }

  // ---------------- 매 프레임 ----------------
  MEM.update = function (dt) {
    const p = game.p;
    if (tween) { tween.k += dt / tween.d; game.t = G.lerp(tween.a, tween.b, Math.min(1, tween.k)); if (tween.k >= 1) { const d = tween.done; tween = null; if (d) d(); } }
    if (dlg.cur) { if (I.hit('Space') || I.hit('Enter') || MEM._clickNext || (dlg.lock && I.hit('KeyE'))) { I.pressed.KeyE = false; MEM._clickNext = false; nextLine(); } } // 자막은 직접 넘김 (시간이 지나도 안 넘어감)
    for (const k in npcs) moveNpc(npcs[k], dt);
    if (MEM._tick) MEM._tick(dt);
    // 목표
    let near = null, nd = 1e9;
    for (const tg of targets.slice()) {
      const o = tg.who ? at(tg.who) : tg; if (!o || (tg.when && !tg.when())) continue; // when: 아직 때가 안 된 목표는 숨김
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (tg.reach && d < tg.r) { tg.reach(tg); continue; }
      if (tg.prompt && d < tg.r + 6 && d < nd) { near = tg; nd = d; }
    }
    const el = $('prompt');
    if (near && !dlg.lock) { el.textContent = near.prompt; el.classList.remove('hidden'); if (I.hit('KeyE')) { I.pressed.KeyE = false; near.act(near); } }
    else el.classList.add('hidden');
  };
  MEM._dbg = () => ({ targets, timer, obj, npcs, dlg, skip: nextLine, tween: () => tween, campfire, nightWatch, dawn1, day4, decals: () => decals }); // 점검용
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
      if (!W.blockPx(n.x + vx, n.y, 'player')) n.x += vx; if (!W.blockPx(n.x, n.y + vy, 'player')) n.y += vy;
      const mv = Math.hypot(n.x - ox, n.y - oy);
      if (mv < sp * 0.3) {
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
    for (const k in npcs) { const n = npcs[k]; if (n.hidden || !n.lit || n.small) continue; list.push({ x: n.x, y: n.y - 8, r: 3.6 * TS, col: [255, 190, 110], flick: true, k: 0.85 }); }
  };
  // 그리기: 대원 · 소품 (y 순서대로 섞여 그려짐)
  MEM.ents = function (ents, ctx, camX, camY) {
    const K = G.K;
    if (decals.length) ents.push({ y: -1e9, f: () => G.evidence.drawDecals(ctx, decals, camX, camY) }); // 바닥 자국은 맨 아래
    for (const q of props) ents.push({ y: q.y, f: () => ctx.drawImage(pic[q.pic], Math.round(q.x * K - camX - q.ox), Math.round(q.y * K - camY - q.oy)) });
    for (const it of items) if (!it.done) ents.push({ y: it.y - 4, f: () => { const s = pic[it.pic]; ctx.drawImage(s, Math.round(it.x * K - camX - s.width / 2), Math.round(it.y * K - camY - s.height + 2)); } });
    for (const k in npcs) {
      const n = npcs[k]; if (n.hidden) continue;
      ents.push({ y: n.y, f: () => {
        const set = sprOf(k, n.lit && !n.small), s = set[n.dir][n.f ? 1 + (Math.floor(n.f) % G.spr.WALK_N) : 0];
        if (n.small) ctx.drawImage(s, Math.round(n.x * K - camX - 9), Math.round(n.y * K - camY - 23), 19, 25);
        else ctx.drawImage(s, Math.round(n.x * K - camX - 12), Math.round(n.y * K - camY - 30));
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
      ctx.fillStyle = '#000'; ctx.fillText(NAME[k], X + 1, Y + 1); ctx.fillStyle = COL[k]; ctx.globalAlpha = 0.85; ctx.fillText(NAME[k], X, Y); ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';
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
