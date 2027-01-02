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
    master = C.createGain(); master.gain.value = A.vol * A.sfx; master.connect(C.destination);
    // 바람 (계속)
    const n = noiseBuf(2), s = C.createBufferSource(); s.buffer = n; s.loop = true;
    const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    wind = C.createGain(); wind.gain.value = 0.05; s.connect(f); f.connect(wind); wind.connect(master); s.start();
    initMonsterFx();
  };
  // ---------------------------------------------------------------
  // 괴물 소리: 녹음을 낮게 늘어뜨리고, 겹치고, 살짝 찢어지게 왜곡하고, 긴 울림을 붙임
  // (녹음은 js/sfxdata.js 안에 있어서 파일로 열어도 가공 가능)
  // ---------------------------------------------------------------
  const MB = {}; let verb = null, verbIn = null, crush = null, mbus = null, mgate = null; const live = new Set(); let hushT = 0;
  A._mb = MB; // 점검용
  function initMonsterFx() {
    // 숲속 울림: 3.2초 동안 잦아드는 잡음으로 만든 공간
    const len = Math.floor(C.sampleRate * 3.2), ir = C.createBuffer(2, len, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) { const u = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - u, 2.6) * (i < 400 ? i / 400 : 1); } }
    // 여러 겹이 한꺼번에 나도 귀가 찢어지지 않게 괴물 소리 전용 음량 제한
    mbus = C.createDynamicsCompressor(); mbus.threshold.value = -16; mbus.knee.value = 8; mbus.ratio.value = 6; mbus.attack.value = 0.004; mbus.release.value = 0.25; mgate = C.createGain(); mbus.connect(mgate); mgate.connect(master);
    verb = C.createConvolver(); verb.buffer = ir;
    const vf = C.createBiquadFilter(); vf.type = 'lowpass'; vf.frequency.value = 2600;
    const vg = C.createGain(); vg.gain.value = 0.9;
    verbIn = C.createGain(); verbIn.connect(verb); verb.connect(vf); vf.connect(vg); vg.connect(mbus);
    // 찢어지는 느낌의 왜곡 곡선
    crush = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; crush[i] = Math.tanh(x * 3.2) * 0.9; }
    // 하나씩 차례로 풀기 (한꺼번에 풀면 시작할 때 버벅임)
    const D = G.SFXDATA || {}, jobs = [];
    for (const n in D) D[n].forEach((b64, k) => jobs.push([n, k, b64]));
    const next = () => {
      const j = jobs.shift(); if (!j) return; const [n, k, b64] = j;
      const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      C.decodeAudioData(u8.buffer, (buf) => {
        (MB[n] = MB[n] || [])[k] = buf;
        if (n === 'whisper') { // 거꾸로 돌린 속삭임: 말 같지만 알아들을 수 없음
          const r = C.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
          for (let ch = 0; ch < buf.numberOfChannels; ch++) { const a = buf.getChannelData(ch), o = r.getChannelData(ch); for (let i = 0; i < a.length; i++) o[i] = a[a.length - 1 - i]; }
          (MB.whisperRev = MB.whisperRev || [])[k] = r;
        }
        next();
      }, () => next());
    };
    next();
  }
  const pickB = (n) => { const l = (MB[n] || []).filter(Boolean); return l.length ? l[Math.floor(Math.random() * l.length)] : null; };
  // 녹음 한 겹: rate(느릴수록 낮고 크게), vol, pan, wet(울림), dist(왜곡), lp(먹먹함), at(지연)
  function layer(buf, o) {
    if (!buf) return 0;
    const t = C.currentTime + (o.at || 0), src = C.createBufferSource(); src.buffer = buf; src.playbackRate.value = o.rate || 1;
    let node = src;
    if (o.dist) { const ws = C.createWaveShaper(); ws.curve = crush; ws.oversample = '2x'; const pre = C.createGain(); pre.gain.value = 1 + o.dist * 3; node.connect(pre); pre.connect(ws); node = ws; }
    const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp || 9000; node.connect(f);
    const g = C.createGain(); g.gain.value = o.vol; f.connect(g);
    if (C.createStereoPanner) { const p = C.createStereoPanner(); p.pan.value = G.clamp(o.pan || 0, -1, 1); g.connect(p); p.connect(mbus); } else g.connect(mbus);
    if (o.wet) { const w = C.createGain(); w.gain.value = o.vol * o.wet; f.connect(w); w.connect(verbIn); }
    live.add(src); src.onended = () => live.delete(src);
    src.start(t); return buf.duration / (o.rate || 1);
  }
  // 괴물 소리 재생. 멀수록 먹먹하고 울림이 큼 → 어둠 어딘가에서 들리는 느낌
  function monsterSound(name, v, pan) {
    if (C && C.currentTime < hushT) return true; // 장면 전환 직후엔 괴물 소리 막음
    if (!verb || !MB[name] || !A.on) return false;
    pan = +pan || 0;
    const far = 1 - v, lp = 9000 - far * 7000, wet = 0.35 + far * 0.9, r = (a, b) => a + Math.random() * (b - a);
    switch (name) {
      case 'growl': { // 낮게 늘어뜨린 으르렁 두 겹 + 땅이 울리는 저음
        const d = layer(pickB('growl'), { rate: r(0.66, 0.8), vol: 0.95 * v, pan, wet, dist: 0.35, lp });
        layer(pickB('growl'), { rate: r(0.45, 0.52), vol: 0.6 * v, pan: -pan * 0.3, wet, dist: 0.6, lp: lp * 0.6, at: 0.04 });
        tone(52, 30, Math.min(2.2, d * 0.9), 0.22 * v, 'sine', pan); break;
      }
      case 'stinger': { // 나를 찾았을 때: 찢어지는 비명 + 아래로 깔리는 포효 + 불협 고음
        layer(pickB('stinger'), { rate: r(0.86, 0.96), vol: 1.0, pan, wet: 0.8, dist: 0.5 });
        layer(pickB('scream'), { rate: r(0.55, 0.62), vol: 0.75, pan: 0, wet: 0.9, dist: 0.7, lp: 3000, at: 0.03 });
        tone(1240, 1180, 1.4, 0.05, 'sawtooth'); tone(1311, 1250, 1.4, 0.05, 'sawtooth'); tone(58, 34, 1.6, 0.3, 'sine');
        noise(1.1, 2600, 0.6, 0.25, 'bandpass'); break;
      }
      case 'scream': { // 잡혔을 때: 바로 귀 옆에서 세 겹
        layer(pickB('scream'), { rate: r(0.78, 0.86), vol: 1.0, pan: 0, wet: 0.6, dist: 0.8 });
        layer(pickB('stinger'), { rate: r(1.05, 1.15), vol: 0.6, pan: r(-0.4, 0.4), wet: 0.7, dist: 0.4, at: 0.05 });
        layer(pickB('growl'), { rate: 0.42, vol: 0.8, pan: 0, wet: 0.5, dist: 1, lp: 1800 });
        tone(48, 28, 2.0, 0.4, 'sine'); break;
      }
      case 'breath': // 느리고 젖은 숨, 어둠 속에서 울림
        layer(pickB('breath'), { rate: r(0.58, 0.68), vol: 0.9 * v, pan, wet: wet + 0.2, dist: 0.2, lp: Math.min(lp, 2600) }); break;
      case 'whisper': // 거꾸로 돌린 기괴한 소리, 대부분 울림만 들림
        layer(pickB(Math.random() < 0.6 ? 'whisperRev' : 'whisper'), { rate: r(0.62, 0.8), vol: 0.75 * v, pan, wet: 1.2, lp: Math.min(lp, 4000) }); break;
      case 'twitch': // 뼈마디 딱딱거림
        layer(pickB('twitch'), { rate: r(0.7, 0.9), vol: 0.85 * v, pan, wet: wet * 0.6, lp }); break;
      default: return false;
    }
    return true;
  }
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
  // 대원마다 다른 목소리 웅얼거림 (알아들을 수 없는 음절들: 성대 톱니파 → 두 개의 포먼트)
  const VOICE = {
    han: { f: 98, sp: 0.15, fm: [520, 1250], q: 6, vol: 0.09, jit: 0.12 },   // 대장: 낮고 느림
    seo: { f: 196, sp: 0.12, fm: [650, 1700], q: 7, vol: 0.075, jit: 0.18 }, // 의무관: 차분한 중음
    mina: { f: 230, sp: 0.09, fm: [760, 1950], q: 7, vol: 0.07, jit: 0.25 }, // 기록 담당: 빠름
    kang: { f: 118, sp: 0.11, fm: [560, 1350], q: 5, vol: 0.09, jit: 0.3 },  // 공병: 거칠고 툭툭
    doyun: { f: 140, sp: 0.1, fm: [600, 1500], q: 6, vol: 0.08, jit: 0.2 },  // 막내: 가볍게
    kid: { f: 320, sp: 0.1, fm: [900, 2300], q: 8, vol: 0.06, jit: 0.3 },    // 아이: 높고 떨림
    chief: { f: 104, sp: 0.13, fm: [480, 1150], q: 5, vol: 0.09, jit: 0.08 }, // 청소부 반장: 낮고 딱딱함
    cleaner: { f: 122, sp: 0.1, fm: [420, 980], q: 3, vol: 0.08, jit: 0.1 },  // 청소부: 방독면 속 먹먹한 소리
    res: { f: 170, sp: 0.11, fm: [620, 1600], q: 6, vol: 0.07, jit: 0.15 },   // 연구원
    spk: { f: 196, sp: 0.12, fm: [800, 1900], q: 9, vol: 0.06, jit: 0.18 },   // 스피커 너머 목소리 (가늘고 지직거림)
    radio: { f: 100, sp: 0.15, fm: [700, 1500], q: 9, vol: 0.07, jit: 0.12 }  // 무전 속 대장
  };
  A.murmur = function (who, len) {
    if (!C || !A.on) return; const v = VOICE[who]; if (!v) return;
    const n = Math.max(2, Math.min(9, Math.round(len / 4))), t0 = C.currentTime + 0.02, g = out(0);
    const o = C.createOscillator(); o.type = 'sawtooth';
    const f1 = C.createBiquadFilter(), f2 = C.createBiquadFilter(), e = C.createGain();
    f1.type = f2.type = 'bandpass'; f1.Q.value = v.q; f2.Q.value = v.q;
    e.gain.setValueAtTime(0.0001, t0);
    o.connect(f1); o.connect(f2); f1.connect(e); f2.connect(e); e.connect(g);
    let t = t0;
    for (let i = 0; i < n; i++) {
      const d = v.sp * (0.7 + Math.random() * 0.6), p = v.f * (1 + (Math.random() - 0.5) * v.jit) * (i === n - 1 ? 0.86 : 1);
      o.frequency.setValueAtTime(p, t); o.frequency.linearRampToValueAtTime(p * (0.92 + Math.random() * 0.12), t + d);
      const a = 0.75 + Math.random() * 0.45; // 모음마다 포먼트가 조금씩 달라짐
      f1.frequency.setValueAtTime(v.fm[0] * a, t); f2.frequency.setValueAtTime(v.fm[1] * (0.8 + Math.random() * 0.4), t);
      e.gain.linearRampToValueAtTime(v.vol * 2.5, t + d * 0.25); e.gain.linearRampToValueAtTime(v.vol * 2.5 * 0.35, t + d * 0.8);
      e.gain.linearRampToValueAtTime(0.0001, t + d); t += d + (Math.random() < 0.2 ? 0.06 : 0.012);
    }
    o.start(t0); o.stop(t + 0.05);
  };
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
  const SAMPLE_NAMES = ['rummage', 'locker', 'lockerOut', 'latch', 'click', 'rustle', 'chop', 'pick', 'creak', 'thud', 'crumble', 'growl', 'stinger', 'scream', 'breath', 'whisper', 'twitch'];
  const samples = {}; A._samples = samples; // 점검용
  (function loadSamples() {
    for (const n of SAMPLE_NAMES) for (let k = 1; k <= 8; k++) {
      const el = new Audio(); el.preload = 'auto';
      el.oncanplaythrough = () => { el.oncanplaythrough = null; (samples[n] = samples[n] || []).push(el.src); };
      el.src = `sfx/${n}${k}.ogg`;
    }
  })();
  function playSample(name, v) {
    const list = samples[name]; if (!list || !list.length || !A.on) return false;
    const el = new Audio(list[Math.floor(Math.random() * list.length)]);
    el.volume = G.clamp(v * A.vol * A.sfx, 0, 1); el.playbackRate = 0.94 + Math.random() * 0.12; el.preservesPitch = false;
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
    // 그것이 나를 발견했을 때: 비명 녹음 + 원래의 날카로운 긴장음을 겹침
    if (monsterSound(name, v, pan)) return;
    if (C.currentTime < hushT && MON_SFX.has(name)) return;
    if (name === 'stinger' && samples.stinger) { playSample('stinger', Math.min(1, v * 1.1)); noise(1.1, 2600, 0.6, 0.35, 'bandpass'); return; }
    if (playSample(name, v)) return;
    switch (name) {
      case 'step': noise(0.12, 140, 1.2, 0.5 * v, 'lowpass', pan); tone(70, 40, 0.15, 0.25 * v, 'sine', pan); noise(0.35, 500, 0.8, 0.08 * v, 'bandpass', pan, 0.05); break; // 괴물 발소리 (쿵 + 질질 끌림)
      case 'talk': noise(0.05, 700 + Math.random() * 400, 3, 0.035, 'bandpass'); break; // 대사가 넘어갈 때 아주 작은 소리
      case 'sob': for (let i = 0; i < 3; i++) { noise(0.16, 1100 + Math.random() * 300, 4, 0.1 * v, 'bandpass', pan, i * 0.32); tone(520, 430, 0.18, 0.03 * v, 'triangle', pan, i * 0.32); } break; // 아이 흐느낌
      case 'bleep': noise(0.42, 2400, 0.5, 0.14 * v, 'highpass', pan); tone(1000, 1000, 0.4, 0.05 * v, 'square', pan); break; // 이름이 지워지는 잡음
      case 'drag': noise(0.42, 650, 0.8, 0.14 * v, 'bandpass', pan); noise(0.3, 240, 1, 0.1 * v, 'lowpass', pan, 0.05); break; // 왼발을 질질 끄는 소리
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
      // ---- 제4장 격리동 ----
      case 'heli': for (let i = 0; i < 14; i++) { noise(0.09, 140, 1.2, 0.5 * v, 'lowpass', pan, i * 0.11); tone(62, 48, 0.08, 0.22 * v, 'sine', pan, i * 0.11); } swell(1.6, 900, 0.7, 0.08 * v, 'bandpass'); break; // 헬기 회전날개 (약 1.5초)
      case 'alarm': for (let i = 0; i < 3; i++) { tone(880, 660, 0.32, 0.12 * v, 'square', pan, i * 0.42); tone(440, 330, 0.32, 0.05 * v, 'sawtooth', pan, i * 0.42); } break; // 경보
      case 'powerdown': tone(240, 38, 1.6, 0.25, 'sawtooth'); tone(120, 24, 1.8, 0.3, 'sine'); noise(0.5, 1800, 1, 0.2, 'bandpass'); noise(0.25, 90, 1, 0.5, 'lowpass', 0, 1.2); break; // 전원이 끊기며 가라앉는 소리 + 쿵
      case 'poweron': noise(0.06, 2400, 2, 0.35, 'bandpass'); for (let i = 0; i < 5; i++) { noise(0.04, 3000, 5, 0.18, 'bandpass', 0, 0.12 + i * rnd(0.05, 0.12)); tone(120, 120, 0.05, 0.08, 'square', 0, 0.12 + i * 0.09); } tone(60, 60, 1.4, 0.06, 'sawtooth', 0, 0.6); break; // 형광등이 탁탁 켜짐 + 웅
      case 'warn': for (let i = 0; i < 2; i++) tone(620, 620, 0.18, 0.09, 'square', 0, i * 0.3); break; // 소등 경고음
      case 'door': noise(0.35, 700, 0.8, 0.3 * v, 'bandpass', pan); tone(220, 160, 0.3, 0.12 * v, 'sawtooth', pan); noise(0.06, 180, 1, 0.5 * v, 'lowpass', pan, 0.32); break; // 철문이 미끄러져 열림
      case 'lock': tone(1200, 1200, 0.06, 0.08 * v, 'square', pan); tone(700, 700, 0.1, 0.08 * v, 'square', pan, 0.08); break; // 카드 인식 실패 · 잠김
      case 'card': tone(1500, 1500, 0.06, 0.08 * v, 'square', pan); tone(2000, 2000, 0.08, 0.07 * v, 'square', pan, 0.07); break; // 카드 인식
      case 'static': swell(0.9, 2400, 0.4, 0.18, 'bandpass', 0, 1200); for (let i = 0; i < 5; i++) noise(0.03, rnd(1500, 5000), 3, 0.2, 'bandpass', 0, rnd(0, 0.8)); break; // 무전 · 스피커 잡음
      case 'shot': noise(0.08, 1200, 0.6, 0.9 * v, 'bandpass', pan); noise(0.4, 200, 1, 0.6 * v, 'lowpass', pan); tone(160, 60, 0.2, 0.3 * v, 'square', pan); break; // 마취총
      case 'glass': for (let i = 0; i < 16; i++) { clank(rnd(0, 0.5), rnd(1800, 5200), rnd(0.02, 0.06) * v); noise(0.02, rnd(4000, 9000), 4, 0.3 * v, 'bandpass', pan, rnd(0, 0.6)); } noise(0.5, 300, 1, 0.5 * v, 'lowpass', pan); break; // 유리 깨짐
      case 'lift': tone(90, 96, 2.5, 0.12, 'sawtooth'); noise(2.5, 250, 1, 0.08, 'lowpass'); tone(880, 880, 0.2, 0.06, 'sine', 0, 2.4); break; // 화물 승강기
      case 'vent': for (let i = 0; i < 6; i++) { noise(0.05, rnd(500, 900), 3, 0.25, 'bandpass', 0, i * 0.13); clank(i * 0.13, rnd(300, 500), 0.03); } break; // 환기구를 기어감
      case 'bang2': noise(0.3, 1200, 0.5, 0.9, 'bandpass'); tone(2800, 2200, 0.8, 0.12, 'sine'); noise(1.2, 5000, 0.5, 0.2, 'highpass', 0, 0.05); break; // 섬광탄
      case 'suspect': tone(520, 780, 0.18, 0.08 * v, 'triangle', pan); break; // 청소부가 뭔가 눈치챔
      case 'stinger': noise(1.1, 2600, 0.6, 0.8, 'bandpass'); tone(1400, 380, 1.0, 0.35, 'sawtooth'); tone(980, 260, 1.1, 0.25, 'square'); noise(0.6, 120, 0.8, 0.7, 'lowpass'); break; // 날카로운 비명
      case 'whisper': for (let i = 0; i < 5; i++) noise(0.18 + Math.random() * 0.2, 900 + Math.random() * 1600, 6, 0.09 * v, 'bandpass', pan, i * 0.22); break; // 알아들을 수 없는 속삭임
      case 'click': case 'twitch': for (let i = 0; i < 4; i++) noise(0.025, 3200 + Math.random() * 1500, 6, 0.3 * v, 'bandpass', pan, i * (0.05 + Math.random() * 0.06)); break; // 뼈 꺾이는 소리
    }
  };
  A.vol = 0.7;
  A.sfx = 1; A.bgm = 1; // 효과음 · 배경음악 따로 (A.vol 은 전체)
  A.setVolume = function (v, sfx, bgm) { A.vol = v; if (sfx != null) A.sfx = sfx; if (bgm != null) A.bgm = bgm; if (master) master.gain.value = v * A.sfx; };
  // ---------------- 배경음악: 낮 · 밤 두 곡을 천천히 엇갈려 바꿈 ----------------
  const MUSIC = { day: 'sfx/music_day.ogg', night: 'sfx/music_night.ogg' }, MVOL = { day: 0.32, night: 0.42 };
  const tracks = {}; let musicOK = false;
  for (const k in MUSIC) { const a = new Audio(MUSIC[k]); a.loop = true; a.preload = 'auto'; a.volume = 0; tracks[k] = { a, v: 0 }; }
  A.music = function (want, dt) { // want: 'day' | 'night' | null(조용히)
    if (!C || !A.on || C.currentTime < hushT) want = null; // 장면 전환 중에는 조용히
    for (const k in tracks) {
      const t = tracks[k], goal = k === want ? MVOL[k] : 0;
      t.v += G.clamp(goal - t.v, -dt * 0.12, dt * 0.12); // 약 3~4초에 걸쳐 바뀜
      if (t.v > 0.001) { if (t.a.paused) t.a.play().then(() => { musicOK = true; }).catch(() => {}); }
      else if (!t.a.paused) t.a.pause();
      t.a.volume = G.clamp(t.v * A.vol * A.bgm, 0, 1);
    }
  };
  // 장면이 바뀔 때(회상 시작 등): 울리던 괴물 소리 · 잔향 · 배경음악을 서서히 줄여 없앰 (뚝 끊기지 않게)
  const MON_SFX = new Set(['growl', 'stinger', 'step', 'breath', 'twitch', 'crawl', 'whisper', 'scream', 'bang', 'drag', 'voice']);
  let fadeTimer = null;
  A.hush = function (sec, fade) {
    if (!C) return;
    const now = C.currentTime; fade = fade == null ? 2.5 : fade;
    const until = now + fade + (sec == null ? 1.5 : sec), already = hushT > now;
    hushT = Math.max(hushT, until);
    const victims = [...live]; live.clear();
    for (const s of victims) { try { s.stop(now + fade + 0.05); } catch (e) { /* 이미 끝남 */ } } // 줄어든 뒤에 멈춤
    if (mgate) { const g = mgate.gain; g.cancelScheduledValues(now); g.setValueAtTime(already ? g.value : Math.max(g.value, 0.0001), now); g.linearRampToValueAtTime(0, now + fade); g.setValueAtTime(1, hushT); }
    // 배경음악도 같은 시간에 걸쳐 줄임
    const t0 = performance.now(), start = {}; for (const k in tracks) start[k] = tracks[k].v;
    clearInterval(fadeTimer);
    fadeTimer = setInterval(() => {
      const u = Math.min(1, (performance.now() - t0) / (fade * 1000));
      for (const k in tracks) { const t = tracks[k]; t.v = Math.min(t.v, start[k] * (1 - u)); t.a.volume = G.clamp(t.v * A.vol * A.bgm, 0, 1); if (u >= 1 && !t.a.paused) { t.v = 0; t.a.pause(); } }
      if (u >= 1) clearInterval(fadeTimer);
    }, 50);
  };
  A.setWind = function (night) { if (wind) wind.gain.setTargetAtTime(night ? 0.09 : 0.04, C.currentTime, 2); };
})();
