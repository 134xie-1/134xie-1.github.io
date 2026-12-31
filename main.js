/* 浮空岛 — low-poly floating island scene rendered with WebGL. */

import { mqttConnect, ntfyConnect, localConnect } from './net.js?v=6.56';
import { sfx, unlockAudio, setMuted, isMuted, startAmbient } from './audio.js?v=6.56';

// 首次触摸/按键时解锁音频（浏览器要求用户手势）
window.addEventListener('pointerdown', () => { unlockAudio(); }, { passive: true });
window.addEventListener('keydown', () => { unlockAudio(); }, { passive: true });
// 所有按钮点击的通用轻响
document.addEventListener('click', (e) => {
  const btn = e.target && e.target.closest ? e.target.closest('button') : null;
  if (btn) sfx('click');
});

const canvas = document.getElementById('gl');
const hint = document.getElementById('hint');
const fallback = document.getElementById('fallback');
const chips = Array.from(document.querySelectorAll('.chip'));
const autoBtn = document.getElementById('autoBtn');
const resetBtn = document.getElementById('resetBtn');
const modeBtn = document.getElementById('modeBtn');
const fpUI = document.getElementById('fpUI');
const orbitUI = document.getElementById('orbitUI');
const crosshairEl = document.getElementById('crosshair');
const stickEl = document.getElementById('stick');
const stickKnob = document.getElementById('stickKnob');
const jumpBtn = document.getElementById('jumpBtn');
const interactBtn = document.getElementById('interactBtn');
const attackBtn = document.getElementById('attackBtn');
const attackLabel = document.getElementById('attackLabel');
const toastEl = document.getElementById('toast');
const fadeEl = document.getElementById('fade');
const flowerBadge = document.getElementById('flowerBadge');
const fsBtn = document.getElementById('fsBtn');
const landBtn = document.getElementById('landBtn');
const scooterBtn = document.getElementById('scooterBtn');
const exitBtn = document.getElementById('exitBtn');
const hpWrap = document.getElementById('hpWrap');
const hpFill = document.getElementById('hpFill');
const pvpChip = document.getElementById('pvpChip');
const resBadge = document.getElementById('resBadge');
// 主线 / 新手教程
const storyChip = document.getElementById('storyChip');
const storyChipText = document.getElementById('storyChipText');
const shardChip = document.getElementById('shardChip');
const shardChipText = document.getElementById('shardChipText');
const storyPanel = document.getElementById('storyPanel');
const storyIntroEl = document.getElementById('storyIntro');
const storyListEl = document.getElementById('storyList');
const storyBar = document.getElementById('storyBar');
const storyPct = document.getElementById('storyPct');
const storyCoresEl = document.getElementById('storyCores');
const storyNowEl = document.getElementById('storyNow');
const storyCloseBtn = document.getElementById('storyClose');
const storyEndEl = document.getElementById('storyEnd');
const storyEndStats = document.getElementById('storyEndStats');
const storyEndStay = document.getElementById('storyEndStay');
const storyEndMenu = document.getElementById('storyEndMenu');
const tutHud = document.getElementById('tutHud');
const tutStepNo = document.getElementById('tutStepNo');
const tutText = document.getElementById('tutText');
const tutSkipBtn = document.getElementById('tutSkipBtn');
const tutExitBtn = document.getElementById('tutExitBtn');
const tutMarker = document.getElementById('tutMarker');
const tutNameTag = document.getElementById('tutNameTag');
const bossBarEl = document.getElementById('bossBar');
const bossHpText = document.getElementById('bossHpText');
const bossHpFill = document.getElementById('bossHpFill');
const bossNameEl = document.getElementById('bossName');
const bossCastEl = document.getElementById('bossCast');
const summonFlashEl = document.getElementById('summonFlash');
const bossFxEl = document.getElementById('bossFx');
const hurtFlashEl = document.getElementById('hurtFlash');
const toolChips = [...document.querySelectorAll('.tool-chip')];

// ---------- 禁止网页本身被放大（缩放只作用于岛上的镜头） ----------
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 1) e.preventDefault();
}, { passive: false });
document.addEventListener('dblclick', (e) => e.preventDefault());
window.addEventListener('wheel', (e) => {
  if (e.ctrlKey) e.preventDefault();
}, { passive: false });

// ---------- 手动横屏 / 竖屏（CSS 旋转舞台铺满屏幕） ----------
let landscapeOn = false; // 逻辑方向：true = 横屏显示
function physicalLandscape() {
  return window.innerWidth > window.innerHeight;
}
function landscapeRotated() {
  // 只有逻辑方向和物理方向不一致时才需要 CSS 旋转，避免重复旋转
  return landscapeOn !== physicalLandscape();
}
function fixPoint(e) {
  if (!landscapeRotated()) return { x: e.clientX, y: e.clientY };
  // 屏幕坐标 → 旋转后的舞台内坐标
  return { x: e.clientY, y: window.innerWidth - e.clientX };
}
function setLandscape(on) {
  landscapeOn = on;
  landBtn.classList.toggle('on', on);
  landBtn.textContent = on ? '竖屏' : '横屏';
  landBtn.setAttribute('aria-label', on ? '切回竖屏' : '切换横屏');
  const lb2 = document.getElementById('landBtn2');
  if (lb2) lb2.textContent = on ? '竖' : '横';
  const rot = landscapeRotated();
  document.body.classList.toggle('landscape', rot);
  resizePending = true;
  try { resize(); } catch (err) { /* resize 还没就绪时交给下一帧 */ }
  hideHint();
  toast(on ? '已切换横屏 · 把手机横过来看' : '已切回竖屏');
}
function applyLandscapeClass() {
  const rot = landscapeRotated();
  if (document.body.classList.contains('landscape') !== rot) {
    document.body.classList.toggle('landscape', rot);
    resizePending = true;
    try { resize(); } catch (err) { /* ignore */ }
  }
}
landBtn.addEventListener('click', () => setLandscape(!landscapeOn));
window.addEventListener('resize', () => { applyLandscapeClass(); });
window.addEventListener('orientationchange', () => { setTimeout(applyLandscapeClass, 150); });
const exploreSummary = document.getElementById('exploreSummary');
const journalBtn = document.getElementById('journalBtn');
const journalEl = document.getElementById('journal');
const journalClose = document.getElementById('journalClose');
const journalList = document.getElementById('journalList');
const statFlowers = document.getElementById('statFlowers');
const statDone = document.getElementById('statDone');
const journalBar = document.getElementById('journalBar');
const journalPct = document.getElementById('journalPct');
const resetProgress = document.getElementById('resetProgress');

const gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' })
  || canvas.getContext('experimental-webgl');

if (!gl) {
  fallback.hidden = false;
  canvas.style.display = 'none';
  throw new Error('WebGL is not available');
}

/* ---------- tiny math ---------- */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const v3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross: (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  norm(a) {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
};

const M4 = {
  identity: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  multiply(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1]
          + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  },
  perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  },
  lookAt(eye, center, up) {
    const z = v3.norm(v3.sub(eye, center));
    const x = v3.norm(v3.cross(up, z));
    const y = v3.cross(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]),
      -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]),
      -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]),
      1,
    ]);
  },
  model(px, py, pz, yaw, scale = 1) {
    const c = Math.cos(yaw) * scale;
    const s = Math.sin(yaw) * scale;
    return new Float32Array([
      c, 0, -s, 0,
      0, scale, 0, 0,
      s, 0, c, 0,
      px, py, pz, 1,
    ]);
  },
  translate(px, py, pz) {
    return new Float32Array([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      px, py, pz, 1,
    ]);
  },
  rotX(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([
      1, 0, 0, 0,
      0, c, s, 0,
      0, -s, c, 0,
      0, 0, 0, 1,
    ]);
  },
  rotZ(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([
      c, s, 0, 0,
      -s, c, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1,
    ]);
  },
  invert(a) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return M4.identity();
    det = 1 / det;
    return new Float32Array([
      (a11 * b11 - a12 * b10 + a13 * b09) * det,
      (a02 * b10 - a01 * b11 - a03 * b09) * det,
      (a31 * b05 - a32 * b04 + a33 * b03) * det,
      (a22 * b04 - a21 * b05 - a23 * b03) * det,
      (a12 * b08 - a10 * b11 - a13 * b07) * det,
      (a00 * b11 - a02 * b08 + a03 * b07) * det,
      (a32 * b02 - a30 * b05 - a33 * b01) * det,
      (a20 * b05 - a22 * b02 + a23 * b01) * det,
      (a10 * b10 - a11 * b08 + a13 * b06) * det,
      (a01 * b08 - a00 * b10 - a03 * b06) * det,
      (a30 * b04 - a31 * b02 + a33 * b00) * det,
      (a21 * b02 - a20 * b04 - a23 * b00) * det,
      (a11 * b07 - a10 * b09 - a12 * b06) * det,
      (a00 * b09 - a01 * b07 + a02 * b06) * det,
      (a31 * b01 - a30 * b03 - a32 * b00) * det,
      (a20 * b03 - a21 * b01 + a22 * b00) * det,
    ]);
  },
};

function makeFrame(px, py, pz, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return (x, y, z) => [px + x * c + z * s, py + y, pz - x * s + z * c];
}

/* ---------- color + rng ---------- */

function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function vary(col, rnd, amt = 0.1) {
  const f = 1 + (rnd() - 0.5) * 2 * amt;
  return [col[0] * f, col[1] * f, col[2] * f];
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- flat-shaded mesh builder ---------- */

function makeBuilder() {
  const verts = [];
  function face(a, b, c, col) {
    const n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a)));
    for (const p of [a, b, c]) {
      verts.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2]);
    }
  }
  function quad(a, b, c, d, col) {
    face(a, b, c, col);
    face(a, c, d, col);
  }
  function faceUp(a, b, c, col) {
    const n = v3.cross(v3.sub(b, a), v3.sub(c, a));
    if (n[1] < 0) face(a, c, b, col);
    else face(a, b, c, col);
  }
  function quadUp(a, b, c, d, col) {
    faceUp(a, b, c, col);
    faceUp(a, c, d, col);
  }
  return { verts, face, quad, faceUp, quadUp };
}

const ICO = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map((p) => {
    const l = Math.hypot(p[0], p[1], p[2]);
    return [p[0] / l, p[1] / l, p[2] / l];
  });
  const f = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  return { v, f };
})();

function addIco(b, cx, cy, cz, sx, sy, sz, col, rnd, amt = 0.08) {
  const pts = ICO.v.map((p) => [cx + p[0] * sx, cy + p[1] * sy, cz + p[2] * sz]);
  for (const [ia, ib, ic] of ICO.f) {
    let a = pts[ia];
    let bb = pts[ib];
    let cc = pts[ic];
    const n = v3.cross(v3.sub(bb, a), v3.sub(cc, a));
    const mx = (a[0] + bb[0] + cc[0]) / 3 - cx;
    const my = (a[1] + bb[1] + cc[1]) / 3 - cy;
    const mz = (a[2] + bb[2] + cc[2]) / 3 - cz;
    if (n[0] * mx + n[1] * my + n[2] * mz < 0) {
      const tmp = bb;
      bb = cc;
      cc = tmp;
    }
    b.face(a, bb, cc, vary(col, rnd, amt));
  }
}

/* ---------- scene geometry ---------- */

const wb = makeBuilder();   // opaque world
const gb = makeBuilder();   // glowing windows
const wfb = makeBuilder();  // waterfall ribbon (flow shader)
const lbLantern = makeBuilder(); // 提灯+室内暖光（可开关）
const lbFire = makeBuilder();    // 篝火光（可点燃/熄灭）
const pondFlowB = makeBuilder(); // 水面涟漪
const pondWallB = makeBuilder(); // 水下斜壁（封住湖底）
const lilyB = makeBuilder();     // 睡莲

const ISLE_R = 19.6;   // 新岛半径：面积约为原来的 10 倍
const OLD_R = 6.2;     // 原来的小岛半径（中心区域地形保持原样，旧存档的方块不会错位）
const OLD_RIN = 3.1;
const POND = { x: -2.2, z: 1.2, rx: 0.92, rz: 0.8 };
const STREAM_DIR = v3.norm([POND.x, 0, POND.z]);
const STREAM_SIDE = [-STREAM_DIR[2], 0, STREAM_DIR[0]];

function groundY(r) {
  if (r <= OLD_RIN) return 0.10 - 0.04 * (r / OLD_RIN);
  if (r <= OLD_R) return 0.06 * (1 - (r - OLD_RIN) / (OLD_R - OLD_RIN));
  return 0;
}
// 新扩展的外圈地形：从旧岛边缘（r=6.2，高度约0）平滑起伏延伸到新岛边缘（r=19.6，高度0）
function outerGroundY(x, z, r) {
  if (r <= OLD_R) return groundY(r);
  if (r >= ISLE_R) return 0;
  const t = (r - OLD_R) / (ISLE_R - OLD_R);
  const edge = Math.sin(Math.min(1, t) * Math.PI);
  const hills =
    0.16 * Math.sin(x * 0.42 + 0.8) * Math.cos(z * 0.38 - 0.5) +
    0.09 * Math.sin((x + z) * 0.75 + 1.9);
  let h = Math.max(0, edge * (0.18 + hills) + 0.015 * Math.sin(t * Math.PI));
  // 沿着溪流方向压低一点地形，给溪流留出浅浅的河谷
  const along = x * STREAM_DIR[0] + z * STREAM_DIR[2];
  const lateral = x * STREAM_SIDE[0] + z * STREAM_SIDE[2];
  if (along > 0) {
    const valley = Math.exp(-(lateral * lateral) / (2 * 1.5 * 1.5));
    h = Math.max(0, h * (1 - 0.62 * valley));
  }
  return h;
}
const WL = groundY(Math.hypot(POND.x, POND.z)) + 0.03;

// 池塘盆地的实际地形高度（地面 + 湖盆凹陷 + 环形草堤）
// 凹陷严格限制在水面内侧，堤外草地平滑恢复原高，不会出现“凹下去的一块”
function carvePond2D(x, z) {
  const ux = (x - POND.x) / POND.rx;
  const uz = (z - POND.z) / POND.rz;
  const d = Math.hypot(ux, uz);
  const basin = -0.6 * Math.exp(-(d * d) / (2 * 0.82 * 0.82));
  const bank = 0.6 * Math.exp(-((d - 1.02) * (d - 1.02)) / (2 * 0.17 * 0.17));
  const cut = d < 1.15 ? 1 : Math.max(0, 1 - (d - 1.15) / 0.5);
  return (basin + bank) * cut;
}
function terrainY(x, z) {
  const r = Math.hypot(x, z);
  return outerGroundY(x, z, r) + carvePond2D(x, z);
}


/* ---------- 大岛周围的小岛与小桥（每份存档一个随机种子，生成后固定） ---------- */
const ARCH = { seed: 0, islands: [], bridges: [], reach: 0 };
const ARCH_BRIDGE_W = 1.9; // 小岛之间/直通大岛的小桥宽度（v5.85：原 0.95，加宽到 2 倍）
function newArchSeed() { return 1 + Math.floor(Math.random() * 2000000000); }
function makeArchBridge(a, b, kind) {
  // 两端稍微伸进岛面一点，避免接缝
  const dx = b.cx - a.cx, dz = b.cz - a.cz;
  const lenC = Math.hypot(dx, dz) || 1;
  const ux = dx / lenC, uz = dz / lenC;
  const aR = (kind === 'main' ? ISLE_R : a.r) - (kind === 'main' ? 0.45 : 0.35);
  const bR = b.r - 0.35;
  const ax = a.cx + ux * aR, az = a.cz + uz * aR;
  const bx = b.cx - ux * bR, bz = b.cz - uz * bR;
  const ay = (kind === 'main' ? terrainY(ax, az) : a.h) + 0.012;
  const by = b.h + 0.012;
  return { kind, ax, az, bx, bz, ay, by, len: Math.hypot(bx - ax, bz - az), w: ARCH_BRIDGE_W };
}
function generateArchipelago(seed) {
  const rnd = rng((seed >>> 0) || 1);
  const count = 7 + Math.floor(rnd() * 2); // 7~8 个小岛
  const islands = [];
  const base = rnd() * Math.PI * 2;
  const step = (Math.PI * 2) / count;
  for (let i = 0; i < count; i++) {
    const ang = base + i * step + (rnd() - 0.5) * step * 0.44;
    const r = 2.2 + rnd() * 1.5;          // 小岛半径 2.2~3.7
    const gap = 3.6 + rnd() * 3.8;        // 小岛和大岛之间的空隙 3.6~7.4
    const dist = ISLE_R + r + gap;        // 小岛中心离大岛中心
    islands.push({
      i, ang, r, dist,
      cx: Math.cos(ang) * dist, cz: Math.sin(ang) * dist,
      h: 0.16 + rnd() * 0.46,             // 岛面高度
      seed: 1 + Math.floor(rnd() * 1000000000),
    });
  }
  const bridges = [];
  // 相邻小岛之间的小桥（围成一圈）
  for (let i = 0; i < count; i++) bridges.push(makeArchBridge(islands[i], islands[(i + 1) % count], 'ring'));
  // 两座小桥直通大岛：离大岛最近的一座小岛 + 大致在它对面的那座
  const byDist = [...islands].sort((p, q) => p.dist - q.dist);
  const nearA = byDist[0];
  let nearB = byDist[1];
  let bestOpp = Infinity;
  for (const isl of islands) {
    if (isl === nearA) continue;
    const d = Math.abs(Math.atan2(Math.sin(isl.ang - nearA.ang - Math.PI), Math.cos(isl.ang - nearA.ang - Math.PI)));
    if (d < bestOpp) { bestOpp = d; nearB = isl; }
  }
  const main = { cx: 0, cz: 0, r: ISLE_R, h: 0 };
  bridges.push(makeArchBridge(main, nearA, 'main'));
  if (nearB && nearB !== nearA) bridges.push(makeArchBridge(main, nearB, 'main'));
  let reach = ISLE_R;
  for (const isl of islands) reach = Math.max(reach, Math.hypot(isl.cx, isl.cz) + isl.r);
  ARCH.seed = (seed >>> 0) || 1;
  ARCH.islands = islands;
  ARCH.bridges = bridges;
  ARCH.reach = reach;
  return true;
}
function setArchSeed(seed) {
  seed = (Math.floor(Number(seed) || 0) >>> 0) || 1;
  if (ARCH.seed === seed && ARCH.islands.length) return false;
  return generateArchipelago(seed);
}
// 物理：小岛 / 小桥在哪、桥面多高
function smallIsleAt(x, z) {
  for (const isl of ARCH.islands) {
    const dx = x - isl.cx, dz = z - isl.cz;
    if (dx * dx + dz * dz <= isl.r * isl.r) return isl;
  }
  return null;
}
function smallIsleWalkAt(x, z) {
  for (const isl of ARCH.islands) {
    const dx = x - isl.cx, dz = z - isl.cz;
    const wr = isl.r - 0.32;
    if (dx * dx + dz * dz <= wr * wr) return true;
  }
  return false;
}
function bridgeAt(x, z, forWalk) {
  for (const b of ARCH.bridges) {
    const dx = b.bx - b.ax, dz = b.bz - b.az;
    const l2 = dx * dx + dz * dz || 1e-6;
    const t = ((x - b.ax) * dx + (z - b.az) * dz) / l2;
    if (t < -0.02 || t > 1.02) continue;
    const lat = Math.hypot(x - (b.ax + dx * t), z - (b.az + dz * t));
    const half = forWalk ? (b.w * 0.5 - 0.07) : (b.w * 0.5 + 0.3);
    if (lat <= half) return { b, t: t < 0 ? 0 : t > 1 ? 1 : t, lat };
  }
  return null;
}
function bridgeDeckY(b, t) { return b.ay + (b.by - b.ay) * t; }
// 浮空岛上“能站的地面高度”：大岛地形 + 小岛岛面 + 桥面（取最高）
function isleSurfaceY(x, z) {
  let y = terrainY(x, z);
  const isl = smallIsleAt(x, z);
  if (isl && isl.h > y) y = isl.h;
  const br = bridgeAt(x, z, false);
  if (br) { const by = bridgeDeckY(br.b, br.t); if (by > y) y = by; }
  return y;
}

/* ---------- 小岛与小桥的 3D 模型（合并成一个网格） ---------- */
function addArchPost(b, cx, yTop, cz, hw, hDown, ux, uz, nx, nz, col) {
  const y1 = yTop, y0 = yTop - hDown;
  const A = (su, sn, yy) => [cx + ux * hw * su + nx * hw * sn, yy, cz + uz * hw * su + nz * hw * sn];
  const a0 = A(-1, -1, y0), a1 = A(1, -1, y0), a2 = A(1, 1, y0), a3 = A(-1, 1, y0);
  const b0 = A(-1, -1, y1), b1 = A(1, -1, y1), b2 = A(1, 1, y1), b3 = A(-1, 1, y1);
  b.quad(a0, a1, b1, b0, col);
  b.quad(a1, a2, b2, b1, col);
  b.quad(a2, a3, b3, b2, col);
  b.quad(a3, a0, b0, b3, col);
  b.quad(b0, b1, b2, b3, col);
}
function addArchBridgeMesh(b, br, rnd, WOOD_A, WOOD_B, BEAM) {
  const dx = br.bx - br.ax, dz = br.bz - br.az;
  const len = Math.hypot(dx, dz) || 0.01;
  const ux = dx / len, uz = dz / len;
  const nx = -uz, nz = ux;
  const half = br.w * 0.5;
  const thick = 0.07;
  const segs = Math.max(2, Math.ceil(len / 0.55));
  const P = (t, side, dy) => [br.ax + dx * t + nx * half * side, bridgeDeckY(br, t) - dy, br.az + dz * t + nz * half * side];
  for (let k = 0; k < segs; k++) {
    const t0 = k / segs, t1 = (k + 1) / segs;
    const colTop = vary(k % 2 ? WOOD_A : WOOD_B, rnd, 0.05);
    const colSide = vary(BEAM, rnd, 0.06);
    b.quadUp(P(t0, -1, 0), P(t0, 1, 0), P(t1, 1, 0), P(t1, -1, 0), colTop);
    b.quad(P(t0, -1, 0), P(t1, -1, 0), P(t1, -1, thick), P(t0, -1, thick), colSide);
    b.quad(P(t0, 1, 0), P(t0, 1, thick), P(t1, 1, thick), P(t1, 1, 0), colSide);
    b.quad(P(t0, -1, thick), P(t1, -1, thick), P(t1, 1, thick), P(t0, 1, thick), vary(BEAM, rnd, 0.05));
  }
  // 两侧顶部扶手 + 立柱
  const railH = 0.34, railW = 0.035, railThick = 0.035;
  for (const side of [-1, 1]) {
    const px = nx * (half - 0.02) * side, pz = nz * (half - 0.02) * side;
    for (let k = 0; k < segs; k++) {
      const t0 = k / segs, t1 = (k + 1) / segs;
      const x0 = br.ax + dx * t0 + px, z0 = br.az + dz * t0 + pz;
      const x1 = br.ax + dx * t1 + px, z1 = br.az + dz * t1 + pz;
      const y0 = bridgeDeckY(br, t0), y1 = bridgeDeckY(br, t1);
      const col = vary(BEAM, rnd, 0.05);
      const pts = [
        [x0 - nx * railW, y0 + railH - railThick, z0 - nz * railW], [x0 + nx * railW, y0 + railH - railThick, z0 + nz * railW],
        [x0 + nx * railW, y0 + railH, z0 + nz * railW], [x0 - nx * railW, y0 + railH, z0 - nz * railW],
      ];
      const pts1 = pts.map((q) => [q[0] + (x1 - x0), q[1] + (y1 - y0), q[2] + (z1 - z0)]);
      b.quad(pts[0], pts[1], pts1[1], pts1[0], col);
      b.quad(pts[2], pts[3], pts1[3], pts1[2], col);
      b.quad(pts[1], pts[2], pts1[2], pts1[1], col);
      b.quad(pts[3], pts[0], pts1[0], pts1[3], col);
    }
    const posts = Math.max(2, Math.round(len / 2.4));
    for (let k = 0; k <= posts; k++) {
      const t = Math.min(0.97, Math.max(0.03, k / posts));
      const cx = br.ax + dx * t + px, cz = br.az + dz * t + pz;
      const y = bridgeDeckY(br, t);
      addArchPost(b, cx, y + railH + 0.03, cz, 0.05, railH + 0.03 + thick, ux, uz, nx, nz, vary(BEAM, rnd, 0.06));
    }
  }
}
function buildArchipelagoMesh() {
  const b = makeBuilder();
  const GRASS = hex('#66b34c'), GRASS2 = hex('#59a646'), EARTH = hex('#7a573a');
  const ROCK1 = hex('#8b7b6a'), ROCK2 = hex('#766a5d'), ROCK3 = hex('#645c54');
  const WOOD_A = hex('#b08556'), WOOD_B = hex('#9a7046'), BEAM = hex('#6e4d31');
  const LEAF = hex('#3f8a3f'), LEAF2 = hex('#5fa84a');
  const FLOWERS = ['#ffd95e', '#ff9fc4', '#ffffff', '#c9a1ff'];
  for (const isl of ARCH.islands) {
    const rnd = rng(isl.seed);
    const S = 14;
    const angles = [];
    const rimR = [];
    for (let i = 0; i < S; i++) {
      angles.push((i / S) * Math.PI * 2);
      rimR.push(isl.r * (0.95 + rnd() * 0.1));
    }
    const ring = angles.map((a, i) => [isl.cx + Math.cos(a) * rimR[i], isl.h, isl.cz + Math.sin(a) * rimR[i]]);
    const center = [isl.cx, isl.h, isl.cz];
    for (let i = 0; i < S; i++) {
      const j = (i + 1) % S;
      b.faceUp(center, ring[i], ring[j], vary(i % 2 ? GRASS : GRASS2, rnd, 0.08));
    }
    const e1 = angles.map((a, i) => [isl.cx + Math.cos(a) * rimR[i] * 0.94, isl.h - 0.38 - rnd() * 0.1, isl.cz + Math.sin(a) * rimR[i] * 0.94]);
    const e2 = angles.map((a, i) => [isl.cx + Math.cos(a) * rimR[i] * 0.74, isl.h - 0.95 - rnd() * 0.18, isl.cz + Math.sin(a) * rimR[i] * 0.74]);
    const e3 = angles.map((a, i) => [isl.cx + Math.cos(a) * rimR[i] * 0.44, isl.h - 1.65 - rnd() * 0.2, isl.cz + Math.sin(a) * rimR[i] * 0.44]);
    const tip = [isl.cx + (rnd() - 0.5) * 0.5, isl.h - 2.7 - rnd() * 0.5, isl.cz + (rnd() - 0.5) * 0.5];
    for (let i = 0; i < S; i++) {
      const j = (i + 1) % S;
      b.quad(ring[i], e1[i], e1[j], ring[j], vary(EARTH, rnd, 0.1));
      b.quad(e1[i], e2[i], e2[j], e1[j], vary(ROCK1, rnd, 0.1));
      b.quad(e2[i], e3[i], e3[j], e2[j], vary(ROCK2, rnd, 0.1));
      b.face(e3[i], tip, e3[j], vary(ROCK3, rnd, 0.1));
    }
    // 小灌木（装饰，可穿过）
    const bushes = 1 + Math.floor(rnd() * 2);
    for (let k = 0; k < bushes; k++) {
      const a = rnd() * Math.PI * 2;
      const rr = isl.r * (0.25 + rnd() * 0.35);
      const bx = isl.cx + Math.cos(a) * rr, bz = isl.cz + Math.sin(a) * rr;
      const bs = 0.26 + rnd() * 0.12;
      addIco(b, bx, isl.h + bs * 0.55, bz, bs, bs * 0.72, bs, vary(rnd() < 0.5 ? LEAF : LEAF2, rnd, 0.1), rnd, 0.12);
    }
    // 几朵装饰小花
    for (let k = 0; k < 3; k++) {
      const a = rnd() * Math.PI * 2;
      const rr = isl.r * (0.18 + rnd() * 0.5);
      const fx = isl.cx + Math.cos(a) * rr, fz = isl.cz + Math.sin(a) * rr;
      const fc = hex(FLOWERS[Math.floor(rnd() * FLOWERS.length)]);
      addIco(b, fx, isl.h + 0.03, fz, 0.016, 0.045, 0.016, LEAF2, rnd, 0.05);
      addIco(b, fx, isl.h + 0.08, fz, 0.036, 0.026, 0.036, fc, rnd, 0.06);
    }
  }
  ARCH.bridges.forEach((br, bi) => addArchBridgeMesh(b, br, rng(7000 + bi * 977), WOOD_A, WOOD_B, BEAM));
  return b;
}

function buildIsland() {
  const rnd = rng(11);
  const S = 32;
  const angles = [];
  const rimR = [];
  for (let i = 0; i < S; i++) {
    angles.push(-(i / S) * Math.PI * 2 + (rnd() - 0.5) * 0.06);
    rimR.push(ISLE_R + (rnd() - 0.5) * 0.3);
  }
  // 多圈网格：中心老岛保持原高度，外圈跟着新地形起伏
  const ringR = [OLD_RIN, OLD_R, 8.2, 10.2, 12.2, 14.2, 16.2, 18.0, ISLE_R];
  const rings = ringR.map((rr, k) => angles.map((a, i) => {
    const jitter = k === 0 ? (rnd() - 0.5) * 0.16 : k === 1 ? (rnd() - 0.5) * 0.2 : (rnd() - 0.5) * 0.24;
    const r = k === ringR.length - 1 ? rimR[i] : rr + jitter;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    return [x, Math.max(0, terrainY(x, z)), z];
  }));

  const GRASS = hex('#63b04b');
  const GRASS2 = hex('#58a447');
  const EARTH = hex('#7a573a');
  const ROCK1 = hex('#8b7b6a');
  const ROCK2 = hex('#766a5d');
  const ROCK3 = hex('#645c54');

  const center = [0, 0.11, 0];
  for (let i = 0; i < S; i++) {
    const j = (i + 1) % S;
    wb.face(center, rings[0][i], rings[0][j], vary(GRASS, rnd, 0.08));
  }
  for (let k = 0; k < rings.length - 1; k++) {
    const A = rings[k], B = rings[k + 1];
    for (let i = 0; i < S; i++) {
      const j = (i + 1) % S;
      wb.face(A[i], B[i], B[j], vary(k % 2 ? GRASS : GRASS2, rnd, 0.09));
      wb.face(A[i], B[j], A[j], vary(k % 2 ? GRASS2 : GRASS, rnd, 0.09));
    }
  }

  const rim = rings[rings.length - 1];
  const rEarth = angles.map((a, i) => {
    const r = rimR[i] * 0.985 + (rnd() - 0.5) * 0.15;
    return [Math.cos(a) * r, -1.1 + (rnd() - 0.5) * 0.12, Math.sin(a) * r];
  });
  const rRock1 = angles.map((a, i) => {
    const r = rimR[i] * 0.8 + (rnd() - 0.5) * 0.2;
    return [Math.cos(a) * r, -2.7 + (rnd() - 0.5) * 0.25, Math.sin(a) * r];
  });
  const rRock2 = angles.map((a, i) => {
    const r = rimR[i] * 0.5 + (rnd() - 0.5) * 0.16;
    return [Math.cos(a) * r, -4.4 + (rnd() - 0.5) * 0.25, Math.sin(a) * r];
  });
  const tip = [0.4, -6.8, -0.2];

  for (let i = 0; i < S; i++) {
    const j = (i + 1) % S;
    wb.quad(rim[i], rEarth[i], rEarth[j], rim[j], vary(EARTH, rnd, 0.1));
    wb.quad(rEarth[i], rRock1[i], rRock1[j], rEarth[j], vary(ROCK1, rnd, 0.1));
    wb.quad(rRock1[i], rRock2[i], rRock2[j], rRock1[j], vary(ROCK2, rnd, 0.1));
    wb.face(rRock2[i], tip, rRock2[j], vary(ROCK3, rnd, 0.1));
  }

  // 岛底垂下的岩石（分布在整个新岛底部）
  const hang = [
    [1.95, -2.85, 0.95, 0.5], [-2.1, -3.0, -0.8, 0.44], [0.35, -3.85, 1.5, 0.38],
    [-0.7, -4.0, -1.35, 0.35], [2.3, -4.3, -1.5, 0.3], [-2.6, -4.4, 1.1, 0.28],
    [7.5, -3.6, 3.4, 0.6], [-8.2, -3.5, 2.1, 0.55], [4.2, -4.6, -8.6, 0.58],
    [-3.5, -4.8, 8.9, 0.5], [10.6, -3.8, -5.2, 0.62], [-11.3, -3.9, -4.4, 0.56],
    [6.8, -4.3, 9.7, 0.6], [-7.4, -4.4, -9.8, 0.5], [0.8, -5.2, -13.2, 0.54],
    [13.0, -3.4, 3.2, 0.45], [-13.6, -3.3, 4.6, 0.48], [0.2, -5.4, 8.2, 0.42],
  ];
  for (const [x, y, z, r] of hang) {
    addIco(wb, x, y, z, r, r * 1.25, r, vary(ROCK2, rnd, 0.05), rnd, 0.12);
  }
}

function addPine(b, x, baseY, z, s, seed) {
  const rnd = rng(seed);
  const TRUNK = hex('#6d4c34');
  const tiers = [
    { y: 0.42, r: 0.56, h: 0.74, col: hex('#3d8650') },
    { y: 0.86, r: 0.44, h: 0.66, col: hex('#47945b') },
    { y: 1.28, r: 0.31, h: 0.62, col: hex('#52a165') },
  ];

  const n = 5;
  const r0 = 0.085 * s;
  const r1 = 0.06 * s;
  const y0 = baseY;
  const y1 = baseY + 0.5 * s;
  for (let i = 0; i < n; i++) {
    const a0 = -(i / n) * Math.PI * 2;
    const a1 = -((i + 1) / n) * Math.PI * 2;
    const A = [x + Math.cos(a0) * r0, y0, z + Math.sin(a0) * r0];
    const B = [x + Math.cos(a1) * r0, y0, z + Math.sin(a1) * r0];
    const C = [x + Math.cos(a1) * r1, y1, z + Math.sin(a1) * r1];
    const D = [x + Math.cos(a0) * r1, y1, z + Math.sin(a0) * r1];
    b.quad(A, B, C, D, vary(TRUNK, rnd, 0.08));
  }

  const sides = 6;
  for (const tier of tiers) {
    const by = baseY + tier.y * s;
    const h = tier.h * s;
    const br = tier.r * s;
    const apex = [x, by + h, z];
    const ring = [];
    for (let i = 0; i < sides; i++) {
      const a = -(i / sides) * Math.PI * 2 + (rnd() - 0.5) * 0.14;
      const rr = br * (0.9 + rnd() * 0.2);
      ring.push([x + Math.cos(a) * rr, by + (rnd() - 0.5) * 0.03 * s, z + Math.sin(a) * rr]);
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      b.face(ring[i], ring[j], apex, vary(tier.col, rnd, 0.1));
    }
  }
}

function addPond() {
  const rnd = rng(23);
  const n = 14;
  const center = [POND.x, WL, POND.z];
  const rim = [];
  for (let i = 0; i < n; i++) {
    const a = -(i / n) * Math.PI * 2;
    const f = 0.96 + rnd() * 0.07;
    rim.push([POND.x + Math.cos(a) * POND.rx * f, WL, POND.z + Math.sin(a) * POND.rz * f]);
  }
  const c1 = hex('#3fa9e6');
  const c2 = hex('#77c9f4');
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    wb.faceUp(center, rim[i], rim[j], vary(i % 2 ? c1 : c2, rnd, 0.05));
  }
  // 一朵莲花点在睡莲叶间（睡莲叶由 buildPondDetails 画）
  {
    const lx = POND.x + 0.28;
    const lz = POND.z + 0.12;
    addIco(wb, lx, WL + 0.045, lz, 0.055, 0.04, 0.055, hex('#f3a5bd'), rnd, 0.07);
    addIco(wb, lx, WL + 0.066, lz, 0.022, 0.02, 0.022, hex('#ffe08a'), rnd, 0.05);
  }
}

function addWater() {
  const rnd = rng(31);
  const d = v3.norm([POND.x, 0, POND.z]);
  const side = [-d[2], 0, d[0]];

  const streamA = hex('#5dc0f2');
  const streamB = hex('#86d3f7');
  const streamEnd = ISLE_R - 0.3;
  const segs = 14;
  let prev = null;
  for (let k = 0; k <= segs; k++) {
    const t = k / segs;
    const rr = 3.35 + (streamEnd - 3.35) * t;
    const cx = d[0] * rr;
    const cz = d[2] * rr;
    const y = Math.max(0.01, terrainY(cx, cz)) + 0.036;
    const hw = 0.2 + 0.14 * Math.min(1, t * 2);
    const L = [cx + side[0] * hw, y, cz + side[2] * hw];
    const R = [cx - side[0] * hw, y, cz - side[2] * hw];
    if (prev) wb.quadUp(prev.L, prev.R, R, L, vary(k % 2 ? streamA : streamB, rnd, 0.05));
    prev = { L, R };
  }

  const fallR = streamEnd + 0.02;
  const fallY = Math.max(0.01, terrainY(d[0] * fallR, d[2] * fallR)) + 0.03;
  const steps = 10;
  let p = null;
  const wcol = hex('#d9f2ff');
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const rr = fallR + 1.05 * Math.pow(t, 0.85);
    const y = fallY - 5.1 * Math.pow(t, 1.15);
    const hw = 0.28 + 0.36 * t + (rnd() - 0.5) * 0.04;
    const cx = d[0] * rr;
    const cz = d[2] * rr;
    const L = [cx + side[0] * hw, y, cz + side[2] * hw];
    const R = [cx - side[0] * hw, y, cz - side[2] * hw];
    if (p) wfb.quad(p.L, p.R, R, L, vary(wcol, rnd, 0.02));
    p = { L, R };
  }
}

const HOUSE = { x: 1.5, z: -0.9, yaw: -0.35, baseY: 0.04, floorLocal: 0.065, S: 1.5 };

function buildCottage() {
  const rnd = rng(37);
  const T = makeFrame(HOUSE.x, HOUSE.baseY, HOUSE.z, HOUSE.yaw);
  const P = (x, y, z) => T(x * HOUSE.S, y * HOUSE.S, z * HOUSE.S);
  const WALL = hex('#efe3c8');
  const WALL2 = hex('#e6d7b7');
  const ROOF = hex('#c15a3d');
  const ROOF2 = hex('#b5523a');
  const WOOD = hex('#5f4530');
  const STONE = hex('#9c9284');
  const DARK = hex('#584f47');
  const GLOW = hex('#ffd977');
  const IN_WALL = hex('#f0e3c8');
  const IN_WOOD = hex('#b07a4a');
  const FLOOR = hex('#a2703f');

  // 以 ref 点为“内侧”的定向三角/四边面
  const rtri = (A, B, C, col, ref) => {
    const n = v3.cross(v3.sub(B, A), v3.sub(C, A));
    const mx = (A[0] + B[0] + C[0]) / 3 - ref[0];
    const my = (A[1] + B[1] + C[1]) / 3 - ref[1];
    const mz = (A[2] + B[2] + C[2]) / 3 - ref[2];
    if (n[0] * mx + n[1] * my + n[2] * mz < 0) wb.face(A, C, B, col);
    else wb.face(A, B, C, col);
  };
  const rquad = (A, B, C, D, col, ref) => {
    rtri(A, B, C, col, ref);
    rtri(A, C, D, col, ref);
  };
  const lquad = (a, b, c, d, col, refLocal) => {
    rquad(P(a[0], a[1], a[2]), P(b[0], b[1], b[2]), P(c[0], c[1], c[2]), P(d[0], d[1], d[2]), col, P(refLocal[0], refLocal[1], refLocal[2]));
  };
  const lbox = (x0, y0, z0, x1, y1, z1, col) => {
    const ref = P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const p = (x, y, z) => P(x, y, z);
    const c1 = vary(col, rnd, 0.05);
    const c2 = vary(col, rnd, 0.05);
    rquad(p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), c1, ref);
    rquad(p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), c2, ref);
    rquad(p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0), vary(col, rnd, 0.05), ref);
    rquad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), vary(col, rnd, 0.05), ref);
    rquad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), c1, ref);
    rquad(p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0), c2, ref);
  };

  // ---- 外墙 ----
  // 正面：留出门洞（x -0.25..0.25，高 0.73）
  wb.quad(P(-0.62, 0, 0.48), P(-0.25, 0, 0.48), P(-0.25, 0.86, 0.48), P(-0.62, 0.86, 0.48), vary(WALL, rnd, 0.04));
  wb.quad(P(0.25, 0, 0.48), P(0.62, 0, 0.48), P(0.62, 0.86, 0.48), P(0.25, 0.86, 0.48), vary(WALL, rnd, 0.04));
  wb.quad(P(-0.25, 0.73, 0.48), P(0.25, 0.73, 0.48), P(0.25, 0.86, 0.48), P(-0.25, 0.86, 0.48), vary(WALL, rnd, 0.04));
  wb.quad(P(0.62, 0, -0.48), P(-0.62, 0, -0.48), P(-0.62, 0.86, -0.48), P(0.62, 0.86, -0.48), vary(WALL2, rnd, 0.04));
  wb.quad(P(0.62, 0, 0.48), P(0.62, 0, -0.48), P(0.62, 0.86, -0.48), P(0.62, 0.86, 0.48), vary(WALL2, rnd, 0.04));
  wb.quad(P(-0.62, 0, -0.48), P(-0.62, 0, 0.48), P(-0.62, 0.86, 0.48), P(-0.62, 0.86, -0.48), vary(WALL, rnd, 0.04));

  // 山墙
  wb.face(P(0.62, 0.86, 0.48), P(0.62, 0.86, -0.48), P(0.62, 1.38, 0), vary(WALL, rnd, 0.04));
  wb.face(P(-0.62, 0.86, -0.48), P(-0.62, 0.86, 0.48), P(-0.62, 1.38, 0), vary(WALL2, rnd, 0.04));

  // 屋顶
  wb.quad(P(-0.74, 0.84, 0.6), P(0.74, 0.84, 0.6), P(0.74, 1.42, 0), P(-0.74, 1.42, 0), vary(ROOF, rnd, 0.05));
  wb.quad(P(0.74, 0.84, -0.6), P(-0.74, 0.84, -0.6), P(-0.74, 1.42, 0), P(0.74, 1.42, 0), vary(ROOF2, rnd, 0.05));

  // 烟囱
  wb.quad(P(0.28, 0.86, -0.18), P(0.44, 0.86, -0.18), P(0.44, 1.56, -0.18), P(0.28, 1.56, -0.18), STONE);
  wb.quad(P(0.44, 0.86, -0.34), P(0.28, 0.86, -0.34), P(0.28, 1.56, -0.34), P(0.44, 1.56, -0.34), vary(STONE, rnd, 0.05));
  wb.quad(P(0.28, 0.86, -0.34), P(0.28, 0.86, -0.18), P(0.28, 1.56, -0.18), P(0.28, 1.56, -0.34), vary(STONE, rnd, 0.05));
  wb.quad(P(0.44, 0.86, -0.18), P(0.44, 0.86, -0.34), P(0.44, 1.56, -0.34), P(0.44, 1.56, -0.18), vary(STONE, rnd, 0.05));
  wb.quad(P(0.28, 1.56, -0.18), P(0.44, 1.56, -0.18), P(0.44, 1.56, -0.34), P(0.28, 1.56, -0.34), DARK);

  // 门口台阶（与室内地板齐平）
  lbox(-0.28, 0.02, 0.44, 0.28, HOUSE.floorLocal, 0.72, STONE);
  // 门框
  lbox(-0.285, HOUSE.floorLocal, 0.44, -0.25, 0.77, 0.52, WOOD);
  lbox(0.25, HOUSE.floorLocal, 0.44, 0.285, 0.77, 0.52, WOOD);
  lbox(-0.285, 0.73, 0.44, 0.285, 0.77, 0.52, WOOD);
  // ---- 室内 ----
  // 木地板（四条木板）
  {
    const xs = [-0.6, -0.3, 0, 0.3, 0.6];
    for (let k = 0; k < 4; k++) {
      lquad(
        [xs[k], HOUSE.floorLocal, -0.46], [xs[k + 1], HOUSE.floorLocal, -0.46],
        [xs[k + 1], HOUSE.floorLocal, 0.46], [xs[k], HOUSE.floorLocal, 0.46],
        vary(FLOOR, rnd, 0.07), [0, -0.5, 0]
      );
    }
  }
  // 地毯
  lquad([-0.24, HOUSE.floorLocal + 0.004, -0.06], [0.24, HOUSE.floorLocal + 0.004, -0.06],
    [0.24, HOUSE.floorLocal + 0.004, 0.3], [-0.24, HOUSE.floorLocal + 0.004, 0.3], hex('#b5493c'), [0, -0.5, 0]);
  lquad([-0.15, HOUSE.floorLocal + 0.006, 0.02], [0.15, HOUSE.floorLocal + 0.006, 0.02],
    [0.15, HOUSE.floorLocal + 0.006, 0.22], [-0.15, HOUSE.floorLocal + 0.006, 0.22], hex('#e7c17b'), [0, -0.5, 0]);

  // 内墙：下半截木护墙板，上半截米色墙面
  const wallIn = (a, b, c, d, refLocal) => {
    lquad(...a, IN_WOOD, refLocal);
    lquad(...b, IN_WALL, refLocal);
  };
  // 后墙
  wallIn(
    [[-0.6, HOUSE.floorLocal, -0.46], [0.6, HOUSE.floorLocal, -0.46], [0.6, 0.3, -0.46], [-0.6, 0.3, -0.46]],
    [[-0.6, 0.3, -0.46], [0.6, 0.3, -0.46], [0.6, 0.84, -0.46], [-0.6, 0.84, -0.46]],
    null, null, [0, 0.45, 0.1]
  );
  // 左墙
  wallIn(
    [[-0.6, HOUSE.floorLocal, -0.46], [-0.6, HOUSE.floorLocal, 0.46], [-0.6, 0.3, 0.46], [-0.6, 0.3, -0.46]],
    [[-0.6, 0.3, -0.46], [-0.6, 0.3, 0.46], [-0.6, 0.84, 0.46], [-0.6, 0.84, -0.46]],
    null, null, [0.1, 0.45, 0]
  );
  // 右墙
  wallIn(
    [[0.6, HOUSE.floorLocal, 0.46], [0.6, HOUSE.floorLocal, -0.46], [0.6, 0.3, -0.46], [0.6, 0.3, 0.46]],
    [[0.6, 0.3, 0.46], [0.6, 0.3, -0.46], [0.6, 0.84, -0.46], [0.6, 0.84, 0.46]],
    null, null, [-0.1, 0.45, 0]
  );
  // 前墙内侧（门洞两侧 + 门楣）
  const frontRef = [0, 0.45, -0.1];
  lquad([-0.6, HOUSE.floorLocal, 0.46], [-0.25, HOUSE.floorLocal, 0.46], [-0.25, 0.3, 0.46], [-0.6, 0.3, 0.46], IN_WOOD, frontRef);
  lquad([-0.6, 0.3, 0.46], [-0.25, 0.3, 0.46], [-0.25, 0.84, 0.46], [-0.6, 0.84, 0.46], IN_WALL, frontRef);
  lquad([0.25, HOUSE.floorLocal, 0.46], [0.6, HOUSE.floorLocal, 0.46], [0.6, 0.3, 0.46], [0.25, 0.3, 0.46], IN_WOOD, frontRef);
  lquad([0.25, 0.3, 0.46], [0.6, 0.3, 0.46], [0.6, 0.84, 0.46], [0.25, 0.84, 0.46], IN_WALL, frontRef);
  lquad([-0.25, 0.73, 0.46], [0.25, 0.73, 0.46], [0.25, 0.84, 0.46], [-0.25, 0.84, 0.46], IN_WALL, frontRef);
  // 平顶天花板
  lquad([-0.6, 0.84, -0.46], [0.6, 0.84, -0.46], [0.6, 0.84, 0.46], [-0.6, 0.84, 0.46], hex('#e6d5b5'), [0, 1.4, 0]);

  // 床（左侧靠后墙）
  lbox(-0.57, HOUSE.floorLocal, -0.45, -0.15, 0.18, -0.13, hex('#7d5537'));
  lbox(-0.57, 0.18, -0.455, -0.15, 0.36, -0.44, hex('#8f6242'));
  lbox(-0.55, 0.18, -0.43, -0.17, 0.24, -0.15, hex('#efe4cd'));
  lbox(-0.55, 0.24, -0.43, -0.17, 0.255, -0.26, hex('#b84a3b'));
  lbox(-0.52, 0.24, -0.24, -0.31, 0.29, -0.16, hex('#f8f2e4'));

  // 桌子（右侧靠后墙）
  lbox(0.15, 0.22, -0.43, 0.52, 0.245, -0.16, hex('#8f5f3d'));
  lbox(0.17, HOUSE.floorLocal, -0.41, 0.2, 0.22, -0.38, hex('#7a4f33'));
  lbox(0.47, HOUSE.floorLocal, -0.41, 0.5, 0.22, -0.38, hex('#7a4f33'));
  lbox(0.17, HOUSE.floorLocal, -0.21, 0.2, 0.22, -0.18, hex('#7a4f33'));
  lbox(0.47, HOUSE.floorLocal, -0.21, 0.5, 0.22, -0.18, hex('#7a4f33'));

  // 小凳
  lbox(0.27, 0.15, 0.0, 0.41, 0.175, 0.14, hex('#8f5f3d'));
  lbox(0.28, HOUSE.floorLocal, 0.01, 0.3, 0.15, 0.03, hex('#7a4f33'));
  lbox(0.38, HOUSE.floorLocal, 0.01, 0.4, 0.15, 0.03, hex('#7a4f33'));
  lbox(0.28, HOUSE.floorLocal, 0.11, 0.3, 0.15, 0.13, hex('#7a4f33'));
  lbox(0.38, HOUSE.floorLocal, 0.11, 0.4, 0.15, 0.13, hex('#7a4f33'));

  // 后墙书架和书
  lbox(-0.02, 0.48, -0.46, 0.5, 0.505, -0.39, hex('#8f6242'));
  lbox(0.0, 0.505, -0.45, 0.045, 0.58, -0.4, hex('#b5493c'));
  lbox(0.06, 0.505, -0.45, 0.1, 0.565, -0.4, hex('#3f6f9c'));
  lbox(0.115, 0.505, -0.45, 0.16, 0.59, -0.4, hex('#d9a441'));
  lbox(0.175, 0.505, -0.45, 0.215, 0.55, -0.4, hex('#5c8a5a'));
  lbox(0.3, 0.505, -0.45, 0.36, 0.555, -0.4, hex('#8a6fa8'));

  // 提灯挪到天花板吊灯上（见下方装饰），这里保留天花板暖光
  lbLantern.quad(P(-0.55, 0.839, -0.4), P(0.55, 0.839, -0.4),
    P(0.55, 0.839, 0.4), P(-0.55, 0.839, 0.4), hex('#ffe6b8'));

  // ---- 更多室内装饰（不改变房子大小，只把屋里布置得更丰富） ----
  {
    const F = HOUSE.floorLocal;
    const WOOD2 = hex('#8f6242');
    const WOOD3 = hex('#7a4f33');
    const CREAM = hex('#e9dcc2');
    const FABRIC = hex('#c95a44');
    const FABRIC2 = hex('#e7c17b');
    const DARK2 = hex('#584f47');
    const LEAF = hex('#4f9a55');
    const LEAF2 = hex('#5cab5f');

    // 门口地垫 + 地毯花边
    lquad([-0.19, F + 0.004, 0.31], [0.19, F + 0.004, 0.31], [0.19, F + 0.004, 0.43], [-0.19, F + 0.004, 0.43], hex('#8a6a4a'), [0, -0.5, 0]);
    lquad([-0.15, F + 0.005, 0.34], [0.15, F + 0.005, 0.34], [0.15, F + 0.005, 0.4], [-0.15, F + 0.005, 0.4], hex('#b08d61'), [0, -0.5, 0]);
    lbox(-0.27, F + 0.003, -0.09, 0.27, F + 0.006, -0.06, FABRIC2);
    lbox(-0.27, F + 0.003, 0.3, 0.27, F + 0.006, 0.33, FABRIC2);
    lbox(-0.27, F + 0.003, -0.06, -0.24, F + 0.006, 0.3, FABRIC2);
    lbox(0.24, F + 0.003, -0.06, 0.27, F + 0.006, 0.3, FABRIC2);

    // 床：床头横梁、柱头、靠垫、毯子花纹、第二个枕头
    lbox(-0.59, 0.36, -0.46, -0.13, 0.39, -0.435, WOOD2);
    lbox(-0.585, 0.39, -0.455, -0.545, 0.44, -0.43, WOOD3);
    lbox(-0.175, 0.39, -0.455, -0.135, 0.44, -0.43, WOOD3);
    lbox(-0.5, 0.245, -0.33, -0.24, 0.275, -0.29, hex('#d9a441'));
    lbox(-0.55, 0.255, -0.42, -0.17, 0.263, -0.4, FABRIC2);
    lbox(-0.55, 0.255, -0.39, -0.17, 0.263, -0.37, CREAM);
    lbox(-0.55, 0.255, -0.2, -0.17, 0.263, -0.18, FABRIC2);
    lbox(-0.53, 0.29, -0.2, -0.45, 0.325, -0.135, hex('#f8f2e4'));

    // 桌子：清空杂物，只留整套电脑外设（奇线机械键盘 + 奇线电竞鼠标）
    // 大号电竞鼠标垫
    lbox(0.2, 0.245, -0.37, 0.51, 0.248, -0.17, hex('#1f2a3a'));
    lbox(0.2, 0.248, -0.37, 0.51, 0.25, -0.362, hex('#3d6fa8'));
    lbox(0.2, 0.248, -0.178, 0.51, 0.25, -0.17, hex('#3d6fa8'));
    // 显示器外壳、边框、屏幕
    lbox(0.32, 0.28, -0.445, 0.5, 0.45, -0.427, hex('#2e3440'));
    lbox(0.333, 0.292, -0.427, 0.487, 0.44, -0.42, hex('#1b222c'));
    lbox(0.34, 0.30, -0.42, 0.48, 0.43, -0.414, hex('#6fc6e8'));
    // 支架和底座
    lbox(0.395, 0.252, -0.425, 0.425, 0.30, -0.398, hex('#3a3f47'));
    lbox(0.35, 0.245, -0.43, 0.47, 0.253, -0.36, hex('#2e3440'));
    // 屏幕里的像素草方块 + 文字行
    lbox(0.37, 0.385, -0.413, 0.45, 0.41, -0.407, hex('#6fcf5a'));
    lbox(0.37, 0.35, -0.413, 0.45, 0.385, -0.407, hex('#9a6a3f'));
    lbox(0.38, 0.393, -0.407, 0.4, 0.408, -0.403, hex('#a5e88a'));
    lbox(0.415, 0.365, -0.407, 0.435, 0.385, -0.403, hex('#b58354'));
    lbox(0.35, 0.338, -0.413, 0.465, 0.344, -0.407, hex('#eaf6fb'));
    lbox(0.35, 0.326, -0.413, 0.43, 0.332, -0.407, hex('#cfe8f2'));
    lbox(0.35, 0.314, -0.413, 0.445, 0.32, -0.407, hex('#cfe8f2'));
    // 奇线机械键盘：深色底座 + 一颗颗独立键帽 + RGB 灯带
    lbox(0.3, 0.249, -0.35, 0.49, 0.255, -0.25, hex('#20252e'));
    {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 10; c++) {
          if (r === 3 && c >= 2 && c <= 7) continue;
          const x0 = 0.307 + c * 0.018;
          const z0 = -0.343 + r * 0.023;
          let kc = '#c6d0da';
          if (r === 1 && c === 2) kc = '#38e8ff';
          else if (r === 2 && c >= 3 && c <= 5) kc = '#ff5fb2';
          else if (c === 9) kc = '#9a7bff';
          else if (c === 0) kc = '#e8eef5';
          lbox(x0, 0.255, z0, x0 + 0.015, 0.266, z0 + 0.018, hex(kc));
        }
      }
      lbox(0.335, 0.255, -0.27, 0.46, 0.266, -0.252, hex('#d7e0e8'));
      lbox(0.3, 0.25, -0.252, 0.49, 0.256, -0.248, hex('#ff5fb2'));
      lbox(0.3, 0.25, -0.352, 0.49, 0.256, -0.348, hex('#38e8ff'));
    }
    // 奇线电竞鼠标：左右按键 + RGB 滚轮 + 侧面/尾部灯带
    lbox(0.228, 0.246, -0.325, 0.278, 0.262, -0.235, hex('#262c36'));
    lbox(0.234, 0.262, -0.315, 0.272, 0.272, -0.245, hex('#3a4250'));
    lbox(0.238, 0.272, -0.298, 0.252, 0.276, -0.258, hex('#dfe7ee'));
    lbox(0.256, 0.272, -0.298, 0.27, 0.276, -0.258, hex('#dfe7ee'));
    lbox(0.248, 0.272, -0.308, 0.258, 0.278, -0.282, hex('#38e8ff'));
    lbox(0.226, 0.248, -0.32, 0.23, 0.258, -0.24, hex('#ff5fb2'));
    lbox(0.228, 0.246, -0.33, 0.278, 0.258, -0.324, hex('#38e8ff'));

    // 桌旁地上的 5090 电竞机箱（RGB 风扇 + 像素「5090」标识）
    {
      const bx0 = 0.475, bx1 = 0.585, bz0 = -0.05, bz1 = 0.17;
      const by0 = F, by1 = F + 0.42;
      lbox(bx0, by0, bz0, bx1, by1, bz1, hex('#1a1e26'));
      lbox(bx0 + 0.005, by0 + 0.015, bz0 - 0.004, bx1 - 0.005, by1 - 0.01, bz1 + 0.004, hex('#242b38'));
      lbox(bx0 - 0.004, by0 + 0.045, bz0 + 0.018, bx0, by1 - 0.045, bz1 - 0.018, hex('#14263a'));
      for (const fy of [by0 + 0.07, by0 + 0.275]) {
        lbox(bx0 - 0.006, fy, 0.055, bx0 - 0.001, fy + 0.14, 0.155, hex('#2bd7ff'));
        lbox(bx0 - 0.007, fy + 0.038, 0.078, bx0 - 0.001, fy + 0.102, 0.132, hex('#121a26'));
        lbox(bx0 - 0.008, fy + 0.064, 0.098, bx0 - 0.001, fy + 0.076, 0.112, hex('#ff5fb2'));
      }
      lbox(bx0 - 0.011, F + 0.185, 0.022, bx0 - 0.005, F + 0.24, 0.158, hex('#101722'));
      const digits = ['111100111001111', '111101101101111', '111101111001111', '111101101101111'];
      const dgx0 = bx0 - 0.014, dgx1 = bx0 - 0.009;
      for (let d = 0; d < 4; d++) {
        const pat = digits[d];
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 3; c++) {
            if (pat[r * 3 + c] !== '1') continue;
            const z0 = 0.026 + (d * 4 + c) * 0.0075;
            const y1 = F + 0.232 - r * 0.008;
            lbox(dgx0, y1 - 0.006, z0, dgx1, y1, z0 + 0.0058, hex('#eaf8ff'));
          }
        }
      }
      lbox(bx0 - 0.006, by0 + 0.004, bz0 + 0.012, bx0, by0 + 0.02, bz1 - 0.012, hex('#2bd7ff'));
      lbox(bx0 + 0.025, by1, bz0 + 0.07, bx0 + 0.055, by1 + 0.008, bz0 + 0.1, hex('#ff5fb2'));
      lbox(bx0 + 0.02, by0 + 0.045, bz1, bx1 - 0.02, by1 - 0.04, bz1 + 0.004, hex('#2a303c'));
      lbox(bx0 + 0.03, by0 + 0.06, bz1 + 0.003, bx0 + 0.04, by1 - 0.06, bz1 + 0.006, hex('#2bd7ff'));
      lbox(bx1 - 0.04, by0 + 0.06, bz1 + 0.003, bx1 - 0.03, by1 - 0.06, bz1 + 0.006, hex('#ff5fb2'));
      lbox(bx0 + 0.01, by0 + 0.02, bz1 + 0.004, bx1 - 0.01, by0 + 0.032, bz1 + 0.007, hex('#dbe7f2'));
    }

    // 后墙：床头装饰画
    lbox(-0.52, 0.5, -0.46, -0.22, 0.68, -0.445, WOOD2);
    lbox(-0.495, 0.525, -0.445, -0.245, 0.655, -0.437, hex('#8fb7d9'));
    lbox(-0.495, 0.525, -0.443, -0.245, 0.575, -0.435, hex('#6fa36a'));
    lbox(-0.31, 0.615, -0.443, -0.27, 0.65, -0.435, hex('#f4d35e'));

    // 后墙：第二层置物架 + 罐子和小盆栽
    lbox(0.02, 0.72, -0.46, 0.5, 0.735, -0.38, hex('#8f6242'));
    lbox(0.06, 0.735, -0.44, 0.11, 0.8, -0.39, hex('#b5493c'));
    lbox(0.14, 0.735, -0.44, 0.19, 0.78, -0.39, hex('#3f6f9c'));
    lbox(0.22, 0.735, -0.445, 0.27, 0.8, -0.395, hex('#d9a441'));
    lbox(0.3, 0.735, -0.44, 0.35, 0.785, -0.39, hex('#5c8a5a'));
    lbox(0.38, 0.735, -0.44, 0.45, 0.775, -0.39, hex('#c9a24b'));
    lbox(0.395, 0.775, -0.43, 0.435, 0.83, -0.4, LEAF2);

    // 左墙：挂钟、小架子、书
    lbox(-0.6, 0.66, -0.43, -0.585, 0.78, -0.29, WOOD3);
    lbox(-0.585, 0.675, -0.415, -0.578, 0.765, -0.305, CREAM);
    lbox(-0.578, 0.715, -0.365, -0.572, 0.75, -0.355, DARK2);
    lbox(-0.578, 0.71, -0.37, -0.572, 0.72, -0.33, DARK2);
    lbox(-0.6, 0.56, -0.43, -0.55, 0.575, -0.21, WOOD2);
    lbox(-0.59, 0.575, -0.405, -0.555, 0.64, -0.365, hex('#b5493c'));
    lbox(-0.59, 0.575, -0.345, -0.555, 0.63, -0.305, hex('#3f6f9c'));
    lbox(-0.59, 0.575, -0.285, -0.555, 0.62, -0.245, hex('#d9a441'));

    // 左右墙窗户的窗帘 + 窗帘杆
    lbox(-0.598, 0.29, -0.175, -0.575, 0.62, -0.125, FABRIC);
    lbox(-0.598, 0.29, 0.165, -0.575, 0.62, 0.215, FABRIC);
    lbox(-0.6, 0.62, -0.2, -0.57, 0.635, 0.24, WOOD3);
    lbox(0.575, 0.29, -0.175, 0.598, 0.62, -0.125, FABRIC);
    lbox(0.575, 0.29, 0.165, 0.598, 0.62, 0.215, FABRIC);
    lbox(0.57, 0.62, -0.2, 0.6, 0.635, 0.24, WOOD3);

    // 前墙左侧：挂钩、外套、围巾 + 鞋架和靴子
    lbox(-0.545, 0.56, 0.44, -0.52, 0.58, 0.458, WOOD3);
    lbox(-0.475, 0.56, 0.44, -0.45, 0.58, 0.458, WOOD3);
    lbox(-0.405, 0.56, 0.44, -0.38, 0.58, 0.458, WOOD3);
    lbox(-0.54, 0.34, 0.432, -0.47, 0.56, 0.452, hex('#3f6f9c'));
    lbox(-0.44, 0.37, 0.432, -0.4, 0.56, 0.452, FABRIC2);
    lbox(-0.59, F, 0.31, -0.44, F + 0.1, 0.42, WOOD3);
    lbox(-0.575, F + 0.1, 0.325, -0.52, F + 0.17, 0.385, DARK2);
    lbox(-0.51, F + 0.1, 0.335, -0.455, F + 0.16, 0.4, hex('#4a3528'));

    // 前墙右侧角落：盆栽
    lbox(0.49, F, 0.31, 0.57, F + 0.12, 0.39, hex('#b0603f'));
    lbox(0.5, F + 0.12, 0.32, 0.56, F + 0.135, 0.38, hex('#5f4530'));
    lbox(0.52, F + 0.135, 0.34, 0.54, F + 0.34, 0.36, hex('#6d4c34'));
    lbox(0.45, F + 0.29, 0.32, 0.52, F + 0.33, 0.37, LEAF);
    lbox(0.54, F + 0.32, 0.31, 0.6, F + 0.36, 0.36, LEAF2);
    lbox(0.5, F + 0.35, 0.34, 0.57, F + 0.4, 0.39, LEAF);
    lbox(0.46, F + 0.36, 0.34, 0.52, F + 0.4, 0.4, LEAF2);

    // 右前墙小挂画
    lbox(0.585, 0.45, 0.25, 0.6, 0.65, 0.43, WOOD2);
    lbox(0.578, 0.47, 0.27, 0.588, 0.63, 0.41, hex('#8fb7d9'));
    lbox(0.576, 0.47, 0.27, 0.582, 0.53, 0.41, hex('#6fa36a'));
    lbox(0.576, 0.585, 0.34, 0.582, 0.615, 0.38, hex('#f4d35e'));

    // 天花板木梁、吊挂香草和吊灯（灯跟着提灯开关一起亮）
    lbox(-0.6, 0.815, -0.28, 0.6, 0.84, -0.23, WOOD2);
    lbox(-0.6, 0.815, 0.12, 0.6, 0.84, 0.17, WOOD2);
    lbox(-0.13, 0.7, 0.135, -0.07, 0.815, 0.155, hex('#b9a878'));
    lbox(-0.12, 0.665, 0.138, -0.08, 0.7, 0.152, hex('#8f7d52'));
    lbox(0.33, 0.72, 0.135, 0.385, 0.815, 0.155, hex('#7ea86a'));
    lbox(0.34, 0.685, 0.138, 0.375, 0.72, 0.152, hex('#5c8a5a'));
    lbox(-0.015, 0.76, 0.095, 0.015, 0.82, 0.125, DARK2);
    lbox(-0.09, 0.7, 0.04, 0.09, 0.76, 0.18, hex('#c15a3d'));
    lbox(-0.05, 0.755, 0.07, 0.05, 0.765, 0.15, hex('#8f4b32'));
    lbLantern.quad(P(-0.055, 0.698, 0.055), P(0.055, 0.698, 0.055), P(0.055, 0.698, 0.165), P(-0.055, 0.698, 0.165), hex('#ffe6b8'));
  }

  // 窗外与室内可见的窗（夜里有暖光）
  gb.quad(P(0.22, 0.3, 0.484), P(0.48, 0.3, 0.484), P(0.48, 0.58, 0.484), P(0.22, 0.58, 0.484), GLOW);
  gb.quad(P(0.624, 0.3, -0.12), P(0.624, 0.3, 0.16), P(0.624, 0.58, 0.16), P(0.624, 0.58, -0.12), GLOW);
  gb.quad(P(-0.624, 0.3, 0.16), P(-0.624, 0.3, -0.12), P(-0.624, 0.58, -0.12), P(-0.624, 0.58, 0.16), GLOW);
  gb.quad(P(0.22, 0.3, 0.459), P(0.48, 0.3, 0.459), P(0.48, 0.58, 0.459), P(0.22, 0.58, 0.459), GLOW);
  gb.quad(P(0.599, 0.3, -0.12), P(0.599, 0.3, 0.16), P(0.599, 0.58, 0.16), P(0.599, 0.58, -0.12), GLOW);
  gb.quad(P(-0.599, 0.3, 0.16), P(-0.599, 0.3, -0.12), P(-0.599, 0.58, -0.12), P(-0.599, 0.58, 0.16), GLOW);

  // 桌上的电脑屏幕（夜里也发光）
  gb.quad(P(0.343, 0.303, -0.4135), P(0.477, 0.303, -0.4135), P(0.477, 0.427, -0.4135), P(0.343, 0.427, -0.4135), hex('#9fe4ff'));

  // 正面窗框与十字窗棂
  wb.quad(P(0.336, 0.3, 0.492), P(0.364, 0.3, 0.492), P(0.364, 0.58, 0.492), P(0.336, 0.58, 0.492), WOOD);
  wb.quad(P(0.22, 0.426, 0.492), P(0.48, 0.426, 0.492), P(0.48, 0.454, 0.492), P(0.22, 0.454, 0.492), WOOD);

  return { chimneyTop: P(0.36, 1.62, -0.26) };
}

function houseLocal(x, z) {
  const dx = x - HOUSE.x;
  const dz = z - HOUSE.z;
  const c = Math.cos(HOUSE.yaw);
  const s = Math.sin(HOUSE.yaw);
  return { x: (dx * c - dz * s) / HOUSE.S, z: (dx * s + dz * c) / HOUSE.S };
}

function houseToWorld(lx, lz) {
  const c = Math.cos(HOUSE.yaw);
  const s = Math.sin(HOUSE.yaw);
  return { x: HOUSE.x + (lx * c + lz * s) * HOUSE.S, z: HOUSE.z + (-lx * s + lz * c) * HOUSE.S };
}

/* ---------- 扩大的外圈区域：树林、石头、灌木、野花（确定性生成，避开溪流） ---------- */
function inStreamZone(x, z, margin) {
  const along = x * STREAM_DIR[0] + z * STREAM_DIR[2];
  const lateral = x * STREAM_SIDE[0] + z * STREAM_SIDE[2];
  return along > 2.4 && Math.abs(lateral) < margin;
}
function inHouseZone(x, z, margin) {
  const hl = houseLocal(x, z);
  return Math.abs(hl.x) < 0.78 + margin && hl.z > -0.62 - margin && hl.z < 1.08 + margin;
}
const OUTER_TREES = [];
const OUTER_ROCKS = [];
const OUTER_BUSHES = [];
const OUTER_FLOWERS = [];
{
  const rnd = rng(20261227);
  // 松树
  for (let tries = 0; tries < 4000 && OUTER_TREES.length < 56; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = 7.7 + rnd() * 10.4;
    if (r > ISLE_R - 1.15) continue;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (inStreamZone(x, z, 1.8) || inHouseZone(x, z, 0.8)) continue;
    if (OUTER_TREES.some((q) => Math.hypot(q.x - x, q.z - z) < 2.0)) continue;
    const s = 0.9 + rnd() * 0.66;
    OUTER_TREES.push({ x, z, s, seed: 500 + OUTER_TREES.length * 7, cr: 0.11 + s * 0.045 });
  }
  // 石头
  for (let tries = 0; tries < 3500 && OUTER_ROCKS.length < 30; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = 7.0 + rnd() * 11.2;
    if (r > ISLE_R - 0.85) continue;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (inStreamZone(x, z, 1.1) || inHouseZone(x, z, 0.5)) continue;
    if (OUTER_TREES.some((q) => Math.hypot(q.x - x, q.z - z) < 1.3)) continue;
    if (OUTER_ROCKS.some((q) => Math.hypot(q.x - x, q.z - z) < 1.15)) continue;
    if (OUTER_BUSHES.some((q) => Math.hypot(q.x - x, q.z - z) < 0.8)) continue;
    const size = 0.2 + rnd() * 0.16;
    OUTER_ROCKS.push({ x, z, r: size, cr: size * 1.25 });
  }
  // 灌木（可穿过）
  for (let tries = 0; tries < 3500 && OUTER_BUSHES.length < 42; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = 6.9 + rnd() * 11.5;
    if (r > ISLE_R - 0.8) continue;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (inStreamZone(x, z, 0.8) || inHouseZone(x, z, 0.3)) continue;
    if (OUTER_TREES.some((q) => Math.hypot(q.x - x, q.z - z) < 1.1)) continue;
    if (OUTER_ROCKS.some((q) => Math.hypot(q.x - x, q.z - z) < 0.7)) continue;
    if (OUTER_BUSHES.some((q) => Math.hypot(q.x - x, q.z - z) < 0.85)) continue;
    OUTER_BUSHES.push({ x, z, r: 0.22 + rnd() * 0.14, alt: rnd() < 0.5 });
  }
  // 野花（新增的可采摘小花）
  const colors = ['#f7d05a', '#f4f0e4', '#e88aa0'];
  for (let tries = 0; tries < 3000 && OUTER_FLOWERS.length < 26; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = 7.0 + rnd() * 11.2;
    if (r > ISLE_R - 0.9) continue;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (inStreamZone(x, z, 0.7) || inHouseZone(x, z, 0.4)) continue;
    if (OUTER_TREES.some((q) => Math.hypot(q.x - x, q.z - z) < 0.95 * q.s)) continue;
    if (OUTER_ROCKS.some((q) => Math.hypot(q.x - x, q.z - z) < 0.55 + q.r)) continue;
    if (OUTER_BUSHES.some((q) => Math.hypot(q.x - x, q.z - z) < 0.5 + q.r)) continue;
    if (OUTER_FLOWERS.some((q) => Math.hypot(q.x - x, q.z - z) < 0.6)) continue;
    OUTER_FLOWERS.push({ x, z, color: colors[OUTER_FLOWERS.length % colors.length] });
  }
}

function addFlatPoly(b, cx, y, cz, rx, rz, sides, col, rnd, amt = 0.06) {
  const center = [cx, y, cz];
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const a = -(i / sides) * Math.PI * 2 + (rnd() - 0.5) * 0.2;
    const f = 0.9 + rnd() * 0.2;
    pts.push([cx + Math.cos(a) * rx * f, y, cz + Math.sin(a) * rz * f]);
  }
  for (let i = 0; i < sides; i++) {
    b.faceUp(center, pts[i], pts[(i + 1) % sides], vary(col, rnd, amt));
  }
}

function addPath() {
  const rnd = rng(53);
  const stone = hex('#d8c8a4');
  const pts = [[0.95, -0.05], [0.5, 0.12], [0.05, 0.3], [-0.4, 0.48], [-0.85, 0.66], [-1.3, 0.83], [-1.65, 0.97]];
  for (const [x, z] of pts) {
    const r = Math.hypot(x, z);
    addFlatPoly(wb, x, terrainY(x, z) + 0.03, z, 0.2, 0.15, 6, stone, rnd, 0.07);
  }
}

function addScatter() {
  const rnd = rng(59);
  const BUSH = hex('#4f9a55');
  const BUSH2 = hex('#5cab5f');
  const ROCK = hex('#9a948c');
  const bushes = [
    [-0.05, -0.6, 0.24, true],
    [1.48, 1.91, 0.27, false],
    [-0.9, 2.87, 0.26, true],
    [-3.19, -1.62, 0.3, false],
    [2.78, -2.06, 0.27, true],
    [-0.29, -2.83, 0.22, false],
    [3.3, 0.6, 0.28, true],
    [-3.6, 0.8, 0.3, false],
    [1.9, 3.0, 0.26, true],
    [-2.5, 2.9, 0.28, false],
    [4.4, 1.9, 0.3, true],
    [-4.8, 2.6, 0.3, false],
    [-3.9, -5.0, 0.28, true],
    [5.2, -3.4, 0.28, false],
    [2.1, -4.8, 0.26, true],
    [-0.8, -4.9, 0.26, false],
  ];
  for (const [x, z, r, alt] of bushes) {
    const y = terrainY(x, z) + r * 0.45;
    addIco(wb, x, y, z, r * 1.15, r * 0.85, r * 1.1, alt ? BUSH2 : BUSH, rnd, 0.12);
  }
  const rocks = [
    [-1.04, 2.7, 0.22], [3.22, 0.17, 0.27], [-2.93, -1.97, 0.2], [0.9, 3.19, 0.18],
    [3.6, -0.9, 0.24], [-0.2, -3.3, 0.22], [2.9, 2.2, 0.2], [-3.3, -0.2, 0.24],
    [4.2, 3.6, 0.26], [-5.4, 1.7, 0.26], [2.9, -5.0, 0.24], [-3.4, 4.3, 0.26], [-5.6, -0.4, 0.28],
  ];
  for (const [x, z, r] of rocks) {
    const y = terrainY(x, z) + r * 0.35;
    addIco(wb, x, y, z, r * 1.2, r * 0.8, r * 1.05, ROCK, rnd, 0.1);
  }
  // 外圈新区域的灌木和石头
  for (const b of OUTER_BUSHES) {
    const y = terrainY(b.x, b.z) + b.r * 0.45;
    addIco(wb, b.x, y, b.z, b.r * 1.15, b.r * 0.85, b.r * 1.1, b.alt ? BUSH2 : BUSH, rnd, 0.12);
  }
  for (const r of OUTER_ROCKS) {
    const y = terrainY(r.x, r.z) + r.r * 0.35;
    addIco(wb, r.x, y, r.z, r.r * 1.2, r.r * 0.8, r.r * 1.05, ROCK, rnd, 0.1);
  }
  // 屋旁的木桶
  {
    const bw = houseToWorld(0.8, 0.3);
    const bx = bw.x, bz = bw.z;
    const y0 = terrainY(bx, bz);
    const n = 8, rad = 0.22, h = 0.42;
    const ring0 = [], ring1 = [];
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      ring0.push([bx + Math.cos(a) * rad, y0, bz + Math.sin(a) * rad]);
      ring1.push([bx + Math.cos(a) * rad, y0 + h, bz + Math.sin(a) * rad]);
    }
    const centerRef = [bx, y0 + h / 2, bz];
    for (let j = 0; j < n; j++) {
      const j1 = (j + 1) % n;
      const a0 = ring0[j], a1 = ring0[j1], b0 = ring1[j], b1 = ring1[j1];
      const nrm = v3.cross(v3.sub(a1, a0), v3.sub(b0, a0));
      const mx = (a0[0] + a1[0] + b0[0]) / 3 - centerRef[0];
      const mz = (a0[2] + a1[2] + b0[2]) / 3 - centerRef[2];
      if (nrm[0] * mx + nrm[2] * mz < 0) wb.face(a0, b0, a1, vary(hex('#8a5f3d'), rnd, 0.06));
      else wb.face(a0, a1, b0, vary(hex('#8a5f3d'), rnd, 0.06));
    }
    wb.faceUp([bx, y0 + h, bz], ring1[0], ring1[1], hex('#8a5f3d'));
    wb.faceUp([bx, y0 + h, bz], ring1[2], ring1[3], hex('#8a5f3d'));
    // 桶箍
    wb.faceUp([bx, y0 + h + 0.005, bz], ring1[4], ring1[5], hex('#5f4530'));
    wb.faceUp([bx, y0 + h + 0.005, bz], ring1[6], ring1[7], hex('#5f4530'));
  }
}

// 可采摘的小花（独立网格，方便摘掉）
const FLOWERS = [
  { x: 0.72, z: 2.49, color: '#f7d05a' },
  { x: 1.38, z: 2.93, color: '#f4f0e4' },
  { x: 0.45, z: 1.9, color: '#e88aa0' },
  { x: 2.2, z: 2.18, color: '#f7d05a' },
  { x: -2.58, z: -0.12, color: '#f4f0e4' },
  { x: -0.72, z: -0.99, color: '#e88aa0' },
  { x: 2.18, z: -1.57, color: '#f7d05a' },
  { x: -2.83, z: 1.96, color: '#e88aa0' },
  { x: 2.97, z: 1.09, color: '#f4f0e4' },
  { x: 3.75, z: 0.25, color: '#f7d05a' },
  { x: -4.0, z: 0.2, color: '#f4f0e4' },
  { x: 3.2, z: -2.2, color: '#e88aa0' },
  { x: -3.2, z: -2.6, color: '#f7d05a' },
  { x: 0.4, z: -3.6, color: '#f4f0e4' },
  { x: 2.35, z: 3.25, color: '#e88aa0' },
  { x: -1.0, z: 3.6, color: '#f7d05a' },
  { x: 3.3, z: 2.3, color: '#f4f0e4' },
  { x: -3.15, z: 2.6, color: '#e88aa0' },
  { x: 4.6, z: 3.9, color: '#f7d05a' },
  { x: 5.2, z: 2.2, color: '#f4f0e4' },
  { x: -5.3, z: 3.2, color: '#e88aa0' },
  { x: -4.6, z: -1.1, color: '#f7d05a' },
  { x: 2.4, z: -5.2, color: '#f4f0e4' },
  { x: 4.9, z: -4.6, color: '#e88aa0' },
  { x: -5.8, z: 0.6, color: '#f7d05a' },
  { x: 3.4, z: -5.3, color: '#f4f0e4' },
  ...OUTER_FLOWERS,
];

// 篝火堆（可点燃）
const FIRE = { x: -1.6, z: 0.3 };
function addCampfire() {
  const rnd = rng(1234);
  const fy = terrainY(FIRE.x, FIRE.z);
  const STONE = hex('#8d867c');
  for (let j = 0; j < 6; j++) {
    const a = (j / 6) * Math.PI * 2;
    addIco(wb, FIRE.x + Math.cos(a) * 0.3, fy + 0.06, FIRE.z + Math.sin(a) * 0.3, 0.12, 0.1, 0.12, STONE, rnd, 0.2);
  }
  addIco(wb, FIRE.x + 0.22, fy + 0.09, FIRE.z, 0.3, 0.07, 0.08, hex('#6b4a31'), rnd, 0.08);
  addIco(wb, FIRE.x - 0.2, fy + 0.09, FIRE.z + 0.03, 0.27, 0.07, 0.09, hex('#5f432e'), rnd, 0.08);
  addIco(wb, FIRE.x, fy + 0.1, FIRE.z, 0.14, 0.08, 0.14, hex('#4c3a2a'), rnd, 0.15);
  // 篝火在地面投下的一圈暖光（低多边形圆盘，两层光晕）
  {
    const seg = 12;
    const cy = fy + 0.014;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2;
      const a1 = ((k + 1) / seg) * Math.PI * 2;
      lbFire.faceUp([FIRE.x, cy, FIRE.z],
        [FIRE.x + Math.cos(a0) * 0.78, cy, FIRE.z + Math.sin(a0) * 0.78],
        [FIRE.x + Math.cos(a1) * 0.78, cy, FIRE.z + Math.sin(a1) * 0.78],
        vary(hex('#ff8f38'), rnd, 0.06));
      lbFire.faceUp([FIRE.x, cy + 0.004, FIRE.z],
        [FIRE.x + Math.cos(a0) * 0.42, cy + 0.004, FIRE.z + Math.sin(a0) * 0.42],
        [FIRE.x + Math.cos(a1) * 0.42, cy + 0.004, FIRE.z + Math.sin(a1) * 0.42],
        vary(hex('#ffb54a'), rnd, 0.05));
    }
  }
}

// 池塘细节：沙滩环、睡莲、水面涟漪、水下斜壁（把湖底空心封起来）
function buildPondDetails() {
  const rnd = rng(12345);
  const SANDA = hex('#d9c08a');
  const SANDB = hex('#cfb57e');

  // 涟漪叠加层（flow 着色器，会流动）
  {
    const n = 16;
    const c = [POND.x, WL + 0.006, POND.z];
    const rim = [];
    for (let i = 0; i < n; i++) {
      const a = -(i / n) * Math.PI * 2;
      rim.push([POND.x + Math.cos(a) * POND.rx * 0.94, WL + 0.006, POND.z + Math.sin(a) * POND.rz * 0.94]);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pondFlowB.faceUp(c, rim[i], rim[j], hex('#a7dcf2'));
    }
  }

  // 水下斜壁：从水面边缘斜着收进湖底，封住“空心”
  {
    const m = 24;
    const top = [], bot = [];
    for (let i = 0; i < m; i++) {
      const a = -(i / m) * Math.PI * 2;
      const x0 = POND.x + Math.cos(a) * POND.rx;
      const z0 = POND.z + Math.sin(a) * POND.rz;
      const x1 = POND.x + Math.cos(a) * POND.rx * 0.55;
      const z1 = POND.z + Math.sin(a) * POND.rz * 0.55;
      top.push([x0, WL, z0]);
      bot.push([x1, terrainY(x1, z1) + 0.02, z1]);
    }
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      pondWallB.quad(top[i], top[j], bot[j], bot[i], vary(hex('#4f9ac8'), rnd, 0.06));
    }
  }

  // 睡莲
  {
    const pads = [
      [0.28, 0.12], [-0.32, -0.18], [0.05, 0.38], [-0.12, -0.42], [0.45, -0.28],
    ];
    for (const [ox, oz] of pads) {
      if ((ox / POND.rx) ** 2 + (oz / POND.rz) ** 2 > 0.7) continue;
      const x = POND.x + ox;
      const z = POND.z + oz;
      const cy = WL + 0.014;
      const n2 = 7;
      const rim2 = [];
      for (let i = 0; i < n2; i++) {
        const a = -(i / n2) * Math.PI * 2;
        const f = 0.8 + rnd() * 0.3;
        rim2.push([x + Math.cos(a) * 0.1 * f, cy, z + Math.sin(a) * 0.08 * f]);
      }
      for (let i = 0; i < n2; i++) {
        const j = (i + 1) % n2;
        lilyB.faceUp([x, cy, z], rim2[i], rim2[j], vary(hex('#3f8a3f'), rnd, 0.08));
      }
      lilyB.faceUp([x, cy + 0.004, z], rim2[2], rim2[5], hex('#2f6b3d'));
    }
  }

  // 沙滩环（贴合湖岸地形，向上爬坡）
  {
    const s = 20;
    const ringA = [], ringB = [];
    for (let i = 0; i < s; i++) {
      const a = -(i / s) * Math.PI * 2;
      const xA = POND.x + Math.cos(a) * POND.rx * 0.96;
      const zA = POND.z + Math.sin(a) * POND.rz * 0.96;
      const xB = POND.x + Math.cos(a) * POND.rx * 1.28;
      const zB = POND.z + Math.sin(a) * POND.rz * 1.28;
      ringA.push([xA, Math.max(WL + 0.006, terrainY(xA, zA) + 0.012), zA]);
      ringB.push([xB, Math.max(WL + 0.006, terrainY(xB, zB) + 0.012), zB]);
    }
    for (let i = 0; i < s; i++) {
      const j = (i + 1) % s;
      wb.quadUp(ringA[i], ringB[i], ringB[j], ringA[j], vary(i % 2 ? SANDA : SANDB, rnd, 0.06));
    }
  }
}

// 可砍伐的树：砍倒后 10 分钟重新长出来（所有树单独合并成一个动态网格）
const TREE_RESPAWN_MS = 10 * 60 * 1000; // 砍树后 10 分钟刷新
const TREES = [];
function addTrees() {
  const list = [
    [-0.5, -2.1, 1.25, 41],
    [2.5, 1.15, 1.05, 43],
    [0.07, 2.85, 0.9, 47],
    [-3.4, -0.7, 0.8, 51],
    [-3.2, 1.9, 1.0, 53],
    [1.5, -2.3, 0.95, 59],
    [0.9, 3.3, 0.75, 61],
    [-1.6, 3.2, 0.85, 67],
    [4.8, 2.6, 1.1, 73],
    [-5.2, 0.9, 1.05, 79],
    [-2.6, -4.6, 0.9, 83],
    [5.0, -1.2, 0.95, 89],
    [-5.7, -1.9, 1.0, 97],
  ];
  for (const [x, z, s, seed] of list) {
    TREES.push({ x, z, baseY: terrainY(x, z) - 0.02, s, seed, cr: 0.11 + s * 0.04 });
  }
  for (const q of OUTER_TREES) {
    TREES.push({ x: q.x, z: q.z, baseY: terrainY(q.x, q.z) - 0.02, s: q.s, seed: q.seed, cr: q.cr });
  }
  TREES.forEach((tr, i) => { tr.i = i; tr.alive = true; tr.respawnAt = 0; });
}

function buildCloud(seed) {
  const b = makeBuilder();
  const rnd = rng(seed);
  const CLOUD = hex('#f7fbff');
  const CLOUD2 = hex('#e6f1fb');
  const lobes = [
    [0, 0, 0, 0.62, CLOUD],
    [-0.55, -0.06, 0.12, 0.42, CLOUD2],
    [0.5, -0.04, -0.1, 0.46, CLOUD2],
    [0.16, 0.26, 0.04, 0.4, CLOUD],
    [-0.18, -0.14, 0.3, 0.34, CLOUD2],
    [0.02, -0.12, -0.36, 0.32, CLOUD2],
  ];
  for (const [x, y, z, r, col] of lobes) {
    addIco(b, x, y, z, r, r * 0.78, r, col, rnd, 0.03);
  }
  return b;
}

function uploadLater(builder) {
  return { builder, mesh: null };
}

function buildSatellite() {
  const b = makeBuilder();
  const rnd = rng(67);
  const n = 7;
  const ang = [];
  const rad = [];
  for (let i = 0; i < n; i++) {
    ang.push(-(i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.15);
    rad.push(0.85 + (rnd() - 0.5) * 0.11);
  }
  const GRASS = hex('#63b04b');
  const EARTH = hex('#7a573a');
  const ROCK = hex('#655d55');
  const c = [0, 0.04, 0];
  const rim = ang.map((a, i) => [Math.cos(a) * rad[i], 0, Math.sin(a) * rad[i]]);
  const mid = ang.map((a, i) => {
    const r = rad[i] * (0.55 + (rnd() - 0.5) * 0.15);
    return [Math.cos(a) * r, -0.75 + (rnd() - 0.5) * 0.09, Math.sin(a) * r];
  });
  const tip = [0.06, -1.6, -0.05];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    b.face(c, rim[i], rim[j], vary(GRASS, rnd, 0.08));
    b.quad(rim[i], mid[i], mid[j], rim[j], vary(EARTH, rnd, 0.1));
    b.face(mid[i], tip, mid[j], vary(ROCK, rnd, 0.1));
  }
  addPine(b, 0.05, 0.01, 0.03, 0.7, 71);
  addIco(b, -0.26, 0.16, 0.2, 0.19, 0.16, 0.19, hex('#4f9a55'), rnd, 0.1);
  addIco(b, 0.3, 0.14, -0.22, 0.15, 0.12, 0.15, hex('#9a948c'), rnd, 0.1);
  return b;
}

// 低多边形蝴蝶：两对翅膀 + 细小身体，绘制时用 x 缩放模拟扇翅
function buildButterfly(seed, c1, c2) {
  const b = makeBuilder();
  const rnd = rng(seed);
  const A = hex(c1), B = hex(c2);
  for (const side of [-1, 1]) {
    b.face([0, 0, 0.035], [side * 0.2, 0.02, 0.13], [side * 0.22, 0.015, -0.01], vary(A, rnd, 0.06));
    b.face([0, 0, 0.0], [side * 0.18, 0.012, -0.03], [side * 0.12, 0.01, -0.14], vary(B, rnd, 0.06));
  }
  addIco(b, 0, 0.01, 0.01, 0.022, 0.022, 0.075, hex('#4a3528'), rnd, 0.04);
  return b;
}

// 远处盘旋的飞鸟：一个菱形身体 + 两片长翼
function buildBirdMesh() {
  const b = makeBuilder();
  const rnd = rng(771);
  const C = hex('#3b4a62');
  const C2 = hex('#4d5d76');
  b.face([0, 0, 0.17], [0.042, 0, 0.02], [0, 0.02, 0], vary(C, rnd, 0.05));
  b.face([0, 0, 0.17], [0, 0.02, 0], [-0.042, 0, 0.02], vary(C, rnd, 0.05));
  b.face([0, 0.02, 0], [0.042, 0, 0.02], [0, 0, -0.17], vary(C2, rnd, 0.05));
  b.face([0, 0.02, 0], [0, 0, -0.17], [-0.042, 0, 0.02], vary(C2, rnd, 0.05));
  for (const side of [-1, 1]) {
    b.face([side * 0.035, 0.005, 0.075], [side * 0.46, 0.015, -0.03], [side * 0.035, 0.005, -0.085], vary(C2, rnd, 0.06));
  }
  return b;
}

const butterflyMeshes = [
  uploadLater(buildButterfly(801, '#ffd75e', '#f1a43a')),
  uploadLater(buildButterfly(802, '#ffa3bd', '#e57b9e')),
  uploadLater(buildButterfly(803, '#a9ddff', '#71b8ea')),
];

buildIsland();
addTrees();
addPond();
addWater();
const cottage = buildCottage();
addPath();
addScatter();
addCampfire();
buildPondDetails();

/* ---------- shaders ---------- */

const MAIN_VS = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec3 aColor;
uniform mat4 uModel;
uniform mat4 uViewProj;
varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vWorld;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorld = wp.xyz;
  vNormal = mat3(uModel) * aNormal;
  vColor = aColor;
  gl_Position = uViewProj * wp;
}
`;

const MAIN_FS = `
precision mediump float;
varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vWorld;
uniform vec3 uLightDir;
uniform vec3 uLightColor;
uniform vec3 uSkyAmbient;
uniform vec3 uGroundAmbient;
uniform vec3 uFogColor;
uniform vec3 uCamPos;
uniform float uFogDensity;
uniform float uEmissive;
uniform float uAlpha;
uniform float uFlow;
uniform float uTime;
uniform vec3 uTorchPos[6];
uniform int uTorchCount;
uniform float uTorchRange;
uniform float uTorchPower;
void main() {
  vec3 N = normalize(vNormal);
  float ndl = max(dot(N, uLightDir), 0.0);
  float hemi = clamp(0.5 + 0.5 * N.y, 0.0, 1.0);
  vec3 amb = mix(uGroundAmbient, uSkyAmbient, hemi);
  vec3 col = vColor * (amb + uLightColor * ndl);
  if (uEmissive > 0.001) {
    col = mix(col, vColor * 1.25 + vec3(0.08, 0.05, 0.01), clamp(uEmissive, 0.0, 1.0));
  }
  // 火把照明：离得越近越亮，有照明距离，带一点火焰跳动
  for (int i = 0; i < 6; i++) {
    if (i >= uTorchCount) break;
    vec3 lp = uTorchPos[i];
    vec3 lv = lp - vWorld;
    float ld = length(lv);
    float att = clamp(1.0 - ld / uTorchRange, 0.0, 1.0);
    att *= att;
    float flick = 0.88 + 0.12 * sin(uTime * 9.0 + lp.x * 7.0 + lp.z * 5.0);
    float wrap = 0.5 + 0.5 * max(dot(N, lv / max(ld, 0.0001)), 0.0);
    col += vColor * vec3(1.18, 0.74, 0.36) * (att * flick * wrap * uTorchPower);
  }
  if (uFlow > 0.5) {
    float wave = 0.5 + 0.5 * sin(vWorld.y * 7.5 + uTime * 6.5 + vWorld.x * 2.5 + vWorld.z * 2.0);
    float streak = 0.5 + 0.5 * sin(vWorld.y * 19.0 - uTime * 11.0);
    col = mix(vec3(0.38, 0.70, 0.92), vec3(0.96, 0.99, 1.0), 0.35 + 0.45 * wave * streak + 0.25 * wave);
  }
  float dist = length(vWorld - uCamPos);
  float fogF = 1.0 - exp(-uFogDensity * dist);
  col = mix(col, uFogColor, clamp(fogF * 1.1, 0.0, 0.72));
  gl_FragColor = vec4(col, uAlpha);
}
`;

const BG_VS = `
attribute vec2 aPos;
varying vec2 vUv;
varying vec2 vNdc;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vNdc = aPos;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const BG_FS = `
precision highp float;
varying vec2 vUv;
varying vec2 vNdc;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSunColor;
uniform vec2 uSunPos;
uniform float uSunSize;
uniform float uStars;
uniform float uAspect;
uniform float uTime;
uniform float uMode;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float hash3(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
void main() {
  if (uMode < 0.5) {
    // 俯瞰模式：屏幕空间渐变与太阳
    float t = clamp(vUv.y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uTop, pow(t, 0.78));
    vec2 p = (vUv - uSunPos) * vec2(uAspect, 1.0);
    float d = length(p);
    col += uSunColor * exp(-d * 5.5) * 0.35;
    float disc = 1.0 - smoothstep(uSunSize * 0.55, uSunSize, d);
    col = mix(col, uSunColor, disc);
    if (uStars > 0.001) {
      vec2 sp = vec2(vUv.x * uAspect, vUv.y) * 58.0;
      vec2 cell = floor(sp);
      vec2 f = fract(sp) - 0.5;
      float h = hash(cell);
      vec2 off = (vec2(hash(cell + 7.3), hash(cell + 19.1)) - 0.5) * 0.62;
      float rr = length(f - off);
      float tw = 0.62 + 0.38 * sin(uTime * 1.7 + h * 55.0);
      float star = step(0.93, h) * smoothstep(0.085, 0.012, rr) * tw;
      float fade = smoothstep(0.16, 0.42, vUv.y);
      col += vec3(0.86, 0.93, 1.0) * star * fade * uStars * 1.15;
    }
    gl_FragColor = vec4(col, 1.0);
    return;
  }
  // 第一人称模式：按真实视线方向计算天空、太阳与星星
  vec4 w = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 dir = normalize(w.xyz / w.w - uCamPos);
  vec3 col = mix(uHorizon, uTop, pow(clamp(dir.y, 0.0, 1.0), 0.72));
  col = mix(uHorizon * 0.92, col, smoothstep(-0.06, 0.03, dir.y));
  float sd = max(dot(dir, uSunDir), 0.0);
  col += uSunColor * (pow(sd, 1800.0) * 1.6 + pow(sd, 26.0) * 0.28);
  if (uStars > 0.001) {
    vec3 p = dir * 130.0;
    vec3 cell = floor(p);
    vec3 f = fract(p) - 0.5;
    float hh = hash3(cell);
    float star = step(0.992, hh) * smoothstep(0.42, 0.0, length(f));
    float tw = 0.6 + 0.4 * sin(uTime * 1.8 + hh * 60.0);
    col += vec3(0.88, 0.94, 1.0) * star * tw * uStars * smoothstep(0.02, 0.18, dir.y);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error('Shader compile failed: ' + info);
  }
  return sh;
}

function createProgram(vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error('Program link failed: ' + gl.getProgramInfoLog(p));
  }
  return p;
}

const mainProg = createProgram(MAIN_VS, MAIN_FS);
const bgProg = createProgram(BG_VS, BG_FS);

const mainLoc = {
  aPos: gl.getAttribLocation(mainProg, 'aPos'),
  aNormal: gl.getAttribLocation(mainProg, 'aNormal'),
  aColor: gl.getAttribLocation(mainProg, 'aColor'),
};
for (const u of [
  'uModel', 'uViewProj', 'uLightDir', 'uLightColor', 'uSkyAmbient', 'uGroundAmbient',
  'uFogColor', 'uFogDensity', 'uCamPos', 'uEmissive', 'uAlpha', 'uFlow', 'uTime',
  'uTorchPos', 'uTorchCount', 'uTorchRange', 'uTorchPower',
]) mainLoc[u] = gl.getUniformLocation(mainProg, u);

const bgLoc = { aPos: gl.getAttribLocation(bgProg, 'aPos') };
for (const u of [
  'uTop', 'uHorizon', 'uSunColor', 'uSunPos', 'uSunSize', 'uStars', 'uAspect', 'uTime',
  'uMode', 'uInvViewProj', 'uCamPos', 'uSunDir',
]) {
  bgLoc[u] = gl.getUniformLocation(bgProg, u);
}
// 这样 BG 程序共用一段顶点着色器：把世界坐标方向也放进一次绘制

/* ---------- gpu buffers ---------- */

function upload(builder) {
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(builder.verts), gl.STATIC_DRAW);
  return { buf, count: builder.verts.length / 9 };
}

const worldMesh = upload(wb);

// 树的动态网格（只有树的状态变化时才重建，平时 1 次绘制）
let treeMesh = null;
function buildTreeBuilder() {
  const b = makeBuilder();
  for (const tr of TREES) if (tr.alive) addPine(b, tr.x, tr.baseY, tr.z, tr.s, tr.seed);
  return b;
}
function rebuildTreeMesh() {
  const m = upload(buildTreeBuilder());
  if (treeMesh) { try { gl.deleteBuffer(treeMesh.buf); } catch (err) { /* ignore */ } }
  treeMesh = m;
}
rebuildTreeMesh();

// 小岛与小桥网格（每份存档一个随机种子；默认先给当前打开的游戏随机一份）
let archMesh = null;
function rebuildArchMesh() {
  if (typeof buildArchipelagoMesh !== 'function') return;
  const m = upload(buildArchipelagoMesh());
  if (archMesh) { try { gl.deleteBuffer(archMesh.buf); } catch (err) { /* ignore */ } }
  archMesh = m;
}
setArchSeed(newArchSeed());
rebuildArchMesh();

const glowMesh = upload(gb);
const waterfallMesh = upload(wfb);
const satelliteMesh = upload(buildSatellite());
const puffMesh = upload(buildCloud(89));
const cloudMeshes = [3, 5, 8, 13, 21].map((seed) => upload(buildCloud(seed)));
const lanternLightMesh = upload(lbLantern);
const fireLightMesh = upload(lbFire);
const pondFlowMesh = upload(pondFlowB);
const pondWallMesh = upload(pondWallB);
const lilyMesh = upload(lilyB);
const birdMesh = upload(buildBirdMesh());
const fireflyMesh = upload(buildFireflyMesh());
for (const item of butterflyMeshes) item.mesh = upload(item.builder);

// 蝴蝶：绕着花丛飞，白天和晨昏出现
const butterflies = [
  { x: 0.72, z: 2.49, r: 0.42, phase: 0.0, speed: 0.58, type: 0 },
  { x: 1.38, z: 2.93, r: 0.36, phase: 1.7, speed: 0.66, type: 1 },
  { x: 2.2, z: 2.18, r: 0.4, phase: 3.1, speed: 0.52, type: 2 },
  { x: -2.83, z: 1.96, r: 0.38, phase: 4.4, speed: 0.61, type: 1 },
  { x: 2.97, z: 1.09, r: 0.34, phase: 5.5, speed: 0.7, type: 0 },
  { x: 9.4, z: -3.2, r: 0.5, phase: 0.6, speed: 0.5, type: 0 },
  { x: 12.6, z: 5.2, r: 0.46, phase: 2.2, speed: 0.56, type: 1 },
  { x: -9.8, z: 5.6, r: 0.48, phase: 3.8, speed: 0.48, type: 2 },
  { x: -12.4, z: -4.6, r: 0.44, phase: 5.0, speed: 0.6, type: 1 },
  { x: 5.6, z: 11.8, r: 0.5, phase: 1.2, speed: 0.45, type: 0 },
  { x: -3.6, z: 13.4, r: 0.46, phase: 4.6, speed: 0.52, type: 2 },
  { x: 14.2, z: -1.4, r: 0.4, phase: 2.9, speed: 0.58, type: 1 },
  { x: -15.2, z: 2.2, r: 0.44, phase: 0.2, speed: 0.5, type: 0 },
  { x: 4.0, z: -13.6, r: 0.48, phase: 3.4, speed: 0.54, type: 2 },
  { x: -8.2, z: -11.2, r: 0.42, phase: 5.8, speed: 0.62, type: 1 },
].map((b) => ({ ...b, y: terrainY(b.x, b.z) + 0.3 }));

// 飞鸟：在岛的上空慢慢盘旋
const birds = [
  { radius: 10.5, y: 5.4, phase: 0.4, speed: 0.06, scale: 1.15 },
  { radius: 13.2, y: 6.4, phase: 2.3, speed: 0.052, scale: 1.0 },
  { radius: 15.4, y: 5.0, phase: 4.2, speed: 0.046, scale: 1.25 },
  { radius: 17.6, y: 7.2, phase: 5.4, speed: 0.04, scale: 0.95 },
  { radius: 8.4, y: 4.4, phase: 1.1, speed: 0.068, scale: 0.9 },
];

// 萤火虫：夜里在池塘、树丛和屋前一闪一闪
const fireflySpots = [
  [-2.3, 1.2], [-1.6, 1.8], [-2.9, 1.7], [-2.0, 0.5], [-2.7, 0.4], [-1.5, 0.9],
  [-0.5, -2.1], [0.2, -2.7], [-1.1, -1.8], [2.5, 1.2], [2.0, 1.8], [3.0, 0.7],
  [0.2, 2.8], [-1.6, 3.2], [1.2, -1.9], [0.9, 0.2], [-0.6, 0.7], [2.1, -0.2],
  [8.2, -1.5], [-8.6, 2.4], [5.2, 7.4], [-5.8, 8.2], [11.4, 3.2], [-11.2, -2.6],
  [2.4, 11.8], [-2.2, -11.4], [14.2, -4.8], [-13.5, 5.5], [7.6, 11.6], [-7.2, -12.2],
  [15.2, 6.4], [-15.8, -6.5], [9.8, -11.8], [-9.4, 12.4], [12.8, 9.2], [-12.6, 8.6],
  [3.2, -15.2], [-3.4, 15.6], [16.2, 1.2], [-16.4, -0.8], [0.6, 16.6], [-1.2, -16.2],
];
const fireflies = fireflySpots.map(([x, z], i) => {
  const rnd = rng(950 + i * 13);
  return {
    x, z,
    y: terrainY(x, z) + 0.28 + rnd() * 0.42,
    amp: 0.22 + rnd() * 0.28,
    phase: rnd() * Math.PI * 2,
    speed: 0.3 + rnd() * 0.35,
    size: 0.032 + rnd() * 0.016,
  };
});

const quadBuf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

const IDENTITY = M4.identity();

/* ---------- scene objects ---------- */

const clouds = [
  { mesh: cloudMeshes[0], radius: 29.5, y: 6.5, angle: 0.4, speed: 0.02, scale: 2.3, bobAmp: 0.24, bobFreq: 0.5, phase: 0.2 },
  { mesh: cloudMeshes[1], radius: 34.0, y: 3.0, angle: 2.4, speed: 0.016, scale: 2.8, bobAmp: 0.2, bobFreq: 0.42, phase: 1.4 },
  { mesh: cloudMeshes[2], radius: 27.2, y: 9.4, angle: 4.1, speed: 0.023, scale: 2.0, bobAmp: 0.26, bobFreq: 0.55, phase: 2.8 },
  { mesh: cloudMeshes[3], radius: 36.5, y: 1.4, angle: 5.4, speed: 0.014, scale: 2.7, bobAmp: 0.2, bobFreq: 0.38, phase: 4.2 },
  { mesh: cloudMeshes[4], radius: 28.6, y: 4.9, angle: 3.2, speed: 0.022, scale: 1.9, bobAmp: 0.16, bobFreq: 0.46, phase: 5.3 },
  { mesh: cloudMeshes[1], radius: 32.2, y: 8.2, angle: 5.9, speed: 0.017, scale: 2.4, bobAmp: 0.22, bobFreq: 0.45, phase: 3.4 },
  { mesh: cloudMeshes[0], radius: 30.6, y: 11.8, angle: 1.5, speed: 0.019, scale: 1.8, bobAmp: 0.22, bobFreq: 0.5, phase: 0.9 },
];

// 岛下的云海：随新岛一起铺开
const cloudSea = [
  { mesh: cloudMeshes[1], radius: 12.5, y: -11.0, angle: 0.35, speed: 0.005, scale: 4.6, bobAmp: 0.26, bobFreq: 0.2, phase: 0.2 },
  { mesh: cloudMeshes[2], radius: 17.5, y: -11.8, angle: 1.15, speed: 0.004, scale: 5.4, bobAmp: 0.22, bobFreq: 0.17, phase: 1.3 },
  { mesh: cloudMeshes[3], radius: 13.8, y: -11.4, angle: 2.0, speed: 0.006, scale: 4.2, bobAmp: 0.28, bobFreq: 0.22, phase: 2.4 },
  { mesh: cloudMeshes[0], radius: 20.5, y: -10.6, angle: 2.85, speed: 0.0035, scale: 5.0, bobAmp: 0.22, bobFreq: 0.16, phase: 3.5 },
  { mesh: cloudMeshes[4], radius: 11.5, y: -12.2, angle: 3.6, speed: 0.006, scale: 4.0, bobAmp: 0.24, bobFreq: 0.21, phase: 4.1 },
  { mesh: cloudMeshes[2], radius: 22.5, y: -12.4, angle: 4.3, speed: 0.004, scale: 5.8, bobAmp: 0.2, bobFreq: 0.15, phase: 0.9 },
  { mesh: cloudMeshes[1], radius: 13.5, y: -10.8, angle: 5.05, speed: 0.0055, scale: 4.4, bobAmp: 0.26, bobFreq: 0.2, phase: 5.0 },
  { mesh: cloudMeshes[0], radius: 19.5, y: -11.6, angle: 5.7, speed: 0.0045, scale: 5.2, bobAmp: 0.22, bobFreq: 0.18, phase: 2.0 },
];

const sat = { radius: 26.0, baseY: -1.2, angle: 2.2, speed: -0.05 };

const mist = [
  { x: -18.2, y: -4.9, z: 9.9, s: 0.78, phase: 0.0 },
  { x: -18.8, y: -5.3, z: 10.2, s: 0.62, phase: 1.7 },
  { x: -19.5, y: -4.4, z: 10.6, s: 0.56, phase: 3.1 },
];

const smoke = [
  { offset: 0.0 },
  { offset: 0.33 },
  { offset: 0.66 },
];

/* ---------- time-of-day palettes ---------- */

const PALETTES = [
  { // 清晨
    top: [0.24, 0.34, 0.62],
    horizon: [0.98, 0.68, 0.55],
    sunColor: [1.0, 0.76, 0.55],
    sunPos: [0.24, 0.44],
    sunSize: 0.085,
    stars: 0.12,
    lightDir: [-0.62, 0.34, 0.55],
    lightColor: [0.82, 0.58, 0.45],
    skyAmbient: [0.56, 0.52, 0.64],
    groundAmbient: [0.35, 0.31, 0.32],
    windowGlow: 0.75,
    fog: [0.95, 0.72, 0.62],
  },
  { // 白昼
    top: [0.22, 0.52, 0.84],
    horizon: [0.8, 0.92, 1.0],
    sunColor: [1.0, 0.97, 0.86],
    sunPos: [0.72, 0.72],
    sunSize: 0.06,
    stars: 0,
    lightDir: [0.48, 0.82, 0.34],
    lightColor: [0.78, 0.76, 0.68],
    skyAmbient: [0.56, 0.62, 0.72],
    groundAmbient: [0.37, 0.39, 0.34],
    windowGlow: 0.0,
    fog: [0.82, 0.92, 0.99],
  },
  { // 黄昏
    top: [0.2, 0.18, 0.44],
    horizon: [1.0, 0.58, 0.38],
    sunColor: [1.0, 0.62, 0.36],
    sunPos: [0.84, 0.34],
    sunSize: 0.095,
    stars: 0.2,
    lightDir: [0.72, 0.22, -0.42],
    lightColor: [0.85, 0.5, 0.32],
    skyAmbient: [0.56, 0.44, 0.55],
    groundAmbient: [0.35, 0.27, 0.29],
    windowGlow: 0.85,
    fog: [1.0, 0.64, 0.46],
  },
  { // 夜晚
    top: [0.02, 0.04, 0.12],
    horizon: [0.09, 0.15, 0.3],
    sunColor: [0.8, 0.88, 1.0],
    sunPos: [0.76, 0.8],
    sunSize: 0.045,
    stars: 1.0,
    lightDir: [-0.38, 0.66, 0.52],
    lightColor: [0.26, 0.33, 0.52],
    skyAmbient: [0.2, 0.26, 0.42],
    groundAmbient: [0.11, 0.13, 0.19],
    windowGlow: 1.0,
    fog: [0.09, 0.15, 0.3],
  },
];

function clonePalette(p) {
  return {
    top: p.top.slice(),
    horizon: p.horizon.slice(),
    sunColor: p.sunColor.slice(),
    sunPos: p.sunPos.slice(),
    sunSize: p.sunSize,
    stars: p.stars,
    lightDir: p.lightDir.slice(),
    lightColor: p.lightColor.slice(),
    skyAmbient: p.skyAmbient.slice(),
    groundAmbient: p.groundAmbient.slice(),
    windowGlow: p.windowGlow,
    fog: p.fog.slice(),
  };
}

function lerp3(out, tgt, t) {
  out[0] += (tgt[0] - out[0]) * t;
  out[1] += (tgt[1] - out[1]) * t;
  out[2] += (tgt[2] - out[2]) * t;
}

let paletteTarget = PALETTES[1];
const cur = clonePalette(PALETTES[1]);

function stepPalette(t) {
  lerp3(cur.top, paletteTarget.top, t);
  lerp3(cur.horizon, paletteTarget.horizon, t);
  lerp3(cur.sunColor, paletteTarget.sunColor, t);
  cur.sunPos[0] += (paletteTarget.sunPos[0] - cur.sunPos[0]) * t;
  cur.sunPos[1] += (paletteTarget.sunPos[1] - cur.sunPos[1]) * t;
  cur.sunSize += (paletteTarget.sunSize - cur.sunSize) * t;
  cur.stars += (paletteTarget.stars - cur.stars) * t;
  lerp3(cur.lightDir, paletteTarget.lightDir, t);
  const ll = Math.hypot(cur.lightDir[0], cur.lightDir[1], cur.lightDir[2]) || 1;
  cur.lightDir[0] /= ll;
  cur.lightDir[1] /= ll;
  cur.lightDir[2] /= ll;
  lerp3(cur.lightColor, paletteTarget.lightColor, t);
  lerp3(cur.skyAmbient, paletteTarget.skyAmbient, t);
  lerp3(cur.groundAmbient, paletteTarget.groundAmbient, t);
  cur.windowGlow += (paletteTarget.windowGlow - cur.windowGlow) * t;
  lerp3(cur.fog, paletteTarget.fog, t);
}

/* ---------- explorer character ---------- */

function makeExplorer(jacketHex = '#e0603e', jacketHex2 = '#c64d32') {
  const rnd = rng(6060);
  const JACKET = hex(jacketHex);
  const JACKET2 = hex(jacketHex2);
  const PANTS = hex('#3d5a7c');
  const SKIN = hex('#f1c49c');
  const SHOE = hex('#47352b');
  const PACK = hex('#7a5638');
  const STRAW = hex('#e7d5a4');

  function makeParts() {
    const verts = [];
    function face(a, b, c, col, ref) {
      let n = v3.cross(v3.sub(b, a), v3.sub(c, a));
      const l = Math.hypot(n[0], n[1], n[2]);
      if (l < 1e-9) return;
      n = [n[0] / l, n[1] / l, n[2] / l];
      if (ref) {
        const cx = (a[0] + b[0] + c[0]) / 3 - ref[0];
        const cy = (a[1] + b[1] + c[1]) / 3 - ref[1];
        const cz = (a[2] + b[2] + c[2]) / 3 - ref[2];
        if (n[0] * cx + n[1] * cy + n[2] * cz < 0) n = [-n[0], -n[1], -n[2]];
      }
      for (const p of [a, b, c]) {
        verts.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2]);
      }
    }
    function quad(a, b, c, d, col, ref) {
      face(a, b, c, col, ref);
      face(a, c, d, col, ref);
    }
    function box(min, max, col) {
      const ref = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
      const [x0, y0, z0] = min;
      const [x1, y1, z1] = max;
      quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], vary(col, rnd, 0.05), ref);
      quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], vary(col, rnd, 0.05), ref);
      quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], vary(col, rnd, 0.05), ref);
      quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], vary(col, rnd, 0.05), ref);
      quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], vary(col, rnd, 0.05), ref);
      quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], vary(col, rnd, 0.05), ref);
    }
    function ico(cx, cy, cz, sx, sy, sz, col) {
      const pts = ICO.v.map((p) => [cx + p[0] * sx, cy + p[1] * sy, cz + p[2] * sz]);
      for (const [ia, ib, ic] of ICO.f) {
        face(pts[ia], pts[ib], pts[ic], vary(col, rnd, 0.04), [cx, cy, cz]);
      }
    }
    function cyl(cx, baseY, cz, r0, r1, h, sides, col) {
      const ring0 = [];
      const ring1 = [];
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        ring0.push([cx + Math.cos(a) * r0, baseY, cz + Math.sin(a) * r0]);
        ring1.push([cx + Math.cos(a) * r1, baseY + h, cz + Math.sin(a) * r1]);
      }
      const mid = [cx, baseY + h / 2, cz];
      for (let j = 0; j < sides; j++) {
        const j1 = (j + 1) % sides;
        quad(ring0[j], ring0[j1], ring1[j1], ring1[j], vary(col, rnd, 0.05), mid);
      }
      const topC = [cx, baseY + h, cz];
      const botC = [cx, baseY, cz];
      for (let j = 0; j < sides; j++) {
        const j1 = (j + 1) % sides;
        face(topC, ring1[j], ring1[j1], vary(col, rnd, 0.04), [cx, baseY + h - 0.5, cz]);
        face(botC, ring0[j1], ring0[j], vary(col, rnd, 0.04), [cx, baseY + 0.5, cz]);
      }
    }
    return {
      verts, face, quad, box, ico, cyl,
      done: () => ({ data: new Float32Array(verts), count: verts.length / 9 }),
    };
  }

  // 对称单腿：原点在髋部，向下延伸到鞋底（俯瞰视角的腿）
  const legB = makeParts();
  legB.box([-0.038, -0.21, -0.038], [0.038, 0, 0.038], PANTS);
  legB.box([-0.043, -0.21, -0.042], [0.043, -0.165, 0.042], hex('#334c68'));
  legB.box([-0.04, -0.19, -0.04], [0.04, -0.15, 0.04], hex('#e8e4da'));
  legB.box([-0.045, -0.235, -0.025], [0.045, -0.19, 0.05], SHOE);
  legB.box([-0.049, -0.25, -0.03], [0.049, -0.235, 0.055], hex('#2e2620'));
  legB.box([-0.045, -0.225, 0.04], [0.045, -0.2, 0.06], hex('#3a2c22'));
  const legMesh = legB.done();

  // 第一人称专用：更细的腿，离镜头近也不会显得巨大
  const legSB = makeParts();
  legSB.box([-0.026, -0.21, -0.034], [0.026, 0, 0.034], PANTS);
  legSB.box([-0.03, -0.21, -0.038], [0.03, -0.165, 0.038], hex('#334c68'));
  legSB.box([-0.028, -0.19, -0.036], [0.028, -0.15, 0.036], hex('#e8e4da'));
  legSB.box([-0.031, -0.235, -0.022], [0.031, -0.19, 0.045], SHOE);
  legSB.box([-0.034, -0.25, -0.027], [0.034, -0.235, 0.05], hex('#2e2620'));
  legSB.box([-0.031, -0.225, 0.036], [0.031, -0.2, 0.054], hex('#3a2c22'));
  const legSlimMesh = legSB.done();

  // 第一人称专用腿：细长、等长 0.25，脚尖向前
  const legFB = makeParts();
  legFB.box([-0.013, -0.21, -0.02], [0.013, 0, 0.02], PANTS);
  legFB.box([-0.015, -0.21, -0.022], [0.015, -0.165, 0.022], hex('#334c68'));
  legFB.box([-0.014, -0.19, -0.021], [0.014, -0.15, 0.021], hex('#e8e4da'));
  legFB.box([-0.015, -0.235, -0.012], [0.015, -0.19, 0.028], SHOE);
  legFB.box([-0.017, -0.25, -0.014], [0.017, -0.235, 0.03], hex('#2e2620'));
  legFB.box([-0.015, -0.225, 0.028], [0.015, -0.2, 0.042], hex('#3a2c22'));
  const legFPMesh = legFB.done();

  // 躯干和手臂：原点在地面（只在俯瞰视角画）
  const torsoB = makeParts();
  torsoB.box([-0.1, 0.25, -0.062], [0.1, 0.42, 0.062], JACKET);
  torsoB.box([-0.103, 0.25, -0.065], [0.103, 0.278, 0.065], hex('#5b3b27'));
  torsoB.box([-0.078, 0.3, 0.06], [-0.052, 0.42, 0.07], PACK);
  torsoB.box([0.052, 0.3, 0.06], [0.078, 0.42, 0.07], PACK);
  torsoB.box([-0.145, 0.26, -0.038], [-0.1, 0.42, 0.038], JACKET2);
  torsoB.box([0.1, 0.26, -0.038], [0.145, 0.42, 0.038], JACKET2);
  torsoB.box([-0.14, 0.215, -0.03], [-0.105, 0.26, 0.03], SKIN);
  torsoB.box([0.105, 0.215, -0.03], [0.14, 0.26, 0.03], SKIN);
  torsoB.box([-0.075, 0.26, -0.115], [0.075, 0.4, -0.062], PACK);
  const torsoMesh = torsoB.done();

  // 头与草帽：原点在地面（只在俯瞰视角画）
  const headB = makeParts();
  headB.ico(0, 0.47, 0, 0.085, 0.088, 0.083, SKIN);
  headB.box([-0.082, 0.49, -0.088], [0.082, 0.54, -0.05], hex('#4c3524'));
  headB.box([-0.092, 0.45, -0.04], [-0.078, 0.5, 0.02], hex('#4c3524'));
  headB.box([0.078, 0.45, -0.04], [0.092, 0.5, 0.02], hex('#4c3524'));
  headB.box([-0.042, 0.472, 0.079], [-0.024, 0.488, 0.092], hex('#3a2a20'));
  headB.box([0.024, 0.472, 0.079], [0.042, 0.488, 0.092], hex('#3a2a20'));
  headB.cyl(0, 0.53, 0, 0.145, 0.145, 0.022, 8, STRAW);
  headB.cyl(0, 0.552, 0, 0.088, 0.075, 0.068, 8, STRAW);
  headB.box([-0.089, 0.555, -0.089], [0.089, 0.575, 0.089], hex('#b5493c'));
  const headMesh = headB.done();

  return { leg: legMesh, legSlim: legSlimMesh, legFP: legFPMesh, torso: torsoMesh, head: headMesh };
}

function uploadRaw(mesh) {
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
  return { buf, count: mesh.count };
}

function makeArmMesh(jacketHex = '#e0603e', jacketHex2 = '#c64d32', skinHex = '#f1c49c') {
  const rnd = rng(7070);
  const verts = [];
  const JACKET = hex(jacketHex);
  const JACKET2 = hex(jacketHex2);
  const SKIN = hex(skinHex);
  const CUFF = hex('#ead9c0');
  const STRAW = hex('#e7d5a4');
  function face(a, b, c, col, ref) {
    let n = v3.cross(v3.sub(b, a), v3.sub(c, a));
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-9) return;
    n = [n[0] / l, n[1] / l, n[2] / l];
    const cx = (a[0] + b[0] + c[0]) / 3 - ref[0];
    const cy = (a[1] + b[1] + c[1]) / 3 - ref[1];
    const cz = (a[2] + b[2] + c[2]) / 3 - ref[2];
    if (n[0] * cx + n[1] * cy + n[2] * cz < 0) n = [-n[0], -n[1], -n[2]];
    for (const p of [a, b, c]) verts.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2]);
  }
  function quad(a, b, c, d, col, ref) {
    face(a, b, c, col, ref);
    face(a, c, d, col, ref);
  }
  function box(min, max, col) {
    const ref = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], vary(col, rnd, 0.05), ref);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], vary(col, rnd, 0.05), ref);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], vary(col, rnd, 0.05), ref);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], vary(col, rnd, 0.05), ref);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], vary(col, rnd, 0.05), ref);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], vary(col, rnd, 0.05), ref);
  }
  // 手臂沿本地 +z 向前伸
  box([-0.04, -0.04, -0.05], [0.04, 0.04, 0.05], JACKET2);      // 肩
  box([-0.034, -0.034, 0.05], [0.034, 0.034, 0.21], JACKET);      // 袖子
  box([-0.038, -0.038, 0.21], [0.038, 0.038, 0.235], CUFF);       // 袖口
  box([-0.031, -0.029, 0.235], [0.031, 0.029, 0.315], SKIN);      // 手
  box([-0.013, 0.029, 0.255], [0.013, 0.052, 0.295], SKIN);       // 拇指
  return { data: new Float32Array(verts), count: verts.length / 9 };
}

const explorer = makeExplorer();
const explorerLegMesh = uploadRaw(explorer.leg);
const explorerLegSlimMesh = uploadRaw(explorer.legSlim);
const explorerLegFPMesh = uploadRaw(explorer.legFP);
const explorerTorsoMesh = uploadRaw(explorer.torso);
const explorerHeadMesh = uploadRaw(explorer.head);
const armMesh = uploadRaw(makeArmMesh());
// 新手教程引导者「ZDY（星期四）」的纸娃娃（蓝色外套）
const guideExplorer = makeExplorer('#4a86e8', '#2f5fb0');
const guideLegMesh = uploadRaw(guideExplorer.leg);
const guideTorsoMesh = uploadRaw(guideExplorer.torso);
const guideHeadMesh = uploadRaw(guideExplorer.head);
const guideArmMesh = uploadRaw(makeArmMesh('#4a86e8', '#2f5fb0'));

// 门扇（独立网格，绕铰链开合）
function makeDoorMesh() {
  const rnd = rng(7171);
  const verts = [];
  function face(a, b, c, col, ref) {
    let n = v3.cross(v3.sub(b, a), v3.sub(c, a));
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-9) return;
    n = [n[0] / l, n[1] / l, n[2] / l];
    const cx = (a[0] + b[0] + c[0]) / 3 - ref[0];
    const cy = (a[1] + b[1] + c[1]) / 3 - ref[1];
    const cz = (a[2] + b[2] + c[2]) / 3 - ref[2];
    if (n[0] * cx + n[1] * cy + n[2] * cz < 0) n = [-n[0], -n[1], -n[2]];
    for (const p of [a, b, c]) verts.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2]);
  }
  function quad(a, b, c, d, col, ref) { face(a, b, c, col, ref); face(a, c, d, col, ref); }
  function box(min, max, col) {
    const ref = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], vary(col, rnd, 0.05), ref);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], vary(col, rnd, 0.05), ref);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], vary(col, rnd, 0.05), ref);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], vary(col, rnd, 0.05), ref);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], vary(col, rnd, 0.05), ref);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], vary(col, rnd, 0.05), ref);
  }
  // 本地坐标：铰链在原点，门板沿 +x，厚 z
  box([0, 0.025, -0.016], [0.5, 0.69, 0.016], hex('#6b4a31'));
  box([0.03, 0.28, -0.03], [0.46, 0.6, 0.03], hex('#7a5638'));
  box([0.44, 0.36, 0.02], [0.475, 0.42, 0.05], hex('#d9b25f'));
  return { data: new Float32Array(verts), count: verts.length / 9 };
}
const doorMesh = uploadRaw(makeDoorMesh());

// 篝火火苗（外橙内黄两层锥体）
function makeFlameMesh() {
  const rnd = rng(8181);
  const verts = [];
  function cone(cx, baseY, cz, radius, height, sides, col) {
    const ring = [];
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      ring.push([cx + Math.cos(a) * radius, baseY, cz + Math.sin(a) * radius]);
    }
    for (let j = 0; j < sides; j++) {
      const j1 = (j + 1) % sides;
      const p0 = ring[j], p1 = ring[j1], apex = [cx, baseY + height, cz];
      let n = v3.cross(v3.sub(p1, p0), v3.sub(apex, p0));
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      n = [n[0] / l, n[1] / l, n[2] / l];
      if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
      const c = vary(col, rnd, 0.08);
      for (const p of [p0, p1, apex]) verts.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]);
    }
  }
  cone(0, 0, 0, 0.1, 0.3, 6, hex('#ff8a2a'));
  cone(0, 0.02, 0, 0.055, 0.2, 6, hex('#ffd76a'));
  return { data: new Float32Array(verts), count: verts.length / 9 };
}
const flameMesh = uploadRaw(makeFlameMesh());

function buildFireflyMesh() {
  const b = makeBuilder();
  const rnd = rng(881);
  addIco(b, 0, 0, 0, 1, 1, 1, hex('#ffe680'), rnd, 0.04);
  return b;
}

// 小花网格（可摘）
function simpleBuilder(seed) {
  const rnd = rng(seed);
  const verts = [];
  function face(a, b, c, col, ref) {
    let n = v3.cross(v3.sub(b, a), v3.sub(c, a));
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-9) return;
    n = [n[0] / l, n[1] / l, n[2] / l];
    const cx = (a[0] + b[0] + c[0]) / 3 - ref[0];
    const cy = (a[1] + b[1] + c[1]) / 3 - ref[1];
    const cz = (a[2] + b[2] + c[2]) / 3 - ref[2];
    if (n[0] * cx + n[1] * cy + n[2] * cz < 0) n = [-n[0], -n[1], -n[2]];
    for (const p of [a, b, c]) verts.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2]);
  }
  function ico(cx, cy, cz, sx, sy, sz, col) {
    const pts = ICO.v.map((p) => [cx + p[0] * sx, cy + p[1] * sy, cz + p[2] * sz]);
    for (const [ia, ib, ic] of ICO.f) {
      face(pts[ia], pts[ib], pts[ic], vary(col, rnd, 0.05), [cx, cy, cz]);
    }
  }
  return { verts, face, ico, done: () => ({ data: new Float32Array(verts), count: verts.length / 9 }) };
}
const flowerMeshes = FLOWERS.map((f, i) => {
  const b = simpleBuilder(9000 + i * 7);
  const y0 = terrainY(f.x, f.z);
  b.ico(f.x, y0 + 0.055, f.z, 0.012, 0.055, 0.012, hex('#3f8a3f'));
  b.ico(f.x, y0 + 0.115, f.z, 0.032, 0.026, 0.032, hex(f.color));
  b.ico(f.x, y0 + 0.118, f.z, 0.012, 0.012, 0.012, hex('#f0a53a'));
  return { ...f, picked: false, mesh: uploadRaw(b.done()) };
});

// 进度与交互状态
const FLOWER_TOTAL = flowerMeshes.length;
const ACHIEVEMENTS = [
  { id: 'flower', icon: '🌼', title: '采下一朵小花', desc: '岛上藏着 ' + FLOWER_TOTAL + ' 朵野花，走近就能采' },
  { id: 'door', icon: '🚪', title: '推开小屋的门', desc: '走到小屋门口，对着门点「开门」' },
  { id: 'house', icon: '🏠', title: '走进小屋', desc: '门开着的时候进屋看看，屋里是安全屋' },
  { id: 'lamp', icon: '🏮', title: '点亮小屋的提灯', desc: '进小屋，点亮天花板下的吊灯' },
  { id: 'sleep', icon: '🛏️', title: '在小屋里睡一觉', desc: '睡一觉，天色会往前走一格' },
  { id: 'fire', icon: '🔥', title: '点燃营地篝火', desc: '岛西侧的空地上有一堆没点燃的柴' },
  { id: 'swim', icon: '🌊', title: '下池塘游个泳', desc: '池塘在岛的西南角，水不深' },
  { id: 'food', icon: '🍎', title: '吃一点东西', desc: '饱食度没满时，点快捷栏里的苹果 / 面包 / 烤肉' },
  { id: 'chop', icon: '🪓', title: '砍倒一棵树', desc: '靠近树点「砍树」，10 分钟后它会长回来' },
  { id: 'mine', icon: '⛏', title: '挖到一块矿石', desc: '矿区的矿石藏在矿堆中间层，用镐子挖' },
  { id: 'craft', icon: '🛠', title: '合成一样东西', desc: '打开背包里的小工作台，或放下工作台打开完整合成' },
  { id: 'place', icon: '🧱', title: '放下一块方块', desc: '选快捷栏里的方块，对着地面点「放置」' },
  { id: 'scooter', icon: '🛵', title: '骑上电瓶车', desc: '点顶栏的 🛵 直接骑，速度 ×3；按住漂移蓄满，松开冲刺' },
  { id: 'computer', icon: '💻', title: '用电脑进入我的世界', desc: '在屋里坐凳子 → 打开电脑 → 点进我的世界' },
  { id: 'phone', icon: '📱', title: '打开奇线手机', desc: '点顶栏的 📱，里面也有微信、QQ 和我的世界' },
  { id: 'mc', icon: '🟩', title: '去我的世界看看', desc: '从屋里电脑或手机进入我的世界看看' },
  { id: 'im', icon: '💬', title: '给联机好友发条消息', desc: '联机后，在微信 / QQ / 短信里给在线好友发消息' },
  { id: 'night', icon: '🌙', title: '在夜晚的岛上走一走', desc: '在小屋睡到夜晚，再出门看看（小心丧尸）' },
  { id: 'zombie', icon: '🧟', title: '击退一只丧尸', desc: '夜里丧尸会出现，空手或拿武器把它打退' },
  { id: 'boss', icon: '👾', title: '击败星蚀巨兽', desc: '在蚀星维度击败星蚀巨兽（生命 2000）' },
  { id: 'revive', icon: '✨', title: '在灯台复活星蚀巨兽', desc: '攒够 50 枚星光碎片，回到浮空灯台复活它再打一次' },
  { id: 'armor', icon: '⛑️', title: '穿上第一件盔甲', desc: '在工作台做一件盔甲（木甲 / 石甲 / 蚀星甲），点背包里的盔甲就能穿' },
  { id: 'spear', icon: '🔱', title: '做出长矛', desc: '在工作台做一杆长矛（4 木料 + 2 石块）；跑得越快，伤害越高' },
  { id: 'portal', icon: '🌀', title: '做出第一扇传送门', desc: '在工作台用 30 枚星光碎片 + 30 枚蚀星合成传送门' },
  { id: 'fireland', icon: '🔥', title: '踏入火云维度', desc: '把传送门放到岛上，点它进入第三维度火云维度' },
  { id: 'fireboss', icon: '🌋', title: '击败火云巨兽', desc: '在火云维度击败火云巨兽（生命 3000）' },
  { id: 'forge', icon: '⚒', title: '锻造出第一件火云装备', desc: '在锻造台把蚀星装备和火云山石锻造成火云装备' },
  { id: 'scooter', icon: '🛵', title: '给电瓶车装上外部件', desc: '在工作台做 ⚙️ 电瓶车外部件（10 火云山石 + 10 蚀星），拿到锻造台和电瓶车合成' },
  { id: 'firerevive', icon: '🔥', title: '用火云火种复活火云巨兽', desc: '在工作台做 🔥 火云火种（5 火云山石 + 10 星光碎片），到传送门处复活火云巨兽再打一次' },
  { id: 'emote', icon: '👋', title: '给联机好友发个表情', desc: '联机进房间后，在联机面板点一个快捷表情' },
];

const progress = {
  time: 1,
  lampOn: true,
  fireOn: false,
  flowers: flowerMeshes.map(() => false),
  done: {},
};
for (const a of ACHIEVEMENTS) progress.done[a.id] = false;

/* ============================================================
   主线「星核归位」 + 新手教程模式（引导：ZDY（星期四））
   ============================================================ */
const BEACON = { x: 3.55, z: -0.35 }; // 浮空灯台：小屋右侧的空地
const STORY_MAIN_CORE = { x: 4.2, z: 2.4 }; // 大岛上的那一枚星核
const CORE_RING = { x: 0.3, z: -0.1, y: 5.2, r: 1.5 }; // 所有星核归位后浮在正岛上空的位置
const BOSS_NAME = '星蚀巨兽';
const BOSS_MAX_HP = 2000;
const BOSS_DMG = 10;          // 普通攻击伤害
const BOSS_SPEED = 0.82;
const BOSS_ATK_CD = 1.0;      // 普通攻击冷却 1 秒
const BOSS_RANGE = 2.1;
const BOSS_DMG_METEOR = 15;   // 陨石砸击
const BOSS_DMG_CHARGE = 15;   // 横冲直撞
const BOSS_DMG_SMASH = 20;    // 野蛮爆砸
const BOSS_CD_METEOR = 8;
const BOSS_CD_CHARGE = 10;
const BOSS_CD_SMASH = 14;
const BOSS_SKILL_GAP = 1.25;
// 第二维度（蚀星维度 / Boss 战场）：独立坐标，远离主岛
const ARENA_C = { x: 150, z: 150 };
const ARENA_R = 9.2;
const ARENA_Y = 8.0;
const ARENA_SPAWN = { x: ARENA_C.x, z: ARENA_C.z + 6.0, yaw: 0 };
const ARENA_STELE = { x: ARENA_C.x + 1.9, z: ARENA_C.z + 6.1 };
const WARP_STELE = { x: 0.08, z: 1.95 }; // 主岛复活点旁的传送石碑
const BOSS_SPAWN = { x: ARENA_C.x, z: ARENA_C.z - 2.4 };
// v6.2 第三维度「火云维度」：火系列战场 + 第二只 Boss「火云巨兽」
const ARENA2_C = { x: 300, z: 300 };
const ARENA2_R = 9.2;
const ARENA2_Y = 8.0;
const ARENA2_SPAWN = { x: ARENA2_C.x, z: ARENA2_C.z + 6.0, yaw: 0 };
const ARENA2_PORTAL = { x: ARENA2_C.x + 1.9, z: ARENA2_C.z + 6.1 };
const BOSS2_SPAWN = { x: ARENA2_C.x, z: ARENA2_C.z - 2.4 };
const BOSS2_NAME = '火云巨兽';
const BOSS2_MAX_HP = 3000;
const BOSS2_DMG = 12;          // 普通攻击
const BOSS2_SPEED = 0.9;
const BOSS2_ATK_CD = 1.0;
const BOSS2_RANGE = 2.1;
const BOSS2_DMG_METEOR = 18;   // 火雨流星
const BOSS2_DMG_CHARGE = 18;   // 烈焰冲撞
const BOSS2_DMG_SMASH = 24;    // 熔岩爆砸
const BOSS2_CD_METEOR = 8;
const BOSS2_CD_CHARGE = 10;
const BOSS2_CD_SMASH = 14;
const BOSS2_SKILL_GAP = 1.25;
const FIRESTONE_BOSS_DROP = 30; // 火云巨兽每次掉落的火云山石
// v6.5 两个 Boss 各自的专属技能（每个 Boss 两个）
const BOSS_DMG_RAY = 16;      // 星蚀巨兽 · 星蚀射线
const BOSS_DMG_VORTEX = 18;   // 星蚀巨兽 · 引力漩涡
const BOSS_CD_RAY = 12;
const BOSS_CD_VORTEX = 16;
const BOSS2_DMG_BREATH = 20;  // 火云巨兽 · 烈焰吐息
const BOSS2_DMG_FIREBALL = 16; // 火云巨兽 · 追踪火球
const BOSS2_CD_BREATH = 12;
const BOSS2_CD_FIREBALL = 16;
const STORY_INTRO = '传说浮空岛的每一座岛上，都藏着一枚星核。某天夜里，星核从浮空灯里飞了出来，散落在所有岛上。把星核全部找回来、点亮浮空灯——但要小心，那道强光会唤醒沉睡的巨兽……而巨兽背后，似乎还连着更炽热的世界。';
function defaultStory() {
  return { ch: 0, cores: [], beacon: false, ended: false, introSeen: false, islandVisited: false, driftBoosted: false, bossDefeated: false, bossHp: BOSS_MAX_HP, portalMade: false, fireVisited: false, fireBossDefeated: false, fireForged: false };
}
let story = defaultStory();
const boss = {
  active: false, cutscene: -1, x: BOSS_SPAWN.x, z: BOSS_SPAWN.z, yaw: 0,
  hp: BOSS_MAX_HP, maxHp: BOSS_MAX_HP, atkCd: 0, hurt: 0, atkAnim: 0, anim: 0, spawnT: 0,
  cdMeteor: 0, cdCharge: 0, cdSmash: 0, cdA: 0, cdB: 0, skillGap: 0,
  action: null, glow: 0,
  moveK: 0, walkPhase: 0, _px: BOSS_SPAWN.x, _pz: BOSS_SPAWN.z, pose: null,
  kind: 1, // 1 = 星蚀巨兽（蚀星维度）；2 = 火云巨兽（火云维度）
};
let boss2Hp = BOSS2_MAX_HP; // 火云巨兽留在维度里的血量（0 = 上次已被击败，下次进入满血重生）
function arenaCfg(dim) {
  if (dim === 2) return { c: ARENA2_C, r: ARENA2_R, y: ARENA2_Y, spawn: ARENA2_SPAWN, stele: ARENA2_PORTAL, bossSpawn: BOSS2_SPAWN };
  return { c: ARENA_C, r: ARENA_R, y: ARENA_Y, spawn: ARENA_SPAWN, stele: ARENA_STELE, bossSpawn: BOSS_SPAWN };
}
function arenaYNow() { return state.dim === 2 ? ARENA2_Y : ARENA_Y; }
function bossCfg() {
  if (boss.kind === 2) return {
    name: BOSS2_NAME, maxHp: BOSS2_MAX_HP, dmg: BOSS2_DMG, speed: BOSS2_SPEED, atkCd: BOSS2_ATK_CD, range: BOSS2_RANGE,
    dmgMeteor: BOSS2_DMG_METEOR, dmgCharge: BOSS2_DMG_CHARGE, dmgSmash: BOSS2_DMG_SMASH,
    cdMeteor: BOSS2_CD_METEOR, cdCharge: BOSS2_CD_CHARGE, cdSmash: BOSS2_CD_SMASH, gap: BOSS2_SKILL_GAP,
    exA: { type: 'breath', dmg: BOSS2_DMG_BREATH, cd: BOSS2_CD_BREATH, cast: '🔥 烈焰吐息' },
    exB: { type: 'fireball', dmg: BOSS2_DMG_FIREBALL, cd: BOSS2_CD_FIREBALL, cast: '☄️ 追踪火球' },
  };
  return {
    name: BOSS_NAME, maxHp: BOSS_MAX_HP, dmg: BOSS_DMG, speed: BOSS_SPEED, atkCd: BOSS_ATK_CD, range: BOSS_RANGE,
    dmgMeteor: BOSS_DMG_METEOR, dmgCharge: BOSS_DMG_CHARGE, dmgSmash: BOSS_DMG_SMASH,
    cdMeteor: BOSS_CD_METEOR, cdCharge: BOSS_CD_CHARGE, cdSmash: BOSS_CD_SMASH, gap: BOSS_SKILL_GAP,
    exA: { type: 'ray', dmg: BOSS_DMG_RAY, cd: BOSS_CD_RAY, cast: '✨ 星蚀射线' },
    exB: { type: 'vortex', dmg: BOSS_DMG_VORTEX, cd: BOSS_CD_VORTEX, cast: '🌀 引力漩涡' },
  };
}
let bossBarKey = '';
let bossCutFlash = false;
const bossFx = []; // Boss 技能特效（环、火花、陨石、裂纹、刀光等）
let bossCastKey = '';
let storyChipKey = '';
let shardChipKey = '';
let storyPanelOpen = false;
let storyEndOpen = false;
let storyPanelHideTimer = 0;
let storyCoreCache = { seed: 0, list: [] };

const STORY_CHAPTERS = [
  { id: 'gather', icon: '🌼', title: '花与木', goal: '采 3 朵野花，砍倒 1 棵树',
    hint: '草地和小树旁有小花，走近点「采下这朵花」；靠近松树点攻击按钮或「砍树 +5🪵」。',
    check: () => flowerCount >= 3 && !!progress.done.chop, reward: { torch: 2 } },
  { id: 'craft', icon: '🛠️', title: '动手做', goal: '在背包里做出小工作台或火把',
    hint: '点 🎒 打开背包，用木料做「工作台」（4 木料）或「火把」（1 木料 + 1 石头）。',
    check: () => !!progress.done.craft, reward: { wood: 4 } },
  { id: 'home', icon: '🏮', title: '点亮小屋', goal: '进小屋点亮提灯，再在床上睡一觉',
    hint: '推开小屋的门，点亮屋里的提灯，走到床边点「小睡片刻」。',
    check: () => !!(progress.done.lamp && progress.done.sleep), reward: { bread: 1 } },
  { id: 'night', icon: '🌙', title: '夜里的访客', goal: '夜里出门，击退 1 只丧尸',
    hint: '在小屋多睡几次直到天黑（每睡一觉时间前进一格），出门把丧尸打退。',
    check: () => !!progress.done.zombie, reward: { ore: 2 } },
  { id: 'bridge', icon: '🌉', title: '岛外有岛', goal: '走过小桥，踏上任意一座小岛',
    hint: '大岛外有一圈小岛和木桥，往任意方向过桥就是了。',
    check: () => !!story.islandVisited, reward: { torch: 2 } },
  { id: 'drift', icon: '🛵', title: '风一样的速度', goal: '骑电瓶车漂移蓄满，松开冲刺一次',
    hint: '点顶栏 🛵 骑上电瓶车，推着摇杆按住「漂移」，等蓄力条满了再松开。',
    check: () => !!story.driftBoosted, reward: { bread: 1 } },
  { id: 'cores', icon: '✨', title: '找齐所有星核', goal: '在每个岛上都找回一枚星核',
    hint: '大岛和每座小岛上各有一枚星核，会发出金色光柱，靠近就能拾取。',
    check: () => { const n = storyCoreTotal(); for (let i = 0; i < n; i++) if (!story.cores[i]) return false; return true; }, reward: null },
  { id: 'beacon', icon: '🌟', title: '点亮浮空灯', goal: '把星核放回大岛的浮空灯台',
    hint: '浮空灯台就在小屋右侧的空地上，走近点「放上星核，点亮浮空灯」。它会放出强光并召唤出……',
    check: () => !!story.beacon, reward: null },
  { id: 'boss', icon: '👾', title: '击败星蚀巨兽', goal: '击败被强光唤醒的 Boss（生命 2000 · 伤害 10）',
    hint: '在蚀星维度里它会用普通攻击（10）、陨石砸击（15）、横冲直撞（15）、野蛮爆砸（20）、星蚀射线（16）、引力漩涡（18）；被击倒会回主岛复活点，点石碑传送回去。',
    check: () => !!story.bossDefeated, reward: null },
  { id: 'portal', icon: '🌀', title: '通往火云的传送门', goal: '在工作台做出「传送门」',
    hint: '打开工作台，用 30 枚 💫 星光碎片 + 30 枚 💠 蚀星 合成「传送门」。',
    check: () => !!story.portalMade, reward: { wood: 6 } },
  { id: 'fireland', icon: '🔥', title: '第三维度 · 火云维度', goal: '穿过传送门，进入火云维度',
    hint: '把传送门放到岛上，走到旁边点「🔥 进入火云维度（第三维度）」。',
    check: () => !!story.fireVisited, reward: { stone: 6 } },
  { id: 'fireboss', icon: '🌋', title: '击败火云巨兽', goal: '击败火云维度的 Boss（生命 3000 · 伤害 12）',
    hint: '它会用普通攻击（12）、火雨流星（18）、烈焰冲撞（18）、熔岩爆砸（24）、烈焰吐息（20）、追踪火球（16）；被击倒回主岛，再点传送门回去。',
    check: () => !!story.fireBossDefeated, reward: { bread: 2 } },
  { id: 'forge', icon: '⚒', title: '锻造火云装备', goal: '在锻造台锻造 1 件火云装备',
    hint: '工作台做「锻造台」（6 木料 + 6 石块）放到岛上，把蚀星装备和 🌋 火云山石放进去锻造。',
    check: () => !!story.fireForged, reward: null },
];
// 主线章节下标（按 id 查，避免以后加章节时写死数字）
function storyChapterIndex(id) {
  return STORY_CHAPTERS.findIndex((c) => c.id === id);
}

function storyCoreList() {
  if (storyCoreCache.seed === ARCH.seed && storyCoreCache.list.length) return storyCoreCache.list;
  const rnd = rng(((ARCH.seed || 1) ^ 0x5bd1e995) >>> 0);
  const list = [{
    island: -1,
    x: STORY_MAIN_CORE.x,
    z: STORY_MAIN_CORE.z,
    y: terrainY(STORY_MAIN_CORE.x, STORY_MAIN_CORE.z) + 0.62,
  }];
  for (const isl of ARCH.islands) {
    const ang = rnd() * Math.PI * 2;
    const rr = rnd() * Math.min(0.55, isl.r * 0.25);
    list.push({
      island: isl.i,
      x: isl.cx + Math.cos(ang) * rr,
      z: isl.cz + Math.sin(ang) * rr,
      y: isl.h + 0.62,
    });
  }
  storyCoreCache = { seed: ARCH.seed, list };
  return list;
}
function storyCoreTotal() { return storyCoreList().length; }
function storyCoreCount() {
  let n = 0;
  const total = storyCoreTotal();
  for (let i = 0; i < total; i++) if (story.cores[i]) n++;
  return n;
}

function syncStoryUI() {
  if (!storyChip) return;
  const hide = tutorial.active || state.world === 'mc' || pcMc || pcPageOpen || phoneOpen;
  if (storyChip.hidden !== hide) storyChip.hidden = hide;
  const cur = story.ch < STORY_CHAPTERS.length ? STORY_CHAPTERS[story.ch] : null;
  const txt = cur ? ('⭐ 主线 ' + (story.ch + 1) + '/' + STORY_CHAPTERS.length + ' · ' + cur.title) : '⭐ 主线完成';
  if (txt !== storyChipKey) { storyChipKey = txt; if (storyChipText) storyChipText.textContent = txt; }
  if (shardChip) {
    const shardHide = hide || (!story.bossDefeated && inv.shard <= 0 && inv.eclipse <= 0);
    if (shardChip.hidden !== shardHide) shardChip.hidden = shardHide;
    const stxt = '💫 星光碎片 ' + inv.shard + '/' + SHARD_REVIVE_COST + (inv.eclipse > 0 ? ' · 💠 蚀星 ' + inv.eclipse : '') + (inv.firestone > 0 ? ' · 🌋 火云山石 ' + inv.firestone : '');
    if (stxt !== shardChipKey) { shardChipKey = stxt; if (shardChipText) shardChipText.textContent = stxt; }
  }
}

function renderStoryPanel() {
  if (!storyPanel) return;
  if (storyIntroEl) storyIntroEl.textContent = STORY_INTRO;
  const done = story.ch;
  const pct = Math.round((done / STORY_CHAPTERS.length) * 100);
  if (storyPct) storyPct.textContent = pct + '%';
  if (storyBar) storyBar.style.width = pct + '%';
  if (storyListEl) {
    storyListEl.innerHTML = STORY_CHAPTERS.map((c, i) => {
      const cls = i < story.ch ? 'done' : i === story.ch ? 'now' : 'locked';
      const stateTxt = cls === 'done' ? '✓ 完成' : cls === 'now' ? '进行中' : '未解锁';
      const goal = cls === 'locked' ? '完成上一章后解锁' : c.goal + (c.id === 'cores' ? '（' + storyCoreCount() + '/' + storyCoreTotal() + '）' : '');
      const hint = cls === 'now' && c.hint ? '<em>' + c.hint + '</em>' : '';
      return '<li class="story-item ' + cls + '"><span class="story-ico">' + c.icon + '</span>'
        + '<span class="story-body"><b>' + (i + 1) + '. ' + c.title + '</b><i>' + goal + '</i>' + hint + '</span>'
        + '<span class="story-state">' + stateTxt + '</span></li>';
    }).join('');
  }
  if (storyCoresEl) storyCoresEl.textContent = '✨ 星核 ' + storyCoreCount() + '/' + storyCoreTotal() + ' · 💫 星光碎片 ' + inv.shard + '/' + SHARD_REVIVE_COST + ' · 💠 蚀星 ' + inv.eclipse + (inv.firestone > 0 ? ' · 🌋 火云山石 ' + inv.firestone : '');
  if (storyNowEl) storyNowEl.textContent = story.ch >= STORY_CHAPTERS.length ? '主线完成' : '第 ' + (story.ch + 1) + ' / ' + STORY_CHAPTERS.length + ' 章';
}

function openStoryPanel() {
  if (!storyPanel || tutorial.active) return;
  if (pauseOpen) closePauseMenu(true);
  keys.clear();
  renderStoryPanel();
  story.introSeen = true;
  storyPanelOpen = true;
  storyPanel.hidden = false;
  requestAnimationFrame(() => { if (storyPanelOpen) storyPanel.classList.add('show'); });
  hideHint();
}
function closeStoryPanel() {
  if (!storyPanel || !storyPanelOpen) return;
  storyPanelOpen = false;
  storyPanel.classList.remove('show');
  clearTimeout(storyPanelHideTimer);
  storyPanelHideTimer = setTimeout(() => { if (!storyPanelOpen) storyPanel.hidden = true; }, 260);
  syncStoryUI();
}
function scheduleStoryIntro() {
  if (tutorial.active || devMode || story.introSeen) return;
  setTimeout(() => {
    if (tutorial.active || devMode || story.introSeen) return;
    if (!menuEl || !menuEl.hidden) return;
    if (pauseOpen || journalOpen || storyPanelOpen || storyEndOpen) return;
    openStoryPanel();
  }, 650);
}

function completeStoryChapter(i) {
  const ch = STORY_CHAPTERS[i];
  if (!ch) return;
  story.ch = i + 1;
  let rewardTxt = '';
  if (ch.reward) {
    const parts = [];
    for (const k of Object.keys(ch.reward)) {
      const n = ch.reward[k];
      invAdd(k, n);
      parts.push((ITEMS[k] ? ITEMS[k].icon + ITEMS[k].name : k) + '×' + n);
    }
    rewardTxt = ' · 奖励 ' + parts.join(' ');
  }
  sfx('quest');
  vibrate('light');
  toast('⭐ 主线 ' + (i + 1) + '/' + STORY_CHAPTERS.length + ' 完成：' + ch.title + rewardTxt);
  if (i === STORY_CHAPTERS.length - 1) {
    story.ended = true;
    setTimeout(() => { if (!tutorial.active) showStoryEnding(); }, 450);
  }
  if (storyPanelOpen) renderStoryPanel();
  syncStoryUI();
}

function collectStoryCore(i) {
  if (tutorial.active || story.cores[i]) return;
  const cp = storyCoreList()[i];
  if (!cp) return;
  story.cores[i] = true;
  const n = storyCoreCount();
  sfx('core');
  vibrate('light');
  for (let k = 0; k < 12; k++) {
    const life = 0.55 + Math.random() * 0.3;
    driftPuffs.push({
      x: cp.x + (Math.random() - 0.5) * 0.7, y: cp.y - 0.25 + Math.random() * 0.5, z: cp.z + (Math.random() - 0.5) * 0.7,
      life, max: life, s: 0.06 + Math.random() * 0.05, rot: Math.random() * 6.28,
    });
  }
  const total = storyCoreTotal();
  if (n >= total) toast('✨ 所有星核都找到了！带回大岛的浮空灯台吧');
  else toast('✨ 找到一枚星核（' + n + '/' + total + '）');
  if (storyPanelOpen) renderStoryPanel();
  syncStoryUI();
}

function lightBeacon() {
  if (tutorial.active || story.beacon) return;
  const total = storyCoreTotal();
  if (story.ch !== storyChapterIndex('beacon')) {
    if (storyCoreCount() < total) toast('浮空灯台还缺星核（已找到 ' + storyCoreCount() + '/' + total + ' 枚）');
    return;
  }
  story.beacon = true;
  story.bossDefeated = false;
  story.bossHp = BOSS_MAX_HP;
  sfx('beacon');
  vibrate('light');
  for (let k = 0; k < 18; k++) {
    const life = 0.8 + Math.random() * 0.7;
    driftPuffs.push({
      x: BEACON.x + (Math.random() - 0.5) * 0.8, y: groundAt(BEACON.x, BEACON.z) + 1.0 + Math.random() * 1.2, z: BEACON.z + (Math.random() - 0.5) * 0.8,
      life, max: life, s: 0.07 + Math.random() * 0.06, rot: Math.random() * 6.28,
    });
  }
  toast('🌟 星核归位，浮空灯亮起来了！');
  startBossSummon();
}

// 用 50 枚星光碎片在浮空灯台（祭坛）复活 Boss：复活后必须重新击败它
function reviveBossAtAltar() {
  if (tutorial.active || !story.bossDefeated) return;
  if (inv.shard < SHARD_REVIVE_COST) {
    toast('💫 星光碎片不足（' + inv.shard + '/' + SHARD_REVIVE_COST + '）· 夜里打丧尸会掉落');
    return;
  }
  invTake('shard', SHARD_REVIVE_COST);
  story.bossDefeated = false;
  story.bossHp = BOSS_MAX_HP;
  const bossCh = storyChapterIndex('boss');
  if (bossCh >= 0 && story.ch <= bossCh + 1) { story.ch = bossCh; story.ended = false; }
  achieve('revive');
  storyChipKey = '';
  bossBarKey = '';
  if (storyPanelOpen) renderStoryPanel();
  syncStoryUI();
  sfx('beacon');
  vibrate('light');
  const gy = groundAt(BEACON.x, BEACON.z);
  for (let k = 0; k < 22; k++) {
    const life = 0.8 + Math.random() * 0.7;
    driftPuffs.push({
      x: BEACON.x + (Math.random() - 0.5) * 0.9, y: gy + 0.9 + Math.random() * 1.3, z: BEACON.z + (Math.random() - 0.5) * 0.9,
      life, max: life, s: 0.07 + Math.random() * 0.06, rot: Math.random() * 6.28,
    });
  }
  toast('💫 星光碎片汇聚，' + BOSS_NAME + ' 复活了！必须重新击败它');
  startBossSummon();
}

/* ---------- Boss「星蚀巨兽」：第二维度 + 普通攻击 + 3 个共用技能 + 2 个专属技能（星蚀射线 / 引力漩涡） ---------- */
function inArena(x, z) {
  if (state.world !== 'isle' || (state.dim !== 1 && state.dim !== 2)) return false;
  const a = arenaCfg(state.dim);
  return Math.hypot(x - a.c.x, z - a.c.z) <= a.r;
}
function arenaClampOk(x, z) {
  const a = arenaCfg(state.dim);
  return Math.hypot(x - a.c.x, z - a.c.z) < a.r - 1.35;
}
function setBossCast(text) {
  if (!bossCastEl) return;
  const s = text || '';
  if (bossCastKey === s) return;
  bossCastKey = s;
  if (s) { bossCastEl.textContent = s; bossCastEl.hidden = false; }
  else bossCastEl.hidden = true;
}
function bossScreenFx(kind) {
  if (!bossFxEl) return;
  bossFxEl.classList.remove('meteor', 'smash', 'charge', 'warn');
  void bossFxEl.offsetWidth;
  if (kind) bossFxEl.classList.add(kind);
}
function bossBarSync() {
  // 进入蚀星维度 / 火云维度时给 body 挂 in-boss，CSS 用来把 Boss 血条、主线条排到左上角不挡中间
  const inBoss = state.world === 'isle' && (state.dim === 1 || state.dim === 2) && !tutorial.active && !pcMc;
  if (document.body.classList.contains('in-boss') !== inBoss) document.body.classList.toggle('in-boss', inBoss);
  if (!bossBarEl) return;
  const show = boss.active && (state.dim === 1 || state.dim === 2) && !tutorial.active && state.world === 'isle' && !pcMc && !storyEndOpen;
  if (bossBarEl.hidden !== !show) bossBarEl.hidden = !show;
  if (!show) { if (bossCastKey) setBossCast(''); return; }
  const hp = Math.max(0, Math.min(boss.maxHp, Math.round(boss.hp)));
  const key = hp + '/' + boss.maxHp + '/' + boss.kind;
  if (key !== bossBarKey) {
    bossBarKey = key;
    if (bossHpText) bossHpText.textContent = hp + ' / ' + boss.maxHp;
    if (bossHpFill) bossHpFill.style.width = (boss.maxHp > 0 ? (hp / boss.maxHp) * 100 : 0) + '%';
  }
  if (bossNameEl) {
    const nm = boss.kind === 2 ? BOSS2_NAME : BOSS_NAME;
    if (bossNameEl.textContent !== nm) bossNameEl.textContent = nm;
  }
}
function playSummonFlash() {
  if (!summonFlashEl) return;
  summonFlashEl.classList.remove('go');
  void summonFlashEl.offsetWidth;
  summonFlashEl.classList.add('go');
}

/* ---------- Boss 特效与攻击辅助 ---------- */
function bossRing(x, z, r0, r1, life, mesh, alpha, yOff) {
  bossFx.push({ kind: 'ring', x, z, y: arenaYNow() + (yOff == null ? 0.04 : yOff), r0, r1, life, max: life, mesh: mesh || 'purple', alpha: alpha == null ? 0.85 : alpha });
}
function bossSparkBurst(x, y, z, opts) {
  opts = opts || {};
  const n = opts.count || 12;
  const meshes = opts.meshes || ['orange', 'pink'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (opts.speed || 2.8) * (0.35 + Math.random() * 0.8);
    const life = (opts.life || 0.55) * (0.7 + Math.random() * 0.65);
    bossFx.push({
      kind: 'spark', x: x + (Math.random() - 0.5) * 0.15, y: y + (Math.random() - 0.5) * 0.15, z: z + (Math.random() - 0.5) * 0.15,
      vx: Math.cos(a) * sp, vy: (opts.up == null ? 1.4 : opts.up) * (0.35 + Math.random()),
      vz: Math.sin(a) * sp, life, max: life,
      size: (opts.size || 0.11) * (0.6 + Math.random() * 0.85),
      mesh: meshes[Math.floor(Math.random() * meshes.length)],
      grav: opts.grav == null ? 5.4 : opts.grav, drag: opts.drag == null ? 0.7 : opts.drag,
    });
  }
}
function bossDustBurst(x, z, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, rr = Math.random() * 0.5;
    const life = 0.55 + Math.random() * 0.55;
    driftPuffs.push({
      x: x + Math.cos(a) * rr, y: arenaYNow() + 0.12 + Math.random() * 0.3, z: z + Math.sin(a) * rr,
      life, max: life, s: 0.11 + Math.random() * 0.13, rot: Math.random() * 6.28,
    });
  }
}
function bossSlashFx(dirAng, mesh, scale) {
  const d = Math.sin(dirAng), dz = Math.cos(dirAng);
  bossFx.push({
    kind: 'slash', x: boss.x + d * 1.0, z: boss.z + dz * 1.0, y: arenaYNow() + 0.74,
    yaw: dirAng, tilt: (Math.random() - 0.5) * 1.15, life: 0.3, max: 0.3, mesh: mesh || 'pink', scale: scale || 1.1,
  });
}
function bossFacePlayer() {
  const dx = player.x - boss.x, dz = player.z - boss.z;
  if (Math.hypot(dx, dz) > 0.001) boss.yaw = Math.atan2(dx, -dz);
}
function bossCanFightPlayer() {
  return state.world === 'isle' && (state.dim === 1 || state.dim === 2) && state.mode === 'first' && !inHouse() && inArena(player.x, player.z);
}
function bossHitPlayer(dmg) {
  if (!bossCanFightPlayer()) return false;
  pvpTakeHit(dmg, bossCfg().name);
  return true;
}
function resetBossCooldowns(fast) {
  boss.action = null;
  boss.atkAnim = 0;
  boss.glow = 0;
  boss.atkCd = 1.3;
  boss.cdMeteor = fast ? 2.6 : 3.2;
  boss.cdCharge = fast ? 4.0 : 5.0;
  boss.cdSmash = fast ? 4.4 : 5.2;
  boss.cdA = fast ? 5.2 : 6.4;   // 专属技能 A
  boss.cdB = fast ? 7.4 : 8.6;   // 专属技能 B
  boss.skillGap = fast ? 0.8 : 1.0;
  setBossCast('');
}
// 传送/重生时清掉动作状态，避免瞬移被当成“走路”
function bossResetPose() {
  boss.moveK = 0;
  boss.walkPhase = 0;
  boss._px = boss.x;
  boss._pz = boss.z;
  boss.pose = null;
}
function enterArenaForFight(showToast) {
  state.dim = 1;
  boss.kind = 1;
  boss.action = null;
  bossFx.length = 0;
  setBossCast('');
  boss.x = BOSS_SPAWN.x; boss.z = BOSS_SPAWN.z;
  bossResetPose();
  if (riding) { riding = false; updateScooterBtn(); resetDrift(); }
  if (state.mode !== 'first') setMode('first');
  player.x = ARENA_SPAWN.x; player.z = ARENA_SPAWN.z; player.yaw = ARENA_SPAWN.yaw; player.pitch = 0.06;
  player.jumpY = 0; player.velY = 0; player.grounded = true; player.swimming = false; player.swimmingPrev = false;
  player.ground = groundAt(player.x, player.z);
  playSummonFlash();
  pvp.shake = Math.max(pvp.shake, 0.25);
  if (showToast) toast('🌌 你被传送到第二维度 · 蚀星维度！' + BOSS_NAME + ' 就在这里');
}
function leaveArenaToMain(opts) {
  opts = opts || {};
  if (state.dim !== 1) return;
  state.dim = 0;
  boss.action = null;
  bossFx.length = 0;
  setBossCast('');
  if (riding) { riding = false; updateScooterBtn(); resetDrift(); }
  if (boss.active) {
    resetBossCooldowns(true);
    boss.x = BOSS_SPAWN.x; boss.z = BOSS_SPAWN.z;
    bossResetPose();
  }
  if (state.mode !== 'first') setMode('first');
  player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = SPAWN.yaw; player.pitch = 0.07;
  player.jumpY = 0; player.velY = 0; player.grounded = true; player.swimming = false; player.swimmingPrev = false;
  player.ground = groundAt(player.x, player.z);
  bossBarSync();
  if (opts.flash) { playSummonFlash(); pvp.shake = Math.max(pvp.shake, 0.18); }
  if (opts.toast) toast(opts.toast);
}
// ---------- v6.2：第三维度「火云维度」进出与火云巨兽 ----------
function loadBoss2State() {
  boss.kind = 2;
  boss.active = true;
  boss.cutscene = -1;
  boss.action = null;
  boss.maxHp = BOSS2_MAX_HP;
  // v6.54：火云巨兽被击败后（boss2Hp <= 0）不会自己满血重生，要在传送门处用 🔥 火云火种复活
  if (boss2Hp > 0) {
    boss.active = true;
    boss.hp = Math.max(1, Math.min(BOSS2_MAX_HP, Math.round(boss2Hp)));
    boss2Hp = boss.hp;
    boss.x = BOSS2_SPAWN.x; boss.z = BOSS2_SPAWN.z;
    boss.anim = 0; boss.hurt = 0; boss.atkAnim = 0; boss.atkCd = 0; boss.spawnT = 0.7; boss.glow = 0;
    bossResetPose();
    resetBossCooldowns(true);
  } else {
    boss.active = false;
    boss.hp = 0;
    boss.hurt = 0; boss.atkAnim = 0; boss.atkCd = 0; boss.spawnT = 0; boss.glow = 0;
  }
  bossFx.length = 0;
  setBossCast('');
  bossBarKey = '';
  bossBarSync();
}
// v6.54：火云巨兽是否正等着用火云火种复活（已击败、当前没有血量留存）
function fireBossWaitingRevive() {
  return state.world === 'isle' && state.dim === 0 && !!story.fireBossDefeated && !(boss2Hp > 0);
}
function firePortalLabel() {
  if (fireBossWaitingRevive()) {
    return invCount('fireSeed') > 0 ? '🔥 放入火云火种 · 复活火云巨兽' : '🔥 需要火云火种（工作台制作）';
  }
  return '🔥 进入火云维度（第三维度）';
}
function fireLeaveToast() {
  return boss.active && boss.kind === 2
    ? '已回到浮空岛 · 点传送门可以继续打火云巨兽'
    : '已回到浮空岛 · 带着 🔥 火云火种到传送门复活火云巨兽';
}
function enterFireDim() {
  if (state.world !== 'isle' || state.dim !== 0 || tutorial.active || pcMc) return false;
  // v6.54：上次被击败过 → 需要 1 个火云火种复活；没有火种就进不去
  const reviving = !(boss2Hp > 0);
  if (reviving) {
    if (invCount('fireSeed') < 1) {
      sfx('err');
      toast('🔥 火云巨兽已被击败，需要 1 个 🔥 火云火种才能复活它（工作台：🌋5 火云山石 + 💫10 星光碎片）');
      return false;
    }
    invTake('fireSeed', 1);
    boss2Hp = BOSS2_MAX_HP;
    achieve('firerevive');
  }
  state.dim = 2;
  if (riding) { riding = false; updateScooterBtn(); resetDrift(); }
  if (state.mode !== 'first') setMode('first');
  loadBoss2State();
  boss.spawnT = 0.7;
  playSummonFlash();
  pvp.shake = Math.max(pvp.shake, 0.25);
  player.x = ARENA2_SPAWN.x; player.z = ARENA2_SPAWN.z; player.yaw = ARENA2_SPAWN.yaw; player.pitch = 0.06;
  player.jumpY = 0; player.velY = 0; player.grounded = true; player.swimming = false; player.swimmingPrev = false;
  player.ground = groundAt(player.x, player.z);
  sfx('bossRoar');
  vibrate('light');
  toast(reviving
    ? '🔥 火云火种燃起，' + BOSS2_NAME + ' 复活了！（剩余火种 ' + invCount('fireSeed') + '）'
    : '🔥 你进入了第三维度 · 火云维度！' + BOSS2_NAME + ' 在等你（生命 ' + boss.hp + '）');
  story.fireVisited = true;
  achieve('fireland');
  bossBarKey = '';
  bossBarSync();
  return true;
}
function leaveFireDim(opts) {
  opts = opts || {};
  if (state.dim !== 2) return;
  boss2Hp = boss.active ? Math.max(1, Math.round(boss.hp)) : 0;
  state.dim = 0;
  boss.action = null;
  bossFx.length = 0;
  setBossCast('');
  if (riding) { riding = false; updateScooterBtn(); resetDrift(); }
  if (state.mode !== 'first') setMode('first');
  player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = SPAWN.yaw; player.pitch = 0.07;
  player.jumpY = 0; player.velY = 0; player.grounded = true; player.swimming = false; player.swimmingPrev = false;
  player.ground = groundAt(player.x, player.z);
  boss.kind = 1;
  syncBossFromStory();
  bossBarKey = '';
  bossBarSync();
  if (opts.flash) { playSummonFlash(); pvp.shake = Math.max(pvp.shake, 0.18); }
  if (opts.toast) toast(opts.toast);
}
function warpToArena() {
  if (state.world !== 'isle' || state.dim !== 0) return;
  if (!story.beacon || story.bossDefeated || boss.cutscene >= 0) return;
  if (!boss.active) {
    syncBossFromStory();
    if (!boss.active) return;
  }
  enterArenaForFight(true);
  resetBossCooldowns(true);
  sfx('beacon');
}
function startBossExclusive(which) {
  if (!boss.active || boss.action) return false;
  bossFacePlayer();
  const A = arenaCfg(state.dim);
  if (boss.kind === 2) {
    if (which === 'A') {
      // 火云巨兽专属 1：烈焰吐息
      boss.cdA = BOSS2_CD_BREATH;
      const dirx = Math.sin(boss.yaw), dirz = -Math.cos(boss.yaw);
      boss.action = { type: 'breath', phase: 'wind', t: 0, wind: 0.82, dur: 0.95, recover: 0.42, dirx, dirz, range: 4.9, half: 0.5, dmg: BOSS2_DMG_BREATH, hit: false, fxT: 0 };
      sfx('bossBreath');
      bossScreenFx('warn');
      setBossCast('🔥 烈焰吐息');
      pvp.shake = Math.max(pvp.shake, 0.14);
    } else {
      // 火云巨兽专属 2：追踪火球
      boss.cdB = BOSS2_CD_FIREBALL;
      boss.action = { type: 'fireball', t: 0, dur: 3.9, spawned: 0, firstAt: 0.5, spawnGap: 0.55, balls: [], dmg: BOSS2_DMG_FIREBALL, hit: false, life: 2.0, fxT: 0, speed: 4.2, turn: 1.3, home: 0.32 };
      sfx('bossFireball');
      bossScreenFx('warn');
      setBossCast('☄️ 追踪火球');
      pvp.shake = Math.max(pvp.shake, 0.14);
    }
  } else if (which === 'A') {
    // 星蚀巨兽专属 1：星蚀射线
    boss.cdA = BOSS_CD_RAY;
    const dx = player.x - boss.x, dz = player.z - boss.z;
    const phi0 = Math.atan2(dz, dx);
    const side = Math.random() < 0.5 ? -1 : 1;
    boss.action = { type: 'ray', phase: 'wind', t: 0, wind: 0.9, sweep: 1.28, recover: 0.45, phi0, phiStart: phi0 - 0.95 * side, phiEnd: phi0 + 0.95 * side, phiNow: phi0, radius: 7.4, dmg: BOSS_DMG_RAY, hit: false, fxT: 0 };
    boss.yaw = Math.atan2(Math.cos(phi0), -Math.sin(phi0));
    sfx('bossRay');
    bossScreenFx('warn');
    setBossCast('✨ 星蚀射线');
    pvp.shake = Math.max(pvp.shake, 0.14);
  } else {
    // 星蚀巨兽专属 2：引力漩涡
    boss.cdB = BOSS_CD_VORTEX;
    let cx = player.x, cz = player.z;
    const dx = cx - A.c.x, dz = cz - A.c.z, rr = Math.hypot(dx, dz);
    if (rr > A.r - 2.2) { cx = A.c.x + (dx / rr) * (A.r - 2.2); cz = A.c.z + (dz / rr) * (A.r - 2.2); }
    boss.action = { type: 'vortex', phase: 'pull', t: 0, pull: 1.15, boom: 0.25, recover: 0.45, cx, cz, radius: 2.7, dmg: BOSS_DMG_VORTEX, hit: false, fxT: 0 };
    sfx('bossVortex');
    bossScreenFx('warn');
    setBossCast('🌀 引力漩涡');
    pvp.shake = Math.max(pvp.shake, 0.14);
  }
  return true;
}
function startBossMeteor() {
  bossFacePlayer();
  const C = bossCfg();
  const A = arenaCfg(state.dim);
  boss.cdMeteor = C.cdMeteor;
  const targets = [];
  const addTarget = (x, z, delay) => {
    const dx = x - A.c.x, dz = z - A.c.z;
    const rr = Math.hypot(dx, dz);
    if (rr > A.r - 1.05) { x = A.c.x + (dx / rr) * (A.r - 1.05); z = A.c.z + (dz / rr) * (A.r - 1.05); }
    targets.push({ x, z, delay, fall: 0.52, launched: false });
  };
  addTarget(player.x, player.z, 0.86);
  for (let k = 0; k < 4; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 2; // 四个方向均匀散开
    addTarget(player.x + Math.cos(a) * 1.95, player.z + Math.sin(a) * 1.95, 0.92 + k * 0.06);
  }
  boss.action = { type: 'meteor', t: 0, dur: 2.08, hit: false, dmg: C.dmgMeteor, targets };
  sfx('bossMeteorCast');
  bossScreenFx('warn');
  setBossCast(boss.kind === 2 ? '☄️ 火雨流星' : '☄️ 陨石砸击');
  pvp.shake = Math.max(pvp.shake, 0.14);
}
function startBossCharge(d) {
  bossFacePlayer();
  const dx = player.x - boss.x, dz = player.z - boss.z;
  const dirx = dx / d, dirz = dz / d;
  boss.yaw = Math.atan2(dirx, -dirz);
  boss.cdCharge = bossCfg().cdCharge;
  boss.action = { type: 'charge', phase: 'wind', t: 0, wind: 0.62, dirx, dirz, dist: 0, maxDist: 5.6, speed: 9.5, hit: false, recover: 0.5, trail: 0 };
  sfx('bossCharge');
  bossScreenFx('warn');
  setBossCast(boss.kind === 2 ? '💥 烈焰冲撞' : '💥 横冲直撞');
  pvp.shake = Math.max(pvp.shake, 0.16);
  bossRing(boss.x, boss.z, 0.4, 2.2, 0.45, 'orange', 0.75, 0.05);
}
function startBossSmash() {
  bossFacePlayer();
  boss.cdSmash = bossCfg().cdSmash;
  boss.action = { type: 'smash', phase: 'wind', t: 0, wind: 0.86, radius: 3.4, hit: false, recover: 0.58 };
  sfx('bossSmashWind');
  bossScreenFx('warn');
  setBossCast(boss.kind === 2 ? '🌋 熔岩爆砸' : '🌋 野蛮爆砸');
  pvp.shake = Math.max(pvp.shake, 0.14);
}
function bossFxTick(dt) {
  for (let i = bossFx.length - 1; i >= 0; i--) {
    const f = bossFx[i];
    if (f.kind === 'spark') {
      f.life -= dt;
      f.vy -= (f.grav == null ? 5.4 : f.grav) * dt;
      const drag = Math.max(0, 1 - (f.drag == null ? 0.7 : f.drag) * dt);
      f.vx *= drag; f.vz *= drag;
      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
      if (f.y < arenaYNow() + 0.04) { f.y = arenaYNow() + 0.04; f.vy *= -0.32; f.vx *= 0.6; f.vz *= 0.6; }
      if (f.life <= 0) bossFx.splice(i, 1);
    } else if (f.kind === 'meteor') {
      f.t += dt;
      if (f.t < f.fall) {
        f.trailT = (f.trailT || 0) + dt;
        if (f.trailT >= 0.045) {
          f.trailT = 0;
          const p = f.t / f.fall;
          const my = arenaYNow() + f.y0 + (f.y1 - f.y0) * p;
          bossSparkBurst(f.tx + (Math.random() - 0.5) * 0.35, my + (Math.random() - 0.5) * 0.35, f.tz + (Math.random() - 0.5) * 0.35, {
            count: 1, meshes: ['orange', 'pink', 'white'], speed: 0.45, up: 0.55, size: 0.075, life: 0.26, grav: -0.15, drag: 0.2,
          });
        }
      } else if (!f.impacted) {
        f.impacted = true;
        bossScreenFx('meteor');
        pvp.shake = Math.max(pvp.shake, 0.24);
        sfx('bossMeteorHit');
        bossRing(f.tx, f.tz, 0.3, f.r * 1.3, 0.45, 'orange', 0.92, 0.05);
        bossRing(f.tx, f.tz, 0.2, f.r * 0.85, 0.34, 'pink', 0.82, 0.07);
        bossFx.push({ kind: 'crack', x: f.tx, z: f.tz, y: arenaYNow() + 0.025, r: f.r * 0.92, rot: Math.random() * 6.28, life: 2.8, max: 2.8 });
        bossSparkBurst(f.tx, arenaYNow() + 0.35, f.tz, { count: 16, meshes: ['orange', 'pink', 'white', 'red'], speed: 3.3, up: 2.6, size: 0.12, life: 0.62 });
        bossDustBurst(f.tx, f.tz, 4);
        bossFx.push({ kind: 'pillar', x: f.tx, z: f.tz, y: arenaYNow() + 0.02, mesh: 'orange', scale: 1.25, yScale: 1.9, life: 0.26, max: 0.26, alpha: 0.4 });
        const grp = f.group;
        if (grp && !grp.hit && bossCanFightPlayer()) {
          if (Math.hypot(player.x - f.tx, player.z - f.tz) < f.r) {
            grp.hit = true;
            bossHitPlayer(grp.dmg || bossCfg().dmgMeteor);
          }
        }
      } else if (f.t > f.fall + 0.25) {
        bossFx.splice(i, 1);
      }
    } else {
      f.life -= dt;
      if (f.life <= 0) bossFx.splice(i, 1);
    }
  }
}
function bossActionTick(dtc, d) {
  const a = boss.action;
  if (!a) return;
  a.t += dtc;
  if (a.type === 'meteor') {
    bossFacePlayer();
    if (Math.random() < dtc * 18) {
      bossSparkBurst(boss.x + (Math.random() - 0.5) * 1.3, arenaYNow() + 0.4 + Math.random() * 1.7, boss.z + (Math.random() - 0.5) * 1.3, {
        count: 1, meshes: boss.kind === 2 ? ['orange', 'red', 'white'] : ['purple', 'pink', 'orange'], speed: 0.55, up: 1.0, size: 0.075, life: 0.42,
      });
    }
    for (const tg of a.targets) {
      if (!tg.launched && a.t >= tg.delay) {
        tg.launched = true;
        bossFx.push({ kind: 'meteor', tx: tg.x, tz: tg.z, r: 1.15, t: 0, fall: tg.fall, y0: 14, y1: 0.55, group: a, trailT: 0, impacted: false });
        sfx('bossMeteorFall');
      }
    }
    if (a.t >= a.dur) { boss.action = null; boss.skillGap = bossCfg().gap; setBossCast(''); }
  } else if (a.type === 'charge') {
    if (a.phase === 'wind') {
      boss.yaw = Math.atan2(a.dirx, -a.dirz);
      if (Math.random() < dtc * 24) {
        bossSparkBurst(boss.x + (Math.random() - 0.5) * 1.1, arenaYNow() + 0.35 + Math.random() * 1.7, boss.z + (Math.random() - 0.5) * 1.1, {
          count: 1, meshes: boss.kind === 2 ? ['orange', 'red', 'white'] : ['purple', 'pink', 'cyan'], speed: 0.8, up: 1.0, size: 0.07, life: 0.34,
        });
      }
      if (a.t >= a.wind) {
        a.phase = 'dash'; a.t = 0;
        sfx('bossCharge');
        pvp.shake = Math.max(pvp.shake, 0.16);
      }
    } else if (a.phase === 'dash') {
      const step = Math.min(a.speed * dtc, Math.max(0, a.maxDist - a.dist));
      const nx = boss.x + a.dirx * step, nz = boss.z + a.dirz * step;
      let hitWall = false;
      if (!arenaClampOk(nx, nz)) hitWall = true;
      else { boss.x = nx; boss.z = nz; a.dist += step; }
      a.trail += dtc;
      if (a.trail >= 0.035) {
        a.trail = 0;
        bossDustBurst(boss.x + (Math.random() - 0.5) * 0.5, boss.z + (Math.random() - 0.5) * 0.5, 1);
        bossSparkBurst(boss.x, arenaYNow() + 0.35 + Math.random() * 1.1, boss.z, { count: 2, meshes: boss.kind === 2 ? ['orange', 'red', 'white'] : ['pink', 'purple', 'orange'], speed: 1.1, up: 1.1, size: 0.08, life: 0.34 });
      }
      const pd = Math.hypot(player.x - boss.x, player.z - boss.z);
      if (!a.hit && bossCanFightPlayer() && pd < 1.15) {
        a.hit = true;
        bossHitPlayer(bossCfg().dmgCharge);
        bossScreenFx('charge');
        pvp.shake = Math.max(pvp.shake, 0.28);
        sfx('bossChargeHit');
        bossRing(boss.x, boss.z, 0.4, 2.7, 0.45, 'orange', 0.92, 0.06);
        bossSparkBurst(player.x, arenaYNow() + 0.9, player.z, { count: 14, meshes: ['orange', 'red', 'white', 'pink'], speed: 3.0, up: 1.8, size: 0.11, life: 0.52 });
        a.phase = 'recover'; a.t = 0;
      } else if (hitWall || a.dist >= a.maxDist - 0.001 || a.t >= 0.8) {
        if (hitWall || a.dist >= a.maxDist - 0.001) {
          bossDustBurst(boss.x, boss.z, 5);
          bossRing(boss.x, boss.z, 0.3, 1.9, 0.4, 'orange', 0.72, 0.05);
          pvp.shake = Math.max(pvp.shake, 0.18);
        }
        a.phase = 'recover'; a.t = 0;
      }
    } else if (a.t >= a.recover) {
      boss.action = null; boss.skillGap = bossCfg().gap; setBossCast('');
    }
  } else if (a.type === 'smash') {
    if (a.phase === 'wind') {
      bossFacePlayer();
      if (Math.random() < dtc * 24) {
        bossSparkBurst(boss.x + (Math.random() - 0.5) * 1.9, arenaYNow() + 0.15 + Math.random() * 1.9, boss.z + (Math.random() - 0.5) * 1.9, {
          count: 1, meshes: boss.kind === 2 ? ['orange', 'red', 'white'] : ['orange', 'purple', 'pink'], speed: 0.7, up: 1.4, size: 0.075, life: 0.44,
        });
      }
      if (a.t >= a.wind) {
        a.phase = 'recover'; a.t = 0;
        pvp.shake = 0.32;
        bossScreenFx('smash');
        sfx('bossSmashHit');
        bossRing(boss.x, boss.z, 0.5, a.radius * 1.16, 0.56, 'orange', 0.95, 0.05);
        bossRing(boss.x, boss.z, 0.3, a.radius * 0.9, 0.43, 'red', 0.85, 0.07);
        bossRing(boss.x, boss.z, 0.2, a.radius * 0.62, 0.33, 'pink', 0.82, 0.09);
        bossFx.push({ kind: 'crack', x: boss.x, z: boss.z, y: arenaYNow() + 0.025, r: a.radius * 0.64, rot: Math.random() * 6.28, life: 3.2, max: 3.2 });
        bossSparkBurst(boss.x, arenaYNow() + 0.4, boss.z, { count: 30, meshes: ['orange', 'red', 'pink', 'white'], speed: 4.6, up: 2.5, size: 0.16, life: 0.78 });
        bossDustBurst(boss.x, boss.z, 6);
        bossFx.push({ kind: 'pillar', x: boss.x, z: boss.z, y: arenaYNow() + 0.02, mesh: 'orange', scale: 2.1, yScale: 2.1, life: 0.32, max: 0.32, alpha: 0.42 });
        if (!a.hit && bossCanFightPlayer()) {
          if (Math.hypot(player.x - boss.x, player.z - boss.z) < a.radius) {
            a.hit = true;
            bossHitPlayer(bossCfg().dmgSmash);
          }
        }
      }
    } else if (a.t >= a.recover) {
      boss.action = null; boss.skillGap = bossCfg().gap; setBossCast('');
    }
  } else if (a.type === 'ray') {
    // 星蚀巨兽专属 1：星蚀射线（预警后旋转扫射）
    if (a.phase === 'wind') {
      bossFacePlayer();
      const rdx = player.x - boss.x, rdz = player.z - boss.z;
      const phi0 = Math.atan2(rdz, rdx);
      const side = a.phiEnd > a.phiStart ? 1 : -1;
      a.phi0 = phi0;
      a.phiStart = phi0 - 0.95 * side; a.phiEnd = phi0 + 0.95 * side; a.phiNow = phi0;
      a.phiStart0 = a.phiStart; a.phiEnd0 = a.phiEnd;
      boss.yaw = Math.atan2(Math.cos(phi0), -Math.sin(phi0));
      if (Math.random() < dtc * 26) {
        bossSparkBurst(boss.x + (Math.random() - 0.5) * 1.2, arenaYNow() + 0.5 + Math.random() * 1.6, boss.z + (Math.random() - 0.5) * 1.2, {
          count: 1, meshes: ['purple', 'pink', 'cyan'], speed: 0.7, up: 1.0, size: 0.07, life: 0.4,
        });
      }
      if (a.t >= a.wind) {
        a.phase = 'sweep'; a.t = 0;
        sfx('bossRayHit');
        pvp.shake = Math.max(pvp.shake, 0.2);
      }
    } else if (a.phase === 'sweep') {
      const p = Math.min(1, a.t / a.sweep);
      const e = p * 0.62 + p * p * (3 - 2 * p) * 0.38;
      a.phiNow = a.phiStart + (a.phiEnd - a.phiStart) * e;
      const dirx = Math.cos(a.phiNow), dirz = Math.sin(a.phiNow);
      boss.yaw = Math.atan2(dirx, -dirz);
      a.fxT += dtc;
      while (a.fxT > 0.03) {
        a.fxT -= 0.03;
        const rr = 1.1 + Math.random() * (a.radius - 1.1);
        bossFx.push({
          kind: 'spark', x: boss.x + dirx * rr, y: arenaYNow() + 0.08 + Math.random() * 0.55, z: boss.z + dirz * rr,
          vx: (Math.random() - 0.5) * 1.5, vy: 0.8 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 1.5,
          life: 0.34, max: 0.34, size: 0.075 + Math.random() * 0.05, mesh: Math.random() < 0.5 ? 'pink' : 'purple', grav: 3.4, drag: 0.6,
        });
      }
      if (!a.hit && bossCanFightPlayer()) {
        const pdx = player.x - boss.x, pdz = player.z - boss.z;
        const pd = Math.hypot(pdx, pdz);
        if (pd > 0.5 && pd <= a.radius) {
          const pa = Math.atan2(pdz, pdx);
          let diff = pa - a.phiNow;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          if (Math.abs(diff) <= Math.atan2(0.62, Math.max(1.0, pd)) + 0.035) {
            a.hit = true;
            bossHitPlayer(a.dmg);
            pvp.shake = Math.max(pvp.shake, 0.3);
            bossSparkBurst(player.x, arenaYNow() + 0.9, player.z, { count: 16, meshes: ['pink', 'purple', 'white'], speed: 3.0, up: 1.8, size: 0.11, life: 0.5 });
          }
        }
      }
      if (a.t >= a.sweep) { a.phase = 'recover'; a.t = 0; }
    } else if (a.t >= a.recover) {
      boss.action = null; boss.skillGap = bossCfg().gap; setBossCast('');
    }
  } else if (a.type === 'vortex') {
    // 星蚀巨兽专属 2：引力漩涡（把玩家往中心吸，结束时炸开）
    if (a.phase === 'pull') {
      const vdx = a.cx - player.x, vdz = a.cz - player.z;
      const vd = Math.hypot(vdx, vdz);
      if (vd > 0.12) {
        const stepV = Math.min(vd, 2.35 * dtc);
        const nx = player.x + (vdx / vd) * stepV, nz = player.z + (vdz / vd) * stepV;
        if (!blocked(nx, nz)) { player.x = nx; player.z = nz; }
      }
      a.fxT += dtc;
      while (a.fxT > 0.035) {
        a.fxT -= 0.035;
        const ang = Math.random() * Math.PI * 2;
        const rr = a.radius * (1.05 + Math.random() * 0.55);
        const sp = 2.6 + Math.random() * 1.6;
        bossFx.push({
          kind: 'spark', x: a.cx + Math.cos(ang) * rr, y: arenaYNow() + 0.15 + Math.random() * 1.3, z: a.cz + Math.sin(ang) * rr,
          vx: -Math.cos(ang) * sp, vy: 0.25, vz: -Math.sin(ang) * sp, life: 0.5, max: 0.5,
          size: 0.075 + Math.random() * 0.045, mesh: Math.random() < 0.5 ? 'pink' : 'purple', grav: 0, drag: 0.25,
        });
      }
      if (a.t >= a.pull) {
        a.phase = 'boom'; a.t = 0;
        if (!a.hit && bossCanFightPlayer() && Math.hypot(player.x - a.cx, player.z - a.cz) < a.radius) {
          a.hit = true;
          bossHitPlayer(a.dmg);
        }
        pvp.shake = Math.max(pvp.shake, 0.3);
        bossScreenFx('smash');
        sfx('bossVortexBoom');
        bossRing(a.cx, a.cz, 0.4, a.radius * 1.35, 0.55, 'purple', 0.95, 0.05);
        bossRing(a.cx, a.cz, 0.25, a.radius * 0.95, 0.42, 'pink', 0.88, 0.07);
        bossSparkBurst(a.cx, arenaYNow() + 0.4, a.cz, { count: 26, meshes: ['purple', 'pink', 'white'], speed: 4.2, up: 2.4, size: 0.14, life: 0.7 });
        bossDustBurst(a.cx, a.cz, 5);
        bossFx.push({ kind: 'pillar', x: a.cx, z: a.cz, y: arenaYNow() + 0.02, mesh: 'purple', scale: 1.9, yScale: 2.0, life: 0.34, max: 0.34, alpha: 0.42 });
      }
    } else if (a.t >= a.boom + a.recover) {
      boss.action = null; boss.skillGap = bossCfg().gap; setBossCast('');
    }
  } else if (a.type === 'breath') {
    // 火云巨兽专属 1：烈焰吐息（前方扇形喷火）
    if (a.phase === 'wind') {
      bossFacePlayer();
      a.dirx = Math.sin(boss.yaw); a.dirz = -Math.cos(boss.yaw);
      if (Math.random() < dtc * 26) {
        bossSparkBurst(boss.x + a.dirx * 0.5, arenaYNow() + 0.95 + Math.random() * 0.4, boss.z + a.dirz * 0.5, {
          count: 1, meshes: ['orange', 'red', 'white'], speed: 0.9, up: 1.0, size: 0.07, life: 0.4,
        });
      }
      if (a.t >= a.wind) {
        a.phase = 'breath'; a.t = 0; a.fxT = 0;
        sfx('bossBreath');
        pvp.shake = Math.max(pvp.shake, 0.16);
      }
    } else if (a.phase === 'breath') {
      a.fxT += dtc;
      const phi = Math.atan2(a.dirz, a.dirx);
      while (a.fxT > 0.026) {
        a.fxT -= 0.026;
        const spread = (Math.random() * 2 - 1) * a.half * 0.85;
        const ang = phi + spread;
        const sp = 4.6 + Math.random() * 3.2;
        const ox = boss.x + a.dirx * 0.7, oz = boss.z + a.dirz * 0.7;
        bossFx.push({
          kind: 'spark', x: ox + (Math.random() - 0.5) * 0.3, y: arenaYNow() + 1.2 + (Math.random() - 0.5) * 0.35, z: oz + (Math.random() - 0.5) * 0.3,
          vx: Math.cos(ang) * sp, vy: -0.2 + Math.random() * 0.9, vz: Math.sin(ang) * sp,
          life: 0.42, max: 0.42, size: 0.1 + Math.random() * 0.07,
          mesh: Math.random() < 0.4 ? 'orange' : (Math.random() < 0.6 ? 'red' : 'white'), grav: 0.4, drag: 0.5,
        });
      }
      if (!a.hit && bossCanFightPlayer()) {
        const pdx = player.x - boss.x, pdz = player.z - boss.z;
        const pd = Math.hypot(pdx, pdz);
        if (pd > 0.4 && pd <= a.range) {
          const pa = Math.atan2(pdz, pdx);
          let diff = pa - phi;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          if (Math.abs(diff) <= a.half + Math.atan2(0.35, pd)) {
            a.hit = true;
            bossHitPlayer(a.dmg);
            pvp.shake = Math.max(pvp.shake, 0.26);
            bossSparkBurst(player.x, arenaYNow() + 0.9, player.z, { count: 14, meshes: ['orange', 'red', 'white'], speed: 2.6, up: 1.6, size: 0.1, life: 0.45 });
          }
        }
      }
      if (a.t >= a.dur) { a.phase = 'recover'; a.t = 0; }
    } else if (a.t >= a.recover) {
      boss.action = null; boss.skillGap = bossCfg().gap; setBossCast('');
    }
  } else if (a.type === 'fireball') {
    // 火云巨兽专属 2：追踪火球（连发 3 颗会拐弯的火球，整次技能最多打中一次）
    if (a.spawned < 3 && a.t >= a.firstAt + a.spawned * a.spawnGap) {
      bossFacePlayer();
      const ox = boss.x + Math.sin(boss.yaw) * 0.85, oz = boss.z - Math.cos(boss.yaw) * 0.85;
      const ax = player.x - ox, az = player.z - oz;
      const al = Math.hypot(ax, az) || 1;
      a.balls.push({ x: ox, z: oz, dx: ax / al, dz: az / al, life: a.life, t: 0, trailT: 0 });
      a.spawned++;
      sfx('bossFireball');
      bossSparkBurst(ox, arenaYNow() + 1.0, oz, { count: 6, meshes: ['orange', 'red', 'white'], speed: 1.7, up: 1.2, size: 0.09, life: 0.34 });
    }
    if (a.t < 1.8) bossFacePlayer();
    for (let i = a.balls.length - 1; i >= 0; i--) {
      const b = a.balls[i];
      b.life -= dtc; b.t += dtc; b.trailT += dtc;
      const cur = Math.atan2(b.dz, b.dx);
      let na = cur;
      if (b.t < a.home) {
        // 只追踪一小段：之后直飞，侧移就能躲开
        let diff = Math.atan2(player.z - b.z, player.x - b.x) - cur;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        na = cur + Math.max(-a.turn * dtc, Math.min(a.turn * dtc, diff));
      }
      b.dx = Math.cos(na); b.dz = Math.sin(na);
      const stepB = a.speed * dtc;
      const nx = b.x + b.dx * stepB, nz = b.z + b.dz * stepB;
      if (arenaClampOk(nx, nz)) { b.x = nx; b.z = nz; } else { b.life = 0; }
      if (b.trailT > 0.045) {
        b.trailT = 0;
        bossFx.push({
          kind: 'spark', x: b.x + (Math.random() - 0.5) * 0.2, y: arenaYNow() + 0.8 + (Math.random() - 0.5) * 0.3, z: b.z + (Math.random() - 0.5) * 0.2,
          vx: (Math.random() - 0.5) * 0.6, vy: 0.3 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.6,
          life: 0.34, max: 0.34, size: 0.08 + Math.random() * 0.05, mesh: Math.random() < 0.5 ? 'orange' : 'red', grav: 0.2, drag: 0.6,
        });
      }
      if (!a.hit && b.life > 0 && bossCanFightPlayer() && Math.hypot(player.x - b.x, player.z - b.z) < 0.5) {
        a.hit = true; b.life = 0;
        bossHitPlayer(a.dmg);
        pvp.shake = Math.max(pvp.shake, 0.24);
        bossRing(b.x, b.z, 0.25, 1.7, 0.42, 'orange', 0.9, 0.05);
        bossSparkBurst(b.x, arenaYNow() + 0.8, b.z, { count: 14, meshes: ['orange', 'red', 'white'], speed: 2.8, up: 1.6, size: 0.1, life: 0.45 });
      }
      if (b.life <= 0) {
        if (!a.hit) bossSparkBurst(b.x, arenaYNow() + 0.7, b.z, { count: 5, meshes: ['orange', 'red'], speed: 1.4, up: 0.8, size: 0.08, life: 0.3 });
        a.balls.splice(i, 1);
      }
    }
    if (a.t >= a.dur || (a.spawned >= 3 && a.balls.length === 0 && a.t > a.firstAt + 2 * a.spawnGap + 0.3)) {
      boss.action = null; boss.skillGap = bossCfg().gap; setBossCast('');
    }
  }
}
function startBossSummon() {
  boss.kind = 1;
  boss.cutscene = 0;
  boss.active = false;
  boss.hp = BOSS_MAX_HP;
  boss.maxHp = BOSS_MAX_HP;
  boss.x = BOSS_SPAWN.x; boss.z = BOSS_SPAWN.z;
  boss.hurt = 0; boss.atkAnim = 0; boss.spawnT = 0.7; boss.glow = 0;
  boss.action = null;
  bossResetPose();
  bossFx.length = 0;
  resetBossCooldowns(false);
  bossCutFlash = false;
  story.bossHp = BOSS_MAX_HP;
  story.bossDefeated = false;
  bossBarKey = '';
  bossBarSync();
}
function spawnBossNow() {
  boss.cutscene = -1;
  boss.active = true;
  boss.maxHp = BOSS_MAX_HP;
  boss.hp = story.bossHp > 0 ? Math.max(1, Math.min(BOSS_MAX_HP, Math.round(story.bossHp))) : BOSS_MAX_HP;
  story.bossHp = boss.hp;
  boss.anim = 0; boss.hurt = 0; boss.spawnT = 0.7;
  enterArenaForFight(false);
  resetBossCooldowns(false);
  bossBarKey = '';
  bossBarSync();
  sfx('bossRoar');
  vibrate('light');
  pvp.shake = Math.max(pvp.shake, 0.28);
  toast('👾 ' + BOSS_NAME + ' 在蚀星维度出现了！生命 2000 · 伤害 10');
}
function syncBossFromStory() {
  boss.kind = 1;
  boss.cutscene = -1;
  boss.active = false;
  boss.hurt = 0; boss.atkAnim = 0; boss.atkCd = 0; boss.spawnT = 0; boss.action = null;
  bossResetPose();
  bossFx.length = 0;
  setBossCast('');
  if (!tutorial.active && story.beacon && !story.bossDefeated) {
    boss.active = true;
    boss.maxHp = BOSS_MAX_HP;
    boss.hp = Math.max(1, Math.min(BOSS_MAX_HP, story.bossHp > 0 ? Math.round(story.bossHp) : BOSS_MAX_HP));
    story.bossHp = boss.hp;
    boss.x = BOSS_SPAWN.x; boss.z = BOSS_SPAWN.z;
    resetBossCooldowns(true);
  }
  bossBarKey = '';
  bossBarSync();
}
function defeatBoss() {
  if (story.bossDefeated || boss.kind === 2) return;
  boss.active = false;
  boss.cutscene = -1;
  boss.action = null;
  story.bossDefeated = true;
  story.bossHp = 0;
  achieve('boss');
  bossBarKey = '';
  bossBarSync();
  setBossCast('');
  sfx('bossDown');
  pvp.shake = 0.42;
  bossScreenFx('smash');
  const gy = groundAt(boss.x, boss.z);
  for (let k = 0; k < 42; k++) {
    const life = 0.7 + Math.random() * 0.6;
    driftPuffs.push({
      x: boss.x + (Math.random() - 0.5) * 1.6, y: gy + 0.5 + Math.random() * 1.8, z: boss.z + (Math.random() - 0.5) * 1.6,
      life, max: life, s: 0.08 + Math.random() * 0.08, rot: Math.random() * 6.28,
    });
  }
  bossRing(boss.x, boss.z, 0.6, 6.2, 0.8, 'pink', 0.9, 0.05);
  bossRing(boss.x, boss.z, 0.3, 4.2, 0.65, 'purple', 0.85, 0.08);
  bossSparkBurst(boss.x, gy + 1.2, boss.z, { count: 32, meshes: ['pink', 'purple', 'orange', 'white'], speed: 4.2, up: 2.6, size: 0.14, life: 0.9 });
  spawnShards({ x: boss.x, y: gy + 1.1, z: boss.z, mat: 'ore' }, 16);
  invAdd('eclipse', ECLIPSE_BOSS_DROP);
  toast('🎉 击败了 ' + BOSS_NAME + '！掉落 💠 蚀星 ×' + ECLIPSE_BOSS_DROP);
  storyTick();
  setTimeout(() => { if (state.dim === 1) leaveArenaToMain({}); }, 750);
}
function defeatBoss2() {
  if (!boss.active || boss.kind !== 2) return;
  boss.active = false;
  boss.action = null;
  boss2Hp = 0;
  bossBarKey = '';
  bossBarSync();
  setBossCast('');
  sfx('bossDown');
  pvp.shake = 0.42;
  bossScreenFx('smash');
  const gy = ARENA2_Y;
  for (let k = 0; k < 42; k++) {
    const life = 0.7 + Math.random() * 0.6;
    driftPuffs.push({
      x: boss.x + (Math.random() - 0.5) * 1.6, y: gy + 0.5 + Math.random() * 1.8, z: boss.z + (Math.random() - 0.5) * 1.6,
      life, max: life, s: 0.08 + Math.random() * 0.08, rot: Math.random() * 6.28,
    });
  }
  bossRing(boss.x, boss.z, 0.6, 6.2, 0.8, 'orange', 0.92, 0.05);
  bossRing(boss.x, boss.z, 0.3, 4.2, 0.65, 'red', 0.85, 0.08);
  bossSparkBurst(boss.x, gy + 1.2, boss.z, { count: 36, meshes: ['orange', 'red', 'white'], speed: 4.4, up: 2.8, size: 0.15, life: 0.9 });
  spawnShards({ x: boss.x, y: gy + 1.1, z: boss.z, mat: 'ore' }, 18);
  invAdd('firestone', FIRESTONE_BOSS_DROP);
  story.fireBossDefeated = true;
  achieve('fireboss');
  toast('🎉 击败了 ' + BOSS2_NAME + '！掉落 🌋 火云山石 ×' + FIRESTONE_BOSS_DROP + ' · 再次挑战需要 🔥 火云火种');
  setTimeout(() => {
    if (state.dim === 2) leaveFireDim({ toast: '已回到浮空岛 · 带着 🔥 火云火种到传送门复活火云巨兽', flash: true });
  }, 1400);
}
function bossTick(dt) {
  bossBarSync();
  if (tutorial.active) return;
  if (state.world !== 'isle' || pcMc) return;
  if (pauseOpen || storyPanelOpen || storyEndOpen || !menuEl.hidden || journalOpen || sleepAnim || phoneOpen || pcPageOpen) return;
  const dtc = Math.max(0, Math.min(0.1, dt));
  if (boss.cutscene >= 0) {
    const prev = boss.cutscene;
    boss.cutscene += dtc;
    if (prev < 1.0 && boss.cutscene >= 1.0 && !bossCutFlash) {
      bossCutFlash = true;
      playSummonFlash();
      pvp.shake = 0.55;
      sfx('bossSummon');
    }
    if (prev < 2.4 && boss.cutscene >= 2.4) {
      spawnBossNow();
      bossCutFlash = false;
    }
    return;
  }
  if (state.dim !== 1 && state.dim !== 2) return;
  bossFxTick(dtc);
  if (!boss.active) return;
  boss.anim += dtc;
  boss.hurt = Math.max(0, boss.hurt - dtc);
  boss.atkAnim = Math.max(0, boss.atkAnim - dtc);
  boss.atkCd = Math.max(0, boss.atkCd - dtc);
  boss.cdMeteor = Math.max(0, boss.cdMeteor - dtc);
  boss.cdCharge = Math.max(0, boss.cdCharge - dtc);
  boss.cdSmash = Math.max(0, boss.cdSmash - dtc);
  boss.cdA = Math.max(0, boss.cdA - dtc);
  boss.cdB = Math.max(0, boss.cdB - dtc);
  boss.skillGap = Math.max(0, boss.skillGap - dtc);
  boss.spawnT = Math.max(0, boss.spawnT - dtc);
  boss.glow = Math.max(0, boss.glow - dtc * 1.7);
  // 移动平滑（给行走摆动、下晶簇拖尾用）
  const mdx = boss.x - boss._px, mdz = boss.z - boss._pz;
  const mSp = Math.min(1, Math.hypot(mdx, mdz) / Math.max(0.001, dtc) / (bossCfg().speed * 2.2));
  boss.moveK += (mSp - boss.moveK) * Math.min(1, dtc * 5);
  boss._px = boss.x; boss._pz = boss.z;
  boss.walkPhase += dtc * (2.0 + 4.6 * boss.moveK);
  const dx = player.x - boss.x, dz = player.z - boss.z;
  const d = Math.hypot(dx, dz) || 0.001;
  const playerInArena = inArena(player.x, player.z);
  if (!boss.action) boss.yaw = Math.atan2(dx, -dz);
  if (boss.action) {
    bossActionTick(dtc, d);
    if ((state.dim !== 1 && state.dim !== 2) || !boss.active) return;
    return;
  }
  if (playerInArena && d > 1.55) {
    const nx = boss.x + (dx / d) * bossCfg().speed * dtc;
    const nz = boss.z + (dz / d) * bossCfg().speed * dtc;
    if (arenaClampOk(nx, nz)) { boss.x = nx; boss.z = nz; }
  }
  const canFight = bossCanFightPlayer();
  if (canFight && boss.skillGap <= 0) {
    if (boss.cdA <= 0 && (boss.kind !== 2 || d <= 5.2)) startBossExclusive('A');
    else if (boss.cdB <= 0) startBossExclusive('B');
    else if (boss.cdCharge <= 0 && d >= 1.35) startBossCharge(d);
    else if (boss.cdSmash <= 0 && d <= 4.6) startBossSmash();
    else if (boss.cdMeteor <= 0) startBossMeteor();
  }
  const BC = bossCfg();
  if (!boss.action && canFight && d < BC.range && boss.atkCd <= 0) {
    boss.atkCd = BC.atkCd;
    boss.atkAnim = 0.35;
    boss.glow = Math.max(boss.glow, 0.4);
    bossHitPlayer(BC.dmg);
    if (state.dim !== 1 && state.dim !== 2) return;
    const ang = Math.atan2(player.x - boss.x, player.z - boss.z);
    const fireB = boss.kind === 2;
    bossSlashFx(ang, fireB ? 'orange' : 'pink', 1.15);
    bossSlashFx(ang + 0.22, fireB ? 'red' : 'purple', 0.95);
    bossSparkBurst(player.x, arenaYNow() + 1.0, player.z, { count: 6, meshes: fireB ? ['orange', 'white'] : ['pink', 'white'], speed: 1.8, up: 1.2, size: 0.08, life: 0.36 });
    sfx('bossSwing');
    pvp.shake = Math.max(pvp.shake, 0.18);
  }
}

function loadStoryFromSave(sStory, placedList) {
  sStory = sStory && typeof sStory === 'object' ? sStory : {};
  const total = storyCoreTotal();
  const hasBoss = ('bossDefeated' in sStory) || ('bossHp' in sStory);
  const rawCh = Number.isInteger(sStory.ch) ? Math.max(0, Math.min(STORY_CHAPTERS.length, sStory.ch)) : 0;
  const oldCores = Array.isArray(sStory.cores) ? sStory.cores : [];
  story.cores = new Array(total).fill(false);
  for (let i = 0; i < Math.min(total, oldCores.length); i++) story.cores[i] = !!oldCores[i];
  story.ch = rawCh;
  story.beacon = !!sStory.beacon;
  story.introSeen = !!sStory.introSeen;
  story.islandVisited = !!sStory.islandVisited;
  story.driftBoosted = !!sStory.driftBoosted;
  story.bossDefeated = !!sStory.bossDefeated;
  story.bossHp = (sStory.bossHp === undefined || sStory.bossHp === null || !Number.isFinite(Number(sStory.bossHp)))
    ? BOSS_MAX_HP : Math.max(0, Math.min(BOSS_MAX_HP, Math.round(Number(sStory.bossHp))));
  // v6.3 新增的四章主线（星蚀巨兽之后：传送门 → 火云维度 → 火云巨兽 → 火云装备）
  story.portalMade = !!sStory.portalMade;
  story.fireVisited = !!sStory.fireVisited;
  story.fireBossDefeated = !!sStory.fireBossDefeated;
  story.fireForged = !!sStory.fireForged;
  // 旧存档没有这四项：按背包 / 装备 / 已放方块 / 当前维度补算，以前做过的直接算完成
  {
    const hasFireArmor = ARMOR_ITEM_IDS.some((id) => ITEMS[id].quality === 'fire' && (inv[id] > 0 || Object.values(equip).includes(id)));
    if (hasFireArmor || fireSwordCrafted || firePickCrafted || fireAxeCrafted) story.fireForged = true;
    if (inv.firestone > 0 || story.fireForged) story.fireBossDefeated = true;
    if (story.fireBossDefeated || state.dim === 2) story.fireVisited = true;
    if (story.fireVisited || inv.portal > 0 || (Array.isArray(placedList) && placedList.some((q) => q && q.mat === 'portal'))) story.portalMade = true;
  }
  // 对应手账也补记（旧存档里已完成过的新内容）
  if (story.bossDefeated) progress.done.boss = true;
  if (story.portalMade) progress.done.portal = true;
  if (story.fireVisited) progress.done.fireland = true;
  if (story.fireBossDefeated) progress.done.fireboss = true;
  if (story.fireForged) progress.done.forge = true;
  if (Object.values(equip).some((id) => id && ITEMS[id] && ITEMS[id].armor)) progress.done.armor = true;
  if (spearCrafted) progress.done.spear = true;
  // v5.9 及更早的旧存档：当时“三枚星核集齐”即算完成，迁移为所有星核都已找到
  if (!hasBoss && rawCh >= storyChapterIndex('beacon') && !story.beacon) {
    story.cores = new Array(total).fill(true);
  }
  if (story.beacon) story.cores = new Array(total).fill(true);
  const chBoss = storyChapterIndex('boss');
  if (story.bossDefeated) {
    story.beacon = true;
    story.ch = Math.max(story.ch, chBoss + 1);
    story.bossHp = 0;
  } else {
    if (story.beacon) story.ch = Math.max(story.ch, storyChapterIndex('beacon') + 1);
    if (story.ch > chBoss) story.ch = chBoss;
    if (story.bossHp <= 0) story.bossHp = BOSS_MAX_HP;
  }
  if (story.ch >= STORY_CHAPTERS.length) { story.ch = STORY_CHAPTERS.length; story.ended = true; }
  else story.ended = false;
  storyChipKey = '';
  if (storyPanelOpen) renderStoryPanel();
  syncStoryUI();
  syncBossFromStory();
  if (state.dim === 2) loadBoss2State();
  if (!tutorial.active && !devMode) scheduleStoryIntro();
}

function showStoryEnding() {
  if (!storyEndEl || storyEndOpen) return;
  storyEndOpen = true;
  const doneCount = ACHIEVEMENTS.reduce((n, a) => n + (progress.done[a.id] ? 1 : 0), 0);
  if (storyEndStats) {
    storyEndStats.innerHTML = '<span>🌼 野花 ' + flowerCount + '/' + FLOWER_TOTAL + '</span>'
      + '<span>📖 手账 ' + doneCount + '/' + ACHIEVEMENTS.length + '</span>'
      + '<span>✨ 星核 ' + storyCoreTotal() + '/' + storyCoreTotal() + '</span>'
      + '<span>💫 星光碎片 ' + inv.shard + '</span>'
      + '<span>💠 蚀星 ' + inv.eclipse + '</span>'
      + '<span>🌋 火云山石 ' + inv.firestone + '</span>'
      + '<span>👾 ' + BOSS_NAME + ' 已击败</span>'
      + '<span>🌋 ' + BOSS2_NAME + ' 已击败</span>';
  }
  storyEndEl.hidden = false;
  keys.clear();
  try { stopAttackHold(); } catch (err) { /* ignore */ }
  vibrate('light');
}
async function closeStoryEnding(toMenu) {
  if (!storyEndEl || !storyEndOpen) return;
  storyEndOpen = false;
  storyEndEl.hidden = true;
  if (toMenu) {
    try {
      if (!tutorial.active && (activeSlot === DEV_SLOT || (activeSlot >= 0 && activeSlot < SLOT_COUNT))) await saveToSlot(activeSlot, true);
    } catch (err) { /* ignore */ }
    openMenu();
  }
  syncStoryUI();
}

function storyTick() {
  if (tutorial.active || storyPanelOpen || storyEndOpen) return;
  if (state.world === 'isle' && !pcMc) {
    if (!story.islandVisited && smallIsleAt(player.x, player.z)) story.islandVisited = true;
    const cores = storyCoreList();
    for (let i = 0; i < cores.length; i++) {
      if (story.cores[i]) continue;
      const cp = cores[i];
      if (Math.hypot(player.x - cp.x, player.z - cp.z) < 0.72) collectStoryCore(i);
    }
  }
  let guard = 0;
  while (story.ch < STORY_CHAPTERS.length && guard++ < STORY_CHAPTERS.length) {
    const ch = STORY_CHAPTERS[story.ch];
    if (!ch.check()) break;
    completeStoryChapter(story.ch);
  }
  syncStoryUI();
}

/* ---------- 新手教程（临时世界，不写存档） ---------- */
const TUT_SLOT = -3;
const TUT_GUIDE_X = 0.9;
const TUT_GUIDE_Z = 1.26;
const TUT_START_YAW = 1.214; // 刚进教程时正对着 ZDY（星期四）
const tutorial = {
  active: false, step: 0,
  guide: { x: TUT_GUIDE_X, z: TUT_GUIDE_Z, yaw: -1.93 },
  lastYaw: 0, lastPitch: 0, lookAcc: 0, jumps: 0,
  flowerStart: 0, flowerIdx: 2, treeIdx: 0, driftBoosted: false,
};
let tutReturn = null;

function tutNearestFlower() {
  let best = 0, bd = Infinity;
  for (let i = 0; i < FLOWERS.length; i++) {
    if (flowerMeshes[i].picked) continue;
    const d = Math.hypot(FLOWERS[i].x - player.x, FLOWERS[i].z - player.z);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
function tutNearestTree() {
  let best = 0, bd = Infinity;
  for (let i = 0; i < TREES.length; i++) {
    if (!TREES[i].alive) continue;
    const d = Math.hypot(TREES[i].x - player.x, TREES[i].z - player.z);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

const TUT_STEPS = [
  { id: 'meet', title: '走到我身边', text: '嗨！我是 ZDY（星期四），欢迎来到浮空岛！先推一下左边的摇杆，走到我身边来吧。',
    check: () => Math.hypot(player.x - tutorial.guide.x, player.z - tutorial.guide.z) < 1.25 },
  { id: 'look', title: '转动视角', text: '在屏幕右半边滑动手指，可以转动视角。试着看看四周吧！',
    check: () => tutorial.lookAcc > 0.5 },
  { id: 'jump', title: '跳一下', text: '点一下右边的「跳」按钮，试着跳起来！',
    check: () => tutorial.jumps > 0 },
  { id: 'flower', title: '采一朵小花', text: '走到那朵发光的小花旁边，点一下「采下这朵花」。',
    check: () => flowerCount > tutorial.flowerStart },
  { id: 'chop', title: '砍一棵树', text: '走到小松树旁边，点右边的攻击按钮；或者点屏幕上出现的「砍树 +5🪵」。',
    check: () => !!progress.done.chop },
  { id: 'craft', title: '做一个小工作台', text: '点右下角的 🎒 打开背包，点「工作台」做出来（需要 4 木料）。',
    check: () => !!progress.done.craft },
  { id: 'ebike', title: '骑上电瓶车', text: '点顶栏的 🛵，骑上电瓶车兜一圈吧！',
    check: () => riding },
  { id: 'drift', title: '漂移冲刺', text: '推着摇杆让车往前走，按住右边的「漂移」，等按钮外圈的圆环蓄满再松开，就能冲刺啦！',
    check: () => tutorial.driftBoosted },
  { id: 'finish', title: '教程完成', final: true,
    text: '太棒了！采花、砍树、做工作台、骑电瓶车和漂移冲刺你都学会了。点下面的「完成教程」回到大厅，然后点「开始游戏」开始你的浮空岛冒险吧！' },
];

function makeTutorialSave() {
  const s = freshSaveData('isle');
  s.ts = Date.now();
  s.archSeed = 20260101;
  s.time = 1;
  s.lampOn = true;
  s.fireOn = false;
  s.story = defaultStory();
  s.story.introSeen = true;
  s.player = { x: SPAWN.x, z: SPAWN.z, yaw: TUT_START_YAW, pitch: 0.07 };
  return s;
}

function tutorialMarkerInfo() {
  const st = TUT_STEPS[tutorial.step];
  if (!st || !tutorial.active) return null;
  if (st.id === 'meet') {
    return { x: tutorial.guide.x, y: groundAt(tutorial.guide.x, tutorial.guide.z) + 1.48, z: tutorial.guide.z, text: '👋 到我这里来' };
  }
  if (st.id === 'flower') {
    const i = tutorial.flowerIdx;
    if (flowerMeshes[i] && flowerMeshes[i].picked) tutorial.flowerIdx = tutNearestFlower();
    const f = FLOWERS[tutorial.flowerIdx];
    if (!f || !flowerMeshes[tutorial.flowerIdx] || flowerMeshes[tutorial.flowerIdx].picked) return null;
    return { x: f.x, y: terrainY(f.x, f.z) + 0.55, z: f.z, text: '🌼 采这朵花' };
  }
  if (st.id === 'chop') {
    const tr = TREES[tutorial.treeIdx];
    if (!tr) return null;
    if (!tr.alive) { tutorial.treeIdx = tutNearestTree(); }
    const tr2 = TREES[tutorial.treeIdx];
    if (!tr2 || !tr2.alive) return null;
    return { x: tr2.x, y: tr2.baseY + 1.35, z: tr2.z, text: '🌲 砍这棵树' };
  }
  return null;
}

function renderTutorialHud() {
  if (!tutHud) return;
  const st = tutorial.active ? TUT_STEPS[tutorial.step] : null;
  tutHud.hidden = !st;
  if (!st) {
    if (tutMarker) tutMarker.hidden = true;
    if (tutNameTag) tutNameTag.hidden = true;
    const sb = document.getElementById('scooterBtn');
    if (sb) sb.classList.remove('tut-pulse');
    const db = document.getElementById('driftBtn');
    if (db) db.classList.remove('tut-pulse');
    return;
  }
  if (tutStepNo) tutStepNo.textContent = (tutorial.step + 1) + '/' + TUT_STEPS.length;
  if (tutText) tutText.textContent = st.text;
  if (tutSkipBtn) tutSkipBtn.textContent = st.final ? '完成教程' : '跳过这步';
  const sb = document.getElementById('scooterBtn');
  if (sb) sb.classList.toggle('tut-pulse', st.id === 'ebike');
  const db = document.getElementById('driftBtn');
  if (db) db.classList.toggle('tut-pulse', st.id === 'drift');
}

function tutorialEnterStep() {
  const st = TUT_STEPS[tutorial.step];
  if (!st) return;
  tutorial.lookAcc = 0;
  tutorial.lastYaw = player.yaw;
  tutorial.lastPitch = player.pitch;
  tutorial.jumps = 0;
  if (st.id === 'flower') { tutorial.flowerIdx = tutNearestFlower(); tutorial.flowerStart = flowerCount; }
  if (st.id === 'chop') { tutorial.treeIdx = tutNearestTree(); }
  if (st.id === 'drift') tutorial.driftBoosted = false;
  renderTutorialHud();
}

function tutorialCompleteStep() {
  const st = TUT_STEPS[tutorial.step];
  if (!st || st.final) return;
  sfx('quest');
  vibrate('light');
  toast('✓ ' + st.title);
  tutorial.step++;
  tutorialEnterStep();
}

function tutorialSkip() {
  if (!tutorial.active) return;
  const st = TUT_STEPS[tutorial.step];
  if (!st) return;
  if (st.final) { completeTutorial(); return; }
  toast('已跳过：' + st.title);
  tutorial.step++;
  tutorialEnterStep();
}

function completeTutorial() {
  if (!tutorial.active) return;
  try { myStore.set('tutorialDone', true); } catch (err) { /* ignore */ }
  exitTutorial(false);
  toast('新手教程完成！点「开始游戏」开始你的浮空岛冒险吧');
}

function tutorialTick() {
  if (!tutorial.active) return;
  const g = tutorial.guide;
  const dx = player.x - g.x, dz = player.z - g.z;
  if (Math.hypot(dx, dz) > 0.08) g.yaw = Math.atan2(dx, -dz);
  if (pauseOpen || (menuEl && !menuEl.hidden)) {
    tutorial.lastYaw = player.yaw;
    tutorial.lastPitch = player.pitch;
    return;
  }
  const st = TUT_STEPS[tutorial.step];
  if (!st) return;
  let dy = player.yaw - tutorial.lastYaw;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  const dp = player.pitch - tutorial.lastPitch;
  tutorial.lastYaw = player.yaw;
  tutorial.lastPitch = player.pitch;
  if (st.id === 'look') tutorial.lookAcc += Math.abs(dy) + Math.abs(dp);
  if (st.check && st.check()) tutorialCompleteStep();
}

async function startTutorial() {
  if (tutorial.active) return;
  if (sitting) standUpFromStool(true);
  if (pcMc) return;
  try { if (pcPageOpen) closeComputerPage(); } catch (err) { /* ignore */ }
  try { if (phoneOpen) closePhonePage(); } catch (err) { /* ignore */ }
  try { if (journalOpen) closeJournal(); } catch (err) { /* ignore */ }
  if (pauseOpen) closePauseMenu(true);
  if (storyPanelOpen) closeStoryPanel();
  closeMenu();
  keys.clear();
  try { stopAttackHold(); } catch (err) { /* ignore */ }
  try { stopSwing(); } catch (err) { /* ignore */ }
  try { if (net.status !== 'off') netLeave(); } catch (err) { /* ignore */ }
  tutReturn = { slot: activeSlot, world: state.world, mode: state.mode, snapshot: collectSave() };
  tutorial.active = true;
  tutorial.step = 0;
  tutorial.guide = { x: TUT_GUIDE_X, z: TUT_GUIDE_Z, yaw: -1.93 };
  tutorial.flowerIdx = 2; tutorial.treeIdx = 0; tutorial.driftBoosted = false;
  tutorial.lookAcc = 0; tutorial.jumps = 0; tutorial.flowerStart = 0;
  setWorld('isle', true);
  applySave(makeTutorialSave());
  activeSlot = TUT_SLOT;
  setMode('first');
  hideHint();
  syncHudHidden();
  tutorialEnterStep();
  syncStoryUI();
  renderTutorialHud();
}

async function exitTutorial(showToast) {
  if (!tutorial.active) return;
  tutorial.active = false;
  if (tutHud) tutHud.hidden = true;
  if (tutMarker) tutMarker.hidden = true;
  if (tutNameTag) tutNameTag.hidden = true;
  document.body.classList.remove('tutorial-on');
  if (pauseOpen) closePauseMenu(true);
  try { closeBag(); } catch (err) { /* ignore */ }
  try { closeJournal(); } catch (err) { /* ignore */ }
  keys.clear();
  try { resetStick(); } catch (err) { /* ignore */ }
  renderTutorialHud();
  const ret = tutReturn;
  tutReturn = null;
  if (ret && ret.snapshot) {
    const rw = ret.world === 'mc' ? 'mc' : 'isle';
    if (state.world !== rw) setWorld(rw, true);
    applySave(ret.snapshot);
    activeSlot = ret.slot;
    if (ret.mode && ret.mode !== state.mode) setMode(ret.mode === 'first' ? 'first' : 'orbit', true);
  } else {
    applySave(freshSaveData('isle'));
    activeSlot = -1;
  }
  tutorial.step = 0;
  syncStoryUI();
  syncHudHidden();
  openMenu();
  if (showToast) toast('已退出新手教程，回到大厅');
}

/* ---------- 主线/教程的 DOM 事件 ---------- */
if (storyChip) storyChip.addEventListener('click', () => openStoryPanel());
if (storyCloseBtn) storyCloseBtn.addEventListener('click', () => closeStoryPanel());
if (storyPanel) storyPanel.addEventListener('click', (e) => {
  if (e.target && e.target.getAttribute && e.target.getAttribute('data-close') === 'story') closeStoryPanel();
});
if (storyEndStay) storyEndStay.addEventListener('click', () => { closeStoryEnding(false); });
if (storyEndMenu) storyEndMenu.addEventListener('click', () => { closeStoryEnding(true); });
if (tutSkipBtn) tutSkipBtn.addEventListener('click', () => tutorialSkip());
if (tutExitBtn) tutExitBtn.addEventListener('click', () => { exitTutorial(true); });
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return;
  if (storyPanelOpen) closeStoryPanel();
  else if (storyEndOpen) closeStoryEnding(false);
});

const store = (() => {
  try {
    return window.fishpocket && window.fishpocket.storage ? window.fishpocket.storage : null;
  } catch (err) {
    return null;
  }
})();

function saveProgress() {
  if (tutorial.active) return; // 教程是临时世界，不写全局进度
  if (!store) return;
  try {
    const result = store.set('island', {
      v: 1,
      time: progress.time,
      lampOn: progress.lampOn,
      fireOn: progress.fireOn,
      flowers: progress.flowers.slice(),
      done: { ...progress.done },
    });
    if (result && result.catch) result.catch(() => {});
  } catch (err) { /* 存储不可用时照常游玩 */ }
}

async function loadProgress() {
  if (!store) return;
  try {
    const data = await store.get('island');
    if (!data || typeof data !== 'object') return;
    if (Number.isInteger(data.time) && data.time >= 0 && data.time < PALETTES.length) progress.time = data.time;
    if (typeof data.lampOn === 'boolean') progress.lampOn = data.lampOn;
    if (typeof data.fireOn === 'boolean') progress.fireOn = data.fireOn;
    if (Array.isArray(data.flowers)) {
      for (let i = 0; i < flowerMeshes.length; i++) progress.flowers[i] = data.flowers[i] === true;
    }
    if (data.done && typeof data.done === 'object') {
      for (const a of ACHIEVEMENTS) progress.done[a.id] = data.done[a.id] === true;
    }
    progress.done.flower = progress.done.flower || progress.flowers.some(Boolean);
  } catch (err) { /* 读取失败就使用默认进度 */ }
}

const doorState = { open: 0, target: 0 };
let lampOn = true;
let fireOn = false;
let flowerCount = 0;
let sleepAnim = null;
let journalOpen = false;
// 主界面打开时：用俯瞰全景当背景（不改玩家当前视角模式）
let menuPano = false;
let menuPanoSaved = null;
let pauseOpen = false; // 游戏内菜单（暂停）
// 坐在凳子上 / 电脑里的我的世界
let sitting = false;
// 电瓶车：顶栏 🛵 直接骑（不用制作），速度 ×3；漂移蓄满松开可冲刺 ×3
let riding = false;
let pcMc = false;
let pcPageOpen = false;
let pcReturn = null;
let pcFsRequested = false;
let pcEntering = false;
let pcOrigin = 'pc';
let phoneOpen = false;

/* ---------- player + collision ---------- */

const PLAYER_R = 0.11;
const EYE = 0.5;
const RIDE_SPEED_MULT = 3;        // 电瓶车平时速度倍率（相对走路）
const DRIFT_CHARGE_TIME = 1.35;   // 漂移蓄满需要按住的时间（秒）
const DRIFT_SPEED_MULT = 1.05;    // 漂移滑行时的速度倍率（相对电瓶车平时速度）
const DRIFT_TURN_RATE = 2.4;      // 漂移/冲刺时左右打方向的速度（弧度/秒）：车头、镜头一起转
const DRIFT_BOOST_TIME = 2.0;     // 蓄满松开后的冲刺时间（秒）
const DRIFT_BOOST_MULT = 3;       // 冲刺速度 = 电瓶车平时速度 ×3
const SCOOTER_PART_BASE_MULT = 1.3; // v6.53：装上外部件后，电瓶车基础（平时）速度 +30%
const SCOOTER_PART_BOOST_MULT = 6;  // v6.53：装上外部件后，冲刺速度 = 升级后基础速度 ×6
const SCOOTER_DECK = 0.05;        // 骑电瓶车时视线比站姿抬高一点

/* ---------- 电瓶车漂移 / 蓄力条 / 冲刺 ---------- */
const driftBtn = document.getElementById('driftBtn');
const driftHud = document.getElementById('driftHud');
const driftFill = document.getElementById('driftFill');
const driftLabel = document.getElementById('driftLabel');
const driftPct = document.getElementById('driftPct');
const boostFx = document.getElementById('boostFx');
let driftBtnHeld = false;
let driftPointerId = null;
let driftBtnTxt = '';
let driftHudKey = '';
const drift = {
  active: false, charge: 0, full: false, boost: 0, boostVis: 0,
  dx: 0, dz: 0, hasDir: false, wasMoving: false, steer: 0, lean: 0,
};
const driftPuffs = [];
let driftPuffAcc = 0;

function driftHeld() { return driftBtnHeld || keys.has('ShiftLeft') || keys.has('ShiftRight'); }

function resetDrift() {
  const dirty = drift.active || drift.charge > 0 || drift.full || drift.boost > 0 || drift.hasDir
    || drift.boostVis > 0.001 || Math.abs(drift.lean) > 0.001 || drift.wasMoving || driftPuffs.length > 0;
  drift.active = false;
  drift.charge = 0;
  drift.full = false;
  drift.boost = 0;
  drift.boostVis = 0;
  drift.dx = 0; drift.dz = 0;
  drift.hasDir = false;
  drift.wasMoving = false;
  drift.steer = 0;
  drift.lean = 0;
  driftPuffs.length = 0;
  driftPuffAcc = 0;
  if (dirty) syncDriftUI();
}

function startDrift(ix, iz, useLast) {
  let x = ix, z = iz;
  if (useLast && drift.hasDir) { x = drift.dx; z = drift.dz; }
  const l = Math.hypot(x, z) || 1;
  drift.dx = x / l; drift.dz = z / l;
  drift.hasDir = true;
  drift.active = true;
  drift.charge = 0;
  drift.full = false;
  drift.steer = 0;
  sfx('driftStart');
  hideHint();
}

function endDrift() {
  if (!drift.active) return;
  drift.active = false;
  drift.steer = 0;
  const had = drift.full && riding && !player.swimming;
  const bx = drift.dx, bz = drift.dz;
  drift.charge = 0;
  drift.full = false;
  if (had) {
    // 蓄力条拉满后松开：沿着漂移方向冲刺，速度是电瓶车平时速度的 3 倍
    drift.boost = DRIFT_BOOST_TIME;
    drift.dx = bx; drift.dz = bz; drift.hasDir = true;
    sfx('boost');
    vibrate('light');
    toast('⚡ 蓄力满格 · 电瓶车冲刺！速度 ×' + (scooterUpgraded ? SCOOTER_PART_BOOST_MULT : DRIFT_BOOST_MULT));
    if (tutorial.active) tutorial.driftBoosted = true;
    else story.driftBoosted = true;
  }
}

function syncDriftUI() {
  const active = riding && drift.active;
  const boosting = riding && drift.boost > 0;
  if (driftBtn) {
    const hide = !riding;
    if (driftBtn.hidden !== hide) driftBtn.hidden = hide;
    let label = '漂移';
    if (boosting) label = '冲刺中';
    else if (active && drift.full) label = '松开冲刺';
    else if (active) label = '漂移中';
    if (label !== driftBtnTxt) { driftBtnTxt = label; driftBtn.textContent = label; }
    driftBtn.classList.toggle('on', active);
    driftBtn.classList.toggle('full', active && drift.full);
    driftBtn.classList.toggle('boost', boosting);
  }
  if (boostFx) {
    const on = boosting;
    if (boostFx.classList.contains('on') !== on) boostFx.classList.toggle('on', on);
  }
  let show = false, mode = '', pct = 0, text = '';
  if (boosting) {
    show = true; mode = 'boost';
    pct = Math.round((drift.boost / DRIFT_BOOST_TIME) * 100);
    text = '⚡ 冲刺加速 ×' + (scooterUpgraded ? SCOOTER_PART_BOOST_MULT : DRIFT_BOOST_MULT);
  } else if (active) {
    show = true;
    if (drift.full) { mode = 'full'; pct = 100; text = '蓄力已满 · 松开漂移冲刺'; }
    else { mode = 'charge'; pct = Math.round(drift.charge * 100); text = '漂移蓄力中'; }
  } else if (riding) {
    show = true; mode = 'idle'; pct = 0; text = '漂移蓄力 · 按住「漂移」';
  }
  // 蓄力进度改成漂移按钮外圈的细环（不再在屏幕正中显示大蓄力条）
  if (driftBtn) driftBtn.style.setProperty('--dp', (show ? pct : 0) + '%');
  if (!driftHud) return;
  if (driftHud.hidden === show) driftHud.hidden = !show;
  const key = mode + ':' + pct;
  if (show && key !== driftHudKey) {
    driftHudKey = key;
    driftHud.classList.toggle('full', mode === 'full');
    driftHud.classList.toggle('boost', mode === 'boost');
    if (driftFill) driftFill.style.width = pct + '%';
    if (driftLabel) driftLabel.textContent = text;
    if (driftPct) driftPct.textContent = pct + '%';
  } else if (!show) {
    driftHudKey = '';
  }
}

const SPAWN = { x: -0.95, z: 1.95, yaw: 0.795, pitch: 0.07 };
const player = {
  x: SPAWN.x, z: SPAWN.z,
  yaw: SPAWN.yaw, pitch: SPAWN.pitch,
  ground: 0, jumpY: 0, velY: 0, grounded: true,
  walkPhase: 0, moving: false,
  swimming: false, swimmingPrev: false,
};

// 草丛、树冠、花都可以直接穿过；只有树干、石头、篝火、木桶有碰撞
const COLLIDERS = [
  // 树干（细，树冠可以走过去）——由下面的 TREES 统一生成碰撞
  // 石头
  { x: -1.04, z: 2.7, r: 0.24 },
  { x: -2.93, z: -1.97, r: 0.22 },
  { x: 0.9, z: 3.19, r: 0.2 },
  { x: -0.2, z: -3.3, r: 0.24 },
  { x: 2.9, z: 2.2, r: 0.22 },
  { x: -3.3, z: -0.2, r: 0.26 },
  { x: 4.2, z: 3.6, r: 0.28 },
  { x: -5.4, z: 1.7, r: 0.28 },
  { x: 2.9, z: -5.0, r: 0.26 },
  { x: -3.4, z: 4.3, r: 0.28 },
  { x: -5.6, z: -0.4, r: 0.3 },
  // 篝火与木桶
  { x: FIRE.x, z: FIRE.z, r: 0.42 },
  { x: houseToWorld(0.8, 0.3).x, z: houseToWorld(0.8, 0.3).z, r: 0.26 },
];
// 树干碰撞（砍倒后暂时消失，重新长出来后恢复）和石头碰撞
for (const tr of TREES) COLLIDERS.push({ x: tr.x, z: tr.z, r: tr.cr, tree: tr.i });
COLLIDERS.push({ x: BEACON.x, z: BEACON.z, r: 0.32, beacon: true });
COLLIDERS.push({ x: WARP_STELE.x, z: WARP_STELE.z, r: 0.26, warpStele: true });
for (const q of OUTER_ROCKS) COLLIDERS.push({ x: q.x, z: q.z, r: q.cr });

const HOUSE_FLOOR_Y = HOUSE.baseY + HOUSE.floorLocal * HOUSE.S;

const state = { mode: 'orbit', world: 'isle', dim: 0 };

function groundAt(x, z) {
  if (state.world === 'mc') return MC.baseY;
  if (state.dim === 1) return ARENA_Y;
  if (state.dim === 2) return ARENA2_Y;
  const hl = houseLocal(x, z);
  if (Math.abs(hl.x) < 0.62 && hl.z > -0.48 && hl.z < 0.48) return HOUSE_FLOOR_Y;
  if (Math.abs(hl.x) < 0.29 && hl.z >= 0.48 && hl.z < 0.73) return HOUSE_FLOOR_Y;
  return isleSurfaceY(x, z); // 大岛地形 + 周围小岛岛面 + 小桥桥面
}

// 水深：池塘可游泳，溪流只是浅水可以淌过去
function waterDepthAt(x, z) {
  if (state.world === 'mc') return 0;
  if (state.dim === 1 || state.dim === 2) return 0;
  const g = groundAt(x, z);
  const px = (x - POND.x) / (POND.rx + 0.05);
  const pz = (z - POND.z) / (POND.rz + 0.05);
  if (px * px + pz * pz < 1) return Math.max(0, WL - g);
  const along = x * STREAM_DIR[0] + z * STREAM_DIR[2];
  const lateral = x * STREAM_SIDE[0] + z * STREAM_SIDE[2];
  if (along > 3.2 && along < ISLE_R - 0.25 && Math.abs(lateral) < 0.42) {
    return Math.max(0, terrainY(x, z) + 0.04 - g);
  }
  return 0;
}

// 室内家具碰撞（房屋局部坐标，AABB + 余量）
const FURNITURE = [
  { x0: -0.58, x1: -0.14, z0: -0.47, z1: -0.12 }, // 床
  { x0: 0.14, x1: 0.53, z0: -0.44, z1: -0.15 },   // 桌
  { x0: 0.26, x1: 0.42, z0: -0.01, z1: 0.15 },    // 凳
  { x0: 0.45, x1: 0.59, z0: 0.27, z1: 0.44 },     // 角落盆栽
  { x0: 0.45, x1: 0.59, z0: -0.09, z1: 0.19 },    // 5090 电竞机箱
  { x0: -0.6, x1: -0.43, z0: 0.27, z1: 0.44 },    // 门口鞋架
];

function blocked(x, z) {
  // 用“脚底实际高度”判定碰撞：跳起来后脚高于方块顶就能越过并站上去
  const feet = player.ground + player.jumpY;
  const h = BLOCK * 0.5 + PLAYER_R;
  if (state.world === 'isle' && state.dim === 1) {
    const dx = x - ARENA_C.x, dz = z - ARENA_C.z;
    if (Math.hypot(dx, dz) > ARENA_R - 0.4) return true;
    if (Math.hypot(x - ARENA_STELE.x, z - ARENA_STELE.z) < 0.24 + PLAYER_R * 0.6) return true;
    return false;
  }
  if (state.world === 'isle' && state.dim === 2) {
    const dx = x - ARENA2_C.x, dz = z - ARENA2_C.z;
    if (Math.hypot(dx, dz) > ARENA2_R - 0.4) return true;
    if (Math.hypot(x - ARENA2_PORTAL.x, z - ARENA2_PORTAL.z) < 0.34 + PLAYER_R * 0.6) return true;
    return false;
  }
  if (state.world === 'mc') {
    if (Math.abs(x) > MC.half || Math.abs(z) > MC.half) return true;
    // MC 世界：查方块网格（3×3 邻格）
    const ix0 = Math.round(x / BLOCK), iz0 = Math.round(z / BLOCK);
    const lo = Math.floor((feet + 0.06 - MC.baseY) / BLOCK) - 1;
    const hi = Math.ceil((feet + 0.48 - MC.baseY) / BLOCK) + 1;
    for (let ix = ix0 - 1; ix <= ix0 + 1; ix++) {
      for (let iz = iz0 - 1; iz <= iz0 + 1; iz++) {
        for (let iy = lo; iy <= hi; iy++) {
          const b = mcBlockAt(ix, iy, iz);
          if (!b || !b.alive || b.mat === 'swampwater') continue;
          if (Math.abs(x - b.x) < h && Math.abs(z - b.z) < h) {
            const top = blockTopY(b), bot = blockBotY(b);
            if (top > feet + 0.06 && bot < feet + 0.48) return true;
          }
        }
      }
    }
    // 岛上零散放的方块（火把/额外方块）
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!b.alive || b.mat === 'torch') continue;
      if (b.world && b.world !== state.world) continue;
      if (Math.abs(x - b.x) < h && Math.abs(z - b.z) < h) {
        const top = blockTopY(b), bot = blockBotY(b);
        if (top > feet + 0.06 && bot < feet + 0.48) return true;
      }
    }
    return false;
  }
  // ---- 浮空岛 ----
  const r = Math.hypot(x, z);
  const onMain = r <= ISLE_R - 0.35;
  if (!onMain && !smallIsleWalkAt(x, z) && !bridgeAt(x, z, true)) return true; // 大岛、小岛、桥面以外不能走
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (!b.alive || b.mat === 'torch') continue;
    if (b.world && b.world !== state.world) continue;
    if (Math.abs(x - b.x) < h && Math.abs(z - b.z) < h) {
      const top = blockTopY(b);
      const bot = blockBotY(b);
      if (top > feet + 0.06 && bot < feet + 0.48) return true;
    }
  }
  for (let i = 0; i < COLLIDERS.length; i++) {
    const c = COLLIDERS[i];
    if (c.tree !== undefined && !TREES[c.tree].alive) continue;
    if (c.beacon && tutorial.active) continue;
    if (c.warpStele && (tutorial.active || !story.beacon)) continue;
    if (Math.hypot(x - c.x, z - c.z) < c.r + PLAYER_R) return true;
  }
  // 小屋：外墙厚度带 + 门洞 + 室内家具
  const hl = houseLocal(x, z);
  const ax = Math.abs(hl.x);
  const az = Math.abs(hl.z);
  const WR = 0.07; // 墙/家具碰撞用的身体半径
  const WALL = 0.1;
  if (ax < 0.62 + WALL + WR && az < 0.48 + WALL + WR) {
    const inInterior = ax < 0.62 - WR && az < 0.48 - WR;
    if (inInterior) {
      for (let i = 0; i < FURNITURE.length; i++) {
        const f = FURNITURE[i];
        if (hl.x > f.x0 - WR && hl.x < f.x1 + WR && hl.z > f.z0 - WR && hl.z < f.z1 + WR) return true;
      }
      return false;
    }
    // 门洞通道：前墙 |x| < 0.25，留出身体余量；门关着时挡住
    if (ax < 0.25 - WR + 0.04 && hl.z > 0.48 - WALL - WR - 0.06 && doorState.open >= 0.35) return false;
    return true;
  }
  return false;
}
player.ground = groundAt(player.x, player.z);

/* ---------- state + camera + input ---------- */

const CAM_LOOK = [0, -1.35, 0];
let DEFAULT_CAM = { az: 0.04, el: 0.34, dist: 48 };
const cam = { az: DEFAULT_CAM.az, el: DEFAULT_CAM.el, dist: DEFAULT_CAM.dist };
const camTarget = { az: DEFAULT_CAM.az, el: DEFAULT_CAM.el, dist: DEFAULT_CAM.dist };

const pointers = new Map();
let pinchPrev = 0;
let lookId = null;
let ctrlMode = 'classic'; // 'classic' 标准按钮模式 | 'mc' MC 式：点按使用 / 长按挖掘 / 拖动转视角
let mcPress = null;
function setCtrlMode(m) {
  ctrlMode = m === 'mc' ? 'mc' : 'classic';
  document.body.classList.toggle('mc-ctrl', ctrlMode === 'mc');
  try { myStore.set('ctrlMode', ctrlMode); } catch (err) { /* ignore */ }
  renderCtrlModeBtn();
  toast(ctrlMode === 'mc' ? '已切换 MC 模式：点按使用 · 长按画面挖掘/攻击 · 拖动画面转视角' : '已切换标准模式');
}
function renderCtrlModeBtn() {
  const b = document.getElementById('ctrlModeBtn');
  if (b) b.textContent = ctrlMode === 'mc' ? '🎮 操作：MC 模式' : '🎮 操作：标准模式';
}
// MC 模式：轻点画面 = 使用/放置/挖一下
function mcTap() {
  if (state.mode !== 'first' || sleepAnim || journalOpen) return;
  if (curTool === 'build') { tryPlace(); return; }
  if (promptTarget) { promptTarget.act(); return; }
  if (targetedBlock && targetedBlock.alive && BLOCK_MATS[targetedBlock.mat].hp > 0) { mineSwing(); return; }
  if (pvpActive) { attackSwing(); }
}
function mcEndPress() {
  if (!mcPress) return;
  clearTimeout(mcPress.timer);
  if (mcPress.held) stopAttackHold();
  else if (!mcPress.moved) mcTap();
  mcPress = null;
}
let hintTimer = 0;

function hideHint() {
  clearTimeout(hintTimer);
  hint.classList.add('hide');
}
function showHint(text) {
  hint.textContent = text;
  hint.classList.remove('hide');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hint.classList.add('hide'), 6500);
}

let enteredFirst = false;
function setMode(m) {
  if (phoneOpen || pcPageOpen) { if (!(m === 'first' && state.mode === 'first')) return; }
  if (m !== 'first' && sitting) standUpFromStool(true);
  state.mode = m;
  const fp = m === 'first';
  if (fp && journalOpen) closeJournal();
  if (!fp && gyroOn) setGyro(false);
  if (!fp && riding) { riding = false; updateScooterBtn(); resetDrift(); }
  modeBtn.textContent = fp ? '俯瞰' : '上岛';
  modeBtn.classList.toggle('cta', !fp);
  modeBtn.setAttribute('aria-label', fp ? '切换到俯瞰视角' : '上岛漫游');
  fpUI.hidden = !fp;
  orbitUI.hidden = fp;
  crosshairEl.hidden = !fp;
  pointers.clear();
  pinchPrev = 0;
  lookId = null;
  resetStick();
  player.ground = groundAt(player.x, player.z);
  if (fp) {
    showHint('左侧摇杆移动 · 右侧滑动看四周');
    if (!enteredFirst) {
      enteredFirst = true;
      toast('上岛啦，去小屋里看看吧');
    }
  } else {
    showHint('单指拖动旋转 · 双指缩放 · 点「上岛」去走走');
  }
}
modeBtn.addEventListener('click', () => setMode(state.mode === 'first' ? 'orbit' : 'first'));

// ---------- 全屏放大 / 缩小 ----------
// 支持系统全屏的浏览器会真正占满整个屏幕；不支持的环境（如 iPhone 网页容器）则进入游戏内全屏模式：
// 隐藏顶栏等多余按钮、保留操作按钮，右上角出现「⤡ 缩小」按钮，点它即可恢复。
let immersive = false; // true = 全屏放大模式
const shrinkBtn = document.getElementById('shrinkBtn');
const menuFullscreenBtn = document.getElementById('menuFullscreenBtn');
const pauseFullscreenBtn = document.getElementById('pauseFullscreenBtn');
function syncFullscreenUI() {
  document.body.classList.toggle('fullscreen-mode', immersive);
  if (shrinkBtn) shrinkBtn.hidden = !immersive;
  if (exitBtn) exitBtn.hidden = true;
  const lb2 = document.getElementById('landBtn2');
  if (lb2) lb2.hidden = true;
  if (fsBtn) fsBtn.textContent = immersive ? '缩小' : '全屏';
  if (menuFullscreenBtn) menuFullscreenBtn.textContent = immersive ? '⤡ 缩小' : '⛶ 全屏';
  if (pauseFullscreenBtn) pauseFullscreenBtn.textContent = immersive ? '⤡ 退出全屏' : '⛶ 全屏放大';
}
function setImmersive(on) {
  on = !!on;
  if (immersive === on) return;
  if (on && journalOpen) closeJournal();
  immersive = on;
  syncFullscreenUI();
}
function enterFullscreen() {
  if (immersive) return;
  setImmersive(true);
  let tried = false;
  try {
    const root = document.documentElement;
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (req && !document.fullscreenElement) {
      tried = true;
      const r = req.call(root);
      if (r && r.catch) r.catch(() => { toast('已切换为游戏内全屏（系统不允许网页全屏）'); });
    }
  } catch (err) { /* 不支持系统全屏：用游戏内全屏模式 */ }
  if (pauseOpen) closePauseMenu(true);
  hideHint();
  if (!tried) toast('已进入全屏模式：隐藏多余按钮、保留操作按钮，右上角点「缩小」恢复');
}
function exitFullscreen() {
  setImmersive(false);
  try {
    const fe = document.fullscreenElement || document.webkitFullscreenElement;
    if (fe) {
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) { const r = ex.call(document); if (r && r.catch) r.catch(() => {}); }
    }
  } catch (err) { /* ignore */ }
}
function toggleFullscreen() {
  if (immersive) exitFullscreen(); else enterFullscreen();
}
if (fsBtn) fsBtn.addEventListener('click', toggleFullscreen);
if (shrinkBtn) shrinkBtn.addEventListener('click', (e) => { e.preventDefault(); exitFullscreen(); });
if (menuFullscreenBtn) menuFullscreenBtn.addEventListener('click', () => { sfx('click'); toggleFullscreen(); });
if (pauseFullscreenBtn) pauseFullscreenBtn.addEventListener('click', () => { sfx('click'); toggleFullscreen(); });
{
  const lb2 = document.getElementById('landBtn2');
  if (lb2) lb2.addEventListener('click', () => setLandscape(!landscapeOn));
}
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && immersive) setImmersive(false);
});
document.addEventListener('webkitfullscreenchange', () => {
  if (!document.fullscreenElement && !document.webkitFullscreenElement && immersive) setImmersive(false);
});
syncFullscreenUI();

// ---------- 陀螺仪视角（第一人称，横竖屏都可用） ----------
const gyroBtn = document.getElementById('gyroBtn');
let gyroOn = false;
let gyroBase = null;

function setGyro(on) {
  gyroOn = on;
  gyroBtn.classList.toggle('on', on);
  gyroBase = null;
  if (on) {
    hideHint();
    toast('陀螺仪已开启，转动手机看看四周');
  }
}
function requestGyro() {
  if (typeof DeviceOrientationEvent === 'undefined') {
    toast('这台设备不支持陀螺仪');
    return;
  }
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    DeviceOrientationEvent.requestPermission()
      .then((s) => {
        if (s === 'granted') setGyro(true);
        else toast('未授予陀螺仪权限');
      })
      .catch(() => toast('无法获取陀螺仪权限'));
  } else {
    setGyro(true);
  }
}
function toggleGyro() {
  if (gyroOn) {
    setGyro(false);
    return;
  }
  if (state.mode !== 'first') setMode('first');
  requestGyro();
}
gyroBtn.addEventListener('click', toggleGyro);
window.addEventListener('deviceorientation', (e) => {
  if (!gyroOn || state.mode !== 'first' || sleepAnim || journalOpen) return;
  const portrait = !landscapeOn && window.innerHeight > window.innerWidth;
  let yawRaw, pitchRaw;
  if (portrait) {
    yawRaw = e.gamma || 0;
    pitchRaw = e.beta || 0;
  } else {
    yawRaw = e.beta || 0;
    pitchRaw = e.gamma || 0;
  }
  if (gyroBase === null) {
    gyroBase = { yaw: yawRaw, pitch: pitchRaw, pyaw: player.yaw, ppitch: player.pitch };
    return;
  }
  player.yaw = gyroBase.pyaw + (yawRaw - gyroBase.yaw) * (Math.PI / 180) * 0.8 * settings.sens;
  player.pitch = Math.max(-1.35, Math.min(1.15, gyroBase.ppitch - (pitchRaw - gyroBase.pitch) * (Math.PI / 180) * 0.8 * settings.sens));
});

function pinchDistance() {
  const ps = Array.from(pointers.values());
  if (ps.length < 2) return 0;
  return Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (canvas.setPointerCapture) {
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }
  pointers.set(e.pointerId, fixPoint(e));
  hideHint();
  if (state.mode === 'first') {
    if (lookId === null) lookId = e.pointerId;
    if (ctrlMode === 'mc' && lookId === e.pointerId) {
      const pt = fixPoint(e);
      mcPress = { id: e.pointerId, x: pt.x, y: pt.y, moved: false, held: false, timer: 0 };
      mcPress.timer = setTimeout(() => {
        if (mcPress && mcPress.id === e.pointerId && !mcPress.moved) {
          mcPress.held = true;
          startAttackHold();
        }
      }, 300);
    }
    return;
  }
  if (pointers.size >= 2) pinchPrev = pinchDistance();
});

canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  e.preventDefault();
  const pt = fixPoint(e);
  const dx = pt.x - p.x;
  const dy = pt.y - p.y;
  p.x = pt.x;
  p.y = pt.y;
  if (state.mode === 'first') {
    if (e.pointerId !== lookId) return;
    if (mcPress && mcPress.id === e.pointerId && !mcPress.held) {
      if (Math.hypot(pt.x - mcPress.x, pt.y - mcPress.y) > 10) {
        mcPress.moved = true;
        clearTimeout(mcPress.timer);
      }
    }
    player.yaw += dx * 0.0042 * settings.sens;
    player.pitch = Math.max(-1.35, Math.min(1.15, player.pitch - dy * 0.0036 * settings.sens));
    return;
  }
  if (pointers.size === 1) {
    camTarget.az -= dx * 0.0062;
    camTarget.el = Math.max(-0.08, Math.min(1.18, camTarget.el + dy * 0.0052));
  } else if (pointers.size >= 2) {
    const d = pinchDistance();
    if (pinchPrev > 0 && d > 0) {
      camTarget.dist = Math.max(8, Math.min(132, camTarget.dist * (pinchPrev / d)));
    }
    pinchPrev = d;
  }
});

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (state.mode === 'first') {
    if (mcPress && mcPress.id === e.pointerId) mcEndPress();
    if (lookId === e.pointerId) {
      const next = pointers.keys().next();
      lookId = next.done ? null : next.value;
    }
    return;
  }
  pinchPrev = pointers.size >= 2 ? pinchDistance() : 0;
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', endPointer);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('wheel', (e) => {
  if (state.mode !== 'orbit') return;
  e.preventDefault();
  const dy = landscapeOn ? e.deltaX : e.deltaY;
  camTarget.dist = Math.max(8, Math.min(132, camTarget.dist * Math.exp(dy * 0.0012)));
  hideHint();
}, { passive: false });

let autoOrbit = true;
autoBtn.addEventListener('click', () => {
  autoOrbit = !autoOrbit;
  autoBtn.setAttribute('aria-pressed', String(autoOrbit));
});

let timeIndex = 1;
function syncUI() {
  autoBtn.setAttribute('aria-pressed', String(autoOrbit));
  for (const c of chips) c.classList.toggle('on', Number(c.dataset.time) === timeIndex);
}
function setTime(idx, persist = true) {
  timeIndex = idx;
  progress.time = idx;
  if (idx === 3) achieve('night');
  paletteTarget = PALETTES[idx];
  sfx('time');
  for (const c of chips) c.classList.toggle('on', Number(c.dataset.time) === idx);
  if (persist) saveProgress();
}
for (const c of chips) {
  c.addEventListener('click', () => {
    setTime(Number(c.dataset.time));
    hideHint();
  });
}

resetBtn.addEventListener('click', () => {
  camTarget.az = DEFAULT_CAM.az;
  camTarget.el = DEFAULT_CAM.el;
  camTarget.dist = DEFAULT_CAM.dist;
});

/* ---------- virtual joystick ---------- */

const stick = { id: null, x: 0, y: 0 };
function resetStick() {
  stick.id = null;
  stick.x = 0;
  stick.y = 0;
  stickKnob.style.transform = 'translate(0px, 0px)';
}
function updateStick(e) {
  // 用舞台内坐标计算，横屏旋转下也能正确跟随手指
  const pt = fixPoint(e);
  const cx = stickEl.offsetLeft + stickEl.offsetWidth / 2;
  const cy = stickEl.offsetTop + stickEl.offsetHeight / 2;
  let dx = pt.x - cx;
  let dy = pt.y - cy;
  const max = stickEl.offsetWidth * 0.28;
  const len = Math.hypot(dx, dy);
  if (len > max) {
    dx *= max / len;
    dy *= max / len;
  }
  stick.x = dx / max;
  stick.y = dy / max;
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
}
stickEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state.mode !== 'first') return;
  stick.id = e.pointerId;
  if (stickEl.setPointerCapture) {
    try { stickEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }
  updateStick(e);
  hideHint();
});
stickEl.addEventListener('pointermove', (e) => {
  if (stick.id !== e.pointerId) return;
  e.preventDefault();
  updateStick(e);
});
function endStick(e) {
  if (stick.id !== e.pointerId) return;
  resetStick();
}
stickEl.addEventListener('pointerup', endStick);
stickEl.addEventListener('pointercancel', endStick);
stickEl.addEventListener('lostpointercapture', endStick);

/* ---------- jump + keyboard ---------- */

function doJump() {
  if (pcPageOpen || phoneOpen) return;
  if (sitting) { standUpFromStool(); return; }
  if (state.mode !== 'first' || !player.grounded) return;
  player.velY = 2.35;
  player.grounded = false;
  if (tutorial.active) tutorial.jumps++;
  sfx('jump');
}
jumpBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  doJump();
  hideHint();
});

const keys = new Set();
window.addEventListener('keydown', (e) => {
  const tgt = e.target;
  if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA')) return;
  if (pcPageOpen || phoneOpen || pauseOpen || storyPanelOpen || storyEndOpen) return;
  if (e.code === 'Space' && state.mode === 'first') e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space') doJump();
  if (e.code === 'KeyV') setMode(state.mode === 'first' ? 'orbit' : 'first');
  if (e.code === 'Digit1') setTool('hand');
  if (e.code === 'Digit2') setTool('pick');
  if (e.code === 'Digit3') setTool('axe');
  if (e.code === 'KeyE' && state.mode === 'first') trigger();
  if (e.code === 'KeyR' && state.mode === 'first') attackHit();
  if (e.code === 'KeyF') toggleFullscreen();
  if (e.code === 'KeyL') setLandscape(!landscapeOn);
  if (e.code === 'KeyG') toggleGyro();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); driftBtnHeld = false; driftPointerId = null; if (driftBtn) driftBtn.classList.remove('holding'); });

/* ---------- 主动交互 ---------- */

const doorHingeW = houseToWorld(-0.25, 0.5);
const lampW = houseToWorld(0.0, 0.11);
const bedW = houseToWorld(-0.36, -0.29);

function vibrate(style = 'light') {
  try {
    const fp = window.fishpocket;
    if (fp && fp.vibrate && fp.vibrate.short) {
      const r = fp.vibrate.short(style);
      if (r && r.catch) r.catch(() => {});
    }
  } catch (err) { /* 没有触感反馈也没关系 */ }
}

function inHouse() {
  const hl = houseLocal(player.x, player.z);
  return Math.abs(hl.x) < 0.62 && hl.z > -0.48 && hl.z < 0.48;
}

function inDoorway() {
  const hl = houseLocal(player.x, player.z);
  return Math.abs(hl.x) < 0.34 && hl.z > 0.34 && hl.z < 0.82;
}

function toggleDoor() {
  const closing = doorState.target > 0.5;
  if (closing && inDoorway()) {
    toast('先挪一步，别被门夹到啦');
    return;
  }
  doorState.target = closing ? 0 : 1;
  if (!closing) achieve('door');
  sfx('door');
  vibrate();
  toast(closing ? '门轻轻合上了' : '门吱呀一声打开了');
}
function toggleLamp() {
  lampOn = !lampOn;
  progress.lampOn = lampOn;
  if (lampOn) achieve('lamp');
  sfx('lamp');
  vibrate();
  saveProgress();
  toast(lampOn ? '提灯亮了起来' : '提灯熄灭了');
}
function toggleFire() {
  fireOn = !fireOn;
  progress.fireOn = fireOn;
  sfx(fireOn ? 'fireOn' : 'fireOff');
  if (fireOn && !progress.done.fire) {
    progress.done.fire = true;
    syncJournalUI();
  }
  vibrate();
  saveProgress();
  toast(fireOn ? '篝火噼啪燃起来了' : '火苗被扑灭了');
}
function doSleep() {
  if (sleepAnim) return;
  sleepAnim = { t: 0, switched: false, pitch0: player.pitch, yaw0: player.yaw };
  sfx('sleep');
  toast('躺下休息……');
}
function pickFlower(i) {
  if (flowerMeshes[i].picked) return;
  flowerMeshes[i].picked = true;
  progress.flowers[i] = true;
  progress.done.flower = true;
  flowerCount++;
  sfx('pick');
  syncJournalUI();
  saveProgress();
  vibrate();
  if (flowerCount >= FLOWER_TOTAL) toast('集齐了全岛的野花 🌼 太厉害了！');
  else toast('采到一朵小花 🌼');
}

// 砍树：一棵树掉 5 个木料，10 分钟后重新长出来
function chopTree(i) {
  const tr = TREES[i];
  if (!tr || !tr.alive || state.world !== 'isle') return;
  tr.alive = false;
  tr.respawnAt = performance.now() + TREE_RESPAWN_MS;
  rebuildTreeMesh();
  swingAt = performance.now();
  const woodN = fireAxeCrafted ? 12 : starAxeCrafted ? 8 : 5;
  invAdd('wood', woodN);
  achieve('chop');
  spawnShards({ x: tr.x, y: tr.baseY + 0.35, z: tr.z, mat: 'wood' }, 12);
  sfx('break');
  vibrate();
  toast('砍倒一棵树，获得木料 ×' + woodN + ' 🪵（10 分钟后长回来）' + (fireAxeCrafted ? ' · 火云斧加成' : starAxeCrafted ? ' · 蚀星斧加成' : ''));
  if (net.status === 'on') netSend({ t: 'tree', i });
}
// 攻击/挖掘键：面前近距离的树也能砍（前方有丧尸或玩家时不抢攻击）
function treeInFront() {
  if (state.world !== 'isle') return -1;
  const fx = Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  for (const zb of zombies) {
    const dx = zb.x - player.x, dz = zb.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.7 && (dx * fx + dz * fz) / Math.max(0.001, d) > 0.5) return -1;
  }
  for (const pr of net.peers.values()) {
    if (pr.w && pr.w !== state.world) continue;
    const dx = pr.x - player.x, dz = pr.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.7 && (dx * fx + dz * fz) / Math.max(0.001, d) > 0.5) return -1;
  }
  if (boss.active && state.world === 'isle') {
    const dx = boss.x - player.x, dz = boss.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d < 2.4 && (dx * fx + dz * fz) / Math.max(0.001, d) > 0.35) return -1;
  }
  let best = -1, bestD = 1e9;
  for (const tr of TREES) {
    if (!tr.alive) continue;
    if (Math.abs(tr.baseY - player.ground) > 1.2) continue;
    const dx = tr.x - player.x, dz = tr.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d > 1.65 || d < 0.01) continue;
    if ((dx * fx + dz * fz) / d < 0.35) continue;
    if (d < bestD) { bestD = d; best = tr.i; }
  }
  return best;
}

/* ---------- 凳子、电脑与电脑里的「我的世界」 ---------- */
const STOOL_POS = houseToWorld(0.34, 0.08);
const STOOL_STAND = houseToWorld(0.34, 0.30);
const COMPUTER_POS = houseToWorld(0.41, -0.42);
const SIT_YAW = Math.atan2(COMPUTER_POS.x - STOOL_POS.x, -(COMPUTER_POS.z - STOOL_POS.z));
const SIT_PITCH = 0.16;

function sitOnStool(quiet) {
  if (state.world !== 'isle' || pcMc) return;
  closeComputerPage();
  if (riding) { riding = false; updateScooterBtn(); resetDrift(); }
  sitting = true;
  player.x = STOOL_POS.x;
  player.z = STOOL_POS.z;
  player.ground = HOUSE_FLOOR_Y;
  player.jumpY = 0;
  player.velY = 0;
  player.grounded = true;
  player.yaw = SIT_YAW;
  player.pitch = SIT_PITCH;
  player.moving = false;
  player.swimming = false;
  closeBag();
  if (!quiet) {
    sfx('land');
    toast('你坐在了凳子上 · 点「使用」打开电脑');
  }
}
function standUpFromStool(quiet) {
  if (!sitting) return;
  sitting = false;
  closeComputerPage();
  player.x = STOOL_STAND.x;
  player.z = STOOL_STAND.z;
  player.ground = HOUSE_FLOOR_Y;
  player.jumpY = 0;
  player.velY = 0;
  player.grounded = true;
  if (!quiet) { sfx('step'); toast('站了起来'); }
}
/* ---------- 电瓶车：顶栏 🛵，不用制作，骑上后速度 ×3；漂移蓄满松开冲刺；再点一下下车 ---------- */
function updateScooterBtn() {
  if (!scooterBtn) return;
  scooterBtn.classList.toggle('on', riding);
  scooterBtn.setAttribute('aria-pressed', String(riding));
  scooterBtn.setAttribute('aria-label', riding ? '下电瓶车' : '骑电瓶车');
  if (driftBtn) driftBtn.hidden = !riding;
  syncDriftUI();
}
function setRiding(on, quiet) {
  on = !!on;
  if (on) {
    if (pcMc || pcPageOpen || phoneOpen || sleepAnim || journalOpen) return;
    if (sitting) standUpFromStool(true);
    if (state.mode !== 'first') setMode('first');
    if (riding) return;
    riding = true;
    hideHint();
    if (!quiet) {
      achieve('scooter');
      sfx('scooterOn');
      vibrate('light');
      toast('🛵 骑上电瓶车 · 速度 ×' + (scooterUpgraded ? '3.9' : '3') + '（按住「漂移」蓄力，满格松开冲刺）');
    }
  } else {
    if (!riding) return;
    riding = false;
    if (!quiet) { sfx('scooterOff'); toast('下了电瓶车'); }
    resetDrift();
  }
  updateScooterBtn();
}
function toggleScooter() { setRiding(!riding); }
if (scooterBtn) scooterBtn.addEventListener('click', toggleScooter);
updateScooterBtn();

if (driftBtn) {
  const press = (e) => {
    e.preventDefault();
    if (driftPointerId !== null) return;
    driftPointerId = e.pointerId;
    driftBtnHeld = true;
    driftBtn.classList.add('holding');
    try { driftBtn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    hideHint();
  };
  const release = (e) => {
    if (e && e.pointerId !== undefined && driftPointerId !== null && e.pointerId !== driftPointerId) return;
    driftPointerId = null;
    driftBtnHeld = false;
    driftBtn.classList.remove('holding');
  };
  driftBtn.addEventListener('pointerdown', press);
  driftBtn.addEventListener('pointerup', release);
  driftBtn.addEventListener('pointercancel', release);
  driftBtn.addEventListener('lostpointercapture', release);
}

function openComputerPage() {
  if (!sitting || pcMc || state.world !== 'isle') return;
  keys.clear();
  closeBag();
  closeCraftPanel();
  closeForgePanel();
  pcPageOpen = true;
  const pg = document.getElementById('pcPage');
  if (pg) pg.hidden = false;
  pcAppState.app = null;
  pcAppState.peer = null;
  pcAppState.draft = '';
  renderPcHome();
  updateDeviceClocks();
  hideHint();
  sfx('click');
}
function closeComputerPage() {
  pcPageOpen = false;
  const pg = document.getElementById('pcPage');
  if (pg) pg.hidden = true;
  pcAppState.app = null;
  pcAppState.peer = null;
  pcAppState.draft = '';
  keys.clear();
}
async function enterComputerMc() {
  if (state.dim === 1 || state.dim === 2) { toast('BOSS 战中不能进入我的世界'); return; }
  if (pcMc || pcEntering || state.world === 'mc' || !sitting) return;
  pcEntering = true;
  closeComputerPage();
  closeBag();
  closeCraftPanel();
  closeForgePanel();
  pcOrigin = 'pc';
  pcReturn = { slot: activeSlot };
  if (activeSlot >= 0 || activeSlot === DEV_SLOT) {
    try { await saveToSlot(activeSlot, true); } catch (err) { /* ignore */ }
  }
  pcEntering = false;
  activeSlot = -1;
  sitting = false;
  if (riding) { riding = false; updateScooterBtn(); resetDrift(); }
  pcMc = true;
  document.body.classList.add('pc-mc');
  const eb = document.getElementById('pcExitBtn');
  if (eb) eb.hidden = false;
  setWorld('mc', true);
  if (state.mode !== 'first') setMode('first');
  pcFsRequested = false;
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      pcFsRequested = true;
      const r = document.documentElement.requestFullscreen();
      if (r && r.catch) r.catch(() => { pcFsRequested = false; });
    }
  } catch (err) { pcFsRequested = false; }
  sfx('click');
  achieve('computer');
  toast('进入我的世界 · 点顶部的「退出」回浮空岛');
}
async function enterPhoneMc() {
  if (pcMc || pcEntering || state.world === 'mc' || !phoneOpen) return;
  if (state.dim === 1 || state.dim === 2) { toast('BOSS 战中不能进入我的世界'); return; }
  pcEntering = true;
  closePhonePage();
  closeBag();
  closeCraftPanel();
  closeForgePanel();
  pcOrigin = 'phone';
  pcReturn = {
    slot: activeSlot,
    x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch,
    mode: state.mode,
  };
  if (activeSlot >= 0 || activeSlot === DEV_SLOT) {
    try { await saveToSlot(activeSlot, true); } catch (err) { /* ignore */ }
  }
  pcEntering = false;
  activeSlot = -1;
  sitting = false;
  if (riding) { riding = false; updateScooterBtn(); resetDrift(); }
  pcMc = true;
  document.body.classList.add('pc-mc');
  const eb = document.getElementById('pcExitBtn');
  if (eb) eb.hidden = false;
  setWorld('mc', true);
  if (state.mode !== 'first') setMode('first');
  pcFsRequested = false;
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      pcFsRequested = true;
      const r = document.documentElement.requestFullscreen();
      if (r && r.catch) r.catch(() => { pcFsRequested = false; });
    }
  } catch (err) { pcFsRequested = false; }
  sfx('click');
  toast('从手机进入我的世界 · 点顶部「退出」回浮空岛');
}
async function exitComputerMc() {
  if (!pcMc) return;
  pcMc = false;
  const origin = pcOrigin;
  pcOrigin = 'pc';
  document.body.classList.remove('pc-mc');
  const eb = document.getElementById('pcExitBtn');
  if (eb) eb.hidden = true;
  setWorld('isle', true);
  if (origin === 'phone') {
    if (pcReturn) {
      player.x = Number(pcReturn.x) || 0;
      player.z = Number(pcReturn.z) || 0;
      player.yaw = Number(pcReturn.yaw) || 0;
      player.pitch = Number(pcReturn.pitch) || 0;
      player.jumpY = 0;
      player.velY = 0;
      player.grounded = true;
      player.ground = groundAt(player.x, player.z);
    }
    if (pcReturn && pcReturn.mode === 'orbit') setMode('orbit');
    else if (state.mode !== 'first') setMode('first');
  } else {
    if (state.mode !== 'first') setMode('first');
    sitOnStool(true);
  }
  if (pcReturn && Number.isInteger(pcReturn.slot)) activeSlot = pcReturn.slot;
  pcReturn = null;
  if (pcFsRequested && document.fullscreenElement && document.exitFullscreen) {
    try { const r = document.exitFullscreen(); if (r && r.catch) r.catch(() => {}); } catch (err) { /* ignore */ }
  }
  pcFsRequested = false;
  sfx('click');
  toast(origin === 'phone' ? '退出我的世界，回到浮空岛' : '退出电脑，回到浮空岛的凳子上');
  if (activeSlot >= 0 || activeSlot === DEV_SLOT) {
    try { await saveToSlot(activeSlot, true); } catch (err) { /* ignore */ }
  }
}

const INTERACTABLES = [
  {
    x: doorHingeW.x, z: doorHingeW.z, r: 0.9,
    zone: () => {
      const hl = houseLocal(player.x, player.z);
      return hl.z > 0.33 && Math.abs(hl.x) < 0.55;
    },
    label: () => (doorState.target > 0.5 ? '关门' : '开门'),
    act: toggleDoor,
  },
  { x: lampW.x, z: lampW.z, r: 1.15, zone: inHouse, label: () => (lampOn ? '熄灭提灯' : '点亮提灯'), act: toggleLamp },
  { x: bedW.x, z: bedW.z, r: 1.15, zone: inHouse, label: () => '小睡片刻', act: doSleep },
  { x: STOOL_POS.x, z: STOOL_POS.z, r: 0.95, zone: () => inHouse() && !sitting && !pcMc, label: () => '坐下', act: sitOnStool },
  { x: FIRE.x, z: FIRE.z, r: 1.25, zone: () => !inHouse(), label: () => (fireOn ? '扑灭火堆' : '点燃篝火'), act: toggleFire },
];
flowerMeshes.forEach((f, i) => {
  INTERACTABLES.push({
    x: f.x, z: f.z, r: 0.85,
    zone: () => !inHouse(),
    label: () => '采下这朵花',
    act: () => pickFlower(i),
    active: () => !f.picked,
  });
});
// 旁边的树：靠近显示「砍树 +5🪵」（蚀星斧 +8🪵）
TREES.forEach((tr) => {
  INTERACTABLES.push({
    x: tr.x, z: tr.z, r: 1.1,
    zone: () => !inHouse(),
    active: () => tr.alive,
    label: () => '砍树 +' + (fireAxeCrafted ? 12 : starAxeCrafted ? 8 : 5) + '🪵',
    act: () => chopTree(tr.i),
  });
});

// 浮空灯台（祭坛）：集齐星核点亮浮空灯；击败 Boss 后可用 50 枚星光碎片复活它
INTERACTABLES.push({
  x: BEACON.x, z: BEACON.z, r: 1.45,
  zone: () => state.world === 'isle' && !pcMc && !tutorial.active,
  active: () => !storyEndOpen && (
    (story.ch === storyChapterIndex('beacon') && !story.beacon) ||
    (story.bossDefeated && story.ch >= storyChapterIndex('boss'))
  ),
  label: () => {
    if (story.bossDefeated) {
      return inv.shard >= SHARD_REVIVE_COST
        ? '✨ 复活' + BOSS_NAME + '（💫' + SHARD_REVIVE_COST + '）'
        : '💫 星光碎片不足（' + inv.shard + '/' + SHARD_REVIVE_COST + '）';
    }
    return '放上星核，点亮浮空灯';
  },
  act: () => {
    if (story.bossDefeated) { reviveBossAtAltar(); return; }
    lightBeacon();
  },
});
// 复活点旁的传送石碑（被 Boss 击倒后，从复活点点击传送回去）
INTERACTABLES.push({
  x: WARP_STELE.x, z: WARP_STELE.z, r: 1.5,
  zone: () => state.world === 'isle' && state.dim === 0 && !pcMc && !tutorial.active,
  active: () => story.beacon && !story.bossDefeated && boss.cutscene < 0 && boss.active && !storyEndOpen,
  label: () => '✨ 点击石碑传送回去',
  act: () => warpToArena(),
});
// 蚀星维度里的返回石碑
INTERACTABLES.push({
  x: ARENA_STELE.x, z: ARENA_STELE.z, r: 1.5,
  zone: () => state.world === 'isle' && state.dim === 1 && !pcMc && !tutorial.active,
  active: () => !storyEndOpen,
  label: () => '点击石碑返回浮空岛',
  act: () => leaveArenaToMain({ toast: '已回到浮空岛 · 点击复活点旁的石碑可以再传送回去', flash: true }),
});
// 火云维度里的返回传送门
INTERACTABLES.push({
  x: ARENA2_PORTAL.x, z: ARENA2_PORTAL.z, r: 1.7,
  zone: () => state.world === 'isle' && state.dim === 2 && !pcMc && !tutorial.active,
  active: () => true,
  label: () => '🔥 进入传送门回到浮空岛',
  act: () => leaveFireDim({ toast: fireLeaveToast(), flash: true }),
});

let promptTarget = null;
let promptKeepUntil = 0;
function setPrompt(it) {
  promptTarget = it;
  if (!it) {
    interactBtn.hidden = true;
    return;
  }
  interactBtn.hidden = false;
  interactBtn.textContent = it.label();
}
function updateAttackLabel() {
  const blk = targetedBlock && targetedBlock.alive && BLOCK_MATS[targetedBlock.mat] && BLOCK_MATS[targetedBlock.mat].hp > 0;
  attackLabel.textContent = blk ? '挖掘' : '攻击';
}
function updatePrompt() {
  if (state.mode !== 'first' || sleepAnim || journalOpen || pcPageOpen || phoneOpen || storyPanelOpen || storyEndOpen) {
    setPrompt(null);
    return;
  }
  updateAttackLabel();
  // 坐在凳子上：使用键变成「打开电脑」
  if (sitting && state.world === 'isle') {
    setPrompt({ label: () => '打开电脑', act: openComputerPage });
    return;
  }
  // 看着箱子 → 打开箱子（拿着方块/放置工具时也能打开；放置走单独的「放置」按钮）
  if (targetedBlock && targetedBlock.alive && targetedBlock.mat === 'chest') {
    setPrompt({ label: () => '打开箱子', act: () => openChest(targetedBlock) });
    return;
  }
  // 看着放置的工作台 → 使用工作台（打开完整合成）
  if (targetedBlock && targetedBlock.alive && targetedBlock.mat === 'workbench') {
    setPrompt({ label: () => '使用工作台', act: () => openCraftPanel() });
    return;
  }
  // 看着放置的传送门 → 进入第三维度（火云维度）；火云巨兽被击败后改为「放入火云火种复活」
  if (targetedBlock && targetedBlock.alive && targetedBlock.mat === 'portal' && state.world === 'isle' && state.dim === 0) {
    setPrompt({ label: () => firePortalLabel(), act: () => enterFireDim() });
    return;
  }
  // 看着放置的锻造台 → 打开锻造台
  if (targetedBlock && targetedBlock.alive && targetedBlock.mat === 'forge' && state.dim === 0) {
    setPrompt({ label: () => '使用锻造台', act: () => openForgePanel() });
    return;
  }
  // 站得近也能用：不要求瞄准得很准，靠近放下的传送门 / 锻造台就出现提示
  if (state.world === 'isle' && state.dim === 0) {
    if (nearestPlacedBlock('portal', 1.85)) {
      setPrompt({ label: () => firePortalLabel(), act: () => enterFireDim() });
      return;
    }
    if (nearestPlacedBlock('forge', 1.95)) {
      setPrompt({ label: () => '使用锻造台', act: () => openForgePanel() });
      return;
    }
  }
  // 我的世界世界没有门/花这些可交互物，使用按钮隐藏
  if (state.world === 'mc') {
    setPrompt(null);
    return;
  }
  let best = null;
  let bestScore = -Infinity;
  const fwdX = Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  for (const it of INTERACTABLES) {
    if (it.active && !it.active()) continue;
    if (it.zone && !it.zone()) continue;
    const dx = it.x - player.x;
    const dz = it.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d > it.r) continue;
    // 距离为主，朝向给一点加成，站得近又面向它时优先显示
    const facing = d > 1e-4 ? (dx * fwdX + dz * fwdZ) / d : 0;
    const score = (1 - d / it.r) + facing * 0.22;
    if (score > bestScore) {
      bestScore = score;
      best = it;
    }
  }
  if (best) {
    promptKeepUntil = performance.now() + 400;
    setPrompt(best);
  } else if (promptTarget && performance.now() < promptKeepUntil) {
    // 短暂保留，避免抖动
  } else {
    setPrompt(null);
  }
}
// 找附近放下的某种方块（靠近就能交互，不要求瞄准）
function nearestPlacedBlock(mat, maxR) {
  let best = null, bestScore = -Infinity;
  const fwdX = Math.sin(player.yaw), fwdZ = -Math.cos(player.yaw);
  for (const b of blocks) {
    if (!b.alive || b.mat !== mat) continue;
    if (b.world && b.world !== state.world) continue;
    const dx = b.x - player.x, dz = b.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d > maxR) continue;
    const facing = d > 1e-4 ? (dx * fwdX + dz * fwdZ) / d : 0;
    const score = (1 - d / maxR) + facing * 0.3;
    if (score > bestScore) { bestScore = score; best = b; }
  }
  return best;
}
function trigger() {
  if (pcPageOpen || phoneOpen) return;
  // 按使用前重新判断一次当前目标：走远/目标失效后不会再隔空触发旧交互
  promptKeepUntil = 0;
  updatePrompt();
  if (promptTarget) { promptTarget.act(); return; }
  if (curTool === 'build') tryPlace();
}
// ---- 我的世界式操作：左键攻击/挖掘（按住连续），右键使用/放置 ----
function attackHit() {
  if (state.mode !== 'first' || sleepAnim || journalOpen || sitting || pcPageOpen || phoneOpen) return;
  if (targetedBlock && targetedBlock.alive && BLOCK_MATS[targetedBlock.mat].hp > 0) {
    mineSwing();
    return;
  }
  const treeHit = treeInFront();
  if (treeHit >= 0) {
    chopTree(treeHit);
    return;
  }
  if (pvpActive) {
    attackSwing();
    return;
  }
  // 空挥也有挥砍动作
  swingAt = performance.now();
  sfx('swing');
}
let attackHoldTimer = 0;
function startAttackHold() {
  attackHit();
  clearInterval(attackHoldTimer);
  attackHoldTimer = setInterval(attackHit, 260);
  attackBtn.classList.add('holding');
}
function stopAttackHold() {
  clearInterval(attackHoldTimer);
  attackBtn.classList.remove('holding');
}
let attackLook = null;
attackBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  try { if (attackBtn.setPointerCapture) attackBtn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  const pt = fixPoint(e);
  attackLook = { id: e.pointerId, x: pt.x, y: pt.y };
  startAttackHold();
  hideHint();
});
// 按住攻击键的同时拖动手指可以转视角（边打边转方向）
attackBtn.addEventListener('pointermove', (e) => {
  if (!attackLook || e.pointerId !== attackLook.id || state.mode !== 'first') return;
  e.preventDefault();
  const pt = fixPoint(e);
  const dx = pt.x - attackLook.x;
  const dy = pt.y - attackLook.y;
  attackLook.x = pt.x;
  attackLook.y = pt.y;
  player.yaw += dx * 0.0042 * settings.sens;
  player.pitch = Math.max(-1.35, Math.min(1.15, player.pitch - dy * 0.0036 * settings.sens));
});
function endAttackHold(e) {
  if (attackLook && (!e || e.pointerId === attackLook.id)) attackLook = null;
  stopAttackHold();
}
attackBtn.addEventListener('pointerup', endAttackHold);
attackBtn.addEventListener('pointercancel', endAttackHold);
attackBtn.addEventListener('lostpointercapture', endAttackHold);

let miningHoldTimer = 0;
function startSwing() {
  trigger();
  clearInterval(miningHoldTimer);
  // 只有放置方块才支持按住连放
  miningHoldTimer = setInterval(() => {
    // v6.55：弹窗（工作台/锻造台/背包等）打开时不再连发触发，否则关闭面板会被残留的定时器再次打开
    if (document.body.classList.contains('hud-hidden')) return;
    if (curTool !== 'build' || interactBtn.hidden) return;
    // 只有「按住连续放方块」才连发：当前有可交互目标（门/篝火/提灯/工作台/传送门等）时只触发一次，避免被反复开关
    if (promptTarget) return;
    trigger();
  }, 320);
}
function stopSwing() {
  clearInterval(miningHoldTimer);
}
let useLook = null;
interactBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  try { if (interactBtn.setPointerCapture) interactBtn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  const pt = fixPoint(e);
  useLook = { id: e.pointerId, x: pt.x, y: pt.y };
  startSwing();
  hideHint();
});
// 按住使用键拖动也能转视角（边放方块边瞄准）
interactBtn.addEventListener('pointermove', (e) => {
  if (!useLook || e.pointerId !== useLook.id || state.mode !== 'first') return;
  e.preventDefault();
  const pt = fixPoint(e);
  const dx = pt.x - useLook.x;
  const dy = pt.y - useLook.y;
  useLook.x = pt.x;
  useLook.y = pt.y;
  player.yaw += dx * 0.0042 * settings.sens;
  player.pitch = Math.max(-1.35, Math.min(1.15, player.pitch - dy * 0.0036 * settings.sens));
});
function endUseHold(e) {
  if (useLook && (!e || e.pointerId === useLook.id)) useLook = null;
  stopSwing();
}
interactBtn.addEventListener('pointerup', endUseHold);
interactBtn.addEventListener('pointercancel', endUseHold);
interactBtn.addEventListener('lostpointercapture', endUseHold);

// ---- 「放置」按钮（和攻击按钮同样大小/样式，常驻）：按住连放，拖动转视角 ----
const placeBtn = document.getElementById('placeBtn');
const placeIcon = document.getElementById('placeIcon');
let placeHoldTimer = 0;
let placeLook = null;
// 按放置：如果当前拿的不是方块，自动选快捷栏里第一个可放置的方块
function placePressed() {
  if (state.mode !== 'first' || sleepAnim || journalOpen) return;
  if (curTool !== 'build') {
    const s = hotSlots.find((q) => q && ITEMS[q.id] && ITEMS[q.id].place);
    if (!s) { toast('快捷栏里没有可放置的方块'); return; }
    buildMat = ITEMS[s.id].place;
    setTool('build');
    hotBarUpdate();
    blockBarUpdate();
  }
  tryPlace();
}
if (placeBtn) {
  placeBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { if (placeBtn.setPointerCapture) placeBtn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    const pt = fixPoint(e);
    placeLook = { id: e.pointerId, x: pt.x, y: pt.y };
    placePressed();
    clearInterval(placeHoldTimer);
    placeHoldTimer = setInterval(() => { placePressed(); }, 340);
    placeBtn.classList.add('holding');
    hideHint();
  });
  placeBtn.addEventListener('pointermove', (e) => {
    if (!placeLook || e.pointerId !== placeLook.id || state.mode !== 'first') return;
    e.preventDefault();
    const pt = fixPoint(e);
    const dx = pt.x - placeLook.x;
    const dy = pt.y - placeLook.y;
    placeLook.x = pt.x;
    placeLook.y = pt.y;
    player.yaw += dx * 0.0042 * settings.sens;
    player.pitch = Math.max(-1.35, Math.min(1.15, player.pitch - dy * 0.0036 * settings.sens));
  });
  const endPlaceHold = (e) => {
    if (placeLook && (!e || e.pointerId === placeLook.id)) placeLook = null;
    clearInterval(placeHoldTimer);
    placeBtn.classList.remove('holding');
  };
  placeBtn.addEventListener('pointerup', endPlaceHold);
  placeBtn.addEventListener('pointercancel', endPlaceHold);
  placeBtn.addEventListener('lostpointercapture', endPlaceHold);
}

// 每 80ms 同步放置按钮上的图标（当前选中的方块）
setInterval(() => {
  if (!placeIcon) return;
  const ic = (curTool === 'build' && ITEMS[buildMat] && ITEMS[buildMat].icon) || '🧱';
  if (placeIcon.textContent !== ic) placeIcon.textContent = ic;
}, 80);

let toastTimer = 0;
function toast(text) {
  toastEl.textContent = text;
  toastEl.hidden = false;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
    setTimeout(() => { toastEl.hidden = true; }, 400);
  }, 1900);
}

/* ---------- 联机（公共 MQTT 中转，无需自建服务器） ---------- */
// 多通道同时连接：哪条通走哪条，消息全部广播到所有活通道，
// 这样手机版走 MQTT、网页版走 ntfy 也能在同一个房间里相遇。
const NET_BROKER_URLS = [
  { kind: 'mqtt', url: 'wss://broker.emqx.io:8084/mqtt' },
  { kind: 'mqtt', url: 'wss://test.mosquitto.org:8081' },
  { kind: 'mqtt', url: 'wss://mqtt.eclipseprojects.io/mqtt' },
  { kind: 'mqtt', url: 'wss://broker.hivemq.com:8884/mqtt' },
  { kind: 'ntfy', url: null },
  { kind: 'local', url: null }, // 同设备多标签页：BroadcastChannel 直连
];
const NET_PREFIX = 'dshisle-v1-';
const PEER_COLORS = ['#5b7bd5', '#3fae7a', '#e0a23f', '#b0589e', '#4db6c9'];
const PEER_NAMES = ['小狐狸', '小鹿', '灰兔', '松鼠', '猫头鹰', '刺猬', '白鹭', '青蛙'];

const net = {
  status: 'off',
  room: null,
  clientId: Math.random().toString(36).slice(2, 10),
  conns: [],
  seq: 0,
  sid: Math.random().toString(36).slice(2, 10), // 本次打开页面的会话号（重连/刷新后换新）
  sessionSeq: new Map(),
  attempt: 0,
  retryTimer: 0,
  lastPos: 0,
  lastPosSig: '',
  lastPosAt: 0,
  lastNtfyPos: 0,
  lastNtfyHello: 0,
  myName: PEER_NAMES[Math.floor(Math.random() * PEER_NAMES.length)] + (Math.floor(Math.random() * 90) + 10),
  myColor: Math.floor(Math.random() * PEER_COLORS.length),
  peers: new Map(),
};
let netPendingRoom = null;

const netBtn = document.getElementById('netBtn');
const netBtn2 = document.getElementById('netBtn2');
const netPanel = document.getElementById('netPanel');
const netStatusEl = document.getElementById('netStatus');
const netCreateBox = document.getElementById('netCreateBox');
const netRoomBox = document.getElementById('netRoomBox');
const netCodeLabel = document.getElementById('netCodeLabel');
const netLinkInput = document.getElementById('netLinkInput');
const netCodeInput = document.getElementById('netCodeInput');
const netPlayersEl = document.getElementById('netPlayers');
const netCloseBtn = document.getElementById('netCloseBtn');
const netEmotesBox = document.getElementById('netEmotes');
const peerTagsEl = document.getElementById('peerTags');
const peerTagMap = new Map();

function netTopic() {
  return NET_PREFIX + net.room;
}
function netInviteLink() {
  // 网页版用当前网址生成邀请链接；Mini App 里用 fishapp:// 链接
  if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) {
    const base = location.href.split('?')[0].split('#')[0];
    return base + '?room=' + net.room;
  }
  return 'fishapp://float-isle?room=' + net.room;
}
function netSend(obj, opts) {
  if (!net.room) return;
  const onlyMqtt = !!(opts && opts.onlyMqtt);
  const msg = Object.assign({ id: net.clientId, sid: net.sid, seq: ++net.seq }, obj);
  const payload = JSON.stringify(msg);
  for (const c of net.conns) {
    if (!c.alive) continue;
    if (onlyMqtt && c.kind === 'ntfy') continue;
    try { c.m.publish(netTopic(), payload); } catch (err) { /* ignore */ }
  }
}
function netSendHello() {
  netSend({ t: 'hello', name: net.myName, color: net.myColor, w: state.world });
}
function makeGhostMeshes(colorIdx) {
  const idx = ((colorIdx % PEER_COLORS.length) + PEER_COLORS.length) % PEER_COLORS.length;
  const c = PEER_COLORS[idx];
  const ex = makeExplorer(c, c);
  return { leg: uploadRaw(ex.leg), torso: uploadRaw(ex.torso), head: uploadRaw(ex.head), arm: uploadRaw(makeArmMesh(c, c)) };
}
function netSetStatus(s) {
  net.status = s;
  netStatusEl.textContent = { off: '未连接', connecting: '连接中…', on: '已连接 · 房间 ' + net.room }[s] || s;
}
function netRenderUI() {
  const on = net.status === 'on';
  netCreateBox.hidden = on;
  netRoomBox.hidden = !on;
  if (netEmotesBox) netEmotesBox.hidden = !on;
  if (on) {
    netCodeLabel.textContent = net.room;
    netLinkInput.value = netInviteLink();
    const rows = [net.myName + '（我）'];
    for (const pr of net.peers.values()) rows.push(pr.name);
    netPlayersEl.textContent = '在线：' + rows.join(' · ');
  }
}
let netLastReplyAt = 0;
let netReplyTimer = 0;
function netReplyHello() {
  const now = performance.now();
  const wait = Math.max(0, 300 - (now - netLastReplyAt));
  if (wait <= 0) {
    clearTimeout(netReplyTimer);
    netReplyTimer = 0;
    netLastReplyAt = now;
    netSendHello();
    return;
  }
  if (netReplyTimer) return;
  netReplyTimer = setTimeout(() => {
    netReplyTimer = 0;
    netLastReplyAt = performance.now();
    netSendHello();
  }, wait);
}
function netAddPeer(id, name, color) {
  if (id === net.clientId) return;
  const old = net.peers.get(id);
  if (old) {
    old.name = name || old.name;
    old.last = performance.now();
    return;
  }
  net.peers.set(id, {
    id,
    name: name || '朋友',
    color: color || 0,
    x: 0, z: 0, yaw: 0, jy: 0, mv: false, sw: false, sc: false,
    dx: 0, dz: 0, dyaw: 0,
    tool: 'hand', atkAt: 0, atkPrev: false, emote: null,
    mesh: makeGhostMeshes(color || 0),
    last: performance.now(),
  });
  sfx('join');
  toast((name || '朋友') + ' 来到了浮空岛');
  netRenderUI();
}
function netRemovePeer(id) {
  const pr = net.peers.get(id);
  if (!pr) return;
  net.peers.delete(id);
  net.sessionSeq.delete(id);
  sfx('leave');
  toast(pr.name + ' 离开了');
  netRenderUI();
}
function netHandleMessage(topic, payload) {
  if (topic !== netTopic()) return;
  let msg = null;
  try { msg = JSON.parse(payload); } catch (err) { return; }
  if (!msg || !msg.id) return;
  // 收到任何消息（包括自己消息的回显）都说明通道还活着
  netLastAliveAt = performance.now();
  if (msg.id === net.clientId) return;
  // 多条通道会重复收到同一条消息：按「玩家 + 本次会话」去重。
  // 同一玩家刷新页面/重连后 sid 变了，seq 会从 1 重新开始，不会被当成旧消息丢掉。
  const sid = msg.sid || 'legacy';
  const ss = net.sessionSeq.get(msg.id);
  const newSession = !ss || ss.sid !== sid;
  if (!newSession) {
    if (msg.seq && msg.seq <= ss.last) return;
    if (msg.seq) ss.last = msg.seq;
  } else {
    net.sessionSeq.set(msg.id, { sid, last: msg.seq || 1 });
  }
  const knownPeer = net.peers.get(msg.id);
  if (knownPeer) knownPeer.last = performance.now();
  if (msg.t === 'hello') {
    const isNew = !net.peers.has(msg.id);
    netAddPeer(msg.id, msg.name, msg.color);
    const hp = net.peers.get(msg.id);
    if (hp) {
      hp.w = msg.w || hp.w || 'isle';
      hp.last = performance.now();
      if (msg.name) hp.name = msg.name;
    }
    if (isNew || newSession) { netReplyHello(); netWorldSyncSoon(); }
  } else if (msg.t === 'pos') {
    const pr = net.peers.get(msg.id);
    if (!pr) { netReplyHello(); return; }
    pr.x = msg.x; pr.z = msg.z; pr.yaw = msg.yaw; pr.jy = msg.jy || 0;
    pr.mv = !!msg.mv; pr.sw = !!msg.sw; pr.sc = !!msg.sc;
    pr.w = msg.w || pr.w || 'isle';
    pr.tool = msg.tl || 'hand';
    if (msg.at && !pr.atkPrev) pr.atkAt = performance.now();
    pr.atkPrev = !!msg.at;
    pr.last = performance.now();
  } else if (msg.t === 'bye') {
    netRemovePeer(msg.id);
  } else if (msg.t === 'emote') {
    const pr = net.peers.get(msg.id);
    const em = EMOTES[msg.e];
    if (!pr || !em) return;
    pr.emote = { e: msg.e, until: performance.now() + 2600 };
    toast(pr.name + ' ' + em.text + ' ' + em.icon);
  } else if (msg.t === 'world') {
    // 晚进房间的玩家：把房主岛上已经放下的方块 / 砍倒的树同步过去
    if (msg.w && msg.w !== state.world) return;
    if (state.world !== 'isle') return;
    let added = 0;
    if (Array.isArray(msg.placed)) {
      for (const q of msg.placed) {
        if (!q || !BLOCK_MATS[q.mat] || !BLOCK_MATS[q.mat].place) continue;
        if (!Number.isFinite(q.x) || !Number.isFinite(q.y) || !Number.isFinite(q.z)) continue;
        if (Math.abs(q.x) > 60 || Math.abs(q.z) > 60 || Math.abs(q.y) > 30) continue;
        if (blockByKey(blockKey(q.x, q.y, q.z))) continue;
        pushBlock({ x: q.x, y: q.y, z: q.z, mat: q.mat, hp: BLOCK_MATS[q.mat].hp, dmg: 0, alive: true, respawnAt: 0, world: 'isle' }, true);
        added++;
      }
    }
    if (Array.isArray(msg.trees)) {
      let cut = false;
      for (const i of msg.trees) {
        const tr = TREES[i];
        if (tr && tr.alive) { tr.alive = false; tr.respawnAt = performance.now() + TREE_RESPAWN_MS; cut = true; }
      }
      if (cut) rebuildTreeMesh();
    }
    if (added > 0) toast('已同步好友岛上的 ' + added + ' 个方块');
  } else if (msg.t === 'im') {
    imHandleIncoming(msg);
  } else if (msg.t === 'tree') {
    const tr = TREES[msg.i];
    if (tr && tr.alive) {
      tr.alive = false;
      tr.respawnAt = performance.now() + TREE_RESPAWN_MS;
      rebuildTreeMesh();
      spawnShards({ x: tr.x, y: tr.baseY + 0.35, z: tr.z, mat: 'wood' }, 10);
    }
  } else if (msg.t === 'block') {
    const b = blockByKeyAny(msg.key);
    if (!b) return;
    if (msg.hp <= 0) {
      if (b.alive) spawnShards(b, 10);
      b.alive = false;
      b.respawnAt = (b.quarry && !b.mc && b.world !== 'mc') ? performance.now() + 30000 : 0;
    } else {
      b.hp = msg.hp;
      b.dmg = msg.dmg || 0;
      b.alive = true;
    }
    if (b.mc) mcDirty = true;
  } else if (msg.t === 'place') {
    if (!msg.mat || !BLOCK_MATS[msg.mat]) return;
    const mw = msg.w === 'mc' ? 'mc' : (msg.w === 'isle' ? 'isle' : state.world);
    if (mw !== state.world) return; // 对方在另一个世界摆的方块，不显示在当前世界
    if (state.world === 'mc' && msg.mat !== 'torch' && msg.mat !== 'chest' && msg.mat !== 'workbench' && Math.abs(msg.x) <= MC.half + BLOCK && Math.abs(msg.z) <= MC.half + BLOCK && msg.y > MC.baseY - BLOCK) {
      const q = mcBlockAt(Math.round(msg.x / BLOCK), Math.round((msg.y - MC.baseY) / BLOCK - 0.5), Math.round(msg.z / BLOCK));
      if (q && q.alive) return;
      const nb = mcPush(Math.round(msg.x / BLOCK), Math.round((msg.y - MC.baseY) / BLOCK - 0.5), Math.round(msg.z / BLOCK), msg.mat, false);
      if (nb) nb.placed = true;
      mcDirty = true;
      return;
    }
    if (blockByKey(blockKey(msg.x, msg.y, msg.z))) return;
    pushBlock({ x: msg.x, y: msg.y, z: msg.z, mat: msg.mat, hp: BLOCK_MATS[msg.mat].hp, dmg: 0, alive: true, respawnAt: 0, world: mw }, true);
  } else if (msg.t === 'hit') {
    if (msg.target === net.clientId) pvpTakeHit(msg.dmg, msg.from);
  } else if (msg.t === 'die') {
    toast((msg.name || '某人') + ' 被击倒了');
  }
}
function netKinds() {
  return [...new Set(net.conns.filter((c) => c.alive).map((c) => (c.kind === 'ntfy' ? 'ntfy' : (c.kind === 'local' ? '本机' : 'mqtt'))))];
}
// 快捷表情：发给房间里的朋友，头顶会冒出对应表情 + 提示
const EMOTES = {
  wave: { icon: '👋', text: '向你挥了挥手', self: '向朋友挥了挥手' },
  heart: { icon: '❤️', text: '向你比了个心', self: '向朋友比了个心' },
  laugh: { icon: '😄', text: '哈哈大笑', self: '哈哈大笑' },
  like: { icon: '👍', text: '给你点了个赞', self: '给朋友点了个赞' },
};
function netSendEmote(key) {
  const em = EMOTES[key];
  if (!em) return false;
  if (net.status !== 'on' || !net.room) { toast('先进房间再发哦'); return false; }
  netSend({ t: 'emote', e: key });
  toast('你' + em.self + ' ' + em.icon);
  achieve('emote');
  return true;
}
// 晚进房间的人：把本端岛上放下的方块 / 砍倒的树发过去（只走能发大消息的通道，怕超大就截断）
let netWorldTimer = 0;
let netWorldSentAt = 0;
function netWorldSnapshot() {
  const placed = [];
  for (const b of blocks) {
    if (!b.alive || b.mc || !b.dynamic) continue;
    if (b.world && b.world !== 'isle') continue;
    if (!BLOCK_MATS[b.mat] || !BLOCK_MATS[b.mat].place) continue;
    if (b.mat === 'chest') continue; // 箱子里的东西不跨端同步
    placed.push({ x: +b.x.toFixed(3), y: +b.y.toFixed(3), z: +b.z.toFixed(3), mat: b.mat });
    if (placed.length >= 160) break;
  }
  const trees = [];
  for (const tr of TREES) if (!tr.alive) trees.push(tr.i);
  return { w: 'isle', placed, trees };
}
function netSendWorld() {
  if (net.status !== 'on' || !net.room) return;
  const now = performance.now();
  if (now - netWorldSentAt < 800) return;
  netWorldSentAt = now;
  const snap = netWorldSnapshot();
  if (!snap.placed.length && !snap.trees.length) return;
  netSend(Object.assign({ t: 'world' }, snap), { onlyMqtt: true });
}
function netWorldSyncSoon() {
  if (netWorldTimer) return;
  netWorldTimer = setTimeout(() => {
    netWorldTimer = 0;
    netSendWorld();
  }, 420 + Math.random() * 380);
}
function netDisconnect(quiet) {
  netAnnounced = false;
  netWasDown = false;
  clearTimeout(net.retryTimer);
  net.retryTimer = 0;
  clearTimeout(netReplyTimer);
  netReplyTimer = 0;
  const conns = net.conns;
  net.conns = [];
  for (const c of conns) {
    c.retired = true;
    try { c.m.close(); } catch (err) { /* ignore */ }
  }
  net.room = null;
  net.peers.clear();
  net.sessionSeq.clear();
  net.attempt = 0;
  netSetStatus('off');
  netRenderUI();
  if (!quiet) toast('已离开房间');
}
let netAnnounced = false;
let netWasDown = false;
let netLastAliveAt = 0;
function netStartConnections() {
  const oldConns = net.conns;
  for (const c of oldConns) {
    c.retired = true;
    try { c.m.close(); } catch (err) { /* ignore */ }
  }
  const conns = [];
  net.conns = conns;
  clearTimeout(net.retryTimer);
  net.retryTimer = 0;

  for (const def of NET_BROKER_URLS) {
    const conn = { kind: def.kind, m: null, alive: false };
    const isCurrent = () => net.conns === conns && !conn.retired;
    const onOpen = () => {
      if (!isCurrent()) return;
      if (net.room === null) return;
      if (conn.m && conn.m.subscribe) conn.m.subscribe(netTopic());
      conn.alive = true;
      net.attempt = 0;
      netLastAliveAt = performance.now();
      if (!netAnnounced) {
        netAnnounced = true;
        netSetStatus('on');
        netRenderUI();
        toast('已进入房间 ' + net.room);
        netSendHello();
      } else if (netWasDown) {
        netWasDown = false;
        netSetStatus('on');
        toast('联机已恢复');
        netSendHello();
      } else {
        netSetStatus('on');
        netSendHello();
      }
    };
    const onMessage = (topic, payload) => { if (!isCurrent()) return; netHandleMessage(topic, payload); };
    const onClose = () => {
      if (!isCurrent()) return;
      conn.alive = false;
      if (net.room && netAnnounced && !conns.some((c) => c.alive)) {
        netWasDown = true;
        netStatusEl.textContent = '连接中断，正在重连…';
      }
    };
    const m = def.kind === 'ntfy'
      ? ntfyConnect(netTopic(), { onOpen, onMessage, onClose, onError: () => {} })
      : (def.kind === 'local'
        ? localConnect(netTopic(), { onOpen, onMessage, onClose, onError: () => {} })
        : mqttConnect(def.url, { onOpen, onMessage, onClose, onError: () => {} }));
    conn.m = m;
    conns.push(conn);
  }

  // 通道迟迟没连上：不放弃房间，稍后自动重建重试（间隔逐步拉长）
  const waitMs = Math.min(16000, 5000 + net.attempt * 2500);
  net.retryTimer = setTimeout(() => {
    if (!net.room || net.conns !== conns) return;
    if (conns.some((c) => c.alive && c.m && c.m.alive)) return;
    net.attempt++;
    netStatusEl.textContent = '联机连接重试中…（第 ' + net.attempt + ' 次）';
    netStartConnections();
  }, waitMs);
}

function netJoin(room) {
  if (!room) return;
  room = room.toUpperCase();
  if (net.room === room) {
    openNetPanel();
    return;
  }
  netDisconnect(true);
  net.room = room;
  net.attempt = 0;
  net.lastPos = 0;
  net.lastPosSig = '';
  net.lastPosAt = 0;
  net.lastNtfyPos = 0;
  net.lastNtfyHello = 0;
  netLastAliveAt = 0;
  netSetStatus('connecting');
  netRenderUI();
  netStartConnections();
}
function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
function openNetPanel() {
  netPanel.hidden = false;
  netRenderUI();
}
function closeNetPanel() {
  netPanel.hidden = true;
}
function netCopyLink() {
  const link = netLinkInput.value;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(link).then(
      () => toast('链接已复制，发给朋友吧'),
      () => toast('复制失败，请长按输入框手动复制')
    );
  } else {
    netLinkInput.select();
    toast('复制失败，请长按输入框手动复制');
  }
}
function netShareLink() {
  const link = netLinkInput.value;
  if (navigator.share) {
    navigator.share({ title: '浮空岛联机', text: '来我的浮空岛一起逛吧', url: link }).catch(() => {});
  } else {
    netCopyLink();
  }
}
function netLeave() {
  if (net.room) {
    try { netSend({ t: 'bye' }); } catch (err) { /* ignore */ }
  }
  netDisconnect(false);
}
netBtn.addEventListener('click', openNetPanel);
netBtn2.addEventListener('click', openNetPanel);
netCloseBtn && netCloseBtn.addEventListener('click', closeNetPanel);
document.getElementById('netCreateBtn').addEventListener('click', () => netJoin(randomRoomCode()));
document.getElementById('netJoinBtn').addEventListener('click', () => {
  const code = (netCodeInput.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (code.length >= 3) netJoin(code);
  else toast('请输入 3-5 位的房间号');
});
document.getElementById('netCopyBtn').addEventListener('click', netCopyLink);
document.getElementById('netShareBtn').addEventListener('click', netShareLink);
document.getElementById('netLeaveBtn').addEventListener('click', netLeave);

// 定时发送位置 / 心跳 / 清理离线玩家
setInterval(() => {
  if (net.status !== 'on' || !net.room) return;
  const now = performance.now();
  if (now - net.lastPos < 150) return;
  // 位置没变化就降频：每 2.2 秒补一发心跳即可，省流量省电
  const atkNow = swingAt && now - swingAt < 260 ? 1 : 0;
  const sig = player.x.toFixed(2) + ',' + player.z.toFixed(2) + ',' + player.yaw.toFixed(2) + ',' + player.jumpY.toFixed(2) + ',' + (player.moving ? 1 : 0) + (player.swimming ? 1 : 0) + (riding ? 1 : 0) + ',' + curTool + ',' + atkNow;
  if (sig === net.lastPosSig && now - net.lastPosAt < 2200) return;
  net.lastPosAt = now;
  net.lastPosSig = sig;
  net.lastPos = now;
  // MQTT 通道高频同步；ntfy 有限流，约每 2 秒补发一次
  const full = now - net.lastNtfyPos > 2000;
  if (full) net.lastNtfyPos = now;
  netSend({ t: 'pos', x: player.x, z: player.z, yaw: player.yaw, jy: player.jumpY, mv: player.moving, sw: player.swimming, sc: riding, w: state.world, tl: curTool, at: atkNow }, { onlyMqtt: !full });
}, 150);
setInterval(() => {
  if (net.status === 'on' && net.room) {
    const now = performance.now();
    if (now - net.lastNtfyHello > 8000) {
      net.lastNtfyHello = now;
      netSendHello();
    } else {
      netSend({ t: 'hello', name: net.myName, color: net.myColor, w: state.world }, { onlyMqtt: true });
    }
    const kinds = netKinds();
    netStatusEl.textContent = '已连接 · 房间 ' + net.room + ' · 在线 ' + (net.peers.size + 1) + ' 人' + (kinds.length ? ' · 通道 ' + kinds.join('+') : '');
    for (const pr of [...net.peers.values()]) {
      if (now - pr.last > 20000) netRemovePeer(pr.id);
    }
  }
}, 3000);
setInterval(() => {
  for (const c of net.conns) {
    if (c.alive && c.m.ping) {
      try { c.m.ping(); } catch (err) { /* ignore */ }
    }
  }
  // 看门狗：在房间里但长时间没有任何动静 → 重建全部连接（本机通道还活着时不折腾）
  const localAlive = net.conns.some((c) => c.alive && c.kind === 'local' && c.m && c.m.alive);
  if (net.status === 'on' && net.room && !localAlive && performance.now() - netLastAliveAt > 20000) {
    netWasDown = true;
    netStatusEl.textContent = '连接中断，正在重连…';
    toast('联机连接不稳定，正在重连…');
    netStartConnections();
  }
}, 8000);

// 页面回到前台时补一次心跳；通道全灭或太久没消息则重建
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !net.room) return;
  if (net.status === 'on' || net.status === 'connecting') {
    netSendHello();
    netLastAliveAt = performance.now();
    if (!net.conns.some((c) => c.alive && c.m && c.m.alive) || net.status === 'connecting') netStartConnections();
  }
});
window.addEventListener('beforeunload', () => {
  if (net.status === 'on') {
    try { netSend({ t: 'bye' }); } catch (err) { /* ignore */ }
  }
});
window.addEventListener('online', () => {
  if (!net.room) return;
  if (!net.conns.some((c) => c.alive && c.m && c.m.alive)) netStartConnections();
  netSendHello();
  toast('网络恢复了，正在重新连接联机…');
});
for (const btn of document.querySelectorAll('#netEmotes [data-emote]')) {
  btn.addEventListener('click', () => netSendEmote(btn.dataset.emote));
}

// 从链接参数自动加入房间：fishapp://float-isle?room=XXXXX
{
  let code = null;
  try { code = new URLSearchParams(location.search).get('room'); } catch (err) { /* ignore */ }
  if (!code) {
    try {
      const mm = /[?&#]room=([A-Za-z0-9]{3,8})/.exec(location.href || '');
      if (mm) code = mm[1];
    } catch (err) { /* ignore */ }
  }
  if (code) {
    netPendingRoom = code.toUpperCase().slice(0, 5);
    setTimeout(() => {
      const r = netPendingRoom;
      netPendingRoom = null;
      if (r) {
        openNetPanel();
        netJoin(r);
      }
    }, 800);
  }
}

/* ---------- 矿洞、工具与 PVP ---------- */

const BLOCK = 0.28;
const BLOCK_MATS = {
  stone: { color: '#8f887e', hp: 3, tool: 'pick', drop: 'stone', label: '石块', place: true },
  wood: { color: '#8a5f3d', hp: 3, tool: 'axe', drop: 'wood', label: '木料', place: true },
  ore: { color: '#c9a24b', hp: 5, tool: 'pick', drop: 'ore', label: '矿石', place: false },
  moss: { color: '#5f9c50', hp: 2, tool: null, drop: 'stone', label: '苔石', place: true },
  dirt: { color: '#7a5a3f', hp: 2, tool: null, drop: null, label: '泥土', place: false },
  leaf: { color: '#3f7a3a', hp: 1, tool: null, drop: null, label: '树叶', place: false },
  snow: { color: '#eef3f8', hp: 2, tool: null, drop: null, label: '雪块', place: false },
  swamp: { color: '#4c5a3c', hp: 2, tool: null, drop: null, label: '泥地', place: false },
  swampwater: { color: '#2f6f7a', hp: -1, tool: null, drop: null, label: '水', place: false },
  bedrock: { color: '#3a3a3e', hp: -1, tool: null, drop: null, label: '基岩', place: false },
  chest: { color: '#a87840', hp: 3, tool: 'axe', drop: 'chest', label: '箱子', place: true },
  plankfull: { color: '#a97c50', hp: 2, tool: 'axe', drop: 'wood', label: '完整木板', place: true },
  plankslab: { color: '#b98a5c', hp: 1, tool: 'axe', drop: 'wood', label: '台阶木板', place: true },
  torch: { color: '#ffb85e', hp: 1, tool: null, drop: 'torch', label: '火把', place: true },
  workbench: { color: '#a97c50', hp: 4, tool: 'axe', drop: 'workbench', label: '工作台', place: true },
  portal: { color: '#6a4c8c', hp: 5, tool: 'pick', drop: 'portal', label: '传送门', place: true },
  forge: { color: '#7b6154', hp: 4, tool: 'pick', drop: 'forge', label: '锻造台', place: true },
  pillar: { color: '#a89f92', hp: -1, tool: null, drop: null, label: '', place: false },
};
const QUARRY = { x: -4.2, z: -3.2 };
const ARENA = { x: 3.5, z: -2.8, r: 1.7 };
const blocks = [];
const inv = { stone: 0, wood: 0, ore: 0, torch: 0, plankfull: 0, plankslab: 0, apple: 0, mushroom: 0, rotten: 0, bread: 0, meat: 0, chest: 0, workbench: 0 };
const PLACE_ORDER = ['stone', 'wood', 'moss', 'plankfull', 'plankslab', 'torch'];
// 方块顶/底高度（台阶木板是半格高：顶在方块中心）
function blockTopY(b) { return b.mat === 'plankslab' ? b.y : b.y + BLOCK * 0.5; }
function blockBotY(b) { return b.y - BLOCK * 0.5; }

/* ---------- 物品栏（快捷栏 9 格 + 背包 32 格，每格 64 个） ---------- */
const ITEMS = {
  stone: { name: '石块', icon: '🪨', place: 'stone' },
  wood: { name: '木料', icon: '🪵' },
  ore: { name: '矿石', icon: '✨' },
  torch: { name: '火把', icon: '🔥', place: 'torch' },
  plankfull: { name: '完整木板', icon: '🟤', place: 'plankfull' },
  plankslab: { name: '台阶木板', icon: '🟫', place: 'plankslab' },
  apple: { name: '苹果', icon: '🍎', food: 20 },
  mushroom: { name: '蘑菇', icon: '🍄', food: 15 },
  rotten: { name: '腐肉', icon: '🥩', food: 8 },
  bread: { name: '面包', icon: '🍞', food: 35 },
  meat: { name: '烤肉', icon: '🍖', food: 45 },
  chest: { name: '箱子', icon: '📦', place: 'chest' },
  workbench: { name: '工作台', icon: '🛠', place: 'workbench' },
  shard: { name: '星光碎片', icon: '💫' },
  eclipse: { name: '蚀星', icon: '💠' },
  portal: { name: '传送门', icon: '🌀', place: 'portal' },
  forge: { name: '锻造台', icon: '⚒', place: 'forge' },
  firestone: { name: '火云山石', icon: '🌋' },
  scooterPart: { name: '电瓶车外部件', icon: '⚙️' },
  fireSeed: { name: '火云火种', icon: '🔥' },
};
// 盔甲：4 个部位 × 3 种品质（木甲 / 石甲 / 蚀星甲）
const ARMOR_SLOTS = [
  { id: 'helmet', name: '头盔', icon: '⛑️' },
  { id: 'chest', name: '胸甲', icon: '🎽' },
  { id: 'legs', name: '护腿', icon: '👖' },
  { id: 'boots', name: '靴子', icon: '🥾' },
];
const ARMOR_TIERS = [
  { key: 'wood', setName: '木甲', prefix: '木', quality: 'wood', qualityName: '普通',
    defense: { helmet: 4, chest: 8, legs: 6, boots: 4 },
    cost: { helmet: { wood: 4 }, chest: { wood: 6 }, legs: { wood: 5 }, boots: { wood: 3 } } },
  { key: 'stone', setName: '石甲', prefix: '石', quality: 'stone', qualityName: '精良',
    defense: { helmet: 7, chest: 12, legs: 10, boots: 6 },
    cost: { helmet: { wood: 3, stone: 4 }, chest: { wood: 4, stone: 6 }, legs: { wood: 3, stone: 5 }, boots: { wood: 2, stone: 3 } } },
  { key: 'star', setName: '蚀星甲', prefix: '蚀星', quality: 'star', qualityName: '传说',
    defense: { helmet: 12, chest: 20, legs: 16, boots: 12 },
    cost: { helmet: { wood: 4, eclipse: 6 }, chest: { wood: 6, eclipse: 8 }, legs: { wood: 5, eclipse: 7 }, boots: { wood: 3, eclipse: 5 } } },
];
for (const tier of ARMOR_TIERS) {
  for (const sl of ARMOR_SLOTS) {
    ITEMS['armor_' + tier.key + '_' + sl.id] = {
      name: tier.prefix + sl.name, icon: sl.icon, quality: tier.quality,
      armor: { slot: sl.id, defense: tier.defense[sl.id], setName: tier.setName, qualityName: tier.qualityName },
    };
  }
}
// v6.2 火云甲（神话品质）：不能在工作台直接做，只能在锻造台用「蚀星甲 + 火云山石」锻造
const ARMOR_FIRE_TIER = {
  key: 'fire', setName: '火云甲', prefix: '火云', quality: 'fire', qualityName: '神话',
  defense: { helmet: 15, chest: 24, legs: 19, boots: 14 },
};
for (const sl of ARMOR_SLOTS) {
  ITEMS['armor_fire_' + sl.id] = {
    name: '火云' + sl.name, icon: sl.icon, quality: 'fire',
    armor: { slot: sl.id, defense: ARMOR_FIRE_TIER.defense[sl.id], setName: '火云甲', qualityName: '神话' },
  };
}
const SHARD_REVIVE_COST = 50;
const ECLIPSE_BOSS_DROP = 50;
const SHARD_ZOMBIE_MIN = 1;
const SHARD_ZOMBIE_MAX = 30;
const STACK_MAX = 64;
const HOT_SIZE = 9;
const BAG_SIZE = 32;
const hotSlots = new Array(HOT_SIZE).fill(null);
const bagSlots = new Array(BAG_SIZE).fill(null);
const ITEM_IDS = Object.keys(ITEMS);
const ARMOR_ITEM_IDS = ITEM_IDS.filter((id) => ITEMS[id].armor);
for (const id of ITEM_IDS) if (!(id in inv)) inv[id] = 0;
let equip = { helmet: null, chest: null, legs: null, boots: null };

function invCount(id) {
  let n = 0;
  for (const s of hotSlots) if (s && s.id === id) n += s.n;
  for (const s of bagSlots) if (s && s.id === id) n += s.n;
  return n;
}
function invSync() {
  for (const k of Object.keys(inv)) inv[k] = invCount(k);
}
function invAdd(id, num) {
  if (!ITEMS[id] || num <= 0) return;
  let left = num;
  // 先叠加到未满的堆（快捷栏优先）
  for (const arr of [hotSlots, bagSlots]) {
    for (let i = 0; i < arr.length && left > 0; i++) {
      const s = arr[i];
      if (s && s.id === id && s.n < STACK_MAX) {
        const add = Math.min(STACK_MAX - s.n, left);
        s.n += add;
        left -= add;
      }
    }
  }
  // 再放空格：先快捷栏（从左往右），后背包
  for (const arr of [hotSlots, bagSlots]) {
    for (let i = 0; i < arr.length && left > 0; i++) {
      if (!arr[i]) {
        const add = Math.min(STACK_MAX, left);
        arr[i] = { id, n: add };
        left -= add;
      }
    }
  }
  invSync();
  invUIUpdate();
  if (left > 0) toast('背包满了！');
}
function invTake(id, num) {
  let left = num;
  // 优先从背包扣，再扣快捷栏
  for (const arr of [bagSlots, hotSlots]) {
    for (let i = arr.length - 1; i >= 0 && left > 0; i--) {
      const s = arr[i];
      if (s && s.id === id) {
        const sub = Math.min(s.n, left);
        s.n -= sub;
        left -= sub;
        if (s.n <= 0) arr[i] = null;
      }
    }
  }
  invSync();
  invUIUpdate();
  return num - left;
}
// 按当前总数重新堆叠到槽位（读档时用）
function slotsFromInv() {
  hotSlots.fill(null);
  bagSlots.fill(null);
  for (const id of ITEM_IDS) {
    let left = Math.max(0, inv[id] | 0);
    for (const arr of [hotSlots, bagSlots]) {
      for (let i = 0; i < arr.length && left > 0; i++) {
        if (!arr[i]) {
          const add = Math.min(STACK_MAX, left);
          arr[i] = { id, n: add };
          left -= add;
        }
      }
    }
  }
  invUIUpdate();
}
let forgeUIReady = false;
function invUIUpdate() {
  hotBarUpdate();
  resBadgeUpdate();
  blockBarUpdate();
  if (typeof bagPanel !== 'undefined' && bagPanel && !bagPanel.hidden) bagRender();
  if (forgeUIReady && forgePanel && !forgePanel.hidden) forgeRender();
}

const hotBarEl = document.getElementById('hotBar');
const bagPanel = document.getElementById('bagPanel');
const bagGrid = document.getElementById('bagGrid');
const bagHot = document.getElementById('bagHot');
const equipGrid = document.getElementById('equipGrid');
const armorSummary = document.getElementById('armorSummary');
const bagBtn = document.getElementById('bagBtn');
const bagCloseBtn = document.getElementById('bagCloseBtn');

function itemQualityClass(id) {
  const it = ITEMS[id];
  return it && it.quality ? ' q-' + it.quality : '';
}
function itemTitle(id) {
  const it = ITEMS[id];
  if (!it) return '';
  if (it.armor) return it.name + ' · ' + it.armor.qualityName + '品质 · 减伤 ' + it.armor.defense + '%';
  return it.name;
}
function itemBadge(id) {
  const it = ITEMS[id];
  if (!it || !it.armor) return '';
  const ch = it.quality === 'fire' ? '神' : it.quality === 'star' ? '传' : it.quality === 'stone' ? '精' : '普';
  return '<span class="item-q q-' + it.quality + '">' + ch + '</span>';
}
function armorDefenseTotal() {
  let n = 0;
  for (const sl of ARMOR_SLOTS) {
    const id = equip[sl.id];
    if (id && ITEMS[id] && ITEMS[id].armor) n += ITEMS[id].armor.defense;
  }
  return n;
}
function armorReduction() {
  return Math.max(0, Math.min(0.75, armorDefenseTotal() / 100));
}
function equipArmor(id) {
  const def = ITEMS[id];
  if (!def || !def.armor) return false;
  if (invCount(id) <= 0) return false;
  const slot = def.armor.slot;
  const prev = equip[slot];
  invTake(id, 1);
  equip[slot] = id;
  if (prev) invAdd(prev, 1);
  invSync();
  invUIUpdate();
  sfx('craft');
  toast((prev ? '已换上 ' : '装备了 ') + def.name + '（' + def.armor.qualityName + ' · 减伤 ' + def.armor.defense + '%）');
  achieve('armor');
  return true;
}
function unequipArmor(slot) {
  const id = equip[slot];
  if (!id || !ITEMS[id]) return false;
  let cap = 0;
  for (const arr of [hotSlots, bagSlots]) {
    for (const s of arr) cap += !s ? STACK_MAX : (s.id === id ? STACK_MAX - s.n : 0);
  }
  if (cap < 1) { toast('背包满了，放不下脱下的盔甲'); return false; }
  equip[slot] = null;
  invAdd(id, 1);
  invUIUpdate();
  toast('已脱下 ' + ITEMS[id].name);
  return true;
}
function equipRender() {
  if (!equipGrid) return;
  equipGrid.innerHTML = ARMOR_SLOTS.map((sl) => {
    const id = equip[sl.id];
    const def = id ? ITEMS[id] : null;
    const qc = def && def.quality ? ' q-' + def.quality : '';
    return '<button class="equip-slot' + (def ? ' has' + qc : '') + '" data-eq="' + sl.id + '" type="button" title="' + (def ? itemTitle(id) : sl.name + '（空）') + '">'
      + '<span class="equip-ico">' + (def ? def.icon : sl.icon) + '</span>'
      + '<span class="equip-name">' + (def ? def.name : sl.name) + '</span>'
      + (def ? '<span class="equip-def">-' + def.armor.defense + '%</span>' : '')
      + '</button>';
  }).join('');
  if (armorSummary) armorSummary.textContent = '总减伤 ' + armorDefenseTotal() + '%';
}
function hotBarUpdate() {
  if (!hotBarEl) return;
  let html = '';
  for (let i = 0; i < HOT_SIZE; i++) {
    const s = hotSlots[i];
    const sel = s && curTool === 'build' && ITEMS[s.id] && ITEMS[s.id].place === buildMat;
    html += '<button class="hot-slot' + (s ? itemQualityClass(s.id) : '') + (sel ? ' sel' : '') + '" data-hot="' + i + '" type="button" aria-label="快捷栏 ' + (i + 1) + '"' + (s ? ' title="' + itemTitle(s.id) + '"' : '') + '>'
      + (s ? ITEMS[s.id].icon + itemBadge(s.id) + '<span class="item-n">' + s.n + '</span>' : '')
      + '</button>';
  }
  hotBarEl.innerHTML = html;
}
function bagRender() {
  if (!bagGrid) return;
  equipRender();
  let g = '';
  for (let i = 0; i < BAG_SIZE; i++) {
    const s = bagSlots[i];
    g += '<button class="bag-cell' + (s ? ' has' + itemQualityClass(s.id) : '') + '" data-bag="' + i + '" type="button"' + (s ? ' title="' + itemTitle(s.id) + '"' : '') + '>'
      + (s ? ITEMS[s.id].icon + itemBadge(s.id) + '<span class="item-n">' + s.n + '</span>' : '')
      + '</button>';
  }
  bagGrid.innerHTML = g;
  let h = '';
  for (let i = 0; i < HOT_SIZE; i++) {
    const s = hotSlots[i];
    h += '<button class="bag-cell' + (s ? ' has' + itemQualityClass(s.id) : '') + '" data-hot2="' + i + '" type="button"' + (s ? ' title="' + itemTitle(s.id) + '"' : '') + '>'
      + (s ? ITEMS[s.id].icon + itemBadge(s.id) + '<span class="item-n">' + s.n + '</span>' : '')
      + '</button>';
  }
  bagHot.innerHTML = h;
  bagCraftRender();
}
function openBag() {
  if (journalOpen) return;
  bagRender();
  bagPanel.hidden = false;
  hideHint();
}
function closeBag() { cancelBagDrag(); bagPanel.hidden = true; }
function bagMoveToHot(i) {
  const s = bagSlots[i];
  if (!s) return;
  const j = hotSlots.findIndex((x) => !x);
  if (j < 0) { toast('快捷栏满了'); return; }
  hotSlots[j] = s;
  bagSlots[i] = null;
  invSync();
  invUIUpdate();
}
function hotMoveToBag(i) {
  const s = hotSlots[i];
  if (!s) return;
  const j = bagSlots.findIndex((x) => !x);
  if (j < 0) { toast('背包满了'); return; }
  bagSlots[j] = s;
  hotSlots[i] = null;
  invSync();
  invUIUpdate();
}
if (hotBarEl) {
  hotBarEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.hot-slot');
    if (!btn) return;
    const s = hotSlots[Number(btn.dataset.hot)];
    if (!s) return;
    const def = ITEMS[s.id];
    if (def.place) {
      buildMat = def.place;
      setTool('build');
      blockBarUpdate();
      hotBarUpdate();
      toast('已选择 ' + def.name);
    } else if (def.armor) {
      equipArmor(s.id);
    } else if (def.food) {
      const canHeal = pvp.hp < 100;
      if (satiety >= 99.5 && !canHeal) { toast('现在还饱着，吃不下'); return; }
      invTake(s.id, 1);
      const satBefore = satiety;
      satiety = Math.min(100, satiety + def.food);
      const gainS = Math.round(satiety - satBefore);
      const heal = Math.min(Math.round(100 - pvp.hp), def.food);
      if (heal > 0) pvp.hp = Math.min(100, pvp.hp + heal);
      statsUpdate();
      sfx('eat');
      achieve('food');
      if (heal > 0) { sfx('heal'); }
      let eatMsg = '吃下 ' + def.name + ' ' + def.icon;
      if (gainS > 0) eatMsg += ' · 饱食度 +' + gainS;
      if (heal > 0) eatMsg += ' · 生命 +' + heal;
      toast(eatMsg);
    } else {
      toast(def.name + ' ×' + s.n);
    }
  });
}
if (bagBtn) bagBtn.addEventListener('click', () => { if (bagPanel.hidden) openBag(); else closeBag(); });
if (bagCloseBtn) bagCloseBtn.addEventListener('click', closeBag);
if (bagGrid) bagGrid.addEventListener('click', (e) => {
  const b = e.target.closest('.bag-cell');
  if (!b) return;
  const i = Number(b.dataset.bag);
  const s = bagSlots[i];
  if (s && ITEMS[s.id] && ITEMS[s.id].armor) { equipArmor(s.id); return; }
  bagMoveToHot(i);
});
if (bagHot) bagHot.addEventListener('click', (e) => {
  const b = e.target.closest('.bag-cell');
  if (!b) return;
  const i = Number(b.dataset.hot2);
  const s = hotSlots[i];
  if (s && ITEMS[s.id] && ITEMS[s.id].armor) { equipArmor(s.id); return; }
  hotMoveToBag(i);
});
if (equipGrid) equipGrid.addEventListener('click', (e) => {
  const b = e.target.closest('.equip-slot');
  if (b) unequipArmor(b.dataset.eq);
});

/* ---------- 背包：长按拖动物品（拖到垃圾桶删除 / 拖到别的格子换位置） ---------- */
const bagTrashEl = document.getElementById('bagTrash');
const BAG_LONG_PRESS = 380;
let bagPress = null; // 按下了但还没到长按时长
let bagDrag = null;  // 已经拿起来拖动
let bagSuppressClickUntil = 0;
function bagSlotArr(from) { return from === 'hot' ? hotSlots : bagSlots; }
function bagCellAt(target) {
  if (!target || !target.closest) return null;
  const b = target.closest('.bag-cell');
  if (!b) return null;
  if (bagGrid && bagGrid.contains(b) && b.dataset.bag !== undefined) return { from: 'bag', i: Number(b.dataset.bag), cell: b };
  if (bagHot && bagHot.contains(b) && b.dataset.hot2 !== undefined) return { from: 'hot', i: Number(b.dataset.hot2), cell: b };
  return null;
}
function bagCancelPress() {
  if (bagPress) {
    clearTimeout(bagPress.timer);
    bagPress = null;
  }
}
function bagTrashUnder(e) {
  if (!bagTrashEl) return false;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  return !!(el && (el === bagTrashEl || bagTrashEl.contains(el)));
}
function bagDragActivate() {
  if (!bagPress) return;
  const p = bagPress;
  bagPress = null;
  if (!bagPanel || bagPanel.hidden) return;
  const s = bagSlotArr(p.from)[p.i];
  if (!s) return;
  const ghost = document.createElement('div');
  ghost.className = 'drag-ghost';
  ghost.innerHTML = ITEMS[s.id].icon + '<span class="ghost-n">' + s.n + '</span>';
  const appEl = document.getElementById('app');
  if (appEl) appEl.appendChild(ghost);
  bagDrag = { from: p.from, i: p.i, id: s.id, pointerId: p.pointerId, cell: p.cell, ghost };
  ghost.style.left = p.x + 'px';
  ghost.style.top = p.y + 'px';
  if (p.cell) p.cell.classList.add('dragging');
  if (bagTrashEl) bagTrashEl.classList.add('armed');
  bagSuppressClickUntil = performance.now() + 900;
  vibrate();
  sfx('click');
}
function bagDragEnd(e, cancelled) {
  if (!bagDrag) return;
  if (e && e.pointerId !== undefined && e.pointerId !== bagDrag.pointerId) return;
  const d = bagDrag;
  bagDrag = null;
  if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
  if (d.cell) d.cell.classList.remove('dragging');
  if (bagTrashEl) { bagTrashEl.classList.remove('armed'); bagTrashEl.classList.remove('over'); }
  bagSuppressClickUntil = performance.now() + 500;
  if (cancelled || !e) return;
  if (bagTrashUnder(e)) {
    const arr = bagSlotArr(d.from);
    const s = arr[d.i];
    if (!s) return;
    arr[d.i] = null;
    invSync();
    invUIUpdate();
    sfx('break');
    toast('已删除 ' + ITEMS[s.id].name + ' ×' + s.n);
    return;
  }
  const over = bagCellAt(document.elementFromPoint(e.clientX, e.clientY));
  if (over && !(over.from === d.from && over.i === d.i)) {
    const A = bagSlotArr(d.from);
    const B = bagSlotArr(over.from);
    const tmp = A[d.i];
    A[d.i] = B[over.i];
    B[over.i] = tmp;
    invSync();
    invUIUpdate();
  }
}
function cancelBagDrag() {
  bagCancelPress();
  if (bagDrag) bagDragEnd(null, true);
}
if (bagPanel) {
  bagPanel.addEventListener('contextmenu', (e) => e.preventDefault());
  bagPanel.addEventListener('pointerdown', (e) => {
    if (bagDrag || bagPress) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const info = bagCellAt(e.target);
    if (!info) return;
    if (!bagSlotArr(info.from)[info.i]) return;
    const pt = fixPoint(e);
    bagSuppressClickUntil = 0;
    const press = { ...info, pointerId: e.pointerId, sx: e.clientX, sy: e.clientY, x: pt.x, y: pt.y, timer: 0 };
    press.timer = setTimeout(() => {
      if (bagPress === press) bagDragActivate();
    }, BAG_LONG_PRESS);
    bagPress = press;
  });
  // 长按/拖动结束后吞掉随之而来的那一次 click，避免误触「点一下移动」
  bagPanel.addEventListener('click', (e) => {
    if (performance.now() < bagSuppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
}
window.addEventListener('pointermove', (e) => {
  if (bagPress && e.pointerId === bagPress.pointerId) {
    if (Math.hypot(e.clientX - bagPress.sx, e.clientY - bagPress.sy) > 9) bagCancelPress();
    return;
  }
  if (!bagDrag || e.pointerId !== bagDrag.pointerId) return;
  if (e.cancelable) e.preventDefault();
  const pt = fixPoint(e);
  bagDrag.ghost.style.left = pt.x + 'px';
  bagDrag.ghost.style.top = pt.y + 'px';
  if (bagTrashEl) bagTrashEl.classList.toggle('over', bagTrashUnder(e));
});
window.addEventListener('pointerup', (e) => {
  if (bagPress && e.pointerId === bagPress.pointerId) bagCancelPress();
  if (bagDrag && e.pointerId === bagDrag.pointerId) bagDragEnd(e, false);
});
window.addEventListener('pointercancel', (e) => {
  if (bagPress && e.pointerId === bagPress.pointerId) bagCancelPress();
  if (bagDrag && e.pointerId === bagDrag.pointerId) bagDragEnd(e, true);
});

/* ---------- 箱子（64 格储物） ---------- */
let openChestBlock = null;
const chestPanel = document.getElementById('chestPanel');
const chestGrid = document.getElementById('chestGrid');
const chestInvGrid = document.getElementById('chestInvGrid');
const chestHotGrid = document.getElementById('chestHotGrid');
const chestCloseBtn = document.getElementById('chestCloseBtn');
function chestSlotHTML(s, attr, i) {
  return '<button class="bag-cell' + (s ? ' has' + itemQualityClass(s.id) : '') + '" ' + attr + '="' + i + '" type="button"' + (s ? ' title="' + itemTitle(s.id) + '"' : '') + '>'
    + (s ? ITEMS[s.id].icon + itemBadge(s.id) + '<span class="item-n">' + (s.inf ? '∞' : s.n) + '</span>' : '') + '</button>';
}
function chestRender() {
  if (!openChestBlock || !chestPanel || chestPanel.hidden) return;
  const cs = openChestBlock.chest || (openChestBlock.chest = new Array(64).fill(null));
  let g = '';
  for (let i = 0; i < 64; i++) g += chestSlotHTML(cs[i], 'data-cslot', i);
  chestGrid.innerHTML = g;
  let b = '';
  for (let i = 0; i < BAG_SIZE; i++) b += chestSlotHTML(bagSlots[i], 'data-cbag', i);
  chestInvGrid.innerHTML = b;
  let h = '';
  for (let i = 0; i < HOT_SIZE; i++) h += chestSlotHTML(hotSlots[i], 'data-chot', i);
  chestHotGrid.innerHTML = h;
}
function openChest(block) {
  if (!block) return;
  if (!Array.isArray(block.chest)) block.chest = new Array(64).fill(null);
  openChestBlock = block;
  chestPanel.hidden = false;
  chestRender();
  hideHint();
}
function closeChest() {
  chestPanel.hidden = true;
  openChestBlock = null;
}
function chestTake(i) {
  if (!openChestBlock) return;
  const cs = openChestBlock.chest || [];
  const s = cs[i];
  if (!s) return;
  if (s.inf) {
    // 无限食物：拿一个不减少
    invAdd(s.id, 1);
    chestRender();
    return;
  }
  const before = invCount(s.id);
  invAdd(s.id, s.n);
  const added = invCount(s.id) - before;
  if (added <= 0) { toast('背包满了'); return; }
  if (added >= s.n) cs[i] = null;
  else s.n -= added;
  invSync();
  invUIUpdate();
  chestRender();
}
function chestPutFrom(arr, i) {
  if (!openChestBlock) return;
  if (openChestBlock.infChest) { toast('这是无限食物箱，不用往里放'); return; }
  const s = arr[i];
  if (!s) return;
  const cs = openChestBlock.chest || (openChestBlock.chest = new Array(64).fill(null));
  let left = s.n;
  for (let k = 0; k < 64 && left > 0; k++) {
    if (cs[k] && cs[k].id === s.id && cs[k].n < 64) {
      const add = Math.min(64 - cs[k].n, left);
      cs[k].n += add;
      left -= add;
    }
  }
  for (let k = 0; k < 64 && left > 0; k++) {
    if (!cs[k]) {
      const add = Math.min(64, left);
      cs[k] = { id: s.id, n: add };
      left -= add;
    }
  }
  const moved = s.n - left;
  if (moved <= 0) { toast('箱子满了'); return; }
  if (left <= 0) arr[i] = null;
  else s.n = left;
  invSync();
  invUIUpdate();
  chestRender();
}
if (chestGrid) chestGrid.addEventListener('click', (e) => { const b = e.target.closest('.bag-cell'); if (b) chestTake(Number(b.dataset.cslot)); });
if (chestInvGrid) chestInvGrid.addEventListener('click', (e) => { const b = e.target.closest('.bag-cell'); if (b) chestPutFrom(bagSlots, Number(b.dataset.cbag)); });
if (chestHotGrid) chestHotGrid.addEventListener('click', (e) => { const b = e.target.closest('.bag-cell'); if (b) chestPutFrom(hotSlots, Number(b.dataset.chot)); });
if (chestCloseBtn) chestCloseBtn.addEventListener('click', closeChest);
const shards = [];
const TOOL_NAMES = { hand: '空手', pick: '镐子', axe: '斧头', sword: '木剑', build: '方块' };
const TOOL_DMG = {
  hand: { stone: 0.34, ore: 0.2, wood: 0.34, moss: 0.5, dirt: 0.7, leaf: 0.9, snow: 0.7, swamp: 0.6, portal: 0.5, forge: 0.6 },
  pick: { stone: 1, ore: 1, wood: 0.4, moss: 1, dirt: 1, leaf: 1, snow: 1, swamp: 1, portal: 1, forge: 1 },
  axe: { stone: 0.4, ore: 0.25, wood: 1, moss: 0.8, dirt: 1, leaf: 1.3, snow: 0.8, swamp: 1.2, portal: 0.5, forge: 0.8 },
  sword: { stone: 0.2, ore: 0.15, wood: 0.4, moss: 0.3, dirt: 0.5, leaf: 0.6, snow: 0.6, swamp: 0.5, portal: 0.2, forge: 0.2 },
  spear: { stone: 0.2, ore: 0.15, wood: 0.35, moss: 0.3, dirt: 0.5, leaf: 0.6, snow: 0.6, swamp: 0.5, portal: 0.2, forge: 0.2 },
};
let curTool = 'hand';
let devMode = false;
let creative = false;
const DEV_PASSWORD = '134xie';
// 开发者存档：独立于正式存档（验证密码后新建，关闭开发者模式时删除，存档键 devsave）
const DEV_SAVE_KEY = 'devsave';
const DEV_SLOT = -2; // activeSlot 为 -2 表示当前正在开发者存档里
let devReturn = null; // 进入开发者模式前的正式现场，关闭时原样恢复
// 攻击冷却：0 → 1 回满（约 1 秒）；回满时下一击伤害 ×2
let atkCd = 1;
const ATK_CD_TIME = 1.0;
let swingAt = 0;
let handDbg = null;
// 挥砍动作进度：0 → 1 → 0（约 260ms）
function swingAmount() {
  if (!swingAt) return 0;
  const st = (performance.now() - swingAt) / 260;
  if (st >= 1) { swingAt = 0; return 0; }
  return Math.sin(st * Math.PI);
}
let buildMat = 'stone';
let pickUpgraded = false;
let swordCrafted = false;
let starSwordCrafted = false;
let starPickCrafted = false;
let starAxeCrafted = false;
let fireSwordCrafted = false; // 火云装备（v6.2 锻造台）
let firePickCrafted = false;
let fireAxeCrafted = false;
let spearCrafted = false; // 长矛（v6.5：伤害随移速提高）
let scooterPartCrafted = false; // v6.53：电瓶车外部件（工作台一次性配方）
let scooterUpgraded = false;    // v6.53：电瓶车已在锻造台装上外部件
let targetedBlock = null;
let pvpActive = false;
const pvp = { hp: 100, cooldown: 0, shake: 0, hurtFlash: 0 };
// 饱食度 0..100（10 颗 × 10），随时间下降，为 0 时缓慢掉血；睡觉回满
let satiety = 100;
let hungerCallN = 0; // 饥饿值下降时肚子叫的次数（调试用）
let starveT = 0;
let healT = 0;
let healCallN = 0; // 自动消耗饱食度回血的次数（调试用）

// 通用小网格构建器（法线背离 ref 点）
function miniBuilder(seed) {
  const rnd = rng(seed);
  const verts = [];
  function face(a, b, c, col, ref) {
    let n = v3.cross(v3.sub(b, a), v3.sub(c, a));
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-9) return;
    n = [n[0] / l, n[1] / l, n[2] / l];
    const cx = (a[0] + b[0] + c[0]) / 3 - ref[0];
    const cy = (a[1] + b[1] + c[1]) / 3 - ref[1];
    const cz = (a[2] + b[2] + c[2]) / 3 - ref[2];
    if (n[0] * cx + n[1] * cy + n[2] * cz < 0) n = [-n[0], -n[1], -n[2]];
    for (const pt of [a, b, c]) verts.push(pt[0], pt[1], pt[2], n[0], n[1], n[2], col[0], col[1], col[2]);
  }
  function quad(a, b, c, d, col, ref) { face(a, b, c, col, ref); face(a, c, d, col, ref); }
  function box(min, max, col) {
    const ref = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], vary(col, rnd, 0.05), ref);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], vary(col, rnd, 0.05), ref);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], vary(col, rnd, 0.05), ref);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], vary(col, rnd, 0.05), ref);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], vary(col, rnd, 0.05), ref);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], vary(col, rnd, 0.05), ref);
  }
  return { verts, face, quad, box, done: () => ({ data: new Float32Array(verts), count: verts.length / 9 }) };
}

// 单位立方体（原点在中心，边长 1），每种材质烤一个颜色
function makeCubeColored(colorHex, halfHeight = false) {
  const b = miniBuilder(3100 + Math.floor(Math.random() * 500));
  const c = hex(colorHex);
  if (halfHeight) b.box([-0.5, -0.5, -0.5], [0.5, 0, 0.5], c);
  else b.box([-0.5, -0.5, -0.5], [0.5, 0.5, 0.5], c);
  return b.done();
}
function makeTorchMesh() {
  const b = miniBuilder(3901);
  b.box([-0.018, -0.5, -0.018], [0.018, -0.12, 0.018], hex('#6b4a31'));
  b.box([-0.045, -0.12, -0.045], [0.045, -0.02, 0.045], hex('#ffb85e'));
  b.box([-0.028, -0.02, -0.028], [0.028, 0.06, 0.028], hex('#ff8a2a'));
  return b.done();
}
const matMeshes = {};
for (const k of Object.keys(BLOCK_MATS)) {
  if (k === 'plankslab') matMeshes[k] = uploadRaw(makeCubeColored(BLOCK_MATS[k].color, true));
  else if (k === 'torch') matMeshes[k] = uploadRaw(makeTorchMesh());
  else if (k === 'chest') matMeshes[k] = uploadRaw(makeChestMesh());
  else if (k === 'workbench') matMeshes[k] = uploadRaw(makeWorkbenchMesh());
  else matMeshes[k] = uploadRaw(makeCubeColored(BLOCK_MATS[k].color));
}

function blockKey(x, y, z) {
  return x.toFixed(2) + ',' + y.toFixed(2) + ',' + z.toFixed(2);
}
const blockIndexByKey = new Map();
function blockByKey(key) {
  return blockIndexByKey.get(key) || null;
}
// 同时在岛屿方块表和 MC 网格里按键找方块
function blockByKeyAny(key) {
  const b = blockByKey(key);
  if (b) return b;
  try {
    const p = key.split(',');
    if (p.length === 3) {
      const x = parseFloat(p[0]), y = parseFloat(p[1]), z = parseFloat(p[2]);
      return mcBlockAt(Math.round(x / BLOCK), Math.round((y - MC.baseY) / BLOCK - 0.5), Math.round(z / BLOCK));
    }
  } catch (err) { /* ignore */ }
  return null;
}
function pushBlock(b, dynamic) {
  b.key = blockKey(b.x, b.y, b.z);
  b.idx = blocks.length;
  b.dynamic = !!dynamic;
  blockIndexByKey.set(b.key, b);
  blocks.push(b);
}

function makeChestMesh() {
  const b = miniBuilder(5150);
  const WOOD = hex('#a87840');
  const WOOD2 = hex('#8a6232');
  const DARK = hex('#5c4020');
  const GOLD = hex('#e8c15a');
  b.box([-0.5, -0.42, -0.5], [0.5, 0.42, 0.5], WOOD);
  b.box([-0.53, -0.5, -0.53], [0.53, -0.36, 0.53], WOOD2);
  b.box([-0.53, 0.32, -0.53], [0.53, 0.44, 0.53], WOOD2);
  b.box([-0.46, -0.04, 0.44], [0.46, 0.1, 0.54], DARK);
  b.box([-0.1, -0.06, 0.44], [0.1, 0.14, 0.56], GOLD);
  return b.done();
}

// 工具模型（+z 朝前）
function makeToolMesh(kind) {
  const b = miniBuilder(4200);
  const H = hex('#7a5638');
  const M = hex('#9a938a');
  const S = hex('#6b6560');
  if (kind === 'pick') {
    // 镐：握柄 + 横梁 + 两端的尖（正脸朝向玩家）
    b.box([-0.012, -0.012, -0.16], [0.012, 0.012, 0.2], H);
    b.box([-0.019, -0.019, -0.12], [0.019, 0.019, -0.09], hex('#6a4a30'));
    b.box([-0.019, -0.019, -0.05], [0.019, 0.019, -0.02], hex('#6a4a30'));
    b.box([-0.09, -0.013, 0.19], [0.09, 0.013, 0.23], M);
    b.box([-0.105, -0.013, 0.13], [-0.078, 0.013, 0.23], S);
    b.box([0.078, -0.013, 0.13], [0.105, 0.013, 0.23], S);
    b.box([-0.105, -0.013, 0.13], [-0.078, 0.013, 0.16], hex('#b8b2a8'));
    b.box([0.078, -0.013, 0.13], [0.105, 0.013, 0.16], hex('#b8b2a8'));
  } else if (kind === 'sword') {
    // 木剑：握柄 + 剑格 + 剑身 + 剑尖
    const BLADE = hex('#e6d3a6');   // 浅木色剑身
    const BLADE2 = hex('#d3bb86');  // 剑身侧面
    const GRIP = hex('#6a4a30');
    const POMMEL = hex('#4f3a27');
    // 握柄（末端略翘，带缠绳）
    b.box([-0.016, -0.016, -0.15], [0.016, 0.016, 0.015], GRIP);
    b.box([-0.019, -0.019, -0.11], [0.019, 0.019, -0.075], H);
    b.box([-0.019, -0.019, -0.045], [0.019, 0.019, -0.01], H);
    // 剑首（配重球）
    b.box([-0.024, -0.024, -0.185], [0.024, 0.024, -0.145], POMMEL);
    // 剑格
    b.box([-0.075, -0.02, 0.015], [0.075, 0.02, 0.048], S);
    b.box([-0.075, -0.02, 0.03], [-0.06, 0.02, 0.048], M);
    b.box([0.06, -0.02, 0.03], [0.075, 0.02, 0.048], M);
    // 剑身（带中脊：两侧斜面 + 中央脊）
    b.box([-0.042, -0.009, 0.048], [0.042, 0.009, 0.33], BLADE);
    b.box([-0.042, -0.009, 0.048], [-0.02, 0.009, 0.33], BLADE2);
    b.box([0.02, -0.009, 0.048], [0.042, 0.009, 0.33], BLADE2);
    // 剑尖
    b.box([-0.03, -0.008, 0.33], [0.03, 0.008, 0.375], BLADE);
    b.box([-0.014, -0.006, 0.375], [0.014, 0.006, 0.4], BLADE2);
  } else if (kind === 'axe') {
    // 斧：握柄 + 左侧斧刃（正脸朝向玩家）
    b.box([-0.012, -0.012, -0.16], [0.012, 0.012, 0.22], H);
    b.box([-0.019, -0.019, -0.12], [0.019, 0.019, -0.09], hex('#6a4a30'));
    b.box([-0.019, -0.019, -0.05], [0.019, 0.019, -0.02], hex('#6a4a30'));
    b.box([-0.075, -0.013, 0.13], [0.03, 0.013, 0.25], M);
    b.box([-0.085, -0.012, 0.14], [-0.065, 0.012, 0.24], hex('#b8b2a8'));
    b.box([0.03, -0.011, 0.16], [0.045, 0.011, 0.22], S);
  } else if (kind === 'spear') {
    // 长矛：长木杆 + 菱形矛头 + 红缨
    const HEAD = hex('#d9d2c4'), HEAD2 = hex('#a8a093'), TIP = hex('#f4efe2'), TASSEL = hex('#d8463a');
    b.box([-0.013, -0.013, -0.26], [0.013, 0.013, 0.62], H);
    b.box([-0.019, -0.019, -0.22], [0.019, 0.019, -0.18], hex('#6a4a30'));
    b.box([-0.019, -0.019, -0.12], [0.019, 0.019, -0.08], hex('#6a4a30'));
    b.box([-0.019, -0.019, -0.02], [0.019, 0.019, 0.02], hex('#6a4a30'));
    b.box([-0.032, -0.012, 0.62], [0.032, 0.012, 0.68], HEAD2);
    b.box([-0.058, -0.012, 0.68], [0.058, 0.012, 0.78], HEAD);
    b.box([-0.036, -0.01, 0.78], [0.036, 0.01, 0.88], HEAD);
    b.box([-0.016, -0.008, 0.88], [0.016, 0.008, 0.98], TIP);
    b.box([-0.032, -0.032, 0.55], [0.032, 0.032, 0.63], TASSEL);
    b.box([-0.024, -0.06, 0.49], [0.024, -0.02, 0.58], TASSEL);
  } else {
    b.box([-0.012, -0.012, -0.14], [0.012, 0.012, 0.2], H);
    b.box([-0.05, -0.045, 0.16], [0.05, 0.045, 0.175], M);
    b.box([-0.045, -0.05, 0.165], [0.045, 0.05, 0.175], S);
  }
  return b.done();
}
// 每种工具的握持参数：gripZ = 握点在工具本地 z 轴的偏移，scale = 显示大小
const TOOL_HOLD = {
  pick: { gripZ: -0.03, scale: 0.66 },
  axe: { gripZ: -0.03, scale: 0.66 },
  sword: { gripZ: -0.07, scale: 0.62 },
  spear: { gripZ: -0.1, scale: 0.58 },
};
const toolMeshes = {
  pick: uploadRaw(makeToolMesh('pick')),
  axe: uploadRaw(makeToolMesh('axe')),
  sword: uploadRaw(makeToolMesh('sword')),
  spear: uploadRaw(makeToolMesh('spear')),
};

// 方块布局（确定性，联机各端一致）
function placeBlocks() {
  const qx = QUARRY.x, qz = QUARRY.z;
  const baseY = (bx, bz) => terrainY(bx, bz) + BLOCK * 0.5 + 0.02;
  const add = (ix, iz, ly, mat) => {
    const bx = qx + ix * BLOCK, bz = qz + iz * BLOCK;
    // quarry: true 标记矿区的原始方块（只有这些被挖掉后可以重新刷新）
    pushBlock({ x: bx, y: baseY(bx, bz) + ly * BLOCK, z: bz, mat, hp: BLOCK_MATS[mat].hp, dmg: 0, alive: true, respawnAt: 0, quarry: true });
  };
  for (let ix = -2; ix <= 2; ix++) for (let iz = -2; iz <= 1; iz++) add(ix, iz, 0, 'stone');
  for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) add(ix, iz, 1, (ix === 0 && iz === 0) ? 'ore' : 'stone');
  add(0, 0, 2, 'moss');
  add(-1, -1, 2, 'moss');
  add(1, 0, 2, 'ore');
  add(3, -1, 0, 'wood');
  add(3, 0, 0, 'wood');
  add(-3, 1, 0, 'wood');
  add(-3, 0, 0, 'wood');
}
placeBlocks();

/* ---------- 我的世界（方块世界 · 95×95 大地图，含丛林/沼泽/雪地/山地） ---------- */
const MC = { baseY: 34, N: 95, half: 13.3, built: false };
MC.half = (MC.N * BLOCK) / 2;
let mcMesh = null;
let mcDirty = false;
let mcBuildMs = 0;
const mcByKey = new Map();
function mcKeyOf(ix, iy, iz) { return ix + ',' + iy + ',' + iz; }
function mcBlockAt(ix, iy, iz) { return mcByKey.get(mcKeyOf(ix, iy, iz)) || null; }
function mcPush(ix, iy, iz, mat, onlyEmpty) {
  const key = mcKeyOf(ix, iy, iz);
  const old = mcByKey.get(key);
  if (old && old.alive && onlyEmpty) return old;
  const x = ix * BLOCK, z = iz * BLOCK, y = MC.baseY + (iy + 0.5) * BLOCK;
  let b = old;
  if (!b) {
    b = { x, y, z, mat, hp: BLOCK_MATS[mat].hp, dmg: 0, alive: true, respawnAt: 0, mc: true };
    mcByKey.set(key, b);
  }
  b.mat = mat;
  b.hp = BLOCK_MATS[mat].hp;
  b.dmg = 0;
  b.alive = true;
  b.respawnAt = 0;
  b.mcix = ix; b.mciy = iy; b.mciz = iz;
  return b;
}
function mcBiomeAt(ix, iz) {
  if (Math.abs(ix) <= 3 && Math.abs(iz) <= 3) return 'meadow';
  if (ix >= 9 && iz >= 8) return 'jungle';     // 东北：丛林
  if (ix <= -9 && iz >= 2) return 'swamp';     // 西北：沼泽
  if (ix >= 8 && iz <= -8) return 'snow';      // 东南：雪地
  if (ix <= -8 && iz <= -6) return 'mountain'; // 西南：山地
  return 'meadow';
}
function mcWaterAt(ix, iz) {
  if (mcBiomeAt(ix, iz) !== 'swamp') return false;
  return Math.sin(ix * 0.45 + 1.2) + Math.cos(iz * 0.5 - 0.4) > 1.05;
}
function mcHeightAt(ix, iz) {
  if (Math.abs(ix) <= 2 && Math.abs(iz) <= 2) return 2; // 出生平台
  const bio = mcBiomeAt(ix, iz);
  const n1 = Math.sin(ix * 0.23 + 1.7) * Math.cos(iz * 0.21 - 0.6);
  const n2 = Math.sin(ix * 0.11 - 2.1) * Math.sin(iz * 0.13 + 0.9);
  let h;
  if (bio === 'swamp') h = 2;
  else if (bio === 'snow') h = Math.round(3 + n1 * 1.6 + n2 * 1.8);
  else if (bio === 'jungle') h = Math.round(3 + n1 * 1.4 + n2 * 0.6);
  else if (bio === 'mountain') h = Math.round(4 + n1 * 2.2 + n2 * 3.2 + Math.max(0, (-ix - iz) * 0.05));
  else h = Math.round(2 + n1 * 1.2 + n2 * 0.8);
  h = Math.max(2, Math.min(12, h));
  // 出生平台周围做成台阶，避免一走出去就是一堵墙
  const d = Math.max(Math.abs(ix), Math.abs(iz));
  if (d <= 5) h = Math.min(h, 2 + (d - 2));
  return h;
}
function mcSurfaceAt(ix, iz, h) {
  const bio = mcBiomeAt(ix, iz);
  if (bio === 'snow') return 'snow';
  if (bio === 'swamp') return mcWaterAt(ix, iz) ? 'swampwater' : 'swamp';
  if (bio === 'mountain') return h >= 9 ? 'snow' : (h >= 5 ? 'stone' : 'moss');
  return 'moss';
}
function buildMcWorld() {
  if (MC.built) return;
  MC.built = true;
  const R = (MC.N - 1) / 2;
  const rnd = rng(20261227);
  for (let ix = -R; ix <= R; ix++) {
    for (let iz = -R; iz <= R; iz++) {
      const h = mcHeightAt(ix, iz);
      const bio = mcBiomeAt(ix, iz);
      const surf = mcSurfaceAt(ix, iz, h);
      for (let iy = 0; iy < h; iy++) {
        let mat;
        if (iy === 0) mat = 'bedrock'; // 底层基岩：挖不动，防止挖穿掉进虚空
        else if (iy === h - 1) mat = surf;
        else if (iy === h - 2) mat = (bio === 'mountain' && h > 5) ? 'stone' : (bio === 'swamp' ? 'swamp' : 'dirt');
        else mat = rnd() < 0.08 ? 'ore' : 'stone';
        mcPush(ix, iy, iz, mat, false);
      }
    }
  }
  // 树：按地形种类撒
  function tree(tx, tz, trunkH, canopyR, layers) {
    if (Math.abs(tx) > R - 2 || Math.abs(tz) > R - 2) return;
    if (mcWaterAt(tx, tz)) return;
    const h0 = mcHeightAt(tx, tz);
    for (let k = 0; k < trunkH; k++) mcPush(tx, h0 + k, tz, 'wood', false);
    for (let ly = 0; ly < layers; ly++) {
      const r = ly === 0 ? canopyR : Math.max(1, canopyR - ly);
      for (let ax = tx - r; ax <= tx + r; ax++) for (let az = tz - r; az <= tz + r; az++) {
        if (Math.abs(ax - tx) + Math.abs(az - tz) > r + (r > 1 ? 1 : 0)) continue;
        if (ly === 0 && ax === tx && az === tz) continue;
        mcPush(ax, h0 + trunkH - 1 + ly, az, 'leaf', true);
      }
    }
    mcPush(tx, h0 + trunkH + layers - 1, tz, 'leaf', true);
  }
  // 丛林：高大密林（东北）
  const jr = rng(7001);
  for (let k = 0; k < 26; k++) {
    const tx = 9 + Math.floor(jr() * 36), tz = 8 + Math.floor(jr() * 36);
    tree(tx, tz, 5 + Math.floor(jr() * 3), 2, 3);
  }
  // 沼泽：矮小树（西北）
  const sr = rng(7002);
  for (let k = 0; k < 16; k++) {
    const tx = -45 + Math.floor(sr() * 36), tz = 2 + Math.floor(sr() * 42);
    tree(tx, tz, 3, 2, 1);
  }
  // 雪地：松树（东南）
  const nr = rng(7003);
  for (let k = 0; k < 14; k++) {
    const tx = 8 + Math.floor(nr() * 37), tz = -45 + Math.floor(nr() * 37);
    tree(tx, tz, 3 + (k % 2), 1, 3);
  }
  // 草地 / 山地：零散几棵
  const mr = rng(7004);
  const spots = [[-4, 2], [4, 2], [-4, -4], [4, -4], [-6, 0], [0, 6], [6, 0], [0, -6], [-20, 0], [20, -2], [-22, -20], [-30, -12]];
  for (const [tx, tz] of spots) tree(tx + Math.floor(mr() * 3) - 1, tz + Math.floor(mr() * 3) - 1, 3 + (Math.floor(mr() * 5) === 0 ? 1 : 0), 2, 2);
  mcDirty = true;
}
// 合并成一个网格（只画可见面，带方向明暗，像素方块感）
function mcRebuildMesh() {
  mcDirty = false;
  const t0 = performance.now();
  const CELL = BLOCK;
  const b = miniBuilder(9001);
  const COLORS = {
    stone: hex('#8f887e'), ore: hex('#c9a24b'), moss: hex('#5f9c50'),
    dirt: hex('#7a5a3f'), wood: hex('#7a5638'), leaf: hex('#3e7a3a'),
    snow: hex('#eef3f8'), swamp: hex('#4c5a3c'), swampwater: hex('#2f6f7a'),
    bedrock: hex('#3a3a3e'), plankfull: hex('#a97c50'), plankslab: hex('#b98a5c'), torch: hex('#ffb85e'),
  };
  const dirs = [
    [0, 1, 0, 1.0], [0, -1, 0, 0.55],
    [1, 0, 0, 0.82], [-1, 0, 0, 0.82], [0, 0, 1, 0.72], [0, 0, -1, 0.72],
  ];
  for (const blk of mcByKey.values()) {
    if (!blk.alive) continue;
    const ix = blk.mcix, iy = blk.mciy, iz = blk.mciz;
    const x0 = (ix - 0.5) * CELL, x1 = x0 + CELL;
    const y0 = MC.baseY + iy * CELL, y1 = y0 + CELL * (blk.mat === 'plankslab' ? 0.5 : 1);
    const z0 = (iz - 0.5) * CELL, z1 = z0 + CELL;
    const base = COLORS[blk.mat] || COLORS.stone;
    const ref = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    for (const [dx, dy, dz, f] of dirs) {
      if (iy === 0 && dy === -1) continue; // 最底层朝下的面永远看不到
      const nb = mcBlockAt(ix + dx, iy + dy, iz + dz);
      if (nb && nb.alive) continue;
      const col = [base[0] * f, base[1] * f, base[2] * f];
      if (dx === 1) b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, ref);
      else if (dx === -1) b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, ref);
      else if (dy === 1) b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, ref);
      else if (dy === -1) b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, ref);
      else if (dz === 1) b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, ref);
      else b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, ref);
    }
  }
  const mesh = b.done();
  if (mcMesh) { try { gl.deleteBuffer(mcMesh.buf); } catch (err) { /* ignore */ } }
  mcMesh = uploadRaw(mesh);
  mcBuildMs = Math.round(performance.now() - t0);
}
/* ---------- 丧尸（夜晚出现；只会追打玩家，不破坏方块） ---------- */
const zombies = [];
const Z_MAX = 4;
const ZOMBIE_MAX_HP = 100;
let zSpawnTimer = 3;
const zombieMeshes = (() => {
  const SKIN = hex('#6f9a4e');
  const SKIN2 = hex('#587f3d');
  const SHIRT = hex('#2e6b5e');
  const PANTS = hex('#3a4a66');
  const DARK = hex('#22331f');
  const lg = miniBuilder(8101);
  lg.box([-0.038, -0.21, -0.038], [0.038, 0, 0.038], PANTS);
  lg.box([-0.045, -0.24, -0.03], [0.045, -0.19, 0.05], DARK);
  const torso = miniBuilder(8102);
  torso.box([-0.1, 0.25, -0.062], [0.1, 0.42, 0.062], SHIRT);
  torso.box([-0.103, 0.25, -0.065], [0.103, 0.27, 0.065], DARK);
  const arm = miniBuilder(8103);
  arm.box([-0.03, -0.19, -0.03], [0.03, 0, 0.03], SHIRT);
  arm.box([-0.032, -0.245, -0.032], [0.032, -0.185, 0.032], SKIN);
  const head = miniBuilder(8104);
  head.box([-0.075, 0.42, -0.07], [0.075, 0.56, 0.07], SKIN);
  head.box([-0.078, 0.42, -0.073], [0.078, 0.44, 0.073], SKIN2);
  head.box([-0.042, 0.49, 0.068], [-0.02, 0.512, 0.078], DARK);
  head.box([0.02, 0.49, 0.068], [0.042, 0.512, 0.078], DARK);
  head.box([-0.026, 0.448, 0.068], [0.026, 0.466, 0.078], DARK);
  return { leg: uploadRaw(lg.done()), torso: uploadRaw(torso.done()), arm: uploadRaw(arm.done()), head: uploadRaw(head.done()) };
})();
function zombieGroundAt(x, z) {
  if (state.world === 'mc') {
    const ix = Math.round(x / BLOCK), iz = Math.round(z / BLOCK);
    for (let iy = 14; iy >= 0; iy--) {
      const b = mcBlockAt(ix, iy, iz);
      if (b && b.alive && b.mat !== 'swampwater') return blockTopY(b);
    }
    return MC.baseY;
  }
  return terrainY(x, z);
}
// 安全屋：浮空岛上的小屋是丧尸禁区（含墙体和一圈余量，丧尸不能进入/穿过）
function zombieInSafeHouse(x, z) {
  if (state.world !== 'isle') return false;
  const hl = houseLocal(x, z);
  const WR = 0.085;
  return Math.abs(hl.x) < 0.62 + 0.1 + WR && hl.z > -0.48 - 0.1 - WR && hl.z < 0.48 + 0.1 + WR;
}
// 火把照明范围内是亮的地方：不会刷新丧尸（和火把照明距离一致）
function torchLitAt(x, z) {
  let gy = null;
  for (const b of blocks) {
    if (!b.alive || b.mc || b.mat !== 'torch') continue;
    if (b.world && b.world !== state.world) continue;
    if (gy === null) gy = zombieGroundAt(x, z);
    const dx = x - b.x, dz = z - b.z, dy = (b.y + 0.1) - gy;
    if (dx * dx + dz * dz + dy * dy < TORCH_LIGHT_RANGE * TORCH_LIGHT_RANGE) return true;
  }
  return false;
}
function spawnZombie() {
  if (zombies.length >= Z_MAX) return;
  for (let tryI = 0; tryI < 8; tryI++) {
    const a = Math.random() * Math.PI * 2;
    const r = 3.5 + Math.random() * 5;
    const x = player.x + Math.cos(a) * r;
    const z = player.z + Math.sin(a) * r;
    if (state.world === 'mc') {
      if (Math.abs(x) > MC.half - 0.4 || Math.abs(z) > MC.half - 0.4) continue;
      if (torchLitAt(x, z)) continue; // 火把照亮的地方不刷丧尸
    } else {
      if (Math.hypot(x, z) > ISLE_R - 0.7) continue;
      if (zombieInSafeHouse(x, z)) continue; // 别刷在安全屋里
      if (torchLitAt(x, z)) continue; // 火把照亮的地方不刷丧尸
      if (waterDepthAt(x, z) > 0.15) continue;
    }
    zombies.push({ x, z, y: zombieGroundAt(x, z), yaw: 0, hp: ZOMBIE_MAX_HP, atkCd: 0.8, hurt: 0, anim: 0, mv: false });
    return;
  }
}
function clearZombies() { zombies.length = 0; }
function zombieTick(dt) {
  if (state.dim === 1 || state.dim === 2) {
    if (zombies.length) clearZombies();
    return;
  }
  if (timeIndex !== 3) {
    if (zombies.length) clearZombies();
    zSpawnTimer = 2.5;
    return;
  }
  zSpawnTimer -= dt;
  if (zSpawnTimer <= 0) { zSpawnTimer = 5 + Math.random() * 5; spawnZombie(); }
  for (const zb of zombies) {
    zb.hurt = Math.max(0, zb.hurt - dt);
    zb.atkCd = Math.max(0, zb.atkCd - dt);
    const dx = player.x - zb.x, dz = player.z - zb.z;
    const d = Math.hypot(dx, dz) || 0.001;
    zb.yaw = Math.atan2(dx, -dz);
    if (d > 0.5) {
      const sp = 0.55;
      let nx = zb.x + (dx / d) * sp * dt;
      let nz = zb.z + (dz / d) * sp * dt;
      if (state.world === 'mc') {
        nx = Math.max(-MC.half + 0.2, Math.min(MC.half - 0.2, nx));
        nz = Math.max(-MC.half + 0.2, Math.min(MC.half - 0.2, nz));
      } else {
        const rr = Math.hypot(nx, nz);
        if (rr > ISLE_R - 0.45) { nx *= (ISLE_R - 0.45) / rr; nz *= (ISLE_R - 0.45) / rr; }
        // 安全屋挡路：不能进屋；被墙挡住时试着沿墙滑动绕行
        if (zombieInSafeHouse(nx, nz)) {
          if (!zombieInSafeHouse(nx, zb.z)) nz = zb.z;
          else if (!zombieInSafeHouse(zb.x, nz)) nx = zb.x;
          else { nx = zb.x; nz = zb.z; }
        }
      }
      zb.x = nx;
      zb.z = nz;
      zb.mv = true;
      zb.anim += dt * 7;
    } else {
      zb.mv = false;
    }
    zb.y = zombieGroundAt(zb.x, zb.z);
    if (d < 0.62 && zb.atkCd <= 0) {
      zb.atkCd = 1.0;
      // 玩家在安全屋里时，丧尸隔着墙也伤不到
      if (state.mode === 'first' && !sleepAnim && !(state.world === 'isle' && inHouse())) pvpTakeHit(8, '丧尸');
    }
  }
}

// 主界面（v5.1 基岩版风格）只管理浮空岛存档；我的世界从小屋电脑 / 手机里进入
let menuWorld = 'isle';
function renderGameCards() { /* 基岩版主界面：不再显示游戏切换卡片 */ }
function renderMenuTexts() { /* 主界面文字固定为浮空岛 */ }
function selectGame() {
  menuWorld = 'isle';
  renderGameCards();
  renderMenuTexts();
  renderSlots();
}
function setWorld(w, quiet) {
  w = w === 'mc' ? 'mc' : 'isle';
  if (state.world === w) { if (!quiet) closeMenu(); return; }
  state.world = w;
  state.dim = 0;
  boss.kind = 1;
  try { myStore.set('world', w); } catch (err) { /* ignore */ }
  ctrlMode = w === 'mc' ? 'mc' : 'classic';
  document.body.classList.toggle('mc-ctrl', ctrlMode === 'mc');
  renderGameCards();
  player.jumpY = 0;
  player.velY = 0;
  player.grounded = true;
  clearZombies(); // 换世界时旧世界的丧尸不跟过来
  if (w === 'mc') {
    buildMcWorld();
    if (state.mode !== 'first') setMode('first');
    player.x = 0; player.z = 0; player.yaw = 0; player.pitch = 0.04;
    player.ground = MC.baseY;
    achieve('mc');
    if (!quiet) { closeMenu(); toast('欢迎来到我的世界 ⛏ 点按使用 · 长按挖掘 · 拖动转视角'); }
  } else {
    player.x = 0; player.z = 0; player.yaw = 0; player.pitch = 0;
    player.ground = groundAt(0, 0);
    if (!quiet) { closeMenu(); toast('回到浮空岛'); }
  }
}

// 准星射线选方块
// 脚下的最高方块顶（用于落地和站在方块上）
function blocksTopUnder(x, z, feet) {
  let top = -Infinity;
  if (state.world === 'mc') {
    const ix0 = Math.round(x / BLOCK), iz0 = Math.round(z / BLOCK);
    const lo = Math.floor((feet - 0.4 - MC.baseY) / BLOCK) - 1;
    const hi = Math.ceil((feet + 0.5 - MC.baseY) / BLOCK) + 1;
    for (let ix = ix0 - 1; ix <= ix0 + 1; ix++) {
      if (Math.abs(x - ix * BLOCK) >= BLOCK * 0.5 + PLAYER_R * 0.7) continue;
      for (let iz = iz0 - 1; iz <= iz0 + 1; iz++) {
        if (Math.abs(z - iz * BLOCK) >= BLOCK * 0.5 + PLAYER_R * 0.7) continue;
        for (let iy = lo; iy <= hi; iy++) {
          const b = mcBlockAt(ix, iy, iz);
          if (!b || !b.alive || b.mat === 'swampwater') continue;
          const t = blockTopY(b);
          const bot = blockBotY(b);
          if (feet < t + 0.4 && feet + 0.5 > bot + 0.06) top = Math.max(top, t);
        }
      }
    }
  }
  for (const b of blocks) {
    if (!b.alive || b.mat === 'torch') continue;
    if (b.world && b.world !== state.world) continue;
    if (Math.abs(x - b.x) < BLOCK * 0.5 + PLAYER_R * 0.7 && Math.abs(z - b.z) < BLOCK * 0.5 + PLAYER_R * 0.7) {
      const t = blockTopY(b);
      const bot = blockBotY(b);
      if (feet < t + 0.4 && feet + 0.5 > bot + 0.06) top = Math.max(top, t);
    }
  }
  return top;
}
// 我的世界：直接找某一格（含紧邻格）最高的实心方块顶（旧存档没有保存高度时用）
function mcColumnTopAt(x, z, maxIY = 48) {
  let top = -Infinity;
  const ix0 = Math.round(x / BLOCK), iz0 = Math.round(z / BLOCK);
  for (let ix = ix0 - 1; ix <= ix0 + 1; ix++) {
    if (Math.abs(x - ix * BLOCK) >= BLOCK * 0.5 + PLAYER_R * 0.7) continue;
    for (let iz = iz0 - 1; iz <= iz0 + 1; iz++) {
      if (Math.abs(z - iz * BLOCK) >= BLOCK * 0.5 + PLAYER_R * 0.7) continue;
      for (let iy = maxIY; iy >= 0; iy--) {
        const b = mcBlockAt(ix, iy, iz);
        if (b && b.alive && b.mat !== 'swampwater') { top = Math.max(top, blockTopY(b)); break; }
      }
    }
  }
  return top;
}
// 头顶撞到的方块底（起跳碰头）
function blockBottomAbove(x, z, head) {
  let bot = Infinity;
  if (state.world === 'mc') {
    const ix0 = Math.round(x / BLOCK), iz0 = Math.round(z / BLOCK);
    const lo = Math.floor((head - 0.5 - MC.baseY) / BLOCK) - 1;
    const hi = Math.ceil((head + 0.05 - MC.baseY) / BLOCK) + 1;
    for (let ix = ix0 - 1; ix <= ix0 + 1; ix++) {
      if (Math.abs(x - ix * BLOCK) >= BLOCK * 0.5 + PLAYER_R * 0.7) continue;
      for (let iz = iz0 - 1; iz <= iz0 + 1; iz++) {
        if (Math.abs(z - iz * BLOCK) >= BLOCK * 0.5 + PLAYER_R * 0.7) continue;
        for (let iy = lo; iy <= hi; iy++) {
          const b = mcBlockAt(ix, iy, iz);
          if (!b || !b.alive || b.mat === 'swampwater') continue;
          const bb = blockBotY(b);
          if (bb < head + 0.02 && bb > head - 0.5) bot = Math.min(bot, bb);
        }
      }
    }
  }
  for (const b of blocks) {
    if (!b.alive || b.mat === 'torch') continue;
    if (b.world && b.world !== state.world) continue;
    if (Math.abs(x - b.x) < BLOCK * 0.5 + PLAYER_R * 0.7 && Math.abs(z - b.z) < BLOCK * 0.5 + PLAYER_R * 0.7) {
      const bb = blockBotY(b);
      if (bb < head + 0.02 && bb > head - 0.5) bot = Math.min(bot, bb);
    }
  }
  return bot;
}
let orbitDbg = null;
let lastGhostT = 0;
// 其他玩家脚下站立用的方块顶（站上方块时幽灵小人不会陷进去）
function ghostTopUnder(x, z) {
  let top = -Infinity;
  const tg = groundAt(x, z);
  if (state.world === 'mc') {
    const ix = Math.round(x / BLOCK), iz = Math.round(z / BLOCK);
    if (Math.abs(x - ix * BLOCK) < BLOCK * 0.5 && Math.abs(z - iz * BLOCK) < BLOCK * 0.5) {
      for (let iy = 1; iy >= 0; iy--) {
        const b = mcBlockAt(ix, iy, iz);
        if (b && b.alive && b.mat !== 'swampwater') { top = Math.max(top, blockTopY(b)); break; }
      }
    }
  }
  for (const b of blocks) {
    if (!b.alive || b.mat === 'torch') continue;
    if (b.world && b.world !== state.world) continue;
    if (Math.abs(x - b.x) < BLOCK * 0.5 && Math.abs(z - b.z) < BLOCK * 0.5) {
      const t = blockTopY(b);
      if (t > top && t >= tg - 0.05 && t - tg < 0.95) top = t;
    }
  }
  return top;
}
// MC 世界用体素 DDA 射线（只经过格子，速度很快）
function mcRaycast(p0, d, maxDist) {
  let ix = Math.round(p0[0] / BLOCK), iz = Math.round(p0[2] / BLOCK);
  let iy = Math.round((p0[1] - MC.baseY) / BLOCK - 0.5);
  const sx = d[0] > 1e-9 ? 1 : d[0] < -1e-9 ? -1 : 0;
  const sy = d[1] > 1e-9 ? 1 : d[1] < -1e-9 ? -1 : 0;
  const sz = d[2] > 1e-9 ? 1 : d[2] < -1e-9 ? -1 : 0;
  const adx = Math.abs(d[0]), ady = Math.abs(d[1]), adz = Math.abs(d[2]);
  const tdx = adx > 1e-9 ? BLOCK / adx : Infinity;
  const tdy = ady > 1e-9 ? BLOCK / ady : Infinity;
  const tdz = adz > 1e-9 ? BLOCK / adz : Infinity;
  let tmx = sx !== 0 ? ((ix + 0.5 * sx) * BLOCK - p0[0]) / d[0] : Infinity;
  let tmy = sy !== 0 ? (MC.baseY + (iy + 0.5 + 0.5 * sy) * BLOCK - p0[1]) / d[1] : Infinity;
  let tmz = sz !== 0 ? ((iz + 0.5 * sz) * BLOCK - p0[2]) / d[2] : Infinity;
  let tt = 0;
  for (let i = 0; i < 30; i++) {
    const b = mcBlockAt(ix, iy, iz);
    if (b && b.alive && b.mat !== 'swampwater' && BLOCK_MATS[b.mat] && BLOCK_MATS[b.mat].hp > 0) return { b, t: tt };
    if (tmx < tmy && tmx < tmz) { tt = tmx; tmx += tdx; ix += sx; }
    else if (tmy < tmz) { tt = tmy; tmy += tdy; iy += sy; }
    else { tt = tmz; tmz += tdz; iz += sz; }
    if (tt > maxDist) break;
  }
  return null;
}
function rayTargetBlock() {
  const cp = Math.cos(player.pitch), sp = Math.sin(player.pitch);
  const d = [Math.sin(player.yaw) * cp, sp, -Math.cos(player.yaw) * cp];
  const p0 = [player.x, player.ground + EYE + player.jumpY + (riding ? SCOOTER_DECK : 0), player.z];
  const half = BLOCK * 0.5 * 0.99;
  let best = null, bestT = 1.8;
  if (state.world === 'mc') {
    const hit = mcRaycast(p0, d, 1.8);
    if (hit) { best = hit.b; bestT = hit.t; }
  }
  // 岛上/零散放置的方块（数组里只有少量）
  for (const b of blocks) {
    if (!b.alive) continue;
    if (b.world && b.world !== state.world) continue;
    let tmin = 0, tmax = 1e9;
    for (let a = 0; a < 3; a++) {
      const lo = a === 1 ? blockBotY(b) : (a === 0 ? b.x : b.z) - half;
      const hi = a === 1 ? blockTopY(b) : (a === 0 ? b.x : b.z) + half;
      if (Math.abs(d[a]) < 1e-9) {
        if (p0[a] < lo || p0[a] > hi) { tmin = 1e9; break; }
      } else {
        let t1 = (lo - p0[a]) / d[a];
        let t2 = (hi - p0[a]) / d[a];
        if (t1 > t2) { const tq = t1; t1 = t2; t2 = tq; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) break;
      }
    }
    if (tmin <= tmax && tmin > 0.05 && tmin < bestT) { bestT = tmin; best = b; }
  }
  return best;
}

// 放置目标：优先贴在瞄准方块的表面，否则放在面前地面的网格上
function buildPlaceTarget() {
  if (targetedBlock && targetedBlock.alive && targetedBlock.mat !== 'torch' && BLOCK_MATS[targetedBlock.mat].hp > 0) {
    const b = targetedBlock;
    const dx = player.x - b.x;
    const dy = (player.ground + EYE + player.jumpY + (riding ? SCOOTER_DECK : 0)) - b.y;
    const dz = player.z - b.z;
    const ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz);
    let nx = 0, ny = 0, nz = 0;
    if (ax >= ay && ax >= az) nx = Math.sign(dx) || 1;
    else if (ay >= ax && ay >= az) ny = Math.sign(dy) || 1;
    else nz = Math.sign(dz) || 1;
    return { x: b.x + nx * BLOCK, y: b.y + (ny > 0 && b.mat === 'plankslab' ? BLOCK * 0.5 : ny * BLOCK), z: b.z + nz * BLOCK };
  }
  const fx = Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const gx = Math.round((player.x + fx * 1.15) / BLOCK) * BLOCK;
  const gz = Math.round((player.z + fz * 1.15) / BLOCK) * BLOCK;
  if (state.world === 'mc') {
    const gix = Math.round(gx / BLOCK), giz = Math.round(gz / BLOCK);
    let topY = -Infinity;
    for (let iy = 24; iy >= 0; iy--) {
      const q = mcBlockAt(gix, iy, giz);
      if (q && q.alive && q.mat !== 'swampwater') { topY = blockTopY(q); break; }
    }
    if (topY === -Infinity) topY = MC.baseY;
    return { x: gix * BLOCK, y: topY + BLOCK * 0.5, z: giz * BLOCK };
  }
  const gy = isleSurfaceY(gx, gz) + BLOCK * 0.5 + 0.005;
  return { x: gx, y: gy, z: gz };
}
function tryPlace() {
  if (curTool !== 'build') return;
  if (state.dim === 1) { toast('蚀星维度里不能放置方块'); return; }
  if (state.dim === 2) { toast('火云维度里不能放置方块'); return; }
  const m = BLOCK_MATS[buildMat];
  if (!m.place) return;
  const cost = buildMat;
  if (!creative && invCount(cost) <= 0) { toast('材料不足'); return; }
  const pt = buildPlaceTarget();
  if (Math.hypot(pt.x - player.x, pt.z - player.z) < 0.5) { toast('这里太近了'); return; }
  const inMc = state.world === 'mc';
  if (inMc && (buildMat === 'portal' || buildMat === 'forge')) { toast('传送门和锻造台只能放在浮空岛上'); return; }
  if (inMc) {
    if (Math.abs(pt.x) > MC.half || Math.abs(pt.z) > MC.half) { toast('超出世界边界了'); return; }
  } else if (Math.hypot(pt.x, pt.z) > ISLE_R - 0.4 && !smallIsleAt(pt.x, pt.z)) { toast('这里放不了方块（离边缘太近）'); return; }
  const occ = blockByKey(blockKey(pt.x, pt.y, pt.z));
  const occMc = inMc ? mcBlockAt(Math.round(pt.x / BLOCK), Math.round((pt.y - MC.baseY) / BLOCK - 0.5), Math.round(pt.z / BLOCK)) : null;
  if ((occ && occ.alive) || (occMc && occMc.alive)) { toast('这里已经有方块了'); return; }
  const below = blockByKey(blockKey(pt.x, pt.y - BLOCK, pt.z));
  const belowMc = inMc ? mcBlockAt(Math.round(pt.x / BLOCK), Math.round((pt.y - BLOCK - MC.baseY) / BLOCK - 0.5), Math.round(pt.z / BLOCK)) : null;
  const onGround = !inMc && Math.abs(pt.y - (isleSurfaceY(pt.x, pt.z) + BLOCK * 0.5 + 0.005)) < BLOCK * 0.3;
  if (!(below && below.alive) && !(belowMc && belowMc.alive) && !onGround) { toast('需要支撑，先放下面的方块'); return; }
  if (!creative) invTake(cost, 1);
  swingAt = performance.now();
  if (inMc && buildMat !== 'torch' && buildMat !== 'chest' && buildMat !== 'workbench') {
    // 放进 MC 网格（合并网格渲染）
    const nb = mcPush(Math.round(pt.x / BLOCK), Math.round((pt.y - MC.baseY) / BLOCK - 0.5), Math.round(pt.z / BLOCK), buildMat, false);
    if (nb) nb.placed = true;
    mcDirty = true;
  } else {
    pushBlock({ x: pt.x, y: pt.y, z: pt.z, mat: buildMat, hp: BLOCK_MATS[buildMat].hp, dmg: 0, alive: true, respawnAt: 0, world: state.world }, true);
    if (buildMat === 'chest') {
      const nb = blocks[blocks.length - 1];
      nb.chest = new Array(64).fill(null);
    }
  }
  sfx('place');
  spawnShards({ x: pt.x, y: pt.y, z: pt.z, mat: buildMat }, 4);
  achieve('place');
  resBadgeUpdate();
  blockBarUpdate();
  if (net.status === 'on') netSend({ t: 'place', x: pt.x, y: pt.y, z: pt.z, mat: buildMat, w: state.world });
}

// 工作台
const WORKBENCH = { x: -4.75, z: -1.5 };
function makeWorkbenchMesh() {
  const b = miniBuilder(4711);
  const W = hex('#a97c50');
  b.box([-0.3, 0.28, -0.24], [0.3, 0.36, 0.24], W);
  b.box([-0.31, 0.36, -0.25], [0.31, 0.44, 0.25], hex('#8a5f3d'));
  b.box([-0.26, 0, -0.2], [-0.2, 0.28, -0.14], W);
  b.box([0.2, 0, -0.2], [0.26, 0.28, -0.14], W);
  b.box([-0.26, 0, 0.14], [-0.2, 0.28, 0.2], W);
  b.box([0.2, 0, 0.14], [0.26, 0.28, 0.2], W);
  b.box([-0.08, 0.44, -0.05], [0.08, 0.5, 0.05], hex('#8f887e'));
  b.box([0.05, 0.44, -0.12], [0.12, 0.52, -0.05], hex('#c9a24b'));
  return b.done();
}
const workbenchMesh = uploadRaw(makeWorkbenchMesh());

// 电瓶车模型（+z 朝前，轮子着地 y=0）：前后轮 + 踏板 + 电池仓 + 坐垫 + 车把/大灯/后视镜 + 尾箱
function makeEbikeMesh() {
  const b = miniBuilder(6117);
  const BODY = hex('#58c4b4'), BODY_D = hex('#3d9f93'), CREAM = hex('#f3ead7'), DARK = hex('#28343e'), TRIM = hex('#3a4a58');
  const RUBBER = hex('#14171d'), TIRE = hex('#1d222b'), RIM = hex('#cfd8de'), HUB = hex('#5b6772');
  const SEAT = hex('#2b2522'), GRIP = hex('#0d1016'), CYAN = hex('#49e0ff'), LAMP = hex('#fff3c2'), RED = hex('#ff554a'), PLATE = hex('#f4f1e4');
  const WHEEL_R = 0.085;

  function wheel(cz, r, halfW) {
    const seg = 12;
    const pts = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pts.push([r + Math.sin(a) * r, cz + Math.cos(a) * r]);
    }
    const ref = [0, r, cz];
    for (let i = 0; i < seg; i++) {
      const p0 = pts[i], p1 = pts[(i + 1) % seg];
      b.quad([halfW, p0[0], p0[1]], [halfW, p1[0], p1[1]], [-halfW, p1[0], p1[1]], [-halfW, p0[0], p0[1]], RUBBER, ref);
      b.face([halfW, r, cz], [halfW, p0[0], p0[1]], [halfW, p1[0], p1[1]], TIRE, ref);
      b.face([-halfW, r, cz], [-halfW, p0[0], p0[1]], [-halfW, p1[0], p1[1]], TIRE, ref);
    }
    const rp = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      rp.push([r + Math.sin(a) * r * 0.56, cz + Math.cos(a) * r * 0.56]);
    }
    for (let i = 0; i < seg; i++) {
      const p0 = rp[i], p1 = rp[(i + 1) % seg];
      b.face([halfW + 0.003, r, cz], [halfW + 0.003, p0[0], p0[1]], [halfW + 0.003, p1[0], p1[1]], RIM, ref);
      b.face([-halfW - 0.003, r, cz], [-halfW - 0.003, p0[0], p0[1]], [-halfW - 0.003, p1[0], p1[1]], RIM, ref);
    }
    b.box([halfW + 0.003, r - 0.02, cz - 0.02], [halfW + 0.008, r + 0.02, cz + 0.02], HUB);
    b.box([-halfW - 0.008, r - 0.02, cz - 0.02], [-halfW - 0.003, r + 0.02, cz + 0.02], HUB);
  }

  wheel(0.31, WHEEL_R, 0.026);
  wheel(-0.36, WHEEL_R, 0.033);

  // 挡泥板
  b.box([-0.048, 0.158, 0.235], [0.048, 0.182, 0.398], BODY);
  b.box([-0.054, 0.16, -0.455], [0.054, 0.188, -0.285], BODY_D);

  // 踏板 + 防滑垫 + 两侧灯条 + 小脚踏
  b.box([-0.092, 0.102, -0.2], [0.092, 0.136, 0.2], DARK);
  b.box([-0.078, 0.136, -0.07], [0.078, 0.142, 0.17], TIRE);
  b.box([-0.097, 0.112, 0.01], [-0.091, 0.152, 0.17], CYAN);
  b.box([0.091, 0.112, 0.01], [0.097, 0.152, 0.17], CYAN);
  b.box([-0.148, 0.115, -0.06], [-0.092, 0.132, 0.02], TRIM);
  b.box([0.092, 0.115, -0.06], [0.148, 0.132, 0.02], TRIM);

  // 后车身 / 电池仓 + 奶油色侧板 + 尾灯 + 牌照
  b.box([-0.105, 0.134, -0.315], [0.105, 0.264, -0.07], BODY);
  b.box([-0.109, 0.154, -0.3], [0.109, 0.246, -0.085], CREAM);
  b.box([-0.11, 0.168, -0.26], [-0.109, 0.185, -0.115], CYAN);
  b.box([0.109, 0.168, -0.26], [0.11, 0.185, -0.115], CYAN);
  b.box([-0.046, 0.214, -0.321], [0.046, 0.246, -0.314], RED);
  b.box([-0.042, 0.15, -0.322], [0.042, 0.2, -0.315], PLATE);

  // 坐垫
  b.box([-0.076, 0.258, -0.3], [0.076, 0.298, -0.015], SEAT);
  b.box([-0.058, 0.252, -0.02], [0.058, 0.284, 0.05], SEAT);

  // 后货架 + 尾箱
  b.box([-0.07, 0.262, -0.43], [0.07, 0.276, -0.33], DARK);
  b.box([-0.076, 0.276, -0.452], [0.076, 0.394, -0.335], CREAM);
  b.box([-0.079, 0.326, -0.455], [0.079, 0.344, -0.331], BODY);
  b.box([-0.042, 0.354, -0.457], [0.042, 0.37, -0.451], RED);

  // 前腿挡板 / 车头：外壳 + 内衬 + 前面板 + 灯带 + 大灯
  b.box([-0.088, 0.13, 0.13], [0.088, 0.38, 0.205], BODY);
  b.box([-0.076, 0.15, 0.127], [0.076, 0.36, 0.133], DARK);
  b.box([-0.044, 0.245, 0.122], [0.044, 0.29, 0.128], TRIM);
  b.box([-0.058, 0.158, 0.205], [0.058, 0.318, 0.213], CREAM);
  b.box([-0.052, 0.32, 0.205], [0.052, 0.337, 0.217], CYAN);
  b.box([-0.042, 0.339, 0.203], [0.042, 0.371, 0.219], LAMP);
  // 前叉 + 转向柱
  b.box([-0.06, 0.085, 0.286], [-0.042, 0.235, 0.32], RIM);
  b.box([0.042, 0.085, 0.286], [0.06, 0.235, 0.32], RIM);
  b.box([-0.066, 0.235, 0.19], [-0.046, 0.386, 0.248], TRIM);
  b.box([0.046, 0.235, 0.19], [0.066, 0.386, 0.248], TRIM);
  // 车把立管 + 车把 + 握把 + 仪表
  b.box([-0.026, 0.37, 0.172], [0.026, 0.44, 0.212], DARK);
  b.box([-0.132, 0.43, 0.155], [0.132, 0.456, 0.184], DARK);
  b.box([-0.174, 0.424, 0.148], [-0.126, 0.462, 0.19], GRIP);
  b.box([0.126, 0.424, 0.148], [0.174, 0.462, 0.19], GRIP);
  b.box([-0.038, 0.456, 0.156], [0.038, 0.466, 0.182], CYAN);
  // 后视镜
  b.box([-0.158, 0.456, 0.158], [-0.149, 0.487, 0.167], RIM);
  b.box([0.149, 0.456, 0.158], [0.158, 0.487, 0.167], RIM);
  b.box([-0.19, 0.486, 0.15], [-0.142, 0.514, 0.17], DARK);
  b.box([0.142, 0.486, 0.15], [0.19, 0.514, 0.17], DARK);
  return b.done();
}
const scooterMesh = uploadRaw(makeEbikeMesh());

/* ---------- 主线「星核归位」的模型：星核、光柱、浮空灯台 ---------- */
function addCrystal(b, cx, cy, cz, rx, ry, colA, colB) {
  const top = [cx, cy + ry, cz], bot = [cx, cy - ry, cz];
  const ring = [[cx + rx, cy, cz], [cx, cy, cz + rx], [cx - rx, cy, cz], [cx, cy, cz - rx]];
  const ref = [cx, cy, cz];
  for (let i = 0; i < 4; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % 4];
    b.face(top, p0, p1, i % 2 ? colA : colB, ref);
    b.face(bot, p1, p0, i % 2 ? colB : colA, ref);
  }
}
function makeStoryCoreMesh() {
  const b = miniBuilder(7721);
  const GOLD = hex('#ffe680'), GOLD2 = hex('#fff8d6'), GOLD3 = hex('#ffc94a'), CYAN = hex('#8fe8ff');
  addCrystal(b, 0, 0, 0, 0.15, 0.4, GOLD, GOLD2);
  b.box([-0.34, 0.02, -0.06], [-0.2, 0.16, 0.08], GOLD3);
  b.box([0.22, -0.16, 0.1], [0.34, -0.02, 0.22], CYAN);
  b.box([0.05, -0.06, -0.36], [0.18, 0.08, -0.23], GOLD2);
  return b.done();
}
function makeCoreBeamMesh() {
  const b = miniBuilder(7723);
  const C = hex('#bff3ff');
  const w = 0.085, h = 5.2;
  b.quad([-w, 0, 0], [w, 0, 0], [w, h, 0], [-w, h, 0], C, [0, h * 0.5, 0]);
  b.quad([0, 0, -w], [0, 0, w], [0, h, w], [0, h, -w], C, [0, h * 0.5, 0]);
  return b.done();
}
function makeBeaconMesh() {
  const b = miniBuilder(7731);
  const STONE = hex('#918d86'), STONE2 = hex('#7c7872'), STONE3 = hex('#5f5c58'), MOSS = hex('#6a9c62'), GOLD = hex('#c8a65a');
  b.box([-0.48, 0.0, -0.48], [0.48, 0.13, 0.48], STONE2);
  b.box([-0.36, 0.13, -0.36], [0.36, 0.25, 0.36], STONE);
  b.box([-0.25, 0.25, -0.25], [0.25, 0.38, 0.25], STONE2);
  b.box([-0.14, 0.38, -0.14], [0.14, 0.98, 0.14], STONE);
  b.box([-0.155, 0.52, -0.155], [0.155, 0.56, 0.155], GOLD);
  b.box([-0.155, 0.8, -0.155], [0.155, 0.84, 0.155], GOLD);
  b.box([-0.16, 0.38, -0.16], [0.16, 0.44, 0.16], STONE3);
  b.box([-0.3, 0.98, -0.3], [0.3, 1.07, 0.3], STONE3);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box([sx * 0.24 - 0.035, 1.07, sz * 0.24 - 0.035], [sx * 0.24 + 0.035, 1.3, sz * 0.24 + 0.035], STONE);
  }
  b.box([-0.48, 0.13, 0.3], [-0.3, 0.155, 0.48], MOSS);
  b.box([0.26, 0.13, -0.48], [0.48, 0.155, -0.32], MOSS);
  b.box([-0.09, 0.62, 0.14], [0.09, 0.74, 0.155], STONE3);
  return b.done();
}
function makeBeaconCrystalMesh() {
  const b = miniBuilder(7733);
  addCrystal(b, 0, 0, 0, 0.21, 0.34, hex('#9fe9ff'), hex('#e6fbff'));
  addCrystal(b, 0.19, -0.08, 0.06, 0.06, 0.11, hex('#7fd4ff'), hex('#d2f5ff'));
  addCrystal(b, -0.17, 0.05, -0.09, 0.055, 0.1, hex('#b8f0ff'), hex('#e6fbff'));
  return b.done();
}
function makeBeaconBeamMesh() {
  const b = miniBuilder(7735);
  const C = hex('#bff3ff'), C2 = hex('#8fe0ff');
  const w = 0.16, h = 8.5;
  b.quad([-w, 0, 0], [w, 0, 0], [w * 0.35, h, 0], [-w * 0.35, h, 0], C, [0, h * 0.5, 0]);
  b.quad([0, 0, -w], [0, 0, w], [0, h, w * 0.35], [0, h, -w * 0.35], C2, [0, h * 0.5, 0]);
  return b.done();
}
const storyCoreMesh = uploadRaw(makeStoryCoreMesh());
const coreBeamMesh = uploadRaw(makeCoreBeamMesh());
const beaconMesh = uploadRaw(makeBeaconMesh());
const beaconCrystalMesh = uploadRaw(makeBeaconCrystalMesh());
const beaconBeamMesh = uploadRaw(makeBeaconBeamMesh());

/* ---------- Boss「星蚀巨兽」的模型（暗紫晶石巨兽，胸口星核发光）
   拆成分件：悬浮的下晶簇、躯干、头、左右手臂，方便做呼吸、摆头、抬手、砸地等细节动作 ---------- */
const BOSS_LOWER_PIVOT_Y = 0.68;   // 下晶簇悬挂点（躯干底部）
const BOSS_HEAD_PIVOT_Y = 1.54;    // 脖子
const BOSS_HEAD_PIVOT_Z = 0.02;
const BOSS_SHOULDER_X = 0.62;      // 肩关节
const BOSS_SHOULDER_Y = 1.38;
const BOSS_COL = {
  BODY: hex('#2b2442'), BODY2: hex('#3a3158'), ARMOR: hex('#4e4178'), ARMOR2: hex('#625394'),
  HORN: hex('#d9d3f4'), SPIKE: hex('#7a6bb4'), DARK: hex('#1c172e'),
  CORE1: hex('#ff8be6'), CORE2: hex('#d9b6ff'), EYE: hex('#ffe3ff'), CYAN: hex('#9fe9ff'),
};
// 用世界坐标写零件，自动减去关节枢轴 (ox, oy, oz)，转成零件本地坐标
function bossPartBuilder(seed, ox, oy, oz) {
  const b = miniBuilder(seed);
  const X = (x0, x1, y0, y1, z0, z1, col) => b.box(
    [Math.min(x0, x1) - ox, y0 - oy, Math.min(z0, z1) - oz],
    [Math.max(x0, x1) - ox, y1 - oy, Math.max(z0, z1) - oz], col);
  const C = (cx, cy, cz, rx, ry, colA, colB) => addCrystal(b, cx - ox, cy - oy, cz - oz, rx, ry, colA, colB);
  return { X, C, done: () => b.done() };
}
function makeBossLowerMesh(pal, off) {
  pal = pal || BOSS_COL; off = off || 0;
  const { C, done } = bossPartBuilder(7755 + off, 0, BOSS_LOWER_PIVOT_Y, 0);
  const { BODY, BODY2, HORN, SPIKE, DARK } = pal;
  // 悬浮的晶石簇
  C(0, 0.35, 0, 0.5, 0.55, DARK, BODY2);
  C(-0.42, 0.32, 0.12, 0.16, 0.42, SPIKE, BODY);
  C(0.42, 0.3, -0.1, 0.16, 0.42, SPIKE, BODY);
  C(0.05, 0.18, -0.38, 0.14, 0.36, BODY2, DARK);
  // 外圈漂浮的小晶石（会绕着身体慢慢转）
  C(-0.64, 0.1, -0.24, 0.09, 0.22, SPIKE, HORN);
  C(0.66, 0.18, 0.24, 0.085, 0.2, HORN, SPIKE);
  C(0.16, -0.02, 0.46, 0.1, 0.2, BODY2, SPIKE);
  C(-0.18, -0.08, -0.54, 0.075, 0.17, HORN, BODY2);
  return done();
}
function makeBossLowerGlowMesh(pal, off) {
  pal = pal || BOSS_COL; off = off || 0;
  const { C, done } = bossPartBuilder(7757 + off, 0, BOSS_LOWER_PIVOT_Y, 0);
  const { CORE1, CORE2, CYAN } = pal;
  C(0, 0.1, 0.44, 0.075, 0.12, CORE1, CYAN);
  C(-0.68, 0.04, 0.1, 0.038, 0.085, CYAN, CORE2);
  C(0.52, 0.02, -0.4, 0.038, 0.085, CORE2, CORE1);
  return done();
}
function makeBossBodyMesh(pal, off) {
  pal = pal || BOSS_COL; off = off || 0;
  const { X, C, done } = bossPartBuilder(7751 + off, 0, 0, 0);
  const { BODY, BODY2, ARMOR, ARMOR2, HORN, SPIKE, DARK } = pal;
  // 躯干
  X(-0.56, 0.56, 0.68, 1.52, -0.36, 0.36, BODY);
  X(-0.44, 0.44, 0.82, 1.3, 0.36, 0.46, ARMOR);
  X(-0.22, 0.22, 0.9, 1.22, 0.46, 0.49, DARK);
  X(-0.6, 0.6, 1.34, 1.52, -0.4, 0.4, ARMOR2);
  X(-0.3, 0.3, 0.7, 0.86, 0.34, 0.44, ARMOR2); // 腰部护甲
  // 肩甲、肩刺、肋部晶石
  for (const s of [-1, 1]) {
    X(s * 0.56, s * 0.98, 1.02, 1.46, -0.32, 0.32, ARMOR);
    X(s * 0.66, s * 0.9, 1.42, 1.6, -0.24, 0.24, ARMOR2);
    C(s * 0.8, 1.82, 0.02, 0.1, 0.28, SPIKE, HORN);
    C(s * 0.86, 1.32, 0.28, 0.07, 0.15, SPIKE, HORN);
    C(s * 0.5, 1.02, 0.3, 0.075, 0.15, SPIKE, BODY2);
  }
  // 背后晶体
  C(0, 1.62, -0.44, 0.22, 0.5, SPIKE, BODY2);
  C(-0.38, 1.5, -0.4, 0.12, 0.3, BODY2, SPIKE);
  C(0.38, 1.5, -0.4, 0.12, 0.3, BODY2, SPIKE);
  return done();
}
function makeBossBodyGlowMesh(pal, off) {
  pal = pal || BOSS_COL; off = off || 0;
  const { X, C, done } = bossPartBuilder(7753 + off, 0, 0, 0);
  const { CORE1, CORE2, CYAN } = pal;
  // 胸口星核 + 向下延伸的发光裂纹
  C(0, 1.06, 0.5, 0.17, 0.2, CORE1, CORE2);
  X(-0.03, 0.03, 0.84, 0.95, 0.492, 0.505, CYAN);
  X(-0.13, -0.05, 0.88, 0.92, 0.492, 0.505, CORE2);
  X(0.05, 0.12, 0.84, 0.88, 0.492, 0.505, CORE1);
  return done();
}
function makeBossHeadMesh(pal, off) {
  pal = pal || BOSS_COL; off = off || 0;
  const { X, C, done } = bossPartBuilder(7761 + off, 0, BOSS_HEAD_PIVOT_Y, BOSS_HEAD_PIVOT_Z);
  const { BODY, ARMOR, ARMOR2, HORN, SPIKE, DARK } = pal;
  // 头 + 护甲
  X(-0.32, 0.32, 1.55, 1.98, -0.16, 0.32, BODY);
  X(-0.24, 0.24, 1.58, 1.8, 0.32, 0.42, ARMOR);
  X(-0.18, 0.18, 1.84, 2.06, -0.02, 0.26, ARMOR2);
  // 眉骨、下巴、脸颊甲片
  X(-0.3, 0.3, 1.9, 1.97, 0.28, 0.44, ARMOR2);
  X(-0.16, 0.16, 1.5, 1.62, 0.14, 0.38, DARK);
  for (const s of [-1, 1]) {
    X(s * 0.3, s * 0.42, 1.7, 1.96, -0.04, 0.2, ARMOR);
    C(s * 0.38, 1.86, 0.05, 0.055, 0.16, SPIKE, HORN);
    C(s * 0.2, 1.56, 0.36, 0.045, 0.12, HORN, SPIKE);
  }
  // 双角
  C(-0.24, 2.18, 0.08, 0.08, 0.3, HORN, SPIKE);
  C(0.24, 2.18, 0.08, 0.08, 0.3, HORN, SPIKE);
  return done();
}
function makeBossHeadGlowMesh(pal, off) {
  pal = pal || BOSS_COL; off = off || 0;
  const { X, C, done } = bossPartBuilder(7763 + off, 0, BOSS_HEAD_PIVOT_Y, BOSS_HEAD_PIVOT_Z);
  const { CORE1, CORE2, EYE, CYAN } = pal;
  X(-0.2, -0.07, 1.78, 1.87, 0.42, 0.46, EYE);
  X(0.07, 0.2, 1.78, 1.87, 0.42, 0.46, EYE);
  X(-0.11, 0.11, 1.6, 1.66, 0.422, 0.442, CORE1); // 嘴里透出的光
  C(-0.42, 2.28, 0.06, 0.055, 0.12, CYAN, CORE2);
  C(0.42, 2.28, 0.06, 0.055, 0.12, CYAN, CORE2);
  C(0, 2.42, 0.04, 0.07, 0.15, CORE1, CYAN);
  return done();
}
function makeBossArmMesh(s, pal, off) {
  pal = pal || BOSS_COL; off = off || 0;
  const { X, C, done } = bossPartBuilder((s > 0 ? 7765 : 7767) + off, s * BOSS_SHOULDER_X, BOSS_SHOULDER_Y, 0);
  const { BODY2, ARMOR, ARMOR2, HORN, SPIKE, DARK } = pal;
  X(s * 0.9, s * 1.2, 0.72, 1.22, -0.22, 0.22, BODY2);    // 上臂
  X(s * 0.86, s * 1.24, 1.1, 1.24, -0.25, 0.25, ARMOR2);  // 臂环
  X(s * 0.95, s * 1.3, 0.36, 0.76, -0.26, 0.3, ARMOR);    // 前臂
  X(s * 0.98, s * 1.32, 0.36, 0.46, -0.28, 0.32, ARMOR2); // 腕甲
  X(s * 1.0, s * 1.28, 0.18, 0.38, -0.18, 0.42, DARK);    // 拳头
  X(s * 1.02, s * 1.1, 0.16, 0.3, 0.42, 0.56, HORN);      // 指爪
  X(s * 1.12, s * 1.2, 0.16, 0.3, 0.42, 0.58, HORN);
  X(s * 1.21, s * 1.29, 0.16, 0.3, 0.42, 0.54, HORN);
  C(s * 0.78, 0.86, -0.28, 0.07, 0.2, SPIKE, HORN);       // 肘部晶刺
  return done();
}
function makeBossArmGlowMesh(s, pal, off) {
  pal = pal || BOSS_COL; off = off || 0;
  const { X, done } = bossPartBuilder((s > 0 ? 7769 : 7771) + off, s * BOSS_SHOULDER_X, BOSS_SHOULDER_Y, 0);
  const { CORE1, CORE2, CYAN } = pal;
  X(s * 1.02, s * 1.2, 0.54, 0.6, 0.296, 0.316, CYAN);   // 前臂符文
  X(s * 1.04, s * 1.18, 0.66, 0.7, 0.296, 0.316, CORE1);
  X(s * 1.06, s * 1.22, 0.25, 0.31, 0.42, 0.45, CORE2);  // 拳头星核
  return done();
}
function makeBigBeamMesh() {
  const b = miniBuilder(7755);
  const C = hex('#d8f8ff'), C2 = hex('#9fe9ff');
  const w = 0.55, wt = 0.2, h = 22;
  b.quad([-w, 0, 0], [w, 0, 0], [wt, h, 0], [-wt, h, 0], C, [0, h * 0.5, 0]);
  b.quad([0, 0, -w], [0, 0, w], [0, h, wt], [0, h, -wt], C2, [0, h * 0.5, 0]);
  return b.done();
}
// 火云巨兽的配色（火系列）：黑曜石身体、熔岩护甲、亮橙星核与眼睛
const BOSS_COL_FIRE = {
  BODY: hex('#3a1210'), BODY2: hex('#562019'), ARMOR: hex('#7e2a12'), ARMOR2: hex('#b04a1c'),
  HORN: hex('#ffe2a8'), SPIKE: hex('#d35f1f'), DARK: hex('#240b09'),
  CORE1: hex('#ff8a2e'), CORE2: hex('#ffd36b'), EYE: hex('#fff4c8'), CYAN: hex('#ff4a22'),
};
function makeBossMeshSet(pal, off) {
  return {
    body: uploadRaw(makeBossBodyMesh(pal, off)), bodyGlow: uploadRaw(makeBossBodyGlowMesh(pal, off)),
    lower: uploadRaw(makeBossLowerMesh(pal, off)), lowerGlow: uploadRaw(makeBossLowerGlowMesh(pal, off)),
    head: uploadRaw(makeBossHeadMesh(pal, off)), headGlow: uploadRaw(makeBossHeadGlowMesh(pal, off)),
    armR: uploadRaw(makeBossArmMesh(1, pal, off)), armL: uploadRaw(makeBossArmMesh(-1, pal, off)),
    armGlowR: uploadRaw(makeBossArmGlowMesh(1, pal, off)), armGlowL: uploadRaw(makeBossArmGlowMesh(-1, pal, off)),
  };
}
const bossMesh1 = makeBossMeshSet(BOSS_COL, 0);
const bossMesh2 = makeBossMeshSet(BOSS_COL_FIRE, 100);
const bigBeamMesh = uploadRaw(makeBigBeamMesh());

/* ---------- v6.1：第二维度「蚀星维度」、传送石碑与 Boss 技能特效模型 ---------- */
function makeArenaMesh() {
  const b = miniBuilder(9101);
  const rnd = rng(9102);
  const S = 28;
  const TOP = hex('#2b2239'), TOP2 = hex('#352b49'), TOP3 = hex('#40345a'), RIM = hex('#1a1424');
  const ROCK = hex('#231a31'), ROCK2 = hex('#191222'), ROCK3 = hex('#302445');
  const R = ARENA_R + 0.35;
  const ring = (rad, y, jitter) => {
    const arr = [];
    for (let i = 0; i < S; i++) {
      const a = (i / S) * Math.PI * 2;
      const rr = rad * (1 + (jitter ? (rnd() - 0.5) * 0.035 : 0));
      arr.push([Math.cos(a) * rr, y, Math.sin(a) * rr]);
    }
    return arr;
  };
  const r1 = ring(2.9, 0, false), r2 = ring(5.9, 0, false), r3 = ring(R, 0, true);
  const center = [0, 0, 0], refDown = [0, -1.5, 0];
  for (let i = 0; i < S; i++) {
    const j = (i + 1) % S;
    b.face(center, r1[i], r1[j], vary(i % 2 ? TOP2 : TOP, rnd, 0.05), refDown);
    b.quad(r1[i], r1[j], r2[j], r2[i], vary(i % 3 === 0 ? TOP3 : TOP2, rnd, 0.05), refDown);
    b.quad(r2[i], r2[j], r3[j], r3[i], vary(i % 2 ? TOP : TOP2, rnd, 0.06), refDown);
  }
  const e1 = ring(R, -0.35, true), e2 = ring(R * 0.94, -0.8, true), e3 = ring(R * 0.72, -1.8, true), e4 = ring(R * 0.4, -3.0, true);
  for (let i = 0; i < S; i++) {
    const j = (i + 1) % S;
    b.quad(r3[i], r3[j], e1[j], e1[i], vary(RIM, rnd, 0.06), [0, -1, 0]);
    b.quad(e1[i], e1[j], e2[j], e2[i], vary(ROCK, rnd, 0.07), [0, -1, 0]);
    b.quad(e2[i], e2[j], e3[j], e3[i], vary(ROCK2, rnd, 0.07), [0, -1, 0]);
    b.quad(e3[i], e3[j], e4[j], e4[i], vary(ROCK3, rnd, 0.08), [0, -1, 0]);
    b.face(e4[i], e4[j], [0, -4.6, 0], vary(ROCK2, rnd, 0.08), [0, -2, 0]);
  }
  const pillarInfo = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.22;
    const px = Math.cos(a) * (R - 0.15), pz = Math.sin(a) * (R - 0.15);
    const h = 1.5 + (k % 3) * 0.45;
    b.box([px - 0.28, 0, pz - 0.28], [px + 0.28, h, pz + 0.28], vary(ROCK3, rnd, 0.08));
    b.box([px - 0.4, h, pz - 0.4], [px + 0.4, h + 0.18, pz + 0.4], vary(ROCK, rnd, 0.08));
    pillarInfo.push({ x: px, z: pz, y: h + 0.62 });
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + 0.17;
    const rr = 12.2 + (rnd() - 0.5) * 3.2;
    const yy = -2.4 + (rnd() - 0.5) * 4.2;
    const sc = 0.35 + rnd() * 0.55;
    addCrystal(b, Math.cos(a) * rr, yy, Math.sin(a) * rr, sc * 0.55, sc, vary(ROCK2, rnd, 0.1), vary(ROCK3, rnd, 0.12));
  }
  return { mesh: b.done(), pillars: pillarInfo };
}
function makeArenaGlowMesh(pillars) {
  const b = miniBuilder(9103);
  const rnd = rng(9104);
  for (const p of pillars) {
    addCrystal(b, p.x, p.y, p.z, 0.2, 0.5, hex('#8a4bff'), hex('#e3c8ff'));
    addCrystal(b, p.x + 0.18, p.y - 0.1, p.z + 0.08, 0.06, 0.13, hex('#ff9be8'), hex('#ffe6ff'));
  }
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.1;
    const rr = 4.4 + rnd() * 1.1;
    addCrystal(b, Math.cos(a) * rr, 0.06, Math.sin(a) * rr, 0.06, 0.09, hex('#ff8dde'), hex('#ffd6ff'));
  }
  return b.done();
}
function makeArenaRuneMesh() {
  const b = miniBuilder(9105);
  const C = hex('#b07bff'), C2 = hex('#ff8de0');
  const ref = [0, -1, 0];
  const S = 40;
  for (const [rad, w, col] of [[6.15, 0.11, C], [2.25, 0.07, C2], [3.2, 0.035, C2]]) {
    for (let i = 0; i < S; i++) {
      const a0 = (i / S) * Math.PI * 2, a1 = ((i + 1) / S) * Math.PI * 2;
      const i0 = [Math.cos(a0) * (rad - w), 0, Math.sin(a0) * (rad - w)];
      const i1 = [Math.cos(a1) * (rad - w), 0, Math.sin(a1) * (rad - w)];
      const o0 = [Math.cos(a0) * (rad + w), 0, Math.sin(a0) * (rad + w)];
      const o1 = [Math.cos(a1) * (rad + w), 0, Math.sin(a1) * (rad + w)];
      b.quad(i0, i1, o1, o0, col, ref);
    }
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const x0 = Math.cos(a) * 2.45, z0 = Math.sin(a) * 2.45;
    const x1 = Math.cos(a) * 5.95, z1 = Math.sin(a) * 5.95;
    const nx = -Math.sin(a) * 0.045, nz = Math.cos(a) * 0.045;
    b.quad([x0 + nx, 0, z0 + nz], [x1 + nx, 0, z1 + nz], [x1 - nx, 0, z1 - nz], [x0 - nx, 0, z0 - nz], C, ref);
  }
  return b.done();
}
function makeWarpSteleMesh() {
  const b = miniBuilder(9111);
  const STONE = hex('#6f6a78'), STONE2 = hex('#55505f'), DARK = hex('#2e2a38');
  b.box([-0.44, 0, -0.32], [0.44, 0.16, 0.32], STONE2);
  b.box([-0.3, 0.16, -0.2], [0.3, 0.26, 0.2], DARK);
  b.box([-0.24, 0.26, -0.13], [0.24, 1.35, 0.13], STONE);
  b.box([-0.2, 1.35, -0.1], [0.2, 1.48, 0.1], STONE2);
  b.box([-0.2, 1.48, -0.1], [-0.08, 1.64, 0.1], STONE);
  b.box([0.08, 1.48, -0.1], [0.2, 1.57, 0.1], STONE2);
  return b.done();
}
function makeWarpSteleGlowMesh() {
  const b = miniBuilder(9113);
  const P = hex('#b787ff'), P2 = hex('#e8d4ff'), C = hex('#8fe6ff');
  b.box([-0.12, 0.55, 0.13], [0.12, 0.6, 0.16], P);
  b.box([-0.03, 0.64, 0.13], [0.03, 0.98, 0.16], P2);
  b.box([-0.1, 1.0, 0.13], [0.1, 1.05, 0.16], P);
  b.box([-0.1, 0.8, 0.13], [0.1, 0.84, 0.16], P);
  addCrystal(b, 0, 1.88, 0, 0.16, 0.32, P, C);
  addCrystal(b, 0.22, 1.7, 0.04, 0.05, 0.11, C, P2);
  addCrystal(b, -0.2, 1.74, -0.03, 0.045, 0.1, P, P2);
  return b.done();
}
function makeRingMesh(colorHex, inner) {
  const b = miniBuilder(9201);
  const S = 22, c = hex(colorHex), ref = [0, -1, 0];
  const rIn = inner == null ? 0.82 : inner;
  for (let i = 0; i < S; i++) {
    const a0 = (i / S) * Math.PI * 2, a1 = ((i + 1) / S) * Math.PI * 2;
    const i0 = [Math.cos(a0) * rIn, 0, Math.sin(a0) * rIn], i1 = [Math.cos(a1) * rIn, 0, Math.sin(a1) * rIn];
    const o0 = [Math.cos(a0), 0, Math.sin(a0)], o1 = [Math.cos(a1), 0, Math.sin(a1)];
    b.quad(i0, i1, o1, o0, c, ref);
  }
  return b.done();
}
function makeDiscMesh(colorHex) {
  const b = miniBuilder(9203);
  const S = 24, c = hex(colorHex), ref = [0, -1, 0];
  for (let i = 0; i < S; i++) {
    const a0 = (i / S) * Math.PI * 2, a1 = ((i + 1) / S) * Math.PI * 2;
    b.face([0, 0, 0], [Math.cos(a0), 0, Math.sin(a0)], [Math.cos(a1), 0, Math.sin(a1)], c, ref);
  }
  return b.done();
}
function makeSlashMesh(c1, c2) {
  const b = miniBuilder(9211);
  const A = hex(c1), B = hex(c2), ref = [0, 0, -1];
  const n = 12, a0 = -0.95, a1 = 0.95;
  for (let i = 0; i < n; i++) {
    const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n;
    const ri0 = [Math.cos(t0) * 0.5, Math.sin(t0) * 0.5, 0], ri1 = [Math.cos(t1) * 0.5, Math.sin(t1) * 0.5, 0];
    const ro0 = [Math.cos(t0) * 1.62, Math.sin(t0) * 1.62, 0], ro1 = [Math.cos(t1) * 1.62, Math.sin(t1) * 1.62, 0];
    b.quad(ri0, ri1, ro1, ro0, i % 2 ? A : B, ref);
  }
  return b.done();
}
function makeSparkMesh(c1, c2) {
  const b = miniBuilder(9221);
  addCrystal(b, 0, 0, 0, 0.42, 0.6, hex(c1), hex(c2));
  return b.done();
}
function makeMeteorRockMesh() {
  const b = miniBuilder(9301);
  const D = hex('#2a1638'), D2 = hex('#45265f'), G = hex('#ff9a3c');
  addCrystal(b, 0, 0, 0, 0.42, 0.52, D2, D);
  addCrystal(b, 0.3, 0.2, 0.14, 0.18, 0.22, D, D2);
  addCrystal(b, -0.26, -0.16, -0.12, 0.2, 0.24, D2, D);
  addCrystal(b, 0.06, -0.34, 0.2, 0.14, 0.18, D, D2);
  addCrystal(b, -0.12, 0.3, -0.2, 0.12, 0.16, D, D2);
  addCrystal(b, 0.1, 0.05, 0.34, 0.14, 0.3, G, hex('#ffe6a8'));
  return b.done();
}
function makeMeteorGlowMesh() {
  const b = miniBuilder(9303);
  addCrystal(b, 0, 0, 0, 0.27, 0.38, hex('#ff8a2c'), hex('#ffe9a8'));
  addCrystal(b, 0.26, 0.18, 0.16, 0.08, 0.15, hex('#ffc65a'), hex('#fff4c8'));
  addCrystal(b, -0.2, -0.18, -0.1, 0.07, 0.12, hex('#ff7a3a'), hex('#ffd58a'));
  return b.done();
}
function makeCrackMesh() {
  const b = miniBuilder(9311);
  const rnd = rng(9312);
  const S = 16, ref = [0, -1, 0], c = hex('#0b0613');
  const outer = [];
  for (let i = 0; i < S; i++) {
    const a = (i / S) * Math.PI * 2;
    const r = (i % 2 ? 0.58 : 1) * (0.72 + rnd() * 0.34);
    outer.push([Math.cos(a) * r, 0, Math.sin(a) * r]);
  }
  for (let i = 0; i < S; i++) b.face([0, 0, 0], outer[i], outer[(i + 1) % S], c, ref);
  return b.done();
}
function makeAuraMesh(colorHex) {
  const b = miniBuilder(9321);
  const S = 18, c = hex(colorHex);
  for (let i = 0; i < S; i++) {
    const a0 = (i / S) * Math.PI * 2, a1 = ((i + 1) / S) * Math.PI * 2;
    const b0 = [Math.cos(a0), 0, Math.sin(a0)], b1 = [Math.cos(a1), 0, Math.sin(a1)];
    const t0 = [Math.cos(a0) * 0.72, 3.2, Math.sin(a0) * 0.72], t1 = [Math.cos(a1) * 0.72, 3.2, Math.sin(a1) * 0.72];
    b.quad(b0, b1, t1, t0, c, [0, 1.5, 0]);
  }
  return b.done();
}
function makeChargeLineMesh(colorHex) {
  const b = miniBuilder(9331);
  const c = hex(colorHex), ref = [0, 1, 0];
  // 局部 +z 从 0 到 1，宽 1
  b.quad([-0.5, 0, 0], [0.5, 0, 0], [0.5, 0, 1], [-0.5, 0, 1], c, ref);
  return b.done();
}
const arenaBuilt = makeArenaMesh();
const arenaMesh = uploadRaw(arenaBuilt.mesh);
const arenaGlowMesh = uploadRaw(makeArenaGlowMesh(arenaBuilt.pillars));
const arenaRuneMesh = uploadRaw(makeArenaRuneMesh());
const warpSteleMesh = uploadRaw(makeWarpSteleMesh());
const warpSteleGlowMesh = uploadRaw(makeWarpSteleGlowMesh());
const fxRingMesh = {
  purple: uploadRaw(makeRingMesh('#b07bff')),
  pink: uploadRaw(makeRingMesh('#ff7ad9')),
  orange: uploadRaw(makeRingMesh('#ffb14d')),
  cyan: uploadRaw(makeRingMesh('#7fe7ff')),
  red: uploadRaw(makeRingMesh('#ff5a66')),
  white: uploadRaw(makeRingMesh('#f4f0ff')),
};
const fxDiscMesh = {
  red: uploadRaw(makeDiscMesh('#ff3d55')),
  orange: uploadRaw(makeDiscMesh('#ff9a3c')),
  purple: uploadRaw(makeDiscMesh('#9b5cff')),
};
const fxSlashMesh = {
  pink: uploadRaw(makeSlashMesh('#ff8ce6', '#ffe6ff')),
  purple: uploadRaw(makeSlashMesh('#b07bff', '#f1e4ff')),
  orange: uploadRaw(makeSlashMesh('#ffb347', '#ffefc0')),
  red: uploadRaw(makeSlashMesh('#ff5a2e', '#ffd0a0')),
};
const fxSparkMesh = {
  orange: uploadRaw(makeSparkMesh('#ff8a2c', '#fff0b0')),
  pink: uploadRaw(makeSparkMesh('#ff6bd6', '#ffe2ff')),
  purple: uploadRaw(makeSparkMesh('#9d63ff', '#efe0ff')),
  cyan: uploadRaw(makeSparkMesh('#6fe4ff', '#e8fdff')),
  white: uploadRaw(makeSparkMesh('#fff0c4', '#ffffff')),
  red: uploadRaw(makeSparkMesh('#ff4d5a', '#ffd0d4')),
};
const fxMeteorRockMesh = uploadRaw(makeMeteorRockMesh());
const fxMeteorGlowMesh = uploadRaw(makeMeteorGlowMesh());
const fxCrackMesh = uploadRaw(makeCrackMesh());
const fxAuraPurple = uploadRaw(makeAuraMesh('#a45cff'));
const fxAuraOrange = uploadRaw(makeAuraMesh('#ff9940'));
const fxChargeLineMesh = uploadRaw(makeChargeLineMesh('#ff8a4d'));
const fxChargeLinePurple = uploadRaw(makeChargeLineMesh('#b07bff'));
const fxChargeLinePink = uploadRaw(makeChargeLineMesh('#ff7ad9'));
const fxChargeLineRed = uploadRaw(makeChargeLineMesh('#ff5a2e'));
const ARENA_ENV = {
  top: [0.035, 0.012, 0.075], horizon: [0.19, 0.055, 0.3],
  sunColor: [0.95, 0.38, 1.0], sunPos: [0.5, 0.6], sunSize: 0.12, stars: 1.0,
  lightDir: [-0.35, 0.72, 0.45], lightColor: [0.62, 0.4, 0.85],
  skyAmbient: [0.38, 0.28, 0.55], groundAmbient: [0.22, 0.15, 0.3],
  windowGlow: 0.3, fog: [0.07, 0.025, 0.12],
};
/* ---------- v6.2：第三维度「火云维度」场景（火系列：熔岩战场、火柱、余烬） ---------- */
const ARENA2_ENV = {
  top: [0.085, 0.016, 0.012], horizon: [0.42, 0.1, 0.03],
  sunColor: [1.0, 0.55, 0.22], sunPos: [0.5, 0.44], sunSize: 0.2, stars: 0.25,
  lightDir: [-0.3, 0.66, 0.5], lightColor: [0.95, 0.5, 0.3],
  skyAmbient: [0.5, 0.27, 0.19], groundAmbient: [0.3, 0.13, 0.08],
  windowGlow: 0.45, fog: [0.2, 0.05, 0.018],
};
function makeFireArenaMesh() {
  const b = miniBuilder(9401);
  const rnd = rng(9402);
  const S = 28;
  const TOP = hex('#2a1310'), TOP2 = hex('#3a1b13'), TOP3 = hex('#4c2416'), RIM = hex('#1a0c0a');
  const ROCK = hex('#2b120e'), ROCK2 = hex('#1a0908'), ROCK3 = hex('#401a10');
  const R = ARENA_R + 0.35;
  const ring = (rad, y, jitter) => {
    const arr = [];
    for (let i = 0; i < S; i++) {
      const a = (i / S) * Math.PI * 2;
      const rr = rad * (1 + (jitter ? (rnd() - 0.5) * 0.035 : 0));
      arr.push([Math.cos(a) * rr, y, Math.sin(a) * rr]);
    }
    return arr;
  };
  const r1 = ring(2.9, 0, false), r2 = ring(5.9, 0, false), r3 = ring(R, 0, true);
  const center = [0, 0, 0], refDown = [0, -1.5, 0];
  for (let i = 0; i < S; i++) {
    const j = (i + 1) % S;
    b.face(center, r1[i], r1[j], vary(i % 2 ? TOP2 : TOP, rnd, 0.05), refDown);
    b.quad(r1[i], r1[j], r2[j], r2[i], vary(i % 3 === 0 ? TOP3 : TOP2, rnd, 0.05), refDown);
    b.quad(r2[i], r2[j], r3[j], r3[i], vary(i % 2 ? TOP : TOP2, rnd, 0.06), refDown);
  }
  const e1 = ring(R, -0.35, true), e2 = ring(R * 0.94, -0.8, true), e3 = ring(R * 0.72, -1.8, true), e4 = ring(R * 0.4, -3.0, true);
  for (let i = 0; i < S; i++) {
    const j = (i + 1) % S;
    b.quad(r3[i], r3[j], e1[j], e1[i], vary(RIM, rnd, 0.06), [0, -1, 0]);
    b.quad(e1[i], e1[j], e2[j], e2[i], vary(ROCK, rnd, 0.07), [0, -1, 0]);
    b.quad(e2[i], e2[j], e3[j], e3[i], vary(ROCK2, rnd, 0.07), [0, -1, 0]);
    b.quad(e3[i], e3[j], e4[j], e4[i], vary(ROCK3, rnd, 0.08), [0, -1, 0]);
    b.face(e4[i], e4[j], [0, -4.6, 0], vary(ROCK2, rnd, 0.08), [0, -2, 0]);
  }
  const pillarInfo = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.22;
    const px = Math.cos(a) * (R - 0.15), pz = Math.sin(a) * (R - 0.15);
    const h = 1.6 + (k % 3) * 0.5;
    b.box([px - 0.3, 0, pz - 0.3], [px + 0.3, h, pz + 0.3], vary(ROCK3, rnd, 0.08));
    b.box([px - 0.42, h, pz - 0.42], [px + 0.42, h + 0.2, pz + 0.42], vary(ROCK, rnd, 0.08));
    pillarInfo.push({ x: px, z: pz, y: h + 0.66 });
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + 0.17;
    const rr = 12.2 + (rnd() - 0.5) * 3.2;
    const yy = -2.4 + (rnd() - 0.5) * 4.2;
    const sc = 0.35 + rnd() * 0.55;
    addCrystal(b, Math.cos(a) * rr, yy, Math.sin(a) * rr, sc * 0.55, sc, vary(ROCK2, rnd, 0.1), vary(ROCK3, rnd, 0.12));
  }
  return { mesh: b.done(), pillars: pillarInfo };
}
function makeFireArenaGlowMesh(pillars) {
  const b = miniBuilder(9403);
  const rnd = rng(9404);
  for (const p of pillars) {
    addCrystal(b, p.x, p.y, p.z, 0.22, 0.55, hex('#ff6a1e'), hex('#ffe0a0'));
    addCrystal(b, p.x + 0.2, p.y - 0.12, p.z + 0.08, 0.07, 0.15, hex('#ffd36b'), hex('#fff4d0'));
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.1;
    const rr = 4.2 + rnd() * 1.3;
    addCrystal(b, Math.cos(a) * rr, 0.06, Math.sin(a) * rr, 0.065, 0.1, hex('#ff7a2a'), hex('#ffd36b'));
  }
  return b.done();
}
function makeFireRuneMesh() {
  const b = miniBuilder(9405);
  const C = hex('#ff8a2a'), C2 = hex('#ffd36b');
  const ref = [0, -1, 0];
  const S = 40;
  for (const [rad, w, col] of [[6.15, 0.11, C], [2.25, 0.07, C2], [3.2, 0.035, C2]]) {
    for (let i = 0; i < S; i++) {
      const a0 = (i / S) * Math.PI * 2, a1 = ((i + 1) / S) * Math.PI * 2;
      const i0 = [Math.cos(a0) * (rad - w), 0, Math.sin(a0) * (rad - w)];
      const i1 = [Math.cos(a1) * (rad - w), 0, Math.sin(a1) * (rad - w)];
      const o0 = [Math.cos(a0) * (rad + w), 0, Math.sin(a0) * (rad + w)];
      const o1 = [Math.cos(a1) * (rad + w), 0, Math.sin(a1) * (rad + w)];
      b.quad(i0, i1, o1, o0, col, ref);
    }
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const x0 = Math.cos(a) * 2.45, z0 = Math.sin(a) * 2.45;
    const x1 = Math.cos(a) * 5.95, z1 = Math.sin(a) * 5.95;
    const nx = -Math.sin(a) * 0.045, nz = Math.cos(a) * 0.045;
    b.quad([x0 + nx, 0, z0 + nz], [x1 + nx, 0, z1 + nz], [x1 - nx, 0, z1 - nz], [x0 - nx, 0, z0 - nz], C, ref);
  }
  return b.done();
}
function makeLavaRingMesh() {
  const b = miniBuilder(9407);
  const rnd = rng(9408);
  const C1 = hex('#ff5a14'), C2 = hex('#ffc24a'), C3 = hex('#b3260c');
  const ref = [0, -1, 0];
  const S = 36;
  for (let i = 0; i < S; i++) {
    const a0 = (i / S) * Math.PI * 2, a1 = ((i + 1) / S) * Math.PI * 2;
    const r0 = ARENA_R + 0.28, r1 = ARENA_R + 1.65 + Math.sin(i * 1.7) * 0.28;
    b.quad(
      [Math.cos(a0) * r0, -0.08, Math.sin(a0) * r0], [Math.cos(a1) * r0, -0.08, Math.sin(a1) * r0],
      [Math.cos(a1) * r1, -0.18, Math.sin(a1) * r1], [Math.cos(a0) * r1, -0.18, Math.sin(a0) * r1],
      vary(i % 2 ? C1 : C3, rnd, 0.16), ref
    );
  }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.3;
    const r0 = 2.35 + (k % 3) * 0.55, r1 = 6.6 + (k % 2) * 0.8;
    const x0 = Math.cos(a) * r0, z0 = Math.sin(a) * r0;
    const x1 = Math.cos(a + 0.22) * r1, z1 = Math.sin(a + 0.22) * r1;
    const nx = -Math.sin(a) * 0.07, nz = Math.cos(a) * 0.07;
    b.quad([x0 + nx, 0.014, z0 + nz], [x1 + nx, 0.014, z1 + nz], [x1 - nx, 0.014, z1 - nz], [x0 - nx, 0.014, z0 - nz], C2, ref);
  }
  return b.done();
}
function makePortalMesh() {
  const b = miniBuilder(9501);
  const STONE = hex('#4b4558'), STONE2 = hex('#3a3546'), GOLD = hex('#ffb347');
  b.box([-0.5, 0, -0.3], [0.5, 0.12, 0.3], STONE2);
  b.box([-0.46, 0.12, -0.16], [-0.3, 1.0, 0.16], STONE);
  b.box([0.3, 0.12, -0.16], [0.46, 1.0, 0.16], STONE);
  b.box([-0.5, 1.0, -0.18], [0.5, 1.16, 0.18], STONE2);
  b.box([-0.3, 0.16, 0.165], [-0.26, 0.92, 0.18], GOLD);
  b.box([0.26, 0.16, 0.165], [0.3, 0.92, 0.18], GOLD);
  addCrystal(b, -0.38, 1.34, 0, 0.07, 0.17, GOLD, hex('#ffe6a8'));
  addCrystal(b, 0.38, 1.34, 0, 0.07, 0.17, GOLD, hex('#ffe6a8'));
  return b.done();
}
function makePortalGlowMesh() {
  const b = miniBuilder(9503);
  const C1 = hex('#ff7a2e'), C2 = hex('#ffd36b'), C3 = hex('#fff4d0');
  addCrystal(b, 0, 0.58, 0, 0.25, 0.36, C1, C2);
  addCrystal(b, 0.14, 0.5, 0.06, 0.08, 0.15, C2, C3);
  addCrystal(b, -0.13, 0.68, -0.04, 0.07, 0.13, C1, C2);
  return b.done();
}
function makeForgeMesh() {
  const b = miniBuilder(9505);
  const STONE = hex('#5d534e'), STONE2 = hex('#463d3a'), DARK = hex('#2a2221'), IRON = hex('#3b3b44'), GOLD = hex('#ffb347');
  b.box([-0.46, 0, -0.42], [0.46, 0.16, 0.42], STONE2);
  b.box([-0.36, 0.16, -0.3], [0.36, 0.62, 0.16], STONE);
  b.box([-0.42, 0.62, -0.34], [0.42, 0.74, 0.22], STONE2);
  b.box([-0.2, 0.26, 0.16], [0.2, 0.46, 0.19], DARK);
  b.box([-0.26, 0.5, 0.02], [0.26, 0.56, 0.3], IRON);
  b.box([-0.16, 0.56, 0.08], [0.16, 0.6, 0.24], GOLD);
  // 小烟囱
  b.box([0.24, 0.74, -0.26], [0.36, 1.02, -0.14], STONE2);
  // 铁砧尖角
  b.box([0.3, 0.56, 0.0], [0.52, 0.7, 0.16], IRON);
  return b.done();
}
function makeForgeGlowMesh() {
  const b = miniBuilder(9507);
  const C1 = hex('#ff7a2e'), C2 = hex('#ffd36b'), C3 = hex('#fff4d0');
  addCrystal(b, 0, 0.74, 0.1, 0.13, 0.16, C1, C2);
  addCrystal(b, 0.3, 1.14, -0.2, 0.04, 0.08, C2, C3);
  b.box([-0.15, 0.3, 0.19], [0.15, 0.42, 0.21], C1);
  return b.done();
}
const fireArenaBuilt = makeFireArenaMesh();
const fireArenaMesh = uploadRaw(fireArenaBuilt.mesh);
const fireArenaGlowMesh = uploadRaw(makeFireArenaGlowMesh(fireArenaBuilt.pillars));
const fireArenaRuneMesh = uploadRaw(makeFireRuneMesh());
const lavaRingMesh = uploadRaw(makeLavaRingMesh());
const portalMesh = uploadRaw(makePortalMesh());
const portalGlowMesh = uploadRaw(makePortalGlowMesh());
const forgeMesh = uploadRaw(makeForgeMesh());
const forgeGlowMesh = uploadRaw(makeForgeGlowMesh());
COLLIDERS.push({ x: WORKBENCH.x, z: WORKBENCH.z, r: 0.5 });
INTERACTABLES.push({
  x: WORKBENCH.x, z: WORKBENCH.z, r: 1.2,
  label: () => '使用工作台',
  act: () => { openCraftPanel(); },
});

// 工作台旁边的「无限食物箱」：里面食物取之不尽
{
  const cx = -5.25, cz = -2.0;
  const cy = terrainY(cx, cz) + BLOCK * 0.5 + 0.005;
  const cb = { x: cx, y: cy, z: cz, mat: 'chest', hp: -1, dmg: 0, alive: true, respawnAt: 0, infChest: true };
  cb.chest = new Array(64).fill(null);
  ['apple', 'mushroom', 'rotten', 'bread', 'meat'].forEach((id, k) => { cb.chest[k] = { id, n: Infinity, inf: true }; });
  pushBlock(cb, false);
}

// 合成配方
const LABEL_ICONS = { stone: '⛏', wood: '🪵', ore: '✨', apple: '🍎', rotten: '🥩', shard: '💫', eclipse: '💠', firestone: '🌋', scooterPart: '⚙️', fireSeed: '🔥' };
const RECIPES = [
  { id: 'torch', name: '火把', icon: '🔥', cost: { wood: 1, stone: 1 }, gives: { torch: 2 }, desc: '插在地上，夜晚照亮周围约 4 米；照明范围内不刷丧尸' },
  { id: 'workbench', name: '工作台', icon: '🛠', cost: { wood: 4 }, gives: { workbench: 1 }, desc: '可放在地上，点「使用工作台」打开完整合成' },
  { id: 'plankfull', name: '完整木板', icon: '🟤', cost: { wood: 2 }, gives: { plankfull: 2 }, desc: '一整块木地板' },
  { id: 'plankslab', name: '台阶木板', icon: '🟫', cost: { wood: 1 }, gives: { plankslab: 2 }, desc: '半格高的木台阶' },
  { id: 'bread', name: '面包', icon: '🍞', cost: { apple: 2 }, gives: { bread: 1 }, desc: '饱食度 +35' },
  { id: 'meat', name: '烤肉', icon: '🍖', cost: { rotten: 2 }, gives: { meat: 1 }, desc: '饱食度 +45' },
  { id: 'chest', name: '箱子', icon: '📦', cost: { wood: 8 }, gives: { chest: 1 }, desc: '64 格储物箱，可放任意位置' },
  { id: 'sword', name: '木剑', icon: '🗡', cost: { wood: 3, stone: 1 }, gives: { sword: 1 }, once: true, desc: 'PVP 伤害 26' },
  { id: 'spear', name: '长矛', icon: '🔱', cost: { wood: 4, stone: 2 }, gives: { spear: 1 }, once: true, desc: '长矛 · 跑得越快伤害越高：站定 20 → 走路约 48 → 电瓶车约 103 → 冲刺约 268，蓄力翻倍；攻击距离更远' },
  { id: 'hardpick', name: '坚镐', icon: '⛏', cost: { ore: 2, wood: 2 }, gives: { hardpick: 1 }, once: true, desc: '挖石更快' },
  { id: 'starsword', name: '蚀星剑', icon: '🗡', cost: { wood: 3, eclipse: 10 }, gives: { starSword: 1 }, once: true, desc: '顶级武器 · 攻击 52（蓄力 104）' },
  { id: 'starpick', name: '蚀星镐', icon: '⛏', cost: { wood: 3, eclipse: 8 }, gives: { starPick: 1 }, once: true, desc: '顶级镐子 · 挖石头/矿石 2.5 倍速' },
  { id: 'staraxe', name: '蚀星斧', icon: '🪓', cost: { wood: 3, eclipse: 8 }, gives: { starAxe: 1 }, once: true, desc: '顶级斧头 · 砍一棵树得 8 木料' },
  { id: 'portal', name: '传送门', icon: '🌀', cost: { shard: 30, eclipse: 30 }, gives: { portal: 1 }, desc: '放到地上，点它进入第三维度「火云维度」' },
  { id: 'forge', name: '锻造台', icon: '⚒', cost: { wood: 6, stone: 6 }, gives: { forge: 1 }, desc: '放到地上，用 🌋 火云山石把蚀星装备锻造成火云装备' },
  { id: 'scooter_part', name: '电瓶车外部件', icon: '⚙️', cost: { firestone: 10, eclipse: 10 }, gives: { scooterPart: 1 }, once: true, desc: '拿到锻造台和电瓶车合成：平时速度 +30%，冲刺速度变基础的 6 倍' },
  { id: 'fire_seed', name: '火云火种', icon: '🔥', cost: { firestone: 5, shard: 10 }, gives: { fireSeed: 1 }, desc: '到传送门处放 1 个复活火云巨兽，再进去打一次（可反复制作）' },
];
// 盔甲配方：4 个部位 × 3 种品质（木甲 / 石甲 / 蚀星甲）
for (const tier of ARMOR_TIERS) {
  for (const sl of ARMOR_SLOTS) {
    const itemId = 'armor_' + tier.key + '_' + sl.id;
    const it = ITEMS[itemId];
    RECIPES.push({
      id: 'craft_' + itemId, name: it.name, icon: it.icon, cost: tier.cost[sl.id], gives: { [itemId]: 1 },
      desc: tier.setName + ' · ' + tier.qualityName + '品质 · ' + sl.name + ' · 减伤 ' + it.armor.defense + '%',
    });
  }
}
// 背包里的小工作台：只能做简单的东西（火把、普通工作台）
const BAG_RECIPES = [
  { id: 'torch', name: '火把', icon: '🔥', cost: { wood: 1, stone: 1 }, gives: { torch: 2 }, desc: '照明约 4 米，照明范围内不刷丧尸' },
  { id: 'workbench', name: '工作台', icon: '🛠', cost: { wood: 4 }, gives: { workbench: 1 }, desc: '放到地上，点「使用工作台」开完整合成' },
];
const bagCraftListEl = document.getElementById('bagCraftList');
function bagCraftRender() {
  if (!bagCraftListEl) return;
  bagCraftListEl.innerHTML = BAG_RECIPES.map((r) => {
    const afford = Object.keys(r.cost).every((k) => invCount(k) >= r.cost[k]);
    return '<button class="craft-item bag-craft-item' + (afford ? '' : ' off') + '" data-bagcraft="' + r.id + '" type="button">'
      + '<span class="craft-icon">' + r.icon + '</span>'
      + '<span class="craft-body"><b>' + r.name + '</b><i>' + r.desc + '</i>'
      + '<small>' + Object.keys(r.cost).map((k) => (LABEL_ICONS[k] || '') + r.cost[k]).join(' ') + '</small></span>'
      + '</button>';
  }).join('');
}
function bagCraftDo(id) {
  const r = BAG_RECIPES.find((q) => q.id === id);
  if (!r) return;
  if (!creative) {
    for (const k of Object.keys(r.cost)) {
      if (invCount(k) < r.cost[k]) { sfx('err'); toast('材料不足'); return; }
    }
    for (const k of Object.keys(r.cost)) invTake(k, r.cost[k]);
  }
  sfx('craft');
  if (r.gives.torch) invAdd('torch', r.gives.torch);
  if (r.gives.workbench) invAdd('workbench', r.gives.workbench);
  toast('做好了 ' + r.name + ' ' + r.icon);
  achieve('craft');
  bagCraftRender();
}
if (bagCraftListEl) {
  bagCraftListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bagcraft]');
    if (btn) bagCraftDo(btn.dataset.bagcraft);
  });
}
function craftRender() {
  craftList.innerHTML = RECIPES.map((r) => {
    const afford = Object.keys(r.cost).every((k) => invCount(k) >= r.cost[k]);
    const off = !afford || (r.once && r.done);
    return '<button class="craft-item' + (off ? ' off' : '') + '" data-id="' + r.id + '">'
      + '<span class="craft-icon">' + r.icon + '</span>'
      + '<span class="craft-body"><b>' + r.name + '</b><i>' + r.desc + '</i>'
      + '<small>' + Object.keys(r.cost).map((k) => LABEL_ICONS[k] + r.cost[k]).join(' ') + '</small></span>'
      + '</button>';
  }).join('');
}
function openCraftPanel() {
  if (journalOpen) return;
  craftRender();
  craftPanel.hidden = false;
  hideHint();
}
function closeCraftPanel() { craftPanel.hidden = true; }
function craftDo(id) {
  const r = RECIPES.find((q) => q.id === id);
  if (!r) return;
  if (r.once && r.done) { toast('已经打造过了'); return; }
  if (!creative) {
    for (const k of Object.keys(r.cost)) {
      if (invCount(k) < r.cost[k]) { sfx('err'); toast('材料不足'); return; }
    }
    for (const k of Object.keys(r.cost)) invTake(k, r.cost[k]);
  }
  sfx('craft');
  if (r.gives.torch) invAdd('torch', r.gives.torch);
  if (r.gives.workbench) invAdd('workbench', r.gives.workbench);
  if (r.gives.plankfull) invAdd('plankfull', r.gives.plankfull);
  if (r.gives.plankslab) invAdd('plankslab', r.gives.plankslab);
  for (const fk of ['apple', 'mushroom', 'rotten', 'bread', 'meat', 'chest']) {
    if (r.gives[fk]) invAdd(fk, r.gives[fk]);
  }
  for (const k of Object.keys(r.gives)) {
    if (ITEMS[k] && ITEMS[k].armor) { invAdd(k, r.gives[k]); toast('打造出 ' + ITEMS[k].name + '！'); }
  }
  if (r.gives.sword) { swordCrafted = true; swordChip.hidden = false; toast('打造出木剑！🗡'); }
  if (r.gives.spear) { spearCrafted = true; if (spearChip) spearChip.hidden = false; achieve('spear'); toast('打造出长矛！🔱 跑得越快伤害越高'); }
  if (r.gives.hardpick) { pickUpgraded = true; toast('打造出坚镐！⛏'); }
  if (r.gives.starSword) { starSwordCrafted = true; toast('打造出蚀星剑！🗡'); }
  if (r.gives.starPick) { starPickCrafted = true; toast('打造出蚀星镐！⛏'); }
  if (r.gives.starAxe) { starAxeCrafted = true; toast('打造出蚀星斧！🪓'); }
  if (r.gives.portal) { invAdd('portal', r.gives.portal); story.portalMade = true; achieve('portal'); }
  if (r.gives.forge) invAdd('forge', r.gives.forge);
  if (r.gives.scooterPart) { scooterPartCrafted = true; invAdd('scooterPart', r.gives.scooterPart); toast('打造出 电瓶车外部件！⚙️ 拿到锻造台和电瓶车合成'); }
  if (r.gives.fireSeed) { invAdd('fireSeed', r.gives.fireSeed); toast('做出 火云火种！🔥 到传送门处复活火云巨兽'); }
  syncToolLabels();
  if (r.once) r.done = true;
  achieve('craft');
  resBadgeUpdate();
  blockBarUpdate();
  craftRender();
}
function blockBarUpdate() {
  // 方块选择改由底部快捷栏负责，旧的竖排方块栏始终隐藏
  if (blockBar) blockBar.hidden = true;
  for (const el of blockChips) {
    const mat = el.dataset.mat;
    const n = inv[mat] || 0;
    el.querySelector('.block-count').textContent = n;
    el.classList.toggle('on', mat === buildMat);
  }
}

const craftPanel = document.getElementById('craftPanel');
// 合成台滚动按钮（横屏时内容放不下可点或直接滑动）
{
  const card = document.querySelector('#craftPanel .net-card');
  const up = document.getElementById('craftScrollUp');
  const dn = document.getElementById('craftScrollDown');
  if (card && up) up.addEventListener('click', () => { card.scrollTop -= 140; });
  if (card && dn) dn.addEventListener('click', () => { card.scrollTop += 140; });
}
const craftList = document.getElementById('craftList');
const blockBar = document.getElementById('blockBar');
const blockChips = [...document.querySelectorAll('.block-chip')];
const swordChip = document.getElementById('swordChip');
const spearChip = document.getElementById('spearChip');
function syncToolLabels() {
  const starMap = { pick: starPickCrafted, axe: starAxeCrafted, sword: starSwordCrafted };
  const fireMap = { pick: firePickCrafted, axe: fireAxeCrafted, sword: fireSwordCrafted };
  const nameMap = {
    pick: firePickCrafted ? '火云镐' : starPickCrafted ? '蚀星镐' : '镐子',
    axe: fireAxeCrafted ? '火云斧' : starAxeCrafted ? '蚀星斧' : '斧头',
    sword: fireSwordCrafted ? '火云剑' : starSwordCrafted ? '蚀星剑' : '木剑',
  };
  for (const el of toolChips) {
    const tl = el.dataset.tool;
    if (tl === 'spear') {
      el.setAttribute('aria-label', '长矛');
      el.title = '长矛（跑得越快伤害越高）';
      continue;
    }
    if (!(tl in starMap)) continue;
    el.classList.toggle('star-tool', !!starMap[tl]);
    el.classList.toggle('fire-tool', !!fireMap[tl]);
    el.setAttribute('aria-label', nameMap[tl]);
    el.title = nameMap[tl];
  }
  if (swordChip) swordChip.hidden = !(swordCrafted || starSwordCrafted || fireSwordCrafted);
  if (spearChip) spearChip.hidden = !spearCrafted;
}
document.getElementById('craftCloseBtn').addEventListener('click', closeCraftPanel);
craftList.addEventListener('click', (e) => {
  const btn = e.target.closest('.craft-item');
  if (btn) craftDo(btn.dataset.id);
});
blockChips.forEach((el) => el.addEventListener('click', () => {
  buildMat = el.dataset.mat;
  setTool('build');
  blockBarUpdate();
}));
syncToolLabels();

// ---------- v6.2：锻造台（蚀星装备 + 火云山石 → 火云装备） ----------
const forgePanel = document.getElementById('forgePanel');
const forgeListEl = document.getElementById('forgeList');
const forgeStoneEl = document.getElementById('forgeStone');
const FORGE_COST_ARMOR = 8;
const FORGE_COST_TOOL = 10;
const FIRE_TOOLS = [
  { key: 'sword', name: '火云剑', icon: '🗡', from: '蚀星剑', star: () => starSwordCrafted, done: () => fireSwordCrafted, mark: () => { fireSwordCrafted = true; }, desc: '攻击 78（蓄力 156）' },
  { key: 'pick', name: '火云镐', icon: '⛏', from: '蚀星镐', star: () => starPickCrafted, done: () => firePickCrafted, mark: () => { firePickCrafted = true; }, desc: '挖石头/矿石/苔石 4 倍速' },
  { key: 'axe', name: '火云斧', icon: '🪓', from: '蚀星斧', star: () => starAxeCrafted, done: () => fireAxeCrafted, mark: () => { fireAxeCrafted = true; }, desc: '砍一棵树得 12 木料' },
];
function forgeRender() {
  if (!forgePanel) return;
  if (forgeStoneEl) forgeStoneEl.textContent = '🌋 火云山石：' + invCount('firestone') + ' 颗' + (invCount('firestone') < FORGE_COST_ARMOR ? '（去第三维度打火云巨兽掉落）' : '') + (invCount('scooterPart') > 0 ? ' · ⚙️ 外部件：' + invCount('scooterPart') + ' 个' : '');
  let html = '';
  for (const w of FIRE_TOOLS) {
    const done = w.done();
    const ready = w.star() && !done;
    const afford = ready && invCount('firestone') >= FORGE_COST_TOOL;
    const title = done ? w.name : (w.star() ? w.from + ' → ' + w.name : w.name);
    const desc = done ? '已锻造完成' : (w.star() ? '把' + w.from + '锻造成' + w.name + ' · ' + w.desc : '要先在工作台打造' + w.from);
    html += '<button class="craft-item' + (afford ? '' : ' off') + '" data-forge="tool_' + w.key + '" type="button">'
      + '<span class="craft-icon">' + w.icon + '</span>'
      + '<span class="craft-body"><b>' + title + '</b><i>' + desc + '</i>'
      + '<small>' + (done ? '✔ 已锻造' : '🌋' + FORGE_COST_TOOL + ' 火云山石') + '</small></span></button>';
  }
  for (const sl of ARMOR_SLOTS) {
    const fromId = 'armor_star_' + sl.id;
    const toId = 'armor_fire_' + sl.id;
    const fromIt = ITEMS[fromId];
    const toIt = ITEMS[toId];
    const haveIt = invCount(fromId) > 0 || equip[sl.id] === fromId;
    const afford = haveIt && invCount('firestone') >= FORGE_COST_ARMOR;
    html += '<button class="craft-item' + (afford ? '' : ' off') + '" data-forge="armor_' + sl.id + '" type="button">'
      + '<span class="craft-icon">' + toIt.icon + '</span>'
      + '<span class="craft-body"><b>' + fromIt.name + ' → ' + toIt.name + '</b><i>' + sl.name + ' · 减伤 ' + fromIt.armor.defense + '% → ' + toIt.armor.defense + '%</i>'
      + '<small>' + (haveIt ? '把' + fromIt.name + '放进去 · ' : '需要' + fromIt.name + ' · ') + '🌋' + FORGE_COST_ARMOR + '</small></span></button>';
  }
  // v6.53：电瓶车外部件 → 和电瓶车直接合成（升级电瓶车）
  {
    const up = scooterUpgraded;
    const havePart = invCount('scooterPart') > 0;
    const ready = havePart && !up;
    html += '<button class="craft-item' + (ready ? '' : ' off') + '" data-forge="scooter" type="button">'
      + '<span class="craft-icon">🛵</span>'
      + '<span class="craft-body"><b>' + (up ? '电瓶车 · 已升级' : '电瓶车 → 升级电瓶车') + '</b>'
      + '<i>' + (up ? '已装上外部件：平时速度 +30%，冲刺 = 基础的 6 倍' : '把 ⚙️ 电瓶车外部件和电瓶车合成 · 平时速度 +30%，冲刺 = 基础的 6 倍') + '</i>'
      + '<small>' + (up ? '✔ 已升级' : (havePart ? '⚙️ 外部件 ×1' : '需要 ⚙️ 电瓶车外部件（工作台制作）')) + '</small></span></button>';
  }
  forgeListEl.innerHTML = html;
}
function openForgePanel() {
  if (journalOpen) return;
  forgePanel.hidden = false;
  forgeRender();
  hideHint();
}
function closeForgePanel() { if (forgePanel) forgePanel.hidden = true; }
function forgeDo(id) {
  if (!forgePanel) return;
  if (id === 'scooter') {
    // v6.53：外部件和电瓶车直接合成，不需要火云山石
    if (scooterUpgraded) { toast('电瓶车已经升级过了'); return; }
    if (invCount('scooterPart') < 1) { sfx('err'); toast('要先在工作台做 ⚙️ 电瓶车外部件（10 火云山石 + 10 蚀星）'); return; }
    invTake('scooterPart', 1);
    scooterUpgraded = true;
    sfx('craft');
    toast('🛵 电瓶车升级成功！平时速度 +30%，冲刺 = 基础的 6 倍');
    achieve('scooter');
    invSync();
    invUIUpdate();
    forgeRender();
    return;
  }
  if (invCount('firestone') < 1) { sfx('err'); toast('没有 🌋 火云山石，先去第三维度打火云巨兽'); return; }
  if (String(id).startsWith('tool_')) {
    const key = String(id).slice(5);
    const w = FIRE_TOOLS.find((q) => q.key === key);
    if (!w) return;
    if (w.done()) { toast('已经锻造过了'); return; }
    if (!w.star()) { sfx('err'); toast('要先在工作台打造' + w.from); return; }
    if (invCount('firestone') < FORGE_COST_TOOL) { sfx('err'); toast('火云山石不够（需要 ' + FORGE_COST_TOOL + ' 颗）'); return; }
    invTake('firestone', FORGE_COST_TOOL);
    w.mark();
    sfx('craft');
    toast('🔥 锻造出 ' + w.name + '！' + w.icon);
    syncToolLabels();
  } else if (String(id).startsWith('armor_')) {
    const slot = String(id).slice(6);
    const fromId = 'armor_star_' + slot, toId = 'armor_fire_' + slot;
    if (!ITEMS[toId]) return;
    const fromBag = invCount(fromId);
    const equipped = equip[slot] === fromId;
    if (fromBag <= 0 && !equipped) { sfx('err'); toast('需要一件' + ITEMS[fromId].name); return; }
    if (invCount('firestone') < FORGE_COST_ARMOR) { sfx('err'); toast('火云山石不够（需要 ' + FORGE_COST_ARMOR + ' 颗）'); return; }
    // 正装备在身上时直接拿来锻造，否则从背包扣一件
    if (fromBag > 0) invTake(fromId, 1); else { equip[slot] = null; invSync(); }
    invTake('firestone', FORGE_COST_ARMOR);
    invAdd(toId, 1);
    sfx('craft');
    toast('🔥 锻造出 ' + ITEMS[toId].name + '！（减伤 ' + ITEMS[toId].armor.defense + '%）');
    equipRender();
    invUIUpdate();
  } else return;
  story.fireForged = true;
  achieve('forge');
  invSync();
  invUIUpdate();
  forgeRender();
}
if (forgePanel) {
  document.getElementById('forgeCloseBtn').addEventListener('click', closeForgePanel);
  forgeListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-forge]');
    if (btn) forgeDo(btn.dataset.forge);
  });
  const fcard = document.querySelector('#forgePanel .net-card');
  const fup = document.getElementById('forgeScrollUp');
  const fdn = document.getElementById('forgeScrollDown');
  if (fcard && fup) fup.addEventListener('click', () => { fcard.scrollTop -= 140; });
  if (fcard && fdn) fdn.addEventListener('click', () => { fcard.scrollTop += 140; });
}
forgeUIReady = true;

function spawnShards(b, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    shards.push({
      pos: [b.x + (Math.random() - 0.5) * BLOCK * 0.6, b.y + (Math.random() - 0.5) * BLOCK * 0.6, b.z + (Math.random() - 0.5) * BLOCK * 0.6],
      vel: [Math.cos(a) * (0.6 + Math.random() * 1.2), 1 + Math.random() * 1.6, Math.sin(a) * (0.6 + Math.random() * 1.2)],
      life: 0.5 + Math.random() * 0.2,
      rot: Math.random() * 6,
      mat: b.mat,
    });
  }
}

function mineSwing() {
  if (!targetedBlock || !targetedBlock.alive) return;
  const m = BLOCK_MATS[targetedBlock.mat];
  if (m.hp < 0) return;
  const dmgTable = curTool === 'build' ? TOOL_DMG.hand : TOOL_DMG[curTool];
  let dm = dmgTable[targetedBlock.mat] || 0.34;
  const bmat = targetedBlock.mat;
  const hardMats = bmat === 'stone' || bmat === 'ore' || bmat === 'moss' || bmat === 'portal' || bmat === 'forge';
  const woodMats = bmat === 'wood' || bmat === 'plankfull' || bmat === 'plankslab' || bmat === 'chest' || bmat === 'workbench' || bmat === 'forge';
  if (curTool === 'pick') {
    if (firePickCrafted && hardMats) dm *= 4;
    else if (starPickCrafted && hardMats) dm *= 2.5;
    else if (pickUpgraded && (bmat === 'stone' || bmat === 'ore')) dm *= 1.5;
  } else if (curTool === 'axe') {
    if (fireAxeCrafted && woodMats) dm *= 3;
    else if (starAxeCrafted && woodMats) dm *= 2;
  }
  swingAt = performance.now();
  sfx(targetedBlock.mat === 'wood' ? 'hit_wood' : targetedBlock.mat === 'ore' ? 'hit_ore' : 'hit_stone');
  targetedBlock.dmg += dm;
  while (targetedBlock.dmg >= 1 && targetedBlock.hp > 0) {
    targetedBlock.dmg -= 1;
    targetedBlock.hp -= 1;
  }
  spawnShards(targetedBlock, 2);
  if (targetedBlock.hp <= 0) {
    breakBlock(targetedBlock);
  } else if (net.status === 'on') {
    netSend({ t: 'block', key: targetedBlock.key, hp: targetedBlock.hp, dmg: Math.round(targetedBlock.dmg * 10) / 10 });
  }
}
function breakBlock(b) {
  b.alive = false;
  // 只有矿区的原始方块（石头/木头/矿石/苔藓）会刷新；玩家自己放的方块挖掉就没了，普通地方也不会重复刷新
  b.respawnAt = (!b.mc && b.quarry && b.world !== 'mc') ? performance.now() + 30000 : 0;
  if (b.mc) mcDirty = true;
  sfx('break');
  spawnShards(b, 12);
  const m = BLOCK_MATS[b.mat];
  if (m.drop) {
    invAdd(m.drop, 1);
    if (m.drop === 'ore') { toast('挖到矿石！✨'); achieve('mine'); }
  }
  // 食物掉落
  if (b.mat === 'leaf' && Math.random() < 0.25) { invAdd('apple', 1); toast('树上掉下一颗苹果 🍎'); }
  if (b.mat === 'swamp' && Math.random() < 0.12) { invAdd('mushroom', 1); toast('挖到一朵蘑菇 🍄'); }
  if (net.status === 'on') netSend({ t: 'block', key: b.key, hp: 0 });
}
const atkCdEl = document.getElementById('atkCd');
const atkCdFillEl = document.getElementById('atkCdFill');
function atkCdUpdate() {
  if (!atkCdFillEl || !atkCdEl) return;
  const p = Math.max(0, Math.min(1, atkCd));
  atkCdFillEl.style.clipPath = 'inset(0 0 0 ' + ((1 - p) * 100).toFixed(1) + '%)';
  atkCdEl.classList.toggle('ready', p >= 1);
}
// 长矛：跑得越快伤害越高（站定 20，每 1 m/s 移速 +22；电瓶车 / 冲刺更快）
function spearDamage() {
  const sp = player.moving ? Math.max(0, player.speed || 0) : 0;
  return Math.round(20 + sp * 22);
}
function attackSwing() {
  if (pvp.cooldown > 0) return;
  pvp.cooldown = curTool === 'spear' ? 0.55 : 0.45;
  const baseDmg = curTool === 'sword' ? (fireSwordCrafted ? 78 : starSwordCrafted ? 52 : 26) : curTool === 'axe' ? (fireAxeCrafted ? 50 : starAxeCrafted ? 34 : 18) : curTool === 'pick' ? (firePickCrafted ? 34 : starPickCrafted ? 22 : 12) : curTool === 'spear' ? spearDamage() : 6;
  // 冷却回满时伤害加倍，出招后冷却清零
  const charged = atkCd >= 0.999;
  const dmg = charged ? baseDmg * 2 : baseDmg;
  atkCd = 0;
  atkCdUpdate();
  const fx = Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const reach = curTool === 'spear' ? 2.6 : 1.7;
  const dotMin = curTool === 'spear' ? 0.55 : 0.5;
  const bReach = curTool === 'spear' ? 3.1 : 2.4;
  const bDotMin = curTool === 'spear' ? 0.4 : 0.35;
  let hitAny = false;
  for (const pr of net.peers.values()) {
    if (pr.w && pr.w !== state.world) continue;
    const dx = pr.x - player.x, dz = pr.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d < reach && (dx * fx + dz * fz) / Math.max(0.001, d) > dotMin) {
      hitAny = true;
      if (net.status === 'on') netSend({ t: 'hit', target: pr.id, dmg, from: net.myName });
    }
  }
  // 打丧尸
  for (let zi = zombies.length - 1; zi >= 0; zi--) {
    const zb = zombies[zi];
    const dx = zb.x - player.x, dz = zb.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d < reach && (dx * fx + dz * fz) / Math.max(0.001, d) > dotMin) {
      hitAny = true;
      zb.hp -= dmg;
      zb.hurt = 0.25;
      zb.x += (dx / Math.max(d, 0.01)) * 0.22;
      zb.z += (dz / Math.max(d, 0.01)) * 0.22;
      if (zb.hp <= 0) {
        spawnShards({ x: zb.x, y: zb.y + 0.3, z: zb.z, mat: 'moss' }, 10);
        zombies.splice(zi, 1);
        const shardN = SHARD_ZOMBIE_MIN + Math.floor(Math.random() * (SHARD_ZOMBIE_MAX - SHARD_ZOMBIE_MIN + 1));
        const gotRotten = Math.random() < 0.35;
        invAdd('shard', shardN);
        if (gotRotten) invAdd('rotten', 1);
        let msg = '🧟 击倒丧尸 · 💫 星光碎片 +' + shardN + '（' + inv.shard + '/' + SHARD_REVIVE_COST + '）';
        if (gotRotten) msg += ' · 腐肉 +1';
        toast(msg);
        achieve('zombie');
      }
    }
  }
  // 打 Boss（蚀星维度：星蚀巨兽；火云维度：火云巨兽）
  if (boss.active && (state.dim === 1 || state.dim === 2) && state.world === 'isle' && !tutorial.active) {
    const bdx = boss.x - player.x, bdz = boss.z - player.z;
    const bd = Math.hypot(bdx, bdz);
    if (bd < bReach && (bdx * fx + bdz * fz) / Math.max(0.001, bd) > bDotMin) {
      hitAny = true;
      boss.hp = Math.max(0, boss.hp - dmg);
      if (boss.kind === 2) boss2Hp = boss.hp; else story.bossHp = boss.hp;
      boss.hurt = 0.28;
      boss.glow = Math.max(boss.glow, 0.35);
      if (!boss.action) {
        const kx = bdx / Math.max(bd, 0.01), kz = bdz / Math.max(bd, 0.01);
        const nbx = boss.x + kx * 0.16, nbz = boss.z + kz * 0.16;
        if (arenaClampOk(nbx, nbz)) { boss.x = nbx; boss.z = nbz; }
      }
      spawnShards({ x: boss.x, y: groundAt(boss.x, boss.z) + 1.2, z: boss.z, mat: 'ore' }, 5);
      bossSparkBurst(boss.x, arenaYNow() + 1.15, boss.z, { count: 4, meshes: boss.kind === 2 ? ['orange', 'red', 'white'] : ['pink', 'purple', 'white'], speed: 1.7, up: 1.1, size: 0.08, life: 0.32 });
      bossBarSync();
      if (boss.hp <= 0) {
        if (boss.kind === 2) defeatBoss2(); else defeatBoss();
      }
    }
  }
  swingAt = performance.now();
  sfx(hitAny ? 'smack' : 'swing');
  if (hitAny) pvp.shake = 0.18;
}
function pvpTakeHit(dmg, from) {
  if (from !== '饥饿') {
    const red = armorReduction();
    if (red > 0) dmg = Math.max(1, Math.round(dmg * (1 - red)));
  }
  pvp.hp -= dmg;
  pvp.hurtFlash = 0.35;
  pvp.shake = 0.22;
  sfx('hurt');
  hpBarUpdate();
  if (pvp.hp <= 0) {
    pvp.hp = 100;
    let deathMsg = '你被 ' + (from || '对方') + ' 击倒了，已回到出生点';
    if (state.dim === 1) {
      // 在蚀星维度被击倒：回到主岛复活点，BOSS 和它的血量留在维度里
      state.dim = 0;
      boss.action = null;
      bossFx.length = 0;
      setBossCast('');
      resetBossCooldowns(true);
      if (boss.active) { boss.x = BOSS_SPAWN.x; boss.z = BOSS_SPAWN.z; }
      deathMsg = '你被 ' + (from || '对方') + ' 击倒了，已回到复活点 · 点击旁边的石碑传送回去';
      bossBarSync();
    } else if (state.dim === 2) {
      // 在火云维度被击倒：回到主岛复活点，火云巨兽和它的血量留在维度里
      boss2Hp = boss.active ? Math.max(1, Math.round(boss.hp)) : 0;
      state.dim = 0;
      boss.action = null;
      bossFx.length = 0;
      setBossCast('');
      boss.kind = 1;
      syncBossFromStory();
      deathMsg = '你被 ' + (from || '对方') + ' 击倒了，已回到复活点 · 点传送门可以再去火云维度';
      bossBarSync();
    }
    player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = SPAWN.yaw; player.pitch = 0.07;
    player.jumpY = 0; player.velY = 0; player.grounded = true;
    player.ground = groundAt(SPAWN.x, SPAWN.z);
    hpBarUpdate();
    sfx('die');
    toast(deathMsg);
    if (net.status === 'on') netSend({ t: 'die', name: net.myName });
  }
}
function hpBarUpdate() {
  // 旧的顶部横条血条不再显示，改成物品栏上方的红星 + 饱食度
  hpWrap.hidden = true;
  pvpChip.hidden = true;
}

// 10 颗红星（每颗 = 10 血）+ 右侧 10 颗饱食度
const heartsRow = document.getElementById('heartsRow');
const foodRow = document.getElementById('foodRow');
const heartEls = [];
const foodEls = [];
if (heartsRow && foodRow) {
  for (let i = 0; i < 10; i++) {
    const h = document.createElement('span');
    h.className = 'stat-heart';
    h.innerHTML = '<i class="st-bg">♥</i><i class="st-fg">♥</i>';
    heartsRow.appendChild(h);
    heartEls.push(h);
    const f = document.createElement('span');
    f.className = 'stat-food';
    f.innerHTML = '<i class="st-bg">🍗</i><i class="st-fg">🍗</i>';
    foodRow.appendChild(f);
    foodEls.push(f);
  }
}
function statsUpdate() {
  for (let i = 0; i < heartEls.length; i++) {
    const f = Math.max(0, Math.min(1, (pvp.hp - i * 10) / 10));
    heartEls[i].style.setProperty('--f', (f * 100).toFixed(0) + '%');
  }
  for (let i = 0; i < foodEls.length; i++) {
    const f = Math.max(0, Math.min(1, (satiety - i * 10) / 10));
    foodEls[i].style.setProperty('--f', (f * 100).toFixed(0) + '%');
  }
}
statsUpdate();
function resBadgeUpdate() {
  // 资源数量已由底部快捷栏显示，左上角小徽章不再需要（避免挡到时间按钮）
  resBadge.hidden = true;
  resBadge.textContent = `⛏${inv.stone} · 🪵${inv.wood} · ✨${inv.ore}`;
}
toolChips.forEach((el) => el.addEventListener('click', () => setTool(el.dataset.tool)));
function setTool(tool) {
  if (tool === 'sword' && !swordCrafted && !starSwordCrafted && !fireSwordCrafted) return;
  if (tool === 'spear' && !spearCrafted) return;
  curTool = tool;
  for (const el of toolChips) el.classList.toggle('on', el.dataset.tool === tool);
  blockBarUpdate();
}

// 饱食度与回血：饱食度极缓慢下降（约 2 小时从满到空）
// 没满血时，只要还有饱食度就会自动消耗饱食度回血：每 10 秒回一颗心（10 血），消耗 1 点饱食度
// 饱食度清空（0）时不能再回血，并且每分钟掉一颗心（10 血）
function satietyTick(dt) {
  if (state.mode !== 'first' || sleepAnim || pauseOpen) return;
  const satietyBefore = Math.floor(satiety + 0.000001);
  satiety = Math.max(0, satiety - dt / 75);
  // 每消耗 1 点饥饿值：肚子咕噜一声
  if (Math.floor(satiety + 0.000001) < satietyBefore) { sfx('hungry'); hungerCallN++; }
  if (satiety <= 0) {
    healT = 0;
    starveT += dt;
    if (starveT >= 60) { starveT = 0; pvpTakeHit(10, '饥饿'); }
  } else {
    starveT = 0;
    if (pvp.hp < 100) {
      healT += dt;
      if (healT >= 10) {
        healT = 0;
        const cost = Math.min(1, satiety);
        satiety = Math.max(0, satiety - cost);
        const heal = Math.max(1, Math.min(10, Math.round(10 * cost)));
        pvp.hp = Math.min(100, pvp.hp + heal);
        statsUpdate();
        sfx('heal');
        healCallN++;
      }
    } else {
      healT = 0;
    }
  }
}

// 每 50ms：粒子、方块再生、瞄准、PVP 状态
setInterval(() => {
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.life -= 0.05;
    s.vel[1] -= 6 * 0.05;
    s.pos[0] += s.vel[0] * 0.05;
    s.pos[1] += s.vel[1] * 0.05;
    s.pos[2] += s.vel[2] * 0.05;
    if (s.life <= 0) shards.splice(i, 1);
  }
  const now = performance.now();
  for (const b of blocks) {
    if (!b.alive && b.respawnAt && !b.mc && b.quarry && now > b.respawnAt) {
      b.alive = true;
      b.hp = BLOCK_MATS[b.mat].hp;
      b.dmg = 0;
      spawnShards(b, 6);
    }
  }
  // 砍倒的树：10 分钟后重新长出来（如果玩家正站在树桩位置，就稍微等一等再长）
  let treeRespawned = false;
  for (const tr of TREES) {
    if (!tr.alive && tr.respawnAt && now > tr.respawnAt) {
      if (state.world === 'isle' && Math.hypot(player.x - tr.x, player.z - tr.z) < tr.cr + PLAYER_R + 0.08) {
        tr.respawnAt = now + 400;
        continue;
      }
      tr.alive = true;
      tr.respawnAt = 0;
      treeRespawned = true;
    }
  }
  if (treeRespawned) rebuildTreeMesh();
  targetedBlock = state.mode === 'first' && !sleepAnim && !journalOpen ? rayTargetBlock() : null;
  pvpActive = state.mode === 'first';
  pvp.cooldown = Math.max(0, pvp.cooldown - 0.05);
  atkCd = Math.min(1, atkCd + 0.05 / ATK_CD_TIME);
  atkCdUpdate();
  satietyTick(0.05);
  statsUpdate();
  pvp.shake = Math.max(0, pvp.shake - 0.05);
  pvp.hurtFlash = Math.max(0, pvp.hurtFlash - 0.05);
  hurtFlashEl.style.opacity = String(pvp.hurtFlash * 0.6);
  hpBarUpdate();
  blockBarUpdate();
  updatePrompt();
}, 50);

/* ---------- 探索手账与进度 ---------- */

// 标记一条手账达成（新达成时才刷新和存档）
function achieve(id) {
  if (progress.done[id]) return false;
  progress.done[id] = true;
  syncJournalUI();
  saveProgress();
  return true;
}

function syncJournalUI() {
  const doneCount = ACHIEVEMENTS.reduce((n, a) => n + (progress.done[a.id] ? 1 : 0), 0);
  flowerBadge.hidden = flowerCount <= 0;
  flowerBadge.textContent = `🌼 ${flowerCount}/${FLOWER_TOTAL}`;
  exploreSummary.textContent = `采花 ${flowerCount}/${FLOWER_TOTAL} · 小事 ${doneCount}/${ACHIEVEMENTS.length}`;
  statFlowers.textContent = `${flowerCount}/${FLOWER_TOTAL}`;
  statDone.textContent = `${doneCount}/${ACHIEVEMENTS.length}`;
  const pct = Math.round(((doneCount + flowerCount) / (ACHIEVEMENTS.length + FLOWER_TOTAL)) * 100);
  if (journalPct) journalPct.textContent = pct + '%';
  if (journalBar) journalBar.style.width = Math.max(0, Math.min(100, pct)) + '%';
  journalList.innerHTML = ACHIEVEMENTS.map((a) => {
    const done = !!progress.done[a.id];
    return `<li class="journal-item${done ? ' done' : ''}">`
      + `<span class="journal-icon">${a.icon}</span>`
      + `<span class="journal-text"><span class="journal-name">${a.title}</span>`
      + `<span class="journal-desc">${a.desc}</span></span>`
      + `<span class="journal-check" aria-label="${done ? '已达成' : '未达成'}">✓</span></li>`;
  }).join('');
}

let journalHideTimer = 0;
function openJournal() {
  if (journalOpen) return;
  clearTimeout(journalHideTimer);
  journalOpen = true;
  syncJournalUI();
  journalEl.hidden = false;
  requestAnimationFrame(() => { if (journalOpen) journalEl.classList.add('show'); });
  hideHint();
}
function closeJournal() {
  if (!journalOpen) return;
  journalOpen = false;
  journalEl.classList.remove('show');
  clearTimeout(journalHideTimer);
  journalHideTimer = setTimeout(() => { if (!journalOpen) journalEl.hidden = true; }, 260);
}
journalBtn.addEventListener('click', (e) => {
  e.preventDefault();
  openJournal();
});
journalClose.addEventListener('click', closeJournal);
journalEl.addEventListener('click', (e) => {
  if (e.target && e.target.getAttribute && e.target.getAttribute('data-close') === 'journal') closeJournal();
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && journalOpen) closeJournal();
});
resetProgress.addEventListener('click', () => {
  if (!confirm('要重新开始探索吗？采过的花和达成的小事都会清空。')) return;
  resetAllProgress();
});

function resetAllProgress() {
  progress.time = 1;
  progress.lampOn = true;
  progress.fireOn = false;
  progress.flowers.fill(false);
  for (const a of ACHIEVEMENTS) progress.done[a.id] = false;
  lampOn = true;
  fireOn = false;
  flowerCount = 0;
  flowerMeshes.forEach((f) => { f.picked = false; });
  doorState.target = 0;
  timeIndex = 1;
  paletteTarget = PALETTES[1];
  for (const c of chips) c.classList.toggle('on', Number(c.dataset.time) === 1);
  syncJournalUI();
  syncUI();
  saveProgress();
  closeJournal();
  toast('小岛重新开始了，去走走吧');
}

function applyProgress() {
  lampOn = progress.lampOn;
  fireOn = progress.fireOn;
  let count = 0;
  flowerMeshes.forEach((f, i) => {
    f.picked = progress.flowers[i] === true;
    if (f.picked) count++;
  });
  flowerCount = count;
  if (flowerCount > 0) progress.done.flower = true;
  timeIndex = progress.time;
  paletteTarget = PALETTES[timeIndex];
  Object.assign(cur, clonePalette(PALETTES[timeIndex]));
  for (const c of chips) c.classList.toggle('on', Number(c.dataset.time) === timeIndex);
  syncJournalUI();
  syncUI();
}

/* ---------- 设置：帧率上限 / 画质 / 视野 / 灵敏度 / 帧率显示 ---------- */
const SETTINGS_DEFAULT = { fps: 60, quality: 'normal', fov: 80, sens: 1, showFps: false };
const FPS_OPTIONS = [30, 60, 120, 165, 185];
const QUALITY_LABEL = { low: '轻量', normal: '标准', high: '高清' };
const TORCH_LIGHT_RANGE = 4.2;
const torchLightFlat = new Float32Array(18);
let lastTorchN = 0;
let settings = { ...SETTINGS_DEFAULT };
let displayHz = 60;
let displayHzReady = false;
let settingsFromStore = false;
let fpsValue = 0;
let fpsCount = 0;
let fpsTime = 0;
let fpsLast = 0;
let fpsLastDraw = 0;
// 画质预设：轻量 = 降分辨率 + 关特效；高清 = 2x 超清渲染；标准 = 平衡
function qualityPreset() {
  if (settings.quality === 'low') return { dprCap: 1, scale: 0.75, effects: false, lights: 3 };
  if (settings.quality === 'high') return { dprCap: 2, scale: 1, effects: true, lights: 6 };
  return { dprCap: 1.5, scale: 1, effects: true, lights: 6 };
}

/* ---------- resize ---------- */

let resizePending = true;

function resize() {
  const q = qualityPreset();
  const dpr = Math.min(window.devicePixelRatio || 1, q.dprCap) * q.scale;
  // offsetWidth/Height 不受 CSS 旋转影响，横屏时仍是舞台的实际宽高
  const w = Math.max(1, Math.round((canvas.offsetWidth || window.innerWidth) * dpr));
  const h = Math.max(1, Math.round((canvas.offsetHeight || window.innerHeight) * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => { resizePending = true; }).observe(canvas);
}
window.addEventListener('resize', () => { resizePending = true; });
window.addEventListener('orientationchange', () => { resizePending = true; });

resize();
{
  const aspect0 = canvas.width / Math.max(1, canvas.height);
  // 根据纵横比把相机拉远到能装下整座大岛
  const tanH = aspect0 >= 1 ? Math.tan((22 * Math.PI) / 180) * aspect0 : Math.tan((25 * Math.PI) / 180);
  const viewR = Math.max(ISLE_R, (ARCH.reach || ISLE_R) + 2.2);
  const distNeed = viewR / tanH / Math.cos(0.34);
  const dist0 = Math.max(aspect0 < 0.8 ? 50 : 44, Math.min(122, distNeed));
  DEFAULT_CAM = { az: 0.04, el: 0.34, dist: dist0 };
  cam.az = camTarget.az = DEFAULT_CAM.az;
  cam.el = camTarget.el = DEFAULT_CAM.el;
  cam.dist = camTarget.dist = DEFAULT_CAM.dist;
}

async function boot() {
  try { await loadProgress(); } catch (err) { /* 用默认进度打开 */ }
  applyProgress();
  try { await loadProfile(); } catch (err) { /* 绑定读不到也能玩 */ }
  try { if (await myStore.get('muted')) setMuted(true); } catch (err) { /* ignore */ }
  try { await myStore.set('world', 'isle'); } catch (err) { /* ignore */ }
  try {
    if (await myStore.get('devMode')) {
      const ds = await myStore.get(DEV_SAVE_KEY);
      if (ds && typeof ds === 'object') {
        const dw = 'isle';
        const dr = ds.devRet && typeof ds.devRet === 'object' ? ds.devRet : null;
        devReturn = {
          slot: dr && Number.isInteger(dr.slot) ? dr.slot : -1,
          world: 'isle',
          snapshot: null,
        };
        setWorld(dw, true);
        applySave(ds);
        setDevMode(true, true);
        activeSlot = DEV_SLOT;
      } else {
        setDevMode(false, true); // 没有开发者存档：不保留开发者模式
      }
    }
  } catch (err) { /* ignore */ }
  try {
    const savedSt = await myStore.get('settings');
    settingsFromStore = !!(savedSt && typeof savedSt === 'object');
    applySettings(savedSt || {});
  } catch (err) { applySettings({}); }
  renderSoundBtn();
  renderCtrlModeBtn();
  renderGameCards();
  renderMenuTexts();
  renderProfileUI();
  setMode('orbit');
  requestAnimationFrame(frame);
  startDisplayHzProbe();
  invUIUpdate();
  // 启动动画：先播 1.5 秒，再淡出并弹出主界面
  const splash = document.getElementById('splash');
  if (splash) {
    setTimeout(() => {
      splash.classList.add('out');
      openMenu();
    }, 1500);
    setTimeout(() => { splash.hidden = true; }, 2250);
  } else {
    openMenu();
  }
}
boot();

/* ---------- player update ---------- */

function updatePlayer(dt) {
  // 睡觉时不移动
  if (sleepAnim) {
    player.moving = false;
    return;
  }
  // 打开电脑页面 / 手机 / 游戏菜单 / 主线面板 / 结局时，游戏角色站着不动
  if (pcPageOpen || phoneOpen || pauseOpen || storyPanelOpen || storyEndOpen) {
    player.moving = false;
    return;
  }
  // 坐在凳子上：不会走动；推摇杆/按方向键就站起来
  if (sitting) {
    player.moving = false;
    player.swimming = false;
    if (pcPageOpen) return;
    let sx = stick.x, sy = -stick.y;
    if (keys.has('KeyW') || keys.has('ArrowUp')) sy += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) sy -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) sx += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) sx -= 1;
    if (Math.hypot(sx, sy) > 0.35) standUpFromStool();
    return;
  }
  const depth = waterDepthAt(player.x, player.z);
  const wasSwimming = player.swimming;
  player.swimming = depth > 0.3;
  if (player.swimming && !wasSwimming) sfx('splash');
  if (player.swimming && !player.swimmingPrev) {
    toast('水好清凉，游起来了！');
    vibrate('light');
    if (!progress.done.swim) {
      progress.done.swim = true;
      syncJournalUI();
      saveProgress();
    }
  }
  player.swimmingPrev = player.swimming;

  let mx = stick.x;
  let my = -stick.y;
  if (keys.has('KeyW') || keys.has('ArrowUp')) my += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) my -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  const mag = Math.hypot(mx, my);
  const hasIn = mag > 0.06;
  const sc = hasIn ? Math.min(1, mag) / mag : 0;
  const fwd = my * sc;
  const strafe = mx * sc;
  const fx = Math.sin(player.yaw);
  const fz = -Math.cos(player.yaw);
  const rx = Math.cos(player.yaw);
  const rz = Math.sin(player.yaw);
  const inX = fx * fwd + rx * strafe;
  const inZ = fz * fwd + rz * strafe;
  const baseSpeed = player.swimming ? 0.62 : (depth > 0.05 ? 1.0 : 1.25);
  const rideBase = RIDE_SPEED_MULT * (scooterUpgraded ? SCOOTER_PART_BASE_MULT : 1);

  // 电瓶车：按住漂移开始蓄力；松开时蓄满就冲刺
  if (riding) {
    if (drift.boost > 0) drift.boost = Math.max(0, drift.boost - dt);
    if (player.swimming) {
      drift.boost = 0;
      if (drift.active) { drift.active = false; drift.charge = 0; drift.full = false; drift.steer = 0; }
    } else {
      const held = driftHeld();
      if (drift.active) {
        if (!held) endDrift();
      } else if (held && hasIn && drift.boost <= 0) {
        // 顺着眼睛（镜头）朝前的方向开始漂移，眼睛和车头始终看向同一个方向
        startDrift(fx, fz, false);
      }
    }
  } else if (drift.active || drift.charge > 0 || drift.full || drift.boost > 0 || drift.hasDir || driftPuffs.length) {
    resetDrift();
  }

  let moving = false;
  let moveX = 0, moveZ = 0, speed = 0;
  if (riding) {
    if (drift.active) {
      // 漂移：摇杆左右 = 打方向，车头转弯的同时镜头（眼睛看的方向）跟着一起转
      const steerIn = Math.max(-1, Math.min(1, strafe));
      if (Math.abs(steerIn) > 0.02) {
        const a = Math.atan2(drift.dz, drift.dx) + DRIFT_TURN_RATE * steerIn * dt;
        drift.dx = Math.cos(a);
        drift.dz = Math.sin(a);
        drift.hasDir = true;
      }
      player.yaw = Math.atan2(drift.dx, -drift.dz);
      drift.steer += (steerIn - drift.steer) * Math.min(1, dt * 10);
      moveX = drift.dx; moveZ = drift.dz;
      speed = baseSpeed * rideBase * DRIFT_SPEED_MULT;
    } else if (drift.boost > 0) {
      // 冲刺：沿着车头方向加速，左右打方向照样能转弯，眼睛跟着车头
      const steerIn = Math.max(-1, Math.min(1, strafe));
      if (Math.abs(steerIn) > 0.02) {
        const a = Math.atan2(drift.dz, drift.dx) + DRIFT_TURN_RATE * steerIn * dt;
        drift.dx = Math.cos(a);
        drift.dz = Math.sin(a);
        drift.hasDir = true;
      } else if (!drift.hasDir) {
        drift.dx = fx; drift.dz = fz; drift.hasDir = true;
      }
      player.yaw = Math.atan2(drift.dx, -drift.dz);
      moveX = drift.dx; moveZ = drift.dz;
      speed = baseSpeed * rideBase * (scooterUpgraded ? SCOOTER_PART_BOOST_MULT : DRIFT_BOOST_MULT);
    } else if (hasIn) {
      moveX = inX; moveZ = inZ;
      speed = baseSpeed * rideBase;
    }
  } else if (hasIn) {
    moveX = inX; moveZ = inZ;
    speed = baseSpeed;
  }

  if (speed > 0 && (moveX || moveZ)) {
    const nx = player.x + moveX * speed * dt;
    const nz = player.z + moveZ * speed * dt;
    if (!blocked(nx, nz)) {
      player.x = nx;
      player.z = nz;
      moving = true;
    } else if (!blocked(nx, player.z)) {
      player.x = nx;
      moving = true;
    } else if (!blocked(player.x, nz)) {
      player.z = nz;
      moving = true;
    }
    if (moving) {
      const prevStep = Math.floor(player.walkPhase / Math.PI);
      player.walkPhase += dt * 7.5 * Math.min(1, mag) * (riding ? 1.3 : 1);
      if (Math.floor(player.walkPhase / Math.PI) !== prevStep && player.grounded) sfx('step');
      // 记住最近的移动方向（调试/后续扩展用）
      if (riding && !drift.active && drift.boost <= 0) {
        const ml = Math.hypot(moveX, moveZ) || 1;
        drift.dx = moveX / ml; drift.dz = moveZ / ml; drift.hasDir = true;
      }
    }
  }
  player.moving = moving;
  player.speed = moving ? speed : 0; // 当前移速 m/s（长矛伤害用）

  // 漂移蓄力：滑行时慢慢充满，满了响一声
  if (riding && drift.active && moving && !drift.full) {
    drift.charge = Math.min(1, drift.charge + dt / DRIFT_CHARGE_TIME);
    if (drift.charge >= 1) {
      drift.full = true;
      sfx('driftFull');
      vibrate('light');
      toast('⚡ 漂移蓄力满了！松开「漂移」冲刺');
    }
  }

  // 冲刺 / 漂移的视觉平滑与尘土
  {
    const boostTarget = drift.boost > 0 ? 1 : 0;
    drift.boostVis += (boostTarget - drift.boostVis) * Math.min(1, dt * 9);
    let leanTarget = 0;
    if (riding && drift.active) leanTarget = Math.max(-1, Math.min(1, drift.steer * 0.9 + strafe * 0.35));
    else if (riding && drift.boost > 0) leanTarget = Math.max(-1, Math.min(1, strafe * 0.45));
    drift.lean += (leanTarget - drift.lean) * Math.min(1, dt * 9);
    if (riding && moving && (drift.active || drift.boost > 0)) {
      driftPuffAcc -= dt;
      if (driftPuffAcc <= 0) {
        driftPuffAcc = drift.boost > 0 ? 0.03 : 0.055;
        const life = drift.boost > 0 ? 0.4 : 0.55;
        const bx = player.x - drift.dx * 0.32 + (Math.random() - 0.5) * 0.14;
        const bz = player.z - drift.dz * 0.32 + (Math.random() - 0.5) * 0.14;
        driftPuffs.push({ x: bx, y: player.ground + player.jumpY + 0.01, z: bz, life, max: life, s: 0.06 + Math.random() * 0.05, rot: Math.random() * 6.28 });
        if (driftPuffs.length > 70) driftPuffs.shift();
      }
    } else {
      driftPuffAcc = 0;
    }
  }
  drift.wasMoving = moving;
  syncDriftUI();

  // 垂直：地形 + 方块顶（缩小后的方块可以直接跳上去）
  const terrainG = groundAt(player.x, player.z);
  const feetNow = player.ground + player.jumpY;
  const topUnder = blocksTopUnder(player.x, player.z, feetNow);
  const support = Math.max(terrainG, topUnder);
  if (player.grounded) {
    const prev = player.ground;
    if (prev - support > 0.06) {
      // 走出方块/台阶边缘，开始下落
      player.ground = support;
      player.grounded = false;
      player.jumpY = prev - support;
      player.velY = 0;
    } else {
      player.ground = Math.max(prev, support);
    }
  }
  if (!player.grounded) {
    player.velY -= (player.swimming ? 5.0 : 7.5) * dt;
    player.jumpY += player.velY * dt;
    const feet = player.ground + player.jumpY;
    const head = feet + 0.5;
    // 头顶撞到方块底：碰头停住
    const botAbove = blockBottomAbove(player.x, player.z, head);
    if (botAbove < Infinity) {
      const clampJ = botAbove - 0.5 - player.ground;
      if (clampJ < player.jumpY) {
        player.jumpY = Math.max(0, clampJ);
        player.velY = Math.min(0, player.velY);
      }
    }
    // 下落落到支撑面上
    if (player.velY <= 0 && feet <= support && feet > support - 0.55) {
      if (player.velY < -1.2) sfx('land');
      player.ground = support;
      player.jumpY = 0;
      player.velY = 0;
      player.grounded = true;
    }
  }
}

/* ---------- rendering ---------- */

function matPlace(px, py, pz, yaw, sx, sy, sz) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return new Float32Array([
    c * sx, 0, -s * sx, 0,
    0, sy, 0, 0,
    s * sz, 0, c * sz, 0,
    px, py, pz, 1,
  ]);
}

function drawMesh(mesh, model, opts = {}) {
  gl.uniformMatrix4fv(mainLoc.uModel, false, model);
  gl.uniform1f(mainLoc.uEmissive, opts.emissive || 0);
  gl.uniform1f(mainLoc.uAlpha, opts.alpha == null ? 1 : opts.alpha);
  gl.uniform1f(mainLoc.uFlow, opts.flow ? 1 : 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
  gl.vertexAttribPointer(mainLoc.aPos, 3, gl.FLOAT, false, 36, 0);
  gl.vertexAttribPointer(mainLoc.aNormal, 3, gl.FLOAT, false, 36, 12);
  gl.vertexAttribPointer(mainLoc.aColor, 3, gl.FLOAT, false, 36, 24);
  gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}

// 世界坐标 → 舞台像素（给新手教程的名字牌 / 目标标记定位用）
let frameVp = null;
function projectToScreen(x, y, z) {
  const m = frameVp;
  if (!m) return null;
  const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (cw <= 0.001) return null;
  const nx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / cw;
  const ny = (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw;
  if (nx < -1.3 || nx > 1.3 || ny < -1.3 || ny > 1.3) return null;
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  return { x: (nx * 0.5 + 0.5) * w, y: (1 - (ny * 0.5 + 0.5)) * h };
}
// 联机好友头顶名牌：显示名字、表情气泡；好友离开后自动清掉
function updatePeerTags() {
  if (!peerTagsEl) return;
  const now = performance.now();
  const show = net.status !== 'off' && net.peers.size > 0 && !menuPano && state.mode === 'first' && !pcMc && !tutorial.active && !sleepAnim;
  const seen = new Set();
  if (show) {
    for (const pr of net.peers.values()) {
      if (pr.w && pr.w !== state.world) continue;
      seen.add(pr.id);
      let el = peerTagMap.get(pr.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'peer-tag';
        el.innerHTML = '<span class="peer-emoji"></span><span class="peer-name"></span>';
        peerTagsEl.appendChild(el);
        peerTagMap.set(pr.id, el);
      }
      const gy = Math.max(groundAt(pr.dx, pr.dz), ghostTopUnder(pr.dx, pr.dz));
      const topY = gy + pr.jy + (pr.sc ? 0.88 : 0.84);
      const np = projectToScreen(pr.dx, topY, pr.dz);
      if (!np) { el.hidden = true; continue; }
      el.hidden = false;
      el.style.left = np.x.toFixed(1) + 'px';
      el.style.top = np.y.toFixed(1) + 'px';
      const nm = el.querySelector('.peer-name');
      if (nm.textContent !== pr.name) nm.textContent = pr.name;
      const em = el.querySelector('.peer-emoji');
      const active = pr.emote && now < pr.emote.until;
      const icon = active && EMOTES[pr.emote.e] ? EMOTES[pr.emote.e].icon : '';
      if (em.textContent !== icon) em.textContent = icon;
      el.classList.toggle('has-emoji', !!icon);
    }
  }
  for (const [id, el] of [...peerTagMap]) {
    if (!net.peers.has(id)) { el.remove(); peerTagMap.delete(id); continue; }
    if (!show || !seen.has(id)) el.hidden = true;
  }
}
function updateWorldLabels() {
  updatePeerTags();
  const showGuide = tutorial.active && state.world === 'isle' && !pcMc && !menuPano;
  let nameOk = false, markOk = false;
  if (showGuide) {
    const g = tutorial.guide;
    const gy = groundAt(g.x, g.z);
    const np = projectToScreen(g.x, gy + 1.0, g.z);
    if (np && tutNameTag) {
      tutNameTag.style.left = np.x.toFixed(1) + 'px';
      tutNameTag.style.top = (np.y - 4).toFixed(1) + 'px';
      nameOk = true;
    }
    const mi = tutorialMarkerInfo();
    if (mi) {
      const mp = projectToScreen(mi.x, mi.y, mi.z);
      if (mp && tutMarker) {
        tutMarker.textContent = mi.text;
        tutMarker.style.left = mp.x.toFixed(1) + 'px';
        tutMarker.style.top = mp.y.toFixed(1) + 'px';
        markOk = true;
      }
    }
  }
  if (tutNameTag) tutNameTag.hidden = !nameOk;
  if (tutMarker) tutMarker.hidden = !markOk;
}

// 电瓶车（含倾斜）的模型矩阵：+z 朝前 → 与玩家朝向一致
function ebikeBase(x, y, z, heading, lean) {
  // 车身整体前移 0.16：镜头在坐垫上方（骑手眼睛的位置），车头在前方约半个身高
  let m = M4.multiply(M4.model(x, y, z, Math.PI - heading, 1), M4.translate(0, 0, 0.16));
  if (lean) m = M4.multiply(m, M4.rotZ(-lean * 0.34));
  return m;
}
// 坐在电瓶车上的骑手（联机好友看到的自己）
function drawSeatedRider(base, meshes) {
  const tb = M4.multiply(base, M4.translate(0, 0.048, -0.16));
  drawMesh(meshes.torso, tb, {});
  drawMesh(meshes.head, tb, {});
  const arm = meshes.arm || armMesh;
  for (const side of [-1, 1]) {
    drawMesh(meshes.leg, M4.multiply(base, M4.multiply(M4.translate(side * 0.062, 0.298, -0.18), M4.rotX(-0.95))), {});
    drawMesh(arm, M4.multiply(base, M4.multiply(M4.translate(side * 0.128, 0.44, -0.11), M4.rotX(0.05))), {});
  }
}

function drawBossAction(time) {
  const a = boss.action;
  if (!a) return;
  const gy = arenaYNow();
  if (a.type === 'meteor') {
    for (const tg of a.targets) {
      const total = tg.delay + tg.fall;
      if (a.t > total) continue;
      const p = Math.min(1, a.t / total);
      const pulse = 0.55 + 0.4 * Math.sin(time * 16);
      drawMesh(fxDiscMesh.red, matPlace(tg.x, gy + 0.035, tg.z, 0, 1.15, 1, 1.15), { emissive: 1, alpha: 0.12 + 0.12 * pulse });
      drawMesh(fxRingMesh.orange, matPlace(tg.x, gy + 0.045, tg.z, time * 1.2, 1.15, 1, 1.15), { emissive: 1, alpha: 0.55 + 0.32 * pulse });
      const rr = 1.15 * (0.25 + 0.75 * (1 - p));
      drawMesh(fxRingMesh.red, matPlace(tg.x, gy + 0.05, tg.z, 0, rr, 1, rr), { emissive: 1, alpha: 0.72 });
    }
    drawMesh(boss.kind === 2 ? fxAuraOrange : fxAuraPurple, matPlace(boss.x, gy, boss.z, time * 0.8, 1.55, 1.6, 1.55), { emissive: 1, alpha: 0.16 + 0.06 * Math.sin(time * 7) });
  } else if (a.type === 'charge') {
    const yaw = Math.atan2(a.dirx, a.dirz);
    if (a.phase === 'wind') {
      const pulse = 0.6 + 0.4 * Math.sin(time * 18);
      drawMesh(fxChargeLineMesh, matPlace(boss.x, gy + 0.045, boss.z, yaw, 1.15, 1, a.maxDist), { emissive: 1, alpha: 0.16 + 0.16 * pulse });
      drawMesh(fxChargeLineMesh, matPlace(boss.x, gy + 0.05, boss.z, yaw, 0.32, 1, a.maxDist), { emissive: 1, alpha: 0.48 * pulse });
      drawMesh(fxRingMesh.orange, matPlace(boss.x + a.dirx * a.maxDist, gy + 0.05, boss.z + a.dirz * a.maxDist, 0, 1.15, 1, 1.15), { emissive: 1, alpha: 0.55 });
      drawMesh(boss.kind === 2 ? fxAuraOrange : fxAuraPurple, matPlace(boss.x, gy, boss.z, time * 1.6, 1.5, 1.3, 1.5), { emissive: 1, alpha: 0.2 });
    } else if (a.phase === 'dash') {
      drawMesh(boss.kind === 2 ? fxAuraOrange : fxAuraPurple, matPlace(boss.x, gy, boss.z, time * 2.2, 1.45, 1.1, 1.45), { emissive: 1, alpha: 0.24 });
      drawMesh(fxRingMesh.orange, matPlace(boss.x, gy + 0.05, boss.z, time * 3, 0.9, 1, 0.9), { emissive: 1, alpha: 0.5 });
    }
  } else if (a.type === 'smash' && a.phase === 'wind') {
    const p = Math.min(1, a.t / a.wind);
    const rr = a.radius * (0.35 + 0.65 * p);
    const pulse = 0.5 + 0.5 * Math.sin(time * 15);
    drawMesh(fxDiscMesh.red, matPlace(boss.x, gy + 0.035, boss.z, 0, rr, 1, rr), { emissive: 1, alpha: 0.1 + 0.08 * p + 0.04 * pulse });
    drawMesh(fxRingMesh.red, matPlace(boss.x, gy + 0.045, boss.z, 0, rr, 1, rr), { emissive: 1, alpha: 0.62 });
    drawMesh(fxRingMesh.orange, matPlace(boss.x, gy + 0.05, boss.z, 0, a.radius, 1, a.radius), { emissive: 1, alpha: 0.28 + 0.18 * pulse });
    drawMesh(fxAuraOrange, matPlace(boss.x, gy, boss.z, time * 1.2, 2.0, 1.8 + p * 0.8, 2.0), { emissive: 1, alpha: 0.15 + 0.12 * p });
  } else if (a.type === 'ray') {
    const phi = a.phiNow != null ? a.phiNow : a.phi0;
    const yawB = Math.PI / 2 - phi;
    if (a.phase === 'wind') {
      const p = Math.min(1, a.t / a.wind);
      const pulse = 0.55 + 0.45 * Math.sin(time * 16);
      drawMesh(fxChargeLinePurple, matPlace(boss.x, gy + 0.05, boss.z, yawB, 0.24, 1, a.radius), { emissive: 1, alpha: 0.32 + 0.28 * pulse });
      drawMesh(fxChargeLinePink, matPlace(boss.x, gy + 0.055, boss.z, yawB, 0.07, 1, a.radius), { emissive: 1, alpha: 0.45 + 0.45 * p });
      drawMesh(fxRingMesh.purple, matPlace(boss.x, gy + 0.06, boss.z, time * 1.4, 1.35 + p * 0.6, 1, 1.35 + p * 0.6), { emissive: 1, alpha: 0.5 });
      drawMesh(fxRingMesh.pink, matPlace(boss.x, gy + 0.07, boss.z, -time * 2.0, 0.85 + p * 0.55, 1, 0.85 + p * 0.55), { emissive: 1, alpha: 0.45 });
    } else if (a.phase === 'sweep') {
      const pulse = 0.75 + 0.25 * Math.sin(time * 22);
      const len = a.radius;
      drawMesh(fxChargeLinePurple, matPlace(boss.x, gy + 0.06, boss.z, yawB, 1.5, 1, len), { emissive: 1, alpha: 0.28 * pulse });
      drawMesh(fxChargeLinePink, matPlace(boss.x, gy + 0.07, boss.z, yawB, 0.72, 1, len), { emissive: 1, alpha: 0.6 * pulse });
      drawMesh(fxChargeLineMesh, matPlace(boss.x, gy + 0.08, boss.z, yawB, 0.26, 1, len), { emissive: 1, alpha: 0.92 });
      const ex = boss.x + Math.cos(phi) * len, ez = boss.z + Math.sin(phi) * len;
      drawMesh(fxRingMesh.pink, matPlace(ex, gy + 0.06, ez, time * 2, 1.25, 1, 1.25), { emissive: 1, alpha: 0.6 });
      drawMesh(fxRingMesh.purple, matPlace(boss.x, gy + 0.055, boss.z, time * 3, 1.3, 1, 1.3), { emissive: 1, alpha: 0.55 });
    }
  } else if (a.type === 'vortex') {
    if (a.phase === 'pull' || a.phase === 'boom') {
      const k = a.phase === 'pull' ? Math.min(1, a.t / a.pull) : 1;
      const pulse = 0.6 + 0.4 * Math.sin(time * 15);
      const rr = a.radius * (0.5 + 0.5 * k);
      drawMesh(fxDiscMesh.purple, matPlace(a.cx, gy + 0.04, a.cz, 0, rr, 1, rr), { emissive: 1, alpha: 0.24 + 0.12 * pulse });
      drawMesh(fxRingMesh.pink, matPlace(a.cx, gy + 0.05, a.cz, time * 2.4, rr * 0.95, 1, rr * 0.95), { emissive: 1, alpha: 0.72 });
      drawMesh(fxRingMesh.purple, matPlace(a.cx, gy + 0.055, a.cz, -time * 3.2, rr * 0.58, 1, rr * 0.58), { emissive: 1, alpha: 0.66 });
      drawMesh(fxAuraPurple, matPlace(a.cx, gy, a.cz, time * 2.2, rr * 0.5, 1.0 + 0.9 * k, rr * 0.5), { emissive: 1, alpha: 0.22 + 0.18 * k });
      const rr2 = a.radius * (1.25 - 0.85 * k);
      drawMesh(fxRingMesh.pink, matPlace(a.cx, gy + 0.045, a.cz, -time * 1.5, rr2, 1, rr2), { emissive: 1, alpha: 0.32 * k + 0.15 });
    }
  } else if (a.type === 'breath') {
    const yawB = Math.atan2(a.dirx, a.dirz);
    if (a.phase === 'wind') {
      const p = Math.min(1, a.t / a.wind);
      const pulse = 0.5 + 0.5 * Math.sin(time * 16);
      for (let q = 0; q < 5; q++) {
        const off = (q / 4 - 0.5) * 2 * a.half;
        drawMesh(fxChargeLineMesh, matPlace(boss.x, gy + 0.05, boss.z, yawB + off, 0.34, 1, a.range), { emissive: 1, alpha: 0.1 + 0.14 * p * pulse });
      }
      drawMesh(fxChargeLineRed, matPlace(boss.x, gy + 0.055, boss.z, yawB, 0.55, 1, a.range), { emissive: 1, alpha: 0.2 + 0.3 * p });
      drawMesh(fxRingMesh.orange, matPlace(boss.x, gy + 0.06, boss.z, time * 1.3, 1.5, 1, 1.5), { emissive: 1, alpha: 0.42 + 0.22 * pulse });
    } else if (a.phase === 'breath') {
      const len = a.range * (0.35 + 0.65 * Math.min(1, a.t / 0.18));
      const pulse = 0.7 + 0.3 * Math.sin(time * 26);
      for (let q = 0; q < 5; q++) {
        const off = (q / 4 - 0.5) * 2 * a.half * (0.62 + 0.16 * Math.sin(time * 9 + q));
        drawMesh(fxChargeLineMesh, matPlace(boss.x, gy + 0.06 + q * 0.012, boss.z, yawB + off, 0.52, 1, len), { emissive: 1, alpha: 0.2 * pulse });
      }
      drawMesh(fxChargeLineRed, matPlace(boss.x, gy + 0.07, boss.z, yawB, 0.95, 1, len), { emissive: 1, alpha: 0.32 * pulse });
      drawMesh(fxChargeLineMesh, matPlace(boss.x, gy + 0.075, boss.z, yawB, 0.34, 1, len), { emissive: 1, alpha: 0.8 });
      drawMesh(fxRingMesh.orange, matPlace(boss.x, gy + 0.06, boss.z, time * 2, 1.7, 1, 1.7), { emissive: 1, alpha: 0.42 * pulse });
    }
  } else if (a.type === 'fireball') {
    const k0 = a.t < 0.5 ? Math.min(1, a.t / 0.25) : Math.max(0, 1 - (a.t - 2.6) / 1.2);
    if (k0 > 0.02) {
      drawMesh(fxRingMesh.orange, matPlace(boss.x + Math.sin(boss.yaw) * 0.7, gy + 1.15, boss.z - Math.cos(boss.yaw) * 0.7, time * 4, 0.34 * k0 + 0.1, 1, 0.34 * k0 + 0.1), { emissive: 1, alpha: 0.55 * k0 });
    }
    for (const b of a.balls || []) {
      if (b.life <= 0) continue;
      drawMesh(fxMeteorGlowMesh, matPlace(b.x, gy + 0.85, b.z, time * 7, 0.82, 0.82, 0.82), { emissive: 1 });
      drawMesh(fxMeteorRockMesh, matPlace(b.x, gy + 0.85, b.z, -time * 5, 0.5, 0.5, 0.5), { emissive: 0.45 });
      drawMesh(fxRingMesh.orange, matPlace(b.x, gy + 0.05, b.z, time * 2.5, 0.72, 1, 0.72), { emissive: 1, alpha: 0.5 });
    }
  }
}
function drawBossFx(time) {
  for (const f of bossFx) {
    if (f.kind === 'ring') {
      const p = 1 - f.life / f.max;
      const ease = 1 - Math.pow(1 - p, 2.2);
      const r = f.r0 + (f.r1 - f.r0) * ease;
      drawMesh(fxRingMesh[f.mesh] || fxRingMesh.purple, matPlace(f.x, f.y, f.z, 0, r, 1, r), { emissive: 1, alpha: Math.max(0, f.alpha * (1 - p) * (0.65 + 0.35 * (1 - p))) });
    } else if (f.kind === 'crack') {
      const p = f.life / f.max;
      drawMesh(fxCrackMesh, matPlace(f.x, f.y, f.z, f.rot, f.r * (1.08 - 0.08 * p), 1, f.r * (1.08 - 0.08 * p)), { alpha: 0.78 * Math.min(1, p * 2.2) });
    } else if (f.kind === 'slash') {
      const p = 1 - f.life / f.max;
      const sc = f.scale * (0.78 + 0.55 * p);
      const m = M4.multiply(M4.multiply(M4.model(f.x, f.y, f.z, f.yaw, sc), M4.rotZ(f.tilt)), M4.translate(0, -0.2 * p, 0));
      drawMesh(fxSlashMesh[f.mesh] || fxSlashMesh.pink, m, { emissive: 1, alpha: Math.max(0, 1 - p) * 0.95 });
    } else if (f.kind === 'spark') {
      const p = f.life / f.max;
      const sc = f.size * (0.5 + 0.7 * p);
      drawMesh(fxSparkMesh[f.mesh] || fxSparkMesh.pink, matPlace(f.x, f.y, f.z, f.life * 9, sc, sc * 1.5, sc), { emissive: 1, alpha: Math.min(1, p * 1.8) });
    } else if (f.kind === 'meteor') {
      const p = Math.min(1, f.t / f.fall);
      if (p < 1) {
        const y = arenaYNow() + f.y0 + (f.y1 - f.y0) * (p * p * 0.55 + p * 0.45);
        drawMesh(fxMeteorRockMesh, matPlace(f.tx, y, f.tz, f.t * 7.5, 1.35, 1.35, 1.35), { emissive: 0.35 });
        drawMesh(fxMeteorGlowMesh, matPlace(f.tx, y, f.tz, -f.t * 5.5, 1.55, 1.55, 1.55), { emissive: 1 });
        drawMesh(fxRingMesh.orange, matPlace(f.tx, arenaYNow() + 0.055, f.tz, f.t * 2, 0.65, 1, 0.65), { emissive: 1, alpha: 0.5 });
      }
    } else if (f.kind === 'pillar') {
      const p = f.life / f.max;
      const sc = f.scale * (0.85 + 0.45 * (1 - p));
      drawMesh(f.mesh === 'orange' ? fxAuraOrange : fxAuraPurple, matPlace(f.x, f.y, f.z, time * 2.2, sc, f.yScale, sc), { emissive: 1, alpha: f.alpha * p });
    }
  }
}


/* ---------- Boss 的细节动作：分件姿态（待机 / 行走 / 被击中 / 普通攻击 / 陨石 / 冲撞 / 爆砸） ---------- */
function bossPose(time) {
  const act = boss.action;
  const pose = {
    lift: 0, lean: 0, roll: 0, twist: 0, extra: 1, bxShake: 0, bzShake: 0, lunge: 0,
    headX: 0, headY: 0,
    armRX: 0.06, armLX: 0.06, armROut: 0.14, armLOut: 0.14,
    lowerDy: 0, lowerSpin: time * 0.42, lowerTiltX: 0, glow: 0,
  };
  const idle = time * 1.7;
  const mv = act ? 0 : boss.moveK;
  const wp = boss.walkPhase;
  // 待机：双臂轻摆；行走：双臂前后摆动、身体左右轻晃
  pose.armRX = 0.06 + Math.sin(idle) * 0.08 + Math.sin(wp) * 0.55 * mv;
  pose.armLX = 0.06 + Math.sin(idle + 1.1) * 0.08 - Math.sin(wp) * 0.55 * mv;
  pose.armROut = 0.14 + Math.sin(idle + 0.7) * 0.03;
  pose.armLOut = 0.14 + Math.sin(idle + 1.9) * 0.03;
  pose.lean = Math.sin(wp * 0.5) * 0.03 * mv;
  pose.roll = Math.sin(wp) * 0.05 * mv;
  pose.twist = Math.sin(wp) * 0.08 * mv;
  pose.lowerDy = Math.sin(time * 1.7 - 0.9) * 0.055 - mv * 0.05;
  pose.lowerTiltX = Math.sin(idle - 0.7) * 0.05 + mv * 0.12;
  pose.lowerSpin += Math.sin(wp) * 0.35 * mv;
  pose.glow = 0.12 + 0.1 * Math.sin(time * 2.3);
  // 头部转向玩家、低头看你
  const pdx = player.x - boss.x, pdz = player.z - boss.z;
  const pd = Math.hypot(pdx, pdz) || 0.001;
  const th = Math.PI - boss.yaw;
  const c = Math.cos(th), s = Math.sin(th);
  const lx = c * pdx - s * pdz, lz = s * pdx + c * pdz;
  let hy = Math.atan2(lx, lz);
  if (hy > 0.6) hy = 0.6; else if (hy < -0.6) hy = -0.6;
  const eyeH = player.ground + EYE + player.jumpY;
  const headH = arenaYNow() + 0.34 + 1.7 * 1.16;
  let hp = Math.atan2(headH - eyeH, Math.max(0.9, pd)) * 0.7;
  if (hp > 0.42) hp = 0.42; else if (hp < -0.12) hp = -0.12;
  pose.headY = hy * 0.8;
  pose.headX = hp + Math.sin(wp * 2) * 0.025 * mv;

  // 被击中：身体后仰、头一缩、双臂张开
  if (boss.hurt > 0) {
    const hp2 = Math.min(1, boss.hurt / 0.28);
    pose.lean -= 0.15 * hp2;
    pose.headX -= 0.22 * hp2;
    pose.armRX += 0.28 * hp2; pose.armLX += 0.28 * hp2;
    pose.armROut += 0.22 * hp2; pose.armLOut += 0.22 * hp2;
    pose.lowerTiltX -= 0.1 * hp2;
    pose.glow = 1;
  }
  // 出场：下晶簇快速旋成一团、身体从低处升起
  if (boss.spawnT > 0) {
    const sp = boss.spawnT / 0.7;
    pose.lowerSpin += sp * sp * 9;
    pose.lowerDy += sp * 0.5;
    pose.headX += sp * 0.25;
  }
  // 普通攻击：右臂后拉 → 向前劈下，身体拧转
  if (boss.atkAnim > 0) {
    const p = 1 - boss.atkAnim / 0.35;
    const wind = p < 0.3 ? p / 0.3 : Math.max(0, 1 - (p - 0.3) / 0.3);
    const strike = p < 0.3 ? 0 : Math.sin(Math.min(1, (p - 0.3) / 0.7) * Math.PI);
    pose.armRX += 1.05 * wind - 1.8 * strike;
    pose.armROut += 0.35 * wind + 0.12 * strike;
    pose.armLX += 0.2 * wind - 0.4 * strike;
    pose.armLOut += 0.12 * strike;
    pose.twist += -0.26 * wind + 0.42 * strike;
    pose.lean += -0.06 * wind + 0.15 * strike;
    pose.headX += -0.08 * wind + 0.2 * strike;
    pose.headY += 0.1 * wind - 0.18 * strike;
    pose.lunge = Math.sin(p * Math.PI) * 0.3;
    pose.glow += 0.3 * wind + 0.45 * strike;
    pose.lowerSpin += Math.sin(p * Math.PI) * 0.8;
  }
  if (act) {
    if (act.type === 'meteor') {
      // 陨石砸击：双臂举过头顶、仰头望天、下晶簇急转，结束时放下
      const up = Math.min(1, act.t / 0.22);
      const down = Math.min(1, Math.max(0, (act.dur - act.t) / 0.35));
      const k = Math.min(up, down);
      const quiver = Math.sin(time * 11) * 0.06 * k;
      pose.armRX += -2.35 * k + quiver;
      pose.armLX += -2.35 * k - quiver;
      pose.armROut += 0.3 * k;
      pose.armLOut += 0.3 * k;
      pose.headX = pose.headX * (1 - k) - 0.36 * k;
      pose.headY *= 1 - k;
      pose.lift += 0.14 + Math.sin(time * 6) * 0.08;
      pose.extra += 0.05 * Math.sin(time * 8);
      pose.lean += -0.06 * k;
      pose.glow += 1.0 * k;
      pose.lowerSpin += act.t * (2.2 + 3.5 * k);
      pose.lowerDy += 0.1 * k;
      pose.lowerTiltX += 0.1 * k;
    } else if (act.type === 'charge') {
      if (act.phase === 'wind') {
        // 横冲直撞蓄力：压低身子、双臂后拉、发抖
        const e = Math.sin(Math.min(1, act.t / act.wind) * Math.PI * 0.5);
        pose.lift -= 0.26 * e;
        pose.lean += 0.16 + 0.12 * e;
        pose.armRX += 1.15 * e; pose.armLX += 1.15 * e;
        pose.armROut += 0.72 * e; pose.armLOut += 0.72 * e;
        pose.headX += 0.22 * e;
        pose.headY *= 1 - 0.6 * e;
        pose.extra -= 0.04 * e;
        pose.lowerDy += 0.12 * e;
        pose.lowerSpin += act.t * 5.5;
        pose.bxShake = Math.sin(time * 44) * 0.025 * e;
        pose.glow += 0.7 * e;
      } else if (act.phase === 'dash') {
        // 冲刺：双臂前伸、身体前倾、下晶簇向后拖
        pose.lean += 0.34;
        pose.armRX += -1.3; pose.armLX += -1.3;
        pose.armROut += 0.08; pose.armLOut += 0.08;
        pose.headX += 0.26;
        pose.headY *= 0.25;
        pose.lowerTiltX += 0.3;
        pose.lowerDy += 0.02;
        pose.lowerSpin += act.t * 7;
        pose.glow += 0.85;
      } else {
        const e = Math.max(0, 1 - act.t / act.recover);
        pose.lean += 0.34 * e;
        pose.armRX += -1.3 * e; pose.armLX += -1.3 * e;
        pose.headX += 0.26 * e;
        pose.lowerTiltX += 0.3 * e;
        pose.glow += 0.35 * e;
      }
    } else if (act.type === 'smash') {
      if (act.phase === 'wind') {
        // 野蛮爆砸蓄力：双臂高举、身体后仰、越举越高
        const p = Math.min(1, act.t / act.wind);
        const e = Math.sin(Math.min(1, p * 1.12) * Math.PI * 0.5);
        pose.lift += e * 0.82;
        pose.extra += p * 0.12;
        pose.armRX += -2.65 * e; pose.armLX += -2.65 * e;
        pose.armROut += 0.36 * e; pose.armLOut += 0.36 * e;
        pose.lean += -0.12 * e;
        pose.headX = pose.headX * (1 - 0.7 * e) - 0.12 * e;
        pose.headY *= 1 - 0.7 * e;
        pose.lowerDy += 0.16 * e;
        pose.lowerSpin += act.t * 5;
        pose.glow += 1.0 * e;
      } else {
        // 砸下：双臂猛地砸向地面，再慢慢收回
        const p = Math.min(1, act.t / act.recover);
        const slamE = Math.min(1, p / 0.22);
        const retE = p < 0.35 ? 0 : Math.min(1, (p - 0.35) / 0.65);
        const armAng = (-2.65 + 1.8 * slamE) * (1 - retE);
        pose.lift += -0.08 * (1 - p);
        pose.extra += 1.12 - 0.12 * p;
        pose.armRX += armAng; pose.armLX += armAng;
        pose.armROut += 0.36 * (1 - retE); pose.armLOut += 0.36 * (1 - retE);
        pose.lean += -0.12 * (1 - slamE) + 0.26 * slamE * (1 - retE * 0.7);
        pose.headX = pose.headX * (1 - slamE) + (0.32 * slamE) * (1 - retE * 0.6);
        pose.lowerDy -= 0.06 * slamE * (1 - p);
        pose.glow += 1.0 * (1 - retE);
      }
    } else if (act.type === 'ray') {
      const k = act.phase === 'recover' ? Math.max(0, 1 - act.t / act.recover) : Math.min(1, act.t / 0.25);
      pose.armRX += -1.55 * k; pose.armLX += -1.55 * k;
      pose.armROut += 0.4 * k; pose.armLOut += 0.4 * k;
      pose.lift += 0.08 * k;
      pose.glow += 0.95 * k;
      pose.headY = 0;
      pose.lowerSpin += act.t * 4 * k;
    } else if (act.type === 'vortex') {
      const k = act.phase === 'recover' ? 0 : Math.min(1, act.t / 0.25);
      pose.armRX += -2.15 * k; pose.armLX += -2.15 * k;
      pose.armROut += 0.55 * k; pose.armLOut += 0.55 * k;
      pose.headX = pose.headX * (1 - k) - 0.18 * k;
      pose.lift += 0.12 * k + Math.sin(time * 12) * 0.03 * k;
      pose.glow += 1.1 * k;
      pose.lowerSpin += act.t * 7 * k;
      pose.extra += 0.04 * Math.sin(time * 16) * k;
    } else if (act.type === 'breath') {
      const k = act.phase === 'wind' ? Math.min(1, act.t / 0.3) : (act.phase === 'breath' ? 1 : Math.max(0, 1 - act.t / act.recover));
      pose.lean += 0.2 * k;
      pose.headX += 0.28 * k;
      pose.headY *= 1 - 0.7 * k;
      pose.armRX += 0.55 * k; pose.armLX += 0.55 * k;
      pose.armROut += 0.28 * k; pose.armLOut += 0.28 * k;
      pose.glow += 0.9 * k;
      pose.lowerTiltX += 0.12 * k;
    } else if (act.type === 'fireball') {
      const k = act.t < 0.25 ? act.t / 0.25 : Math.max(0, 1 - (act.t - 2.6) / 1.4);
      pose.armRX += -1.2 * k; pose.armLX += -1.2 * k;
      pose.armROut += 0.4 * k; pose.armLOut += 0.4 * k;
      pose.headX = pose.headX * (1 - k) - 0.24 * k;
      pose.lift += 0.08 * k;
      pose.glow += 1.0 * k;
      pose.lowerSpin += act.t * 4 * k;
    }
  }
  return pose;
}
function drawBoss(time) {
  const gy = groundAt(boss.x, boss.z);
  const pose = bossPose(time);
  boss.pose = pose;
  const bob = Math.sin(time * 1.7) * 0.055 + Math.sin(time * 2.9 + 1.2) * 0.02;
  const grow = boss.spawnT > 0 ? 1 - 0.55 * (boss.spawnT / 0.7) : 1;
  const sc = 1.16 * grow * pose.extra;
  let root = M4.model(boss.x + pose.bxShake, gy + 0.34 + bob + pose.lift, boss.z + pose.bzShake, Math.PI - boss.yaw, sc);
  if (pose.lean) root = M4.multiply(root, M4.rotX(pose.lean));
  if (pose.roll) root = M4.multiply(root, M4.rotZ(pose.roll));
  if (pose.twist) root = M4.multiply(root, M4.model(0, 0, 0, pose.twist, 1));
  if (pose.lunge) root = M4.multiply(root, M4.translate(0, 0, pose.lunge));
  const bodyGlow = Math.max(boss.hurt > 0 ? 0.62 : 0, Math.min(0.85, 0.12 + boss.glow * 0.8 + pose.glow * 0.35 + (boss.action ? 0.15 : 0)));
  const mm = boss.kind === 2 ? bossMesh2 : bossMesh1;
  // 悬浮下晶簇：绕身体中轴慢慢旋转、上下浮动
  let lm = M4.multiply(root, M4.translate(0, BOSS_LOWER_PIVOT_Y + pose.lowerDy, 0));
  if (pose.lowerSpin) lm = M4.multiply(lm, M4.model(0, 0, 0, pose.lowerSpin, 1));
  if (pose.lowerTiltX) lm = M4.multiply(lm, M4.rotX(pose.lowerTiltX));
  drawMesh(mm.lower, lm, { emissive: bodyGlow });
  drawMesh(mm.lowerGlow, lm, { emissive: 1 });
  // 躯干
  drawMesh(mm.body, root, { emissive: bodyGlow });
  drawMesh(mm.bodyGlow, root, { emissive: 1 });
  // 头：平时盯着玩家，施法时抬头 / 低头
  let hm = M4.multiply(root, M4.translate(0, BOSS_HEAD_PIVOT_Y, BOSS_HEAD_PIVOT_Z));
  if (pose.headY) hm = M4.multiply(hm, M4.model(0, 0, 0, pose.headY, 1));
  if (pose.headX) hm = M4.multiply(hm, M4.rotX(pose.headX));
  drawMesh(mm.head, hm, { emissive: bodyGlow });
  drawMesh(mm.headGlow, hm, { emissive: 1 });
  // 双臂
  for (const side of [-1, 1]) {
    const out = side > 0 ? pose.armROut : pose.armLOut;
    const ax = side > 0 ? pose.armRX : pose.armLX;
    let am = M4.multiply(root, M4.translate(side * BOSS_SHOULDER_X, BOSS_SHOULDER_Y, 0));
    if (out) am = M4.multiply(am, M4.rotZ(out * side));
    if (ax) am = M4.multiply(am, M4.rotX(ax));
    drawMesh(side > 0 ? mm.armR : mm.armL, am, { emissive: bodyGlow });
    drawMesh(side > 0 ? mm.armGlowR : mm.armGlowL, am, { emissive: 1 });
  }
}

function render(time) {
  const w = canvas.width;

  const h = canvas.height;
  if (!w || !h) return;

  const fp = state.mode === 'first' && !menuPano;
  const aspect = w / h;
  const q = qualityPreset();
  const env = state.dim === 2 ? ARENA2_ENV : (state.dim === 1 ? ARENA_ENV : cur);
  const arenaDim = state.world === 'isle' && (state.dim === 1 || state.dim === 2);

  gl.viewport(0, 0, w, h);
  gl.clearColor(env.horizon[0], env.horizon[1], env.horizon[2], 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  // --- camera ---
  let eye;
  let vp;
  if (fp) {
    const bob = player.grounded && player.moving ? Math.sin(player.walkPhase) * 0.014 : 0;
    // 游泳时身体浮在水面，睡觉时慢慢躺下
    const swimSink = player.swimming ? Math.max(0, waterDepthAt(player.x, player.z) - 0.3) : 0;
    const sleepLay = sleepAnim ? 0.32 * Math.sin(Math.min(1, sleepAnim.t / 1.8) * Math.PI) : 0;
    const sitDrop = sitting ? 0.19 : 0;
    const rideLift = riding ? SCOOTER_DECK : 0;
    const eyeY = player.ground + EYE - sitDrop - swimSink - sleepLay + player.jumpY + bob * (riding ? 0.5 : 1) + rideLift;
    eye = [player.x, eyeY, player.z];
    const shk = pvp.shake > 0 ? pvp.shake * 2.4 : 0;
    const pYaw = player.yaw + (Math.random() - 0.5) * shk;
    const pPitch = player.pitch + (Math.random() - 0.5) * shk;
    const cp = Math.cos(pPitch);
    const sp = Math.sin(pPitch);
    const dir = [Math.sin(pYaw) * cp, sp, -Math.cos(pYaw) * cp];
    const roll = riding ? drift.lean * 0.075 : 0;
    const fovNow = settings.fov + (riding ? drift.boostVis * 14 : 0);
    const proj = M4.perspective((fovNow * Math.PI) / 180, aspect, 0.05, 120);
    const up = roll
      ? [Math.cos(player.yaw) * Math.sin(roll), Math.cos(roll), Math.sin(player.yaw) * Math.sin(roll)]
      : [0, 1, 0];
    const view = M4.lookAt(eye, [eye[0] + dir[0], eye[1] + dir[1], eye[2] + dir[2]], up);
    vp = M4.multiply(proj, view);
  } else {
    const tanHalfV = aspect >= 1 ? Math.tan((22 * Math.PI) / 180) : Math.tan((25 * Math.PI) / 180) / aspect;
    const fovy = 2 * Math.atan(tanHalfV);
    // 我的世界：俯瞰视角以自己为中心环绕；浮空岛：以岛为中心
    const look = state.world === 'mc' ? [player.x, player.ground + 0.45, player.z] : (state.dim === 1 ? [ARENA_C.x, ARENA_Y + 0.9, ARENA_C.z] : (state.dim === 2 ? [ARENA2_C.x, ARENA2_Y + 0.9, ARENA2_C.z] : CAM_LOOK));
    eye = [
      look[0] + cam.dist * Math.cos(cam.el) * Math.sin(cam.az),
      look[1] + cam.dist * Math.sin(cam.el),
      look[2] + cam.dist * Math.cos(cam.el) * Math.cos(cam.az),
    ];
    orbitDbg = { look: [look[0], look[1], look[2]], eye: [eye[0], eye[1], eye[2]] };
    const proj = M4.perspective(fovy, aspect, 0.1, (state.dim === 1 || state.dim === 2) ? 120 : 360);
    const view = M4.lookAt(eye, look, [0, 1, 0]);
    vp = M4.multiply(proj, view);
  }
  const invVp = M4.invert(vp);
  frameVp = vp;

  // --- sky ---
  gl.disable(gl.DEPTH_TEST);
  gl.depthMask(false);
  gl.disable(gl.BLEND);
  if (mainLoc.aPos >= 0) gl.disableVertexAttribArray(mainLoc.aPos);
  if (mainLoc.aNormal >= 0) gl.disableVertexAttribArray(mainLoc.aNormal);
  if (mainLoc.aColor >= 0) gl.disableVertexAttribArray(mainLoc.aColor);

  gl.useProgram(bgProg);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.enableVertexAttribArray(bgLoc.aPos);
  gl.vertexAttribPointer(bgLoc.aPos, 2, gl.FLOAT, false, 0, 0);
  gl.uniform3fv(bgLoc.uTop, env.top);
  gl.uniform3fv(bgLoc.uHorizon, env.horizon);
  gl.uniform3fv(bgLoc.uSunColor, env.sunColor);
  gl.uniform2fv(bgLoc.uSunPos, env.sunPos);
  gl.uniform1f(bgLoc.uSunSize, env.sunSize);
  gl.uniform1f(bgLoc.uStars, env.stars);
  gl.uniform1f(bgLoc.uAspect, w / h);
  gl.uniform1f(bgLoc.uTime, time);
  gl.uniform1f(bgLoc.uMode, fp ? 1 : 0);
  gl.uniformMatrix4fv(bgLoc.uInvViewProj, false, invVp);
  gl.uniform3fv(bgLoc.uCamPos, eye);
  {
    const ld = env.lightDir;
    const ll = Math.hypot(ld[0], ld[1], ld[2]) || 1;
    gl.uniform3fv(bgLoc.uSunDir, [ld[0] / ll, ld[1] / ll, ld[2] / ll]);
  }
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.disableVertexAttribArray(bgLoc.aPos);

  // --- 3d scene ---
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.depthMask(true);
  gl.useProgram(mainProg);
  gl.enableVertexAttribArray(mainLoc.aPos);
  gl.enableVertexAttribArray(mainLoc.aNormal);
  gl.enableVertexAttribArray(mainLoc.aColor);

  gl.uniformMatrix4fv(mainLoc.uViewProj, false, vp);
  gl.uniform3fv(mainLoc.uCamPos, eye);
  gl.uniform3fv(mainLoc.uLightDir, env.lightDir);
  gl.uniform3fv(mainLoc.uLightColor, env.lightColor);
  gl.uniform3fv(mainLoc.uSkyAmbient, env.skyAmbient);
  gl.uniform3fv(mainLoc.uGroundAmbient, env.groundAmbient);
  gl.uniform3fv(mainLoc.uFogColor, env.fog);
  gl.uniform1f(mainLoc.uFogDensity, (state.dim === 1 || state.dim === 2) ? (fp ? 0.022 : 0.016) : (fp ? 0.012 : 0.0034));
  gl.uniform1f(mainLoc.uTime, time);

  // 火把照明：挑离镜头最近的几支火把作为点光源（有照明距离）
  const torchCand = [];
  for (const b of blocks) {
    if (!b.alive || b.mc || b.mat !== 'torch') continue;
    if (b.world && b.world !== state.world) continue;
    const lx = b.x, ly = b.y + 0.1, lz = b.z;
    const ddx = lx - eye[0], ddy = ly - eye[1], ddz = lz - eye[2];
    torchCand.push({ x: lx, y: ly, z: lz, d2: ddx * ddx + ddy * ddy + ddz * ddz });
  }
  torchCand.sort((a, b) => a.d2 - b.d2);
  const torchN = Math.min(q.lights, torchCand.length);
  torchLightFlat.fill(0);
  for (let i = 0; i < torchN; i++) {
    torchLightFlat[i * 3] = torchCand[i].x;
    torchLightFlat[i * 3 + 1] = torchCand[i].y;
    torchLightFlat[i * 3 + 2] = torchCand[i].z;
  }
  lastTorchN = torchN;
  gl.uniform1i(mainLoc.uTorchCount, torchN);
  gl.uniform3fv(mainLoc.uTorchPos, torchLightFlat);
  gl.uniform1f(mainLoc.uTorchRange, TORCH_LIGHT_RANGE);
  gl.uniform1f(mainLoc.uTorchPower, 0.35 + 0.9 * env.windowGlow);

  if (state.world === 'isle' && state.dim === 1) {
    drawMesh(arenaMesh, M4.model(ARENA_C.x, ARENA_Y, ARENA_C.z, 0, 1), {});
    drawMesh(arenaGlowMesh, M4.model(ARENA_C.x, ARENA_Y, ARENA_C.z, 0, 1), { emissive: 1 });
    drawMesh(warpSteleMesh, M4.model(ARENA_STELE.x, ARENA_Y, ARENA_STELE.z, 0.85, 1), {});
  } else if (state.world === 'isle' && state.dim === 2) {
    drawMesh(fireArenaMesh, M4.model(ARENA2_C.x, ARENA2_Y, ARENA2_C.z, 0, 1), {});
    drawMesh(fireArenaGlowMesh, M4.model(ARENA2_C.x, ARENA2_Y, ARENA2_C.z, 0, 1), { emissive: 1 });
    drawMesh(lavaRingMesh, M4.model(ARENA2_C.x, ARENA2_Y, ARENA2_C.z, time * 0.02, 1), { emissive: 1, alpha: 0.94 });
    drawMesh(portalMesh, M4.model(ARENA2_PORTAL.x, ARENA2_Y, ARENA2_PORTAL.z, 0.85, 1.0), {});
    drawMesh(portalGlowMesh, M4.model(ARENA2_PORTAL.x, ARENA2_Y, ARENA2_PORTAL.z, 0.85, 1.0), { emissive: 1 });
  } else if (state.world === 'isle' && state.dim === 0 && !pcMc && !tutorial.active && story.beacon) {
    const wgy = terrainY(WARP_STELE.x, WARP_STELE.z);
    drawMesh(warpSteleMesh, M4.model(WARP_STELE.x, wgy, WARP_STELE.z, -0.5, 1), {});
  }
  if (!arenaDim) {
    drawMesh(worldMesh, IDENTITY, {});
    if (archMesh && state.world === 'isle') drawMesh(archMesh, IDENTITY, {});
    if (treeMesh) drawMesh(treeMesh, IDENTITY, {});
    if (MC.built && state.world === 'mc') {
      if (mcDirty) mcRebuildMesh();
      if (mcMesh) drawMesh(mcMesh, IDENTITY, {});
    }
    drawMesh(glowMesh, IDENTITY, { emissive: env.windowGlow });
    drawMesh(lanternLightMesh, IDENTITY, { emissive: lampOn ? 0.3 + 0.7 * env.windowGlow : 0 });

    // 门扇
    {
      const m = M4.model(doorHingeW.x, HOUSE.baseY, doorHingeW.z, HOUSE.yaw - doorState.open * 1.9, HOUSE.S);
      drawMesh(doorMesh, m, {});
    }

    // 篝火：光与火苗（点燃时）
    if (fireOn) {
      const fy = terrainY(FIRE.x, FIRE.z);
      const fk = 1 + Math.sin(time * 13) * 0.07 + Math.sin(time * 7.3 + 1.4) * 0.06;
      drawMesh(fireLightMesh, IDENTITY, { emissive: 0.5 + 0.25 * Math.sin(time * 11) });
      drawMesh(flameMesh, M4.model(FIRE.x, fy + 0.1, FIRE.z, 0, fk), { emissive: 1 });
    }

    // 野花
    for (const f of flowerMeshes) {
      if (!f.picked) drawMesh(f.mesh, IDENTITY, {});
    }

    // 睡莲
    drawMesh(lilyMesh, IDENTITY, {});
  }

  // 电瓶车：骑上时出现在脚下（第一人称低头能看到车把和车头，联机好友能看到整车）
  if (riding && !pcMc) {
    const rideBob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 0.008 : 0;
    const drifting = (drift.active || drift.boost > 0) && drift.hasDir;
    const heading = drifting ? Math.atan2(drift.dx, -drift.dz) : player.yaw;
    const bm = ebikeBase(player.x, player.ground + player.jumpY + rideBob, player.z, heading, drift.lean);
    drawMesh(scooterMesh, bm, {});
  }

  // 小人：只在俯瞰视角画全身；第一人称不画腿（已按需求移除）。
  if (!fp && !sleepAnim) {
    const lift = player.jumpY + (player.moving ? Math.abs(Math.sin(player.walkPhase)) * 0.015 : 0) + (riding ? SCOOTER_DECK : 0);
    const base = M4.model(player.x, player.ground + lift, player.z, Math.PI - player.yaw, 1);
    const swing = !riding && player.grounded && player.moving ? Math.sin(player.walkPhase) * 0.06 : 0;
    for (const side of [-1, 1]) {
      const s = side === 1 ? swing : -swing;
      const m = M4.multiply(base, M4.multiply(M4.translate(side * 0.065, 0.25, 0), M4.rotX(s)));
      drawMesh(explorerLegMesh, m, {});
    }
    drawMesh(explorerTorsoMesh, base, {});
    drawMesh(explorerHeadMesh, base, {});
  }

  // 矿洞方块与瞄准高亮
  if (!arenaDim) {
    for (const b of blocks) {
      if (!b.alive || b.mc) continue;
      if (b.world && b.world !== state.world) continue;
      if (b.mat === 'workbench') {
        // 放置的工作台：模型原点在底部，缩到方块大小立在地上
        drawMesh(matMeshes.workbench, M4.model(b.x, b.y - BLOCK * 0.5 + 0.004, b.z, 0, 0.52), {});
      } else if (b.mat === 'portal') {
        const pm = M4.model(b.x, b.y - BLOCK * 0.5 + 0.004, b.z, 0.5, 0.5);
        drawMesh(portalMesh, pm, {});
        drawMesh(portalGlowMesh, pm, { emissive: 1 });
      } else if (b.mat === 'forge') {
        const fm = M4.model(b.x, b.y - BLOCK * 0.5 + 0.004, b.z, 0, 0.46);
        drawMesh(forgeMesh, fm, {});
        drawMesh(forgeGlowMesh, fm, { emissive: 1 });
      } else {
        drawMesh(matMeshes[b.mat], M4.model(b.x, b.y, b.z, 0, b.mat === 'torch' ? BLOCK : BLOCK), b.mat === 'torch' ? { emissive: 0.9 } : {});
      }
    }
    drawMesh(workbenchMesh, M4.model(WORKBENCH.x, terrainY(WORKBENCH.x, WORKBENCH.z), WORKBENCH.z, 0.6, 1), {});
  }
  if (fp && targetedBlock && targetedBlock.alive && BLOCK_MATS[targetedBlock.mat].hp > 0) {
    const tbm = targetedBlock.mat === 'workbench'
      ? M4.model(targetedBlock.x, targetedBlock.y - BLOCK * 0.5 + 0.004, targetedBlock.z, 0, 0.52 * 1.06)
      : M4.model(targetedBlock.x, targetedBlock.y, targetedBlock.z, 0, BLOCK * 1.08);
    drawMesh(matMeshes[targetedBlock.mat], tbm, { alpha: 0.35, emissive: 0.6 });
  }

  // 联机：画其他玩家（不同颜色的小人，位置平滑插值，帧率无关）
  if (net.status === 'on' && net.peers.size) {
    const nowG = performance.now();
    const dtG = Math.min(0.05, Math.max(0.001, (nowG - lastGhostT) / 1000));
    lastGhostT = nowG;
    const k = 1 - Math.exp(-dtG * 10);
    for (const pr of net.peers.values()) {
      if (pr.w && pr.w !== state.world) continue;
      pr.dx += (pr.x - pr.dx) * k;
      pr.dz += (pr.z - pr.dz) * k;
      let d = pr.yaw - pr.dyaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      pr.dyaw += d * k;
      const bob = pr.mv ? Math.abs(Math.sin(time * 6)) * 0.015 : 0;
      const gy = Math.max(groundAt(pr.dx, pr.dz), ghostTopUnder(pr.dx, pr.dz));
      if (pr.sc) {
        const bm = ebikeBase(pr.dx, gy + pr.jy, pr.dz, pr.dyaw, 0);
        drawMesh(scooterMesh, bm, {});
        drawSeatedRider(bm, pr.mesh);
      } else {
        const base = M4.model(pr.dx, gy + pr.jy + bob, pr.dz, Math.PI - pr.dyaw, 1);
        const swing = pr.mv ? Math.sin(time * 6) * 0.06 : 0;
        for (const side of [-1, 1]) {
          const s = side === 1 ? swing : -swing;
          const m = M4.multiply(base, M4.multiply(M4.translate(side * 0.065, 0.25, 0), M4.rotX(s)));
          drawMesh(pr.mesh.leg, m, {});
        }
        drawMesh(pr.mesh.torso, base, {});
        drawMesh(pr.mesh.head, base, {});
        // v6.3：好友也有双臂；拿着工具会显示工具，挥手/挥砍时会动
        const nowA = performance.now();
        const atkK = pr.atkAt ? Math.max(0, 1 - (nowA - pr.atkAt) / 260) : 0;
        const waving = pr.emote && pr.emote.e === 'wave' && nowA < pr.emote.until;
        const walkArm = pr.mv ? Math.sin(time * 6) * 0.5 : 0;
        const armMeshP = pr.mesh.arm || armMesh;
        const holdTool = pr.tool && pr.tool !== 'hand' && pr.tool !== 'build' && toolMeshes[pr.tool];
        for (const side of [-1, 1]) {
          let ax = 1.42 + (side === 1 ? -walkArm : walkArm);
          if (side === 1) {
            if (atkK > 0) ax = 1.42 - Math.sin((1 - atkK) * Math.PI) * 2.3;
            else if (holdTool) ax = 0.68;
            if (waving) ax = -1.4 + Math.sin(nowA / 85) * 0.4;
          }
          const am = M4.multiply(base, M4.multiply(M4.translate(side * 0.147, 0.405, 0), M4.rotX(ax)));
          drawMesh(armMeshP, am, {});
          if (side === 1 && holdTool && !waving) {
            const tm = M4.multiply(am, M4.multiply(M4.translate(0, 0, 0.27), M4.rotX(-0.9)));
            drawMesh(toolMeshes[pr.tool], tm, {});
          }
        }
      }
    }
  }

  // 丧尸
  for (const zb of zombies) {
    const em = zb.hurt > 0 ? { emissive: 0.45 } : {};
    const base = M4.model(zb.x, zb.y, zb.z, Math.PI - zb.yaw, 1);
    const sw = zb.mv ? Math.sin(zb.anim) * 0.55 : 0;
    for (const side of [-1, 1]) {
      const s = side === 1 ? sw : -sw;
      drawMesh(zombieMeshes.leg, M4.multiply(base, M4.multiply(M4.translate(side * 0.065, 0.25, 0), M4.rotX(s))), em);
    }
    for (const side of [-1, 1]) {
      drawMesh(zombieMeshes.arm, M4.multiply(base, M4.multiply(M4.translate(side * 0.135, 0.40, 0.05), M4.rotX(-1.35))), em);
    }
    drawMesh(zombieMeshes.torso, base, em);
    drawMesh(zombieMeshes.head, base, em);
  }

  // 主线：浮空灯台与星核（新手教程里不显示）
  if (state.world === 'isle' && !pcMc && !tutorial.active) {
    const by = groundAt(BEACON.x, BEACON.z);
    drawMesh(beaconMesh, M4.model(BEACON.x, by + 0.004, BEACON.z, 0, 1), {});
    drawMesh(beaconCrystalMesh, M4.model(BEACON.x, by + 1.42 + Math.sin(time * 1.5) * 0.025, BEACON.z, time * 0.35, 1), { emissive: story.beacon ? 1 : 0.22 });
    const cores = storyCoreList();
    if (story.beacon) {
      // 星核归位：所有星核浮在正岛（大岛）正上方，慢慢转成一圈
      for (let i = 0; i < cores.length; i++) {
        const a = (i / cores.length) * Math.PI * 2 + time * 0.22;
        const cx = CORE_RING.x + Math.cos(a) * CORE_RING.r;
        const cz = CORE_RING.z + Math.sin(a) * CORE_RING.r;
        const cy = CORE_RING.y + Math.sin(time * 1.5 + i * 1.7) * 0.16;
        drawMesh(storyCoreMesh, M4.model(cx, cy, cz, time * 1.1 + i, 1.05), { emissive: 1 });
      }
    } else {
      for (let i = 0; i < cores.length; i++) {
        if (story.cores[i]) continue;
        const cp = cores[i];
        const cy = cp.y + Math.sin(time * 1.8 + i * 2.1) * 0.08;
        drawMesh(storyCoreMesh, M4.model(cp.x, cy, cp.z, time * 1.1 + i, 1), { emissive: 1 });
      }
    }
  }

  // Boss「星蚀巨兽」
  if (boss.active && state.world === 'isle' && (state.dim === 1 || state.dim === 2) && !pcMc && !tutorial.active) drawBoss(time);

  // 新手教程引导者 ZDY（星期四）
  if (tutorial.active && state.world === 'isle' && !pcMc) {
    const g = tutorial.guide;
    const gy = groundAt(g.x, g.z);
    const bob = Math.sin(time * 1.8) * 0.008;
    const base = M4.model(g.x, gy + 0.02 + bob, g.z, Math.PI - g.yaw, 1);
    for (const side of [-1, 1]) {
      const m = M4.multiply(base, M4.multiply(M4.translate(side * 0.065, 0.25, 0), M4.rotX(0)));
      drawMesh(guideLegMesh, m, {});
    }
    drawMesh(guideTorsoMesh, base, {});
    drawMesh(guideHeadMesh, base, {});
    const wave = Math.sin(time * 5.5) * 0.22;
    drawMesh(guideArmMesh, M4.multiply(base, M4.multiply(M4.translate(0.15, 0.405, 0), M4.rotX(-1.45 + wave))), {});
  }

  // 第一人称：屏幕下方伸出的一双手臂（走路时随步伐轻摆），右手拿工具
  let handTip = null;
  handDbg = null;
  if (fp) {
    const cp = Math.cos(player.pitch);
    const sp = Math.sin(player.pitch);
    const F = [Math.sin(player.yaw) * cp, sp, -Math.cos(player.yaw) * cp];
    const R = [Math.cos(player.yaw), 0, Math.sin(player.yaw)];
    const U = [
      R[1] * F[2] - R[2] * F[1],
      R[2] * F[0] - R[0] * F[2],
      R[0] * F[1] - R[1] * F[0],
    ];
    const walk = player.grounded && player.moving ? Math.sin(player.walkPhase) : 0;
    const idle = Math.sin(time * 1.5) * 0.006;
    const swingK = swingAmount();
    for (const side of [-1, 1]) {
      const sway = walk * 0.018 * side;
      // 右手挥砍：手臂向下压、向前送、略向左收
      const sw = side === 1 ? swingK : 0;
      const offR = side * 0.172 - sw * 0.055;
      const offU = -0.212 + idle + sway - sw * 0.075;
      const offF = 0.27 + sw * 0.055;
      const px = eye[0] + R[0] * offR + U[0] * offU + F[0] * offF;
      const py = eye[1] + R[1] * offR + U[1] * offU + F[1] * offF;
      const pz = eye[2] + R[2] * offR + U[2] * offU + F[2] * offF;
      let zx = F[0] + U[0] * (0.2 + sway * 2.5 - sw * 0.6) + R[0] * (side * -0.42 + sw * 0.2);
      let zy = F[1] + U[1] * (0.2 + sway * 2.5 - sw * 0.6) + R[1] * (side * -0.42 + sw * 0.2);
      let zz = F[2] + U[2] * (0.2 + sway * 2.5 - sw * 0.6) + R[2] * (side * -0.42 + sw * 0.2);
      const zl = Math.hypot(zx, zy, zz) || 1;
      zx /= zl; zy /= zl; zz /= zl;
      const d = R[0] * zx + R[1] * zy + R[2] * zz;
      let xx = R[0] - zx * d;
      let xy = R[1] - zy * d;
      let xz = R[2] - zz * d;
      const xl = Math.hypot(xx, xy, xz) || 1;
      xx /= xl; xy /= xl; xz /= xl;
      let yx = zy * xz - zz * xy;
      let yy = zz * xx - zx * xz;
      let yz = zx * xy - zy * xx;
      const yl = Math.hypot(yx, yy, yz) || 1;
      yx /= yl; yy /= yl; yz /= yl;
      const sc = 0.52;
      const m = new Float32Array([
        xx * sc, xy * sc, xz * sc, 0,
        yx * sc, yy * sc, yz * sc, 0,
        zx * sc, zy * sc, zz * sc, 0,
        px, py, pz, 1,
      ]);
      drawMesh(armMesh, m, {});
      if (side === 1) {
        const tx = px + zx * 0.2;
        const ty = py + zy * 0.2;
        const tz = pz + zz * 0.2;
        handTip = { px: tx, py: ty, pz: tz, R: [xx, xy, xz], U: [yx, yy, yz], F: [zx, zy, zz] };
      }
    }
    // 右手里的工具（新的握法：工具立着握在掌心，轴朝上偏前，正脸对着玩家，挥动时向前劈下）
    if (handTip && curTool !== 'hand' && toolMeshes[curTool]) {
      const h = handTip;
      const hold = TOOL_HOLD[curTool] || { gripZ: -0.03, scale: 0.95 };
      // 掌心：手部网格中心（handTip 在指尖外侧 0.06 左右）
      const palmX = h.px - h.F[0] * 0.06;
      const palmY = h.py - h.F[1] * 0.06;
      const palmZ = h.pz - h.F[2] * 0.06;
      // 工具轴：向上为主，略朝前、略向屏幕中央
      // 注意：手臂基的 U 轴是朝下的（z × x），这里取反得到真正的世界“上”
      const upX = -h.U[0], upY = -h.U[1], upZ = -h.U[2];
      let zx = upX * 0.88 + h.F[0] * 0.42 - h.R[0] * 0.10;
      let zy = upY * 0.88 + h.F[1] * 0.42 - h.R[1] * 0.10;
      let zz = upZ * 0.88 + h.F[2] * 0.42 - h.R[2] * 0.10;
      const zl = Math.hypot(zx, zy, zz) || 1;
      zx /= zl; zy /= zl; zz /= zl;
      // 工具 x 轴：右手方向在工具轴垂直平面上的投影
      const dR = h.R[0] * zx + h.R[1] * zy + h.R[2] * zz;
      let xx = h.R[0] - zx * dR;
      let xy = h.R[1] - zy * dR;
      let xz = h.R[2] - zz * dR;
      const xl = Math.hypot(xx, xy, xz) || 1;
      xx /= xl; xy /= xl; xz /= xl;
      // 工具 y 轴 = x × z，朝向玩家（工具正脸对着屏幕）
      let yx = xy * zz - xz * zy;
      let yy = xz * zx - xx * zz;
      let yz = xx * zy - xy * zx;
      const yl = Math.hypot(yx, yy, yz) || 1;
      yx /= yl; yy /= yl; yz /= yl;
      // 挥砍：先绕 x 轴向前劈下（1.35 rad），再绕 y 轴向左横扫
      const chop = swingK * 1.35;
      const sweep = swingK * 0.55;
      const cs = Math.cos(chop), sn = Math.sin(chop);
      const yx1 = yx * cs + zx * sn;
      const yy1 = yy * cs + zy * sn;
      const yz1 = yz * cs + zz * sn;
      const zx1 = zx * cs - yx * sn;
      const zy1 = zy * cs - yy * sn;
      const zz1 = zz * cs - yz * sn;
      const cw = Math.cos(sweep), sw2 = Math.sin(sweep);
      // 绕 y1 轴旋转：x 与 z1 在垂直 y1 的平面内转
      const xx2 = xx * cw - zx1 * sw2;
      const xy2b = xy * cw - zy1 * sw2;
      const xz2b = xz * cw - zz1 * sw2;
      const zx2 = zx1 * cw + xx * sw2;
      const zy2 = zy1 * cw + xy * sw2;
      const zz2 = zz1 * cw + xz * sw2;
      const yx2 = yx1, yy2 = yy1, yz2 = yz1;
      const sc2 = hold.scale;
      // 握点：让工具的 gripZ 处落在掌心
      const offZ = hold.gripZ * sc2;
      const tx = palmX - zx2 * offZ;
      const ty = palmY - zy2 * offZ;
      const tz = palmZ - zz2 * offZ;
      const tm = new Float32Array([
        xx2 * sc2, xy2b * sc2, xz2b * sc2, 0,
        yx2 * sc2, yy2 * sc2, yz2 * sc2, 0,
        zx2 * sc2, zy2 * sc2, zz2 * sc2, 0,
        tx, ty, tz, 1,
      ]);
      handDbg = { z: [zx2, zy2, zz2], y: [yx2, yy2, yz2], x: [xx2, xy2b, xz2b], p: [tx, ty, tz], palm: [palmX, palmY, palmZ] };
      drawMesh(toolMeshes[curTool], tm, {});
    }
  }

  for (const c of clouds) {
    const y = c.y + Math.sin(time * c.bobFreq + c.phase) * c.bobAmp;
    const px = Math.cos(c.angle) * c.radius;
    const pz = Math.sin(c.angle) * c.radius;
    drawMesh(c.mesh, M4.model(px, y, pz, -c.angle * 0.5, c.scale), {});
  }

  if (q.effects) {
    for (const c of cloudSea) {
      const y = c.y + Math.sin(time * c.bobFreq + c.phase) * c.bobAmp;
      const px = Math.cos(c.angle) * c.radius;
      const pz = Math.sin(c.angle) * c.radius;
      drawMesh(c.mesh, M4.model(px, y, pz, -c.angle * 0.5, c.scale), {});
    }
  }

  {
    // 围绕大岛转的小浮岛：有群岛后要绕到群岛外面，否则会穿过小岛和桥面
    const satR = Math.max(sat.radius, (ARCH.reach || 0) + 3.5);
    const px = Math.cos(sat.angle) * satR;
    const pz = Math.sin(sat.angle) * satR;
    const py = sat.baseY + Math.sin(time * 0.8 + 1.3) * 0.16;
    drawMesh(satelliteMesh, M4.model(px, py, pz, -sat.angle, 1.5), {});
  }

  // 白天与晨昏：盘旋的飞鸟和花丛边的蝴蝶
  if (q.effects && env.stars < 0.58) {
    for (const b of birds) {
      const a = b.phase + time * b.speed;
      const px = Math.cos(a) * b.radius;
      const pz = Math.sin(a) * b.radius;
      const py = b.y + Math.sin(time * 0.7 + b.phase) * 0.18;
      drawMesh(birdMesh, M4.model(px, py, pz, -a, b.scale), {});
    }
    for (const b of butterflies) {
      const a = b.phase + time * b.speed;
      const px = b.x + Math.cos(a) * b.r;
      const pz = b.z + Math.sin(a * 0.9 + b.phase * 0.5) * b.r * 0.72;
      const py = b.y + Math.sin(time * 2.1 + b.phase) * 0.055;
      const flap = 0.28 + 0.72 * Math.abs(Math.sin(time * 15 + b.phase * 3));
      drawMesh(butterflyMeshes[b.type].mesh, matPlace(px, py, pz, -a + b.phase, flap, 1, 1), {});
    }
  }

  // 黄昏之后：池塘、树丛与屋前的萤火虫
  if (q.effects && env.stars > 0.3) {
    for (const f of fireflies) {
      const a = time * f.speed + f.phase;
      const px = f.x + Math.cos(a) * f.amp;
      const pz = f.z + Math.sin(a * 0.8 + f.phase) * f.amp * 0.7;
      const py = f.y + Math.sin(time * 1.3 + f.phase) * 0.11;
      const pulse = 0.6 + 0.4 * Math.sin(time * 2.6 + f.phase * 2.1);
      const sc = f.size * (0.72 + 0.42 * pulse);
      drawMesh(fireflyMesh, matPlace(px, py, pz, 0, sc, sc, sc), { emissive: 1 });
    }
  }

  // --- transparent pass ---
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);

  drawMesh(waterfallMesh, IDENTITY, { flow: true, alpha: 0.94 });

  // 湖面涟漪与水下壁
  drawMesh(pondFlowMesh, IDENTITY, { flow: true, alpha: 0.5 });
  drawMesh(pondWallMesh, IDENTITY, { alpha: 0.9 });

  if (q.effects) {
    for (const m of mist) {
      const py = m.y + Math.sin(time * 0.7 + m.phase) * 0.08;
      const px = m.x + Math.cos(time * 0.4 + m.phase) * 0.08;
      drawMesh(puffMesh, M4.model(px, py, m.z, time * 0.05 + m.phase, m.s), { alpha: 0.42 });
    }

    for (const s of smoke) {
      const f = (time * 0.24 + s.offset) % 1;
      const py = cottage.chimneyTop[1] + f * 1.15;
      const px = cottage.chimneyTop[0] + Math.sin(f * 5 + s.offset * 9) * 0.1 + f * 0.2;
      const pz = cottage.chimneyTop[2] + Math.cos(f * 4 + s.offset * 7) * 0.08 - f * 0.12;
      const sc = 0.1 + f * 0.14;
      drawMesh(puffMesh, M4.model(px, py, pz, f * 2 + s.offset, sc), { alpha: 0.34 * (1 - f) });
    }

    // 电瓶车漂移 / 冲刺时后轮扬起的尘土
    for (const p of driftPuffs) {
      const f = 1 - p.life / p.max;
      drawMesh(puffMesh, M4.model(p.x, p.y + 0.02 + f * 0.18, p.z, p.rot + f * 1.6, p.s * (0.55 + f * 1.15)), { alpha: (1 - f) * 0.38 });
    }
  }

  // 主线：星核光柱、归位后的强烈光芒与光晕
  if (state.world === 'isle' && !pcMc && !tutorial.active) {
    const by = groundAt(BEACON.x, BEACON.z);
    const cores = storyCoreList();
    if (story.beacon) {
      drawMesh(beaconBeamMesh, M4.model(BEACON.x, by + 1.38, BEACON.z, time * 0.12, 1), { alpha: 0.28, emissive: 1 });
      drawMesh(beaconCrystalMesh, M4.model(BEACON.x, by + 1.42, BEACON.z, time * 0.35, 1.7), { alpha: 0.2, emissive: 1 });
      // 星核圈射向天空的强光柱（召唤 Boss 时最亮）
      let beamA = 0.42;
      if (boss.cutscene >= 0) {
        const ct = boss.cutscene;
        beamA = ct < 0.9 ? 0.3 + (ct / 0.9) * 0.5 : ct < 1.8 ? 0.92 : Math.max(0.36, 0.92 - (ct - 1.8) / 0.8 * 0.5);
      }
      beamA = Math.max(0.2, Math.min(0.95, beamA));
      drawMesh(bigBeamMesh, M4.model(CORE_RING.x, CORE_RING.y - 0.25, CORE_RING.z, time * 0.15, 1), { alpha: beamA, emissive: 1 });
      drawMesh(bigBeamMesh, M4.model(CORE_RING.x, CORE_RING.y - 0.25, CORE_RING.z, time * 0.15 + 0.78, 1), { alpha: beamA * 0.5, emissive: 1 });
      for (let i = 0; i < cores.length; i++) {
        const a = (i / cores.length) * Math.PI * 2 + time * 0.22;
        const cx = CORE_RING.x + Math.cos(a) * CORE_RING.r;
        const cz = CORE_RING.z + Math.sin(a) * CORE_RING.r;
        const cy = CORE_RING.y + Math.sin(time * 1.5 + i * 1.7) * 0.16;
        drawMesh(storyCoreMesh, M4.model(cx, cy, cz, time * 1.1 + i, 1.75), { alpha: 0.18, emissive: 1 });
      }
    } else {
      for (let i = 0; i < cores.length; i++) {
        if (story.cores[i]) continue;
        const cp = cores[i];
        const cy = cp.y + Math.sin(time * 1.8 + i * 2.1) * 0.08;
        drawMesh(coreBeamMesh, M4.model(cp.x, cy - 0.32, cp.z, i * 1.1 + time * 0.1, 1), { alpha: 0.24, emissive: 1 });
        drawMesh(storyCoreMesh, M4.model(cp.x, cy, cp.z, time * 1.1 + i, 1.6), { alpha: 0.2, emissive: 1 });
      }
    }
  }

  // Boss 第二维度：符文、石碑光晕、Boss 常驻光环、技能预警与粒子
  if (state.world === 'isle' && state.dim === 1 && !pcMc && !tutorial.active) {
    drawMesh(arenaRuneMesh, M4.model(ARENA_C.x, ARENA_Y + 0.02, ARENA_C.z, time * 0.1, 1), { emissive: 1, alpha: 0.5 + 0.22 * Math.sin(time * 2.1) });
    drawMesh(warpSteleGlowMesh, M4.model(ARENA_STELE.x, ARENA_Y, ARENA_STELE.z, 0.85, 1), { emissive: 1, alpha: 0.9 });
    drawMesh(fxRingMesh.cyan, matPlace(ARENA_STELE.x, ARENA_Y + 0.05, ARENA_STELE.z, time * 0.6, 0.95, 1, 0.95), { emissive: 1, alpha: 0.32 + 0.18 * Math.sin(time * 2.5) });
    for (let k = 0; k < 10; k++) {
      const ang = time * (0.16 + k * 0.012) + k * 1.9;
      const rr = 2.6 + ((k * 2.7) % 5.8);
      const yy = 1.0 + ((k * 1.9) % 3.0) + Math.sin(time * 1.3 + k) * 0.25;
      const sc = 0.08 + 0.05 * Math.sin(time * 2 + k);
      drawMesh(fxSparkMesh[k % 3 === 0 ? 'pink' : (k % 3 === 1 ? 'purple' : 'cyan')], matPlace(ARENA_C.x + Math.cos(ang) * rr, ARENA_Y + yy, ARENA_C.z + Math.sin(ang) * rr, time + k, sc, sc * 1.6, sc), { emissive: 1, alpha: 0.5 + 0.3 * Math.sin(time * 2 + k) });
    }
    if (boss.active) {
      const gy = ARENA_Y;
      const pulse = 0.5 + 0.35 * Math.sin(time * 2.6);
      drawMesh(fxRingMesh.purple, matPlace(boss.x, gy + 0.05, boss.z, time * 0.3, 2.25, 1, 2.25), { emissive: 1, alpha: 0.42 + 0.18 * pulse });
      drawMesh(fxRingMesh.pink, matPlace(boss.x, gy + 0.06, boss.z, -time * 0.45, 1.4, 1, 1.4), { emissive: 1, alpha: 0.3 + 0.14 * pulse });
      for (let k = 0; k < 4; k++) {
        const a = time * (1.3 + k * 0.1) + (k * Math.PI) / 2;
        const rr = 1.25 + Math.sin(time * 2 + k) * 0.15;
        const yy = 0.75 + Math.sin(time * 2.7 + k * 1.7) * 0.35;
        const sc = 0.22 + 0.05 * Math.sin(time * 3 + k);
        drawMesh(fxSparkMesh[k % 2 ? 'pink' : 'purple'], matPlace(boss.x + Math.cos(a) * rr, gy + yy, boss.z + Math.sin(a) * rr, time * 2 + k, sc, sc * 1.5, sc), { emissive: 1 });
      }
    }
    drawBossAction(time);
    drawBossFx(time);
  } else if (state.world === 'isle' && state.dim === 2 && !pcMc && !tutorial.active) {
    // 火云维度：地面符文、传送门光环、上升的火星余烬、Boss 常驻火焰光环
    drawMesh(fireArenaRuneMesh, M4.model(ARENA2_C.x, ARENA2_Y + 0.02, ARENA2_C.z, time * 0.14, 1), { emissive: 1, alpha: 0.55 + 0.2 * Math.sin(time * 2.4) });
    drawMesh(fxRingMesh.orange, matPlace(ARENA2_PORTAL.x, ARENA2_Y + 0.05, ARENA2_PORTAL.z, time * 0.5, 1.15, 1, 1.15), { emissive: 1, alpha: 0.34 + 0.18 * Math.sin(time * 2.6) });
    for (let k = 0; k < 14; k++) {
      const ang = time * (0.14 + k * 0.01) + k * 1.9;
      const rr = 2.2 + ((k * 2.3) % 6.4);
      const yy = 0.5 + ((time * (0.5 + (k % 3) * 0.16) + k * 0.7) % 4.2);
      const sc = 0.06 + 0.04 * Math.sin(time * 2 + k);
      drawMesh(fxSparkMesh[k % 3 === 0 ? 'orange' : (k % 3 === 1 ? 'red' : 'white')], matPlace(ARENA2_C.x + Math.cos(ang) * rr, ARENA2_Y + yy, ARENA2_C.z + Math.sin(ang) * rr, time + k, sc, sc * 1.7, sc), { emissive: 1, alpha: 0.45 + 0.35 * Math.sin(time * 3 + k) });
    }
    if (boss.active) {
      const gy = ARENA2_Y;
      const pulse = 0.5 + 0.35 * Math.sin(time * 2.6);
      drawMesh(fxRingMesh.orange, matPlace(boss.x, gy + 0.05, boss.z, time * 0.3, 2.25, 1, 2.25), { emissive: 1, alpha: 0.42 + 0.18 * pulse });
      drawMesh(fxRingMesh.red, matPlace(boss.x, gy + 0.06, boss.z, -time * 0.45, 1.4, 1, 1.4), { emissive: 1, alpha: 0.32 + 0.14 * pulse });
      for (let k = 0; k < 5; k++) {
        const a = time * (1.5 + k * 0.12) + (k * Math.PI * 2) / 5;
        const rr = 1.2 + Math.sin(time * 2 + k) * 0.15;
        const yy = 0.6 + Math.sin(time * 2.7 + k * 1.7) * 0.35 + (k % 2) * 0.5;
        const sc = 0.18 + 0.05 * Math.sin(time * 3 + k);
        drawMesh(fxSparkMesh[k % 2 ? 'orange' : 'red'], matPlace(boss.x + Math.cos(a) * rr, gy + yy, boss.z + Math.sin(a) * rr, time * 2 + k, sc, sc * 1.6, sc), { emissive: 1 });
      }
    }
    drawBossAction(time);
    drawBossFx(time);
  } else if (state.world === 'isle' && state.dim === 0 && !pcMc && !tutorial.active && story.beacon) {
    const wgy = terrainY(WARP_STELE.x, WARP_STELE.z);
    drawMesh(warpSteleGlowMesh, M4.model(WARP_STELE.x, wgy, WARP_STELE.z, -0.5, 1), { emissive: 1, alpha: 0.82 + 0.16 * Math.sin(time * 3) });
    drawMesh(fxRingMesh.cyan, matPlace(WARP_STELE.x, wgy + 0.05, WARP_STELE.z, time * 0.5, 0.8, 1, 0.8), { emissive: 1, alpha: 0.28 + 0.14 * Math.sin(time * 2.6) });
  }

  // 挖矿碎块
  for (const s of shards) {
    drawMesh(matMeshes[s.mat], M4.model(s.pos[0], s.pos[1], s.pos[2], s.rot, BLOCK * 0.6 * Math.min(1, s.life / 0.5)), { alpha: Math.min(1, s.life / 0.25) });
  }

  // 篝火的烟（点燃时）
  if (fireOn) {
    const fy = terrainY(FIRE.x, FIRE.z);
    const sf = (time * 0.3) % 1;
    drawMesh(
      puffMesh,
      M4.model(FIRE.x + Math.sin(sf * 7) * 0.06, fy + 0.32 + sf * 0.55, FIRE.z + Math.cos(sf * 5) * 0.05, sf * 2, 0.07 + sf * 0.11),
      { alpha: 0.24 * (1 - sf) }
    );
  }

  // 调试探针：仅在 __isle.probe 设置时读回像素统计
  if (typeof window.__isle !== 'undefined' && window.__isle.probe) {
    const out = [];
    for (const [x0, y0, x1, y1] of window.__isle.probe) {
      const pw = Math.max(1, Math.min(w, x1) - x0);
      const ph = Math.max(1, Math.min(h, y1) - y0);
      const buf = new Uint8Array(pw * ph * 4);
      gl.readPixels(x0, h - (y0 + ph), pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      let blue = 0, orange = 0, green = 0, sky = 0, bright = 0, dark = 0, water = 0, leg = 0, tot = 0;
      for (let i = 0; i < buf.length; i += 4) {
        const r = buf[i], g = buf[i + 1], b = buf[i + 2];
        tot++;
        if (b > 90 && b > r * 1.25 && b > g * 1.05) blue++;
        if (r > 150 && g > 60 && g < r * 0.8 && b < 110) orange++;
        if (g > 110 && g > r * 1.25 && g > b * 1.1) green++;
        if (b > 140 && b > r * 1.4) sky++;
        if (r + g + b > 520) bright++;
        if (r + g + b < 90) dark++;
        if (b > 60 && g > 90 && r < 100 && b > r) water++;
        if (b > r * 1.3 && b > g * 1.02 && b > 28 && r + g + b < 280) leg++;
      }
      out.push({
        blue: Math.round((blue / tot) * 1000) / 1000,
        orange: Math.round((orange / tot) * 1000) / 1000,
        green: Math.round((green / tot) * 1000) / 1000,
        sky: Math.round((sky / tot) * 1000) / 1000,
        bright: Math.round((bright / tot) * 1000) / 1000,
        dark: Math.round((dark / tot) * 1000) / 1000,
        water: Math.round((water / tot) * 1000) / 1000,
        leg: Math.round((leg / tot) * 1000) / 1000,
        tot,
      });
    }
    window.__isle.probeResult = out;
    window.__isle.probe = null;
  }

  gl.depthMask(true);
  gl.disable(gl.BLEND);
  updateWorldLabels();
}

/* ---------- main loop ---------- */

let last = 0;
let elapsed = 0;
let wasInHouse = false;

function advance(dt) {
  elapsed += dt;
  stepPalette(1 - Math.exp(-dt * 3.2));

  // 门扇开合动画
  doorState.open += (doorState.target - doorState.open) * (1 - Math.exp(-dt * 5));
  // 小睡过渡：躺下、屏幕渐暗、换时间、渐亮起身
  if (sleepAnim) {
    sleepAnim.t += dt;
    const k = sleepAnim.t / 1.8;
    fadeEl.style.opacity = String(Math.max(0, Math.min(1, k < 0.5 ? k * 2 : 2 - k * 2)));
    if (state.mode === 'first') {
      const e = Math.sin(Math.min(1, k) * Math.PI);
      player.pitch = sleepAnim.pitch0 + (0.5 - sleepAnim.pitch0) * e;
      player.yaw = sleepAnim.yaw0 + Math.sin(e * 1.7) * 0.15;
    }
    if (k >= 0.5 && !sleepAnim.switched) {
      sleepAnim.switched = true;
      setTime((timeIndex + 1) % 4);
      toast(['新的一天开始了', '天光大亮', '已是黄昏', '夜深了'][timeIndex]);
    }
    if (k >= 1) {
      player.pitch = sleepAnim.pitch0;
      player.yaw = sleepAnim.yaw0;
      sleepAnim = null;
      fadeEl.style.opacity = '0';
      satiety = 100;
      if (!progress.done.sleep) {
        progress.done.sleep = true;
        syncJournalUI();
        saveProgress();
      }
    }
  }
  // 篝火噼啪声
  if (fireOn && Math.random() < dt * 2.4) sfx('crackle');

  updatePrompt();

  if (state.mode === 'orbit' || menuPano) {
    if (autoOrbit && pointers.size === 0 && !journalOpen) camTarget.az += dt * (menuPano ? 0.085 : 0.14);
    const ck = 1 - Math.exp(-dt * 12);
    cam.az += (camTarget.az - cam.az) * ck;
    cam.el += (camTarget.el - cam.el) * ck;
    cam.dist += (camTarget.dist - cam.dist) * ck;
  } else {
    updatePlayer(dt);
  }

  for (const c of clouds) c.angle += dt * c.speed;
  sat.angle += dt * sat.speed;
  for (let i = driftPuffs.length - 1; i >= 0; i--) {
    driftPuffs[i].life -= dt;
    if (driftPuffs[i].life <= 0) driftPuffs.splice(i, 1);
  }
  if (!pauseOpen) zombieTick(dt);
  // 安全屋提示：夜里走进小屋
  const inH = state.world === 'isle' && inHouse();
  if (inH && !wasInHouse) {
    achieve('house');
    if (timeIndex === 3) toast('🏠 安全屋：丧尸进不来');
  }
  wasInHouse = inH;
  if (tutorial.active) {
    tutorialTick();
    bossBarSync();
  } else {
    storyTick();
    bossTick(dt);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!last) last = now;
  // 帧率上限：超过设置就跳帧（屏幕本身刷新率更低时，自然按设备上限跑）
  if (settings.fps > 0) {
    const interval = 1000 / settings.fps;
    if (fpsLastDraw && now - fpsLastDraw < interval * 0.9) return;
  }
  fpsLastDraw = now;
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  if (dt < 0) dt = 0;

  // 实际帧率统计（每 0.5 秒刷新一次显示）
  if (fpsLast) {
    const fd = now - fpsLast;
    if (fd > 0 && fd < 500) { fpsCount++; fpsTime += fd; }
  }
  fpsLast = now;
  if (fpsTime >= 500) {
    fpsValue = Math.round((fpsCount * 1000) / fpsTime);
    fpsCount = 0;
    fpsTime = 0;
    updateFpsUI();
  }

  advance(dt);

  if (resizePending) {
    resize();
    resizePending = false;
  }

  render(elapsed);

  if (!canvas.classList.contains('ready')) canvas.classList.add('ready');
}

/* ---------- 主界面 · 用户绑定 · 存档槽 ---------- */
const myStore = {
  async get(key) {
    if (store) { try { return await store.get(key); } catch (err) { return null; } }
    try { const s = localStorage.getItem('float-isle:' + key); return s ? JSON.parse(s) : null; } catch (err) { return null; }
  },
  async set(key, value) {
    if (store) { try { return await store.set(key, value); } catch (err) { return undefined; } }
    try { localStorage.setItem('float-isle:' + key, JSON.stringify(value)); } catch (err) { /* ignore */ }
  },
  async remove(key) {
    if (store) { try { return await store.remove(key); } catch (err) { return undefined; } }
    try { localStorage.removeItem('float-isle:' + key); } catch (err) { /* ignore */ }
  },
};

const SLOT_COUNT = 3;
// 两个游戏各自 3 个存档槽：浮空岛沿用旧的 save1..3（旧存档不动），我的世界用 mcsave1..3
const WORLD_SAVES = { isle: ['save1', 'save2', 'save3'], mc: ['mcsave1', 'mcsave2', 'mcsave3'] };
const slotKeyFor = (w, i) => WORLD_SAVES[w === 'mc' ? 'mc' : 'isle'][i];
const slotKey = (i) => slotKeyFor(state.world, i);
let profile = { name: '', id: '', bound: false };
let activeSlot = -1;

const menuEl = document.getElementById('menu');
const nameInput = document.getElementById('nameInput');
const bindBtn = document.getElementById('bindBtn');
const bindInfo = document.getElementById('bindInfo');
const slotListEl = document.getElementById('slotList');
const menuCloseBtn = document.getElementById('menuCloseBtn');
const menuBtn = document.getElementById('menuBtn');
const soundBtn = document.getElementById('soundBtn');

function renderSoundBtn() {
  if (soundBtn) soundBtn.textContent = isMuted() ? '🔇 音效：关' : '🔊 音效：开';
}
if (soundBtn) {
  soundBtn.addEventListener('click', () => {
    setMuted(!isMuted());
    myStore.set('muted', isMuted());
    renderSoundBtn();
    if (!isMuted()) { unlockAudio(); sfx('craft'); }
  });
}
/* ---------- 基岩版风格主界面：按钮跳转 ---------- */
{
  const on = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  };
  on('menuTutorialBtn', () => { sfx('click'); startTutorial(); });
  on('menuStoryBtn', () => { sfx('click'); openStoryPanel(); });
  on('menuPlayBtn', () => { sfx('click'); bmShowScreen('play'); });
  on('playBackBtn', () => { sfx('click'); bmShowScreen('home'); });
  on('profileBackBtn', () => { sfx('click'); bmShowScreen('home'); });
  on('menuProfileBtn', () => { sfx('click'); bmShowScreen('profile'); });
  on('menuProfileBtn2', () => { sfx('click'); bmShowScreen('profile'); });
  on('playCloseBtn', () => closeMenu());
  on('menuNetBtn', () => { sfx('click'); openNetPanel(); });
  on('menuJournalBtn', () => { sfx('click'); openJournal(); });
}

/* ---------- 开发者模式（主界面音效旁进入，密码验证） ---------- */
function renderCreativeBtns() {
  const cb = document.getElementById('creativeBtn');
  if (cb) cb.classList.toggle('on', creative);
}
function setCreative(on, quiet) {
  creative = !!on && devMode;
  renderCreativeBtns();
  if (!quiet) toast(creative ? '创造模式开启：放方块、合成都不消耗材料' : '创造模式关闭');
}
function renderDevUI() {
  const devBtn = document.getElementById('devBtn');
  if (devBtn) devBtn.textContent = devMode ? '🧪 关闭开发者模式' : '🧪 开发者模式';
  const hint = document.getElementById('devSaveHint');
  if (hint) hint.hidden = !devMode;
  const cb = document.getElementById('creativeBtn');
  const cbg = document.getElementById('creativeBagBtn');
  if (cb) cb.hidden = !devMode;
  if (cbg) cbg.hidden = !devMode;
}
function setDevMode(on, quiet) {
  devMode = !!on;
  if (!devMode) creative = false;
  document.body.classList.toggle('dev-mode', devMode);
  renderDevUI();
  if (!devMode) {
    const cp = document.getElementById('creativePanel');
    if (cp) cp.hidden = true;
    const dp = document.getElementById('devPanel');
    if (dp) dp.hidden = true;
  }
  renderCreativeBtns();
  try { myStore.set('devMode', devMode); } catch (err) { /* ignore */ }
  if (!quiet) toast(devMode ? '开发者模式已开启：🧪 创造 / 🎁 任意物品' : '开发者模式已关闭');
}

// 全新存档的初始数据（用于开发者存档：独立、干净的新开局）
function freshSaveData(world) {
  return {
    v: 1,
    world: world === 'mc' ? 'mc' : 'isle',
    ts: Date.now(),
    name: profile.name || net.myName || '岛民',
    flowerCount: 0,
    flowers: [],
    done: {},
    time: 1,
    lampOn: true,
    fireOn: false,
    inv: {},
    swordCrafted: false,
    pickUpgraded: false,
    starSwordCrafted: false,
    starPickCrafted: false,
    starAxeCrafted: false,
    fireSwordCrafted: false,
    firePickCrafted: false,
    fireAxeCrafted: false,
    spearCrafted: false,
    satiety: 100,
    boss2Hp: BOSS2_MAX_HP,
    archSeed: newArchSeed(),
    player: { x: 0, z: 0, yaw: 0, pitch: world === 'mc' ? 0.04 : 0 },
    broken: [],
    placed: [],
    mcBroken: [],
    mcPlaced: [],
    dim: 0,
    story: defaultStory(),
    equip: { helmet: null, chest: null, legs: null, boots: null },
  };
}

// 验证密码通过后：单独开一个新的开发者存档并进入（正式存档完全不动）
async function beginDevSave() {
  devReturn = { slot: activeSlot >= 0 ? activeSlot : -1, world: state.world, snapshot: collectSave() };
  const w = 'isle';
  setWorld(w, true);
  activeSlot = -1;
  applySave(freshSaveData(w));
  activeSlot = DEV_SLOT;
  setDevMode(true, true);
  try {
    const data = collectSave();
    data.devRet = { slot: devReturn.slot, world: devReturn.world };
    await myStore.set(DEV_SAVE_KEY, data);
  } catch (err) { /* ignore */ }
  closeMenu();
  const dp = document.getElementById('devPanel');
  if (dp) dp.hidden = true;
  toast('开发者存档已开启（独立新存档）· 关闭开发者模式后自动删除');
}

// 不恢复现场地丢弃开发者存档（点了正式存档槽时用）
async function dropDevSave() {
  devReturn = null;
  if (activeSlot === DEV_SLOT) activeSlot = -1;
  if (devMode) setDevMode(false, true);
  try { await myStore.remove(DEV_SAVE_KEY); } catch (err) { /* ignore */ }
  renderDevUI();
}

// 关闭开发者模式：删除开发者存档，恢复进入前的正式存档现场
async function closeDevMode() {
  const ret = devReturn;
  devReturn = null;
  const wasDev = devMode;
  if (activeSlot === DEV_SLOT) activeSlot = -1;
  if (devMode) setDevMode(false, true);
  try { await myStore.remove(DEV_SAVE_KEY); } catch (err) { /* ignore */ }
  renderDevUI();
  if (!wasDev) return;
  const rw = 'isle';
  setWorld(rw, true);
  let s = null;
  if (ret && ret.slot >= 0) {
    try { s = await myStore.get(slotKeyFor(rw, ret.slot)); } catch (err) { s = null; }
    if (s && typeof s === 'object') activeSlot = ret.slot;
  }
  if ((!s || typeof s !== 'object') && ret && ret.snapshot) s = ret.snapshot;
  // 没有可恢复的正式存档时，回到干净的初始状态（绝不把开发者存档留在正式游戏里）
  if (!s || typeof s !== 'object') { s = freshSaveData(rw); activeSlot = -1; }
  applySave(s);
  menuWorld = state.world;
  if (!menuEl.hidden) { renderGameCards(); renderMenuTexts(); renderSlots(); }
  toast('开发者模式已关闭，开发者存档已删除');
}
function renderCreativeGrid() {
  const grid = document.getElementById('creativeGrid');
  if (!grid) return;
  let html = '';
  for (const id of Object.keys(ITEMS)) {
    const it = ITEMS[id];
    html += '<button class="craft-item" data-cid="' + id + '" type="button">'
      + '<span class="craft-icon">' + it.icon + '</span>'
      + '<span class="craft-body"><b>' + it.name + '</b><i>点一下拿 16 个</i></span></button>';
  }
  grid.innerHTML = html;
}
function openCreativePanel() {
  if (!devMode) return;
  renderCreativeGrid();
  const cp = document.getElementById('creativePanel');
  if (cp) { cp.hidden = false; hideHint(); }
}
function closeCreativePanel() {
  const cp = document.getElementById('creativePanel');
  if (cp) cp.hidden = true;
}
{
  const devBtn = document.getElementById('devBtn');
  const devPanel = document.getElementById('devPanel');
  const devPassInput = document.getElementById('devPassInput');
  const devPassOk = document.getElementById('devPassOk');
  const devCloseBtn = document.getElementById('devCloseBtn');
  const devPassMsg = document.getElementById('devPassMsg');
  const tryDevPass = () => {
    const v = ((devPassInput && devPassInput.value) || '').trim();
    if (v.toLowerCase() === DEV_PASSWORD) {
      if (devPanel) devPanel.hidden = true;
      if (devPassInput) devPassInput.blur();
      beginDevSave();
    } else if (devPassMsg) {
      devPassMsg.textContent = '密码错误';
    }
  };
  if (devBtn) devBtn.addEventListener('click', () => {
    if (devMode) { closeDevMode(); return; }
    if (devPanel) devPanel.hidden = false;
    if (devPassInput) { devPassInput.value = ''; devPassInput.focus(); }
    if (devPassMsg) devPassMsg.textContent = '';
  });
  if (devPassOk) devPassOk.addEventListener('click', tryDevPass);
  if (devPassInput) devPassInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryDevPass(); });
  if (devCloseBtn) devCloseBtn.addEventListener('click', () => { if (devPanel) devPanel.hidden = true; });
  const cb = document.getElementById('creativeBtn');
  const cbg = document.getElementById('creativeBagBtn');
  const cClose = document.getElementById('creativeCloseBtn');
  const cGrid = document.getElementById('creativeGrid');
  if (cb) cb.addEventListener('click', () => setCreative(!creative));
  if (cbg) cbg.addEventListener('click', openCreativePanel);
  if (cClose) cClose.addEventListener('click', closeCreativePanel);
  if (cGrid) cGrid.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cid]');
    if (!b) return;
    const id = b.dataset.cid;
    invAdd(id, 16);
    toast('拿取 ' + ITEMS[id].name + ' ×16');
  });
  const sw = document.getElementById('devSwordBtn');
  const pk = document.getElementById('devPickBtn');
  if (sw) sw.addEventListener('click', () => { swordCrafted = true; swordChip.hidden = false; syncToolLabels(); toast('已解锁木剑 🗡'); });
  if (pk) pk.addEventListener('click', () => { pickUpgraded = true; syncToolLabels(); toast('已解锁坚镐 ⛏'); });
}

/* ---------- 设置面板：帧率上限 / 画质 / 视野 / 灵敏度 / 显示帧率 ---------- */
const settingsPanel = document.getElementById('settingsPanel');
const settingsBtn = document.getElementById('settingsBtn');
const settingsCloseBtn = document.getElementById('settingsCloseBtn');
const fpsChipsEl = document.getElementById('fpsChips');
const qualityChipsEl = document.getElementById('qualityChips');
const fovRangeEl = document.getElementById('fovRange');
const sensRangeEl = document.getElementById('sensRange');
const fovValEl = document.getElementById('fovVal');
const sensValEl = document.getElementById('sensVal');
const showFpsBtn = document.getElementById('showFpsBtn');
const fpsChipEl = document.getElementById('fpsChip');
const fpsNowEl = document.getElementById('fpsNow');
const fpsNoteEl = document.getElementById('fpsNote');
const fpsDeviceHintEl = document.getElementById('fpsDeviceHint');
const qualityNoteEl = document.getElementById('qualityNote');
let hzProbeStarted = false;
let settingsSaveTimer = 0;

function saveSettings() {
  try { myStore.set('settings', { ...settings }); } catch (err) { /* ignore */ }
}

function settingsNoteText() {
  if (settings.quality === 'low') return '轻量：降低渲染分辨率并关闭额外特效，帧率更高';
  if (settings.quality === 'high') return '高清：高分辨率渲染，画面最清晰（更耗电）';
  return '标准：平衡画面和帧率（推荐）';
}

function syncSettingsUI() {
  if (fpsChipsEl) {
    for (const b of fpsChipsEl.querySelectorAll('[data-fps]')) b.classList.toggle('on', Number(b.dataset.fps) === Number(settings.fps));
  }
  if (qualityChipsEl) {
    for (const b of qualityChipsEl.querySelectorAll('[data-q]')) b.classList.toggle('on', b.dataset.q === settings.quality);
  }
  if (fovRangeEl) fovRangeEl.value = String(settings.fov);
  if (sensRangeEl) sensRangeEl.value = String(settings.sens);
  if (fovValEl) fovValEl.textContent = settings.fov + '°';
  if (sensValEl) sensValEl.textContent = Number(settings.sens).toFixed(1) + '×';
  if (showFpsBtn) showFpsBtn.textContent = settings.showFps ? '开启' : '关闭';
  if (qualityNoteEl) qualityNoteEl.textContent = settingsNoteText();
  if (fpsNoteEl) {
    const hz = displayHzReady ? ('当前网页可用约 ' + displayHz + 'Hz') : '当前网页可用刷新率检测中…';
    const over = displayHzReady && settings.fps > displayHz ? ' · 选更高会按 ' + displayHz + ' 帧运行' : '';
    fpsNoteEl.textContent = hz + ' · 帧率上限 ' + settings.fps + '帧' + over;
  }
  if (fpsDeviceHintEl) {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    fpsDeviceHintEl.hidden = !(ios && displayHzReady && displayHz <= 60);
  }
  updateFpsUI();
  syncPauseUI();
}

function updateFpsUI() {
  if (fpsChipEl) {
    fpsChipEl.hidden = !settings.showFps;
    if (settings.showFps) fpsChipEl.textContent = (fpsValue || '--') + ' FPS';
  }
  if (fpsNowEl && settingsPanel && !settingsPanel.hidden) fpsNowEl.textContent = (fpsValue || '--') + ' FPS';
}

function settingsChanged(save) {
  syncSettingsUI();
  if (save) {
    clearTimeout(settingsSaveTimer);
    settingsSaveTimer = setTimeout(saveSettings, 150);
  }
}

function applySettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const next = { ...SETTINGS_DEFAULT };
  if (FPS_OPTIONS.indexOf(Number(s.fps)) >= 0) next.fps = Number(s.fps);
  if (s.quality === 'low' || s.quality === 'normal' || s.quality === 'high') next.quality = s.quality;
  if (Number.isFinite(Number(s.fov))) next.fov = Math.max(60, Math.min(100, Math.round(Number(s.fov) / 5) * 5));
  if (Number.isFinite(Number(s.sens))) next.sens = Math.max(0.4, Math.min(2, Math.round(Number(s.sens) * 10) / 10));
  next.showFps = !!s.showFps;
  if (next.quality !== settings.quality || next.fps !== settings.fps) {
    fpsLastDraw = 0;
    fpsCount = 0;
    fpsTime = 0;
    fpsLast = 0;
  }
  settings = next;
  resizePending = true;
  try { resize(); } catch (err) { /* ignore */ }
  syncSettingsUI();
}

function startDisplayHzProbe() {
  if (hzProbeStarted) return;
  hzProbeStarted = true;
  const snap = [30, 60, 90, 120, 144, 165, 185, 240];
  const samples = [];
  let prev = 0;
  const tick = (now) => {
    if (prev) {
      const d = now - prev;
      if (d > 2 && d < 60) samples.push(d);
    }
    prev = now;
    if (samples.length < 40) { requestAnimationFrame(tick); return; }
    samples.sort((a, b) => a - b);
    const med = samples[Math.floor(samples.length / 2)];
    const raw = 1000 / med;
    let best = snap[0];
    for (const c of snap) if (Math.abs(c - raw) < Math.abs(best - raw)) best = c;
    displayHz = Math.abs(best - raw) <= best * 0.15 ? best : Math.round(raw);
    displayHzReady = true;
    autoPickFps();
    syncSettingsUI();
  };
  requestAnimationFrame(tick);
}

// 第一次打开（还没保存过设置）时，自动按设备能跑的刷新率选帧率上限
function autoPickFps() {
  if (settingsFromStore) return;
  let best = 0;
  for (const f of FPS_OPTIONS) if (f <= displayHz) best = f;
  if (best && best !== settings.fps) {
    settings.fps = best;
    fpsLastDraw = 0;
    fpsCount = 0;
    fpsTime = 0;
    fpsLast = 0;
    fpsValue = 0;
    saveSettings();
  }
}

if (settingsBtn) settingsBtn.addEventListener('click', () => {
  if (settingsPanel) settingsPanel.hidden = false;
  syncSettingsUI();
  if (!displayHzReady) startDisplayHzProbe();
});
if (settingsCloseBtn) settingsCloseBtn.addEventListener('click', () => { if (settingsPanel) settingsPanel.hidden = true; });
if (fpsChipsEl) fpsChipsEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-fps]');
  if (!b) return;
  settings.fps = Number(b.dataset.fps);
  fpsLastDraw = 0;
  fpsCount = 0;
  fpsTime = 0;
  fpsLast = 0;
  fpsValue = 0;
  sfx('click');
  settingsChanged(true);
});
if (qualityChipsEl) qualityChipsEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-q]');
  if (!b || settings.quality === b.dataset.q) return;
  settings.quality = b.dataset.q;
  resizePending = true;
  try { resize(); } catch (err) { /* ignore */ }
  sfx('click');
  settingsChanged(true);
});
if (fovRangeEl) {
  fovRangeEl.addEventListener('input', () => {
    settings.fov = Math.max(60, Math.min(100, Number(fovRangeEl.value) || 80));
    settingsChanged(false);
  });
  fovRangeEl.addEventListener('change', () => { settingsChanged(true); });
}
if (sensRangeEl) {
  sensRangeEl.addEventListener('input', () => {
    settings.sens = Math.max(0.4, Math.min(2, Number(sensRangeEl.value) || 1));
    settingsChanged(false);
  });
  sensRangeEl.addEventListener('change', () => { settingsChanged(true); });
}
if (showFpsBtn) showFpsBtn.addEventListener('click', () => {
  settings.showFps = !settings.showFps;
  settingsChanged(true);
});

/* ---------- 游戏菜单（暂停）按钮事件 ---------- */
{
  const on = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  };
  on('pauseCloseBtn', () => closePauseMenu());
  on('pauseResumeBtn', () => closePauseMenu());
  on('pauseQuitBtn', () => { pauseSaveAndQuit(); });
  on('pauseMoreBtn', () => {
    sfx('click');
    if (settingsPanel) settingsPanel.hidden = false;
    syncSettingsUI();
    if (!displayHzReady) startDisplayHzProbe();
  });
  on('pauseSoundBtn', () => {
    setMuted(!isMuted());
    myStore.set('muted', isMuted());
    renderSoundBtn();
    syncPauseUI();
    if (!isMuted()) { unlockAudio(); sfx('craft'); }
  });
  const q = document.getElementById('pauseQualityChips');
  if (q) q.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pq]');
    if (!b || settings.quality === b.dataset.pq) return;
    settings.quality = b.dataset.pq;
    resizePending = true;
    try { resize(); } catch (err) { /* ignore */ }
    sfx('click');
    settingsChanged(true);
  });
  const f = document.getElementById('pauseFpsChips');
  if (f) f.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pfps]');
    if (!b) return;
    settings.fps = Number(b.dataset.pfps);
    fpsLastDraw = 0;
    fpsCount = 0;
    fpsTime = 0;
    fpsLast = 0;
    fpsValue = 0;
    sfx('click');
    settingsChanged(true);
  });
}

/* ---------- 电脑桌面 / 手机 / 应用（我的世界、微信、QQ、短信、设置等） ---------- */
const DEVICE_APPS = [
  { id: 'mc', name: '我的世界', icon: '🟩', color: '#3f9b4a' },
  { id: 'wechat', name: '微信', icon: '💬', color: '#1fbf5f' },
  { id: 'qq', name: 'QQ', icon: '🐧', color: '#2b8cf0' },
  { id: 'sms', name: '短信', icon: '✉️', color: '#e0962e' },
  { id: 'settings', name: '设置', icon: '⚙️', color: '#6c7a8c' },
  { id: 'browser', name: '浏览器', icon: '🌐', color: '#3f8fd6' },
  { id: 'calc', name: '计算器', icon: '🧮', color: '#8a6fa8' },
  { id: 'notes', name: '记事本', icon: '📝', color: '#c9a24b' },
  { id: 'gallery', name: '相册', icon: '🖼️', color: '#c95a44' },
  { id: 'pc', name: '此电脑', icon: '💻', color: '#4d5d76' },
  { id: 'bin', name: '回收站', icon: '🗑️', color: '#5d6875' },
];
const APP_BY_ID = {};
for (const a of DEVICE_APPS) APP_BY_ID[a.id] = a;
const MESSAGING_APPS = ['wechat', 'qq', 'sms'];
const APP_NAMES = { wechat: '微信', qq: 'QQ', sms: '短信' };
// 聊天记录：chatStore[app][好友id] = [{from:'me'|'peer', text, ts, name}]
const chatStore = { wechat: {}, qq: {}, sms: {} };
const imNames = {};
const imUnread = { wechat: 0, qq: 0, sms: 0 };
const uiState = {
  rgb: true,
  notes: '浮空岛小笔记：\n1. 晚上丧尸会出来，小屋是安全屋\n2. 火把照亮的地方不刷丧尸\n3. 在矿区挖矿、砍树都有材料\n4. 记得多存点面包和烤肉\n5. 电脑和手机上都能给联机好友发消息',
};
const pcAppState = { app: null, peer: null, draft: '', calc: { display: '0', prev: null, op: null, waiting: false } };
const phoneAppState = { app: null, peer: null, draft: '', calc: { display: '0', prev: null, op: null, waiting: false } };

function escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function currentClockText() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function updateDeviceClocks() {
  const txt = currentClockText();
  for (const id of ['pcClock', 'pcClock2', 'phoneClock', 'phoneClockBig']) {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  }
}
setInterval(updateDeviceClocks, 15000);

function deviceState(platform) {
  return platform === 'pc' ? pcAppState : phoneAppState;
}
function appIconHTML(a, platform) {
  const unread = MESSAGING_APPS.includes(a.id) ? (imUnread[a.id] || 0) : 0;
  const badge = unread > 0 ? '<span class="app-badge">' + (unread > 99 ? '99+' : unread) + '</span>' : '';
  return '<button class="app-icon" type="button" data-app="' + a.id + '" data-platform="' + platform + '">'
    + '<span class="app-ico" style="--app-color:' + a.color + '">' + a.icon + '</span>'
    + '<span>' + a.name + '</span>' + badge + '</button>';
}
function renderDeviceIcons(platform) {
  const el = document.getElementById(platform === 'pc' ? 'pcIcons' : 'phoneIcons');
  if (el) el.innerHTML = DEVICE_APPS.map((a) => appIconHTML(a, platform)).join('');
}
function updateAppBadges() {
  renderDeviceIcons('pc');
  renderDeviceIcons('phone');
}

function renderPcHome() {
  pcAppState.app = null;
  pcAppState.peer = null;
  pcAppState.draft = '';
  const home = document.getElementById('pcHome');
  const view = document.getElementById('pcAppView');
  if (home) home.hidden = false;
  if (view) view.hidden = true;
  const task = document.getElementById('pcTaskLabel');
  if (task) task.textContent = '桌面';
  renderDeviceIcons('pc');
  updateDeviceClocks();
}
function renderPhoneHome() {
  phoneAppState.app = null;
  phoneAppState.peer = null;
  phoneAppState.draft = '';
  const home = document.getElementById('phoneHome');
  const view = document.getElementById('phoneAppView');
  if (home) home.hidden = false;
  if (view) view.hidden = true;
  renderDeviceIcons('phone');
  updateDeviceClocks();
}
function openPcApp(appId) {
  if (!APP_BY_ID[appId]) return;
  pcAppState.app = appId;
  pcAppState.peer = null;
  pcAppState.draft = '';
  if (MESSAGING_APPS.includes(appId)) imUnread[appId] = 0;
  updateAppBadges();
  const home = document.getElementById('pcHome');
  const view = document.getElementById('pcAppView');
  if (home) home.hidden = true;
  if (view) view.hidden = false;
  const titleEl = document.getElementById('pcAppTitle');
  if (titleEl) titleEl.textContent = APP_BY_ID[appId].icon + ' ' + APP_BY_ID[appId].name;
  const metaEl = document.getElementById('pcAppMeta');
  if (metaEl) {
    if (MESSAGING_APPS.includes(appId)) {
      metaEl.textContent = net.status === 'on' ? ('已联机 · 房间 ' + net.room) : '未联机';
    } else if (appId === 'mc') metaEl.textContent = '全屏模式';
    else metaEl.textContent = '奇线 OS';
  }
  const task = document.getElementById('pcTaskLabel');
  if (task) task.textContent = APP_BY_ID[appId].name;
  renderAppBody('pc');
  sfx('click');
}
function openPhoneApp(appId) {
  if (!APP_BY_ID[appId]) return;
  phoneAppState.app = appId;
  phoneAppState.peer = null;
  phoneAppState.draft = '';
  if (MESSAGING_APPS.includes(appId)) imUnread[appId] = 0;
  updateAppBadges();
  const home = document.getElementById('phoneHome');
  const view = document.getElementById('phoneAppView');
  if (home) home.hidden = true;
  if (view) view.hidden = false;
  const titleEl = document.getElementById('phoneAppTitle');
  if (titleEl) titleEl.textContent = APP_BY_ID[appId].icon + ' ' + APP_BY_ID[appId].name;
  renderAppBody('phone');
  sfx('click');
}
function openPhonePage() {
  if (pcMc || pcPageOpen || phoneOpen) return;
  keys.clear();
  phoneOpen = true;
  phoneAppState.app = null;
  phoneAppState.peer = null;
  phoneAppState.draft = '';
  const pg = document.getElementById('phonePage');
  if (pg) pg.hidden = false;
  renderPhoneHome();
  updateDeviceClocks();
  hideHint();
  achieve('phone');
  sfx('click');
}
function closePhonePage() {
  if (!phoneOpen && (() => { const p = document.getElementById('phonePage'); return !p || p.hidden; })()) return;
  phoneOpen = false;
  const pg = document.getElementById('phonePage');
  if (pg) pg.hidden = true;
  phoneAppState.app = null;
  phoneAppState.peer = null;
  phoneAppState.draft = '';
  keys.clear();
}

function renderAppBody(platform) {
  const st = deviceState(platform);
  const body = document.getElementById(platform === 'pc' ? 'pcAppBody' : 'phoneAppBody');
  if (!body) return;
  const app = st.app;
  if (!app) { body.innerHTML = ''; return; }
  if (app === 'mc') renderMcApp(platform, body);
  else if (MESSAGING_APPS.includes(app)) renderImApp(platform, body, app);
  else if (app === 'settings') renderSettingsApp(platform, body);
  else if (app === 'pc') renderPcInfoApp(body);
  else if (app === 'browser') renderBrowserApp(body);
  else if (app === 'calc') renderCalcApp(platform, body);
  else if (app === 'notes') renderNotesApp(body);
  else if (app === 'gallery') renderGalleryApp(body);
  else if (app === 'bin') renderBinApp(body);
  else body.innerHTML = '<div class="im-hint">这个应用还没有内容</div>';
}

function renderMcApp(platform, body) {
  const inMc = state.world === 'mc';
  body.innerHTML = '<div class="mc-app">'
    + '<div class="mc-sub">MINECRAFT · 方块世界</div>'
    + '<div class="mc-blocks"><i style="background:#6fcf5a"></i><i style="background:#8f887e"></i><i style="background:#6d4c34"></i><i style="background:#6fc6e8"></i></div>'
    + '<div class="mc-logo">我的世界</div>'
    + (inMc
      ? '<div class="mc-tip">你已经在我的世界里了</div>'
      : '<button class="mc-play-btn" type="button" data-action="enter-mc" data-platform="' + platform + '">▶ 点击进入我的世界</button>'
        + '<div class="mc-tip">进入后全屏放大 · 顶部「退出」回到浮空岛（坐回凳子）<br>世界里的改动会保存在当前的浮空岛存档里</div>')
    + '</div>';
}

function renderSettingsApp(platform, body) {
  const netTxt = net.status === 'on'
    ? ('已连接 · 房间 ' + net.room + ' · 在线 ' + (net.peers.size + 1) + ' 人')
    : (net.status === 'connecting' ? '连接中…' : '未联机');
  body.innerHTML = '<div class="app-block">'
    + '<h3 class="app-h">设置</h3>'
    + '<div class="app-row"><span>设备</span><span>' + (platform === 'pc' ? '奇线电竞主机' : '奇线手机') + '</span></div>'
    + '<div class="app-row"><span>外设</span><span>' + (platform === 'pc' ? '奇线电竞鼠标 · 奇线机械键盘' : '触控屏 · 奇线系统') + '</span></div>'
    + '<div class="app-row"><span>系统</span><span>奇线 OS 1.0</span></div>'
    + '<div class="app-row"><span>游戏画质</span><span>' + QUALITY_LABEL[settings.quality] + ' · ' + settings.fps + ' 帧上限</span></div>'
    + '<div class="app-row"><span>视野 / 灵敏度</span><span>' + settings.fov + '° · ' + Number(settings.sens).toFixed(1) + '×</span></div>'
    + '<div class="app-row"><span>联机状态</span><span>' + escHtml(netTxt) + '</span></div>'
    + '<div class="app-row"><span>键鼠灯效</span><span>' + (uiState.rgb ? '开启' : '关闭') + '</span></div>'
    + '<button class="app-btn" type="button" data-action="toggle-rgb" data-platform="' + platform + '">' + (uiState.rgb ? '关闭灯效' : '开启灯效') + '</button>'
    + '<div class="app-tip">微信 / QQ / 短信：联机后可以给好友发消息。</div>'
    + '</div>';
}
function renderPcInfoApp(body) {
  body.innerHTML = '<div class="app-block">'
    + '<h3 class="app-h">此电脑 · 奇线电竞主机</h3>'
    + '<div class="app-row"><span>显卡</span><span>RTX 5090 24GB</span></div>'
    + '<div class="app-row"><span>处理器</span><span>奇线 X9 16 核</span></div>'
    + '<div class="app-row"><span>内存</span><span>64GB DDR5</span></div>'
    + '<div class="app-row"><span>硬盘</span><span>2TB NVMe</span></div>'
    + '<div class="app-row"><span>显示器</span><span>奇线 4K 240Hz</span></div>'
    + '<div class="app-row"><span>外设</span><span>奇线电竞鼠标 · 奇线机械键盘</span></div>'
    + '<div class="app-row"><span>机箱</span><span>5090 侧透 RGB 机箱（桌旁）</span></div>'
    + '<div class="app-tip">机箱就放在小屋桌子旁边，带 RGB 风扇和「5090」像素标识。</div>'
    + '</div>';
}
function renderBrowserApp(body) {
  body.innerHTML = '<div class="app-block">'
    + '<h3 class="app-h">浮空岛 Wiki</h3>'
    + '<div class="app-tip">🔒 https://float-isle.local/wiki</div>'
    + '<ul class="wiki-list">'
    + '<li>小屋是安全屋，丧尸进不来。</li>'
    + '<li>火把照亮的地方不会刷新丧尸。</li>'
    + '<li>矿区里的石头、木头、矿石、苔藓 30 秒会重新长出来。</li>'
    + '<li>砍树掉 5 个木料（蚀星斧 8 个），10 分钟后树会重新长出来。</li>'
    + '<li>夜里丧尸生命 100，击倒每只掉落 1~30 枚星光碎片；星光碎片用来复活 Boss，和打造材料「蚀星」是两种东西。</li>'
    + '<li>工作台可以用蚀星+木料打造蚀星剑（攻击 52）、蚀星镐（挖矿 2.5 倍速）、蚀星斧（砍树 8 木料）。</li>'
    + '<li>背包里的小工作台可以做火把和普通工作台。</li>'
    + '<li>没满血时，只要还有饱食度就会自动消耗饱食度回血：每 10 秒回一颗心（10 血），消耗 1 点饱食度；饱食度耗尽后不能再回血，还会每分钟掉一颗心。</li>'
    + '<li>顶栏 🛵 电瓶车：不用制作，点一下骑上，速度 ×3；再点一下下车。</li>'
    + '<li>电瓶车漂移：骑上后按住「漂移」（电脑按 Shift），蓄力条满后松开就会冲刺，速度再 ×3。</li>'
    + '<li>主线：每座岛都有一枚星核，全部找齐后到小屋右侧的浮空灯台放上星核，会放出强光并召唤「星蚀巨兽」（生命 2000），同时把你传送到第二维度「蚀星维度」。</li>'
    + '<li>星蚀巨兽会用：普通攻击（10 伤害，1 秒冷却）、陨石砸击（15 / 8 秒）、横冲直撞（15 / 10 秒）、野蛮爆砸（20 / 14 秒）、专属技能「星蚀射线」（16 / 12 秒，细线预警后旋转扫射，跑出光束就能躲）、专属技能「引力漩涡」（18 / 16 秒，把你往中心吸，约 1 秒后炸开，跑出圈就能躲）。</li>'
    + '<li>第三维度「火云维度」：在工作台用 30 星光碎片 + 30 蚀星做「传送门」，放到岛上点它进入。火云巨兽生命 3000，会用普通攻击（12）、火雨流星（18 / 8 秒）、烈焰冲撞（18 / 10 秒）、熔岩爆砸（24 / 14 秒）、专属技能「烈焰吐息」（20 / 12 秒，前方扇形喷火，躲到侧面或背后）、专属技能「追踪火球」（16 / 16 秒，连发 3 颗会拐弯的火球，保持侧移就能甩开）。击败掉 30 枚火云山石。</li>'
    + '<li>火云火种（5 火云山石 + 10 星光碎片 → 1 个，工作台反复制作）：火云巨兽被击败后不会自己重生，带着火云火种到传送门处，提示会变成「放入火云火种 · 复活火云巨兽」，点它消耗 1 个火种就能复活它并进入火云维度再打一次；没有火种进不去。</li>'
    + '<li>锻造台（6 木料 + 6 石块）：把蚀星甲部件 + 8 火云山石锻成火云甲（整套减伤 72%）；蚀星工具 + 10 火云山石锻成火云剑（78 / 蓄力 156）、火云镐（4 倍速）、火云斧（砍树 12 木料）。</li>'
    + '<li>电瓶车外部件：工作台用 10 火云山石 + 10 蚀星做「电瓶车外部件」，拿到锻造台和电瓶车合成。升级后电瓶车平时速度 +30%（走路的 3.9 倍），冲刺速度变成基础速度的 6 倍（走路的 23.4 倍）；长矛冲刺伤害也跟着更高（约 664）。</li>'
    + '<li>长矛（4 木料 + 2 石块）：伤害随当前移速提高——站定 20、走路约 48、电瓶车约 103、冲刺约 268（蓄力翻倍）；攻击距离比剑更远。</li>'
    + '<li>在蚀星维度被 Boss 击倒会回到主岛复活点；复活点旁边的传送石碑可以点击，直接传送回蚀星维度继续打（Boss 血量保留）。维度里也有石碑可以回主岛。</li>'
    + '<li>击败星蚀巨兽会掉落 50 枚蚀星；蚀星是打造顶级装备的材料。</li>'
    + '<li>击败星蚀巨兽后，带着 50 枚星光碎片回到浮空灯台，可以复活它并重新挑战；复活后要重新打死它。</li>'
    + '<li>背包上方有 4 个装备栏（头盔、胸甲、护腿、靴子）。在工作台可以用木料、石块和蚀星打造木甲、石甲、蚀星甲，品质越高减伤越高（最高 60%）。</li>'
    + '<li>吃食物除了恢复饱食度，也会立刻回血。</li>'
    + '<li>点「联机」创建房间，把链接发给好友；联机后微信和 QQ 可以互发消息。</li>'
    + '</ul></div>';
}
const CALC_KEYS = [
  ['C', 'op'], ['⌫', 'op'], ['%', 'op'], ['÷', 'op'],
  ['7', ''], ['8', ''], ['9', ''], ['×', 'op'],
  ['4', ''], ['5', ''], ['6', ''], ['−', 'op'],
  ['1', ''], ['2', ''], ['3', ''], ['+', 'op'],
  ['0', ''], ['.', ''], ['=', 'eq'],
];
function renderCalcApp(platform, body) {
  const st = deviceState(platform);
  body.innerHTML = '<div class="calc-app">'
    + '<div class="calc-display" data-calc-display>' + escHtml(st.calc.display) + '</div>'
    + '<div class="calc-grid">'
    + CALC_KEYS.map(([k, cls]) => '<button class="calc-key ' + cls + '" type="button" data-calc="' + escHtml(k) + '">' + k + '</button>').join('')
    + '</div></div>';
}
function calcPress(platform, key) {
  const st = deviceState(platform);
  const c = st.calc;
  const apply = (a, b, op) => {
    if (op === '+') return a + b;
    if (op === '−') return a - b;
    if (op === '×') return a * b;
    if (op === '÷') return b === 0 ? NaN : a / b;
    return b;
  };
  const show = (v) => {
    if (!Number.isFinite(v)) { c.display = '错误'; return; }
    let s = String(Math.round(v * 1e10) / 1e10);
    if (s.length > 14) s = s.slice(0, 14);
    c.display = s;
  };
  if (key === 'C') { c.display = '0'; c.prev = null; c.op = null; c.waiting = false; }
  else if (key === '⌫') { c.display = c.display.length > 1 && c.display !== '错误' ? c.display.slice(0, -1) : '0'; }
  else if (key === '%') { const v = parseFloat(c.display); if (Number.isFinite(v)) show(v / 100); c.waiting = false; }
  else if (key === '+' || key === '−' || key === '×' || key === '÷') {
    const v = parseFloat(c.display);
    if (c.op !== null && c.prev !== null && !c.waiting) { const r = apply(c.prev, v, c.op); c.prev = r; show(r); }
    else c.prev = Number.isFinite(v) ? v : 0;
    c.op = key;
    c.waiting = true;
  } else if (key === '=') {
    const v = parseFloat(c.display);
    if (c.op !== null && c.prev !== null) { const r = apply(c.prev, v, c.op); c.prev = null; c.op = null; c.waiting = true; show(r); }
  } else if (key === '.') {
    if (c.waiting || c.display === '错误') { c.display = '0.'; c.waiting = false; }
    else if (!c.display.includes('.')) c.display += '.';
  } else if (/^[0-9]$/.test(key)) {
    if (c.display === '错误') c.display = '0';
    if (c.waiting) { c.display = key; c.waiting = false; }
    else if (c.display === '0') c.display = key;
    else if (c.display.replace('-', '').replace('.', '').length < 12) c.display += key;
  }
  const body = document.getElementById(platform === 'pc' ? 'pcAppBody' : 'phoneAppBody');
  const disp = body && body.querySelector('[data-calc-display]');
  if (disp) disp.textContent = c.display;
  sfx('click');
}
function renderNotesApp(body) {
  body.innerHTML = '<div class="app-block"><h3 class="app-h">记事本</h3>'
    + '<textarea class="notes-area" data-notes spellcheck="false">' + escHtml(uiState.notes) + '</textarea>'
    + '<div class="app-tip">自动保存在这次游戏里</div></div>';
}
function renderGalleryApp(body) {
  body.innerHTML = '<div class="app-block"><h3 class="app-h">相册</h3><div class="gallery-grid">'
    + '<div class="gallery-card g1"><b>🌅</b>浮空岛日出</div>'
    + '<div class="gallery-card g2"><b>🏠</b>小屋和电脑</div>'
    + '<div class="gallery-card g3"><b>⛏️</b>夜晚的矿区</div>'
    + '<div class="gallery-card g4"><b>🌼</b>外圈森林</div>'
    + '</div></div>';
}
function renderBinApp(body) {
  body.innerHTML = '<div class="app-block"><h3 class="app-h">回收站</h3>'
    + '<div class="im-hint im-empty">回收站是空的。</div></div>';
}

function getImContacts(app) {
  const map = new Map();
  if (net.room) {
    for (const pr of net.peers.values()) {
      map.set(pr.id, { id: pr.id, name: pr.name || imNames[pr.id] || '好友', online: net.status === 'on' });
    }
  }
  const store = chatStore[app] || {};
  for (const id of Object.keys(store)) {
    if (!map.has(id)) map.set(id, { id, name: imNames[id] || '好友', online: false });
  }
  return [...map.values()];
}
function renderImApp(platform, body, app) {
  const st = deviceState(platform);
  const appName = APP_NAMES[app];
  const contacts = getImContacts(app);
  if (st.peer) {
    const c = contacts.find((x) => x.id === st.peer) || { id: st.peer, name: imNames[st.peer] || '好友', online: false };
    const msgs = (chatStore[app] && chatStore[app][st.peer]) || [];
    let msgHtml = '';
    if (!msgs.length) {
      msgHtml = '<div class="im-hint im-empty">' + (c.online ? '和 ' + escHtml(c.name) + ' 打个招呼吧！' : '还没有聊天记录') + '</div>';
    } else {
      for (const m of msgs) {
        const d = new Date(m.ts || Date.now());
        const hh = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        msgHtml += '<div class="im-msg ' + (m.from === 'me' ? 'me' : 'peer') + '">' + escHtml(m.text)
          + '<small>' + (m.from === 'me' ? '我' : escHtml(c.name)) + ' · ' + hh + '</small></div>';
      }
    }
    body.innerHTML = '<div class="im-app ' + app + '">'
      + '<div class="im-head"><button class="im-linkbtn" type="button" data-action="im-back" data-platform="' + platform + '">← 好友列表</button>'
      + '<span class="im-title">' + escHtml(c.name) + (c.online ? ' · 在线' : ' · 离线') + '</span></div>'
      + '<div class="im-msgs" data-im-msgs>' + msgHtml + '</div>'
      + '<div class="im-input-row"><input class="im-input" data-im-input maxlength="120" placeholder="' + (c.online ? '输入要发送的消息…' : '好友当前离线') + '" value="' + escHtml(st.draft) + '">'
      + '<button class="im-send ' + app + '" type="button" data-action="im-send" data-platform="' + platform + '">发送</button></div>'
      + '</div>';
    const box = body.querySelector('[data-im-msgs]');
    if (box) box.scrollTop = box.scrollHeight;
  } else {
    let listHtml = '';
    if (!contacts.length) {
      listHtml = '<div class="im-hint im-empty">还没有连接好友。<br>先到浮空岛 / 我的世界的「联机」里创建或加入房间，连上之后就能在这里给好友发' + appName + '消息了。</div>';
    } else {
      for (const c of contacts) {
        const msgs = (chatStore[app] && chatStore[app][c.id]) || [];
        const last = msgs[msgs.length - 1];
        const preview = last ? ((last.from === 'me' ? '我：' : '') + last.text) : '点击开始聊天';
        listHtml += '<button class="im-contact' + (c.online ? ' online' : '') + '" type="button" data-action="im-open" data-peer="' + escHtml(c.id) + '" data-platform="' + platform + '">'
          + '<span class="im-avatar">' + escHtml((c.name || '好').slice(0, 1)) + '</span>'
          + '<span class="im-contact-name">' + escHtml(c.name) + '<br><small style="font-weight:400;opacity:.6">' + escHtml(preview.slice(0, 30)) + '</small></span>'
          + '<span class="im-contact-status">' + (c.online ? '在线' : '离线') + '</span></button>';
      }
    }
    body.innerHTML = '<div class="im-app ' + app + '">'
      + '<div class="im-hint">' + (net.status === 'on'
        ? ('已联机 · 房间 ' + escHtml(net.room) + (contacts.some((c) => c.online) ? '' : ' · 等待好友加入'))
        : '未联机 · 连上好友后才能发送消息') + '</div>'
      + '<div class="im-list">' + listHtml + '</div></div>';
  }
}
function imOpenPeer(platform, peerId) {
  const st = deviceState(platform);
  const app = st.app;
  if (!MESSAGING_APPS.includes(app) || !peerId) return;
  st.peer = peerId;
  st.draft = '';
  imUnread[app] = 0;
  updateAppBadges();
  renderAppBody(platform);
  sfx('click');
}
function imSendFrom(platform) {
  const st = deviceState(platform);
  const app = st.app;
  if (!MESSAGING_APPS.includes(app) || !st.peer) return;
  const text = String(st.draft || '').trim().slice(0, 120);
  if (!text) return;
  if (!(net.status === 'on' && net.room)) { toast('还没有联机，先到「联机」连接好友'); return; }
  const pr = net.peers.get(st.peer);
  if (!pr) { toast('好友当前离线'); return; }
  const list = chatStore[app][st.peer] || (chatStore[app][st.peer] = []);
  list.push({ from: 'me', text, ts: Date.now(), name: net.myName || '我' });
  imNames[st.peer] = pr.name || imNames[st.peer] || '好友';
  netSend({ t: 'im', app, to: st.peer, from: net.myName || '岛民', text });
  achieve('im');
  st.draft = '';
  sfx('click');
  renderAppBody(platform);
}
function imHandleIncoming(msg) {
  const app = msg && msg.app;
  if (!MESSAGING_APPS.includes(app) || !msg.id || typeof msg.text !== 'string') return;
  if (msg.to && msg.to !== 'all' && msg.to !== net.clientId) return;
  const text = msg.text.slice(0, 120);
  const peerId = msg.id;
  const peer = net.peers.get(peerId);
  const name = msg.from || (peer && peer.name) || imNames[peerId] || '好友';
  imNames[peerId] = name;
  const list = chatStore[app][peerId] || (chatStore[app][peerId] = []);
  list.push({ from: 'peer', text, ts: Date.now(), name });
  const viewingPc = pcPageOpen && pcAppState.app === app && pcAppState.peer === peerId;
  const viewingPhone = phoneOpen && phoneAppState.app === app && phoneAppState.peer === peerId;
  if (!viewingPc && !viewingPhone) imUnread[app] = (imUnread[app] || 0) + 1;
  updateAppBadges();
  sfx('join');
  toast('📱 ' + APP_NAMES[app] + ' · ' + name + '：' + text.slice(0, 28));
  if (pcPageOpen && pcAppState.app === app) {
    if (pcAppState.peer === peerId || !pcAppState.peer) renderAppBody('pc');
  }
  if (phoneOpen && phoneAppState.app === app) {
    if (phoneAppState.peer === peerId || !phoneAppState.peer) renderAppBody('phone');
  }
}

function bindDeviceUI() {
  const pcIcons = document.getElementById('pcIcons');
  if (pcIcons) pcIcons.addEventListener('click', (e) => {
    const b = e.target.closest('[data-app]');
    if (b) openPcApp(b.dataset.app);
  });
  const phoneIcons = document.getElementById('phoneIcons');
  if (phoneIcons) phoneIcons.addEventListener('click', (e) => {
    const b = e.target.closest('[data-app]');
    if (b) openPhoneApp(b.dataset.app);
  });
  const pcPageClose = document.getElementById('pcPageClose');
  if (pcPageClose) pcPageClose.addEventListener('click', closeComputerPage);
  const pcAppBack = document.getElementById('pcAppBack');
  if (pcAppBack) pcAppBack.addEventListener('click', renderPcHome);
  const phoneBtn = document.getElementById('phoneBtn');
  if (phoneBtn) phoneBtn.addEventListener('click', () => { if (phoneOpen) closePhonePage(); else openPhonePage(); });
  const phoneClose = document.getElementById('phoneClose');
  if (phoneClose) phoneClose.addEventListener('click', closePhonePage);
  const phoneAppBack = document.getElementById('phoneAppBack');
  if (phoneAppBack) phoneAppBack.addEventListener('click', renderPhoneHome);
  const phonePageEl = document.getElementById('phonePage');
  if (phonePageEl) phonePageEl.addEventListener('click', (e) => { if (e.target === phonePageEl) closePhonePage(); });
  const pcExitBtn = document.getElementById('pcExitBtn');
  if (pcExitBtn) pcExitBtn.addEventListener('click', () => { exitComputerMc(); });

  for (const platform of ['pc', 'phone']) {
    const body = document.getElementById(platform === 'pc' ? 'pcAppBody' : 'phoneAppBody');
    if (!body) continue;
    body.addEventListener('click', (e) => {
      const cb = e.target.closest('[data-calc]');
      if (cb) { calcPress(platform, cb.dataset.calc); return; }
      const b = e.target.closest('[data-action]');
      if (!b) return;
      const act = b.dataset.action;
      if (act === 'enter-mc') {
        if (platform === 'pc') enterComputerMc();
        else enterPhoneMc();
      } else if (act === 'toggle-rgb') {
        uiState.rgb = !uiState.rgb;
        sfx('click');
        renderAppBody(platform);
      } else if (act === 'im-open') {
        imOpenPeer(platform, b.dataset.peer);
      } else if (act === 'im-back') {
        const st = deviceState(platform);
        st.peer = null;
        st.draft = '';
        renderAppBody(platform);
      } else if (act === 'im-send') {
        imSendFrom(platform);
      }
    });
    body.addEventListener('input', (e) => {
      const el = e.target;
      if (!el || !el.matches) return;
      if (el.matches('[data-im-input]')) deviceState(platform).draft = el.value;
      else if (el.matches('[data-notes]')) uiState.notes = el.value;
    });
    body.addEventListener('keydown', (e) => {
      const el = e.target;
      if (e.key === 'Enter' && el && el.matches && el.matches('[data-im-input]')) {
        e.preventDefault();
        imSendFrom(platform);
      }
    });
  }
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape') return;
    if (pauseOpen) { closePauseMenu(); return; }
    if (pcPageOpen) {
      if (pcAppState.app) renderPcHome();
      else closeComputerPage();
      return;
    }
    if (phoneOpen) {
      if (phoneAppState.app) renderPhoneHome();
      else closePhonePage();
    }
  });
  renderDeviceIcons('pc');
  renderDeviceIcons('phone');
  updateDeviceClocks();
}
bindDeviceUI();

function genPlayerId() {
  return 'p' + Math.random().toString(36).slice(2, 10);
}

function collectSave() {
  const broken = [];
  const placed = [];
  for (const b of blocks) {
    if (!b.key || b.mat === 'pillar' || b.mc) continue;
    if (b.dynamic) {
      if (!b.alive) continue;
      const bw = b.world || 'isle';
      if (bw === 'isle') {
        if (b.y >= 20) continue;
      } else if (bw !== 'mc') continue;
      const rec = { x: b.x, y: b.y, z: b.z, mat: b.mat, w: bw };
      if (b.mat === 'chest' && Array.isArray(b.chest)) rec.chest = b.chest.map((q) => (q ? [q.id, q.n] : null));
      placed.push(rec);
    } else if (!b.alive && (!b.world || b.world === 'isle')) {
      broken.push(b.key);
    }
  }
  // 我的世界：记录被挖掉的方块和玩家摆的方块，刷新/读档后能恢复
  const mcBroken = [];
  const mcPlaced = [];
  if (MC.built) {
    for (const b of mcByKey.values()) {
      if (!b.alive) {
        if (b.mat !== 'bedrock') mcBroken.push(mcKeyOf(b.mcix, b.mciy, b.mciz));
      } else if (b.placed) {
        mcPlaced.push({ ix: b.mcix, iy: b.mciy, iz: b.mciz, mat: b.mat });
      }
    }
  }
  const data = {
    v: 1,
    world: state.world,
    ts: Date.now(),
    name: profile.name || net.myName || '岛民',
    flowerCount,
    flowers: progress.flowers.slice(),
    done: { ...progress.done },
    time: progress.time,
    lampOn: progress.lampOn,
    fireOn: progress.fireOn,
    inv: { ...inv },
    swordCrafted,
    pickUpgraded,
    starSwordCrafted,
    starPickCrafted,
    starAxeCrafted,
    fireSwordCrafted,
    firePickCrafted,
    fireAxeCrafted,
    spearCrafted,
    scooterPartCrafted,
    scooterUpgraded,
    boss2Hp: boss.kind === 2 ? (boss.active ? Math.round(boss.hp) : 0) : boss2Hp,
    satiety,
    archSeed: ARCH.seed,
    player: { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch, gy: player.ground },
    broken,
    placed,
    dim: state.dim,
    story: {
      ch: story.ch, cores: story.cores.slice(), beacon: story.beacon, ended: story.ended,
      introSeen: story.introSeen, islandVisited: story.islandVisited, driftBoosted: story.driftBoosted,
      bossDefeated: story.bossDefeated, bossHp: story.bossHp,
      portalMade: story.portalMade, fireVisited: story.fireVisited, fireBossDefeated: story.fireBossDefeated, fireForged: story.fireForged,
    },
    equip: { helmet: equip.helmet, chest: equip.chest, legs: equip.legs, boots: equip.boots },
  };
  if (MC.built) { data.mcBroken = mcBroken; data.mcPlaced = mcPlaced; }
  return data;
}

function applySave(s) {
  // 第二维度（蚀星维度）/ 第三维度（火云维度）：存档在对应维度且条件满足时才恢复，否则回到主岛
  const savedDim1 = s.dim === 1;
  const savedDim2 = s.dim === 2;
  const savedDim = savedDim1 || savedDim2;
  const sStory0 = s.story && typeof s.story === 'object' ? s.story : {};
  const canArena = savedDim1 && state.world === 'isle' && !tutorial.active && !!sStory0.beacon && !sStory0.bossDefeated;
  const canFire = savedDim2 && state.world === 'isle' && !tutorial.active;
  state.dim = canArena ? 1 : (canFire ? 2 : 0);
  boss.kind = state.dim === 2 ? 2 : 1;
  boss.action = null;
  bossFx.length = 0;
  setBossCast('');
  // 小岛与小桥：每份存档固定用同一个随机种子；旧存档没有种子时按存档时间算一份，之后固定
  const seedSaved = Number(s.archSeed);
  const seedOld = Number(s.ts);
  const seedUse = Number.isFinite(seedSaved) && seedSaved > 0
    ? Math.floor(seedSaved)
    : (Number.isFinite(seedOld) && seedOld > 0 ? (Math.floor(seedOld) % 2147483646) + 1 : 0);
  if (seedUse && seedUse !== ARCH.seed) {
    setArchSeed(seedUse);
    try { rebuildArchMesh(); } catch (err) { /* ignore */ }
  }
  // 花与成就进度
  const n = Math.max(0, flowerMeshes.length);
  for (let i = 0; i < progress.flowers.length; i++) progress.flowers[i] = Array.isArray(s.flowers) ? s.flowers[i] === true : false;
  for (const a of ACHIEVEMENTS) progress.done[a.id] = !!(s.done && s.done[a.id]);
  if (Number.isInteger(s.time) && s.time >= 0 && s.time < PALETTES.length) progress.time = s.time;
  progress.lampOn = s.lampOn !== false;
  progress.fireOn = !!s.fireOn;
  applyProgress();
  // 资源与工具
  inv.stone = (s.inv && s.inv.stone) || 0;
  inv.wood = (s.inv && s.inv.wood) || 0;
  inv.ore = (s.inv && s.inv.ore) || 0;
  inv.torch = (s.inv && s.inv.torch) || 0;
  inv.plankfull = ((s.inv && s.inv.plankfull) || 0) + ((s.inv && s.inv.plank) || 0);
  inv.plankslab = (s.inv && s.inv.plankslab) || 0;
  for (const fk of ['apple', 'mushroom', 'rotten', 'bread', 'meat', 'chest', 'workbench']) inv[fk] = (s.inv && s.inv[fk]) || 0;
  inv.shard = (s.inv && s.inv.shard) || 0;
  inv.eclipse = (s.inv && s.inv.eclipse) || 0;
  inv.firestone = (s.inv && s.inv.firestone) || 0;
  inv.fireSeed = (s.inv && s.inv.fireSeed) || 0;
  inv.portal = (s.inv && s.inv.portal) || 0;
  inv.forge = (s.inv && s.inv.forge) || 0;
  inv.scooterPart = (s.inv && s.inv.scooterPart) || 0;
  for (const id of ARMOR_ITEM_IDS) inv[id] = (s.inv && s.inv[id]) || 0;
  equip = { helmet: null, chest: null, legs: null, boots: null };
  if (s.equip && typeof s.equip === 'object') {
    for (const sl of ARMOR_SLOTS) {
      const id = s.equip[sl.id];
      if (id && ITEMS[id] && ITEMS[id].armor && ITEMS[id].armor.slot === sl.id) equip[sl.id] = id;
    }
  }
  slotsFromInv();
  swordCrafted = !!s.swordCrafted;
  pickUpgraded = !!s.pickUpgraded;
  starSwordCrafted = !!s.starSwordCrafted;
  starPickCrafted = !!s.starPickCrafted;
  starAxeCrafted = !!s.starAxeCrafted;
  fireSwordCrafted = !!s.fireSwordCrafted;
  firePickCrafted = !!s.firePickCrafted;
  fireAxeCrafted = !!s.fireAxeCrafted;
  spearCrafted = !!s.spearCrafted;
  scooterPartCrafted = !!s.scooterPartCrafted;
  scooterUpgraded = !!s.scooterUpgraded;
  {
    const b2 = Number(s.boss2Hp);
    boss2Hp = Number.isFinite(b2) ? Math.max(0, Math.min(BOSS2_MAX_HP, Math.round(b2))) : BOSS2_MAX_HP;
  }
  satiety = typeof s.satiety === 'number' ? Math.max(0, Math.min(100, s.satiety)) : 100;
  starveT = 0;
  healT = 0;
  statsUpdate();
  syncToolLabels();
  if (curTool === 'sword' && !swordCrafted && !starSwordCrafted && !fireSwordCrafted) setTool('hand');
  if (curTool === 'spear' && !spearCrafted) setTool('hand');
  resBadgeUpdate();
  blockBarUpdate();
  // 一次性配方（木剑、坚镐）读档后保持“已打造”，不能重复打造
  for (const r of RECIPES) {
    if (!r.once) continue;
    if (r.id === 'sword') r.done = swordCrafted;
    else if (r.id === 'hardpick') r.done = pickUpgraded;
    else if (r.id === 'starsword') r.done = starSwordCrafted;
    else if (r.id === 'starpick') r.done = starPickCrafted;
    else if (r.id === 'staraxe') r.done = starAxeCrafted;
    else if (r.id === 'spear') r.done = spearCrafted;
    else if (r.id === 'scooter_part') r.done = scooterPartCrafted;
  }
  craftRender();
  // 电瓶车不随存档保存，读档后下车
  if (riding) { riding = false; updateScooterBtn(); resetDrift(); }
  // 位置
  if (s.player) {
    player.x = Number(s.player.x) || 0;
    player.z = Number(s.player.z) || 0;
    player.yaw = Number(s.player.yaw) || 0;
    player.pitch = Number(s.player.pitch) || 0;
    player.jumpY = 0;
    player.velY = 0;
    player.grounded = true;
    player.ground = groundAt(player.x, player.z);
  }
  if (state.dim === 1) {
    if (Math.hypot(player.x - ARENA_C.x, player.z - ARENA_C.z) > ARENA_R - 0.6) {
      player.x = ARENA_SPAWN.x; player.z = ARENA_SPAWN.z; player.yaw = ARENA_SPAWN.yaw; player.pitch = 0.06;
      player.jumpY = 0; player.velY = 0; player.grounded = true;
      player.ground = groundAt(player.x, player.z);
    }
  } else if (state.dim === 2) {
    if (Math.hypot(player.x - ARENA2_C.x, player.z - ARENA2_C.z) > ARENA2_R - 0.6) {
      player.x = ARENA2_SPAWN.x; player.z = ARENA2_SPAWN.z; player.yaw = ARENA2_SPAWN.yaw; player.pitch = 0.06;
      player.jumpY = 0; player.velY = 0; player.grounded = true;
      player.ground = groundAt(player.x, player.z);
    }
  } else if (state.world === 'isle' && (savedDim || Math.hypot(player.x, player.z) > 60)) {
    player.x = SPAWN.x; player.z = SPAWN.z; player.yaw = SPAWN.yaw; player.pitch = 0.07;
    player.ground = groundAt(player.x, player.z);
  }
  // 方块：清除上一份存档的动态方块，恢复基础方块状态
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    if (b.dynamic && !b.mc) {
      blockIndexByKey.delete(b.key);
      blocks.splice(i, 1);
    }
  }
  blocks.forEach((b, i) => { b.idx = i; });
  const brokenSet = new Set(Array.isArray(s.broken) ? s.broken : []);
  for (const b of blocks) {
    if (b.mat === 'pillar' || b.mc) continue;
    const full = BLOCK_MATS[b.mat].hp;
    if (brokenSet.has(b.key)) {
      b.alive = false;
      b.hp = full;
      b.dmg = 0;
      b.respawnAt = b.quarry ? performance.now() + 30000 : 0;
    } else {
      b.alive = true;
      b.hp = full;
      b.dmg = 0;
      b.respawnAt = 0;
    }
  }
  // 我的世界方块：存档里有记录时，先恢复成基础世界，再还原被挖掉和玩家摆的方块
  if (Array.isArray(s.mcBroken) || Array.isArray(s.mcPlaced)) {
    mcByKey.clear();
    MC.built = false;
    buildMcWorld();
    mcDirty = true;
    for (const k of (Array.isArray(s.mcBroken) ? s.mcBroken : [])) {
      const seg = String(k).split(',');
      if (seg.length !== 3) continue;
      const b = mcBlockAt(Math.round(Number(seg[0])), Math.round(Number(seg[1])), Math.round(Number(seg[2])));
      if (b) { b.alive = false; b.hp = 0; b.dmg = 0; b.respawnAt = 0; b.placed = false; }
    }
    for (const q of (Array.isArray(s.mcPlaced) ? s.mcPlaced : [])) {
      if (!q || !BLOCK_MATS[q.mat] || !BLOCK_MATS[q.mat].place) continue;
      const b = mcPush(Math.round(Number(q.ix) || 0), Math.round(Number(q.iy) || 0), Math.round(Number(q.iz) || 0), q.mat, false);
      if (b) b.placed = true;
    }
  }
  if (Array.isArray(s.placed)) {
    for (const pb of s.placed) {
      if (!pb || !BLOCK_MATS[pb.mat] || !BLOCK_MATS[pb.mat].place) continue;
      if (blockByKey(blockKey(pb.x, pb.y, pb.z))) continue;
      const bw = pb.w === 'mc' ? 'mc' : 'isle';
      pushBlock({ x: Number(pb.x), y: Number(pb.y), z: Number(pb.z), mat: pb.mat, hp: BLOCK_MATS[pb.mat].hp, dmg: 0, alive: true, respawnAt: 0, world: bw }, true);
      if (pb.mat === 'chest') {
        const nb = blocks[blocks.length - 1];
        nb.chest = Array.isArray(pb.chest)
          ? pb.chest.map((q) => (q && ITEMS[q[0]] ? { id: q[0], n: Math.max(1, q[1] | 0) } : null))
          : new Array(64).fill(null);
      }
    }
  }
  // 主线进度（旧存档没有 story 时从第一章开始，已完成的进度会自动追上）
  loadStoryFromSave(s.story, s.placed);
  if (scooterUpgraded) progress.done.scooter = true; // v6.53：已装过外部件的存档补记手账
  // v6.54：存档停在火云维度但巨兽已被击败时，送回主岛（要带火云火种才能再复活它）
  if (state.dim === 2 && !(boss2Hp > 0)) leaveFireDim({ toast: '已回到浮空岛 · 带着 🔥 火云火种到传送门复活火云巨兽' });
  syncJournalUI();
  syncUI();
  if (s.player && state.world === 'mc') {
    const savedGy = Number(s.player.gy);
    let top = Number.isFinite(savedGy) ? blocksTopUnder(player.x, player.z, savedGy) : -Infinity;
    if (top === -Infinity) top = mcColumnTopAt(player.x, player.z);
    if (top > -Infinity) { player.ground = top; player.jumpY = 0; player.velY = 0; player.grounded = true; }
    statsUpdate();
  }
}

async function saveToSlot(i, silent) {
  if (tutorial.active) return; // 新手教程不写任何存档
  let key;
  if (i === DEV_SLOT) {
    if (!devMode) return;
    key = DEV_SAVE_KEY;
  } else {
    if (i < 0 || i >= SLOT_COUNT) return;
    if (devMode) {
      if (!silent) toast('开发者模式中不能保存到正式存档');
      return;
    }
    if (!silent && menuWorld !== state.world) {
      toast('先点「开始」进入' + (menuWorld === 'mc' ? '我的世界' : '浮空岛') + '再保存');
      return;
    }
    key = slotKeyFor(state.world, i);
  }
  const data = collectSave();
  if (i === DEV_SLOT && devReturn) data.devRet = { slot: devReturn.slot, world: devReturn.world };
  await myStore.set(key, data);
  activeSlot = i;
  if (!silent) toast(i === DEV_SLOT ? '已保存开发者存档' : '已保存到' + (state.world === 'mc' ? '我的世界' : '浮空岛') + '存档 ' + (i + 1));
  if (!menuEl.hidden) renderSlots();
}

async function loadSlot(i) {
  if (devMode) await dropDevSave();
  const s = await myStore.get(slotKeyFor(menuWorld, i));
  if (!s || typeof s !== 'object') { toast('存档 ' + (i + 1) + ' 是空的'); return; }
  const targetWorld = menuWorld === 'mc' ? 'mc' : 'isle';
  // 先切世界再套存档：反过来的话 setWorld 会把存档里的角色位置冲回出生点
  if (targetWorld !== state.world) setWorld(targetWorld, true);
  applySave(s);
  activeSlot = i;
  if (s.name && !profile.bound) {
    profile.name = s.name;
    profile.bound = true;
    myStore.set('profile', profile);
    net.myName = profile.name;
    renderProfileUI();
  }
  closeMenu();
  toast('已读取存档 ' + (i + 1));
}

// 空槽「开始新游戏」：切到所选游戏，并把当前状态作为这个槽的起始存档
async function startNewGameInSlot(i) {
  if (i < 0 || i >= SLOT_COUNT) return;
  const wasDev = devMode;
  const prevSlot = activeSlot;
  const prevWorld = state.world;
  // 先把正在玩的进度存回它自己的槽，再开新世界（不丢当前进度）
  if (!wasDev && prevSlot >= 0 && prevSlot < SLOT_COUNT && prevWorld === 'isle') {
    try { await saveToSlot(prevSlot, true); } catch (err) { /* ignore */ }
  }
  if (wasDev) await dropDevSave();
  if (state.world !== 'isle') setWorld('isle', true);
  applySave(freshSaveData('isle'));
  activeSlot = i;
  await saveToSlot(i, true);
  activeSlot = i;
  closeMenu();
  toast('已创建新的浮空岛世界 · 已保存到存档 ' + (i + 1));
}

async function deleteSlot(i) {
  await myStore.remove(slotKeyFor(menuWorld, i));
  if (activeSlot === i) activeSlot = -1;
  renderSlots();
  toast('已删除存档 ' + (i + 1));
}

function setProfileName(raw) {
  const name = String(raw || '').trim().slice(0, 12);
  if (!name) { toast('先输入昵称'); return false; }
  profile.name = name;
  profile.bound = true;
  myStore.set('profile', profile);
  net.myName = name;
  if (net.status === 'on') netSendHello();
  renderProfileUI();
  toast('已绑定玩家「' + name + '」');
  return true;
}

function renderProfileUI() {
  if (!nameInput) return;
  nameInput.value = profile.name || '';
  bindInfo.textContent = profile.name
    ? '已绑定玩家「' + profile.name + '」· 联机时好友会看到这个名字'
    : '未绑定 · 绑定后好友会看到你的昵称（ID ' + String(profile.id).slice(0, 6) + '…）';
  bindInfo.classList.toggle('bound', !!profile.name);
  const nameTag = document.getElementById('menuPlayerName');
  if (nameTag) nameTag.textContent = profile.name || '未绑定';
}

let slotsRenderSeq = 0;
async function renderSlots() {
  if (!slotListEl) return;
  const seq = ++slotsRenderSeq;
  const sameWorld = menuWorld === 'isle' && state.world === 'isle' && !devMode;
  const saves = [];
  for (let i = 0; i < SLOT_COUNT; i++) saves.push(await myStore.get(slotKeyFor('isle', i)));
  if (seq !== slotsRenderSeq) return; // 有过更新的一次渲染，丢掉旧结果
  const countEl = document.getElementById('playSlotCount');
  if (countEl) {
    const used = saves.filter((s) => s && typeof s === 'object').length;
    countEl.textContent = '世界 ' + used + ' / ' + SLOT_COUNT;
  }
  slotListEl.innerHTML = saves.map((s, i) => {
    if (!s || typeof s !== 'object') {
      const btn = '<button class="slot-btn primary" data-act="new" data-slot="' + i + '" type="button">＋ 创建新世界</button>'
        + (sameWorld ? '<button class="slot-btn" data-act="save" data-slot="' + i + '" type="button">保存当前</button>' : '');
      return '<div class="slot-row bm-world-card empty">'
        + '<div class="bm-thumb empty" aria-hidden="true"><span>＋</span></div>'
        + '<div class="bm-world-info"><div class="slot-head"><b>存档 ' + (i + 1) + ' · 空的世界</b></div>'
        + '<div class="slot-info">点「创建新世界」开始一段新的浮空岛旅程' + (sameWorld ? ' · 也可以把当前进度存到这里' : '') + '</div>'
        + '<div class="slot-btns">' + btn + '</div></div></div>';
    }
    const d = new Date(s.ts || Date.now());
    const dateStr = (d.getMonth() + 1) + '-' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const iv = s.inv || {};
    const stamps = (s.swordCrafted ? ' 🗡' : '') + (s.pickUpgraded ? ' ⛏+' : '');
    const info = (s.name || '岛民') + ' · 🌼' + (s.flowerCount || 0) + ' · ⛏' + (iv.stone || 0) + ' 🪵' + (iv.wood || 0) + ' ✨' + (iv.ore || 0) + stamps
      + '<span class="slot-date">' + dateStr + '</span>';
    return '<div class="slot-row bm-world-card">'
      + '<div class="bm-thumb isle" aria-hidden="true"><span>🏝️</span></div>'
      + '<div class="bm-world-info"><div class="slot-head"><b>存档 ' + (i + 1) + ' · 浮空岛</b>' + (i === activeSlot && sameWorld ? '<span class="slot-tag">当前</span>' : '') + '</div>'
      + '<div class="slot-info">' + info + '</div>'
      + '<div class="slot-btns">'
      + '<button class="slot-btn primary" data-act="load" data-slot="' + i + '" type="button">▶ 开始</button>'
      + (sameWorld ? '<button class="slot-btn" data-act="save" data-slot="' + i + '" type="button">存到这里</button>' : '')
      + '<button class="slot-btn danger" data-act="del" data-slot="' + i + '" type="button">删除</button>'
      + '</div></div></div>';
  }).join('');
}

/* ---------- 游戏内菜单（暂停）：基础设置 + 退出游戏并保存 ---------- */
function syncPauseUI() {
  const sb = document.getElementById('pauseSoundBtn');
  if (sb) sb.textContent = isMuted() ? '🔇 音效：关' : '🔊 音效：开';
  const q = document.getElementById('pauseQualityChips');
  if (q) for (const b of q.querySelectorAll('[data-pq]')) b.classList.toggle('on', b.dataset.pq === settings.quality);
  const f = document.getElementById('pauseFpsChips');
  if (f) for (const b of f.querySelectorAll('[data-pfps]')) b.classList.toggle('on', Number(b.dataset.pfps) === Number(settings.fps));
  const fb = document.getElementById('pauseFullscreenBtn');
  if (fb) fb.textContent = immersive ? '⤡ 退出全屏' : '⛶ 全屏放大';
}
function openPauseMenu() {
  if (pauseOpen || pcMc || pcPageOpen || phoneOpen) return;
  if (menuEl && !menuEl.hidden) return; // 主界面已经开着
  keys.clear();
  try { stopAttackHold(); } catch (err) { /* ignore */ }
  try { stopSwing(); } catch (err) { /* ignore */ }
  pauseOpen = true;
  const pp = document.getElementById('pausePanel');
  if (pp) pp.hidden = false;
  const pq = document.getElementById('pauseQuitBtn');
  if (pq) pq.textContent = tutorial.active ? '退出教程，回到大厅' : '退出游戏并保存';
  const ps = document.getElementById('pauseSub');
  if (ps) ps.textContent = tutorial.active ? '新手教程进行中 · 退出后回到大厅' : '已暂停 · 退出时会自动保存到当前存档';
  syncPauseUI();
  hideHint();
  sfx('click');
}
function closePauseMenu(quiet) {
  if (!pauseOpen) return;
  pauseOpen = false;
  const pp = document.getElementById('pausePanel');
  if (pp) pp.hidden = true;
  keys.clear();
  if (!quiet) sfx('click');
}
// 退出游戏并保存：存回当前存档槽（没有就找第一个空槽），然后回到主界面
async function pauseSaveAndQuit() {
  if (tutorial.active) { await exitTutorial(true); return; }
  if (sitting) standUpFromStool(true);
  closePauseMenu(true);
  let saved = false;
  try {
    if (activeSlot === DEV_SLOT && devMode) {
      await saveToSlot(DEV_SLOT, true);
      saved = true;
    } else if (activeSlot >= 0 && activeSlot < SLOT_COUNT) {
      await saveToSlot(activeSlot, true);
      saved = true;
    } else if (state.world === 'isle') {
      for (let i = 0; i < SLOT_COUNT; i++) {
        let s = null;
        try { s = await myStore.get(slotKeyFor('isle', i)); } catch (err) { s = null; }
        if (!s || typeof s !== 'object') { await saveToSlot(i, true); saved = true; break; }
      }
    }
  } catch (err) { saved = false; }
  openMenu();
  toast(saved ? '已保存，回到主界面' : '没有空存档槽，进度没保存；请先在「开始游戏」里读取或删除一个存档');
}

const MENU_SPLASHES = [
  '由 134xie 打造！',
  '100% 方块！',
  '试试顶栏的 🛵！',
  '探索手账有 ' + ACHIEVEMENTS.length + ' 件事！',
  '我的世界在电脑里！',
  '联机大厅找好友！',
  '小心夜里的丧尸！',
  '3 个存档槽等你来！',
  '采花 · 挖矿 · 砍树！',
  '每个岛都藏着星核！',
  '小心星蚀巨兽！',
];

function bmShowScreen(name) {
  const screens = [['home', 'bmHome'], ['play', 'bmPlay'], ['profile', 'bmProfile']];
  for (const [key, id] of screens) {
    const el = document.getElementById(id);
    if (el) el.hidden = key !== name;
  }
  for (const el of menuEl ? menuEl.querySelectorAll('.bm-screen') : []) {
    if (el) el.scrollTop = 0;
  }
  if (name === 'play') renderSlots();
  if (name === 'profile') renderProfileUI();
}

function newMenuSplash() {
  const el = document.getElementById('menuSplash');
  if (!el) return;
  el.textContent = MENU_SPLASHES[Math.floor(Math.random() * MENU_SPLASHES.length)];
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

// 打开主界面时，用旋转的俯瞰全景当背景（不改变玩家原本的第一/俯瞰模式）
function startMenuPano() {
  if (menuPano) return;
  menuPano = true;
  menuPanoSaved = { az: cam.az, el: cam.el, dist: cam.dist, taz: camTarget.az, tel: camTarget.el, tdist: camTarget.dist, auto: autoOrbit };
  const isMc = state.world === 'mc';
  const baseDist = DEFAULT_CAM && DEFAULT_CAM.dist ? DEFAULT_CAM.dist : 48;
  cam.az = camTarget.az = isMc ? 0.7 : 0.32;
  cam.el = camTarget.el = isMc ? 0.5 : 0.26;
  cam.dist = camTarget.dist = isMc ? 8 : Math.min(128, baseDist);
  autoOrbit = true;
  if (autoBtn) autoBtn.setAttribute('aria-pressed', 'true');
}
function stopMenuPano() {
  if (!menuPano) return;
  menuPano = false;
  const s = menuPanoSaved;
  menuPanoSaved = null;
  if (!s) return;
  cam.az = s.az; cam.el = s.el; cam.dist = s.dist;
  camTarget.az = s.taz; camTarget.el = s.tel; camTarget.dist = s.tdist;
  autoOrbit = s.auto;
  if (autoBtn) autoBtn.setAttribute('aria-pressed', String(autoOrbit));
}

function openMenu() {
  if (pcMc || phoneOpen) return;
  if (sitting) standUpFromStool(true);
  menuWorld = 'isle';
  renderDevUI();
  renderGameCards();
  renderMenuTexts();
  renderProfileUI();
  renderSlots();
  bmShowScreen('home');
  newMenuSplash();
  startMenuPano();
  menuEl.hidden = false;
  document.body.classList.add('menu-open'); // 隐藏背后的游戏内按钮（上岛/陀螺/时间/底部面板等）
  hideHint();
}
function closeMenu() {
  menuEl.hidden = true;
  document.body.classList.remove('menu-open');
  stopMenuPano();
  bmShowScreen('home');
}

async function loadProfile() {
  const saved = await myStore.get('profile');
  if (saved && typeof saved === 'object' && saved.id) {
    profile = { name: saved.name || '', id: String(saved.id), bound: !!saved.name };
  } else {
    profile = { name: '', id: genPlayerId(), bound: false };
    await myStore.set('profile', profile);
  }
  net.clientId = profile.id + '-' + net.sid;
  if (profile.name) net.myName = profile.name;
}

if (bindBtn) {
  bindBtn.addEventListener('click', () => { setProfileName(nameInput.value); });
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') setProfileName(nameInput.value); });
}
if (menuCloseBtn) menuCloseBtn.addEventListener('click', closeMenu);
if (menuBtn) menuBtn.addEventListener('click', openPauseMenu);
if (slotListEl) {
  slotListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const i = Number(btn.dataset.slot);
    const act = btn.dataset.act;
    if (act === 'save') saveToSlot(i);
    else if (act === 'load') loadSlot(i);
    else if (act === 'new') startNewGameInSlot(i);
    else if (act === 'del') { if (confirm('删除存档 ' + (i + 1) + '？')) deleteSlot(i); }
  });
}
if (menuEl) {
  menuEl.addEventListener('click', (e) => { if (e.target === menuEl) closeMenu(); });
}

// 自动保存到“当前存档”（开发者模式自动存到独立开发者存档）
setInterval(() => {
  if (!tutorial.active && (activeSlot >= 0 || activeSlot === DEV_SLOT) && !sleepAnim && state.mode !== undefined) saveToSlot(activeSlot, true);
}, 15000);
document.addEventListener('visibilitychange', () => {
  if (!tutorial.active && document.visibilityState === 'hidden' && (activeSlot >= 0 || activeSlot === DEV_SLOT)) saveToSlot(activeSlot, true);
});

// 任何弹窗（主界面/游戏菜单/设置/开发者/联机/背包/箱子/工作台/创造/手账）打开时，
// 自动隐藏游戏内按钮（上岛/陀螺/时间/底部 4 按钮/摇杆/物品栏等），关闭后恢复。
const HUD_HIDE_MODALS = ['menu', 'pausePanel', 'settingsPanel', 'devPanel', 'netPanel', 'bagPanel', 'chestPanel', 'craftPanel', 'forgePanel', 'creativePanel', 'journal', 'storyPanel', 'storyEnd'];
function syncHudHidden() {
  let open = false;
  for (const id of HUD_HIDE_MODALS) {
    const el = document.getElementById(id);
    if (el && !el.hidden) { open = true; break; }
  }
  document.body.classList.toggle('hud-hidden', open);
  // v6.55：弹窗一打开就停掉按住连发/连挖，避免手指松开事件丢失时残留定时器（关闭工作台又被重新打开）
  if (open) {
    try { stopSwing(); } catch (err) { /* ignore */ }
    try { stopAttackHold(); } catch (err) { /* ignore */ }
  }
}
{
  const mo = new MutationObserver(syncHudHidden);
  for (const id of HUD_HIDE_MODALS) {
    const el = document.getElementById(id);
    if (el) mo.observe(el, { attributes: true, attributeFilter: ['hidden'] });
  }
  syncHudHidden();
}

window.__isle = {
  state,
  player,
  setMode,
  setTime,
  setPlayer(x, z, yaw, pitch) {
    player.x = x;
    player.z = z;
    if (yaw !== undefined) player.yaw = yaw;
    if (pitch !== undefined) player.pitch = pitch;
    player.jumpY = 0;
    player.velY = 0;
    player.grounded = true;
    player.ground = groundAt(x, z);
  },
  blocked,
  waterDepthAt,
  groundAt,
  getCamera: () => ({ az: cam.az, el: cam.el, dist: cam.dist, target: { ...camTarget } }),
  setCamera(az, el, dist) {
    if (az !== undefined) cam.az = camTarget.az = az;
    if (el !== undefined) cam.el = camTarget.el = el;
    if (dist !== undefined) cam.dist = camTarget.dist = dist;
  },
  setAutoOrbit(on) {
    autoOrbit = !!on;
    autoBtn.setAttribute('aria-pressed', String(autoOrbit));
  },
  trigger,
  toggleScooter,
  setRiding,
  get riding() { return riding; },
  get drift() {
    return {
      active: drift.active, charge: drift.charge, full: drift.full, boost: drift.boost,
      boostVis: drift.boostVis, dx: drift.dx, dz: drift.dz, held: driftHeld(),
      lean: drift.lean, steer: drift.steer, puffs: driftPuffs.length,
    };
  },
  setDriftHeld: (v) => { driftBtnHeld = !!v; if (driftBtn) driftBtn.classList.toggle('holding', driftBtnHeld); },
  get driftConst() {
    return { RIDE_SPEED_MULT, DRIFT_CHARGE_TIME, DRIFT_BOOST_TIME, DRIFT_BOOST_MULT, DRIFT_SPEED_MULT, SCOOTER_DECK, SCOOTER_PART_BASE_MULT, SCOOTER_PART_BOOST_MULT };
  },
  get scooterInfo() {
    return {
      upgraded: scooterUpgraded, partCrafted: scooterPartCrafted, part: invCount('scooterPart'),
      baseMult: RIDE_SPEED_MULT * (scooterUpgraded ? SCOOTER_PART_BASE_MULT : 1),
      boostMult: scooterUpgraded ? SCOOTER_PART_BOOST_MULT : DRIFT_BOOST_MULT,
    };
  },
  get fireRevive() {
    return { waiting: fireBossWaitingRevive(), boss2Hp, seeds: invCount('fireSeed'), label: firePortalLabel() };
  },
  // 主线 / 新手教程调试
  get story() {
    return {
      ch: story.ch, cores: story.cores.slice(), beacon: story.beacon, ended: story.ended,
      introSeen: story.introSeen, islandVisited: story.islandVisited, driftBoosted: story.driftBoosted,
      bossDefeated: story.bossDefeated, bossHp: story.bossHp, boss2Hp,
      portalMade: story.portalMade, fireVisited: story.fireVisited, fireBossDefeated: story.fireBossDefeated, fireForged: story.fireForged,
      shards: inv.shard,
      eclipses: inv.eclipse,
    };
  },
  get equip() { return { ...equip }; },
  get armor() {
    return {
      slots: equip, totalDefense: armorDefenseTotal(), reduction: armorReduction(),
      items: ARMOR_ITEM_IDS.map((id) => ({ id, ...ITEMS[id], armor: { ...ITEMS[id].armor } })),
      recipes: RECIPES.filter((r) => String(r.id).startsWith('craft_armor_')).map((r) => ({ id: r.id, name: r.name, cost: { ...r.cost }, gives: { ...r.gives }, desc: r.desc })),
    };
  },
  equipArmor,
  unequipArmor,
  armorReduction,
  reviveBossAtAltar,
  get shardChip() { return shardChip ? { hidden: shardChip.hidden, text: shardChipText ? shardChipText.textContent : '' } : null; },
  get boss() {
    return {
      active: boss.active, cutscene: boss.cutscene, x: boss.x, z: boss.z, yaw: boss.yaw,
      kind: boss.kind, hp: boss.hp, maxHp: boss.maxHp, atkCd: boss.atkCd, hurt: boss.hurt, spawnT: boss.spawnT,
      cdMeteor: boss.cdMeteor, cdCharge: boss.cdCharge, cdSmash: boss.cdSmash, cdA: boss.cdA, cdB: boss.cdB, skillGap: boss.skillGap,
      glow: boss.glow, action: boss.action ? {
        type: boss.action.type, phase: boss.action.phase || null, t: boss.action.t,
        hit: !!boss.action.hit, targets: boss.action.targets ? boss.action.targets.map((g) => ({ x: g.x, z: g.z, delay: g.delay, launched: g.launched })) : null,
        balls: boss.action.balls ? boss.action.balls.length : null, cx: boss.action.cx != null ? +boss.action.cx.toFixed(2) : null, cz: boss.action.cz != null ? +boss.action.cz.toFixed(2) : null, spawned: boss.action.spawned != null ? boss.action.spawned : null,
      } : null, fxCount: bossFx.length,
      cast: bossCastKey,
    };
  },
  get bossPose() {
    const p = boss.pose;
    if (!p) return null;
    return {
      lift: p.lift, lean: p.lean, roll: p.roll, twist: p.twist, armRX: p.armRX, armLX: p.armLX,
      armROut: p.armROut, armLOut: p.armLOut, headX: p.headX, headY: p.headY,
      lowerDy: p.lowerDy, lowerSpin: p.lowerSpin, lowerTiltX: p.lowerTiltX, glow: p.glow, moveK: boss.moveK,
    };
  },
  get bossConst() {
    return {
      BOSS_NAME, BOSS_MAX_HP, BOSS_DMG, BOSS_SPEED, BOSS_ATK_CD, BOSS_RANGE, BOSS_SPAWN,
      BOSS_DMG_METEOR, BOSS_DMG_CHARGE, BOSS_DMG_SMASH, BOSS_CD_METEOR, BOSS_CD_CHARGE, BOSS_CD_SMASH, BOSS_SKILL_GAP,
      BOSS_DMG_RAY, BOSS_DMG_VORTEX, BOSS_CD_RAY, BOSS_CD_VORTEX, BOSS2_DMG_BREATH, BOSS2_DMG_FIREBALL, BOSS2_CD_BREATH, BOSS2_CD_FIREBALL,
      CORE_RING, STORY_MAIN_CORE, SHARD_REVIVE_COST, ECLIPSE_BOSS_DROP, SHARD_ZOMBIE_MIN, SHARD_ZOMBIE_MAX,
    };
  },
  get dim() { return state.dim; },
  get arenaInfo() {
    return { center: { ...ARENA_C }, r: ARENA_R, y: ARENA_Y, spawn: { ...ARENA_SPAWN }, stele: { ...ARENA_STELE }, warp: { ...WARP_STELE }, bossSpawn: { ...BOSS_SPAWN } };
  },
  get arena2Info() {
    return { center: { ...ARENA2_C }, r: ARENA2_R, y: ARENA2_Y, spawn: { ...ARENA2_SPAWN }, portal: { ...ARENA2_PORTAL }, bossSpawn: { ...BOSS2_SPAWN } };
  },
  enterFireDim,
  leaveFireDim,
  inArena,
  warpToArena,
  leaveArenaToMain,
  bossCast: (type) => {
    if ((state.dim !== 1 && state.dim !== 2) || !boss.active || boss.action) return null;
    const d = Math.hypot(player.x - boss.x, player.z - boss.z) || 0.01;
    if (type === 'meteor') startBossMeteor();
    else if (type === 'charge') startBossCharge(d);
    else if (type === 'smash') startBossSmash();
    else if (type === 'exA') startBossExclusive('A');
    else if (type === 'exB') startBossExclusive('B');
    else return null;
    return boss.action ? boss.action.type : null;
  },
  setBossCds: (o) => {
    o = o || {};
    if ('meteor' in o) boss.cdMeteor = o.meteor;
    if ('charge' in o) boss.cdCharge = o.charge;
    if ('smash' in o) boss.cdSmash = o.smash;
    if ('a' in o) boss.cdA = o.a;
    if ('b' in o) boss.cdB = o.b;
    if ('atk' in o) boss.atkCd = o.atk;
    if ('gap' in o) boss.skillGap = o.gap;
  },
  setBossPos: (x, z) => { boss.x = x; boss.z = z; },
  setPvpHp: (v) => { pvp.hp = Math.max(1, Math.min(100, Number(v) || 1)); statsUpdate(); },
  setShake: (v) => { pvp.shake = Math.max(0, Math.min(1, Number(v) || 0)); },
  resetBossCooldowns,
  get starTools() { return { sword: starSwordCrafted, pick: starPickCrafted, axe: starAxeCrafted, swordCrafted, pickUpgraded, fireSword: fireSwordCrafted, firePick: firePickCrafted, fireAxe: fireAxeCrafted }; },
  forgeDo,
  get spearInfo() { return { crafted: spearCrafted, speed: player.speed || 0, moving: !!player.moving, damage: spearDamage() }; },
  openForgePanel,
  closeForgePanel,
  get forgeOpen() { return !!(forgePanel && !forgePanel.hidden); },
  get zombieMaxHp() { return ZOMBIE_MAX_HP; },
  get storyChapters() { return STORY_CHAPTERS.map((c, i) => ({ i, id: c.id, title: c.title, done: i < story.ch })); },
  get storyOpen() { return storyPanelOpen; },
  get storyEndOpen() { return storyEndOpen; },
  openStoryPanel,
  closeStoryPanel,
  storyCoreList: () => storyCoreList().map((c) => ({ ...c })),
  lightBeacon,
  achieve,
  get beacon() { return { ...BEACON }; },
  get tutorial() {
    const st = TUT_STEPS[tutorial.step];
    return {
      active: tutorial.active, step: tutorial.step, stepId: st ? st.id : null,
      guide: { ...tutorial.guide }, jumps: tutorial.jumps, lookAcc: tutorial.lookAcc,
      flowerIdx: tutorial.flowerIdx, treeIdx: tutorial.treeIdx, driftBoosted: tutorial.driftBoosted,
      text: tutText ? tutText.textContent : '', hudHidden: tutHud ? tutHud.hidden : true,
    };
  },
  get tutSlot() { return TUT_SLOT; },
  startTutorial,
  exitTutorial,
  completeTutorial,
  tutorialSkip,
  refreshTarget: () => { targetedBlock = state.mode === 'first' && !sleepAnim && !journalOpen ? rayTargetBlock() : null; promptKeepUntil = 0; updatePrompt(); },
  refreshLabels: () => updateWorldLabels(),
  sitOnStool,
  standUpFromStool,
  openComputerPage,
  closeComputerPage,
  enterComputerMc,
  enterPhoneMc,
  exitComputerMc,
  openPhonePage,
  closePhonePage,
  openPcApp,
  openPhoneApp,
  renderPcHome,
  renderPhoneHome,
  get phoneOpen() { return phoneOpen; },
  get phoneApp() { return phoneAppState.app; },
  get pcApp() { return pcAppState.app; },
  get chatStore() { return JSON.parse(JSON.stringify(chatStore)); },
  get imUnread() { return { ...imUnread }; },
  get imNames() { return { ...imNames }; },
  simulateIm: (msg) => imHandleIncoming(msg),
  setPcDraft: (platform, v) => { deviceState(platform).draft = String(v); },
  sendIm: (platform, peerId, text) => { const st = deviceState(platform); st.peer = peerId; st.draft = text; imSendFrom(platform); },
  get sitting() { return sitting; },
  get pcMc() { return pcMc; },
  get pcPageOpen() { return pcPageOpen; },
  get stoolPos() { return { x: STOOL_POS.x, z: STOOL_POS.z, yaw: SIT_YAW, pitch: SIT_PITCH, standX: STOOL_STAND.x, standZ: STOOL_STAND.z }; },
  get computerPos() { return { x: COMPUTER_POS.x, z: COMPUTER_POS.z }; },
  chopTree,
  get archSeed() { return ARCH.seed; },
  get archMeshCount() { return archMesh ? archMesh.count : 0; },
  get archInfo() {
    return {
      seed: ARCH.seed, reach: ARCH.reach,
      islands: ARCH.islands.map((q) => ({ x: q.cx, z: q.cz, r: q.r, h: q.h })),
      bridges: ARCH.bridges.map((q) => ({ ax: q.ax, az: q.az, bx: q.bx, bz: q.bz, ay: q.ay, by: q.by, len: q.len, w: q.w, kind: q.kind })),
    };
  },
  setArchSeed: (seed) => { const ch = setArchSeed(seed); if (ch) { try { rebuildArchMesh(); } catch (err) { /* ignore */ } } return ch; },
  get trees() { return TREES.map((tr) => ({ x: tr.x, z: tr.z, s: tr.s, alive: tr.alive, respawnIn: tr.respawnAt ? Math.round(tr.respawnAt - performance.now()) : 0 })); },
  get treeMeshCount() { return treeMesh ? treeMesh.count : 0; },
  treeInFront,
  toggleDoor,
  toggleLamp,
  toggleFire,
  doSleep,
  pickFlower,
  openJournal,
  closeJournal,
  resetAllProgress,
  applyProgress,
  saveProgress,
  get journalOpen() { return journalOpen; },
  get menuPano() { return menuPano; },
  get pauseOpen() { return pauseOpen; },
  get fullscreen() { return immersive; },
  enterFullscreen,
  exitFullscreen,
  toggleFullscreen,
  openPauseMenu,
  closePauseMenu,
  pauseSaveAndQuit,
  get menuScreen() { const el = ['bmHome', 'bmPlay', 'bmProfile'].map((id) => document.getElementById(id)).find((n) => n && !n.hidden); return el ? el.id : null; },
  bmShowScreen,
  get progress() { return JSON.parse(JSON.stringify(progress)); },
  get doors() { return { open: doorState.open, target: doorState.target }; },
  get lampOn() { return lampOn; },
  get fireOn() { return fireOn; },
  get flowerCount() { return flowerCount; },
  get prompt() { return promptTarget ? promptTarget.label() : null; },
  // 调试用：手动推进并渲染（页面隐藏时 rAF 会暂停，用于像素探针与交互测试）
  step(dt) {
    advance(Math.max(0, Math.min(0.1, dt || 0)));
    if (resizePending) { resize(); resizePending = false; }
    render(elapsed);
    if (!canvas.classList.contains('ready')) canvas.classList.add('ready');
  },
  renderNow: () => render(elapsed),
  setTimeNow: (i) => { setTime(i); stepPalette(1); },
  getGL: () => gl,
  getCanvas: () => canvas,
  // 联机调试
  get netStatus() { return net.status; },
  get netRoom() { return net.room; },
  get netPeers() { return net.peers.size; },
  get netConns() { return net.conns.map((c) => ({ kind: c.kind, alive: c.alive })); },
  netAddPeer,
  netHandleMessage,

  get blocksCount() { return blocks.length; },
  get aliveBlocks() { return blocks.filter((b) => b.alive).length; },
  get targeted() { return targetedBlock ? { mat: targetedBlock.mat, hp: targetedBlock.hp } : null; },
  get inv() { return { ...inv }; },
  get pvpState() { return { hp: pvp.hp, active: pvpActive }; },
  get curTool() { return curTool; },
  get handDbg() { return handDbg; },
  get toolMeshKeys() { return Object.keys(toolMeshes); },
  setTool,
  mineSwing,
  attackSwing,
  setPvpCooldown: (v) => { pvp.cooldown = Math.max(0, Number(v) || 0); },
  get pvpCooldown() { return pvp.cooldown; },
  breakBlock: (i) => breakBlock(blocks[i]),
  get quarryBlocks() { return blocks.filter((b) => b.quarry).map((b) => ({ x: b.x, y: b.y, z: b.z, mat: b.mat, alive: b.alive, respawnAt: b.respawnAt })); },
  get placedBlocks() { return blocks.filter((b) => b.dynamic && !b.mc).map((b) => ({ x: b.x, y: b.y, z: b.z, mat: b.mat, alive: b.alive, respawnAt: b.respawnAt })); },
  pvpTakeHit,
  attackHit,
  attackSwing,
  get atkCd() { return atkCd; },
  get satiety() { return satiety; },
  get hungerCallN() { return hungerCallN; },
  get healCallN() { return healCallN; },
  get settings() { return { ...settings }; },
  applySettings,
  get fpsValue() { return fpsValue; },
  get displayHzInfo() { return { hz: displayHz, ready: displayHzReady }; },
  get qualityInfo() { return qualityPreset(); },
  get torchLights() { return Array.from(torchLightFlat.slice(0, lastTorchN * 3)); },
  get settingsOpen() { return !!(settingsPanel && !settingsPanel.hidden); },
  get fpsChip() { return fpsChipEl ? { hidden: fpsChipEl.hidden, text: fpsChipEl.textContent } : null; },
  startDisplayHzProbe,
  setDevMode,
  beginDevSave,
  closeDevMode,
  dropDevSave,
  get devSlot() { return DEV_SLOT; },
  get devSaveKey() { return DEV_SAVE_KEY; },
  get devReturn() { return devReturn ? { slot: devReturn.slot, world: devReturn.world } : null; },
  setCreative,
  get devMode() { return devMode; },
  get creative() { return creative; },
  openCreativePanel,
  setSatiety: (v) => { satiety = Math.max(0, Math.min(100, v)); statsUpdate(); },
  satietyTick,
  statsUpdate,
  setAtkCd: (v) => { atkCd = v; atkCdUpdate(); },
  setLandscape,
  get landscape() { return { on: landscapeOn, rotated: landscapeRotated() }; },
  craftDo,
  tryPlace,
  openMenu,
  closeMenu,
  saveToSlot,
  loadSlot,
  deleteSlot,
  setProfileName,
  resetProfile: () => {
    profile = { name: '', id: profile.id || genPlayerId(), bound: false };
    myStore.set('profile', profile);
    renderProfileUI();
    renderSlots();
  },
  get profile() { return { ...profile }; },
  get activeSlot() { return activeSlot; },
  setActiveSlot: (i) => { activeSlot = i; },
  collectSave,
  applySave,
  setBuildMat: (m) => { buildMat = m; setTool('build'); },
  giveItem: (k, n) => { invAdd(k, n); },
  invAdd,
  invTake,
  invCount,
  get bag() { return { hot: hotSlots.map((s) => (s ? { ...s } : null)), bag: bagSlots.map((s) => (s ? { ...s } : null)) }; },
  openBag,
  closeBag,
  bagCraftDo,
  get bagCraftList() { return BAG_RECIPES.map((r) => ({ id: r.id, cost: r.cost, gives: r.gives })); },
  get chestOpen() { return !chestPanel.hidden; },
  get chestBlocks() { return blocks.filter((b) => b.alive && b.mat === 'chest').map((b) => ({ x: Math.round(b.x * 100) / 100, y: Math.round(b.y * 100) / 100, z: Math.round(b.z * 100) / 100, inf: !!b.infChest })); },
  rayTargetNow: () => rayTargetBlock(),
  chestRender,
  chestTake,
  chestPutFrom,
  openChestBlockDebug: () => openChest(blocks.find((q) => q.alive && q.mat === 'chest')),
  selectGame,
  startNewGameInSlot,
  get slotKeys() { return WORLD_SAVES; },
  setCtrlMode,
  setWorld,
  get world() { return state.world; },
  get zombieCount() { return zombies.length; },
  spawnZombie,
  clearZombies,
  zombieTick,
  zombieInSafeHouse,
  torchLitAt: (x, z) => torchLitAt(x, z),
  get zombies() { return zombies.map((q) => ({ x: q.x, z: q.z, hp: q.hp })); },
  get inHouse() { return inHouse(); },
  get orbitDbg() { return orbitDbg; },
  get mcInfo() { return { built: MC.built, half: MC.half, count: mcByKey.size, mesh: mcMesh ? mcMesh.count : 0, buildMs: mcBuildMs }; },
  mcAt: (x, y, z) => {
    const ix = Math.round(x / BLOCK), iz = Math.round(z / BLOCK);
    const iy = Math.round((y - MC.baseY) / BLOCK - 0.5);
    const b = mcBlockAt(ix, iy, iz);
    return b ? { mat: b.mat, alive: b.alive, hp: b.hp } : null;
  },
  mcBiomeAt,
  mcHeightAt,
  get ctrlMode() { return ctrlMode; },
  mcTap,
  get bagOpen() { return !bagPanel.hidden; },
  netPeerInfo: () => [...net.peers.values()].map((q) => ({ id: q.id, name: q.name, x: q.x, z: q.z, sc: !!q.sc, tool: q.tool, atk: !!q.atkPrev, emote: q.emote ? q.emote.e : null })),
  netSendEmote: (k) => netSendEmote(k),
  netWorldSnapshot: () => netWorldSnapshot(),
  netSendWorld: () => netSendWorld(),
  createRoom: () => netJoin(randomRoomCode()),
  joinRoom: (code) => netJoin(code),
  leaveRoom: () => netLeave(),
  openNetPanel,
};
