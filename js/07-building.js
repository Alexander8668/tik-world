// ===== 07-building.js — sawmill, forge, mine, vertical index =====

const sawmill = { sticksByType: { pine:0, oak:0, birch:0 }, logQueue: [], currentLog: null, processTimer: 0 };
function sawmillTotalSticks() { const s = sawmill.sticksByType; return s.pine + s.oak + s.birch; }

function sawmillQueueSize() { return sawmill.logQueue.length + (sawmill.currentLog ? 1 : 0); }

function sawmillFull() { return sawmillTotalSticks() >= getMaxSawSticks() || sawmillQueueSize() >= getMaxLogQueue(); }

function takeSawmillStick() {
  let bestType = null, bestCount = 0;
  for (const t of ['pine','oak','birch']) {
    if (sawmill.sticksByType[t] > bestCount) { bestCount = sawmill.sticksByType[t]; bestType = t; }
  }
  if (!bestType) return null;
  sawmill.sticksByType[bestType]--;
  return bestType;
}

function updateSawmill() {
  if (sawmill.processTimer > 0) { sawmill.processTimer--; return; }
  if (sawmillTotalSticks() >= getMaxSawSticks()) return;
  if (!sawmill.currentLog) {
    if (sawmill.logQueue.length === 0) return;
    const log = sawmill.logQueue.shift();
    sawmill.currentLog = { planks: log.planks, total: log.planks, woodType: log.woodType };
  }
  // Опилки у диска пилы (новая позиция x+125, y-50 — см. drawSawmill).
  // turboSaw: цвет ярче и на 1 частицу больше (визуальная награда).
  const _turboLvl = economy.upgrades.turboSaw || 0;
  spawnParticles(
    SAWMILL.x + 125, GROUND_Y - 50, _turboLvl > 0 ? 3 : 2,
    { color: _turboLvl > 0 ? '#ffd080' : '#d8b060',
      speed: 1.6, life: 16, gravity: 0.3, size: 1.1,
      dir: Math.PI * 1.1, spread: 0.8 }
  );
  sawmill.sticksByType[sawmill.currentLog.woodType]++;
  sawmill.currentLog.planks--;
  sawmill.processTimer = getSawTickTime();
  if (sawmill.currentLog.planks <= 0) sawmill.currentLog = null;
}


const forge = { scrap: 0, nails: 0, processTimer: 0, nailsSinceFuel: 0 };
function updateForge() {
  if (forge.processTimer > 0) { forge.processTimer--; return; }
  if (forge.scrap < FORGE_SCRAP_PER_NAIL) return;
  if (forge.nails >= getMaxNails()) return;
  forge.scrap -= FORGE_SCRAP_PER_NAIL;
  forge.nails++;
  forge.processTimer = getForgeTickTime();
  forge.lastStrikeAt = NOW;   // момент удара: drawForge синхронизирует с ним вспышку
  // Искры у наковальни (спрайт: x+70..x+110, y-26..y-5). Даёт
  // визуальную связку «удар молота → гвоздь появился → ушёл в стопку».
  spawnParticles(FORGE.x + 92, GROUND_Y - 26, 4, {
    color: '#ffd060', speed: 2.2, life: 22, gravity: 0.25, size: 1.4,
    dir: Math.PI * 1.15, spread: 1.2,
  });
}

// Вагонетка: цикл inside → exiting → out → entering → inside.
// Выезжает ПО ИНТЕРВАЛУ (insideTimer = 900 ≈ 15 сек), не дожидаясь
// максимума. Пока снаружи (cartOutTimer = 900) — тики разгружают.
// Игрок: «пусть выезжает интервалом чтобы успевали разгружать её,
// а не полная выезжала». Если ore >= max — выезжает сразу (не ждём).
function updateMine() {
  if (!MINE.cartState) { MINE.cartState = 'inside'; MINE.cartT = 0; }
  if (MINE.cartOutTimer === undefined) MINE.cartOutTimer = 0;
  if (MINE.insideTimer === undefined) MINE.insideTimer = 0;
  
  if (MINE.cartState === 'inside') {
    MINE.insideTimer--;
    // Накопление руды по своему таймеру (не зависит от insideTimer).
    if (MINE.timer > 0) {
      MINE.timer--;
    } else if (MINE.ore < getMaxOre()) {
      const turbo = 1 + (economy.upgrades.turboMine || 0);
      MINE.ore = Math.min(getMaxOre(), MINE.ore + turbo);
      MINE.timer = getMineTickTime();
      if ((economy.upgrades.mineYield || 0) > 0 && Math.random() < 0.25 + 0.2 * (economy.upgrades.mineYield || 0)) {
        MINE.ore = Math.min(getMaxOre(), MINE.ore + turbo);
      }
      if ((economy.upgrades.oreBuff || 0) > 0 && Math.random() < (economy.upgrades.oreBuff * 0.2)) {
        MINE.ore = Math.min(getMaxOre(), MINE.ore + turbo);
      }
    }
    // Выезд: по интервалу ИЛИ при полной загрузке.
    if (MINE.insideTimer <= 0 || MINE.ore >= getMaxOre()) {
      if (MINE.ore > 0) {
        MINE.cartState = 'exiting';
        MINE.cartT = 0;
      } else {
        MINE.insideTimer = 60;   // пусто — ждём 1 сек
      }
    }
    return;
  }
  if (MINE.cartState === 'exiting') {
    MINE.cartT = Math.min(1, MINE.cartT + 0.03);
    if (MINE.cartT >= 1) {
      MINE.cartState = 'out';
      MINE.cartOutTimer = 900;
    }
    return;
  }
  if (MINE.cartState === 'out') {
    if (MINE.ore <= 0) { MINE.cartState = 'entering'; MINE.cartT = 1; return; }
    MINE.cartOutTimer--;
    if (MINE.cartOutTimer <= 0) { MINE.cartState = 'entering'; MINE.cartT = 1; }
    return;
  }
  if (MINE.cartState === 'entering') {
    MINE.cartT = Math.max(0, MINE.cartT - 0.03);
    if (MINE.cartT <= 0) {
      MINE.cartState = 'inside';
      MINE.insideTimer = 900;   // 15 сек копит перед следующим выездом
      MINE.timer = 0;           // сразу тикать
    }
    return;
  }
}


function builderColumnIntact(col, currentY) {
  const curLevel = (GROUND_Y - currentY) / STICK_LEN;
  const maxFloor = Math.floor(curLevel + 0.01);
  for (let f = 0; f < maxFloor; f++) {
    const idx = findVerticalSlot(f, col);
    if (idx >= 0 && !installed.has(idx)) return false;
  }
  return true;
}

function kingColumnIntact(col, y) { return builderColumnIntact(col, y); }

function hasVerticalAt(col, floor) {
  if (floor < 0) return true;
  const idx = findVerticalSlot(floor, col);
  return idx >= 0 && installed.has(idx);
}

function tryDetour(col, floor) {
  if (hasVerticalAt(col, floor)) return col;
  const dirs = (col < BUILD_CONFIG.baseCols / 2) ? [1, -1] : [-1, 1];
  for (const dc of dirs) {
    const c = col + dc;
    if (c < 0 || c >= BUILD_CONFIG.baseCols) continue;
    if (hasVerticalAt(c, floor) && hasVerticalAt(c, floor - 1)) return c;
  }
  return -1;
}


let verticalIndex = new Map();
function buildVerticalIndex() {
  verticalIndex.clear();
  for (let i = 0; i < plan.length; i++) {
    const s = plan[i];
    if (s.type === 'v') verticalIndex.set(s.standLevel + ':' + s.standCol, i);
  }
}

function findVerticalSlot(floor, col) {
  const v = verticalIndex.get(floor + ':' + col);
  return v === undefined ? -1 : v;
}

function expandTower() {
  for (const [idx, s] of [...installed.entries()]) {
    installed.delete(idx);
    markBroken(s);
    s.location = 'falling';
    s.makeDynamic();
    s.asleep = false;
    const bias = (s.sx - BUILD.centerX) * 0.012;
    s.vx = bias + (Math.random() - 0.5) * 3.5;
    s.vy = 0.3 + Math.random() * 0.6;
    s.va = (Math.random() - 0.5) * 0.15;
  }
  reserved.clear();

  for (const t of tiks) {
    if (t.role === 'builder') {
      if (t.carrying) t.dropCarried();
      t.targetSlotIdx = -1;
      t.state = 'idle';
    }
    if (t.role === 'engineer') {
      t.target = null;
      t.state = 'idle';
    }
  }

  plan = makePlan();
  buildVerticalIndex();
  if (typeof _stickChunks !== 'undefined') _stickChunks.length = 0;
  cherry.y = planTopY() - 34;

  if (king && ['climbing', 'to_cherry', 'taking_cherry', 'descending'].includes(king.state)) {
    king.state = 'falling';
    king.vy = 0;
    king.hasCherry = false;
    cherry.collected = false;
  }
  bossSpawnedForThisClimb = false;

  addShake(12);
  audio.thud();
  saveGame();
  log('🏗 Башня обрушена под расширение.');
}


