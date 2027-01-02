// =====================================================================
// 괴물 「그것」: 밤마다 사냥하러 오고, 나를 배운다
//  · 자주 다니는 곳(열 지도) → 그 근처를 먼저 돌아다니고 길목에서 매복
//  · 자주 숨는 덤불·사물함 → 그곳부터 뒤짐 (2번 넘게 쓰면 끌어냄)
//  · 걸린 덫 → 같은 종류는 점점 피함
//  · 빛에 쫓겨날 때마다 → 빛에 익숙해짐 (횃불 → 램프 → 자외선 등이 필요)
//  · 미끼 소리 → 여러 번 속으면 무시
//  · 벽 → 부술수록 빨리 부숨
//  어둠 조각(작은 그림자): 어둠 속에서 기어 와서 정신력을 갉아먹음, 빛에 닿으면 사라짐
// =====================================================================
(function () {
  'use strict';
  const TS = G.TS, HC = 4; // 열 지도 한 칸 = 4×4 타일
  const MN = G.monster = {};

  MN.fresh = function (gen) {
    gen = gen || 1;
    return {
      gen, alive: false, x: 0, y: 0, mode: 'sleep', t: 0, dir: 1, frame: 0, stun: 0, path: [], pathT: 0, think: 0,
      stats: { speed: 72, stalk: 40, hear: 250, see: 135, tol: 0.25, smart: 1 }, // 몇 번을 다시 일어나도 처음 모습 · 처음 힘으로 (배운 것만 쌓임)
      mem: { heat: {}, hides: {}, traps: 0, lures: 0, breaks: 0, light: 0, hits: 0, catches: 0, nights: 0, said: {} },
      lastSeen: null, lastSeenT: -99, searchList: null, ambushT: 0
    };
  };
  const cellOf = (x, y) => { const cells = Math.ceil(G.world.N / HC); return Math.floor(y / TS / HC) * cells + Math.floor(x / TS / HC); };
  const cellXY = (k) => { const cells = Math.ceil(G.world.N / HC); return { x: ((k % cells) + 0.5) * HC * TS, y: (Math.floor(k / cells) + 0.5) * HC * TS }; };

  // 일지에 배운 것 적기 (한 번만)
  function learn(m, key, text) { if (m.mem.said[key]) return; m.mem.said[key] = 1; G.game.journal('!' + text); }

  // 플레이어 습관 기록 (매 초)
  MN.record = function (m, p, night, dt) {
    const k = cellOf(p.x, p.y); const h = m.mem.heat;
    h[k] = (h[k] || 0) + dt * (night ? 2 : 0.6);
    if (h[k] > 120) learn(m, 'heat', '그것이 네가 자주 다니는 길을 알아챘다. 늘 같은 길로 다니면 그 길목에서 기다린다.');
  };
  MN.decay = function (m) { const h = m.mem.heat; for (const k in h) { h[k] *= 0.92; if (h[k] < 0.5) delete h[k]; } }; // 하루마다 조금씩 잊음

  // 시야: 사이에 벽 · 나무 · 바위가 있으면 안 보임
  function los(ax, ay, bx, by) {
    const W = G.world; let x0 = Math.floor(ax / TS), y0 = Math.floor(ay / TS); const x1 = Math.floor(bx / TS), y1 = Math.floor(by / TS);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy, n = 0;
    let trees = 0;
    while (!(x0 === x1 && y0 === y1) && n++ < 80) {
      const d = W.def(x0, y0); if (d && (d.wallish || d.id === 'rock' || ((d.door || d.sdoor) && !(W.data.get(W.idx(x0, y0)) || {}).open))) return false;
      if (d && (d.id === 'tree' || d.id === 'cactus') && ++trees >= 3) return false; // 나무 한두 그루 사이로는 보임
      const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; }
    }
    return true;
  }
  MN.los = los;

  // 길찾기 (A*, 괴물 주변 70칸, 8방향): 장애물을 돌아가는 가장 짧은 길
  //  · 견딜 수 있는 빛은 장애물이 아님 (조금 돌아가도 되면 어두운 쪽을 고름)
  //  · 견디지 못할 빛만 벽처럼 피함 — 이미 그런 빛 속에 있으면 가장 빨리 빠져나가는 길을 찾음
  //  · 지은 벽 · 문은 부수는 시간만큼 비싼 길 (돌아가는 게 더 길면 부수고 지나감)
  function findPath(m, tx, ty) {
    const W = G.world, R = 35, ox = Math.floor(m.x / TS) - R, oy = Math.floor(m.y / TS) - R, S = R * 2 + 1, NN = S * S;
    const sx = R, sy = R, gx = G.clamp(Math.floor(tx / TS) - ox, 0, S - 1), gy = G.clamp(Math.floor(ty / TS) - oy, 0, S - 1);
    const hk = m.mode === 'chase' ? 0 : 0.45; // 손에 든 등불: 쫓을 때는 무시하고 덮침, 평소엔 조금 꺼림
    const tol = m.stats.tol + 0.05, flee = m.mode === 'flee';
    const avoidTrap = m.mem.traps >= 2 && Math.random() < Math.min(0.85, m.mem.traps * 0.3);
    const lightAt = (wx, wy) => G.light.at((wx + 0.5) * TS, (wy + 0.5) * TS, true, hk);
    const startLit = !flee && lightAt(ox + sx, oy + sy) > tol;
    // 칸 비용 (한 번만 계산): -1 = 못 지나감
    const cost = new Float32Array(NN).fill(NaN);
    const cellCost = (n) => {
      if (!isNaN(cost[n])) return cost[n];
      const nx = n % S, ny = (n / S) | 0, wx = ox + nx, wy = oy + ny, d = W.def(wx, wy); let c = 1;
      if (W.solid(wx, wy, 'monster')) { if (d && d.built) c += 6 + ((W.data.get(W.idx(wx, wy)) || {}).hp || 40) / 8; else return (cost[n] = -1); }
      if (avoidTrap && d && d.trap && !(W.data.get(W.idx(wx, wy)) || {}).shut) { learn(m, 'trap', '그것이 덫의 냄새를 익혔다. 같은 자리 덫은 피해 간다. 덫을 옮기거나 다른 방법을 써라.'); return (cost[n] = -1); }
      if (!flee && !(nx === gx && ny === gy)) {
        const L = lightAt(wx, wy);
        if (L > tol) { if (!startLit) return (cost[n] = -1); c += 40; } // 견디지 못할 빛
        else if (L > 0.05) c += L / Math.max(0.05, tol) * 0.8; // 견딜 수 있는 빛: 조금만 꺼림
      }
      return (cost[n] = c);
    };
    const g = new Float32Array(NN).fill(Infinity), prev = new Int32Array(NN).fill(-1), closed = new Uint8Array(NN);
    const H = (n) => { const dx = Math.abs(n % S - gx), dy = Math.abs(((n / S) | 0) - gy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    const heap = [], push = (n, f) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const pi = (i - 1) >> 1; if (heap[pi][0] <= heap[i][0]) break; [heap[pi], heap[i]] = [heap[i], heap[pi]]; i = pi; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let k = i; if (l < heap.length && heap[l][0] < heap[k][0]) k = l; if (r < heap.length && heap[r][0] < heap[k][0]) k = r; if (k === i) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; } } return top[1]; };
    const st = sy * S + sx, goal = gy * S + gx; g[st] = 0; push(st, H(st));
    let best = st, bh = H(st), it = 0;
    const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    while (heap.length && it++ < 6000) {
      const c = pop(); if (closed[c]) continue; closed[c] = 1;
      const h = H(c); if (h < bh) { bh = h; best = c; } if (c === goal) { best = c; break; }
      const cx = c % S, cy = (c / S) | 0;
      for (const [ddx, ddy, w] of DIRS) {
        const nx = cx + ddx, ny = cy + ddy; if (nx < 0 || ny < 0 || nx >= S || ny >= S) continue;
        const n = ny * S + nx; if (closed[n]) continue;
        const cc = cellCost(n); if (cc < 0) continue;
        if (ddx && ddy && (cellCost(cy * S + nx) < 0 || cellCost(ny * S + cx) < 0)) continue; // 모서리를 비스듬히 뚫고 가지 않음
        const ng = g[c] + w * cc; if (ng < g[n]) { g[n] = ng; prev[n] = c; push(n, ng + H(n)); }
      }
    }
    const cells = []; let c = best;
    while (c !== -1 && c !== st) { cells.unshift(c); c = prev[c]; }
    // 길 다듬기: 곧게 갈 수 있는 칸은 건너뜀 (계단처럼 꺾지 않고 사선 · 직선으로)
    const free = (n) => { const k = cellCost(n); return k >= 0 && k < 3; };
    const straight = (a, b) => {
      const ax = a % S + 0.5, ay = ((a / S) | 0) + 0.5, bx = b % S + 0.5, by = ((b / S) | 0) + 0.5, L = Math.hypot(bx - ax, by - ay), n = Math.ceil(L * 3);
      for (let i = 1; i < n; i++) { const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n; for (const [ex, ey] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) if (!free(Math.floor(y + ey) * S + Math.floor(x + ex))) return false; }
      return true;
    };
    const path = []; let from = st, i = 0;
    while (i < cells.length) {
      let j = i; while (j + 1 < cells.length && j - i < 12 && straight(from, cells[j + 1])) j++;
      if (!free(cells[j])) j = i; // 부술 벽 · 빛 속 칸은 그 칸 그대로 들름
      path.push({ x: (ox + cells[j] % S + 0.5) * TS, y: (oy + ((cells[j] / S) | 0) + 0.5) * TS }); from = cells[j]; i = j + 1;
    }
    return path;
  }

  // 밤이 되면 어둠 속 먼 곳에서 나타남
  MN.spawn = function (m, p) {
    for (let k = 0; k < 80; k++) {
      const a = Math.random() * 6.283, d = (16 + Math.random() * 10) * TS, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
      if (G.world.solid(tx, ty, 'monster') || G.light.srcAt(x, y) > 0.1) continue;
      m.x = x; m.y = y; m.alive = true; m.t = 0; m.path = []; m.stun = 0; m.mem.nights++;
      MN.emerge(m, x, y);
      return true;
    }
    return false;
  };
  MN.leave = function (m) { m.alive = false; m.mode = 'sleep'; };
  // 오염된 그림자: 땅의 그림자가 검게 번지고, 그 안에서 그것이 천천히 일어섬 (그동안은 움직이지 않음)
  MN.emerge = function (m, x, y, quick) {
    m.mode = 'emerge'; m.emT = m.emT0 = quick ? 1.2 : 2.6; m.pool = { x, y, t: 30 };
    const g = G.game, p = g && g.p; if (p) G.audio.play('growl', Math.hypot(x - p.x, y - p.y), G.clamp((x - p.x) / 200, -1, 1));
    if (g && !g.memory && !g.fac && !(g.story && g.story.poolSaid)) { if (g.story) g.story.poolSaid = true; setTimeout(() => g.journal && g.journal('!어둠 속 땅의 그림자가 먹물처럼 번지더니, 그 안에서 「그것」이 일어섰다. 오염된 그림자 — 그것은 거기서 생겨난다.', true), 400); }
  };

  // 습관 열 지도에서 다음에 갈 곳 고르기 (플레이어가 마지막으로 있던 곳 근처의 뜨거운 칸)
  function pickHabit(m, near) {
    const h = m.mem.heat; let best = null, bv = 0;
    for (const key in h) {
      const i = +key; if (h[i] < 8) continue;
      const c = cellXY(i), d = Math.hypot(c.x - near.x, c.y - near.y);
      if (d > 40 * TS) continue;
      const v = h[i] * (0.6 + Math.random() * 0.8) / (1 + d / (20 * TS));
      if (v > bv) { bv = v; best = c; }
    }
    return best;
  }

  MN.update = function (m, dt, game) {
    if (!m.alive) return;
    const p = game.p, W = G.world;
    m.t += dt; m.frame += dt * (m.mode === 'chase' ? 6 : 3);
    const d = Math.hypot(p.x - m.x, p.y - m.y), pan = G.clamp((m.x - p.x) / 200, -1, 1);
    // 갇힘
    if (m.mode === 'caged') return;
    if (m.pool) { m.pool.t -= dt; if (m.pool.t <= 0) m.pool = null; }
    if (m.mode === 'emerge') { m.emT -= dt; if (m.emT <= 0) m.mode = 'stalk'; return; }
    // 기절 · 덫
    if (m.stun > 0) { m.stun -= dt; if (m.stun <= 0) { m.mode = 'flee'; m.fleeT = 3; } return; }
    // 자외선: 타서 기절 + 흔적
    const uv = G.light.uvAt(m.x, m.y - 10);
    if (uv > 0.25) { m.stun = 2.5; game.dropTrace(m.x, m.y, 1); G.audio.play('growl', d, pan); learn(m, 'uv', '자외선 빛에 닿자 그것의 피부가 탔다. 자외선은 아직 견디지 못한다.'); return; }
    // 빛: 견딜 수 있는 것보다 밝으면 도망 (그리고 익숙해짐)
    const here = G.light.at(m.x, m.y - 10, true, m.mode === 'chase' ? 0 : 0.45); // 등불만으로는 쫓아오는 그것을 못 막음 (모닥불 · 램프 같은 지은 빛은 그대로)
    if (here > m.stats.tol && m.mode !== 'flee') {
      m.mode = 'flee'; m.fleeT = 2.5; m.mem.light++;
      m.stats.tol = Math.min(0.88, m.stats.tol + 0.018);
      G.audio.play('growl', d, pan);
      if (m.stats.tol > 0.42) learn(m, 'tol1', '그것이 횃불 빛에 익숙해지기 시작했다. 더 밝은 빛이 필요하다.');
      if (m.stats.tol > 0.62) learn(m, 'tol2', '그것은 이제 모닥불 정도로는 물러서지 않는다. 기름 램프를 세워라.');
      if (m.stats.tol > 0.8) learn(m, 'tol3', '그것은 거의 모든 빛을 견딘다. 자외선 등만이 남았다.');
    }
    // 생각 (0.4초마다)
    m.think -= dt;
    if (m.think <= 0) {
      m.think = 0.4;
      const lit = G.light.at(p.x, p.y, true);
      const seen = !p.hidden && d < m.stats.see * (0.35 + lit * 1.3) && los(m.x, m.y - 12, p.x, p.y - 8);
      const heard = p.noise > 0 && d < m.stats.hear * p.noise;
      // 어둠 속 등불은 나무 너머로도 멀리서 보인다 → 그쪽으로 다가옴 (쫓지는 않음)
      const glow = p.lan.on && p.lan.fuel > 0 && !p.hidden && d < (24 + m.gen * 4) * TS;
      if (glow && !seen && m.mode !== 'chase' && m.mode !== 'flee') { const err = d / TS * 0.15 * TS; m.lastSeen = { x: p.x + (Math.random() - 0.5) * err * 2, y: p.y + (Math.random() - 0.5) * err * 2 }; m.lastSeenT = m.t; if (m.mode === 'stalk' && Math.random() < 0.5) m.target = m.lastSeen; if (m.mem.nights >= 2) learn(m, 'glow', '그것은 어둠 속에서 등불 빛을 보고 따라온다. 빛은 지켜 주지만, 내 자리도 알려 준다.'); }
      if (seen || heard) { m.lastSeen = { x: p.x, y: p.y }; m.lastSeenT = m.t; if (m.mode !== 'chase' && m.mode !== 'flee' && m.mode !== 'break') { m.mode = 'chase'; if (d < 200 && m.t - (m._stingT || -99) > 12) { m._stingT = m.t; G.audio.play('stinger', d, pan); game.jolt = 1; game.shake = 5; } else G.audio.play('growl', d, pan); } }
      // 소음 미끼
      if (m.mode !== 'chase' && game.lure && m.t - (m._lureT || -99) > 8) {
        const L = game.lure, ld = Math.hypot(L.x - m.x, L.y - m.y);
        if (ld < m.stats.hear * 1.6) {
          m._lureT = m.t;
          if (m.mem.lures >= 3 && Math.random() < 0.7) learn(m, 'lure', '그것은 이제 미끼 소리에 속지 않는다. 미끼를 쓸수록 무시한다.');
          else { m.mode = 'lure'; m.target = { x: L.x, y: L.y }; m.mem.lures++; }
        }
      }
      if (m.mode === 'chase' && m.t - m.lastSeenT > 7) { m.mode = 'search'; m.searchList = null; m.target = m.lastSeen; m.t0 = m.t; }
      if (m.mode === 'search' && m.t - m.t0 > 30) m.mode = 'stalk';
      // 목표 정하기
      if (m.mode === 'chase') m.target = p.hidden ? (m.lastSeen || m.target) : { x: p.x, y: p.y }; // 숨으면 마지막으로 본 곳까지만 안다
      else if (m.mode === 'flee') {
        let bx = 0, by = 0; for (const s of G.light.list) { const k = Math.hypot(s.x - m.x, s.y - m.y); if (k < s.r * 1.3) { bx += (m.x - s.x) / (k + 1); by += (m.y - s.y) / (k + 1); } }
        const L = Math.hypot(bx, by) || 1; m.target = { x: m.x + bx / L * 6 * TS, y: m.y + by / L * 6 * TS };
      } else if (m.mode === 'search') {
        // 숨을 곳 뒤지기: 자주 숨던 곳부터
        if (!m.searchList) {
          const c = m.lastSeen || { x: p.x, y: p.y }, list = [];
          const cx = Math.floor(c.x / TS), cy = Math.floor(c.y / TS);
          for (let y = cy - 10; y <= cy + 10; y++) for (let x = cx - 10; x <= cx + 10; x++) { const dd = W.def(x, y); if (dd && dd.hide) { const key = x + ',' + y; list.push({ x: (x + 0.5) * TS, y: (y + 1) * TS, key, score: (m.mem.hides[key] || 0) * 30 - Math.hypot(x - cx, y - cy) }); } }
          list.sort((a, b) => b.score - a.score); m.searchList = list.slice(0, 6);
        }
        if (!m.target || Math.hypot(m.target.x - m.x, m.target.y - m.y) < 10) {
          const nx = m.searchList.shift();
          if (nx) m.target = nx; else { m.mode = 'stalk'; m.target = null; }
          // 숨은 곳 확인
          if (nx && p.hidden && p.hideKey === nx.key) m.checkHide = nx;
        }
        if (m.checkHide && Math.hypot(m.checkHide.x - m.x, m.checkHide.y - m.y) < 18) {
          const k = m.checkHide.key, times = m.mem.hides[k] || 0;
          if (p.hidden && p.hideKey === k && (times >= 2 || Math.random() < 0.25 * m.stats.smart)) { game.unhide(true); m.mode = 'chase'; learn(m, 'hide', '그것이 네가 자주 숨는 곳을 기억했다. 같은 곳에 계속 숨으면 끌려 나온다.'); }
          m.checkHide = null;
        }
      } else if (m.mode === 'stalk' || m.mode === 'ambush' || m.mode === 'lure') {
        if (m.mode === 'lure' && m.target && Math.hypot(m.target.x - m.x, m.target.y - m.y) < 20) { m.mode = 'stalk'; m.target = null; }
        if (m.mode === 'ambush') { m.ambushT -= 0.4; if (m.ambushT <= 0) { m.mode = 'stalk'; m.target = null; } }
        m.retarget = (m.retarget || 0) - 0.4;
        if (m.mode === 'stalk' && (!m.target || m.retarget <= 0 || Math.hypot(m.target.x - m.x, m.target.y - m.y) < 14)) {
          m.retarget = d > 12 * TS ? 2.5 : 6;
          // 그것은 내가 대충 어디 있는지 안다: 밤이 깊을수록 범위를 좁혀 옴
          const rr = Math.max(2, 9 - m.t / 6) * TS, a = Math.random() * 6.283;
          const base = p.hidden ? (m.lastSeen || { x: m.x, y: m.y }) : p, rr2 = p.hidden ? rr + 6 * TS : rr; // 숨어 있으면 내 자리를 모름: 마지막으로 본 곳 근처를 헤맴
          const near = m.lastSeen && m.t - m.lastSeenT < 20 ? m.lastSeen : { x: base.x + Math.cos(a) * rr2 * Math.random(), y: base.y + Math.sin(a) * rr2 * Math.random() };
          const hab = pickHabit(m, near);
          if (hab && Math.random() < 0.35 + m.stats.smart * 0.12) { m.target = hab; if (m.stats.smart >= 2 && Math.random() < 0.4) { m.mode = 'ambush'; m.ambushT = 18; learn(m, 'ambush', '그것이 네가 자주 지나가는 길목에 숨어 기다리기 시작했다.'); } }
          else m.target = near;
        }
      }
      // 회상 속: 나만이 아니라 대원들도 노림 (가장 가까운 사람에게 다가감)
      if (game.memory && G.memory.prey && m.mode !== 'flee' && m.mode !== 'lure') { const q = G.memory.prey(m, p); if (q) { m.target = { x: q.x, y: q.y }; if (m.mode === 'search') m.mode = 'stalk'; } }
      // 길 다시 찾기
      if (m.target) { m.path = findPath(m, m.target.x, m.target.y); }
    }
    // 이동
    if (m.mode === 'ambush' && m.target && Math.hypot(m.target.x - m.x, m.target.y - m.y) < 12) { /* 길목에서 가만히 */ }
    else if (m.path.length) {
      const nx = m.path[0], tx = Math.floor(nx.x / TS), ty = Math.floor(nx.y / TS), dd = W.def(tx, ty);
      // 막힌 지은 것: 부수기
      if (dd && dd.built && W.solid(tx, ty, 'monster')) {
        m.mode === 'break' || (m._prevMode = m.mode); m.mode = 'break';
        const dt0 = W.data.get(W.idx(tx, ty)); m.breakT = (m.breakT || 0) - dt;
        if (m.breakT <= 0) { m.breakT = 0.6; dt0.hp -= 8 + m.mem.breaks * 2 + m.stats.smart * 2; G.audio.play('bang', Math.hypot(nx.x - p.x, nx.y - p.y), pan); game.shake = 2; }
        if (dt0.hp <= 0) { W.remove(tx, ty); m.mem.breaks++; m.mode = m._prevMode || 'stalk'; if (m.mem.breaks >= 3) learn(m, 'break', '그것이 벽을 부수는 법을 익혔다. 벽만으로는 오래 못 버틴다.'); }
      } else {
        if (m.mode === 'break') m.mode = m._prevMode || 'stalk';
        const lunge = m.mode === 'chase' && d < 4 * TS ? 1.35 : 1; // 가까워지면 확 덮침
        const far = m.mode !== 'chase' && m.mode !== 'flee' && m.mode !== 'ambush' && d > 12 * TS; // 멀리 떨어지면 안 보이는 곳에서 빠르게 따라붙음
        const sp = Math.min((m.mode === 'chase' || m.mode === 'flee' || far ? m.stats.speed * (far ? 1.15 : 1) : m.stats.stalk) * (m.mode === 'flee' ? 1.2 : 1) * lunge, m.mode === 'flee' || far ? 1e9 : MN.MAXSP); // 보이는 데서는 걷는 사람보다 조금 느림
        const dx = nx.x - m.x, dy = nx.y - m.y, L = Math.hypot(dx, dy);
        if (L < 2) m.path.shift(); else { m.x += dx / L * Math.min(L, sp * dt); m.y += dy / L * Math.min(L, sp * dt); m.dir = dx < 0 ? -1 : 1; }
        // 덫 밟기
        const cx = Math.floor(m.x / TS), cy = Math.floor(m.y / TS), cd = W.def(cx, cy);
        if (cd && cd.trap) { const td = W.data.get(W.idx(cx, cy)); if (td && !td.shut) { td.shut = true; m.stun = 6; m.mem.traps++; if (G.game.ach && !G.game.memory) G.game.ach('trap'); m.mode = 'trapped'; G.audio.play('snap', d, pan); G.audio.play('growl', d, pan); game.dropTrace(m.x, m.y, 1); game.journal('그것이 덫에 걸렸다! 잠깐 움직이지 못한다.'); } }
        if (cd && cd.cage) { const ci = W.idx(cx, cy), cdt = W.data.get(ci) || {}; cdt.used = true; W.data.set(ci, cdt); m.mode = 'caged'; game.captured(m, cx, cy); return; } // 한 번 그것을 가둔 감옥은 다시 거둘 수 없음
      }
    }
    if (m.mode === 'flee') { m.fleeT -= dt; if (m.fleeT <= 0) m.mode = m.lastSeen && m.t - m.lastSeenT < 10 ? 'search' : 'stalk'; m.searchList = null; m.t0 = m.t; }
    // 끼임 감지: 움직여야 하는데 2초 동안 거의 안 움직였으면 → 직접 빠져나오기, 그래도 안 되면 어둠 속으로 사라졌다 다른 곳에 나타남
    m.chkT = (m.chkT || 0) - dt;
    if (m.chkT <= 0) {
      m.chkT = 2;
      const moved = m.chkX == null ? 99 : Math.hypot(m.x - m.chkX, m.y - m.chkY);
      const shouldMove = m.mode !== 'ambush' && m.mode !== 'break' && m.mode !== 'caged' && m.mode !== 'trapped' && m.stun <= 0 && (m.path.length > 0 || here > m.stats.tol); // 갈 길이 남았거나 빛 속에 있는데 제자리면 낀 것
      m.stuck = shouldMove && moved < 6 ? (m.stuck || 0) + 2 : 0;
      m.chkX = m.x; m.chkY = m.y;
      if (m.stuck >= 4) { game.puff(m.x, m.y - 10); m.stuck = 0; m.path = []; if (MN.spawn(m, p)) { m.mem.nights--; m.emT = m.emT0 = 1.2; } else m.mode = 'stalk'; m.target = null; }
    }
    if (m.stuck >= 2 && !m.path.length) { // 길이 없으면 빛 반대쪽(또는 목표 쪽)으로 그냥 밀고 나감
      let vx = 0, vy = 0;
      for (const s of G.light.list) { if (s.vis) continue; const k = Math.hypot(s.x - m.x, s.y - m.y); if (k < s.r * 1.2) { vx += (m.x - s.x) / (k + 1); vy += (m.y - s.y) / (k + 1); } }
      if (!vx && !vy && m.target) { vx = m.target.x - m.x; vy = m.target.y - m.y; }
      const L = Math.hypot(vx, vy); if (L > 0) { const nx2 = m.x + vx / L * m.stats.stalk * dt, ny2 = m.y + vy / L * m.stats.stalk * dt; if (!W.solid(Math.floor(nx2 / TS), Math.floor(ny2 / TS), 'monster')) { m.x = nx2; m.y = ny2; m.dir = vx < 0 ? -1 : 1; } }
    }
    // 발소리 · 숨소리
    m.stepT = (m.stepT || 0) - dt;
    if (m.stepT <= 0) { m.stepT = m.mode === 'chase' ? 0.32 : 0.55; if (m.path.length && m.mode !== 'ambush') { m.stepN = (m.stepN || 0) + 1; G.audio.play('step', d, pan); if (m.gen >= 2 && m.stepN % 2 === 0) setTimeout(() => G.audio.play('drag', d, pan), 140); } } // 2세대부터: 도윤처럼 왼발을 끎
    m.brT = (m.brT || 0) - dt;
    if (m.brT <= 0) { m.brT = 3 + Math.random() * 3; if (d < 160) G.audio.play('breath', d, pan); }
    // 속삭임 · 관절 꺾이는 소리 (가까이서 노릴 때)
    m.wsT = (m.wsT || 4) - dt;
    if (m.wsT <= 0) { m.wsT = 5 + Math.random() * 6; if (d < 260 && m.mode !== 'chase') { if (d > 50 && G.game.isNight() && Math.random() < 0.55) G.game.voice(m, d, pan); else G.audio.play(Math.random() < 0.5 ? 'whisper' : 'twitch', d, pan); } }
    // 경련 (가끔 고개가 꺾임)
    m.twitch = Math.max(0, (m.twitch || 0) - dt);
    if (m.twitch <= 0 && Math.random() < dt * 0.35) { m.twitch = 0.35; if (d < 200) G.audio.play('twitch', d, pan); }
    // 잡기
    const talk0 = G.game.fac ? G.facility.talking() : G.game.memory ? G.memory.talking() : false; // 중요한 대화 중엔 잡지 않음
    m.talkGrace = talk0 ? 1.5 : Math.max(0, (m.talkGrace || 0) - dt); const talk = talk0 || m.talkGrace > 0; // 대화가 끝나도 1.5초는 도망칠 틈
    if (d < 17 && !p.hidden && m.mode !== 'flee' && !p.dead && !W.indoor(p) && !(G.game.fac && G.facility.inRoom && G.facility.inRoom(p)) && !talk) { // 방(집 안)에 있으면 못 잡음
      game.caught(m);
      m.mode = 'flee'; m.fleeT = 6; m.mem.catches++;
    }
    if (game.memory && G.memory.npcNear && m.mode !== 'flee') { const k = G.memory.npcNear(m, 17); if (k) { G.memory.npcCaught(k, m); m.mode = 'flee'; m.fleeT = 6; } }
  };

  // 그리기: 쫓을 때는 네 발로 기어 옴 · 가끔 고개가 꺾임 · 가까우면 팔을 벌림
  function pose(m, p) {
    const d = Math.hypot(p.x - m.x, p.y - m.y);
    if (m.mode === 'chase' || (m.mode === 'flee' && m.stun <= 0)) return { crawl: true, f: Math.floor(m.frame) % 2 };
    if (m.twitch > 0) return { f: 2 };
    if (d < 40 || m.mode === 'break') return { f: 3 };
    if (!m.path.length || m.mode === 'ambush') return { f: m.t % 4 < 0.3 ? 2 : 0 };
    return { f: Math.floor(m.frame) % 2 };
  }
  MN.draw = function (m, ctx, camX, camY, t) {
    if (!m.alive) return;
    const set = MN.sprites(1), ps = pose(m, G.game.p), K = G.K;
    const s = ps.crawl ? set.crawl[ps.f] : set.stand[ps.f], sw = G.sw(s), sh = G.sh(s); // 고해상도 그림: 반 크기로 찍음
    // 벽 옆에 서면 넓은 몸(다리)이 벽을 파고들어 보임 → 그림만 벽 반대쪽으로 살짝 밀어서 그림 (판정 위치는 그대로)
    const W = G.world, hw = (ps.crawl ? 17 : 13), ty = Math.floor(m.y / TS);
    const solidX = (x) => W.solid(Math.floor(x / TS), ty, 'monster') || W.solid(Math.floor(x / TS), ty - 1, 'monster');
    let want = 0;
    const L = solidX(m.x - hw), R = solidX(m.x + hw);
    if (L && !R) want = (Math.floor((m.x - hw) / TS) + 1) * TS + hw - m.x;
    else if (R && !L) want = Math.floor((m.x + hw) / TS) * TS - hw - m.x;
    want = Math.max(-TS * 0.6, Math.min(TS * 0.6, want));
    m.ox = (m.ox || 0) + (want - (m.ox || 0)) * 0.25;
    const X = Math.round((m.x + m.ox) * K - camX - sw / 2), Y = Math.round(m.y * K - camY - sh + 3);
    if (m.pool) { // 오염된 그림자 (바닥에 번진 검은 웅덩이)
      const P = m.pool, k = Math.max(0, Math.min(1, (30 - P.t) / 1.5) * Math.min(1, P.t / 6)), px0 = Math.round(P.x * K - camX), py0 = Math.round(P.y * K - camY);
      for (let i = 0; i < 3; i++) { ctx.fillStyle = `rgba(6,2,10,${0.35 * k})`; ctx.beginPath(); ctx.ellipse(px0, py0, Math.max(0.5, (22 - i * 6) * k + Math.sin(t * 3 + i) * 1.5), Math.max(0.5, (9 - i * 2) * k), 0, 0, 6.283); ctx.fill(); }
    }
    if (m.mode === 'emerge') { // 웅덩이에서 아래부터 솟아오름
      const q = 1 - m.emT / m.emT0, h = Math.max(1, Math.round(sh * q));
      ctx.save(); ctx.beginPath(); ctx.rect(X - 20, Y + sh - h, sw + 40, h); ctx.clip();
      ctx.globalAlpha = 0.5 + q * 0.5; ctx.drawImage(s, X, Y + Math.round((1 - q) * 8), sw, sh); ctx.restore(); m._eye = null; return;
    }
    ctx.save(); if (m.dir < 0) { ctx.translate(X * 2 + sw, 0); ctx.scale(-1, 1); }
    if (m.mode === 'caged') ctx.globalAlpha = 0.8;
    // 몸 주위 일렁이는 어둠
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; for (let i = 0; i < 6; i++) ctx.fillRect(X + Math.random() * sw, Y + Math.random() * sh, 2, 2);
    ctx.drawImage(s, X, Y, sw, sh); ctx.restore();
    m._eye = { crawl: ps.crawl, f: ps.f };
  };
  // 어둠을 뚫고 보이는 눈 (빛이 없어도 가까우면 보임)
  MN.drawEyes = function (m, ctx, camX, camY, p) {
    if (!m.alive || m.mode === 'caged' || m.mode === 'emerge') return;
    const d = Math.hypot(p.x - m.x, p.y - m.y); if (d > 190) return;
    const a = G.clamp(1 - d / 190, 0, 1) * (m.mode === 'chase' ? 1 : 0.75) * (Math.random() < 0.04 ? 0 : 1); // 가끔 깜빡임
    const K = G.K, e = m._eye || {}, dir = m.dir < 0 ? -1 : 1;
    const X = Math.round((m.x + (m.ox || 0)) * K - camX), Y = Math.round(m.y * K - camY);
    const col = `rgba(255,150,180,${a})`, glow = `rgba(255,90,130,${a * 0.25})`;
    // 그림에 기록해 둔 눈 위치 (좌우 뒤집기 반영)
    const set = MN.sprites(1), s = e.crawl ? set.crawl[e.f || 0] : set.stand[e.f || 0], pts = (e.crawl ? set.eyes.crawl : set.eyes.stand)[e.f || 0] || [];
    const sw = G.sw(s), sh = G.sh(s), X0 = Math.round((m.x + (m.ox || 0)) * K - camX - sw / 2), Y0 = Math.round(m.y * K - camY - sh + 3);
    for (const [ox, oy] of pts) { const ex = dir > 0 ? X0 + ox : X0 + sw - 1 - ox, ey = Y0 + oy; ctx.fillStyle = glow; ctx.fillRect(ex - 1, ey - 1, 3, 3); ctx.fillStyle = col; ctx.fillRect(ex, ey, 1, 1); }
  };
  const sprCache = {};
  MN.MAXSP = 43; // 사람 걸음 46 · 뛰기 78
  MN.sprites = (gen) => sprCache[gen] || (sprCache[gen] = G.spr.monster(gen));

  // ---------------- 어둠 조각 (작은 그림자) ----------------
  MN.crawlers = [];
  MN.updateCrawlers = function (game, dt, night) {
    const p = game.p, list = MN.crawlers;
    const want = night ? Math.min(4 + game.monster.gen + Math.floor(game.day / 2), 12) : 0;
    if (list.length < want && Math.random() < dt * 0.4) {
      const a = Math.random() * 6.283, d = 14 * TS + Math.random() * 8 * TS, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (!G.world.solid(Math.floor(x / TS), Math.floor(y / TS)) && G.light.at(x, y) < 0.15) list.push({ x, y, f: 0, hp: 1 });
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i]; c.f += dt * 6;
      const lt = G.light.at(c.x, c.y);
      if (lt > 0.45 || !night) { game.puff(c.x, c.y); list.splice(i, 1); continue; } // 빛에 닿으면 사라짐
      const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
      const pl = G.light.at(p.x, p.y);
      let vx = 0, vy = 0;
      if (pl < 0.35 && !p.hidden) { vx = dx / d * 30; vy = dy / d * 30; } // 플레이어가 어둠 속이면 다가옴
      else if (d < 5 * TS) { vx = -dx / d * 14; vy = -dy / d * 14; } else { vx = (Math.random() - 0.5) * 20; vy = (Math.random() - 0.5) * 20; }
      const nx = c.x + vx * dt, ny = c.y + vy * dt;
      if (!G.world.solid(Math.floor(nx / TS), Math.floor(ny / TS))) { c.x = nx; c.y = ny; }
      if (G.light.at(c.x, c.y) > 0.45) continue;
      if (d < 9 && !p.hidden) { p.sanity = Math.max(0, p.sanity - 18); p.hp -= 4; game.hurt(); game.puff(c.x, c.y); list.splice(i, 1); continue; }
      if (Math.random() < dt * 0.3 && d < 140) G.audio.play('crawl', d, G.clamp((c.x - p.x) / 200, -1, 1));
    }
  };
  MN.drawCrawlers = function (ctx, camX, camY) {
    for (const c of MN.crawlers) { const s = G.spr.crawler[Math.floor(c.f) % 2]; ctx.drawImage(s, Math.round(c.x * G.K - camX - 11), Math.round(c.y * G.K - camY - 12)); }
  };
  MN.drawCrawlerEyes = function (ctx, camX, camY) {
    ctx.fillStyle = 'rgba(200,140,255,0.9)';
    for (const c of MN.crawlers) { const X = Math.round(c.x * G.K - camX - 11), Y = Math.round(c.y * G.K - camY - 12); ctx.fillRect(X + 8, Y + 6, 1, 1); ctx.fillRect(X + 13, Y + 6, 1, 1); }
  };
})();
