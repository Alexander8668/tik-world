// ===== 03-particles.js — частицы, damage numbers, обломки =====

const particles = [];
const damageNumbers = [];
// ── Лимит живых частиц: 250 mobile / 600 desktop. Спавн сверх лимита
// не сдвигает массив (не теряем уже живущие), а просто отбрасывается.
// Значение вычисляется один раз при загрузке; _isMobileCoarse приходит
// из 01-core.js (load order 01→02→03), на этот момент уже определён.
// Динамический лимит по уровню графики: см. applyGraphicsQuality.
// Старое значение (250/600) сохранено как fallback, если _gfx ещё
// не посчитан (первый кадр до init) — чтобы поведение не сломалось.
function spawnParticles(x, y, count, opts = {}) {
  const maxP = (settings._gfx && settings._gfx.maxParticles) || 600;
  const color = opts.color || '#c9a06a';
  const speed = opts.speed || 2;
  const life = opts.life || 40;
  const spread = opts.spread || Math.PI * 2;
  const dir = opts.dir !== undefined ? opts.dir : 0;
  const slots = maxP - particles.length;
  const actual = slots > 0 ? (count < slots ? count : slots) : 0;
  for (let i = 0; i < actual; i++) {
    const a = dir + (Math.random() - 0.5) * spread;
    const v = speed * (0.5 + Math.random());
    particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - (opts.up ? Math.random() * 2 : 0),
      life: life * (0.6 + Math.random() * 0.6), maxLife: life,
      size: opts.size || (1.5 + Math.random() * 1.5), color,
      gravity: opts.gravity !== undefined ? opts.gravity : 0.15,
    });
  }
}

function spawnDamageNumber(x, y, dmg, color = '#ff4040') {
  damageNumbers.push({ x, y, dmg, color, life: 50, vy: -1.2, vx: (Math.random() - 0.5) * 0.6 });
}

// In-place compaction: O(n) вместо k×O(n) от splice(i,1). Порядок
// элементов после компакции меняется — для частиц визуально неважно.
function updateParticles() {
  let w = 0;
  const pLen = particles.length;
  for (let i = 0; i < pLen; i++) {
    const p = particles[i];
    p.life--;
    if (p.life <= 0) continue;
    p.vy += p.gravity;
    p.x += p.vx; p.y += p.vy;
    p.vx *= 0.98;
    if (p.y > GROUND_Y + 2) { p.y = GROUND_Y + 2; p.vy = 0; p.vx *= 0.7; }
    particles[w++] = p;
  }
  particles.length = w;

  w = 0;
  const dLen = damageNumbers.length;
  for (let i = 0; i < dLen; i++) {
    const d = damageNumbers[i];
    d.life--;
    if (d.life <= 0) continue;
    d.y += d.vy; d.x += d.vx; d.vy += 0.03;
    damageNumbers[w++] = d;
  }
  damageNumbers.length = w;
}

// Math.PI * 2 пересчитывался на каждой частице в drawParticles. Теперь один
// раз при загрузке модуля. Индексированный цикл — горячий путь draw.
const _TWO_PI = Math.PI * 2;
function drawParticles() {
  const vb = VB;
  const x0 = vb.x0 - 20, x1 = vb.x1 + 20;
  const y0 = vb.y0 - 20, y1 = vb.y1 + 20;
  const _len = particles.length;
  // Батчинг по (color + alpha-bucket): раньше каждая частица = beginPath +
  // arc + fill + 2 state-change. На телефоне в бою 100-200 частиц × 5 ops
  // = 500-1000 canvas-вызовов/кадр — заметный удар по FPS. Цвета у нас
  // дискретные (срубка/руда/удар/крит/взрыв → 3-6 штук), alpha квантуется
  // в 3 бакета. Итого 6-18 path вместо 600.
  const _pb = drawParticles._pb || (drawParticles._pb = new Map());
  _pb.clear();
  for (let i = 0; i < _len; i++) {
    const p = particles[i];
    if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
    const a = p.life / p.maxLife;
    const ab = a < 0.34 ? 0 : (a < 0.67 ? 1 : 2);
    const key = p.color + '|' + ab;
    let arr = _pb.get(key);
    if (!arr) _pb.set(key, arr = []);
    arr.push(p);
  }
  const _PB_ALPHAS = [0.22, 0.55, 1.0];
  for (const [key, arr] of _pb) {
    const sep = key.lastIndexOf('|');
    ctx.fillStyle = key.substring(0, sep);
    ctx.globalAlpha = _PB_ALPHAS[+key.substring(sep + 1)];
    ctx.beginPath();
    const _bn = arr.length;
    for (let k = 0; _bn > k; k++) {
      const p = arr[k];
      ctx.moveTo(p.x + p.size, p.y);
      ctx.arc(p.x, p.y, p.size, 0, _TWO_PI);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Общие для всех damage-numbers настройки — вынесены из per-number цикла.
  // При N цифрах экономит N×(font/textAlign/strokeStyle/lineWidth) вызовов
  // ctx-состояния. Строка числа кэшируется в d._str (d.dmg не меняется за
  // жизнь объекта) — экономит String(dmg) на каждом кадре.
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 2.5;
  const _dlen = damageNumbers.length;
  for (let i = 0; i < _dlen; i++) {
    const d = damageNumbers[i];
    if (d.x < x0 || d.x > x1 || d.y < y0 || d.y > y1) continue;
    ctx.globalAlpha = Math.min(1, d.life / 50);
    const s = d._str || (d._str = String(d.dmg));
    ctx.strokeText(s, d.x, d.y);
    ctx.fillStyle = d.color;
    ctx.fillText(s, d.x, d.y);
  }
  ctx.textAlign = 'start';
  ctx.globalAlpha = 1;
}

// 64×64 спрайт: 1 drawImage вместо createRadialGradient на каждый юнит
// (раньше — до 30-50 градиентов в кадр). Профиль тот же.
let _unitShadowSprite = null;
function drawUnitShadow(x, y, w, h = 3) {
  const rx = w * 1.15;
  const ry = h * 1.15;
  if (!_unitShadowSprite) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const cc = c.getContext('2d');
    const g = cc.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,0.28)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cc.fillStyle = g;
    cc.fillRect(0, 0, 64, 64);
    _unitShadowSprite = c;
  }
  ctx.drawImage(_unitShadowSprite, x - rx, y - ry, rx * 2, ry * 2);
}


const scraps = [];
class Scrap {
  constructor(x, y, opts) {
    this.x = x; this.y = y;
    this.vx = (Math.random() - 0.5) * 2;
    this.vy = -2 - Math.random() * 2;
    this.size = 4 + Math.random() * 2;
    this.rot = Math.random() * Math.PI * 2;
    this.rotSpeed = (Math.random() - 0.5) * 0.2;
    this.mode = 'falling';
    this.carriedBy = null; this.targetedBy = null;
    // beamDebris=true — скрап от армированной балки башни. Падает с
    // высоты, ложится на землю на 1 секунду, затем растворяется (fade
    // 400мс). Handyman такой скрап НЕ подбирает (см. findScrap:
    // пропускает _beamDebris). Визуально читается как «армирование
    // сыплется», при этом не отвлекает рабочего от полезной работы.
    this._beamDebris = !!(opts && opts.beamDebris);
    this._landedAt = 0;
    this._dissolveStart = 0;
  }
  update() {
    if (this.mode === 'carried') return;
    if (this.mode === 'dissolved') return;
    if (this.mode === 'dissolving') {
      if (NOW - this._dissolveStart > 400) this.mode = 'dissolved';
      return;
    }
    this.vy += GRAVITY * 0.7;
    this.x += this.vx; this.y += this.vy;
    this.rot += this.rotSpeed;
    if (this.y >= GROUND_Y - 2) {
      this.y = GROUND_Y - 2; this.vy = 0; this.vx *= 0.8; this.rotSpeed *= 0.7;
      if (this.mode === 'falling') {
        this.mode = 'ground';
        this._landedAt = NOW;
      }
      if (Math.abs(this.vx) < 0.05) this.vx = 0;
    }
    // Лежащий скрап от балки через 1 секунду начинает растворяться.
    // Обычный (с треугольника, для кузницы) — лежит до подбора handyman'ом.
    if (this._beamDebris && this.mode === 'ground' && this._landedAt
        && NOW - this._landedAt > 1000) {
      this.mode = 'dissolving';
      this._dissolveStart = NOW;
    }
  }
  draw() {
    if (this.mode === 'dissolved') return;
    if (this.mode === 'carried' && this.carriedBy) {
      ctx.save();
      ctx.translate(this.carriedBy.x, this.carriedBy.y - 9);
      ctx.rotate(this.carriedBy.wanderTimer * 0.1);
      ctx.fillStyle = '#8a8a90'; ctx.strokeStyle = '#4a4a50'; ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-this.size, -this.size * 0.5);
      ctx.lineTo(this.size * 0.5, -this.size);
      ctx.lineTo(this.size, this.size * 0.4);
      ctx.lineTo(-this.size * 0.5, this.size);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      return;
    }
    if (this.mode === 'carried') return;
    // Плавное растворение: alpha 1 → 0 за 400мс. Применяется ко всей
    // фигуре; отдельные контур и заливка прозрачны синхронно — на
    // 6-10px квадратике выглядит как «осыпалось».
    const _alpha = this.mode === 'dissolving'
      ? Math.max(0, 1 - (NOW - this._dissolveStart) / 400)
      : 1;
    ctx.save();
    ctx.globalAlpha = _alpha;
    ctx.translate(this.x, this.y); ctx.rotate(this.rot);
    ctx.fillStyle = '#8a8a90'; ctx.strokeStyle = '#4a4a50'; ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-this.size, -this.size * 0.5);
    ctx.lineTo(this.size * 0.5, -this.size);
    ctx.lineTo(this.size, this.size * 0.4);
    ctx.lineTo(-this.size * 0.5, this.size);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function spawnScrapAt(x, y) {
  scraps.push(new Scrap(x, y));
  if (scraps.length > MAX_TOTAL_SCRAPS) scraps.shift();
}


