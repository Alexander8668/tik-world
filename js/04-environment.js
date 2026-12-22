// ===== 04-environment.js — небо, погода, облака, фон =====

const stars = (() => {
const arr = [];
for (let i = 0; i < 180; i++) {
arr.push({
x: -1000 + Math.random() * (WORLD.w + 2000),
y: -300 - Math.random() * 2400,
size: 0.4 + Math.random() * 1.5,
twinkle: Math.random() * Math.PI * 2,
});
}
return arr;
})();

// ── Полоса облаков — жёстко ограничена константами ─────────────────────
// Облака живут по высоте над землёй: между GROUND_Y − CLOUD_CEIL_AG_TOP
// (выше) и GROUND_Y − CLOUD_CEIL_AG_BOT (ниже). Не зависит от престижа
// и не сбрасывается при перезагрузке.
// Калибровка (потолок ≈ уровень макушки на 2-м престиже):
//   выше   → увеличь CLOUD_CEIL_AG_TOP / CLOUD_CEIL_AG_BOT;
//   ниже   → уменьши их.
// Полоса облаков крепится к GROUND_Y (высота над землёй), а не к мировому Y.
// Так ресайз окна и F5 не двигают облака относительно земли, и одновременно
// потолок «не выше P2» работает одинаково при любом размере окна.
// Калибровка: на P2 план башни 21..23 этажа → planTopY = GROUND_Y − 882..966,
// cherry.y = planTopY − 34. Облака должны висеть у cherry.y − 40 / − 480,
// что даёт высоту над землёй ≈ 998 / 1438. Math.max в canvas-Y (меньше=выше)
// клампит потолок полосы: base = cherry.y − 40/−480, ceil = GROUND_Y − 998/1438.
const CLOUD_CEIL_AG_TOP = 998;    // высота верх потолка над землёй (≈ P2)
const CLOUD_CEIL_AG_BOT = 1438;   // высота низ потолка над землёй
function _cloudY() {
  return (typeof cherry.y === 'number' && isFinite(cherry.y))
    ? cherry.y
    : (GROUND_Y - CLOUD_CEIL_AG_TOP);
}
function _cloudBandTop() {
  const cy = _cloudY();
  const ceil = GROUND_Y - CLOUD_CEIL_AG_TOP;
  return Math.max(cy - 40, ceil);
}
function _cloudBandBottom() {
  const cy = _cloudY();
  const ceil = GROUND_Y - CLOUD_CEIL_AG_BOT;
  return Math.max(cy - 480, ceil);
}

const clouds = [];
class Cloud {
  constructor(x, y, size, speed) {
    this.x = x;
    this.y = _cloudBandBottom() + Math.random() * (_cloudBandTop() - _cloudBandBottom());
    this.size = size;
    this.speed = speed;
  }
  update() {
    this.x += this.speed;
    if (this.x > WORLD.w + this.size * 2.5) {
      this.x = -this.size * 2.5;
      this.y = _cloudBandBottom() + Math.random() * (_cloudBandTop() - _cloudBandBottom());
      this.size = 50 + Math.random() * 90;
    }
  }
  draw() {
    const s = this.size;
    const t = dayCycle.t;
    const dayAmt = (1 - Math.cos(t * Math.PI * 2)) / 2;
    const warmAmt = Math.max(0, 1 - Math.abs(t - 0.25) * 8)
                  + Math.max(0, 1 - Math.abs(t - 0.75) * 8);
    const shadowR = Math.round(180 + warmAmt * 50);
    const shadowG = Math.round(190 - warmAmt * 30);
    const shadowB = Math.round(215 + dayAmt * 15);
    const bodyR = Math.round(220 + dayAmt * 30);
    const bodyG = Math.round(230 - warmAmt * 25);
    const bodyB = Math.round(245 - dayAmt * 20);
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = `rgb(${shadowR},${shadowG},${shadowB})`;
    ctx.beginPath();
    ctx.arc(this.x, this.y + 3, s * 0.45, 0, Math.PI * 2);
    ctx.arc(this.x + s * 0.4, this.y + 4, s * 0.55, 0, Math.PI * 2);
    ctx.arc(this.x + s * 0.9, this.y + 3, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgb(${bodyR},${bodyG},${bodyB})`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, s * 0.5, 0, Math.PI * 2);
    ctx.arc(this.x + s * 0.45, this.y - s * 0.15, s * 0.62, 0, Math.PI * 2);
    ctx.arc(this.x + s * 0.9, this.y, s * 0.48, 0, Math.PI * 2);
    ctx.arc(this.x + s * 0.45, this.y + s * 0.18, s * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}


const bgScene = {
  state: 'waiting',
  timer: 900,
  buildProgress: 0,
  bossAlpha: 0,
  bossRot: 0,
  flash: 0,
  debris: [],
  seen: false,
};
function initBgScene() {
  bgScene._tower = null;
}


function resetBgScene() {
  bgScene.state = 'waiting';
  bgScene.timer = BG_PAUSE_MIN + Math.floor(Math.random() * BG_PAUSE_RANGE);
  bgScene.buildProgress = 0;
  bgScene.bossAlpha = 0;
  bgScene.bossRot = 0;
  bgScene.debris = [];
  bgScene.flash = 0;
  bgScene._tower = null;
}


function updateBgScene() {
  bgScene.timer--;
  const t = bgScene.timer;

  if (bgScene.state === 'waiting') {
    if (t <= 0) {
      bgScene.state = 'building';
      bgScene.timer = BG_BUILD_DURATION;
      bgScene.buildProgress = 0;
      bgScene._tower = null;
    }
  } else if (bgScene.state === 'building') {
    bgScene.buildProgress = Math.min(1, 1 - t / BG_BUILD_DURATION);
    if (t <= 0) { bgScene.state = 'complete'; bgScene.timer = 180; }
  } else if (bgScene.state === 'complete') {
    if (t <= 0) { bgScene.state = 'boss_in'; bgScene.timer = 150; }
  } else if (bgScene.state === 'boss_in') {
    bgScene.bossAlpha = Math.min(1, 1 - t / 150);
    bgScene.bossRot += 0.03;
    if (t <= 0) { bgScene.state = 'attacking'; bgScene.timer = 200; }
  } else if (bgScene.state === 'attacking') {
    bgScene.bossRot += 0.05;
    bgScene.flash = Math.min(1, bgScene.flash + 0.06);
    if (Math.random() < 0.35 && bgScene.buildProgress > 0.15) {
      bgScene.debris.push({
        x: 0, y: 0,
        vx: (Math.random() - 0.5) * 2.5,
        vy: -1 - Math.random() * 2,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.35,
        life: 140, maxLife: 140,
      });
      bgScene.buildProgress = Math.max(0, bgScene.buildProgress - 0.06);
    }
    if (t <= 0) {
      bgScene.state = 'debris';
      bgScene.timer = 260;
      bgScene.buildProgress = 0;
    }
  } else if (bgScene.state === 'debris') {
    bgScene.flash = Math.max(0, bgScene.flash - 0.02);
    bgScene.bossAlpha = Math.max(0, bgScene.bossAlpha - 0.008);
    // In-place compaction: убирает filter() + колбэк + аллокацию нового
    // массива каждый кадр в состоянии 'debris'. Порядок элементов не важен.
    let _dw = 0;
    const _dlen = bgScene.debris.length;
    for (let _di = 0; _di < _dlen; _di++) {
      const d = bgScene.debris[_di];
      d.vy += 0.1;
      d.x += d.vx; d.y += d.vy;
      d.rot += d.vr;
      d.life--;
      if (d.life > 0) bgScene.debris[_dw++] = d;
    }
    bgScene.debris.length = _dw;
    if (t <= 0) resetBgScene();
  }
}


function ensureBgTower() {
  if (bgScene._tower) return;
  const floors = 9;
  const taper = 0.32;
  const towerW = 12;
  const towerMaxH = 60;
  const floorH = towerMaxH / floors;
  const leftPts = [], rightPts = [];
  for (let f = 0; f <= floors; f++) {
    const baseHalfW = towerW / 2 * (1 - taper * f / floors);
    if (f === 0) {
      leftPts.push({ x: -baseHalfW, y: 0 });
      rightPts.push({ x: +baseHalfW, y: 0 });
    } else {
      const jl = (Math.random() - 0.5) * 3.4;
      const jr = (Math.random() - 0.5) * 3.4;
      const yj = (Math.random() - 0.5) * 2.0;
      leftPts.push({ x: -baseHalfW + jl, y: -f * floorH + yj });
      rightPts.push({ x: +baseHalfW + jr, y: -f * floorH + yj });
    }
  }

  const pieces = [];
  for (let f = 0; f < floors; f++) {
    pieces.push({ kind:'colL', f, vert: true,
      x1: leftPts[f].x,   y1: leftPts[f].y,
      x2: leftPts[f+1].x, y2: leftPts[f+1].y,
      startX: leftPts[0].x, startY: 0 });
    pieces.push({ kind:'colR', f, vert: true,
      x1: rightPts[f].x,   y1: rightPts[f].y,
      x2: rightPts[f+1].x, y2: rightPts[f+1].y,
      startX: rightPts[0].x, startY: 0 });
    if (Math.random() < 0.55) {
      const flip = Math.random() < 0.5;
      const A = flip ? leftPts[f]   : rightPts[f];
      const B = flip ? rightPts[f+1]: leftPts[f+1];
      pieces.push({ kind:'brace', f, vert: false,
        x1: A.x, y1: A.y, x2: B.x, y2: B.y,
        startX: (leftPts[0].x + rightPts[0].x) / 2, startY: 0 });
    }
    pieces.push({ kind:'floor', f, vert: false,
      x1: leftPts[f+1].x,   y1: leftPts[f+1].y,
      x2: rightPts[f+1].x,  y2: rightPts[f+1].y,
      startX: leftPts[0].x, startY: leftPts[f+1].y });
    if (f >= 2 && f <= floors - 3 && Math.random() < 0.35) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const anchor = side < 0 ? leftPts[f+1] : rightPts[f+1];
      pieces.push({ kind:'balcony', f, vert: false,
        x1: anchor.x,                  y1: anchor.y,
        x2: anchor.x + side * 6,       y2: anchor.y,
        startX: anchor.x, startY: 0, side });
    }
  }

  bgScene._tower = { leftPts, rightPts, floors, floorH, towerMaxH, towerW, pieces };
}


function drawBgPiece(px, groundY, p) {
  const x1 = px + p.x1, y1 = groundY + p.y1;
  const x2 = px + p.x2, y2 = groundY + p.y2;
  if (p.kind === 'colL' || p.kind === 'colR') {
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(95,115,85,0.95)';
  } else if (p.kind === 'floor') {
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(95,115,85,0.95)';
  } else if (p.kind === 'brace') {
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(112,132,98,0.92)';
  } else if (p.kind === 'balcony') {
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(122,142,108,0.95)';
  }
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  if (p.kind === 'balcony') {
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2, y2 - 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2 - 3);
    ctx.lineTo(x1, y2 - 3);
    ctx.stroke();
  }
}


function drawBgScene() {
  // Пока waiting && timer > 3600 — вишни нет, сцена пуста, но честно
  // пробегаем 40+ stroke. Между событиями 36–108 с простоя.
  if (bgScene.state === 'waiting' && bgScene.timer > 3600) return;
  const TOWER_X = 1230;
  const layerSeed = 5.9;
  const layerAmp = 42;
  const layerYOffset = -70;

  const waveN = Math.sin(TOWER_X * 0.007 + layerSeed) * layerAmp
              + Math.sin(TOWER_X * 0.017 + layerSeed * 2) * layerAmp * 0.4
              + Math.sin(TOWER_X * 0.003 + layerSeed * 3) * layerAmp * 0.7;
  const groundY = GROUND_Y + layerYOffset - waveN;

  const px = TOWER_X;

  ensureBgTower();
  const { leftPts, rightPts, floors, towerMaxH, towerW } = bgScene._tower;

  ctx.save();
  ctx.globalAlpha = 0.72;

  ctx.fillStyle = 'rgba(20,30,20,0.14)';
  ctx.beginPath();
  ctx.ellipse(px, groundY + 1.5, towerW * 1.1, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  const bp = bgScene.buildProgress;

  const pieces = bgScene._tower.pieces;
  const totalPieces = pieces.length;
  const piecesDone = Math.min(totalPieces, Math.floor(bp * totalPieces + 0.0001));

  for (let i = 0; i < piecesDone; i++) {
    drawBgPiece(px, groundY, pieces[i]);
  }

  if (bgScene.state === 'building' && piecesDone < totalPieces) {
    const p = pieces[piecesDone];
    const localT = Math.max(0, Math.min(1, bp * totalPieces - piecesDone));

    const ax = px + p.startX, ay = groundY + p.startY;
    const midX = px + (p.x1 + p.x2) / 2;
    const midY = groundY + (p.y1 + p.y2) / 2;
    const cx = ax + (midX - ax) * localT
             + Math.sin(NOW / 240 + piecesDone) * 0.8;
    const cy = ay + (midY - ay) * localT;

    const dirX = midX - ax, dirY = midY - ay;
    const dl = Math.hypot(dirX, dirY) || 1;
    const tilt = Math.sin(NOW / 190 + piecesDone) * 0.14;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.atan2(dirY, dirX) + Math.PI / 2 + tilt);
    ctx.strokeStyle = 'rgba(95,115,85,0.95)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(0,  3);
    ctx.stroke();

    if (localT > 0.88) {
      const fa = (localT - 0.88) / 0.12;
      const fg = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 8);
      fg.addColorStop(0, `rgba(210,240,170,${0.8 * fa})`);
      fg.addColorStop(1, 'rgba(210,240,170,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  const cherryVisible =
    bgScene.state === 'building' ||
    bgScene.state === 'complete' ||
    bgScene.state === 'boss_in' ||
    bgScene.state === 'attacking' ||
    (bgScene.state === 'waiting' && bgScene.timer <= 3600);

  if (cherryVisible) {
    const topL = leftPts[floors], topR = rightPts[floors];
    const cxTop = px + (topL.x + topR.x) / 2;
    const cyTop = groundY + topL.y - 4;

    const bob = Math.sin(NOW / 700) * 1;
    const cyBob = cyTop + bob;

    ctx.beginPath();
    ctx.arc(cxTop, cyBob, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = '#3a0a0a'; ctx.fill();

    ctx.beginPath();
    ctx.arc(cxTop, cyBob, 1.9, 0, Math.PI * 2);
    ctx.fillStyle = '#e02a2a'; ctx.fill();

    ctx.beginPath();
    ctx.arc(cxTop - 0.5, cyBob - 0.5, 0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();

    ctx.strokeStyle = '#3a6a20'; ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cxTop, cyBob - 1.9);
    ctx.quadraticCurveTo(cxTop + 1.2, cyBob - 3.5, cxTop + 2.2, cyBob - 5);
    ctx.stroke();
  }

  const topL = leftPts[floors], topR = rightPts[floors];
  const topCX = px + (topL.x + topR.x) / 2;
  const topCY = groundY + topL.y;

  if (bgScene.bossAlpha > 0.01) {
    const bx = topCX + 3;
    const by = topCY - 22 - Math.sin(NOW / 700) * 3;
    const r = 9;

    ctx.globalAlpha = 0.72 * bgScene.bossAlpha;

    const g = ctx.createRadialGradient(bx, by, r * 0.5, bx, by, r * 2.2);
    g.addColorStop(0, 'rgba(255,90,40,0.55)');
    g.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(bx, by, r * 2.2, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(bgScene.bossRot);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const x2 = Math.cos(a) * r;
      const y2 = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
    }
    ctx.closePath();
    ctx.fillStyle = '#4a1808'; ctx.fill();
    ctx.strokeStyle = '#ffb030'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd060'; ctx.fill();
    ctx.restore();

    if (bgScene.state === 'attacking' && bp > 0.05) {
      const lx = topCX - 4;
      const ly = topCY + 4;
      const lg = ctx.createLinearGradient(bx, by, lx, ly);
      lg.addColorStop(0, 'rgba(255,220,120,0.9)');
      lg.addColorStop(1, 'rgba(255,80,20,0.4)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(lx, ly); ctx.stroke();
      ctx.beginPath();
      ctx.arc(lx, ly, 3.5 + Math.sin(NOW / 80) * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,200,80,0.65)'; ctx.fill();
    }

    ctx.globalAlpha = 0.72;
  }

  for (const d of bgScene.debris) {
    const a = d.life / d.maxLife;
    ctx.save();
    ctx.translate(px + d.x, groundY + d.y);
    ctx.rotate(d.rot);
    ctx.fillStyle = `rgba(140,100,65,${a * 0.85})`;
    ctx.fillRect(-3, -1, 6, 2);
    ctx.restore();
  }

  if (bgScene.flash > 0.01) {
    const flashY = groundY + topL.y * 0.5;
    const fg = ctx.createRadialGradient(px, flashY, 2, px, flashY, 40);
    fg.addColorStop(0, `rgba(255,230,160,${bgScene.flash * 0.45})`);
    fg.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(px, flashY, 40, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}


const motes = [];
function initMotes() {
  // На мобилке — 35 вместо 90. Мошки батчатся в 6 path'ов (см. патч
  // motes_batched), но каждая точка — это arc в path, а 90 × 60 fps
  // для фоновой пыли на телефоне излишне.
  const _moteCount = (typeof _isMobileCoarse !== 'undefined' && _isMobileCoarse)
    ? 20 : 90;
  motes.length = 0;
  for (let i = 0; i < _moteCount; i++) {
    motes.push({
      x: (Math.random() - 0.5) * 4000,
      y: -180 + Math.random() * (GROUND_Y + 220),
      vy: -0.04 - Math.random() * 0.16,
      size: 0.6 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.004 + Math.random() * 0.015,
      hue: 35 + Math.random() * 50,
      alpha: 0.18 + Math.random() * 0.32,
    });
  }
}

function updateMotes() {
  const t = NOW / 1000;
  // Индексированный for: итератор for..of заметен на горячих циклах.
  const _len = motes.length;
  for (let i = 0; i < _len; i++) {
    const m = motes[i];
    m.x += Math.sin(t * 0.6 + m.phase) * 0.2;
    m.y += m.vy;
    m.phase += m.phaseSpeed;
    if (m.y < -180) { m.y = GROUND_Y + 80; m.x = (Math.random() - 0.5) * 4000; }
  }
}

// Батчинг мошек: 6 path вместо ~90 fill. 2 hue × 3 alpha — квантование
// на еле заметных точках невидимо. Массивы переиспользуются.
const _moteBuckets = Array.from({ length: 6 }, () => []);

function drawMotes() {
  const vb = VB;
  for (let i = 0; i < 6; i++) _moteBuckets[i].length = 0;
  // Индексированный for: motes могут быть сотни, for..of создаёт итератор.
  const _len = motes.length;
  for (let i = 0; i < _len; i++) {
    const m = motes[i];
    if (m.x < vb.x0 - 30 || m.x > vb.x1 + 30) continue;
    if (m.y < vb.y0 || m.y > vb.y1) continue;
    const tw = 0.55 + Math.sin(m.phase) * 0.45;
    const a = m.alpha * tw;
    if (a < 0.03) continue;
    const hb = m.hue < 60 ? 0 : 1;
    const ab = a < 0.15 ? 0 : (a < 0.30 ? 1 : 2);
    _moteBuckets[hb * 3 + ab].push(m);
  }
  const HUE = [50, 80];
  const ALPHA = [0.10, 0.22, 0.35];
  for (let i = 0; i < 6; i++) {
    const arr = _moteBuckets[i];
    const n = arr.length;
    if (n === 0) continue;
    const hue = HUE[(i / 3) | 0];
    const alpha = ALPHA[i % 3];
    ctx.beginPath();
    for (let k = 0; k < n; k++) {
      const m = arr[k];
      ctx.moveTo(m.x + m.size, m.y);
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
    }
    ctx.fillStyle = `hsla(${hue}, 85%, 72%, ${alpha})`;
    ctx.fill();
  }
}


const fireflies = [];
const FIREFLY_COUNT = 90;
const FIREFLY_MARGIN = 120;
const FIREFLY_Y_TOP = 420;   // высота верхней границы над землёй
const FIREFLY_Y_BOT = 30;    // высота нижней границы над землёй
function initFireflies() {
  // На мобилке — 12 вместо 90. Fireflies не влияет на геймплей, только
  // атмосфера; каждая точка — drawImage со спрайтом 18×18 с alpha.
  // 35 × 60 fps = 2100 alpha-blended drawImage/сек на слабом мобильном
  // GPU — заметно. 12 достаточно для «ночью что-то летает».
  const _ffCount = (typeof _isMobileCoarse !== 'undefined' && _isMobileCoarse)
    ? 12 : FIREFLY_COUNT;
  fireflies.length = 0;
  for (let i = 0; i < _ffCount; i++) {
    fireflies.push({
      x: -FIREFLY_MARGIN + Math.random() * (WORLD.w + FIREFLY_MARGIN * 2),
      y: GROUND_Y - FIREFLY_Y_BOT - Math.random() * (FIREFLY_Y_TOP - FIREFLY_Y_BOT),
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.02 + Math.random() * 0.03,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.18,
      size: 1.4 + Math.random() * 1.4,
      hue: 52 + Math.random() * 22,
      wanderPhase: Math.random() * Math.PI * 2,
    });
  }
}

function updateFireflies() {
  const xMin = -FIREFLY_MARGIN;
  const xMax = WORLD.w + FIREFLY_MARGIN;
  const _len = fireflies.length;
  for (let i = 0; i < _len; i++) {
    const f = fireflies[i];
    f.phase += f.phaseSpeed;
    f.wanderPhase += 0.012;
    f.x += f.vx + Math.sin(f.wanderPhase) * 0.12;
    f.y += f.vy + Math.cos(f.wanderPhase * 1.3) * 0.09;
    if (f.x < xMin) f.x = xMax;
    if (f.x > xMax) f.x = xMin;
    if (f.y < GROUND_Y - FIREFLY_Y_TOP) f.y = GROUND_Y - FIREFLY_Y_BOT;
    if (f.y > GROUND_Y - FIREFLY_Y_BOT)  f.y = GROUND_Y - FIREFLY_Y_TOP;
  }
}

// Пререндер свечения по hue-бакетам (5°): 1 gradient на бакет при
// старте, дальше только drawImage. Раньше createRadialGradient 90 раз/кадр.
const _fireflyGlowCache = new Map();
function _getFireflyGlow(hue) {
  const h = Math.round(hue / 5) * 5;
  let c = _fireflyGlowCache.get(h);
  if (c) return c;
  const R = 32;
  c = document.createElement('canvas');
  c.width = c.height = R * 2;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(R, R, 0, R, R, R);
  grad.addColorStop(0,   `hsla(${h}, 100%, 72%, 0.9)`);
  grad.addColorStop(0.4, `hsla(${h}, 100%, 60%, 0.28)`);
  grad.addColorStop(1,   `hsla(${h}, 100%, 60%, 0)`);
  g.fillStyle = grad;
  g.beginPath(); g.arc(R, R, R, 0, Math.PI * 2); g.fill();
  g.fillStyle = `hsla(${h}, 100%, 92%, 1)`;
  g.beginPath(); g.arc(R, R, R * 0.08, 0, Math.PI * 2); g.fill();
  _fireflyGlowCache.set(h, c);
  return c;
}

function drawFireflies() {
  const dayAmt = (1 - Math.cos(dayCycle.t * Math.PI * 2)) / 2;
  const brightness = Math.max(0, 1 - dayAmt * 1.6);
  if (brightness < 0.05) return;
  const vb = VB;
  ctx.save();
  const _x0 = vb.x0 - 30, _x1 = vb.x1 + 30;
  const _len = fireflies.length;
  for (let i = 0; i < _len; i++) {
    const f = fireflies[i];
    if (f.x < _x0 || f.x > _x1) continue;
    const pulse = 0.45 + Math.sin(f.phase) * 0.55;
    const a = brightness * pulse;
    if (a < 0.02) continue;
    const glow = _getFireflyGlow(f.hue);
    const gr = f.size * 9;
    ctx.globalAlpha = a;
    ctx.drawImage(glow, f.x - gr, f.y - gr, gr * 2, gr * 2);
  }
  ctx.restore();
}


const birds = [];
function updateBirds() {
  if (Math.random() < 0.0008 && birds.length < 7) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    birds.push({
      x: dir > 0 ? -60 : W + 60,
      y: 80 + Math.random() * 320,
      vx: dir * (0.55 + Math.random() * 0.6),
      flap: Math.random() * Math.PI * 2,
      flapSpeed: 0.16 + Math.random() * 0.1,
      size: 4.5 + Math.random() * 3.5,
    });
  }
  // In-place compaction: O(n) вместо reverse-splice, порядок птиц неважен.
  let _w = 0;
  const _len = birds.length;
  for (let i = 0; i < _len; i++) {
    const b = birds[i];
    b.x += b.vx;
    b.flap += b.flapSpeed;
    if (b.x < -120 || b.x > W + 120) continue;
    birds[_w++] = b;
  }
  birds.length = _w;
}

function drawBirds() {
  const dayAmt = (1 - Math.cos(dayCycle.t * Math.PI * 2)) / 2;
  const a = 0.35 + 0.35 * dayAmt;
  // Стили один раз на весь проход (lineCap/lineWidth/strokeStyle) — раньше
  // это уже так, но с сохранением round-cap, чтобы apply canvas state
  // был один. Не меняем поведение, только комментарий для консистентности.
  ctx.strokeStyle = `rgba(25, 25, 40, ${a})`;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  // VB-скип по world-X корректен (ctx уже screen→world). При zoom-in
  // птицы легко уходят за экран.
  const _vb = VB;
  const _bx0 = _vb.x0 - 30, _bx1 = _vb.x1 + 30, _by0 = _vb.y0 - 30, _by1 = _vb.y1 + 30;
  const _len = birds.length;
  for (let i = 0; i < _len; i++) {
    const b = birds[i];
    if (b.x < _bx0 || b.x > _bx1) continue;
    if (b.y < _by0 || b.y > _by1) continue;
    const flap = Math.sin(b.flap) * b.size * 0.75;
    ctx.beginPath();
    ctx.moveTo(b.x - b.size, b.y + flap);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(b.x + b.size, b.y + flap);
    ctx.stroke();
  }
}


function drawGodRays() {
  if (!settings._gfx || !settings._gfx.godRays) return;
  const t = dayCycle.t;
  const dayAmt = (1 - Math.cos(t * Math.PI * 2)) / 2;
  if (dayAmt < 0.3) return;
  const sunX = BUILD.centerX - Math.cos(t * Math.PI * 2) * 2000;
  const sunY = GROUND_Y - 1200 - Math.sin(t * Math.PI * 2 + Math.PI / 2) * 1800;
  if (sunY > GROUND_Y) return;
  const time = NOW / 4000;
  // Параметры по _gfxLevel: medium 3×800, high 5×1200, ultra 10×2600.
  // Раньше было 10×2600 на всех уровнях — ~1.5M px/кадр, 10–15 мс на
  // слабом GPU.
  const lvl = settings._gfxLevel || 'high';
  // ultra — оригинальные параметры (10 × 2600 × 26): «те самые» длинные
  // лучи от солнца, красиво на большом экране ноутбука.
  // high — 5 × 1200 × 18. medium — 3 × 800 × 14.
  const isUltra = lvl === 'ultra';
  const isHigh  = lvl === 'high';
  const nRays = isUltra ? 10 : (isHigh ? 5 : 3);
  const rayLen = isUltra ? 2600 : (isHigh ? 1200 : 800);
  const baseLw = isUltra ? 26 : (isHigh ? 18 : 14);
  const angleSpread = (isUltra ? 0.14 : (isHigh ? 0.20 : 0.24)) / nRays;
  const _alpha0 = 0.09 * dayAmt;
  const _alpha1 = _alpha0 * 0.35;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < nRays; i++) {
    const a = -Math.PI / 2 + (i - (nRays - 1) / 2) * angleSpread + Math.sin(time + i) * 0.02;
    const cosA = Math.cos(a), sinA = Math.sin(a);
    const x1 = sunX, y1 = sunY;
    const xm = x1 + cosA * rayLen * 0.33;
    const ym = y1 + sinA * rayLen * 0.33;
    const x2 = x1 + cosA * rayLen;
    const y2 = y1 + sinA * rayLen;
    const lw = baseLw + Math.sin(time * 1.4 + i) * 4;
    ctx.lineWidth = lw;
    ctx.strokeStyle = `rgba(255, 230, 160, ${_alpha0})`;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(xm, ym); ctx.stroke();
    ctx.strokeStyle = `rgba(255, 220, 140, ${_alpha1})`;
    ctx.beginPath(); ctx.moveTo(xm, ym); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.restore();
}


const dayCycle = { t: 0.35, speed: 1 / 64800 };
const weather = { state: 'clear', timer: 4000, intensity: 0 };
const raindrops = [];
function updateWeather() {
  weather.timer--;
  if (weather.timer <= 0) {
    if (weather.state === 'clear') {
      weather.state = 'rain';
      weather.timer = 7200 + Math.random() * 9000;
    } else {
      weather.state = 'clear';
      weather.timer = 18000 + Math.random() * 36000;
    }
  }
  const target = weather.state === 'rain' ? 1 : 0;
  weather.intensity += (target - weather.intensity) * 0.008;
  if (weather.intensity < 0.02) weather.intensity = 0;

  const vb = VB;
  const wantDrops = Math.floor(weather.intensity * 95);
  while (raindrops.length < wantDrops) {
    raindrops.push({
      x: vb.x0 + Math.random() * (vb.x1 - vb.x0),
      y: vb.y0 + Math.random() * (GROUND_Y - vb.y0),
      vx: -1.5 - Math.random() * 1.2,
      vy: 11 + Math.random() * 6,
      life: 50 + Math.random() * 40,
    });
  }
  // Compaction O(n) вместо splice в хвосте (было O(k·n) при смене погоды).
  let _w = 0;
  const _len = raindrops.length;
  for (let i = 0; i < _len; i++) {
    const d = raindrops[i];
    d.x += d.vx; d.y += d.vy;
    d.life--;
    if (d.life <= 0 || d.y > GROUND_Y + 5 || d.x < vb.x0 - 50 || d.x > vb.x1 + 50) continue;
    raindrops[_w++] = d;
  }
  raindrops.length = _w;
}

function drawRain() {
  if (weather.intensity < 0.02) return;
  ctx.save();
  ctx.strokeStyle = `rgba(180,200,230,${0.55 * weather.intensity})`;
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';
  // Один path + один stroke на все капли вместо beginPath/stroke на
  // каждую (~95). Визуал тот же, state-change в 10–20× меньше.
  ctx.beginPath();
  const _len = raindrops.length;
  for (let i = 0; i < _len; i++) {
    const d = raindrops[i];
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.vx * 0.5, d.y - d.vy * 0.5);
  }
  ctx.stroke();
  ctx.restore();
}


const shootingStars = [];
function updateShootingStars() {
  const dayAmt = (1 - Math.cos(dayCycle.t * Math.PI * 2)) / 2;
  const nightAmt = Math.max(0, 1 - dayAmt * 2.5);
  if (nightAmt < 0.1) { shootingStars.length = 0; return; }
  const vb = VB;
  if (Math.random() < 0.004 * nightAmt) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    shootingStars.push({
      x: dir > 0 ? vb.x0 - 80 : vb.x1 + 80,
      y: vb.y0 + 20 + Math.random() * 180,
      vx: dir * (7 + Math.random() * 5),
      vy: 2.5 + Math.random() * 2,
      life: 100, maxLife: 100,
      len: 45 + Math.random() * 40,
    });
  }
  let _w = 0;
  const _len = shootingStars.length;
  for (let i = 0; i < _len; i++) {
    const s = shootingStars[i];
    s.x += s.vx; s.y += s.vy;
    s.life--;
    if (s.life <= 0 || s.x < vb.x0 - 300 || s.x > vb.x1 + 300) continue;
    shootingStars[_w++] = s;
  }
  shootingStars.length = _w;
}

function drawShootingStars() {
  if (shootingStars.length === 0) return;
  const dayAmt = (1 - Math.cos(dayCycle.t * Math.PI * 2)) / 2;
  const nightAmt = Math.max(0, 1 - dayAmt * 2.5);
  if (nightAmt < 0.1) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.8;
  // Раньше — createLinearGradient + 2 addColorStop на каждую звезду каждый
  // кадр (короткоживущий объект, чистый мусор для GC). Теперь solid rgba:
  // визуально шлейф чуть плотнее у хвоста, но на длине ~50px это не видно.
  for (let i = 0; i < shootingStars.length; i++) {
    const s = shootingStars[i];
    const a = (s.life / s.maxLife) * nightAmt;
    const d = Math.sqrt(s.vx*s.vx + s.vy*s.vy) || 1;
    const x1 = s.x - s.vx/d * s.len;
    const y1 = s.y - s.vy/d * s.len;
    ctx.strokeStyle = `rgba(255,255,240,${a * 0.7})`;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
  }
  ctx.restore();
}


