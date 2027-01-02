// =====================================================================
// 게임 진행: 플레이어 · 낮과 밤 · 캐기 · 만들기 · 짓기 · 연구 · 저장 · 화면
// =====================================================================
(function () {
  'use strict';
  const TS = G.TS, I = G.input, W = G.world, MN = G.monster;
  const $ = (id) => document.getElementById(id);
  const SAVE = 'shadow-remembers-v1';
  // 하루 (초): 낮 → 해질녘 → 밤(그것이 옴) → 새벽
  const DAY = 420, DUSK = 240, NIGHT = 270, DAWN = 400;

  // 만들 수 있는 것: need = 재료, bench = 작업대 옆, lab = 연구해야 열림, place = 땅에 놓는 것
  const CRAFT = [
    { id: 'torch', name: '횃불', need: { wood: 1, fiber: 1 }, place: true, desc: '작은 빛. 밤새 탐 (기름 없음)' },
    { id: 'campfire', name: '모닥불', need: { wood: 4, stone: 2 }, place: true, desc: '넓은 빛. 나무를 넣어 오래 태움' },
    { id: 'wall', name: '나무 벽', need: { wood: 3 }, place: true, desc: '그것을 막음 (부술 수 있음)' },
    { id: 'door', name: '문', need: { wood: 4, scrap: 1 }, place: true, desc: '나는 지나가고 그것은 막힘' },
    { id: 'spear', name: '창', need: { wood: 2, stone: 2, fiber: 1 }, desc: 'Q로 꺼내고 클릭 · Space로 찌름: 그것을 잠깐 기절시킴' },
    { id: 'bench', name: '작업대', need: { wood: 6, stone: 2 }, place: true, desc: '덫 · 미끼 · 연구대를 만들 수 있게 됨' },
    { id: 'chest', name: '상자', need: { wood: 5 }, place: true, desc: '물건 보관 (죽어도 안 잃어버림)' },
    { id: 'bed', name: '침대', need: { wood: 6, fiber: 4 }, place: true, desc: '쓰러지면 여기서 깨어남 · 저장' },
    { id: 'pick', name: '곡괭이', need: { wood: 2, stone: 3, fiber: 1 }, tool: true, desc: '광맥을 캘 수 있다 (광산 안쪽 벽의 반짝이는 돌)' },
    { id: 'gunpowder', out: 'powder', n: 2, name: '화약 만들기', need: { coal: 1, sulfur: 1 }, bench: true, desc: '석탄 + 유황 → 화약 2 · 섬광탄의 재료' },
    { id: 'trap', name: '덫', need: { scrap: 2, iron: 1, wood: 1 }, bench: true, place: true, desc: '그것을 6초 붙잡음 (흔적 떨어뜨림). 같은 곳은 점점 피함' },
    { id: 'lure', name: '소음 미끼', need: { scrap: 2, wood: 1, fiber: 1 }, bench: true, place: true, desc: '밤에 울려서 그것을 끌어감. 자주 쓰면 안 속음' },
    { id: 'lab', name: '연구대', need: { wood: 4, iron: 2, copper: 1, stone: 2 }, bench: true, place: true, desc: '흔적으로 그것의 약점을 연구' },
    { id: 'meal', name: '구운 열매', need: { berry: 3 }, fire: true, desc: '모닥불 옆에서 · 배고픔 +45' },
    { id: 'flare', name: '섬광탄', need: { powder: 1, copper: 1, fiber: 1 }, lab: 'flare', desc: 'G: 던지면 눈부신 빛 (그것이 도망감)' },
    { id: 'lamp', name: '기름 램프', need: { iron: 2, scrap: 2, stone: 3, oil: 1 }, lab: 'lamp', place: true, desc: '아주 밝고 넓은 빛 · 기름을 넣어 씀' },
    { id: 'uvlamp', name: '자외선 등', need: { copper: 3, silver: 2, scrap: 2, oil: 2, trace: 3 }, lab: 'uv', place: true, desc: '그것의 피부를 태워 기절시킴' },
    { id: 'cage', name: '빛 감옥', need: { iron: 6, copper: 4, gold: 2, scrap: 6, oil: 2, trace: 6 }, lab: 'cage', place: true, desc: '그것을 꾀어 들이면 가둠 · 몸은 재가 되지만 오염된 그림자에서 다시 일어섬' }
  ];
  const RESEARCH = [
    { id: 'flare', name: '섬광탄', cost: 1, desc: '빛을 던질 수 있다' },
    { id: 'lamp', name: '기름 램프', cost: 2, desc: '횃불보다 훨씬 밝은 빛' },
    { id: 'lantern', name: '등불 개량', cost: 2, desc: '등불이 더 밝고 기름을 덜 씀' },
    { id: 'uv', name: '자외선', cost: 4, desc: '그것은 자외선을 견디지 못한다' },
    { id: 'cage', name: '빛 감옥', cost: 7, desc: '그것을 가둘 수 있다' }
  ];
  const NAMES = { smoke: '붉은 연막탄', coal: '석탄', iron: '철광석', copper: '구리', sulfur: '유황', silver: '은', gold: '금', powder: '화약', pick: '곡괭이', gunpowder: '화약', wood: '나무', stone: '돌', scrap: '고철', oil: '기름', berry: '산딸기', fiber: '풀', trace: '흔적', torch: '횃불', campfire: '모닥불', wall: '나무 벽', door: '문', spear: '창', bench: '작업대', chest: '상자', bed: '침대', trap: '덫', lure: '소음 미끼', lab: '연구대', meal: '구운 열매', flare: '섬광탄', lamp: '기름 램프', uvlamp: '자외선 등', cage: '빛 감옥' };
  const HOT = ['torch', 'campfire', 'wall', 'door', 'trap', 'lure', 'lamp', 'uvlamp', 'cage', 'bench', 'lab', 'chest', 'bed'];

  const canvas = $('game'), ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
  { // 맵 그림은 두 배 디테일판으로 바꿔 그림 (좌표 · 크기는 예전 그대로)
    const D = ctx.drawImage.bind(ctx);
    ctx.drawImage = function (img, a, b, c, d, e, f, g, h) {
      const n = arguments.length, H = img && img._w ? G.hdOf(img) : null;
      if (!H) return n === 3 ? D(img, a, b) : n === 5 ? D(img, a, b, c, d) : D(img, a, b, c, d, e, f, g, h);
      if (n === 3) return D(H, a, b, img.width, img.height);
      if (n === 5) return D(H, a, b, c, d);
      return D(H, a * 2, b * 2, c * 2, d * 2, e, f, g, h);
    };
  }
  const game = G.game = { p: null, t: 0, day: 1, monster: null, research: {}, log: [], lure: null, traces: [], flares: [], puffs: [], shake: 0, sel: 0, state: 'title' };

  // ---------------- 시작 · 저장 ----------------
  // 저장 슬롯 3개 (예전 저장은 1번 슬롯으로 옮김)
  const SLOT_N = 3, slotKey = (n) => 'shadow-remembers-slot' + n;
  try { const old = localStorage.getItem(SAVE); if (old) { if (!localStorage.getItem(slotKey(1))) localStorage.setItem(slotKey(1), old); localStorage.removeItem(SAVE); } } catch (e) { /* 무시 */ }
  function readSlot(n) { try { const s = JSON.parse(localStorage.getItem(slotKey(n))); return s && s.world && s.world.v === 2 ? s : null; } catch (e) { return null; } }
  function latestSlot() { let best = 0, bt = -1; for (let n = 1; n <= SLOT_N; n++) { const s = readSlot(n); if (s && (s.savedAt || 0) > bt) { bt = s.savedAt || 0; best = n; } } return best; }
  game.chapter = () => Math.min(4, game.story && game.story.ended ? 4 : game.monster.gen);
  function newGame(slot) {
    game.slot = slot || 1;
    showStory({ ch: '프롤로그', lines: G.story.prologue }, () => newGame2());
  }
  function newGame2() {
    G.memory.abort(); if (G.facility.clearCk) G.facility.clearCk(); // 같은 슬롯에 남은 옛 격리동 체크포인트 지움
    const seed = (Math.random() * 1e9) | 0;
    W.generate(seed);
    game.p = { x: W.spawn.x, y: W.spawn.y, dir: 0, f: 0, hp: 100, food: 100, sanity: 100, sta: 100, lan: { on: true, fuel: 80 }, hidden: false, noise: 0, inv: { wood: 4, fiber: 3, berry: 4, torch: 2 }, bed: { x: W.home.x - 2, y: W.home.y - 2 } };
    game.t = 20; game.day = 1; game.monster = MN.fresh(1); game.research = {}; game.log = []; game.chest = {}; game.seenBiome = {}; game.seen = new Set(); game.playT = 0;
    game.story = { notes: [0], read: {}, ended: false, miss: 0 };
    game.journal('낯선 숲에서 눈을 떴다. 해가 지기 전에 빛을 만들어야 한다.');
    game.journal('나무와 풀을 모아 작업대에서 횃불을 만들고, 밤에는 빛 안에 있어라.');
    game.journal('주머니 속 쪽지를 펼쳤다. (J 일지 → 기록)', true);
    start(); banner('1일째', '제1장 — 숲'); setTimeout(() => game.think('start'), 2500);
    setTimeout(() => { if (game.state === 'play' && !game.panel && !game.memory && !game.fac) openNote(0); }, 2600);
  }
  function loadGame(slot) {
    if (!game._restoring) { G.memory.abort(); G.facility.abort && G.facility.abort(); }
    const s = readSlot(slot);
    if (!s) return newGame(slot); // 비었거나 예전 (끝이 있던) 세계 저장이면 새로 시작
    game.slot = slot;
    W.restore(s.world);
    Object.assign(game, { p: s.p, t: s.t, day: s.day, research: s.research || {}, log: s.log || [], chest: s.chest || {}, seen: new Set(s.seen || []), seenBiome: s.seenBiome || {}, playT: s.playT || 0, story: Object.assign({ notes: [0], read: {}, ended: false, miss: 0 }, s.story || {}) });
    game.monster = Object.assign(MN.fresh(s.monster.gen), s.monster, { alive: false, mode: 'sleep', path: [] });
    game.nextGen = !!s.nextGen; // 가둔 뒤 새벽 전에 껐어도 가둔 것은 남음
    if (s.monster.alive && isNight() && !game.story.memPending) { const m = game.monster; m.alive = true; m.mode = 'stalk'; m.t = 0; m.stun = 0; if (!s.monster.x || Math.hypot(s.monster.x - game.p.x, s.monster.y - game.p.y) < 10 * TS) MN.spawn(m, game.p); } // 밤에 껐다 켜도 그것은 그대로 (너무 가까웠으면 조금 떨어진 그림자에서)
    game.p.hidden = false; unstick(game.p, game.p.hideFrom); game.p.hideFrom = null; // 숨은 채 저장했으면 빼냄
    if (game.story.memPending && !game._restoring) { game.nextGen = true; G.memory.begin(); return; } // 회상 도중에 껐으면 회상을 처음부터
    { // 그것을 한 번도 가두지 않은 세계인데 제4장으로 표시돼 있으면 잘못 남은 표시 (옛 체크포인트가 숲 저장을 덮어쓴 경우) → 숲으로 되돌림
      const st = game.story, caught = (game.monster.gen || 1) >= 2 || game.nextGen;
      if (!st.cageN && (st.memDone || st.memPending || st.facPending)) st.cageN = 1; // 예전 저장: 가둔 횟수를 따로 안 셌음
      if (st.facPending && !st.facDone && !caught) { st.facPending = false; st.memDone = false; G.facility.clearCk(); }
    }
    if (game.story.facPending && !game._restoring) { start(true); G.facility.begin(G.facility.hasCheckpoint() ? { resume: true } : { rescue: true }); return; } // 제4장 도중
    start();
    if (needMemory()) setTimeout(() => { if (needMemory() && game.state === 'play') G.memory.begin(); }, 2500); // 가뒀는데 회상을 못 본 저장
  }
  function needMemory() { const m = game.monster, st = game.story; return !game.memory && !game.fac && !st.memDone && !st.memPending && !st.ended && (m.gen >= 2 || (m.gen === 1 && game.nextGen)); }
  function saveGame() {
    if (game.fac) { G.facility.autosave(true); return; } // 격리동: 격리동 체크포인트에 지금 자리를 저장
    if (game.memory) return; // 회상 세계는 저장하지 않음 (들어가기 전에 지금 세계를 저장해 둠)
    const m = game.monster;
    const s = { world: W.diff(), p: game.p, t: game.t, day: game.day, research: game.research, log: game.log.slice(-80), chest: game.chest, seen: Array.from(game.seen), seenBiome: game.seenBiome, story: game.story, playT: game.playT, savedAt: Date.now(),
      nextGen: !!game.nextGen, monster: { gen: m.gen, stats: m.stats, mem: m.mem, alive: m.alive && m.mode !== 'caged', x: m.x, y: m.y } };
    try { localStorage.setItem(slotKey(game.slot || 1), JSON.stringify(s)); } catch (e) { /* 저장 공간 없음 */ }
  }
  game.save = saveGame;
  function start(quiet) {
    game.biome = null; closePanel();
    $('title').classList.add('hidden'); $('hud').classList.remove('hidden');
    game.state = 'play'; G.audio.init(); applySettings(); buildHot(); fit();
    document.querySelectorAll('img[data-hud]').forEach((im) => { im.src = G.spr.hud[im.dataset.hud].toDataURL(); });
    const C = G.story.chapters[game.chapter()];
    fadeIn(); if (!quiet) banner(`${game.day}일째`, `${C.title} — ${C.name}`);
    if (quiet) return;
    const eh = $('esc-hint'); eh.style.opacity = 1; setTimeout(() => { eh.style.opacity = 0; }, 25000);
  }
  // ---- 처음 화면 메뉴 (방향키 · Enter · 마우스) ----
  // 슬롯 고르기: mode = 'new' (새 게임) / 'load' (불러오기)
  function fmtTime(sec) { const m = Math.floor((sec || 0) / 60); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`; }
  function fmtDate(t) { if (!t) return ''; const d = new Date(t), z = (v) => String(v).padStart(2, '0'); return `${d.getFullYear()}.${z(d.getMonth() + 1)}.${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; }
  function openSlots(mode) {
    let h = `<h2>${mode === 'new' ? '새 게임 — 슬롯 고르기' : '불러오기'}</h2><div class="sub">${mode === 'new' ? '어느 칸에 기록할까.' : '어느 기록을 이어갈까.'}</div>`;
    for (let n = 1; n <= SLOT_N; n++) {
      const s = readSlot(n);
      const C = s ? G.story.chapters[s.story && s.story.ended ? 4 : Math.min(4, s.monster.gen)] : null;
      const info = s ? `${s.day}일째 · ${C.title} ${C.name} · 「그것」을 가둔 횟수 ${(s.story && s.story.cageN) || (s.story && (s.story.memDone || s.story.memPending) ? 1 : 0)} · 기록 ${(s.story && s.story.notes.length) || 1}/${G.story.notes.length}<br><small>플레이 ${fmtTime(s.playT)} · 마지막 저장 ${fmtDate(s.savedAt)}</small>` : '<span style="color:#5a5466">비어 있음</span>';
      const btns = mode === 'new' ? `<button data-new="${n}">${s ? '덮어쓰기' : '여기서 시작'}</button>` : s ? `<button data-load="${n}">불러오기</button> <button data-del="${n}">지우기</button>` : '';
      h += `<div class="slot-row"><div class="sn">슬롯 ${n}</div><div class="si">${info}</div>${btns}</div>`;
    }
    panel(h, (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.load) loadGame(+b.dataset.load);
      if (b.dataset.new) { const n = +b.dataset.new; if (!readSlot(n)) return newGame(n); confirmBox(`슬롯 ${n}의 기록이 지워진다. 새로 시작할까?`, '새로 시작', () => newGame(n), () => openSlots(mode)); }
      if (b.dataset.del) { const n = +b.dataset.del; confirmBox(`슬롯 ${n}의 기록을 지울까? 되돌릴 수 없다.`, '지우기', () => { localStorage.removeItem(slotKey(n)); localStorage.removeItem('shadow-remembers-fac' + n); refreshTitle(); openSlots(mode); }, () => openSlots(mode)); }
    });
  }
  function confirmBox(text, yes, onYes, onNo) {
    panel(`<h2>확인</h2><div class="sub">${text}</div><div class="menu-col"><button id="c-yes">${yes}</button><button id="c-no">돌아가기</button></div>`, (e) => { if (e.target.id === 'c-yes') onYes(); if (e.target.id === 'c-no') onNo(); });
  }
  function refreshTitle() {
    const any = latestSlot() > 0;
    $('btn-cont').classList.toggle('hidden', !any); $('btn-load').classList.toggle('hidden', !any);
    menuSel = 0; menuMark();
  }
  $('btn-new').onclick = () => { if (!latestSlot()) return newGame(1); openSlots('new'); };
  $('btn-load').onclick = () => openSlots('load');
  // 기억을 모두 되찾은 기록이 있으면: 회상만 다시 플레이 (끝나면 그 기록으로 돌아옴, 기록은 바뀌지 않음)
  $('btn-ach').onclick = () => game.openAch();
  // 개발용: 주소 끝에 ?dev 를 붙여 열었을 때만 보임 → 회상(스토리 장)을 바로 플레이. 임시 슬롯 0 사용 (목록에 안 나옴)
  const DEV = /[?&]dev\b/.test(location.search) || location.hash === '#dev';
  $('btn-dev').classList.toggle('hidden', !DEV);
  $('btn-dev').onclick = () => { game.slot = 0; newGame2(); saveGame(); G.memory.begin(true); };
  { const fm = location.search.match(/[?&]floor=(B[1-4]|S|H[1-4]|rescue)/); if (DEV && fm) setTimeout(() => { game.slot = 0; newGame2(); game.story.memDone = true; saveGame(); G.facility.begin(fm[1] === 'rescue' ? { rescue: true } : { floor: fm[1] }); }, 300); }
  game.ach = (id) => G.ach && G.ach.unlock(id);
  game.openAch = () => panel(G.ach.html(), (e) => { if (e.target.id === 'ach-back') closePanel(); });
  $('btn-cont').onclick = () => loadGame(latestSlot());
  $('backdrop').onclick = () => closePanel();
  $('btn-help').onclick = () => openHelp();
  $('btn-opt').onclick = () => openSettings();
  let menuSel = 0;
  const menuBtns = () => [...document.querySelectorAll('#menu button')].filter((b) => !b.classList.contains('hidden'));
  function menuMark() { menuBtns().forEach((b, i) => b.classList.toggle('sel', i === menuSel)); }
  // 마우스를 올린 버튼 = 선택 (숨겨진 버튼을 빼고 지금 보이는 순서로 셈)
  document.querySelectorAll('#menu button').forEach((b) => { b.addEventListener('mouseenter', () => { const i = menuBtns().indexOf(b); if (i >= 0 && menuSel !== i) { menuSel = i; menuMark(); G.audio.play('ui'); } }); });
  // 클릭한 버튼에 초점이 남으면 게임 중 스페이스·엔터가 그 버튼을 또 누름 → 바로 초점 해제
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b) b.blur(); }, true);
  addEventListener('keydown', (e) => {
    G.audio.init();
    if (game.state !== 'title') return;
    if (game.panel) { if (e.code === 'Escape') closePanel(); return; }
    const bs = menuBtns();
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { menuSel = (menuSel + 1) % bs.length; menuMark(); G.audio.play('ui'); }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { menuSel = (menuSel + bs.length - 1) % bs.length; menuMark(); G.audio.play('ui'); }
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); bs[menuSel].click(); }
  });
  addEventListener('mousedown', () => G.audio.init());
  refreshTitle();

  // ---------------- 이야기 화면 (프롤로그 · 기억 · 장 · 결말) ----------------
  let storyQ = null;
  function showStory(o, done) {
    const el = $('story'), prev = game.state; game.state = 'story';
    el.querySelector('.ch').innerHTML = (o.ch || '') + (o.title ? `<b>${o.title}</b>` : '');
    const box = el.querySelector('.lines'); box.innerHTML = '';
    el.classList.remove('hidden'); G.audio.play('whisper', 60, 0);
    let i = 0, timer = null;
    const next = () => { if (i >= (o.lines || []).length) return false; const pEl = document.createElement('p'); pEl.textContent = o.lines[i++]; box.appendChild(pEl); timer = setTimeout(next, 1700); return true; };
    const finish = () => { clearTimeout(timer); el.classList.add('hidden'); storyQ = null; game.state = prev === 'story' ? 'play' : prev === 'title' ? 'title' : 'play'; I.end(); if (done) done(); };
    storyQ = {
      key(code) {
        if (code === 'Escape') return finish();
        if (i < (o.lines || []).length) { clearTimeout(timer); while (i < o.lines.length) { const pEl = document.createElement('p'); pEl.textContent = o.lines[i++]; pEl.style.animationDuration = '0.3s'; box.appendChild(pEl); } }
        else finish();
      }
    };
    if (o.lines && o.lines.length) setTimeout(next, 700); else timer = setTimeout(finish, 3200);
  }
  addEventListener('keydown', (e) => { if (storyQ && game.state === 'story' && (e.code === 'Space' || e.code === 'Escape')) { e.preventDefault(); storyQ.key(e.code); } }); // 자막은 스페이스로 넘김 (Esc: 건너뛰기)
  $('story').addEventListener('click', () => { if (storyQ) storyQ.key('Space'); });

  // ---------------- 기록 조각 ----------------
  function tryNote(chance, fixed) { // fixed: 정해진 기록 번호 (무월리 상자)
    const S = game.story, ch = game.chapter();
    const idx = fixed != null ? (S.notes.includes(fixed) ? -1 : fixed) : G.story.notes.findIndex((n, k) => !S.notes.includes(k) && n.ch <= ch && n.vil == null);
    if (idx < 0) return false;
    if (fixed == null && Math.random() > chance && S.miss < 2) { S.miss++; return false; } // 너무 오래 안 나오지 않게
    if (fixed == null) S.miss = 0; S.notes.push(idx);
    if (S.notes.length >= 10) game.ach('notes10'); if (S.notes.length >= G.story.notes.length) game.ach('notesAll');
    const back = S.taken && S.taken[idx]; if (back) delete S.taken[idx];
    popup(back ? '되찾은 기록' : '기록 조각', '#e8c35a'); G.audio.play('pick');
    game.journal(back ? `그것이 가져갔던 기록을 되찾았다: 「${G.story.notes[idx].title}」` : `기록 조각을 주웠다: 「${G.story.notes[idx].title}」`, true);
    setTimeout(() => { if (game.state === 'play' && !game.panel && !game.memory && !game.fac) openNote(idx); }, 350);
    return true;
  }
  function openNote(idx, back) {
    const n = G.story.notes[idx]; game.story.read[idx] = 1;
    panel(`<h2>기록 조각 <span class="cost">${game.story.notes.length}/${G.story.notes.length}</span></h2><div class="note-paper" id="note-paper"><div class="nt">${n.title}</div></div>${back ? '<div class="menu-col" style="width:180px"><button id="n-back">목록으로</button></div>' : ''}`, (e) => { if (e.target.id === 'n-back') openJournal('notes'); });
    const put = () => { const host = $('note-paper'); if (!host) return; const old = host.querySelector('canvas'); if (old) old.remove(); const cv = G.evidence.notePaper(n, idx); cv.style.width = Math.min(cv.width / cv._hd * 1.25, 580) + 'px'; host.appendChild(cv); };
    put(); if (!G.evidence.fontsReady() && document.fonts) document.fonts.load('27px NanumPen').then(put, () => {}); // 손글씨 글꼴이 늦게 오면 다시 그림
    G.audio.play('ui');
  }

  // ---- 설정 (소리 · 화면 흔들림 · 전체 화면) ----
  const OPT_KEY = 'shadow-remembers-settings';
  const opts = Object.assign({ vol: 70, shake: true }, (() => { try { return JSON.parse(localStorage.getItem(OPT_KEY)) || {}; } catch (e) { return {}; } })());
  function applySettings() { if (opts.sfx == null) opts.sfx = 100; if (opts.bgm == null) opts.bgm = 100; if (G.audio.setVolume) G.audio.setVolume(opts.vol / 100, opts.sfx / 100, opts.bgm / 100); }
  function openSettings() {
    panel(`<h2>설정</h2>
      <div class="opt"><label>전체 소리</label><input id="o-vol" type="range" min="0" max="100" value="${opts.vol}"><span id="o-vv" style="width:34px;text-align:right">${opts.vol}</span></div>
      <div class="opt"><label>효과음 <span class="cost">(괴물 · 발소리 · 주변)</span></label><input id="o-sfx" type="range" min="0" max="100" value="${opts.sfx == null ? 100 : opts.sfx}"><span id="o-sv" style="width:34px;text-align:right">${opts.sfx == null ? 100 : opts.sfx}</span></div>
      <div class="opt"><label>배경음악</label><input id="o-bgm" type="range" min="0" max="100" value="${opts.bgm == null ? 100 : opts.bgm}"><span id="o-bv" style="width:34px;text-align:right">${opts.bgm == null ? 100 : opts.bgm}</span></div>
      <div class="opt"><label>화면 흔들림</label><button id="o-shake">${opts.shake ? '켜짐' : '꺼짐'}</button></div>
      <div class="opt"><label>전체 화면 <span class="cost">(화면 더블클릭으로도 바뀜)</span></label><button id="o-fs">${document.fullscreenElement ? '창 모드로' : '전체 화면으로'}</button></div>`, (e) => {
      if (e.target.id === 'o-shake') { opts.shake = !opts.shake; e.target.textContent = opts.shake ? '켜짐' : '꺼짐'; saveOpts(); }
      if (e.target.id === 'o-fs') { toggleFS(); setTimeout(() => { e.target.textContent = document.fullscreenElement ? '창 모드로' : '전체 화면으로'; }, 300); }
    });
    $('o-vol').oninput = (e) => { opts.vol = +e.target.value; $('o-vv').textContent = opts.vol; G.audio.init(); applySettings(); saveOpts(); };
    $('o-vol').onchange = () => G.audio.play('ui');
    $('o-sfx').oninput = (e) => { opts.sfx = +e.target.value; $('o-sv').textContent = opts.sfx; G.audio.init(); applySettings(); saveOpts(); };
    $('o-sfx').onchange = () => G.audio.play('growl', 40, 0);
    $('o-bgm').oninput = (e) => { opts.bgm = +e.target.value; $('o-bv').textContent = opts.bgm; G.audio.init(); applySettings(); saveOpts(); };
  }
  function saveOpts() { try { localStorage.setItem(OPT_KEY, JSON.stringify(opts)); } catch (e) { /* 무시 */ } }
  game.opts = opts;
  function openHelp() {
    const K = (k) => k.split(' ').map((x) => x === '~' ? ' ~ ' : `<kbd>${x}</kbd>`).join('');
    const rows = [['W A S D', '걷기'], ['Shift', '뛰기 (발소리가 크다)'], ['E', '캐기 · 줍기 · 쓰기 · 숨기 (마우스를 움직이면 마우스 쪽 칸)'], ['우클릭 X', '설치한 것 회수'], ['F', '등불 켜기/끄기'], ['R', '등불에 기름 넣기'], ['Q', '먹기'], ['작업대 · E', '만들기'], ['1 ~ 9', '들 물건 고르기'], ['Q', '창 꺼내기 · 넣기'], ['Tab · I', '가방 열기'], ['1 ~ 9', '아래 칸의 물건 손에 들기'], ['Space', '놓기 (창을 들었으면 찌르기)'], ['마우스 왼쪽', '가리킨 곳에 놓기 · 창을 들었으면 그쪽으로 찌르기'], ['G', '섬광탄 던지기'], ['M', '지도'], ['J', '일지'], ['Esc', '멈춤 메뉴']];
    panel(`<h2>조작법</h2><div class="keys">${rows.map(([k, v]) => `<span>${K(k)}</span><span>${v}</span>`).join('')}</div>
      <div class="sub" style="margin-top:14px">낮에는 재료를 모아 빛과 벽과 덫을 만든다. 밤에는 「그것」이 온다.<br>같은 길, 같은 은신처, 같은 덫은 금방 들킨다.</div>`);
  }

  // ---------------- 일지 · 효과 ----------------
  // quiet: 일지(J)에만 적고 왼쪽 아래엔 안 띄움 · '!' 로 시작하면 경고(붉은 글씨) · '+ ' 로 시작하면 머리 위에 떠오르는 글씨
  game.journal = function (text, quiet) {
    let kind;
    if (text[0] === '!') { kind = 'warn'; text = text.slice(1); }
    if (text.startsWith('+ ')) { for (const part of text.slice(2).split(', ')) { const m = part.match(/^(.+) (\d+)$/); popup(m ? `+${m[2]} ${m[1]}` : part); } quiet = true; }
    game.log.push({ day: game.day, text, at: performance.now(), quiet: quiet || undefined, kind });
    if (!quiet) renderLog();
  };
  game.popups = [];
  function popup(text, col) { const p = game.p; if (!p) return; game.popups.push({ text, x: p.x, y: p.y - 30 - game.popups.length * 9, t: 1.6, col: col || '#f0e2bc' }); }
  // 화면 가운데 큰 글씨 (하루 · 밤 · 쓰러짐)
  function banner(big, small, red) {
    const el = $('banner'); el.querySelector('.big').textContent = big; el.querySelector('.small').textContent = small || '';
    el.className = red ? 'red' : ''; void el.offsetWidth; el.classList.add('show');
  }
  function fadeIn() { const f = $('fade'); f.className = ''; void f.offsetWidth; f.className = 'in'; }
  function fadeOut() { const f = $('fade'); f.className = ''; void f.offsetWidth; f.className = 'out'; }
  game.banner = banner;
  function renderLog() {
    const el = $('log'); if (el) { el.innerHTML = ''; el.style.display = 'none'; } return; // 왼쪽 아래 기록 줄은 화면에 띄우지 않음 (기록은 일지에만 남음)
    const now = performance.now();
    for (const l of game.log.filter((l) => !l.quiet).slice(-4)) { const d = document.createElement('div'); d.textContent = l.text; if (l.kind) d.className = l.kind; d.style.opacity = G.clamp(1 - (now - l.at - 9000) / 3000, 0, 1); el.appendChild(d); }
  }
  game.dropTrace = function (x, y, n) { for (let i = 0; i < n; i++) game.traces.push({ x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 8 }); };
  // ---------------- 쓰러지는 나무 · 부서지는 바위 ----------------
  game.fx = []; game.bits = []; game.hitFx = null;
  const RSZ = G.RS;
  function fallTree(tx, ty) {
    const L = W.lookOf(tx, ty); if (!L) return;
    const p = game.p, dir = p.x < (tx + 0.5) * TS ? 1 : -1; // 나와 반대쪽으로 쓰러짐
    // 잘린 자리 위만 넘어뜨림 (밑동 · 누운 통나무는 그루터기로 남음)
    const C = W.treeCut(L.s, L.kind), w = L.s.width, top = document.createElement('canvas'); top.width = w; top.height = C.top.height;
    const tc = top.getContext('2d'); if (L.flip) { tc.translate(w, 0); tc.scale(-1, 1); } tc.drawImage(C.top, 0, 0);
    const cx = L.flip ? w - C.cx : C.cx;
    game.fx.push({ k: 'fall', s: top, cx, x: L.x, y: L.y, px: L.x + cx, py: L.y + C.top.height, dir, t: 0, hit: false, tx, ty });
    G.audio.play('creak');
  }
  function breakRock(tx, ty) {
    const L = W.lookOf(tx, ty); if (!L) return;
    const s = L.s, nx = 4, ny = 3, pw = Math.ceil(s.width / nx), ph = Math.ceil(s.height / ny), cx = L.x + s.width / 2, cy = L.y + s.height * 0.6;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = document.createElement('canvas'); c.width = pw; c.height = ph; const x = c.getContext('2d');
      if (L.flip) { x.translate(pw, 0); x.scale(-1, 1); x.drawImage(s, s.width - (i + 1) * pw, j * ph, pw, ph, 0, 0, pw, ph); } else x.drawImage(s, i * pw, j * ph, pw, ph, 0, 0, pw, ph);
      if (!x.getImageData(0, 0, pw, ph).data.some((v, k) => k % 4 === 3 && v > 40)) continue; // 빈 조각은 버림
      const X = L.x + i * pw, Y = L.y + j * ph, a = Math.atan2(Y + ph / 2 - cy, X + pw / 2 - cx), sp = 30 + Math.random() * 50;
      game.bits.push({ c, x: X, y: Y + ph, z: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5 + (Math.random() - 0.5) * 10, vz: 40 + Math.random() * 60 + (ny - j) * 15, rot: 0, vr: (Math.random() - 0.5) * 8, t: 1.6 });
    }
    for (let k = 0; k < 14; k++) game.bits.push({ col: G.pick(Math.random, ['#8a8478', '#6a655c', '#a8a294']), x: cx + (Math.random() - 0.5) * 16, y: cy + (Math.random() - 0.5) * 8, z: 4, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 40, vz: 30 + Math.random() * 70, t: 1 + Math.random() * 0.6 });
    G.audio.play('crumble'); game.shake = 1.4;
  }
  function chips(tx, ty, cols, n) { // 칠 때마다 튀는 부스러기
    const cx = (tx + 0.5) * RSZ, cy = (ty + 0.7) * RSZ;
    for (let k = 0; k < n; k++) game.bits.push({ col: G.pick(Math.random, cols), x: cx + (Math.random() - 0.5) * 10, y: cy, z: 8 + Math.random() * 10, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 20, vz: 20 + Math.random() * 50, t: 0.6 + Math.random() * 0.4 });
  }
  function stepFx(dt) {
    if (game.hitFx) { game.hitFx.t -= dt; if (game.hitFx.t <= 0) game.hitFx = null; }
    for (const f of game.fx) {
      f.t += dt;
      if (!f.hit && f.t >= 0.95) { // 땅에 닿음
        f.hit = true; game.shake = Math.max(game.shake, 1.6); const d = Math.hypot((f.tx + 0.5) * TS - game.p.x, (f.ty + 0.5) * TS - game.p.y); G.audio.play('thud', d * 0.3);
        const len = f.s.height * 0.8, fpx = f.px;
        for (let k = 0; k < 26; k++) { const r = 0.35 + Math.random() * 0.65; game.bits.push({ col: G.pick(Math.random, ['#2e5a24', '#3d7030', '#4f8a38', '#24461c', '#5a3e26']), x: f.px + f.dir * len * r, y: f.py + (Math.random() - 0.5) * 14, z: 6, vx: (Math.random() - 0.5) * 70, vy: (Math.random() - 0.5) * 30, vz: 20 + Math.random() * 60, t: 0.9 + Math.random() * 0.8 }); }
      }
    }
    game.fx = game.fx.filter((f) => f.t < 2.3);
    for (const b of game.bits) {
      b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vz -= 260 * dt; b.z += b.vz * dt;
      if (b.z < 0) { b.z = 0; b.vz = -b.vz * 0.35; b.vx *= 0.6; b.vy *= 0.6; if (Math.abs(b.vz) < 12) b.vz = 0; }
      if (b.vr) b.rot += b.vr * dt * (b.z > 0 ? 1 : 0.1);
    }
    game.bits = game.bits.filter((b) => b.t > 0);
  }
  function drawFx(ctx, camX, camY) {
    for (const f of game.fx) {
      const u = Math.min(1, f.t / 0.95), ang = f.dir * Math.PI / 2 * (u * u * u * 0.9 + u * 0.1); // 처음엔 천천히, 점점 빠르게
      const bounce = f.hit ? Math.sin(Math.min(1, (f.t - 0.95) / 0.3) * Math.PI) * 0.05 * f.dir : 0;
      const a = f.t > 1.6 ? Math.max(0, 1 - (f.t - 1.6) / 0.7) : 1;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(Math.round(f.px - camX), Math.round(f.py - camY)); ctx.rotate(ang - bounce);
      ctx.drawImage(f.s, -f.cx, -f.s.height); ctx.restore();
    }
    for (const b of game.bits) {
      const a = Math.min(1, b.t / 0.4), X = Math.round(b.x - camX), Y = Math.round(b.y - camY - b.z);
      ctx.globalAlpha = a;
      if (b.c) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(Math.round(b.x - camX), Math.round(b.y - camY), b.c.width, 2); ctx.save(); ctx.translate(X + b.c.width / 2, Y - b.c.height / 2); ctx.rotate(b.rot); ctx.drawImage(b.c, -b.c.width / 2, -b.c.height / 2); ctx.restore(); }
      else { ctx.fillStyle = b.col; ctx.fillRect(X, Y, 2, 2); }
    }
    ctx.globalAlpha = 1;
  }
  // 그루터기 → 새싹 → 묘목 → 어린 나무 → 큰 나무 (하루가 지날 때마다 확인)
  function growTrees() {
    const p = game.p, ptx = Math.floor(p.x / TS), pty = Math.floor((p.y - 4) / TS);
    for (const [i, d] of W.data) {
      const o = W.o(i);
      if (o === 10 && d.cut != null && game.day - d.cut >= 3) { W.so(i, 12); W.data.set(i, { st: 0, g: game.day }); }
      else if (o === 12 && d.g != null && game.day - d.g >= 2) {
        if ((d.st || 0) < 3) { d.st = (d.st || 0) + 1; d.g = game.day; }
        else if (!(i % W.N === ptx && Math.floor(i / W.N) === pty)) { W.so(i, 1); W.data.delete(i); } // 내가 서 있는 칸이면 하루 미룸
      }
    }
    W.dirty = true;
  }
  game._fx = { fallTree, breakRock, growTrees, reclaim, placeItem }; // 시험용
  game.puff = function (x, y) { for (let i = 0; i < 6; i++) game.puffs.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: -Math.random() * 25, t: 0.6 }); };
  game.hurt = function () { G.audio.play('hurt'); game.flash = 0.4; };
  game.caught = function (m) {
    if (game.fac) return G.facility.caught(m);
    if (game.memory) return G.memory.caught(m); // 회상 속: 기억이 흐려지고 다시
    const p = game.p; G.audio.play('scream'); game.shake = 6; game.flash = 1;
    // 그것은 사람을 죽이지 않는다: 만진 사람의 기억을 가져가고, 그만큼 영리해진다
    const S = game.story, can = S.notes.filter((k) => k !== 0); let lost = null; S.caughtN = (S.caughtN || 0) + 1;
    if (can.length) { lost = G.pick(Math.random, can); S.notes = S.notes.filter((k) => k !== lost); (S.taken = S.taken || {})[lost] = 1; delete S.read[lost]; }
    m.stats.speed += 2; m.stats.stalk += 1.5; m.stats.see += 6; m.stats.hear += 8; m.stats.tol = Math.min(0.88, m.stats.tol + 0.03);
    game.journal('!그것이 너를 만질 때마다 네 기억을 먹고 조금 더 영리해진다.', true);
    p.hp = 0;
    const slot = game.slot || 1, sv = readSlot(slot);
    if (!sv) return die(lost === null ? -1 : lost); // 저장이 없으면 예전처럼 잠자리에서
    // 닿으면 끝 → 마지막 저장에서 다시. 빼앗긴 기억과 영리해진 그것은 저장에도 남김
    Object.assign(sv.story, { notes: S.notes, taken: S.taken, read: S.read, caughtN: S.caughtN });
    Object.assign(sv.monster, { stats: m.stats, mem: m.mem });
    try { localStorage.setItem(slotKey(slot), JSON.stringify(sv)); } catch (e) { /* 저장 공간 없음 */ }
    game.dying = true; closePanel(); fadeOut();
    setTimeout(() => banner('그것이 너의 기억을 삼켰다', '남은 것은 숨만 쉬는 빈 껍데기뿐', true), 400);
    setTimeout(() => {
      game.dying = false; loadGame(slot);
      const nm = game.monster; if (nm.alive) { nm.mode = 'flee'; nm.fleeT = 8; } // 살아나자마자 또 잡히지 않게 잠깐 물러남
      game.journal('!껍데기가 다시 눈을 떴다. 마지막으로 적어 둔 곳에서. …무엇을 잃었는지조차 떠오르지 않는다.', true);
      setTimeout(() => banner('껍데기가 눈을 떴다', '마지막으로 적어 둔 곳에서', true), 600);
    }, 3200);
  };
  // 그것이 잡아먹은 사람의 목소리를 흉내 냄: 소리가 나는 쪽(좌우)에 흐릿한 자막
  let voiceTimer = null, lastVoice = -1;
  game.voice = function (m, d, pan) {
    if (game.fac) return G.facility.voice(m, d, pan);
    if (game.memory) return;
    const list = G.story.voices[Math.min(3, m.gen)]; if (!list) return;
    let k; do { k = Math.floor(Math.random() * list.length); } while (list.length > 1 && k === lastVoice); lastVoice = k;
    game.voiceText(list[k].t, list[k].who, d, pan);
    if (!(game.story.th || {}).voice1) setTimeout(() => game.think('voice1'), 2600);
  };
  game.voiceText = function (text, who, d, pan) {
    const el = $('voice');
    el.querySelector('.vt').textContent = `「${text}」`; el.querySelector('.vs').textContent = who || '';
    el.style.left = (50 + G.clamp(pan, -1, 1) * 26) + '%'; el.querySelector('.vt').style.opacity = String(G.clamp(1.15 - d / 300, 0.35, 1));
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    G.audio.play('whisper', d * 0.7, pan);
    clearTimeout(voiceTimer); voiceTimer = setTimeout(() => el.classList.remove('show'), 4200);
  };
  game.isNight = () => (game.fac ? true : isNight());
  // 회상이 끝나면: 저장해 둔 지금 세계로 돌아와서, 갇힌 그것 안의 두 사람 → 결말
  game.memoryDone = function () {
    game._restoring = true; loadGame(game.slot || 1); game._restoring = false;
    if (G.memory.replay) { G.memory.replay = false; banner('지금', '— 기억에서 돌아왔다'); return; }
    game.ach && game.ach('memory');
    game.story.memPending = false; game.story.memDone = true; game.nextGen = true; saveGame();
    setTimeout(() => showStory({ ch: '돌아온 기억', lines: G.story.reveal }, () => {
      if (game.story.facDone) { game.story.ended = true; saveGame(); return; }
      game.story.facPending = true; saveGame(); // 끄더라도 제4장부터 다시
      G.facility.begin({ rescue: true });
    }), 1200);
  };
  // 제4장이 끝나면: 지금 세계 저장의 이야기만 바꿔 적고 처음 화면으로
  addEventListener('pagehide', () => { if (game.state === 'play' || game.state === 'story') { if (game.fac) G.facility.autosave(true); else if (!game.memory && !game.dying) saveGame(); } }); // 창을 닫거나 새로고침할 때 저장
  game.facMark = function () { const n = game.slot || 1; let sv = null; try { sv = JSON.parse(localStorage.getItem(slotKey(n))); } catch (e) { sv = null; } if (sv && sv.story && !sv.story.facPending) { Object.assign(sv.story, { facPending: true, memDone: true, memPending: false }); sv.savedAt = Date.now(); try { localStorage.setItem(slotKey(n), JSON.stringify(sv)); } catch (e) { /* 무시 */ } } };
  game.facDone = function () {
    const n = game.slot || 1; let sv = null; try { sv = JSON.parse(localStorage.getItem(slotKey(n))); } catch (e) { sv = null; }
    if (sv && sv.story) { Object.assign(sv.story, { facPending: false, facDone: true, ended: true }); sv.savedAt = Date.now(); try { localStorage.setItem(slotKey(n), JSON.stringify(sv)); } catch (e) { /* 무시 */ } }
    game.ach('c4end'); setTimeout(() => location.reload(), 300);
  };
  game.unhide = function (dragged) { const p = game.p; if (dragged) p.nearHid = false; leaveHide(); if (dragged) { game.journal('!숨어 있던 곳에서 끌려 나왔다!'); G.audio.play('scream'); game.shake = 4; } };
  game.captured = function (m, cx, cy) {
    game.story.cageN = (game.story.cageN || 0) + 1;
    game.journal(`해냈다! 「그것」을 빛 감옥에 가뒀다. (${game.story.cageN}번째)`);
    game.journal('…감옥 안의 몸이 빛에 타들어 간다. 하지만 어딘가의 그림자가 검게 번지는 소리가 들린다.');
    G.audio.play('growl', 0, 0);
    game.capturedGen = m.gen;
    if (m.gen <= 3) game.ach('gen' + m.gen); if (m.gen === 1 && !game.story.caughtN) game.ach('untouched');
    game.nextGen = true; // 새벽에 오염된 그림자에서 다시 일어섬
    const S = game.story, first = !S.memDone && !S.memPending && !S.ended; // 처음 가두면 기억이 한꺼번에 돌아오고 바로 회상
    if (first) setTimeout(() => showStory({ ch: '돌아온 기억', lines: [].concat(G.story.memories[1], G.story.memories[2], G.story.memories[3]) }, () => {
      if (!game.story.memDone && !game.story.ended) G.memory.begin(); // 무월리에 처음 들어온 날을 직접 걷는다
    }), 1800);
  };
  function die(lost) { // lost: 그것에게 잡혔을 때 빼앗긴 기록 번호 (-1: 빼앗길 기록이 없었음, undefined: 굶주림·어둠으로 쓰러짐)
    const p = game.p;
    if (lost === undefined) { game.journal('!쓰러졌다… 들고 있던 재료의 절반을 잃었다.', true); fadeOut(); setTimeout(() => banner('쓰러졌다', '들고 있던 재료의 절반을 잃었다', true), 500); }
    else {
      const t = lost >= 0 ? G.story.notes[lost].title : null;
      game.journal(t ? `!그것이 너를 만졌다. 「${t}」에 대한 기억이 사라졌다.` : '!그것이 너를 만졌다. 무언가가 빠져나갔다.', true); fadeOut();
      setTimeout(() => banner('그것이 너를 만졌다', t ? `기억 하나를 빼앗겼다 — 「${t}」` : '머릿속이 텅 빈다 · 들고 있던 재료의 절반을 잃었다', true), 500);
    }
    for (const k of ['wood', 'stone', 'scrap', 'oil', 'berry', 'fiber']) if (p.inv[k]) p.inv[k] = Math.floor(p.inv[k] / 2);
    const b = p.bed; p.x = (b.x + 0.5) * TS; p.y = (b.y + 1.6) * TS; p.hp = 60; p.sanity = 60; p.hidden = false; p.hideFrom = null; unstick(p);
    game.monster.mode = 'flee'; game.monster.fleeT = 20;
  }

  // ---------------- 시간 ----------------
  const isNight = () => game.t >= DUSK + 20 && game.t < DAWN;
  function darkness() {
    const t = game.t;
    if (game.fac && G.facility.darkness() != null) return G.facility.darkness();
    if (game.inMine && !game.memory) return 0.965; // 갱도 안은 낮에도 밤처럼 캄캄함
    if (t < DUSK) return 0.3;
    if (t < NIGHT) return G.lerp(0.3, 0.965, (t - DUSK) / (NIGHT - DUSK));
    if (t < DAWN) return 0.965;
    return G.lerp(0.965, 0.3, (t - DAWN) / (DAY - DAWN));
  }

  // ---------------- 플레이어 ----------------
  function tryMove(p, dx, dy) {
    const r = 4;
    const free = (x, y) => !W.blockPx(x - r, y - 3, 'player') && !W.blockPx(x + r, y - 3, 'player') && !W.blockPx(x - r, y + 1, 'player') && !W.blockPx(x + r, y + 1, 'player') && !W.blockPx(x, y - 3, 'player') && !W.blockPx(x, y + 1, 'player');
    if (free(p.x + dx, p.y)) p.x += dx;
    if (free(p.x, p.y + dy)) p.y += dy;
  }
  // 그 자리에 서 있을 수 있나 (몸 네 귀퉁이가 다 비어 있어야)
  function freeAt(x, y) { const r = 4; return [[-r, -3], [r, -3], [-r, 1], [r, 1], [0, -3], [0, 1]].every(([dx, dy]) => !W.blockPx(x + dx, y + dy, 'player')); }
  // 막힌 곳에 끼어 있으면 가장 가까운 빈 자리로 빼냄
  function unstick(p, pref) {
    if (pref && freeAt(pref.x, pref.y)) { p.x = pref.x; p.y = pref.y; return; }
    if (freeAt(p.x, p.y)) return;
    for (let r = 4; r <= 48; r += 4) for (let a = 0; a < 16; a++) { const x = p.x + Math.cos(a / 16 * 6.283) * r, y = p.y + Math.sin(a / 16 * 6.283) * r; if (freeAt(x, y)) { p.x = x; p.y = y; return; } }
  }
  game.unstick = unstick;
  // 숨은 곳에서 나오기: 숨기 전 자리로
  function leaveHide() { const p = game.p; if (p.nearHid && game.monster.alive) game.ach('hide'); p.nearHid = false; G.audio.play(p.hideKind === 'locker' ? 'lockerOut' : 'rustle'); p.hidden = false; unstick(p, p.hideFrom); p.hideFrom = null; }
  // 바라보는 앞 칸
  function front(p) { const tx = Math.floor(p.x / TS), ty = Math.floor((p.y - 4) / TS); const d = [[0, 1], [0, -1], [-1, 0], [1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]][p.dir]; return { x: tx + d[0], y: ty + d[1] }; }
  // 상호작용할 칸: 앞 칸 → 내 칸 → 주변
  function target(p) {
    const tx = Math.floor(p.x / TS), ty = Math.floor((p.y - 4) / TS);
    // 갱구 · 갱도 안 출구는 근처에만 가도 (바라보는 방향 상관없이)
    if (W.mine) { const G0 = game.inMine ? { x: W.cave.x, y: W.cave.y } : W.mine.entrance, id = game.inMine ? 72 : 71; if (Math.hypot((G0.x + 0.5) * TS - p.x, (G0.y + 1) * TS - p.y) < 2.8 * TS && W.ot(G0.x, G0.y) === id) return { x: G0.x, y: G0.y, d: W.O[id] }; }
    if (mouseActive() && game.cam) { // 마우스가 가리키는 칸 (팔 닿는 거리) → 아니면 마우스 쪽 옆 칸
      const mx = Math.floor((mouse.cx + game.cam.x) / G.RS), my = Math.floor((mouse.cy + game.cam.y) / G.RS);
      const dm = Math.hypot((mx + 0.5) * TS - p.x, (my + 0.5) * TS - (p.y - 4));
      const dd = W.def(mx, my); if (dd && dd.id !== 'stump' && dm < 1.9 * TS) return { x: mx, y: my, d: dd, aim: true };
      const a = aimDir(p, true), ox = Math.abs(a.x) > 0.38 ? Math.sign(a.x) : 0, oy = Math.abs(a.y) > 0.38 ? Math.sign(a.y) : 0;
      for (const c of [{ x: tx + ox, y: ty + oy }, { x: tx + ox, y: ty }, { x: tx, y: ty + oy }]) { if (c.x === tx && c.y === ty) continue; const d2 = W.def(c.x, c.y); if (d2 && d2.id !== 'stump') return { x: c.x, y: c.y, d: d2, aim: true }; }
    }
    const f = front(p);
    for (const c of [f, { x: tx, y: ty }, { x: tx, y: ty - 1 }, { x: tx + 1, y: ty }, { x: tx - 1, y: ty }, { x: tx, y: ty + 1 }]) { const d = W.def(c.x, c.y); if (d && d.id !== 'stump') return { x: c.x, y: c.y, d }; }
    return null;
  }
  const has = (need) => Object.keys(need).every((k) => (game.p.inv[k] || 0) >= need[k]);
  const take = (need) => { for (const k in need) game.p.inv[k] -= need[k]; };
  const add = (k, n) => { game.p.inv[k] = (game.p.inv[k] || 0) + n; };
  function near(id, r) { const p = game.p, tx = Math.floor(p.x / TS), ty = Math.floor(p.y / TS); for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) { const d = W.def(x, y); if (d && d.id === id) return { x, y }; } return null; }

  let hitT = 0, noiseT = 0;
  function updatePlayer(dt) {
    const p = game.p;
    if (game.panel) return;
    // 숨어 있음
    if (p.hidden) {
      p.noise = 0;
      { const m = game.monster; if (m.alive && !p.nearHid && Math.hypot(m.x - p.x, m.y - p.y) < 3 * TS) p.nearHid = true; } // 바로 곁을 지나감
      if (I.hit('KeyE') || I.hit('KeyW') || I.hit('KeyA') || I.hit('KeyS') || I.hit('KeyD')) { leaveHide(); game.journal('숨은 곳에서 나왔다.'); }
      return;
    }
    let mx = 0, my = 0;
    if (I.down('KeyW') || I.down('ArrowUp')) my -= 1; if (I.down('KeyS') || I.down('ArrowDown')) my += 1;
    if (I.down('KeyA') || I.down('ArrowLeft')) mx -= 1; if (I.down('KeyD') || I.down('ArrowRight')) mx += 1;
    const run = (I.down('ShiftLeft') || I.down('ShiftRight')) && p.sta > 5 && (mx || my);
    const sp = (run ? 78 : 46) * (p.food < 10 ? 0.75 : 1);
    if (mx || my) {
      const L = Math.hypot(mx, my), ox = p.x, oy = p.y; tryMove(p, mx / L * sp * dt, my / L * sp * dt);
      p.f = (p.f || 0) + Math.hypot(p.x - ox, p.y - oy) / 26 * G.spr.WALK_N + 0.0001; // 실제로 움직인 거리만큼 발을 내딛음 (한 주기 = 26)
      // 8방향. 대각선에서 키 하나를 먼저 떼도 0.1초는 대각선을 유지 (멈출 때 방향이 튀지 않게)
      const nd = mx && my ? (my > 0 ? (mx > 0 ? 4 : 5) : (mx > 0 ? 6 : 7)) : mx ? (mx < 0 ? 2 : 3) : (my < 0 ? 1 : 0);
      if (nd >= 4 || p.dir < 4) { p.dir = nd; p.diagT = 0.1; } else { p.diagT = (p.diagT || 0) - dt; if (p.diagT <= 0) p.dir = nd; }
    } else p.f = 0;
    p.sta = G.clamp(p.sta + (run ? -22 : 14) * dt, 0, 100);
    noiseT -= dt;
    p.noise = run ? 1 : noiseT > 0 ? 0.7 : (mx || my) ? 0.18 : 0;

    // 등불
    if (I.hit('KeyF')) { p.lan.on = !p.lan.on; G.audio.play('ui'); }
    // 창 꺼내기 / 넣기
    if (I.hit('KeyQ')) { if ((p.inv.spear || 0) > 0) { p.spearOut = !p.spearOut; G.audio.play('build'); buildHot(); game.journal(p.spearOut ? '창을 꺼내 들었다. (클릭 · Space: 찌르기 · Q: 넣기)' : '창을 등에 멨다.', true); } else game.journal('창이 없다. 작업대에서 만들 수 있다.'); }
    if (p.spearOut && !(p.inv.spear > 0)) p.spearOut = false;
    game.stabT = Math.max(0, (game.stabT || 0) - dt); game.stabCD = Math.max(0, (game.stabCD || 0) - dt);
    if (I.hit('KeyR')) { if ((p.inv.oil || 0) > 0 && p.lan.fuel < 95) { p.inv.oil--; p.lan.fuel = Math.min(100, p.lan.fuel + 60); game.journal('등불에 기름을 채웠다.'); } else game.journal('기름이 없다. 폐허의 기름통에서 퍼 와야 한다.'); }
    if (p.lan.on && p.lan.fuel > 0) p.lan.fuel = Math.max(0, p.lan.fuel - dt * (game.research.lantern ? 0.16 : 0.26));
    if (p.lan.on && p.lan.fuel <= 0 && !p._noFuelSaid) { p._noFuelSaid = true; game.journal('등불 기름이 떨어졌다! (R: 기름 넣기)'); } if (p.lan.fuel > 0) p._noFuelSaid = false;
    // 먹기
    if (I.hit('KeyQ')) {
      if ((p.inv.meal || 0) > 0) { p.inv.meal--; p.food = Math.min(100, p.food + 45); G.audio.play('eat'); }
      else if ((p.inv.berry || 0) > 0) { p.inv.berry--; p.food = Math.min(100, p.food + 14); G.audio.play('eat'); }
      else game.journal('먹을 것이 없다. 산딸기 덤불을 찾아라.');
    }
    // 고르기 1~9
    for (let k = 1; k <= 9; k++) if (I.hit('Digit' + k)) { const id = hotItems()[k - 1]; if (id) selectItem(id); }
    if (I.hit('Tab') || I.hit('KeyI')) openInventory();
    // 섬광탄
    if (I.hit('KeyG')) {
      if ((p.inv.flare || 0) > 0) { p.inv.flare--; const d = [[0, 1], [0, -1], [-1, 0], [1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]][p.dir], dl = Math.hypot(d[0], d[1]); d[0] /= dl; d[1] /= dl; game.flares.push({ x: p.x + d[0] * 50, y: p.y + d[1] * 50, t: 25 }); G.audio.play('flare'); noiseT = 0.5; buildHot(); }
      else game.journal('섬광탄이 없다.');
    }
    // 놓기 / 찌르기
    if (I.hit('Space')) {
      const id = HOT[game.sel];
      if (p.spearOut) stab(mouseActive());
      else if ((p.inv[id] || 0) > 0) placeItem(id, placeTarget(p, mouseActive()));
      else if ((p.inv.spear || 0) > 0) stab();
    }
    // 왼쪽 클릭: 가리킨 칸에 놓기
    if (mouse.click) { mouse.click = false; if (p.spearOut && !p.hidden && !game.panel) stab(true); else if (holding() && !p.hidden && !game.panel) placeItem(HOT[game.sel], placeTarget(p, true)); }
    // 캐기 · 사용 (E, 누르고 있으면 계속)
    hitT -= dt;
    const tg = target(p);
    showPrompt(tg);
    if (tg && (I.hit('KeyE') || (I.down('KeyE') && hitT <= 0 && tg.d.hp))) { hitT = 0.42; if (tg.aim) faceTo(p, tg); use(tg); }
    // 회수: 오른쪽 클릭 (가리킨 설치물) 또는 X (앞의 설치물)
    if (mouse.rclick) { mouse.rclick = false; const f = placeTarget(p, true), d = W.def(f.x, f.y); if (d && d.built && !f.far) reclaim(f.x, f.y, d); }
    if (I.hit('KeyX') && tg && tg.d.built) reclaim(tg.x, tg.y, tg.d);
    // 흔적 줍기
    for (let i = game.traces.length - 1; i >= 0; i--) { const tr = game.traces[i]; if (Math.hypot(tr.x - p.x, tr.y - p.y) < 12) { game.traces.splice(i, 1); add('trace', 1); game.journal('그것의 흔적을 주웠다. 연구대에서 약점을 연구할 수 있다.'); G.audio.play('pick'); buildHot(); } }
  }
  // 찌를 방향: 마우스 쪽 (마우스를 쓰고 있으면) 또는 바라보는 쪽
  function aimDir(p, useMouse) {
    if (useMouse && game.cam) { const dx = (mouse.cx + game.cam.x) / G.K - p.x, dy = (mouse.cy + game.cam.y) / G.K - (p.y - 10), L = Math.hypot(dx, dy) || 1; return { x: dx / L, y: dy / L }; }
    const d = [[0, 1], [0, -1], [-1, 0], [1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]][p.dir], L = Math.hypot(d[0], d[1]); return { x: d[0] / L, y: d[1] / L };
  }
  function stab(useMouse) {
    const p = game.p, m = game.monster; if (game.stabCD > 0) return; noiseT = 0.4;
    const a = aimDir(p, useMouse); game.stabDir = a; game.stabT = 0.22; game.stabCD = 0.45;
    // 바라보는 방향의 부채꼴 안, 창 길이만큼 (2칸 남짓)
    const mx = m.x - p.x, my = (m.y - 20) - (p.y - 10), md = Math.hypot(mx, my), inFront = md > 0 && (mx * a.x + my * a.y) / md > 0.35;
    if (m.alive && md < 34 && (inFront || md < 14) && m.stun <= 0) {
      m.stun = 2; m.mem.hits++; game.ach('stab'); game.dropTrace(m.x, m.y, 1); G.audio.play('growl'); game.journal('창으로 찔렀다! 그것이 비틀거린다.');
      if (Math.random() < 0.25) { p.inv.spear--; game.journal('창이 부러졌다.'); }
    } else G.audio.play('swish');
  }
  // ---------------- 마우스로 놓기 ----------------
  const PLACE_R = 3.2; // 놓을 수 있는 거리 (칸)
  const mouse = game.mouse = { cx: 0, cy: 0, on: false, moved: -1e9, click: false };
  function canvasXY(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * G.VW / r.width, y: (e.clientY - r.top) * G.VH / r.height }; }
  canvas.addEventListener('mousemove', (e) => { const q = canvasXY(e); mouse.cx = q.x; mouse.cy = q.y; mouse.on = true; mouse.moved = performance.now(); });
  canvas.addEventListener('mouseleave', () => { mouse.on = false; });
  canvas.addEventListener('mousedown', (e) => { if (e.button === 2) { const q = canvasXY(e); mouse.cx = q.x; mouse.cy = q.y; mouse.on = true; mouse.moved = performance.now(); mouse.rclick = true; return; } if (e.button !== 0) return; const q = canvasXY(e); mouse.cx = q.x; mouse.cy = q.y; mouse.on = true; mouse.moved = performance.now(); mouse.click = true; });
  const holding = () => game.state === 'play' && game.p && !game.p.spearOut && (game.p.inv[HOT[game.sel]] || 0) > 0 && W.BUILD_ID[HOT[game.sel]] != null;
  const mouseActive = () => mouse.on && performance.now() - mouse.moved < 4000; // 최근에 움직인 마우스만 (키보드로만 할 때는 앞 칸)
  // 마우스가 가리키는 칸 (가까울 때만) — 아니면 내 앞 칸
  function placeTarget(p, useMouse) {
    if (useMouse && game.cam) {
      const x = Math.floor((mouse.cx + game.cam.x) / G.RS), y = Math.floor((mouse.cy + game.cam.y) / G.RS);
      const far = Math.hypot((x + 0.5) * TS - p.x, (y + 0.5) * TS - (p.y - 4)) > PLACE_R * TS;
      return { x, y, far };
    }
    return front(p);
  }
  // 놓으면 내 몸이 그 안에 끼게 되나 (잠깐 놓아 보고 몸 귀퉁이를 검사)
  function blocksMe(f, t) {
    if (!W.O[t] || !W.O[t].solid) return false;
    const i = W.idx(f.x, f.y), old = W.ot(f.x, f.y); W.so(i, t);
    const p = game.p, stuck = !freeAt(p.x, p.y) || !freeAt(p.x + 1.5, p.y) || !freeAt(p.x - 1.5, p.y) || !freeAt(p.x, p.y + 1.5) || !freeAt(p.x, p.y - 1.5); // 1~2픽셀 여유
    W.so(i, old); return stuck;
  }
  function placeOK(f) { return !f.far && W.inside(f.x, f.y) && !W.ot(f.x, f.y) && W.ground_(f.x, f.y) !== W.GR.water && !blocksMe(f, W.BUILD_ID[HOT[game.sel]]); }
  function placeItem(id, f) {
    const p = game.p, t = W.BUILD_ID[id]; f = f || front(p);
    if (f.far) { game.journal('!너무 멀다. 더 가까이 가서 놓자.'); return; }
    if (!W.inside(f.x, f.y) || W.ot(f.x, f.y) || W.ground_(f.x, f.y) === W.GR.water) { game.journal('여기에는 놓을 수 없다 (빈 땅이어야 함).'); return; }
    if (blocksMe(f, t)) { game.journal('내 몸과 겹치는 자리에는 놓을 수 없다.'); return; }
    W.place(f.x, f.y, t);
    const st = p.stash && p.stash[id]; if (st) { while (st.length > p.inv[id]) st.shift(); if (st.length) Object.assign(W.data.get(W.idx(f.x, f.y)) || {}, st.pop()); } // 회수했던 것이면 남은 연료 · 내구도 그대로
    p.inv[id]--; noiseT = 0.6; G.audio.play('build');
    if (id === 'campfire') game.ach('fire'); if (id === 'wall') G.ach.count('wall', 1, 10, 'wall10');
    if (id === 'bed') { p.bed = { x: f.x, y: f.y }; game.journal('이제 쓰러지면 이 침대에서 깨어난다.'); }
    buildHot();
  }
  function use(tg) {
    const p = game.p, d = tg.d, i = W.idx(tg.x, tg.y), dt = W.data.get(i) || {};
    // 숨기: 사물함은 언제나, 덤불은 밤에 (낮에는 풀 · 열매를 땀)
    if (d.hide && (d.id === 'locker' || isNight())) { if (!I.hit('KeyE')) return; hide(tg); return; }
    if (d.hp) { // 캐기
      if (d.pick && !(p.inv.pick > 0)) { if (I.hit('KeyE')) game.journal('!맨손으로는 광맥을 캘 수 없다. 곡괭이를 만들자 (나무 2 · 돌 3 · 풀 1).'); return; }
      dt.hits = (dt.hits || 0) + 1; W.data.set(i, dt); noiseT = 0.5;
      if (d.id !== 'tree') game.hitFx = { i, t: 0.25 }; // 나무는 칠 때 흔들리지 않음
      if (d.id === 'tree') chips(tg.x, tg.y, ['#6e4e30', '#8a6a44', '#3d7030'], 4);
      else if (d.id === 'rock') chips(tg.x, tg.y, ['#8a8478', '#6a655c', '#b0aa9c'], 5);
      else if (d.pick) chips(tg.x, tg.y, { coal: ['#1a1a1e', '#3a3a40'], iron: ['#a8582c', '#5a4a40'], copper: ['#c87a3a', '#4aa888'], sulfur: ['#e0d040', '#a89a1e'], silver: ['#e8eef4', '#8a9098'], gold: ['#ffd850', '#a8781a'], minewall: ['#5a5650', '#3a3632'] }[d.id].concat(['#5a5650']), 5);
      G.audio.play(d.id === 'tree' || d.id === 'crate' || d.id === 'powder' ? 'chop' : d.id === 'scrap' || d.id === 'cart' ? 'rummage' : 'pick');
      game.shake = 0.6;
      if (dt.hits >= d.hp || d.id === 'berry') {
        if (d.id === 'berry' && dt.empty) { game.journal('아직 열매가 다시 열리지 않았다.'); return; }
        for (const k in d.drop) add(k, d.drop[k]);
        if (d.loot && Math.random() < 0.5) { const k = G.pick(Math.random, ['oil', 'scrap', 'berry', 'fiber']); add(k, 1); }
        if (d.loot && (dt.drop || Math.random() < 0.3)) { add('smoke', 1); popup('붉은 연막탄 +1', '#e07060'); }
        if (d.id === 'minewall' && Math.random() < 0.15) { add('scrap', 1); popup('녹슨 쇳조각 — 고철 +1', '#c8b890'); } // 갱도 벽에 박힌 옛 공구 · 레일 조각
        // 상자에는 아직 못 찾은 기록이 있으면 반드시 들어 있음. 이 장의 기록을 다 모았으면 알려 줌
        if (d.loot && dt.drop) { add('oil', 3); add('scrap', 4); add('berry', 5); add('fiber', 3); add('powder', 2); add('copper', 1); if (game.story.drop) game.story.drop.open = true; game.journal('관리청 보급 상자. 기름 3 · 고철 4 · 열매 5 · 섬유 3 · 화약 2 · 구리 1. 안쪽에 인쇄된 글씨: 「봉쇄선 안 인원에게 — 불을 유지할 것.」', true); }
        const vil = W.inVillage(tg.x, tg.y) && W.village; // 무월리 안: 내가 넣은 쪽지만 (집마다 정해진 것), 그 밖엔 없음
        if (d.loot && vil) { const hk = vil.houses.findIndex((h) => tg.x >= h.x0 && tg.x < h.x0 + h.w && tg.y >= h.y0 && tg.y < h.y0 + h.h), ni = G.story.notes.findIndex((n) => n.vil === hk); if (ni < 0 || !tryNote(1, ni)) popup('빈 상자', '#b8a27a'); }
        else if (d.loot) { if (!tryNote(1)) popup(game.story.ended ? '빈 상자' : '이 장의 기록은 다 찾았다 — 「그것」을 가둬라', '#b8a27a'); }
        else if (d.id === 'scrap' && !vil) tryNote(0.12);
        game.journal(`+ ${Object.keys(d.drop).map((k) => NAMES[k] + ' ' + d.drop[k]).join(', ')}`);
        if (d.id === 'gold') game.ach('gold');
        if (d.id === 'berry') { W.data.set(i, { empty: true, day: game.day }); }
        else {
          if (d.id === 'tree') fallTree(tg.x, tg.y); else if (d.id === 'rock') breakRock(tg.x, tg.y);
          W.data.delete(i); W.so(i, d.after || 0);
          if (d.id === 'tree') W.data.set(i, { cut: game.day }); // 며칠 뒤 새싹이 남
          game.hitFx = null;
        }
        buildHot();
      }
      return;
    }
    switch (d.id) {
      case 'door': dt.open = !dt.open; G.audio.play('build'); break;
      case 'campfire': if ((p.inv.coal || 0) > 0 && dt.fuel < 480) { p.inv.coal--; dt.fuel = Math.min(600, dt.fuel + 240); game.journal('모닥불에 석탄을 넣었다. 오래 탈 것이다.'); break; }
        if ((p.inv.wood || 0) > 0 && dt.fuel < 560) { p.inv.wood--; dt.fuel = Math.min(600, dt.fuel + 120); game.journal('모닥불에 나무를 넣었다.'); } else game.journal(`모닥불 연료 ${Math.round(dt.fuel / 6)}% · 나무를 들고 E`); break;
      case 'lamp': case 'uvlamp': if ((p.inv.oil || 0) > 0 && dt.fuel < 900) { p.inv.oil--; dt.fuel = Math.min(1000, dt.fuel + 250); game.journal('램프에 기름을 넣었다.'); } else game.journal(`램프 기름 ${Math.round(dt.fuel / 10)}% · 기름을 들고 E`); break;
      case 'torch': if (dt.fuel <= 0 && (p.inv.wood || 0) > 0) { p.inv.wood--; dt.fuel = 360; game.journal('횃불을 다시 붙였다.'); } else game.journal(`횃불 ${Math.round(dt.fuel / 3.6)}%`); break;
      case 'trap': if (dt.shut) { if ((p.inv.scrap || 0) > 0) { p.inv.scrap--; dt.shut = false; game.journal('덫을 다시 설치했다 (고철 1).'); } else game.journal('덫을 다시 놓으려면 고철 1이 필요하다.'); } else { W.remove(tg.x, tg.y); add('trap', 1); game.journal('덫을 거뒀다.'); } break;
      case 'lure': if (isNight()) { dt.on = 12; game.lure = { x: (tg.x + 0.5) * TS, y: (tg.y + 0.5) * TS, t: 12 }; game.journal('미끼를 울렸다.'); } else { W.remove(tg.x, tg.y); add('lure', 1); } break;
      case 'sign': showStory({ ch: '무월리', lines: G.story.village.sign }); game.ach('village'); break;
      case 'minesign': showStory({ ch: '무월 광업소', lines: G.story.village.mine }); break;
      case 'portal': goMine(true); break;
      case 'shaft': goMine(false); break;
      case 'board': showStory({ ch: '마을 게시판', lines: G.story.village.board }); break;
      case 'well': showStory({ ch: '마른 우물', lines: G.story.village.well }); break;
      case 'truck': case 'block': {
        const S = game.story;
        if (!S.radio) { S.radio = true; showStory({ ch: '관리청 트럭', lines: G.story.village.truck1 }, () => G.evidence.show('squad', '햇빛 가리개에 꽂혀 있던 사진. 여섯 명. 맨 끝 한 명만 얼굴이 남아 있다.', () => { game.journal('휴대용 무전기를 얻었다. 새벽마다 뭔가 잡힐지도 모른다.', true); tryNote(1); })); }
        else game.journal(G.story.village.truck2[0]);
        break;
      }
      case 'bench': openCraft(); break;
      case 'lab': openLab(); break;
      case 'chest': openChest(); break;
      case 'bed': p.bed = { x: tg.x, y: tg.y }; saveGame(); popup('저장됨'); game.journal('침대에서 쉬었다. 쓰러지면 여기서 깨어난다.', true); break;
      case 'cage': W.remove(tg.x, tg.y); add('cage', 1); break;
      default: if (d.built) { W.remove(tg.x, tg.y); add(d.id, 1); game.journal(`${d.name}${(() => { const c = d.name.charCodeAt(d.name.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '을' : '를'; })()} 거뒀다.`); }
    }
    buildHot();
  }
  // 그것은 갱구로 따라 드나듦: 나와 다른 쪽(밖 · 갱도 안)에 있으면 잠시 뒤 갱구를 지나 내 쪽에 나타남
  function followPortal(dt) {
    const m = game.monster, p = game.p;
    if (!m.alive || m.mode === 'caged' || m.mode === 'emerge' || !W.mine) { game.portalT = null; return; }
    const mIn = W.inMine(0, Math.floor(m.y / TS)), pIn = !!game.inMine;
    if (mIn === pIn) { game.portalT = null; return; }
    if (game.portalT == null) game.portalT = m.mode === 'chase' ? 3 + Math.random() * 2 : 7 + Math.random() * 5;
    game.portalT -= dt; if (game.portalT > 0) return;
    game.portalT = null;
    const C = pIn ? { x: W.cave.x, y: W.cave.y + 3 } : { x: W.mine.entrance.x, y: W.mine.entrance.y + 2 };
    m.x = (C.x + 0.5) * TS; m.y = (C.y + 0.5) * TS; m.mode = 'stalk'; m.path = []; m.target = null;
    G.audio.play('growl', Math.hypot(m.x - p.x, m.y - p.y), G.clamp((m.x - p.x) / 200, -1, 1));
    const S = game.story; if (pIn && !S.portalIn) { S.portalIn = true; game.journal('!갱구 쪽에서 무언가 따라 들어왔다. 갱도도 안전하지 않다.', true); }
    if (!pIn && !S.portalOut) { S.portalOut = true; game.journal('!갱구에서 무언가 기어 나왔다. 갱도로 숨어도 따라온다.', true); }
  }
  // 갱구 ↔ 땅속 갱도 (끝없는 굴)
  function goMine(inside) {
    const p = game.p; if (game._moving) return; game._moving = true; fadeOut(); G.audio.play('step', 0, 0);
    setTimeout(() => {
      const C = inside ? W.cave : W.mine.entrance;
      p.x = (C.x + 0.5) * TS; p.y = (C.y + (inside ? 2.6 : 1.9)) * TS; p.dir = 0; p.f = 0; unstick(p);
      game._moving = false; fadeIn();
      if (inside && !game.story.caveIn) { game.story.caveIn = true; game.journal('갱도 안. 굴이 끝없이 갈라져 뻗어 있다. 곡괭이로 광맥도, 맨 암벽도 캘 수 있다. 깊이 들어갈수록 은 · 금.', true); }
      if (inside) banner('무월 광업소', '— 갱도 안', true);
    }, 600);
  }
  function faceTo(p, tg) { const dx = (tg.x + 0.5) * TS - p.x, dy = (tg.y + 0.5) * TS - (p.y - 4); p.dir = Math.abs(dx) > Math.abs(dy) * 2 ? (dx < 0 ? 2 : 3) : Math.abs(dy) > Math.abs(dx) * 2 ? (dy < 0 ? 1 : 0) : dy > 0 ? (dx > 0 ? 4 : 5) : (dx > 0 ? 6 : 7); }
  // 설치한 것 다시 거두기 (들어간 연료는 사라짐 · 상자 속 물건은 그대로 보관됨)
  function reclaim(x, y, d) {
    const p = game.p;
    const dt = W.data.get(W.idx(x, y));
    if (d.id === 'cage' && (game.monster.mode === 'caged' || (dt && dt.used))) { popup('그것이 들어갔던 빛 감옥은 거둘 수 없다', '#c86060'); game.journal('!그것이 들어갔던 빛 감옥은 거둘 수 없다. 그을린 빛살이 바닥에 박혀 있다.'); return; }
    if (dt && (d.fuel || d.bhp)) { const keep = {}; if (d.fuel) keep.fuel = dt.fuel || 0; if (d.bhp && dt.hp != null) keep.hp = dt.hp; ((p.stash = p.stash || {})[d.id] = p.stash[d.id] || []).push(keep); } // 게이지는 회수해도 그대로
    W.remove(x, y); add(d.id, 1); G.audio.play('build'); game.puff((x + 0.5) * TS, (y + 0.5) * TS);
    if (d.id === 'bed' && p.bed && p.bed.x === x && p.bed.y === y) p.bed = { x: W.home.x - 2, y: W.home.y - 2 };
    popup(`${d.name} 회수`, '#e8d8a0'); buildHot();
  }
  function hide(tg) {
    const p = game.p, key = tg.x + ',' + tg.y, m = game.monster;
    p.hideFrom = { x: p.x, y: p.y }; // 나올 때 돌아올 자리
    p.hidden = true; p.hideKey = key; p.hideKind = tg.d.id; p.x = (tg.x + 0.5) * TS; p.y = (tg.y + 1) * TS - 1;
    G.audio.play(tg.d.id === 'locker' ? 'locker' : 'rustle');
    m.mem.hides[key] = (m.mem.hides[key] || 0) + 1;
    game.journal(m.mem.hides[key] >= 3 ? '숨었다… 그런데 여기, 전에도 숨었던 곳이다.' : '숨었다. 숨소리를 죽인다. (움직이면 나옴)');
  }
  function showPrompt(tg) {
    const el = $('prompt'), p = game.p;
    if (!tg) { el.classList.add('hidden'); return; }
    const d = tg.d, dt = W.data.get(W.idx(tg.x, tg.y)) || {};
    if (!d.hp && !d.hide && !d.built && !d.inspect) { el.classList.add('hidden'); return; } // 무너진 벽 · 그루터기처럼 할 일이 없는 것
    let t = d.hp ? `E ${d.tool || '캐기'} — ${d.name}` : `E ${d.name}`;
    if (d.hide) t += isNight() || d.id === 'locker' ? ' · E 숨기' : ' · (밤에 E: 숨기)';
    if (d.id === 'campfire' || d.id === 'lamp' || d.id === 'uvlamp' || d.id === 'torch') t = `E ${d.name} 연료 넣기 (${Math.round(dt.fuel / (W.O[W.ot(tg.x, tg.y)].maxFuel || 360) * 100)}%)`;
    if (d.inspect) t = `E 살펴보기 — ${d.name}`;
    if (d.id === 'portal') t = 'E 갱도로 들어간다 — 무월 광업소'; if (d.id === 'shaft') t = 'E 밖으로 나간다';
    if (d.id === 'bench') t = 'E 작업대 (만들기)'; if (d.id === 'lab') t = 'E 연구대'; if (d.id === 'bed') t = 'E 침대 (저장 · 다시 깨어날 곳)'; if (d.id === 'chest') t = 'E 상자 열기';
    if (d.id === 'trap') t = dt.shut ? 'E 덫 다시 설치 (고철 1)' : 'E 덫 거두기'; if (d.id === 'door') t = `E 문 ${dt.open ? '닫기' : '열기'}`;
    if (d.built) t += ' · 우클릭/X 회수';
    el.innerHTML = t.replace(/(^|· |\()E /g, '$1<kbd>E</kbd> '); el.classList.remove('hidden');
  }

  // ---------------- 패널: 만들기 · 연구 · 상자 · 일지 ----------------
  const iconURL = {}; const ico = (k) => iconURL[k] || (iconURL[k] = G.spr.icon[k] ? G.spr.icon[k].toDataURL() : '');
  function panel(html, onclick) { const el = $('panel'); el.innerHTML = '<button class="close">닫기 (Esc)</button>' + html; el.classList.remove('hidden'); game.panel = true; $('backdrop').classList.remove('hidden'); document.body.classList.add('modal'); el.querySelector('.close').onclick = closePanel; if (onclick) el.onclick = onclick; }
  function closePanel() { game._invOpen = false; $('panel').classList.add('hidden'); game.panel = false; $('backdrop').classList.add('hidden'); document.body.classList.remove('modal'); $('panel').onclick = null; if (game.fac && G.facility.panelClosed) G.facility.panelClosed(); }
  function costHTML(need) { return Object.keys(need).map((k) => `<span class="${(game.p.inv[k] || 0) >= need[k] ? '' : 'no'}">${NAMES[k]} ${need[k]}</span>`).join(' · '); }
  // ---------------- 가방 (인벤토리) ----------------
  const DESC = { smoke: '관리청 구조 신호용. 피우면 붉은 연기가 높이 오른다. …아무 때나 피울 물건이 아니다. 부를 사람이 생겼을 때 쓴다.', wood: '벽 · 모닥불 · 횃불의 재료. 모닥불에 넣으면 연료가 된다.', stone: '창 · 모닥불 · 덫의 재료.', scrap: '덫 · 램프 · 섬광탄의 재료. 폐허에서 뒤져 얻는다.', oil: '등불과 램프의 연료 (R: 등불에 채우기).', fiber: '끈 · 횃불 · 침대의 재료. 덤불에서 뜯는다.', berry: '먹으면 배고픔이 조금 찬다 (H).', trace: '그것이 남긴 흔적. 연구대에서 연구에 쓴다.', meal: '구운 열매. 배고픔이 많이 찬다 (H).', flare: 'G: 던지면 잠시 밝게 타올라 그것을 쫓아낸다.' };
  Object.assign(DESC, {
    coal: '무월 광업소에서 캔다. 모닥불에 넣으면 나무보다 오래 탄다 · 화약의 재료.', iron: '덫 · 연구대 · 램프 · 빛 감옥의 뼈대.', copper: '섬광탄 껍데기 · 연구대 · 자외선 등의 전선.',
    sulfur: '노랗고 냄새가 지독한 돌. 석탄과 섞으면 화약이 된다.', silver: '광산 깊은 곳에서만 나온다. 자외선 등의 반사판.', gold: '가장 깊은 막장에서만. 빛 감옥의 회로.',
    powder: '섬광탄의 재료. 광산의 화약 상자에서 얻거나 작업대에서 석탄 + 유황으로 만든다.', pick: '광맥을 캐는 도구. 갖고만 있으면 된다.'
  });
  for (const c of CRAFT) if (!DESC[c.id]) DESC[c.id] = c.desc;
  const INV_GROUPS = [['재료', ['wood', 'stone', 'scrap', 'oil', 'fiber', 'trace']], ['광물', ['coal', 'iron', 'copper', 'sulfur', 'silver', 'gold', 'powder']], ['먹을 것 · 도구', ['berry', 'meal', 'flare', 'smoke', 'spear', 'pick']], ['놓을 것', HOT]];
  function openInventory() {
    const p = game.p; if (!p) return; let total = 0;
    let h = `<h2>가방</h2><div class="sub">클릭: 손에 들기 · 먹기 &nbsp;|&nbsp; 숫자키 1~9: 아래 칸에서 바로 고르기</div><div class="inv">`;
    for (const [title, ids] of INV_GROUPS) {
      h += `<div class="inv-h">${title}</div><div class="inv-grid">`;
      for (const id of ids) { const n = p.inv[id] || 0; if (n > 0) total++; h += `<div class="slot inv-slot${n ? '' : ' empty'}${(id === 'spear' && p.spearOut) || (!p.spearOut && HOT[game.sel] === id && n) ? ' on' : ''}" data-id="${id}" data-tip="${NAMES[id]}">${n ? `<img src="${ico(id)}"><span class="n">${n}</span>` : ''}</div>`; }
      h += `</div>`;
    }
    h += `</div><div class="inv-tip" id="inv-tip">${total ? '물건 위에 마우스를 올리면 설명이 나온다.' : '가방이 비어 있다.'}</div>`;
    if (game.fac && G.facility.invHTML) h += G.facility.invHTML();
    panel(h, (e) => {
      const s = e.target.closest('.inv-slot'); if (!s) return; const id = s.dataset.id; if (!(p.inv[id] > 0)) return;
      if (id === 'smoke') { if (game.fac && G.facility.useSmoke && G.facility.useSmoke()) { closePanel(); return; } popup('아직 피울 때가 아니다 — 붉은 연기는 부를 사람이 있을 때 쓴다', '#c8a890'); return; }
      if (game.fac) { popup('여기서는 쓸 수 없다. 잘 간직해 두자.', '#c8a890'); return; }
      if (id === 'berry' || id === 'meal') { p.inv[id]--; p.food = Math.min(100, p.food + (id === 'meal' ? 45 : 14)); G.audio.play('eat'); hudT = 0; hud(); openInventory(); return; }
      if (id === 'spear' || (W.BUILD_ID[id] != null && HOT.includes(id))) { if (!(id === 'spear' && p.spearOut)) selectItem(id); closePanel(); }
    });
    game._invOpen = true;
    $('panel').querySelectorAll('.inv-slot').forEach((s) => s.addEventListener('mouseenter', () => { const id = s.dataset.id, n = p.inv[id] || 0; $('inv-tip').innerHTML = `<b>${NAMES[id]}</b> ${n ? '× ' + n : '(없음)'} — ${DESC[id] || ''}`; }));
  }
  function openCraft() {
    const bench = !!near('bench', 2), fire = !!near('campfire', 2);
    let h = `<h2>만들기</h2><div class="sub">${bench ? '작업대 옆이라 고급 물건도 만들 수 있다.' : '작업대 옆에서는 덫 · 미끼 · 연구대도 만들 수 있다.'}</div>`;
    CRAFT.forEach((c, i) => {
      const locked = c.lab && !game.research[c.lab];
      const owned = c.tool && (game.p.inv[c.id] || 0) > 0;
      const ok = has(c.need) && (!c.bench || bench) && (!c.fire || fire) && !locked && !owned;
      const why = owned ? '이미 있음' : locked ? '연구 필요' : c.bench && !bench ? '작업대 필요' : c.fire && !fire ? '모닥불 옆에서' : '';
      h += `<div class="row"><img src="${ico(c.out || c.id)}"><div class="nm">${c.name} <span class="cost">(${game.p.inv[c.out || c.id] || 0}개)</span><br><span class="cost">${c.desc}</span></div><div class="cost">${costHTML(c.need)}${why ? '<br>' + why : ''}</div><button data-c="${i}" ${ok ? '' : 'disabled'}>만들기</button></div>`;
    });
    panel(h, (e) => { const b = e.target.closest('button[data-c]'); if (!b) return; const c = CRAFT[+b.dataset.c]; if (!has(c.need)) return; take(c.need); add(c.out || c.id, c.n || 1); G.audio.play('build'); if (c.place) { const k = HOT.indexOf(c.id); if (k >= 0 && k < 9) game.sel = k; } buildHot(); openCraft(); });
  }
  function openLab() {
    let h = `<h2>연구대</h2><div class="sub">그것의 흔적 ${game.p.inv.trace || 0}개 — 덫에 걸리거나, 찔리거나, 자외선에 탈 때 떨어뜨린다.</div>`;
    RESEARCH.forEach((r, i) => { const done = game.research[r.id]; h += `<div class="row"><div class="nm">${r.name}<br><span class="cost">${r.desc}</span></div><div class="cost">흔적 ${r.cost}</div><button data-r="${i}" ${done || (game.p.inv.trace || 0) < r.cost ? 'disabled' : ''}>${done ? '완료' : '연구'}</button></div>`; });
    const m = game.monster;
    h += `<h2 style="margin-top:14px">그것에 대해 아는 것 (가둔 횟수 ${game.story.cageN || 0})</h2><div class="sub">빛을 견디는 정도 ${Math.round(m.stats.tol * 100)}% · 덫에 걸린 횟수 ${m.mem.traps} · 미끼에 속은 횟수 ${m.mem.lures} · 부순 벽 ${m.mem.breaks} · 나를 잡은 횟수 ${m.mem.catches}</div>`;
    panel(h, (e) => { const b = e.target.closest('button[data-r]'); if (!b) return; const r = RESEARCH[+b.dataset.r]; if ((game.p.inv.trace || 0) < r.cost) return; game.p.inv.trace -= r.cost; game.research[r.id] = true; game.journal(`연구 완료: ${r.name} — ${r.desc}`); G.audio.play('build'); buildHot(); openLab(); });
  }
  function openChest() {
    const p = game.p, C = game.chest;
    let h = '<h2>상자</h2><div class="sub">여기 넣은 물건은 쓰러져도 잃어버리지 않는다.</div>';
    const keys = [...new Set(Object.keys(p.inv).concat(Object.keys(C)))].filter((k) => (p.inv[k] || 0) + (C[k] || 0) > 0);
    for (const k of keys) h += `<div class="row"><img src="${ico(k)}"><div class="nm">${NAMES[k] || k}</div><div class="cost">가방 ${p.inv[k] || 0} · 상자 ${C[k] || 0}</div><button data-in="${k}" ${(p.inv[k] || 0) ? '' : 'disabled'}>넣기 ▶</button><button data-out="${k}" ${(C[k] || 0) ? '' : 'disabled'}>◀ 꺼내기</button></div>`;
    panel(h, (e) => { const b = e.target.closest('button'); if (!b) return; const ki = b.dataset.in, ko = b.dataset.out; if (ki) { const n = p.inv[ki]; p.inv[ki] = 0; C[ki] = (C[ki] || 0) + n; } if (ko) { const n = C[ko]; C[ko] = 0; p.inv[ko] = (p.inv[ko] || 0) + n; } buildHot(); openChest(); });
  }
  // ---------------- 지도 (M): 가 본 곳만 보임 ----------------
  const SB = 4; // 가 본 곳 기록 단위 = 4×4칸
  function markSeen(p) {
    const tx = Math.floor(p.x / TS), ty = Math.floor(p.y / TS), R = 13;
    for (let by = Math.floor((ty - R) / SB); by <= Math.floor((ty + R) / SB); by++) for (let bx = Math.floor((tx - R) / SB); bx <= Math.floor((tx + R) / SB); bx++) {
      if (Math.hypot((bx + 0.5) * SB - tx, (by + 0.5) * SB - ty) < R) game.seen.add(by * 20000 + bx);
    }
  }
  const MAPG = ['#2f4a26', '#4a3b2a', '#5a5860', '#142a40', '#6a6048', '#9a8458', '#c8d0d8', '#6f8ea6'];
  let mapCache = new Map();
  function mapCell(cx, cy) {
    const k = cy * 4096 + cx; let c = mapCache.get(k); if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), im = x.createImageData(32, 32), d = im.data;
    for (let ly = 0; ly < 32; ly++) for (let lx = 0; lx < 32; lx++) {
      const tx = cx * 32 + lx, ty = cy * 32 + ly, g = W.ground_(tx, ty), o = W.ot(tx, ty);
      let col = MAPG[g] || '#000';
      if (o === 1) { const b = W.biome(tx, ty); col = b === 2 ? '#1f3a2c' : b === 1 ? '#2f6a2a' : ((tx * 7 + ty * 3) % 5 ? '#1a3018' : '#20381c'); }
      else if (o === 2) col = '#6a6a70'; else if (o === 7) col = '#b8b4be'; else if (o === 3) col = W.biome(tx, ty) === 1 ? '#7a6a40' : '#2f5a30';
      else if (o === 4) col = '#7a2a3a'; else if (o === 11) col = '#4f8a4a'; else if (o >= 33 && o <= 38) col = '#9a9478'; else if (o === 39 || o === 49) col = '#3a3632'; else if (o >= 40 && o <= 45) col = ['#2a2a30', '#a8582c', '#4aa888', '#e0d040', '#c8d0d8', '#e8b830'][o - 40]; else if (o === 48) col = '#5a4a3a'; else if (o >= 20) col = '#e8a040'; else if (o) col = '#8a7a5a';
      const n = parseInt(col.slice(1), 16), j = (ly * 32 + lx) * 4, sh = 0.94 + G.hash(tx, ty, 5) * 0.1;
      d[j] = ((n >> 16) & 255) * sh; d[j + 1] = ((n >> 8) & 255) * sh; d[j + 2] = (n & 255) * sh; d[j + 3] = 255;
    }
    x.putImageData(im, 0, 0); mapCache.set(k, c); return c;
  }
  function openMap() {
    mapCache = new Map(); // 베거나 지은 것이 반영되게 새로 그림
    const p = game.p, ptx = p.x / TS, pty = p.y / TS;
    const dx = Math.round(ptx - W.home.x), dy = Math.round(pty - W.home.y), far = Math.round(Math.hypot(dx, dy));
    const dirTxt = far < 6 ? '오두막 바로 옆' : `오두막에서 ${dy < -far * 0.38 ? '북' : dy > far * 0.38 ? '남' : ''}${dx > far * 0.38 ? '동' : dx < -far * 0.38 ? '서' : ''}쪽으로 ${far}칸`;
    panel(`<h2>지도</h2><div class="sub">가 본 곳만 그려진다 · 휠: 확대/축소 · 끌기: 움직이기 · M 닫기 — 지금 위치: ${dirTxt} (${W.BIOME[game.biome || 0]})</div>
      <canvas id="mapcv" width="580" height="400" style="width:100%;image-rendering:pixelated;background:#000;cursor:grab;display:block"></canvas>
      <div style="margin-top:8px;font-size:12px;color:#a8a2b4"><button id="map-me">내 위치</button> <button id="map-home">오두막</button> <button id="map-in">＋</button> <button id="map-out">－</button>
      &nbsp;<span style="color:#e8e2d0">■</span> 나 &nbsp;<span style="color:#e85a3a">■</span> 오두막 &nbsp;<span style="color:#ffb040">●</span> 불빛 &nbsp;<span style="color:#b8b4be">■</span> 폐허 벽 &nbsp;<span style="color:#9a8458">■</span> 사막 &nbsp;<span style="color:#c8d0d8">■</span> 설원</div>`, (e) => {
      if (e.target.id === 'map-me') { view.x = ptx; view.y = pty; draw(); }
      if (e.target.id === 'map-home') { view.x = W.home.x + 0.5; view.y = W.home.y + 0.5; draw(); }
      if (e.target.id === 'map-in') { view.z = Math.min(8, view.z * 1.5); draw(); }
      if (e.target.id === 'map-out') { view.z = Math.max(0.5, view.z / 1.5); draw(); }
    });
    const cvs = $('mapcv'), mx = cvs.getContext('2d'), view = game.mapView || (game.mapView = { z: 3 }); view.x = ptx; view.y = pty;
    const fog = document.createElement('canvas'), fx = fog.getContext('2d');
    function draw() {
      const Wc = cvs.width, Hc = cvs.height, z = view.z, x0 = view.x - Wc / 2 / z, y0 = view.y - Hc / 2 / z;
      mx.imageSmoothingEnabled = false; mx.fillStyle = '#000'; mx.fillRect(0, 0, Wc, Hc);
      // 가 본 4×4 덩어리
      const bx0 = Math.floor(x0 / SB) - 1, by0 = Math.floor(y0 / SB) - 1, bw = Math.ceil(Wc / z / SB) + 3, bh = Math.ceil(Hc / z / SB) + 3;
      fog.width = bw; fog.height = bh; const im = fx.createImageData(bw, bh);
      let any = false; for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const seen = game.seen.has((by0 + j) * 20000 + bx0 + i); im.data[(j * bw + i) * 4 + 3] = seen ? 0 : 255; if (seen) any = true; }
      fx.putImageData(im, 0, 0);
      if (any) for (let cy = Math.floor(y0 / 32); cy <= Math.floor((y0 + Hc / z) / 32); cy++) for (let cx = Math.floor(x0 / 32); cx <= Math.floor((x0 + Wc / z) / 32); cx++) {
        // 이 덩어리에 가 본 곳이 하나라도 있을 때만 그림 (안 가 본 땅은 만들지도 않음)
        let has = false; for (let by = cy * 8; by < cy * 8 + 8 && !has; by++) for (let bx = cx * 8; bx < cx * 8 + 8; bx++) if (game.seen.has(by * 20000 + bx)) { has = true; break; }
        if (has) mx.drawImage(mapCell(cx, cy), Math.round((cx * 32 - x0) * z), Math.round((cy * 32 - y0) * z), Math.ceil(32 * z), Math.ceil(32 * z));
      }
      // 안개: 부드러운 가장자리
      mx.imageSmoothingEnabled = true; mx.drawImage(fog, (bx0 * SB - x0) * z, (by0 * SB - y0) * z, bw * SB * z, bh * SB * z); mx.imageSmoothingEnabled = false;
      const P = (tx, ty) => [Math.round((tx - x0) * z), Math.round((ty - y0) * z)];
      // 불빛
      for (const L of W.lights()) { const [X, Y] = P(L.x / TS, L.y / TS); mx.fillStyle = L.uv ? '#b48aff' : '#ffb040'; mx.beginPath(); mx.arc(X, Y, Math.max(2, z * 0.8), 0, 7); mx.fill(); }
      // 오두막
      { const [X, Y] = P(W.home.x + 0.5, W.home.y); mx.fillStyle = '#e85a3a'; mx.beginPath(); mx.moveTo(X, Y - 9); mx.lineTo(X + 7, Y - 2); mx.lineTo(X - 7, Y - 2); mx.fill(); mx.fillRect(X - 5, Y - 2, 10, 7); mx.fillStyle = '#2a1a10'; mx.fillRect(X - 1, Y + 1, 3, 4); }
      if (game.story.village && W.village) { const [X, Y] = P(W.village.cx + 0.5, W.village.cy); mx.font = 'bold 12px Galmuri11, sans-serif'; mx.textAlign = 'center'; mx.fillStyle = '#000'; mx.fillText('무월리', X + 1, Y + 1); mx.fillStyle = '#d8c89a'; mx.fillText('무월리', X, Y); mx.textAlign = 'left'; }
      if (game.story.mine && W.mine) { const [X, Y] = P(W.mine.entrance.x + 0.5, W.mine.entrance.y + 2); mx.font = 'bold 12px Galmuri11, sans-serif'; mx.textAlign = 'center'; mx.fillStyle = '#000'; mx.fillText('무월 광업소', X + 1, Y + 1); mx.fillStyle = '#c8b890'; mx.fillText('무월 광업소', X, Y); mx.textAlign = 'left'; }
      { const D = game.story.drop; if (D && !D.open) { const [X, Y] = P(D.x + 0.5, D.y + 0.5); mx.fillStyle = '#ff4a3a'; mx.fillRect(X - 3, Y - 3, 6, 6); mx.fillStyle = '#fff'; mx.fillRect(X - 1, Y - 1, 2, 2); } }
      // 침대 (다른 곳에 두었을 때)
      if (p.bed && Math.hypot(p.bed.x - W.home.x + 2, p.bed.y - W.home.y + 2) > 1) { const [X, Y] = P(p.bed.x + 0.5, p.bed.y + 0.5); mx.fillStyle = '#c84a5a'; mx.fillRect(X - 3, Y - 2, 6, 4); }
      // 나
      { const [X, Y] = P(ptx, pty); const a = [Math.PI / 2, -Math.PI / 2, Math.PI, 0, Math.PI / 4, Math.PI * 3 / 4, -Math.PI / 4, -Math.PI * 3 / 4][p.dir]; mx.save(); mx.translate(X, Y); mx.rotate(a); mx.fillStyle = '#000'; mx.beginPath(); mx.moveTo(8, 0); mx.lineTo(-5, -6); mx.lineTo(-2, 0); mx.lineTo(-5, 6); mx.fill(); mx.fillStyle = '#f4ecd0'; mx.beginPath(); mx.moveTo(6, 0); mx.lineTo(-4, -4); mx.lineTo(-1, 0); mx.lineTo(-4, 4); mx.fill(); mx.restore(); }
      // 축척
      mx.fillStyle = 'rgba(0,0,0,0.6)'; mx.fillRect(8, Hc - 22, 120, 16); const unit = [10, 20, 50, 100, 200].find((u) => u * z >= 30) || 200, len = Math.round(unit * z); mx.fillStyle = '#e8e2d0'; mx.fillRect(12, Hc - 12, Math.min(len, 80), 2); mx.font = '10px Galmuri9'; mx.fillText(unit + '칸', 16 + Math.min(len, 80), Hc - 9);
      mx.fillStyle = '#e8e2d0'; mx.font = '12px Galmuri11'; mx.fillText('N', Wc - 18, 18); mx.fillRect(Wc - 15, 22, 2, 10);
    }
    let drag = null;
    cvs.onmousedown = (e) => { drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; cvs.style.cursor = 'grabbing'; };
    window.onmousemove = (e) => { if (!drag || !game.panel) return; const k = cvs.width / cvs.getBoundingClientRect().width; view.x = drag.vx - (e.clientX - drag.x) * k / view.z; view.y = drag.vy - (e.clientY - drag.y) * k / view.z; draw(); };
    window.onmouseup = () => { drag = null; cvs.style.cursor = 'grab'; };
    cvs.onwheel = (e) => { e.preventDefault(); view.z = G.clamp(view.z * (e.deltaY < 0 ? 1.25 : 0.8), 0.5, 8); draw(); };
    game._drawMap = draw;
    draw();
  }
  function openJournal(tab) {
    const S = game.story, NT = G.story.notes, C = G.story.chapters[game.chapter()];
    let h = `<h2>일지 <span class="cost">${C.title} — ${C.name}</span></h2><div class="tabs"><button data-tab="log" class="${tab !== 'notes' ? 'on' : ''}">겪은 일</button><button data-tab="notes" class="${tab === 'notes' ? 'on' : ''}">기록 조각 ${S.notes.length}/${NT.length}</button></div>`;
    if (tab === 'notes') {
      h += '<div class="sub">폐허의 상자와 고철 더미 속에서 주운 종이들.</div><div class="nlist">';
      NT.forEach((n, k) => { const got = S.notes.includes(k); h += got ? `<div class="row" data-note="${k}"><div class="nm">${n.title}${S.read[k] ? '' : ' <span style="color:#e8c35a">새 기록</span>'}<br><span class="cost">${n.from}</span></div></div>` : S.taken && S.taken[k] ? `<div class="row lock"><div class="nm" style="color:#c46a6a">그것이 가져간 기록<br><span class="cost">폐허의 상자에서 다시 찾을 수 있다</span></div></div>` : `<div class="row lock"><div class="nm">? ? ?<br><span class="cost">${G.story.chapters[n.ch].title}</span></div></div>`; });
      h += '</div>';
    } else {
      h += '<div class="sub">그것이 무엇을 배웠는지, 내가 무엇을 겪었는지.</div>';
      for (const l of game.log.slice().reverse()) h += `<div class="jr ${l.kind || ''}"><em>${l.day}일째</em>${l.text}</div>`;
    }
    panel(h, (e) => { const t = e.target.closest('[data-tab]'); if (t) return openJournal(t.dataset.tab); const r = e.target.closest('[data-note]'); if (r) openNote(+r.dataset.note, true); });
  }
  function openMenu() {
    panel(`<h2>멈춤</h2><div class="sub">${G.story.chapters[game.chapter()].title} ${G.story.chapters[game.chapter()].name} · ${game.day}일째 · ${W.BIOME[game.biome || 0]} · 「그것」을 가둔 횟수 ${game.story.cageN || 0} · 슬롯 ${game.slot || 1} · 플레이 ${fmtTime(game.playT)}</div><div class="menu-col"><button id="m-back">계속하기</button><button id="m-save">저장하기</button><button id="m-help">조작법</button><button id="m-opt">설정</button><button id="m-title">저장하고 처음 화면으로</button></div>`, (e) => {
      if (e.target.id === 'm-back') closePanel();
      if (e.target.id === 'm-save') { if (game.fac) { popup('격리동에서는 층에 들어설 때마다 자동 저장된다', '#b8a27a'); closePanel(); return; } if (game.memory) { popup('기억 속에서는 저장할 수 없다 — 회상이 끝나면 자동 저장', '#b8a27a'); closePanel(); return; } saveGame(); popup('저장됨'); closePanel(); }
      if (e.target.id === 'm-help') openHelp();
      if (e.target.id === 'm-opt') openSettings();
      if (e.target.id === 'm-title') { saveGame(); location.reload(); }
    });
  }

  // ---------------- 아래 칸 (가진 물건) ----------------
  // 손에 쥘 수 있는 것 (가진 것만, 정해진 순서): 놓을 물건들 + 창
  function hotItems() { const p = game.p, L = HOT.filter((id) => (p.inv[id] || 0) > 0); if ((p.inv.spear || 0) > 0) L.push('spear'); return L.slice(0, 9); }
  function selectItem(id) {
    const p = game.p; if (!p || !(p.inv[id] > 0)) return;
    if (id === 'spear') { p.spearOut = !p.spearOut; G.audio.play('build'); }
    else if (W.BUILD_ID[id] != null && HOT.includes(id)) { game.sel = HOT.indexOf(id); p.spearOut = false; G.audio.play('ui'); }
    buildHot();
  }
  game.selectItem = selectItem;
  function buildHot() {
    const el = $('hot'), p = game.p; if (!p) return; el.innerHTML = '';
    const items = hotItems();
    for (let k = 0; k < 9; k++) {
      const id = items[k], d = document.createElement('div');
      if (!id) { d.className = 'slot empty'; d.innerHTML = `<span class="k">${k + 1}</span>`; el.appendChild(d); continue; }
      const on = id === 'spear' ? p.spearOut : (!p.spearOut && HOT[game.sel] === id);
      d.className = 'slot' + (on ? ' on' : '');
      d.innerHTML = `<span class="k">${k + 1}</span><img src="${ico(id)}"><span class="n">${p.inv[id]}</span>`; d.title = NAMES[id] + (id === 'spear' ? ' (Q)' : '');
      d.onclick = () => selectItem(id); el.appendChild(d);
    }
    const bag = document.createElement('div'); bag.className = 'slot bag'; bag.innerHTML = `<img src="${ico('chest')}"><span class="k">Tab</span>`; bag.title = '가방 (Tab)'; bag.onclick = () => openInventory(); el.appendChild(bag);
    if (true) return; // 재료는 가방(Tab)에서 봄
    for (const id of ['wood', 'stone', 'scrap', 'oil', 'fiber', 'berry', 'trace', 'flare', 'spear']) {
      const d = document.createElement('div'); d.className = 'slot res'; d.innerHTML = `<img src="${ico(id)}"><span class="n">${p.inv[id] || 0}</span>`; d.title = NAMES[id]; d.style.opacity = (p.inv[id] || 0) ? 1 : 0.4; if (id === 'spear') { d.title = '창 (Q: 꺼내기 · 넣기)'; if (p.spearOut) d.classList.add('on'); d.style.cursor = 'pointer'; d.onclick = () => { if ((p.inv.spear || 0) > 0) { p.spearOut = !p.spearOut; G.audio.play('build'); buildHot(); } }; } el.appendChild(d);
    }
  }

  // ---------------- 한 프레임 ----------------
  let last = performance.now(), recT = 0, saveT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    G.audio.music(game.state === 'play' ? (isNight() ? 'night' : 'day') : game.state === 'title' ? 'day' : null, dt); // 배경음악
    if (game.state === 'play' && !game.dying) step(dt);
    { let cp = $('compass'); if (!cp) { cp = document.createElement('div'); cp.id = 'compass'; cp.innerHTML = '<b class="n">북</b><b class="w">서</b><i></i><b class="e">동</b><b class="s">남</b>'; document.body.appendChild(cp); } cp.classList.toggle('hidden', game.state !== 'play'); } // 화면 위 가운데 방위 (위가 북)
    render(now / 1000);
    if (game.state === 'play') drawPopups(game.panel ? 0 : dt);
    I.end();
  }

  // ---------------- 지금의 이야기: 혼잣말 · 새벽 무전 · 보급 상자 · 등불 · 마을 ----------------
  let thinkQ = [], thinkT = 0;
  // 말풍선: 말하는 사람 머리 위에 자막 상자를 붙임 (화면 밖이거나 해설이면 아래 자막으로)
  function placeBubble() {
    const el = $('mdlg'), src = game.bubbleSrc;
    const off = () => { el.classList.remove('bubble', 'flip'); if (el.style.top || el.style.left) el.style.left = el.style.top = ''; }; // 말풍선 자리(left/top)가 남으면 아래 자막 상자가 늘어남
    if (!src || src.hidden || el.classList.contains('hidden') || el.classList.contains('sys') || !game.cam) return off();
    const r = canvas.getBoundingClientRect(), k = r.width / G.VW;
    const hx = (src.x * G.K - game.cam.x) * k, hy = ((src.y - 27) * G.K - game.cam.y) * k; // 머리 위
    if (hx < -20 || hx > r.width + 20 || hy < 0 || hy > r.height + 40) return off(); // 화면 밖 → 아래 자막
    el.classList.add('bubble');
    const w = el.offsetWidth || 260, h = el.offsetHeight || 60, flip = hy - h - 14 < 0; // 위에 자리가 없으면 발밑으로
    el.classList.toggle('flip', flip);
    const x = G.clamp(r.left + hx, r.left + w / 2 + 6, r.right - w / 2 - 6);
    el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(r.top + (flip ? hy + 46 * k : hy)) + 'px';
    el.style.setProperty('--tail', Math.round(G.clamp(r.left + hx - x + w / 2, 14, w - 14)) + 'px');
  }
  function showLine(who, col, text, dur, sys) {
    const el = $('mdlg'); el.querySelector('.who').textContent = who; el.querySelector('.who').style.color = col;
    el.querySelector('.tx').textContent = text; el.querySelector('.nx').textContent = '▼ Space · 클릭'; el.className = sys ? 'sys' : ''; thinkT = 1; game._thinkAt = performance.now(); game.bubbleSrc = game.p;
  }
  // 자막 상자를 클릭하면 다음 줄로 (회상 · 지금 둘 다)
  $('mdlg').addEventListener('mousedown', (e) => { e.stopPropagation(); if (game.memory) G.memory._clickNext = true; else if (game.fac) G.facility._clickNext = true; else game._thinkNext = true; });
  game.think = function (key) {
    if (game.memory || game.fac) return; const S = game.story; S.th = S.th || {};
    const text = G.story.thoughts[key] || key; if (G.story.thoughts[key]) { if (S.th[key]) return; S.th[key] = 1; }
    thinkQ.push(['나', '#c8b89a', text]);
  };
  // 쫓기는 중 같은 긴박한 순간: 자막은 2초 뒤 저절로 꺼짐
  game.urgent = function () {
    const p = game.p, m = game.monster;
    if (m && m.alive && p && (m.mode === 'chase' || m.mode === 'break') && Math.hypot(m.x - p.x, m.y - p.y) < 300) return true;
    if (game.fac && G.facility.urgent && G.facility.urgent()) return true;
    return false;
  };
  game.autoSkip = function (at, el) { // 긴박하면 true (2초 지남) · 안내 문구도 바꿈
    const u = game.urgent(); if (el) { const nx = el.querySelector('.nx'); const t = u ? '▼ 2초 뒤 자동' : '▼ Space · 클릭'; if (nx && nx.textContent !== t) nx.textContent = t; }
    return u && performance.now() - (at || 0) > 2000;
  };
  function radioSay(lines) { for (const l of lines) thinkQ.push(['무전 ─ 지지직', '#7fb0a0', l, true]); }
  function storyTick(dt) {
    const p = game.p, m = game.monster, S = game.story;
    // 대사 줄 (한 번에 하나, 패널이 열려 있으면 기다림)
    if (thinkT > 0 && performance.now() - (game._thinkAt || 0) < 1000) { game._thinkNext = false; I.pressed.Space = false; game.autoSkip(game._thinkAt, $('mdlg')); } // 뜬 지 1초가 지나야 넘길 수 있음
    else if (thinkT > 0) { if (I.hit('Space') || game._thinkNext || game.autoSkip(game._thinkAt, $('mdlg'))) { I.pressed.Space = false; game._thinkNext = false; thinkT = 0; $('mdlg').classList.add('hidden'); } } // 직접 넘길 때까지 그대로
    else if (thinkQ.length && !game.panel && game.state === 'play') { const [w, c, t, radio] = thinkQ.shift(); showLine(w, c, t, Math.max(3.2, t.length * 0.085), false); if (radio) { game.bubbleSrc = null; G.audio.play('bleep', 0, 0); } } // 무전은 말풍선 없이 늘 아래 검은 자막
    game._stT = (game._stT || 0) - dt; if (game._stT > 0) return; game._stT = 0.5;
    const tx = Math.floor(p.x / TS), ty = Math.floor(p.y / TS), V = W.village;
    // 마을 발견
    if (V && !S.village && W.inVillage(tx, ty)) { S.village = true; banner('무월리', '— 달이 없는 마을'); game.journal('버려진 마을에 들어왔다. 무월리. …처음 온 곳이 아니다.', true); game.think('village'); setTimeout(() => game.think('village2'), 4500); game.ach('village'); }
    if (V && S.village && Math.hypot(tx - V.cx, ty - V.cy - 1) < 3) game.think('fire');
    const MI = W.mine;
    if (MI && !S.mine && Math.hypot(tx - MI.entrance.x, ty - MI.entrance.y - 3) < 7) { S.mine = true; banner('무월 광업소', '— 1994년 폐광'); game.journal('산자락에 흰 콘크리트 갱구가 있다. 「무월갱구」. 곡괭이와 기름을 챙겨 들어가 보자.', true); game.think('mine'); game.ach('mine'); }
    if (MI && S.mine && !S.mine2 && game.inMine && Math.hypot(tx - W.cave.x, ty - W.cave.y) > 18) { S.mine2 = true; game.think('mine2'); }
    // 그것을 처음 봄
    if (m.alive && Math.hypot(m.x - p.x, m.y - p.y) < 7 * TS) game.think('see1');
    // 유령 등불 (2장부터, 어떤 밤에만): 다가가면 꺼지고 목소리만 남음
    if (isNight() && game.chapter() >= 2 && !game.ghost && S._ghostDay !== game.day && G.hash(game.day, 7, W.seed) < 0.5 && game.t > NIGHT + 40) {
      S._ghostDay = game.day; const a = Math.random() * Math.PI * 2, r = (14 + Math.random() * 5) * TS;
      game.ghost = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, vx: 0, vy: 0, t: 90 };
    }
    if (game.ghost) {
      const g = game.ghost, d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d < 4 * TS || g.t <= 0 || !isNight()) {
        if (d < 4 * TS) { const list = G.story.voices[Math.min(3, m.gen)] || []; const v = list[(Math.random() * list.length) | 0]; if (v) game.voiceText(v.t, v.who, 60, G.clamp((g.x - p.x) / 200, -1, 1)); game.think('ghost'); game.journal('등불이 꺼졌다. 거기엔 아무도 없었다.'); G.audio.play('whisper', 60, 0); }
        game.ghost = null;
      }
    }
  }
  function radioDawn() {
    const S = game.story; if (!S.radio || game.memory || game.fac) return;
    const L = G.story.radio, ch = game.chapter(); let k = S.radioN || 0;
    if (k >= L.length || L[k].ch > ch) return; // 이 장에서 들을 것이 없음
    game.think('radio'); radioSay(L[k].t); S.radioN = k + 1; game.ach('radio');
    game.journal('새벽 무전: ' + L[k].t.join(' '), true);
  }
  function supplyDrop() {
    const S = game.story; if (S.drop && !S.drop.open) return;
    for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2, r = 15 + Math.random() * 8, x = Math.round(W.home.x + Math.cos(a) * r), y = Math.round(W.home.y + Math.sin(a) * r);
      if (W.ot(x, y) || W.ground_(x, y) === W.GR.water || W.ground_(x, y) === W.GR.ice || W.inVillage(x, y)) continue;
      W.place(x, y, 9); W.data.set(W.idx(x, y), { drop: true }); S.drop = { x, y, open: false };
      game.journal('멀리서 프로펠러 소리. 무언가 떨어졌다. 붉은 연기가 오른다. (지도에 표시됨)', true); game.think('drop'); return;
    }
  }
  function step(dt) {
    if (G.evidence && G.evidence.open) return; // 사진·발자국 확대 중엔 멈춤
    const p = game.p, m = game.monster;
    if (game.memory) { if (I.hit('Escape')) { if (game.panel) closePanel(); else openMenu(); } if (!game.panel) memStep(dt); return; }
    if (game.fac) { if (I.hit('Escape')) { if (game.panel) { if (!G.facility.modal) closePanel(); } else openMenu(); } if ((I.hit('Tab') || I.hit('KeyI')) && !G.facility.modal) { if (game.panel && game._invOpen) closePanel(); else if (!game.panel) openInventory(); I.pressed.Tab = I.pressed.KeyI = false; } if (!game.panel) G.facility.step(dt); return; }
    if (I.hit('Escape')) { if (game.panel) closePanel(); else openMenu(); }
    if (I.hit('KeyJ')) { if (game.panel) closePanel(); else openJournal(); }
    if (I.hit('KeyM')) { if (game.panel) closePanel(); else openMap(); }
    storyTick(dt);
    if (!p.hidden && !freeAt(p.x, p.y)) unstick(p);
    if ((I.hit('Tab') || I.hit('KeyI')) && game.panel && game._invOpen) { closePanel(); I.pressed.Tab = I.pressed.KeyI = false; }
    if (game.panel) return; // 패널이 열려 있으면 멈춤
    const wasNight = isNight();
    game.playT = (game.playT || 0) + dt;
    game.t += dt;
    if (game.t >= DAY) { game.t -= DAY; game.day++; newDay(); }
    const night = isNight();
    if (night && !wasNight) { if (game.day === 1) game.think('dusk1'); MN.spawn(m, p); banner('밤', game.day === 1 ? '빛 안에 있어라' : '그것이 깨어났다', true); game.journal(game.day === 1 ? '밤이 왔다. 어둠 속에서 무언가 움직인다… 빛 안에 있어라.' : '밤이 왔다. 그것이 깨어났다.', true); G.audio.setWind(true); }
    if (!night && wasNight) { setTimeout(radioDawn, 3500); MN.leave(m); MN.crawlers.length = 0; game.journal('새벽이 왔다. 그것은 깊은 어둠으로 물러갔다.', true); G.audio.setWind(false); saveGame(); if (game.nextGen) nextGeneration(); }
    // 연료 (밤에만 탐)
    for (const [i, d] of W.data) { if (d.smoke > 0) d.smoke -= dt; if (!night) continue; const o = W.O[W.o(i)]; if (o && o.fuel && d.fuel > 0) { d.fuel = Math.max(0, d.fuel - dt * 1.3); if (d.fuel <= 0 && o.id === 'campfire') d.smoke = 150; } if (d.on > 0) d.on -= dt; } // 모닥불이 꺼지면 2분 반쯤 연기만
    if (game.lure) { game.lure.t -= dt; if (game.lure.t <= 0) game.lure = null; else { game._lureBeep = (game._lureBeep || 0) - dt; if (game._lureBeep <= 0) { game._lureBeep = 1.2; G.audio.play('lure', Math.hypot(game.lure.x - p.x, game.lure.y - p.y), G.clamp((game.lure.x - p.x) / 200, -1, 1)); } } }
    for (const f of game.flares) f.t -= dt; game.flares = game.flares.filter((f) => f.t > 0);
    // 빛 목록
    const lights = W.lights().map((s) => Object.assign(s, { flick: true }));
    const bob = p.f ? 0 : G.breathBob(0.5); // 가만히 서 있을 때: 숨에 맞춰 빛이 1~2px 오르내림
    if (p.lan.on && p.lan.fuel > 0 && !p.hidden) lights.push({ x: p.x, y: p.y - 8 - bob, r: (game.research.lantern ? 5.6 : 4.3) * TS * (1 + bob * 0.012) * (p.lan.fuel < 10 ? 0.7 + Math.random() * 0.2 : 1), col: [255, 190, 110], flick: true, k: 0.95, hand: true });
    if (game.inMine && Math.abs(p.y - W.cave.y * TS) < 30 * TS) lights.push({ x: (W.cave.x + 0.5) * TS, y: (W.cave.y + 1.2) * TS, r: 3.6 * TS, col: [190, 200, 210], k: night ? 0.35 : 0.75 }); // 갱구로 바깥 빛이 새어 듦
    if (!p.hidden) lights.push({ x: p.x, y: p.y - 6, r: 1.3 * TS, k: 0.5, vis: true }); // 내 주변만 아주 살짝 (보이게만, 어둠 판정엔 안 셈)
    for (const f of game.flares) lights.push({ x: f.x, y: f.y, r: 8 * TS * Math.min(1, f.t / 4), col: [255, 90, 70], flick: true, k: 1 });
    { const D = game.story.drop; if (D && !D.open) lights.push({ x: (D.x + 0.5) * TS, y: (D.y + 0.2) * TS, r: 2.6 * TS, col: [255, 70, 50], flick: true, k: 0.9, vis: true }); } // 보급 상자 붉은 연막
    if (game.ghost) { const g = game.ghost; g.t -= dt; g.vx += (Math.random() - 0.5) * 8 * dt; g.vy += (Math.random() - 0.5) * 8 * dt; g.vx *= 0.98; g.vy *= 0.98; g.x += g.vx * dt; g.y += g.vy * dt; lights.push({ x: g.x, y: g.y, r: 3.2 * TS, col: [255, 190, 110], flick: true, k: 0.85, vis: true }); } // 누군가의 등불
    // 그것이 가까이 오면 주변 불빛이 떨리며 꺼질 듯함
    if (m.alive && m.mode !== 'caged') for (const s of lights) { if (s.r < 2 * TS) continue; const dm = Math.hypot(s.x - m.x, s.y - m.y); if (dm < 9 * TS && Math.random() < 0.22 * (1 - dm / (9 * TS)) + 0.04) s.k = (s.k || 1) * (0.25 + Math.random() * 0.4); }
    G.light.set(lights);
    game.inMine = W.inMine(Math.floor(p.x / TS), Math.floor((p.y - 3) / TS));
    G.light.ambient = night || game.inMine ? 0.02 : G.clamp(1 - darkness(), 0.03, 0.6);
    updatePlayer(dt);
    game._seenT = (game._seenT || 0) - dt; if (game._seenT <= 0) { game._seenT = 0.3; markSeen(p); }
    // 생존 수치
    const lit = G.light.at(p.x, p.y - 6, true);
    // 지형: 사막은 낮에 덥고 목말라 배고픔이 빨리 닳음 · 설원은 추워서 배고픔이 닳고, 밤에 불 곁이 아니면 몸이 언다
    const bio = W.biome(Math.floor(p.x / TS), Math.floor(p.y / TS));
    if (bio !== game.biome) { if (game.biome != null) biomeMsg(bio); game.biome = bio; }
    p.food = Math.max(0, p.food - dt * 0.14 * (bio === 1 && !night ? 1.8 : bio === 2 ? 1.5 : 1));
    if (bio === 2 && night && !p.hidden) {
      const warm = lights.some((s) => s.i != null && !s.uv && Math.hypot(s.x - p.x, s.y - p.y) < 4.5 * TS);
      if (!warm) { p.hp -= dt * 0.3; if (!game._coldSaid) { game._coldSaid = true; game.journal('!추위가 뼛속까지 스민다. 설원의 밤엔 모닥불이나 램프 곁에 있어야 한다.'); } }
    }
    const blind = night || game.inMine; // 광산 안도 밤과 같음: 빛이 없으면 정신력 · 생명이 깎임
    if (blind && lit < 0.25 && !p.hidden) p.sanity = Math.max(0, p.sanity - dt * 3); else p.sanity = Math.min(100, p.sanity + dt * 1.2);
    // 밤에 불빛이 없는 곳에 있으면 어둠이 생명을 깎음 (잠깐 벗어나는 건 괜찮게 1.5초 여유 · 숨어 있으면 안전)
    const inDark = blind && lit < 0.25 && !p.hidden;
    game.darkT = inDark ? (game.darkT || 0) + dt : 0;
    if (game.darkT > 1.0) {
      p.hp -= dt * 1.8;
      if (!game._darkSaid) { game._darkSaid = true; game.journal('!어둠이 살갗을 파고든다. 불빛 안으로 가야 한다.'); }
      if (game.inMine && !game._mineDarkSaid) { game._mineDarkSaid = true; game.journal('!갱도 안은 낮에도 캄캄하다. 등불에 기름을 채우고 들어와야 한다.'); }
      game._darkTick = (game._darkTick || 0) - dt; if (game._darkTick <= 0) { game._darkTick = 2.2; G.audio.play('whisper', 40, Math.random() * 2 - 1); }
    }
    if (p.food <= 0) p.hp -= dt * 0.8; else if (p.food > 40 && p.sanity > 30) p.hp = Math.min(100, p.hp + dt * 0.25);
    if (p.sanity <= 0) p.hp -= dt * 1.5;
    if (p.hp <= 0) die();
    // 괴물 · 그림자
    recT += dt; if (recT >= 1) { MN.record(m, p, night, recT); recT = 0; }
    MN.update(m, dt, game);
    followPortal(dt);
    MN.updateCrawlers(game, dt, night);
    // 효과
    stepFx(dt);
    for (const q of game.puffs) { q.x += q.vx * dt; q.y += q.vy * dt; q.t -= dt; } game.puffs = game.puffs.filter((q) => q.t > 0);
    game.shake = Math.max(0, game.shake - dt * 8); game.flash = Math.max(0, (game.flash || 0) - dt * 2); game.jolt = Math.max(0, (game.jolt || 0) - dt * 3);
    // 헛것: 정신력이 낮으면 어둠 속에 눈이 보였다 사라짐
    game.phantoms = (game.phantoms || []).filter((q) => (q.t -= dt) > 0);
    if (p.sanity < 45 && Math.random() < dt * (45 - p.sanity) / 60) game.phantoms.push({ x: Math.random() * G.VW, y: 20 + Math.random() * (G.VH - 60), t: 0.8 + Math.random() * 1.4 });
    // 심장 소리 (그것이 가까우면)
    const md = m.alive ? Math.hypot(m.x - p.x, m.y - p.y) : 1e9;
    game.danger = G.clamp(1 - md / 220, 0, 1);
    game._beat = (game._beat || 0) - dt;
    if (game.danger > 0.15 && game._beat <= 0) { game._beat = 1.1 - game.danger * 0.65; G.audio.play('heart'); }
    saveT += dt; if (saveT > 90) { saveT = 0; saveGame(); }
    hud();
  }
  // ---------------- 회상 속 한 프레임: 배고픔 · 정신력 · 만들기 없음, 걷기와 E만 ----------------
  function memStep(dt) {
    const p = game.p, m = game.monster;
    game.playT = (game.playT || 0) + dt;
    if (!p.hidden && !freeAt(p.x, p.y)) unstick(p); // 무엇이 발밑에 놓여 끼었으면 빠져나옴
    const lights = W.lights().map((s) => Object.assign(s, { flick: true }));
    { const bob = p.f ? 0 : G.breathBob(0.5); if (p.lan.on) lights.push({ x: p.x, y: p.y - 8 - bob, r: 4.3 * TS * (1 + bob * 0.012), col: [255, 190, 110], flick: true, k: 0.95, hand: true }); }
    if (!p.hidden) lights.push({ x: p.x, y: p.y - 6, r: 1.3 * TS, k: 0.5, vis: true });
    G.memory.lights(lights);
    if (m.alive) for (const s of lights) { if (s.r < 2 * TS) continue; const dm = Math.hypot(s.x - m.x, s.y - m.y); if (dm < 9 * TS && Math.random() < 0.22 * (1 - dm / (9 * TS)) + 0.04) s.k = (s.k || 1) * (0.55 + Math.random() * 0.3); }
    G.light.set(lights);
    G.light.ambient = isNight() ? 0.02 : G.clamp(1 - darkness(), 0.03, 0.6);
    if (!G.memory.locked()) {
      let mx = 0, my = 0;
      if (I.down('KeyW') || I.down('ArrowUp')) my -= 1; if (I.down('KeyS') || I.down('ArrowDown')) my += 1;
      if (I.down('KeyA') || I.down('ArrowLeft')) mx -= 1; if (I.down('KeyD') || I.down('ArrowRight')) mx += 1;
      const run = (I.down('ShiftLeft') || I.down('ShiftRight')) && p.sta > 5 && (mx || my), sp = run ? 78 : 46;
      if (mx || my) {
        const L = Math.hypot(mx, my), ox = p.x, oy = p.y; tryMove(p, mx / L * sp * dt, my / L * sp * dt);
        p.f = (p.f || 0) + Math.hypot(p.x - ox, p.y - oy) / 26 * G.spr.WALK_N + 0.0001;
        const nd = mx && my ? (my > 0 ? (mx > 0 ? 4 : 5) : (mx > 0 ? 6 : 7)) : mx ? (mx < 0 ? 2 : 3) : (my < 0 ? 1 : 0);
        if (nd >= 4 || p.dir < 4) { p.dir = nd; p.diagT = 0.1; } else { p.diagT = (p.diagT || 0) - dt; if (p.diagT <= 0) p.dir = nd; }
      } else p.f = 0;
      p.sta = G.clamp(p.sta + (run ? -22 : 14) * dt, 0, 100);
      p.noise = run ? 1 : (mx || my) ? 0.18 : 0;
      if (I.hit('KeyF')) { p.lan.on = !p.lan.on; G.audio.play('ui'); }
    } else p.f = 0;
    G.memory.update(dt);
    if (m.alive) MN.update(m, dt, game);
    stepFx(dt);
    for (const q of game.puffs) { q.x += q.vx * dt; q.y += q.vy * dt; q.t -= dt; } game.puffs = game.puffs.filter((q) => q.t > 0);
    game.shake = Math.max(0, game.shake - dt * 8); game.flash = Math.max(0, (game.flash || 0) - dt * 2);
    const md = m.alive ? Math.hypot(m.x - p.x, m.y - p.y) : 1e9;
    game.danger = G.clamp(1 - md / 220, 0, 1);
    game._beat = (game._beat || 0) - dt;
    if (game.danger > 0.15 && game._beat <= 0) { game._beat = 1.1 - game.danger * 0.65; G.audio.play('heart'); }
  }
  function newDay() {
    game._darkSaid = false;
    MN.decay(game.monster);
    for (const [i, d] of W.data) if (d.empty && game.day - d.day >= 2) W.data.delete(i); // 산딸기 다시 열림
    growTrees();
    game.journal(`${game.day}일째 아침.`, true); banner(`${game.day}일째`, '살아남았다');
    if (game.day % 6 === 3) supplyDrop();
    if (game.day >= 2) game.ach('night1'); if (game.day >= 7) game.ach('day7'); if (game.day >= 30) game.ach('day30');
  }
  // 가둔 그것은 빛에 타 재가 되고, 오염된 그림자에서 같은 것이 다시 일어섬 (한 놈 · 기억과 배운 것 전부 그대로)
  function nextGeneration() {
    if (needMemory()) { G.memory.begin(); return; } // 가뒀는데 회상이 아직이면 먼저 회상
    const old = game.monster, nm = MN.fresh(old.gen + 1);
    for (const k in nm.stats) nm.stats[k] = Math.max(nm.stats[k], old.stats[k]);
    nm.mem = JSON.parse(JSON.stringify(old.mem)); nm.mem.said = Object.assign({}, old.mem.said);
    game.monster = nm; game.nextGen = false;
    for (const [i] of W.data) if (W.O[W.o(i)] && W.O[W.o(i)].cage) W.remove(i % W.N, Math.floor(i / W.N));
    game.journal('!빛 감옥 안에는 검은 재만 남았다. 그리고 어딘가의 오염된 그림자에서, 같은 것이 다시 일어섰다. 가둬 본 기억까지 가지고.');
    const C = G.story.chapters[game.chapter()];
    if (nm.gen <= 4) setTimeout(() => showStory({ ch: C.title, title: C.name, lines: [] }), 600);
  }

  // ---------------- 그리기 ----------------
  function render(t) {
    ctx.setTransform(G.SS, 0, 0, G.SS, 0, 0); ctx.imageSmoothingEnabled = false; G.hdBudget = 160000; // 이번 프레임에 두 배판으로 바꿀 수 있는 양 // 좌표는 640×360 기준, 실제로는 두 배로 찍힘
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, G.VW, G.VH);
    if (game.state !== 'play') { titleBG(t); return; }
    const p = game.p, m = game.monster, K = G.K, RS = G.RS;
    const sk = opts.shake ? game.shake : 0, sx = (Math.random() - 0.5) * sk * K, sy = (Math.random() - 0.5) * sk * K;
    const camX = Math.round(G.clamp(p.x * K - G.VW / 2, 0, W.N * RS - G.VW) + sx), camY = Math.round(G.clamp((p.y - 10) * K - G.VH / 2, 0, W.N * RS - G.VH) + sy);
    W.drawGround(ctx, camX, camY);
    // 흔적
    for (const tr of game.traces) { ctx.fillStyle = '#8a5ad8'; ctx.fillRect(Math.round(tr.x * K - camX - 2), Math.round(tr.y * K - camY - 1), 4, 3); ctx.fillStyle = '#d8b0ff'; ctx.fillRect(Math.round(tr.x * K - camX - 1), Math.round(tr.y * K - camY - 1), 1, 1); }
    // 사물 + 사람 + 괴물: 아래쪽(y가 큰 것)이 앞
    const tx0 = Math.floor(camX / RS) - 1, ty0 = Math.floor(camY / RS) - 1, tx1 = tx0 + Math.ceil(G.VW / RS) + 3, ty1 = ty0 + Math.ceil(G.VH / RS) + 4;
    const ents = [];
    if (!p.hidden) ents.push({ y: p.y, f: () => drawPlayer(p, camX, camY) });
    if (m.alive) ents.push({ y: m.y, f: () => MN.draw(m, ctx, camX, camY, t) });
    if (game.memory) G.memory.ents(ents, ctx, camX, camY, t);
    if (game.fac) G.facility.ents(ents, ctx, camX, camY, t);
    for (const c of MN.crawlers) ents.push({ y: c.y, f: () => { const s = G.spr.crawler[Math.floor(c.f) % 2]; ctx.drawImage(s, Math.round(c.x * K - camX - 11), Math.round(c.y * K - camY - 12)); } });
    ents.sort((a, b) => a.y - b.y);
    const rdt = Math.min(0.1, Math.max(0, t - (game._rt || t))); game._rt = t;
    W.updateRoofs(p, rdt); // 지붕: 건물 밖이면 덮여 있고, 안에 들어가면 걷힘
    let ei = 0;
    for (let ty = ty0; ty <= ty1; ty++) {
      const rowY = (ty + 1) * TS;
      while (ei < ents.length && ents[ei].y < rowY - 2) ents[ei++].f();
      for (let tx = tx0; tx <= tx1; tx++) if (W.ot(tx, ty)) W.drawObj(ctx, tx, ty, camX, camY, t);
      W.drawRoofRow(ctx, ty, camX, camY);
    }
    W.drawRoofRow(ctx, ty1, camX, camY, true); // 남쪽 벽이 화면 밖인 건물도 지붕을 덮음
    while (ei < ents.length) ents[ei++].f();
    drawFx(ctx, camX, camY);
    // 숨어 있는 덤불 흔들림
    if (p.hidden) { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(Math.round(p.x * K - camX - 1 + Math.sin(t * 3) * 2), Math.round(p.y * K - camY - 16), 2, 1); }
// 연기
    for (const q of game.puffs) { ctx.fillStyle = `rgba(20,15,30,${q.t})`; ctx.fillRect(Math.round(q.x * K - camX), Math.round(q.y * K - camY), 3, 3); }
    // 놓을 자리 미리 보기
    const id = HOT[game.sel];
    game.cam = { x: camX, y: camY }; placeBubble();
    const hold = (p.inv[id] || 0) > 0 && !p.hidden && !game.panel && !p.spearOut; { const cu = hold || (p.spearOut && !p.hidden) ? G.CUR.cross : ''; if (canvas._cu !== cu) { canvas._cu = cu; canvas.style.cursor = cu; } }
    if (hold) { const f = placeTarget(p, mouseActive()); const ok = placeOK(f); ctx.strokeStyle = ok ? 'rgba(232,195,90,0.8)' : 'rgba(200,60,60,0.8)'; ctx.strokeRect(f.x * RS - camX + 0.5, f.y * RS - camY + 0.5, RS - 1, RS - 1); }
    // 어둠
    // 회상(과거)은 아직 세상이 멀쩡하던 때: 낮은 맑고 밝게, 안개는 밤에만 옅게
    const dk0 = darkness(), mem = !!game.memory;
    G.light.atmos(ctx, camX, camY, t, mem ? 0 : 1); // 회상: 회색 안개 없이 맑은 밤
    const dkv = mem ? (dk0 <= 0.3 ? 0.06 : G.lerp(0.06, dk0, G.clamp((dk0 - 0.3) / 0.665, 0, 1))) : dk0 + (1 - dk0) * 0.1;
    G.light.draw(ctx, camX, camY, dkv, t); // 보이는 어둠만 더 짙게 (낮에도 흐린 하늘) · 실제 밝기 판정은 그대로
    // 어둠을 뚫고 보이는 눈
    MN.drawEyes(m, ctx, camX, camY, p);
    if (game.memory) G.memory.overlay(ctx, camX, camY, t);
    if (game.fac) G.facility.overlay(ctx, camX, camY, t);
    MN.drawCrawlerEyes(ctx, camX, camY);
    for (const q of game.phantoms || []) { const a = Math.min(1, q.t) * 0.8; ctx.fillStyle = `rgba(255,40,40,${a})`; ctx.fillRect(q.x | 0, q.y | 0, 2, 1); ctx.fillRect((q.x | 0) + 6, q.y | 0, 2, 1); }
    // 그것이 가까우면: 화면 잡음 · 찢어짐
    const near = m.alive && m.mode !== 'caged' ? G.clamp(1 - Math.hypot(m.x - p.x, m.y - p.y) / 130, 0, 1) : 0;
    if (near > 0) {
      for (let i = 0; i < near * 260; i++) { ctx.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${0.12 * near})` : `rgba(0,0,0,${0.4 * near})`; ctx.fillRect(Math.random() * G.VW, Math.random() * G.VH, 1 + (Math.random() * 2 | 0), 1); }
      if (Math.random() < near * 0.25) { const y = Math.random() * G.VH | 0, h = 2 + (Math.random() * 10 | 0); ctx.drawImage(canvas, 0, y * G.SS, G.VW * G.SS, h * G.SS, (Math.random() - 0.5) * 24 * near, y, G.VW, h); }
    }
    // 정신력이 낮으면 화면 가장자리가 어둡게 일렁임
    const san = p.sanity / 100;
    if (san < 0.5) { ctx.fillStyle = `rgba(30,0,40,${(0.5 - san) * 0.6 * (0.8 + Math.sin(t * 4) * 0.2)})`; ctx.fillRect(0, 0, G.VW, G.VH); }
    if (game.flash > 0) { ctx.fillStyle = `rgba(160,0,0,${game.flash * 0.5})`; ctx.fillRect(0, 0, G.VW, G.VH); }
    G.light.post(ctx, t); // 가장자리 어둠 · 필름 잡티
    if (game.jolt > 0) { ctx.fillStyle = `rgba(255,255,255,${game.jolt * 0.35})`; ctx.fillRect(0, 0, G.VW, G.VH); }
    const dk = game.darkT > 1.0 ? Math.min(1, (game.darkT - 1.0) / 3) * (0.75 + Math.sin(performance.now() / 300) * 0.25) : 0; // 어둠에 잠식될 때: 가장자리가 검게 조여 옴
    $('vignette').style.boxShadow = `inset 0 0 ${80 + game.danger * 120}px ${game.danger * 60}px rgba(90,0,0,${game.danger * 0.75})` + (dk ? `, inset 0 0 ${120 + dk * 160}px ${40 + dk * 120}px rgba(8,0,14,${(0.6 + dk * 0.35).toFixed(2)})` : '');
  }
  function drawPlayer(p, camX, camY) {
    G.cold = game.fac ? G.facility.cold() : game.t >= DUSK + 10 && game.t < DAWN + 10; // 추운 밤에만 입김 (낮에는 안 보임) // 추운 밤 · 눈밭 · 바깥 밤: 입김
    const K = G.K, set = game.fac ? G.facility.playerSprite(p.lan.on) : game.memory ? G.memory.playerSprite(p.lan.on) : p.lan.on && p.lan.fuel > 0 ? G.spr.player : G.spr.playerDark, s = set[p.dir][p.f ? 1 + (Math.floor(p.f) % G.spr.WALK_N) : 0];
    const back = p.spearOut && (p.dir === 1 || p.dir === 6 || p.dir === 7) && !game.stabT; // 등을 보일 땐 창이 몸 앞(가려짐)
    if (back) drawSpear(p, camX, camY);
    G.drawChar(ctx, s, Math.round(p.x * K - camX - 12), Math.round(p.y * K - camY - 30), !p.f && !game.stabT, 0.5);
    if (p.spearOut && !back && !p.hidden) drawSpear(p, camX, camY);
  }
  // 손에 든 창: 평소엔 비스듬히 세워 들고, 찌를 때는 겨눈 방향으로 쭉 뻗음
  function drawSpear(p, camX, camY) {
    const K = G.K, hx = p.x * K - camX + (p.dir === 2 || p.dir === 5 || p.dir === 7 ? -5 : 5), hy = p.y * K - camY - 12;
    let ux, uy, back = 9, len = 30;
    if (game.stabT > 0 && game.stabDir) { const k = Math.sin((1 - game.stabT / 0.22) * Math.PI); ux = game.stabDir.x; uy = game.stabDir.y * 0.8; const L = Math.hypot(ux, uy); ux /= L; uy /= L; back = 6 - k * 14; }
    else { const s = p.dir === 2 || p.dir === 5 || p.dir === 7 ? -1 : 1; ux = 0.28 * s; uy = -0.96; back = 8; }
    const x0 = hx - ux * back, y0 = hy - uy * back, x1 = x0 + ux * len, y1 = y0 + uy * len;
    const n = Math.ceil(len);
    for (let i = 0; i <= n; i++) { const t = i / n, X = Math.round(x0 + (x1 - x0) * t), Y = Math.round(y0 + (y1 - y0) * t); ctx.fillStyle = i % 7 === 3 ? '#4a321f' : '#7a5634'; ctx.fillRect(X, Y, 2, 2); if (i > n - 3) { ctx.fillStyle = '#3a2a1a'; ctx.fillRect(X, Y, 2, 2); } }
    // 돌 촉 (끈으로 묶음)
    const px2 = -uy, py2 = ux;
    for (let j = 0; j < 7; j++) { const w = (7 - j) * 0.45; for (let q = -w; q <= w; q += 0.7) { const X = Math.round(x1 + ux * j + px2 * q), Y = Math.round(y1 + uy * j + py2 * q); ctx.fillStyle = q < 0 ? '#b8b2a4' : '#7d776c'; ctx.fillRect(X, Y, 1, 1); } }
    ctx.fillStyle = '#c8b48a'; ctx.fillRect(Math.round(x1 - ux * 2), Math.round(y1 - uy * 2), 2, 2);
  }
  // 처음 화면 뒤: 어둠 속 깜빡이는 눈
  // 지형이 바뀔 때 한마디
  function biomeMsg(b) {
    const first = !(game.seenBiome = game.seenBiome || {})[b]; game.seenBiome[b] = 1;
    if (game.seenBiome[1] && game.seenBiome[2]) game.ach('biomes');
    const msg = [['숲으로 돌아왔다.', '숲으로 돌아왔다.'], ['모래 바람… 사막이다. 낮에는 뜨거워 금방 배가 고파진다. 선인장을 베면 열매를 얻는다.', '사막에 들어섰다.'], ['눈 덮인 땅… 설원이다. 추워서 기운이 빨리 빠진다. 얼어붙은 호수 위는 걸을 수 있다.', '설원에 들어섰다.']][b];
    game.journal(first ? msg[0] : msg[1], true);
  }
  // 머리 위에 떠오르는 글씨 (+3 나무 · 저장됨)
  function drawPopups(dt) {
    const p = game.p, K = G.K; if (!game.popups.length) return;
    const camX = Math.round(G.clamp(p.x * K - G.VW / 2, 0, W.N * G.RS - G.VW)), camY = Math.round(G.clamp((p.y - 10) * K - G.VH / 2, 0, W.N * G.RS - G.VH));
    ctx.font = '10px Galmuri9'; ctx.textAlign = 'center';
    for (const q of game.popups) {
      q.t -= dt; q.y -= dt * 14; const a = G.clamp(q.t / 0.5, 0, 1);
      const X = Math.round(q.x * K - camX), Y = Math.round(q.y * K - camY);
      ctx.globalAlpha = a; ctx.fillStyle = '#000'; ctx.fillText(q.text, X + 1, Y + 1); ctx.fillText(q.text, X - 1, Y + 1); ctx.fillStyle = q.col; ctx.fillText(q.text, X, Y);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
    game.popups = game.popups.filter((q) => q.t > 0);
  }
  // ---------------- 처음 화면 배경: 어두운 숲 속 모닥불, 숲 가장자리에서 지켜보는 눈 ----------------
  let tScene = null;
  function titleScene() {
    const Wd = G.VW, Hd = G.VH, c = document.createElement('canvas'); c.width = Wd; c.height = Hd; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const S = G.spr, r = G.rng(77);
    // 땅
    const gy = Math.round(Hd * 0.52);
    for (let Y = gy; Y < Hd; Y += 24) for (let X = 0; X < Wd; X += 24) x.drawImage(S.tile.grass[(X / 24 + Y / 24) % 4 | 0], X, Y);
    // 뒷줄 → 앞줄 나무 (뒤로 갈수록 어둡게)
    const rows = [[gy - 10, 0.25, 26], [gy + 30, 0.5, 34], [Hd + 12, 1, 46]];
    for (const [by, shade, step] of rows) {
      for (let X = -40; X < Wd + 40; X += step + r() * step) {
        if (shade === 1 && Math.abs(X - Wd / 2) < 120) continue; // 앞줄은 가운데를 비움 (모닥불 자리)
        if (shade === 0.5 && Math.abs(X - Wd / 2) < 60) continue;
        const kinds = ['pine', 'oak', 'pine', 'birch', 'dead'], set = S.trees[G.pick(r, kinds)], tr = set[(r() * set.length) | 0];
        x.drawImage(tr, Math.round(X - tr.width / 2), Math.round(by - tr.height + r() * 8));
      }
      x.fillStyle = `rgba(2,3,8,${(1 - shade) * 0.75})`; x.fillRect(0, 0, Wd, by);
    }
    // 오두막 폐허 조각 · 통나무
    x.drawImage(S.decor.log[0], Wd / 2 + 26, gy + 92); x.drawImage(S.decor.log[1], Wd / 2 - 74, gy + 100);
    return { c, Wd, Hd, gy, mon: S.monster(1) };
  }
  function titleBG(t) {
    if (!tScene || tScene.Wd !== G.VW) tScene = titleScene();
    const { c, Wd, Hd, gy } = tScene, fx = Wd / 2, fy = gy + 104;
    ctx.drawImage(c, 0, 0);
    // 어둠 + 모닥불 빛 (깜빡임)
    const fl = 1 + Math.sin(t * 9) * 0.03 + Math.sin(t * 23) * 0.02 + (Math.random() - 0.5) * 0.03, R = 118 * fl;
    const g = ctx.createRadialGradient(fx, fy, 6, fx, fy, R * 1.9);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.32, 'rgba(4,2,6,0.25)'); g.addColorStop(0.62, 'rgba(3,2,6,0.82)'); g.addColorStop(1, 'rgba(2,1,4,0.97)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, Wd, Hd);
    ctx.globalCompositeOperation = 'lighter';
    const w = ctx.createRadialGradient(fx, fy, 0, fx, fy, R); w.addColorStop(0, 'rgba(255,140,50,0.26)'); w.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = w; ctx.fillRect(fx - R, fy - R, R * 2, R * 2);
    ctx.globalCompositeOperation = 'source-over';
    // 모닥불 · 앉아 있는 나
    const cf = G.spr.campfire[1 + (Math.floor(t * 8) % 2)]; ctx.drawImage(cf, Math.round(fx - cf.width / 2), Math.round(fy - cf.height + 6));
    const pl = G.spr.player[3][0]; G.blit(ctx, pl, Math.round(fx - 44), Math.round(fy - G.sh(pl) + 4));
    // 불티
    for (let i = 0; i < 14; i++) { const ph = (t * 0.35 + i * 0.137) % 1, X = fx + Math.sin(i * 7.1 + t * 1.3) * (6 + ph * 22), Y = fy - 10 - ph * 120; ctx.fillStyle = `rgba(255,${150 + (i % 3) * 30},60,${(1 - ph) * 0.9})`; ctx.fillRect(Math.round(X), Math.round(Y), 1, 1); }
    // 숲 가장자리에서 지켜보는 눈 (가끔 깜빡이고 자리를 바꿈)
    const slot = Math.floor(t / 7), r = G.rng(slot * 97 + 3);
    for (let k = 0; k < 3; k++) {
      const side = r() < 0.5 ? -1 : 1, ex = Math.round(fx + side * (150 + r() * (Wd / 2 - 170))), ey = Math.round(gy + 20 + r() * 70), ph = (t % 7) / 7;
      const vis = ph > 0.12 + k * 0.15 && ph < 0.85 && Math.sin(t * 2.7 + k * 3) > -0.92;
      if (!vis) continue;
      ctx.fillStyle = k === 0 ? '#ff3a2a' : '#c42a20'; ctx.fillRect(ex, ey, 2, 1); ctx.fillRect(ex + 5, ey, 2, 1);
      ctx.fillStyle = 'rgba(255,40,30,0.25)'; ctx.fillRect(ex - 1, ey - 1, 4, 3); ctx.fillRect(ex + 4, ey - 1, 4, 3);
    }
    // 아주 가끔: 불빛 끝자락에 그것이 서 있음
    const m = (t % 23) / 23;
    if (m > 0.62 && m < 0.7) { const s = tScene.mon.stand[0]; ctx.globalAlpha = Math.sin((m - 0.62) / 0.08 * Math.PI) * 0.75; G.blit(ctx, s, Math.round(fx + 128), Math.round(fy - G.sh(s) + 4)); ctx.globalAlpha = 1; }
    // 화면 잡티
    for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; ctx.fillRect((Math.random() * Wd) | 0, (Math.random() * Hd) | 0, 1, 1); }
  }


  // ---------------- HUD ----------------
  let hudT = 0;
  function hud() {
    hudT -= 1; if (hudT > 0) return; hudT = 6;
    const p = game.p;
    $('b-hp').style.width = G.clamp(p.hp, 0, 100) + '%'; $('b-food').style.width = p.food + '%'; $('b-san').style.width = p.sanity + '%'; $('b-lan').style.width = p.lan.fuel + '%'; $('b-sta').style.width = p.sta + '%';
    const night = isNight(), t = game.t;
    const sec = night ? DAWN - t : t < DUSK + 20 ? DUSK + 20 - t : DAY - t + DUSK + 20, left = sec >= 60 ? Math.ceil(sec / 60) + '분' : Math.ceil(sec) + '초';
    const ph = night ? '<span class="ph night">밤</span>' : t >= DAWN ? '<span class="ph">새벽</span>' : t >= DUSK ? '<span class="ph night">해질녘</span>' : '<span class="ph">낮</span>';
    $('clock').innerHTML = `<span class="day">${game.day}일째</span> · ${ph}<br><small>${night ? '새벽까지' : '밤까지'} ${left} · ${W.BIOME[game.biome || 0]}</small>`;
    renderLog();
  }

  // 화면 크기: 정수 배로 키우기
  // 화면 크기: 높이는 360픽셀로 두고, 가로는 창 비율에 맞춰 늘려서 창을 꽉 채움 (검은 여백 없음)
  function fit() {
    G.VH = 360; G.VW = Math.round(G.clamp(360 * innerWidth / innerHeight, 480, 960) / 2) * 2;
    if (canvas.width !== G.VW * G.SS || canvas.height !== G.VH * G.SS) { canvas.width = G.VW * G.SS; canvas.height = G.VH * G.SS; ctx.imageSmoothingEnabled = false; G.light.resize(); }
    const k = Math.min(innerWidth / G.VW, innerHeight / G.VH); canvas.style.width = Math.round(G.VW * k) + 'px'; canvas.style.height = Math.round(G.VH * k) + 'px';
  }
  // 진짜 전체 화면 (주소창 · 탭까지 숨김): 화면 더블클릭 · 메뉴 버튼 · F11
  function toggleFS() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }
  game.toggleFS = toggleFS;
  canvas.addEventListener('dblclick', () => { if (!holding()) toggleFS(); }); // 물건을 들고 있을 때는 클릭이 놓기라서 전체 화면 전환 안 함
  document.addEventListener('fullscreenchange', fit);
  game.api = { saveGame, start, banner, showStory, fadeIn, fadeOut, panel, closePanel, popup, openMenu, tryMove, freeAt, stepFx };
  game._step = step; game._render = render; game._inv = openInventory; game._use = use; game._new = (n) => { game.slot = n || 1; newGame2(); }; game._load = loadGame; // 점검용
  addEventListener('resize', fit); fit();
  requestAnimationFrame(frame);
})();
