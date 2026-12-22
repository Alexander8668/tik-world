// ===== 00-config.js — константы и таблицы данных =====

const GRAVITY = 0.4;
const MIN_DIST = 3;
const MAX_FALL_VY = 14;
const ANG_DAMP = 0.97;
const LIN_DAMP = 0.999;
const STICK_LEN = 42, LOG_LEN = 58;
const MAX_SAW_STICKS = 24;
const MAX_LOG_QUEUE = 4;
const SAW_TICK_TIME_BASE = 140;
const FORGE_SCRAP_PER_NAIL = 2;
const FORGE_TICK_TIME_BASE = 150;
const MAX_FORGE_SCRAP = 30;
const CHOP_TIME_MUL = 4.0;
const MINE_BASE_TIME = 520;
const MINE_MAX_ORE = 25;
// 350 вместо 220: chunked-рендер (16-render.js) рисует башню за 3-8
// drawImage независимо от размера. collide() и Stick.update()
// пропускают installed (mode !== 'dynamic') — физика тоже бесплатна.
// Оставлено как защита от «снегопада» падающих обломков и от
// гигантских сейвов (200+ stick в unitState).
const MAX_TOTAL_STICKS = 350;
const MAX_TOTAL_SCRAPS = 60;
const WOOD_COLORS = { pine: '#d8ac6c', oak: '#7a4a24', birch: '#ecd9ab' };
const LOG_COLORS  = { pine: '#a67c48', oak: '#5c3418', birch: '#c8b68e' };
const WORLD = { w: 1600, h: 900 };
const MIN_ZOOM = 0.3, MAX_ZOOM = 2.5;
const TREE_TYPES = {
  pine:  { h: 105, trunkW: 6,  foliage: '#2d6e2d', trunk: '#7a4a25', planks: 3, chopTime: 80 },
  oak:   { h: 70,  trunkW: 12, foliage: '#3f8a3f', trunk: '#5c3a1a', planks: 6, chopTime: 150 },
  birch: { h: 85,  trunkW: 4,  foliage: '#6cb86c', trunk: '#ddd',    planks: 4, chopTime: 110 }
};
const COST_5 = [1, 3.5, 5, 6.25, 7.5];
const COST_3 = [1, 3, 6];
const COST_4 = [1, 3, 6, 10];
const COST_2 = [1, 2.5];
const TREE_G = { stepX: 140, stepY: 100 };
// Ключ localStorage: если есть — _computePositions использует точную авторскую
// раскладку из редактора дерева (кнопка «Применить к игре»), а не полярную.
const SKILL_TREE_LAYOUT_KEY = 'tikworld_skill_layout_v1';
const SKILL_COST_KEY = 'tikworld_skill_cost_v1';
const SKILL_TREE = {
  nodes: [
    { id:'chopPower', branch:'wood', grid:[5,5], name:'Лесоповал', max:5, base:8,
      sub:l => `-${Math.round((1-Math.pow(0.85,l))*100)}% времени`, prereq: [] },
    { id:'carryPower', branch:'wood', grid:[4,4], name:'Переноска', max:5, base:8,
      sub:l => `+${l*10}% скорости`, prereq: ['sawPower'] },
    { id:'sawPower', branch:'wood', grid:[6,4], name:'Пилорама', max:5, base:8,
      sub:l => `-${Math.round((1-Math.pow(0.85,l))*100)}% времени`, prereq: ['chopPower'] },
    { id:'mineSpeed', branch:'mine', grid:[4,3], name:'Шахта', max:5, base:8,
      sub:l => `-${Math.round((1-Math.pow(0.85,l))*100)}% времени`, prereq: [] },
    { id:'binoculars', branch:'combat', grid:[2,3], currency:'shards', name:'Бинокль', max:1, base:8,
      sub:l => l>0?'видит камуфляж':'разоблачает камуфляж', prereq: ['laserSight'] },
    { id:'masterChop', branch:'wood', grid:[5,3], name:'Мастер-лесоруб', max:3, base:12,
      sub:l => `+${l*15}% шанс x2`, prereq: ['sawPower'] },
    // ВНИМАНИЕ: эффект идентичен mineYield ("+20%/ур шанс x2 руды"). Похоже на
    // дубль; требуется решение дизайнера (переименовать/сменить эффект одного).
    { id:'oreBuff', branch:'mine', grid:[6,2], name:'Обогащение руды', max:3, base:12,
      sub:l => `+${l*20}% шанс x2 руды`, prereq: ['mineSpeed'] },
    { id:'mineYield', branch:'mine', grid:[4,2], currency:'gold', name:'Глубина шахты', max:3, base:60,
      sub:l => l>0?`+${l*20}% шанс x2 руды`:'+20% шанс x2 руды', prereq: ['mineSpeed'] },
    { id:'turboMine', branch:'mine', grid:[3,1], name:'⛏ Турбо-шахта', max:3,
      costTable: [{cur:'gold',cost:1000},{cur:'shards',cost:500},{cur:'cherry',cost:1}],
      sub:l => `+${l} руды/цикл, ×${Math.pow(0.4,l).toFixed(2)} время`, prereq: ['prodLeafC'] },
    { id:'prodLeafA', branch:'wood', grid:[5,2], name:'Быстрая рубка', max:3, base:15,
      sub:l => `-${l*8}% времени рубки`, prereq: ['masterChop'] },
    { id:'prodLeafB', branch:'wood', grid:[5,1], name:'Мастер-пильщик', max:3, base:15,
      sub:l => `-${l*8}% времени пилки`, prereq: ['sawPower'] },
    { id:'fertilizer', branch:'wood', grid:[6,0], name:'🌱 Удобрение', max:5,
      costTable: [{cur:'shards',cost:50},{cur:'shards',cost:120},{cur:'gold',cost:400},{cur:'cherry',cost:1},{cur:'cherry',cost:2}],
      sub:l => `+${l*3} деревьев, рост ×${(1 + l*0.4).toFixed(1)}`, prereq: ['treeCare'] },
    // Дополнительное ускорение роста сверх «Удобрения» — для поздней игры,
    // когда прокачка fertilizer уже максирована, а деревья всё равно
    // восстанавливаются медленно. Множитель перемножается с growMul
    // (см. js/05-trees.js, Tree.update).
    { id:'richSoil', branch:'wood', grid:[8,0], name:'🪴 Улучшенное удобрение', max:3,
      costTable: [{cur:'shards',cost:200},{cur:'gold',cost:600},{cur:'cherry',cost:2}],
      sub:l => l>0 ? `+${l*50}% к скорости роста` : '+50% к скорости роста',
      prereq: ['fertilizer'] },
    { id:'prodLeafC', branch:'mine', grid:[4,1], currency:'gold', name:'Быстрая вагонетка', max:2, base:80,
      sub:l => `-${l*10}% времени добычи`, prereq: ['oreBuff'] },
    // ВНИМАНИЕ: "парная переноска" — про логистику, не про руду. Либо эффект в
    // коде другой (парная переноска руды?), либо узел ошибочно в mine.
    { id:'prodLeafD', branch:'mine', grid:[6,1], name:'Двойная распиловка', max:3, base:25,
      sub:l => `+${l*20}% шанс двойного бревна`, prereq: ['carryPower'] },
    { id:'turboSaw', branch:'wood', grid:[7,1], name:'⚡ Турбо-пилорама', max:3, base:4,
      costTable: [{cur:'gold',cost:800},{cur:'shards',cost:400},{cur:'cherry',cost:2}],
      sub:l => l===0?'-70% времени пилки':`-${Math.round((1-Math.pow(0.3,l))*100)}% времени пилки`,
      prereq: ['prodLeafB'] },

    { id:'buildSpeed', branch:'build', grid:[6,6], name:'Проворство', max:5, base:8,
      sub:l => `+${l*12}% скорости`, prereq: [] },
    { id:'buildRush', branch:'build', grid:[8,4], name:'🚧 Аврал', max:3,
      costTable: [{cur:'gold',cost:100},{cur:'gold',cost:250},{cur:'gold',cost:600}],
      sub:l => `+${l*20}% ко всей стройке`, prereq: ['foremanSpeed'] },
    { id:'builderVision', branch:'build', grid:[7,5], name:'Смета', max:3, base:10,
      sub:l => `+${l} балки в резерве`, prereq: ['buildSpeed'] },
    { id:'architect', branch:'build', grid:[7,7], name:'Архитектор', max:3, base:14,
      sub:l => `+${l*3} гвоздей`, prereq: ['builderVision'] },
    { id:'builderCargo', branch:'build', grid:[7,8], currency:'cherry', name:'🎒 Рюкзак строителя', max:2, base:3,
      parentLevel: 1,
      sub:l => `несёт ${1+l} балк${l===0?'у':'и'} за раз`, prereq: ['quickHands'] },
    { id:'warehouse', branch:'build', grid:[8,6], currency:'gold', name:'Склад', max:3, base:60,
      sub:l => `+${l*8} досок, +${l*10} руды`, prereq: ['builderVision'] },
    { id:'buildAcc', branch:'build', grid:[9,6], name:'Аккуратность', max:3, base:10,
      sub:l => `перекос -${Math.round((1-Math.pow(0.7,l))*100)}%`, prereq: ['architect'] },
    { id:'nailSave', branch:'build', grid:[9,7], name:'Экономия гвоздей', max:3, base:14,
      sub:l => `${Math.round((1-Math.pow(0.7,l))*100)}% не потратить`, prereq: ['architect'] },
    { id:'palletExpand', branch:'build', grid:[9,8], name:'📦 Расширение паллетов', max:3,
      costTable: [{cur:'gold',cost:500},{cur:'shards',cost:250},{cur:'cherry',cost:2}],
      sub:l => `+${l*6} балок, +${l*20} гвоздей в запасе`, prereq: ['nailSave'] },
    { id:'unlockForeman', branch:'build', grid:[8,5], currency:'cherry', name:'Бригадир', max:1, base:2,
      sub:() => 'нанять у торговца', prereq: ['builderVision'] },
    { id:'foremanSpeed', branch:'build', grid:[9,4], name:'Расторопность бригадира', max:4, base:12,
      sub:l => `базовый бонус +${3 + l*3}%`, prereq: ['unlockForeman'] },
    { id:'foremanBonus', branch:'build', grid:[9,3], name:'Опыт бригадира', max:4, base:18,
      sub:l => `бонус +${2 + l*2}%`, prereq: ['unlockForeman'] },
    { id:'foremanRange', branch:'build', grid:[10,4], name:'Радиус влияния', max:3, base:40,
      sub:l => `+${l*15}px ауры`, prereq: ['foremanSpeed'] },
    { id:'foremanCrew', branch:'build', grid:[10,5], currency:'gold', name:'Расширение бригады', max:2, base:100,
      sub:l => `+${l} к макс. найму`, prereq: ['foremanRange'] },
    { id:'foremanElite', branch:'build', grid:[10,3], currency:'cherry', name:'Элитный бригадир', max:1, base:1,
      sub:() => 'бонус бригадира ×2', prereq: ['foremanBonus'] },

    { id:'accuracy', branch:'combat', grid:[4,6], name:'Меткость', max:5, base:8,
      sub:l => `-${Math.round((1-Math.pow(0.8,l))*100)}% разброса`, prereq: [] },
    { id:'unlockAim', branch:'combat', grid:[4,5], currency:'shards', name:'Прицел 🎯', max:1, base:8,
      sub:l => l>0?'помощь в прицеливании':'открывает помощь', prereq: ['accuracy'] },
    { id:'fireRate', branch:'combat', grid:[3,5], name:'Скорострельность', max:5, base:8,
      sub:l => `-${Math.round((1-Math.pow(0.85,l))*100)}% перезарядки`, prereq: ['accuracy'] },
    { id:'gunmaker', branch:'combat', grid:[3,7], name:'Оружейник', max:3, base:14,
      sub:l => `+${l*10}% урона стрелков`, prereq: ['fireRate'] },
    { id:'pierce', branch:'combat', grid:[4,7], name:'Пробивание', max:2, base:20,
      sub:l => l===0?'пули застревают':'пробивают ещё 1', prereq: ['fireRate'] },
    { id:'damage', branch:'combat', grid:[2,7], name:'Убойная сила', max:3, base:14,
      sub:l => l===0?'обычный урон':`×${(1+l*0.5).toFixed(1)}`, prereq: ['gunmaker'] },
    { id:'unlockSniper', branch:'combat', grid:[2,5], currency:'cherry', name:'Снайпер', max:1, base:2,
      sub:() => 'нанять', prereq: ['accuracy'] },
    { id:'sniperPower', branch:'combat', grid:[1,5], name:'Мощь снайпера', max:4, base:15,
      sub:l => `урон ${1+l}`, prereq: ['unlockSniper'] },
    { id:'sniperRange', branch:'combat', grid:[0,5], name:'Дальность снайпера', max:3, base:12,
      sub:l => `+${l*50}px дальности`, prereq: ['unlockSniper'] },
    { id:'sniperSpeed', branch:'combat', grid:[0,6], name:'Скорострельность снайпера', max:3, base:18,
      sub:l => `-${l*25}% перезарядки`, prereq: ['unlockSniper'] },
    { id:'sniperPierce', branch:'combat', grid:[0,4], name:'Пробивной выстрел', max:2, base:40,
      sub:l => `пробивает ${l} врагов`, prereq: ['sniperElite'] },
    { id:'sniperElite', branch:'combat', grid:[1,4], currency:'cherry', name:'Снайпер-элита', max:1, base:1,
      sub:() => 'урон снайпера ×2', prereq: ['sniperPower'] },
    { id:'sniperAim', branch:'combat', grid:[1,6], currency:'cherry', name:'Дальний прицел', max:1, base:2,
      sub:l => l>0?'снайпер бьёт по боссу с любой дистанции':'достаёт до босса', prereq: ['sniperRange'] },
    { id:'rocketLauncher', branch:'combat', grid:[2,6], currency:'cherry', name:'🚀 Ракетница', max:1, base:3,
      reqPrestige: 5,
      sub:l => l>0?'взрывные снаряды (AoE)':'открывает ракетницу', prereq: ['damage'] },
    { id:'rocketDamage', branch:'combat', grid:[1,7], name:'Мощные ракеты', max:3,
      costTable: [{cur:'gold',cost:500},{cur:'shards',cost:250},{cur:'cherry',cost:1}],
      sub:l => `урон ракет ${6 + l*3}`, prereq: ['rocketLauncher'] },
    { id:'rocketCount', branch:'combat', grid:[3,6], name:'Ракетный залп', max:3,
      costTable: [{cur:'gold',cost:500},{cur:'shards',cost:250},{cur:'cherry',cost:1}],
      sub:l => `+${l} ракет в залпе (${4+l} шт.)`, prereq: ['rocketLauncher'] },

    { id:'descentSpeed', branch:'king', grid:[5,7], name:'Ловкость короля', max:5, base:8,
      sub:l => `+${l*20}% скорости`, prereq: [] },
    { id:'kingLift', branch:'king', grid:[8,9], currency:'cherry', name:'🚡 Лифт', max:1, base:2,
      sub:l => l>0?'король ездит в лифте (×1.5)':'установить лифт у башни', prereq: ['descentSpeed'] },
    { id:'kingLiftSpeed', branch:'king', grid:[9,9], name:'Скорость лифта', max:4,
      costTable: [{cur:'gold',cost:500},{cur:'shards',cost:250},{cur:'cherry',cost:2},{cur:'cherry',cost:2}],
      sub:l => l===0?'+25% к скорости лифта':`+${25 + (l-1)*25}% скорости лифта`, prereq: ['kingLift'] },
    { id:'kingLiftTurbo', branch:'king', grid:[10,9], name:'⚡ Турбо-лифт', max:1,
      costTable: [{cur:'cherry',cost:3}],
      reqPrestige: 10,
      sub:l => l>0?'лифт в 3 раза быстрее':'гипер-ускорение лифта',
      prereq: ['kingLiftSpeed'] },
    { id:'structIntegrity', branch:'king', grid:[5,8], name:'Прочность конструкции', max:2, base:25,
      sub:l => l===1?'перекосы держат 1 колонну':'перекосы держат 2 колонны', prereq: ['builderVision'] },
    { id:'saleBonus', branch:'econ', grid:[5,9], name:'Торговля', max:3, base:50,
      costTable: [{cur:'shards',cost:200},{cur:'shards',cost:500},{cur:'shards',cost:1200}],
      sub:l => l===0?'обычная цена':`+${l*25}% к продаже`, prereq: [] },
    { id:'shardBonus', branch:'econ', grid:[7,9], name:'Осколочный сбор', max:3, base:100,
      costTable: [{cur:'gold',cost:400},{cur:'gold',cost:900},{cur:'gold',cost:2000}],
      sub:l => l===0?'обычные осколки':`+${l*25}% осколков`, prereq: ['saleBonus'] },
    { id:'timeSpeed', branch:'econ', grid:[7,10], currency:'cherry', name:'Ускорение времени', max:1, base:2,
      sub:l => l>0?'кнопка ⏩ в панели':'покупка ускорения ×2', prereq: ['tradeRoute'] },
    { id:'nailsStock', branch:'econ', grid:[4,11], name:'Запас гвоздей', max:3, base:12,
      sub:l => `+${l*20} гвоздей лимит`, prereq: ['builderVision'] },
    { id:'unlockEngineer', branch:'econ', grid:[4,9], currency:'cherry', name:'Инженер', max:1, base:2,
      sub:() => 'нанять', prereq: ['shardBonus'] },
    // ВНИМАНИЕ: name "Скорость инженера" не совпадает с sub "скорость ремонта".
    // Эффект скорости ремонта дублируется у engineerRepair2 (+20%/ур).
    // Нужно решение: переименовать / сменить sub / убрать один узел.
    { id:'engineerSpeed', branch:'econ', grid:[3,9], name:'Скорость инженера', max:4, base:12,
      sub:l => `+${l*30}% к скорости ремонта и передвижения`, prereq: ['unlockEngineer'] },
    { id:'engineerRepair', branch:'econ', grid:[3,10], name:'Качество ремонта', max:3, base:20,
      sub:l => `+${l} HP за починку`, prereq: ['engineerSpeed'] },
    { id:'engineerArea', branch:'econ', grid:[2,10], name:'Ремонт по области', max:3, base:45,
      sub:l => `чинит +${l} соседних балок`, prereq: ['engineerRepair'] },
    { id:'engineerCrew', branch:'econ', grid:[2,11], currency:'gold', name:'Расширение инженеров', max:2, base:100,
      sub:l => `+${l} к лимиту найма`, prereq: ['engineerArea'] },
    { id:'sturdyBuild', branch:'king', grid:[6,8], name:'Обработка дерева', max:3, base:15,
      sub:l => l===0 ? '+1 HP, грубая текстура' : `+${l} HP, текстура чище (${l}/3)`,
      prereq: ['sawPower'] },
    { id:'stickHp', branch:'king', grid:[6,9], currency:'shards', name:'Крепость', max:2, base:80,
      costTable: [{cur:'shards',cost:80},{cur:'shards',cost:200}],
      sub:l => `+${l} HP к балке`, prereq: ['engineerRepair'] },
    // ВНИМАНИЕ: эффект (+HP к балке) дублирует stickHp ("+l HP к балке").
    // Цепочки НЕ параллельны от descentSpeed: reinforcedBeams идёт от
    // towerWidth→warehouse [build], stickHp — от engineerRepair [econ].
    // Дубль эффекта остаётся — нужно решение дизайнера.
    { id:'reinforcedBeams', branch:'king', grid:[8,7], name:'Армированные балки', max:3,
      costTable: [{cur:'gold',cost:200},{cur:'gold',cost:450},{cur:'gold',cost:1000}],
      sub:l => `+${2*l} HP к балке (всего ${1 + 2*l})`, prereq: ['towerWidth'] },
    { id:'towerWidth', branch:'king', grid:[6,10], currency:'shards', name:'Ширина башни', max:4, base:80,
      costTable: [{cur:'shards',cost:300},{cur:'shards',cost:700},{cur:'shards',cost:1600},{cur:'shards',cost:3500}],
      sub:l => `колонн: ${2+l} → ${3+l}`, prereq: ['warehouse'] },

    // ── Фаза A: 4 новых базовых узла ────────────────────────────────────
    { id:'treeCare',   branch:'wood',   grid:[7,4], name:'Уход за деревьями', max:5, base:5,
      sub:l => `+${l*25}% к скорости роста деревьев`, prereq: ['prodLeafB'] },
    { id:'efficiency', branch:'build', grid:[6,5], name:'Рационализация', max:4, base:6,
      sub:l => `+${l*5}% шанс сохранить доску`, prereq: ['foremanRange'] },
    { id:'critChance', branch:'combat',    grid:[5,4], name:'Крит. шанс', max:4, base:8,
      sub:l => `+${l*5}% шанс крита (×2 урон)`, prereq: ['unlockSniper'] },
    { id:'slowKing',   branch:'king',    grid:[11,8], name:'Замедление короля', max:4, base:10,
      // ВНИМАНИЕ: -5%/ур к скорости короля без компенсации — вероятно, перепутан
      // знак (должно быть +5%) либо это риск-узел. Требует решения дизайнера.
      sub:l => `-${l*5}% скорости короля`, prereq: [] },

    // ── Фаза B: вторая волна узлов ──────────────────────────────────────
    { id:'greenhouse',      branch:'wood',   grid:[7,2], name:'🌱 Уход за ростками', max:4, base:25,
      sub:l => `-${l*5}% времени возрождения деревьев`, prereq: ['treeCare'] },
    { id:'woodSpecies',     branch:'wood',   grid:[7,3], name:'Заточка топора', max:4, base:18,
      sub:l => `-${l*3}% времени рубки`, prereq: ['masterChop'] },
    // Ускоряет восстановление леса после рубки: сейчас дерево «отдыхает»
    // 30–60 с, и это режет только greenhouse (−20% на максимуме). Отдельный
    // узел в той же цепочке даёт ещё до −60%, чтобы середина забега не
    // простаивала без деревьев. Эффект — на regrowTimer, а не на growMul:
    // рост уже качают treeCare/fertilizer/richSoil.
    { id:'fastRegrow', branch:'wood', grid:[8,2], name:'🌳 Быстрое восстановление', max:4, base:30,
      sub:l => `-${l*15}% времени возрождения деревьев`, prereq: ['greenhouse'] },

    { id:'draftCalc',       branch:'build', grid:[7,6], name:'Черновой расчёт', max:3, base:12,
      sub:l => `+${l} к резерву стейджинга`, prereq: ['foremanCrew'] },
    { id:'briefing',        branch:'build', grid:[9,5], currency:'gold', name:'Инструктаж', max:3, base:80,
      sub:l => `+${l*2}с бонуса после выхода из ауры`, prereq: ['unlockForeman'] },

    { id:'critDamage',      branch:'combat',    grid:[6,3], name:'Крит. урон', max:4, base:20,
      sub:l => `+${l*25}% урона крита`, prereq: ['critChance'] },
    { id:'slowBullets',     branch:'combat',    grid:[4,8], currency:'gold', name:'Замедляющие пули', max:3, base:60,
      sub:l => `-${l*15}% скорости врагов на 2с`, prereq: ['gunmaker'] },
    { id:'ammoSave',        branch:'combat',    grid:[3,4], name:'Экономия патронов', max:4, base:15,
      sub:l => `${l*5}% шанс не потратить перезарядку`, prereq: ['fireRate'] },

    { id:'engineerRepair2', branch:'econ',    grid:[2,9], name:'Скорость починки', max:4, base:25,
      sub:l => `+${l*20}% скорости ремонта`, prereq: ['unlockEngineer'] },
    { id:'tradeRoute',      branch:'econ',    grid:[5,10], currency:'gold', name:'Торговый путь', max:4, base:100,
      sub:l => `-${l*10}% времени отсутствия торговца`, prereq: ['shardBonus'] },
    { id:'engineerTurbo', branch:'econ', grid:[1,10], name:'⚡ Турбо-инженер', max:3,
      costTable: [{cur:'shards',cost:200},{cur:'gold',cost:500},{cur:'cherry',cost:2}],
      sub:l => l>0 ? `+${l*50}% к скорости ремонта` : '+50% к скорости ремонта',
      prereq: ['engineerRepair2'] },
    { id:'engineerRadius', branch:'econ', grid:[1,11], name:'Широкий охват', max:3, base:25,
      sub:l => `+${l*20}px к радиусу ремонта`, prereq: ['engineerArea'] },

    { id:'huntBoss',       branch:'combat',    grid:[1,8], currency:'gold', name:'Охота на босса', max:4, base:80,
      sub:l => `+${l*15}% урона по боссам`, prereq: ['damage'] },
    { id:'ricochet',       branch:'combat',    grid:[3,8], currency:'cherry', name:'Рикошет', max:2, base:3,
      reqPrestige: 6,
      sub:l => `пули отскакивают ${l} раз`, prereq: ['gunmaker'] },
    { id:'chainLightning', branch:'combat',    grid:[2,4], currency:'cherry', name:'⚡ Цепная молния', max:1, base:5,
      reqPrestige: 8,
      sub:l => l>0?'крит бьёт 3 врагов рядом (50%)':'крит бьёт по площади',
      prereq: ['gunmaker'] },
    { id:'laserSight',     branch:'combat',    grid:[5,6], currency:'cherry', name:'🔭 Лазерный прицел', max:1, base:2,
      reqPrestige: 4,
      sub:l => l>0?'круг прицела ×1.5':'расширяет помощь в прицеливании',
      prereq: ['unlockAim'] },

    { id:'quickHands',     branch:'build', grid:[6,7], currency:'gold', name:'Быстрые руки', max:3, base:70,
      sub:l => `+${l*10}% скорости с грузом`, prereq: ['buildSpeed'] },

    { id:'engineerMastery',branch:'econ',    grid:[1,9], currency:'cherry', name:'Мастер-инженер', max:1, base:3,
      reqPrestige: 6,
      sub:l => l>0?'телепорт к балке в 100px':'телепорт инженера',
      prereq: ['unlockEngineer'] },

    { id:'caravan',        branch:'econ',    grid:[4,10], currency:'cherry', name:'🐫 Караван', max:1, base:4,
      reqPrestige: 6,
      sub:l => l>0?'торговец стоит в 2 раза дольше':'продлевает визит торговца',
      prereq: ['tradeRoute'] },

    // ── Крик короля (ветка king) ────────────────────────────────────────
    // Базовый крик работает всегда: строители +50%, остальные +25%.
    // kingRoar (unlock) добавляет +25% ко всем и открывает 3 листа.
    { id:'kingRoar',     branch:'king', grid:[9,10],  currency:'cherry', name:'👑 Грозный король', max:1, base:2,
      reqPrestige: 3,
      sub:l => l>0?'+25% к силе крика':'усиливает базовый крик',
      prereq: ['descentSpeed'] },
    { id:'roarPower',    branch:'king', grid:[10,10], name:'Мощь крика', max:3, base:20,
      sub:l => `+${l*15}% к силе баффа`, prereq: ['kingRoar'] },
    { id:'roarDuration', branch:'king', grid:[10,11], currency:'gold', name:'Долгий крик', max:3, base:80,
      sub:l => `+${l*3}с к длительности`, prereq: ['roarRadius'] },
    { id:'roarCooldown', branch:'king', grid:[11,10], name:'Быстрый крик', max:3, base:15,
      sub:l => `-${(l*0.1).toFixed(1)}с кулдаун`, prereq: ['roarRadius'] },
    { id:'roarRadius',   branch:'king', grid:[11,11], name:'Голос короля', max:3, base:25,
      sub:l => `+${l*150}px радиус крика`, prereq: ['kingRoar'] },
  ]
};
const WEAPON_LEVELS = [
  { name: 'рогатка',  speed: 9,  cd: 38, burst: 1, spread: 0.04, kind: 'rock',  damage: 1 },
  { name: 'лук',      speed: 13, cd: 26, burst: 1, spread: 0.03, kind: 'arrow', damage: 1 },
  { name: 'арбалет',  speed: 18, cd: 20, burst: 1, spread: 0.025, kind: 'bolt', damage: 1 },
  { name: 'пистоль',  speed: 22, cd: 14, burst: 1, spread: 0.02, kind: 'bullet', damage: 1 },
  { name: 'винтовка', speed: 28, cd: 9,  burst: 1, spread: 0.015, kind: 'bullet', damage: 3 },
  { name: 'пулемёт',  speed: 32, cd: 18, burst: 5, burstDelay: 3, spread: 0.02, kind: 'tracer', damage: 1 },
  { name: 'ракетница', speed: 20, cd: 60, burst: 4, burstDelay: 5, spread: 0.05, kind: 'rocketplayer', damage: 7, explosive: true },
];
const TRADER_KEYS = ['lumberjack','handyman','builder','shooter','sniper','foreman','engineer','weapon'];
const UNLOCK_REQUIREMENTS = { sniper: 'unlockSniper', foreman: 'unlockForeman', engineer: 'unlockEngineer' };
const TRADER_ITEMS = {
  weapon:     { label: 'Оружие', costs: [35, 70, 140, 240, 380], max: 5, kind: 'weapon', sub: lvl => WEAPON_LEVELS[lvl].name },
  lumberjack: { label: 'Лесоруб', base: 12, mult: 1.5, max: 8, kind: 'hire', role: 'lumberjack', sub: () => '+1 рубщик' },
  // mult 1.18 (было 1.35). При 1.35 × штраф 1.4^(lvl-2) последний
  // разнорабочий (20-й) стоил ~1.8M ◉ — недостижимо. С 1.18 и без
  // overflow-штрафа (см. traderCost) 20-й ~208 ◉, суммарно 20 штук
  // ~1100 ◉. Разнорабочие — основной «рабочий скот» для стейджинга,
  // копить на них пол-игры ради +1 курьера — неадекватно.
  handyman:   { label: 'Разнорабочий', base: 8, mult: 1.18, max: 20, kind: 'hire', role: 'handyman', sub: () => '+1 работник' },
  builder:    { label: 'Строитель', base: 20, mult: 1.6, max: 8, kind: 'hire', role: 'builder', sub: () => '+1 строитель' },
  shooter:    { label: 'Стрелок', base: 22, mult: 1.75, max: 6, kind: 'hire', role: 'shooter', sub: () => '+1 стрелок' },
  sniper:     { label: 'Снайпер', base: 65, costs: [65, 130, 260], max: 3, kind: 'hire', role: 'sniper', sub: () => '+1 снайпер' },
  foreman:    { label: 'Бригадир', base: 55, costs: [55, 120, 220], max: 3, kind: 'hire', role: 'foreman', sub: () => '+1 бригадир' },
  engineer:   { label: 'Инженер', base: 45, costs: [80, 220, 400], max: 3, kind: 'hire', role: 'engineer', sub: () => '+1 инженер' },
};
const SELL_PRICES = { board: 3, nail: 2 };
// WARN: miniboss в пуле — с prestige 5. Но updateWave() форсит его как
// СОБЫТИЕ на wave.num % 5 === 0 при prestige >= 4, минуя пул. На prestige 4
// мимобосс — только событие, на 5+ — ещё и в рандоме. Не выравнивать без
// решения дизайнера.
const TRIANGLE_UNLOCKS = {
  stealth:    { prestige: 1, minWave: 5 },
  shooter:    { prestige: 2, minWave: 5 },
  shielded:   { prestige: 2, minWave: 6 },
  aoe:        { prestige: 3, minWave: 6 },
  splitter:   { prestige: 3, minWave: 7 },
  minirocket: { prestige: 3, minWave: 8 },
  lasertri:   { prestige: 4, minWave: 5 },
  kamikaze:   { prestige: 4, minWave: 7 },
  bomber:     { prestige: 4, minWave: 8 },
  miniboss:   { prestige: 5, minWave: 10 },
};
const BG_BUILD_DURATION = 6800;
const BG_PAUSE_MIN = 36000;
const BG_PAUSE_RANGE = 72000;
const QUESTS = [
  { id:'hire1',   stat:'totalHires',        target:1,   text:'Нанять первого рабочего',    reward:{gold:5,  shards:5} },
  { id:'chop1',   stat:'treesChopped',      target:3,   text:'Срубить 3 дерева',           reward:{gold:6,  shards:8} },
  { id:'build1',  stat:'sticksInstalled',   target:1,   text:'Поставить первую балку',     reward:{gold:8,  shards:10} },
  { id:'sell1',   stat:'boardsSold',        target:5,   text:'Продать 5 досок',            reward:{gold:9,  shards:10} },
  { id:'kill1',   stat:'enemiesKilled',     target:5,   text:'Убить 5 врагов',             reward:{gold:10, shards:12} },
  { id:'upgr1',   stat:'upgradesPurchased', target:1,   text:'Купить первый апгрейд',      reward:{gold:12, shards:10} },
  { id:'hire5',   stat:'totalHires',        target:5,   text:'Нанять 5 рабочих',           reward:{gold:20, shards:20} },
  { id:'chop25',  stat:'treesChopped',      target:25,  text:'Срубить 25 деревьев',        reward:{gold:30, shards:30} },
  { id:'build25', stat:'sticksInstalled',   target:25,  text:'Построить 25 балок',         reward:{gold:40} },
  { id:'sell50',  stat:'boardsSold',        target:50,  text:'Продать 50 досок',           reward:{gold:60} },
  { id:'kill50',  stat:'enemiesKilled',     target:50,  text:'Убить 50 врагов',            reward:{gold:80, shards:40} },
  { id:'shooter1',stat:'shootersHired',     target:1,   text:'Нанять стрелка',             reward:{gold:100, shards:50} },
  { id:'build150',stat:'sticksInstalled',   target:150, text:'Построить 150 балок',        reward:{gold:150} },
  { id:'chop100', stat:'treesChopped',      target:100, text:'Срубить 100 деревьев',       reward:{gold:100} },
  { id:'upgr10',  stat:'upgradesPurchased', target:10,  text:'Купить 10 апгрейдов',        reward:{shards:200} },
  { id:'boss1',   stat:'bossesKilled',      target:1,   text:'Убить первого босса',        reward:{gold:90, shards:40} },
  { id:'gold500', stat:'goldEarned',        target:500, text:'Заработать 500 золота',      reward:{shards:150} },
  { id:'build500',stat:'sticksInstalled',   target:500, text:'Построить 500 балок',        reward:{gold:500} },
  { id:'chop500', stat:'treesChopped',      target:500, text:'Срубить 500 деревьев',       reward:{gold:500} },
  { id:'kill500', stat:'enemiesKilled',     target:500, text:'Убить 500 врагов',           reward:{shards:500} },
  { id:'boss5',   stat:'bossesKilled',      target:5,   text:'Убить 5 боссов',             reward:{gold:800, shards:400} },
  { id:'sell1000',stat:'boardsSold',        target:1000,text:'Продать 1000 досок',         reward:{gold:1000} },
];
const SAVE_KEY = 'tikworld_save_v1';
