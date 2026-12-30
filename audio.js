// ============================================================
// 音效：纯 WebAudio 合成，不需要任何音频文件
// ============================================================
let ac = null;
let master = null;
let muted = false;
let ambientStarted = false;

function ensureCtx() {
  if (ac) return ac;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ac.destination);
  } catch (err) {
    ac = null;
  }
  return ac;
}

export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
  startAmbient();
}

export function setMuted(m) {
  muted = !!m;
  if (master) master.gain.value = muted ? 0 : 0.9;
}

export function isMuted() {
  return muted;
}

export function startAmbient() {
  const c = ensureCtx();
  if (!c || ambientStarted) return;
  ambientStarted = true;
  try {
    // 微风：循环噪声 + 低通，音量很低
    const len = 3;
    const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.985 + white * 0.015; // 棕色噪声，更接近风声
      d[i] = last * 3.2;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    const g = c.createGain();
    g.gain.value = 0.045;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start();
  } catch (err) { /* 忽略 */ }
}

function tone({ freq = 440, freq2 = null, type = 'sine', dur = 0.15, gain = 0.25, attack = 0.006, delay = 0 }) {
  const c = ensureCtx();
  if (!c || muted) return;
  try {
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freq2 != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  } catch (err) { /* 忽略 */ }
}

function noise({ dur = 0.12, gain = 0.25, filterFreq = 1200, filterType = 'lowpass', q = 0.8, delay = 0, sweepTo = null }) {
  const c = ensureCtx();
  if (!c || muted) return;
  try {
    const t0 = c.currentTime + delay;
    const len = Math.max(0.02, dur);
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(filterFreq, t0);
    if (sweepTo != null) f.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), t0 + len);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
  } catch (err) { /* 忽略 */ }
}

export function sfx(name) {
  const c = ensureCtx();
  if (!c || muted) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  switch (name) {
    // 移动
    case 'step': noise({ dur: 0.07, gain: 0.13, filterFreq: 340 + Math.random() * 160 }); break;
    case 'jump': tone({ freq: 280, freq2: 520, type: 'triangle', dur: 0.12, gain: 0.14 }); break;
    case 'land': noise({ dur: 0.1, gain: 0.2, filterFreq: 240 }); break;
    case 'splash': noise({ dur: 0.3, gain: 0.22, filterFreq: 900, filterType: 'bandpass', q: 0.7, sweepTo: 220 }); break;
    case 'scooterOn': tone({ freq: 330, freq2: 720, type: 'triangle', dur: 0.2, gain: 0.12 }); tone({ freq: 980, dur: 0.08, gain: 0.07, delay: 0.16 }); break;
    case 'scooterOff': tone({ freq: 660, freq2: 220, type: 'triangle', dur: 0.18, gain: 0.1 }); break;
    case 'driftStart': noise({ dur: 0.2, gain: 0.13, filterFreq: 950, filterType: 'bandpass', q: 1.1, sweepTo: 360 }); tone({ freq: 240, freq2: 150, type: 'triangle', dur: 0.16, gain: 0.06 }); break;
    case 'driftFull': tone({ freq: 880, dur: 0.08, gain: 0.1 }); tone({ freq: 1320, dur: 0.15, gain: 0.12, delay: 0.07 }); break;
    case 'boost': noise({ dur: 0.5, gain: 0.2, filterFreq: 460, filterType: 'bandpass', q: 0.9, sweepTo: 2400 }); tone({ freq: 170, freq2: 640, type: 'sawtooth', dur: 0.42, gain: 0.08 }); break;
    case 'quest': tone({ freq: 523, dur: 0.1, gain: 0.11 }); tone({ freq: 659, dur: 0.12, gain: 0.11, delay: 0.08 }); tone({ freq: 784, dur: 0.16, gain: 0.13, delay: 0.17 }); tone({ freq: 1047, dur: 0.22, gain: 0.12, delay: 0.27 }); break;
    case 'core': tone({ freq: 880, dur: 0.1, gain: 0.1 }); tone({ freq: 1175, dur: 0.12, gain: 0.1, delay: 0.07 }); tone({ freq: 1568, dur: 0.24, gain: 0.12, delay: 0.14 }); noise({ dur: 0.22, gain: 0.06, filterFreq: 3200, filterType: 'bandpass', q: 1.2, sweepTo: 5200 }); break;
    case 'beacon': tone({ freq: 392, dur: 0.3, gain: 0.1 }); tone({ freq: 523, dur: 0.34, gain: 0.1, delay: 0.12 }); tone({ freq: 659, dur: 0.4, gain: 0.11, delay: 0.25 }); tone({ freq: 784, dur: 0.5, gain: 0.12, delay: 0.38 }); tone({ freq: 1047, dur: 0.8, gain: 0.09, delay: 0.55 }); break;
    case 'tutorial': tone({ freq: 660, dur: 0.08, gain: 0.09 }); tone({ freq: 880, dur: 0.14, gain: 0.1, delay: 0.07 }); break;
    case 'bossSummon': tone({ freq: 70, freq2: 42, type: 'sawtooth', dur: 1.2, gain: 0.16 }); tone({ freq: 160, freq2: 520, type: 'triangle', dur: 0.9, gain: 0.1, delay: 0.15 }); noise({ dur: 1.1, gain: 0.22, filterFreq: 180, sweepTo: 1400 }); tone({ freq: 880, freq2: 1320, type: 'sine', dur: 0.7, gain: 0.08, delay: 0.35 }); break;
    case 'bossRoar': tone({ freq: 88, freq2: 58, type: 'sawtooth', dur: 0.7, gain: 0.18 }); noise({ dur: 0.65, gain: 0.18, filterFreq: 300, filterType: 'bandpass', q: 0.8, sweepTo: 160 }); break;
    case 'bossDown': tone({ freq: 523, dur: 0.16, gain: 0.12 }); tone({ freq: 659, dur: 0.18, gain: 0.12, delay: 0.12 }); tone({ freq: 784, dur: 0.2, gain: 0.12, delay: 0.24 }); tone({ freq: 1047, dur: 0.5, gain: 0.13, delay: 0.36 }); noise({ dur: 0.8, gain: 0.16, filterFreq: 900, sweepTo: 180, delay: 0.05 }); break;
    case 'bossSwing': noise({ dur: 0.12, gain: 0.22, filterFreq: 500, filterType: 'bandpass', q: 1.1, sweepTo: 1600 }); tone({ freq: 150, freq2: 70, type: 'sawtooth', dur: 0.16, gain: 0.1 }); break;
    case 'bossMeteorCast': tone({ freq: 180, freq2: 80, type: 'sawtooth', dur: 0.7, gain: 0.14 }); tone({ freq: 900, freq2: 1400, type: 'sine', dur: 0.6, gain: 0.05, delay: 0.1 }); noise({ dur: 0.7, gain: 0.08, filterFreq: 300, sweepTo: 90 }); break;
    case 'bossMeteorFall': noise({ dur: 0.5, gain: 0.12, filterFreq: 300, filterType: 'bandpass', q: 0.9, sweepTo: 2200 }); tone({ freq: 1200, freq2: 300, type: 'sine', dur: 0.5, gain: 0.05 }); break;
    case 'bossMeteorHit': noise({ dur: 0.5, gain: 0.32, filterFreq: 350, sweepTo: 90 }); tone({ freq: 95, freq2: 40, type: 'sawtooth', dur: 0.45, gain: 0.2 }); break;
    case 'bossCharge': tone({ freq: 70, freq2: 160, type: 'sawtooth', dur: 0.6, gain: 0.15 }); noise({ dur: 0.6, gain: 0.14, filterFreq: 400, filterType: 'bandpass', q: 0.9, sweepTo: 1400 }); break;
    case 'bossChargeHit': noise({ dur: 0.25, gain: 0.3, filterFreq: 700, sweepTo: 180 }); tone({ freq: 180, freq2: 60, type: 'square', dur: 0.22, gain: 0.16 }); break;
    case 'bossSmashWind': tone({ freq: 60, freq2: 120, type: 'sawtooth', dur: 0.8, gain: 0.13 }); noise({ dur: 0.8, gain: 0.1, filterFreq: 200, filterType: 'lowpass', sweepTo: 120 }); break;
    case 'bossSmashHit': tone({ freq: 55, freq2: 32, type: 'sawtooth', dur: 0.8, gain: 0.24 }); noise({ dur: 0.7, gain: 0.34, filterFreq: 260, sweepTo: 60 }); tone({ freq: 140, freq2: 50, type: 'square', dur: 0.4, gain: 0.15 }); break;
    // v6.5：两个 Boss 的专属技能音效
    case 'bossRay': tone({ freq: 220, freq2: 880, type: 'sawtooth', dur: 0.85, gain: 0.1 }); tone({ freq: 660, freq2: 1760, type: 'sine', dur: 0.8, gain: 0.06, delay: 0.1 }); noise({ dur: 0.85, gain: 0.08, filterFreq: 600, filterType: 'bandpass', q: 1.2, sweepTo: 3200 }); break;
    case 'bossRayHit': noise({ dur: 1.2, gain: 0.12, filterFreq: 2400, filterType: 'bandpass', q: 1.4, sweepTo: 900 }); tone({ freq: 1320, freq2: 420, type: 'sawtooth', dur: 1.1, gain: 0.07 }); break;
    case 'bossVortex': tone({ freq: 320, freq2: 70, type: 'sawtooth', dur: 1.1, gain: 0.12 }); noise({ dur: 1.1, gain: 0.12, filterFreq: 240, filterType: 'bandpass', q: 0.8, sweepTo: 70 }); break;
    case 'bossVortexBoom': tone({ freq: 70, freq2: 34, type: 'sawtooth', dur: 0.7, gain: 0.22 }); noise({ dur: 0.6, gain: 0.3, filterFreq: 320, sweepTo: 70 }); break;
    case 'bossBreath': noise({ dur: 1.0, gain: 0.2, filterFreq: 900, filterType: 'bandpass', q: 0.7, sweepTo: 500 }); tone({ freq: 160, freq2: 90, type: 'sawtooth', dur: 0.9, gain: 0.08 }); break;
    case 'bossFireball': tone({ freq: 520, freq2: 180, type: 'triangle', dur: 0.3, gain: 0.12 }); noise({ dur: 0.32, gain: 0.14, filterFreq: 1200, filterType: 'bandpass', q: 1.0, sweepTo: 400 }); break;
    // 界面
    case 'click': tone({ freq: 700, type: 'triangle', dur: 0.045, gain: 0.09 }); break;
    case 'err': tone({ freq: 200, type: 'square', dur: 0.12, gain: 0.1 }); break;
    // 采集
    case 'pick': tone({ freq: 880, dur: 0.09, gain: 0.16 }); tone({ freq: 1320, dur: 0.1, gain: 0.14, delay: 0.06 }); tone({ freq: 1760, dur: 0.12, gain: 0.12, delay: 0.12 }); break;
    // 饥饿值：肚子咕噜叫 / 吃东西的咀嚼声
    case 'hungry': tone({ freq: 120, freq2: 72, type: 'sawtooth', dur: 0.34, gain: 0.075 }); tone({ freq: 100, freq2: 62, type: 'triangle', dur: 0.42, gain: 0.065, delay: 0.1 }); noise({ dur: 0.25, gain: 0.045, filterFreq: 260, q: 1.2, sweepTo: 130 }); break;
    case 'eat': noise({ dur: 0.055, gain: 0.17, filterFreq: 680, q: 1.3 }); noise({ dur: 0.06, gain: 0.14, filterFreq: 900, q: 1.3, delay: 0.09 }); noise({ dur: 0.05, gain: 0.1, filterFreq: 560, q: 1.1, delay: 0.18 }); break;
    case 'heal': tone({ freq: 523, dur: 0.14, gain: 0.06 }); tone({ freq: 784, dur: 0.2, gain: 0.06, delay: 0.1 }); break;
    case 'hit_stone': noise({ dur: 0.05, gain: 0.26, filterFreq: 1900, q: 2 }); tone({ freq: 2300, freq2: 1700, type: 'triangle', dur: 0.05, gain: 0.1 }); break;
    case 'hit_ore': noise({ dur: 0.05, gain: 0.24, filterFreq: 2100, q: 2 }); tone({ freq: 2600, freq2: 1900, type: 'triangle', dur: 0.07, gain: 0.12 }); break;
    case 'hit_wood': noise({ dur: 0.06, gain: 0.22, filterFreq: 650, q: 1.4 }); tone({ freq: 260, freq2: 180, type: 'triangle', dur: 0.06, gain: 0.1 }); break;
    case 'break': noise({ dur: 0.22, gain: 0.3, filterFreq: 800, sweepTo: 250 }); tone({ freq: 160, freq2: 70, type: 'triangle', dur: 0.16, gain: 0.16 }); break;
    case 'place': noise({ dur: 0.07, gain: 0.2, filterFreq: 420 }); tone({ freq: 190, freq2: 120, type: 'triangle', dur: 0.07, gain: 0.12 }); break;
    // 战斗
    case 'swing': noise({ dur: 0.13, gain: 0.14, filterFreq: 600, filterType: 'bandpass', q: 1.2, sweepTo: 1500 }); break;
    case 'smack': noise({ dur: 0.06, gain: 0.28, filterFreq: 900, q: 1.2 }); tone({ freq: 150, freq2: 70, type: 'square', dur: 0.08, gain: 0.14 }); break;
    case 'hurt': tone({ freq: 210, freq2: 80, type: 'sawtooth', dur: 0.2, gain: 0.22 }); noise({ dur: 0.1, gain: 0.16, filterFreq: 600 }); break;
    case 'die': tone({ freq: 300, freq2: 60, type: 'sawtooth', dur: 0.5, gain: 0.22 }); break;
    // 交互
    case 'door': tone({ freq: 170, freq2: 110, type: 'sawtooth', dur: 0.16, gain: 0.1 }); noise({ dur: 0.08, gain: 0.14, filterFreq: 500 }); break;
    case 'lamp': tone({ freq: 900, freq2: 1100, type: 'triangle', dur: 0.07, gain: 0.1 }); break;
    case 'fireOn': noise({ dur: 0.35, gain: 0.26, filterFreq: 700, sweepTo: 300 }); break;
    case 'fireOff': noise({ dur: 0.22, gain: 0.2, filterFreq: 400, sweepTo: 160 }); break;
    case 'crackle': noise({ dur: 0.03, gain: 0.08 + Math.random() * 0.1, filterFreq: 1800 + Math.random() * 1500, q: 2.5 }); break;
    case 'sleep': tone({ freq: 392, dur: 0.25, gain: 0.1 }); tone({ freq: 330, dur: 0.3, gain: 0.09, delay: 0.22 }); tone({ freq: 262, dur: 0.45, gain: 0.08, delay: 0.46 }); break;
    case 'time': tone({ freq: 660, dur: 0.12, gain: 0.1 }); tone({ freq: 880, dur: 0.18, gain: 0.09, delay: 0.09 }); break;
    // 合成
    case 'craft': tone({ freq: 523, dur: 0.1, gain: 0.16 }); tone({ freq: 659, dur: 0.1, gain: 0.16, delay: 0.08 }); tone({ freq: 784, dur: 0.16, gain: 0.17, delay: 0.16 }); break;
    // 联机
    case 'join': tone({ freq: 523, dur: 0.1, gain: 0.12 }); tone({ freq: 784, dur: 0.16, gain: 0.12, delay: 0.08 }); break;
    case 'leave': tone({ freq: 440, dur: 0.12, gain: 0.1 }); tone({ freq: 330, dur: 0.16, gain: 0.1, delay: 0.09 }); break;
    default: break;
  }
}
