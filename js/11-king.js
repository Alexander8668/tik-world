// Таблицы состояний короля для быстрых lookup'ов. Раньше King.draw()
// создавал массивы строк ['to_base', 'climbing', …] и вызывал .includes()
// на КАЖДЫЙ кадр — 2 массива + 2 линейных поиска по 4-6 элементов 60 раз
// в секунду. Теперь это две модульные хэш-таблицы, lookup O(1).
const _KING_LIFT_STATES = {
  to_base: 1, climbing: 1, to_cherry: 1, taking_cherry: 1, descending: 1, falling: 1,
};
const _KING_NO_GROUND_SHADOW = {
  climbing: 1, to_cherry: 1, taking_cherry: 1, descending: 1,
};
// ===== 11-king.js — король, победа =====

let king = null;
let victory = null;
let bossSpawnedForThisClimb = false;
function kingFloorSupported(k, floor) {
  if (floor < 0) return true;
  // Король у самой земли держится землёй — балка 0-го уровня не обязательна
  if (floor === 0 && k.y >= GROUND_Y - 10) return true;
  const idx = findVerticalSlot(floor, k.climbCol);
  return idx >= 0 && installed.has(idx);
}

class King {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.r = 7; this.climbCol = 0; this.walkSpeed = 1.1; this.vy = 0;
    this.state = 'on_throne'; this.bobPhase = 0; this.facing = 1;
    this.hasCherry = false; this.takingTimer = 0;
    this.roarUntil = 0; this.roarCooldownUntil = 0; this.roarPulse = 0;
  }
  get climbSpeed() {
    const slow = 1 + 0.05 * (economy.upgrades.slowKing || 0);
    return 0.15 * getKingSpeedMul() / slow;
  }
  update() {
    this.bobPhase += 0.08;
    if (this.state === 'on_throne') {
      if (!this.hasCherry && cherry.ready && !victory) {
        this.climbCol = Math.floor((BUILD_CONFIG.baseCols - 1) / 2);
        this.state = 'to_base';
      }
      return;
    }
    if (this.state === 'to_base') {
      const baseX = colXat(0, this.climbCol);
      const dx = baseX - this.x;
      this.facing = Math.sign(dx) || this.facing;
      if (Math.abs(dx) > 2) { this.x += Math.sign(dx) * this.walkSpeed; this.y = GROUND_Y - 6; }
      else { this.x = baseX; this.state = 'climbing'; }
      return;
    }
    if (this.state === 'climbing') {
      const curLevel = (GROUND_Y - this.y) / STICK_LEN;
      const curFloor = Math.max(0, Math.floor(curLevel));
      if (!kingFloorSupported(this, curFloor)) {
        this.hasCherry = false; this.state = 'falling'; this.vy = 0; return;
      }
      const topY = planTopY() + 6;
      if (this.y <= topY) { this.y = topY; this.state = 'to_cherry'; return; }
      const prevY = this.y;
      this.y -= this.climbSpeed;
      const level = (GROUND_Y - this.y) / STICK_LEN;
      const desiredX = colXat(Math.max(0, level), this.climbCol);
      const ddx = desiredX - this.x;
      if (Math.abs(ddx) > 0.3) this.x += Math.sign(ddx) * Math.min(this.climbSpeed * 1.6, Math.abs(ddx));
      // Страховка: если y не меняется — завис, принудительно падаем вниз
      if (Math.abs(this.y - prevY) < 0.001) {
        this._stuckFrames = (this._stuckFrames || 0) + 1;
        if (this._stuckFrames > 90) {
          this._stuckFrames = 0;
          this.hasCherry = false;
          this.state = 'falling';
          this.vy = 0;
        }
      } else {
        this._stuckFrames = 0;
      }
      return;
    }
    if (this.state === 'to_cherry') {
      const targetX = cherry.x;
      const targetY = cherry.y + 24;
      const dx = targetX - this.x, dy = targetY - this.y;
      const d = Math.hypot(dx, dy);
      if (d < 3) { this.state = 'taking_cherry'; this.takingTimer = 40; return; }
      const step = Math.min(1.2, d);
      this.x += dx/d * step; this.y += dy/d * step;
      return;
    }
    if (this.state === 'taking_cherry') {
      this.takingTimer--;
      if (this.takingTimer <= 0) {
        this.hasCherry = true; cherry.collected = true;
        cherry.popAt = NOW;
        this.state = 'descending';
      }
      return;
    }
    if (this.state === 'descending') {
      const baseY = GROUND_Y - 6;
      const step = this.climbSpeed * 1.6;
      const nextY = Math.min(this.y + step, baseY);
      const startFloor = Math.floor((GROUND_Y - this.y) / STICK_LEN);
      const endFloor = Math.max(0, Math.floor((GROUND_Y - nextY) / STICK_LEN));
      for (let f = startFloor - 1; f >= endFloor; f--) {
        if (f < 0) break;
        if (!kingFloorSupported(this, f)) {
          this.hasCherry = false; cherry.collected = false;
          this.state = 'falling'; this.vy = 0; return;
        }
      }
      this.y = nextY;
      const level = (GROUND_Y - this.y) / STICK_LEN;
      const desiredX = colXat(Math.max(0, level), this.climbCol);
      const ddx = desiredX - this.x;
      if (Math.abs(ddx) > 0.3) this.x += Math.sign(ddx) * Math.min(this.climbSpeed * 1.6, Math.abs(ddx));
      if (this.y >= baseY) { this.y = baseY; this.state = 'returning'; }
      return;
    }
    if (this.state === 'falling') {
      this.vy = Math.min(this.vy + 0.25, 2.2);
      this.y += this.vy;
      if (this.y >= GROUND_Y - 6) { this.y = GROUND_Y - 6; this.vy = 0; this.state = 'returning'; }
      return;
    }
    if (this.state === 'returning') {
      const dx = throne.x - this.x;
      this.facing = Math.sign(dx) || this.facing;
      if (Math.abs(dx) > 2) { this.x += Math.sign(dx) * this.walkSpeed; this.y = GROUND_Y - 6; }
      else {
        this.x = throne.x;
        const dy = throne.y - this.y;
        if (Math.abs(dy) < 0.8) {
          this.y = throne.y; this.state = 'on_throne';
          if (this.hasCherry && !victory) {
            victory = { time: NOW };
            const reward = prestigeLevel + 1;
            economy.shards += 100 * (1 + prestigeLevel * 0.5) * getShardMul();
            economy.gold += 50 * (1 + prestigeLevel * 0.5);
            economy.cherries += reward;
            log(`Победа! +${reward} 🍒`);
            updateCurrencyUI();
            document.getElementById('prestigeBtn').classList.add('shown');
            paused = true;
            wave.active = false;
            wave.countdown = Infinity;
            if (typeof saveGame === 'function') saveGame();
          }
        } else this.y += Math.sign(dy) * Math.min(0.8, Math.abs(dy));
      }
      return;
    }
  }
  kingRoar() {
    if (NOW < this.roarCooldownUntil) return false;
    // Крик открывается узлом kingRoar в дереве навыков.
    if ((economy.upgrades.kingRoar || 0) <= 0) {
      // Лёгкий фидбэк: клик обработан, но крик не изучен.
      if (typeof audio !== 'undefined' && audio.error) audio.error();
      if (typeof spawnDamageNumber === 'function') {
        spawnDamageNumber(this.x, this.y - 16, '🔒', '#aa8888');
      }
      return false;
    }
    // Крик не работает, пока король ползёт/спускается/падает — он занят.
    // Работает: on_throne, to_base, returning (по земле).
    if (this.state === 'climbing' || this.state === 'to_cherry'
     || this.state === 'taking_cherry' || this.state === 'descending'
     || this.state === 'falling') return false;
    this.roarCooldownUntil = NOW + getKingRoarCooldown();
    // Крит-клик: 15% шанс. ×2 бафф, ×2 длительность, красное кольцо шире.
    const isCrit = Math.random() < 0.15;
    const dur = getKingRoarDuration() * (isCrit ? 2 : 1);
    this.roarUntil = NOW + dur;
    this.roarPulse = NOW;
    this._roarWasCrit = isCrit;
    for (const t of tiks) {
      let bonus = getKingRoarBonusForRole(t.role);
      if (isCrit) bonus *= 2;
      t._roarBonus = bonus;
      t._roarUntil = this.roarUntil;
    }
    spawnParticles(this.x, this.y - 12, isCrit ? 20 : 12, {
      color: isCrit ? '#ff4040' : '#ffd060', speed: 3, life: 30, gravity: -0.05, size: 2,
    });
    if (isCrit) audio.kingRoarCrit(); else audio.kingRoar();
    return true;
  }
  draw() {
    drawUnitShadow(this.x, GROUND_Y - 1, this.r * 1.3, 1.6);
    if (this.roarPulse && NOW - this.roarPulse < 600) {
      const age = NOW - this.roarPulse;
      const p = age / 600;
      const isCrit = !!this._roarWasCrit;
      // Финальный радиус волны = радиус действия крика (getKingRoarRadius,
      // растёт от roarRadius). Крит шире на 15%. Раньше было захардкожено
      // 180/120 px — прокачка радиуса не была видна на волне.
      const _roarR = getKingRoarRadius() * (isCrit ? 1.15 : 1.0);
      const r = 20 + p * (_roarR - 20);
      ctx.beginPath();
      ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
      if (isCrit) {
        ctx.strokeStyle = `rgba(255,60,60,${(1 - p) * 0.9})`;
        ctx.lineWidth = 4 * (1 - p) + 1.5;
      } else {
        ctx.strokeStyle = `rgba(255,215,80,${(1 - p) * 0.8})`;
        ctx.lineWidth = 3 * (1 - p) + 1;
      }
      ctx.stroke();
    }
    if ((economy.upgrades.kingLift || 0) > 0) {
      const inLift = !!_KING_LIFT_STATES[this.state];
      if (inLift && this.y < GROUND_Y - 12) {
        const carW = 24, carH = 28;
        const cx = this.x, cy = this.y;
        ctx.fillStyle = 'rgba(40,50,70,0.9)';
        ctx.fillRect(cx - carW/2, cy - carH/2 - 2, carW, carH);
        ctx.strokeStyle = '#8ab0e0'; ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - carW/2, cy - carH/2 - 2, carW, carH);
        ctx.fillStyle = 'rgba(180,220,255,0.35)';
        ctx.fillRect(cx - carW/2 + 3, cy - carH/2 + 2, carW - 6, 8);
      }
    }
    const bob = this.state === 'on_throne' ? Math.sin(this.bobPhase) * 0.6 : 0;
    if (!_KING_NO_GROUND_SHADOW[this.state]) {
      ctx.beginPath(); ctx.ellipse(this.x, GROUND_Y - 1, this.r * 0.8, 1.6, 0, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fill();
    }
    if (this.state !== 'falling') {
      ctx.beginPath();
      ctx.moveTo(this.x - 5, this.y - this.r - 1);
      ctx.lineTo(this.x - 4, this.y - this.r - 6);
      ctx.lineTo(this.x - 1.5, this.y - this.r - 3);
      ctx.lineTo(this.x + 1.5, this.y - this.r - 3);
      ctx.lineTo(this.x + 4, this.y - this.r - 6);
      ctx.lineTo(this.x + 5, this.y - this.r - 1);
      ctx.closePath();
      ctx.fillStyle = '#e8b73a'; ctx.fill();
      ctx.strokeStyle = '#7a5a15'; ctx.lineWidth = 0.8; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(this.x, this.y + bob, this.r, 0, Math.PI*2);
    ctx.fillStyle = '#1a1a1a'; ctx.fill();
    ctx.beginPath(); ctx.arc(this.x, this.y + bob, 2.2, 0, Math.PI*2);
    ctx.fillStyle = victory && this.hasCherry ? '#4ad84a'
                  : this.hasCherry ? '#d84a4a' : '#e8b73a';
    ctx.fill();
    if (this.hasCherry) {
      const side = this.facing >= 0 ? 1 : -1;
      const cx = this.x + side * 11, cy = this.y + 1;
      const r = 6;
      // Черешок
      ctx.strokeStyle = '#3a6a20';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.5);
      ctx.quadraticCurveTo(cx + 3 * side, cy - r * 1.6, cx + 5 * side, cy - r * 2);
      ctx.stroke();
      // Ягода слоями (сферное затенение)
      ctx.beginPath(); ctx.arc(cx, cy, r + 0.6, 0, Math.PI * 2);
      ctx.fillStyle = '#6a0a10'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#b81818'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx - r * 0.15, cy - r * 0.15, r * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = '#d82828'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#f04040'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx - r * 0.42, cy - r * 0.42, r * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,230,230,0.9)'; ctx.fill();
      // Пупок
      ctx.beginPath(); ctx.arc(cx - r * 0.05, cy - r * 0.78, r * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#4a0810'; ctx.fill();
      // Листик у черешка
      ctx.fillStyle = '#3a8a30';
      ctx.beginPath();
      ctx.ellipse(cx + 5 * side, cy - r * 2, 3, 1.6, 0.4 * side, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.state === 'falling') {
      drawParachute(this.x, this.y - this.r - 2);
    }
  }
}

