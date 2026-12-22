// ===== 09-enemies.js — волны, Triangle, Bullet, снаряды =====

const triangles = [];
const bullets = [];
const wave = { active: false, countdown: 900, toSpawn: 0, spawnDelay: 0, num: 0, miniBossQueued: false };
function getUnlockedTriangleTypes() {
  const out = [];
  for (const [type, cfg] of Object.entries(TRIANGLE_UNLOCKS)) {
    if (prestigeLevel >= cfg.prestige && wave.num >= cfg.minWave) out.push(type);
  }
  return out;
}

const _recentTypes = [];
function pickTriangleType() {
  const n = wave.num;
  const r = Math.random();
  if (n <= 2) return 'normal';
  if (n <= 4) return r < 0.6 ? 'normal' : 'fast';
  const unlocked = getUnlockedTriangleTypes();
  if (n <= 8) {
    if (unlocked.length > 0 && r < 0.4) {
      return unlocked[Math.floor(Math.random() * unlocked.length)];
    }
    return r < 0.55 ? 'normal' : 'fast';
  }
  let pool = ['normal', 'normal', 'fast'];
  for (const t of unlocked) pool.push(t);
  const last2 = _recentTypes.slice(-2);
  if (last2.length === 2 && last2[0] === last2[1]) {
    const filtered = pool.filter(t => t !== last2[1]);
    if (filtered.length > 0) pool = filtered;
  }
  const pick = pool[Math.floor(Math.random() * pool.length)];
  _recentTypes.push(pick);
  if (_recentTypes.length > 6) _recentTypes.shift();
  return pick;
}

function getWavePower() {
  const cycle = Math.floor(wave.num / 10);
  return Math.pow(1.16, cycle) * Math.pow(1.05, prestigeLevel);
}

const waveBanner = { text: '', born: 0, dur: 2400 };
function showWaveBanner(num) {
  waveBanner.text = '⚔ ВОЛНА ' + num;
  waveBanner.born = NOW;
}

function drawWaveBanner() {
  const age = NOW - waveBanner.born;
  if (age > waveBanner.dur) return;
  const t = age / waveBanner.dur;
  let alpha;
  if (t < 0.15) alpha = t / 0.15;
  else if (t > 0.78) alpha = (1 - t) / 0.22;
  else alpha = 1;
  const scale = t < 0.15 ? 0.85 + (t / 0.15) * 0.15 : 1;
  ctx.save();
  ctx.setTransform(_DPR, 0, 0, _DPR, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.translate(W / 2, H * 0.27);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 62px system-ui, sans-serif';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(60,20,20,0.85)';
  ctx.strokeText(waveBanner.text, 0, 0);
  const g = ctx.createLinearGradient(0, -40, 0, 40);
  g.addColorStop(0, '#ffe8a0');
  g.addColorStop(0.5, '#ffb040');
  g.addColorStop(1, '#c06020');
  ctx.fillStyle = g;
  ctx.fillText(waveBanner.text, 0, 0);
  ctx.restore();
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
}


function updateWave() {
  if (!wave.active) {
    wave.countdown--;
    if (wave.countdown <= 0) {
      wave.active = true; wave.num++;
      showWaveBanner(wave.num);
      if (wave.num % 10 === 0) {
        wave.toSpawn = Math.min(15, 6 + Math.floor(wave.num * 0.4));
      } else if (wave.num % 5 === 0 && prestigeLevel >= 4) {
        wave.toSpawn = Math.min(6, 3 + Math.floor(wave.num * 0.15));
        wave.miniBossQueued = true;
      } else {
        const cycle = Math.floor(wave.num / 10);
        wave.toSpawn = Math.min(8 + cycle * 3, 2 + Math.floor(Math.random() * 2) + Math.floor(wave.num * 0.35));
      }
      wave.spawnDelay = 0;
    }
  } else {
    if (wave.toSpawn > 0) {
      wave.spawnDelay--;
      if (wave.spawnDelay <= 0) {
        let type = pickTriangleType();
        if (wave.miniBossQueued) { type = 'miniboss'; wave.miniBossQueued = false; }
        triangles.push(new Triangle(type));
        wave.toSpawn--;
        wave.spawnDelay = 70 + Math.random() * 60;
      }
    } else if (triangles.length === 0) {
      wave.active = false;
      wave.countdown = 1600 + Math.random() * 800;
    }
  }
}

class Triangle {
  constructor(type = 'normal') {
    this.type = type;
    // Спавн далеко за левым краем мира, независимо от камеры
    this.x = -1400;
    this.y = GROUND_Y - 70 - Math.random() * 400;
    if (type === 'fast') {
      this.size = 9; this.speedMul = 1.7; this.color = '#f0c020'; this.strokeColor = '#a07a10'; this.visibleToShooters = true;
    } else if (type === 'stealth') {
      this.size = 14; this.speedMul = 0.95; this.color = '#6a6a72'; this.strokeColor = '#3a3a42';
      this.visibleToShooters = false; this.stealthAlpha = 0.42;
    } else if (type === 'shooter') {
      this.size = 17; this.speedMul = 0.7; this.color = '#8030a0'; this.strokeColor = '#3a1050';
      this.visibleToShooters = true; this.shootCooldown = 90 + Math.random() * 60; this.hp = 4; this.maxHp = 4;
    } else if (type === 'aoe') {
      this.size = 16; this.speedMul = 1.15; this.color = '#d02020'; this.strokeColor = '#601010';
      this.visibleToShooters = true; this.hp = 2; this.maxHp = 2; this.aoeRadius = 45;
    } else if (type === 'minirocket') {
      this.size = 14; this.speedMul = 0.85; this.color = '#a02040'; this.strokeColor = '#501020';
      this.visibleToShooters = true; this.shootCooldown = 150 + Math.random() * 80; this.hp = 6; this.maxHp = 6;
    } else if (type === 'lasertri') {
      this.size = 15; this.speedMul = 0.65; this.color = '#d05080'; this.strokeColor = '#601030';
      this.visibleToShooters = true; this.shootCooldown = 200 + Math.random() * 100; this.hp = 3; this.maxHp = 3;
    } else if (type === 'kamikaze') {
      this.size = 11; this.speedMul = 2.0; this.color = '#ff8020'; this.strokeColor = '#802010';
      this.visibleToShooters = true; this.hp = 1; this.maxHp = 1;
    } else if (type === 'shielded') {
      this.size = 16; this.speedMul = 0.8; this.color = '#4060b0'; this.strokeColor = '#0a1830';
      this.visibleToShooters = true; this.hp = 4; this.maxHp = 4;
      this.maxShield = 5; this.shield = 5;
    } else if (type === 'splitter') {
      this.size = 18; this.speedMul = 0.85; this.color = '#40a060'; this.strokeColor = '#0a3018';
      this.visibleToShooters = true; this.hp = 3; this.maxHp = 3;
    } else if (type === 'bomber') {
      this.size = 17; this.speedMul = 0.7; this.color = '#c07020'; this.strokeColor = '#301808';
      this.visibleToShooters = true; this.shootCooldown = 180 + Math.random() * 80; this.hp = 4; this.maxHp = 4;
    } else if (type === 'miniboss') {
      this.size = 26; this.speedMul = 0.55; this.color = '#801818'; this.strokeColor = '#300808';
      this.visibleToShooters = true; this.shootCooldown = 100 + Math.random() * 60; this.hp = 15; this.maxHp = 15;
    } else {
      this.size = 12 + Math.random() * 8; this.speedMul = 1; this.color = '#2a102a'; this.strokeColor = '#0a0510';
      this.visibleToShooters = true;
    }
    const pow = getWavePower();
    if (pow > 1.001) {
      this.size *= Math.pow(pow, 0.4);
      this.speedMul *= Math.pow(pow, 0.25);
      if (this.hp !== undefined) {
        this.hp = Math.max(this.hp, Math.round(this.hp * pow));
        this.maxHp = this.hp;
      } else if (pow > 1.3) {
        this.hp = Math.round(pow);
        this.maxHp = this.hp;
      }
    }
    this.rotation = Math.random() * Math.PI * 2;
    this.rotSpeed = (Math.random() - 0.5) * 0.25;
    const tx = BUILD.centerX + (Math.random() - 0.5) * 80;
    const ty = GROUND_Y - Math.random() * 350;
    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = (2.2 + Math.random() * 1.6) * this.speedMul;
    this.baseVx = dx / d * speed; this.baseVy = dy / d * speed;
    this.vx = this.baseVx; this.vy = this.baseVy;
    this.baseX = this.x; this.baseY = this.y;
    this.dodgeCooldown = 0; this.alive = true;
  }
  update() {
    this.baseX += this.baseVx; this.baseY += this.baseVy;
    this.vx += (this.baseVx - this.vx) * 0.02;
    this.vy += (this.baseVy - this.vy) * 0.02;
    if (this.dodgeCooldown > 0) this.dodgeCooldown--;
    else this.tryDodge();
    // Math.sqrt вместо Math.hypot: hypot в V8 в разы медленнее.
    const slowMul = (this._slowUntil > NOW) ? (1 - (this._slowAmount || 0)) : 1;
    const vmax = 6 * this.speedMul * slowMul;
    const v2 = this.vx*this.vx + this.vy*this.vy;
    if (v2 > vmax*vmax) {
      const vl = Math.sqrt(v2);
      const k = vmax / vl;
      this.vx *= k; this.vy *= k;
    }
    this.x += this.vx; this.y += this.vy;
    if (this.type === 'shooter') {
      this.shootCooldown--;
      if (this.shootCooldown <= 0) {
        const t = pickRandomInstalled();
        if (t) {
          const dx = t.sx - this.x, dy = t.sy - this.y;
          const d = Math.hypot(dx, dy) || 1;
          bossBullets.push(new BossBullet(this.x, this.y, dx/d*4, dy/d*4));
        }
        this.shootCooldown = 130 + Math.random() * 80;
      }
    }
    if (this.type === 'minirocket') {
      this.shootCooldown--;
      if (this.shootCooldown <= 0) {
        const t = pickRandomInstalled();
        if (t) {
          bossBullets.push(new MiniRocket(this.x, this.y, t));
        }
        this.shootCooldown = 180 + Math.random() * 100;
      }
    }
    if (this.type === 'miniboss') {
      this.shootCooldown--;
      if (this.shootCooldown <= 0) {
        const targets = Array.from(installed.values());
        if (targets.length > 0) {
          for (let i = 0; i < 3; i++) {
            const t = targets[Math.floor(Math.random() * targets.length)];
            const dx = t.sx - this.x, dy = t.sy - this.y;
            const d = Math.hypot(dx, dy) || 1;
            bossBullets.push(new BossBullet(this.x, this.y, dx/d*5.5, dy/d*5.5));
          }
        }
        this.shootCooldown = 130 + Math.random() * 70;
      }
    }
    if (this.type === 'lasertri') {
      this.shootCooldown--;
      if (this.shootCooldown <= 0) {
        const t = pickRandomInstalled();
        if (t) {
          bossExplosions.push({ x: this.x, y: this.y, born: NOW, r: 25,
                                isLaser: true, toX: t.sx, toY: t.sy });
          for (const stick of [...installed.values()]) {
            const dist = distPointToLine(stick.sx, stick.sy, this.x, this.y, t.sx, t.sy);
            if (dist < 18) damageStick(stick, 0, 0);
          }
        }
        this.shootCooldown = 240 + Math.random() * 120;
      }
    }
    if (this.type === 'bomber') {
      this.shootCooldown--;
      if (this.shootCooldown <= 0) {
        for (let i = -1; i <= 1; i++) {
          bossBullets.push(new BossBullet(this.x + i * 18, this.y + 8, i * 0.4, 5.5));
        }
        this.shootCooldown = 200 + Math.random() * 80;
      }
    }
    const devX = this.x - this.baseX, devY = this.y - this.baseY;
    const dev = Math.hypot(devX, devY);
    const maxDev = this.type === 'fast' ? 40 : 55;
    if (dev > maxDev) {
      this.x = this.baseX + devX/dev*maxDev;
      this.y = this.baseY + devY/dev*maxDev;
      const nx = devX/dev, ny = devY/dev;
      const vn = this.vx*nx + this.vy*ny;
      if (vn > 0) { this.vx -= vn*nx; this.vy -= vn*ny; }
    }
    this.rotation += this.rotSpeed;
    if (this.y > GROUND_Y - 8) { this.alive = false; return; }
    if (this.x > WORLD.w + 200 || this.y < -2400) { this.alive = false; return; }
    // X-скип: балка длины ≤42 не может зацепить точку, если её центр
    // по X дальше size+50 (запас в size+50 покрывает). ~5–7× меньше
    // closestOnSeg.
    const _rbx = this.size + 50;
    for (const s of installed.values()) {
      if (Math.abs(s.sx - this.x) > _rbx) continue;
      const c = closestOnSeg(this.x, this.y, s.p1.x, s.p1.y, s.p2.x, s.p2.y);
      const _sdx = c.x - this.x, _sdy = c.y - this.y;
      const _sr = this.size*0.55 + 3;
      if (_sdx*_sdx + _sdy*_sdy < _sr*_sr) { this.hit(s); return; }
    }
  }
  // Индексированные циклы: без [bullets, playerProjectiles] (аллокация
  // на каждый tryDodge).
  tryDodge() {
    const _lenB = bullets.length;
    for (let i = 0; i < _lenB; i++) {
      const b = bullets[i];
      const dx = this.x - b.x, dy = this.y - b.y;
      const d2 = dx*dx + dy*dy;
      if (d2 > 6400) continue;      // 80^2
      const dot = b.vx*dx + b.vy*dy;
      if (dot <= 0) continue;
      const d = Math.sqrt(d2);
      const px = -b.vy, py = b.vx;
      const pl = Math.sqrt(px*px + py*py) || 1;
      const side = Math.random() < 0.5 ? 1 : -1;
      const power = 1.5 * (1 - d/80) * side;
      this.vx += px/pl * power; this.vy += py/pl * power;
      this.dodgeCooldown = 20;
      return;
    }
    const _lenP = playerProjectiles.length;
    for (let i = 0; i < _lenP; i++) {
      const b = playerProjectiles[i];
      const dx = this.x - b.x, dy = this.y - b.y;
      const d2 = dx*dx + dy*dy;
      if (d2 > 6400) continue;
      const dot = b.vx*dx + b.vy*dy;
      if (dot <= 0) continue;
      const d = Math.sqrt(d2);
      const px = -b.vy, py = b.vx;
      const pl = Math.sqrt(px*px + py*py) || 1;
      const side = Math.random() < 0.5 ? 1 : -1;
      const power = 1.5 * (1 - d/80) * side;
      this.vx += px/pl * power; this.vy += py/pl * power;
      this.dodgeCooldown = 20;
      return;
    }
  }
  takeDamage(amount = 1) {
    // Щит поглощает урон первым, пока не кончится
    if (this.shield !== undefined && this.shield > 0) {
      const absorbed = Math.min(this.shield, amount);
      this.shield -= absorbed;
      amount -= absorbed;
      spawnDamageNumber(this.x, this.y - this.size - 4, Math.round(absorbed));
      spawnParticles(this.x, this.y, 3, { color: '#80b0ff', speed: 2, life: 14, gravity: 0.1, size: 1.2 });
      if (amount <= 0) return false;
    }
    spawnDamageNumber(this.x, this.y - this.size - 4, Math.round(amount));
    spawnParticles(this.x, this.y, 4, { color: '#ff8040', speed: 2.5, life: 18, gravity: 0.1, size: 1.4 });
    if (this.hp !== undefined) {
      this.hp -= amount;
      if (this.hp <= 0) {
        this.alive = false;
        spawnScrapAt(this.x, this.y);
        spawnParticles(this.x, this.y, 12, { color: '#2a102a', speed: 3, life: 30, gravity: 0.2, size: 2 });
        economy.shards += 6 * getShardMul();
        updateCurrencyUI();
        // Сплиттер при смерти делится на двух быстрых
        if (this.type === 'splitter') {
          for (let i = 0; i < 2; i++) {
            const child = new Triangle('fast');
            child.x = this.x + (i === 0 ? -16 : 16);
            child.y = this.y + (i === 0 ? 4 : -4);
            child.baseX = child.x; child.baseY = child.y;
            triangles.push(child);
          }
          spawnParticles(this.x, this.y, 10, { color: '#60ff80', speed: 3, life: 22, gravity: 0.1, size: 1.6 });
        }
        return true;
      }
      return false;
    }
    this.alive = false;
    spawnScrapAt(this.x, this.y);
    spawnParticles(this.x, this.y, 8, { color: '#2a102a', speed: 2.5, life: 25, gravity: 0.2, size: 1.8 });
    economy.shards += (this.type === 'fast' ? 2 : (this.type === 'stealth' ? 3 : 1)) * getShardMul();
    updateCurrencyUI();
    return true;
  }
  hit(s) {
    if (this.type === 'shooter' || this.type === 'minirocket' || this.type === 'lasertri' || this.type === 'miniboss') return;
    this.alive = false;
    // Без [...installed.values()] (аллокация на смерть) и Math.hypot —
    // сравниваем d².
    if (this.type === 'kamikaze') {
      const _px = this.x, _py = this.y;
      const R2 = 55 * 55;
      for (const stick of installed.values()) {
        const dx = stick.sx - _px, dy = stick.sy - _py;
        if (dx*dx + dy*dy < R2) damageStick(stick, this.vx * 2, this.vy * 2);
      }
      bossExplosions.push({ x: _px, y: _py, born: NOW, r: 55 });
      return;
    }
    if (this.type === 'aoe') {
      const _px = this.x, _py = this.y;
      const R2 = this.aoeRadius * this.aoeRadius;
      for (const stick of installed.values()) {
        const dx = stick.sx - _px, dy = stick.sy - _py;
        if (dx*dx + dy*dy < R2) damageStick(stick, this.vx, this.vy);
      }
      bossExplosions.push({ x: _px, y: _py, born: NOW, r: this.aoeRadius });
    } else {
      damageStick(s, this.vx, this.vy);
    }
  }
  draw() {
    if (this.alive && this._slowUntil > NOW) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size * 0.9, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(120,200,255,0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (settings.aimAssist && this.alive && (this.visibleToShooters || hasBinoculars())) {
      const wpn = WEAPON_LEVELS[economy.upgrades.weapon || 0];
      const shot = computeShot(player.x, GROUND_Y - 30, this.x, this.y, this.vx, this.vy, wpn.speed, PROJECTILE_G);
      if (shot) {
        const age = NOW / 400;
        const pulse = 1 + Math.sin(age) * 0.15;
        const col = this.type === 'fast' ? '240,140,20'
                  : this.type === 'aoe' ? '240,40,40'
                  : this.type === 'minirocket' ? '180,40,90'
                  : this.type === 'lasertri' ? '240,80,160'
                  : this.type === 'kamikaze' ? '255,130,40'
                  : this.type === 'miniboss' ? '200,40,40'
                  : this.type === 'shooter' ? '180,80,200'
                  : (this.type === 'stealth' ? '150,150,160' : '220,40,40');
        const ringR = 7 * pulse * (1 + 0.5 * (economy.upgrades.laserSight || 0));
        ctx.save();
        ctx.strokeStyle = `rgba(${col}, 0.9)`; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(shot.px, shot.py, ringR, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(shot.px, shot.py, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${col}, 0.95)`; ctx.fill();
        ctx.restore();
      }
    }
    ctx.save();
    const shouldGhost = this.type === 'stealth' && !hasBinoculars();
    if (shouldGhost) ctx.globalAlpha = this.stealthAlpha;
    ctx.translate(this.x, this.y); ctx.rotate(this.rotation);
    ctx.beginPath();
    ctx.moveTo(0, -this.size*0.6);
    ctx.lineTo(this.size*0.55, this.size*0.5);
    ctx.lineTo(-this.size*0.55, this.size*0.5);
    ctx.closePath();
    ctx.fillStyle = this.color; ctx.fill();
    ctx.strokeStyle = this.strokeColor; ctx.lineWidth = 1; ctx.stroke();
    if (this.type === 'fast') {
      ctx.beginPath();
      ctx.moveTo(-this.size*0.55, 0); ctx.lineTo(-this.size*1.4, -2); ctx.lineTo(-this.size*1.4, 2);
      ctx.closePath(); ctx.fillStyle = 'rgba(255,220,80,0.6)'; ctx.fill();
    }
    if (this.type === 'shooter') {
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.28, 0, Math.PI*2);
      ctx.fillStyle = '#f0a0d0'; ctx.fill();
    }
    if (this.type === 'aoe') {
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.32, 0, Math.PI*2);
      ctx.fillStyle = '#ff5050'; ctx.fill();
    }
    if (this.type === 'minirocket') {
      ctx.fillStyle = '#e0e0e8';
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.22, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#c02040';
      ctx.fillRect(-this.size*0.15, -this.size*0.55, this.size*0.3, this.size*0.15);
    }
    if (this.type === 'lasertri') {
      ctx.fillStyle = '#ff80a0';
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.25, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#ffc0d0'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.35, 0, Math.PI*2); ctx.stroke();
    }
    if (this.type === 'kamikaze') {
      ctx.fillStyle = '#ffc040';
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.3, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#802010'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.42, 0, Math.PI*2); ctx.stroke();
    }
    if (this.type === 'miniboss') {
      ctx.strokeStyle = '#ff4040'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.35, 0, Math.PI*2); ctx.stroke();
      ctx.fillStyle = '#ffe0a0';
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.15, 0, Math.PI*2); ctx.fill();
    }
    if (this.type === 'shielded' && this.shield > 0) {
      ctx.strokeStyle = `rgba(120,180,255,${0.4 + 0.4 * (this.shield / this.maxShield)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.85, 0, Math.PI*2); ctx.stroke();
    }
    if (this.type === 'splitter') {
      ctx.strokeStyle = '#a0ffa0'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-this.size*0.32, 0); ctx.lineTo(this.size*0.32, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -this.size*0.32); ctx.lineTo(0, this.size*0.32); ctx.stroke();
    }
    if (this.type === 'bomber') {
      ctx.fillStyle = '#ffd060';
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.24, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#402010'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, this.size*0.24, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -this.size*0.24); ctx.lineTo(0, -this.size*0.5);
      ctx.strokeStyle = '#402010'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.restore();
    if ((this.type === 'shooter' || this.type === 'minirocket' || this.type === 'aoe' || this.type === 'lasertri' || this.type === 'miniboss' || this.type === 'shielded' || this.type === 'splitter' || this.type === 'bomber') && this.hp < this.maxHp) {
      const barW = this.type === 'miniboss' ? 44 : 28;
      const barH = this.type === 'miniboss' ? 4 : 3;
      const bx = this.x - barW/2, by = this.y - this.size - 8;
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(bx-1, by-1, barW+2, barH+2);
      ctx.fillStyle = '#3a1050'; ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = this.type === 'aoe' ? '#ff5050'
                     : this.type === 'lasertri' ? '#ff80a0'
                     : this.type === 'miniboss' ? '#d04040'
                     : this.type === 'shielded' ? '#4080d0'
                     : this.type === 'splitter' ? '#40c060'
                     : this.type === 'bomber' ? '#c08020'
                     : '#c060d0';
      ctx.fillRect(bx, by, barW * (this.hp / this.maxHp), barH);
    }
  }
}


class Bullet {
  constructor(x, y, vx, vy, damage = 1, color = '#f39', radius = 2.2, pierce = 0) {
    this.x=x; this.y=y; this.vx=vx; this.vy=vy;
    this.damage = damage; this.color = color; this.radius = radius;
    this.pierce = pierce; this.hitSet = new Set();
    this.alive=true; this.age=0;
    this._bounces = economy.upgrades.ricochet || 0;
  }
  update() {
    this.age++;
    this.x += this.vx; this.y += this.vy;
    if (this.age > 500 || this.y >= GROUND_Y || this.x < -3000 || this.x > WORLD.w + 3000) {
      this.alive = false; return;
    }
    // Math.random() только при critChance > 0 — без RNG в hot-path,
    // когда крит не вкачан.
    const critChanceB = (economy.upgrades.critChance || 0) * 0.05;
    const critMulB = critChanceB > 0 && Math.random() < critChanceB
      ? 2 + 0.25 * (economy.upgrades.critDamage || 0) : 1;
    const dmgB = this.damage * critMulB;
    const slowLvlB = economy.upgrades.slowBullets || 0;
    for (const t of triangles) {
      if (!t.alive || this.hitSet.has(t)) continue;
      const _tdx = t.x - this.x, _tdy = t.y - this.y;
      const _tr = t.size*0.7 + 3;
      if (_tdx*_tdx + _tdy*_tdy < _tr*_tr) {
        t.takeDamage(dmgB);
        if (slowLvlB > 0) { t._slowUntil = NOW + 2000; t._slowAmount = 0.15 * slowLvlB; }
        if (critMulB > 1 && (economy.upgrades.chainLightning || 0) > 0) {
          let ch = 0;
          for (const o of triangles) {
            if (o === t || !o.alive) continue;
            if (ch >= 3) break;
            const _ox = o.x - t.x, _oy = o.y - t.y;
            if (_ox*_ox + _oy*_oy < 40000) {     // 200^2
              o.takeDamage(dmgB * 0.5);
              bossExplosions.push({ x: (t.x + o.x)/2, y: (t.y + o.y)/2, born: NOW, r: 12 });
              ch++;
            }
          }
        }
        this.hitSet.add(t);
        if (this.pierce <= 0) {
          if (this._bounces > 0) {
            let best = null, bd2 = 48400;    // 220^2
            for (const o of triangles) {
              if (!o.alive || this.hitSet.has(o)) continue;
              const ddx = o.x - this.x, ddy = o.y - this.y;
              const d2 = ddx*ddx + ddy*ddy;
              if (d2 < bd2) { bd2 = d2; best = o; }
            }
            if (best) {
              const bdx = best.x - this.x, bdy = best.y - this.y;
              const dd = Math.sqrt(bdx*bdx + bdy*bdy) || 1;
              const sp = Math.sqrt(this.vx*this.vx + this.vy*this.vy) || 1;
              this.vx = (best.x - this.x) / dd * sp;
              this.vy = (best.y - this.y) / dd * sp;
              this._bounces--;
              this.pierce = 0;
              return;
            }
          }
          this.alive = false; return;
        }
        this.pierce--;
      }
    }
    if (boss && boss.alive && !this.hitSet.has(boss)) {
      const _bbx = boss.x - this.x, _bby = boss.y - this.y;
      const _bbr = boss.r + 3;
      if (_bbx*_bbx + _bby*_bby < _bbr*_bbr) {
        const bossMulB = 1 + 0.20 * (economy.upgrades.huntBoss || 0);
        if (boss.shield !== undefined && boss.shield > 0) {
          boss.shield -= dmgB * bossMulB;
          if (boss.shield < 0) { boss.hp += boss.shield; boss.shield = 0; }
        } else boss.hp -= dmgB * bossMulB;
        boss.lastHitTime = NOW;
        boss.hitFlash = NOW;
        this.hitSet.add(boss);
        if (boss.hp <= 0 && boss.alive) {
          killBoss();
        }
        if (this.pierce <= 0) { this.alive = false; return; }
        this.pierce--;
      }
    }
  }
  draw() {
    ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, Math.PI*2);
    ctx.fillStyle = this.color; ctx.fill();
  }
}


class PlayerProjectile {
  constructor(x, y, vx, vy, kind = 'rock', damage = 1, explosive = false) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.kind = kind; this.damage = damage;
    this.explosive = explosive;
    this.pierce = explosive ? 0 : getPierce();
    this.hitSet = new Set();
    this.alive = true; this.age = 0;
    // trail убран: в draw() след рисуется по (x,y) и углу, не из массива.
    // Раньше push+shift на каждый кадр — мусор для GC без визуала.
    this.target = null;
    this._bounces = explosive ? 0 : (economy.upgrades.ricochet || 0);
  }
  update() {
    this.age++;
    // trail-массив удалён: draw() рисует след по углу, а не по trail.
    // Раньше на каждый кадр каждого снаряда создавался новый объект
    // {x,y} + shift() — сотни аллокаций в секунду на пустом месте.
    if (this.kind === 'rocketplayer') {
      if (!this.target && this.age < 25) {
        let best = null, bestD2 = 250000;    // 500^2
        if (boss && boss.alive) { best = boss; bestD2 = 0; }
        else {
          for (const t of triangles) {
            if (!t.alive) continue;
            const _rdx = t.x - this.x, _rdy = t.y - this.y;
            const _d2 = _rdx*_rdx + _rdy*_rdy;
            if (_d2 < bestD2) { bestD2 = _d2; best = t; }
          }
        }
        this.target = best;
      }
      const target = this.target;
      const targetAlive = target && (target === boss ? target.alive : target.alive !== false);
      // Скорость до подруливания — сохраняем модуль, чтобы ракета не «тормозила» в повороте
      const sp0 = Math.hypot(this.vx, this.vy) || 1;
      if (targetAlive) {
        const dx = target.x - this.x, dy = target.y - this.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 18) {
          // Резкий доворот на цель с сохранением текущей скорости
          this.vx = (dx / d) * sp0;
          this.vy = (dy / d) * sp0;
        } else {
          const desiredVx = (dx / d) * sp0;
          const desiredVy = (dy / d) * sp0;
          const turnRate = 0.14;
          this.vx += (desiredVx - this.vx) * turnRate;
          this.vy += (desiredVy - this.vy) * turnRate;
          // Ренормализация: направление повернули, модуль сохранили
          const ns = Math.hypot(this.vx, this.vy) || 1;
          this.vx = this.vx / ns * sp0;
          this.vy = this.vy / ns * sp0;
        }
      } else {
        this.target = null;
      }
      const maxSp = 22;
      if (sp0 > maxSp) { this.vx = this.vx/sp0*maxSp; this.vy = this.vy/sp0*maxSp; }
      this.x += this.vx; this.y += this.vy;
    } else {
      this.vy += PROJECTILE_G * 0.5;
      this.x += this.vx; this.y += this.vy;
      this.vy += PROJECTILE_G * 0.5;
    }
    if (this.age > 500 || this.y >= GROUND_Y || this.x < -3000 || this.x > WORLD.w + 3000) {
      this.alive = false; return;
    }
    const critChanceP = (economy.upgrades.critChance || 0) * 0.05;
    const critMulP = critChanceP > 0 && Math.random() < critChanceP
      ? 2 + 0.25 * (economy.upgrades.critDamage || 0) : 1;
    const dmgP = this.damage * critMulP;
    const slowLvlP = economy.upgrades.slowBullets || 0;
    for (const t of triangles) {
      if (!t.alive || this.hitSet.has(t)) continue;
      const _tdx = t.x - this.x, _tdy = t.y - this.y;
      const _tr = t.size*0.7 + 3;
      if (_tdx*_tdx + _tdy*_tdy < _tr*_tr) {
        if (this.explosive) { this.detonate(); return; }
        t.takeDamage(dmgP);
        if (slowLvlP > 0) { t._slowUntil = NOW + 2000; t._slowAmount = 0.15 * slowLvlP; }
        if (critMulP > 1 && (economy.upgrades.chainLightning || 0) > 0) {
          let ch = 0;
          for (const o of triangles) {
            if (o === t || !o.alive) continue;
            if (ch >= 3) break;
            const _ox = o.x - t.x, _oy = o.y - t.y;
            if (_ox*_ox + _oy*_oy < 40000) {
              o.takeDamage(dmgP * 0.5);
              bossExplosions.push({ x: (t.x + o.x)/2, y: (t.y + o.y)/2, born: NOW, r: 12 });
              ch++;
            }
          }
        }
        this.hitSet.add(t);
        if (this.pierce <= 0) {
          if (this._bounces > 0) {
            let best = null, bd2 = 48400;
            for (const o of triangles) {
              if (!o.alive || this.hitSet.has(o)) continue;
              const ddx = o.x - this.x, ddy = o.y - this.y;
              const d2 = ddx*ddx + ddy*ddy;
              if (d2 < bd2) { bd2 = d2; best = o; }
            }
            if (best) {
              const bdx = best.x - this.x, bdy = best.y - this.y;
              const dd = Math.sqrt(bdx*bdx + bdy*bdy) || 1;
              const sp = Math.sqrt(this.vx*this.vx + this.vy*this.vy) || 1;
              this.vx = (best.x - this.x) / dd * sp;
              this.vy = (best.y - this.y) / dd * sp;
              this._bounces--;
              this.pierce = 0;
              return;
            }
          }
          this.alive = false; return;
        }
        this.pierce--;
      }
    }
    if (boss && boss.alive && !this.hitSet.has(boss)) {
      const _ppbx = boss.x - this.x, _ppby = boss.y - this.y;
      const _ppbr = boss.r + 3;
      if (_ppbx*_ppbx + _ppby*_ppby < _ppbr*_ppbr) {
        if (this.explosive) { this.detonateBoss(); return; }
        const bossMulP = 1 + 0.20 * (economy.upgrades.huntBoss || 0);
        if (boss.shield !== undefined && boss.shield > 0) {
          boss.shield -= dmgP * bossMulP;
          if (boss.shield < 0) { boss.hp += boss.shield; boss.shield = 0; }
        } else boss.hp -= dmgP * bossMulP;
        boss.lastHitTime = NOW;
        boss.hitFlash = NOW;
        this.hitSet.add(boss);
        if (boss.hp <= 0 && boss.alive) {
          killBoss();
        }
        if (this.pierce <= 0) { this.alive = false; return; }
        this.pierce--;
      }
    }
  }
  detonate() {
    this.alive = false;
    const R = 75, R2 = R * R;
    const _px = this.x, _py = this.y;
    for (let i = 0; i < triangles.length; i++) {
      const t = triangles[i];
      if (!t.alive) continue;
      const dx = t.x - _px, dy = t.y - _py;
      if (dx*dx + dy*dy < R2) t.takeDamage(this.damage);
    }
    bossExplosions.push({ x: _px, y: _py, born: NOW, r: R });
  }
  detonateBoss() {
    this.alive = false;
    const R = 75;
    if (boss && boss.alive) {
      if (boss.shield !== undefined && boss.shield > 0) {
        boss.shield -= this.damage;
        if (boss.shield < 0) { boss.hp += boss.shield; boss.shield = 0; }
      } else boss.hp -= this.damage;
      boss.lastHitTime = NOW;
      boss.hitFlash = NOW;
      if (boss.hp <= 0 && boss.alive) {
        killBoss();
      }
    }
    // d²-сравнение вместо Math.hypot в горячем взрыве (перебирает triangles).
    const R2 = R * R;
    const _px = this.x, _py = this.y;
    for (let i = 0; i < triangles.length; i++) {
      const t = triangles[i];
      if (!t.alive) continue;
      const dx = t.x - _px, dy = t.y - _py;
      if (dx*dx + dy*dy < R2) t.takeDamage(this.damage);
    }
    bossExplosions.push({ x: _px, y: _py, born: NOW, r: R });
  }
  draw() {
    const ang = Math.atan2(this.vy, this.vx);
    if (this.kind === 'rocketplayer') {
      ctx.save();
      ctx.translate(this.x, this.y); ctx.rotate(ang);
      ctx.fillStyle = '#c8c8d0';
      ctx.beginPath();
      ctx.moveTo(8, 0); ctx.lineTo(-5, -3); ctx.lineTo(-5, 3);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2a2a30'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#e83020';
      ctx.fillRect(-5, -3, 2, 6);
      ctx.restore();
      // Раньше — createLinearGradient + 2 addColorStop на каждый кадр
      // каждой ракеты (много живых ракет в залпе → мусор в GC). На длине
      // ~14px разница «градиент → 2 solid-сегмента с alpha» не видна.
      const cosA = Math.cos(ang), sinA = Math.sin(ang);
      const x1 = this.x - cosA * 14;
      const y1 = this.y - sinA * 14;
      const xm = this.x - cosA * 7;
      const ym = this.y - sinA * 7;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,180,40,0.20)';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(xm, ym); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,180,40,0.55)';
      ctx.beginPath(); ctx.moveTo(xm, ym); ctx.lineTo(this.x, this.y); ctx.stroke();
      return;
    }
    if (this.kind === 'tracer') {
      const tailLen = 10;
      const x1 = this.x - Math.cos(ang)*tailLen;
      const y1 = this.y - Math.sin(ang)*tailLen;
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(this.x, this.y); ctx.stroke();
      ctx.beginPath(); ctx.arc(this.x, this.y, 3, 0, Math.PI*2);
      ctx.fillStyle = '#111'; ctx.fill();
      return;
    }
    if (this.kind === 'bullet') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(this.x - Math.cos(ang)*10, this.y - Math.sin(ang)*10);
      ctx.lineTo(this.x, this.y); ctx.stroke();
      ctx.beginPath(); ctx.arc(this.x, this.y, 2.2, 0, Math.PI*2);
      ctx.fillStyle = '#e8a020'; ctx.fill();
      return;
    }
    if (this.kind === 'arrow' || this.kind === 'bolt') {
      const len = this.kind === 'bolt' ? 11 : 10;
      const x1 = this.x - Math.cos(ang) * len;
      const y1 = this.y - Math.sin(ang) * len;
      ctx.strokeStyle = '#7a5028'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(this.x, this.y); ctx.stroke();
      ctx.fillStyle = '#a8a8b0';
      ctx.beginPath(); ctx.arc(this.x, this.y, 1.6, 0, Math.PI*2); ctx.fill();
      return;
    }
    ctx.beginPath(); ctx.arc(this.x, this.y, 3, 0, Math.PI*2);
    ctx.fillStyle = '#5a4030'; ctx.fill();
  }
}


function computeIntercept(sx, sy, tx, ty, tvx, tvy, bs) {
  const dx = tx - sx, dy = ty - sy;
  const a = tvx*tvx + tvy*tvy - bs*bs;
  const b = 2 * (dx*tvx + dy*tvy);
  const c = dx*dx + dy*dy;
  let t;
  if (Math.abs(a) < 0.001) {
    if (Math.abs(b) < 0.001) return null;
    t = -c / b;
  } else {
    const disc = b*b - 4*a*c;
    if (disc < 0) return null;
    const t1 = (-b - Math.sqrt(disc)) / (2*a);
    const t2 = (-b + Math.sqrt(disc)) / (2*a);
    t = Math.min(t1, t2);
    if (t < 0) t = Math.max(t1, t2);
  }
  if (t < 0 || t > 300) return null;
  return { x: tx + tvx * t, y: ty + tvy * t };
}


const bossBullets = [];
const bossExplosions = [];

// ── Быстрый выбор без Array.from (оптимизация) ─────────────────────────────
function pickRandomInstalled() {
  const n = installed.size;
  if (n === 0) return null;
  let i = Math.floor(Math.random() * n);
  for (const s of installed.values()) if (i-- === 0) return s;
  return null;
}
function pickTwoRandomInstalled() {
  const n = installed.size;
  if (n < 2) return null;
  let a = Math.floor(Math.random() * n);
  let b = a; while (b === a) b = Math.floor(Math.random() * n);
  let sa = null, sb = null, i = 0;
  for (const s of installed.values()) {
    if (i === a) sa = s;
    if (i === b) sb = s;
    if (sa && sb) return [sa, sb];
    i++;
  }
  return null;
}

