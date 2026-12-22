// ===== 17-input.js — ввод, shoot, кнопки =====

let dbgSpeedMul = 1;
let gameSpeedMultiplier = 1;
let liftSpeedMul = 1;
let paused = false;
let menuOpen = true;
let dragging = false, lastMX = 0, lastMY = 0, dragMoved = 0;
let dragBtn = -1;
function shoot(e) {
  if (player.cooldown > 0) return;
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left, my = e.clientY - rect.top;
  const worldPt = screenToWorld(mx, my);
  const weapon = WEAPON_LEVELS[economy.upgrades.weapon || 0];
  const ox = player.x, oy = GROUND_Y - 30;
  let shot;
  if (weapon.kind === 'rocketplayer') {
    // Ракета летит без гравитации — прицел строго по курсору
    const _dx = worldPt.x - ox, _dy = worldPt.y - oy;
    const _d = Math.hypot(_dx, _dy) || 1;
    shot = { vx: _dx / _d * weapon.speed, vy: _dy / _d * weapon.speed,
             t: _d / weapon.speed, px: worldPt.x, py: worldPt.y };
  } else {
    shot = computeShot(ox, oy, worldPt.x, worldPt.y, 0, 0, weapon.speed, PROJECTILE_G);
    if (!shot) return;
  }
  let burst = weapon.burst;
  const delayBetween = weapon.burstDelay || 4;
  let damage = getPlayerDamage() * (weapon.damage || 1);
  if (weapon.kind === 'rocketplayer') {
    burst += (economy.upgrades.rocketCount || 0);
    damage += 3 * (economy.upgrades.rocketDamage || 0) * getPlayerDamage();
  }
  for (let i = 0; i < burst; i++) {
    const spread = (Math.random() - 0.5) * weapon.spread * 2;
    const cs = Math.cos(spread), sn = Math.sin(spread);
    const rx = shot.vx * cs - shot.vy * sn;
    const ry = shot.vx * sn + shot.vy * cs;
    player.burstQueue.push({
      originX: ox, originY: oy, vx: rx, vy: ry,
      delay: i * delayBetween, kind: weapon.kind, damage,
      explosive: weapon.explosive || false
    });
  }
  const muzzleA = Math.atan2(worldPt.y - (GROUND_Y - 30), worldPt.x - ox);
  const muzzleX = ox + Math.cos(muzzleA) * 20;
  const muzzleY = oy + Math.sin(muzzleA) * 20;
  spawnParticles(muzzleX, muzzleY, 5, { color: '#fff0a0', speed: 3, life: 8, gravity: 0, size: 1.8, dir: muzzleA, spread: 0.6 });
  spawnParticles(muzzleX, muzzleY, 3, { color: '#ff8040', speed: 2, life: 12, gravity: 0.1, size: 1.4, dir: muzzleA, spread: 0.8 });
  const saved = Math.random() < (economy.upgrades.ammoSave || 0) * 0.05;
  if (!saved) player.cooldown = weapon.cd + (burst - 1) * delayBetween;
}

