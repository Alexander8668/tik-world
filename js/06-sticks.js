// ===== 06-sticks.js — Stick, collide, support =====

class Stick {
  constructor(x, y, angle, opts = {}) {
    this.length = opts.length || STICK_LEN;
    this.woodType = opts.woodType || null;
    this.color = opts.color || (this.woodType ? WOOD_COLORS[this.woodType] : '#c9a06a');
    this.thickness = opts.thickness || 4;
    this.kind = opts.kind || 'stick';
    this.planks = opts.planks || 4;
    this.broken = false;
    this.mode = 'dynamic';
    this.asleep = false;
    this.sleepTimer = 0;
    this.carriedBy = null;
    this.targetedBy = null;
    this.medicBy = null;
    this.helper = null;
    this.location = 'ground';
    this.planIdx = -1;
    this.sx = x; this.sy = y; this.sa = angle;
    this.hasNail = false;
    this.reinforced = 0;
    this.hp = 1; this.maxHp = 1;
    this.damageFlash = 0;
    this.groundFrames = 0;
    this._damagedColor = null;

    this.cx = x;
    this.cy = y;
    this.ca = angle;
    this.vx = 0;
    this.vy = 0;
    this.va = 0;

    this.p1 = { x: 0, y: 0, px: 0, py: 0 };
    this.p2 = { x: 0, y: 0, px: 0, py: 0 };
    this.syncEndpoints();
  }

  syncEndpoints() {
    const dx = Math.cos(this.ca) * this.length / 2;
    const dy = Math.sin(this.ca) * this.length / 2;
    this.p1.x = this.cx - dx; this.p1.y = this.cy - dy;
    this.p2.x = this.cx + dx; this.p2.y = this.cy + dy;
    this.p1.px = this.p1.x; this.p1.py = this.p1.y;
    this.p2.px = this.p2.x; this.p2.py = this.p2.y;
    this.sx = this.cx;
    this.sy = this.cy;
    this.sa = this.ca;
    // Кэш геометрии для draw(): 8 Math на 200 installed-балок × 60 fps —
    // ~96 000 Math/сек впустую. p1/p2 меняются ТОЛЬКО через syncEndpoints
    // (setStatic / makeDynamic / update ground), поэтому инвалидация здесь.
    // Dynamic-балок в кадре 10–30, +8 Math на них не заметны.
    const _dx = this.p2.x - this.p1.x;
    const _dy = this.p2.y - this.p1.y;
    const _L = Math.sqrt(_dx*_dx + _dy*_dy) || 1;
    this._dx = _dx; this._dy = _dy; this._L = _L;
    this._ux = _dx / _L; this._uy = _dy / _L;
    this._px = -this._uy; this._py = this._ux;
  }

  setStatic(cx, cy, ang) {
    this.mode = 'static';
    this.asleep = true;
    this.cx = cx; this.cy = cy; this.ca = ang;
    this.vx = 0; this.vy = 0; this.va = 0;
    this.syncEndpoints();
  }

  makeDynamic() {
    this._damagedColor = null;
    this.mode = 'dynamic';
    this.asleep = false;
    this.cx = this.sx;
    this.cy = this.sy;
    this.ca = this.sa;
    this.vx = 0; this.vy = 0; this.va = 0;
    this.syncEndpoints();
  }

  getMotion() {
    return Math.abs(this.vx) + Math.abs(this.vy) + Math.abs(this.va) * this.length;
  }

  update() {
    // Auto-recovery: carried, но владелец её не несёт — сбрасываем в
    // падение. Иначе «висят в воздухе» при рассинхронизации.
    if (this.location === 'carried') {
      const owner = this.carriedBy;
      const owned = owner && (owner.carrying === this
                    || (owner.carryQueue && owner.carryQueue.includes(this)));
      if (!owned) {
        this.carriedBy = null;
        this.makeDynamic();
        this.location = 'falling';
        this.hasNail = false;
      }
    }
    if (this.mode !== 'dynamic') return;
    if (this.asleep) return;
    if (this.carriedBy) return;

    this.vy += GRAVITY;
    if (this.vy > MAX_FALL_VY) this.vy = MAX_FALL_VY;
    this.vx *= LIN_DAMP;
    this.va *= ANG_DAMP;

    this.cx += this.vx;
    this.cy += this.vy;
    this.ca += this.va;
    this.syncEndpoints();

    let hitGround = false;
    if (this.p1.y >= GROUND_Y) { this.p1.y = GROUND_Y; hitGround = true; }
    if (this.p2.y >= GROUND_Y) { this.p2.y = GROUND_Y; hitGround = true; }

    if (hitGround) {
      // Math.sqrt вместо Math.hypot: speed нужен только для порогов 3.5/8,
      // переполнение невозможно (vy ≤ MAX_FALL_VY ~ 20).
      const speed = Math.sqrt(this.vx*this.vx + this.vy*this.vy);
      const cx = (this.p1.x + this.p2.x) / 2;
      // broken: растворяется (location='dissolved'), не ложится. Handyman
      // НЕ тащит в яму — обломка нет в sticks, findBrokenStick не найдёт.
      // Раньше «таскали в яму» — handyman тратил время впустую.
      if (this.broken) {
        const n = Math.min(12, 5 + (speed | 0));
        spawnParticles(cx, GROUND_Y - 2, n, {
          color: '#a87850', speed: 1.5 + speed * 0.15, life: 26,
          gravity: 0.25, spread: Math.PI, dir: -Math.PI / 2, size: 1.6,
        });
        if (speed > 8) addShake(Math.min(4, speed * 0.3));
        audio.thud();
        if (this._willLand) {
          // Лежит на земле — handyman подберёт и уберёт в яму.
          // Так игрок видит «обломки падают», и рабочие не сидят
          // без дела, но лимит 15 одновременных лежащих не даёт
          // уборке превратиться в бесконечную очередь.
          const halfLen = this.length / 2;
          this.cx = cx;
          this.cy = GROUND_Y;
          this.ca = 0;
          this.p1.x = this.cx - halfLen; this.p1.y = GROUND_Y;
          this.p2.x = this.cx + halfLen; this.p2.y = GROUND_Y;
          this.syncEndpoints();
          this.vx = 0; this.vy = 0; this.va = 0;
          this.asleep = true;
          this.location = 'ground';
          this.p1.px = this.p1.x; this.p1.py = this.p1.y;
          this.p2.px = this.p2.x; this.p2.py = this.p2.y;
        } else {
          this.location = 'dissolved';
          this.asleep = true;
        }
        return;
      }
      // Не broken (например, новая балка слетела с рук / reconcile):
      // ложится на землю как обычно — handyman подберёт.
      const halfLen = this.length / 2;
      this.cx = cx;
      this.cy = GROUND_Y;
      this.ca = 0;
      this.p1.x = this.cx - halfLen; this.p1.y = GROUND_Y;
      this.p2.x = this.cx + halfLen; this.p2.y = GROUND_Y;
      this.syncEndpoints();
      this.vx = 0; this.vy = 0; this.va = 0;
      this.asleep = true;
      this.location = 'ground';
      this.p1.px = this.p1.x; this.p1.py = this.p1.y;
      this.p2.px = this.p2.x; this.p2.py = this.p2.y;
      if (speed > 3.5) {
        const n = Math.min(9, 3 + (speed | 0));
        spawnParticles(cx, GROUND_Y - 2, n, {
          color: '#b8a080', speed: 1.5 + speed * 0.15, life: 22,
          gravity: 0.25, spread: Math.PI, dir: -Math.PI / 2, size: 1.6,
        });
        if (speed > 8) addShake(Math.min(4, speed * 0.3));
        audio.thud();
      }
      return;
    }
  }

  // vb, _ctx — параметры для chunked-рендера: X-скип по переданному
  // bounds, рисование в переданный canvas. Локальная const ctx затеняет
  // глобальный ctx (01-core.js) — все ctx.xxx в теле идут к переданному
  // контексту. Без _ctx — fallback на _mainCtx (live).
  draw(vb, _ctx) {
    // Растворённый обломок не рисуем (удалится в этом же кадре).
    if (this.location === 'dissolved') return;
    // Viewport-culling: margin 80 (STICK_LEN/2 ≈ 21 + толщина +
    // армирование). Кэш _damagedColor ленивый — пересчитается.
    const _vb = vb || VB;
    const ctx = _ctx || _mainCtx;
    if (this.cx < _vb.x0 - 80 || this.cx > _vb.x1 + 80) return;
    if (this.cy < _vb.y0 - 80 || this.cy > _vb.y1 + 80) return;
    let color = this.broken ? '#a8a8a8'
              : (this.location === 'falling' ? '#c8c0b0' : this.color);
    // Армированные: смешиваем цвет дерева с серым — балка выглядит
    // «одетой в сталь». Видно, что покрытие активно.
    if (this.location === 'installed' && this.reinforced > 0) {
      const _c = this.color.replace('#','');
      const _r = parseInt(_c.substr(0,2),16);
      const _g = parseInt(_c.substr(2,2),16);
      const _b = parseInt(_c.substr(4,2),16);
      const _mix = Math.min(0.55, 0.25 + 0.08 * this.reinforced);
      color = `rgb(${Math.round(_r*(1-_mix)+130*_mix)},${Math.round(_g*(1-_mix)+135*_mix)},${Math.round(_b*(1-_mix)+155*_mix)})`;
    }
    // WARN: _suppressCracks=true при рендере чанка — балка ложится в чанк
    // «чистой» (без затемнения и трещин). Повреждение рисуется overlay'ем
    // drawInstalledCracksOverlay() поверх drawImage — это дешевле
    // перерисовки целого чанка на каждый удар. См. js/16-render.js.
    if (!Stick._suppressCracks && this.location === 'installed' && this.hp < this.maxHp) {
      if (!this._damagedColor) {
        const dmg = 1 - this.hp / this.maxHp;
        const c = this.color.replace('#','');
        const r = Math.round(parseInt(c.substr(0,2),16) * (1 - dmg*0.5));
        const g = Math.round(parseInt(c.substr(2,2),16) * (1 - dmg*0.5));
        const b = Math.round(parseInt(c.substr(4,2),16) * (1 - dmg*0.5));
        this._damagedColor = `rgb(${Math.max(20,r)},${Math.max(20,g)},${Math.max(20,b)})`;
      }
      color = this._damagedColor;
    } else {
      this._damagedColor = null;
    }
    ctx.beginPath();
    ctx.moveTo(this.p1.x, this.p1.y); ctx.lineTo(this.p2.x, this.p2.y);
    ctx.lineWidth = this.thickness; ctx.lineCap = 'round';
    ctx.strokeStyle = color; ctx.stroke();
    if (this.kind === 'stick' && this.location === 'installed' && this.length > 24) {
      // Геометрия из кэша syncEndpoints — не пересчитываем 8 Math на
      // каждую installed-балку в каждом кадре.
      const dx = this._dx, dy = this._dy;
      const ux = this._ux, uy = this._uy;
      const px = this._px, py = this._py;
      // ── Текстура по уровню «Обработки дерева» (sturdyBuild) ──────────
      // lvl 0 — необработанная: редкие/тёмные волокна, задиры, сучки.
      // lvl 1+ — обработанная: ровные волокна + блик (полировка).
      // lvl 3 — гладкая: тонкие волокна + яркий блик.
      const _woodLvl = economy.upgrades.sturdyBuild || 0;
      // Детерминированный pseudo-random от planIdx/sx/sy — рисунок
      // «задиров» и «сучков» должен быть стабилен между кадрами.
      const _seed = (this.planIdx || 0) * 7.31 + this.sx * 0.13 + this.sy * 0.17;
      const _rnd = (i) => {
        const x = Math.sin(_seed + i * 12.9898) * 43758.5453;
        return x - Math.floor(x);
      };
      // Волокна: количество растёт с уровнем, прозрачность падает.
      const _grainN = Math.min(4, 2 + _woodLvl);
      ctx.strokeStyle = `rgba(60, 35, 15, ${0.20 - 0.03 * _woodLvl})`;
      ctx.lineWidth = 0.7;
      for (let i = 0; i < _grainN; i++) {
        const t = 0.2 + (i / Math.max(1, _grainN - 1)) * 0.6;
        const off = (i - (_grainN - 1) / 2) * 0.4;
        const mx = this.p1.x + dx * t + px * off;
        const my = this.p1.y + dy * t + py * off;
        ctx.beginPath();
        ctx.moveTo(mx - ux * 3, my - uy * 3);
        ctx.lineTo(mx + ux * 3, my + uy * 3);
        ctx.stroke();
      }
      // Грубая текстура — только у необработанных (lvl < 2).
      // Задиры: короткие перпендикулярные штрихи поперёк балки.
      if (_woodLvl < 2) {
        const _rough = 1 - _woodLvl * 0.5;
        ctx.save();
        ctx.lineCap = 'butt';
        ctx.strokeStyle = `rgba(35, 20, 8, ${0.50 * _rough})`;
        ctx.lineWidth = 0.5 + 0.5 * _rough;
        for (let i = 0; i < 4; i++) {
          const t = (i + 0.5) / 4;
          const offP = (_rnd(i) - 0.5) * this.thickness * 0.7;
          const cx = this.p1.x + dx * t + px * offP;
          const cy = this.p1.y + dy * t + py * offP;
          const spl = (0.7 + _rnd(i + 100) * 1.5) * _rough;
          ctx.beginPath();
          ctx.moveTo(cx - ux * spl, cy - uy * spl);
          ctx.lineTo(cx + ux * spl, cy + uy * spl);
          ctx.stroke();
        }
        ctx.restore();
        // Сучки (тёмные точки) — только на lvl 0.
        if (_woodLvl === 0) {
          ctx.fillStyle = 'rgba(25, 15, 8, 0.40)';
          for (let i = 0; i < 2; i++) {
            const t = 0.25 + i * 0.5 + (_rnd(i + 200) - 0.5) * 0.15;
            const offP = (_rnd(i + 300) - 0.5) * this.thickness * 0.6;
            const cx = this.p1.x + dx * t + px * offP;
            const cy = this.p1.y + dy * t + py * offP;
            ctx.beginPath();
            ctx.arc(cx, cy, 0.7 + _rnd(i + 400) * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      // Блик (полировка) — только у обработанных, ярче с уровнем.
      if (_woodLvl >= 1) {
        ctx.strokeStyle = `rgba(255, 240, 200, ${0.12 + 0.06 * _woodLvl})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(this.p1.x + px * (this.thickness * 0.28), this.p1.y + py * (this.thickness * 0.28));
        ctx.lineTo(this.p2.x + px * (this.thickness * 0.28), this.p2.y + py * (this.thickness * 0.28));
        ctx.stroke();
      }
    }

    if (this.hasNail && this.location === 'installed') {
      for (const p of [this.p1, this.p2]) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.0, 0, Math.PI*2);
        ctx.fillStyle = '#b8b8c0'; ctx.fill();
      }
    }

    // ── Эффективный уровень армирования (урон сбивает покрытие) ────────
    // reinforcedBeams даёт +2 hp за уровень; каждый сбитый уровень = -2 hp.
    let effLvl = 0;
    if (this.location === 'installed' && this.reinforced > 0) {
      const damage = Math.max(0, this.maxHp - this.hp);
      effLvl = Math.max(0, this.reinforced - Math.ceil(damage / 2));
    }

    // ── Тонкая сетка армирования: косые штрихи ±30°, плотность ∝ effLvl.
    //    Чем выше уровень — тем жирнее линии и мельче (плотнее) ячейка.
    if (this.location === 'installed' && effLvl > 0) {
      // Геометрия из кэша syncEndpoints. 2N strokes → 1 stroke: все
      // крестики в одном path. При effLvl=7 было 14 beginPath/stroke — стало 1.
      const dx = this._dx, dy = this._dy;
      const ux = this._ux, uy = this._uy;
      const nxL = this._px, nyL = this._py;
      const th = this.thickness;
      const N = 2 + effLvl;              // 3..7 крестиков на балке
      const span = th * 0.78;            // половина длины штриха — внутри балки
      const ang = Math.PI / 6;           // 30°
      const cA = Math.cos(ang), sA = Math.sin(ang);
      const d1x = cA * ux + sA * nxL;
      const d1y = cA * uy + sA * nyL;
      const d2x = cA * ux - sA * nxL;
      const d2y = cA * uy - sA * nyL;
      const lw = 0.45 + 0.22 * effLvl;   // линии жирнее с уровнем
      ctx.save();
      ctx.strokeStyle = `rgba(150,155,172,${0.55 + 0.05 * effLvl})`;
      ctx.lineWidth = lw;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const t = (i + 0.5) / N;
        const cx = this.p1.x + dx * t;
        const cy = this.p1.y + dy * t;
        ctx.moveTo(cx - d1x * span, cy - d1y * span);
        ctx.lineTo(cx + d1x * span, cy + d1y * span);
        ctx.moveTo(cx - d2x * span, cy - d2y * span);
        ctx.lineTo(cx + d2x * span, cy + d2y * span);
      }
      ctx.stroke();
      // Свечение армирования: тот же path, толще + alpha. Один stroke
      // поверх крестиков. В chunk-рендере запекается один раз — в live-
      // кадре бесплатно. Визуально «сталь ловит свет» на ноутбуке/ультре,
      // на low/medium чанк тоже с этим бликом — не мешает.
      ctx.strokeStyle = `rgba(180, 200, 255, ${0.10 + 0.04 * effLvl})`;
      ctx.lineWidth = lw * 2.2;
      ctx.stroke();
      ctx.restore();
    }

    // ── Трещины у повреждённых балок.
    //    Обычные (reinforced = 0): растут с потерей hp.
    //    Армированные: трещины только если покрытие сбито ПОЛНОСТЬЮ
    //    и по обнажённой балке уже прилетел удар (hp < baseMaxHp).
    const _baseMaxHp = 1 + (economy.upgrades.stickHp || 0)
                         + (economy.upgrades.sturdyBuild || 0);
    // _suppressCracks — из chunked-рендера (см. js/16-render.js).
    // Трещины рисуются отдельным overlay'ем поверх drawImage чанка,
    // чтобы не пересоздавать чанк на каждый удар босса.
    const _needsCracks = !Stick._suppressCracks && this.location === 'installed' && (
      (this.reinforced === 0 && this.hp < this.maxHp) ||
      (this.reinforced > 0 && effLvl === 0 && this.hp < _baseMaxHp)
    );
    if (_needsCracks) {
      const dmg = 1 - this.hp / Math.max(1, this.maxHp);
      const n = Math.min(4, Math.ceil(dmg * 4) + 1);
      // Геометрия из кэша syncEndpoints (perpX/perpY = _px/_py).
      const perpX = this._px, perpY = this._py;
      const len = Math.min(this.thickness * 0.9, 4.2);   // ограничили длину
      const dx = this._dx, dy = this._dy;
      const ux = this._ux;
      const uy = this._uy;
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 8, 3, 0.78)';
      ctx.lineWidth = 0.55;
      ctx.lineCap = 'butt';
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const cx = this.p1.x + dx * t;
        const cy = this.p1.y + dy * t;
        const sgn = (i % 2) ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(cx - perpX * len * 0.55 + ux * 0.5 * sgn,
                   cy - perpY * len * 0.55 + uy * 0.5 * sgn);
        ctx.lineTo(cx + perpX * len * 0.20 + ux * 1.2 * sgn,
                   cy + perpY * len * 0.20 + uy * 1.2 * sgn);
        ctx.lineTo(cx + perpX * len * 0.55 - ux * 0.4 * sgn,
                   cy + perpY * len * 0.55 - uy * 0.4 * sgn);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

const sticks = [];
const installed = new Map();
const reserved = new Set();
// ── collide с пространственной сеткой O(n·k) (оптимизация) ─────────────────
function collide() {
  const n = sticks.length;
  if (n < 2) return;
  // Массивы active/supports переиспользуются между кадрами через
  // свойства функции — без 2 аллокаций на кадр.
  const active = collide._active || (collide._active = []);
  active.length = 0;
  for (let i = 0; i < n; i++) {
    const s = sticks[i];
    if (s.mode !== 'dynamic' || s.asleep || s.carriedBy) continue;
    active.push(i);
  }
  if (active.length === 0) return;
  const supports = collide._supports || (collide._supports = []);
  supports.length = 0;
  for (let i = 0; i < n; i++) {
    const s = sticks[i];
    if (s.carriedBy) continue;
    if (s.mode !== 'dynamic' || !s.asleep) continue;
    if (Math.abs(Math.sin(s.ca)) > 0.5) continue;
    supports.push(i);
  }
  if (supports.length === 0) return;
  const CELL = STICK_LEN * 2;
  // Переиспользуем Map между кадрами. Раньше new Map() на каждый вызов
  // collide (60/сек) — 60 аллокаций + построение сетки с нуля. Теперь
  // .clear() на месте; старые bucket-массивы не затираются, но их длина
  // сбрасывается перед использованием (см. ниже — arr.length = 0 в цикле).
  const grid = collide._grid || (collide._grid = new Map());
  grid.clear();
  const _supLen = supports.length;
  for (let _si = 0; _si < _supLen; _si++) {
    const j = supports[_si];
    const s = sticks[j];
    const x0 = Math.min(s.p1.x, s.p2.x), x1 = Math.max(s.p1.x, s.p2.x);
    const c0 = Math.floor(x0 / CELL), c1 = Math.floor(x1 / CELL);
    for (let c = c0; c <= c1; c++) {
      let arr = grid.get(c); if (!arr) grid.set(c, arr = []);
      arr.push(j);
    }
  }
  const _actLen = active.length;
  for (let _ai = 0; _ai < _actLen; _ai++) {
    const i = active[_ai];
    const s = sticks[i];
    const x0 = Math.min(s.p1.x, s.p2.x), x1 = Math.max(s.p1.x, s.p2.x);
    const c0 = Math.floor(x0 / CELL), c1 = Math.floor(x1 / CELL);
    let contact = false;
    outer:
    for (let c = c0; c <= c1; c++) {
      const arr = grid.get(c); if (!arr) continue;
      const _arrLen = arr.length;
      for (let _gi = 0; _gi < _arrLen; _gi++) {
        const j = arr[_gi];
        const other = sticks[j];
        const c1p = closestOnSeg(s.p1.x, s.p1.y, other.p1.x, other.p1.y, other.p2.x, other.p2.y);
        const d1x = c1p.x - s.p1.x, d1y = c1p.y - s.p1.y;
        if (d1x*d1x + d1y*d1y < MIN_DIST*MIN_DIST && c1p.y > other.cy - MIN_DIST) {
          contact = true; break outer;
        }
        const c2p = closestOnSeg(s.p2.x, s.p2.y, other.p1.x, other.p1.y, other.p2.x, other.p2.y);
        const d2x = c2p.x - s.p2.x, d2y = c2p.y - s.p2.y;
        if (d2x*d2x + d2y*d2y < MIN_DIST*MIN_DIST && c2p.y > other.cy - MIN_DIST) {
          contact = true; break outer;
        }
      }
    }
    if (contact) {
      s.cy += MIN_DIST;
      s.p1.y += MIN_DIST; s.p2.y += MIN_DIST;
      if (s.p1.y > GROUND_Y) s.p1.y = GROUND_Y;
      if (s.p2.y > GROUND_Y) s.p2.y = GROUND_Y;
      s.cy = (s.p1.y + s.p2.y) / 2;
      s.ca = Math.atan2(s.p2.y - s.p1.y, s.p2.x - s.p1.x);
      s.syncEndpoints();
      s.vx = 0; s.vy = 0; s.va = 0;
      s.asleep = true; s.location = 'ground';
      s.p1.px = s.p1.x; s.p1.py = s.p1.y;
      s.p2.px = s.p2.x; s.p2.py = s.p2.y;
      s.groundFrames = 0;
    }
  }
}



function findDiagonalBetween(fromLevel, fromCol, toCol) {
  for (let i = 0; i < plan.length; i++) {
    const s = plan[i];
    if (s.type !== 'd') continue;
    if (s.standLevel !== fromLevel || s.standCol !== fromCol) continue;
    if (s.toCol !== toCol) continue;
    return i;
  }
  return -1;
}

function verticalSupported(f, c) {
  if (f === 0) return true;
  const belowIdx = findVerticalSlot(f-1, c);
  if (belowIdx >= 0 && installed.has(belowIdx)) return true;
  const structLvl = getStructIntegrity();
  if (structLvl === 0) return false;
  const candidates = [];
  if (c-1 >= 0) candidates.push(c-1);
  if (c+1 < BUILD_CONFIG.baseCols) candidates.push(c+1);
  for (const c2 of candidates) {
    const dIdx = findDiagonalBetween(f-1, c2, c);
    if (dIdx < 0 || !installed.has(dIdx)) continue;
    const startIdx = findVerticalSlot(f-1, c2);
    if (startIdx >= 0 && installed.has(startIdx)) return true;
    if (structLvl >= 2) {
      const belowStart = findVerticalSlot(f-2, c2);
      if (belowStart >= 0 && installed.has(belowStart)) return true;
    }
  }
  return false;
}

function isSlotSupported(slot) {
  if (slot.type === 'v') return verticalSupported(slot.standLevel, slot.standCol);
  const req = slot.req || [];
  for (const r of req) if (installed.has(r)) return true;
  const alt = slot.alt || [];
  for (const a of alt) if (a != null && installed.has(a)) return true;
  return false;
}

// Слоты, до которых строители не смогли добраться (дыра на всех
// колоннах-обходах, цикл переходов). nextSlot пропускает их, чтобы
// ВСЕ строители не ломились в один и тот же тупик по очереди. TTL
// 300 кадров ≈ 5 с — либо за это время топология изменится и
// invalidateStickChunk очистит map, либо TTL истечёт и попытка
// повторится. Map — на модуль, живёт между кадрами.
const _unreachableSlots = new Map();
function _markSlotUnreachable(idx) {
  // TTL 120 кадров ≈ 2 с (было 300 ≈ 5 с). За 5 с строитель успевал
  // обойти все слоты, пометить их и «бегать по земле» ещё 3-4 с в
  // ожидании истечения. 2 с — топология меняется (инженер чинит,
  // обвал, установка соседом → invalidateStickChunk очищает map
  // целиком), а если не меняется — повторная попытка не жжёт много.
  if (idx >= 0) _unreachableSlots.set(idx, NOW + 120);
}
function _clearUnreachableSlots() {
  if (_unreachableSlots.size > 0) _unreachableSlots.clear();
}

function nextSlot() {
  for (let i = 0; i < plan.length; i++) {
    if (installed.has(i) || reserved.has(i)) continue;
    if (!isSlotSupported(plan[i])) continue;
    // Недавно помечен недостижимым — пропускаем.
    const exp = _unreachableSlots.get(i);
    if (exp !== undefined) {
      if (exp > NOW) continue;
      _unreachableSlots.delete(i);
    }
    return i;
  }
  return -1;
}

function markBroken(s) { s.broken = true; s.kind = 'broken'; s.hasNail = false; }

function collapseAbove(brokenIdx) {
  let changed = true;
  let iter = 0;
  while (changed && iter < 100) {
    changed = false; iter++;
    for (const [idx] of [...installed.entries()]) {
      if (idx === brokenIdx) continue;
      if (isSlotSupported(plan[idx])) continue;
      const s = installed.get(idx);
      installed.delete(idx);
      markBroken(s);
      if (typeof invalidateStickChunk === 'function') invalidateStickChunk(s);
      // Каскад — тяжёлое событие для FPS (20-100 балок за кадр).
      // Dissolve 50% на ВСЕХ уровнях графики: на high/ultra все каскадные
      // балки долетали до земли — 20-50 одновременных обломков, читалось
      // как визуальный мусор и «снегопад». Теперь 50% испаряются в
      // партиклах (эффект разрушения), оставшиеся 50% падают физически
      // (из них ~10% по _willLand ложатся — handyman уберёт).
      // Порог 250px над землёй сохранён: близко к земле dissolve не
      // читается как «балка исчезла на полпути», там падение обязательно.
      // Dissolve на high/ultra идёт с тем же _spawnParticles — дёшево.
      const _dissolveNow = s.sy < GROUND_Y - 250 && Math.random() < 0.5;
      if (_dissolveNow) {
        // location='dissolved' — loop-цикл по sticks удалит при update
        // (та же ветка, что уже обрабатывает dissolved). Партиклы — в
        // очередь: при масс-обрушении 25 dissolve × 4 particle = 100
        // push в один кадр, спайк. Очередь 5/кадр растягивает на ~5
        // кадров — визуально то же, без пика.
        s.location = 'dissolved';
        s.asleep = true;
        _pendingCascadeParticles.push({ x: s.sx, y: s.sy });
      } else {
        // Из падающих 10% останутся лежать (handyman уберёт), но с
        // учётом лимита 15 — при каскаде новые уже не остаются, чтобы
        // рабочие не тонули в уборке.
        let _willLand = Math.random() < 0.10;
        if (_willLand && _countLyingBrokenSticks() >= 15) _willLand = false;
        s.location = 'falling';
        s.makeDynamic();
        s.asleep = false;
        s._willLand = _willLand;
        const bias = (s.sx - BUILD.centerX) * 0.010;
        s.vx = bias + (Math.random() - 0.5) * 3.0;
        s.vy = 0.2 + Math.random() * 0.5;
        s.va = (Math.random() - 0.5) * 0.12;
      }
      changed = true;
    }
  }
  const orig = installed.get(brokenIdx);
  if (orig) {
    if (orig.mode !== 'dynamic' || orig.asleep) {
      orig.mode = 'dynamic';
      orig.asleep = false;
      orig.sleepTimer = 0;
    }
  }
}

function damageStick(s, impactVx, impactVy) {
  if (s.location !== 'installed') return false;
  // «Эффективный уровень армирования»: reinforced утолщает балку
  // (+2 HP за уровень), effLvl показывает, сколько уровней ещё целы.
  // Формула совпадает со Stick.draw (effLvl = reinforced - ceil(dmg/2)).
  const _effBefore = s.reinforced > 0
    ? Math.max(0, s.reinforced - Math.ceil((s.maxHp - s.hp) / 2)) : 0;

  if (s.hp > 1) {
    s.hp--; s.damageFlash = NOW; s._damagedColor = null;
    // Чанк НЕ инвалидируется: балка в чанке лежит «чистой»
    // (Stick._suppressCracks в _renderStickChunk), трещины рисует
    // drawInstalledCracksOverlay поверх drawImage. Удар = 0 работы с
    // чанком вместо перерисовки 8-12 балок (~800 ops).
    const _effAfter = s.reinforced > 0
      ? Math.max(0, s.reinforced - Math.ceil((s.maxHp - s.hp) / 2)) : 0;
    if (_effAfter < _effBefore) {
      // Сбит уровень армора: 0 или 1 скрап (50%). Раньше 2-4 — десятки
      // объектов при частых ударах босса, роняло FPS. Handyman не
      // таскает (_beamDebris), растворяется через 1с.
      if (Math.random() < 0.5) {
        scraps.push(new Scrap(
          s.sx + (Math.random() - 0.5) * 25,
          s.sy + (Math.random() - 0.5) * 12,
          { beamDebris: true }
        ));
      }
    }
    return false;
  }

  // Полное разрушение — балка сбита.
  installed.delete(s.planIdx);
  markBroken(s);
  if (typeof invalidateStickChunk === 'function') invalidateStickChunk(s);

  // Полное разрушение: скрап не спавнится (все уровни армора уже
  // отлетели при hp-ударах). 10% шанс лечь на землю (handyman уберёт),
  // но не больше 15 одновременно — иначе рабочие тонут в уборке.
  let _willLand = Math.random() < 0.10;
  if (_willLand && _countLyingBrokenSticks() >= 15) _willLand = false;

  s.location = 'falling'; s.makeDynamic();
  s.asleep = false;
  s._willLand = _willLand;
  const bias = (s.sx - BUILD.centerX) * 0.012;
  s.vx = bias + (Math.random() - 0.5) * 3.5 + (impactVx || 0) * 0.2;
  s.vy = 0.3 + Math.random() * 0.6 + (impactVy || 0) * 0.2;
  s.va = (Math.random() - 0.5) * 0.15;
  collapseAbove(s.planIdx);
  return true;
}



// Sweep из loop раз в 15 кадров: гарантированно удаляет sticks с
// location='dissolved' (флаг от Stick.update). Broken + ground — лежащие
// обломки для уборки handyman'ами (см. _willLand), их НЕ трогаем.
// На 200 sticks — 0.05 мс.
function _sweepDissolvedSticks() {
  for (let i = sticks.length - 1; i >= 0; i--) {
    if (sticks[i].location === 'dissolved') sticks.splice(i, 1);
  }
}

// Счётчик broken-обломков, которые сейчас лежат на земле (или несут
// на себе handyman'ы). Используется в damageStick / collapseAbove,
// чтобы ограничить число одновременно лежащих обломков (<=15) —
// рабочие не должны тонуть в уборке. Проход по sticks ~200, вызывается
// только при разрушении балки (не каждый кадр).
function _countLyingBrokenSticks() {
  let n = 0;
  for (let i = 0; i < sticks.length; i++) {
    const s = sticks[i];
    if (s.broken && (s.location === 'ground' || s.location === 'carried')) n++;
  }
  return n;
}

// ── Очередь частиц каскада ──────────────────────────────────────────────
// При масс-каскаде (обрушение колонны, удар босса) до 25 балок помечаются
// dissolve в одном кадре. spawnParticles × 25 × 4 = 100 push в один кадр —
// заметный спайк (GC + updateParticles в следующем кадре). Очередь
// сглаживает: 5 эффектов/кадр, визуально то же (растянуто на ~5 кадров).
// var (не const) — hoisted, доступна из collapseAbove до объявления строки.
// На момент первого вызова collapseAbove (из damageStick) все top-level
// statements этого файла уже выполнены — инициализация прошла.
var _pendingCascadeParticles = [];
function _processCascadeParticles() {
  const n = _pendingCascadeParticles.length < 5 ? _pendingCascadeParticles.length : 5;
  if (n === 0) return;
  for (let i = 0; i < n; i++) {
    const p = _pendingCascadeParticles[i];
    spawnParticles(p.x, p.y, 4, {
      color: '#a87850', speed: 2, life: 22, gravity: 0.2, size: 1.6,
    });
  }
  _pendingCascadeParticles.splice(0, n);
}