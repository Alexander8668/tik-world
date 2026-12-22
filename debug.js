/* debug.js — Tik World debug menu.
   Подключение: <script src="debug.js"></script> в конце index.html.
   Удаление: убрать эту строку — и весь debug исчезнет. */

(function () {
'use strict';

const DEBUG_HTML = `
<div class="modal" id="debugModal">
  <div class="modal-content dbg" id="debugContent">
    <div class="modal-header" id="debugHeader"><span>🐞 Debug</span>
      <button class="modal-close no-drag" id="debugClose">×</button></div>
    <div class="modal-body">
      <div class="dbg-section"><b>Ресурсы +10000:</b><br>
        <button class="dbg-btn" onclick="dbgAdd('shards',10000)">+10000 ◆</button>
        <button class="dbg-btn" onclick="dbgAdd('gold',10000)">+10000 ◉</button>
        <button class="dbg-btn" onclick="dbgAdd('cherries',100)">+100 🍒</button>
      </div>
      <div class="dbg-section"><b>Престиж: <span id="dbgPrestigeVal">0</span></b><br>
        <button class="dbg-btn" onclick="dbgPrestige(-1)">−1</button>
        <button class="dbg-btn" onclick="dbgPrestige(1)">+1</button>
        <button class="dbg-btn" onclick="dbgPrestige(5)">+5</button>
        <button class="dbg-btn" onclick="dbgPrestige(0)">Reset</button>
      </div>
      <div class="dbg-section"><b>Скорость игры: <span id="dbgSpeedVal">1</span>×</b><br>
        <button class="dbg-btn" onclick="dbgSpeed(1)">×1</button>
        <button class="dbg-btn" onclick="dbgSpeed(2)">×2</button>
        <button class="dbg-btn" onclick="dbgSpeed(5)">×5</button>
        <button class="dbg-btn" onclick="dbgSpeed(10)">×10</button>
      </div>
      <div class="dbg-section"><b>🌳 Древо:</b><br>
        <button class="dbg-btn" onclick="dbgUnlockAllSkills()">✅ Открыть всё древо</button>
        <button class="dbg-btn" onclick="dbgMaxAllSkills()">🔥 Все макс. уровни</button>
        <button class="dbg-btn" onclick="dbgLockAllSkills()">🔒 Сбросить древо</button>
        <button class="dbg-btn" onclick="if(window.dbgOpenTreeEditor)dbgOpenTreeEditor()">🌳 Настройка дерева</button>
        <button class="dbg-btn" onclick="if(window.dbgOpenSkillCostEditor)dbgOpenSkillCostEditor()">💰 Цены/престиж навыков</button>
      </div>
      <div class="dbg-section"><b>⚔ Волна:</b><br>
        <input type="number" id="dbgWaveNum" min="0" max="999" value="10"
               style="width:70px;font-size:11px;padding:3px 6px;border-radius:5px;
                      border:1px solid #ccc;margin-right:6px;">
        <button class="dbg-btn" onclick="dbgStartWave(+document.getElementById('dbgWaveNum').value)">▶ Запустить волну</button>
        <br>
        <button class="dbg-btn" onclick="dbgStartWave(wave.num + 1)">▶ Следующая (+1)</button>
        <button class="dbg-btn" onclick="dbgStartWave(10)">Волна 10</button>
        <button class="dbg-btn" onclick="dbgStartWave(20)">Волна 20</button>
        <button class="dbg-btn" onclick="dbgStartWave(30)">Волна 30</button>
        <button class="dbg-btn" onclick="dbgStartWave(50)">Волна 50</button>
        <button class="dbg-btn" onclick="dbgSpawnBoss()">👹 Спавн босса</button>
      </div>
      <div class="dbg-section"><b>🎯 Тест-босс (полигон):</b><br>
        <button class="dbg-btn" onclick="dbgSpawnTestBoss()">▶ Спавн тест-босса</button>
        <button class="dbg-btn" onclick="dbgDespawnTestBoss()">✕ Убрать</button>
        <br>
        <label style="font-size:11px;display:flex;gap:5px;align-items:center;margin:3px 0;">
          <input type="checkbox" id="dbgTestAuto"> Автоогонь</label>
        <div style="font-size:10px;opacity:0.65;margin-top:4px;">
          ЛКМ по оружию — одиночный · ПКМ — автоогонь.<br>
          Во время теста держи игру на паузе (пробел), иначе обычный босс
          перезапишет мишень при подъёме короля.</div>
        <div id="dbgTestWeapons"
             style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px;"></div>
      </div>
      <div class="dbg-section"><b>🎬 Фоновое событие:</b><br>
        <button class="dbg-btn" onclick="dbgStartBgScene()">🏗 Стройка на холме</button>
        <button class="dbg-btn" onclick="dbgBgSceneSkipToBoss()">⚡ Сразу Армагеддон</button>
      </div>
      <div class="dbg-section"><b>Визуализация:</b><br>
        <label style="font-size:11px;display:flex;gap:5px;align-items:center;margin:3px 0;">
          <input type="checkbox" id="dbgHitbox"> Hit-boxes</label>
        <label style="font-size:11px;display:flex;gap:5px;align-items:center;margin:3px 0;">
          <input type="checkbox" id="dbgPlan"> План башни</label>
        <label style="font-size:11px;display:flex;gap:5px;align-items:center;margin:3px 0;">
          <input type="checkbox" id="dbgLog"> Логи в консоль</label>
      </div>
      <div class="dbg-section"><b>Действия:</b><br>
        <button class="dbg-btn" onclick="dbgBuildTower()">🏗 Построить башню</button>
        <button class="dbg-btn" onclick="dbgHireAll()">👥 Нанять всех тиков</button>
        <button class="dbg-btn" onclick="dbgClearEnemies()">Убить всех</button>
        <button class="dbg-btn" onclick="dbgKillBoss()">Убить босса</button>
        <button class="dbg-btn" onclick="dbgGiveCherry()">Дать вишенку</button>
        <button class="dbg-btn" onclick="dbgRebuild()">Пересоздать</button>
        <button class="dbg-btn" onclick="dbgHealAll()">Починить</button>
        <button class="dbg-btn" onclick="dbgFillSawmill()">Залить ресурсы</button>
        <button class="dbg-btn" onclick="dbgResetUpgrades()">Сброс апгрейдов</button>
        <button class="dbg-btn" onclick="dbgPrint()">Логировать</button>
      </div>
      <div class="dbg-section"><b>📊 Состояние мира:</b>
        <div id="dbgStats" style="font:11px/1.5 monospace;background:#f8f8fc;
             padding:8px 10px;border-radius:6px;border:1px solid #ddd;
             white-space:pre;color:#333;"></div>
      </div>
      <div class="dbg-section"><b>Лог:</b>
        <div class="dbg-log" id="dbgLog"></div>
      </div>
    </div>
  </div>
</div>
`;

function boot() {
  const holder = document.createElement('div');
  holder.innerHTML = DEBUG_HTML;
  document.body.appendChild(holder.firstElementChild);

  const debugModalEl  = document.getElementById('debugModal');
  const debugHeaderEl = document.getElementById('debugHeader');
  const debugBtn      = document.getElementById('debugBtn');

  // Показываем кнопку сразу — раз файл подключён, debug доступен
  debugBtn.classList.add('shown');

  debugBtn.addEventListener('click', () => {
    debugModalEl.classList.add('shown');
    log('Debug открыт');
    const el = document.getElementById('dbgLog');
    if (el) {
      el.textContent = dbgLogs.length > 0 ? dbgLogs.slice(-40).join('\n') : '(пока пусто)';
      el.scrollTop = el.scrollHeight;
    }
  });



  // Закрытие: единственный листенер. Раньше × не работал — листенер отсутствовал
  // (при удалении дубля в прошлом патче зацепили и первый).
  document.getElementById('debugClose').addEventListener('click',
    () => debugModalEl.classList.remove('shown'));

  // Прозрачный фон: .modal по умолчанию затемняет экран (rgba(20,20,30,.55)),
  // для debug-панели это лишнее — она «висит» поверх игры. Клики по области
  // вне .modal-content всё равно поглощаются модалкой.
  debugModalEl.style.background = 'transparent';

  document.getElementById('dbgHitbox').addEventListener('change', e => settings.showHitbox = e.target.checked);
  document.getElementById('dbgPlan').addEventListener('change',  e => settings.showPlan   = e.target.checked);
  document.getElementById('dbgLog').addEventListener('change',   e => settings.debugLog   = e.target.checked);

  // Перетаскивание панели
  (function makeDraggable() {
    let isDown = false, sx = 0, sy = 0, ox = 0, oy = 0;
    debugHeaderEl.addEventListener('mousedown', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      isDown = true;
      const content = debugModalEl.querySelector('.modal-content');
      const rect = content.getBoundingClientRect();
      ox = rect.left; oy = rect.top;
      sx = e.clientX; sy = e.clientY;
      content.style.left = ox + 'px';
      content.style.top  = oy + 'px';
      content.style.right = 'auto';
      content.style.transform = 'none';
      content.style.position = 'fixed';
      e.preventDefault();
    });
    window.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      const content = debugModalEl.querySelector('.modal-content');
      content.style.left = (ox + e.clientX - sx) + 'px';
      content.style.top  = (oy + e.clientY - sy) + 'px';
    });
    window.addEventListener('mouseup', () => { isDown = false; });
  })();

  // Живая статистика
  setInterval(() => {
    const el = document.getElementById('dbgStats');
    if (!el) return;
    if (!debugModalEl.classList.contains('shown')) return;
    el.textContent = [
      `FPS:       ${Math.round(lastFps)}`,
      `Стиков:    ${sticks.length}`,
      `Деревьев:  ${trees.length}`,
      `Тиков:     ${tiks.length}`,
      `Установл.: ${installed.size}/${plan.length}`,
      `Волна:     #${wave.num}  ${wave.active ? 'боевая' : 'перерыв ' + Math.ceil(wave.countdown / 60) + 'с'}`,
      `Врагов:    ${triangles.length}`,
      `Обломков:  ${scraps.length}`,
      `Снарядов:  ${bullets.length + bossBullets.length + playerProjectiles.length}`,
      `Босс:      ${boss && boss.alive ? boss.name : '—'}`,
      `Король:    ${king ? king.state + (king.hasCherry ? ' 🍒' : '') : '—'}`,
      `Престиж:   ${prestigeLevel}`,
      `◆${Math.floor(economy.shards)} ◉${Math.floor(economy.gold)} 🍒${economy.cherries}`,
    ].join('\n');
  }, 500);

  // Автообновление лога
  setInterval(() => {
    const el = document.getElementById('dbgLog');
    if (!el) return;
    if (dbgLogs.length === 0) { el.textContent = '(пока пусто)'; return; }
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
    el.textContent = dbgLogs.slice(-40).join('\n');
    if (atBottom) el.scrollTop = el.scrollHeight;
  }, 1000);

  // Кнопки оружия тест-босса (создаются после того, как HTML уже в DOM).
  if (typeof _buildTestWeapons === 'function') _buildTestWeapons();
  const _autoEl = document.getElementById('dbgTestAuto');
  if (_autoEl) _autoEl.addEventListener('change', (e) => {
    if (boss && boss.variant === 'debug_target') {
      boss.autoFire = !!e.target.checked;
      boss._autoFireTimer = 0;
    } else {
      // Без цели — сразу снять галку, чтобы не висела «включённой».
      e.target.checked = false;
    }
  });
}

if (document.readyState === 'loading')
  document.addEventListener('DOMContentLoaded', boot);
else
  setTimeout(boot, 0);

/* ── Тест-босс-полигон ────────────────────────────────────────────
 * Бессмертная мишень + выбор оружия для проверки защиты башни.
 * Всё в этом IIFE: удаление <script src="debug.js"> полностью убирает
 * функционал из игры. makeBossByVariant про 'debug_target' не знает —
 * если сейв случайно сохранит variant:'debug_target', fallback на Boss.
 * ----------------------------------------------------------------- */
const _TEST_WEAPONS = {
  bullet: { label: 'BossBullet', fire(self) {
    const t = pickRandomInstalled();
    if (!t) return;
    const dx = t.sx - self.x, dy = t.sy - self.y;
    const d = Math.sqrt(dx*dx + dy*dy) || 1;
    bossBullets.push(new BossBullet(self.x, self.y, dx/d*5, dy/d*5));
  }},
  rocket: { label: 'RocketBullet', fire(self) {
    const t = pickRandomInstalled();
    if (!t) return;
    bossBullets.push(new RocketBullet(self.x, self.y, t));
  }},
  minirocket: { label: 'MiniRocket', fire(self) {
    const t = pickRandomInstalled();
    if (!t) return;
    bossBullets.push(new MiniRocket(self.x, self.y, t));
  }},
  meteor: { label: 'MeteorBullet', fire(self) {
    const t = pickRandomInstalled();
    if (!t) return;
    bossBullets.push(new MeteorBullet(t.sx + (Math.random()-0.5)*40, t.sy));
  }},
  titan: { label: 'TitanMeteor ×3', fire(self) {
    const targets = [...installed.values()];
    if (targets.length === 0) return;
    for (let i = 0; i < 3; i++) {
      const t = targets[Math.floor(Math.random() * targets.length)];
      bossBullets.push(new MeteorBullet(t.sx + (Math.random()-0.5)*40, t.sy));
    }
  }},
  laser: { label: 'Laser (луч)', fire(self) {
    const t = pickRandomInstalled();
    if (!t) return;
    bossExplosions.push({ x: self.x, y: self.y, born: NOW, r: 32,
                          isLaser: true, toX: t.sx, toY: t.sy });
    for (const stick of installed.values()) {
      const dist = distPointToLine(stick.sx, stick.sy, self.x, self.y, t.sx, t.sy);
      if (dist < 28) damageStick(stick, 0, 0);
    }
  }},
  flare: { label: 'Flare (24-way)', fire(self) {
    const n = 24;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      bossBullets.push(new BossBullet(self.x, self.y, Math.cos(a)*5.5, Math.sin(a)*5.5));
    }
    bossExplosions.push({ x: self.x, y: self.y, born: NOW, r: 90 });
  }},
  rift: { label: 'Rift (аномалия)', fire(self) {
    const targets = [...installed.values()];
    if (targets.length === 0) return;
    let minX = Infinity, maxX = -Infinity;
    for (const s of targets) { if (s.sx < minX) minX = s.sx; if (s.sx > maxX) maxX = s.sx; }
    const cx = (minX + maxX) / 2;
    for (const s of installed.values()) {
      if (Math.abs(s.sx - cx) < 40) damageStick(s, 0, 0);
    }
    bossExplosions.push({ x: cx, y: GROUND_Y - 100, born: NOW, r: 70 });
  }},
  kamikaze: { label: 'Kamikaze-AOE', fire(self) {
    const _px = self.x, _py = self.y, R2 = 80 * 80;
    for (const s of installed.values()) {
      const dx = s.sx - _px, dy = s.sy - _py;
      if (dx*dx + dy*dy < R2) damageStick(s, 0, 0);
    }
    bossExplosions.push({ x: _px, y: _py, born: NOW, r: 80 });
  }},
};

class DebugTargetBoss extends Boss {
  constructor() {
    super();
    this.variant = 'debug_target';
    this.name = '🎯 ТЕСТ-МИШЕНЬ';
    this.sides = 6;
    this.r = 30;
    this.maxHp = 1e9;
    this.hp = 1e9;
    this.glowColor = '80,200,80';
    this.bodyColor = '#1a3a1a';
    this.bodyColorHit = '#50ff50';
    this.rotSpeed = 0.005;
    this.bobPhase = 0;
    // Позиция слева от башни на уровне её середины: видно и мишень, и
    // результат попаданий. Fallback — если башня ещё не построена.
    const targets = [...installed.values()];
    if (targets.length > 0) {
      let minX = Infinity;
      for (const s of targets) if (s.sx < minX) minX = s.sx;
      this.x = minX - 180;
    } else {
      this.x = BUILD.centerX - 250;
    }
    this.y = yAt(Math.max(1, Math.floor(BUILD_CONFIG.floors / 2)));
    this.baseY = this.y;
    this.currentWeapon = 'bullet';
    this.autoFire = false;
    this.autoFireDelay = 30;
    this._autoFireTimer = 0;
    // WARN: getter-only hp — immune против Bullet.update/PlayerProjectile.update,
    // которые делают `boss.hp -= dmg; if (boss.hp <= 0) killBoss();`.
    // Без этого damage-код мог бы «убить» мишень через killBoss() → alive=false
    // → loop обнулит boss. Практически недостижимо (1e9 HP), но defineProperty
    // гарантирует независимость от урона.
    try {
      Object.defineProperty(this, 'hp', {
        get() { return 1e9; },
        set(_v) { /* ignore */ },
        configurable: true,
      });
    } catch (_) {}
  }
  update() {
    // Базовая проверка hp<=0 → alive=false переопределена — не умирает.
    this.rot += this.rotSpeed;
    this.bobPhase += 0.02;
    this.y = this.baseY + Math.sin(this.bobPhase) * 8;
    if (this.autoFire) {
      this._autoFireTimer--;
      if (this._autoFireTimer <= 0) {
        const w = _TEST_WEAPONS[this.currentWeapon];
        if (w) w.fire(this);
        this._autoFireTimer = this.autoFireDelay;
      }
    }
  }
  draw() {
    const _t = NOW / 400;
    ctx.save();
    if (!this._auraGrad) {
      const g = ctx.createRadialGradient(0, 0, this.r*0.5, 0, 0, this.r*2.2);
      g.addColorStop(0, 'rgba(80,255,80,0.28)');
      g.addColorStop(1, 'rgba(80,255,80,0)');
      this._auraGrad = g;
    }
    ctx.fillStyle = this._auraGrad;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r*2.2, 0, Math.PI*2); ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r * (1 + i*0.4) + Math.sin(_t + i)*2, 0, Math.PI*2);
      ctx.strokeStyle = i === 0 ? '#50ff50' : `rgba(80,255,80,${0.5 - i*0.15})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r*0.4, 0, Math.PI*2);
    ctx.fillStyle = '#50ff50'; ctx.fill();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(80,255,80,0.9)';
    ctx.fillText(this.name, this.x, this.y - this.r - 10);
    const _wpn = _TEST_WEAPONS[this.currentWeapon];
    ctx.fillStyle = 'rgba(180,255,180,0.75)';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText((this.autoFire ? '🔥 ' : '') + (_wpn ? _wpn.label : this.currentWeapon),
                 this.x, this.y - this.r - 24);
    ctx.textAlign = 'start';
    ctx.restore();
  }
  // Стандартный HP-bar (1e9/1e9) неинформативен — индикатор «жив» это и есть
  // круги-мишень. Оставляем пустым.
  drawHPBar() {}
}

function _refreshTestWeaponActive() {
  const holder = document.getElementById('dbgTestWeapons');
  if (!holder) return;
  const isTarget = boss && boss.variant === 'debug_target';
  const cur = isTarget ? boss.currentWeapon : null;
  for (const btn of holder.querySelectorAll('[data-wpn]')) {
    const _on = btn.dataset.wpn === cur;
    btn.classList.toggle('active', _on);
    btn.style.background = _on ? '#2a5a3a' : '';
    btn.style.color = _on ? '#8f8' : '';
  }
  const _a = document.getElementById('dbgTestAuto');
  if (_a) _a.checked = !!(isTarget && boss.autoFire);
}

function _buildTestWeapons() {
  const holder = document.getElementById('dbgTestWeapons');
  if (!holder) return;
  holder.innerHTML = '';
  for (const key in _TEST_WEAPONS) {
    const w = _TEST_WEAPONS[key];
    const btn = document.createElement('button');
    btn.className = 'dbg-btn';
    btn.textContent = w.label;
    btn.dataset.wpn = key;
    btn.style.fontSize = '10px';
    btn.style.padding = '4px 6px';
    btn.style.textAlign = 'left';
    btn.style.cursor = 'pointer';
    // ЛКМ: назначить + одиночный залп.
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (!boss || boss.variant !== 'debug_target') { log('Сначала спавн тест-босса'); return; }
      boss.currentWeapon = key;
      boss.autoFire = false;
      boss._autoFireTimer = 0;
      w.fire(boss);
      _refreshTestWeaponActive();
    });
    // ПКМ: назначить + автоогонь.
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!boss || boss.variant !== 'debug_target') { log('Сначала спавн тест-босса'); return; }
      boss.currentWeapon = key;
      boss.autoFire = true;
      boss._autoFireTimer = 0;
      _refreshTestWeaponActive();
    });
    holder.appendChild(btn);
  }
}

window.dbgSpawnTestBoss = function () {
  if (boss && boss.alive) { boss.alive = false; }
  boss = new DebugTargetBoss();
  bossSpawnedForThisClimb = true;
  log(`🎯 Тест-босс заспавнен (HP ${boss.maxHp})`);
  _refreshTestWeaponActive();
};

window.dbgDespawnTestBoss = function () {
  if (boss && boss.variant === 'debug_target') {
    boss.alive = false;
    boss = null;
    bossSpawnedForThisClimb = false;
    log('Тест-босс убран');
    _refreshTestWeaponActive();
  }
};

/* ── debug actions ─────────────────────────────────────────── */

window.dbgAdd = function (key, n) {
  economy[key] += n;
  log(`+${n} ${key}`);
  updateCurrencyUI();
  if (document.getElementById('treeModal').classList.contains('shown')) updateTreeUI();
};

window.dbgSpeed = function (n) {
  dbgSpeedMul = n;
  document.getElementById('dbgSpeedVal').textContent = n;
  log(`Скорость ×${n}`);
};

window.dbgPrestige = function (n) {
  prestigeLevel = (n === 0) ? 0 : Math.max(0, prestigeLevel + n);
  document.getElementById('dbgPrestigeVal').textContent = prestigeLevel;
  log(`Престиж → ${prestigeLevel}`);
};

window.dbgBuildTower = function () {
  for (let i = 0; i < plan.length; i++) {
    if (installed.has(i)) continue;
    const slot = plan[i];
    const s = new Stick(slot.x, slot.y, slot.angle, {
      length: slot.length,
      thickness: slot.type === 'd' ? 3.5 : (slot.type === 'b' ? 3 : 4)
    });
    s.setStatic(slot.x, slot.y, slot.angle);
    s.location = 'installed';
    s.planIdx = i;
    s.hasNail = true;
    s.reinforced = economy.upgrades.reinforcedBeams || 0;
    s.maxHp = 1 + (economy.upgrades.stickHp||0) + (economy.upgrades.sturdyBuild||0)
            + 2 * (economy.upgrades.reinforcedBeams||0);
    s.hp = s.maxHp;
    installed.set(i, s);
    sticks.push(s);
  }
  reserved.clear();
  log(`Башня построена (${installed.size}/${plan.length})`);
};

window.dbgHireAll = function () {
  // Спавн до effectiveMax для каждого hire-типа, чей unlock открыт.
  // Голда/стоимость игнорируются — debug. Без unlock (sniper/foreman/
  // engineer) не спавним: иначе они попадут в tiks без апгрейда, что
  // рассинхронит UI торговца (locked-items) и поведение тиков, хотя
  // технически работать будут.
  let n = 0;
  for (const key of TRADER_KEYS) {
    const u = TRADER_ITEMS[key];
    if (!u || u.kind !== 'hire') continue;
    if (!isTraderItemUnlocked(key)) continue;
    const max = effectiveMax(key);
    while ((economy.upgrades[key] || 0) < max) {
      economy.upgrades[key] = (economy.upgrades[key] || 0) + 1;
      tiks.push(new Tik(u.role, 260 + Math.random() * 160, GROUND_Y - 3));
      n++;
    }
  }
  log(`👥 Нанято тиков: ${n}`);
  updateTraderUI();
  updateCurrencyUI();
};

window.dbgClearEnemies = function () {
  for (const t of triangles) t.alive = false;
  triangles.length = 0;
  bossBullets.length = 0;
  log('Враги очищены');
};

window.dbgKillBoss = function () {
  if (boss) { boss.hp = 0; killBoss(); log('Босс убит'); }
  else log('Нет босса');
};

window.dbgGiveCherry = function () {
  if (king) {
    king.hasCherry = true;
    cherry.collected = true;
    king.state = 'returning';
    log('Вишенка в руках короля');
  }
};

window.dbgRebuild = function () { init(true); log('Башня пересоздана'); };

window.dbgHealAll = function () {
  for (const s of installed.values()) { s.hp = s.maxHp; s.damageFlash = 0; }
  log('Балки починены');
};

window.dbgFillSawmill = function () {
  sawmill.sticksByType = { pine: 15, oak: 15, birch: 15 };
  forge.scrap = 25;
  forge.nails = 15;
  MINE.ore = 20;
  log('Ресурсы залиты');
};

window.dbgResetUpgrades = function () {
  const hadTowerWidth = economy.upgrades.towerWidth || 0;
  for (const node of SKILL_TREE.nodes) economy.upgrades[node.id] = 0;
  for (const k of TRADER_KEYS) economy.upgrades[k] = 0;
  log('Апгрейды сброшены');
  updateTreeUI();
  updateCurrencyUI();
  if (hadTowerWidth > 0 && (economy.upgrades.towerWidth || 0) === 0) {
    setTimeout(() => expandTower(), 100);
  }
};

window.dbgPrint = function () {
  log(`Стиков:${sticks.length} Установлено:${installed.size}/${plan.length} Тиков:${tiks.length}`);
  log(`◆${Math.floor(economy.shards)} ◉${Math.floor(economy.gold)} 🍒${economy.cherries}`);
  log(`Престиж: ${prestigeLevel}, колонн: ${BUILD_CONFIG.baseCols}, руда: ${MINE.ore}`);
};

window.dbgUnlockAllSkills = function () {
  const sorted = [...SKILL_TREE.nodes].sort(
    (a, b) => (a.prereq || []).length - (b.prereq || []).length);
  let bought = 0, pass = 0;
  while (pass < 10) {
    pass++;
    let any = false;
    for (const node of sorted) {
      if ((economy.upgrades[node.id] || 0) >= 1) continue;
      if (node.reqPrestige && prestigeLevel < node.reqPrestige) continue;
      if (node.prereq && node.prereq.length > 0) {
        let ok = false;
        for (const pid of node.prereq) {
          if ((economy.upgrades[pid] || 0) >= 1) { ok = true; break; }
        }
        if (!ok) continue;
      }
      economy.upgrades[node.id] = 1;
      bought++;
      any = true;
    }
    if (!any) break;
  }
  log(`🌳 Открыто узлов: ${bought}`);
  updateTreeUI();
  updateCurrencyUI();
};

window.dbgMaxAllSkills = function () {
  for (const node of SKILL_TREE.nodes) {
    if (node.reqPrestige && prestigeLevel < node.reqPrestige) continue;
    economy.upgrades[node.id] = node.max;
  }
  log('🔥 Все узлы прокачаны до максимума');
  updateTreeUI();
  updateCurrencyUI();
  for (const s of installed.values()) {
    s.maxHp = 1 + (economy.upgrades.stickHp||0) + (economy.upgrades.sturdyBuild||0)
            + 2 * (economy.upgrades.reinforcedBeams||0);
    s.hp = s.maxHp;
    s.reinforced = economy.upgrades.reinforcedBeams || 0;
  }
  if ((economy.upgrades.unlockAim || 0) > 0)
    document.getElementById('aimBtn').style.display = '';
  if ((economy.upgrades.timeSpeed || 0) > 0)
    document.getElementById('timeSpeedBtn').style.display = '';
  if ((economy.upgrades.kingLift || 0) > 0) {
    document.getElementById('liftSlowBtn').style.display = '';
    document.getElementById('liftFastBtn').style.display = '';
  }
};

window.dbgLockAllSkills = function () {
  const hadTowerWidth = economy.upgrades.towerWidth || 0;
  for (const node of SKILL_TREE.nodes) economy.upgrades[node.id] = 0;
  for (const k of TRADER_KEYS) economy.upgrades[k] = 0;
  log('🔒 Древо сброшено');
  updateTreeUI();
  updateCurrencyUI();
  if (hadTowerWidth > 0 && (economy.upgrades.towerWidth || 0) === 0) {
    setTimeout(() => expandTower(), 100);
  }
};

window.dbgStartWave = function (n) {
  n = Math.max(0, Math.min(999, Math.floor(n)));
  for (const t of triangles) t.alive = false;
  triangles.length = 0;
  bossBullets.length = 0;
  wave.active = false;
  wave.num = n;
  wave.countdown = 1;
  wave.toSpawn = 0;
  wave.spawnDelay = 0;
  wave.miniBossQueued = false;
  log(`⚔ Принудительный старт: волна #${n}`);
  wave.active = true;
  const cycle = Math.floor(wave.num / 10);
  if (wave.num % 10 === 0) {
    wave.toSpawn = Math.min(15, 6 + Math.floor(wave.num * 0.4));
  } else if (wave.num % 5 === 0 && prestigeLevel >= 4) {
    wave.toSpawn = Math.min(6, 3 + Math.floor(wave.num * 0.15));
    wave.miniBossQueued = true;
  } else {
    wave.toSpawn = Math.min(8 + cycle * 3,
      2 + Math.floor(Math.random() * 2) + Math.floor(wave.num * 0.35));
  }
  wave.spawnDelay = 0;
};

window.dbgSpawnBoss = function () {
  if (boss && boss.alive) { boss.hp = 0; boss.alive = false; }
  boss = makeBoss();
  log(`👹 Спавн босса: ${boss.name}`);
};

window.dbgStartBgScene = function () {
  bgScene.state = 'building';
  bgScene.timer = 6800;
  bgScene.buildProgress = 0;
  bgScene.bossAlpha = 0;
  bgScene.bossRot = 0;
  bgScene.debris = [];
  bgScene.flash = 0;
  bgScene._tower = null;
  log('🎬 Фон: стройка запущена');
};

window.dbgBgSceneSkipToBoss = function () {
  bgScene.state = 'boss_in';
  bgScene.timer = 150;
  bgScene.buildProgress = 1;
  bgScene.bossAlpha = 0;
  bgScene.bossRot = 0;
  bgScene.debris = [];
  bgScene.flash = 0;
  log('🎬 Фоновое событие: пропуск к Армагеддону');
};

/* ── Редактор дерева навыков ──────────────────────────────────── */
window.dbgOpenTreeEditor = function () {
  let ed = document.getElementById('dbgTreeEditor');
  if (ed) { ed.style.display = 'flex'; return; }

  const NS = 'http://www.w3.org/2000/svg';
  const BC = {
    wood: '#2a8a4a', mine: '#a06030', build: '#3a7acc',
    combat: '#c84040', king: '#8a50b0', econ: '#d4a020',
  };
  // Размеры карточек — точно как в игре (.tree-node 78×58 из style.css).
  // SCALE = 1: координаты в редакторе = игровые координаты 1:1.
  // WYSIWYG: расставил в редакторе — получил то же в игре. Если нужно
  // визуально крупнее — крути колесо мыши (zoom не влияет на координаты).
  //
  // Раньше было CARD_W=120, SCALE=1.5. Горизонтально работало (120/1.5≈78),
  // а вертикально ломалось: CARD_H=58 в обоих, а позиции делились на 1.5 →
  // игра выглядела сжатой по Y в 1.5 раза. Отсюда «теснее, чем в редакторе».
  const CARD_W = 78, CARD_H = 58;
  const SCALE = 1;
  const CANVAS_W = 4600, CANVAS_H = 4600;

  ed = document.createElement('div');
  ed.id = 'dbgTreeEditor';
  ed.style.cssText = `
    position: fixed; inset: 0; background: #0f0f1a;
    z-index: 9999999; display: flex; flex-direction: column;
    font-family: system-ui, sans-serif; color: #eee;
  `;
  ed.innerHTML = `
    <div style="padding: 8px 14px; background: #1a1a2a; border-bottom: 1px solid #333;
                display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
      <b style="font-size: 14px;">🌳 Редактор дерева навыков</b>
      <span style="font-size: 11px; opacity: 0.7;">
        Тяни = двигать · Shift+клик по другому = сделать его родителем выбранного · клик по чипу в узле = удалить родителя
      </span>
      <div style="margin-left: auto; display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
        <div style="display: flex; gap: 4px; align-items: center;">
          <span style="font-size: 10px; opacity: 0.6;">Цвета веток:</span>
          <input type="color" data-branch="wood"   title="wood"   style="width:24px;height:20px;padding:0;border:1px solid #444;border-radius:3px;background:transparent;cursor:pointer;">
          <input type="color" data-branch="mine"   title="mine"   style="width:24px;height:20px;padding:0;border:1px solid #444;border-radius:3px;background:transparent;cursor:pointer;">
          <input type="color" data-branch="build"  title="build"  style="width:24px;height:20px;padding:0;border:1px solid #444;border-radius:3px;background:transparent;cursor:pointer;">
          <input type="color" data-branch="combat" title="combat" style="width:24px;height:20px;padding:0;border:1px solid #444;border-radius:3px;background:transparent;cursor:pointer;">
          <input type="color" data-branch="king"   title="king"   style="width:24px;height:20px;padding:0;border:1px solid #444;border-radius:3px;background:transparent;cursor:pointer;">
          <input type="color" data-branch="econ"   title="econ"   style="width:24px;height:20px;padding:0;border:1px solid #444;border-radius:3px;background:transparent;cursor:pointer;">
          <span style="font-size:10px;opacity:0.5;margin-left:6px;">узел:</span>
          <input type="color" id="dbgTE-nodeColor" title="индивидуальный цвет выбранного узла" disabled style="width:24px;height:20px;padding:0;border:1px solid #444;border-radius:3px;background:transparent;cursor:pointer;">
          <button id="dbgTE-nodeColorReset" title="Сбросить к цвету ветки" style="padding:2px 5px;font-size:10px;background:#555;color:#fff;border:0;border-radius:3px;cursor:pointer;">↺</button>
          <span style="font-size:10px;opacity:0.5;margin-left:6px;">ветка:</span>
          <select id="dbgTE-nodeBranch" disabled title="Явно отнести узел к ветке" style="font-size:11px;padding:2px 4px;background:#222;color:#eee;border:1px solid #444;border-radius:3px;cursor:pointer;">
            <option value="">— авто —</option>
            <option value="wood">wood</option>
            <option value="mine">mine</option>
            <option value="build">build</option>
            <option value="combat">combat</option>
            <option value="king">king</option>
            <option value="econ">econ</option>
          </select>
        </div>
        <label style="font-size: 11px; display: flex; gap: 5px; align-items: center; cursor: pointer;">
          <input type="checkbox" id="dbgTE-includePos">
          включать позиции
        </label>
        <button id="dbgTE-copy" style="padding: 6px 14px; background: #2a7a4a; color: #fff; border: 0; border-radius: 5px; cursor: pointer; font-weight: 600;">📋 Скопировать конфигурацию</button>
        <button id="dbgTE-import" style="padding: 6px 12px; background: #2a5a7a; color: #fff; border: 0; border-radius: 5px; cursor: pointer;">📥 Импорт</button>
        <button id="dbgTE-apply" style="padding: 6px 12px; background: #1a5a3a; color: #fff; border: 0; border-radius: 5px; cursor: pointer; font-weight: 600;">💾 Применить к игре</button>
        <button id="dbgTE-scale-up" title="Растянуть координаты ×1.1 относительно эмблемы. Жми несколько раз для плавного подбора." style="padding: 6px 10px; background: #3a3a5a; color: #fff; border: 0; border-radius: 5px; cursor: pointer;">⤢ ×1.1</button>
        <button id="dbgTE-scale-down" title="Сжать координаты ÷1.1 относительно эмблемы." style="padding: 6px 10px; background: #3a3a5a; color: #fff; border: 0; border-radius: 5px; cursor: pointer;">⤡ ÷1.1</button>
        <button id="dbgTE-viewmode" title="Компактный вид: карточка 78×58 как в игре (WYSIWYG). Подробный: с id/sub/родителями." style="padding: 6px 10px; background: #2a5a3a; color: #fff; border: 0; border-radius: 5px; cursor: pointer;">📐 1:1</button>
        <button id="dbgTE-clear" style="padding: 6px 12px; background: #6a2a2a; color: #fff; border: 0; border-radius: 5px; cursor: pointer;">🗑 Сброс override</button>
        <button id="dbgTE-reset" style="padding: 6px 12px; background: #664422; color: #fff; border: 0; border-radius: 5px; cursor: pointer;">↺ Как в игре</button>
        <button id="dbgTE-auto" title="Удалить positions из override. Связи и цвета сохранятся. Дерево будет строиться автораскладкой по графу — одинаково на всех устройствах." style="padding: 6px 10px; background: #2a5a7a; color: #fff; border: 0; border-radius: 5px; cursor: pointer;">📐 Автораскладка</button>
        <button id="dbgTE-close" style="padding: 6px 12px; background: #444; color: #fff; border: 0; border-radius: 5px; cursor: pointer;">✕ Закрыть</button>
      </div>
    </div>
    <div id="dbgTE-view" style="flex: 1; position: relative; overflow: hidden; background: #0f0f1a;
         background-image: radial-gradient(circle, rgba(80,80,120,0.35) 1px, transparent 1px);
         background-size: 30px 30px;"></div>
    <div id="dbgTE-status" style="padding: 4px 14px; background: #111; font-size: 11px; opacity: 0.65; border-top: 1px solid #333;"></div>
  `;
  document.body.appendChild(ed);

  const view = ed.querySelector('#dbgTE-view');
  const status = ed.querySelector('#dbgTE-status');
  const _pos = _getPositions();
  const actualW = Math.max(2200, Math.round(_pos.W * SCALE) + 300);
  const actualH = Math.max(1600, Math.round(_pos.H * SCALE) + 300);

  const state = { nodes: {}, emblem: null, selection: new Set(),
                  viewMode: 'compact',
                  branchColors: {
                    wood: '#2a8a4a', mine: '#a06030', build: '#3a7acc',
                    combat: '#c84040', king: '#8a50b0', econ: '#d4a020',
                  },
                  nodeColors: {},
                  nodeBranchOverride: {} };
  const _em0 = _pos.emblem || { x: 100, y: 100 };
  state.emblem = { x: _em0.x * SCALE, y: _em0.y * SCALE, el: null };
  for (const n of SKILL_TREE.nodes) {
    const p = _pos.positions.get(n.id) || { x: 100, y: 100 };
    state.nodes[n.id] = {
      id: n.id, name: n.name, branch: n.branch,
      x: p.x * SCALE, y: p.y * SCALE,
      prereq: (_pos.parentsById.get(n.id) || []).slice(),
      sub: n.sub, max: n.max,
      el: null,
    };
  }
  // Цвета из уже сохранённого override — чтобы при повторном открытии
  // редактора color-input'ы показывали актуальное, а не дефолт.
  {
    const _ov0 = (typeof _loadSkillLayoutOverride === 'function')
      ? _loadSkillLayoutOverride() : null;
    if (_ov0) {
      if (_ov0.branchColors && typeof _ov0.branchColors === 'object') {
        for (const br in _ov0.branchColors) {
          if (state.branchColors[br] !== undefined) state.branchColors[br] = _ov0.branchColors[br];
        }
      }
      if (_ov0.nodeColors && typeof _ov0.nodeColors === 'object') {
        for (const id in _ov0.nodeColors) {
          if (state.nodes[id]) state.nodeColors[id] = _ov0.nodeColors[id];
        }
      }
      if (_ov0.nodeBranchOverride && typeof _ov0.nodeBranchOverride === 'object') {
        for (const id in _ov0.nodeBranchOverride) {
          if (state.nodes[id] && _ov0.nodeBranchOverride[id]) {
            state.nodeBranchOverride[id] = _ov0.nodeBranchOverride[id];
          }
        }
      }
    }
  }

  // Обёртка с transform: pan + zoom. У неё фиксированный размер = канвасу;
  // viewport скрывает скроллбары, навигация — только трансформом.
  // zoom=1.5 по умолчанию — визуально просторнее, чем 1:1 (как старый
  // SCALE=1.5). Колесо до zoom=1 — точная WYSIWYG-картина игры.
  const zoomState = { zoom: 1.5, tx: 0, ty: 0 };
  const wrap = document.createElement('div');
  wrap.style.cssText = `position: absolute; left: 0; top: 0; width: ${CANVAS_W}px; height: ${CANVAS_H}px; transform-origin: 0 0;`;
  view.appendChild(wrap);

  function applyView() {
    wrap.style.transform =
      `translate(${zoomState.tx}px, ${zoomState.ty}px) scale(${zoomState.zoom})`;
  }

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', String(CANVAS_W));
  svg.setAttribute('height', String(CANVAS_H));
  svg.style.cssText = `position: absolute; left: 0; top: 0; pointer-events: none;`;
  wrap.appendChild(svg);

  const layer = document.createElement('div');
  layer.style.cssText = `position: absolute; left: 0; top: 0; width: ${CANVAS_W}px; height: ${CANVAS_H}px;`;
  wrap.appendChild(layer);

  let _dragNodes = null, _sx = 0, _sy = 0;
  let _pan = null;
  let _rubber = null;         // { sx, sy, x0, y0, rect }
  let _suppressClick = false;
  view.style.cursor = 'grab';
  view.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const card = e.target.closest('[data-node-id]');
    const isChip = !!e.target.closest('.dbgTE-chip');
    if (!isChip && e.altKey && !e.shiftKey) {
      // Alt — режим выделения.
      if (card) {
        // Alt+клик по узлу: toggle в selection.
        const nodeId = card.dataset.nodeId;
        if (state.selection.has(nodeId)) state.selection.delete(nodeId);
        else state.selection.add(nodeId);
        renderAll();
        _suppressClick = true;
      } else {
        // Alt+пусто: резиновая рамка.
        const vr = view.getBoundingClientRect();
        const rect = document.createElement('div');
        rect.style.cssText =
          'position:absolute;border:1px dashed #7cf;background:rgba(120,200,255,0.12);' +
          'pointer-events:none;z-index:100;';
        view.appendChild(rect);
        _rubber = { sx: e.clientX, sy: e.clientY, x0: e.clientX, y0: e.clientY, rect, vr };
        _suppressClick = true;
      }
      e.preventDefault();
      return;
    }
    if (isChip) return;
    if (e.shiftKey) return;   // shift-клик обрабатывает click-event (parenting)
    if (!card) {
      _pan = { sx: e.clientX, sy: e.clientY, tx0: zoomState.tx, ty0: zoomState.ty };
      view.style.cursor = 'grabbing';
      e.preventDefault();
      return;
    }
    const nodeId = card.dataset.nodeId;
    const n = nodeId === '__emblem__' ? state.emblem : state.nodes[nodeId];
    if (!n) return;
    // Обычный drag: если нода не в selection — выделяем только её, иначе тащим всё.
    if (!state.selection.has(nodeId)) {
      state.selection.clear();
      state.selection.add(nodeId);
      renderAll();
    }
    _dragNodes = [];
    for (const sid of state.selection) {
      const sn = sid === '__emblem__' ? state.emblem : state.nodes[sid];
      if (sn) _dragNodes.push({ node: sn, x0: sn.x, y0: sn.y });
    }
    _sx = e.clientX; _sy = e.clientY;
    e.preventDefault();
  });
  window.addEventListener('mousemove', (e) => {
    if (_rubber) {
      const x1 = e.clientX, y1 = e.clientY;
      const x = Math.min(_rubber.x0, x1) - _rubber.vr.left;
      const y = Math.min(_rubber.y0, y1) - _rubber.vr.top;
      const w = Math.abs(x1 - _rubber.x0);
      const h = Math.abs(y1 - _rubber.y0);
      _rubber.rect.style.left = x + 'px';
      _rubber.rect.style.top  = y + 'px';
      _rubber.rect.style.width  = w + 'px';
      _rubber.rect.style.height = h + 'px';
      return;
    }
    if (_pan) {
      zoomState.tx = _pan.tx0 + (e.clientX - _pan.sx);
      zoomState.ty = _pan.ty0 + (e.clientY - _pan.sy);
      applyView();
      return;
    }
    if (!_dragNodes) return;
    const z = zoomState.zoom || 1;
    const dx = (e.clientX - _sx) / z;
    const dy = (e.clientY - _sy) / z;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) _suppressClick = true;
    for (const d of _dragNodes) {
      d.node.x = d.x0 + dx;
      d.node.y = d.y0 + dy;
    }
    renderAll();
  });
  window.addEventListener('mouseup', () => {
    if (_rubber) {
      // Собираем всех, чьи getBoundingClientRect пересекается с рамкой.
      const rect = _rubber.rect.getBoundingClientRect();
      const hit = (r) =>
        r.right >= rect.left && r.left <= rect.right &&
        r.bottom >= rect.top && r.top <= rect.bottom;
      for (const id in state.nodes) {
        const el = state.nodes[id].el;
        if (!el) continue;
        if (hit(el.getBoundingClientRect())) state.selection.add(id);
      }
      if (state.emblem.el && hit(state.emblem.el.getBoundingClientRect())) {
        state.selection.add('__emblem__');
      }
      _rubber.rect.remove();
      _rubber = null;
      renderAll();
    }
    if (_pan) { _pan = null; view.style.cursor = 'grab'; }
    _dragNodes = null;
    // Сброс флага после того, как браузер отработает синтетический click.
    setTimeout(() => { _suppressClick = false; }, 0);
  });

  // Колесо мыши — зум вокруг курсора. Не даём странице/модалке скроллиться.
  view.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = view.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const oldZ = zoomState.zoom || 1;
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    const newZ = Math.max(0.3, Math.min(3, oldZ * factor));
    if (newZ === oldZ) return;
    // Точка под курсором должна остаться на месте:
    //   mx = tx + newZ * localX  →  localX = (mx - tx) / oldZ
    //   newTx = mx - localX * newZ = mx - (mx - tx) * newZ / oldZ
    const k = newZ / oldZ;
    zoomState.tx = mx - (mx - zoomState.tx) * k;
    zoomState.ty = my - (my - zoomState.ty) * k;
    zoomState.zoom = newZ;
    applyView();
    const st = ed.querySelector('#dbgTE-status');
    if (st) {
      const prev = st.dataset.base || st.textContent;
      st.dataset.base = prev;
      st.textContent = prev + ` · zoom ${Math.round(newZ * 100)}%`;
    }
  }, { passive: false });

  view.addEventListener('click', (e) => {
    if (_suppressClick) { _suppressClick = false; return; }
    const chip = e.target.closest('.dbgTE-chip');
    if (chip) {
      const card = chip.closest('[data-node-id]');
      const n = state.nodes[card.dataset.nodeId];
      if (n) {
        const i = n.prereq.indexOf(chip.dataset.pid);
        if (i >= 0) { n.prereq.splice(i, 1); renderAll(); }
      }
      return;
    }
    const card = e.target.closest('[data-node-id]');
    if (!card) {
      // Клик по пустому = очистить выделение (панораму/рамку сюда не пускаем).
      if (!e.altKey && !e.shiftKey) { state.selection.clear(); renderAll(); }
      return;
    }
    // Alt-режим полностью отработан в mousedown — здесь игнор.
    if (e.altKey) return;
    if (e.shiftKey) {
      if (state.selection.size !== 1) return;
      const srcId = [...state.selection][0];
      const id = card.dataset.nodeId;
      if (srcId === id) return;
      if (srcId === '__emblem__' || id === '__emblem__') {
        const targetId = srcId === '__emblem__' ? id : srcId;
        const n = state.nodes[targetId];
        if (n) { n.prereq = []; renderAll(); }
        return;
      }
      const n = state.nodes[id];
      if (!n) return;
      if (!n.prereq.includes(srcId)) { n.prereq.push(srcId); renderAll(); }
      return;
    }
    // Обычный клик по узлу без модификаторов — делаем его единственным
    // выделенным (если он уже в мультивыделении — оставляем как есть,
    // чтобы можно было тащить группу повторным нажатием).
    const id = card.dataset.nodeId;
    if (!state.selection.has(id) || state.selection.size === 1) {
      state.selection.clear();
      state.selection.add(id);
      renderAll();
    }
  });

  function getNodeColor(n) {
    if (state.nodeColors[n.id]) return state.nodeColors[n.id];
    let disp;
    if (state.nodeBranchOverride[n.id]) disp = state.nodeBranchOverride[n.id];
    else disp = _editorDisplayBranches.get(n.id) || n.branch;
    return state.branchColors[disp] || '#666';
  }

  // displayBranch по графу — для ЦВЕТА. Не мутируем state.nodes[id].branch
  // (он определяет исходную ветку и не должен «переезжать» в другой сектор).
  // Аналог _computeDisplayBranches в игре.
  let _editorDisplayBranches = new Map();
  function _recomputeEditorBranches() {
    const branchOf = new Map();
    for (const id in state.nodes) {
      const n = state.nodes[id];
      if (n.prereq.length === 0) {
        let br = null;
        for (const [b, rid] of Object.entries(_PRIMARY_ROOTS)) {
          if (rid === id) { br = b; break; }
        }
        if (!br) br = n.branch;
        branchOf.set(id, br);
      }
    }
    const children = {};
    for (const id in state.nodes) children[id] = [];
    for (const id in state.nodes) {
      for (const pid of state.nodes[id].prereq) {
        if (children[pid]) children[pid].push(id);
      }
    }
    const queue = [...branchOf.keys()];
    const seen = new Set(queue);
    while (queue.length > 0) {
      const id = queue.shift();
      const br = branchOf.get(id);
      for (const c of children[id] || []) {
        if (seen.has(c)) continue;
        seen.add(c);
        branchOf.set(c, br);
        queue.push(c);
      }
    }
    for (const id in state.nodes) {
      if (!branchOf.has(id)) branchOf.set(id, state.nodes[id].branch);
    }
    _editorDisplayBranches = branchOf;
  }

  function renderEdges() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    // Пунктирные корневые связи: эмблема → узлы без prereq (как в игре).
    for (const id in state.nodes) {
      const n = state.nodes[id];
      if (n.prereq.length > 0) continue;
      const color = getNodeColor(n);
      const line = document.createElementNS(NS, 'line');
      line.setAttribute('x1', state.emblem.x);
      line.setAttribute('y1', state.emblem.y);
      line.setAttribute('x2', n.x + CARD_W / 2);
      line.setAttribute('y2', n.y + CARD_H / 2);
      line.setAttribute('stroke', color);
      line.setAttribute('stroke-width', '2');
      line.setAttribute('stroke-opacity', '0.4');
      line.setAttribute('stroke-dasharray', '6 5');
      line.setAttribute('stroke-linecap', 'round');
      svg.appendChild(line);
    }
    // Обычные рёбра.
    for (const id in state.nodes) {
      const n = state.nodes[id];
      const color = getNodeColor(n);
      for (const pid of n.prereq) {
        const p = state.nodes[pid];
        if (!p) continue;
        const line = document.createElementNS(NS, 'line');
        line.setAttribute('x1', p.x + CARD_W / 2);
        line.setAttribute('y1', p.y + CARD_H / 2);
        line.setAttribute('x2', n.x + CARD_W / 2);
        line.setAttribute('y2', n.y + CARD_H / 2);
        line.setAttribute('stroke', color);
        line.setAttribute('stroke-width', '2.5');
        line.setAttribute('stroke-opacity', '0.55');
        line.setAttribute('stroke-linecap', 'round');
        svg.appendChild(line);
      }
    }
  }

  function renderNodes() {
    // Граф детей + spine. Spine = путь от корня ветки по самому «тяжёлому»
    // поддереву. Узлы в spine считаются «основной веткой», их дети-одиночки
    // — «побочной», концевые узлы — «листом».
    const _children = {};
    for (const id in state.nodes) _children[id] = [];
    for (const id in state.nodes) {
      for (const pid of state.nodes[id].prereq) {
        if (_children[pid]) _children[pid].push(id);
      }
    }
    const _subtree = {};
    const _szOf = (id) => {
      if (_subtree[id] !== undefined) return _subtree[id];
      let s = 1;
      for (const k of _children[id]) s += _szOf(k);
      _subtree[id] = s;
      return s;
    };
    for (const id in state.nodes) _szOf(id);
    const _spine = {};
    for (const br in _PRIMARY_ROOTS) {
      const rootId = Object.keys(state.nodes).find(
        id => state.nodes[id].branch === br && state.nodes[id].prereq.length === 0);
      if (!rootId) continue;
      let cur = rootId;
      while (cur) {
        _spine[cur] = true;
        const ks = (_children[cur] || []).slice().sort((a, b) => _subtree[b] - _subtree[a]);
        if (ks.length === 0) break;
        cur = ks[0];
      }
    }

    // ── Эмблема (вишня в центре, от неё идут корневые связи) ──
    {
      let ee = state.emblem.el;
      if (!ee) {
        ee = document.createElement('div');
        ee.dataset.nodeId = '__emblem__';
        ee.style.cssText = `
          position: absolute; width: 64px; height: 64px;
          background: radial-gradient(circle at 35% 35%, #ffe27a 0%, #e6a800 70%, #b88000 100%);
          border: 3px solid #c08a00; border-radius: 50%; cursor: move;
          display: flex; align-items: center; justify-content: center;
          font-size: 28px; user-select: none; box-sizing: border-box;
          box-shadow: 0 0 24px rgba(255,200,60,0.55);
        `;
        ee.textContent = '🍒';
        layer.appendChild(ee);
        state.emblem.el = ee;
      }
      ee.style.left = (state.emblem.x - 32) + 'px';
      ee.style.top  = (state.emblem.y - 32) + 'px';
      const isSelE = state.selection.has('__emblem__');
      ee.style.borderColor = isSelE ? '#fff' : '#c08a00';
      ee.style.boxShadow = isSelE
        ? '0 0 0 2px #fff, 0 0 28px rgba(255,200,60,0.95)'
        : '0 0 24px rgba(255,200,60,0.55)';
    }

    for (const id in state.nodes) {
      const n = state.nodes[id];
      let el = n.el;
      if (!el) {
        el = document.createElement('div');
        el.dataset.nodeId = id;
        el.style.cssText = `
          position: absolute; width: ${CARD_W}px;
          background: #1e1e2e; border: 2px solid ${getNodeColor(n)};
          border-radius: 8px; padding: 5px 7px; cursor: move;
          font-size: 10px; color: #eee; user-select: none; box-sizing: border-box;
          min-width: ${CARD_W}px;
        `;
        layer.appendChild(el);
        n.el = el;
      }
      // Размер карточки — ВСЕГДА, не только при создании. Иначе после
      // смены режима 1:1 ↔ подробный уже созданные элементы сохраняют
      // старые height/overflow, и подробный текст остаётся обрезан.
      if (state.viewMode === 'compact') {
        el.style.height = CARD_H + 'px';
        el.style.minHeight = CARD_H + 'px';
        el.style.maxHeight = CARD_H + 'px';
        el.style.overflow = 'hidden';
      } else {
        el.style.height = 'auto';
        el.style.minHeight = CARD_H + 'px';
        el.style.maxHeight = '';
        el.style.overflow = 'visible';
      }
      el.style.left = n.x + 'px';
      el.style.top  = n.y + 'px';
      const isSel = state.selection.has(id);
      el.style.borderColor = isSel ? '#fff' : getNodeColor(n);
      el.style.boxShadow = isSel ? `0 0 0 2px #fff, 0 0 14px ${getNodeColor(n)}` : 'none';

      const chips = n.prereq.map(pid => {
        const pc = state.nodes[pid] ? getNodeColor(state.nodes[pid]) : '#666';
        return `<span class="dbgTE-chip" data-pid="${pid}" title="Клик — удалить"
                 style="display:inline-flex;align-items:center;gap:2px;padding:1px 4px;
                        margin:1px 2px 0 0;background:#2a2a3a;border-left:3px solid ${pc};
                        border-radius:3px;cursor:pointer;font-size:9px;color:#ccc;"
                 >${pid} ✕</span>`;
      }).join('');

      // Классификация узла по графу
      const hasKids = (_children[id] || []).length > 0;
      const isRootNode = n.prereq.length === 0;
      let kindLabel, kindBg, kindFg;
      if (!hasKids) {
        kindLabel = '🍃'; kindBg = '#1e4a3a'; kindFg = '#8fd8b8';
      } else if (isRootNode || _spine[id]) {
        kindLabel = '★'; kindBg = '#3a2a5a'; kindFg = '#c8a8ff';
      } else {
        kindLabel = '↳'; kindBg = '#3a3a1a'; kindFg = '#ddc878';
      }

      // Строка бонуса: 1-й уровень и максимум (если отличается)
      let subLine = '';
      try {
        const s1 = n.sub(1);
        const sMax = n.max > 1 ? n.sub(n.max) : '';
        subLine = (sMax && sMax !== s1) ? `${s1} → ${sMax}` : s1;
      } catch (_) { subLine = ''; }

      // Tooltip для компактного режима: всё, что не влезло в 78×58.
      const prereqTxt = n.prereq.length ? ` [${n.prereq.join(', ')}]` : ' [корень]';
      const tooltip = `${n.name} (${id})${prereqTxt}\n${subLine || ''}`;

      let html;
      if (state.viewMode === 'compact') {
        // WYSIWYG-карточка: строго 78×58, overflow:hidden, name + бейдж.
        // Всё остальное — в title (hover). Высота фиксирована, контент
        // обрезается — точно как в игре, где .tree-node 78×58.
        html = `
          <div title="${tooltip.replace(/"/g, '&quot;')}"
               style="width:100%;height:100%;overflow:hidden;display:flex;
                      justify-content:space-between;align-items:flex-start;gap:2px;">
            <span style="font-weight:600;font-size:10px;line-height:1.15;
                         overflow:hidden;text-overflow:ellipsis;
                         white-space:nowrap;">${n.name}</span>
            <span style="font-size:8px;padding:0 3px;border-radius:2px;background:${kindBg};
                         color:${kindFg};flex-shrink:0;line-height:1.2;">${kindLabel}</span>
          </div>`;
      } else {
        html = `
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:4px;">
            <span style="font-weight:600;font-size:10px;line-height:1.15;overflow:hidden;
                         text-overflow:ellipsis;white-space:nowrap;max-width:78px;"
                  title="${n.name}">${n.name}</span>
            <span style="font-size:8px;padding:1px 4px;border-radius:3px;background:${kindBg};
                         color:${kindFg};white-space:nowrap;flex-shrink:0;">${kindLabel}</span>
          </div>
          <div style="font-size:8.5px;opacity:0.45;margin-top:1px;">${id}</div>
          <div style="font-size:9px;opacity:0.8;margin-top:2px;line-height:1.2;color:#bcd;">
            ${subLine || '&nbsp;'}
          </div>
          <div style="margin-top:3px;line-height:1;">
            ${chips || '<span style="font-size:9px;opacity:0.4;">корень</span>'}
          </div>`;
      }
      if (el._html !== html) { el.innerHTML = html; el._html = html; }
    }
  }

  function updateStatus() {
    const n = state.selection.size;
    let selTxt = 'Ничего не выбрано';
    if (n === 1) {
      const id = [...state.selection][0];
      if (id === '__emblem__') {
        selTxt = 'Выбрана 🍒-эмблема — shift+клик по узлу сделает его корневым';
      } else {
        selTxt = `Выбран: ${id} — shift+клик по другому узлу/эмблеме = родитель`;
      }
    } else if (n > 1) {
      selTxt = `Выделено ${n} — перетаскивание любого = тащим всё`;
    }
    status.textContent = `Узлов: ${SKILL_TREE.nodes.length} · ` + selTxt +
      ' · Alt = выделение · пустое = панорама · колесо = зум · «ветка:» = явно отнести узел';
  }

  function renderAll() {
    _recomputeEditorBranches();
    renderEdges(); renderNodes(); updateStatus();
    if (typeof _updateNodeColorInput === 'function') _updateNodeColorInput();
  }

  ed.querySelector('#dbgTE-close').onclick = () => { ed.style.display = 'none'; };
  // Автораскладка — пересчёт позиций в РЕДАКТОРЕ (state.nodes[id].x/y),
  // с текущими связями редактора. НЕ трогает localStorage, НЕ вызывает
  // buildTreeDOM, НЕ меняет игру. Пользователь смотрит результат и сам
  // решает: «Применить к игре» или закрыть без сохранения.
  //
  // Раньше эта кнопка сразу писала override в localStorage и перерисовывала
  // игровое дерево — «Автораскладка убивает дерево и сразу применяет к игре».
  //
  // Как работает: временно кладём в localStorage payload с одними edges
  // (без positions/emblem), сбрасываем кэш позиций, вызываем _getPositions()
  // — полярная автораскладка раскладывает узлы по графу. Забираем позиции
  // в state, восстанавливаем localStorage как было.
  ed.querySelector('#dbgTE-auto').onclick = () => {
    const st = ed.querySelector('#dbgTE-status');
    const savedRaw = (() => { try { return localStorage.getItem(SKILL_TREE_LAYOUT_KEY); } catch (_) { return null; } })();
    let pos = null;
    try {
      const edges = {};
      for (const id in state.nodes) edges[id] = state.nodes[id].prereq.slice();
      try {
        localStorage.setItem(SKILL_TREE_LAYOUT_KEY, JSON.stringify({ edges }));
      } catch (_) {}
      if (typeof _resetPositionsCache === 'function') _resetPositionsCache();
      pos = _getPositions();
    } catch (ex) {
      st.style.color = '#f88';
      st.textContent = 'Автораскладка: ' + ex.message;
      setTimeout(() => { st.style.color = ''; updateStatus(); }, 2200);
      return;
    } finally {
      try {
        if (savedRaw) localStorage.setItem(SKILL_TREE_LAYOUT_KEY, savedRaw);
        else localStorage.removeItem(SKILL_TREE_LAYOUT_KEY);
      } catch (_) {}
      if (typeof _resetPositionsCache === 'function') _resetPositionsCache();
    }
    if (!pos || !pos.positions) {
      st.style.color = '#f88';
      st.textContent = 'Автораскладка: нет данных';
      setTimeout(() => { st.style.color = ''; updateStatus(); }, 2200);
      return;
    }
    for (const n of SKILL_TREE.nodes) {
      const p = pos.positions.get(n.id);
      if (!p) continue;
      state.nodes[n.id].x = p.x * SCALE;
      state.nodes[n.id].y = p.y * SCALE;
    }
    if (pos.emblem) {
      state.emblem.x = pos.emblem.x * SCALE;
      state.emblem.y = pos.emblem.y * SCALE;
    }
    renderAll();
    // Центрируем в viewport'е по новому bbox — иначе узлы могут быть
    // «за кадром», игрок думает что всё сломалось.
    setTimeout(() => {
      let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
      for (const id in state.nodes) {
        const n = state.nodes[id];
        if (n.x < bx0) bx0 = n.x;
        if (n.x > bx1) bx1 = n.x;
        if (n.y < by0) by0 = n.y;
        if (n.y > by1) by1 = n.y;
      }
      if (state.emblem) {
        if (state.emblem.x < bx0) bx0 = state.emblem.x;
        if (state.emblem.x > bx1) bx1 = state.emblem.x;
        if (state.emblem.y < by0) by0 = state.emblem.y;
        if (state.emblem.y > by1) by1 = state.emblem.y;
      }
      if (!isFinite(bx0)) return;
      const cxm = (bx0 + bx1) / 2;
      const cym = (by0 + by1) / 2;
      zoomState.tx = view.clientWidth  / 2 - cxm * zoomState.zoom;
      zoomState.ty = view.clientHeight / 2 - cym * zoomState.zoom;
      applyView();
    }, 30);
    st.style.color = '#7f7';
    st.textContent = '✓ Автораскладка в редакторе — игра НЕ изменена. Жми «Применить к игре», если нравится.';
    setTimeout(() => { st.style.color = ''; updateStatus(); }, 3500);
  };

  ed.querySelector('#dbgTE-reset').onclick = () => {
    if (!confirm('Сбросить позиции и связи к текущим в игре?')) return;
    if (typeof _resetPositionsCache === 'function') _resetPositionsCache();
    // Сначала пересобираем кэш позиций, чтобы учесть override (если он есть).
    if (typeof _resetPositionsCache === 'function') _resetPositionsCache();
    const pos2 = _getPositions();
    for (const n of SKILL_TREE.nodes) {
      const p = pos2.positions.get(n.id) || { x: 100, y: 100 };
      state.nodes[n.id].x = p.x * SCALE;
      state.nodes[n.id].y = p.y * SCALE;
      state.nodes[n.id].prereq = (pos2.parentsById.get(n.id) || []).slice();
    }
    const _em2 = pos2.emblem || { x: 100, y: 100 };
    state.emblem.x = _em2.x * SCALE;
    state.emblem.y = _em2.y * SCALE;
    state.selection.clear();
    // Цвета — к актуальным из override (или к дефолту, если override
    // не содержит branchColors/nodeColors).
    const _defaultBC2 = { wood: '#2a8a4a', mine: '#a06030', build: '#3a7acc', combat: '#c84040', king: '#8a50b0', econ: '#d4a020' };
    state.branchColors = Object.assign({}, _defaultBC2, pos2.branchColors || {});
    state.nodeColors = pos2.nodeColors ? { ...pos2.nodeColors } : {};
    state.nodeBranchOverride = pos2.nodeBranchOverride ? { ...pos2.nodeBranchOverride } : {};
    for (const inp of ed.querySelectorAll('input[type="color"][data-branch]')) {
      inp.value = state.branchColors[inp.dataset.branch] || '#888888';
    }
    renderAll();
  };

  function _scaleAll(k, label) {
    for (const id in state.nodes) {
      const n = state.nodes[id];
      n.x = state.emblem.x + (n.x - state.emblem.x) * k;
      n.y = state.emblem.y + (n.y - state.emblem.y) * k;
    }
    renderAll();
    const st = ed.querySelector('#dbgTE-status');
    if (st) {
      st.style.color = '#7f7';
      st.textContent = `✓ ${label} — не забудь «Применить к игре»`;
      setTimeout(() => { st.style.color = ''; updateStatus(); }, 1800);
    }
  }
  ed.querySelector('#dbgTE-scale-up').onclick = () => _scaleAll(1.1, 'Растянуто ×1.1');
  ed.querySelector('#dbgTE-scale-down').onclick = () => _scaleAll(1 / 1.1, 'Сжато ÷1.1');

  const _vmBtn = ed.querySelector('#dbgTE-viewmode');
  const _updateVmBtn = () => {
    _vmBtn.textContent = state.viewMode === 'compact' ? '📐 1:1' : '📋 подробный';
    _vmBtn.style.background = state.viewMode === 'compact'
      ? '#2a5a3a' : '#5a3a2a';
  };
  _vmBtn.onclick = () => {
    state.viewMode = state.viewMode === 'compact' ? 'detail' : 'compact';
    // Сброс кэша html у всех карточек — их содержимое в двух режимах
    // разное, кэш по _html иначе не даст перерисовать innerHTML.
    for (const id in state.nodes) {
      if (state.nodes[id].el) state.nodes[id].el._html = null;
    }
    _updateVmBtn();
    // renderAll → renderNodes обновит и размеры (см. правку выше), и html.
    renderAll();
  };
  _updateVmBtn();

  ed.querySelector('#dbgTE-apply').onclick = () => {
    // Всегда кладём полный payload: edges + positions + emblem. Без positions
    // override смысла не имеет — редактор именно про точную раскладку.
    const roots = {};
    for (const br of Object.keys(_PRIMARY_ROOTS)) {
      const oldRoot = _PRIMARY_ROOTS[br];
      const branchRoots = Object.values(state.nodes).filter(
        n => n.branch === br && n.prereq.length === 0);
      if (branchRoots.length === 0) { roots[br] = oldRoot; continue; }
      const match = branchRoots.find(n => n.id === oldRoot);
      roots[br] = match ? oldRoot : branchRoots[0].id;
    }
    const edges = {};
    const positions = {};
    const ids = Object.keys(state.nodes).sort();
    for (const id of ids) {
      const n = state.nodes[id];
      edges[id] = n.prereq.slice();
      positions[id] = [Math.round(n.x / SCALE), Math.round(n.y / SCALE)];
    }
    // Отдаём только не-дефолтные цвета — экономия места, и старые
    // сейвы (без branchColors/nodeColors) не конфликтуют с новыми.
    const _defaultBC = { wood: '#2a8a4a', mine: '#a06030', build: '#3a7acc', combat: '#c84040', king: '#8a50b0', econ: '#d4a020' };
    const _bcOut = {};
    for (const br in state.branchColors) {
      if (state.branchColors[br] !== _defaultBC[br]) _bcOut[br] = state.branchColors[br];
    }
    const _ncOut = {};
    for (const id in state.nodeColors) {
      if (state.nodeColors[id]) _ncOut[id] = state.nodeColors[id];
    }
    const _nbOut = {};
    for (const id in state.nodeBranchOverride) {
      if (state.nodeBranchOverride[id]) _nbOut[id] = state.nodeBranchOverride[id];
    }
    const payload = {
      roots, edges, positions,
      emblem: [Math.round(state.emblem.x / SCALE), Math.round(state.emblem.y / SCALE)],
      branchColors: _bcOut,
      nodeColors: _ncOut,
      nodeBranchOverride: _nbOut,
    };
    try {
      localStorage.setItem(SKILL_TREE_LAYOUT_KEY, JSON.stringify(payload));
    } catch (ex) {
      const st = ed.querySelector('#dbgTE-status');
      st.style.color = '#f88';
      st.textContent = 'localStorage: ' + ex.message;
      return;
    }
    if (typeof _resetPositionsCache === 'function') _resetPositionsCache();
    if (typeof buildTreeDOM === 'function') buildTreeDOM();
    const st = ed.querySelector('#dbgTE-status');
    st.style.color = '#7f7';
    st.textContent = '✓ Применено к игре — открой дерево в игре';
    setTimeout(() => { st.style.color = ''; updateStatus(); }, 2200);
  };

  ed.querySelector('#dbgTE-clear').onclick = () => {
    try { localStorage.removeItem(SKILL_TREE_LAYOUT_KEY); } catch (_) {}
    if (typeof _resetPositionsCache === 'function') _resetPositionsCache();
    if (typeof buildTreeDOM === 'function') buildTreeDOM();
    const st = ed.querySelector('#dbgTE-status');
    st.style.color = '#7f7';
    st.textContent = '✓ Override сброшен — полярная раскладка';
    setTimeout(() => { st.style.color = ''; updateStatus(); }, 2200);
  };

  ed.querySelector('#dbgTE-import').onclick = () => {
    // Оверлей с textarea — prompt() не умеет многострочный ввод.
    const ov = document.createElement('div');
    ov.style.cssText = `position: fixed; inset: 0; background: rgba(0,0,0,0.72);
      z-index: 10000000; display: flex; align-items: center; justify-content: center;`;
    ov.innerHTML = `
      <div style="background: #1a1a2a; border: 1px solid #444; border-radius: 8px;
                  padding: 14px; width: min(760px, 92vw); max-height: 88vh; display: flex;
                  flex-direction: column; gap: 10px; color: #eee;">
        <div style="font-weight: 600; font-size: 13px;">📥 Импорт конфигурации</div>
        <div style="font-size: 11px; opacity: 0.65;">
          Вставь JSON (DRAFT_EDGES_POS / DRAFT_EDGES). Обёртка \`\`\`json … \`\`\` срезается автоматически.
          Если в JSON есть <code>positions</code> — узлы встанут по координатам (уже в игровых,
          редактор сам умножит на SCALE). Если есть <code>emblem</code> — эмблема тоже переедет.
        </div>
        <textarea id="dbgTE-import-txt" spellcheck="false" placeholder="{ &quot;roots&quot;:{…}, &quot;edges&quot;:{…}, &quot;positions&quot;:{…}, &quot;emblem&quot;:[x,y] }"
          style="width:100%; min-height:340px; max-height:60vh; background:#0f0f1a; color:#eee;
                 border:1px solid #333; border-radius:6px; padding:8px;
                 font: 11px/1.4 ui-monospace, monospace; resize: vertical;"></textarea>
        <div id="dbgTE-import-err" style="color:#f88; font-size:11px; min-height:14px;"></div>
        <div style="display:flex; gap:8px; justify-content:flex-end;">
          <button id="dbgTE-import-cancel" style="padding:6px 12px; background:#444; color:#fff; border:0; border-radius:5px; cursor:pointer;">Отмена</button>
          <button id="dbgTE-import-apply"  style="padding:6px 14px; background:#2a7a4a; color:#fff; border:0; border-radius:5px; cursor:pointer; font-weight:600;">Применить</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    const txt   = ov.querySelector('#dbgTE-import-txt');
    const errEl = ov.querySelector('#dbgTE-import-err');
    txt.focus();

    const close = () => ov.remove();
    ov.querySelector('#dbgTE-import-cancel').onclick = close;
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    ov.addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) ov.querySelector('#dbgTE-import-apply').click();
    });

    ov.querySelector('#dbgTE-import-apply').onclick = () => {
      let raw = (txt.value || '').trim();
      // Срезаем обёртку, если скопировали прямо из чата: DRAFT_EDGES_POS:
      // ```json ... ```, а также голый ```-блок.
      raw = raw.replace(/^DRAFT_EDGES_POS\s*:\s*/i, '');
      raw = raw.replace(/^DRAFT_EDGES\s*:\s*/i, '');
      raw = raw.replace(/^```[a-zA-Z0-9_-]*\s*/, '');
      raw = raw.replace(/\s*```\s*$/, '');
      raw = raw.trim();
      let data;
      try { data = JSON.parse(raw); }
      catch (ex) { errEl.textContent = 'JSON parse: ' + ex.message; return; }

      const _ids = new Set(SKILL_TREE.nodes.map(n => n.id));
      const hasEdges     = data.edges     && typeof data.edges     === 'object';
      const hasPositions = data.positions && typeof data.positions === 'object';
      const hasEmblem    = Array.isArray(data.emblem) && data.emblem.length === 2;

      // Проверка ссылок в edges: каждый prereq должен быть существующим id.
      const unknown = new Set();
      if (hasEdges) {
        for (const id in data.edges) {
          if (!_ids.has(id)) { unknown.add(id); continue; }
          for (const pid of data.edges[id] || []) if (!_ids.has(pid)) unknown.add(pid);
        }
      }
      if (hasPositions) {
        for (const id in data.positions) if (!_ids.has(id)) unknown.add(id);
      }
      if (unknown.size) {
        errEl.textContent = 'Неизвестные id: ' + [...unknown].slice(0, 8).join(', ')
          + (unknown.size > 8 ? '…' : '');
        return;
      }

      // Применяем edges, если они есть. Если нет — не трогаем текущий граф.
      if (hasEdges) {
        for (const id of Object.keys(state.nodes)) {
          const list = data.edges[id];
          state.nodes[id].prereq = Array.isArray(list) ? list.slice() : [];
        }
      }

      // Применяем positions (в JSON — игровые, в редакторе ×SCALE).
      if (hasPositions) {
        for (const id in data.positions) {
          const p = data.positions[id];
          if (!state.nodes[id]) continue;
          if (Array.isArray(p) && p.length === 2) {
            state.nodes[id].x = p[0] * SCALE;
            state.nodes[id].y = p[1] * SCALE;
          }
        }
      }
      if (data.branchColors && typeof data.branchColors === 'object') {
        for (const br in data.branchColors) {
          if (state.branchColors[br] !== undefined) state.branchColors[br] = data.branchColors[br];
        }
        for (const inp of ed.querySelectorAll('input[type="color"][data-branch]')) {
          inp.value = state.branchColors[inp.dataset.branch] || '#888888';
        }
      }
      if (data.nodeColors && typeof data.nodeColors === 'object') {
        for (const id in data.nodeColors) {
          if (state.nodes[id]) state.nodeColors[id] = data.nodeColors[id];
        }
      }
      if (data.nodeBranchOverride && typeof data.nodeBranchOverride === 'object') {
        state.nodeBranchOverride = {};
        for (const id in data.nodeBranchOverride) {
          if (state.nodes[id] && data.nodeBranchOverride[id]) {
            state.nodeBranchOverride[id] = data.nodeBranchOverride[id];
          }
        }
      }

      // Эмблема: применяем ТОЛЬКО если пришли positions. Иначе получится
      // «эмблема уехала, а узлы нет» — визуально хуже, чем не применять.
      if (hasEmblem && hasPositions) {
        state.emblem.x = data.emblem[0] * SCALE;
        state.emblem.y = data.emblem[1] * SCALE;
      }

      state.selection.clear();
      renderAll();
      close();
      const st = ed.querySelector('#dbgTE-status');
      if (st) {
        st.style.color = '#7f7';
        st.textContent = '✓ Импортировано'
          + (hasPositions ? ' (с координатами)' : ' (только связи)');
        setTimeout(() => { st.style.color = ''; updateStatus(); }, 1600);
      }
    };
  };

  ed.querySelector('#dbgTE-copy').onclick = () => {
    // roots пересчитываем из состояния: если игровой primary root остался
    // без prereq — он остаётся primary; иначе берём любой корневой узел
    // этой ветки. Так «переназначить корень» можно в редакторе — просто
    // оставь нужный узел без prereq (эмблема = корень).
    const roots = {};
    for (const br of Object.keys(_PRIMARY_ROOTS)) {
      const oldRoot = _PRIMARY_ROOTS[br];
      const branchRoots = Object.values(state.nodes).filter(
        n => n.branch === br && n.prereq.length === 0);
      if (branchRoots.length === 0) { roots[br] = oldRoot; continue; }
      const match = branchRoots.find(n => n.id === oldRoot);
      roots[br] = match ? oldRoot : branchRoots[0].id;
    }
    // По умолчанию копируем ТОЛЬКО схему связей: раскладка в игре
    // вычисляется автоматически из prereq (см. _computePositions).
    // Чекбокс «включать позиции» дополнительно кладёт pos [x,y] на узел
    // и emblem [x,y] — для случаев, когда нужна точная ручная расстановка.
    const includePos = !!(ed.querySelector('#dbgTE-includePos') || {}).checked;
    const edges = {};
    const positions = includePos ? {} : null;
    const ids = Object.keys(state.nodes).sort();
    for (const id of ids) {
      const n = state.nodes[id];
      edges[id] = n.prereq.slice();
      if (includePos) {
        positions[id] = [Math.round(n.x / SCALE), Math.round(n.y / SCALE)];
      }
    }
    const _defaultBC = { wood: '#2a8a4a', mine: '#a06030', build: '#3a7acc', combat: '#c84040', king: '#8a50b0', econ: '#d4a020' };
    const _bcOut = {};
    for (const br in state.branchColors) {
      if (state.branchColors[br] !== _defaultBC[br]) _bcOut[br] = state.branchColors[br];
    }
    const _ncOut = {};
    for (const id in state.nodeColors) {
      if (state.nodeColors[id]) _ncOut[id] = state.nodeColors[id];
    }
    const _nbOut = {};
    for (const id in state.nodeBranchOverride) {
      if (state.nodeBranchOverride[id]) _nbOut[id] = state.nodeBranchOverride[id];
    }
    const payload = includePos
      ? { roots, edges, positions,
          emblem: [Math.round(state.emblem.x / SCALE), Math.round(state.emblem.y / SCALE)],
          branchColors: _bcOut, nodeColors: _ncOut, nodeBranchOverride: _nbOut }
      : { roots, edges, branchColors: _bcOut, nodeColors: _ncOut, nodeBranchOverride: _nbOut };
    const tag = includePos ? 'DRAFT_EDGES_POS' : 'DRAFT_EDGES';
    const txt = tag + ':\n```json\n' + JSON.stringify(payload, null, 2) + '\n```';
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.cssText = 'position:fixed;left:-9999px;';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) {}
      document.body.removeChild(ta);
      if (ok) { status.textContent = '✓ Скопировано в буфер'; status.style.color = '#7f7'; }
      else { console.log(txt); status.textContent = 'Скопировано в консоль (Ctrl+F12)'; }
      setTimeout(() => { status.style.color = ''; updateStatus(); }, 2200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => {
        status.textContent = '✓ Скопировано в буфер обмена';
        status.style.color = '#7f7';
        setTimeout(() => { status.style.color = ''; updateStatus(); }, 2200);
      }).catch(fallback);
    } else fallback();
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ed.style.display !== 'none') ed.style.display = 'none';
  });

  // ── Цвета: палитра веток + индивидуальный цвет узла ──────────────
  for (const inp of ed.querySelectorAll('input[type="color"][data-branch]')) {
    inp.value = state.branchColors[inp.dataset.branch] || '#888888';
    inp.addEventListener('input', (e) => {
      state.branchColors[e.target.dataset.branch] = e.target.value;
      renderAll();
    });
  }
  const _nodeColorInp = ed.querySelector('#dbgTE-nodeColor');
  const _nodeColorReset = ed.querySelector('#dbgTE-nodeColorReset');
  function _updateNodeColorInput() {
    if (state.selection.size === 1) {
      const id = [...state.selection][0];
      if (id === '__emblem__' || !state.nodes[id]) {
        _nodeColorInp.disabled = true;
        _nodeColorInp.value = '#888888';
      } else {
        _nodeColorInp.disabled = false;
        _nodeColorInp.value = state.nodeColors[id]
          || state.branchColors[state.nodeBranchOverride[id] || state.nodes[id].branch] || '#888888';
      }
    } else {
      _nodeColorInp.disabled = true;
      _nodeColorInp.value = '#888888';
    }
    if (typeof _updateNodeBranchSelect === 'function') _updateNodeBranchSelect();
  }
  _nodeColorInp.addEventListener('input', (e) => {
    if (state.selection.size === 1) {
      const id = [...state.selection][0];
      if (id !== '__emblem__' && state.nodes[id]) {
        state.nodeColors[id] = e.target.value;
        renderAll();
      }
    }
  });
  _nodeColorReset.onclick = () => {
    if (state.selection.size === 1) {
      const id = [...state.selection][0];
      if (id !== '__emblem__' && state.nodeColors[id]) {
        delete state.nodeColors[id];
        renderAll();
      }
    }
  };
  // Dropdown «Ветка»: явное отнесение узла к ветке. Работает поверх BFS —
  // если выбран не «авто», цвет узла и бейдж будут цветом этой ветки.
  // В игре (после «Применить») — то же поведение через nodeBranchOverride.
  const _nodeBranchSel = ed.querySelector('#dbgTE-nodeBranch');
  function _updateNodeBranchSelect() {
    if (state.selection.size === 1) {
      const id = [...state.selection][0];
      if (id === '__emblem__' || !state.nodes[id]) {
        _nodeBranchSel.disabled = true;
        _nodeBranchSel.value = '';
      } else {
        _nodeBranchSel.disabled = false;
        _nodeBranchSel.value = state.nodeBranchOverride[id] || '';
      }
    } else {
      _nodeBranchSel.disabled = true;
      _nodeBranchSel.value = '';
    }
  }
  _nodeBranchSel.addEventListener('change', (e) => {
    if (state.selection.size === 1) {
      const id = [...state.selection][0];
      if (id === '__emblem__' || !state.nodes[id]) return;
      const v = e.target.value;
      if (v) state.nodeBranchOverride[id] = v;
      else delete state.nodeBranchOverride[id];
      renderAll();
    }
  });
  _updateNodeBranchSelect();

  renderAll();
  setTimeout(() => {
    // Центрируем по bbox содержимого, а не по canvas-центру.
    // Раньше: cx = actualW/2 = 2300, а bbox содержимого — 60..1400 →
    // содержимое визуально уезжало из viewport, казалось «тесно в углу».
    let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
    for (const id in state.nodes) {
      const n = state.nodes[id];
      if (n.x < bx0) bx0 = n.x;
      if (n.x > bx1) bx1 = n.x;
      if (n.y < by0) by0 = n.y;
      if (n.y > by1) by1 = n.y;
    }
    if (state.emblem) {
      if (state.emblem.x < bx0) bx0 = state.emblem.x;
      if (state.emblem.x > bx1) bx1 = state.emblem.x;
      if (state.emblem.y < by0) by0 = state.emblem.y;
      if (state.emblem.y > by1) by1 = state.emblem.y;
    }
    if (!isFinite(bx0)) { bx0 = 0; bx1 = 1; by0 = 0; by1 = 1; }
    const cxm = (bx0 + bx1) / 2;
    const cym = (by0 + by1) / 2;
    zoomState.tx = view.clientWidth  / 2 - cxm * zoomState.zoom;
    zoomState.ty = view.clientHeight / 2 - cym * zoomState.zoom;
    applyView();
  }, 30);
};

// ── Редактор цен и престиж-требований навыков ────────────────────────────
// Мутирует SKILL_TREE.nodes на лету, сохраняет в localStorage (SKILL_COST_KEY).
// Кнопка «Скопировать JSON» отдаёт { nodeId: { reqPrestige?, costTable? } }
// только для ИЗМЕНЁННЫХ узлов — удобно присылать в чат для вшивания в код.
window.dbgOpenSkillCostEditor = function () {
  let ed = document.getElementById('dbgSkillCostEditor');
  if (ed) { ed.style.display = 'flex'; return; }

  ed = document.createElement('div');
  ed.id = 'dbgSkillCostEditor';
  ed.style.cssText = 'position:fixed;inset:0;background:rgba(10,10,20,0.96);' +
    'z-index:9999998;display:flex;flex-direction:column;' +
    'font-family:system-ui,sans-serif;color:#eee;';
  ed.innerHTML = `
    <div style="padding:8px 14px;background:#1a1a2a;border-bottom:1px solid #333;
                display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
      <b style="font-size:14px;">💰 Цены и престиж навыков</b>
      <span style="font-size:11px;opacity:0.65;">
        Меняй цену, валюту и престиж для каждого уровня. Сохраняется в localStorage.
      </span>
      <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;">
        <button id="dbgSC-copy" style="padding:6px 14px;background:#2a7a4a;color:#fff;
          border:0;border-radius:5px;cursor:pointer;font-weight:600;">📋 Скопировать JSON</button>
        <button id="dbgSC-reset" style="padding:6px 12px;background:#664422;color:#fff;
          border:0;border-radius:5px;cursor:pointer;">↺ Сбросить всё</button>
        <button id="dbgSC-close" style="padding:6px 12px;background:#444;color:#fff;
          border:0;border-radius:5px;cursor:pointer;">✕ Закрыть</button>
      </div>
    </div>
    <div id="dbgSC-status" style="padding:4px 14px;background:#111;font-size:11px;
         opacity:0.7;border-bottom:1px solid #222;">—</div>
    <div id="dbgSC-body" style="flex:1;overflow-y:auto;padding:10px 14px;"></div>
  `;
  document.body.appendChild(ed);

  const body = ed.querySelector('#dbgSC-body');
  const status = ed.querySelector('#dbgSC-status');

  // Полный costTable (длины max) для отображения. Если у узла явный costTable
  // короче max — добиваем из формулы nodeCostAt/nodeCurrencyAt.
  function getFullCostTable(node) {
    const arr = [];
    for (let lvl = 0; lvl < node.max; lvl++) {
      if (node.costTable && lvl < node.costTable.length) {
        arr.push({ cur: node.costTable[lvl].cur, cost: node.costTable[lvl].cost });
      } else {
        arr.push({ cur: nodeCurrencyAt(node, lvl), cost: nodeCostAt(node, lvl) });
      }
    }
    return arr;
  }

  function applyNodeChange(node) {
    const preEl = body.querySelector(`input[data-sc-node="${node.id}"][data-sc-field="prestige"]`);
    if (preEl) {
      const v = Math.max(0, parseInt(preEl.value, 10) || 0);
      node.reqPrestige = v;
    }
    const rows = body.querySelectorAll(`[data-sc-row-node="${node.id}"]`);
    const arr = [];
    rows.forEach(r => {
      const curEl = r.querySelector('select');
      const costEl = r.querySelector('input[type="number"]');
      if (curEl && costEl) {
        arr.push({
          cur: curEl.value,
          cost: Math.max(0, parseInt(costEl.value, 10) || 0),
        });
      }
    });
    if (arr.length > 0) node.costTable = arr;
    if (typeof _saveSkillCostOverride === 'function') _saveSkillCostOverride();
  }

  function render() {
    const branchOrder = { wood: 1, mine: 2, build: 3, combat: 4, king: 5, econ: 6 };
    const branchLabels = {
      wood: '🌲 wood', mine: '⛏ mine', build: '🔨 build',
      combat: '⚔ combat', king: '👑 king', econ: '💰 econ',
    };
    const sorted = [...SKILL_TREE.nodes].sort((a, b) => {
      const ba = branchOrder[a.branch] || 99, bb = branchOrder[b.branch] || 99;
      if (ba !== bb) return ba - bb;
      return (a.name || '').localeCompare(b.name || '');
    });
    const html = [];
    let curBranch = null;
    for (const node of sorted) {
      if (node.branch !== curBranch) {
        curBranch = node.branch;
        html.push(`<div style="margin-top:14px;margin-bottom:6px;font-weight:700;
          color:#8af;font-size:13px;letter-spacing:1px;">${branchLabels[curBranch] || curBranch}</div>`);
      }
      const cost = getFullCostTable(node);
      const pre = node.reqPrestige || 0;
      const rowsHtml = cost.map((c, i) => `
        <tr data-sc-row-node="${node.id}" data-sc-lvl="${i}">
          <td style="padding:2px 6px;opacity:0.6;font-size:11px;">Ур ${i + 1}</td>
          <td style="padding:2px 4px;">
            <select style="background:#222;color:#eee;border:1px solid #444;
              border-radius:3px;padding:2px 4px;font-size:11px;cursor:pointer;">
              <option value="shards"${c.cur === 'shards' ? ' selected' : ''}>◆ shards</option>
              <option value="gold"${c.cur === 'gold' ? ' selected' : ''}>◉ gold</option>
              <option value="cherry"${c.cur === 'cherry' ? ' selected' : ''}>🍒 cherry</option>
            </select>
          </td>
          <td style="padding:2px 4px;">
            <input type="number" min="0" step="1" value="${c.cost}"
              style="width:80px;background:#222;color:#eee;border:1px solid #444;
              border-radius:3px;padding:2px 6px;font-size:11px;">
          </td>
        </tr>
      `).join('');
      html.push(`
        <div style="margin-bottom:10px;padding:8px 10px;background:#1a1a2a;
          border:1px solid #333;border-radius:6px;">
          <div style="display:flex;gap:10px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">
            <b style="font-size:12px;">${node.name}</b>
            <span style="font-size:10px;opacity:0.5;">${node.id}</span>
            <span style="font-size:10px;opacity:0.55;">max ${node.max}</span>
            <label style="font-size:11px;display:flex;gap:4px;align-items:center;margin-left:auto;">
              Престиж:
              <input type="number" min="0" step="1" value="${pre}"
                data-sc-node="${node.id}" data-sc-field="prestige"
                style="width:60px;background:#222;color:#eee;border:1px solid #444;
                border-radius:3px;padding:2px 6px;font-size:11px;">
            </label>
          </div>
          <table style="border-collapse:collapse;font-size:11px;">${rowsHtml}</table>
        </div>
      `);
    }
    body.innerHTML = html.join('');
  }

  // Делегирование — один раз, работает для всех перерисованных элементов.
  body.addEventListener('change', (e) => {
    const input = e.target;
    let nodeId = input.dataset.scNode;
    if (!nodeId) {
      const row = input.closest('[data-sc-row-node]');
      if (row) nodeId = row.dataset.scRowNode;
    }
    if (!nodeId) return;
    const node = SKILL_TREE.nodes.find(n => n.id === nodeId);
    if (!node) return;
    applyNodeChange(node);
    if (typeof updateTreeUI === 'function') updateTreeUI();
    if (typeof updateCurrencyUI === 'function') updateCurrencyUI();
    status.textContent = `✓ ${node.name} обновлён (сохранено)`;
    status.style.color = '#7f7';
    setTimeout(() => { status.style.color = ''; }, 1200);
  });

  ed.querySelector('#dbgSC-copy').onclick = () => {
    const out = {};
    for (const n of SKILL_TREE.nodes) {
      const pre = n.reqPrestige || 0;
      const hasCt = Array.isArray(n.costTable) && n.costTable.length > 0;
      if (pre > 0 || hasCt) {
        const o = {};
        if (pre > 0) o.reqPrestige = pre;
        if (hasCt) o.costTable = n.costTable.map(e => ({ cur: e.cur, cost: e.cost }));
        out[n.id] = o;
      }
    }
    const txt = JSON.stringify(out, null, 2);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => {
        status.textContent = '✓ JSON скопирован в буфер обмена';
        status.style.color = '#7f7';
        setTimeout(() => { status.style.color = ''; }, 2000);
      }).catch(() => {
        console.log(txt);
        status.textContent = 'Скопировано в консоль (F12)';
      });
    } else {
      console.log(txt);
      status.textContent = 'Скопировано в консоль (F12)';
    }
  };

  ed.querySelector('#dbgSC-reset').onclick = () => {
    if (!confirm('Сбросить ВСЕ override цен и престижа? Страница перезагрузится.')) return;
    try { localStorage.removeItem(SKILL_COST_KEY); } catch (_) {}
    location.reload();
  };

  ed.querySelector('#dbgSC-close').onclick = () => { ed.style.display = 'none'; };

  render();
};

})();