// =====================================================================
// 마우스 커서: 픽셀로 그린 커서 세 가지 (기본 화살표 · 누를 수 있는 곳 · 조준)
//  화살표는 낡은 뼈빛 + 검은 테두리 + 끝에 핏빛 한 점, 누를 곳에선 등불처럼 주황으로 달아오름
// =====================================================================
(function () {
  'use strict';
  const PX = 2; // 한 점 = 실제 2픽셀
  function make(rows, pal) {
    const h = rows.length, w = Math.max(...rows.map((r) => r.length));
    const c = document.createElement('canvas'); c.width = w * PX; c.height = h * PX;
    const x = c.getContext('2d');
    for (let y = 0; y < h; y++) for (let X = 0; X < rows[y].length; X++) {
      const col = pal[rows[y][X]]; if (!col) continue;
      x.fillStyle = col; x.fillRect(X * PX, y * PX, PX, PX);
    }
    return c.toDataURL();
  }
  const ARROW = [
    'o',
    'oo',
    'oro',
    'owro',
    'owwro',
    'owwsro',
    'owwwsro',
    'owwwwsro',
    'owwwwssro',
    'owwwwwssro',
    'owwwwsoooo',
    'owwowso',
    'owo owso',
    'oo  owso',
    'o    owso',
    '     owo',
    '      o'
  ];
  const base = { o: '#07060a', w: '#d8cfb8', s: '#8e8470', r: '#7a1e22' };
  const hot = { o: '#07060a', w: '#ffd98a', s: '#c9822e', r: '#e8503a' };
  const CROSS = [
    '    ooo    ',
    '    oro    ',
    '    o o    ',
    '           ',
    'ooo  o  ooo',
    'or  ooo  ro',
    'ooo  o  ooo',
    '           ',
    '    o o    ',
    '    oro    ',
    '    ooo    '
  ];
  // 조준 표시는 검은 테두리 안에 밝은 선이 보이게 한 번 더 그림
  function makeCross() {
    const c = document.createElement('canvas'), n = 11; c.width = c.height = n * PX; const x = c.getContext('2d');
    const dot = (X, Y, col) => { x.fillStyle = col; x.fillRect(X * PX, Y * PX, PX, PX); };
    for (let y = 0; y < n; y++) for (let X = 0; X < n; X++) if (CROSS[y][X] === 'o' || CROSS[y][X] === 'r') dot(X, y, '#07060a');
    for (const [X, Y] of [[5, 1], [5, 2], [5, 8], [5, 9], [1, 5], [2, 5], [8, 5], [9, 5], [5, 5]]) dot(X, Y, Y === 5 && X === 5 ? '#e8503a' : '#e8c35a');
    return c.toDataURL();
  }
  const A = make(ARROW, base), H = make(ARROW, hot), X = makeCross();
  G.CUR = { arrow: `url(${A}) 0 0, default`, hot: `url(${H}) 0 0, pointer`, cross: `url(${X}) 11 11, crosshair` };
  const st = document.createElement('style');
  st.textContent = `
html, body, canvas, #game { cursor: ${G.CUR.arrow}; }
button, .slot, .nlist .row, #story, #evidence, a, [onclick] { cursor: ${G.CUR.hot}; }
button:disabled, .slot.res, .slot.empty, .nlist .row.lock { cursor: ${G.CUR.arrow}; }
input, textarea { cursor: text; }`;
  document.head.appendChild(st);
})();
