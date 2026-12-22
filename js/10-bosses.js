// ===== 10-bosses.js — все боссы =====

// ── Переиспользуемый буфер для снимка installed.values() в боссах ────────
// Все боссы вызывают снимок раз в shootCooldown (~2-3 сек на каждого).
// Переиспользуемый буфер убирает аллокацию массива на 200+ элементов
// при каждом залпе. В игре одновременно только один босс, конкурентного
// доступа нет.
// ВАЖНО: НЕ использовать внутри for...of с damageStick — там нужен
// именно [...installed.values()] как защита от мутации Set'а.
const _bossTargetsBuf = [];
function _bossTargets() {
  _bossTargetsBuf.length = 0;
  for (const s of installed.values()) _bossTargetsBuf.push(s);
  return _bossTargetsBuf;
}

let boss = null;
function killBoss() {
  if (!boss || !boss.alive) return;
  boss.alive = false;
  economy.shards += 60 * getShardMul();
  economy.gold += 25;
  stats.bossesKilled++;
  stats.goldEarned += 25;
  updateCurrencyUI();
}


class Boss {
  constructor() {
    this.variant = 'pent'; this.name = 'ПЯТИГРАННИК'; this.sides = 5;
    this.x = Math.min(BUILD.centerX + 260, PIT.x - 80);
    this.y = GROUND_Y - 260 - Math.random() * 120;
    this.r = 22 + prestigeLevel * 2;
    this.maxHp = 30 + prestigeLevel * 15;
    this.hp = this.maxHp; this.alive = true;
    this.shootCooldown = 90; this.rot = 0; this.rotSpeed = 0.008 + prestigeLevel * 0.003;
    this.hitFlash = 0; this.bobPhase = Math.random() * Math.PI * 2;
    this.baseY = this.y; this.shotsPerVolley = 1;
    this.glowColor = '180,40,40'; this.bodyColor = '#5a1a2a'; this.bodyColorHit = '#c03030';
    this.lastHitTime = 0;
  }
  update() {
    if (this.hp <= 0) { this.alive = false; return; }
    this.rot += this.rotSpeed; this.bobPhase += 0.03;
    this.y = this.baseY + Math.sin(this.bobPhase) * 14;
    if (this.shootCooldown > 0) { this.shootCooldown--; return; }
    const targets = _bossTargets();
    if (targets.length === 0) { this.shootCooldown = 60; return; }
    // Math.sqrt вместо Math.hypot: Boss.update стреляет каждый вызов,
    // Math.hypot в V8 в разы дороже sqrt, а переполнение невозможно
    // (координаты в сотнях пикселей).
    const t1 = targets[Math.floor(Math.random() * targets.length)];
    const dx1 = t1.sx - this.x, dy1 = t1.sy - this.y;
    const d1 = Math.sqrt(dx1*dx1 + dy1*dy1) || 1;
    bossBullets.push(new BossBullet(this.x, this.y, dx1/d1*5, dy1/d1*5));
    if (this.shotsPerVolley >= 2 && targets.length > 1) {
      let t2 = targets[Math.floor(Math.random() * targets.length)];
      let guard = 0;
      while (t2 === t1 && guard++ < 5) t2 = targets[Math.floor(Math.random() * targets.length)];
      const dx2 = t2.sx - this.x, dy2 = t2.sy - this.y;
      const d2 = Math.sqrt(dx2*dx2 + dy2*dy2) || 1;
      bossBullets.push(new BossBullet(this.x, this.y, dx2/d2*5, dy2/d2*5));
    }
    this.shootCooldown = Math.max(50, 90 - prestigeLevel * 8) + Math.random() * 60;
  }
  draw() {
    ctx.save();
    ctx.translate(this.x, this.y); ctx.rotate(this.rot);
    let scale = 1;
    const age = NOW - this.hitFlash;
    if (age < 200) scale = 1 + (1 - age/200) * 0.2;
    // Кэш аура-градиента по (glowColor|r): пересборка при смене босса.
    // Раньше createRadialGradient + 2 addColorStop каждый кадр.
    const _gKey = this.glowColor + '|' + this.r;
    let _gc = Boss._glowCache;
    if (!_gc) _gc = Boss._glowCache = { key: null, grad: null };
    let g;
    if (_gc.key === _gKey && _gc.grad) {
      g = _gc.grad;
    } else {
      g = ctx.createRadialGradient(0, 0, this.r*0.5, 0, 0, this.r*1.5);
      g.addColorStop(0, `rgba(${this.glowColor},0.35)`);
      g.addColorStop(1, `rgba(${this.glowColor},0)`);
      _gc.key = _gKey;
      _gc.grad = g;
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, this.r * 1.5 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < this.sides; i++) {
      const a = (i / this.sides) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * this.r * scale;
      const py = Math.sin(a) * this.r * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = age < 200 ? this.bodyColorHit : this.bodyColor;
    ctx.fill();
    ctx.strokeStyle = '#1a0a14'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    this.drawHPBar();
  }
  drawHPBar() {
    const barW = 66, barH = 5;
    const bx = this.x - barW/2, by = this.y - this.r - 14;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(bx-1, by-1, barW+2, barH+2);
    ctx.fillStyle = this.bodyColor; ctx.fillRect(bx, by, barW, barH);
    const hpFrac = Math.max(0, this.hp / this.maxHp);
    ctx.fillStyle = hpFrac > 0.5 ? '#d04040' : (hpFrac > 0.2 ? '#d08020' : '#803030');
    ctx.fillRect(bx, by, barW * hpFrac, barH);
    ctx.fillStyle = '#ffe0a0';
    ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(this.name, this.x, by - 6);
    ctx.textAlign = 'start';
  }
}

class HexBoss extends Boss {
  constructor() {
    super();
    this.variant = 'hex'; this.name = 'ГЕКСАГОН'; this.sides = 6;
    this.maxHp = 45; this.hp = this.maxHp;
    this.shotsPerVolley = 2;
    this.glowColor = '180,40,180'; this.bodyColor = '#3a1a3a'; this.bodyColorHit = '#a030a0';
  }
}

class RocketBoss extends Boss {
  constructor() {
    super();
    this.variant = 'rocket'; this.name = 'РАКЕТОГРАННИК'; this.sides = 7;
    this.maxHp = 60; this.hp = this.maxHp;
    this.glowColor = '255,120,40'; this.bodyColor = '#4a1010'; this.bodyColorHit = '#ff6020';
    this.shootCooldown = 130;
  }
  update() {
    if (this.hp <= 0) { this.alive = false; return; }
    this.rot += this.rotSpeed; this.bobPhase += 0.025;
    this.y = this.baseY + Math.sin(this.bobPhase) * 18;
    if (this.shootCooldown > 0) { this.shootCooldown--; return; }
    const targets = _bossTargets();
    if (targets.length === 0) { this.shootCooldown = 60; return; }
    for (let i = 0; i < 2; i++) {
      const t = targets[Math.floor(Math.random() * targets.length)];
      bossBullets.push(new RocketBullet(this.x, this.y, t));
    }
    this.shootCooldown = 210 + Math.random() * 60;
  }
}

class LaserBoss extends Boss {
  constructor() {
    super();
    this.variant = 'laser'; this.name = 'ЛАЗЕРОГРАННИК'; this.sides = 6;
    this.maxHp = 85; this.hp = this.maxHp; this.r = 28;
    this.glowColor = '120,80,255'; this.bodyColor = '#2a1a4a'; this.bodyColorHit = '#9060ff';
    this.shootCooldown = 140; this.laserCooldown = 220;
  }
  update() {
    if (this.hp <= 0) { this.alive = false; return; }
    this.rot += this.rotSpeed; this.bobPhase += 0.02;
    this.y = this.baseY + Math.sin(this.bobPhase) * 20;
    if (this.shootCooldown > 0) this.shootCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length > 0) {
        const t1 = targets[Math.floor(Math.random() * targets.length)];
        // Math.sqrt вместо Math.hypot — V8 hypot в разы дороже. Переполнение
        // невозможно (координаты в сотнях), деление на d1/d2 — только для
        // нормировки вектора скорости.
        const dx1 = t1.sx - this.x, dy1 = t1.sy - this.y;
        const d1 = Math.sqrt(dx1*dx1 + dy1*dy1) || 1;
        bossBullets.push(new BossBullet(this.x, this.y, dx1/d1*5, dy1/d1*5));
        if (targets.length > 1) {
          let t2 = targets[Math.floor(Math.random() * targets.length)];
          let guard = 0;
          while (t2 === t1 && guard++ < 5) t2 = targets[Math.floor(Math.random() * targets.length)];
          const dx2 = t2.sx - this.x, dy2 = t2.sy - this.y;
          const d2 = Math.sqrt(dx2*dx2 + dy2*dy2) || 1;
          bossBullets.push(new BossBullet(this.x, this.y, dx2/d2*5, dy2/d2*5));
        }
      }
      this.shootCooldown = 90 + Math.random() * 40;
    }
    if (this.laserCooldown > 0) this.laserCooldown--;
    else {
      const t = pickRandomInstalled();
      if (t) {
        bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 34, isLaser: true, toX: t.sx, toY: t.sy });
        // X-skip: балка длины ≤42 (sx — её центр) не может быть ближе 26 к
        // отрезку (this → t), если её sx дальше отрезка по X более чем на
        // 42/2 + 26 + запас = ~55. Экономит большинство distPointToLine
        // на широких башнях. distPointToLine — заметно дороже сравнения.
        const _sx0 = Math.min(this.x, t.sx) - 55;
        const _sx1 = Math.max(this.x, t.sx) + 55;
        for (const stick of [...installed.values()]) {
          if (stick.sx < _sx0 || stick.sx > _sx1) continue;
          const dist = distPointToLine(stick.sx, stick.sy, this.x, this.y, t.sx, t.sy);
          if (dist < 26) {
            damageStick(stick, 0, 0);
            damageStick(stick, 0, 0);
          }
        }
      }
      this.laserCooldown = 210 + Math.random() * 80;
    }
  }
  draw() {
    ctx.save();
    ctx.translate(this.x, this.y); ctx.rotate(this.rot);
    let scale = 1;
    const age = NOW - this.hitFlash;
    if (age < 200) scale = 1 + (1 - age/200) * 0.2;
    // Кэш аура-градиента на экземпляр: glowColor и r неизменны. Раньше
    // createRadialGradient + 2 addColorStop на каждый кадр (~60/сек).
    if (!this._auraGrad) {
      const _g = ctx.createRadialGradient(0, 0, this.r*0.5, 0, 0, this.r*1.7);
      _g.addColorStop(0, `rgba(${this.glowColor},0.4)`);
      _g.addColorStop(1, `rgba(${this.glowColor},0)`);
      this._auraGrad = _g;
    }
    ctx.fillStyle = this._auraGrad;
    ctx.beginPath(); ctx.arc(0, 0, this.r * 1.7 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < this.sides; i++) {
      const a = (i / this.sides) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * this.r * scale;
      const py = Math.sin(a) * this.r * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = age < 200 ? this.bodyColorHit : this.bodyColor;
    ctx.fill();
    ctx.strokeStyle = '#1a0a24'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 6 * scale, 0, Math.PI*2);
    ctx.fillStyle = '#c0e0ff'; ctx.fill();
    ctx.restore();
    this.drawHPBar();
  }
}

class DualLaserBoss extends LaserBoss {
  constructor() {
    super();
    this.variant = 'dual_laser'; this.name = 'ДВУЛАЗЕР'; this.sides = 8;
    this.maxHp = 130; this.hp = this.maxHp; this.r = 32;
    this.glowColor = '180,80,255'; this.bodyColor = '#3a105a'; this.bodyColorHit = '#b060ff';
  }
  update() {
    if (this.hp <= 0) { this.alive = false; return; }
    this.rot += this.rotSpeed; this.bobPhase += 0.02;
    this.y = this.baseY + Math.sin(this.bobPhase) * 20;
    if (this.shootCooldown > 0) this.shootCooldown--;
    else {
      const t = pickRandomInstalled();
      if (t) {
        // Math.sqrt вместо Math.hypot — нормировка скорости, переполнение
        // невозможно. Выстрел идёт каждые 75-110 кадров.
        const dx = t.sx - this.x, dy = t.sy - this.y;
        const d = Math.sqrt(dx*dx + dy*dy) || 1;
        bossBullets.push(new BossBullet(this.x, this.y, dx/d*5, dy/d*5));
      }
      this.shootCooldown = 75 + Math.random() * 35;
    }
    if (this.laserCooldown > 0) this.laserCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length >= 2) {
        const t1 = targets[Math.floor(Math.random() * targets.length)];
        let t2 = targets[Math.floor(Math.random() * targets.length)];
        let guard = 0;
        while (t2 === t1 && guard++ < 5) t2 = targets[Math.floor(Math.random() * targets.length)];
        // X-skip: балка длины ≤42 (sx — центр) не может быть ближе 28 к
        // отрезку (this → t.sx), если её sx вне [min-57, max+57].
        for (const t of [t1, t2]) {
          bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 36, isLaser: true, toX: t.sx, toY: t.sy });
          const _sx0 = Math.min(this.x, t.sx) - 57;
          const _sx1 = Math.max(this.x, t.sx) + 57;
          for (const stick of [...installed.values()]) {
            if (stick.sx < _sx0 || stick.sx > _sx1) continue;
            const dist = distPointToLine(stick.sx, stick.sy, this.x, this.y, t.sx, t.sy);
            if (dist < 28) {
              damageStick(stick, 0, 0);
              damageStick(stick, 0, 0);
            }
          }
        }
      } else if (targets.length > 0) {
        const t = targets[0];
        bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 36, isLaser: true, toX: t.sx, toY: t.sy });
        const _sx0 = Math.min(this.x, t.sx) - 57;
        const _sx1 = Math.max(this.x, t.sx) + 57;
        for (const stick of [...installed.values()]) {
          if (stick.sx < _sx0 || stick.sx > _sx1) continue;
          const dist = distPointToLine(stick.sx, stick.sy, this.x, this.y, t.sx, t.sy);
          if (dist < 28) damageStick(stick, 0, 0);
        }
      }
      this.laserCooldown = 160 + Math.random() * 60;
    }
  }
  draw() {
    ctx.save();
    ctx.translate(this.x, this.y); ctx.rotate(this.rot);
    let scale = 1;
    const age = NOW - this.hitFlash;
    if (age < 200) scale = 1 + (1 - age/200) * 0.2;
    // Кэш аура-градиента (см. LaserBoss.draw): glowColor и r неизменны.
    if (!this._auraGrad) {
      const _g = ctx.createRadialGradient(0, 0, this.r*0.5, 0, 0, this.r*1.8);
      _g.addColorStop(0, `rgba(${this.glowColor},0.45)`);
      _g.addColorStop(1, `rgba(${this.glowColor},0)`);
      this._auraGrad = _g;
    }
    ctx.fillStyle = this._auraGrad;
    ctx.beginPath(); ctx.arc(0, 0, this.r * 1.8 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < this.sides; i++) {
      const a = (i / this.sides) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * this.r * scale;
      const py = Math.sin(a) * this.r * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = age < 200 ? this.bodyColorHit : this.bodyColor;
    ctx.fill();
    ctx.strokeStyle = '#1a0a24'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 7 * scale, 0, Math.PI*2);
    ctx.fillStyle = '#e0c0ff'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 3 * scale, 0, Math.PI*2);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.restore();
    this.drawHPBar();
  }
}

class ArmageddonBoss extends Boss {
  constructor() {
    super();
    this.variant = 'armageddon'; this.name = '⚡ АРМАГЕДДОН'; this.sides = 8;
    this.maxHp = 130; this.hp = this.maxHp; this.r = 34;
    this.glowColor = '255,180,40'; this.bodyColor = '#4a1808'; this.bodyColorHit = '#ffb030';
    this.shootCooldown = 110; this.laserCooldown = 220; this.rotSpeed = 0.01;
  }
  update() {
    if (this.hp <= 0) { this.alive = false; return; }
    this.rot += this.rotSpeed; this.bobPhase += 0.02;
    this.y = this.baseY + Math.sin(this.bobPhase) * 22;
    if (this.shootCooldown > 0) this.shootCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length > 0) {
        for (let i = 0; i < 4; i++) {
          const t = targets[Math.floor(Math.random() * targets.length)];
          bossBullets.push(new RocketBullet(this.x, this.y, t));
        }
      }
      this.shootCooldown = 120 + Math.random() * 60;
    }
    if (this.laserCooldown > 0) this.laserCooldown--;
    else {
      const t = pickRandomInstalled();
      if (t) {
        bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 30, isLaser: true, toX: t.sx, toY: t.sy });
        // X-skip: балка длины ≤42 (sx — её центр) не может быть ближе 25 к
        // лучу (this → t.sx), если её sx вне [min-R-margin, max+R+margin].
        // Итерация Set напрямую — без аллокации массива [...values()].
        const _lx0 = Math.min(this.x, t.sx) - 27;
        const _lx1 = Math.max(this.x, t.sx) + 27;
        for (const stick of installed.values()) {
          if (stick.sx < _lx0 || stick.sx > _lx1) continue;
          const dist = distPointToLine(stick.sx, stick.sy, this.x, this.y, t.sx, t.sy);
          if (dist < 25) damageStick(stick, 0, 0);
        }
      }
      this.laserCooldown = 300 + Math.random() * 100;
    }
  }
  draw() {
    ctx.save();
    ctx.translate(this.x, this.y); ctx.rotate(this.rot);
    let scale = 1;
    const age = NOW - this.hitFlash;
    if (age < 200) scale = 1 + (1 - age/200) * 0.2;
    // Кэш аура-градиента (см. LaserBoss.draw): glowColor и r неизменны.
    if (!this._auraGrad) {
      const _g = ctx.createRadialGradient(0, 0, this.r*0.5, 0, 0, this.r*1.8);
      _g.addColorStop(0, `rgba(${this.glowColor},0.45)`);
      _g.addColorStop(1, `rgba(${this.glowColor},0)`);
      this._auraGrad = _g;
    }
    ctx.fillStyle = this._auraGrad;
    ctx.beginPath(); ctx.arc(0, 0, this.r * 1.8 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < this.sides; i++) {
      const a = (i / this.sides) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * this.r * scale;
      const py = Math.sin(a) * this.r * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = age < 200 ? this.bodyColorHit : this.bodyColor;
    ctx.fill();
    ctx.strokeStyle = '#2a0808'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 8 * scale, 0, Math.PI*2);
    ctx.fillStyle = '#ffd060'; ctx.fill();
    ctx.strokeStyle = '#3a1008'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    this.drawHPBar();
  }
}

class OmegaBoss extends Boss {
  constructor() {
    super();
    this.variant = 'omega'; this.name = '🌌 ОМЕГА'; this.sides = 10;
    this.maxHp = 320; this.hp = this.maxHp; this.r = 68;
    this.glowColor = '255,80,180'; this.bodyColor = '#3a0838'; this.bodyColorHit = '#ff50c0';
    this.shootCooldown = 100; this.laserCooldown = 180; this.rotSpeed = 0.012;
  }
  update() {
    if (this.hp <= 0) { this.alive = false; return; }
    this.rot += this.rotSpeed; this.bobPhase += 0.018;
    this.y = this.baseY + Math.sin(this.bobPhase) * 24;
    if (this.shootCooldown > 0) this.shootCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length > 0) {
        for (let i = 0; i < 6; i++) {
          const t = targets[Math.floor(Math.random() * targets.length)];
          bossBullets.push(new RocketBullet(this.x, this.y, t));
        }
      }
      this.shootCooldown = 130 + Math.random() * 50;
    }
    if (this.laserCooldown > 0) this.laserCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length >= 2) {
        const t1 = targets[Math.floor(Math.random() * targets.length)];
        let t2 = targets[Math.floor(Math.random() * targets.length)];
        let guard = 0;
        while (t2 === t1 && guard++ < 5) t2 = targets[Math.floor(Math.random() * targets.length)];
        // X-skip + итерация Set без копии: балка длины ≤42 с центром sx
        // не может быть ближе 30 к лучу, если sx вне [min-32, max+32].
        for (const t of [t1, t2]) {
          bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 35, isLaser: true, toX: t.sx, toY: t.sy });
          const _lx0 = Math.min(this.x, t.sx) - 32;
          const _lx1 = Math.max(this.x, t.sx) + 32;
          for (const stick of installed.values()) {
            if (stick.sx < _lx0 || stick.sx > _lx1) continue;
            const dist = distPointToLine(stick.sx, stick.sy, this.x, this.y, t.sx, t.sy);
            if (dist < 30) damageStick(stick, 0, 0);
          }
        }
      }
      this.laserCooldown = 240 + Math.random() * 100;
    }
  }
  draw() {
    ctx.save();
    ctx.translate(this.x, this.y); ctx.rotate(this.rot);
    let scale = 1;
    const age = NOW - this.hitFlash;
    if (age < 200) scale = 1 + (1 - age/200) * 0.15;
    // Кэш аура-градиента по bucket(scale): scale ≠ 1 только 200 мс после
    // удара (≤5 бакетов). Раньше градиент создавался каждый кадр.
    const _sb = (scale * 20) | 0;
    if (!this._auraCache) this._auraCache = {};
    let _g = this._auraCache[_sb];
    if (!_g) {
      _g = ctx.createRadialGradient(0, 0, this.r*0.4, 0, 0, this.r*1.9);
      _g.addColorStop(0, `rgba(${this.glowColor},0.5)`);
      _g.addColorStop(1, `rgba(${this.glowColor},0)`);
      this._auraCache[_sb] = _g;
    }
    ctx.fillStyle = _g;
    ctx.beginPath(); ctx.arc(0, 0, this.r * 1.9 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < this.sides; i++) {
      const a = (i / this.sides) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * this.r * scale;
      const py = Math.sin(a) * this.r * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = age < 200 ? this.bodyColorHit : this.bodyColor;
    ctx.fill();
    ctx.strokeStyle = '#180820'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 16 * scale, 0, Math.PI*2);
    const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, 16 * scale);
    cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.5, '#ff80d0'); cg.addColorStop(1, '#601060');
    ctx.fillStyle = cg; ctx.fill();
    ctx.strokeStyle = '#180820'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    this.drawHPBar();
  }
  drawHPBar() {
    const barW = 130, barH = 7;
    const bx = this.x - barW/2, by = this.y - this.r - 20;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(bx-1, by-1, barW+2, barH+2);
    ctx.fillStyle = this.bodyColor; ctx.fillRect(bx, by, barW, barH);
    const hpFrac = Math.max(0, this.hp / this.maxHp);
    ctx.fillStyle = hpFrac > 0.5 ? '#d040d0' : (hpFrac > 0.2 ? '#d08020' : '#803030');
    ctx.fillRect(bx, by, barW * hpFrac, barH);
    ctx.fillStyle = '#4a1a4a';
    ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(this.name, this.x, by - 8);
    ctx.textAlign = 'start';
  }
}

class SingularityBoss extends Boss {
  constructor() {
    super();
    this.variant = 'singularity'; this.name = '🌌 СИНГУЛЯРНОСТЬ'; this.sides = 12;
    this.maxHp = 900; this.hp = this.maxHp; this.r = 85;
    const topY = planTopY();
    this.y = topY - 200 - Math.random() * 120;
    this.baseY = this.y;
    this.glowColor = '140,80,255'; this.bodyColor = '#0a0420'; this.bodyColorHit = '#8040ff';
    this.shootCooldown = 90; this.laserCooldown = 150; this.spawnCooldown = 200; this.teleportCooldown = 300;
    this.rotSpeed = 0.015;
  }
  update() {
    if (this.hp <= 0) { this.alive = false; return; }
    this.rot += this.rotSpeed; this.bobPhase += 0.016;
    this.y = this.baseY + Math.sin(this.bobPhase) * 26;
    if (this.teleportCooldown > 0) this.teleportCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length > 0) {
        bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 70 });
        // Один ручной проход вместо трёх `Math.min/max(...targets.map(...))`:
        // каждый Math.min(...arr) копирует элементы через spread → 3 новых
        // массива + 3 обхода на каждый телепорт. Здесь O(n) с нулём мусора.
        let minX = Infinity, maxX = -Infinity, topY = Infinity;
        for (let i = 0; i < targets.length; i++) {
          const t = targets[i];
          if (t.sx < minX) minX = t.sx;
          if (t.sx > maxX) maxX = t.sx;
          if (t.sy < topY) topY = t.sy;
        }
        const side = Math.random() < 0.5 ? -1 : 1;
        const padding = 200 + Math.random() * 120;
        this.x = side < 0 ? minX - padding : maxX + padding;
        this.baseY = topY - 100 - Math.random() * 220;
        this.y = this.baseY;
        bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 70 });
      }
      this.teleportCooldown = 380 + Math.random() * 180;
    }
    if (this.shootCooldown > 0) this.shootCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length > 0) {
        for (let i = 0; i < 8; i++) {
          const t = targets[Math.floor(Math.random() * targets.length)];
          bossBullets.push(new RocketBullet(this.x, this.y, t));
        }
      }
      this.shootCooldown = 130 + Math.random() * 40;
    }
    if (this.laserCooldown > 0) this.laserCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length >= 3) {
        const used = new Set();
        let count = 0, guard = 0;
        while (count < 3 && guard++ < 20) {
          const t = targets[Math.floor(Math.random() * targets.length)];
          if (used.has(t)) continue;
          used.add(t); count++;
          bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 40, isLaser: true, toX: t.sx, toY: t.sy });
          const _lx0 = Math.min(this.x, t.sx) - 30;
          const _lx1 = Math.max(this.x, t.sx) + 30;
          for (const stick of installed.values()) {
            if (stick.sx < _lx0 || stick.sx > _lx1) continue;
            const dist = distPointToLine(stick.sx, stick.sy, this.x, this.y, t.sx, t.sy);
            if (dist < 28) damageStick(stick, 0, 0);
          }
        }
      }
      this.laserCooldown = 200 + Math.random() * 80;
    }
    if (this.spawnCooldown > 0) this.spawnCooldown--;
    else {
      for (let i = 0; i < 4; i++) {
        const t = new Triangle('lasertri');
        t.baseX = this.x + (Math.random() - 0.5) * 120;
        t.baseY = this.y + (Math.random() - 0.5) * 120;
        t.x = t.baseX; t.y = t.baseY;
        t.baseVx = 0; t.baseVy = 0; t.vx = 0; t.vy = 0;
        triangles.push(t);
      }
      this.spawnCooldown = 420 + Math.random() * 200;
    }
  }
  draw() {
    ctx.save();
    ctx.translate(this.x, this.y); ctx.rotate(this.rot);
    let scale = 1;
    const age = NOW - this.hitFlash;
    if (age < 200) scale = 1 + (1 - age/200) * 0.15;
    // Кэш аура- и core-градиентов по bucket(scale): всё кроме scale — константы.
    const _sb = (scale * 20) | 0;
    if (!this._gradCache) this._gradCache = { aura: {}, core: {} };
    let g = this._gradCache.aura[_sb];
    if (!g) {
      g = ctx.createRadialGradient(0, 0, this.r*0.3, 0, 0, this.r*2.0);
      g.addColorStop(0, `rgba(${this.glowColor},0.6)`);
      g.addColorStop(0.5, `rgba(${this.glowColor},0.25)`);
      g.addColorStop(1, `rgba(${this.glowColor},0)`);
      this._gradCache.aura[_sb] = g;
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, this.r * 2.0 * scale, 0, Math.PI * 2); ctx.fill();
    const t = NOW / 800;
    for (let ring = 0; ring < 3; ring++) {
      ctx.beginPath();
      const rr = this.r * (1.1 + ring * 0.22) * scale;
      ctx.arc(0, 0, rr, t + ring * 1.5, t + ring * 1.5 + Math.PI * 1.4);
      ctx.strokeStyle = `rgba(180,120,255,${0.5 - ring * 0.12})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath();
    for (let i = 0; i < this.sides; i++) {
      const a = (i / this.sides) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * this.r * scale;
      const py = Math.sin(a) * this.r * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = age < 200 ? this.bodyColorHit : this.bodyColor;
    ctx.fill();
    ctx.strokeStyle = '#200850'; ctx.lineWidth = 3; ctx.stroke();
    let cg = this._gradCache.core[_sb];
    if (!cg) {
      cg = ctx.createRadialGradient(0, 0, 2, 0, 0, 24 * scale);
      cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.3, '#c080ff');
      cg.addColorStop(0.6, '#6020a0'); cg.addColorStop(1, '#000000');
      this._gradCache.core[_sb] = cg;
    }
    ctx.beginPath(); ctx.arc(0, 0, 24 * scale, 0, Math.PI*2);
    ctx.fillStyle = cg; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 8 * scale, 0, Math.PI*2);
    ctx.fillStyle = '#000'; ctx.fill();
    ctx.restore();
    this.drawHPBar();
  }
  drawHPBar() {
    const barW = 160, barH = 8;
    const bx = this.x - barW/2, by = this.y - this.r - 22;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(bx-1, by-1, barW+2, barH+2);
    ctx.fillStyle = this.bodyColor; ctx.fillRect(bx, by, barW, barH);
    const hpFrac = Math.max(0, this.hp / this.maxHp);
    ctx.fillStyle = hpFrac > 0.5 ? '#8040ff' : (hpFrac > 0.2 ? '#d08020' : '#803030');
    ctx.fillRect(bx, by, barW * hpFrac, barH);
    ctx.fillStyle = '#301060';
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(this.name, this.x, by - 8);
    ctx.textAlign = 'start';
  }
}

class HeliosBoss extends Boss {
  constructor() {
    super();
    this.variant = 'helios'; this.name = '🌞 ГЕЛИОС'; this.sides = 8;
    this.maxHp = 2200; this.hp = this.maxHp; this.r = 105;
    const topY = planTopY();
    this.y = topY - 220 - Math.random() * 150;
    this.baseY = this.y;
    this.glowColor = '255,180,60'; this.bodyColor = '#b03000'; this.bodyColorHit = '#ffd060';
    this.shootCooldown = 55; this.laserCooldown = 80; this.flareCooldown = 150;
    this.rotSpeed = 0.006; this.flarePhase = 0;
  }
  update() {
    if (this.hp <= 0) { this.alive = false; return; }
    this.rot += this.rotSpeed; this.bobPhase += 0.012; this.flarePhase += 0.05;
    this.y = this.baseY + Math.sin(this.bobPhase) * 18;
    if (this.shootCooldown > 0) this.shootCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length > 0) {
        for (let i = 0; i < 6; i++) {
          const t = targets[Math.floor(Math.random() * targets.length)];
          bossBullets.push(new RocketBullet(this.x, this.y, t));
        }
      }
      this.shootCooldown = 70 + Math.random() * 25;
    }
    if (this.laserCooldown > 0) this.laserCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length >= 4) {
        const used = new Set();
        let count = 0, guard = 0;
        while (count < 4 && guard++ < 30) {
          const t = targets[Math.floor(Math.random() * targets.length)];
          if (used.has(t)) continue;
          used.add(t); count++;
          bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 42, isLaser: true, toX: t.sx, toY: t.sy });
          const _lx0 = Math.min(this.x, t.sx) - 34;
          const _lx1 = Math.max(this.x, t.sx) + 34;
          for (const stick of installed.values()) {
            if (stick.sx < _lx0 || stick.sx > _lx1) continue;
            const dist = distPointToLine(stick.sx, stick.sy, this.x, this.y, t.sx, t.sy);
            if (dist < 32) damageStick(stick, 0, 0);
          }
        }
      }
      this.laserCooldown = 170 + Math.random() * 60;
    }
    if (this.flareCooldown > 0) this.flareCooldown--;
    else {
      const n = 24;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        bossBullets.push(new BossBullet(this.x, this.y, Math.cos(a) * 5.5, Math.sin(a) * 5.5));
      }
      bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 90 });
      this.flareCooldown = 320 + Math.random() * 120;
    }
  }
  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    let scale = 1;
    const age = NOW - this.hitFlash;
    if (age < 200) scale = 1 + (1 - age/200) * 0.12;
    const pulse = 1 + Math.sin(this.flarePhase) * 0.06;
    // Кэш аура- и core-градиентов по bucket(scale). pulse меняет только
    // радиус отрисовки (arc), а gradient-объект от него не зависит.
    const _sb = (scale * 20) | 0;
    if (!this._gradCache) this._gradCache = { aura: {}, core: {} };
    let g = this._gradCache.aura[_sb];
    if (!g) {
      g = ctx.createRadialGradient(0, 0, this.r*0.4, 0, 0, this.r*2.2);
      g.addColorStop(0, `rgba(${this.glowColor},0.7)`);
      g.addColorStop(0.4, `rgba(255,140,40,0.4)`);
      g.addColorStop(1, `rgba(${this.glowColor},0)`);
      this._gradCache.aura[_sb] = g;
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, this.r * 2.2 * scale * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.rotate(this.rot);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const len = this.r * (0.9 + Math.sin(this.flarePhase * 2 + i) * 0.15);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * this.r * 0.85 * scale, Math.sin(a) * this.r * 0.85 * scale);
      ctx.lineTo(Math.cos(a) * this.r * 1.35 * scale * (len / this.r), Math.sin(a) * this.r * 1.35 * scale * (len / this.r));
      ctx.strokeStyle = `rgba(255,200,80,${0.5 + Math.sin(this.flarePhase * 3 + i) * 0.25})`;
      ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath();
    for (let i = 0; i < this.sides; i++) {
      const a = (i / this.sides) * Math.PI * 2 - Math.PI / 2 + this.rot * 0.5;
      const px = Math.cos(a) * this.r * scale;
      const py = Math.sin(a) * this.r * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = age < 200 ? this.bodyColorHit : this.bodyColor;
    ctx.fill();
    ctx.strokeStyle = '#501000'; ctx.lineWidth = 4; ctx.stroke();
    let cg = this._gradCache.core[_sb];
    if (!cg) {
      cg = ctx.createRadialGradient(0, 0, 4, 0, 0, this.r * 0.7 * scale);
      cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.3, '#ffe080');
      cg.addColorStop(0.7, '#ff8020'); cg.addColorStop(1, '#801000');
      this._gradCache.core[_sb] = cg;
    }
    ctx.beginPath(); ctx.arc(0, 0, this.r * 0.7 * scale, 0, Math.PI*2);
    ctx.fillStyle = cg; ctx.fill();
    ctx.restore();
    this.drawHPBar();
  }
  drawHPBar() {
    const barW = 200, barH = 10;
    const bx = this.x - barW/2, by = this.y - this.r - 28;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx-2, by-2, barW+4, barH+4);
    ctx.fillStyle = this.bodyColor; ctx.fillRect(bx, by, barW, barH);
    const hpFrac = Math.max(0, this.hp / this.maxHp);
    ctx.fillStyle = hpFrac > 0.5 ? '#ffb040' : (hpFrac > 0.2 ? '#d06020' : '#803030');
    ctx.fillRect(bx, by, barW * hpFrac, barH);
    ctx.fillStyle = '#ffe080';
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(this.name, this.x, by - 10);
    ctx.textAlign = 'start';
  }
}

let _meteorSpr = null;
function _getMeteorSprite() {
  if (_meteorSpr) return _meteorSpr;
  const r = 12;
  const c = document.createElement('canvas');
  c.width = c.height = r * 2 + 2;
  const g = c.getContext('2d');
  // Профиль градиента 1:1 с оригиналом: createRadialGradient(x-4, y-4, 2, x, y, r),
  // т.е. внутренний центр смещён на (-4, -4) относительно внешнего.
  const gr = g.createRadialGradient(r - 4, r - 4, 2, r, r, r);
  gr.addColorStop(0, '#fff0c0'); gr.addColorStop(0.4, '#ff8020');
  gr.addColorStop(0.8, '#c02000'); gr.addColorStop(1, '#400800');
  g.fillStyle = gr;
  g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#200000'; g.lineWidth = 1.5; g.stroke();
  _meteorSpr = c;
  return c;
}

class MeteorBullet {
  constructor(tx, ty) {
    this.tx = tx; this.ty = ty;
    this.x = tx + (Math.random() - 0.5) * 40;
    this.y = ty - 1400;
    this.vx = 0; this.vy = 8;
    this.alive = true; this.age = 0; this.trail = [];
    this.explosionR = 100; this.pierceLeft = 20;
    this.hitSticks = new Set();
  }
  update() {
    this.age++;
    this.vy += 0.6;
    if (this.vy > 22) this.vy = 22;
    this.x += this.vx; this.y += this.vy;
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 12) this.trail.shift();
    // installed.values() вместо всех sticks — фильтр location === 'installed'
    // уже не нужен, обход дешевле. TitanBoss спавнит десятки метеоров.
    for (const s of installed.values()) {
      if (this.hitSticks.has(s)) continue;
      const c = closestOnSeg(this.x, this.y, s.p1.x, s.p1.y, s.p2.x, s.p2.y);
      const _cmx = c.x - this.x, _cmy = c.y - this.y;
      if (_cmx*_cmx + _cmy*_cmy < 144) {   // 12^2
        damageStick(s, 0, this.vy * 0.5);
        damageStick(s, 0, this.vy * 0.5);
        if (Math.random() < 0.5) damageStick(s, 0, this.vy * 0.5);
        this.hitSticks.add(s);
        this.pierceLeft--;
        if (this.pierceLeft <= 0) { this.explode(); return; }
      }
    }
    if (this.y > GROUND_Y + 60) { this.explode(); return; }
  }
  explode() {
    this.alive = false;
    const R = this.explosionR;
    const R2 = R * R;
    const _px = this.x, _py = this.y;
    // Без [...installed.values()]: SetIterator по spec корректно пропускает
    // удалённые во время итерации (damageStick → collapseAbove удаляет),
    // не добавляя при этом — снимок был избыточен. Math.hypot в V8 дороже
    // sqrt; для сравнения с R достаточно d².
    for (const s of installed.values()) {
      const dx = s.sx - _px, dy = s.sy - _py;
      if (dx*dx + dy*dy < R2) damageStick(s, 0, 5);
    }
    bossExplosions.push({ x: _px, y: _py, born: NOW, r: R });
  }
  draw() {
    for (let i = 0; i < this.trail.length; i++) {
      const p = this.trail[i];
      const t = i / this.trail.length;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3 + t * 4, 0, Math.PI*2);
      ctx.fillStyle = `rgba(255,${120 + t*80},40,${0.15 + t*0.5})`;
      ctx.fill();
    }
    // Спрайт вместо createRadialGradient+arc+stroke: 1 drawImage на метеор
    // вместо 4 canvas-операций (градиент — самый дорогой, GC-мусор).
    // Метеоров в кадре десятки (TitanBoss), выгода заметна.
    const r = 12;
    const spr = _getMeteorSprite();
    ctx.drawImage(spr, this.x - r - 1, this.y - r - 1, r * 2 + 2, r * 2 + 2);
  }
}

class TitanBoss extends Boss {
  constructor() {
    super();
    this.variant = 'titan'; this.name = '🗿 ТИТАН'; this.sides = 6;
    this.maxHp = 3500; this.hp = this.maxHp; this.r = 120;
    const topY = planTopY();
    this.y = topY - 250 - Math.random() * 150;
    this.baseY = this.y;
    this.glowColor = '180,140,80'; this.bodyColor = '#3a2a18'; this.bodyColorHit = '#c0a070';
    this.maxShield = 1200; this.shield = this.maxShield;
    this.shootCooldown = 100; this.lastHitTime = 0; this.rotSpeed = 0.003;
  }
  update() {
    if (this.hp <= 0) { this.alive = false; return; }
    this.rot += this.rotSpeed; this.bobPhase += 0.008;
    this.y = this.baseY + Math.sin(this.bobPhase) * 12;
    const now = NOW;
    if (now - this.lastHitTime > 2500 && this.shield < this.maxShield) {
      this.shield = Math.min(this.maxShield, this.shield + 25);
    }
    if (this.shootCooldown > 0) this.shootCooldown--;
    else {
      const targets = _bossTargets();
      const t = pickRandomInstalled();
      if (t && targets.length > 0) {
        bossBullets.push(new MeteorBullet(t.sx + (Math.random() - 0.5) * 40, t.sy));
        if (targets.length > 1 && Math.random() < 0.7) {
          const t2 = targets[Math.floor(Math.random() * targets.length)];
          bossBullets.push(new MeteorBullet(t2.sx + (Math.random() - 0.5) * 40, t2.sy));
        }
        if (targets.length > 2 && Math.random() < 0.4) {
          const t3 = targets[Math.floor(Math.random() * targets.length)];
          bossBullets.push(new MeteorBullet(t3.sx + (Math.random() - 0.5) * 40, t3.sy));
        }
      }
      this.shootCooldown = 100 + Math.random() * 60;
    }
  }
  draw() {
    ctx.save();
    ctx.translate(this.x, this.y); ctx.rotate(this.rot);
    let scale = 1;
    const age = NOW - this.hitFlash;
    if (age < 200) scale = 1 + (1 - age/200) * 0.1;
    const _sb = (scale * 20) | 0;
    if (!this._auraCache) this._auraCache = {};
    let g = this._auraCache[_sb];
    if (!g) {
      g = ctx.createRadialGradient(0, 0, this.r*0.4, 0, 0, this.r*1.6);
      g.addColorStop(0, `rgba(${this.glowColor},0.5)`);
      g.addColorStop(1, `rgba(${this.glowColor},0)`);
      this._auraCache[_sb] = g;
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, this.r * 1.6 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < this.sides; i++) {
      const a = (i / this.sides) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * this.r * scale;
      const py = Math.sin(a) * this.r * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = age < 200 ? this.bodyColorHit : this.bodyColor;
    ctx.fill();
    ctx.strokeStyle = '#180c04'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,140,40,0.6)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + this.rot * 0.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.lineTo(Math.cos(a + 0.4) * 60, Math.sin(a + 0.4) * 60);
      ctx.lineTo(Math.cos(a + 0.2) * 85, Math.sin(a + 0.2) * 85);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffb040';
    ctx.beginPath(); ctx.arc(-22, -10, 7, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(22, -10, 7, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#401000';
    ctx.beginPath(); ctx.arc(-22, -10, 3, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(22, -10, 3, 0, Math.PI*2); ctx.fill();
    ctx.restore();
    this.drawHPBar();
  }
  drawHPBar() {
    const barW = 240, barH = 10;
    const bx = this.x - barW/2, by = this.y - this.r - 30;
    if (this.shield > 0) {
      const shieldW = barW * (this.shield / this.maxShield);
      ctx.fillStyle = 'rgba(60,120,200,0.35)';
      ctx.fillRect(bx - 2, by - 14, barW + 4, 10);
      ctx.fillStyle = 'rgba(120,180,255,0.9)';
      ctx.fillRect(bx, by - 12, shieldW, 6);
      ctx.strokeStyle = '#4a8ad0'; ctx.lineWidth = 1;
      ctx.strokeRect(bx - 2, by - 14, barW + 4, 10);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx-2, by-2, barW+4, barH+4);
    ctx.fillStyle = this.bodyColor; ctx.fillRect(bx, by, barW, barH);
    const hpFrac = Math.max(0, this.hp / this.maxHp);
    ctx.fillStyle = hpFrac > 0.5 ? '#d06040' : (hpFrac > 0.2 ? '#d0a020' : '#803030');
    ctx.fillRect(bx, by, barW * hpFrac, barH);
    ctx.fillStyle = '#ffe080';
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(this.name, this.x, by - 20);
    ctx.textAlign = 'start';
  }
}

class VoidBoss extends Boss {
  constructor() {
    super();
    this.variant = 'void'; this.name = '🌀 ПУСТОТА'; this.sides = 12;
    this.maxHp = 5000; this.hp = this.maxHp; this.r = 150;
    this.glowColor = '100,20,220'; this.bodyColor = '#08000c'; this.bodyColorHit = '#a040ff';
    this.shootCooldown = 60; this.laserCooldown = 90; this.riftCooldown = 1200;
    this.rotSpeed = 0.02; this.flarePhase = 0;
    this.activeRift = null;
    const topY = planTopY();
    this.y = topY - 380 - Math.random() * 200;
    this.baseY = this.y;
  }
  update() {
    if (this.hp <= 0) { this.alive = false; return; }
    this.rot += this.rotSpeed; this.bobPhase += 0.008; this.flarePhase += 0.04;
    this.y = this.baseY + Math.sin(this.bobPhase) * 22;
    const lowHp = this.hp < this.maxHp * 0.3;
    const cdMul = lowHp ? 0.55 : 1.0;
    if (this.shootCooldown > 0) this.shootCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length > 0) {
        for (let i = 0; i < 5; i++) {
          const t = targets[Math.floor(Math.random() * targets.length)];
          bossBullets.push(new RocketBullet(this.x, this.y, t));
        }
      }
      this.shootCooldown = (100 + Math.random() * 40) * cdMul;
    }
    if (this.laserCooldown > 0) this.laserCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length >= 3) {
        const used = new Set();
        let count = 0, guard = 0;
        while (count < 3 && guard++ < 40) {
          const t = targets[Math.floor(Math.random() * targets.length)];
          if (used.has(t)) continue;
          used.add(t); count++;
          bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 45, isLaser: true, toX: t.sx, toY: t.sy });
          const _lx0 = Math.min(this.x, t.sx) - 34;
          const _lx1 = Math.max(this.x, t.sx) + 34;
          for (const stick of installed.values()) {
            if (stick.sx < _lx0 || stick.sx > _lx1) continue;
            const dist = distPointToLine(stick.sx, stick.sy, this.x, this.y, t.sx, t.sy);
            if (dist < 32) damageStick(stick, 0, 0);
          }
        }
      }
      this.laserCooldown = (140 + Math.random() * 50) * cdMul;
    }
    // РАЗЛОМ: медленно движущаяся вертикальная аномалия, растворяющая стойки в полосе
    if (this.activeRift) {
      const riftAge = NOW - this.activeRift.born;
      if (riftAge > this.activeRift.duration) {
        this.activeRift = null;
      } else {
        const prog = riftAge / this.activeRift.duration;
        this.activeRift.x = this.activeRift.startX + (this.activeRift.endX - this.activeRift.startX) * prog;
        const halfW = 40;
        this.activeRift.tickTimer = (this.activeRift.tickTimer || 0) + 1;
        if (this.activeRift.tickTimer >= 12) {
          this.activeRift.tickTimer = 0;
          // Итерация Set напрямую: X-skip уже есть (Math.abs(sx - rift.x) < halfW),
          // а копия массива через spread только добавляла мусор для GC.
          for (const s of installed.values()) {
            if (Math.abs(s.sx - this.activeRift.x) < halfW) {
              damageStick(s, 0, 0);
            }
          }
        }
      }
    }
    if (this.riftCooldown > 0) this.riftCooldown--;
    else {
      const targets = _bossTargets();
      if (targets.length > 0 && !this.activeRift) {
        // Ручной проход: Math.min(...arr) копирует через spread; при вызове
        // раз в 1500 кадров — не критично, но бесплатно убираем 2 массива.
        let _mnx = Infinity, _mxx = -Infinity;
        for (let i = 0; i < targets.length; i++) {
          const sx = targets[i].sx;
          if (sx < _mnx) _mnx = sx;
          if (sx > _mxx) _mxx = sx;
        }
        const minX = _mnx - 60;
        const maxX = _mxx + 60;
        const ltr = Math.random() < 0.5;
        this.activeRift = {
          startX: ltr ? minX : maxX,
          endX:   ltr ? maxX : minX,
          x: ltr ? minX : maxX,
          born: NOW,
          duration: 2400,
          tickTimer: 0,
        };
      }
      this.riftCooldown = 1500;
    }
  }
  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    let scale = 1;
    const age = NOW - this.hitFlash;
    if (age < 200) scale = 1 + (1 - age/200) * 0.08;
    // Кэш аура- и core-градиентов по bucket(scale). Rift-градиент НЕ кэшируем:
    // его alpha меняется каждый кадр (fade in/out).
    const _sb = (scale * 20) | 0;
    if (!this._gradCache) this._gradCache = { aura: {}, core: {} };
    let g = this._gradCache.aura[_sb];
    if (!g) {
      g = ctx.createRadialGradient(0, 0, this.r*0.3, 0, 0, this.r*2.4);
      g.addColorStop(0, `rgba(${this.glowColor},0.7)`);
      g.addColorStop(0.4, `rgba(${this.glowColor},0.35)`);
      g.addColorStop(1, `rgba(${this.glowColor},0)`);
      this._gradCache.aura[_sb] = g;
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, this.r * 2.4 * scale, 0, Math.PI * 2); ctx.fill();
    const t = NOW / 600;
    for (let ring = 0; ring < 4; ring++) {
      ctx.beginPath();
      const rr = this.r * (1.05 + ring * 0.18) * scale;
      ctx.arc(0, 0, rr, t + ring * 1.5, t + ring * 1.5 + Math.PI * 1.6);
      ctx.strokeStyle = `rgba(180,120,255,${0.6 - ring * 0.12})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.save();
    ctx.rotate(this.rot);
    ctx.beginPath();
    for (let i = 0; i < this.sides; i++) {
      const a = (i / this.sides) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * this.r * scale;
      const py = Math.sin(a) * this.r * scale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = age < 200 ? this.bodyColorHit : this.bodyColor;
    ctx.fill();
    ctx.strokeStyle = '#280050'; ctx.lineWidth = 5; ctx.stroke();
    ctx.restore();
    let cg = this._gradCache.core[_sb];
    if (!cg) {
      cg = ctx.createRadialGradient(0, 0, 3, 0, 0, this.r * 0.65 * scale);
      cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.25, '#d080ff');
      cg.addColorStop(0.55, '#401080'); cg.addColorStop(0.85, '#0a0020');
      cg.addColorStop(1, '#000000');
      this._gradCache.core[_sb] = cg;
    }
    ctx.beginPath(); ctx.arc(0, 0, this.r * 0.65 * scale, 0, Math.PI*2);
    ctx.fillStyle = cg; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, this.r * 0.3 * scale, 0, Math.PI*2);
    ctx.fillStyle = '#000'; ctx.fill();
    ctx.save();
    ctx.rotate(-this.rot * 0.7);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = this.r * (1.2 + Math.sin(this.flarePhase + i) * 0.2);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * this.r * 0.9, Math.sin(a) * this.r * 0.9);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.strokeStyle = `rgba(180,80,255,${0.4 + Math.sin(this.flarePhase * 2 + i) * 0.2})`;
      ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
    // РАЗЛОМ — мировые координаты (вне translate босса)
    if (this.activeRift) {
      const riftAge = NOW - this.activeRift.born;
      const prog = riftAge / this.activeRift.duration;
      const alpha = prog < 0.12 ? prog / 0.12 : (prog > 0.85 ? (1 - prog) / 0.15 : 1);
      const rx = this.activeRift.x;
      const topY = planTopY() - 40;
      const botY = GROUND_Y;
      ctx.save();
      const rg = ctx.createLinearGradient(rx - 60, 0, rx + 60, 0);
      rg.addColorStop(0, `rgba(80,0,160,0)`);
      rg.addColorStop(0.5, `rgba(180,80,255,${0.5 * alpha})`);
      rg.addColorStop(1, `rgba(80,0,160,0)`);
      ctx.fillStyle = rg;
      ctx.fillRect(rx - 60, topY, 120, botY - topY);
      ctx.beginPath();
      ctx.moveTo(rx + Math.sin(NOW / 60) * 6, topY);
      for (let y = topY; y < botY; y += 26) {
        ctx.lineTo(rx + Math.sin((NOW + y) / 80) * 9, y);
      }
      ctx.strokeStyle = `rgba(220,160,255,${0.9 * alpha})`;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, (topY + botY) / 2, 26 + Math.sin(NOW / 120) * 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(200,120,255,${0.6 * alpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    this.drawHPBar();
  }
  drawHPBar() {
    const barW = 320, barH = 12;
    const bx = this.x - barW/2, by = this.y - this.r - 36;
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(bx-3, by-3, barW+6, barH+6);
    ctx.fillStyle = this.bodyColor; ctx.fillRect(bx, by, barW, barH);
    const hpFrac = Math.max(0, this.hp / this.maxHp);
    ctx.fillStyle = hpFrac > 0.5 ? '#a040ff' : (hpFrac > 0.2 ? '#d06080' : '#803030');
    ctx.fillRect(bx, by, barW * hpFrac, barH);
    ctx.fillStyle = '#e0c0ff';
    ctx.font = 'bold 18px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(this.name, this.x, by - 12);
    ctx.textAlign = 'start';
  }
}


function makeBossByVariant(variant) {
  switch (variant) {
    case 'hex':        return new HexBoss();
    case 'rocket':     return new RocketBoss();
    case 'laser':      return new LaserBoss();
    case 'dual_laser': return new DualLaserBoss();
    case 'armageddon': return new ArmageddonBoss();
    case 'omega':      return new OmegaBoss();
    case 'singularity':return new SingularityBoss();
    case 'helios':     return new HeliosBoss();
    case 'titan':      return new TitanBoss();
    case 'void':       return new VoidBoss();
    default:           return new Boss();
  }
}


function makeBoss() {
  let b;
  if (prestigeLevel >= 10) b = new VoidBoss();
  else if (prestigeLevel >= 9) b = new TitanBoss();
  else if (prestigeLevel >= 8) b = new HeliosBoss();
  else if (prestigeLevel >= 7) b = new SingularityBoss();
  else if (prestigeLevel >= 6) b = new OmegaBoss();
  else if (prestigeLevel >= 5) b = new ArmageddonBoss();
  else if (prestigeLevel >= 4) b = new DualLaserBoss();
  else if (prestigeLevel >= 3) b = new LaserBoss();
  else if (prestigeLevel >= 2) b = new RocketBoss();
  else if (prestigeLevel >= 1) b = new HexBoss();
  else b = new Boss();
  const boost = prestigeLevel * 0.05;
  if (boost > 0) {
    b.maxHp = Math.round(b.maxHp * (1 + boost));
    b.hp = b.maxHp;
    if (b.maxShield) {
      b.maxShield = Math.round(b.maxShield * (1 + boost));
      b.shield = b.maxShield;
    }
  }
  return b;
}

class BossBullet {
  constructor(x, y, vx, vy) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.alive = true; this.age = 0;
    // Ring-buffer из 5 объектов {x,y}: раньше в update() шёл push({x,y})
    // + shift() каждый кадр на КАЖДОМ снаряде (десятки в боссфайте ×
    // 60 кадров = сотни аллокаций/сек). Теперь слоты переиспользуются.
    this.trail = [{x:0,y:0},{x:0,y:0},{x:0,y:0},{x:0,y:0},{x:0,y:0}];
    this.trailHead = 0;
    this.trailCount = 0;
  }
  update() {
    this.age++;
    // Кольцевой слот вместо push + shift. Записываем позицию ДО движения
    // (сохраняется исходное поведение: trail[i] — прошлые позиции).
    const _slot = this.trail[this.trailHead];
    _slot.x = this.x; _slot.y = this.y;
    this.trailHead = (this.trailHead + 1) % 5;
    if (this.trailCount < 5) this.trailCount++;
    this.x += this.vx; this.y += this.vy;
    const vb = VB;
    if (this.age > 260 || this.y > GROUND_Y + 40 || this.x < vb.x0 - 500 || this.x > vb.x1 + 500) {
      this.alive = false; return;
    }
    // Было — линейный проход по ВСЕМ sticks (включая лежащие/падающие/
    // несущиеся) с фильтром location. Стало — итерация только установленных
    // через installed.values() + дешёвый X-скип: балка длины ≤42 не может
    // задеть точку, если её центр по X дальше 50 (|sx - this.x| >
    // length/2 + r = 21 + 4 ≈ 25, запас ×2). При широкой башне (десятки
    // sticks) это в разы меньше работы на каждую пулю.
    const _bx = this.x, _by = this.y;
    for (const s of installed.values()) {
      if (Math.abs(s.sx - _bx) > 50) continue;
      const c = closestOnSeg(_bx, _by, s.p1.x, s.p1.y, s.p2.x, s.p2.y);
      const _cbx = c.x - _bx, _cby = c.y - _by;
      if (_cbx*_cbx + _cby*_cby < 16) { damageStick(s, this.vx, this.vy); this.alive = false; return; }
    }
  }
  draw() {
    // Один beginPath на трейл + итерация ring-buffer в хронологическом
    // порядке (от самого старого слота к свежему). Так же визуально, но
    // без push/shift и без alloc {x,y} каждый кадр.
    ctx.strokeStyle = 'rgba(180,40,60,0.35)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    const _tc = this.trailCount;
    if (_tc > 0) {
      const _start = (this.trailHead - _tc + 5) % 5;
      for (let i = 0; i < _tc; i++) {
        const p = this.trail[(_start + i) % 5];
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
    }
    ctx.stroke();
    // Раньше — createRadialGradient + 2 addColorStop на КАЖДУЮ пулю каждый
    // кадр. У боссов пуль десятки — сотни gradient-объектов в секунду,
    // напрямую нагружает GC. Заменено на два solid-круга: внешний (r=4,
    // тёмно-красный) + внутренний (r=2, яркий) — визуально то же свечение.
    ctx.beginPath(); ctx.arc(this.x, this.y, 4, 0, Math.PI*2);
    ctx.fillStyle = '#a02020'; ctx.fill();
    ctx.beginPath(); ctx.arc(this.x, this.y, 2, 0, Math.PI*2);
    ctx.fillStyle = '#ff7050'; ctx.fill();
  }
}

class RocketBullet {
  constructor(x, y, target) {
    this.x = x; this.y = y;
    this.vx = (Math.random() - 0.5) * 2;
    this.vy = -1;
    this.target = target;
    this.maxSpeed = 3.8;
    this.explosionR = 60;
    this.alive = true; this.age = 0; this.trail = []; this.smoke = [];
  }
  update() {
    this.age++;
    if (this.target && this.target.location === 'installed') {
      const dx = this.target.sx - this.x, dy = this.target.sy - this.y;
      const d = Math.hypot(dx, dy) || 1;
      this.vx += dx/d * 0.18; this.vy += dy/d * 0.18;
    }
    const sp = Math.hypot(this.vx, this.vy);
    if (sp > this.maxSpeed) { this.vx = this.vx/sp*this.maxSpeed; this.vy = this.vy/sp*this.maxSpeed; }
    this.x += this.vx; this.y += this.vy;
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 14) this.trail.shift();
    this.smoke.push({ x: this.x, y: this.y, r: 2 + Math.random()*2, a: 0.6 });
    if (this.smoke.length > 20) this.smoke.shift();
    // In-place compaction вместо filter(): filter() создавал новый массив
    // на каждой ракете каждый кадр (20 ракет × 60 fps = 1200 аллокаций/сек).
    let _sw = 0;
    const _slen = this.smoke.length;
    for (let _si = 0; _si < _slen; _si++) {
      const p = this.smoke[_si];
      p.a -= 0.03; p.r += 0.15;
      if (p.a > 0) this.smoke[_sw++] = p;
    }
    this.smoke.length = _sw;
    // installed.values() вместо всех sticks: внутри был фильтр
    // location === 'installed', т.е. падающие/лежащие/несомые пропускались.
    // Так обходим только установленные — в бою это 100-200 vs 250+.
    for (const s of installed.values()) {
      const c = closestOnSeg(this.x, this.y, s.p1.x, s.p1.y, s.p2.x, s.p2.y);
      const _crx = c.x - this.x, _cry = c.y - this.y;
      if (_crx*_crx + _cry*_cry < 36) { this.explode(); return; }
    }
    const vb = VB;
    if (this.age > 400 || this.y > GROUND_Y + 60 || this.x < vb.x0 - 500 || this.x > vb.x1 + 500) {
      this.alive = false;
    }
  }
  explode() {
    this.alive = false;
    const R = this.explosionR;
    const R2 = R * R;
    const _px = this.x, _py = this.y;
    // Без копии и без location-фильтра: по installed.values() все элементы
    // уже 'installed'. d² вместо hypot — по причине той же, что в MeteorBullet.
    for (const s of installed.values()) {
      const dx = s.sx - _px, dy = s.sy - _py;
      if (dx*dx + dy*dy < R2) damageStick(s, this.vx, this.vy);
    }
    bossExplosions.push({ x: _px, y: _py, born: NOW, r: R });
  }
  draw() {
    for (const p of this.smoke) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fillStyle = `rgba(80,80,90,${p.a})`; ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,120,40,0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < this.trail.length; i++) {
      const p = this.trail[i];
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    const ang = Math.atan2(this.vy, this.vx);
    ctx.save();
    ctx.translate(this.x, this.y); ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(6, 0); ctx.lineTo(-4, -2.5); ctx.lineTo(-4, 2.5);
    ctx.closePath();
    ctx.fillStyle = '#d0d0d8'; ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#e83020';
    ctx.fillRect(-4, -2.5, 2, 5);
    ctx.restore();
  }
}

class MiniRocket extends RocketBullet {
  constructor(x, y, target) {
    super(x, y, target);
    this.explosionR = 30;
    this.maxSpeed = 4.2;
  }
  draw() {
    for (const p of this.smoke) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.6, 0, Math.PI*2);
      ctx.fillStyle = `rgba(80,80,90,${p.a * 0.7})`; ctx.fill();
    }
    ctx.strokeStyle = 'rgba(200,80,160,0.55)'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < this.trail.length; i++) {
      const p = this.trail[i];
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    const ang = Math.atan2(this.vy, this.vx);
    ctx.save();
    ctx.translate(this.x, this.y); ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(4, 0); ctx.lineTo(-3, -2); ctx.lineTo(-3, 2);
    ctx.closePath();
    ctx.fillStyle = '#c060d0'; ctx.fill();
    ctx.restore();
  }
}


