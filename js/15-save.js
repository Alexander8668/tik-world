// ===== 15-save.js — сохранения, настройки звука =====

let _wiping = false;
let soundVolume = 0.32;
function saveGame() {
  try {
    const data = {
      version: 2, ts: Date.now(), groundY: GROUND_Y,
      economy: { shards: economy.shards, gold: economy.gold, cherries: economy.cherries, upgrades: { ...economy.upgrades } },
      prestigeLevel,
      stats: { ...stats },
      quests: Object.fromEntries(Object.entries(questState).map(([k, v]) => [k, v.completed])),
      wave: { num: wave.num, countdown: wave.countdown, active: wave.active,
              toSpawn: wave.toSpawn, spawnDelay: wave.spawnDelay },
      tower: {
        config: { floors: BUILD_CONFIG.floors, baseCols: BUILD_CONFIG.baseCols,
                  taperStrength: BUILD_CONFIG.taperStrength },
        plan: plan.map(s => ({
          type: s.type, x: s.x, y: s.y, angle: s.angle, length: s.length,
          standX: s.standX, standY: s.standY, standCol: s.standCol, standLevel: s.standLevel,
          req: s.req || [], alt: s.alt || [],
          toCol: s.toCol, toLevel: s.toLevel,
        })),
        installed: [...installed.entries()].map(([idx, s]) => ({
          idx, cx: s.cx, cy: s.cy, ca: s.ca,
          length: s.length, thickness: s.thickness, kind: s.kind,
          color: s.color, woodType: s.woodType,
          hp: s.hp, maxHp: s.maxHp, hasNail: s.hasNail, reinforced: s.reinforced,
        })),
      },
      cherryState: { collected: cherry.collected, count: cherry.count },
      treeState: trees.map(t => ({
        x: t.x, type: t.type, state: t.state, growth: t.growth,
        regrowTimer: t.regrowTimer, _regrowMax: t._regrowMax,
        falling: t.falling, fallAngle: t.fallAngle, fallTarget: t.fallTarget,
        chopProgress: t.chopProgress,
      })),
      unitState: (() => {
        // Индекс носимого стика считаем в пространстве filtered-массива,
        // потому что именно в этом порядке он восстанавливается.
        const filtered = sticks.filter(s => s.location !== 'installed');
        const idxMap = new Map();
        filtered.forEach((s, i) => idxMap.set(s, i));
        const savedSticks = filtered.map(s => ({
          cx: s.cx, cy: s.cy, ca: s.ca,
          length: s.length, thickness: s.thickness,
          kind: s.kind || 'plank',
          color: s.color, woodType: s.woodType,
          planks: s.planks,
          location: s.location || 'ground',
          broken: !!s.broken, hasNail: !!s.hasNail,
        }));
        return {
          tiks: tiks.map(t => ({
            role: t.role, x: t.x, y: t.y,
            carryingIdx: t.carrying ? (idxMap.get(t.carrying) ?? -1) : -1,
            carryingNail: !!t.carryingNail,
            haulKind: t.haulKind || null,
            haulAmount: t.haulAmount || 0,
          })),
          sticks: savedSticks,
          scraps: scraps.map(sc => ({
            x: sc.x, y: sc.y, vx: sc.vx, vy: sc.vy,
            size: sc.size, rot: sc.rot, rotSpeed: sc.rotSpeed,
            mode: sc.mode,
          })),
        };
      })(),
      resources: {
        sawmill: {
          sticksByType: { ...sawmill.sticksByType },
          logQueue: sawmill.logQueue.map(l => ({ planks: l.planks, woodType: l.woodType })),
          currentLog: sawmill.currentLog
            ? { planks: sawmill.currentLog.planks, woodType: sawmill.currentLog.woodType,
                total: sawmill.currentLog.total }
            : null,
          processTimer: sawmill.processTimer,
        },
        forge: { scrap: forge.scrap, nails: forge.nails, processTimer: forge.processTimer },
        mine: { ore: MINE.ore, timer: MINE.timer },
        pallet: { nails: PALLET.nails },
        pit: pitSticks.map(p => ({ t: p.t, ang: p.ang })),
        staging: Array.isArray(stagingSticks) ? stagingSticks.slice() : [],
      },
      victoryState: victory ? { time: victory.time } : null,
      kingState: king ? {
        hasCherry: king.hasCherry,
        state: king.state,
        x: king.x,
        y: king.y,
        climbCol: king.climbCol,
        facing: king.facing,
        vy: king.vy,
        takingTimer: king.takingTimer,
      } : null,
      traderState: {
        state: trader.state,
        x: trader.x,
        targetX: trader.targetX,
        stayTimer: trader.stayTimer,
        awayTimer: trader.awayTimer,
      },
      bossSpawned: bossSpawnedForThisClimb,
      bossState: (boss && boss.alive) ? {
        variant: boss.variant,
        x: boss.x,
        baseY: boss.baseY,
        hp: boss.hp,
        maxHp: boss.maxHp,
        r: boss.r,
        rot: boss.rot,
        bobPhase: boss.bobPhase,
        shield:    boss.shield,
        maxShield: boss.maxShield,
        shotsPerVolley: boss.shotsPerVolley,
        shootCooldown:    boss.shootCooldown,
        laserCooldown:    boss.laserCooldown,
        teleportCooldown: boss.teleportCooldown,
        spawnCooldown:    boss.spawnCooldown,
        riftCooldown:     boss.riftCooldown,
        flareCooldown:    boss.flareCooldown,
      } : null,
      settings: {
        aimAssist: settings.aimAssist, fewerClouds: settings.fewerClouds,
        fewerDebris: settings.fewerDebris, showFPS: settings.showFPS,
        graphicsQuality: settings.graphicsQuality,
        soundOn: audio.enabled,
        volume: soundVolume,
        musicOn: music.enabled, musicVolume: music.volume,
        shakeEnabled: settings.shakeEnabled,
      },
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch(e) { log('Save error: ' + e.message); }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (!d || (d.version !== 1 && d.version !== 2)) return false;
    economy.shards = d.economy.shards || 0;
    economy.gold = d.economy.gold || 0;
    economy.cherries = d.economy.cherries || 0;
    for (const node of SKILL_TREE.nodes) economy.upgrades[node.id] = 0;
    for (const k of TRADER_KEYS) economy.upgrades[k] = 0;
    for (const k in (d.economy.upgrades || {})) {
      const v = d.economy.upgrades[k];
      if (typeof v === 'number') economy.upgrades[k] = v;
    }
    prestigeLevel = d.prestigeLevel || 0;
    // Компенсация за удалённый узел regeneration: возвращаем вишни
    // (среднее по бывшему costTable 1+2+2 = 5 за 3 ур. → 2/ур.) и
    // обнуляем поле, чтобы оно не висело в economy.upgrades.
    {
      const _regenLvl = (d.economy.upgrades && d.economy.upgrades.regeneration) || 0;
      if (_regenLvl > 0) {
        economy.cherries += _regenLvl * 2;
        d.economy.upgrades.regeneration = 0;
      }
    }
    // Компенсация за удалённый узел crystallize: возвращаем вишни
    // по бывшей costTable [2, 3, 4]. Накопленные суммы: 0, 2, 5, 9.
    {
      const _crystalLvl = (d.economy.upgrades && d.economy.upgrades.crystallize) || 0;
      if (_crystalLvl > 0) {
        const _refundByLvl = [0, 2, 5, 9];
        economy.cherries += _refundByLvl[Math.min(3, _crystalLvl)];
        d.economy.upgrades.crystallize = 0;
      }
    }
    Object.assign(stats, d.stats || {});
    for (const qid in (d.quests || {})) if (questState[qid]) questState[qid].completed = !!d.quests[qid];
    if (d.settings) {
      settings.aimAssist = !!d.settings.aimAssist;
      settings.fewerClouds = !!d.settings.fewerClouds;
      settings.fewerDebris = !!d.settings.fewerDebris;
      settings.showFPS = !!d.settings.showFPS;
      settings.graphicsQuality = d.settings.graphicsQuality || 'auto';
      settings.shakeEnabled = d.settings.shakeEnabled !== false;
      window._pendingAudioSettings = {
        soundOn: d.settings.soundOn !== false,
        volume: Math.max(0, Math.min(1, d.settings.volume ?? 0.32)),
        musicOn: d.settings.musicOn !== false,
        musicVolume: Math.max(0, Math.min(1, d.settings.musicVolume ?? 0.35)),
      };
    }
    window._pendingWorld = d.version >= 2 ? {
      groundY: typeof d.groundY === 'number' ? d.groundY : null,
      wave:         d.wave         || null,
      tower:        d.tower        || null,
      cherryState:  d.cherryState  || null,
      treeState:    Array.isArray(d.treeState) ? d.treeState : null,
      unitState:    d.unitState    || null,
      resources:    d.resources    || null,
      victoryState: d.victoryState || null,
      kingState:    d.kingState    || null,
      traderState:  d.traderState  || null,
      bossSpawned:  !!d.bossSpawned,
      bossState:    d.bossState    || null,
    } : null;
    log('Сохранение загружено');
    return true;
  } catch(e) { log('Load error: ' + e.message); return false; }
}

function wipeSave() { try { localStorage.removeItem(SAVE_KEY); } catch(e) {} }

const optSound = document.getElementById('optSound');
const optVolume = document.getElementById('optVolume');
const optMusic    = document.getElementById('optMusic');
const optMusicVol = document.getElementById('optMusicVol');

document.getElementById('optShake').addEventListener('change', e => {
  settings.shakeEnabled = e.target.checked;
  saveGame();
});
