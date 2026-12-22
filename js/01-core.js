// ===== 01-core.js — состояние, камера, layout, формулы =====

const canvas = document.getElementById('c');
// WARN: let (не const) — _renderStickChunk() в 16-render.js временно
// подменяет ctx на offscreen-канвас чанка, чтобы Stick.draw() рисовал
// туда без рефакторинга (Stick.draw работает с глобальным ctx).
// const — ctx больше не переприсваивается: _renderStickChunk() передаёт
// offscreen-контекст параметром в Stick.draw(vb, cx). _mainCtx — fallback
// на основной контекст для live-рендера.
const ctx = canvas.getContext('2d');
const _mainCtx = ctx;
let mouseX = 0, mouseY = 0;
let W, H, GROUND_Y;
let GROUND_Y_LOCKED = false;
let _DPR = 1;
let _isMobileCoarse = (typeof window.matchMedia === 'function'
                      && window.matchMedia('(pointer: coarse)').matches)
                      || (window.innerWidth < 820 && 'ontouchstart' in window);
let _lastDprChange = 0;
function resize() {
  _isMobileCoarse = (typeof window.matchMedia === 'function'
                    && window.matchMedia('(pointer: coarse)').matches)
                    || (window.innerWidth < 820 && 'ontouchstart' in window);
  // Baseline DPR на мобиле поднят с 1.0 до 1.5. text-in-world (drawWaveBanner,
  // _drawSoilLabel, HUD) при camera.scale < 1 уменьшается в canvas-пикселях,
  // и при _DPR=1 на retina-экране (devicePixelRatio 2.5-3) каждый canvas-
  // пиксель растягивается в 2-3 физических — мелкий текст выглядит мыльным.
  // 1.5 — компромисс: заметно чётче, canvas ~2.25× по площади (а не 4-9×
  // при devicePixelRatio). Дальше maybeAdjustDpr поднимает до 2.0 при
  // сильном отдалении камеры (там резкость важнее FPS).
  _DPR = _isMobileCoarse
    ? Math.min(window.devicePixelRatio || 1, 1.5)
    : Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width  = Math.round(W * _DPR);
  canvas.height = Math.round(H * _DPR);
  canvas.style.width  = W + 'px';
  canvas.style.height = H + 'px';
  if (!GROUND_Y_LOCKED) { GROUND_Y = H - 110; GROUND_Y_LOCKED = true; }
}

// Адаптивный DPR на мобиле: чётче при отдалении, экономнее при приближении.
// Гистерезис + троттлинг, чтобы не менять canvas.width каждый кадр.
function maybeAdjustDpr() {
  if (!_isMobileCoarse) return;
  const now = performance.now();
  if (now - _lastDprChange < 350) return;
  // Гистерезис, но в диапазоне [1.5, 2.0] вместо [1.0, 1.6]. Раньше при
  // camera.scale > 0.55 DPR падал до 1.0 → текст снова мылился, хотя игрок
  // ещё далеко от мира. Теперь: сильно отдалился (scale < 0.45) — 2.0;
  // приблизился (scale > 0.65) — 1.5. «Низкое» 1.5 заметно чётче 1.0 и не
  // даёт видимой «болтанки» между двумя границами.
  const target = (_DPR > 1.75)
    ? (camera.scale > 0.65 ? 1.5 : _DPR)
    : (camera.scale < 0.45 ? 2.0 : _DPR);
  if (Math.abs(target - _DPR) < 0.1) return;
  _lastDprChange = now;
  _DPR = target;
  canvas.width  = Math.round(W * _DPR);
  canvas.height = Math.round(H * _DPR);
  canvas.style.width  = W + 'px';
  canvas.style.height = H + 'px';
}


const settings = { aimAssist: false, showFPS: false, showHitbox: false,
                   showPlan: false, fewerClouds: false, fewerDebris: false, debugLog: false, shakeEnabled: true,
                   liftMode: 'slow',
                   graphicsQuality: 'auto', _gfxLevel: 'high', _gfx: null };
const dbgLogs = [];
function log(msg) {
  dbgLogs.push(`[${(performance.now()/1000).toFixed(1)}] ${msg}`);
  if (dbgLogs.length > 100) dbgLogs.shift();
  if (settings.debugLog) console.log(msg);
}


// ── Иерархия графики ───────────────────────────────────────────────────────
// settings.graphicsQuality — выбор игрока: 'auto'|'low'|'medium'|'high'.
// settings._gfxLevel      — разрешённый уровень (auto резолвится один раз).
// settings._gfx           — кэш флагов фич; читается в render/update.
// Потребители НЕ проверяют graphicsQuality напрямую — только флаги,
// чтобы 'auto' резолвился в конкретный уровень ровно один раз.
// Автоматический выбор уровня графики по (устройство + нагрузка).
// Устройство:
//   desktop 8+ ядер      → base ultra
//   desktop 4-7 ядер     → base high
//   desktop < 4 ядер     → base medium
//   mobile 8+ ядер, 4+ГБ → base high
//   mobile 6-7 ядер      → base medium
//   mobile ≤ 4 ядер / ≤ 2ГБ → base low
// DPR не учитываем: высокий DPR — признак хорошего дисплея, а не слабого
// GPU. Раньше dpr >= 3 давал low даже на флагманах.
//
// Нагрузка (installed.size — число балок):
//   < 15   → +1 уровень (маленькая башня, можно разгуляться)
//   > 60   → -1 уровень (большая башня, экономим)
//   > 120  → -2 уровня (огромная башня)
// Потолок (desktop): auto может поднять на 1 уровень, но не «прыгнуть» на
// ultra снизу (ноутбук с 4 ядрами не должен на старте включать ultra).
// На мобиле auto НИКОГДА не поднимает выше base — приоритет FPS над
// визуалом (см. код ниже: `if (isMobile) idx = min(idx, baseIdx)`).
function _autoQualityTarget() {
  const isMobile = (typeof _isMobileCoarse !== 'undefined') && _isMobileCoarse;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;

  let baseLevel;
  if (!isMobile) {
    baseLevel = cores >= 8 ? 'ultra' : (cores >= 4 ? 'high' : 'medium');
  } else {
    // Мобилка по тирам. Раньше ВСЁ выше 'medium' отсекалось: на
    // Snapdragon 8 / A17 (8+ ядер, 6-8 ГБ) auto давал medium, хотя
    // high (fireflies, birds, 3 слоя параллакса) реально тянется в
    // 55-60 FPS. Флагманам — 'high'. Потолок всё равно base (не base+1):
    // mobile приоритет FPS. ultra не даём — там ultra-текстуры балок,
    // godRays, 220 звёзд — на телефоне перебор.
    if (cores >= 8 && mem >= 4) baseLevel = 'high';
    else if (cores >= 6 && mem >= 3) baseLevel = 'medium';
    else baseLevel = 'low';
  }

  const order = ['low', 'medium', 'high', 'ultra'];
  const baseIdx = order.indexOf(baseLevel);
  // Старт — ТЕКУЩИЙ уровень (не base): иначе при FPS у порога auto
  // прыгал бы base ↔ base+1 раз в секунду (на base+1 FPS 50 →
  // «мёртвая зона, стоим», на base 60 → снова base+1). Шаг всегда
  // на 1, а гистерезис 45–58 гасит дребезг.
  const curLevel = settings._gfxLevel || baseLevel;
  const curIdx = order.indexOf(curLevel);
  let idx = (curIdx >= 0) ? curIdx : baseIdx;

  // FPS — единственный реальный сигнал. Раньше резали по installed.size
  // (пороги 60/120) — плохой прокси: installed-балки рисуются из чанков
  // (drawImage из offscreen-канваса, 3-8 draw-call на кадр), а их
  // update early-return по mode !== 'dynamic'. Реальная стоимость
  // рендера зависит от ВИДИМОЙ части башни и camera.scale, а не от
  // общего числа в сейве. На мощном ПК с 60 fps и 200 установленных
  // балок auto резал ultra → high без причины.
  const fps = (typeof lastFps === 'number' && isFinite(lastFps)) ? lastFps : 60;
  if (fps >= 58) {
    // Стабильные 60 — шаг вверх. Потолок: desktop — base+1 (auto может
    // поднять на один, но не «прыгнуть» с high сразу на ultra);
    // mobile — base (приоритет FPS над визуалом).
    const cap = isMobile ? baseIdx : Math.min(baseIdx + 1, order.length - 1);
    idx = Math.min(idx + 1, cap);
  } else if (fps < 30) {
    idx -= 2;
  } else if (fps < 45) {
    idx -= 1;
  }
  // 45–58 — мёртвая зона (гистерезис): не двигаем.

  idx = Math.max(0, Math.min(order.length - 1, idx));
  if (isMobile) idx = Math.min(idx, baseIdx);
  return order[idx];
}

function applyGraphicsQuality() {
  const q = settings.graphicsQuality || 'auto';
  let level = q;
  if (q === 'auto') level = _autoQualityTarget();
  if (level !== 'low' && level !== 'medium' && level !== 'high' && level !== 'ultra') level = 'high';
  settings._gfxLevel = level;
  const ultra = level === 'ultra';
  const high  = level === 'high' || ultra;   // ultra ⊇ high
  const med   = level === 'medium';
  settings._gfx = {
    // godRays: 20 stroke на 800–2600px — тяжёлая GPU-операция в небе,
    // отключено на всех уровнях. «Солнце светит» читается по g1 в drawSky
    // (radial gradient вокруг sunX/sunY). Включить обратно — `ultra || high`.
    godRays:        false,
    fireflies:      ultra || high,
    shootingStars:  ultra || high || med,
    birds:          ultra || high || med,
    // cloudShadows: тени alpha 0.05–0.11 неотличимы от земли на глаз,
    // а стоят 2-3 мс GPU на слабом телефоне. Отключено на всех уровнях.
    cloudShadows:   false,
    motes:          ultra || high,
    rain:           ultra || high || med,
    // hillLayers удалён: drawHills теперь всегда рисует 4 слоя —
    // при смене уровня графики холмы не «пропадают/появляются».
    starCount:      ultra ? 220 : (high ? 180 : (med ? 80 : 30)),
    groundLodMul:   ultra ? 1 : (high ? 1 : (med ? 2 : 3)),
    // maxParticles: по уровню графики, иначе medium/low тонут в бою
    // (постоянный поток частиц от попаданий/взрывов/рубки).
    maxParticles:   ultra ? 800 : (high ? 600 : (med ? 200 : 100)),
  };
  const el = document.getElementById('optGraphics');
  if (el && el.value !== (settings.graphicsQuality || 'auto')) {
    el.value = settings.graphicsQuality || 'auto';
  }
}

// Динамический пересчёт auto по реальному FPS. Зовётся из loop раз в
// секунду (frameCounter % 60). Кулдаун между сменами — против дребезга
// на пограничном FPS (FPS-гистерезис 45–58 сам не всегда успевает:
// после смены уровня FPS может сразу «прыгнуть» через порог).
function _refreshAutoQuality() {
  if (settings.graphicsQuality !== 'auto') return;
  if (_gfxEvalCooldown > 0) { _gfxEvalCooldown--; return; }
  const target = _autoQualityTarget();
  if (settings._gfxLevel === target) return;
  _gfxEvalCooldown = 2;   // skip 2 evals = 3 сек между попытками смены
  applyGraphicsQuality();
}
let _gfxEvalCooldown = 0;

// 240px — расширено под 2 стопки досок по 15px + длинная станина.
const SAWMILL = { x: 20, w: 240 };
const FORGE   = { x: 0,  w: 140 };
const MINE    = { x: 0,  w: 120, ore: 0, timer: 0,
                  cartState: 'inside', cartT: 0,
                  cartOutTimer: 0, insideTimer: 0 };
const STAGING = { x: 0, max: 4 };
const PALLET  = { x: 0, nails: 0 };
const PIT     = { x: 0, w: 100 };
const BUILD = { centerX: 0 };
const cherry = { x: 0, y: 0, count: 1, ready: false, collected: false, popAt: 0 };
const pitSticks = [];
// MINE_STONES удалены: константа существовала, но её никто не рисовал
// (_makeMineSprite не использовал из-за 24 draw-call за точки 1.5-3.5px
// — нечитаемо). Камни теперь нарисованы статично у подножия скалы,
// внутри drawMine — плоскими эллипсами, 1 fill на камень.
const camera = { scale: 1, x: 0, y: 0 };
function screenToWorld(sx, sy) { return { x: (sx - camera.x) / camera.scale, y: (sy - camera.y) / camera.scale }; }

function visibleBounds() {
  return {
    x0: (0 - camera.x) / camera.scale, y0: (0 - camera.y) / camera.scale,
    x1: (W - camera.x) / camera.scale, y1: (H - camera.y) / camera.scale,
  };
}

function clampCamera() {
  const s = camera.scale;
  const viewW = W / s;
  const viewH = H / s;
  // Горизонталь: мир + 1800px паддинга слева/справа
  const padX = 1800;
  const minX = -padX;
  const maxX = WORLD.w + padX;
  // Вертикаль: от вершины башни - запас сверху, до уровня земли + запас снизу
  const topY = planTopY() - 4500;
  const botY = GROUND_Y + 2200;
  if (viewW >= (maxX - minX)) {
    camera.x = -(minX + maxX) / 2 * s + W / 2;
  } else {
    const wx0 = -camera.x / s;
    if (wx0 < minX) camera.x = -minX * s;
    else if (wx0 + viewW > maxX) camera.x = -(maxX - viewW) * s;
  }
  if (viewH >= (botY - topY)) {
    camera.y = -(topY + botY) / 2 * s + H / 2;
  } else {
    const wy0 = -camera.y / s;
    if (wy0 < topY) camera.y = -topY * s;
    else if (wy0 + viewH > botY) camera.y = -(botY - viewH) * s;
  }
}

function zoomAt(sx, sy, factor) {
  const ns = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, camera.scale * factor));
  const w = screenToWorld(sx, sy);
  camera.scale = ns; camera.x = sx - w.x * ns; camera.y = sy - w.y * ns;
  clampCamera();
}

function autoFitCamera() {
  const sceneLeft   = 0;
  const sceneRight  = WORLD.w;
  const sceneTop    = Math.min(cherry.y - 100, 0);
  const sceneBottom = GROUND_Y + 90;
  const sceneW = sceneRight - sceneLeft;
  const sceneH = sceneBottom - sceneTop;
  const fitX = W / sceneW;
  const fitY = H / sceneH;
  const fit = Math.min(1.05, fitX, fitY);
  camera.scale = Math.max(MIN_ZOOM, Math.min(1, fit));
  camera.x = (W - sceneW * camera.scale) / 2 - sceneLeft * camera.scale;
  camera.y = (H - sceneH * camera.scale) / 2 - sceneTop  * camera.scale;
}

const throne = { x: 0, y: 0 };
function layout() {
  BUILD.centerX = WORLD.w * 0.62;
  SAWMILL.x = 20;
  FORGE.x = SAWMILL.x + SAWMILL.w + 16;
  MINE.x = FORGE.x + FORGE.w + 16;
  STAGING.x = BUILD.centerX - 200;
  // Паллет сдвигается вправо по мере расширения (palletExpand), чтобы
  // не наезжать на стейдж. Ширина паллета = 24 + lvl*18, значит правый
  // край паллета = PALLET.x + 12 + lvl*9. Левый край стейджа = STAGING.x - 12.
  // Зазор 8px: PALLET.x = STAGING.x + 32 + lvl*9.
  PALLET.x = STAGING.x + 32 + 9 * (economy.upgrades.palletExpand || 0);
  PIT.x = WORLD.w - PIT.w - 30;
  throne.x = Math.min(BUILD.centerX + 240, PIT.x - 100);
  throne.y = GROUND_Y - 24;
  player.x = MINE.x + MINE.w + 40;
}


const BUILD_CONFIG = { floors: 15, baseCols: 3, taperStrength: 0.48 };
let prestigeLevel = 0;
function getBaseCols() { return 2 + (economy.upgrades.towerWidth || 0); }

function colXat(level, c) {
  const cfg = BUILD_CONFIG;
  const taper = 1 - cfg.taperStrength * (level / cfg.floors);
  const spacing = STICK_LEN * taper;
  const halfW = (cfg.baseCols - 1) * spacing / 2;
  return BUILD.centerX - halfW + c * spacing;
}

function yAt(level) { return GROUND_Y - level * STICK_LEN; }


function makePlan() {
  const plan = [];
  const floors = 15 + 3 * prestigeLevel + Math.floor(Math.random() * 3);
  const baseCols = getBaseCols();
  BUILD_CONFIG.floors = floors;
  BUILD_CONFIG.baseCols = baseCols;
  BUILD_CONFIG.taperStrength = 0.42 + Math.random() * 0.10;
  const verticalAt = [], diagAt = [];
  for (let f = 0; f < floors; f++) {
    verticalAt[f] = []; diagAt[f] = [];
    for (let c = 0; c < baseCols; c++) {
      const bx = colXat(f, c), by = yAt(f);
      const tx = colXat(f+1, c), ty = yAt(f+1);
      const req = [];
      if (f > 0 && verticalAt[f-1][c] !== undefined) req.push(verticalAt[f-1][c]);
      plan.push({ type:'v', x:(bx+tx)/2, y:(by+ty)/2,
        angle: Math.atan2(ty-by, tx-bx), length: Math.hypot(tx-bx, ty-by),
        standX: bx, standY: by, standCol: c, standLevel: f, req, alt: [] });
      verticalAt[f][c] = plan.length - 1;
    }
    for (let c = 0; c < baseCols - 1; c++) {
      const entry = { rising: null, falling: null };
      const roll = Math.random();
      if (roll < 0.4) {
        const x1 = colXat(f+1, c), x2 = colXat(f+1, c+1), y = yAt(f+1);
        plan.push({ type:'h', x:(x1+x2)/2, y, angle: 0, length: x2-x1,
          standX: x1, standY: y, standCol: c, standLevel: f+1,
          req: [], alt: [verticalAt[f][c], verticalAt[f][c+1]] });
      } else if (roll < 0.7) {
        const bx = colXat(f,c), by = yAt(f);
        const tx = colXat(f+1,c+1), ty = yAt(f+1);
        plan.push({ type:'d', x:(bx+tx)/2, y:(by+ty)/2,
          angle: Math.atan2(ty-by, tx-bx), length: Math.hypot(tx-bx, ty-by),
          standX: bx, standY: by, standCol: c, standLevel: f,
          toCol: c+1, toLevel: f+1,
          req: [], alt: [verticalAt[f][c], verticalAt[f][c+1]] });
        entry.rising = plan.length - 1;
      } else if (roll < 0.95) {
        const bx = colXat(f,c+1), by = yAt(f);
        const tx = colXat(f+1,c), ty = yAt(f+1);
        plan.push({ type:'d', x:(bx+tx)/2, y:(by+ty)/2,
          angle: Math.atan2(ty-by, tx-bx), length: Math.hypot(tx-bx, ty-by),
          standX: bx, standY: by, standCol: c+1, standLevel: f,
          toCol: c, toLevel: f+1,
          req: [], alt: [verticalAt[f][c], verticalAt[f][c+1]] });
        entry.falling = plan.length - 1;
      }
      diagAt[f][c] = entry;
    }
    for (const c of [0, baseCols - 1]) {
      if (Math.random() > 0.35) continue;
      const side = c === 0 ? -1 : 1;
      const x0 = colXat(f+1, c);
      const y = yAt(f+1) + 6;
      const bx = x0 + side * STICK_LEN * 0.85;
      plan.push({ type:'b', x:(x0+bx)/2, y, angle: 0, length: Math.abs(bx-x0),
        standX: x0, standY: y, standCol: c, standLevel: f+1,
        req: [], alt: [verticalAt[f][c]] });
    }
  }
  return plan;
}

let plan = [];
const _lightenCache = new Map();
function lighten(hex) {
  let v = _lightenCache.get(hex);
  if (v) return v;
  const c = hex.replace('#','');
  const r = parseInt(c.substr(0,2),16), g = parseInt(c.substr(2,2),16), b = parseInt(c.substr(4,2),16);
  v = `rgb(${Math.min(255,r+60)},${Math.min(255,g+60)},${Math.min(255,b+60)})`;
  _lightenCache.set(hex, v);
  return v;
}

const _shadeCache = new Map();
function shadeColor(hex, delta) {
  const key = hex + '|' + delta;
  let v = _shadeCache.get(key);
  if (v) return v;
  const c = hex.replace('#','');
  const r = Math.max(0, Math.min(255, parseInt(c.substr(0,2),16) + delta));
  const g = Math.max(0, Math.min(255, parseInt(c.substr(2,2),16) + delta));
  const b = Math.max(0, Math.min(255, parseInt(c.substr(4,2),16) + delta));
  v = `rgb(${r},${g},${b})`;
  _shadeCache.set(key, v);
  return v;
}

const economy = { shards: 0, gold: 0, cherries: 0, upgrades: {} };
const player = { x: 0, y: 0, cooldown: 0, burstQueue: [] };
const playerProjectiles = [];
const PROJECTILE_G = 0.15;
// getSpeedMul — горячая: геттеры Tik.speed/climbSpeed дергают её на
// каждом moveTo/шаге (десятки раз в кадр на тика). 3 чтения
// economy.upgrades (carryPower, buildSpeed, buildRush) на вызов. Кэш
// по NOW: 1 пересчёт/кадр вместо десятков.
function getSpeedMul() {
  if (getSpeedMul._f === NOW) return getSpeedMul._v;
  const carry = 1 + 0.10 * (economy.upgrades.carryPower || 0);
  const build = (1 + 0.12 * (economy.upgrades.buildSpeed || 0))
              * (1 + 0.20 * (economy.upgrades.buildRush || 0));
  const v = carry * build;
  getSpeedMul._f = NOW;
  getSpeedMul._v = v;
  return v;
}

// ── Аура бригадира: локальная, с таймером ──────────────────────────────────
// Кэш по NOW: зовётся из _updateForemanAura на каждом тике.
function getForemanAuraBonus() {
  if (getForemanAuraBonus._f === NOW) return getForemanAuraBonus._v;
  const baseBonus = 0.05 + 0.03 * (economy.upgrades.foremanSpeed || 0);
  const expBonus = 0.02 * (economy.upgrades.foremanBonus || 0);
  const eliteMul = 1 + (economy.upgrades.foremanElite || 0);
  const v = (baseBonus + expBonus) * eliteMul;
  getForemanAuraBonus._f = NOW;
  getForemanAuraBonus._v = v;
  return v;
}
// Кэш по NOW: зовётся из _updateForemanAura и draw бригадира.
function getForemanAuraRadius() {
  if (getForemanAuraRadius._f === NOW) return getForemanAuraRadius._v;
  const v = 40 + 15 * (economy.upgrades.foremanRange || 0);
  getForemanAuraRadius._f = NOW;
  getForemanAuraRadius._v = v;
  return v;
}
// Кэш по NOW: зовётся из _updateForemanAura на каждом тике.
function getForemanAuraLinger() {
  if (getForemanAuraLinger._f === NOW) return getForemanAuraLinger._v;
  const v = 5000 + 2000 * (economy.upgrades.briefing || 0);
  getForemanAuraLinger._f = NOW;
  getForemanAuraLinger._v = v;
  return v;
}

// Разброс установки балки: угол/позиция множатся на этот коэффициент.
// buildAcc («Аккуратность») и sturdyBuild («Обработка дерева») оба дают
// ровность — первая чисто точность, вторая ещё и HP. Эффект только на
// новые балки; уже установленные не трогаем, чтобы не ломать сейв.
function getJitterMul() {
  return Math.pow(0.7,  economy.upgrades.buildAcc    || 0)
       * Math.pow(0.78, economy.upgrades.sturdyBuild || 0);
}

// Кэш по NOW: 3× Math.pow, при ускорении несколько вызовов/кадр.
function getSawTickTime() {
  if (getSawTickTime._f === NOW) return getSawTickTime._v;
  const v = SAW_TICK_TIME_BASE * Math.pow(0.85, economy.upgrades.sawPower || 0)
          * Math.pow(0.92, economy.upgrades.prodLeafB || 0)
          * Math.pow(0.3, economy.upgrades.turboSaw || 0);
  getSawTickTime._f = NOW;
  getSawTickTime._v = v;
  return v;
}

// Кэш по NOW: 2× Math.pow, при ускорении несколько вызовов/кадр.
function getForgeTickTime() {
  if (getForgeTickTime._f === NOW) return getForgeTickTime._v;
  const v = FORGE_TICK_TIME_BASE * Math.pow(0.85, economy.upgrades.warehouse || 0)
          * Math.pow(0.5, economy.upgrades.turboMine || 0);
  getForgeTickTime._f = NOW;
  getForgeTickTime._v = v;
  return v;
}

// Кэш по NOW: 3× Math.pow, при высоком mineSpeed несколько вызовов/кадр.
function getMineTickTime() {
  if (getMineTickTime._f === NOW) return getMineTickTime._v;
  const v = MINE_BASE_TIME * Math.pow(0.85, economy.upgrades.mineSpeed || 0)
          * Math.pow(0.4, economy.upgrades.turboMine || 0)
          * Math.pow(0.9, economy.upgrades.prodLeafC || 0);
  getMineTickTime._f = NOW;
  getMineTickTime._v = v;
  return v;
}

// Кэш по (type, NOW): 3× Math.pow — самая дорогая в hot-path рубки.
// 3 типа, без утечек.
const _chopTimeCache = {};
function getChopTime(type) {
  const c = _chopTimeCache[type];
  if (c && c.f === NOW) return c.v;
  const v = TREE_TYPES[type].chopTime * CHOP_TIME_MUL
          * Math.pow(0.85, economy.upgrades.chopPower || 0)
          * Math.pow(0.92, economy.upgrades.prodLeafA || 0)
          * Math.pow(0.97, economy.upgrades.woodSpecies || 0);
  _chopTimeCache[type] = { f: NOW, v };
  return v;
}

// Кэш по NOW: зовётся из tickShooter/tickSniper при каждом выстреле.
function getShooterSpread() {
  if (getShooterSpread._f === NOW) return getShooterSpread._v;
  const v = 0.22 * Math.pow(0.8, economy.upgrades.accuracy || 0);
  getShooterSpread._f = NOW;
  getShooterSpread._v = v;
  return v;
}

// Кэш только множителя Math.pow(0.83, fireRate): RNG — на каждый вызов,
// Math.pow — 1 раз/кадр.
function getShooterCooldown() {
  let mul;
  if (getShooterCooldown._f === NOW) {
    mul = getShooterCooldown._v;
  } else {
    mul = Math.pow(0.83, economy.upgrades.fireRate || 0);
    getShooterCooldown._f = NOW;
    getShooterCooldown._v = mul;
  }
  return (125 + Math.random() * 70) * mul;
}

// Кэш по NOW: читается при каждом выстреле игрока.
function getPlayerDamage() {
  if (getPlayerDamage._f === NOW) return getPlayerDamage._v;
  const v = 1 + 0.55 * (economy.upgrades.damage || 0);
  getPlayerDamage._f = NOW;
  getPlayerDamage._v = v;
  return v;
}

// Кэш по NOW: читается из tickShooter перед каждым выстрелом.
function getShooterDamage() {
  if (getShooterDamage._f === NOW) return getShooterDamage._v;
  const v = 1 + 0.15 * (economy.upgrades.gunmaker || 0);
  getShooterDamage._f = NOW;
  getShooterDamage._v = v;
  return v;
}

function hasBinoculars() { return (economy.upgrades.binoculars || 0) > 0; }

// Кэш по NOW: King.climbSpeed зовёт на каждом шаге climb/descend
// (десятки/кадр). 5 чтений economy + умножение.
function getKingSpeedMul() {
  if (getKingSpeedMul._f === NOW) return getKingSpeedMul._v;
  let mul = 1 + 0.20 * (economy.upgrades.descentSpeed || 0)
              + 0.5  * (economy.upgrades.kingLift || 0)
              + 0.20 * (economy.upgrades.kingLiftSpeed || 0);
  if ((economy.upgrades.kingLiftTurbo || 0) > 0) mul *= 4;
  mul *= (typeof liftSpeedMul !== 'undefined' ? liftSpeedMul : 1);
  getKingSpeedMul._f = NOW;
  getKingSpeedMul._v = mul;
  return mul;
}

// Кэш по NOW: десятки вызовов/кадр (tickHandyman, _nailsOnPallet,
// haul_to_pallet, drawForge). 3 чтения economy.
function getMaxNails() {
  if (getMaxNails._f === NOW) return getMaxNails._v;
  const v = 20 + 20 * (economy.upgrades.nailsStock || 0)
          + 3 * (economy.upgrades.architect || 0)
          + 20 * (economy.upgrades.palletExpand || 0);
  getMaxNails._f = NOW;
  getMaxNails._v = v;
  return v;
}

// Кэш по NOW: несколько вызовов/кадр на каждого хендимэна.
function getMaxStaging() {
  if (getMaxStaging._f === NOW) return getMaxStaging._v;
  const v = STAGING.max + (economy.upgrades.builderVision || 0)
          + (economy.upgrades.draftCalc || 0)
          + 6 * (economy.upgrades.palletExpand || 0);
  getMaxStaging._f = NOW;
  getMaxStaging._v = v;
  return v;
}

// Кэш по NOW: зовётся в конструкторах Bullet/PlayerProjectile и в
// tickShooter — несколько раз/кадр в залпе.
function getPierce() {
  if (getPierce._f === NOW) return getPierce._v;
  const v = (economy.upgrades.pierce || 0);
  getPierce._f = NOW;
  getPierce._v = v;
  return v;
}

function getStructIntegrity() { return (economy.upgrades.structIntegrity || 0); }

// Кэш по NOW: climbSpeed инженера зовёт при каждом moveTo (десятки/кадр).
function getEngineerSpeedMul() {
  if (getEngineerSpeedMul._f === NOW) return getEngineerSpeedMul._v;
  const v = 1 + 0.3 * (economy.upgrades.engineerSpeed || 0);
  getEngineerSpeedMul._f = NOW;
  getEngineerSpeedMul._v = v;
  return v;
}

// ── Крик короля ───────────────────────────────────────────────────────────
// Бафф работает поверх foreman-ауры. Клик по королю/трону обновляет
// _roarUntil у всех тиков. Сила зависит от роли: строители важнее.
// kingRoar (unlock) даёт +25% всем; roarPower +15%/ур поверх.
function getKingRoarDuration() {
  return 8000 + 3000 * (economy.upgrades.roarDuration || 0);
}
function getKingRoarCooldown() {
  return Math.max(300, 1000 - 100 * (economy.upgrades.roarCooldown || 0));
}
function getKingRoarRadius() {
  return 400 + 150 * (economy.upgrades.roarRadius || 0);
}
function getKingRoarBonusForRole(role) {
  // Крик теперь открывается узлом kingRoar — без него бафф = 0.
  if ((economy.upgrades.kingRoar || 0) <= 0) return 0;
  const powLvl = economy.upgrades.roarPower || 0;
  const base = role === 'builder' ? 0.50 : 0.25;
  return base + 0.25 + 0.15 * powLvl;
}

// Кэш по NOW: десятки вызовов/кадр (updateSawmill, shouldChop, drawSawmill).
function getMaxSawSticks() {
  if (getMaxSawSticks._f === NOW) return getMaxSawSticks._v;
  const v = MAX_SAW_STICKS + 8 * (economy.upgrades.warehouse || 0);
  getMaxSawSticks._f = NOW;
  getMaxSawSticks._v = v;
  return v;
}

// Кэш по NOW: несколько вызовов/кадр (tickHandyman logSlots, updateSawmill).
function getMaxLogQueue() {
  if (getMaxLogQueue._f === NOW) return getMaxLogQueue._v;
  const v = MAX_LOG_QUEUE + 1 * (economy.upgrades.warehouse || 0);
  getMaxLogQueue._f = NOW;
  getMaxLogQueue._v = v;
  return v;
}

// Кэш по NOW: несколько раз/кадр (updateForge + clamp в haul_to_forge).
function getMaxForgeScrap() {
  if (getMaxForgeScrap._f === NOW) return getMaxForgeScrap._v;
  const v = MAX_FORGE_SCRAP + 10 * (economy.upgrades.warehouse || 0);
  getMaxForgeScrap._f = NOW;
  getMaxForgeScrap._v = v;
  return v;
}

// Кэш по NOW: десятки вызовов/кадр (updateMine, tickHandyman, drawMine).
function getMaxOre() {
  if (getMaxOre._f === NOW) return getMaxOre._v;
  const v = MINE_MAX_ORE + 10 * (economy.upgrades.warehouse || 0)
          + 25 * (economy.upgrades.turboMine || 0);
  getMaxOre._f = NOW;
  getMaxOre._v = v;
  return v;
}


function ballisticTime(ox, oy, tx, ty, spd, g) {
  const dx = tx - ox, dy = ty - oy;
  const a = 0.25 * g * g;
  const b = -dy * g - spd * spd;
  const c = dx * dx + dy * dy;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const u1 = (-b - sq) / (2 * a);
  const u2 = (-b + sq) / (2 * a);
  let t = null;
  if (u1 > 0) t = Math.sqrt(u1);
  if (u2 > 0) { const t2 = Math.sqrt(u2); if (t === null || t2 < t) t = t2; }
  return t;
}

function computeShot(ox, oy, tx, ty, tvx, tvy, spd, g) {
  // Math.sqrt вместо Math.hypot — computeShot зовётся в aim-assist на каждый
  // треугольник каждый кадр (и в shooter/sniper-тиках). hypot в V8 в разы
  // дороже; переполнения не будет при координатах до ~1e4.
  const _dx0 = tx - ox, _dy0 = ty - oy;
  let t = Math.sqrt(_dx0*_dx0 + _dy0*_dy0) / spd;
  if (!isFinite(t) || t <= 0) return null;
  for (let it = 0; it < 6; it++) {
    const px = tx + tvx * t, py = ty + tvy * t;
    const newT = ballisticTime(ox, oy, px, py, spd, g);
    if (newT === null) return null;
    if (Math.abs(newT - t) < 0.05) { t = newT; break; }
    t = newT;
  }
  const px = tx + tvx * t, py = ty + tvy * t;
  const vx = (px - ox) / t;
  const vy = (py - oy) / t - 0.5 * g * t;
  return { vx, vy, t, px, py };
}


function closestOnSeg(px,py,ax,ay,bx,by){
  const abx=bx-ax, aby=by-ay, apx=px-ax, apy=py-ay;
  const ab2=abx*abx+aby*aby;
  let t = ab2>0 ? (apx*abx+apy*aby)/ab2 : 0;
  t = Math.max(0,Math.min(1,t));
  return { x: ax+abx*t, y: ay+aby*t };
}


function distPointToLine(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx*dx + dy*dy;
  if (len2 < 0.001) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1)*dx + (py - y1)*dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + dx*t), py - (y1 + dy*t));
}

function planTopY() { return yAt(BUILD_CONFIG.floors); }


function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}


const shakeState = { amp: 0 };
function addShake(a) {
  if (!settings.shakeEnabled) return;
  shakeState.amp = Math.min(20, shakeState.amp + a);
}

function updateShake() {
  if (!settings.shakeEnabled) { shakeState.amp = 0; return; }
  shakeState.amp *= 0.86;
  if (shakeState.amp < 0.05) shakeState.amp = 0;
}



// ── Кэш кадра (оптимизация) ────────────────────────────────────────────────
// NOW и VB обновляются инлайном в loop() (18-main.js). refreshFrameCache
// удалена как мёртвый код — нигде не вызывалась.
let NOW = performance.now();
const VB = { x0: 0, y0: 0, x1: 0, y1: 0 };


// ── Кэш шрифта (оптимизация) ───────────────────────────────────────────────
let _lastFont = '';
function setFont(f) { if (f !== _lastFont) { ctx.font = f; _lastFont = f; } }

