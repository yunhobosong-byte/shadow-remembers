// 업적 — 세이브 슬롯과 상관없이 이 기기에 한 번 따면 계속 남음 (나중에 스팀 업적 ID와 1:1로 연결)
(() => {
  const KEY = 'shadow_ach_v1';
  const LIST = [
    { id: 'c4rescue', name: '붉은 연막', desc: '구조를 기다렸다. 내려온 것은 청소부였다.' },
    { id: 'c4m06', name: 'M-06', desc: '격리동에서 눈을 떴다.' },
    { id: 'c4cells', name: '수용동 순회', desc: 'B4의 격리실을 모두 들여다봤다.' },
    { id: 'c4seven', name: '일곱', desc: '창에 쓰인 숫자를 봤다.' },
    { id: 'c4kid', name: '혼자 나오지 마라', desc: 'M-07을 데리고 나왔다.' },
    { id: 'c4hieut', name: 'ㅎ', desc: '검사 기록실에서 서명을 찾았다.' },
    { id: 'c4medic', name: '연구직 서도현', desc: 'B2에서 의무관을 만났다.' },
    { id: 'c4board', name: '정리 진행률', desc: '정리과의 화이트보드를 봤다.' },
    { id: 'c4voice', name: '나는 보낸 적이 없어', desc: '가짜 방송에 속지 않았다.' },
    { id: 'c4radio', name: '옛 채널', desc: '무전 너머의 목소리를 확인했다.' },
    { id: 'c4han', name: '대장', desc: '한서진이 돌아왔다.' },
    { id: 'c4flash', name: '눈부심', desc: '섬광탄을 처음 던졌다.' },
    { id: 'c4caught', name: '보안 등급 상승', desc: '격리동에서 들켰다.' },
    { id: 'c4together', name: '같이', desc: '아이와 함께 승강기에 탔다.' },
    { id: 'c4alone', name: '혼자', desc: '혼자 승강기에 탔다.' },
    { id: 'c4flyer', name: '가스로 죽지 않았습니다', desc: '거리의 전단을 읽었다.' },
    { id: 'c4end', name: '격리동', desc: '제4장을 끝냈다.' },
    { id: 'c4shadow', name: '0.3초', desc: '그림자가 일어섰다.' },
    { id: 'c5road', name: '하행선', desc: '그것이 걸어간 길을 따라 고속도로로 나섰다.' },
    { id: 'c5spread', name: '시속 4km', desc: '현상 전선의 확산 기록을 읽었다.' },
    { id: 'c5toll', name: '사백 열두 대', desc: '요금소 통과 기록을 봤다.' },
    { id: 'c5aunt', name: '거꾸로 간 사람', desc: '이모의 쪽지를 찾았다.' },
    { id: 'c5end', name: '청하시', desc: '제5장을 끝냈다.' },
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
    { id: 'mine', name: '무월 광업소', desc: '산자락의 폐광산을 찾았다.' },
    { id: 'gold', name: '가장 깊은 곳', desc: '막장에서 금을 캤다.' },
    { id: 'radio', name: '잡음 너머', desc: '새벽 무전기에서 사람 목소리를 들었다.' },
    { id: 'notes10', name: '조각들', desc: '기록 조각을 10개 모았다.' },
    { id: 'notesAll', name: '전부', desc: '기록 조각을 모두 모았다.' },
    { id: 'gen1', name: '첫 번째 감옥', desc: '「그것」을 처음으로 빛 감옥에 가뒀다.' },
    { id: 'gen2', name: '두 번째 감옥', desc: '다시 일어선 「그것」을 두 번째로 가뒀다.', secret: true },
    { id: 'gen3', name: '세 번째 감옥', desc: '「그것」을 세 번째로 가뒀다.', secret: true },
    { id: 'memory', name: '돌아온 이름들', desc: '무월리에 들어온 날을 끝까지 기억해 냈다.', secret: true },
    { id: 'untouched', name: '닿지 않은 손', desc: '한 번도 잡히지 않고 처음으로 「그것」을 가뒀다.', secret: true },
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
