// Кэши DOM-элементов дерева навыков для updateTreeUI. Заполняются в
// buildTreeDOM один раз при построении; updateTreeUI использует их вместо
// querySelector в цикле по ~86 узлам + ~120 SVG-рёбрам. Это главный
// источник просадки FPS при открытом дереве — раньше каждый вызов
// updateTreeUI (раз в 20 кадров из loop) давал 1000+ DOM-операций:
// querySelector×4 на узел (86 × 4 = 344 обхода DOM), setAttribute на
// каждое ребро, classList.toggle×5 и textContent×3 на узел. Теперь:
//   - O(1) доступ к .tn-level/.tn-sub/.tn-cost (закэшированы на el)
//   - скип присваивания, если значение не изменилось
//   - общий early-out по состоянию (экономика + сумма уровней)
let _treeNodeEls = null;
let _treeEdgeEls = null;

// Snapshot дефолтных цен/престижа ДО применения override. Нужен чтобы
// _saveSkillCostOverride сохранял только реально изменённые узлы,
// а не полный дамп всех ~86 узлов.
const _SKILL_COST_DEFAULTS = (() => {
  const out = {};
  for (const n of SKILL_TREE.nodes) {
    out[n.id] = {
      reqPrestige: n.reqPrestige || 0,
      costTable: Array.isArray(n.costTable)
        ? n.costTable.map(e => ({ cur: e.cur, cost: e.cost }))
        : null,
    };
  }
  return out;
})();

// Применяет override цен/престижа из localStorage. Мутирует SKILL_TREE.nodes —
// nodeCostAt/nodeCurrencyAt/isNodeVisible дальше читают актуальные значения.
function _applySkillCostOverride() {
  let raw;
  try { raw = localStorage.getItem(SKILL_COST_KEY); } catch (_) { return; }
  if (!raw) return;
  let data;
  try { data = JSON.parse(raw); } catch (_) { return; }
  if (!data || typeof data !== 'object') return;
  for (const id in data) {
    const node = SKILL_TREE.nodes.find(n => n.id === id);
    if (!node) continue;
    const o = data[id];
    if (!o || typeof o !== 'object') continue;
    if (typeof o.reqPrestige === 'number' && isFinite(o.reqPrestige)) {
      node.reqPrestige = Math.max(0, Math.floor(o.reqPrestige));
    }
    if (Array.isArray(o.costTable)) {
      const clean = [];
      for (const e of o.costTable) {
        if (!e || typeof e !== 'object') continue;
        const cur = (e.cur === 'cherry' || e.cur === 'gold' || e.cur === 'shards')
                    ? e.cur : 'shards';
        const cost = Math.max(0, Number(e.cost) || 0);
        clean.push({ cur, cost });
      }
      if (clean.length > 0) node.costTable = clean;
    }
  }
}

// Сохраняет текущее состояние SKILL_TREE.nodes в localStorage, но ТОЛЬКО
// для узлов, отличающихся от дефолта (см. _SKILL_COST_DEFAULTS).
// Вызывается из debug-редактора после каждого изменения.
function _saveSkillCostOverride() {
  const out = {};
  for (const n of SKILL_TREE.nodes) {
    const def = _SKILL_COST_DEFAULTS[n.id];
    if (!def) continue;
    const pre = n.reqPrestige || 0;
    const hasCt = Array.isArray(n.costTable) && n.costTable.length > 0;
    const o = {};
    let changed = false;
    if (pre !== def.reqPrestige) { o.reqPrestige = pre; changed = true; }
    if (hasCt) {
      let same = def.costTable && def.costTable.length === n.costTable.length;
      if (same) {
        for (let i = 0; i < n.costTable.length; i++) {
          if (n.costTable[i].cur !== def.costTable[i].cur
              || n.costTable[i].cost !== def.costTable[i].cost) {
            same = false; break;
          }
        }
      }
      if (!same) {
        o.costTable = n.costTable.map(e => ({ cur: e.cur, cost: e.cost }));
        changed = true;
      }
    }
    if (changed) out[n.id] = o;
  }
  try {
    if (Object.keys(out).length > 0) {
      localStorage.setItem(SKILL_COST_KEY, JSON.stringify(out));
    } else {
      localStorage.removeItem(SKILL_COST_KEY);
    }
  } catch (_) {}
}

// ===== 13-skills.js — древо навыков + UI =====

function gridPos(gx, gy) {
  return { x: gx * TREE_G.stepX + TREE_G.stepX / 2, y: gy * TREE_G.stepY + TREE_G.stepY / 2 };
}


// O(1) lookup: getTreeNode зовётся из isNodePrereqMet/isNodeVisible, те —
// в цикле по всем узлам внутри updateTreeUI. .find() давал O(N²) на каждый
// вызов UI (~90×90 = 8100 итераций вместо 90). Map собирается один раз:
// SKILL_TREE.nodes не мутируется по составу (только поля узлов).
const _SKILL_NODES_BY_ID = new Map();
for (const _n of SKILL_TREE.nodes) _SKILL_NODES_BY_ID.set(_n.id, _n);
function getTreeNode(id) { return _SKILL_NODES_BY_ID.get(id); }


// ── Раскладка древа: 4 ветки — 4 сектора-квадранта вокруг эмблемы ────────
// prod = сверху-слева, atk = сверху-справа, end = снизу-слева, constr = снизу-справа.
// Внутри сектора узлы идут от внутреннего угла (ближе к эмблеме) наружу,
// в порядке возрастания глубины prereq-цепочки. Ветки не перемешиваются.
// ── Главные корни веток: только от них идёт прямая связь с эмблемой ─────
const _PRIMARY_ROOTS = {
  wood: 'chopPower', mine: 'mineSpeed', build: 'buildSpeed',
  combat: 'accuracy', king: 'descentSpeed', econ: 'saleBonus',
};
function _layoutParentsOf(node) {
  if (node.prereq && node.prereq.length > 0) return node.prereq;
  if (_PRIMARY_ROOTS[node.branch] === node.id) return [];
  const pr = _PRIMARY_ROOTS[node.branch];
  return pr ? [pr] : [];
}

let _positionsCache = null;
function _resetPositionsCache() { _positionsCache = null; }

// ── Авторасчёт ветки узла по графу ────────────────────────────────────────
// Ветка узла не фиксирована — она определяется тем, под каким primary
// root (одним из _PRIMARY_ROOTS) он находится. Перенёс узел в редакторе
// под sawPower (wood) — он стал wood; убрал родителя — вернулся к
// исходному. Так «группа» узла всегда отражает реальное положение
// в графе, и цвета по ветке автоматически правильные.
// displayBranch — вычисляется по графу для ЦВЕТА. Не мутирует n.branch:
// раскладка (полярная/override) всегда использует n.branch (исходную
// ветку автора), поэтому узлы стоят в своих секторах одинаково на
// любом устройстве. А цвет ребра/полоски/бейджа берётся из
// displayBranch — к какой ветке узел РЕАЛЬНО относится по графу.
//
// Раньше _recomputeBranchesFromGraph мутировала n.branch. При переносе
// узла (sturdyBuild king → wood) полярная раскладка перекладывала его
// в сектор wood, но prereq оставался towerWidth (build) — ребро через
// пол-карты, «огромная дуга». И «не в своих зонах». Теперь: sturdyBuild
// стоит в секторе king (n.branch), но красится в wood (displayBranch).
// Cross-branch рёбра рисуются тонким пунктиром — не привлекают внимания.
function _computeDisplayBranches(parentsById, childrenById, nodeBranchOverride) {
  const branchOf = new Map();
  for (const n of SKILL_TREE.nodes) {
    const ps = parentsById.get(n.id) || [];
    if (ps.length === 0) {
      let br = null;
      for (const [b, rid] of Object.entries(_PRIMARY_ROOTS)) {
        if (rid === n.id) { br = b; break; }
      }
      if (!br) br = n.branch;
      branchOf.set(n.id, br);
    }
  }
  const queue = [...branchOf.keys()];
  const seen = new Set(queue);
  while (queue.length > 0) {
    const id = queue.shift();
    const br = branchOf.get(id);
    for (const c of childrenById.get(id) || []) {
      if (seen.has(c)) continue;
      seen.add(c);
      branchOf.set(c, br);
      queue.push(c);
    }
  }
  for (const n of SKILL_TREE.nodes) {
    if (!branchOf.has(n.id)) branchOf.set(n.id, n.branch);
  }
  // Ручной override из dropdown «Ветка» приоритет выше BFS: узел с
  // любым графом можно явно отнести к нужной ветке.
  if (nodeBranchOverride && typeof nodeBranchOverride === 'object') {
    for (const id in nodeBranchOverride) {
      if (branchOf.has(id) && nodeBranchOverride[id]) {
        branchOf.set(id, nodeBranchOverride[id]);
      }
    }
  }
  return branchOf;
}

// ── Геометрия для routing рёбер ───────────────────────────────────────────
function _segIntersect(p1, p2, p3, p4) {
  const d1x = p2.x - p1.x, d1y = p2.y - p1.y;
  const d2x = p4.x - p3.x, d2y = p4.y - p3.y;
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < 1e-9) return false;
  const ex = p3.x - p1.x, ey = p3.y - p1.y;
  const t = (ex * d2y - ey * d2x) / den;
  const u = (ex * d1y - ey * d1x) / den;
  // Не считаем касания на концах — рёбра одного узла всегда «встречаются».
  return t > 0.03 && t < 0.97 && u > 0.03 && u < 0.97;
}
function _bezSample(a, c, b, N) {
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, mt = 1 - t;
    pts.push({
      x: mt * mt * a.x + 2 * mt * t * c.x + t * t * b.x,
      y: mt * mt * a.y + 2 * mt * t * c.y + t * t * b.y,
    });
  }
  return pts;
}
function _pathsCross(pa, pb) {
  for (let i = 0; i < pa.length - 1; i++)
    for (let j = 0; j < pb.length - 1; j++)
      if (_segIntersect(pa[i], pa[i + 1], pb[j], pb[j + 1])) return true;
  return false;
}
// Greedy routing: для каждого ребра пробуем 7 вариантов изгиба
// (k * длина, k ∈ [-0.3..0.3]) и берём тот, что даёт меньше пересечений
// с остальными рёбрами. Рёбра, делящие узел-конец, игнорируем.
function _computeEdgeCtrl(positions, parentsById) {
  const edges = [];
  for (const [child, ps] of parentsById) {
    for (const p of ps) edges.push({ from: p, to: child });
  }
  const keyOf = e => e.from + '>' + e.to;
  const ctrl = new Map();
  for (const e of edges) {
    const a = positions.get(e.from), b = positions.get(e.to);
    if (!a || !b) continue;
    ctrl.set(keyOf(e), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  // ±10% (было ±30%): greedy routing давал «дуги на весь экран»,
  // особенно на телефоне при fit_all.
  const CANDIDATES = [-0.10, -0.05, 0.0, 0.05, 0.10];
  const N = 4;
  for (let pass = 0; pass < 2; pass++) {
    for (const e of edges) {
      const a = positions.get(e.from), b = positions.get(e.to);
      if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      let bestK = 0, bestScore = Infinity;
      for (const k of CANDIDATES) {
        const cx = mx + nx * k * len, cy = my + ny * k * len;
        const pa = _bezSample(a, { x: cx, y: cy }, b, N);
        let score = Math.abs(k) * 0.4;  // мягкий штраф за кривизну
        for (const e2 of edges) {
          if (e2 === e) continue;
          if (e2.from === e.from || e2.from === e.to ||
              e2.to   === e.from || e2.to   === e.to) continue;
          const a2 = positions.get(e2.from), b2 = positions.get(e2.to);
          if (!a2 || !b2) continue;
          const c2 = ctrl.get(keyOf(e2));
          if (!c2) continue;
          const pb = _bezSample(a2, c2, b2, N);
          if (_pathsCross(pa, pb)) score += 1;
        }
        if (score < bestScore) { bestScore = score; bestK = k; }
      }
      ctrl.set(keyOf(e), { x: mx + nx * bestK * len, y: my + ny * bestK * len });
    }
  }
  return ctrl;
}

// Эталонная раскладка, вшитая в код. localStorage у каждого устройства
// свой — override из редактора на ноутбуке НЕ виден на телефоне, и там
// строится полярная автораскладка (узлы стоят по-другому). Вшивание
// JSON'а из редактора сюда даёт одинаковую раскладку на всех устройствах.
// Формат совпадает с localStorage: { roots, edges, positions, emblem,
// branchColors, nodeColors, nodeBranchOverride }. Позиции — в игровых
// координатах (не в редакторских ×SCALE).
// Вшито из редактора (ноутбука). localStorage у каждого устройства свой —
// override «Применить к игре» на ноутбуке на телефон не попадал, и там
// строилась полярная автораскладка (узлы «в произвольных местах», как
// описал игрок). Теперь: localStorage (если на устройстве правили
// редактором) → этот JSON (эталон) → полярная (крайний случай).
// Позиции в игровых координатах (не редакторских ×SCALE) — редактор на
// ноутбуке был в режиме 1:1 (SCALE=1), экспорт уже без множителя.
const SKILL_LAYOUT_HARDCODED = {
  roots: {
    wood: 'chopPower', mine: 'mineSpeed', build: 'buildSpeed',
    combat: 'accuracy', king: 'descentSpeed', econ: 'saleBonus',
  },
  edges: {
    accuracy: [], ammoSave: ['fireRate'], architect: ['builderVision'],
    binoculars: ['laserSight'], briefing: ['unlockForeman'],
    buildAcc: ['architect'], buildRush: ['foremanSpeed'], buildSpeed: [],
    builderCargo: ['quickHands'], builderVision: ['buildSpeed'],
    caravan: ['tradeRoute'], carryPower: ['sawPower'],
    chainLightning: ['gunmaker'], chopPower: [],
    critChance: ['unlockSniper'], critDamage: ['critChance'],
    damage: ['gunmaker'], descentSpeed: [],
    draftCalc: ['foremanCrew'], efficiency: ['foremanRange'],
    engineerArea: ['engineerRepair'], engineerCrew: ['engineerArea'],
    engineerMastery: ['unlockEngineer'], engineerRepair: ['engineerSpeed'],
    engineerTurbo: ['engineerRepair2'], engineerRadius: ['engineerArea'],
    engineerRepair2: ['unlockEngineer'], engineerSpeed: ['unlockEngineer'],
    fastRegrow: ['greenhouse'], fertilizer: ['treeCare'],
    fireRate: ['accuracy'], foremanBonus: ['unlockForeman'],
    foremanCrew: ['foremanRange'], foremanElite: ['foremanBonus'],
    foremanRange: ['foremanSpeed'], foremanSpeed: ['unlockForeman'],
    greenhouse: ['treeCare'], gunmaker: ['fireRate'],
    huntBoss: ['damage'], kingLift: ['descentSpeed'],
    kingLiftSpeed: ['kingLift'], kingLiftTurbo: ['kingLiftSpeed'],
    kingRoar: ['descentSpeed'], laserSight: ['unlockAim'],
    masterChop: ['sawPower'], mineSpeed: [], mineYield: ['mineSpeed'],
    nailSave: ['architect'], nailsStock: ['builderVision'],
    oreBuff: ['mineSpeed'], palletExpand: ['nailSave'], pierce: ['fireRate'],
    prodLeafA: ['masterChop'], prodLeafB: ['sawPower'],
    prodLeafC: ['oreBuff'], prodLeafD: ['carryPower'],
    quickHands: ['buildSpeed'], reinforcedBeams: ['towerWidth'],
    richSoil: ['fertilizer'], ricochet: ['gunmaker'],
    roarCooldown: ['roarRadius'], roarDuration: ['roarRadius'],
    roarPower: ['kingRoar'], roarRadius: ['kingRoar'],
    rocketCount: ['rocketLauncher'], rocketDamage: ['rocketLauncher'],
    rocketLauncher: ['damage'], saleBonus: [], sawPower: ['chopPower'],
    shardBonus: ['saleBonus'], slowBullets: ['gunmaker'],
    slowKing: ['descentSpeed'], sniperAim: ['sniperRange'],
    sniperElite: ['sniperPower'], sniperPierce: ['sniperElite'],
    sniperPower: ['unlockSniper'], sniperRange: ['unlockSniper'],
    sniperSpeed: ['unlockSniper'], stickHp: ['engineerRepair'],
    structIntegrity: ['builderVision'], sturdyBuild: ['sawPower'],
    timeSpeed: ['tradeRoute'], towerWidth: ['warehouse'],
    tradeRoute: ['shardBonus'], treeCare: ['prodLeafB'],
    turboMine: ['prodLeafC'], turboSaw: ['prodLeafB'],
    unlockAim: ['accuracy'], unlockEngineer: ['shardBonus'],
    unlockForeman: ['builderVision'], unlockSniper: ['accuracy'],
    warehouse: ['builderVision'], woodSpecies: ['masterChop'],
  },
  positions: {
    accuracy: [977, 984], ammoSave: [815, 1086], architect: [1496, 920],
    binoculars: [1178, 1083], briefing: [1645, 1014], buildAcc: [1493, 825],
    buildRush: [1621, 1225], buildSpeed: [1110, 913], builderCargo: [1286, 1060],
    builderVision: [1361, 920], caravan: [654, 516], carryPower: [843, 628],
    chainLightning: [931, 1096], chopPower: [976, 740], critChance: [1066, 1253],
    critDamage: [1066, 1359], damage: [806, 1282],
    descentSpeed: [837, 931], draftCalc: [1769, 1337], efficiency: [1496, 1407],
    engineerArea: [322, 445], engineerCrew: [455, 442],
    engineerMastery: [442, 709], engineerRepair: [318, 534],
    engineerRepair2: [367, 625], engineerSpeed: [456, 537],
    engineerTurbo: [280, 625], engineerRadius: [208, 444],
    fastRegrow: [1151, 196], fertilizer: [972, 316], fireRate: [819, 1004],
    foremanBonus: [1586, 1113], foremanCrew: [1622, 1339],
    foremanElite: [1723, 1117], foremanRange: [1493, 1304],
    foremanSpeed: [1493, 1194], greenhouse: [1149, 312], gunmaker: [806, 1189],
    huntBoss: [686, 1265], kingLift: [583, 942], kingLiftSpeed: [458, 940],
    kingLiftTurbo: [353, 936], kingRoar: [644, 868], laserSight: [1074, 1087],
    masterChop: [880, 531], mineSpeed: [1113, 795], mineYield: [1233, 794],
    nailSave: [1644, 918], nailsStock: [1241, 867], oreBuff: [1113, 705],
    palletExpand: [1648, 812], pierce: [683, 1010], prodLeafA: [800, 432],
    prodLeafB: [1071, 528], prodLeafC: [1235, 704], prodLeafD: [762, 516],
    quickHands: [1260, 962], reinforcedBeams: [1392, 1191],
    richSoil: [847, 318], ricochet: [684, 1185], roarCooldown: [472, 784],
    roarDuration: [386, 858], roarPower: [583, 782], roarRadius: [513, 861],
    rocketCount: [691, 1353], rocketDamage: [806, 1453],
    rocketLauncher: [809, 1363], saleBonus: [840, 799], sawPower: [978, 630],
    shardBonus: [710, 700], slowBullets: [684, 1089], slowKing: [709, 792],
    sniperAim: [937, 1362], sniperElite: [1186, 1260],
    sniperPierce: [1188, 1358], sniperPower: [1184, 1171],
    sniperRange: [935, 1262], sniperSpeed: [934, 1170],
    stickHp: [207, 533], structIntegrity: [1363, 827],
    sturdyBuild: [1107, 618], timeSpeed: [579, 593], towerWidth: [1393, 1100],
    tradeRoute: [706, 593], treeCare: [1073, 419], turboMine: [1235, 610],
    turboSaw: [1221, 455], unlockAim: [1118, 993], unlockEngineer: [579, 700],
    unlockForeman: [1492, 1016], unlockSniper: [1056, 1167],
    warehouse: [1390, 1014], woodSpecies: [956, 433],
  },
  emblem: [978, 857],
  branchColors: {},
  nodeColors: {},
  nodeBranchOverride: {
    stickHp: 'econ',
    reinforcedBeams: 'build', structIntegrity: 'build', nailsStock: 'build',
    prodLeafD: 'wood', sturdyBuild: 'wood',
  },
};

function _loadSkillLayoutOverride() {
  // Приоритет: localStorage (локальная правка в редакторе) → hardcoded
  // (эталон, видимый везде) → полярная автораскладка. Так локальные
  // эксперименты в редакторе продолжают работать поверх, а «эталонная»
  // раскладка видна на всех устройствах, где localStorage пуст.
  try {
    const s = localStorage.getItem(SKILL_TREE_LAYOUT_KEY);
    if (s) {
      const o = JSON.parse(s);
      if (o && typeof o === 'object' && o.positions) return o;
    }
  } catch (_) {}
  return SKILL_LAYOUT_HARDCODED;
}

function _computePositions() {
  // Override из редактора (localStorage): координаты — как есть, рёбра/
  // edgeCtrl — по реальному графу. W/H/offX/offY/PAD — от bbox, чтобы
  // не уехало в отрицательные координаты.
  {
    const _ov = _loadSkillLayoutOverride();
    if (_ov) {
      const _validIds = new Set(SKILL_TREE.nodes.map(x => x.id));
      const raw = new Map();
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      const _acc = (x, y) => {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      };
      for (const n of SKILL_TREE.nodes) {
        const p = _ov.positions[n.id];
        if (Array.isArray(p) && p.length === 2 && isFinite(p[0]) && isFinite(p[1])) {
          raw.set(n.id, { x: p[0], y: p[1] });
          _acc(p[0], p[1]);
        } else {
          raw.set(n.id, { x: 0, y: 0 });
          _acc(0, 0);
        }
      }
      const _emb = Array.isArray(_ov.emblem) && _ov.emblem.length === 2
        && isFinite(_ov.emblem[0]) && isFinite(_ov.emblem[1])
        ? { x: _ov.emblem[0], y: _ov.emblem[1] } : { x: 0, y: 0 };
      _acc(_emb.x, _emb.y);

      // Мягкое расталкивание: карточки ближе 78+8/58+8 растаскиваем.
      // GAP=8 (меньше полярного 22) — минимальный сдвиг. Иначе override
      // мог отдать перекрывающиеся карточки.
      {
        const CARD_W = 78, CARD_H = 58, GAP = 8;
        const MIN_DX = CARD_W + GAP;
        const MIN_DY = CARD_H + GAP;
        const ITER = 60;
        const _ids = [...raw.keys()];
        for (let _it = 0; _it < ITER; _it++) {
          let _moved = false;
          for (let _i = 0; _i < _ids.length; _i++) {
            const _a = raw.get(_ids[_i]);
            for (let _j = _i + 1; _j < _ids.length; _j++) {
              const _b = raw.get(_ids[_j]);
              const _dx = _b.x - _a.x;
              const _dy = _b.y - _a.y;
              const _adx = Math.abs(_dx), _ady = Math.abs(_dy);
              if (_adx >= MIN_DX || _ady >= MIN_DY) continue;
              const _penX = MIN_DX - _adx;
              const _penY = MIN_DY - _ady;
              _moved = true;
              if (_penX < _penY) {
                const _s = (_dx >= 0 ? 1 : -1) * _penX * 0.5;
                _a.x -= _s; _b.x += _s;
              } else {
                const _s = (_dy >= 0 ? 1 : -1) * _penY * 0.5;
                _a.y -= _s; _b.y += _s;
              }
            }
          }
          if (!_moved) break;
        }
      }
      // bbox пересчитываем — relaxation мог сдвинуть крайние узлы.
      minX = Infinity; maxX = -Infinity; minY = Infinity; maxY = -Infinity;
      for (const _p of raw.values()) _acc(_p.x, _p.y);
      _acc(_emb.x, _emb.y);

      const PAD = 130;
      const offX = -minX + PAD;
      const offY = -minY + PAD;
      const W = (maxX - minX) + PAD * 2;
      const H = (maxY - minY) + PAD * 2;
      const positions = new Map();
      for (const [id, p] of raw) positions.set(id, { x: p.x + offX, y: p.y + offY });
      const emblem = { x: _emb.x + offX, y: _emb.y + offY };

      const parentsById = new Map();
      const childrenById = new Map();
      // Рёбра из _ov.edges — если есть, используем их для parentsById.
      // Иначе BFS и isNodePrereqMet шли бы по старым n.prereq — узел
      // «куплен по старому графу».
      const _ovEdges = (_ov.edges && typeof _ov.edges === 'object') ? _ov.edges : null;
      for (const n of SKILL_TREE.nodes) {
        let rps;
        if (_ovEdges && Array.isArray(_ovEdges[n.id])) {
          rps = _ovEdges[n.id].filter(p => _validIds.has(p));
        } else {
          rps = _layoutParentsOf(n);
          if (rps.length === 0 && _PRIMARY_ROOTS[n.branch]
              && n.id !== _PRIMARY_ROOTS[n.branch]) {
            rps = [_PRIMARY_ROOTS[n.branch]];
          }
          rps = rps.filter(p => _validIds.has(p));
        }
        parentsById.set(n.id, rps);
        if (!childrenById.has(n.id)) childrenById.set(n.id, []);
      }
      for (const n of SKILL_TREE.nodes) {
        for (const pid of parentsById.get(n.id) || []) {
          if (!childrenById.has(pid)) childrenById.set(pid, []);
          childrenById.get(pid).push(n.id);
        }
      }
      // displayBranches — только цвет. n.branch НЕ мутируем: иначе при
      // сбросе override узел переедет в чужой сектор.
      const _nodeBO = (_ov.nodeBranchOverride && typeof _ov.nodeBranchOverride === 'object')
        ? _ov.nodeBranchOverride : null;
      const displayBranches = _computeDisplayBranches(parentsById, childrenById, _nodeBO);
      const edgeCtrl = _computeEdgeCtrl(positions, parentsById);
      return { positions, emblem, W, H, parentsById, childrenById, edgeCtrl,
               displayBranches,
               nodeBranchOverride: _nodeBO,
               branchColors: (typeof _ov.branchColors === 'object') ? _ov.branchColors : null,
               nodeColors: (typeof _ov.nodeColors === 'object') ? _ov.nodeColors : null };
    }
  }

  // ── Полярная раскладка: 4 сектора-клина по 60° вокруг эмблемы ─────────
  const BASE_ANGLE = {
    wood:   -Math.PI / 2,          // ↑
    mine:   -Math.PI / 6,          // верх-право
    build:   Math.PI / 6,          // низ-право
    combat:  Math.PI / 2,          // ↓
    king:   5 * Math.PI / 6,       // низ-лево
    econ:   7 * Math.PI / 6,       // верх-лево
  };
  // Увеличен со 110 до 150: при 110 корни (depth=0) сидели на R=77 —
  // дуга между соседями 2π·77/6 ≈ 80px, карточка 78px, почти касались.
  // AABB-relaxation давала заметный сдвиг от «идеальных» углов.
  // На ноутбуке с override из localStorage (раскладка из редактора)
  // этого не видно — там координаты берутся как есть, с минимальной
  // расталкивающей поправкой. На телефоне без override строится
  // именно полярная — «узлы жмутся к вишне».
  // 150 → R=105, дуга ≈ 110px, зазор ≈ 32px.
  const RAY_STEP   = 150;
  const HALF_CLINE = 30 * Math.PI / 180;
  const RETRACT    = 0.7;

  // Сектор по BFS-ветке (реальный граф), НЕ по n.branch. Раньше
  // cross-branch узлы (prodLeafD/stickHp с чужим prereq) стояли не в
  // своём секторе — на телефоне без override было видно. Позиции
  // зависят только от графа, не от localStorage.
  const _validIdsAll = new Set(SKILL_TREE.nodes.map(x => x.id));
  const _gParents = new Map();
  for (const n of SKILL_TREE.nodes) {
    const ps = _layoutParentsOf(n).filter(p => _validIdsAll.has(p));
    _gParents.set(n.id, ps);
  }
  const _gChildren = new Map();
  for (const n of SKILL_TREE.nodes) _gChildren.set(n.id, []);
  for (const n of SKILL_TREE.nodes) {
    for (const pid of _gParents.get(n.id) || []) {
      if (!_gChildren.has(pid)) _gChildren.set(pid, []);
      _gChildren.get(pid).push(n.id);
    }
  }
  const _polarDisplayBranches = _computeDisplayBranches(_gParents, _gChildren);

  const parentsById  = new Map();
  const childrenById = new Map();
  const depthById    = new Map();
  const slotMap      = new Map();

  for (const branch of Object.keys(BASE_ANGLE)) {
    const nodes = SKILL_TREE.nodes.filter(
      n => (_polarDisplayBranches.get(n.id) || n.branch) === branch
    );
    const idSet = new Set(nodes.map(n => n.id));

    // ── (a) строим граф по _layoutParentsOf ─────────────────────────────
    const children = new Map(nodes.map(n => [n.id, []]));
    const parents  = new Map(nodes.map(n => [n.id, []]));
    for (const n of nodes) {
      let ps = _layoutParentsOf(n).filter(p => idSet.has(p));
      if (ps.length === 0 && n.id !== _PRIMARY_ROOTS[branch]) {
        const _pr = _PRIMARY_ROOTS[branch];
        if (_pr && children.has(_pr)) ps = [_pr];
      }
      parents.set(n.id, ps.slice());
      for (const pid of ps) {
        if (children.has(pid)) children.get(pid).push(n.id);
      }
    }

    // (b) престиж-узлы → листья: детей подвешиваем к их родителю.
    // ИСКЛЮЧЕНИЯ (не трогать): rocketLauncher / kingRoar / laserSight —
    // их дети остаются при них (гейт + авторская схема связей).
    for (const n of nodes) {
      if (!n.reqPrestige) continue;
      if (n.id === 'rocketLauncher' || n.id === 'kingRoar' || n.id === 'laserSight') continue;
      const kids = (children.get(n.id) || []).slice();
      if (kids.length === 0) continue;
      const nParents = parents.get(n.id) || [];
      const newParent = nParents[0] || _PRIMARY_ROOTS[branch];
      if (!newParent) continue;
      for (const k of kids) {
        const ckKids = children.get(n.id);
        const i = ckKids.indexOf(k);
        if (i >= 0) ckKids.splice(i, 1);
        const kp = parents.get(k) || [];
        parents.set(k, kp.filter(x => x !== n.id).concat([newParent]));
        if (!children.has(newParent)) children.set(newParent, []);
        children.get(newParent).push(k);
      }
    }

    // ── (b2) строго один родитель на узел: нет diamond-структур.
    //        Оставляем родителя с самым глубоким поддеревом.
    {
      const ld = new Map();
      const dOf = (id) => {
        if (ld.has(id)) return ld.get(id);
        const ps = parents.get(id) || [];
        let d = 0;
        for (const p of ps) d = Math.max(d, dOf(p) + 1);
        ld.set(id, d);
        return d;
      };
      for (const n of nodes) dOf(n.id);
      for (const n of nodes) {
        const ps = parents.get(n.id) || [];
        if (ps.length <= 1) continue;
        let bestP = ps[0], bestD = -1;
        for (const p of ps) {
          const d = ld.get(p) || 0;
          if (d > bestD) { bestD = d; bestP = p; }
        }
        for (const p of ps) {
          if (p === bestP) continue;
          const ck = children.get(p);
          if (ck) { const i = ck.indexOf(n.id); if (i >= 0) ck.splice(i, 1); }
        }
        parents.set(n.id, [bestP]);
      }
    }

    // ── (c) fan-out корня ≤ 2: лишних прямых детей корня приращиваем
    //        вдоль ствола (spine = жадный путь по самому глубокому поддереву)
    const root = _PRIMARY_ROOTS[branch];
    if (root && children.has(root)) {
      const size = new Map();
      const sizeOf = (id) => {
        if (size.has(id)) return size.get(id);
        let s = 1;
        for (const k of children.get(id) || []) s += sizeOf(k);
        size.set(id, s);
        return s;
      };
      for (const n of nodes) sizeOf(n.id);

      const spine = [root];
      let cur = root;
      while (true) {
        const ks = (children.get(cur) || []).slice();
        if (ks.length === 0) break;
        ks.sort((a, b) => sizeOf(b) - sizeOf(a));
        cur = ks[0];
        spine.push(cur);
      }
      const spineSet = new Set(spine);

      const rootKids = (children.get(root) || []).slice();
      const nonSpine = rootKids.filter(k => !spineSet.has(k));
      nonSpine.sort((a, b) => sizeOf(b) - sizeOf(a));
      const slots = spine.slice(1);
      if (slots.length === 0) slots.push(root);
      for (let i = 0; i < nonSpine.length; i++) {
        const child = nonSpine[i];
        const rk = children.get(root);
        const idx = rk.indexOf(child);
        if (idx >= 0) rk.splice(idx, 1);
        const p = parents.get(child) || [];
        parents.set(child, p.filter(x => x !== root));
        const target = slots[i % slots.length];
        if (!children.has(target)) children.set(target, []);
        children.get(target).push(child);
        parents.get(child).push(target);
      }
    }

    // ── depth пересчитываем по новому графу ─────────────────────────────
    const depthOf = (id) => {
      if (depthById.has(id)) return depthById.get(id);
      const ps = parents.get(id) || [];
      let d = 0;
      for (const pid of ps) d = Math.max(d, depthOf(pid) + 1);
      depthById.set(id, d);
      return d;
    };
    for (const n of nodes) depthOf(n.id);

    // ── tidy-tree слоты ─────────────────────────────────────────────────
    const roots = nodes.filter(n => (parents.get(n.id) || []).length === 0).map(n => n.id);
    roots.sort((a, b) => (a === root ? -1 : 1) || (a < b ? -1 : 1));

    let cursor = 0;
    const slotRaw = new Map();
    // Порядок детей по grid[0] (авторская x-координата): левые левее.
    // Fallback — id. Сортировка по id давала случайные перестановки.
    const _nodeById = new Map(nodes.map(n => [n.id, n]));
    const _cmpByGrid = (a, b) => {
      const na = _nodeById.get(a), nb = _nodeById.get(b);
      const ga = (na && na.grid) ? na.grid[0] : 0;
      const gb = (nb && nb.grid) ? nb.grid[0] : 0;
      if (ga !== gb) return ga - gb;
      return a < b ? -1 : (a > b ? 1 : 0);
    };
    const visit = (id) => {
      if (slotRaw.has(id)) return slotRaw.get(id);
      const kids = (children.get(id) || []).slice().sort(_cmpByGrid);
      if (kids.length === 0) {
        const s = cursor; cursor += 1;
        slotRaw.set(id, s);
        return s;
      }
      const childSlots = kids.map(k => visit(k));
      const s = (Math.min(...childSlots) + Math.max(...childSlots)) / 2;
      slotRaw.set(id, s);
      return s;
    };
    for (const r of roots) visit(r);
    if (slotRaw.size) {
      const vals = [...slotRaw.values()];
      const mid = (Math.min(...vals) + Math.max(...vals)) / 2;
      const maxAbs = Math.max(1, ...vals.map(v => Math.abs(v - mid)));
      for (const [id, s] of slotRaw) slotMap.set(id, (s - mid) / maxAbs);
    }

    // Внутри ветки parents/children остаются локальными — это нужно для
    // tidy-tree и fan-out. Реальные (включая cross-branch) parentsById/
    // childrenById собираем ниже одним общим проходом.
  }

  // Cross-branch рёбра: предки из ДРУГИХ веток. Позиции branch-локальные,
  // но рёбра и isLeaf — по РЕАЛЬНОМУ графу, иначе линии «схлопываются»
  // к primary root.
  {
    const _validIds = new Set(SKILL_TREE.nodes.map(x => x.id));
    for (const n of SKILL_TREE.nodes) {
      let rps = _layoutParentsOf(n);
      if (rps.length === 0 && _PRIMARY_ROOTS[n.branch] && n.id !== _PRIMARY_ROOTS[n.branch]) {
        rps = [_PRIMARY_ROOTS[n.branch]];
      }
      rps = rps.filter(p => _validIds.has(p));
      parentsById.set(n.id, rps);
      if (!childrenById.has(n.id)) childrenById.set(n.id, []);
    }
    for (const n of SKILL_TREE.nodes) {
      for (const pid of parentsById.get(n.id) || []) {
        if (!childrenById.has(pid)) childrenById.set(pid, []);
        childrenById.get(pid).push(n.id);
      }
    }
  }

  // Полярное дерево: radius = f(depth); angle = a0 + t·HALF_CLINE с
  // раздвижкой по depth (порядок слотов → рёбра не пересекаются).
  // RAY_STEP=110 > CARD_H (58) — карточки разных depth не пересекаются.
  const raw = new Map();
  const _CARD_W = 78, _GAP_X = 14;
  const _MIN_TAN = _CARD_W + _GAP_X;   // 92 px по тангенсу
  for (const branch of Object.keys(BASE_ANGLE)) {
    const a0 = BASE_ANGLE[branch];
    // Сектор по displayBranch (BFS от корня в реальном графе), а НЕ по
    // n.branch (авторская исходная ветка). Раньше sturdyBuild (n.branch='king',
    // prereq=sawPower) стоял в king-секторе, а ребро тянулось к sawPower
    // (wood-сектор) через пол-дерева — на телефоне без override это выглядело
    // как «связь ушла к чужой ветке». depthById уже посчитан по display-графу,
    // так что группировка по displayBranch согласована с ним.
    const nodes = SKILL_TREE.nodes.filter(
      n => (_polarDisplayBranches.get(n.id) || n.branch) === branch
    );
    const byDepth = new Map();
    for (const n of nodes) {
      const d = depthById.get(n.id) || 0;
      if (!byDepth.has(d)) byDepth.set(d, []);
      byDepth.get(d).push(n);
    }
    for (const [d, group] of byDepth) {
      const R = (d + 0.7) * RAY_STEP;
      const minDelta = 2 * Math.asin(Math.min(0.95, _MIN_TAN / (2 * R)));
      group.sort((a, b) => (slotMap.get(a.id) || 0) - (slotMap.get(b.id) || 0));
      const angles = group.map(n => a0 + (slotMap.get(n.id) || 0) * HALF_CLINE);
      for (let i = 1; i < angles.length; i++) {
        if (angles[i] - angles[i - 1] < minDelta) angles[i] = angles[i - 1] + minDelta;
      }
      const mid = (angles[0] + angles[angles.length - 1]) / 2;
      const shift = a0 - mid;
      for (let i = 0; i < group.length; i++) angles[i] += shift;
      for (let i = 0; i < group.length; i++) {
        const n = group[i];
        raw.set(n.id, {
          x: Math.cos(angles[i]) * R,
          y: Math.sin(angles[i]) * R,
        });
      }
    }
  }

  // AABB relaxation 78×58, зазор 22. Расталкиваем по оси минимального
  // проникновения — смещения минимальны, топология не рушится.
  {
    const CARD_W = 78, CARD_H = 58, GAP = 22;
    const MIN_DX = CARD_W + GAP;   // 100
    const MIN_DY = CARD_H + GAP;   // 80
    const ITER = 120;
    const ids = [...raw.keys()];
    for (let it = 0; it < ITER; it++) {
      let moved = false;
      for (let i = 0; i < ids.length; i++) {
        const a = raw.get(ids[i]);
        for (let j = i + 1; j < ids.length; j++) {
          const b = raw.get(ids[j]);
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const adx = Math.abs(dx), ady = Math.abs(dy);
          if (adx >= MIN_DX || ady >= MIN_DY) continue;
          const penX = MIN_DX - adx;
          const penY = MIN_DY - ady;
          moved = true;
          if (penX < penY) {
            const s = (dx >= 0 ? 1 : -1) * penX * 0.5;
            a.x -= s; b.x += s;
          } else {
            const s = (dy >= 0 ? 1 : -1) * penY * 0.5;
            a.y -= s; b.y += s;
          }
        }
      }
      if (!moved) break;
    }
  }

  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  for (const p of raw.values()) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const PAD = 130;
  const offX = -minX + PAD;
  const offY = -minY + PAD;
  const W = (maxX - minX) + PAD * 2;
  const H = (maxY - minY) + PAD * 2;

  const positions = new Map();
  for (const [id, p] of raw) positions.set(id, { x: p.x + offX, y: p.y + offY });
  const emblem = { x: offX, y: offY };

  const displayBranches = _computeDisplayBranches(parentsById, childrenById);
  const edgeCtrl = _computeEdgeCtrl(positions, parentsById);
  return { positions, emblem, W, H, parentsById, childrenById, edgeCtrl, displayBranches };
}
function _getPositions() {
  if (!_positionsCache) _positionsCache = _computePositions();
  return _positionsCache;
}
function nodePos(node) {
  const p = _getPositions().positions.get(node.id);
  return p ? { x: p.x, y: p.y } : { x: 0, y: 0 };
}
function emblemPos() { return _getPositions().emblem; }
function treeInnerSize() {
  const { W, H } = _getPositions();
  return { W, H };
}


// treeCenter удалена: центр дерева для первого открытия считается в
// _restoreTreeViewOrCenter (по сохранённой позиции или эмблеме), а fit-all —
// в centerTree (тоже не вызывается из UI, см. WARN у _centerTreeStable).


function childRequiredParentLevel(node, parentNode) {
  if (node.parentLevel !== undefined) {
    const cap = parentNode && parentNode.max ? parentNode.max : 99;
    return Math.min(node.parentLevel, cap);
  }
  // Родителя достаточно прокачать 1 раз, чтобы открыть ребёнка.
  // Эвристику по grid убрали — она давала «прыжки через ветку».
  return 1;
}

// Родители узла по ГРАФУ РАСКЛАДКИ (_getPositions), а не по сырому node.prereq.
// Гарантирует, что видимость/покупка идут ровно по нарисованным рёбрам.
function _graphParentsOf(id) {
  const pos = _getPositions();
  return (pos.parentsById && pos.parentsById.get(id)) || [];
}

function isNodePrereqMet(node) {
  if (node.reqPrestige && prestigeLevel < node.reqPrestige) return false;
  const parents = _graphParentsOf(node.id);
  if (parents.length === 0) return true;   // корень ветки
  for (const pid of parents) {
    const p = getTreeNode(pid);
    if (!p) continue;
    const need = childRequiredParentLevel(node, p);
    if ((economy.upgrades[pid] || 0) >= need) return true;
  }
  return false;
}

// isNodeVisible — алиас isNodePrereqMet. Сейчас видимость = доступность
// (узлы с невыполненными prereq или reqPrestige скрыты opacity:0), поэтому
// дублировать тело незачем. Если понадобится развести (например, показать
// «серые» prereq-узлы) — здесь и менять.
function isNodeVisible(node) { return isNodePrereqMet(node); }

// nodeCurrencyAt — единственная реализация. nodeCurrency — тонкая обёртка
// под текущий уровень игрока (было два одинаковых тела, поддерживать
// приходилось синхронно; при правке одного второй молча расходился).
function nodeCurrencyAt(node, lvl) {
  if (node.costTable && lvl < node.costTable.length) return node.costTable[lvl].cur;
  if (node.id === 'towerWidth') return lvl === 0 ? 'shards' : 'cherry';
  if (node.id === 'saleBonus')  return lvl < 2 ? 'shards' : 'cherry';
  if (node.id === 'shardBonus') return lvl < 2 ? 'gold' : 'cherry';
  return node.currency || 'shards';
}
function nodeCurrency(node) {
  return nodeCurrencyAt(node, economy.upgrades[node.id] || 0);
}

// Общая база расчёта: чистая функция (node, lvl) → стоимость без sentinel'ов.
// Раньше формулы дублировались в nodeCostAt и nodeCost; при правке одной
// вторая молча расходилась. Разница была только в реакции на lvl >= max:
// nodeCostAt → 0, nodeCost → Infinity (для «нельзя купить»).
function _nodeCostBase(node, lvl) {
  if (node.costTable && lvl < node.costTable.length) return node.costTable[lvl].cost;
  const cur = nodeCurrencyAt(node, lvl);
  if (node.id === 'towerWidth') return lvl === 0 ? 80 : 2;
  if (node.id === 'saleBonus')  return lvl === 0 ? 200 : (lvl === 1 ? 500 : 3);
  if (node.id === 'shardBonus') return lvl === 0 ? 400 : (lvl === 1 ? 800 : 3);
  if (cur === 'cherry') return node.base;
  if (cur === 'gold') {
    if (node.max === 3) return Math.round(node.base * Math.pow(2.2, lvl));
    if (node.max === 2) return Math.round(node.base * Math.pow(2.5, lvl));
    return Math.round(node.base * Math.pow(2, lvl));
  }
  if (node.max === 5) return Math.round(node.base * COST_5[lvl]);
  if (node.max === 4) return Math.round(node.base * COST_4[lvl]);
  if (node.max === 3) return Math.round(node.base * COST_3[lvl]);
  if (node.max === 2) return Math.round(node.base * COST_2[lvl]);
  return node.base;
}
function nodeCostAt(node, lvl) {
  if (lvl >= node.max) return 0;
  return _nodeCostBase(node, lvl);
}


function refundForReset() {
  let spentCherries = 0, spentShards = 0, spentGold = 0;
  for (const node of SKILL_TREE.nodes) {
    const lvl = economy.upgrades[node.id] || 0;
    for (let i = 0; i < lvl; i++) {
      const c = nodeCostAt(node, i);
      const cur = nodeCurrencyAt(node, i);
      if (cur === 'cherry') spentCherries += c;
      else if (cur === 'gold') spentGold += c;
      else spentShards += c;
    }
  }
  return {
    spentCherries, spentShards, spentGold,
    refundCherries: Math.floor(spentCherries * 1.0),
    refundShards:   Math.floor(spentShards   * 0.7),
    refundGold:     Math.floor(spentGold     * 0.7),
  };
}


function resetSkillTree() {
  const r = refundForReset();
  const hadTowerWidth = economy.upgrades.towerWidth || 0;
  for (const node of SKILL_TREE.nodes) economy.upgrades[node.id] = 0;
  // Узлы regeneration и crystallize удалены из дерева — поля в сейве
  // могли остаться. Обнуляем (refundForReset их не считает).
  economy.upgrades.regeneration = 0;
  economy.upgrades.crystallize = 0;
  // Ракетница ставила weapon = 6 напрямую; при сбросе дерева откатываем
  // до максимума торговца (5 = пулемёт). Обычные уровни оружия не трогаем.
  const weaponCap = TRADER_ITEMS.weapon.max;
  if ((economy.upgrades.weapon || 0) > weaponCap) {
    economy.upgrades.weapon = weaponCap;
  }
  economy.cherries += r.refundCherries;
  economy.shards   += r.refundShards;
  economy.gold     += r.refundGold;
  log(`Древо сброшено. Возврат: ${r.refundCherries}🍒 ${r.refundShards}◆ ${r.refundGold}◉`);
  if (typeof _resetPositionsCache === 'function') _resetPositionsCache();
  if (typeof buildTreeDOM === 'function') buildTreeDOM();
  updateTreeUI();
  updateCurrencyUI();
  saveGame();
  audio.prestige();
  if (hadTowerWidth > 0 && (economy.upgrades.towerWidth || 0) === 0) {
    log('🏗 Ширина башни сброшена — обрушаем башню.');
    setTimeout(() => expandTower(), 100);
  }
}


function nodeCost(node) {
  const lvl = economy.upgrades[node.id] || 0;
  if (lvl >= node.max) return Infinity;
  return _nodeCostBase(node, lvl);
}

function tryBuyNode(node) {
  const lvl = economy.upgrades[node.id] || 0;
  if (lvl >= node.max) return false;
  if (!isNodePrereqMet(node)) return false;
  const cost = nodeCost(node);
  if (!isFinite(cost)) return false;
  const cur = nodeCurrency(node);
  if (cur === 'cherry') {
    if (economy.cherries < cost) return false;
    economy.cherries -= cost;
  } else if (cur === 'gold') {
    if (economy.gold < cost) return false;
    economy.gold -= cost;
  } else {
    if (economy.shards < cost) return false;
    economy.shards -= cost;
  }
  economy.upgrades[node.id] = lvl + 1;
  // liftSpeedMul — ratio (base ↔ noLift), посчитанный в _applyLiftMode.
  // После изменения состава апгрейдов лифта base меняется, а ratio — нет,
  // и новые бонусы не действуют до следующего init/смены режима. Пересчёт
  // держит slow = «как без лифта» и fast = noLift × ratio × turbo.
  if ((node.id === 'kingLift' || node.id === 'kingLiftSpeed' || node.id === 'kingLiftTurbo')
      && typeof _applyLiftMode === 'function'
      && (economy.upgrades.kingLift || 0) > 0) {
    _applyLiftMode(settings.liftMode || 'slow');
    if (typeof _refreshLiftButtons === 'function') _refreshLiftButtons();
  }
  if (node.id === 'palletExpand') {
    PALLET.x = STAGING.x + 32 + 9 * (economy.upgrades.palletExpand || 0);
  }
  if (node.id === 'stickHp' || node.id === 'sturdyBuild' || node.id === 'reinforcedBeams') {
    // Пересчёт толщины (только от stickHp/sturdyBuild — reinforcedBeams
    // утолщение не даёт, оно накладывает сетку).
    const _thBonus = 0.3 * ((economy.upgrades.stickHp || 0) + (economy.upgrades.sturdyBuild || 0));
    for (const s of installed.values()) {
      s.maxHp = 1 + (economy.upgrades.stickHp||0) + (economy.upgrades.sturdyBuild||0)
              + 2 * (economy.upgrades.reinforcedBeams||0);
      s.hp = s.maxHp;
      s.reinforced = economy.upgrades.reinforcedBeams || 0;
      const _slot = plan[s.planIdx];
      if (_slot) {
        const _thBase = _slot.type === 'd' ? 3.5 : (_slot.type === 'b' ? 3 : 4);
        s.thickness = _thBase + _thBonus;
      }
    }
    if (typeof _markAllStickChunksDirty === 'function') _markAllStickChunksDirty();
  }
  if (node.id === 'rocketLauncher') { economy.upgrades.weapon = 6; log('🚀 Получена ракетница!'); }
  if (node.id === 'unlockAim') { document.getElementById('aimBtn').style.display = ''; log('Разблокирован прицел 🎯'); }
  if (node.id === 'timeSpeed') { document.getElementById('timeSpeedBtn').style.display = ''; log('Разблокировано ускорение времени ⏩'); }
  if (node.id === 'kingLift') {
    document.getElementById('liftSlowBtn').style.display = '';
    document.getElementById('liftFastBtn').style.display = '';
    log('Разблокирован лифт 🚡');
  }
  if (node.id === 'fertilizer') expandForest();
  if (node.id === 'towerWidth') {
    log(`Ширина башни → ${getBaseCols()} колонн. Башня обрушена.`);
    updateTreeUI(); updateCurrencyUI();
    setTimeout(() => { expandTower(); }, 100);
    return true;
  }
  log(`Куплен ${node.id} → ур. ${lvl+1}`);
  updateTreeUI(); updateCurrencyUI();
  if (node.id === 'saleBonus' || node.id === 'shardBonus') updateTraderUI();
  return true;
}
// Кэш позиций не зависит от уровней — раскладка чисто топологическая.
// Но если раскладку когда-нибудь поменяют на зависящую от уровней,
// сброс здесь не помешает.


const treeModalEl = document.getElementById('treeModal');
const treeInnerEl = document.getElementById('treeInner');
const treeViewportEl = document.getElementById('treeViewport');
const treeShardsEl = document.getElementById('treeShards');
const treeCherriesEl = document.getElementById('treeCherries');
const treeGoldEl = document.getElementById('treeGold');
const treeView = { panX: 0, panY: 0, zoom: 1 };
let _treeZoomDebounceTimer = 0;

function applyTreeTransform() {
  const x = Math.round(treeView.panX);
  const y = Math.round(treeView.panY);
  // translate3d только во время жеста — поднимает на GPU-слой. В покое
  // обычный translate: слой не висит, растеризация каждый кадр в
  // реальном масштабе (текст чёткий, в т.ч. после hover на карточке).
  // Раньше был постоянный translate3d: слой растрирован в текущем zoom,
  // hover на карточку давал ей свой слой (чёткий), уход курсора —
  // возврат в растянутый родительский → снова мутный.
  const _3d = treeView._panning;
  const _t = _3d ? 'translate3d' : 'translate';
  const _z = _3d ? ', 0' : '';
  treeInnerEl.style.transform = (treeView.zoom === 1)
    ? `${_t}(${x}px, ${y}px${_z})`
    : `${_t}(${x}px, ${y}px${_z}) scale(${treeView.zoom})`;
}

// Начало жеста (touchstart / mousedown / wheel): включаем .tree-panning
// (will-change + translate3d). Панорама идёт через GPU. На мобиле это
// критично: без слоя pan = перерисовка 86 карточек + 120 SVG каждый кадр.
function _startTreePan() {
  if (!treeInnerEl || treeView._panning) return;
  treeView._panning = true;
  treeInnerEl.classList.add('tree-panning');
  applyTreeTransform();
}

// Конец жеста: снимаем класс → will-change уходит, слой пересоздастся
// при следующей растеризации под текущий zoom. Reflow форсит немедленно.
function _endTreePan() {
  if (!treeInnerEl || !treeView._panning) return;
  treeView._panning = false;
  treeInnerEl.classList.remove('tree-panning');
  applyTreeTransform();
  _reflowTreeLayer();
}

// Debounce-обёртка для wheel (10+ событий/сек) и touchend после жеста:
// _startTreePan сразу (GPU для панорамы), _endTreePan через 80 мс после
// последнего события. Быстрый тап в дерево (start→end→start за 100 мс)
// не мигает слоем.
function _scheduleTreeEndPan() {
  _startTreePan();
  clearTimeout(_treeZoomDebounceTimer);
  _treeZoomDebounceTimer = setTimeout(_endTreePan, 80);
}

// ── Кэш rect'а treeViewportEl ────────────────────────────────────────
// _clampTreeView зовётся на каждом touchmove; getBoundingClientRect()
// внутри = reflow. На мобиле 60 reflow/сек при перетаскивании — заметный
// удар по FPS. Кэшируем, обновляем при открытии / resize.
let _treeVpRectCache = null;
function _refreshTreeRect() {
  if (!treeViewportEl) return;
  const r = treeViewportEl.getBoundingClientRect();
  if (r.width >= 50 && r.height >= 50) _treeVpRectCache = r;
}

// ── Force reflow GPU-слоя после смены zoom ──────────────────────────
// will-change: transform даёт GPU-слой, растрированный в текущем масштабе.
// Открыли при zoom 0.2 — слой 340px; приблизили до 1.0 — браузер растягивает
// 340→1700 → мутно. Трюк: снять will-change, force reflow, вернуть.
let _treeReflowRaf = 0;
function _reflowTreeLayer() {
  if (!treeInnerEl) return;
  cancelAnimationFrame(_treeReflowRaf);
  _treeReflowRaf = requestAnimationFrame(() => {
    if (!treeInnerEl) return;
    treeInnerEl.style.willChange = 'auto';
    void treeInnerEl.offsetHeight; // force reflow
    treeInnerEl.style.willChange = '';
  });
}
// Legacy-алиас (wheel, resize): ведёт в _scheduleTreeEndPan. Единый путь
// «жест → GPU-слой → снятие через 80 мс».
function _scheduleTreeLayerReflow() {
  _scheduleTreeEndPan();
}

// ── Сохранение/восстановление позиции дерева ──────────────────────────
// Раньше при открытии всегда вызывался centerTree (или _centerTreeStable),
// который на большом фронте считал fit_front ≈ 0.2 → «максимальное
// отдаление, размытый текст». Теперь: сохраняем view при закрытии,
// восстанавливаем при открытии, клэмпим в пределах viewport'а, а при
// первом открытии ставим крупно (zoom 1.0 десктоп / 0.55 моб).
const TREE_VIEW_KEY = 'tikworld_tree_view_v1';
let _restoreTreeViewToken = 0;
let _restoreTreeViewRetries = 0;

function _saveTreeView() {
  // Дефолтное состояние (zoom 1, pan 0,0) — это «не было открытия».
  // Не сохраняем, иначе первое открытие всегда «уже видел» и центр по
  // эмблеме не срабатывает.
  if (treeView.zoom === 1 && treeView.panX === 0 && treeView.panY === 0) return;
  try {
    localStorage.setItem(TREE_VIEW_KEY, JSON.stringify({
      panX: treeView.panX, panY: treeView.panY, zoom: treeView.zoom,
    }));
  } catch (_) {}
}

function _loadTreeView() {
  try {
    const s = localStorage.getItem(TREE_VIEW_KEY);
    if (!s) return null;
    const o = JSON.parse(s);
    if (!o || typeof o !== 'object') return null;
    if (typeof o.zoom !== 'number' || !isFinite(o.zoom)) return null;
    if (o.zoom < 0.15 || o.zoom > 3) return null;
    if (typeof o.panX !== 'number' || !isFinite(o.panX)) return null;
    if (typeof o.panY !== 'number' || !isFinite(o.panY)) return null;
    return o;
  } catch (_) { return null; }
}

// Клэмп pan'а: не даём утащить дерево целиком за viewport. margin 80 —
// хотя бы 80px дерева видно с краю. Без этого игрок «терялся» в пустоте.
function _clampTreeView() {
  // Кэш вместо getBoundingClientRect(): reflow на каждом touchmove — на
  // мобиле 60 reflow/сек при перетаскивании. _refreshTreeRect() обновляет
  // при открытии / resize / первом вызове.
  let rect = _treeVpRectCache;
  if (!rect) { rect = treeViewportEl.getBoundingClientRect(); _treeVpRectCache = rect; }
  if (rect.width < 50 || rect.height < 50) return;
  const _p = _getPositions();
  if (!_p || !_p.W || !_p.H) return;
  const z = treeView.zoom;
  const margin = 80;
  const maxPX = rect.width  - margin;
  const minPX = -( _p.W * z) + margin;
  const maxPY = rect.height - margin;
  const minPY = -( _p.H * z) + margin;
  if (treeView.panX > maxPX) treeView.panX = maxPX;
  if (treeView.panX < minPX) treeView.panX = minPX;
  if (treeView.panY > maxPY) treeView.panY = maxPY;
  if (treeView.panY < minPY) treeView.panY = minPY;
}

// Единая точка «покажи дерево»: восстановить сохранённое или отцентрировать
// по эмблеме крупно. Заменяет _centerTreeStable в uiSetTab/uiOpen — раньше
// тот через ~50 мс перебивал sync-центр на zoom 0.197 («скачок отдаления»).
function _restoreTreeViewOrCenter() {
  const myToken = ++_restoreTreeViewToken;
  const r = treeViewportEl.getBoundingClientRect();
  if (r.width < 100 || r.height < 100) {
    // Модалка ещё display:none или в transition. Ждём стабильный rect.
    if (_restoreTreeViewRetries++ > 40) { _restoreTreeViewRetries = 0; return; }
    requestAnimationFrame(() => {
      if (myToken !== _restoreTreeViewToken) return;
      _restoreTreeViewOrCenter();
    });
    return;
  }
  _restoreTreeViewRetries = 0;
  _treeVpRectCache = r;
  const saved = _loadTreeView();
  if (saved) {
    treeView.zoom = saved.zoom;
    treeView.panX = saved.panX;
    treeView.panY = saved.panY;
    _clampTreeView();
    applyTreeTransform();
    _reflowTreeLayer();
    return;
  }
  // Первое открытие — эмблема в центре, zoom 1.0 (десктоп) / 0.55 (моб).
  // Раньше centerTree давал fit_front/fit_all ≈ 0.2-0.47 — «отдалено,
  // размыто, нечитаемо». Тут всё просто и предсказуемо.
  const p = _getPositions();
  const isMobile = (typeof _isMobileCoarse !== 'undefined') && _isMobileCoarse;
  const z = isMobile ? 0.55 : 1.0;
  treeView.zoom = z;
  treeView.panX = r.width  / 2 - p.emblem.x * z;
  treeView.panY = r.height / 2 - p.emblem.y * z;
  _clampTreeView();
  applyTreeTransform();
  _reflowTreeLayer();
}

// Защита от «первого кадра»: при открытии панели getBoundingClientRect
// может вернуть 0×0 или маленький промежуточный размер, если layout ещё
// не завершён (панель .ui-panel в transition opacity/transform). Тогда
// zoom ≈ 0, panX/panY уходят в правый-нижний угол → «съехавшее дерево».
// Повторяем через rAF до готовности, с ограничением попыток (30 кадров
// ~ 0.5с), чтобы не зациклиться, если панель реально скрыта.
let _centerTreeTries = 0;

// Дожидаемся стабильного размера treeViewportEl перед centerTree().
// На телефоне .modal-content появляется через CSS transition (~200 мс
// opacity/transform). getBoundingClientRect в момент открытия возвращает
// промежуточный размер (например 200×300 вместо 359×520). centerTree
// считает zoom по этому размеру → zoom=0.13 → крошечное дерево,
// и НЕ пересчитывается (вызывается один раз).
//
// Решение: polling. Каждый кадр читаем rect, ждём 3 кадра подряд с
// одинаковым размером (±2px — субпиксельные колебания при transition),
// затем считаем центрирование по финальному размеру. Fallback — 120
// кадров (2 с), чтобы не залипнуть если rect почему-то не стабилизируется.
// WARN: _centerTreeStable и centerTree НЕ вызываются автоматически из UI.
// Открытие дерева идёт через _restoreTreeViewOrCenter (sync-центр по
// сохранённой позиции или по эмблеме). Оставлены как ручной fallback для
// консоли. Если снова встраивать в uiOpen — помнить: они зовут centerTree,
// который делает fit-all (zoom ≈ 0.2-0.47, «отдалено и размыто»).
let _stableSizeToken = 0;
function _centerTreeStable() {
  const token = ++_stableSizeToken;
  let prevW = -1, prevH = -1, stable = 0, frames = 0;
  const check = () => {
    if (token !== _stableSizeToken) return;
    frames++;
    const r = treeViewportEl.getBoundingClientRect();
    // rect < 100 — модалка ещё display:none или в transition. Раньше
    // 3 кадра подряд с rect 0×0 считались «стабильными» → centerTree
    // вызывался с 0×0, retry'ил 40 раз (≈0.66 с) и сдавался → первое
    // открытие дерева висело в (0,0) — «эмблема не там, где надо».
    // Теперь ждём реального размера, fallback по таймауту сохранён.
    if (r.width < 100 || r.height < 100) {
      stable = 0;
      prevW = r.width;
      prevH = r.height;
      if (frames > 120) { centerTree(); return; }
      requestAnimationFrame(check);
      return;
    }
    if (Math.abs(r.width - prevW) < 2 && Math.abs(r.height - prevH) < 2) {
      stable++;
      if (stable >= 3 || frames > 120) {
        centerTree();
        return;
      }
    } else {
      stable = 0;
      prevW = r.width;
      prevH = r.height;
    }
    requestAnimationFrame(check);
  };
  requestAnimationFrame(check);
}

function centerTree() {
  const rect = treeViewportEl.getBoundingClientRect();
  // Порог 100×100 (было 50×50). На мобильном модалка .modal-content
  // анимируется ~200 мс через transform: translate(-50%,-50%). Пока
  // transition не завершён, getBoundingClientRect возвращает промежуточный
  // размер (200–300px вместо 375), и zoom = (200-20)/1200 = 0.15 — дерево
  // «на максимальном отдалении». Игрок закрывает-открывает — zoom
  // снова маленький, потому что на первом rAF rect опять промежуточный.
  // Порог 100 не трогает десктоп (там rect сразу 980×780) и отсекает
  // «промежуточные» кадры анимации на телефоне. 40 попыток = ~0.66 с
  // при 60 fps — с запасом перекрывает 200-мс transition.
  if (rect.width < 100 || rect.height < 100) {
    if (_centerTreeTries < 40) {
      _centerTreeTries++;
      requestAnimationFrame(centerTree);
    }
    return;
  }
  _centerTreeTries = 0;
  // transform-origin: 0 0 обязателен — иначе scale() масштабирует вокруг
  // центра элемента tree-inner, и panX/panY (посчитанные от 0,0) дают
  // съезд в правый-нижний угол при zoom < 1. Ставим через inline-style,
  // чтобы не зависеть от CSS (в style.css он может отсутствовать).
  if (treeInnerEl.style.transformOrigin !== '0 0') {
    treeInnerEl.style.transformOrigin = '0 0';
  }
  // Центрируем не по эмблеме и не «вписать всё дерево», а по ФРОНТУ:
  // купленные ноды + их прямые доступные дети (что реально интересно
  // игроку сразу после открытия). Если фронт пуст (первый запуск, ничего
  // не куплено) — центрируем по эмблеме, как раньше.
  //
  // Раньше зум был min(1, ...вписать всё дерево...). При большом дереве
  // (~1400×1400 px) и телефоне (400×600) это давало zoom ≈ 0.28 — купленные
  // ноды выглядели мелкими и нечитаемыми. Теперь: min zoom 0.55 (текст
  // читается), центрируем на фронте. Если фронт не влезает целиком —
  // панорамирование вручную (touch/drag), но стартовая позиция осмысленная.
  const positions = _getPositions();
  const parentsById = positions.parentsById;
  const posMap = positions.positions;
  let minFX = Infinity, maxFX = -Infinity, minFY = Infinity, maxFY = -Infinity, fCnt = 0;
  const _allNodes = SKILL_TREE.nodes;
  for (let _ni = 0; _ni < _allNodes.length; _ni++) {
    const node = _allNodes[_ni];
    const lvl = economy.upgrades[node.id] || 0;
    let isFront = lvl > 0;
    if (!isFront) {
      const parents = parentsById.get(node.id) || [];
      for (let _pi = 0; _pi < parents.length; _pi++) {
        if ((economy.upgrades[parents[_pi]] || 0) > 0) { isFront = true; break; }
      }
    }
    if (!isFront) continue;
    const p = posMap.get(node.id);
    if (!p) continue;
    if (p.x < minFX) minFX = p.x;
    if (p.x > maxFX) maxFX = p.x;
    if (p.y < minFY) minFY = p.y;
    if (p.y > maxFY) maxFY = p.y;
    fCnt++;
  }
  let _cx, _cy, _zoom;
  const _isMobileFit = (typeof _isMobileCoarse !== 'undefined') && _isMobileCoarse;
  if (fCnt > 0) {
    // Отступ вокруг фронта: 100 на десктопе (как было), 40 на мобиле.
    // На viewport 375×600 отступ 100 с каждой стороны = 26% ширины —
    // fit_front искусственно занижался, дерево отдалялось лишний раз.
    const _padFront = _isMobileFit ? 40 : 100;
    const _fw = (maxFX - minFX) + _padFront * 2;
    const _fh = (maxFY - minFY) + _padFront * 2;
    const _fitFront = Math.min((rect.width - 20) / _fw, (rect.height - 20) / _fh);
    _cx = minFX - _padFront + _fw / 2;
    _cy = minFY - _padFront + _fh / 2;
    // Мобилка: нижний порог zoom 0.55. Раньше при _fitFront < 0.55
    // срабатывал фолбэк в fit_all (~0.27 на 375×600) — весь мир в
    // кадре, карточки 21×16 px, текст 8.5×0.27 = 2.3 px (нечитаемо,
    // «сжато и тесно»). Теперь zoom=0.55 (карточки 43×32, название
    // читается), остальное — pan/pinch. На десктопе (980×780) fit_front
    // почти всегда >= 1 — поведение не меняется.
    // Десктоп: floor 1.0 (натуральный размер карточки 78×58, текст 8.5px —
    // чёткий, без downscale-размытия). Раньше 0.7 всё ещё читалось как
    // «отдалено и мелко». Центр по фронту (купленные + их дети) крупно,
    // к краям — pan/колесо. Мобилка 0.55 — на 5" 43px-карточка, иначе
    // не влезает; там floor 1.0 бессмыслен (видно 4 карточки).
    const _ZOOM_MIN = _isMobileFit ? 0.55 : 1.0;
    _zoom = Math.min(1, Math.max(_ZOOM_MIN, _fitFront));
  } else {
    const em = emblemPos();
    _cx = em.x;
    _cy = em.y;
    _zoom = Math.min(1, (rect.width - 20) / positions.W, (rect.height - 20) / positions.H);
  }
  // Нижний порог zoom = 0.15 вместо жёсткого 0.55. Раньше: если при zoom
  // 0.55 дерево шире viewport'а, оно уходило за край и игрок видел только
  // половину — «съехавшее дерево». На ноутбуке viewport (980×780) вмещал
  // 660×825 — всё ок; на телефоне (375×600) — половина за краем.
  // Теперь zoom = fit (дерево влезает целиком), игрок приближает pinch'ем
  // нужную часть. Порог 0.15 — защита от 0.001 при битых координатах.
  // Отступ -20 (было -40): на телефоне 40px от ширины 375 — это 10%,
  // слишком много; 20px — визуально достаточно и zoom выше.
  if (_zoom < 0.15) _zoom = 0.15;
  treeView.zoom = _zoom;
  treeView.panX = rect.width  / 2 - _cx * _zoom;
  treeView.panY = rect.height / 2 - _cy * _zoom;
  applyTreeTransform();
}

function buildTreeDOM() {
  treeInnerEl.innerHTML = '';
  _treeNodeEls = new Map();
  const _sz = treeInnerSize();
  const _W = _sz.W, _H = _sz.H;
  treeInnerEl.style.width  = _W + 'px';
  treeInnerEl.style.height = _H + 'px';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'tree-svg');
  svg.setAttribute('viewBox', `0 0 ${_W} ${_H}`);
  svg.setAttribute('width',  String(_W));
  svg.setAttribute('height', String(_H));
  svg.style.width  = _W + 'px';
  svg.style.height = _H + 'px';
  svg.style.overflow = 'visible';
  treeInnerEl.appendChild(svg);
  // Цвета: базовые + override из редактора дерева (branchColors/nodeColors
  // в SKILL_TREE_LAYOUT_KEY). _colorFor(node) даёт финальный цвет ребра
  // и полоски карточки: сначала индивидуальный nodeColors[id], затем
  // переопределённый цвет ветки, затем дефолт.
  const _posData = _getPositions();
  const branchColors = Object.assign({
    wood: '#2a8a4a', mine: '#a06030', build: '#3a7acc',
    combat: '#c84040', king: '#8a50b0', econ: '#d4a020',
  }, _posData.branchColors || {});
  const _nodeColors = _posData.nodeColors || {};
  const _displayBranches = _posData.displayBranches || new Map();
  const _colorFor = (node) => {
    if (_nodeColors[node.id]) return _nodeColors[node.id];
    const _disp = _displayBranches.get(node.id) || node.branch;
    return branchColors[_disp] || '#666';
  };
  const _em = emblemPos();
  const CX = _em.x, CY = _em.y;

  // Квадратичная кривая Q + точка-маркер у дочернего узла. Контрольная
  // точка — либо из _computeEdgeCtrl (routing), либо fallback: сдвиг
  // середины перпендикулярно отрезку. Линия проходит между центрами
  // карточек (p.x/p.y = left/top карточки).
  const addLine = (x1, y1, x2, y2, color, opts) => {
    // opts.ctrl — готовая контрольная точка от _computeEdgeCtrl (routing).
    // Если её нет — fallback: сдвиг середины перпендикулярно отрезку.
    let mx, my;
    if (opts.ctrl) {
      mx = opts.ctrl.x; my = opts.ctrl.y;
    } else {
      const b = opts.bend != null ? opts.bend : 0.035;
      const dxs = x2 - x1, dys = y2 - y1;
      const len = Math.hypot(dxs, dys) || 1;
      const nx = -dys / len, ny = dxs / len;
      mx = (x1 + x2) / 2 + nx * len * b;
      my = (y1 + y2) / 2 + ny * len * b;
    }
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-width', String(opts.width));
    path.setAttribute('stroke-opacity', String(opts.opacity));
    path.setAttribute('stroke-linecap', 'round');
    if (opts.dash) path.setAttribute('stroke-dasharray', opts.dash);
    path.setAttribute('data-to', opts.toId);
    if (opts.dash) path.setAttribute('data-root', '1');
    svg.appendChild(path);
    if (!opts.dash) {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', x2.toFixed(1));
      dot.setAttribute('cy', y2.toFixed(1));
      dot.setAttribute('r', '3');
      dot.setAttribute('fill', color);
      dot.setAttribute('fill-opacity', String(opts.opacity));
      dot.setAttribute('stroke', '#fff');
      dot.setAttribute('stroke-width', '1');
      dot.setAttribute('data-to', opts.toId);
      dot.setAttribute('data-dot', '1');
      svg.appendChild(dot);
    }
  };

  const _parentsById = _getPositions().parentsById;
  const _childrenById = _getPositions().childrenById;
  const _edgeCtrl = _getPositions().edgeCtrl;
  for (const node of SKILL_TREE.nodes) {
    const p = nodePos(node);
    const color = _colorFor(node);
    const parents = _parentsById.get(node.id) || [];
    if (parents.length === 0) {
      // Только 4 главных корня тянут пунктир от эмблемы.
      addLine(CX, CY, p.x, p.y, color, {
        width: 3,
        opacity: 0.32,
        dash: '8 6',
        toId: node.id,
      });
    } else {
      for (const pid of parents) {
        const parent = getTreeNode(pid);
        if (!parent) continue;
        const pp = nodePos(parent);
        const ctrlPt = _edgeCtrl ? _edgeCtrl.get(pid + '>' + node.id) : null;
        // Cross-branch: displayBranch родителя ≠ displayBranch узла ИЛИ
        // ребро физически длинное (> 500px по манхэттену). Такие рёбра
        // рисуем тонким пунктиром с низкой opacity — это ЛОГИЧЕСКАЯ
        // связь (узел стоит в секторе A, но «принадлежит» ветке B),
        // визуально она не должна доминировать. На ноутбуке такие
        // рёбра были за краем viewport'а (не видны), на телефоне при
        // fit_all вылезали как «огромные дуги на весь экран». Теперь
        // они есть, но не привлекают внимания.
        const _pDisp = _displayBranches.get(pid) || parent.branch;
        const _cDisp = _displayBranches.get(node.id) || node.branch;
        const _dist = Math.abs(pp.x - p.x) + Math.abs(pp.y - p.y);
        const _isCross = (_pDisp !== _cDisp) || (_dist > 500);
        addLine(pp.x, pp.y, p.x, p.y, color, {
          width: _isCross ? 2 : 3.5,
          opacity: _isCross ? 0.28 : 0.62,
          toId: node.id,
          ctrl: ctrlPt,
          dash: _isCross ? '4 6' : undefined,
        });
      }
    }
  }
  const ctr = document.createElement('div');
  ctr.className = 'tree-center';
  ctr.style.left = CX + 'px';
  ctr.style.top  = CY + 'px';
  ctr.textContent = '🍒';
  treeInnerEl.appendChild(ctr);
  for (const node of SKILL_TREE.nodes) {
    const p = nodePos(node);
    const el = document.createElement('div');
    const isLeaf = (_childrenById.get(node.id) || []).length === 0;
    el.className = 'tree-node branch-' + node.branch
                  + (node.currency === 'cherry' ? ' cherry' : '')
                  + (isLeaf ? ' leaf' : '');
    el.style.left = p.x + 'px';
    el.style.top = p.y + 'px';
    el.dataset.nodeId = node.id;
    el.innerHTML = `
      <div class="tn-name">${node.name}</div>
      <div class="tn-level">ур. 0/${node.max}</div>
      <div class="tn-sub"></div>
      <div class="tn-cost"></div>
    `;
    // Inline borderTopColor ВСЕГДА — цвет по displayBranch (граф).
    // Раньше ставился только при override, и дефолтный CSS-класс
    // .branch-wood / .branch-mine и т.д. давал цвет по n.branch (исходной
    // ветке). Если узел перенесли (displayBranch ≠ n.branch) — цвет не
    // менялся, «прокачка не в своей зоне». Теперь цвет всегда по графу.
    el.style.borderTopColor = _colorFor(node);
    // Кэш детей: updateTreeUI зовётся часто, раньше делал querySelector ×3
    // на каждый узел (86 × 3 = 258 обходов DOM) + querySelector по [data-node-id]
    // (ещё 86). Теперь O(1) через _treeNodeEls + прямые ссылки на .tn-*.
    el._tnLevel = el.querySelector('.tn-level');
    el._tnSub   = el.querySelector('.tn-sub');
    el._tnCost  = el.querySelector('.tn-cost');
    el._cls = null; el._lvlTxt = null; el._subTxt = null;
    el._costTxt = null; el._costCls = null;
    _treeNodeEls.set(node.id, el);
    el.addEventListener('click', () => {
      if (typeof treeSuppressClick !== 'undefined' && treeSuppressClick) return;
      if (tryBuyNode(node)) updateTreeUI();
    });
    treeInnerEl.appendChild(el);
  }
  // Кэш SVG-рёбер: одноразовый querySelector, дальнейшие обновления — по
  // массиву без повторных обходов DOM. _isRoot и _toId закэшированы,
  // чтобы не читать атрибуты на каждом кадре. _lastOp — для скипа
  // setAttribute без изменений.
  _treeEdgeEls = svg.querySelectorAll('[data-to]');
  for (let _i = 0; _i < _treeEdgeEls.length; _i++) {
    const _el = _treeEdgeEls[_i];
    _el._toId = _el.getAttribute('data-to');
    _el._isRoot = _el.hasAttribute('data-root');
    _el._lastOp = null;
  }
  // Сброс состояния early-out: после перестройки DOM нужно один раз
  // перерисовать всё (иначе узлы останутся с уровнями по умолчанию из
  // шаблона innerHTML).
  updateTreeUI._shards = null; updateTreeUI._gold = null;
  updateTreeUI._cherries = null; updateTreeUI._lvlSum = null;
  updateTreeUI();
}

function updateTreeUI() {
  // ── Early-out по «состоянию дерева»: экономика + сумма уровней ─────
  // Раньше звалась из loop каждые 20 кадров и безусловно перебирала
  // ~86 узлов + ~86-120 SVG-рёбер с querySelector×4 на узел (≈344 обхода
  // DOM) + setAttribute/textContent/classList — это легко переваливало
  // за 1000 DOM-операций за вызов, а при открытом дереве давало заметный
  // провал FPS. Теперь: если ни экономика, ни сумма уровней не изменились
  // — немедленный return без обращений к DOM. Покупки/сбросы и так зовут
  // updateTreeUI напрямую.
  let _lvlSum = 0;
  const _n = SKILL_TREE.nodes;
  for (let _i = 0; _i < _n.length; _i++) _lvlSum += economy.upgrades[_n[_i].id] || 0;
  if (updateTreeUI._shards === economy.shards
      && updateTreeUI._gold   === economy.gold
      && updateTreeUI._cherries === economy.cherries
      && updateTreeUI._lvlSum === _lvlSum) {
    return;
  }
  updateTreeUI._shards   = economy.shards;
  updateTreeUI._gold     = economy.gold;
  updateTreeUI._cherries = economy.cherries;
  updateTreeUI._lvlSum   = _lvlSum;

  // ── SVG рёбра: по пред-кэшированному списку, без querySelector ────────
  if (_treeEdgeEls) {
    for (let _i = 0; _i < _treeEdgeEls.length; _i++) {
      const el = _treeEdgeEls[_i];
      const toNode = getTreeNode(el._toId);
      if (!toNode) continue;
      const visible = isNodeVisible(toNode);
      const isCircle = el.tagName === 'circle';
      const op = visible ? (el._isRoot ? 0.32 : (isCircle ? 1 : 0.62)) : 0;
      const fillOp = isCircle ? (visible ? 0.62 : 0) : -1;
      const prev = el._lastOp;
      if (prev && prev.op === op && prev.fillOp === fillOp) continue;
      if (fillOp >= 0) el.setAttribute('fill-opacity', String(fillOp));
      el.setAttribute('stroke-opacity', String(op));
      el._lastOp = { op, fillOp };
    }
  }

  // ── Узлы карточек: O(1) доступ через _treeNodeEls, скип неизменного ───
  if (_treeNodeEls) {
    for (let _i = 0; _i < _n.length; _i++) {
      const node = _n[_i];
      const el = _treeNodeEls.get(node.id);
      if (!el) continue;
      const lvl = economy.upgrades[node.id] || 0;
      const maxed = lvl >= node.max;
      const prereq = isNodePrereqMet(node);
      const visible = isNodeVisible(node);
      const cost = nodeCost(node);
      const cur = nodeCurrency(node);
      const poor = cur === 'cherry' ? economy.cherries < cost
                 : cur === 'gold' ? economy.gold < cost
                 : economy.shards < cost;

      const clsKey = (maxed ? 'm' : '') + (prereq ? 'p' : 'l')
                   + (visible ? 'v' : 'h')
                   + (cur === 'cherry' ? 'C' : cur === 'gold' ? 'G' : 'S');
      if (el._cls !== clsKey) {
        el._cls = clsKey;
        el.classList.toggle('maxed', maxed);
        el.classList.toggle('locked', !prereq);
        el.classList.toggle('hidden', !visible);
        el.classList.toggle('cherry', cur === 'cherry');
        el.classList.toggle('gold', cur === 'gold');
      }

      const lvlTxt = `ур. ${lvl}/${node.max}`;
      if (el._lvlTxt !== lvlTxt) {
        el._lvlTxt = lvlTxt;
        el._tnLevel.textContent = lvlTxt;
      }
      const displayLvl = maxed ? node.max : (lvl + 1 < node.max ? lvl + 1 : node.max);
      const subTxt = (maxed ? '✓ ' : '→ ') + node.sub(displayLvl);
      if (el._subTxt !== subTxt) {
        el._subTxt = subTxt;
        el._tnSub.textContent = subTxt;
      }
      let costTxt, costCls;
      if (maxed) { costTxt = '✓'; costCls = 'tn-cost'; }
      else if (!prereq) { costTxt = '🔒'; costCls = 'tn-cost poor'; }
      else {
        const prefix2 = cur === 'cherry' ? '🍒 ' : cur === 'gold' ? '◉ ' : '◆ ';
        costTxt = prefix2 + cost;
        costCls = 'tn-cost' + (cur === 'cherry' ? ' cherry' : '') + (poor ? ' poor' : '');
      }
      if (el._costTxt !== costTxt) {
        el._costTxt = costTxt;
        el._tnCost.textContent = costTxt;
      }
      if (el._costCls !== costCls) {
        el._costCls = costCls;
        el._tnCost.className = costCls;
      }
    }
  }
}

