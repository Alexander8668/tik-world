// Модульная константа: раньше создавалась как объект-литерал внутри
// Tik.draw() на каждый вызов каждого тика (~1200 аллокаций/сек).
const _TIK_ROLE_COLORS = {
  builder: '#e33', handyman: '#c93', lumberjack: '#2a2', shooter: '#f0f',
  sniper: '#f80', foreman: '#fc0', engineer: '#4a4',
};
// ===== 08-tiks.js — Tik и его логика =====

// ── Парашют для падающих юнитов (тики, король) ─────────────────────────────
function drawParachute(cx, cy) {
  const t = NOW / 400;
  const sway = Math.sin(t) * 1.5;
  const topY = cy - 22;
  const cxS = cx + sway;
  ctx.save();
  // Стропы
  ctx.strokeStyle = 'rgba(40,40,50,0.85)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(cxS - 11, topY + 1); ctx.lineTo(cx, cy);
  ctx.moveTo(cxS + 11, topY + 1); ctx.lineTo(cx, cy);
  ctx.moveTo(cxS - 5, topY + 5);  ctx.lineTo(cx, cy);
  ctx.moveTo(cxS + 5, topY + 5);  ctx.lineTo(cx, cy);
  ctx.stroke();
  // Купол
  ctx.beginPath();
  ctx.moveTo(cxS - 12, topY + 1);
  ctx.quadraticCurveTo(cxS, topY - 12, cxS + 12, topY + 1);
  ctx.quadraticCurveTo(cxS + 8, topY + 5, cxS + 4, topY + 5);
  ctx.quadraticCurveTo(cxS + 2, topY + 6, cxS, topY + 6);
  ctx.quadraticCurveTo(cxS - 2, topY + 6, cxS - 4, topY + 5);
  ctx.quadraticCurveTo(cxS - 8, topY + 5, cxS - 12, topY + 1);
  ctx.closePath();
  const g = ctx.createLinearGradient(cxS, topY - 12, cxS, topY + 6);
  g.addColorStop(0, '#f55');
  g.addColorStop(1, '#c22');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#7a1515'; ctx.lineWidth = 0.8;
  ctx.stroke();
  // Полоски
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cxS - 4, topY - 8); ctx.lineTo(cxS - 4, topY + 5);
  ctx.moveTo(cxS + 4, topY - 8); ctx.lineTo(cxS + 4, topY + 5);
  ctx.stroke();
  ctx.restore();
}

class Tik {
  constructor(role, x, y) {
    this.role = role;
    this.x = x; this.y = y;
    this.prevX = x; this.prevY = y;
    this.r = 2.5;
    this.baseSpeed = 1.4; this.climbSpeedBase = 1.2;
    if (role === 'engineer') { this.baseSpeed = 0.7; this.climbSpeedBase = 0.22; }
    this.state = 'idle';
    this.carrying = null; this.carryingNail = false; this.dragDir = 0;
    this.carryQueue = [];
    // ── Визуальная ноша разнорабочего: 'ore' (руда) | 'nails' (гвозди) ──
    this.haulKind = null;
    this.haulAmount = 0;
    // ── Аура бригадира: текущий буст и его срок ────────────────────────
    this._foremanBoost = 0;
    this._foremanBoostUntil = 0;
    this.target = null; this.targetSlotIdx = -1;
    this.targetScrap = null;
    this.chopTimer = 0; this.fireCooldown = 0;
    this.swingCooldown = 0; this.swingAnim = 0;
    this.healFlash = 0;
    this.repairCooldown = 0;
    this.wanderDir = Math.random() * Math.PI * 2;
    this.wanderTimer = 0;
    this._walkPhase = 0;
    this._bobAmp = 0;
    this._logBlockUntil = 0;
    // Обход дыр в колонне при climb. fromCol — с какой колонны ушли
    // на текущем подъёме (защита от цикла col1↔col2), detourCount —
    // сколько обходов подряд без успешной установки. После 2 обходов
    // подряд — спуск на землю, а не падение и не бесконечное «влево-
    // вправо по балке».
    this._climbFromCol = -1;
    this._climbDetourCount = 0;
  }
  // Кэш по NOW: геттеры speed/climbSpeed дергают её много раз за кадр.
  // Без кэша — O(n²) по тикам (каждый обходит всех). Math.sqrt вместо
  // hypot (в V8 в ~5–10× медленнее; координаты в сотнях).
  _updateForemanAura() {
    if (this.role === 'foreman') return;
    if (this._auraFrame === NOW) return;
    this._auraFrame = NOW;
    const r = getForemanAuraRadius();
    let count = 0;
    for (let i = 0; i < tiks.length; i++) {
      const t = tiks[i];
      if (t.role !== 'foreman') continue;
      const dx = t.x - this.x, dy = t.y - this.y;
      if (dx * dx + dy * dy < r * r) count++;
    }
    if (count > 0) {
      this._foremanBoost = getForemanAuraBonus() * count;
      this._foremanBoostUntil = NOW + getForemanAuraLinger();
    }
  }
  get speed() {
    this._updateForemanAura();
    let mul = getSpeedMul();
    if (this._foremanBoost > 0 && this._foremanBoostUntil > NOW) {
      mul *= (1 + this._foremanBoost);
    }
    if (this._roarUntil > NOW && this._roarBonus > 0) {
      mul *= (1 + this._roarBonus);
    }
    if (this.carrying && (economy.upgrades.quickHands || 0) > 0) {
      mul *= (1 + 0.10 * economy.upgrades.quickHands);
    }
    return this.baseSpeed * mul;
  }
  get climbSpeed() {
    this._updateForemanAura();
    let base = this.climbSpeedBase * getSpeedMul();
    if (this.role === 'engineer') base *= getEngineerSpeedMul();
    if (this._foremanBoost > 0 && this._foremanBoostUntil > NOW) {
      base *= (1 + this._foremanBoost);
    }
    if (this._roarUntil > NOW && this._roarBonus > 0) {
      base *= (1 + this._roarBonus);
    }
    return base;
  }
  // Math.sqrt вместо Math.hypot: hot-path (вызов на каждом шаге каждого
  // тика), hypot в V8 в разы медленнее.
  moveTo(tx, ty) {
    const dx = tx - this.x, dy = ty - this.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < 2.25) return true;              // 1.5² — нет sqrt, когда уже у цели
    const d = Math.sqrt(d2);
    const step = d < this.speed ? d : this.speed;
    const inv = step / d;
    this.x += dx * inv; this.y += dy * inv;
    return false;
  }
  wanderStep() {
    this.wanderTimer--;
    if (this.wanderTimer <= 0) {
      this.wanderDir = Math.random()*Math.PI*2;
      this.wanderTimer = 30 + Math.random()*90;
    }
    this.x += Math.cos(this.wanderDir) * this.speed * 0.5;
    this.y += (GROUND_Y - 3 - this.y) * 0.12;
    if (this.x < 12) { this.x = 12; this.wanderDir = Math.PI - this.wanderDir; }
    if (this.x > WORLD.w - 12) { this.x = WORLD.w - 12; this.wanderDir = Math.PI - this.wanderDir; }
  }
  dropCarried() {
    if (!this.carrying) return;
    const s = this.carrying;
    s.carriedBy = null;
    if (s.helper) { s.helper.state = 'idle'; s.helper.target = null; s.helper = null; }
    s.makeDynamic();
    s.location = 'falling'; s.hasNail = false;
    // Сбрасываем carryQueue: без этого балки в ней «висят в воздухе» —
    // тик их не несёт, dropCarried не трогает, update не двигает.
    if (this.carryQueue && this.carryQueue.length > 0) {
      for (const q of this.carryQueue) {
        q.carriedBy = null;
        q.makeDynamic();
        q.location = 'falling';
        q.hasNail = false;
      }
      this.carryQueue = [];
    }
    // Балка целая — не broken. Рабочие подберут её как loose plank
    // и отнесут на стейджинг. В яму идут только разрушенные (markBroken).
    this.carrying = null;
    // Возвращаем ВСЕ потраченные гвозди (сколько было взято из bundle)
    const used = (this.carryNailCount || 0) + (this.carryingNail ? 1 : 0);
    if (used > 0) {
      PALLET.nails = Math.min(getMaxNails(), PALLET.nails + used);
      this.carryNailCount = 0;
    }
    this.carryingNail = false;
  }
  update() {
    if (this.role === 'lumberjack') this.tickLumberjack();
    else if (this.role === 'handyman') this.tickHandyman();
    else if (this.role === 'builder') this.tickBuilder();
    else if (this.role === 'shooter') this.tickShooter();
    else if (this.role === 'sniper') this.tickSniper();
    else if (this.role === 'foreman') this.tickForeman();
    else if (this.role === 'engineer') this.tickEngineer();
    if (this.carrying) {
      if (this.carrying.helper) {
        // Если есть помощник — направление бревна строго от помощника к лидеру.
        // Так бревно не крутится вокруг своей оси, когда помощник подходит.
        const hx = this.carrying.helper.x;
        const hy = this.carrying.helper.y;
        const dx = this.x - hx, dy = this.y - hy;
        if (Math.hypot(dx, dy) > 1) this.dragDir = Math.atan2(dy, dx);
      } else {
        const vx = this.x - this.prevX, vy = this.y - this.prevY;
        if (Math.abs(vx) > 0.05 || Math.abs(vy) > 0.05) this.dragDir = Math.atan2(vy, vx);
      }
      const handX = this.x, handY = this.y - 4;
      const tailX = handX - Math.cos(this.dragDir) * this.carrying.length * 0.9;
      const tailY = handY - Math.sin(this.dragDir) * this.carrying.length * 0.9;
      const cx = (handX + tailX)/2, cy = (handY + tailY)/2;
      const ang = Math.atan2(tailY - handY, tailX - handX);
      this.carrying.setStatic(cx, cy, ang);
      for (const q of this.carryQueue) {
        q.setStatic(cx, cy, ang);
      }
    }
    if (this.state === 'helper_follow') {
      const log = this.target;
      if (!log || log.location !== 'carried' || !log.carriedBy) {
        this.target = null; this.state = 'idle';
      } else if (log.carriedBy === this) {
        this.state = 'idle'; this.target = null;
      } else {
        const leader = log.carriedBy;
        // Целимся в дальний конец бревна — чтобы встать по другую сторону от ведущего
        const d1 = Math.hypot(log.p1.x - leader.x, log.p1.y - leader.y);
        const d2 = Math.hypot(log.p2.x - leader.x, log.p2.y - leader.y);
        const tgt = d1 > d2 ? log.p1 : log.p2;
        // Идём обычной скоростью, к уровню конца бревна, но не выше земли
        const ty = Math.max(tgt.y, GROUND_Y - 3);
        const dx = tgt.x - this.x;
        const dy = ty - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.2) {
          const step = Math.min(this.speed, dist);
          this.x += dx / dist * step;
          this.y += dy / dist * step;
        } else {
          this.x = tgt.x;
          this.y = ty;
        }
      }
    }
    // bob при ходьбе: d²-скип (0.0225 = 0.15²), hypot не нужен.
    const mdx = this.x - this.prevX, mdy = this.y - this.prevY;
    const md2 = mdx*mdx + mdy*mdy;
    if (md2 > 0.0225) {                       // 0.15²
      const moved = Math.sqrt(md2);
      this._walkPhase += moved * 0.9;
      this._bobAmp = Math.min(1, this._bobAmp + 0.08);
    } else {
      this._bobAmp *= 0.85;
    }
    this.prevX = this.x; this.prevY = this.y;
  }
  tickHandyman() {
    if (this.state === 'idle') {
      // ── 1. Доски на стейджинг ──────────────────────────────────
      const boardDeficit0 = Math.max(0, getMaxStaging() - stagingSticks.length);
      const canBoards0 = sawmillTotalSticks() > 0 && boardDeficit0 > 0;
      const nailDeficit0 = Math.max(0, getMaxNails() - PALLET.nails);
      const boardsInPlay0 = sawmillTotalSticks() > 0 || stagingSticks.length > 0;
      const canNails0 = forge.nails >= 1 && nailDeficit0 > 0 && !this._nailsOnPallet() && boardsInPlay0;
      // Один indexed-обход tiks: доски/гвозди/логи за раз. Раньше было
      // 2 прохода for..of на каждом idle-кадре каждого хендимэна.
      let inFlightBoards = 0;
      let inFlightNails = 0;
      let inFlightLogs = 0;
      const _tiksLen = tiks.length;
      for (let _i = 0; _i < _tiksLen; _i++) {
        const t = tiks[_i];
        if (t === this) continue;
        const st = t.state;
        if (st === 'to_sawmill_board' || st === 'to_staging' || st === 'to_loose_plank') inFlightBoards++;
        else if (st === 'to_forge_nails' || st === 'haul_to_pallet') inFlightNails++;
        else if (st === 'to_log' || st === 'helper_to_log'
              || st === 'to_sawmill' || st === 'helper_follow'
              || st === 'helper_wait') inFlightLogs++;
      }
      const boardSlots = Math.max(0, boardDeficit0 - inFlightBoards);
      const nailSlots  = Math.max(0, nailDeficit0  - inFlightNails);
      const canBoardsLimited = canBoards0 && boardSlots > 0;
      const canNailsLimited  = canNails0  && nailSlots  > 0;

      // Приоритет: нет гвоздей вообще → сначала руда. Без гвоздей доски
      // бесполезны, кузня стоит.
      if (forge.nails === 0 && PALLET.nails === 0
          && MINE.cartState === 'out' && MINE.ore >= 3) {
        this.state = 'to_mine'; return;
      }
      // ── 0. Целые брошенные балки → на стейджинг (приоритет выше пилорамы)
      if (boardSlots > 0) {
        const loose = this.findLoosePlank();
        if (loose) {
          loose.targetedBy = this;
          this.target = loose;
          this.state = 'to_loose_plank';
          return;
        }
      }
      if (canBoardsLimited && canNailsLimited) {
        // Приоритет гвоздям, если их меньше, чем досок для стройки.
        // Без гвоздей доски не превратятся в балку — они нужнее.
        if (PALLET.nails < stagingSticks.length) {
          this.state = 'to_forge_nails';
        } else {
          this.state = 'to_sawmill_board';
        }
        return;
      }
      if (canBoardsLimited) { this.state = 'to_sawmill_board'; return; }
      if (canNailsLimited)  { this.state = 'to_forge_nails';   return; }
      // ── 2. Бревно в пилораму (inFlightLogs — из общего прохода по tiks)
      const logQueueFree = Math.max(0, getMaxLogQueue()
        - sawmill.logQueue.length
        - (sawmill.currentLog ? 1 : 0));
      const logSlots = Math.max(0, logQueueFree - inFlightLogs);
      const logQueueFull = logSlots <= 0;
      if (!sawmillFull() && !logQueueFull && NOW >= (this._logBlockUntil || 0)) {
        const log = this.findLooseLog();
        if (log && !log.targetedBy) {
          const partner = tiks.find(t => t !== this && t.role === 'handyman'
            && t.state === 'idle' && !t.carrying);
          if (partner) {
            log.targetedBy = this;
            log.helper = partner;
            partner.target = log;
            partner.state = 'helper_to_log';
            this.target = log;
            this.state = 'to_log';
            return;
          }
        }
      }

      // Руда — только когда лесопилка не голодает (запас досок ≥3 или
      // стейдж не пуст). Порог forge.scrap — 60% от максимума.
      const sawmillHealthy = sawmillTotalSticks() >= 3 || stagingSticks.length >= 2;
      const scrapDeficit = forge.scrap < getMaxForgeScrap() * 0.6;
      const canOre = MINE.cartState === 'out' && MINE.ore >= 3 && scrapDeficit && sawmillHealthy;
      if (canOre) { this.state = 'to_mine'; return; }
      // ── 4. Обломки → в яму (только реально лежащие). Включается при
      // ≥2 лежащих, лимит 15 (см. damageStick). Приоритет ниже руды/досок.
      let looseBroken = 0;
      const _pitL = PIT.x - 40, _pitR = PIT.x + PIT.w + 40, _pitTop = GROUND_Y - 60;
      for (let _i = 0; _i < sticks.length; _i++) {
        const s = sticks[_i];
        if (!s.broken || s.carriedBy || s.targetedBy) continue;
        if (s.location !== 'ground') continue;
        if (s.sy < _pitTop) continue;
        if (s.sx > _pitL && s.sx < _pitR) continue;
        looseBroken++;
        if (looseBroken >= 2) break;
      }
      if (looseBroken >= 2) {
        const broken = this.findBrokenStick();
        if (broken && !broken.targetedBy) {
          broken.targetedBy = this; this.target = broken; this.state = 'to_broken'; return;
        }
      }
      if (forge.scrap < getMaxForgeScrap()) {
        const sc = this.findScrap();
        if (sc && !sc.targetedBy) { sc.targetedBy = this; this.targetScrap = sc; this.state = 'to_scrap'; return; }
      }
      this.wanderStep();
    }
    else if (this.state === 'helper_to_log' || this.state === 'helper_wait') {
      const l = this.target;
      if (!l) { this.target = null; this.state = 'idle'; return; }
      // Бревно уже поднято лидером — переходим к обычному следованию
      if (l.carriedBy && l.carriedBy !== this) {
        this.state = 'helper_follow';
        return;
      }
      if (l.carriedBy === this) { this.target = null; this.state = 'idle'; return; }
      // Бревно больше не на земле — сбрасываемся
      if (l.location !== 'ground') {
        if (l.helper === this) l.helper = null;
        this.target = null; this.state = 'idle'; return;
      }
      if (this.state === 'helper_to_log') {
        // Целимся в дальний конец бревна от текущей позиции лидера
        const leader = l.targetedBy;
        const lx = leader ? leader.x : l.sx;
        const ly = leader ? leader.y : l.sy;
        const d1 = Math.hypot(l.p1.x - lx, l.p1.y - ly);
        const d2 = Math.hypot(l.p2.x - lx, l.p2.y - ly);
        const tgt = d1 > d2 ? l.p1 : l.p2;
        const ty = Math.max(tgt.y, GROUND_Y - 3);
        const dx = tgt.x - this.x;
        const dy = ty - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.2) {
          const step = Math.min(this.speed, dist);
          this.x += dx / dist * step;
          this.y += dy / dist * step;
        } else {
          this.x = tgt.x;
          this.y = ty;
          this.state = 'helper_wait';
        }
        return;
      }
      // helper_wait — ждём на месте, пока лидер возьмёт бревно
      return;
    }
    else if (this.state === 'to_log') {
      const l = this.target;
      if (!l || l.carriedBy || l.location !== 'ground') {
        if (l) l.targetedBy = null;
        this.target = null; this.state = 'idle'; return;
      }
      if (this.moveTo(l.sx, l.sy)) {
        // Помощник зарезервирован заранее; ждём, пока он дойдёт до своего конца
        if (l.helper && l.helper.state === 'helper_to_log') {
          this._waitHelper = (this._waitHelper || 0) + 1;
          if (this._waitHelper < 400) return;
        }
        this._waitHelper = 0;
        l.carriedBy = this; l.targetedBy = null; l.location = 'carried';
        this.carrying = l; this.target = null;
        this.state = 'to_sawmill';
      }
    }
    else if (this.state === 'to_sawmill') {
      // Проверяем ещё на пути — очередь могла заполниться
      if (this.carrying && this.carrying.kind === 'log'
          && sawmill.logQueue.length >= getMaxLogQueue()) {
        const dropped = this.carrying;
        dropped.carriedBy = null;
        dropped.location = 'falling';
        dropped.makeDynamic();
        this.carrying = null;
        this.state = 'idle';
        return;
      }
      // Ждём помощника у дальнего конца бревна, защита от зависания — 300 кадров.
      if (this.carrying && this.carrying.helper) {
        const h = this.carrying.helper;
        const log = this.carrying;
        const d1 = Math.hypot(log.p1.x - this.x, log.p1.y - this.y);
        const d2 = Math.hypot(log.p2.x - this.x, log.p2.y - this.y);
        const tgt = d1 > d2 ? log.p1 : log.p2;
        const dh = Math.hypot(tgt.x - h.x, tgt.y - h.y);
        this._waitHelper = (this._waitHelper || 0) + 1;
        if (dh > 6 && this._waitHelper < 300) return;
      } else {
        this._waitHelper = 0;
      }
      this._waitHelper = 0;
      const destX = SAWMILL.x + SAWMILL.w / 2;
      if (this.moveTo(destX, GROUND_Y - 5)) {
        if (this.carrying.helper) {
          const h = this.carrying.helper;
          h.target = null; h.state = 'idle'; this.carrying.helper = null;
        }
        if (this.carrying.kind === 'log') {
          // Если очередь логов уже полна — роняем бревно рядом с пилорамой
          if (sawmill.logQueue.length >= getMaxLogQueue()) {
            const dropped = this.carrying;
            dropped.carriedBy = null;
            dropped.location = 'falling';
            dropped.makeDynamic();
            this.carrying = null;
            this.state = 'idle';
            return;
          }
          const planks = this.carrying.planks;
          const woodType = this.carrying.woodType;
          const i = sticks.indexOf(this.carrying);
          if (i >= 0) sticks.splice(i, 1);
          this.carrying = null;
          sawmill.logQueue.push({ planks, woodType });
          const dbl = (economy.upgrades.masterChop || 0) * 0.15;
          if (Math.random() < dbl) sawmill.logQueue.push({ planks, woodType });
          const doubleCarry = (economy.upgrades.prodLeafD || 0) * 0.20;
          if (Math.random() < doubleCarry) sawmill.logQueue.push({ planks, woodType });
          this.state = 'idle';
        } else {
          const wt = this.carrying.woodType;
          const i = sticks.indexOf(this.carrying);
          if (i >= 0) sticks.splice(i, 1);
          this.carrying = null;
          stagingSticks.push(wt);
          this.state = 'idle';
        }
      }
    }
    else if (this.state === 'to_loose_plank') {
      const s = this.target;
      if (!s || s.carriedBy || s.location !== 'ground') {
        if (s) s.targetedBy = null;
        this.target = null; this.state = 'idle'; return;
      }
      if (this.moveTo(s.sx, s.sy)) {
        s.carriedBy = this;
        s.targetedBy = null;
        s.location = 'carried';
        this.carrying = s;
        this.target = null;
        this.state = 'to_staging';
      }
    }
    else if (this.state === 'to_sawmill_board') {
      if (this.moveTo(SAWMILL.x + SAWMILL.w - 30, GROUND_Y - 5)) {
        const wt = takeSawmillStick();
        if (wt) {
          const s = new Stick(this.x, this.y, -Math.PI/2, { woodType: wt, color: WOOD_COLORS[wt] });
          s.location = 'carried'; s.carriedBy = this;
          sticks.push(s); this.carrying = s;
          this.state = 'to_staging';
        } else this.state = 'idle';
      }
    }
    else if (this.state === 'to_staging') {
      // Ещё в пути проверяем — если стейдж полон, роняем доску на месте
      if (stagingSticks.length >= getMaxStaging()) {
        const dropped = this.carrying;
        if (dropped) {
          dropped.carriedBy = null;
          dropped.location = 'falling';
          dropped.makeDynamic();
        }
        this.carrying = null;
        this.state = 'idle';
        return;
      }
      if (this.moveTo(STAGING.x, GROUND_Y - 5)) {
        // Стейдж мог заполниться, пока шли — проверяем ещё раз
        if (stagingSticks.length >= getMaxStaging()) {
          const dropped = this.carrying;
          if (dropped) {
            dropped.carriedBy = null;
            dropped.location = 'falling';
            dropped.makeDynamic();
          }
          this.carrying = null;
          this.state = 'idle';
          return;
        }
        const wt = this.carrying.woodType;
        const i = sticks.indexOf(this.carrying);
        if (i >= 0) sticks.splice(i, 1);
        this.carrying = null;
        stagingSticks.push(wt);
        this.state = 'idle';
      }
    }
    else if (this.state === 'to_mine') {
      if (this.moveTo(MINE.x + MINE.w / 2, GROUND_Y - 3)) {
        // В пути состояние могло измениться (другой тик забрал руду,
        // тележка уже заехала). Не берём «из воздуха».
        if (MINE.cartState !== 'out' || MINE.ore <= 0) {
          this.state = 'idle'; return;
        }
        const amount = Math.min(MINE.ore, 3);
        MINE.ore -= amount;
        this.haulKind = 'ore';
        this.haulAmount = amount;
        this.state = 'haul_to_forge';
      }
    }
    else if (this.state === 'haul_to_forge') {
      const destX = FORGE.x + FORGE.w / 2;
      if (this.moveTo(destX, GROUND_Y - 5)) {
        const amount = this.haulAmount || 1;
        forge.scrap = Math.min(getMaxForgeScrap(), forge.scrap + amount);
        this.haulKind = null;
        this.haulAmount = 0;
        this.state = 'idle';
      }
    }
    else if (this.state === 'to_forge_nails') {
      if (this.moveTo(FORGE.x + FORGE.w - 20, GROUND_Y - 5)) {
        const take = Math.min(forge.nails, 3);
        if (take <= 0) { this.state = 'idle'; return; }
        forge.nails -= take;
        this.haulKind = 'nails';
        this.haulAmount = take;
        this.state = 'haul_to_pallet';
      }
    }
    else if (this.state === 'haul_to_pallet') {
      // Ещё на пути проверяем — если паллет полон, возвращаем гвозди в кузницу
      if (PALLET.nails >= getMaxNails()) {
        forge.nails = Math.min(getMaxForgeScrap(), forge.nails + (this.haulAmount || 0));
        this.haulKind = null;
        this.haulAmount = 0;
        this.state = 'idle';
        return;
      }
      const destX = PALLET.x;
      if (this.moveTo(destX, GROUND_Y - 3)) {
        const amount = this.haulAmount || 1;
        const space = Math.max(0, getMaxNails() - PALLET.nails);
        if (space <= 0) {
          forge.nails = Math.min(getMaxForgeScrap(), forge.nails + amount);
        } else {
          const toPallet = Math.min(amount, space);
          PALLET.nails += toPallet;
          const overflow = amount - toPallet;
          if (overflow > 0) forge.nails = Math.min(getMaxForgeScrap(), forge.nails + overflow);
        }
        this.haulKind = null;
        this.haulAmount = 0;
        this.state = 'idle';
      }
    }
    else if (this.state === 'to_broken') {
      const b = this.target;
      if (!b || b.carriedBy) {
        if (b) b.targetedBy = null;
        this.target = null; this.state = 'idle'; return;
      }
      if (this.moveTo(b.sx, GROUND_Y - 3)) {
        b.carriedBy = this; b.targetedBy = null; b.location = 'carried';
        this.carrying = b; this.target = null; this.state = 'to_pit';
      }
    }
    else if (this.state === 'to_pit') {
      if (this.moveTo(PIT.x + PIT.w / 2, GROUND_Y - 3)) {
        const i = sticks.indexOf(this.carrying);
        if (i >= 0) sticks.splice(i, 1);
        this.carrying = null;
        pitSticks.push({ t: NOW, ang: Math.random() * Math.PI - Math.PI / 2 });
        if (pitSticks.length > 8) pitSticks.shift();
        this.state = 'idle';
      }
    }
    else if (this.state === 'to_scrap') {
      const sc = this.targetScrap;
      if (!sc || sc.carriedBy || sc.mode === 'carried') {
        if (sc) sc.targetedBy = null;
        this.targetScrap = null; this.state = 'idle'; return;
      }
      if (this.moveTo(sc.x, GROUND_Y - 3)) {
        sc.carriedBy = this; sc.targetedBy = null; sc.mode = 'carried';
        this.state = 'to_forge';
      }
    }
    else if (this.state === 'to_forge') {
      const sc = this.targetScrap;
      if (!sc) { this.state = 'idle'; return; }
      if (this.moveTo(FORGE.x + FORGE.w / 2, GROUND_Y - 5)) {
        const i = scraps.indexOf(sc);
        if (i >= 0) scraps.splice(i, 1);
        if (forge.scrap < getMaxForgeScrap()) forge.scrap++;
        this.targetScrap = null; this.state = 'idle';
      } else {
        sc.x = this.x + 6; sc.y = this.y - 4;
      }
    }
  }
  // Кэш getMaxNails() по NOW: зовётся из tickHandyman на каждом idle-
  // кадре каждого хендимэна. 1 пересчёт/кадр вместо десятков.
  _nailsOnPallet() {
    if (Tik._maxNailsFrame !== NOW) {
      Tik._maxNailsFrame = NOW;
      Tik._maxNailsValue = getMaxNails();
    }
    return PALLET.nails > Tik._maxNailsValue * 0.75;
  }
  // dx²-скип: если |s.sx - this.x|² ≥ bestD² — sqrt не нужен. Функция
  // зовётся в idle каждого хендимэна.
  findLooseLog() {
    let best = null, bestD2 = Infinity;
    const px = this.x, py = this.y;
    for (let i = 0; i < sticks.length; i++) {
      const s = sticks[i];
      if (s.kind !== 'log' || s.carriedBy || s.targetedBy || s.location !== 'ground') continue;
      const dx = s.sx - px;
      if (dx * dx >= bestD2) continue;
      const dy = s.sy - py;
      const d2 = dx*dx + dy*dy;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    return best;
  }
  // Ближайший лежащий broken-обломок на земле вне ямы (для to_broken).
  findBrokenStick() {
    let best = null, bestD2 = Infinity;
    const px = this.x, py = this.y;
    const pitL = PIT.x - 40, pitR = PIT.x + PIT.w + 40, pitTop = GROUND_Y - 60;
    for (let i = 0; i < sticks.length; i++) {
      const s = sticks[i];
      if (!s.broken || s.carriedBy || s.targetedBy) continue;
      if (s.location !== 'ground') continue;
      if (s.sy < pitTop) continue;
      const sx = s.sx;
      if (sx > pitL && sx < pitR) continue;
      if (s.kind === 'log') continue;
      const dx = sx - px;
      if (dx * dx >= bestD2) continue;
      const dy = s.sy - py;
      const d2 = dx*dx + dy*dy;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    return best;
  }
  findLoosePlank() {
    let best = null, bestD2 = Infinity;
    const px = this.x, py = this.y;
    const pitL = PIT.x - 40, pitR = PIT.x + PIT.w + 40, pitTop = GROUND_Y - 60;
    for (let i = 0; i < sticks.length; i++) {
      const s = sticks[i];
      if (s.broken || s.carriedBy || s.targetedBy) continue;
      if (s.location !== 'ground') continue;
      if (s.sy < pitTop) continue;
      const sx = s.sx;
      if (sx > pitL && sx < pitR) continue;
      if (s.kind === 'log') continue;
      if (s.planIdx >= 0) continue;
      const dx = sx - px;
      if (dx * dx >= bestD2) continue;
      const dy = s.sy - py;
      const d2 = dx*dx + dy*dy;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    return best;
  }
  findScrap() {
    let best = null, bestD2 = Infinity;
    const px = this.x, py = this.y;
    for (let i = 0; i < scraps.length; i++) {
      const sc = scraps[i];
      if (sc.carriedBy || sc.targetedBy || sc.mode !== 'ground') continue;
      // _beamDebris не таскаем — растворяется через 1с, полезного нет.
      if (sc._beamDebris) continue;
      const dx = sc.x - px;
      if (dx * dx >= bestD2) continue;
      const dy = sc.y - py;
      const d2 = dx*dx + dy*dy;
      if (d2 < bestD2) { bestD2 = d2; best = sc; }
    }
    return best;
  }
  tickLumberjack() {
    if (this.state === 'idle') {
      if (!this.shouldChop()) { this.wanderStep(); return; }
      const t = this.findTree();
      if (t) { t.targetedBy = this; this.target = t; this.state = 'to_tree'; }
      else this.wanderStep();
    } else if (this.state === 'to_tree') {
      const t = this.target;
      if (!t || t.state !== 'mature' || t.falling) {
        if (t) t.targetedBy = null;
        this.target = null; this.state = 'idle'; return;
      }
      if (!this.shouldChop()) { t.targetedBy = null; this.target = null; this.state = 'idle'; return; }
      if (Math.abs(t.x - this.x) > 12) this.moveTo(t.x, GROUND_Y - 3);
      else {
        // Кэш getChopTime в t._chopTime: для одного дерева не меняется.
        this.chopTimer = t._chopTime || (t._chopTime = getChopTime(t.type));
        this.target.chopProgress = 0;
        this.swingCooldown = 0;
        this.state = 'chop';
      }
    } else if (this.state === 'chop') {
      const t = this.target;
      if (!t || t.state !== 'mature' || t.falling) {
        this.state = 'idle'; this.target = null;
        this.swingAnim = 0; this.swingCooldown = 0;
        return;
      }
      if (this.swingCooldown > 0) this.swingCooldown--;
      else {
        this.swingCooldown = 28;
        this.swingAnim = 6;
        const t2 = this.target;
        if (t2) {
          // Опилки летят у основания ствола — там, где реально идёт рубка
          const tw = TREE_TYPES[t2.type].trunkW * (0.4 + t2.growth * 0.6);
          const side = (this.x < t2.x) ? 1 : -1;
          spawnParticles(t2.x + side * tw * 0.5, GROUND_Y - 6 - Math.random() * 6, 3, {
            color: '#a87850', speed: 1.6, life: 24, gravity: 0.35, size: 1.1,
            dir: side > 0 ? 0 : Math.PI, spread: 0.7,
          });
        }
        this.chopTimer -= 10;
        const _cT = t._chopTime || (t._chopTime = getChopTime(t.type));
        t.chopProgress = 1 - Math.max(0, this.chopTimer / _cT);
        if (this.chopTimer <= 0) {
          t.startFall();
          this.target = null; this.state = 'idle';
          this.swingAnim = 0; this.swingCooldown = 0;
        }
      }
      if (this.swingAnim > 0) this.swingAnim--;
    }
  }
  shouldChop() {
    // Ранний выход при loose ≥ 3 — дальше считать не нужно. Зовётся
    // каждый кадр каждым lumberjack-тиком.
    let loose = 0;
    for (let i = 0; i < sticks.length; i++) {
      const s = sticks[i];
      if (s.kind === 'log' && s.location === 'ground' && !s.carriedBy && !s.targetedBy) {
        loose++;
        if (loose >= 3) return false;
      }
    }
    if (loose + sawmillQueueSize() >= 3) return false;
    if (sawmillTotalSticks() >= getMaxSawSticks() * 0.85) return false;
    return true;
  }
  findTree() {
    // Только |dx| (без hypot): score = |dx до мельницы| + 0.03·|dx до тика|.
    const millX = SAWMILL.x + SAWMILL.w / 2;
    const selfX = this.x;
    let best = null, bestScore = Infinity;
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      if (t.state !== 'mature' || t.targetedBy || t.falling) continue;
      const tx = t.x;
      const score = (tx > millX ? tx - millX : millX - tx)
                  + (tx > selfX ? tx - selfX : selfX - tx) * 0.03;
      if (score < bestScore) { bestScore = score; best = t; }
    }
    return best;
  }
  tickBuilder() {
    if (this.state === 'idle') {
      if (this.carryQueue.length > 0) {
        const idx = nextSlot();
        if (idx >= 0) {
          reserved.add(idx);
          this.targetSlotIdx = idx;
          if (!this.carrying) {
            this.carrying = this.carryQueue.shift();
            this.carrying.location = 'carried';
            this.carrying.carriedBy = this;
          }
          this.state = 'to_column';
          return;
      } else {
        if (this.carrying) this.dropCarried();
        for (const extra of this.carryQueue) {
          extra.carriedBy = null;
          extra.location = 'falling';
          extra.makeDynamic();
          extra.hasNail = false;
        }
        this.carryQueue = [];
      }
      }
      if (stagingSticks.length <= 0 || PALLET.nails < 1) { this.wanderStep(); return; }
      const idx = nextSlot();
      if (idx < 0) { this.wanderStep(); return; }
      reserved.add(idx); this.targetSlotIdx = idx; this.state = 'to_staging';
    } else if (this.state === 'to_staging') {
      if (this.y < GROUND_Y - 8) {
        if (this.targetSlotIdx >= 0) { reserved.delete(this.targetSlotIdx); this.targetSlotIdx = -1; }
        this.state = 'descend_col';
        this.descendCol = this.findCurrentCol();
        return;
      }
      if (this.moveTo(STAGING.x, GROUND_Y - 5)) {
        if (stagingSticks.length > 0 && PALLET.nails >= 1) {
          const saveChance = 1 - Math.pow(0.7, economy.upgrades.nailSave || 0);
          const maxCarry = 1 + (economy.upgrades.builderCargo || 0);
          const bundle = [];
          let nailsUsed = 0;
          for (let i = 0; i < maxCarry && stagingSticks.length > 0; i++) {
            if (PALLET.nails < 1) break;
            if (Math.random() >= saveChance) { PALLET.nails--; nailsUsed++; }
            const wt = stagingSticks.shift();
            const s = new Stick(this.x, this.y, -Math.PI/2, { woodType: wt, color: WOOD_COLORS[wt] });
            s.location = 'carried'; s.carriedBy = this;
            sticks.push(s);
            bundle.push(s);
          }
          if (bundle.length === 0) {
            reserved.delete(this.targetSlotIdx); this.targetSlotIdx = -1;
            this.state = 'idle';
          } else {
            this.carryingNail = true;
            this.carryNailCount = nailsUsed;
            this.carrying = bundle[0];
            this.carryQueue = bundle.slice(1);
            this.state = 'to_column';
          }
        } else {
          reserved.delete(this.targetSlotIdx); this.targetSlotIdx = -1;
          this.state = 'idle';
        }
      }
    } else if (this.state === 'to_column') {
      const slot = plan[this.targetSlotIdx];
      if (!slot || installed.has(this.targetSlotIdx)) {
        this.dropCarried();
        reserved.delete(this.targetSlotIdx);
        this.targetSlotIdx = -1;
        this.descendCol = this.findCurrentCol();
        this.state = 'descend_col';
        return;
      }
      if (!isSlotSupported(slot)) {
        this.dropCarried();
        reserved.delete(this.targetSlotIdx);
        this.targetSlotIdx = -1;
        this.descendCol = this.findCurrentCol();
        this.state = 'descend_col';
        return;
      }
      if (this.y < GROUND_Y - 5) { this.y += Math.min(this.climbSpeed, GROUND_Y - 5 - this.y); return; }
      this.y = GROUND_Y - 3;
      const baseX = colXat(0, slot.standCol);
      if (Math.abs(this.x - baseX) > 2) {
        const dx = baseX - this.x;
        this.x += Math.sign(dx) * Math.min(this.speed, Math.abs(dx));
      } else { this.x = baseX; this.state = 'climb'; }
    } else if (this.state === 'climb') {
      const slot = plan[this.targetSlotIdx];
      if (!slot || installed.has(this.targetSlotIdx)) {
        this.dropCarried();
        reserved.delete(this.targetSlotIdx);
        this.targetSlotIdx = -1;
        this.descendCol = this.findCurrentCol();
        this.state = 'descend_col';
        return;
      }
      if (!isSlotSupported(slot)) {
        this.dropCarried();
        reserved.delete(this.targetSlotIdx);
        this.targetSlotIdx = -1;
        this.descendCol = this.findCurrentCol();
        this.state = 'descend_col';
        return;
      }

      const dy = slot.standY - this.y;
      const dist = Math.abs(dy);
      if (dist < 3) { this.x = slot.standX; this.y = slot.standY; this.install(slot); return; }
      // maxStep = 0.9 уровня: floor(nextY) - floor(this.y) может вырасти
      // максимум на 1. Тогда hasVerticalAt(nextFloor-1) всегда попадает
      // на «ту самую» вертикаль, по которой лезет строитель. Раньше при
      // прокачках climbSpeed (buildSpeed+buildRush+foreman+roar, до
      // ×5-10) шаг за кадр превышал STICK_LEN, floor перескакивал через
      // уровень, проверка пропускала дыру — «проползает пустое и падает».
      // climbSpeed при базовых прокачках 1-15 px/кадр << 37.8 px = 0.9
      // уровня, так что ограничение НЕ замедляет нормальных строителей.
      const maxStep = STICK_LEN * 0.9;
      const step = Math.min(maxStep, this.climbSpeed, Math.max(0.6, dist));
      const nextY = this.y + Math.sign(dy) * step;

      if (nextY < this.y) {
        const nextFloor = Math.max(0, Math.floor((GROUND_Y - nextY) / STICK_LEN));
        // nextFloor-1, а НЕ nextFloor: вертикаль f покрывает [f, f+1]
        // (Y от yAt(f+1) до yAt(f)); при подъёме с уровня f на f+1
        // опора — именно она, а не вертикаль f+1 (которую он только
        // собирается поставить). Проверка nextFloor рубила КАЖДЫЙ подъём
        // на новый уровень → все слоты помечались недостижимыми.
        if (!hasVerticalAt(slot.standCol, nextFloor - 1)) {
          // Дыра на пути вверх. Ищем обход через соседнюю колонну и
          // установленный скос/переход. НЕ возвращаемся на _climbFromCol
          // (иначе цикл col1↔col2 через два перехода — «ходят влево-
          // вправо») и не обходим после 2 обходов подряд (башня слишком
          // разрушена — спуск эффективнее). Если обойти нельзя — спуск,
          // а не падение с парашютом.
          const curLevel = Math.max(0, Math.floor((GROUND_Y - this.y) / STICK_LEN));
          let trans = null;
          if (this._climbDetourCount < 2) {
            const altCol = tryDetour(slot.standCol, nextFloor);
            if (altCol >= 0 && altCol !== slot.standCol
                && altCol !== this._climbFromCol) {
              trans = this.findTransitionFor(slot.standCol, curLevel, altCol);
            }
          }
          if (trans) {
            this._climbFromCol = slot.standCol;
            this._climbDetourCount++;
            this.trans = trans;
            this.state = 'to_transition';
            return;
          }
          // Слот недостижим (обходов нет или цикл) — помечаем, чтобы
          // другие строители не брали тот же тупик ближайшие 5 секунд.
          _markSlotUnreachable(this.targetSlotIdx);
          // Освобождаем зарезервированный слот — иначе он «залипнет»
          // до периодической чистки reserved в loop (~3 сек).
          if (this.targetSlotIdx >= 0) {
            reserved.delete(this.targetSlotIdx);
            this.targetSlotIdx = -1;
          }
          this.descendCol = slot.standCol;
          this.state = 'descend_col';
          return;
        }
      }

      this.y = nextY;
      const level = (GROUND_Y - this.y) / STICK_LEN;
      const desiredX = colXat(Math.max(0, level), slot.standCol);
      const ddx = desiredX - this.x;
      this.x += Math.sign(ddx) * Math.min(this.climbSpeed, Math.abs(ddx));
    } else if (this.state === 'to_transition') {
      const tr = this.trans;
      if (!tr || !installed.has(tr.idx)) {
        this.trans = null;
        this.descendCol = this.findCurrentCol();
        this.state = 'descend_col';
        return;
      }
      const targetY = yAt(tr.fromLevel);
      const dy = targetY - this.y;
      const step = Math.min(this.climbSpeed, Math.abs(dy));
      const nextY = this.y + Math.sign(dy) * step;
      // Проверка целостности вертикали при подъёме. nextFloor-1, НЕ
      // nextFloor — по той же причине, что и в climb: при подъёме с
      // уровня f на f+1 опора — вертикаль f = floor(nextY)-1, а не
      // вертикаль f+1 (её ещё нет).
      if (nextY < this.y) {
        const nextFloor = Math.max(0, Math.floor((GROUND_Y - nextY) / STICK_LEN));
        if (!hasVerticalAt(tr.fromCol, nextFloor - 1)) {
          // Переход стал недостижим — целевой слот тоже не достать.
          _markSlotUnreachable(this.targetSlotIdx);
          this.trans = null;
          this.descendCol = this.findCurrentCol();
          this.state = 'descend_col';
          return;
        }
      }
      if (Math.abs(dy) > 2) this.y = nextY;
      const level = (GROUND_Y - this.y) / STICK_LEN;
      const desiredX = colXat(Math.max(0, level), tr.fromCol);
      const ddx = desiredX - this.x;
      if (Math.abs(ddx) > 0.4) this.x += Math.sign(ddx) * Math.min(this.climbSpeed, Math.abs(ddx));
      if (Math.abs(dy) <= 2 && Math.abs(ddx) <= 0.4) {
        this.x = colXat(tr.fromLevel, tr.fromCol);
        this.y = yAt(tr.fromLevel);
        this.state = 'walk_transition';
      }
    } else if (this.state === 'walk_transition') {
      const tr = this.trans;
      if (!tr || !installed.has(tr.idx)) {
        this.trans = null;
        this.descendCol = this.findCurrentCol();
        this.state = 'descend_col';
        return;
      }
      const toX = colXat(tr.toLevel, tr.toCol);
      const toY = yAt(tr.toLevel);
      const dx = toX - this.x, dy = toY - this.y;
      const d = Math.hypot(dx, dy);
      if (d < 2) {
        this.x = toX; this.y = toY;
        const reachedCol = tr.toCol;
        this.trans = null;
        const slot = plan[this.targetSlotIdx];
        if (slot && slot.standCol === reachedCol) {
          this.state = 'climb';
        } else if (reachedCol === this._climbFromCol) {
          // Вернулись туда, откуда ушли — это цикл. Спуск, не идём
          // обратно (иначе бесконечное «влево-вправо по балке»).
          if (this.targetSlotIdx >= 0) {
            reserved.delete(this.targetSlotIdx);
            this.targetSlotIdx = -1;
          }
          this.descendCol = reachedCol;
          this.state = 'descend_col';
        } else if (slot) {
          // Ещё одна смена колонны — ищем следующую транзицию.
          // Только если она НЕ ведёт на _climbFromCol (защита от цикла).
          const curLevel = Math.max(0, Math.floor((GROUND_Y - this.y) / STICK_LEN));
          let trans2 = this.findTransitionFor(reachedCol, curLevel, slot.standCol);
          if (trans2 && trans2.toCol === this._climbFromCol) trans2 = null;
          if (trans2) {
            this._climbDetourCount++;
            this.trans = trans2;
            this.state = 'to_transition';
          } else {
            if (this.targetSlotIdx >= 0) {
              reserved.delete(this.targetSlotIdx);
              this.targetSlotIdx = -1;
            }
            this.descendCol = reachedCol;
            this.state = 'descend_col';
          }
        } else {
          this.descendCol = reachedCol;
          this.state = 'descend_col';
        }
        return;
      }
      const step = Math.min(this.climbSpeed * 1.4, d);
      this.x += dx / d * step;
      this.y += dy / d * step;
    } else if (this.state === 'wait_for_slot') {
      // Ждём освобождения слота. Стоим на текущей колонне с балкой в
      // руках; Tik.update() позиционирует carrying+carryQueue в drag,
      // так что визуально это «строитель замер наверху с балками».
      this._waitForSlotTimer = (this._waitForSlotTimer || 0) + 1;
      const idx = nextSlot();
      if (idx >= 0) {
        reserved.add(idx);
        this.targetSlotIdx = idx;
        const nextSlotObj = plan[idx];
        this._waitForSlotTimer = 0;
        if (nextSlotObj && nextSlotObj.standCol === this.descendCol) {
          this.state = 'climb';
        } else {
          const fromLevel = Math.max(0, Math.floor((GROUND_Y - this.y) / STICK_LEN));
          const targetCol = nextSlotObj ? nextSlotObj.standCol : this.descendCol;
          const trans = this.findTransitionFor(this.descendCol, fromLevel, targetCol);
          if (trans) { this.trans = trans; this.state = 'to_transition'; }
          else { this.state = 'descend_col'; }
        }
        return;
      }
      // 240 кадров ≈ 4 с — сдаёмся. dropCarried вернёт carrying и
      // carryQueue в мир (handyman подберёт), спуск к земле.
      if (this._waitForSlotTimer > 240) {
        this.dropCarried();
        this._waitForSlotTimer = 0;
        this.state = 'descend_col';
      }
    } else if (this.state === 'descend_col') {
      const col = this.descendCol;
      if (!kingColumnIntact(col, this.y)) {
        this.state = 'falling'; this.vy = 0;
        if (this.carrying) this.dropCarried();
        return;
      }
      const targetY = GROUND_Y - 3;
      const dy = targetY - this.y;
      if (Math.abs(dy) < 2) {
        this.y = targetY;
        // Приземлились после спуска (не падения). Если несли балку —
        // сбрасываем: иначе на следующем idle он возьмёт новую доску
        // со стейджинга и перезапишет this.carrying, а старая балка
        // «зависнет в воздухе» с carriedBy на этом тике.
        if (this.carrying) this.dropCarried();
        this.state = 'idle';
        this._climbDetourCount = 0;
        this._climbFromCol = -1;
        return;
      }
      this.y += Math.sign(dy) * Math.min(this.climbSpeed * 1.6, Math.abs(dy));
      const level = (GROUND_Y - this.y) / STICK_LEN;
      const desiredX = colXat(Math.max(0, level), col);
      const ddx = desiredX - this.x;
      this.x += Math.sign(ddx) * Math.min(this.climbSpeed, Math.abs(ddx));
    } else if (this.state === 'falling') {
      this.vy = Math.min(this.vy + 0.25, 2.2);
      this.y += this.vy;
      if (this.y >= GROUND_Y - 3) { this.y = GROUND_Y - 3; this.vy = 0; this.state = 'idle'; }
    }
  }
  findCurrentCol() {
    let best = 0, bestD = Infinity;
    for (let c = 0; c < BUILD_CONFIG.baseCols; c++) {
      const cx = colXat(0, c);
      const d = Math.abs(cx - this.x);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }
  install(slot) {
    if (!isSlotSupported(slot) || installed.has(this.targetSlotIdx)) {
      this.dropCarried();
      if (this.targetSlotIdx >= 0) reserved.delete(this.targetSlotIdx);
      this.targetSlotIdx = -1;
      this.descendCol = this.findCurrentCol();
      this.state = 'descend_col';
      return;
    }
    const s = this.carrying;
    s.length = slot.length;
    s.thickness = slot.type === 'd' ? 3.5 : (slot.type === 'b' ? 3 : 4);
    const jMul = getJitterMul();
    s.setStatic(
      slot.x + (Math.random() - 0.5) * 6 * jMul,
      slot.y + (Math.random() - 0.5) * 4 * jMul,
      slot.angle + (Math.random() - 0.5) * 0.22 * jMul
    );
    s.location = 'installed'; s.planIdx = this.targetSlotIdx;
    s.carriedBy = null; s.hasNail = true;
    s.reinforced = economy.upgrades.reinforcedBeams || 0;
    s.maxHp = 1 + (economy.upgrades.stickHp||0) + (economy.upgrades.sturdyBuild||0)
            + 2 * (economy.upgrades.reinforcedBeams||0);
    s.hp = s.maxHp;
    installed.set(this.targetSlotIdx, s);
    reserved.delete(this.targetSlotIdx);
    this.carrying = null;
    if (typeof invalidateStickChunk === 'function') invalidateStickChunk(s);
    this.targetSlotIdx = -1;
    // Балка поставлена — сброс счётчиков обхода. Следующий подъём
    // начнётся «с чистого листа» и снова сможет обходить дыры.
    this._climbDetourCount = 0;
    this._climbFromCol = -1;
    // Один гвоздь потрачен на установку этой балки
    if (this.carryNailCount > 0) this.carryNailCount--;
    // Рационализация: шанс вернуть доску в стейджинг
    if ((economy.upgrades.efficiency || 0) > 0
        && Math.random() < (economy.upgrades.efficiency) * 0.05) {
      stagingSticks.push(s.woodType);
    }
    addShake(1.4);
    spawnParticles(slot.x, slot.y, 5, {
      color: '#fff8c0', speed: 2.5, life: 14, gravity: 0.15, size: 1.2
    });
    if (this.carryQueue && this.carryQueue.length > 0) {
      const nextIdx = nextSlot();
      if (nextIdx >= 0) {
        reserved.add(nextIdx);
        this.targetSlotIdx = nextIdx;
        this.carrying = this.carryQueue.shift();
        this.carrying.location = 'carried';
        this.carrying.carriedBy = this;
        const nextSlotObj = plan[nextIdx];
        if (nextSlotObj && nextSlotObj.standCol === slot.standCol) {
          this.state = 'climb';
        } else {
          // Переход по установленной балке на другую колонну.
          const fromLevel = Math.max(0, Math.floor((GROUND_Y - this.y) / STICK_LEN));
          const targetCol = nextSlotObj ? nextSlotObj.standCol : slot.standCol;
          const trans = this.findTransitionFor(slot.standCol, fromLevel, targetCol);
          if (trans) {
            this.carryingNail = false;
            this.trans = trans;
            this.state = 'to_transition';
          } else {
            this.carryingNail = false;
            this.state = 'descend_col';
            this.descendCol = slot.standCol;
          }
        }
        return;
      }
      // nextSlot=-1 при непустой очереди — типично на верхних этажах:
      // топ-горизонталь требует ДВЕ соседние вертикали, вторая ещё в
      // руках другого строителя. Раньше здесь вся очередь падала
      // («ставят 1 балку, бросают 2»), потом handyman тащил их обратно
      // на стейджинг → новый цикл 30-60 сек. Теперь переходим в
      // wait_for_slot: держим балки, ретраим nextSlot каждый кадр до
      // 4 с. Если сосед поставит недостающую вертикаль — подхватим
      // слот без спуска. Если нет — dropCarried и спуск (как раньше).
      this.carrying = this.carryQueue.shift();
      this.carrying.location = 'carried';
      this.carrying.carriedBy = this;
      this.descendCol = slot.standCol;
      this._waitForSlotTimer = 0;
      this.state = 'wait_for_slot';
      return;
    }
    this.carryingNail = false;
    this.state = 'descend_col';
    this.descendCol = slot.standCol;
  }
  tickShooter() {
    if (this.fireCooldown > 0) { this.fireCooldown--; return; }
    const damage = getShooterDamage();
    const pierce = getPierce();
    if (boss && boss.alive) {
      const d = Math.hypot(boss.x - this.x, boss.y - this.y);
      if (d < 500) {
        const bulletSpeed = 9;
        const it = computeIntercept(this.x, this.y - 4, boss.x, boss.y, 0, 0, bulletSpeed);
        if (it) {
          const adx = it.x - this.x, ady = it.y - this.y;
          const spread = (Math.random() - 0.5) * getShooterSpread() * 0.6;
          const angle = Math.atan2(ady, adx) + spread;
          bullets.push(new Bullet(this.x, this.y - 4, Math.cos(angle)*bulletSpeed, Math.sin(angle)*bulletSpeed, damage, '#f39', 2.2, pierce));
          this.fireCooldown = getShooterCooldown();
          return;
        }
      }
    }
    // hasBinoculars() вынесен из цикла. Сравнение по d² — без sqrt.
    const _bin = hasBinoculars();
    const _sx = this.x, _sy = this.y;
    let targetSq = null, bestD2 = 250000;   // 500²
    for (let i = 0; i < triangles.length; i++) {
      const t = triangles[i];
      if (!t.alive) continue;
      if (!t.visibleToShooters && !_bin) continue;
      const dx = t.x - _sx, dy = t.y - _sy;
      const d2 = dx*dx + dy*dy;
      if (d2 < bestD2) { bestD2 = d2; targetSq = t; }
    }
    if (!targetSq) return;
    const bulletSpeed = 9;
    const it = computeIntercept(this.x, this.y - 4, targetSq.x, targetSq.y, targetSq.vx, targetSq.vy, bulletSpeed);
    if (!it) return;
    const dx = it.x - this.x, dy = it.y - this.y;
    const spread = (Math.random() - 0.5) * getShooterSpread();
    const angle = Math.atan2(dy, dx) + spread;
    bullets.push(new Bullet(this.x, this.y - 4, Math.cos(angle)*bulletSpeed, Math.sin(angle)*bulletSpeed, damage, '#f39', 2.2, pierce));
    this.fireCooldown = getShooterCooldown();
  }
  tickSniper() {
    if (this.fireCooldown > 0) { this.fireCooldown--; return; }
    const eliteMul = 1 + (economy.upgrades.sniperElite || 0);
    const damage = (1 + (economy.upgrades.sniperPower || 0)) * eliteMul
                 + Math.floor((economy.upgrades.gunmaker || 0) * 0.5);
    const pierce = (economy.upgrades.sniperPierce || 0);
    const cooldownMul = Math.pow(0.75, economy.upgrades.sniperSpeed || 0);
    const rangeBonus = 50 * (economy.upgrades.sniperRange || 0);
    const maxRange = 700 + rangeBonus;
    const fire = (tx, ty, tvx, tvy) => {
      const bulletSpeed = 14;
      const it = computeIntercept(this.x, this.y - 4, tx, ty, tvx || 0, tvy || 0, bulletSpeed);
      if (!it) return false;
      const adx = it.x - this.x, ady = it.y - this.y;
      const spread = (Math.random() - 0.5) * getShooterSpread() * 0.3;
      const angle = Math.atan2(ady, adx) + spread;
      bullets.push(new Bullet(this.x, this.y - 4, Math.cos(angle)*bulletSpeed, Math.sin(angle)*bulletSpeed, damage, '#f80', 3.2, pierce));
      this.fireCooldown = 260 * cooldownMul * Math.pow(0.9, economy.upgrades.fireRate || 0);
      return true;
    };
    if (boss && boss.alive) {
      const _bdx = boss.x - this.x, _bdy = boss.y - this.y;
      const canHitBoss = (_bdx*_bdx + _bdy*_bdy) < maxRange * maxRange
                      || (economy.upgrades.sniperAim || 0) > 0;
      if (canHitBoss && fire(boss.x, boss.y)) return;
    }
    // d²-сравнение — без Math.hypot.
    const _sx = this.x, _sy = this.y;
    let targetSq = null, bestD2 = maxRange * maxRange;
    for (let i = 0; i < triangles.length; i++) {
      const t = triangles[i];
      if (!t.alive) continue;
      const dx = t.x - _sx, dy = t.y - _sy;
      const d2 = dx*dx + dy*dy;
      if (d2 < bestD2) { bestD2 = d2; targetSq = t; }
    }
    if (targetSq) fire(targetSq.x, targetSq.y, targetSq.vx, targetSq.vy);
  }
  tickEngineer() {
    if (this.state === 'idle') {
      const target = this.findDamagedStick();
      if (target) { target.medicBy = this; this.target = target; this.state = 'to_column'; }
      else this.wanderStep();
    }
    else if (this.state === 'to_column') {
      const t = this.target;
      if (!t || t.location !== 'installed' || t.hp >= t.maxHp) {
        if (t) t.medicBy = null;
        this.target = null; this.state = 'idle'; return;
      }
      if ((economy.upgrades.engineerMastery || 0) > 0) {
        const dxT = t.sx - this.x, dyT = t.sy - this.y;
        if (Math.hypot(dxT, dyT) < 100) {
          spawnParticles(this.x, this.y - 4, 6, { color: '#4aff8a', speed: 2, life: 20, gravity: 0, size: 1.3 });
          this.x = t.sx;
          this.y = GROUND_Y - 3;
          spawnParticles(this.x, this.y - 4, 6, { color: '#4aff8a', speed: 2, life: 20, gravity: 0, size: 1.3 });
          this.state = 'climb_repair';
          const col2 = this.findClosestColTo(t.sx);
          this.repairCol = col2;
          return;
        }
      }
      const col = this.findClosestColTo(t.sx);
      this.repairCol = col;
      const baseX = colXat(0, col);
      const dx = baseX - this.x;
      if (Math.abs(dx) > 2) {
        this.x += Math.sign(dx) * Math.min(this.speed, Math.abs(dx));
        this.y += (GROUND_Y - 3 - this.y) * 0.2;
      } else { this.x = baseX; this.y = GROUND_Y - 3; this.state = 'climb_repair'; }
    }
    else if (this.state === 'climb_repair') {
      const t = this.target;
      if (!t || t.location !== 'installed' || t.hp >= t.maxHp) {
        if (t) t.medicBy = null;
        const next = this.findDamagedStick();
        if (next && Math.abs(next.sy - this.y) < STICK_LEN * 3) {
          t && (t.medicBy = null);
          next.medicBy = this;
          this.target = next;
          this.state = 'move_along_tower';
          return;
        }
        this.target = null; this.state = 'descend_eng'; return;
      }
      const dy = t.sy - this.y;
      const dist = Math.abs(dy);
      if (dist < 4) {
        if (this.repairCooldown > 0) {
          this.repairCooldown--;
          return;
        }
        const repair = 1 + Math.floor((economy.upgrades.engineerRepair || 0) / 2);
        t.hp = Math.min(t.maxHp, t.hp + repair);
        if (typeof invalidateStickChunk === 'function') invalidateStickChunk(t);
        const areaLvl = economy.upgrades.engineerArea || 0;
        if (areaLvl > 0) {
          // Радиус области ремонта: 40 + 20/ур engineerRadius (было фикс 40).
          // d²-сравнение вместо Math.hypot.
          const _repairRadius = 40 + 20 * (economy.upgrades.engineerRadius || 0);
          const _repairRadius2 = _repairRadius * _repairRadius;
          let count = 0;
          for (const s of installed.values()) {
            if (s === t || s.hp >= s.maxHp) continue;
            const _adx = s.sx - t.sx, _ady = s.sy - t.sy;
            if (_adx*_adx + _ady*_ady < _repairRadius2) {
              s.hp = Math.min(s.maxHp, s.hp + Math.max(1, repair - 1));
              if (typeof invalidateStickChunk === 'function') invalidateStickChunk(s);
              count++;
              if (count >= areaLvl) break;
            }
          }
        }
        t.damageFlash = 0;
        this.healFlash = NOW;
        // Кулдаун ремонта: база 50 кадров (было 60), пол 8 (было 15).
        // Учитываются ОБЕ прокачки скорости:
        //   • engineerSpeed (+30%/ур) — раньше вопреки sub-описанию
        //     влияла ТОЛЬКО на передвижение (climbSpeed), а не на ремонт;
        //   • engineerRepair2 (+20%/ур) — ускоряла ремонт и раньше.
        // При обоих max: 50 / (1 + 1.2 + 0.8) = 17 кадров ≈ 0.28 сек,
        // в 3 раза быстрее базовых 50 кадров ≈ 0.83 сек.
        // Кулдаун: база 50, пол 6. engineerTurbo (+50%/ур) — сильнее,
        // чем engineerSpeed (+30%) и engineerRepair2 (+20%).
        // При всех max (4+4+3): 50/(1+1.2+0.8+1.5) ≈ 11 кадров = 0.18с.
        const _repairSpeedMul = 1
          + 0.30 * (economy.upgrades.engineerSpeed || 0)
          + 0.20 * (economy.upgrades.engineerRepair2 || 0)
          + 0.50 * (economy.upgrades.engineerTurbo || 0);
        this.repairCooldown = Math.max(6, Math.round(50 / _repairSpeedMul));
        t.medicBy = null;
        const next = this.findDamagedStick();
        if (next && Math.abs(next.sy - this.y) < STICK_LEN * 3) {
          next.medicBy = this; this.target = next; this.state = 'move_along_tower'; return;
        }
        this.target = null; this.state = 'descend_eng'; return;
      }
      const step = Math.min(this.climbSpeed, Math.max(0.7, dist));
      const dirY = Math.sign(dy);
      const nextY = this.y + dirY * step;
      const nextFloor = Math.max(0, Math.floor((GROUND_Y - nextY) / STICK_LEN));
      if (!hasVerticalAt(this.repairCol, nextFloor)) {
        const alt = tryDetour(this.repairCol, nextFloor);
        if (alt >= 0) {
          this.repairCol = alt;
          const level = (GROUND_Y - this.y) / STICK_LEN;
          const desiredX = colXat(Math.max(0, level), this.repairCol);
          const ddx = desiredX - this.x;
          this.x += Math.sign(ddx) * Math.min(this.climbSpeed, Math.abs(ddx));
          return;
        } else { this.target = null; this.state = 'descend_eng'; return; }
      }
      this.y += dirY * step;
      const level = (GROUND_Y - this.y) / STICK_LEN;
      const desiredX = colXat(Math.max(0, level), this.repairCol);
      const ddx = desiredX - this.x;
      this.x += Math.sign(ddx) * Math.min(this.climbSpeed, Math.abs(ddx));
    }
    else if (this.state === 'move_along_tower') {
      const t = this.target;
      if (!t || t.location !== 'installed' || t.hp >= t.maxHp) {
        if (t) t.medicBy = null;
        this.target = null; this.state = 'descend_eng'; return;
      }
      const col = this.findClosestColTo(t.sx);
      const level = Math.max(0, (GROUND_Y - this.y) / STICK_LEN);
      const curFloor = Math.floor(level);
      if (!hasVerticalAt(this.repairCol, curFloor)) {
        const alt = tryDetour(this.repairCol, curFloor);
        if (alt >= 0) this.repairCol = alt;
        else { this.state = 'descend_eng'; return; }
      } else this.repairCol = col;
      const desiredX = colXat(level, this.repairCol);
      const ddx = desiredX - this.x;
      if (Math.abs(ddx) < 2) { this.state = 'climb_repair'; return; }
      this.x += Math.sign(ddx) * Math.min(this.climbSpeed, Math.abs(ddx));
      this.y += (t.sy - this.y) * 0.05;
    }
    else if (this.state === 'descend_eng') {
      const target = GROUND_Y - 3;
      const dy = target - this.y;
      if (Math.abs(dy) < 2) { this.y = target; this.state = 'idle'; return; }
      const step = Math.min(this.climbSpeed * 2.5, Math.abs(dy));
      const nextY = this.y + step;
      const nextFloor = Math.max(0, Math.floor((GROUND_Y - nextY) / STICK_LEN));
      if (!hasVerticalAt(this.repairCol, nextFloor)) {
        const alt = tryDetour(this.repairCol, nextFloor);
        if (alt >= 0) {
          this.repairCol = alt;
          const level = (GROUND_Y - this.y) / STICK_LEN;
          const desiredX = colXat(Math.max(0, level), this.repairCol);
          const ddx = desiredX - this.x;
          this.x += Math.sign(ddx) * Math.min(this.climbSpeed, Math.abs(ddx));
          return;
        }
        this.state = 'falling_eng'; this.vy = 0; return;
      }
      this.y = nextY;
      if (!kingColumnIntact(this.repairCol || 0, this.y)) {
        this.state = 'falling_eng'; this.vy = 0;
      }
    }
    else if (this.state === 'falling_eng') {
      this.vy = Math.min(this.vy + 0.25, 2.2);
      this.y += this.vy;
      if (this.y >= GROUND_Y - 3) { this.y = GROUND_Y - 3; this.vy = 0; this.state = 'idle'; }
    }
  }
  findClosestColTo(x) {
    let best = 0, bestD = Infinity;
    for (let c = 0; c < BUILD_CONFIG.baseCols; c++) {
      const cx = colXat(0, c);
      const d = Math.abs(cx - x);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }
  // Установленная h/d, начинающаяся на fromCol и уводящая ближе к targetCol.
  findTransitionFor(fromCol, fromLevel, targetCol) {
    let best = null, bestScore = Infinity;
    for (const [idx, s] of installed) {
      const slot = plan[idx];
      if (!slot) continue;
      if (slot.type !== 'd' && slot.type !== 'h') continue;
      let aCol, aLevel, bCol, bLevel;
      if (slot.type === 'd') {
        aCol = slot.standCol; aLevel = slot.standLevel;
        bCol = slot.toCol;    bLevel = slot.toLevel;
      } else {
        aCol = slot.standCol;     aLevel = slot.standLevel;
        bCol = slot.standCol + 1; bLevel = slot.standLevel;
      }
      const dirs = [
        [aCol, aLevel, bCol, bLevel],
        [bCol, bLevel, aCol, aLevel],
      ];
      for (const [fc, fl, tc, tl] of dirs) {
        if (fc !== fromCol) continue;
        if (tc === fromCol) continue;
        const fromDist = Math.abs(fromCol - targetCol);
        const toDist   = Math.abs(tc - targetCol);
        if (toDist >= fromDist) continue;
        const levelPenalty = Math.abs(fl - fromLevel) * 2;
        const score = toDist * 100 + levelPenalty;
        if (score < bestScore) {
          bestScore = score;
          best = { slot, idx, fromCol: fc, fromLevel: fl, toCol: tc, toLevel: tl };
        }
      }
    }
    return best;
  }
  findDamagedStick() {
    let best = null, bestD2 = Infinity;
    const px = this.x, py = this.y;
    for (const s of installed.values()) {
      if (s.hp >= s.maxHp || s.medicBy) continue;
      const dx = s.sx - px;
      if (dx * dx >= bestD2) continue;
      const dy = s.sy - py;
      const d2 = dx*dx + dy*dy;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    return best;
  }
  tickForeman() {
    if (Math.random() < 0.01) {
      this.wanderDir = Math.random() * Math.PI * 2;
      this.wanderTimer = 60 + Math.random() * 120;
    }
    this.wanderStep();
  }
  draw() {
    if (this.y > GROUND_Y - 20) {
      drawUnitShadow(this.x, GROUND_Y - 1, this.r * 1.2, 1.4);
    }
    if (settings.showHitbox) {
      ctx.strokeStyle = 'rgba(0,255,0,0.6)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(this.x, this.y, this.r+1, 0, Math.PI*2); ctx.stroke();
    }
    if (this.role === 'engineer' && this.healFlash) {
      const age = NOW - this.healFlash;
      if (age < 500) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, 6 + (500 - age) * 0.02, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(80,200,80,${0.6 * (1 - age/500)})`;
        ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
    if (this.role === 'foreman') {
      const t = NOW / 1000;
      const radius = getForemanAuraRadius();
      ctx.beginPath();
      ctx.arc(this.x, this.y, radius + Math.sin(t * 3) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,200,60,0.22)';
      ctx.lineWidth = 2; ctx.stroke();
    }
    if (this.role !== 'foreman' && this._foremanBoostUntil > NOW && this._foremanBoost > 0) {
      const remain = this._foremanBoostUntil - NOW;
      const a = 0.35 + 0.45 * Math.sin(NOW / 160);
      ctx.beginPath();
      ctx.arc(this.x + 2.4, this.y - 3, 1.1, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,215,80,${a})`;
      ctx.fill();
      if (remain < 800) {
        ctx.strokeStyle = `rgba(255,180,40,${a * 0.8})`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r + 1.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fillStyle = '#111'; ctx.fill();
    ctx.beginPath(); ctx.arc(this.x, this.y, 1.1, 0, Math.PI * 2);
    ctx.fillStyle = _TIK_ROLE_COLORS[this.role] || '#000'; ctx.fill();
    if (this.role === 'builder' && this.carryingNail) {
      ctx.beginPath(); ctx.arc(this.x + 3, this.y - 3, 1.2, 0, Math.PI * 2);
      ctx.fillStyle = '#c0c0c8'; ctx.fill();
    }
    if (this.role === 'lumberjack' && this.state === 'chop') {
      // dir — сторона, phase — 1 (удар)..0 (покой), tilt — угол замаха.
      const treeX = (this.target && typeof this.target.x === 'number') ? this.target.x : null;
      const dir = treeX !== null ? (Math.sign(treeX - this.x) || 1) : 1;
      const phase = this.swingAnim > 0 ? this.swingAnim / 6 : 0;
      const tilt = 0.35 - phase * 1.1;

      ctx.save();
      ctx.translate(this.x + dir * 3.5, this.y - 4);
      ctx.scale(dir, 1);
      ctx.rotate(tilt);

      // Рукоятка (деревянная)
      ctx.strokeStyle = '#7a4a20';
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.lineTo(0, -6);
      ctx.stroke();
      // Лёгкая прожилка
      ctx.strokeStyle = 'rgba(40,20,5,0.5)';
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      ctx.moveTo(-0.3, 3);
      ctx.lineTo(-0.3, -5.5);
      ctx.stroke();

      // Лезвие (стальное)
      ctx.fillStyle = '#c8c8d0';
      ctx.strokeStyle = '#4a4a52';
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      ctx.moveTo(-1, -6);
      ctx.lineTo(4, -7.6);
      ctx.lineTo(4, -3.4);
      ctx.lineTo(-1, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Блик
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(0, -6.3);
      ctx.lineTo(3.2, -7);
      ctx.stroke();

      ctx.restore();
    }
    if (this.haulKind === 'ore') {
      const bx = this.x + (this.dragDir >= 0 ? 3 : -3);
      const by = this.y - 4;
      const n = Math.min(3, this.haulAmount || 1);
      for (let i = 0; i < n; i++) {
        const ox = bx + (i - (n-1)/2) * 1.6;
        const oy = by + (i % 2) * 1.2;
        ctx.beginPath();
        ctx.arc(ox, oy, 1.4, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 ? '#a06030' : '#c08040';
        ctx.fill();
        ctx.strokeStyle = 'rgba(60,30,10,0.65)';
        ctx.lineWidth = 0.4; ctx.stroke();
      }
    } else if (this.haulKind === 'nails') {
      const bx = this.x + (this.dragDir >= 0 ? 3 : -3);
      const by = this.y - 4;
      const n = Math.min(3, this.haulAmount || 1);
      for (let i = 0; i < n; i++) {
        const nx = bx + (i - (n-1)/2) * 1.4;
        ctx.strokeStyle = '#e0e0e8';
        ctx.lineWidth = 0.9; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(nx, by - 2);
        ctx.lineTo(nx, by + 1);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(nx - 0.8, by - 2);
        ctx.lineTo(nx + 0.8, by - 2);
        ctx.stroke();
      }
    }
    if (this.role === 'engineer') {
      ctx.strokeStyle = '#c8c8d0'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(this.x + 2, this.y - 1);
      ctx.lineTo(this.x + 6, this.y - 5);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(this.x + 6, this.y - 5, 1.8, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.state === 'falling' || this.state === 'falling_eng') {
      drawParachute(this.x, this.y - this.r - 2);
    }
  }
}

const tiks = [];
function spawnStartingTiks() {
  const baseCounts = {
    lumberjack: 1, handyman: 2, builder: 1,
    shooter: 0, sniper: 0, foreman: 0, engineer: 0,
  };
  for (const [role, baseCount] of Object.entries(baseCounts)) {
    const total = baseCount + (economy.upgrades[role] || 0);
    for (let i = 0; i < total; i++) {
      const x = 280 + Math.random() * 120;
      tiks.push(new Tik(role, x, GROUND_Y - 3));
    }
  }
}

