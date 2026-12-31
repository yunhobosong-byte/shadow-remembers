// =====================================================================
// 소리 (전부 합성): 괴물 발소리 · 숨소리 · 심장 소리 · 바람 · 도끼질 · 덫 · 비명
//  거리와 방향에 따라 크기와 좌우가 달라짐 → 소리로 괴물 위치를 짐작
// =====================================================================
(function () {
  'use strict';
  const A = G.audio = { on: true };
  let C = null, master = null, wind = null;
  A.init = function () {
    if (C) { if (C.state === 'suspended') C.resume(); return; }
    try { C = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = C.createGain(); master.gain.value = A.vol; master.connect(C.destination);
    // 바람 (계속)
    const n = noiseBuf(2), s = C.createBufferSource(); s.buffer = n; s.loop = true;
    const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    wind = C.createGain(); wind.gain.value = 0.05; s.connect(f); f.connect(wind); wind.connect(master); s.start();
  };
  function noiseBuf(sec) { const b = C.createBuffer(1, C.sampleRate * sec, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  let nb = null;
  function out(pan) { const g = C.createGain(); if (C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = G.clamp(pan || 0, -1, 1); g.connect(p); p.connect(master); } else g.connect(master); return g; }
  function noise(dur, freq, q, vol, type, pan, at) {
    if (!C || !A.on) return; nb = nb || noiseBuf(1.5);
    const t = C.currentTime + (at || 0), s = C.createBufferSource(); s.buffer = nb;
    const f = C.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    const g = out(pan); const e = C.createGain(); e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(e); e.connect(g); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function tone(f0, f1, dur, vol, type, pan, at) {
    if (!C || !A.on) return;
    const t = C.currentTime + (at || 0), o = C.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = out(pan), e = C.createGain(); e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e); e.connect(g); o.start(t); o.stop(t + dur + 0.05);
  }
  // 서서히 커졌다 작아지는 잡음 (잎 스치는 소리 · 바람)
  function swell(dur, freq, q, vol, type, at, f2) {
    if (!C || !A.on) return; nb = nb || noiseBuf(1.5);
    const t = C.currentTime + (at || 0), s = C.createBufferSource(); s.buffer = nb; s.loop = true;
    const f = C.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur); f.Q.value = q || 1;
    const g = out(0), e = C.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(vol, t + dur * 0.35); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(e); e.connect(g); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  // 쇳조각이 부딪는 '챙' (배음이 어긋난 금속 울림)
  function clank(at, f, vol) { tone(f, f * 0.98, rnd(0.12, 0.3), vol, 'triangle', 0, at); tone(f * 2.76, f * 2.7, rnd(0.06, 0.16), vol * 0.6, 'triangle', 0, at); tone(f * 5.4, f * 5.3, 0.05, vol * 0.35, 'sine', 0, at); noise(0.02, rnd(2500, 5000), 3, vol * 2.2, 'bandpass', 0, at); }
  // 녹슨 경첩 삐걱: 아주 짧은 울림 알갱이를 잇달아 (끈적하게 미끄러지는 소리)
  function hinge(at, dur, f0, f1, vol) { const n = Math.floor(dur / 0.022); for (let i = 0; i < n; i++) { const u = i / n, f = f0 + (f1 - f0) * u + rnd(-25, 25); noise(0.03, f, 35, vol * (0.5 + Math.random() * 0.6) * Math.sin(Math.PI * Math.min(1, u * 1.2 + 0.1)), 'bandpass', 0, at + i * 0.022 + rnd(0, 0.006)); } }
  // 이름으로 재생: dist(픽셀) 와 pan(-1~1) 로 크기 · 방향
  // ---------------- 녹음된 효과음 (sfx/이름1.ogg, 이름2.ogg … 가 있으면 합성음 대신 씀) ----------------
  const SAMPLE_NAMES = ['rummage', 'locker', 'lockerOut', 'latch', 'click', 'rustle', 'chop', 'pick', 'creak', 'thud', 'crumble'];
  const samples = {}; A._samples = samples; // 점검용
  (function loadSamples() {
    for (const n of SAMPLE_NAMES) for (let k = 1; k <= 4; k++) {
      const el = new Audio(); el.preload = 'auto';
      el.oncanplaythrough = () => { el.oncanplaythrough = null; (samples[n] = samples[n] || []).push(el.src); };
      el.src = `sfx/${n}${k}.ogg`;
    }
  })();
  function playSample(name, v) {
    const list = samples[name]; if (!list || !list.length || !A.on) return false;
    const el = new Audio(list[Math.floor(Math.random() * list.length)]);
    el.volume = G.clamp(v * A.vol, 0, 1); el.playbackRate = 0.94 + Math.random() * 0.12; el.preservesPitch = false;
    el.play().catch(() => {}); return true;
  }
  A.play = function (name, dist, pan) {
    if (!C) return;
    const v = dist == null ? 1 : G.clamp(1 - dist / 420, 0, 1);
    if (v <= 0.01) return;
    // 여러 녹음을 이어서: 사물함은 삐걱 → 걸쇠, 나올 때는 딸깍 → 문 열림, 고철은 두 번 덜그럭
    if (name === 'locker' && samples.locker) { playSample('locker', v); setTimeout(() => playSample('latch', v * 0.9), 480); return; }
    if (name === 'lockerOut' && samples.lockerOut) { playSample('click', v * 0.8); setTimeout(() => playSample('lockerOut', v), 110); return; }
    if (name === 'rummage' && samples.rummage) { playSample('rummage', v * 0.8); setTimeout(() => playSample('rummage', v * 0.55), 220 + Math.random() * 120); return; }
    if (playSample(name, v)) return;
    switch (name) {
      case 'step': noise(0.12, 140, 1.2, 0.5 * v, 'lowpass', pan); tone(70, 40, 0.15, 0.25 * v, 'sine', pan); noise(0.35, 500, 0.8, 0.08 * v, 'bandpass', pan, 0.05); break; // 괴물 발소리 (쿵 + 질질 끌림)
      case 'breath': noise(1.1, 500, 2, 0.12 * v, 'bandpass', pan); noise(0.8, 300, 2, 0.08 * v, 'bandpass', pan, 0.9); break;
      case 'growl': tone(90, 55, 0.9, 0.3 * v, 'sawtooth', pan); noise(0.9, 200, 1, 0.25 * v, 'lowpass', pan); break;
      case 'scream': noise(0.8, 1600, 0.7, 0.7, 'bandpass'); tone(800, 280, 0.8, 0.3, 'sawtooth'); break;
      case 'chop': noise(0.035, 2200, 1.5, 0.55, 'bandpass'); noise(0.14, 380, 4, 0.55, 'bandpass'); noise(0.09, 900, 6, 0.25, 'bandpass', 0, 0.01); tone(150, 95, 0.12, 0.3, 'sine'); swell(0.35, 4500, 0.8, 0.05, 'highpass', 0.02); // 도끼날이 박히는 '턱' + 나무 울림 + 잎 흔들림 break;
      case 'rummage': // 고철 더미 뒤지기: 쇳조각 덜그럭 · 긁힘 · 자잘한 달그락
        swell(0.7, 1600, 1.5, 0.14, 'bandpass', 0, 2600);
        for (let i = 0; i < 6; i++) clank(rnd(0, 0.6), rnd(380, 1300), rnd(0.03, 0.07));
        for (let i = 0; i < 8; i++) noise(0.012, rnd(3000, 7000), 4, 0.15, 'bandpass', 0, rnd(0, 0.7));
        noise(0.12, 300, 1, 0.25, 'lowpass', 0, rnd(0.1, 0.4)); break;
      case 'locker': // 녹슨 사물함 문: 삐걱 열리고 · 쾅 닫힘
        hinge(0, 0.55, 620, 1050, 0.55); hinge(0.12, 0.35, 1500, 1800, 0.18);
        noise(0.14, 380, 1, 0.5, 'lowpass', 0, 0.62); tone(170, 115, 0.16, 0.35, 'sine', 0, 0.62);
        tone(520, 515, 0.45, 0.05, 'triangle', 0, 0.62); tone(1436, 1420, 0.3, 0.03, 'triangle', 0, 0.62); noise(0.03, 3200, 3, 0.25, 'bandpass', 0, 0.63); break;
      case 'lockerOut': // 나올 때: 문이 천천히 삐걱
        noise(0.04, 2600, 3, 0.2, 'bandpass'); hinge(0.03, 0.7, 1000, 560, 0.5); break;
      case 'rustle': // 덤불 속으로: 잎 스침 · 잔가지
        swell(0.6, 3200, 0.8, 0.22, 'highpass'); for (let i = 0; i < 6; i++) noise(0.015, rnd(1500, 3500), 5, 0.18, 'bandpass', 0, rnd(0, 0.45)); break;
      case 'swish': swell(0.22, 900, 1.2, 0.3, 'bandpass', 0, 2600); break; // 창이 허공을 가르는 소리
      case 'pick': noise(0.025, 3800, 2, 0.5, 'bandpass'); tone(2600, 2350, 0.09, 0.08, 'triangle'); tone(1730, 1650, 0.07, 0.05, 'triangle'); noise(0.1, 500, 1.5, 0.35, 'lowpass'); for (let i = 0; i < 3; i++) noise(0.012, rnd(3000, 6000), 5, 0.12, 'bandpass', 0, rnd(0.05, 0.25)); // 돌에 쇠가 부딪는 '깡' + 부스러기 break;
      case 'creak': for (let i = 0; i < 7; i++) noise(0.16, 260 + i * 22 + rnd(-15, 15), 28, 0.5, 'bandpass', 0, i * 0.11); for (let i = 0; i < 14; i++) { const u = i / 14; noise(rnd(0.015, 0.04), rnd(1400, 3600), 6, 0.18 + u * 0.3, 'bandpass', 0, u * u * 0.85 + rnd(0, 0.04)); } noise(0.05, 1800, 1, 0.6, 'bandpass', 0, 0.62); swell(0.55, 2500, 0.7, 0.16, 'highpass', 0.45, 5000); // 섬유가 찢어지며 삐걱 → 우지끈 → 잎 쏴아 break;
      case 'thud': noise(0.7, 110, 1, 0.9, 'lowpass'); tone(58, 32, 0.6, 0.55, 'sine'); for (let i = 0; i < 9; i++) noise(rnd(0.03, 0.09), rnd(700, 2600), 2, rnd(0.2, 0.4), 'bandpass', 0, rnd(0, 0.3)); swell(1.3, 4200, 0.7, 0.22, 'highpass', 0.02, 2500); // 둔탁한 쿵 + 가지 부러짐 + 잎 소리 break;
      case 'crumble': noise(0.05, 2600, 1.5, 0.6, 'bandpass'); noise(0.6, 180, 1, 0.6, 'lowpass'); tone(90, 45, 0.4, 0.3, 'sine'); for (let i = 0; i < 18; i++) { const u = Math.random(); noise(rnd(0.01, 0.025), rnd(2500, 6500), 5, 0.3 * (1 - u * 0.8), 'bandpass', 0, 0.04 + u * 0.7); } // 쩍 갈라짐 + 무너짐 + 자갈 튀는 소리 break;
      case 'build': noise(0.1, 600, 2, 0.35); tone(160, 90, 0.12, 0.2, 'square'); break;
      case 'snap': noise(0.12, 2200, 2, 0.6 * v, 'bandpass', pan); tone(1200, 300, 0.15, 0.3 * v, 'square', pan); break;
      case 'bang': noise(0.25, 300, 1, 0.6 * v, 'lowpass', pan); tone(120, 60, 0.2, 0.4 * v, 'square', pan); break; // 벽 부수는 소리
      case 'heart': tone(55, 40, 0.12, 0.45, 'sine'); tone(50, 38, 0.1, 0.35, 'sine', 0, 0.16); break;
      case 'flare': noise(1.2, 3000, 0.5, 0.25, 'highpass'); break;
      case 'hurt': noise(0.2, 500, 1, 0.4); tone(300, 150, 0.2, 0.2, 'sawtooth'); break;
      case 'lure': for (let i = 0; i < 4; i++) tone(1400, 1300, 0.08, 0.15 * v, 'square', pan, i * 0.18); break;
      case 'crawl': for (let i = 0; i < 3; i++) noise(0.04, 1800 + Math.random() * 800, 5, 0.15 * v, 'bandpass', pan, i * 0.06); break;
      case 'eat': noise(0.1, 800, 2, 0.25); noise(0.1, 800, 2, 0.2, 'bandpass', 0, 0.15); break;
      case 'ui': tone(880, 880, 0.05, 0.08, 'square'); break;
      case 'stinger': noise(1.1, 2600, 0.6, 0.8, 'bandpass'); tone(1400, 380, 1.0, 0.35, 'sawtooth'); tone(980, 260, 1.1, 0.25, 'square'); noise(0.6, 120, 0.8, 0.7, 'lowpass'); break; // 날카로운 비명
      case 'whisper': for (let i = 0; i < 5; i++) noise(0.18 + Math.random() * 0.2, 900 + Math.random() * 1600, 6, 0.09 * v, 'bandpass', pan, i * 0.22); break; // 알아들을 수 없는 속삭임
      case 'click': for (let i = 0; i < 4; i++) noise(0.025, 3200 + Math.random() * 1500, 6, 0.3 * v, 'bandpass', pan, i * (0.05 + Math.random() * 0.06)); break; // 뼈 꺾이는 소리
    }
  };
  A.vol = 0.7;
  A.setVolume = function (v) { A.vol = v; if (master) master.gain.value = v; };
  // ---------------- 배경음악: 낮 · 밤 두 곡을 천천히 엇갈려 바꿈 ----------------
  const MUSIC = { day: 'sfx/music_day.ogg', night: 'sfx/music_night.ogg' }, MVOL = { day: 0.32, night: 0.42 };
  const tracks = {}; let musicOK = false;
  for (const k in MUSIC) { const a = new Audio(MUSIC[k]); a.loop = true; a.preload = 'auto'; a.volume = 0; tracks[k] = { a, v: 0 }; }
  A.music = function (want, dt) { // want: 'day' | 'night' | null(조용히)
    if (!C || !A.on) want = null;
    for (const k in tracks) {
      const t = tracks[k], goal = k === want ? MVOL[k] : 0;
      t.v += G.clamp(goal - t.v, -dt * 0.12, dt * 0.12); // 약 3~4초에 걸쳐 바뀜
      if (t.v > 0.001) { if (t.a.paused) t.a.play().then(() => { musicOK = true; }).catch(() => {}); }
      else if (!t.a.paused) t.a.pause();
      t.a.volume = G.clamp(t.v * A.vol, 0, 1);
    }
  };
  A.setWind = function (night) { if (wind) wind.gain.setTargetAtTime(night ? 0.09 : 0.04, C.currentTime, 2); };
})();
