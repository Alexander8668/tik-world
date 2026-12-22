// ===== 12-trader.js — торговец + UI =====

function isTraderItemUnlocked(key) {
  const req = UNLOCK_REQUIREMENTS[key];
  if (!req) return true;
  return (economy.upgrades[req] || 0) > 0;
}

function effectiveMax(key) {
  const u = TRADER_ITEMS[key];
  let max = u.max;
  if (key === 'sniper') max += (economy.upgrades.sniperPierce || 0) >= 2 ? 1 : 0;
  if (key === 'sniper') max += (economy.upgrades.sniperElite || 0);
  if (key === 'foreman') max += (economy.upgrades.foremanCrew || 0);
  if (key === 'foreman') max += (economy.upgrades.foremanElite || 0);
  if (key === 'engineer') max += (economy.upgrades.engineerCrew || 0);
  return max;
}

function getSaleMul()  { return Math.pow(1.5, economy.upgrades.saleBonus  || 0); }

function getShardMul() { return Math.pow(1.5, economy.upgrades.shardBonus || 0); }

function sellBoard() { doMassSellBoard(); }

function sellNail() { doMassSellNail(); }

function doMassSellBoard() {
  const range = document.getElementById('sellBoardRange');
  if (!range) return;
  const n = +range.value;
  if (n <= 0) return;
  const actual = Math.min(n, sawmillTotalSticks());
  let sold = 0;
  for (let i = 0; i < actual; i++) if (takeSawmillStick()) sold++;
  const earn = sold * SELL_PRICES.board * getSaleMul();
  economy.gold += earn;
  log(`Продано ${sold} досок на ${earn}◉`);
  updateTraderUI(); updateCurrencyUI();
}

function doMassSellNail() {
  const range = document.getElementById('sellNailRange');
  if (!range) return;
  const n = +range.value;
  if (n <= 0) return;
  const sold = Math.min(n, forge.nails);
  forge.nails -= sold;
  const earn = sold * SELL_PRICES.nail * getSaleMul();
  economy.gold += earn;
  log(`Продано ${sold} гвоздей на ${earn}◉`);
  updateTraderUI(); updateCurrencyUI();
}

function traderCost(key) {
  const u = TRADER_ITEMS[key];
  const lvl = economy.upgrades[key] || 0;
  if (u.costs) {
    if (lvl < u.costs.length) return u.costs[lvl];
    const last = u.costs[u.costs.length - 1];
    return Math.round(last * Math.pow(2, lvl - u.costs.length + 1));
  }
  if (lvl >= u.max) return Infinity;
  let cost = u.base * Math.pow(u.mult, lvl);
  // Штраф за переполнение: после 3-й покупки цена растёт агрессивнее.
  // Для handyman штраф отключён: 20 разнорабочих — норма (стейджинг
  // ограничен, курьеры нужны массово), а с штрафом последний стоил
  // ~1.8M ◉. Остальные hire-типы (max 3-8) и weapon сохраняют штраф —
  // там он держит цену в разумных пределах.
  if (lvl >= 3 && key !== 'handyman') cost *= Math.pow(1.4, lvl - 2);
  return Math.round(cost);
}

function tryBuyFromTrader(key) {
  if (!isTraderItemUnlocked(key)) return false;
  if ((economy.upgrades[key] || 0) >= effectiveMax(key)) return false;
  const c = traderCost(key);
  if (!isFinite(c) || economy.gold < c) return false;
  economy.gold -= c;
  economy.upgrades[key] = (economy.upgrades[key] || 0) + 1;
  const u = TRADER_ITEMS[key];
  if (u.kind === 'hire') tiks.push(new Tik(u.role, 260 + Math.random() * 160, GROUND_Y - 3));
  updateTraderUI(); updateCurrencyUI();
  return true;
}


const trader = {
  state: 'away', x: -260, targetX: 0, stayTimer: 0, awayTimer: 60 * 60,
  wheelAngle: 0, bobPhase: 0,
  panelMinimized: false,
};

// ── Состояние панели торговца: свёрнута/развёрнута. ─────────────────────
// Раньше «свернуть» (`traderMin`) полностью скрывала панель, а на приезде
// панель открывалась развёрнутой на весь экран — это перекрывало игру и
// раздражало. Теперь:
//   - traderPanelEl.classList.add('minimized') → .tr-body скрыт CSS'ом,
//     видна только шапка (таймер, голда, кнопки);
//   - панель при приезде появляется сразу свёрнутой;
//   - `×` по-прежнему скрывает/выгоняет;
//   - `traderReopen` (🛒 на экране) открывает развёрнутой.
function _setTraderMinimized(flag) {
  trader.panelMinimized = !!flag;
  const p = document.getElementById('traderPanel');
  if (p) p.classList.toggle('minimized', !!flag);
  const b = document.getElementById('traderMin');
  if (b) {
    b.textContent = flag ? '+' : '–';
    b.title = flag ? 'Развернуть' : 'Свернуть';
  }
}
function updateTrader() {
  trader.bobPhase += 0.05;
  if (trader.state === 'arriving') trader.wheelAngle += 0.12;
  else if (trader.state === 'leaving') trader.wheelAngle -= 0.12;
  if (trader.state === 'away') {
    trader.awayTimer--;
    if (trader.awayTimer <= 0) {
      trader.state = 'arriving';
      trader.targetX = player.x + 100;
      trader.x = -260;
    }
  } else if (trader.state === 'arriving') {
    trader.x += 1.2;
    if (trader.x >= trader.targetX) {
      trader.x = trader.targetX; trader.state = 'parked';
      const caravanMul = 1 + (economy.upgrades.caravan || 0);
      trader.stayTimer = Math.round(90 * 60 * caravanMul);
      // Панель НЕ открываем. Вместо неё setInterval в 18-main.js (250мс)
      // увидит trader.state==='parked' и покажет круглую кнопку traderReopen
      // 🛒 в правом верхнем углу. Игрок сам решает, открывать ли покупки.
      // Клик по кругу развернёт панель — это явное намерение торговать.
      const p = document.getElementById('traderPanel');
      if (p) p.classList.remove('shown', 'minimized');
      _setTraderMinimized(false);
      updateTraderUI();
    }
  } else if (trader.state === 'parked') {
    trader.stayTimer--;
    if (trader.stayTimer <= 0) {
      trader.state = 'leaving';
      const p = document.getElementById('traderPanel');
      if (p) p.classList.remove('shown', 'minimized');
    }
  } else if (trader.state === 'leaving') {
    trader.x -= 1.2;
    if (trader.x < -260) {
      const routeMul = Math.max(0.4, 1 - 0.1 * (economy.upgrades.tradeRoute || 0));
      trader.state = 'away';
      trader.awayTimer = Math.round(120 * 60 * routeMul);
      trader.x = -260;
    }
  }
}

function drawTrader() {
  if (trader.state === 'away') return;
  const x = trader.x, y = GROUND_Y;
  // Bob только при движении (arriving/leaving). На стоянке bob = 0 —
  // иначе телега «покачивается вверх-вниз» на 0.6px и раздражает.
  const _moving = trader.state === 'arriving' || trader.state === 'leaving';
  const bob = _moving ? Math.sin(trader.bobPhase) * 0.6 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 44, 4, 0, 0, Math.PI*2); ctx.fill();
  const bodyY = y - 46 + bob;
  ctx.fillStyle = '#8a5a30';
  ctx.fillRect(x - 45, bodyY, 90, 30);
  ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 44.5, bodyY + 0.5, 89, 29);
  ctx.fillStyle = '#6a4a20';
  ctx.fillRect(x - 42, bodyY + 30, 84, 4);
  // Раньше for..of по литеральному массиву [x-30, x+30] — 1 аллокация
  // массива на 2 элемента каждый кадр. Раскрыли в две итерации через
  // внутренний helper: визуально идентично, без мусора.
  const _drawWheel = (wx) => {
    ctx.save();
    ctx.translate(wx, y - 14 + bob);
    ctx.rotate(trader.wheelAngle);
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI*2);
    ctx.strokeStyle = '#3a2010'; ctx.lineWidth = 3; ctx.stroke();
    // 8 спиц: 4 пары через «+a / -a» — 4 итерации вместо 8 beginPath/stroke,
    // но при этом симметричный внешний вид. Экономит 4 вызова на колесо.
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const c = Math.cos(a) * 14, s = Math.sin(a) * 14;
      ctx.beginPath();
      ctx.moveTo(c, s); ctx.lineTo(-c, -s);
      ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI*2);
    ctx.fillStyle = '#3a2010'; ctx.fill();
    ctx.restore();
  };
  _drawWheel(x - 30);
  _drawWheel(x + 30);
  ctx.fillStyle = '#c8b88a';
  ctx.beginPath();
  ctx.moveTo(x - 50, bodyY);
  ctx.quadraticCurveTo(x, bodyY - 22, x + 50, bodyY);
  ctx.lineTo(x + 45, bodyY + 2);
  ctx.quadraticCurveTo(x, bodyY - 18, x - 45, bodyY + 2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#ffd060';
  ctx.beginPath(); ctx.arc(x + 48, bodyY + 6, 5, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x + 48, bodyY + 6, 5, 0, Math.PI*2); ctx.stroke();
  // (надпись «ТОРГОВЕЦ» убрана — телега и панель сами сигналят о визите)
}


const trGoldValEl = document.getElementById('trGoldVal');
const traderPanelEl = document.getElementById('traderPanel');
const traderBuyEl = document.getElementById('traderBuyItems');
const traderSellEl = document.getElementById('traderSellItems');
function buildTraderDOM() {
  traderBuyEl.innerHTML = '';
  for (const key of TRADER_KEYS) {
    const btn = document.createElement('div');
    btn.className = 'item'; btn.dataset.key = key;
    btn.innerHTML = `<div class="label"></div><div class="sub"></div><div class="cost"></div>`;
    btn.addEventListener('click', () => tryBuyFromTrader(key));
    traderBuyEl.appendChild(btn);
  }
  traderSellEl.innerHTML = '';
  const sellB = document.createElement('div');
  sellB.className = 'item'; sellB.dataset.sell = 'board';
  sellB.innerHTML = `<div class="label">Продать доску</div><div class="sub">из пилорамы</div><div class="cost"></div>`;
  sellB.addEventListener('click', sellBoard);
  traderSellEl.appendChild(sellB);
  const sellN = document.createElement('div');
  sellN.className = 'item'; sellN.dataset.sell = 'nail';
  sellN.innerHTML = `<div class="label">Продать гвоздь</div><div class="sub">из кузницы</div><div class="cost"></div>`;
  sellN.addEventListener('click', sellNail);
  traderSellEl.appendChild(sellN);
}

function updateTraderUI() {
  if (!traderPanelEl.classList.contains('shown')) return;
  for (const key of TRADER_KEYS) {
    const u = TRADER_ITEMS[key];
    const lvl = economy.upgrades[key] || 0;
    const cost = traderCost(key);
    const maxed = lvl >= effectiveMax(key);
    const locked = !isTraderItemUnlocked(key);
    const poor = !maxed && !locked && economy.gold < cost;
    const btn = traderBuyEl.querySelector(`.item[data-key="${key}"]`);
    if (!btn) continue;
    btn.classList.toggle('maxed', maxed);
    btn.classList.toggle('disabled', locked || (!maxed && poor));
    btn.querySelector('.label').textContent = locked ? '🔒 ' + u.label : u.label;
    btn.querySelector('.sub').textContent = locked ? 'открой в древе' : u.sub(lvl);
    const costEl = btn.querySelector('.cost');
    if (maxed) { costEl.textContent = '✓'; costEl.className = 'cost'; }
    else if (locked) { costEl.textContent = '?'; costEl.className = 'cost poor'; }
    else { costEl.textContent = '◉ ' + cost; costEl.className = 'cost' + (poor ? ' poor' : ''); }
  }
  const boardRange = document.getElementById('sellBoardRange');
  const nailRange = document.getElementById('sellNailRange');
  if (boardRange) {
    const total = sawmillTotalSticks();
    boardRange.max = Math.max(0, total);
    if (+boardRange.value > total) boardRange.value = total;
    const lbl = document.getElementById('sellBoardVal');
    if (lbl) lbl.textContent = boardRange.value + '/' + total;
  }
  if (nailRange) {
    const total = forge.nails;
    nailRange.max = Math.max(0, total);
    if (+nailRange.value > total) nailRange.value = total;
    const lbl = document.getElementById('sellNailVal');
    if (lbl) lbl.textContent = nailRange.value + '/' + total;
  }
  const boardSell = traderSellEl.querySelector('.item[data-sell="board"] .cost');
  if (boardSell) boardSell.textContent = '+' + (SELL_PRICES.board * getSaleMul()) + '◉';
  const nailSell = traderSellEl.querySelector('.item[data-sell="nail"] .cost');
  if (nailSell) nailSell.textContent = '+' + (SELL_PRICES.nail * getSaleMul()) + '◉';
}

function formatTraderTime(frames) {
  const sec = Math.max(0, Math.ceil(frames / 60));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m + ':' + String(s).padStart(2, '0');
}

