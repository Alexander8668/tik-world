// ===== 16-render.js — все draw-функции =====

let _skyGradCache = { key: '', grad: null };

function drawSky() {
  const vb = VB;
  const WORLD_SKY_TOP = -5000;
  const t = dayCycle.t;
  const dayAmt = (1 - Math.cos(t * Math.PI * 2)) / 2;
  const warmAmt = Math.max(0, 1 - Math.abs(t - 0.25) * 8) + Math.max(0, 1 - Math.abs(t - 0.75) * 8);
  const lerp = (a, b, k) => a + (b - a) * k;
  const top = [ lerp(2, 74, dayAmt), lerp(2, 122, dayAmt), lerp(8, 176, dayAmt) ];
  const mid = [
    Math.min(255, lerp(15, 140, dayAmt) + warmAmt * 80),
    Math.min(255, lerp(15, 190, dayAmt) + warmAmt * 40),
    Math.min(255, lerp(50, 230, dayAmt)),
  ];
  const bot = [
    Math.min(255, lerp(35, 232, dayAmt) + warmAmt * 60),
    Math.min(255, lerp(45, 244, dayAmt) + warmAmt * 30),
    Math.min(255, lerp(90, 254, dayAmt)),
  ];
  // Кэш градиента неба по бакетам (t*2000 + GROUND_Y). t меняется
  // ~1.5e-5/кадр → бакет ≈ 0.54 с, соседние кадры визуально идентичны.
  const _skyKey = (Math.round(t * 2000)) + '|' + GROUND_Y + '|' + WORLD_SKY_TOP;
  let grad;
  if (_skyGradCache.key === _skyKey && _skyGradCache.grad) {
    grad = _skyGradCache.grad;
  } else {
    grad = ctx.createLinearGradient(0, WORLD_SKY_TOP, 0, GROUND_Y);
    grad.addColorStop(0,    `rgb(${top[0]|0},${top[1]|0},${top[2]|0})`);
    grad.addColorStop(0.45, `rgb(${(top[0]+mid[0])/2|0},${(top[1]+mid[1])/2|0},${(top[2]+mid[2])/2|0})`);
    grad.addColorStop(0.75, `rgb(${mid[0]|0},${mid[1]|0},${mid[2]|0})`);
    grad.addColorStop(0.95, `rgb(${bot[0]|0},${bot[1]|0},${bot[2]|0})`);
    _skyGradCache.key = _skyKey;
    _skyGradCache.grad = grad;
  }
  ctx.fillStyle = grad;
  const topY = Math.min(vb.y0, WORLD_SKY_TOP);
  const botY = Math.max(vb.y1, GROUND_Y);
  ctx.fillRect(vb.x0 - 200, topY, (vb.x1 - vb.x0) + 400, botY - topY);

  const sunX = BUILD.centerX - Math.cos(t * Math.PI * 2) * 2000;
  const sunY = GROUND_Y - 1200 - Math.sin(t * Math.PI * 2 + Math.PI / 2) * 1800;
  if (sunY < GROUND_Y) {
    const sunR = 42;
    const glowA = 0.18 + 0.35 * dayAmt;
    // Кэш спрайта-свечения: 1 drawImage вместо createRadialGradient+arc
    // 420px радиуса на каждом кадре. Бакет по glowA (5% шаг) — на свечении
    // alpha 0.18-0.53 разница между соседними бакетами невидима.
    const _sbKey = Math.round(glowA * 20);
    let _sunSpr = drawSky._sunSprCache && drawSky._sunSprCache[_sbKey];
    if (!_sunSpr) {
      if (!drawSky._sunSprCache) drawSky._sunSprCache = {};
      const R = sunR * 10;
      const c = document.createElement('canvas');
      c.width = c.height = R * 2;
      const g = c.getContext('2d');
      const _ga = _sbKey / 20;
      const gr = g.createRadialGradient(R, R, sunR, R, R, R);
      gr.addColorStop(0, `rgba(255,240,180,${_ga})`);
      gr.addColorStop(0.5, `rgba(255,200,120,${_ga * 0.3})`);
      gr.addColorStop(1, 'rgba(255,180,80,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, R * 2, R * 2);
      _sunSpr = c;
      drawSky._sunSprCache[_sbKey] = c;
    }
    const _sR = sunR * 10;
    ctx.drawImage(_sunSpr, sunX - _sR, sunY - _sR, _sR * 2, _sR * 2);
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fillStyle = warmAmt > 0.4 ? '#ffa050' : '#fffbe0';
    ctx.fill();
  }
  if (dayAmt < 0.5) {
    const moonA = 1 - dayAmt * 2;
    const moonX = BUILD.centerX + Math.cos(t * Math.PI * 2) * 2200;
    const moonY = GROUND_Y - 1000 - Math.cos(t * Math.PI * 2 + Math.PI / 2) * 1600;
    if (moonY < GROUND_Y - 100) {
      // Кэш спрайта свечения луны: 1 drawImage вместо 440px-градиента/кадр.
      const _mbKey = Math.round(moonA * 20);
      let _moonSpr = drawSky._moonSprCache && drawSky._moonSprCache[_mbKey];
      if (!_moonSpr) {
        if (!drawSky._moonSprCache) drawSky._moonSprCache = {};
        const R = 220;
        const c = document.createElement('canvas');
        c.width = c.height = R * 2;
        const g = c.getContext('2d');
        const _ma = _mbKey / 20;
        const gr = g.createRadialGradient(R, R, 20, R, R, R);
        gr.addColorStop(0, `rgba(220,230,255,${0.22 * _ma})`);
        gr.addColorStop(1, 'rgba(180,200,255,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, R * 2, R * 2);
        _moonSpr = c;
        drawSky._moonSprCache[_mbKey] = c;
      }
      ctx.drawImage(_moonSpr, moonX - 220, moonY - 220, 440, 440);
      ctx.beginPath(); ctx.arc(moonX, moonY, 26, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(240,245,255,${moonA})`;
      ctx.fill();
    }
  }
  const tw = NOW / 1000;
  const starAlpha = Math.max(0, 1 - dayAmt * 2.5);
  if (starAlpha > 0.05) {
    // Батчинг звёзд в 3 alpha-бакета: ≤3 path вместо 180 beginPath+fill.
    // Квантование 0.2/0.5/0.85 на точках 0.5–2px — неотличимо. Массивы
    // переиспользуются между кадрами.
    let _b0 = drawSky._b0, _b1 = drawSky._b1, _b2 = drawSky._b2;
    if (!_b0) { _b0 = drawSky._b0 = []; _b1 = drawSky._b1 = []; _b2 = drawSky._b2 = []; }
    _b0.length = 0; _b1.length = 0; _b2.length = 0;
    const _maxStars = (settings._gfx && settings._gfx.starCount) || 180;
    const _limit = _maxStars < stars.length ? _maxStars : stars.length;
    for (let i = 0; i < _limit; i++) {
      const s = stars[i];
      if (s.x < vb.x0 - 50 || s.x > vb.x1 + 50) continue;
      if (s.y < vb.y0 || s.y > vb.y1) continue;
      const af = (-s.y - 200) * (1 / 1500);
      if (af <= 0) continue;
      const clampAf = af > 1 ? 1 : af;
      const twinkle = 0.5 + Math.sin(tw * 1.5 + s.twinkle) * 0.5;
      const a = (0.3 + twinkle * 0.7) * clampAf * starAlpha;
      if (a < 0.05) continue;
      (a < 0.35 ? _b0 : a < 0.7 ? _b1 : _b2).push(s);
    }
    ctx.fillStyle = '#ffffff';
    const _buckets = [ _b0, _b1, _b2 ];
    const _alphas = [ 0.20, 0.50, 0.85 ];
    for (let _bi = 0; _bi < 3; _bi++) {
      const arr = _buckets[_bi];
      if (arr.length === 0) continue;
      ctx.globalAlpha = _alphas[_bi];
      ctx.beginPath();
      for (let k = 0; k < arr.length; k++) {
        const s = arr[k];
        ctx.moveTo(s.x + s.size, s.y);
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}


// Path2D-кэш на слой: path в мировых координатах, зависит только от
// (startX, endX). Bucket 40px → попадание при медленном drag ~30 кадров.
// Было ~800 Math.sin/кадр (48 000/сек) при 60 fps, стало 1 при смене
// бакета. Параллакс — через transform (tx = camera.x * speed), а НЕ через
// сдвиг startX: иначе все слои движутся как мир («просто холмы»).
const _hillPaths = [null, null, null, null];
function _drawHillLayer(seed, color, yOffset, amplitude, stepSize, idx) {
  const vb = VB;
  const startX = Math.floor(vb.x0 / stepSize) * stepSize;
  const endX = vb.x1 + stepSize;
  const key = Math.round(startX / 40) + '|' + Math.round(endX / 40);
  let entry = _hillPaths[idx];
  if (!entry || entry.key !== key) {
    const _sin = Math.sin;
    const _amp0 = amplitude;
    const _amp1 = amplitude * 0.4;
    const _amp2 = amplitude * 0.7;
    const _seed2 = seed * 2;
    const _seed3 = seed * 3;
    const _yBase = GROUND_Y + yOffset;
    const _yBot = GROUND_Y + 300;
    const path = new Path2D();
    path.moveTo(startX, _yBot);
    for (let x = startX; x <= endX; x += stepSize) {
      const n = _sin(x * 0.007 + seed) * _amp0
              + _sin(x * 0.017 + _seed2) * _amp1
              + _sin(x * 0.003 + _seed3) * _amp2;
      path.lineTo(x, _yBase - n);
    }
    path.lineTo(endX, _yBot);
    path.closePath();
    entry = { key, path };
    _hillPaths[idx] = entry;
  }
  ctx.fillStyle = color;
  ctx.fill(entry.path);
}

function drawHills() {
  // 4 слоя ФИКСИРОВАННО на всех уровнях графики. Раньше количество
  // зависело от settings._gfx.hillLayers (low/med=2, high=3, ultra=4):
  // при смене уровня auto дальние холмы резко пропадали/появлялись —
  // «пейзаж перескакивает». Дальние слои дешёвые: Path2D-кэш на слой
  // (_drawHillLayer), т.е. лишние 2 слоя = 2 fill(Path2D) ≈ 0.5 мс.
  const _layers = [
    [1.7, 'rgba(120,140,190,0.30)', -190, 80, 44],
    [3.2, 'rgba(85,115,155,0.42)',  -120, 60, 30],
    [5.9, 'rgba(55,95,75,0.55)',    -70, 42, 22],
    [7.1, 'rgba(35,65,50,0.72)',    -35, 26, 16],
  ];
  for (let i = 0; i < _layers.length; i++) {
    const L = _layers[i];
    _drawHillLayer(L[0], L[1], L[2], L[3], L[4], i);
  }
}
let groundTexture = null;
function buildGroundTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const r = 0.4 + Math.random() * 1.8;
    const dark = Math.random() < 0.6;
    g.fillStyle = dark
      ? `rgba(55,40,22,${0.05 + Math.random() * 0.16})`
      : `rgba(210,190,150,${0.03 + Math.random() * 0.10})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const r = 0.9 + Math.random() * 2.4;
    const rr = 90 + (Math.random() * 50 | 0);
    const gg = 75 + (Math.random() * 35 | 0);
    const bb = 55 + (Math.random() * 25 | 0);
    g.fillStyle = `rgba(${rr},${gg},${bb},0.4)`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,245,220,0.18)';
    g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(20,15,10,0.22)';
    g.beginPath(); g.arc(x + r * 0.3, y + r * 0.3, r * 0.4, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 380; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const len = 1.5 + Math.random() * 5;
    const ang = (Math.random() - 0.5) * 0.6;
    const dark = Math.random() < 0.5;
    g.strokeStyle = dark
      ? `rgba(50,65,30,${0.14 + Math.random() * 0.16})`
      : `rgba(150,130,90,${0.10 + Math.random() * 0.12})`;
    g.lineWidth = 0.6 + Math.random() * 0.5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.sin(ang) * len, y - Math.cos(ang) * len);
    g.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const r = 12 + Math.random() * 30;
    const grd = g.createRadialGradient(x, y, 1, x, y, r);
    grd.addColorStop(0, `rgba(60,75,40,${0.10 + Math.random() * 0.08})`);
    grd.addColorStop(1, 'rgba(60,75,40,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  groundTexture = c;
}

let groundPattern = null;
const _identityMatrix = typeof DOMMatrix !== 'undefined' ? new DOMMatrix([1,0,0,1,0,0]) : null;
// Кэш линейного градиента земли. GROUND_Y — единственный параметр, от
// которого зависят концы градиента; при resize ключ меняется и градиент
// пересоздаётся (как у неба в drawSky).
let _groundGradCache = { key: null, grad: null };
// Offscreen-декор земли: ~600 canvas-операций/кадр (трава, камешки,
// цветы, кусты) заменены на 1 drawImage. Кэш по (WORLD.w, GROUND_Y).
// Качание травы/кустов убрано — невидимо на длине 3–7px.
let _groundDecorCanvas = null;
let _groundDecorKey = '';
function buildGroundDecor() {
  const key = WORLD.w + '|' + GROUND_Y;
  if (_groundDecorCanvas && _groundDecorKey === key) return;
  // От x = -1800 до x = WORLD.w + 1800 — покрывает padX clampCamera.
  const w = WORLD.w + 3600;
  const h = 32;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const baseY = h - 1;
  // Трава
  g.lineWidth = 1;
  for (let x = 0; x < w; x += 12) {
    const seed = ((x * 9301 + 49297) % 233280) / 233280;
    if (seed < 0.4) continue;
    const hh = 3 + seed * 4;
    g.strokeStyle = seed < 0.7 ? '#5a8a3a' : '#4a7a30';
    g.beginPath();
    g.moveTo(x, baseY + 1);
    g.quadraticCurveTo(x, baseY - hh / 2, x, baseY - hh);
    g.stroke();
  }
  // Камешки: размер 3×1.6, alpha 0.70, шаг 30.
  for (let x = 0; x < w; x += 30) {
    const seed = ((x * 7717 + 12345) % 100000) / 100000;
    if (seed < 0.65) continue;
    const px = x + seed * 5;
    g.fillStyle = 'rgba(70,60,50,0.70)';
    g.beginPath(); g.ellipse(px, baseY + 3, 3, 1.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(200,185,150,0.50)';
    g.beginPath(); g.ellipse(px - 0.8, baseY + 2.4, 1.3, 0.6, 0, 0, Math.PI * 2); g.fill();
  }
  // Цветы
  g.strokeStyle = '#4a7a3a';
  g.lineWidth = 0.8;
  for (let x = 0; x < w; x += 41) {
    const seed = ((x * 6571 + 33333) % 100000) / 100000;
    if (seed < 0.72) continue;
    const fx = x + seed * 8;
    const hh = 4 + seed * 4;
    const hue = 300 + seed * 60;
    g.beginPath(); g.moveTo(fx, baseY + 1); g.lineTo(fx, baseY - hh); g.stroke();
    g.beginPath();
    g.arc(fx, baseY - hh, 1.5, 0, Math.PI * 2);
    g.fillStyle = `hsl(${hue}, 62%, 68%)`;
    g.fill();
    g.beginPath();
    g.arc(fx, baseY - hh, 0.6, 0, Math.PI * 2);
    g.fillStyle = '#fff8c0';
    g.fill();
  }
  // Кусты
  for (let x = 0; x < w; x += 71) {
    const seed = ((x * 4093 + 56789) % 100000) / 100000;
    if (seed < 0.78) continue;
    const bx = x + seed * 20;
    const baseH = 3 + seed * 5;
    for (let k = -1; k <= 1; k++) {
      g.strokeStyle = k === 0 ? '#4a7a30' : '#5a8a40';
      g.beginPath();
      g.moveTo(bx + k * 1.5, baseY + 1);
      g.quadraticCurveTo(bx + k * 2, baseY - baseH * 0.6,
                         bx + k * 2.5, baseY - baseH);
      g.stroke();
    }
  }
  _groundDecorCanvas = c;
  _groundDecorKey = key;
}

function drawGround() {
  const vb = VB;

  ctx.fillStyle = '#8ebf6e';
  ctx.fillRect(vb.x0 - 200, GROUND_Y, (vb.x1 - vb.x0) + 400, 5);
  ctx.fillStyle = '#79a95c';
  ctx.fillRect(vb.x0 - 200, GROUND_Y + 5, (vb.x1 - vb.x0) + 400, 2);

  // Раньше градиент и три addColorStop() создавались каждый кадр.
  // Теперь — по ключу GROUND_Y (меняется только при resize).
  let grad;
  if (_groundGradCache.key === GROUND_Y && _groundGradCache.grad) {
    grad = _groundGradCache.grad;
  } else {
    grad = ctx.createLinearGradient(0, GROUND_Y + 7, 0, GROUND_Y + 400);
    grad.addColorStop(0, '#a68a5e');
    grad.addColorStop(0.5, '#8e7249');
    grad.addColorStop(1, '#5a4530');
    _groundGradCache.key = GROUND_Y;
    _groundGradCache.grad = grad;
  }
  ctx.fillStyle = grad;
  ctx.fillRect(vb.x0 - 200, GROUND_Y + 7, (vb.x1 - vb.x0) + 400, vb.y1 - GROUND_Y + 100);

  if (groundTexture) {
    if (!groundPattern) groundPattern = ctx.createPattern(groundTexture, 'repeat');
    if (groundPattern.setTransform && _identityMatrix) groundPattern.setTransform(_identityMatrix);
    ctx.save();
    ctx.fillStyle = groundPattern;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(vb.x0 - 200, GROUND_Y + 7, (vb.x1 - vb.x0) + 400, vb.y1 - GROUND_Y + 100);
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(40,60,20,0.4)';
  ctx.fillRect(vb.x0 - 200, GROUND_Y + 6, (vb.x1 - vb.x0) + 400, 1);

  // Декорации земли — один drawImage из offscreen (см. buildGroundDecor).
  // Canvas шириной WORLD.w + 3600 (от -1800 до WORLD.w+1800 — покрывает
  // padX clampCamera). Высота 32, низ совпадает с GROUND_Y.
  buildGroundDecor();
  if (_groundDecorCanvas) {
    ctx.drawImage(_groundDecorCanvas, -1800, GROUND_Y - _groundDecorCanvas.height + 1);
  }
}


// Спрайт облачной тени: квадрат 256×256, внутри — радиальный градиент,
// который при drawImage растягивается в эллипс w×h. Кэширован один раз
// на весь матч. Раньше drawCloudShadows создавал createRadialGradient
// на каждое облако каждый кадр (6..16 шт × 60 fps).
function drawCloudShadows() {
  // Отключено: 6 drawImage со скейлингом = 2-3 мс на слабом GPU, визуально
  // не отличимо от земли (тени alpha 0.05–0.11 на уже занятой текстуре).
  // Тело удалено — оно ссылалось на необъявленный _cloudShadowSprite,
  // то есть при снятии return упало бы в ReferenceError. Если понадобится
  // вернуть — восстановить тело вместе с объявлением спрайта (по образцу
  // _unitShadowSprite в 03-particles.js).
  return;
}


// Кэш спрайта-тени: 1 drawImage вместо createRadialGradient+ellipse на
// каждый вызов. Вызывается 4 раза/кадр (пилорама, кузня, шахта, трон) —
// 240 градиентов/сек. Реальные вызовы — 4 уникальных ключа (rx, ry, a),
// так что кэш крошечный и не растёт.
const _buildingShadowCache = new Map();
function _getBuildingShadowSprite(rx, ry, a) {
  const key = (rx | 0) + '|' + (ry | 0) + '|' + Math.round(a * 100);
  let c = _buildingShadowCache.get(key);
  if (c) return c;
  const W = Math.max(4, Math.ceil(rx * 2));
  const H = Math.max(4, Math.ceil(ry * 2));
  c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(W/2, H/2, 1, W/2, H/2, Math.max(rx, ry));
  gr.addColorStop(0, `rgba(30,20,10,${a})`);
  gr.addColorStop(0.6, `rgba(30,20,10,${a * 0.55})`);
  gr.addColorStop(1, 'rgba(30,20,10,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  _buildingShadowCache.set(key, c);
  return c;
}
function _drawBuildingShadow(cx, cy, rx, ry, alpha) {
  const a = alpha != null ? alpha : 0.14;
  const spr = _getBuildingShadowSprite(rx, ry, a);
  ctx.drawImage(spr, cx - rx, cy - ry, rx * 2, ry * 2);
}

// Тёплый кремовый текст + тонкая тень: читается на земле, не выпирает.
function _drawSoilLabel(txt, x, y, opts) {
  const o = opts || {};
  const font = o.font || 'bold 10px system-ui, sans-serif';
  const fill = o.color || 'rgba(240,232,212,0.88)';
  ctx.save();
  ctx.font = font;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(25,18,10,0.55)';
  ctx.fillText(txt, x + 0.8, y + 0.8);
  ctx.fillStyle = fill;
  ctx.fillText(txt, x, y);
  ctx.restore();
}

// Inline-рендер (комментарий про «offscreen-спрайт» был устаревшим — код
// давно рисует всё на месте). Статику можно вынести в спрайт по
// GROUND_Y/full по образцу _buildingShadowCache/_unitShadowSprite, но
// сейчас не вынесено. Динамика (логи, пила, прогресс, доски, счётчики) —
// только в draw().
function drawSawmill() {
  const x = SAWMILL.x, w = SAWMILL.w, y = GROUND_Y;
  const total = sawmillTotalSticks();
  const full = sawmillFull();

  _drawBuildingShadow(x + w / 2, y + 3, w * 0.7, 7, 0.16);

  // Задняя дощатая стена — светлое дерево, как палки в игре.
  ctx.fillStyle = '#c9a06a';
  ctx.fillRect(x + 10, y - 78, w - 20, 78);
  // Горизонтальные швы (мягче, чтобы не рябить на светлом фоне)
  ctx.strokeStyle = 'rgba(80,50,25,0.35)'; ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = 1; i < 4; i++) {
    const ly = y - 78 + i * (78 / 4);
    ctx.moveTo(x + 10, ly); ctx.lineTo(x + w - 10, ly);
  }
  ctx.stroke();
  // Вертикальные стыки
  ctx.strokeStyle = 'rgba(80,50,25,0.22)'; ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let vx = x + 30; vx < x + w - 15; vx += 20) {
    ctx.moveTo(vx, y - 78); ctx.lineTo(vx, y);
  }
  ctx.stroke();
  // Тень под крышей
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.fillRect(x + 10, y - 78, w - 20, 6);

  // Навес: 4 столба (задние тёмные, передние светлые) + балка + крыша.
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(x + 6, y - 85, 4, 85);
  ctx.fillRect(x + w - 10, y - 85, 4, 85);
  ctx.fillStyle = '#7a4a25';
  ctx.fillRect(x + 6, y - 78, 4, 78);
  ctx.fillRect(x + w - 10, y - 78, 4, 78);
  ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 0.6;
  ctx.strokeRect(x + 6, y - 78, 4, 78);
  ctx.strokeRect(x + w - 10, y - 78, 4, 78);
  // Балка
  ctx.fillStyle = '#7a4a25';
  ctx.fillRect(x + 4, y - 84, w - 8, 6);
  ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 0.7;
  ctx.strokeRect(x + 4, y - 84, w - 8, 6);
  // Крыша (две наклонные полосы)
  const rpX = x + w / 2, rpY = y - 100;
  ctx.fillStyle = '#a67c48';
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 82); ctx.lineTo(rpX, rpY);
  ctx.lineTo(rpX, rpY + 4); ctx.lineTo(x - 6, y - 78);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w + 6, y - 82); ctx.lineTo(rpX, rpY);
  ctx.lineTo(rpX, rpY + 4); ctx.lineTo(x + w + 6, y - 78);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 0.8;
  ctx.stroke();
  // Конёк
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(rpX - 8, rpY - 1, 16, 3);

  // Станина: стойки 6px ДО ЗЕМЛИ + нижняя перекладина на y-8.
  // tX1 = x+175 (было x+155) — расширено под новую ширину пилорамы.
  const tY = y - 42, tX0 = x + 40, tX1 = x + 145;
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(tX0 + 2, tY, 6, y - tY);
  ctx.fillRect(tX1 - 8, tY, 6, y - tY);
  ctx.fillRect(tX0 + 2, y - 8, tX1 - tX0 - 10, 4);
  ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 0.6;
  ctx.strokeRect(tX0 + 2, y - 8, tX1 - tX0 - 10, 4);
  ctx.fillStyle = '#8a5a2a';
  ctx.fillRect(tX0, tY - 4, tX1 - tX0, 6);
  ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 0.7;
  ctx.strokeRect(tX0, tY - 4, tX1 - tX0, 6);

  // Стопка логов в ожидании: 65px, 3 бревна на земле (правая часть
  // уходит под станину — «брёвна под столом»). Торец на левом конце.
  const _qLen = Math.min(sawmill.logQueue.length, 3);
  for (let _qi = 0; _qi < _qLen; _qi++) {
    const _wt = sawmill.logQueue[_qi].woodType;
    const _lc = LOG_COLORS[_wt] || '#8b5a2b';
    const _ly = y - 3 - _qi * 6;
    ctx.beginPath();
    ctx.moveTo(x + 5, _ly); ctx.lineTo(x + 70, _ly);
    ctx.strokeStyle = _lc; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
    // Торец с кольцами
    ctx.beginPath(); ctx.arc(x + 5, _ly, 2.5, 0, Math.PI*2);
    ctx.fillStyle = '#e0c69a'; ctx.fill();
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 5, _ly, 1.2, 0, Math.PI*2);
    ctx.strokeStyle = '#a08050'; ctx.lineWidth = 0.4; ctx.stroke();
  }

  // Текущий лог на станине. bladeX=x+143 — стол tX1=x+145, пила почти
  // вровень с правым краем стола.
  const bladeX = x + 143;
  const bladeY = y - 50;
  if (sawmill.currentLog) {
    const _cl = sawmill.currentLog;
    const _prog = Math.min(1, (_cl.total - _cl.planks) / _cl.total);
    const _lc = LOG_COLORS[_cl.woodType] || '#8b5a2b';
    const _logLen = 100;
    const _endRight = bladeX - 2;
    const _curLen = _logLen * (1 - _prog);
    const _logLeft = _endRight - _curLen;
    const _logY = tY - 6;
    if (_curLen > 1) {
      ctx.beginPath();
      ctx.moveTo(_logLeft, _logY); ctx.lineTo(_endRight, _logY);
      ctx.strokeStyle = _lc; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.arc(_logLeft, _logY, 2.5, 0, Math.PI*2);
      ctx.fillStyle = '#e0c69a'; ctx.fill();
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(_logLeft, _logY, 1.2, 0, Math.PI*2);
      ctx.strokeStyle = '#a08050'; ctx.lineWidth = 0.4; ctx.stroke();
    }
  }

  // Пила на стойке. sawPower → крупнее диск + чаще зубья.
  const _sawLvl = economy.upgrades.sawPower || 0;
  const _turboLvl = economy.upgrades.turboSaw || 0;
  const _leafBLvl = economy.upgrades.prodLeafB || 0;
  const _spinDiv = Math.max(25, 90 - 5 * _leafBLvl - 20 * _turboLvl);
  const _teeth = 10 + 2 * _sawLvl;
  const _bladeR = 12 + 1.5 * _sawLvl;
  const spinning = sawmill.processTimer > 0 && sawmill.currentLog;
  const rot = spinning ? NOW / _spinDiv : 0;
  // Стойка
  ctx.fillStyle = '#7a4a25';
  ctx.fillRect(bladeX - 4, bladeY, 8, tY - 4 - bladeY);
  ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 0.6;
  ctx.strokeRect(bladeX - 4, bladeY, 8, tY - 4 - bladeY);
  // TurboSaw: 2-я пила
  if (_turboLvl > 0) {
    ctx.save();
    ctx.translate(bladeX - 24, bladeY + 2);
    ctx.globalAlpha = 0.55;
    ctx.rotate(spinning ? NOW / (_spinDiv * 0.7) : 0);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
      ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
    }
    ctx.strokeStyle = '#888'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI*2);
    ctx.fillStyle = '#a8a8a8'; ctx.fill();
    ctx.restore();
  }
  // Основная пила
  ctx.save(); ctx.translate(bladeX, bladeY); ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < _teeth; i++) {
    const a = (i / _teeth) * Math.PI * 2;
    ctx.moveTo(Math.cos(a) * _bladeR, Math.sin(a) * _bladeR);
    ctx.lineTo(Math.cos(a) * (_bladeR + 4), Math.sin(a) * (_bladeR + 4));
  }
  ctx.strokeStyle = '#888'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, _bladeR, 0, Math.PI*2);
  ctx.fillStyle = '#a8a8a8'; ctx.fill();
  ctx.strokeStyle = '#444'; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI*2);
  ctx.fillStyle = '#333'; ctx.fill();
  ctx.restore();

  // Стеллаж досок: 2 стопки по 15px, до земли. x+190/x+207 под пилораму
  // 240px. Рамка до y (было y-6 — висело). Стопки начинаются с y-3.
  const _woodLvl = economy.upgrades.sturdyBuild || 0;
  // Доски шире (20px) и толще (2.5px) — границы видны, доска «читается».
  const _stackX0 = [x + 180, x + 204];
  const _stackW = 20;
  const _perStack = 24;
  const _totalShow = Math.min(total, 48);
  const _stackBaseY = y - 3;
  // Рамка на 2 стопки — до земли. x+178..x+226.
  ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1.5;
  ctx.strokeRect(_stackX0[0] - 2, y - 78, (_stackX0[1] + _stackW) - _stackX0[0] + 4, 78);
  // Разделитель между стопками
  ctx.strokeStyle = 'rgba(90,58,26,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(_stackX0[1] - 2, y - 78); ctx.lineTo(_stackX0[1] - 2, y);
  ctx.stroke();
  const _types = ['pine', 'oak', 'birch'];
  let _slot = 0;
  for (let _ti = 0; _ti < 3 && _slot < _totalShow; _ti++) {
    const _cnt = sawmill.sticksByType[_types[_ti]];
    const _wt = WOOD_COLORS[_types[_ti]];
    for (let _i = 0; _i < _cnt && _slot < _totalShow; _i++, _slot++) {
      const _stack = _slot < _perStack ? 0 : 1;
      const _s = _slot % _perStack;
      const _sx = _stackX0[_stack];
      const _by = _stackBaseY - _s * 3;
      ctx.beginPath();
      ctx.moveTo(_sx, _by); ctx.lineTo(_sx + _stackW, _by);
      ctx.strokeStyle = _wt; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.stroke();
      if (_woodLvl > 0) {
        ctx.strokeStyle = `rgba(255,240,200,${0.10 + 0.05 * _woodLvl})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(_sx + 1, _by - 1); ctx.lineTo(_sx + _stackW - 1, _by - 1);
        ctx.stroke();
      }
    }
  }
  // Счётчик
  const txt = total + '/' + getMaxSawSticks();
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const cx0 = (_stackX0[0] + _stackX0[1] + _stackW) / 2;
  ctx.fillStyle = 'rgba(25,18,10,0.55)';
  ctx.fillText(txt, cx0 + 0.8, y + 14.8);
  ctx.fillStyle = full ? 'rgba(220,140,120,0.9)' : 'rgba(160,200,150,0.9)';
  ctx.fillText(txt, cx0, y + 14);
  ctx.textAlign = 'start';

  // Табличка «ПИЛОРАМА» — просто доска, прибитая гвоздиками к стене
  // (без верёвочек/кронштейна — у всех зданий единый вид).
  // Табличка на балке навеса (y-84..y-78), выше пилы (верх y-70).
  const signW = 76, signH = 12;
  const signX = x + w / 2 - signW / 2;
  const signY = y - 90;
  // Полотно таблички
  ctx.fillStyle = '#d9b878';
  ctx.fillRect(signX, signY, signW, signH);
  // Гвоздики по углам
  ctx.fillStyle = '#3a2010';
  ctx.fillRect(signX + 4, signY + 2, 1.2, 1.2);
  ctx.fillRect(signX + signW - 5, signY + 2, 1.2, 1.2);
  ctx.fillRect(signX + 4, signY + signH - 3, 1.2, 1.2);
  ctx.fillRect(signX + signW - 5, signY + signH - 3, 1.2, 1.2);
  // Обводка
  ctx.strokeStyle = '#5a3a18'; ctx.lineWidth = 1.4;
  ctx.strokeRect(signX + 0.5, signY + 0.5, signW - 1, signH - 1);
  // Текст
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = '#3a2010';
  ctx.fillText('ПИЛОРАМА', signX + signW / 2, signY + signH / 2);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';

  // Прогресс текущего лога под станиной
  if (sawmill.currentLog) {
    const prog = (sawmill.currentLog.total - sawmill.currentLog.planks) / sawmill.currentLog.total;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(tX0 + 20, tY + 4, 100, 2.5);
    ctx.fillStyle = '#6a8a3a';
    ctx.fillRect(tX0 + 20, tY + 4, 100 * prog, 2.5);
  }
}


// Inline-рендер (комментарий про «offscreen-спрайт» был устаревшим).
function drawForge() {
  const x = FORGE.x, y = GROUND_Y, w = FORGE.w;

  _drawBuildingShadow(x + w / 2, y + 3, w * 0.6, 7, 0.16);

  // Навес над кузницей (рисуется ДО печи — задний план): 1 столб
  // справа (x+132), односкатная крыша от правого края печи (x+64) к
  // столбу. Печь — левая «стена». Наковальня/кузнец/стеллаж — под крышей.
  {
    const roofL_X = x + 64, roofL_Y = y - 82;
    const roofR_X = x + 138, roofR_Y = y - 90;
    const postX = x + 132;
    // Задняя дощатая стена (x+68..x+132) — единый цвет с пилорамой.
    // Рисуется ДО столба/крыши, чтобы столб перекрывал правый край.
    const _wX0 = x + 68, _wX1 = x + 132, _wY0 = y - 82;
    // Каменная стена с кирпичной кладкой — единый материал с печью/скалой.
    ctx.fillStyle = '#6a5a4a';
    ctx.fillRect(_wX0, _wY0, _wX1 - _wX0, y - _wY0);
    ctx.strokeStyle = 'rgba(30,20,10,0.4)'; ctx.lineWidth = 0.6;
    const _bW = 16, _bH = 8;
    ctx.beginPath();
    for (let r = 0; r * _bH < 82; r++) {
      const ly = _wY0 + r * _bH;
      if (ly > y) break;
      ctx.moveTo(_wX0, ly); ctx.lineTo(_wX1, ly);
      const _offset = (r % 2) * (_bW / 2);
      for (let bx = _wX0 + _offset; bx < _wX1; bx += _bW) {
        ctx.moveTo(bx, ly);
        ctx.lineTo(bx, Math.min(y, ly + _bH));
      }
    }
    ctx.stroke();
    // Тень под крышей
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(_wX0, _wY0, _wX1 - _wX0, 6);
    // Столб
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(postX, roofR_Y, 4, y - roofR_Y);
    ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 0.6;
    ctx.strokeRect(postX, roofR_Y, 4, y - roofR_Y);
    // Балка вдоль навеса (под крышей)
    ctx.fillStyle = '#7a4a25';
    ctx.fillRect(roofL_X - 2, roofL_Y + 2, roofR_X - roofL_X + 4, 4);
    ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 0.6;
    ctx.strokeRect(roofL_X - 2, roofL_Y + 2, roofR_X - roofL_X + 4, 4);
    // Крыша (односкатная)
    ctx.fillStyle = '#a67c48';
    ctx.beginPath();
    ctx.moveTo(roofL_X - 4, roofL_Y);
    ctx.lineTo(roofR_X + 6, roofR_Y);
    ctx.lineTo(roofR_X + 6, roofR_Y + 5);
    ctx.lineTo(roofL_X - 4, roofL_Y + 5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a3520'; ctx.lineWidth = 1; ctx.stroke();
    // Прожилки по скату
    ctx.strokeStyle = 'rgba(40,20,5,0.35)'; ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let i = 1; i < 4; i++) {
      const t = i / 4;
      const ly = roofL_Y + (roofR_Y - roofL_Y) * t + 1;
      ctx.moveTo(roofL_X + 2, ly);
      ctx.lineTo(roofR_X + 2, ly);
    }
    ctx.stroke();
  }

  // Тёплое пятно от горна (простой ellipse, без градиента).
  ctx.fillStyle = 'rgba(255, 140, 50, 0.14)';
  ctx.beginPath(); ctx.ellipse(x + 30, y + 4, 46, 8, 0, 0, Math.PI * 2); ctx.fill();

  // Печь (каменный корпус, простой path).
  const sX0 = x + 14, sX1 = x + 68;
  const sTopY = y - 78;
  const sW = sX1 - sX0;
  ctx.fillStyle = '#5a4a3a';
  ctx.beginPath();
  ctx.moveTo(sX0, y);
  ctx.lineTo(sX0 + 2, sTopY + 10);
  ctx.quadraticCurveTo(sX0 + sW * 0.3, sTopY, sX0 + sW * 0.5, sTopY - 2);
  ctx.quadraticCurveTo(sX0 + sW * 0.7, sTopY, sX1 - 2, sTopY + 10);
  ctx.lineTo(sX1, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2a1e12'; ctx.lineWidth = 1.5; ctx.stroke();
  // Один блик сверху-слева (плоский)
  ctx.strokeStyle = 'rgba(200,180,160,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sX0 + 4, sTopY + 8);
  ctx.quadraticCurveTo(sX0 + sW * 0.3, sTopY - 1, sX0 + sW * 0.5, sTopY - 3);
  ctx.stroke();

  // Труба
  const pX0 = sX0 + 18, pX1 = sX0 + 38;
  const pTopY = y - 92;
  ctx.fillStyle = '#6a3a20';
  ctx.fillRect(pX0, pTopY, pX1 - pX0, sTopY - pTopY + 2);
  ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 1;
  ctx.strokeRect(pX0, pTopY, pX1 - pX0, sTopY - pTopY + 2);
  ctx.fillStyle = '#4a2a14';
  ctx.fillRect(pX0 - 2, pTopY - 2, pX1 - pX0 + 4, 4);
  ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 0.8;
  ctx.strokeRect(pX0 - 2, pTopY - 2, pX1 - pX0 + 4, 4);

  // Топка с плоским огнём. turboMine → выше и ярче.
  const _turboLvl = economy.upgrades.turboMine || 0;
  const fX0 = sX0 + 8, fX1 = sX1 - 8;
  const fY0 = y - 44, fY1 = y - 6;
  ctx.fillStyle = '#1a0e06';
  ctx.beginPath();
  ctx.moveTo(fX0, fY1);
  ctx.lineTo(fX0, fY0 + 8);
  ctx.quadraticCurveTo((fX0 + fX1) / 2, fY0 - 4, fX1, fY0 + 8);
  ctx.lineTo(fX1, fY1);
  ctx.closePath(); ctx.fill();
  // Пламя: 2 слоя плоских arc/квадратов
  const _flameBaseY = fY1 - 2;
  const _flameTop = fY0 + 10 - 6 * _turboLvl + Math.sin(NOW / 220) * 2;
  // Внешний слой (красный)
  ctx.fillStyle = _turboLvl > 0 ? '#ff6020' : '#e85020';
  ctx.beginPath();
  ctx.moveTo(fX0 + 4, _flameBaseY);
  ctx.quadraticCurveTo(fX0 + 8, _flameTop + 4, (fX0 + fX1) / 2, _flameTop);
  ctx.quadraticCurveTo(fX1 - 8, _flameTop + 4, fX1 - 4, _flameBaseY);
  ctx.closePath(); ctx.fill();
  // Внутренний слой (жёлтый)
  ctx.fillStyle = '#ffd060';
  ctx.beginPath();
  ctx.moveTo(fX0 + 10, _flameBaseY - 2);
  ctx.quadraticCurveTo(fX0 + 14, _flameTop + 10, (fX0 + fX1) / 2, _flameTop + 8);
  ctx.quadraticCurveTo(fX1 - 14, _flameTop + 10, fX1 - 10, _flameBaseY - 2);
  ctx.closePath(); ctx.fill();
  // turboMine: 2-й язык пламени сбоку
  if (_turboLvl >= 2) {
    ctx.fillStyle = '#ff8020';
    ctx.beginPath();
    ctx.moveTo(fX0 + 2, _flameBaseY);
    ctx.quadraticCurveTo(fX0 - 2, _flameTop + 6, fX0 + 6, _flameTop + 4);
    ctx.quadraticCurveTo(fX0 + 8, _flameTop + 14, fX0 + 10, _flameBaseY);
    ctx.closePath(); ctx.fill();
  }

  // Угольная куча (простой path, 1 fill).
  const coalX = x + 4, coalY = y - 2;
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.moveTo(coalX - 6, coalY);
  ctx.lineTo(coalX - 3, coalY - 8);
  ctx.lineTo(coalX + 2, coalY - 11);
  ctx.lineTo(coalX + 7, coalY - 9);
  ctx.lineTo(coalX + 10, coalY - 3);
  ctx.closePath(); ctx.fill();

  // Наковальня. sturdyBuild → блик ярче.
  const _woodLvl = economy.upgrades.sturdyBuild || 0;
  // aTopY = y-24: плита y-24..y-18, талия y-18..y-6, основание y-6..y —
  // наковальня стоит НА ЗЕМЛЕ. Раньше было y-34 (10px над землёй).
  const aCX = x + 100, aTopY = y - 24;
  ctx.fillStyle = '#7a7a80';
  ctx.fillRect(aCX - 25, aTopY, 50, 6);
  ctx.beginPath();
  ctx.moveTo(aCX + 25, aTopY);
  ctx.lineTo(aCX + 33, aTopY + 4);
  ctx.lineTo(aCX + 25, aTopY + 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#333'; ctx.lineWidth = 0.6; ctx.stroke();
  ctx.fillStyle = '#6a6a70';
  ctx.fillRect(aCX - 12, aTopY + 6, 24, 12);
  ctx.fillStyle = '#5a5a60';
  ctx.fillRect(aCX - 23, aTopY + 18, 46, 6);
  ctx.strokeStyle = '#333'; ctx.lineWidth = 0.7;
  ctx.strokeRect(aCX - 24.5, aTopY + 0.5, 49, 5);
  // Блик (ярче при sturdyBuild)
  ctx.strokeStyle = `rgba(255,255,255,${0.30 + 0.10 * _woodLvl})`;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(aCX - 22, aTopY + 1.2);
  ctx.lineTo(aCX + 20, aTopY + 1.2);
  ctx.stroke();

  // Стеллаж гвоздей адаптивный под forge.nails:
  //   perRow = 5..25 (от количества)
  //   rows = max(1+nailsStock, ceil(nails/perRow)) до 6
  //   step = 3px (≤10) / 2px (>10)
  // Видно все гвозди (макс. лимит 149 = 25×6).
  const _baseRows = 1 + Math.min(3, economy.upgrades.nailsStock || 0);
  const _perRow = Math.min(25, Math.max(5, Math.ceil(forge.nails / 5)));
  const _rows = Math.max(_baseRows, Math.min(6, Math.ceil(forge.nails / _perRow)));
  const _step = _perRow <= 10 ? 3 : 2;
  const _shelfW = _perRow * _step + 1;
  const shX = x + 70;
  const shTopY = y - 58;
  const shRowH = 4;
  const shBotY = shTopY + (_rows - 1) * shRowH;
  // Кронштейны к стене печи
  ctx.fillStyle = '#4a2a10';
  for (let _r = 0; _r < _rows; _r++) {
    ctx.fillRect(sX1, shTopY + _r * shRowH + 1, shX - sX1 + 1, 1.5);
  }
  // Стойки
  ctx.fillStyle = '#4a2a10';
  ctx.fillRect(shX, shTopY, 2, shBotY - shTopY + 2);
  ctx.fillRect(shX + _shelfW - 2, shTopY, 2, shBotY - shTopY + 2);
  // Полки
  ctx.fillStyle = '#5a3a20';
  for (let _r = 0; _r < _rows; _r++) {
    ctx.fillRect(shX, shTopY + _r * shRowH, _shelfW, 2);
  }
  // Гвозди: тело (вертикальная палочка) + шляпка (горизонтальная сверху).
  const _maxNails = _perRow * _rows;
  const _showNails = Math.min(forge.nails, _maxNails);
  ctx.strokeStyle = '#e0e0e8'; ctx.lineWidth = 1; ctx.lineCap = 'round';
  for (let i = 0; i < _showNails; i++) {
    const _row = Math.floor(i / _perRow);
    const _col = i % _perRow;
    const _nx = shX + 2 + _col * _step;
    const _ny = shTopY + _row * shRowH;
    ctx.beginPath();
    ctx.moveTo(_nx, _ny - 2); ctx.lineTo(_nx, _ny);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(_nx - 1, _ny - 2); ctx.lineTo(_nx + 1, _ny - 2);
    ctx.stroke();
  }

  // Кузнец + брусок + молот (сцена без изменений логики).
  {
    const _total = getForgeTickTime();
    const _progRaw = (forge.processTimer > 0 && _total > 0)
      ? 1 - forge.processTimer / _total : 0;
    const _clampProg = Math.max(0, Math.min(1, _progRaw));
    const smithX = x + 80, smithY = y - 28;
    const pivX = x + 82, pivY = y - 30;
    const bHX = aCX - 14, bHY = aTopY - 3;

    let hamAng = -0.4;
    let bVis = false, bX = 0, bY = 0, bW = 0;
    if (forge.processTimer > 0) {
      if (_clampProg < 0.05) {
        bVis = true; bX = smithX + 4; bY = smithY - 8; bW = 12;
      } else if (_clampProg < 0.15) {
        const _t = (_clampProg - 0.05) / 0.10;
        bX = (smithX + 4) + (bHX - (smithX + 4)) * _t;
        bY = (smithY - 8) + (bHY - (smithY - 8)) * _t - 8 * Math.sin(_t * Math.PI);
        bW = 12; bVis = true; hamAng = -0.4 - 0.6 * _t;
      } else if (_clampProg < 0.90) {
        const _bp = (_clampProg - 0.15) / 0.75;
        bW = 14 - _bp * 10; bX = bHX + _bp * 2; bY = bHY; bVis = true;
        const _sub = _bp * 3;
        const _lt = _sub - Math.min(2, Math.floor(_sub));
        hamAng = _lt < 0.40
          ? -0.4 - 0.6 * (_lt / 0.40)
          : -1.0 + 2.9 * ((_lt - 0.40) / 0.60);
      } else {
        hamAng = 1.9;
        const _t = (_clampProg - 0.90) / 0.10;
        ctx.beginPath();
        ctx.arc(bHX + 7, bHY + 1, 3 + 7 * (1 - _t), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 220, 100, ${0.8 * (1 - _t * 0.6)})`;
        ctx.fill();
      }
    }
    if (bVis) {
      ctx.fillStyle = (_clampProg > 0.15 && forge.processTimer > 0)
        ? `rgba(255, ${150 + (_clampProg - 0.15) * 80 | 0}, 30, 0.95)`
        : '#ffb040';
      ctx.fillRect(bX, bY, bW, 3);
    }
    // Кузнец
    ctx.beginPath(); ctx.arc(smithX, smithY, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#111'; ctx.fill();
    ctx.beginPath(); ctx.arc(smithX, smithY, 1.2, 0, Math.PI * 2);
    ctx.fillStyle = '#888'; ctx.fill();
    // Молот
    ctx.save();
    ctx.translate(pivX, pivY); ctx.rotate(hamAng);
    ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -20); ctx.stroke();
    ctx.fillStyle = '#888';
    ctx.fillRect(-3, -24, 6, 4);
    ctx.strokeStyle = '#333'; ctx.lineWidth = 0.6;
    ctx.strokeRect(-3, -24, 6, 4);
    ctx.restore();
  }

  // Табличка «КУЗНИЦА» над крышей навеса, по центру. Раньше была на
  // стене печи — тесно, перекрывала топку.
  const signW = 60, signH = 12;
  const signX = x + 101 - signW / 2;
  const signY = y - 98;
  ctx.fillStyle = '#d9b878';
  ctx.fillRect(signX, signY, signW, signH);
  ctx.strokeStyle = '#5a3a18'; ctx.lineWidth = 1.3;
  ctx.strokeRect(signX + 0.5, signY + 0.5, signW - 1, signH - 1);
  // Гвоздики по углам
  ctx.fillStyle = '#3a2010';
  ctx.fillRect(signX + 4, signY + 2, 1.2, 1.2);
  ctx.fillRect(signX + signW - 5, signY + 2, 1.2, 1.2);
  ctx.fillRect(signX + 4, signY + signH - 3, 1.2, 1.2);
  ctx.fillRect(signX + signW - 5, signY + signH - 3, 1.2, 1.2);
  // Текст
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 9.5px system-ui, sans-serif';
  ctx.fillStyle = '#3a2010';
  ctx.fillText('КУЗНИЦА', signX + signW / 2, signY + signH / 2);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';

  // Счётчики
  _drawSoilLabel('руда: ' + forge.scrap + '/' + getMaxForgeScrap(), x + 6, y + 14, {
    color: forge.scrap > 0 ? 'rgba(235,225,205,0.85)' : 'rgba(170,160,145,0.75)',
  });
  _drawSoilLabel('гв: ' + forge.nails + '/' + getMaxNails(), x + 6, y + 28, {
    color: forge.nails > 0 ? 'rgba(235,235,245,0.9)' : 'rgba(150,150,160,0.7)',
    font: 'bold 11px system-ui, sans-serif',
  });
}


// Inline-рендер (комментарий про «offscreen-спрайт» был устаревшим).
function drawMine() {
  const x = MINE.x, y = GROUND_Y, w = MINE.w;

  _drawBuildingShadow(x + w / 2, y + 2, w * 0.62, 8, 0.18);

  // Скала (простой path + заливка + обводка).
  ctx.fillStyle = '#6a5a4a';
  ctx.beginPath();
  ctx.moveTo(x + 2, y);
  ctx.lineTo(x + 2, y - 38);
  ctx.quadraticCurveTo(x + 15, y - 58, x + 40, y - 60);
  ctx.quadraticCurveTo(x + 65, y - 58, x + 78, y - 38);
  ctx.lineTo(x + 78, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2a1e12'; ctx.lineWidth = 1.5; ctx.stroke();
  // Один блик
  ctx.strokeStyle = 'rgba(210,190,160,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 15, y - 54);
  ctx.quadraticCurveTo(x + 40, y - 60, x + 65, y - 54);
  ctx.stroke();

  // mineYield → золотые вкрапления на скале (1 + lvl*2 точек).
  const _yieldLvl = economy.upgrades.mineYield || 0;
  if (_yieldLvl > 0) {
    const _nGold = 1 + _yieldLvl * 2;
    ctx.fillStyle = '#ffd040';
    for (let i = 0; i < _nGold; i++) {
      const gx = x + 8 + (i * 11.3) % 55;
      const gy = y - 15 - (i % 4) * 8 - Math.sin(i * 1.3) * 2;
      ctx.fillRect(gx - 0.8, gy - 0.8, 1.6, 1.6);
    }
  }

  // Камни у подножия скалы — 2 плоских эллипса: крупный слева от входа
  // (x+6) и один справа (x+73). Стиль игры: плоская заливка.
  ctx.fillStyle = '#4a3a2a';
  ctx.beginPath(); ctx.ellipse(x + 6,  y - 2, 3.5, 2.2, 0, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 73, y - 2, 3,   1.8, 0, 0, Math.PI*2); ctx.fill();
  // Блик на крупном камне слева
  ctx.fillStyle = 'rgba(180,160,130,0.45)';
  ctx.beginPath(); ctx.ellipse(x + 5, y - 3, 1.2, 0.5, 0, 0, Math.PI*2); ctx.fill();

  // Вход-арка с крепями.
  const doorW = 44, doorH = 40;
  const doorCX = x + 48;
  const doorL = doorCX - doorW / 2;
  const doorR = doorCX + doorW / 2;
  const doorTopY = y - doorH;
  // Тёмный проём
  ctx.fillStyle = '#050308';
  ctx.beginPath();
  ctx.moveTo(doorL, y);
  ctx.lineTo(doorL, doorTopY + doorW / 4);
  ctx.quadraticCurveTo(doorL, doorTopY, doorCX, doorTopY);
  ctx.quadraticCurveTo(doorR, doorTopY, doorR, doorTopY + doorW / 4);
  ctx.lineTo(doorR, y);
  ctx.closePath(); ctx.fill();
  // Боковые крепи
  ctx.fillStyle = '#7a4a25';
  ctx.fillRect(doorL - 4, doorTopY, 5, doorH);
  ctx.fillRect(doorR - 1, doorTopY, 5, doorH);
  ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 0.8;
  ctx.strokeRect(doorL - 4, doorTopY, 5, doorH);
  ctx.strokeRect(doorR - 1, doorTopY, 5, doorH);
  // Верхняя перекладина-арка
  ctx.fillStyle = '#7a4a25';
  ctx.beginPath();
  ctx.moveTo(doorL - 4, doorTopY - 2);
  ctx.lineTo(doorL - 4, doorTopY + 6);
  ctx.quadraticCurveTo(doorCX, doorTopY - 12, doorR + 4, doorTopY + 6);
  ctx.lineTo(doorR + 4, doorTopY - 2);
  ctx.quadraticCurveTo(doorCX, doorTopY - 20, doorL - 4, doorTopY - 2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 0.8; ctx.stroke();

  // Рельсы — от левого края проёма (уходят в темноту) до правого края
  // MINE. Никакого тупика: на входе рельсы «растворяются» в мраке шахты
  // через градиент-маску (ниже), а не обрываются резко.
  // rX0 = doorL + 5: рельсы начинаются глубже в проёме, не «выглядывают»
  // из-под левой крепи (doorL-4..doorL).
  const railY = y - 3;
  const rX0 = doorL + 5, rX1 = x + w;
  ctx.fillStyle = '#3a2010';
  for (let rx = rX0 + 4; rx < rX1; rx += 8) {
    ctx.fillRect(rx, railY - 1, 4, 3);
  }
  ctx.strokeStyle = '#7a7a80'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rX0, railY - 1); ctx.lineTo(rX1, railY - 1);
  ctx.moveTo(rX0, railY + 1); ctx.lineTo(rX1, railY + 1);
  ctx.stroke();
  // Маска-градиент: рельсы плавно «проявляются» из темноты проёма.
  // Область — МЕЖДУ крепями, с запасом 5px от левой (doorL+4) —
  // рельсы не «выглядывают» из-под крепи. Правая граница doorR-1 —
  // правая крепь (doorR-1..doorR+4) вне маски, цела.
  {
    const _fadeL = doorL + 4;
    const _fadeR = doorR - 1;
    const _fadeGrad = ctx.createLinearGradient(_fadeL, 0, _fadeR, 0);
    _fadeGrad.addColorStop(0,   'rgba(5,3,8,1)');
    _fadeGrad.addColorStop(0.55,'rgba(5,3,8,0.9)');
    _fadeGrad.addColorStop(1,   'rgba(5,3,8,0)');
    ctx.fillStyle = _fadeGrad;
    ctx.fillRect(_fadeL, railY - 6, _fadeR - _fadeL, 10);
  }

  // Вагонетка. turboMine + warehouse → крупнее корпус.
  const _cartT = MINE.cartT || 0;
  const _cartW = 8 + (economy.upgrades.turboMine || 0) + (economy.upgrades.warehouse || 0) * 0.5;
  const _cartH = 10 + (economy.upgrades.turboMine || 0) * 0.5;
  if (_cartT > 0.08) {
    const _cartInX = doorCX - 4;
    const _cartOutX = x + w - 14;
    const _cartX = _cartInX + (_cartOutX - _cartInX) * _cartT;
    const _cartY = railY - 2;
    // В глубине проёма (cartT < 0.35) вагонетка растворяется в темноте
    // синхронно с рельсами — иначе «чёткая вагонетка на невидимых рельсах».
    // Alpha = 0 у стены, 1 на выходе (cartT >= 0.35), линейно между.
    const _cartAlpha = _cartT >= 0.35 ? 1 : _cartT / 0.35;
    ctx.save();
    ctx.globalAlpha = _cartAlpha;
    // Корпус
    ctx.fillStyle = '#6a4a2a';
    ctx.beginPath();
    ctx.moveTo(_cartX - _cartW, _cartY - _cartH);
    ctx.lineTo(_cartX + _cartW, _cartY - _cartH);
    ctx.lineTo(_cartX + _cartW - 2, _cartY - 2);
    ctx.lineTo(_cartX - _cartW + 2, _cartY - 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2a1408'; ctx.lineWidth = 0.9; ctx.stroke();
    // Верхняя кромка
    ctx.strokeStyle = '#4a2a14'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(_cartX - _cartW, _cartY - _cartH);
    ctx.lineTo(_cartX + _cartW, _cartY - _cartH);
    ctx.stroke();
    // Колёса
    const _moving = MINE.cartState === 'exiting' || MINE.cartState === 'entering';
    const _wheelRot = _moving ? NOW / 90 : 0;
    for (const _wx of [_cartX - 5, _cartX + 5]) {
      ctx.beginPath(); ctx.arc(_wx, _cartY, 3, 0, Math.PI*2);
      ctx.fillStyle = '#222'; ctx.fill();
      if (_moving) {
        ctx.save(); ctx.translate(_wx, _cartY); ctx.rotate(_wheelRot);
        ctx.strokeStyle = '#888'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(2, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, 2); ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(_wx, _cartY, 1.2, 0, Math.PI*2);
        ctx.fillStyle = '#666'; ctx.fill();
      }
    }
    // Руда в тележке (только когда выехала и не забрали).
    if (MINE.cartState === 'out' && MINE.ore > 0) {
      const _oreFrac = MINE.ore / getMaxOre();
      const _h = 6 * _oreFrac;
      ctx.fillStyle = '#c08040';
      ctx.beginPath();
      ctx.moveTo(_cartX - _cartW + 1, _cartY - _cartH);
      ctx.lineTo(_cartX - _cartW * 0.6, _cartY - _cartH - _h);
      ctx.lineTo(_cartX, _cartY - _cartH - _h * 0.7);
      ctx.lineTo(_cartX + _cartW * 0.6, _cartY - _cartH - _h);
      ctx.lineTo(_cartX + _cartW - 1, _cartY - _cartH);
      ctx.closePath(); ctx.fill();
      // oreBuff: 1-3 блёстки-точки (1 цикл, без мерцания — экономия)
      const _buffLvl = economy.upgrades.oreBuff || 0;
      if (_buffLvl > 0) {
        ctx.fillStyle = '#ffd040';
        for (let i = 0; i < _buffLvl; i++) {
          ctx.fillRect(_cartX - 4 + i * 3, _cartY - _cartH - _h * 0.5, 1.5, 1.5);
        }
      }
    }
    ctx.restore();
  }

  // Табличка «ШАХТА» — прибита к скале над аркой (перекладина арки
  // доходит до y-60, вершина скалы y-60, табличка y-58..y-46 — на скале).
  // Без кронштейна/верёвочек — единый вид со всеми зданиями.
  const signW = 56, signH = 12;
  const signX = doorCX - signW / 2;
  const signY = y - 58;
  // Полотно таблички
  ctx.fillStyle = '#d9b878';
  ctx.fillRect(signX, signY, signW, signH);
  // Гвоздики по углам
  ctx.fillStyle = '#3a2010';
  ctx.fillRect(signX + 4, signY + 2, 1.2, 1.2);
  ctx.fillRect(signX + signW - 5, signY + 2, 1.2, 1.2);
  ctx.fillRect(signX + 4, signY + signH - 3, 1.2, 1.2);
  ctx.fillRect(signX + signW - 5, signY + signH - 3, 1.2, 1.2);
  // Обводка
  ctx.strokeStyle = '#5a3a18'; ctx.lineWidth = 1.3;
  ctx.strokeRect(signX + 0.5, signY + 0.5, signW - 1, signH - 1);
  // Текст
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillStyle = '#3a2010';
  ctx.fillText('⛏ ШАХТА', signX + signW / 2, signY + signH / 2);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';

  // Счётчик
  _drawSoilLabel('руда: ' + MINE.ore + '/' + getMaxOre(), x + 4, y + 14, {
    color: MINE.ore > 0 ? 'rgba(235,210,155,0.9)' : 'rgba(170,160,145,0.75)',
  });
}


function drawStaging() {
  const x = STAGING.x, y = GROUND_Y;
  const maxShow = Math.min(stagingSticks.length, getMaxStaging());
  // Плотная стопка: толщина 4, шаг 4.2 (зазор 3px читался как «висят»).
  for (let i = 0; i < maxShow; i++) {
    const _ly = y - 3 - i * 4.2;
    ctx.beginPath();
    ctx.moveTo(x - 12, _ly); ctx.lineTo(x + 12, _ly);
    ctx.strokeStyle = WOOD_COLORS[stagingSticks[i]] || '#111';
    ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = 'rgba(60,40,20,0.4)'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(x - 12, _ly); ctx.lineTo(x + 12, _ly); ctx.stroke();
  }
  // palletExpand: паллет шире (24→78px), больше стоек. Лимит гвоздей
  // (architect/palletExpand/nailsStock) — до 80 видимых.
  const _palletLvl = economy.upgrades.palletExpand || 0;
  const _palletW = 24 + _palletLvl * 18;   // 24, 42, 60, 78
  const _plankCount = 3 + _palletLvl;      // 3..6 досок
  const px = PALLET.x, py = GROUND_Y;
  ctx.fillStyle = '#8a6a3a';
  ctx.fillRect(px - _palletW/2, py - 4, _palletW, 4);
  ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 0.8;
  ctx.strokeRect(px - _palletW/2, py - 4, _palletW, 4);
  ctx.strokeStyle = 'rgba(60,40,20,0.6)'; ctx.lineWidth = 0.5;
  for (let i = 1; i < _plankCount; i++) {
    const _lxp = px - _palletW/2 + (_palletW / _plankCount) * i;
    ctx.beginPath();
    ctx.moveTo(_lxp, py - 4);
    ctx.lineTo(_lxp, py);
    ctx.stroke();
  }
  // Дополнительные ножки паллета по краям при прокачке
  if (_palletLvl > 0) {
    for (const _side of [-1, 1]) {
      const _lx = px + _side * (_palletW/2 - 2);
      ctx.fillStyle = '#6a4a20';
      ctx.fillRect(_lx - 1.5, py - 4, 3, 4);
    }
  }
  // Сетка N×M: столбцов и лимит видимых растут с шириной (7→16, лимит
  // до 80, не больше getMaxNails()).
  const _cap = getMaxNails();
  const _maxVis = Math.min(_cap, 20 + _palletLvl * 20);
  const nailShow = Math.min(PALLET.nails, _maxVis);
  const _nailCols = 7 + _palletLvl * 3;
  const _nailSpacing = (_palletW - 4) / _nailCols;
  for (let i = 0; i < nailShow; i++) {
    const nx = px - _palletW/2 + 2 + (i % _nailCols) * _nailSpacing;
    const ny = py - 6 - Math.floor(i / _nailCols) * 4;
    ctx.strokeStyle = '#e0e0e8'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(nx, ny - 2); ctx.lineTo(nx, ny + 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(nx - 1.5, ny - 2); ctx.lineTo(nx + 1.5, ny - 2); ctx.stroke();
  }
}


function drawThrone() {
  const x = throne.x, y = GROUND_Y;
  _drawBuildingShadow(x, y + 2, 38, 6, 0.16);
  ctx.fillStyle = '#7a5a2a';
  ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.lineTo(x + 30, y);
  ctx.lineTo(x + 24, y - 8); ctx.lineTo(x - 24, y - 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#8a6a34';
  ctx.beginPath(); ctx.moveTo(x - 24, y - 8); ctx.lineTo(x + 24, y - 8);
  ctx.lineTo(x + 18, y - 14); ctx.lineTo(x - 18, y - 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a2028';
  ctx.beginPath(); ctx.moveTo(x - 16, y - 14); ctx.lineTo(x + 16, y - 14);
  ctx.lineTo(x + 14, y - 17); ctx.lineTo(x - 14, y - 17);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6a4a25';
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 17); ctx.lineTo(x - 14, y - 46);
  ctx.quadraticCurveTo(x, y - 54, x + 14, y - 46);
  ctx.lineTo(x + 16, y - 17); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#e8b73a';
  ctx.beginPath(); ctx.arc(x, y - 42, 2.5, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(x - 8, y - 32, 1.5, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 8, y - 32, 1.5, 0, Math.PI*2); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#8a6a34';
    ctx.beginPath();
    ctx.moveTo(x + side*16, y - 14); ctx.lineTo(x + side*22, y - 20);
    ctx.lineTo(x + side*22, y - 32); ctx.lineTo(x + side*18, y - 34);
    ctx.lineTo(x + side*16, y - 30); ctx.lineTo(x + side*16, y - 20);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#e8b73a';
    ctx.beginPath(); ctx.arc(x + side*20, y - 33, 2, 0, Math.PI*2); ctx.fill();
  }
}


function drawPit() {
  const cx = PIT.x + PIT.w/2, cy = GROUND_Y, rx = PIT.w/2;
  ctx.save();
  // Обрезаем всё выше линии земли, чтобы яма была «утоплена» в почву.
  ctx.beginPath();
  ctx.rect(cx - rx - 20, GROUND_Y, (rx + 20) * 2, 120);
  ctx.clip();

  ctx.beginPath(); ctx.ellipse(cx, cy, rx + 4, 11, 0, 0, Math.PI*2);
  ctx.fillStyle = '#6a5340'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, 9, 0, 0, Math.PI*2);
  ctx.fillStyle = '#3a2a20'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, cy, rx*0.94, 8, 0, 0, Math.PI*2);
  ctx.fillStyle = '#0a070a'; ctx.fill();
  // Тёмная кайма по краю — читается как отверстие в земле
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 4, 11, 0, 0, Math.PI, false);
  ctx.strokeStyle = 'rgba(20,12,6,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let i = 0; i < pitSticks.length; i++) {
    const p = pitSticks[i];
    const angle = p.ang;
    const len = 18 + (i % 3) * 6;
    const px = cx + Math.cos(angle) * (rx * 0.4);
    const py = cy + Math.sin(angle) * 3;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-len/2, 0); ctx.lineTo(len/2, 0); ctx.stroke();
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(-len/2, 0); ctx.lineTo(len/2, 0); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}


// Слои вместо createRadialGradient (тот в hot-path — дорого на CPU).
// 5-7 плоских fill дают тот же «сферический» объём дешевле по GC.
function _drawOneCherry(cx, cy, r, stemToX, stemToY) {
  // Черешок (рисуем до ягоды — ягода перекроет основание)
  ctx.strokeStyle = '#3a6a20';
  ctx.lineWidth = Math.max(1.2, r * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.4);
  const midX = cx + (stemToX - cx) * 0.35;
  const midY = cy - r * 1.6;
  ctx.quadraticCurveTo(midX, midY, stemToX, stemToY);
  ctx.stroke();

  // Ягода слоями (сферное затенение)
  ctx.beginPath(); ctx.arc(cx, cy, r + 0.9, 0, Math.PI * 2);
  ctx.fillStyle = '#6a0a10'; ctx.fill();          // тёмный контур
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#b81818'; ctx.fill();          // тёмно-красный
  ctx.beginPath(); ctx.arc(cx - r * 0.12, cy - r * 0.12, r * 0.85, 0, Math.PI * 2);
  ctx.fillStyle = '#d82828'; ctx.fill();          // средний
  ctx.beginPath(); ctx.arc(cx - r * 0.28, cy - r * 0.28, r * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = '#f04040'; ctx.fill();          // светлый
  ctx.beginPath(); ctx.arc(cx - r * 0.42, cy - r * 0.42, r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,230,230,0.9)'; ctx.fill(); // блик

  // Пупок сверху и кончик снизу — «вишнёвость»
  ctx.beginPath(); ctx.arc(cx - r * 0.05, cy - r * 0.78, r * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = '#4a0810'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.82, r * 0.10, 0, Math.PI * 2);
  ctx.fillStyle = '#4a0810'; ctx.fill();
}

function _drawCherrySingle(cx, cy, r) {
  const stemTopY = cy - r * 2.4;
  _drawOneCherry(cx, cy, r, cx, stemTopY);
  ctx.fillStyle = '#4a9a3a';
  ctx.beginPath();
  ctx.ellipse(cx + 4, stemTopY + 3, 4.5, 2.2, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a6a20'; ctx.lineWidth = 0.5; ctx.stroke();
}

function _drawCherryPair(cx, cy, r) {
  const dx = r * 1.7;
  const stemTopX = cx;
  const stemTopY = cy - r * 2.2;
  _drawOneCherry(cx - dx, cy, r, stemTopX, stemTopY);
  _drawOneCherry(cx + dx, cy, r, stemTopX, stemTopY);
  // Листик в точке крепления черешков
  ctx.fillStyle = '#4a9a3a';
  ctx.beginPath();
  ctx.ellipse(stemTopX + 4, stemTopY + 3, 4.5, 2.2, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a6a20'; ctx.lineWidth = 0.5; ctx.stroke();
  ctx.fillStyle = '#3a8a2a';
  ctx.beginPath();
  ctx.ellipse(stemTopX - 2, stemTopY + 2, 3, 1.6, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawBuildSite() {
  if (!cherry.collected) {
    const cx = cherry.x, cy = cherry.y;
    if (cherry.ready) {
      // Пульсирующий radial gradient: раньше создавался КАЖДЫЙ кадр, пока
      // вишня готова (ready = долгие периоды). pulse меняется медленно
      // (~2.1с цикл), кэшируем по 24 бакетам — пересборка ~11 раз/сек
      // вместо 60/сек, а визуально неразличимо на такой скорости.
      const pulse = 0.5 + 0.5 * Math.sin(NOW / 340);
      const r = 44 + pulse * 14;
      const _cache = drawBuildSite._cache || (drawBuildSite._cache = {});
      const _pk = 'pulse|' + ((pulse * 24) | 0) + '|' + cx + '|' + cy;
      let g = _cache[_pk];
      if (!g) {
        g = ctx.createRadialGradient(cx, cy, 6, cx, cy, r);
        g.addColorStop(0,   `rgba(255, 230, 130, ${0.35 + pulse * 0.28})`);
        g.addColorStop(0.5, `rgba(255, 170, 60,  ${0.18 + pulse * 0.14})`);
        g.addColorStop(1,   'rgba(255, 140, 40, 0)');
        _cache[_pk] = g;
      }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      // Условие cherry.ready уже снаружи, RNG дёргается только в этом режиме.
      // Комментарий добавлен, чтобы не было соблазна «оптимизировать» порядок.
      if (Math.random() < 0.15) {
        spawnParticles(cx + (Math.random() - 0.5) * 30,
                       cy + (Math.random() - 0.5) * 20, 1,
                       { color: '#ffe080', speed: 0.4, life: 40, gravity: -0.02, size: 1.2 });
      }
    }
    // Рендер группы вишен: 1 ягода — одиночный рендер, 2 — пара с общей
    // точкой крепления черешков. Ягоды висят НИЖЕ точки cy (baseY = cy+16).
    // Внутренний цикл сведён к pre-computed массиву позиций: при count > 20
    // (престиж-накопление) экономим Math.min/Math.ceil на каждый кадр.
    const n = cherry.count;
    const groups = (n + 1) >> 1;               // Math.ceil(n / 2) без Math
    const groupSpacing = 48;
    const totalW = (groups - 1) * groupSpacing;
    const startX = cx - totalW / 2;
    const baseY = cy + 16;
    const r = 9.5;
    for (let g = 0; g < groups; g++) {
      // inGroup === 2, если есть следующая вишня (2g+1 < n), иначе 1.
      const gx = startX + g * groupSpacing;
      if (g * 2 + 1 < n) _drawCherryPair(gx, baseY, r);
      else _drawCherrySingle(gx, baseY, r);
    }
  }
  // Кэш метки стройки: строка 'стройка: NN%' + цвет зависят только от
  // (installed.size, plan.length), а строится она каждый кадр. Кэш на 2
  // поля — при статичном состоянии (нет установки новых балок) экономим
  // конкатенацию + Math.round + тернарник на каждой отрисовке.
  {
    const _instN = installed.size, _planN = plan.length;
    if (drawBuildSite._fracN !== _instN || drawBuildSite._fracP !== _planN) {
      drawBuildSite._fracN = _instN;
      drawBuildSite._fracP = _planN;
      const _frac = _instN / _planN;
      drawBuildSite._fracLabel = 'стройка: ' + Math.round(_frac * 100) + '%';
      drawBuildSite._fracColor = _frac >= 1
        ? 'rgba(170,215,155,0.92)' : 'rgba(240,232,212,0.88)';
    }
    _drawSoilLabel(
      drawBuildSite._fracLabel,
      BUILD.centerX - 70, GROUND_Y + 24,
      {
        font: 'bold 11px system-ui, sans-serif',
        color: drawBuildSite._fracColor,
      }
    );
  }
}


// ── LOD и батчинг установленных балок ─────────────────────────────────
// При полном отдалении все 100–220 установленных балок попадают в VB
// и рисуются с полной геометрией: контур + текстура (волокна, задиры,
// сучки, блик) + армирование (косые штрихи) + трещины + гвозди +
// кристаллизация. Это ~20–40 canvas-операций на балку = 3000–8000
// draw-call за кадр. На телефоне при построенной башне это главный
// узкий профиль рендера (а не update — static-балки early-return).
//
// LOD по camera.scale:
//   high:   s < 0.35 → dot · 0.35 ≤ s < 0.75 → simple · иначе full
//   medium: s < 0.35 → dot · 0.35 ≤ s < 0.95 → simple · иначе full
//   low:    s < 0.40 → dot · иначе simple (текстуры не рисуются вообще)
// Батчинг: вместо 220 beginPath/stroke — N path'ов по числу уникальных
// цветов (обычно 3–6). На отдалении индивидуальные текстуры не
// различимы, поэтому батчинг визуально нейтрален.
function getStickDetail() {
  const lvl = settings._gfxLevel || 'high';
  const s = camera.scale;
  // Пороги full по уровню:
  //   low:    full не включается никогда (только dot/simple).
  //   medium: full не включается никогда. На телефоне даже при MAX_ZOOM
  //           (scale 2.0–2.5) балок в кадре 10–20, и 30–40 draw-call на
  //           каждую = 300–800 → 30 FPS. Текстура/армирование на 5"
  //           экране не читаются, а FPS важнее. Simple всегда.
  //   high:   full при scale > 1.5 (10–15 балок в кадре).
  //   ultra:  full при scale > 0.5 — то есть почти всегда, включая
  //           «средний план» на ноутбуке (scale 0.7–1.0, типичный
  //           автофит). Игрок на ultra должен видеть текстуру,
  //           армирование и трещины — иначе ultra неотличима от low.
  if (lvl === 'low')    return s < 0.40 ? 'dot' : 'simple';
  if (lvl === 'medium') return s < 0.40 ? 'dot' : 'simple';
  if (s < 0.35)         return 'dot';
  // Адаптивный full по размеру башни: при 150+ установленных балках full
  // на среднем плане — это ~150×40 = 6000 canvas-вызовов, и визуально
  // крестики армирования сливаются в шум. Отдаём simple при scale < 0.9;
  // при приближении (scale >= 0.9) full возвращается — детали видны.
  if (installed.size >= 150 && s < 0.9) return 'simple';
  if (lvl === 'ultra')  return s < 0.50 ? 'simple' : 'full';
  return s < 1.5 ? 'simple' : 'full';
}

// Квантование цвета в 6 фиксированных бакетов. Раньше ключ = точный
// s.color, а армированные (mix с серым) и повреждённые (mix с тёмным
// по hp/maxHp) давали уникальный оттенок на каждую балку — до 40-80
// бакетов на построенную башню, то есть 80-160 stroke-вызовов вместо
// нужных 6-12. На отдалении разница между «армированная pine» и
// «армированная oak» в 2px-линию всё равно не видна.
function _stickBucketColor(s) {
  if (s.broken) return '#a8a8a8';
  if (s.location !== 'installed') return '#c8c0b0';
  // Кэш по (reinforced>0, hp-бакет, woodType): установленные балки —
  // до 200 штук, каждая считала 3 parseInt + hex-склейку на КАЖДЫЙ кадр
  // (даже когда цвет не менялся). hp-бакет = 2 при hp>=99%, 1 при
  // hp>=50%, 0 иначе — меняется только при ударе, дальше цвет стабилен.
  const reinf = s.reinforced > 0 ? 1 : 0;
  const hpBucket = s.maxHp > 0
    ? (s.hp >= s.maxHp * 0.99 ? 2 : (s.hp >= s.maxHp * 0.5 ? 1 : 0))
    : 2;
  const wt = s.woodType === 'pine' ? 0 : (s.woodType === 'oak' ? 1 : (s.woodType === 'birch' ? 2 : 3));
  const _key = (reinf << 4) | (hpBucket << 2) | wt;
  if (s._bucketKey === _key) return s._bucketColor;
  s._bucketKey = _key;
  const base = s.reinforced > 0 ? '#8a8a95' : (WOOD_COLORS[s.woodType] || '#c9a06a');
  if (hpBucket === 2) { s._bucketColor = base; return base; }
  const darkMul = hpBucket === 1 ? 0.75 : 0.5;
  const c = base.replace('#', '');
  const r = Math.round(parseInt(c.substr(0, 2), 16) * darkMul);
  const g = Math.round(parseInt(c.substr(2, 2), 16) * darkMul);
  const b = Math.round(parseInt(c.substr(4, 2), 16) * darkMul);
  s._bucketColor = `rgb(${r},${g},${b})`;
  return s._bucketColor;
}

function drawSticksSimple(detail) {
  const vb = VB;
  const margin = detail === 'dot' ? 50 : 80;
  const buckets = new Map();
  // Брёвна (kind === 'log') — отдельно от батчинга. Иначе на low/medium
  // _stickBucketColor возвращает #c8c0b0 для всего fallen (серый), и
  // срубленное дерево выглядит серой линией 3px вместо толстого бревна
  // цвета породы. Логи рисуются с толщиной 6 и родным цветом.
  const logs = [];
  const n = sticks.length;
  for (let i = 0; i < n; i++) {
    const s = sticks[i];
    if (s.location === 'dissolved') continue;
    if (s.cx < vb.x0 - margin || s.cx > vb.x1 + margin) continue;
    if (s.cy < vb.y0 - margin || s.cy > vb.y1 + margin) continue;
    if (s.kind === 'log') { logs.push(s); continue; }
    const color = _stickBucketColor(s);
    const key = (s.location === 'installed' ? 'i:' : 'd:') + color;
    let arr = buckets.get(key);
    if (!arr) buckets.set(key, arr = []);
    arr.push(s);
  }
  // Логи — индивидуально. Цвет из s.color (LOG_COLORS), толщина 6.
  for (let i = 0; i < logs.length; i++) {
    const s = logs[i];
    ctx.beginPath();
    ctx.moveTo(s.p1.x, s.p1.y);
    ctx.lineTo(s.p2.x, s.p2.y);
    ctx.strokeStyle = s.color || '#8b5a2b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,40,20,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s.p1.x, s.p1.y);
    ctx.lineTo(s.p2.x, s.p2.y);
    ctx.stroke();
  }
  for (const [key, arr] of buckets) {
    const color = key.slice(2);
    const isInstalled = key[0] === 'i';
    ctx.beginPath();
    ctx.lineWidth = isInstalled ? 4 : 3;
    ctx.lineCap = 'round';
    const _len = arr.length;
    for (let k = 0; k < _len; k++) {
      const s = arr[k];
      ctx.moveTo(s.p1.x, s.p1.y);
      ctx.lineTo(s.p2.x, s.p2.y);
    }
    ctx.strokeStyle = color;
    ctx.stroke();
    if (detail === 'simple') {
      ctx.strokeStyle = 'rgba(60,40,20,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

// ── Chunked layer для установленных балок ────────────────────────────
// Установленные балки статичны (нет sway, как у деревьев; p1/p2 меняются
// только через syncEndpoints). Их можно нарисовать 1 раз в offscreen и
// рисовать 1 drawImage. При 200 installed — 3-8 чанков × 1 drawImage
// = 3-8 canvas-вызовов вместо 200×30 = 6000.
//
// Live-рендер включается только при camera.scale ≥ 1.2 (в кадре тогда
// 20-30 балок, полноценный full — быстро и чётко без мыла). При
// scale < 1.2 — drawImage: offscreen в _DPR×world-pixel, экран в
// scale×_DPR — при scale 0.5-1.0 идёт downscale (чётко), при 1.0-1.2
// upscale 1.2× — на 2-4px контурах незаметно.
//
// Chunk = 4 этажа. Инвалидация — invalidateStickChunk(s) на любое
// изменение installed-стика (install / damageStick / collapseAbove /
// ремонт инженера / покупка stickHp+sturdyBuild+reinforcedBeams).
const _stickChunks = [];
const _stickChunksConfig = { floors: 0, baseCols: 0, dpr: 0 };
const STICK_CHUNK_FLOORS = 4;

function _ensureStickChunks() {
  const floors = BUILD_CONFIG.floors;
  const baseCols = BUILD_CONFIG.baseCols;
  const dpr = _DPR;
  const cfg = _stickChunksConfig;
  const sameLayout = _stickChunks.length > 0
                  && cfg.floors === floors && cfg.baseCols === baseCols;
  if (sameLayout && cfg.dpr === dpr) return;
  // Сменился только DPR (maybeAdjustDpr 1.5↔2.0 при zoom) — resize canvas
  // на месте. canvas.width=x уже чистит содержимое, context (ch.cx)
  // переиспользуется. Раньше пересоздание canvas × N каждые ~0.5 сек
  // при активном zoom — заметный GC-мусор.
  if (sameLayout) {
    cfg.dpr = dpr;
    for (const ch of _stickChunks) {
      ch.canvas.width  = Math.max(1, Math.ceil(ch.w * dpr));
      ch.canvas.height = Math.max(1, Math.ceil(ch.h * dpr));
      ch.dirty = true;
    }
    return;
  }
  // floors/baseCols изменились — пересоздать полностью.
  cfg.floors = floors; cfg.baseCols = baseCols; cfg.dpr = dpr;
  // +1 сверху на пик-балки (h/d уходят выше GROUND_Y - floors*STICK_LEN).
  const count = Math.ceil(floors / STICK_CHUNK_FLOORS) + 1;
  const halfW = 160 + baseCols * STICK_LEN * 1.3;
  const chunkW = Math.ceil(halfW * 2);
  const chunkH = Math.ceil(STICK_CHUNK_FLOORS * STICK_LEN + 100);
  _stickChunks.length = 0;
  for (let i = 0; i < count; i++) {
    const y1 = GROUND_Y - i * STICK_CHUNK_FLOORS * STICK_LEN;
    const y0 = y1 - chunkH;
    const c = document.createElement('canvas');
    c.width  = Math.max(1, Math.ceil(chunkW * dpr));
    c.height = Math.max(1, Math.ceil(chunkH * dpr));
    _stickChunks.push({
      canvas: c, cx: c.getContext('2d'),
      x0: BUILD.centerX - chunkW / 2, y0, y1,
      w: chunkW, h: chunkH, dirty: true,
    });
  }
}

function _markAllStickChunksDirty() {
  for (const ch of _stickChunks) ch.dirty = true;
}

// Единственная точка инвалидации per-stick. Вызывается из install(),
// damageStick(), collapseAbove(), tickEngineer-ремонта.
function invalidateStickChunk(s) {
  // Топология installed изменилась (установка / разрушение / ремонт) —
  // слоты, которые были недостижимы, могли стать доступными (или
  // наоборот). Сбрасываем метки — строители перепроверят.
  if (typeof _clearUnreachableSlots === 'function') _clearUnreachableSlots();
  if (!s || _stickChunks.length === 0) return;
  const idx = Math.floor((GROUND_Y - s.cy) / (STICK_CHUNK_FLOORS * STICK_LEN));
  if (idx >= 0 && idx < _stickChunks.length) _stickChunks[idx].dirty = true;
}

function _renderStickChunk(ch) {
  const cx = ch.cx;
  const dpr = _stickChunksConfig.dpr;
  cx.setTransform(1, 0, 0, 1, 0, 0);
  cx.clearRect(0, 0, ch.canvas.width, ch.canvas.height);
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.translate(-ch.x0, -ch.y0);
  // ctx НЕ подменяется: cx передаётся в s.draw(_chVb, cx) параметром.
  // VB → _chVb, _lastFont не нужен (Stick.draw не ставит font). _chVb
  // кэшируется на функции — не аллоцируется на каждый чанк.
  const _chVb = _renderStickChunk._vb
    || (_renderStickChunk._vb = { x0: 0, y0: 0, x1: 0, y1: 0 });
  _chVb.x0 = ch.x0; _chVb.y0 = ch.y0;
  _chVb.x1 = ch.x0 + ch.w; _chVb.y1 = ch.y0 + ch.h;
  // try/finally обязателен: исключение в s.draw() оставило бы флаг true,
  // и трещины перестали бы рисоваться во всех чанках (overlay тоже).
  Stick._suppressCracks = true;
  try {
    const _n = sticks.length;
    for (let i = 0; i < _n; i++) {
      const s = sticks[i];
      if (s.location !== 'installed') continue;
      if (s.cy < ch.y0 - 40 || s.cy > ch.y1 + 40) continue;
      s.draw(_chVb, cx);
    }
  } finally {
    Stick._suppressCracks = false;
  }
  ch.dirty = false;
}

// ── Трещины на повреждённых installed-балках (chunked-режим) ─────────
// Рисуются ПОВЕРХ drawImage чанков. В чанке балки «чистые»
// (Stick._suppressCracks), поэтому единственный источник трещин —
// этот overlay. Стоимость: 5-20 повреждённых балок × 1 path + 1 stroke
// = 5-20 strokes/кадр. Никакой инвалидации чанка на удар.
//
// Формула совпадает со Stick.draw: количество трещин по hp, длина по
// толщине балки. Геометрия (dx/dy/ux/uy/perp) — из syncEndpoints.
function drawInstalledCracksOverlay() {
  const vb = VB;
  const baseMaxHp = 1 + (economy.upgrades.stickHp || 0)
                     + (economy.upgrades.sturdyBuild || 0);
  // Батчинг: все трещины в 1 beginPath + 1 stroke (было 5-20). Пульсирующие
  // (hp < 25%) собираются в массив и рисуются отдельным stroke поверх —
  // обычно 1-3 балки в кадре, читается как «сейчас рухнет».
  ctx.strokeStyle = 'rgba(15, 8, 3, 0.78)';
  ctx.lineWidth = 0.55;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  const _pulsing = drawInstalledCracksOverlay._buf
                   || (drawInstalledCracksOverlay._buf = []);
  _pulsing.length = 0;
  for (const s of installed.values()) {
    if (s.cx < vb.x0 - 80 || s.cx > vb.x1 + 80) continue;
    if (s.cy < vb.y0 - 80 || s.cy > vb.y1 + 80) continue;
    let needCracks;
    if (s.reinforced === 0) {
      needCracks = s.hp < s.maxHp;
    } else {
      // Армированные: трещины только когда покрытие сбито ПОЛНОСТЬЮ
      // и по обнажённой балке уже прилетел удар (hp < baseMaxHp).
      // effLvl = reinforced - ceil(dmg/2) — та же формула, что в draw.
      const damage = Math.max(0, s.maxHp - s.hp);
      const effLvl = Math.max(0, s.reinforced - Math.ceil(damage / 2));
      needCracks = effLvl === 0 && s.hp < baseMaxHp;
    }
    if (!needCracks) continue;
    const hpFrac = s.maxHp > 0 ? s.hp / s.maxHp : 1;
    if (hpFrac < 0.25) _pulsing.push(s);
    const dmg = 1 - s.hp / Math.max(1, s.maxHp);
    const n = Math.min(4, Math.ceil(dmg * 4) + 1);
    const dx = s._dx, dy = s._dy;
    const ux = s._ux, uy = s._uy;
    const perpX = s._px, perpY = s._py;
    const len = Math.min(s.thickness * 0.9, 4.2);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const cx = s.p1.x + dx * t;
      const cy = s.p1.y + dy * t;
      const sgn = (i % 2) ? 1 : -1;
      ctx.moveTo(cx - perpX * len * 0.55 + ux * 0.5 * sgn,
                 cy - perpY * len * 0.55 + uy * 0.5 * sgn);
      ctx.lineTo(cx + perpX * len * 0.20 + ux * 1.2 * sgn,
                 cy + perpY * len * 0.20 + uy * 1.2 * sgn);
      ctx.lineTo(cx + perpX * len * 0.55 - ux * 0.4 * sgn,
                 cy + perpY * len * 0.55 - uy * 0.4 * sgn);
    }
  }
  ctx.stroke();
  // Пульсация hp < 25%: красная обводка по геометрии балки. alpha-pulse
  // 0.05..0.65 (sin NOW/200). 1 stroke на все пульсирующие балки.
  if (_pulsing.length > 0) {
    const pulse = 0.35 + 0.30 * Math.sin(NOW / 200);
    ctx.strokeStyle = `rgba(220,30,30,${pulse})`;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < _pulsing.length; i++) {
      const s = _pulsing[i];
      ctx.moveTo(s.p1.x, s.p1.y);
      ctx.lineTo(s.p2.x, s.p2.y);
    }
    ctx.stroke();
  }
}

function drawSticksFrame() {
  if (camera.scale < 1.2) {
    _ensureStickChunks();
    // Пересобрать ОДИН dirty-чанк за кадр. При масс-хите (5 чанков ×
    // ~800 ops = 4000 в кадр) FPS-спайк. При 60 fps 5 чанков растянутся
    // на 5 кадров (~80 мс) — визуально незаметно (dirty → 1 кадр → готов).
    // Чанк, который dirty, в этом же кадре показывается старым drawImage
    // (внутри if dirty — остался от прошлой сборки, чуть «устаревший»
    // на 1 кадр — незаметно на статичной башне).
    for (const ch of _stickChunks) {
      if (ch.dirty) { _renderStickChunk(ch); break; }
    }
    for (const ch of _stickChunks) {
      if (ch.y1 < VB.y0 - 40 || ch.y0 > VB.y1 + 40) continue;
      if (ch.x0 + ch.w < VB.x0 - 40 || ch.x0 > VB.x1 + 40) continue;
      ctx.drawImage(ch.canvas, ch.x0, ch.y0, ch.w, ch.h);
    }
    // Трещины поверх чанков — единственный источник «повреждения» в
    // chunked-режиме (в чанке балки чистые, Stick._suppressCracks).
    // 1-4 path на 5-20 балок = дешевле перерисовки чанка на каждый удар.
    drawInstalledCracksOverlay();
    // Не-installed балки (falling/ground/carried) — per-stick. Их 5-30,
    // full дешёвый и не подменяет чанк.
    for (let i = 0; i < sticks.length; i++) {
      const s = sticks[i];
      if (s.location === 'installed' || s.location === 'dissolved') continue;
      s.draw();
    }
    return;
  }
  // Live path: zoom >= 1.2 — в кадре 20-30 балок.
  const detail = getStickDetail();
  if (detail === 'full') {
    const n = sticks.length;
    for (let i = 0; i < n; i++) sticks[i].draw();
    return;
  }
  drawSticksSimple(detail);
}

function drawPlayer() {
  const x = player.x;
  const baseY = GROUND_Y - 3;
  drawUnitShadow(x, GROUND_Y - 1, 10, 2.5);
  // ── Тренога: пятаки → ножки → распорки → шея → шарнир. ──────────────
  ctx.fillStyle = '#2a1a0a';
  ctx.beginPath(); ctx.ellipse(x - 9, GROUND_Y - 1, 3, 1.2, 0, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 9, GROUND_Y - 1, 3, 1.2, 0, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x,     GROUND_Y - 1, 2.5, 1, 0, 0, Math.PI*2); ctx.fill();
  // Ножки
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 9, GROUND_Y - 2); ctx.lineTo(x - 4, baseY - 10);
  ctx.moveTo(x + 9, GROUND_Y - 2); ctx.lineTo(x + 4, baseY - 10);
  ctx.moveTo(x,     GROUND_Y - 2); ctx.lineTo(x,     baseY - 11);
  ctx.stroke();
  // Светлая полоса вдоль левой ножки — объём
  ctx.strokeStyle = 'rgba(120,90,60,0.5)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 8, GROUND_Y - 3); ctx.lineTo(x - 4, baseY - 9);
  ctx.stroke();
  // Распорки между ножками — «жёсткость» треноги
  ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 7, GROUND_Y - 6); ctx.lineTo(x + 7, GROUND_Y - 6);
  ctx.moveTo(x - 5, baseY - 4);    ctx.lineTo(x + 5, baseY - 4);
  ctx.stroke();
  // Шея турели — вертикальная стойка от треноги к кожуху
  ctx.fillStyle = '#3a3a45';
  ctx.fillRect(x - 2, baseY - 15, 4, 6);
  ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = 0.6;
  ctx.strokeRect(x - 2, baseY - 15, 4, 6);
  // Шарнир — металлический цилиндр на шее
  ctx.beginPath(); ctx.arc(x, baseY - 12, 3.5, 0, Math.PI*2);
  ctx.fillStyle = '#5a5a65'; ctx.fill();
  ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, baseY - 12, 1.2, 0, Math.PI*2);
  ctx.fillStyle = '#a0a0b0'; ctx.fill();
  const worldMouse = screenToWorld(mouseX, mouseY);
  const ang = Math.atan2(worldMouse.y - (baseY - 16), worldMouse.x - x);
  ctx.save();
  ctx.translate(x, baseY - 16);
  ctx.rotate(ang);
  // ── Поворотный кожух турели ────────────────────────────────────────
  // Металл, вращается вместе с оружием. Оружие рисуется поверх — ствол
  // выходит из центра. Раньше оружие «висело» без опоры.
  ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI*2);
  ctx.fillStyle = '#4a4a55'; ctx.fill();
  ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = 1.2; ctx.stroke();
  // Рёбра-полосы (2 вертикальные)
  ctx.strokeStyle = 'rgba(90,90,105,0.7)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-4, -6); ctx.lineTo(-4, 6);
  ctx.moveTo(4, -6);  ctx.lineTo(4, 6);
  ctx.stroke();
  // Блик сверху-слева (объём)
  ctx.strokeStyle = 'rgba(180,190,210,0.55)'; ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, -Math.PI * 0.75, -Math.PI * 0.25);
  ctx.stroke();
  // 2 болта крепления снизу-сбоку
  ctx.fillStyle = '#8a8a95';
  ctx.beginPath(); ctx.arc(-3.5, 4, 0.9, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc( 3.5, 4, 0.9, 0, Math.PI*2); ctx.fill();
  // LOD оружия не используем: игрок один в кадре, ~100 draw-call на фоне
  // тысяч балок — шум, а «плоская палка» заметна сразу при приближении.
  const wlvl = economy.upgrades.weapon || 0;
  const wpn = WEAPON_LEVELS[wlvl];
  if (wpn.kind === 'rock') {
    // ── Рогатка ─────────────────────────────────────────────────────────
    ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(11, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, 0); ctx.lineTo(12, -7);
    ctx.moveTo(8, 0); ctx.lineTo(12, 7);
    ctx.stroke();
    // прожилки дерева
    ctx.strokeStyle = 'rgba(40,20,5,0.5)'; ctx.lineWidth = 0.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(2, -1 + i);
      ctx.lineTo(10, -1 + i);
      ctx.stroke();
    }
    // кожаная петля
    ctx.fillStyle = '#6a3a1a';
    ctx.beginPath();
    ctx.ellipse(12, 0, 3.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a1405'; ctx.lineWidth = 0.7; ctx.stroke();
    // камень
    ctx.beginPath(); ctx.arc(14, 0, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#6a5a4a'; ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,5,0.7)'; ctx.lineWidth = 0.5; ctx.stroke();
  } else if (wpn.kind === 'arrow') {
    // ── Лук ─────────────────────────────────────────────────────────────
    ctx.strokeStyle = '#6a4020'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(5, 0, 10, -Math.PI * 0.6, Math.PI * 0.6, false);
    ctx.stroke();
    // прожилка дуги
    ctx.strokeStyle = 'rgba(40,20,5,0.5)'; ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(5, 0, 10, -Math.PI * 0.55, Math.PI * 0.55, false);
    ctx.stroke();
    // тетива
    ctx.strokeStyle = '#e8e0c0'; ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(5 + Math.cos(-Math.PI * 0.6) * 10, Math.sin(-Math.PI * 0.6) * 10);
    ctx.lineTo(5 + Math.cos(Math.PI * 0.6) * 10, Math.sin(Math.PI * 0.6) * 10);
    ctx.stroke();
    // древко
    ctx.strokeStyle = '#8a5a28'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(18, 0); ctx.stroke();
    // наконечник
    ctx.fillStyle = '#3a3a45';
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(15, -2.5); ctx.lineTo(15, 2.5);
    ctx.closePath(); ctx.fill();
    // оперение
    ctx.fillStyle = '#c04040';
    ctx.beginPath();
    ctx.moveTo(6, 0); ctx.lineTo(9, -2); ctx.lineTo(9, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, 0); ctx.lineTo(9, 2); ctx.lineTo(9, 0); ctx.closePath(); ctx.fill();
  } else if (wpn.kind === 'bolt') {
    // ── Арбалет ─────────────────────────────────────────────────────────
    ctx.fillStyle = '#5a3a20';
    ctx.fillRect(-2, -3, 16, 6);
    // дуги из металла
    ctx.strokeStyle = '#4a4a55'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, -10); ctx.lineTo(8, 0); ctx.lineTo(4, 10);
    ctx.stroke();
    ctx.strokeStyle = '#8a8a95'; ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(4, -10); ctx.lineTo(8, 0); ctx.lineTo(4, 10);
    ctx.stroke();
    // блок-ролик
    ctx.beginPath(); ctx.arc(8, 0, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#6a6a75'; ctx.fill();
    ctx.strokeStyle = '#2a2a35'; ctx.lineWidth = 0.5; ctx.stroke();
    // болт
    ctx.strokeStyle = '#3a3a42'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(22, 0); ctx.stroke();
    ctx.fillStyle = '#d8d8e0';
    ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(21, -1.8); ctx.lineTo(21, 1.8);
    ctx.closePath(); ctx.fill();
    // текстура ложи
    ctx.strokeStyle = 'rgba(30,15,5,0.5)'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(12, 0); ctx.stroke();
  } else if (wpn.kind === 'bullet') {
    // ── Пистолет ────────────────────────────────────────────────────────
    ctx.fillStyle = '#2a2a32';
    ctx.fillRect(0, -3.5, 14, 7);
    // блик ствола
    ctx.fillStyle = 'rgba(140,150,170,0.55)';
    ctx.fillRect(1, -3.2, 12, 1.2);
    // дуло
    ctx.fillStyle = '#1a1a22';
    ctx.fillRect(14, -2.5, 5, 5);
    // рукоять
    ctx.fillStyle = '#1a1a22';
    ctx.beginPath();
    ctx.moveTo(2, 3); ctx.lineTo(6, 3); ctx.lineTo(5, 10); ctx.lineTo(1, 10);
    ctx.closePath(); ctx.fill();
    // насечка
    ctx.strokeStyle = 'rgba(80,80,95,0.7)'; ctx.lineWidth = 0.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(1.5 + i * 0.3, 4.5 + i * 1.5);
      ctx.lineTo(5.5 - i * 0.3, 4.5 + i * 1.5);
      ctx.stroke();
    }
    // спусковая скоба
    ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(4, 3.5, 2.5, 0, Math.PI); ctx.stroke();
    // прицел
    ctx.fillStyle = '#333';
    ctx.fillRect(11, -4.5, 1.2, 1.2);
  } else if (wpn.kind === 'tracer') {
    // ── Автомат ─────────────────────────────────────────────────────────
    ctx.fillStyle = '#2a2a30';
    ctx.fillRect(0, -4, 22, 8);
    ctx.fillStyle = '#4a4a55';
    ctx.fillRect(2, -3.5, 18, 7);
    // верхняя планка
    ctx.fillStyle = '#1a1a22';
    ctx.fillRect(3, -5, 14, 1.5);
    ctx.strokeStyle = '#4a4a55'; ctx.lineWidth = 0.4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(4 + i * 2.5, -5);
      ctx.lineTo(4 + i * 2.5, -3.5);
      ctx.stroke();
    }
    // дуло
    ctx.fillStyle = '#161620';
    ctx.fillRect(22, -2, 5, 4);
    // коллиматор
    ctx.fillStyle = '#333';
    ctx.fillRect(8, -7, 6, 2.5);
    ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = 0.5;
    ctx.strokeRect(8, -7, 6, 2.5);
    ctx.fillStyle = 'rgba(80,180,200,0.75)';
    ctx.fillRect(13, -6.7, 0.8, 1.8);
    // магазин
    ctx.fillStyle = '#1a1a22';
    ctx.fillRect(5, 3, 5, 9);
    ctx.strokeStyle = 'rgba(90,90,105,0.6)'; ctx.lineWidth = 0.4;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(5, 4 + i * 2);
      ctx.lineTo(10, 4 + i * 2);
      ctx.stroke();
    }
    // рукоять
    ctx.fillStyle = '#1a1a22';
    ctx.beginPath();
    ctx.moveTo(-1, 3); ctx.lineTo(3, 3); ctx.lineTo(2, 11); ctx.lineTo(-2, 11);
    ctx.closePath(); ctx.fill();
    // энергетическая пульсация (прокачанное состояние)
    if (wlvl >= 3) {
      const pulse = 0.4 + 0.4 * Math.sin(NOW / 300);
      ctx.strokeStyle = `rgba(140,220,255,${pulse})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(2, -4, 1.8, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (wpn.kind === 'rocketplayer') {
    // ── Ракетница ───────────────────────────────────────────────────────
    ctx.fillStyle = '#3a4a3a';
    ctx.fillRect(-3, -7, 30, 14);
    ctx.fillStyle = '#5a6a5a';
    ctx.fillRect(0, -6, 25, 12);
    // блик на трубе
    ctx.fillStyle = 'rgba(180,220,180,0.35)';
    ctx.fillRect(1, -5.5, 23, 2);
    ctx.strokeStyle = '#1a2a1a'; ctx.lineWidth = 1;
    ctx.strokeRect(-3, -7, 30, 14);
    // передний колпак
    ctx.fillStyle = '#2a2a30';
    ctx.fillRect(27, -5.5, 5, 11);
    // дуло
    ctx.beginPath(); ctx.arc(32, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#1a1a20'; ctx.fill();
    ctx.strokeStyle = '#0a0a10'; ctx.lineWidth = 0.8; ctx.stroke();
    // кончик ракеты
    ctx.beginPath(); ctx.arc(32, 0, 2, 0, Math.PI * 2);
    ctx.fillStyle = '#c04020'; ctx.fill();
    ctx.beginPath(); ctx.arc(31, -0.8, 0.7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,200,150,0.6)'; ctx.fill();
    // прицел
    ctx.fillStyle = '#1a1a22';
    ctx.fillRect(6, -9, 8, 2.5);
    ctx.fillStyle = 'rgba(120,240,120,0.75)';
    ctx.fillRect(12, -8.7, 1, 1.8);
    // боковая рукоять
    ctx.fillStyle = '#1a1a22';
    ctx.fillRect(4, 7, 6, 5);
    // задник
    ctx.fillStyle = '#2a2a30';
    ctx.fillRect(-6, -6, 5, 12);
    // тепловое свечение дула
    const hg = 0.35 + 0.30 * Math.sin(NOW / 380);
    ctx.fillStyle = `rgba(255,140,60,${hg * 0.5})`;
    ctx.beginPath(); ctx.arc(32, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // ── Ящик боекомплекта слева от треноги: корпус, крышка, замок, патроны. ──
  {
    const bx = x - 26, by = GROUND_Y - 1;
    // Корпус
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(bx, by - 14, 14, 14);
    ctx.strokeStyle = '#2a1408'; ctx.lineWidth = 1;
    ctx.strokeRect(bx, by - 14, 14, 14);
    // Вертикальные полосы досок
    ctx.strokeStyle = 'rgba(40,20,5,0.5)'; ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(bx + 4, by - 13);  ctx.lineTo(bx + 4, by - 1);
    ctx.moveTo(bx + 10, by - 13); ctx.lineTo(bx + 10, by - 1);
    ctx.stroke();
    // Крышка
    ctx.fillStyle = '#7a4a25';
    ctx.fillRect(bx - 1, by - 16, 16, 3);
    ctx.strokeStyle = '#2a1408'; ctx.lineWidth = 0.7;
    ctx.strokeRect(bx - 1, by - 16, 16, 3);
    // Замок
    ctx.fillStyle = '#a0a0b0';
    ctx.fillRect(bx + 6, by - 9, 2.5, 3);
    ctx.strokeStyle = '#3a3a45'; ctx.lineWidth = 0.4;
    ctx.strokeRect(bx + 6, by - 9, 2.5, 3);
    // 3 патрона рядом с ящиком (на земле)
    ctx.fillStyle = '#d8d8e0';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(bx + 3 + i * 3, by - 2, 1.5, 2);
    }
  }
}


function drawExplosions() {
  const now = NOW;
  for (let i = bossExplosions.length - 1; i >= 0; i--) {
    const e = bossExplosions[i];
    const age = now - e.born;
    const dur = e.isLaser ? 300 : 500;
    if (age > dur) { bossExplosions.splice(i, 1); continue; }
    const t = age / dur;
    if (e.isLaser) {
      ctx.strokeStyle = `rgba(150,100,255,${(1-t)*0.9})`;
      ctx.lineWidth = 6 * (1 - t*0.5);
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.toX, e.toY); ctx.stroke();
      ctx.strokeStyle = `rgba(220,200,255,${(1-t)*0.9})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.toX, e.toY); ctx.stroke();
    } else {
      const r = e.r * (0.4 + t * 0.8);
      const g = ctx.createRadialGradient(e.x, e.y, r * 0.1, e.x, e.y, r);
      g.addColorStop(0, `rgba(255,240,180,${0.8 * (1-t)})`);
      g.addColorStop(0.5, `rgba(255,140,40,${0.6 * (1-t)})`);
      g.addColorStop(1, `rgba(120,30,10,0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI*2); ctx.fill();
    }
  }
}

let fpsAccum = 0, fpsFrames = 0, lastFps = 60;
function drawHUD() {
  ctx.save();
  ctx.setTransform(_DPR, 0, 0, _DPR, 0, 0);
  const panelX = 14, panelY = 22, panelW = 230, panelH = 108;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.strokeStyle = 'rgba(180,180,200,0.6)';
  ctx.lineWidth = 1;
  roundRect(ctx, panelX, panelY, panelW, panelH, 12);
  ctx.fill(); ctx.stroke();
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#5a6a7a';
  if (wave.active) {
    // Счётчик вместо filter: убирает аллокацию массива на каждом кадре,
    // пока волна активна. Тот же результат, нулевой мусор для GC.
    let _aliveTris = 0;
    for (let _ti = 0; _ti < triangles.length; _ti++) if (triangles[_ti].alive) _aliveTris++;
    const remaining = wave.toSpawn + _aliveTris;
    ctx.fillText('⚔ ВОЛНА #' + wave.num, panelX + 12, panelY + 22);
    ctx.fillStyle = '#b04040';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('Осталось: ' + remaining, panelX + 12, panelY + 42);
  } else {
    ctx.fillText('Следующая волна', panelX + 12, panelY + 22);
    ctx.fillStyle = '#4a8a3a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(Math.ceil(wave.countdown / 60) + ' с', panelX + 12, panelY + 42);
  }
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#7a8a9a';
  ctx.fillText('этажей: ' + BUILD_CONFIG.floors + '   колонн: ' + BUILD_CONFIG.baseCols, panelX + 12, panelY + 62);
  // Кэш имени оружия по wlvl: строка строится только при покупке
  // оружия, не каждый кадр.
  {
    const _wl = economy.upgrades.weapon || 0;
    if (drawHUD._wpnLvl !== _wl) {
      drawHUD._wpnLvl = _wl;
      drawHUD._wpnLabel = 'оружие: ' + WEAPON_LEVELS[_wl].name;
    }
    ctx.fillText(drawHUD._wpnLabel, panelX + 12, panelY + 78);
  }
  if (settings.showFPS) {
    const text = `FPS: ${Math.round(lastFps)}`;
    ctx.font = '11px system-ui, sans-serif';
    const pad = 8, lineH = 14;
    // Кэш measureText по тексту: FPS-строка меняется раз в 20 кадров,
    // measureText — заметно дороже сравнения строк.
    let maxW;
    if (drawHUD._fpsText === text && drawHUD._fpsW !== undefined) {
      maxW = drawHUD._fpsW;
    } else {
      maxW = ctx.measureText(text).width;
      drawHUD._fpsText = text;
      drawHUD._fpsW = maxW;
    }
    const boxW = maxW + pad * 2;
    const boxH = lineH + pad * 2;
    // На мобиле нижний-правый угол занят #bottomPanel (44px-кнопки в
    // column-reverse + env(safe-area)). FPS перекрывался панелью.
    // Переносим вниз-слева, на 50px выше — над #currencies (на ≤620px
    // bottom:10 left:10, высота ~26px). Запас 14px между блоками.
    let boxX, boxY;
    if (typeof _isMobileCoarse !== 'undefined' && _isMobileCoarse) {
      boxX = 10;
      boxY = H - boxH - 50;
    } else {
      boxX = W - boxW - 12;
      boxY = H - boxH - 12;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    roundRect(ctx, boxX, boxY, boxW, boxH, 6);
    ctx.fill();
    ctx.fillStyle = '#d8d8e0';
    ctx.textAlign = 'left';
    ctx.fillText(text, boxX + pad, boxY + pad + 11);
  }
  if (boss && boss.alive) {
    ctx.fillStyle = '#b04040';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('⚠ БОСС: ' + (boss.name || 'БОСС'), 20, 122);
  }
  if (victory) {
    const age = NOW - victory.time;
    const fade = Math.min(1, age / 800);
    ctx.fillStyle = 'rgba(255, 245, 200,' + (0.35 * fade) + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(120,80,20,' + fade + ')';
    ctx.fillText('КОРОЛЬ ЗАБРАЛ ВИШЕНКУ!', W / 2, H / 2 - 40);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(80,60,20,' + fade + ')';
    ctx.fillText('Нажмите 🔄 для новой башни', W / 2, H / 2 + 4);
    ctx.textAlign = 'start';
  }
  if (paused && !menuOpen && !victory) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⏸ ПАУЗА', W / 2, H / 2);
    ctx.textAlign = 'start';
  }
  ctx.restore();
}

function drawPlanOverlay() {
  if (!settings.showPlan) return;
  ctx.save();
  // Индексированный for — plan может быть длинным (десятки слотов), а
  // рендер идёт каждый кадр при settings.showPlan.
  const _planLen = plan.length;
  for (let i = 0; i < _planLen; i++) {
    const slot = plan[i];
    if (installed.has(i)) continue;
    ctx.beginPath();
    const dx = Math.cos(slot.angle)*slot.length/2;
    const dy = Math.sin(slot.angle)*slot.length/2;
    ctx.moveTo(slot.x-dx, slot.y-dy);
    ctx.lineTo(slot.x+dx, slot.y+dy);
    ctx.strokeStyle = slot.type === 'v' ? 'rgba(80,180,80,0.4)'
                    : slot.type === 'h' ? 'rgba(80,80,220,0.4)'
                    : slot.type === 'd' ? 'rgba(220,80,80,0.4)'
                    : 'rgba(180,180,80,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}


// Кэш vignette-градиента: зависит только от W/H, пересоздаётся при resize.
// Раньше создавался каждый кадр — 60 аллокаций/сек лишних.
let _vignetteCache = { key: '', grad: null };
function drawVignette() {
  // Мобилка: vignette — это ещё один full-screen alpha-fill поверх
  // sky+ambientTint. На 375×667×DPR1.5 ≈ 843k пикселей alpha-blend
  // каждый кадр. Визуально на 5" экране почти не читается — отключаем.
  if (typeof _isMobileCoarse !== 'undefined' && _isMobileCoarse) return;
  ctx.save();
  ctx.setTransform(_DPR, 0, 0, _DPR, 0, 0);
  const key = W + 'x' + H;
  let g;
  if (_vignetteCache.key === key && _vignetteCache.grad) {
    g = _vignetteCache.grad;
  } else {
    g = ctx.createRadialGradient(W/2, H/2, Math.min(W,H)*0.35, W/2, H/2, Math.max(W,H)*0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(20,10,30,0.28)');
    _vignetteCache.key = key;
    _vignetteCache.grad = g;
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}


function drawAmbientTint() {
  // Мобилка: полноэкранный alpha-fill. Ночь и дождь всё равно видны
  // через цвета sky-градиента в drawSky (там dayAmt считается), этот
  // слой — визуальное усиление, на 5" экране не критичное.
  if (typeof _isMobileCoarse !== 'undefined' && _isMobileCoarse) return;
  const t = dayCycle.t;
  const dayAmt = (1 - Math.cos(t * Math.PI * 2)) / 2;
  const nightA = 1 - dayAmt;
  const rainA = weather.intensity;
  const warmA = Math.max(0, 1 - Math.abs(t - 0.25) * 8)
              + Math.max(0, 1 - Math.abs(t - 0.75) * 8);
if (nightA < 0.02 && rainA < 0.02 && warmA < 0.02) return;
  ctx.save();
  ctx.setTransform(_DPR, 0, 0, _DPR, 0, 0);
  if (nightA > 0.02) {
    ctx.fillStyle = `rgba(30, 40, 90, ${nightA * 0.32})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (rainA > 0.02) {
    ctx.fillStyle = `rgba(40, 60, 90, ${rainA * 0.14})`;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}


