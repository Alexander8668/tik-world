// ===== 05-trees.js — деревья =====

class Tree {
  constructor(x, type, growth = 0.2) {
    this.x = x; this.type = type;
    this.state = growth >= 1 ? 'mature' : 'growing';
    this.growth = growth;
    this.maxHeight = TREE_TYPES[type].h;
    this.regrowTimer = 0; this.targetedBy = null;
    this.chopProgress = 0; this.fallAngle = 0;
    this.falling = false; this.fallTarget = 0;
  }
  update() {
    // growMul зависит только от economy.upgrades — между вызовами в одном
    // кадре не меняется. Раньше на каждом дереве каждый кадр читались
    // economy.upgrades дважды + умножения. Кэшируем по NOW (обновляется
    // в loop() раз в кадр): при 20+ деревьях экономит ~40 чтений economy
    // и ~40 умножений на кадр.
    let growMul;
    if (Tree._growMulFrame === NOW) {
      growMul = Tree._growMulValue;
    } else {
      growMul = (1 + 1.4 * (economy.upgrades.fertilizer || 0))
              * (1 + 0.25 * (economy.upgrades.treeCare || 0))
              * (1 + 0.5  * (economy.upgrades.richSoil  || 0));
      Tree._growMulFrame = NOW;
      Tree._growMulValue = growMul;
    }
    if (this.state === 'growing') {
      this.growth = Math.min(1, this.growth + 0.00014 * growMul);
      if (this.growth >= 1) this.state = 'mature';
    } else if (this.state === 'chopped') {
      this.regrowTimer--;
      if (this.regrowTimer <= 0) {
        this.state = 'growing'; this.growth = 0.15;
        this.chopProgress = 0; this.fallAngle = 0; this.falling = false;
      }
    } else if (this.state === 'mature' && this.falling) {
      const speed = 0.06;
      this.fallAngle += Math.sign(this.fallTarget) * speed;
      if (Math.abs(this.fallAngle) >= Math.abs(this.fallTarget)) {
        this.fallAngle = this.fallTarget;
        this.state = 'chopped';
        // Кулдаун 30–60 с. «Уход за ростками» режет до −20% (5%/ур × max 4),
        // «Быстрое восстановление» — ещё до −60% (15%/ур × max 4) поверх.
        const ghMul = (1 - 0.05 * (economy.upgrades.greenhouse || 0))
                    * (1 - 0.15 * (economy.upgrades.fastRegrow || 0));
        this.regrowTimer = Math.floor((1800 + Math.random() * 1800) * ghMul);
        this._regrowMax = this.regrowTimer;
        this.targetedBy = null;
        const planks = TREE_TYPES[this.type].planks;
        const logX = this.x + (this.fallTarget > 0 ? 30 : -30) + Math.random() * 10;
        sticks.push(new Stick(logX, GROUND_Y - 8, (Math.random()-0.5)*0.15, {
          length: LOG_LEN, color: LOG_COLORS[this.type], thickness: 6, kind: 'log', planks, woodType: this.type
        }));
      }
    }
  }
  startFall() {
    if (this.falling || this.state !== 'mature') return;
    this.falling = true;
    this.fallTarget = (Math.random() < 0.5 ? -1 : 1) * (Math.PI / 2) * (0.85 + Math.random() * 0.1);
  }
  draw() {
    // Скип по X только: крона уходит максимум на maxHeight от ствола
    // (падающее — по дуге, но верхушка не дальше maxHeight+8). С запасом
    // +10 покрывает всё. Y-скип не делаем: при взгляде на верх башни
    // земля уходит за нижний край VB, и деревья на земле формально «вне
    // VB» — но их немного, овердро не заметен; проверка Y (у растущих и
    // падающих разная высота) не стоит выгоды.
    const _vb = VB;
    const _treeR = this.maxHeight + 10;
    if (this.x + _treeR < _vb.x0 || this.x - _treeR > _vb.x1) return;
    const t = TREE_TYPES[this.type];
    const pal = TREE_PALETTE[this.type];
    if (this.state === 'chopped') {
      ctx.fillStyle = LOG_COLORS[this.type];
      ctx.fillRect(this.x - 3, GROUND_Y - 5, 6, 5);
      return;
    }
    // LOD: на medium/low деревья всегда simple (даже вблизи — на 5"
    // экране крона из 15 arc неотличима от одного arc). На high full
    // включается только при сильном приближении. На ultra full почти
    // всегда (с scale > 0.5 — на ноутбуке при автофите 0.7–1.0 деревья
    // выглядят «настоящими»).
    const _gfxLvl = settings._gfxLevel || 'high';
    const _treeFullLod = (_gfxLvl === 'ultra') ? 0.5
                       : (_gfxLvl === 'high')  ? 1.5
                       : 999;   // medium/low — никогда
    if (camera.scale < _treeFullLod) {
      this._drawSimple(t, pal);
      return;
    }
    const g = this.growth;
    const h = this.maxHeight * g;
    const tw = t.trunkW * (0.4 + g * 0.6);
    const cy = GROUND_Y - h;
    ctx.save();
    ctx.translate(this.x, GROUND_Y);
    if (this.falling) ctx.rotate(this.fallAngle);
    ctx.translate(-this.x, -GROUND_Y);
    ctx.fillStyle = t.trunk;
    ctx.fillRect(this.x - tw/2, GROUND_Y - h, tw, h);
    if (g > 0.5 && tw > 2) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.x - tw/2, GROUND_Y - h, tw, h);
      ctx.clip();
      const seedOff = (this.x * 0.37) | 0;
      ctx.strokeStyle = 'rgba(30,15,5,0.28)';
      ctx.lineWidth = 0.6;
      for (let i = 0; i < Math.max(2, Math.floor(tw / 1.8)); i++) {
        const base = this.x - tw/2 + 0.8 + (i / Math.max(2, Math.floor(tw / 1.8))) * (tw - 1.6);
        const wob = Math.sin(seedOff + i * 1.7) * 0.6;
        ctx.beginPath();
        ctx.moveTo(base, GROUND_Y - h + 1);
        ctx.quadraticCurveTo(base + wob, GROUND_Y - h * 0.5, base - wob * 0.5, GROUND_Y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,235,200,0.10)';
      ctx.lineWidth = Math.max(0.6, tw * 0.12);
      ctx.beginPath();
      ctx.moveTo(this.x - tw/2 + tw * 0.22, GROUND_Y - h);
      ctx.lineTo(this.x - tw/2 + tw * 0.22, GROUND_Y);
      ctx.stroke();
      ctx.restore();
    }
    if (this.chopProgress > 0 && this.state === 'mature') {
      const notchDepth = this.chopProgress * tw * 0.85;
      ctx.fillStyle = '#3a2410';
      ctx.beginPath();
      ctx.moveTo(this.x - tw/2, GROUND_Y - 8);
      ctx.lineTo(this.x - tw/2 + notchDepth, GROUND_Y - 8);
      ctx.lineTo(this.x - tw/2, GROUND_Y - 20 - notchDepth*0.5);
      ctx.closePath(); ctx.fill();
    }
    const sway = Math.sin(NOW/1400 + this.x * 0.05) * 1.2 * g;
    ctx.fillStyle = pal.foliageDark;
    if (this.type === 'pine') {
      const sw = sway * 0.3;
      ctx.beginPath();
      ctx.moveTo(this.x + sw, cy - 14*g);
      ctx.lineTo(this.x - 15*g - 5 + sw, cy + 10);
      ctx.quadraticCurveTo(this.x + sw, cy + 13, this.x + 15*g + 5 + sw, cy + 10);
      ctx.closePath(); ctx.fill();
    } else if (this.type === 'oak') {
      ctx.beginPath(); ctx.arc(this.x + sway, cy - 6, 16*g + 7, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(this.x - 12*g + sway, cy + 3, 12*g + 5, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(this.x + 12*g + sway, cy + 3, 12*g + 5, 0, Math.PI*2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(this.x + sway, cy - 4, 13*g + 5, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(this.x - 5 + sway, cy + 3, 8*g + 4, 0, Math.PI*2); ctx.fill();
    }
    ctx.fillStyle = this.state === 'mature' ? pal.foliage : pal.foliageGrowing;
    if (this.type === 'pine') {
      const sw = sway * 0.7;
      // Нижний ярус — самый широкий
      ctx.beginPath();
      ctx.moveTo(this.x + sw * 0.3, cy - 16*g);
      ctx.lineTo(this.x - 13*g - 4 + sw, cy + 8);
      ctx.quadraticCurveTo(this.x + sw, cy + 11, this.x + 13*g + 4 + sw, cy + 8);
      ctx.closePath(); ctx.fill();
      // Средний ярус
      ctx.beginPath();
      ctx.moveTo(this.x + sw * 0.6, cy - 21*g);
      ctx.lineTo(this.x - 10*g - 3 + sw, cy - 3*g);
      ctx.quadraticCurveTo(this.x + sw, cy, this.x + 10*g + 3 + sw, cy - 3*g);
      ctx.closePath(); ctx.fill();
      // Верхний ярус — узкий, остроконечный
      ctx.beginPath();
      ctx.moveTo(this.x + sw, cy - 27*g);
      ctx.lineTo(this.x - 7*g - 2 + sw, cy - 14*g);
      ctx.quadraticCurveTo(this.x + sw, cy - 11*g, this.x + 7*g + 2 + sw, cy - 14*g);
      ctx.closePath(); ctx.fill();
    } else if (this.type === 'oak') {
      ctx.beginPath(); ctx.arc(this.x + sway * 0.7, cy - 8, 16*g + 7, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(this.x - 12*g + sway * 0.7, cy + 2, 12*g + 5, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(this.x + 12*g + sway * 0.7, cy + 2, 12*g + 5, 0, Math.PI*2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(this.x + sway * 0.7, cy - 6, 13*g + 5, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(this.x - 5 + sway * 0.7, cy + 2, 8*g + 4, 0, Math.PI*2); ctx.fill();
    }
    if (this.type !== 'pine') {
      ctx.fillStyle = pal.foliageLight;
      const bg = cy - 12;
      ctx.beginPath();
      ctx.arc(this.x - 4 + sway * 0.7, bg, 6*g + 3, 0, Math.PI*2);
      ctx.fill();
    } else {
      ctx.fillStyle = pal.foliageLight;
      const sw = sway * 0.7;
      ctx.beginPath();
      ctx.moveTo(this.x + sw, cy - 26*g);
      ctx.lineTo(this.x - 3*g - 1 + sw, cy - 18*g);
      ctx.quadraticCurveTo(this.x + sw - 0.5, cy - 15*g, this.x + 1 + sw, cy - 15*g);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Упрощённое дерево для среднего/дальнего отдаления. Ствол fillRect +
  // крона одним arc (oak/birch) или треугольником (pine). 3 draw-call
  // вместо 30–40. Качание (sin от this.x) убрано — на отдалении не видно.
  // falling-наклон применяется через transform, как в full-версии, чтобы
  // падающие деревья оставались узнаваемыми.
  _drawSimple(t, pal) {
    const g = this.growth;
    const h = this.maxHeight * g;
    const tw = t.trunkW * (0.4 + g * 0.6);
    const cy = GROUND_Y - h;
    ctx.save();
    ctx.translate(this.x, GROUND_Y);
    if (this.falling) ctx.rotate(this.fallAngle);
    ctx.translate(-this.x, -GROUND_Y);
    ctx.fillStyle = t.trunk;
    ctx.fillRect(this.x - tw/2, GROUND_Y - h, tw, h);
    // Зарубка — тот же приём, что в full-версии. На medium/low full
    // не рисуется (getStickDetail/scale), поэтому сруб не был виден.
    // Тёмный треугольник с левого края ствола у земли.
    if (this.chopProgress > 0 && this.state === 'mature') {
      const notchDepth = this.chopProgress * tw * 0.85;
      ctx.fillStyle = '#3a2410';
      ctx.beginPath();
      ctx.moveTo(this.x - tw/2, GROUND_Y - 8);
      ctx.lineTo(this.x - tw/2 + notchDepth, GROUND_Y - 8);
      ctx.lineTo(this.x - tw/2, GROUND_Y - 20 - notchDepth*0.5);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = this.state === 'mature' ? pal.foliage : pal.foliageGrowing;
    if (this.type === 'pine') {
      ctx.beginPath();
      ctx.moveTo(this.x, cy - 20 * g);
      ctx.lineTo(this.x - 14 * g - 5, cy + 8);
      ctx.quadraticCurveTo(this.x, cy + 11, this.x + 14 * g + 5, cy + 8);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(this.x, cy - 3, 15 * g + 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ── Предрассчитанная палитра деревьев (оптимизация) ─────────────────────────
const TREE_PALETTE = {};
for (const [type, t] of Object.entries(TREE_TYPES)) {
  TREE_PALETTE[type] = {
    trunk: t.trunk,
    foliage: t.foliage,
    foliageDark: shadeColor(t.foliage, -30),
    foliageLight: shadeColor(t.foliage, +35),
    foliageGrowing: lighten(t.foliage),
  };
}

const trees = [];
function spawnTrees(initial = false) {
  const buildLeft = BUILD.centerX - 240;
  const buildRight = BUILD.centerX + 140;
  const treeMaxX = Math.max(WORLD.w - 100, PIT.x + PIT.w + 300);
  const types = ['pine', 'oak', 'birch'];
  const wantCount = initial ? 20 : 3;
  let placed = 0, tries = 0;
  while (placed < wantCount && tries < 300) {
    tries++;
    const x = 320 + Math.random() * (treeMaxX - 320);
    if (x > buildLeft && x < buildRight) continue;
    if (x > PIT.x - 20 && x < PIT.x + PIT.w + 20) continue;
    if (x < MINE.x + MINE.w + 60) continue;
    if (Math.abs(x - throne.x) < 100) continue;
    if (Math.abs(x - STAGING.x) < 60) continue;
    if (Math.abs(x - PALLET.x) < 60) continue;
    if (trees.some(t => Math.abs(t.x - x) < 30)) continue;
    const type = types[Math.floor(Math.random() * 3)];
    const growth = initial ? (placed < 8 ? 1 : 0.3 + Math.random() * 0.5) : 0.2;
    trees.push(new Tree(x, type, growth));
    placed++;
  }
  return placed;
}

function expandForest() {
  const added = spawnTrees(false);
  if (added > 0) log(`Посажено ${added} новых деревьев`);
}


