// 업적 — 세이브 슬롯과 상관없이 이 기기에 한 번 따면 계속 남음 (나중에 스팀 업적 ID와 1:1로 연결)
(() => {
  const KEY = 'shadow_ach_v1';
  const LIST = [
    { id: 'fire', name: '첫 불씨', desc: '모닥불을 처음 피웠다.' },
    { id: 'night1', name: '첫 밤', desc: '첫 밤을 넘기고 아침을 맞았다.' },
    { id: 'day7', name: '일주일', desc: '7일째 아침까지 살아남았다.' },
    { id: 'day30', name: '한 달', desc: '30일째 아침까지 살아남았다.' },
    { id: 'wall10', name: '요새', desc: '벽을 10개 세웠다.' },
    { id: 'trap', name: '덫', desc: '「그것」의 다리가 덫에 물렸다.' },
    { id: 'stab', name: '반격', desc: '창으로 「그것」을 찔렀다.' },
    { id: 'hide', name: '숨죽임', desc: '숨은 채로, 「그것」이 바로 곁을 지나갔다.' },
    { id: 'biomes', name: '끝없는 땅', desc: '사막과 설원을 모두 밟았다.' },
    { id: 'village', name: '무월리', desc: '폐허가 된 마을을 찾았다.' },
    { id: 'radio', name: '잡음 너머', desc: '새벽 무전기에서 사람 목소리를 들었다.' },
    { id: 'notes10', name: '조각들', desc: '기록 조각을 10개 모았다.' },
    { id: 'notesAll', name: '전부', desc: '기록 조각을 모두 모았다.' },
    { id: 'gen1', name: '첫 번째 감옥', desc: '1세대 「그것」을 빛 감옥에 가뒀다.' },
    { id: 'gen2', name: '두 번째 감옥', desc: '2세대 「그것」을 가뒀다.', secret: true },
    { id: 'gen3', name: '세 번째 감옥', desc: '3세대 「그것」을 가뒀다.', secret: true },
    { id: 'memory', name: '돌아온 이름들', desc: '무월리에 들어온 날을 끝까지 기억해 냈다.', secret: true },
    { id: 'untouched', name: '닿지 않은 손', desc: '한 번도 잡히지 않고 1세대 「그것」을 가뒀다.', secret: true },
  ];
  let got = {};
  try { got = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { got = {}; }
  const Ach = G.ach = { LIST, has: (id) => !!got[id] };
  let q = [], showing = false;
  function toast() {
    if (showing || !q.length) return;
    const a = q.shift(), el = document.getElementById('ach-toast'); if (!el) return;
    showing = true;
    el.querySelector('.an').textContent = a.name; el.querySelector('.ad').textContent = a.desc;
    el.classList.remove('hidden'); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    if (G.audio && G.audio.play) G.audio.play('pick');
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => { el.classList.add('hidden'); showing = false; toast(); }, 500); }, 3800);
  }
  Ach.unlock = function (id) {
    if (got[id]) return false; const a = LIST.find((x) => x.id === id); if (!a) return false;
    got[id] = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(got)); } catch (e) { /* 저장 못 해도 게임은 계속 */ }
    q.push(a); toast(); return true;
  };
  // 카운트형 (벽 개수 등)
  Ach.count = function (key, n, goal, id) {
    got._c = got._c || {}; got._c[key] = (got._c[key] || 0) + n;
    try { localStorage.setItem(KEY, JSON.stringify(got)); } catch (e) { /* 무시 */ }
    if (got._c[key] >= goal) Ach.unlock(id);
  };
  Ach.html = function () {
    const n = LIST.filter((a) => got[a.id]).length;
    let h = `<h2>업적 <span class="cost">${n}/${LIST.length}</span></h2><div class="ach-list">`;
    for (const a of LIST) {
      const on = !!got[a.id], hide = a.secret && !on;
      const when = on ? new Date(got[a.id]).toLocaleDateString('ko-KR') : '';
      h += `<div class="ach ${on ? 'on' : ''}"><div class="ai">${on ? '◆' : '◇'}</div><div><div class="an">${hide ? '???' : a.name}</div><div class="ad">${hide ? '아직 드러나지 않은 기록' : a.desc}</div></div><div class="aw">${when}</div></div>`;
    }
    return h + '</div><div class="menu-col"><button id="ach-back">돌아가기</button></div>';
  };
})();
