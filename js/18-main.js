// ===== 18-main.js — init, loop, врапперы =====

// ── Мобильная подготовка страницы (без правок HTML/CSS) ────────────────
(function initMobileViewport() {
  let meta = document.querySelector('meta[name="viewport"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'viewport';
    document.head.appendChild(meta);
  }
  meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
  const st = document.createElement('style');
  st.textContent = `
    html, body { overscroll-behavior: none; -webkit-user-select: none; user-select: none;
                 -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
    * { -webkit-text-size-adjust: 100%; }
    canvas, #panel, #treeModal, #traderPanel, #questList, #uiBtn, button, .ui-tab-btn {
      touch-action: manipulation;
    }
    canvas { touch-action: none; }
  `;
  document.head.appendChild(st);
})();

// ── Мобильный лайт-режим: убираем тяжёлые CSS-анимации ─────────────────
(function injectMobileLiteCss() {
  const isMobile = (typeof window.matchMedia === 'function'
                    && window.matchMedia('(pointer: coarse)').matches)
                    || (window.innerWidth < 820 && 'ontouchstart' in window);
  if (!isMobile) return;
  const st = document.createElement('style');
  st.textContent = `
    #startMenu .menu-screen::before,
    #startMenu .menu-logo,
    #panel button#prestigeBtn,
    #startMenu .menu-screen::after,
    .quest-toast {
      animation: none !important;
    }
    #startMenu .menu-small,
    #startMenu .menu-play {
      -webkit-backdrop-filter: none !important;
      backdrop-filter: none !important;
    }
    /* Дерево навыков: box-shadow на 86 карточках при pan — десятки
       paint-областей, FPS-удар. transition тоже style-recalc при hover
       (на тач неактуален). */
    .tree-node { box-shadow: none !important; transition: none !important; }
    .tree-node:hover:not(.locked):not(.maxed):not(.hidden) {
      transform: translate(-50%,-50%) !important;
      box-shadow: none !important;
    }
    /* Маркеры-точки в конце SVG-рёбер (120 circle): при zoom 0.55 —
       1.6px, невидимы, каждый = paint-элемент. */
    .tree-svg circle[data-dot] { display: none; }
    /* Круглые концы stroke'ов дают +1px на конец — 240 лишних px paint. */
    .tree-svg path { stroke-linecap: butt; }
    .tree-center { box-shadow: 0 0 0 2px #fff !important; }
  `;
  document.head.appendChild(st);
})();

(function initStars() {
  for (let i = 0; i < 400; i++) {
    stars.push({
      x: (Math.random() - 0.5) * 4000,
      y: -200 - Math.random() * 5000,
      size: 0.5 + Math.random() * 1.6,
      twinkle: Math.random() * Math.PI * 2,
    });
  }
})();
// ── Мобильный CSS: крестики модалок всегда в углу экрана ────────────────
(function injectMobileModalCss() {
  const st = document.createElement('style');
  st.textContent = `
    @media (max-width: 820px) {
      #treeClose, #resetTreeClose, #traderClose, #traderMin {
        position: fixed !important;
        top: 8px !important;
        right: 8px !important;
        left: auto !important;
        bottom: auto !important;
        min-width: 44px !important;
        min-height: 44px !important;
        font-size: 22px !important;
        z-index: 2147483646 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      #traderMin { right: 60px !important; }
      /* На мобиле крестик fixed справа сверху — освобождаем для него место */
      #treeModal .ui-header { padding-right: 60px !important; }
      #treeModal.menu-mode .ui-header { padding-right: 60px !important; }
      /* Кнопка «Сбросить дерево» — в правом нижнем углу, чтобы не перекрывать
         валюты в заголовке модалки; крестик остаётся сверху справа */
      #treeResetBtn {
        position: fixed !important;
        bottom: 8px !important;
        right: 8px !important;
        top: auto !important;
        left: auto !important;
        min-height: 44px !important;
        max-width: calc(100vw - 16px) !important;
        font-size: 13px !important;
        padding: 6px 12px !important;
        z-index: 2147483646 !important;
        white-space: nowrap !important;
        box-sizing: border-box !important;
      }
      #resetTreeCancel, #resetTreeConfirm {
        min-height: 44px !important;
        min-width: 90px !important;
        font-size: 14px !important;
        padding: 8px 14px !important;
      }
      #treeModal, #resetTreeModal {
        max-width: 100vw !important;
        max-height: 100vh !important;
        padding: 8px !important;
        box-sizing: border-box !important;
      }
      #treeModal > *, #resetTreeModal > * {
        max-width: calc(100vw - 16px) !important;
        max-height: calc(100vh - 16px) !important;
        box-sizing: border-box !important;
      }
      #traderPanel {
        max-width: calc(100vw - 12px) !important;
        max-height: calc(100vh - 12px) !important;
      }
    }
  `;
  document.head.appendChild(st);
})();

// ── Стилизованное подтверждение (замена браузерного confirm) ────────────
function showConfirm(opts) {
  return new Promise((resolve) => {
    const m = document.getElementById('confirmModal');
    if (!m) { resolve(window.confirm(opts.text || '')); return; }
    m.querySelector('.confirm-title').textContent = opts.title || 'Подтвердите действие';
    m.querySelector('.confirm-text').textContent = opts.text || '';
    const ok = m.querySelector('#confirmOk');
    const cancel = m.querySelector('#confirmCancel');
    ok.textContent = opts.okLabel || 'OK';
    m.classList.add('shown');
    const finish = (v) => {
      m.classList.remove('shown');
      ok.onclick = null;
      cancel.onclick = null;
      m.onclick = null;
      document.removeEventListener('keydown', onKey);
      resolve(v);
    };
    ok.onclick = () => finish(true);
    cancel.onclick = () => finish(false);
    m.onclick = (e) => { if (e.target === m) finish(false); };
    const onKey = (e) => {
      if (e.key === 'Escape') finish(false);
      else if (e.key === 'Enter') finish(true);
    };
    document.addEventListener('keydown', onKey);
  });
}

let stagingSticks = [];
const shardsValEl = document.getElementById('shardsVal');
const goldValEl = document.getElementById('goldVal');
const cherriesValEl = document.getElementById('cherriesVal');
// let объявлены ДО resetEconomy — иначе TDZ-риск: функция (hoisted) при
// вызове до инициализации этих let упала бы в ReferenceError. Сейчас
// init() вызывает resetEconomy позже, но порядок должен быть явным.
let _lastShards = -1, _lastGold = -1, _lastCherries = -1;

function resetEconomy() {
  economy.shards = 0; economy.gold = 0; economy.cherries = 0;
  economy.upgrades = {};
  for (const node of SKILL_TREE.nodes) economy.upgrades[node.id] = 0;
  for (const k of TRADER_KEYS) economy.upgrades[k] = 0;
  _lastShards = -1; _lastGold = -1; _lastCherries = -1;
}
function updateCurrencyUI() {
  const s = Math.floor(economy.shards);
  const g = Math.floor(economy.gold);
  const c = Math.floor(economy.cherries);
  if (s !== _lastShards) { shardsValEl.textContent = s; treeShardsEl.textContent = s; _lastShards = s; }
  if (g !== _lastGold) { goldValEl.textContent = g; trGoldValEl.textContent = g; if (treeGoldEl) treeGoldEl.textContent = g; _lastGold = g; }
  if (c !== _lastCherries) { cherriesValEl.textContent = c; treeCherriesEl.textContent = c; _lastCherries = c; }
}

setInterval(() => {
  const el = document.getElementById('trTimer');
  if (!el) return;
  if (trader.state !== 'parked') { el.textContent = '⏱ —'; return; }
  const frames = trader.stayTimer;
  const secLeft = Math.ceil(frames / 60);
  if (secLeft <= 10) {
    const blink = Math.floor(performance.now() / 400) % 2;
    el.style.color = '#c02020';
    el.style.background = blink ? '#ffe0e0' : '#fff8e0';
    el.style.borderColor = '#f0b0b0';
  } else if (secLeft <= 30) {
    el.style.color = '#c06020';
    el.style.background = '#fff2dc';
    el.style.borderColor = '#f0c890';
  } else {
    el.style.color = '#8a6a30';
    el.style.background = '#fff8e0';
    el.style.borderColor = '#f0dca0';
  }
  el.textContent = '⏱ ' + formatTraderTime(frames);
}, 250);
document.getElementById('traderClose').addEventListener('click', () => {
  // × — прогнать торговца (телега уезжает).
  if (trader.state === 'parked') trader.stayTimer = 0;
  traderPanelEl.classList.remove('shown', 'minimized');
  _setTraderMinimized(false);
});
document.getElementById('traderMin').addEventListener('click', () => {
  // – — скрыть панель, торговец остаётся. Через ≤250мс setInterval
  // покажет круг 🛒, клик по которому снова откроет панель.
  traderPanelEl.classList.remove('shown', 'minimized');
  _setTraderMinimized(false);
});
document.getElementById('traderReopen').addEventListener('click', () => {
  // 🛒 — открыть панель развёрнутой.
  if (trader.state === 'parked') {
    traderPanelEl.classList.add('shown');
    _setTraderMinimized(false);
    updateTraderUI();
  }
});
setInterval(() => {
  const btn = document.getElementById('traderReopen');
  if (!btn) return;
  const panelOpen = traderPanelEl.classList.contains('shown');
  const show = trader.state === 'parked' && !panelOpen;
  btn.classList.toggle('shown', show);
}, 250);
document.getElementById('sellBoardRange').addEventListener('input', e => {
  const total = sawmillTotalSticks();
  document.getElementById('sellBoardVal').textContent = e.target.value + '/' + total;
});
document.getElementById('sellNailRange').addEventListener('input', e => {
  const total = forge.nails;
  document.getElementById('sellNailVal').textContent = e.target.value + '/' + total;
});
// ── UI Panel: вкладки, открытие/закрытие, бейджи ────────────────
const uiPanelEl = treeModalEl;
const UI_LAST_TAB_KEY = 'tikworld_ui_tab';
let uiActiveTab = (() => {
  try { return localStorage.getItem(UI_LAST_TAB_KEY) || 'tree'; }
  catch (e) { return 'tree'; }
})();
uiPanelEl.dataset.tab = uiActiveTab;
function uiSetTab(tab) {
  // В режиме главного меню доступны только настройки
  if (uiPanelEl.classList.contains('menu-mode') && tab !== 'settings') return;
  uiActiveTab = tab;
  uiPanelEl.dataset.tab = tab;
  try { localStorage.setItem(UI_LAST_TAB_KEY, tab); } catch (e) {}
  for (const btn of uiPanelEl.querySelectorAll('.ui-tab-btn')) {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  }
  for (const t of uiPanelEl.querySelectorAll('.ui-tab')) {
    t.classList.toggle('active', t.dataset.tab === tab);
  }
  if (tab === 'tree') {
    updateTreeUI(); updateCurrencyUI();
    _restoreTreeViewOrCenter();
  } else if (tab === 'trader') {
    updateTraderUI();
  } else if (tab === 'quests') {
    renderQuests();
  } else if (tab === 'settings') {
    if (typeof refreshSettingsUI === 'function') refreshSettingsUI();
  }
}
function uiOpen(tab) {
  // Открыто из главного меню — только настройки, без вкладок дерева/квестов
  if (typeof menuOpen !== 'undefined' && menuOpen) {
    uiPanelEl.classList.add('menu-mode');
    tab = 'settings';
  } else {
    uiPanelEl.classList.remove('menu-mode');
  }
  // Явная синхронизация .active и uiActiveTab. Раньше uiOpen() без
  // аргумента (кнопка ☰) НЕ вызывал uiSetTab: если uiActiveTab='settings'
  // (сохранён из прошлой сессии), а .active в HTML стоит на 'tree' (по
  // умолчанию) — модалка визуально показывала tree (по .active), но
  // `if (uiActiveTab === 'tree')` не срабатывал → ни sync-центр, ни
  // _centerTreeStable. treeView оставался дефолтным {0,0,zoom:1}, дерево
  // в левом-верхнем viewport'а, эмблема за нижним-правым краем —
  // «не по центру, в правом-нижнем углу». После закрыл-открыл работает,
  // потому что .active и uiActiveTab уже совпадают.
  if (!tab) tab = uiActiveTab;
  uiSetTab(tab);
  uiPanelEl.classList.add('shown');
  updateCurrencyUI();
  updateUiBadges();
  // Стабилизация размеров перед центрированием (см. _centerTreeStable).
  // Двойного rAF недостаточно: на мобиле transition модалки может ещё
  // идти (rect промежуточный), и centerTree посчитает zoom по нему.
  if (uiActiveTab === 'tree') {
    // Синхронный грубый центр сразу после .shown, до _centerTreeStable
    // (та ждёт 3 стабильных rAF ≈ 50 мс — за это время первый uiOpen
    // успевал показать дерево в (0,0)). panX/panY по emblem — сам
    // _centerTreeStable ниже пересчитает в те же значения (rect тот же,
    // визуально незаметно).
    {
      const _r = treeViewportEl.getBoundingClientRect();
      if (_r.width >= 100 && _r.height >= 100) {
        // Центр по эмблеме, zoom floor 0.7. Раньше был fit_all: на большом
        // дереве (1700×1500) и viewport 980×730 это zoom ≈ 0.47 — карточки
        // 36px, текст 4px, «всегда максимально отдалено, размыто». Теперь
        // первый кадр уже читаемый. _centerTreeStable через ~50 мс сдвинет
        // pan к центру фронта (zoom тот же — floor 0.7 в centerTree).
        const _p = _getPositions();
        // Десктоп: zoom 1.0 сразу (натуральный размер). Раньше fit_all на
        // большом дереве = 0.47 → «первый кадр максимально отдалён».
        // Мобилка: 0.55-floor, fit_all может быть меньше — но иначе дерево
        // не влезет вообще. _centerTreeStable ниже уточнит pan к центру
        // фронта, zoom не тронет (floor 1.0 в centerTree).
        const _isMobileFit2 = (typeof _isMobileCoarse !== 'undefined') && _isMobileCoarse;
        const _fitAll = Math.min((_r.width - 20) / _p.W, (_r.height - 20) / _p.H);
        const _z = _isMobileFit2
          ? Math.max(0.55, Math.min(1, _fitAll))
          : 1.0;
        treeView.zoom = _z;
        treeView.panX = _r.width  / 2 - _p.emblem.x * _z;
        treeView.panY = _r.height / 2 - _p.emblem.y * _z;
        applyTreeTransform();
      }
    }
    _restoreTreeViewOrCenter();
  }
}
function uiClose() {
  uiPanelEl.classList.remove('shown');
  uiPanelEl.classList.remove('menu-mode');
  // Сброс счётчика центрирования: если первый uiOpen упёрся в 40 попыток
  // (модалка не доехала, rect был маленький), при следующем открытии
  // centerTree должен начать с нуля, а не «сдаться сразу».
  _centerTreeTries = 0;
  _saveTreeView();
}
function updateUiBadges() {
  // Бейджи отключены
}
for (const btn of uiPanelEl.querySelectorAll('.ui-tab-btn')) {
  btn.addEventListener('click', () => uiSetTab(btn.dataset.tab));
}
document.getElementById('treeClose').addEventListener('click', uiClose);
document.getElementById('uiBtn')?.addEventListener('click', () => {
  if (uiPanelEl.classList.contains('shown')) uiClose();
  else uiOpen();
});
// updateUiBadges: пустой no-op, setInterval убран.
const resetTreeModalEl = document.getElementById('resetTreeModal');
document.getElementById('treeResetBtn').addEventListener('click', () => {
  const r = refundForReset();
  // Надпись (30%) была устаревшей: refundForReset() уже много патчей
  // возвращает 0.7 (70%) от потраченных shards/gold и 1.0 (100%) вишен.
  // Расхождение путало игрока — «пишут 30%, а дают 70%».
  document.getElementById('resetTreeRefund').innerHTML = `
    <div style="color:#b8323c;">🍒 ${r.refundCherries} вишен
      <span style="color:#999; font-weight:400;">(100%)</span></div>
    <div style="color:#7a5ae0;">◆ ${r.refundShards} осколков
      <span style="color:#999; font-weight:400;">(70%)</span></div>
    <div style="color:#b08020;">◉ ${r.refundGold} золота
      <span style="color:#999; font-weight:400;">(70%)</span></div>
  `;
  resetTreeModalEl.classList.add('shown');
});
document.getElementById('resetTreeClose').addEventListener('click', () => {
  resetTreeModalEl.classList.remove('shown');
});
document.getElementById('resetTreeCancel').addEventListener('click', () => {
  resetTreeModalEl.classList.remove('shown');
});
document.getElementById('resetTreeConfirm').addEventListener('click', () => {
  resetSkillTree();
  resetTreeModalEl.classList.remove('shown');
});
let treeDragging = false, treeLastX = 0, treeLastY = 0, treeDragMoved = 0;
let treeSuppressClick = false;
let treeMouseStartPanX = 0, treeMouseStartPanY = 0;
treeViewportEl.addEventListener('mousedown', (e) => {
  _startTreePan();
  // Разрешаем начинать перетаскивание в любом месте, включая карточки.
  treeDragging = true;
  treeLastX = e.clientX; treeLastY = e.clientY;
  treeDragMoved = 0;
  treeMouseStartPanX = treeView.panX;
  treeMouseStartPanY = treeView.panY;
  treeViewportEl.classList.add('dragging');
});

// ── Touch в дереве: панорама 1 пальцем, пинч-зум 2 пальцами, тап = покупка ──
{
  let _tTouches = [];
  let _tPinchDist = 0, _tPinchZoom = 1, _tPinchMX = 0, _tPinchMY = 0;
  let _tDragX = 0, _tDragY = 0, _tMoved = 0;
  let _tStartPanX = 0, _tStartPanY = 0;

  treeViewportEl.addEventListener('touchstart', (e) => {
    _startTreePan();
    _tTouches = Array.from(e.touches);
    if (_tTouches.length === 1) {
      const t = _tTouches[0];
      _tDragX = t.clientX; _tDragY = t.clientY;
      _tMoved = 0;
      _tStartPanX = treeView.panX;
      _tStartPanY = treeView.panY;
    } else if (_tTouches.length === 2) {
      const t1 = _tTouches[0], t2 = _tTouches[1];
      _tPinchDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) || 1;
      _tPinchZoom = treeView.zoom;
      _tPinchMX = (t1.clientX + t2.clientX) / 2;
      _tPinchMY = (t1.clientY + t2.clientY) / 2;
    }
  }, { passive: true });

  treeViewportEl.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches.length === 1 && _tTouches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - _tDragX;
      const dy = t.clientY - _tDragY;
      treeView.panX += dx; treeView.panY += dy;
      _clampTreeView();
      applyTreeTransform();
      _tMoved += Math.abs(dx) + Math.abs(dy);
      _tDragX = t.clientX; _tDragY = t.clientY;
    } else if (e.touches.length === 2) {
      const t1 = e.touches[0], t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) || 1;
      const factor = dist / _tPinchDist;
      const newZoom = Math.max(0.3, Math.min(3, _tPinchZoom * factor));
      const rect = treeViewportEl.getBoundingClientRect();
      const mx = _tPinchMX - rect.left;
      const my = _tPinchMY - rect.top;
      const oldZoom = treeView.zoom;
      treeView.panX = mx - (mx - treeView.panX) * (newZoom / oldZoom);
      treeView.panY = my - (my - treeView.panY) * (newZoom / oldZoom);
      treeView.zoom = newZoom;
      applyTreeTransform();
      _tMoved += 5;
    }
  }, { passive: false });

  treeViewportEl.addEventListener('touchend', (e) => {
    // Pinch закончился (было 2, отпустили 1) — конец жеста, снимаем слой.
    if (_tTouches.length === 2) _endTreePan();
    // Все пальцы убраны — конец панорамы. Debounce 80 мс: быстрый тап
    // (start→end→start за 100 мс) не мигает слоем.
    if (e.touches.length === 0) _scheduleTreeEndPan();
    if (_tTouches.length === 1 && _tMoved < 12) {
      // Тап (движение < 12px суммарно). Откатываем pan, накопленный
      // микро-движением пальца — иначе дерево едет на 5-20px после
      // каждого тапа, визуально «съезжает». Свайп (>= 12px) оставляет pan.
      if (treeView.panX !== _tStartPanX || treeView.panY !== _tStartPanY) {
        treeView.panX = _tStartPanX;
        treeView.panY = _tStartPanY;
        applyTreeTransform();
      }
      const t = _tTouches[0];
      const el = document.elementFromPoint(t.clientX, t.clientY);
      const nodeEl = el && el.closest ? el.closest('.tree-node') : null;
      if (nodeEl && nodeEl.dataset.nodeId) {
        const node = getTreeNode(nodeEl.dataset.nodeId);
        if (node && typeof tryBuyNode === 'function') {
          if (tryBuyNode(node)) updateTreeUI();
        }
      }
      // ВАЖНО: после touch-тапа браузер синтезирует click на том же
      // .tree-node, где висит свой tryBuyNode → двойная покупка за один
      // тап (touch + click). Подавляем этот click через treeSuppressClick
      // на 400мс (покрывает стандартную 300мс-задержку click на touch).
      // Через 400мс флаг снимается — следующий тап обрабатывается снова.
      treeSuppressClick = true;
      setTimeout(() => { treeSuppressClick = false; }, 400);
    }
    _tTouches = Array.from(e.touches);
    if (_tTouches.length === 1) {
      _tDragX = _tTouches[0].clientX;
      _tDragY = _tTouches[0].clientY;
      _tMoved = 99;
    } else {
      _tPinchDist = 0;
    }
  }, { passive: true });

  treeViewportEl.addEventListener('touchcancel', () => {
    if (treeView.panX !== _tStartPanX || treeView.panY !== _tStartPanY) {
      treeView.panX = _tStartPanX;
      treeView.panY = _tStartPanY;
      applyTreeTransform();
    }
    _tTouches = [];
    _tPinchDist = 0;
    _tMoved = 0;
  }, { passive: true });
}
window.addEventListener('mousemove', (e) => {
  if (!treeDragging) return;
  const dx = e.clientX - treeLastX, dy = e.clientY - treeLastY;
  treeDragMoved += Math.abs(dx) + Math.abs(dy);
  treeView.panX += dx; treeView.panY += dy;
  treeLastX = e.clientX; treeLastY = e.clientY;
  applyTreeTransform();
});
window.addEventListener('mouseup', () => {
  if (!treeDragging) return;
  treeDragging = false;
  treeViewportEl.classList.remove('dragging');
  if (treeDragMoved > 5) {
    treeSuppressClick = true;
    setTimeout(() => { treeSuppressClick = false; }, 0);
    _clampTreeView();
    applyTreeTransform();
    _saveTreeView();
  } else if (treeView.panX !== treeMouseStartPanX || treeView.panY !== treeMouseStartPanY) {
    // Клик без движения — откат pan от дрожания мыши. Иначе каждый
    // «клик по узлу» сдвигает дерево на 1-2px, и при многократных
    // кликах оно уползает.
    treeView.panX = treeMouseStartPanX;
    treeView.panY = treeMouseStartPanY;
    applyTreeTransform();
  }
  // Безусловно завершаем pan (класс .tree-panning снят даже при клике
  // без движения — mousedown всегда его включал).
  _endTreePan();
});
treeViewportEl.addEventListener('wheel', (e) => {
  e.preventDefault();
  const rect = _treeVpRectCache || treeViewportEl.getBoundingClientRect();
  const mx = e.clientX - rect.left, my = e.clientY - rect.top;
  const oldZoom = treeView.zoom;
  const factor = e.deltaY < 0 ? 1.15 : 1/1.15;
  const newZoom = Math.max(0.3, Math.min(3, oldZoom * factor));
  treeView.panX = mx - (mx - treeView.panX) * (newZoom / oldZoom);
  treeView.panY = my - (my - treeView.panY) * (newZoom / oldZoom);
  treeView.zoom = newZoom;
  _clampTreeView();
  applyTreeTransform();
  // Reflow слоя в новом масштабе — иначе при сильном изменении zoom
  // GPU-текстура растянется, текст поплывёт. Debounce: 10 wheel-событий
  // подряд не должны давать 10 reflow.
  _scheduleTreeLayerReflow();
}, { passive: false });
function refreshSettingsUI() {
  const gfxEl = document.getElementById('optGraphics');
  if (gfxEl) gfxEl.value = settings.graphicsQuality || 'auto';
  document.getElementById('optFPS').checked    = settings.showFPS;
  document.getElementById('optClouds').checked = settings.fewerClouds;
  document.getElementById('optDebris').checked = settings.fewerDebris;
  document.getElementById('optShake').checked  = settings.shakeEnabled;
  document.getElementById('optSound').checked  = audio.enabled;
  document.getElementById('optVolume').value   = Math.round(soundVolume * 100);
  document.getElementById('optMusic').checked  = music.enabled;
  document.getElementById('optMusicVol').value = Math.round(music.volume * 100);
}
document.getElementById('optFPS').addEventListener('change', e => { settings.showFPS = e.target.checked; saveGame(); });
document.getElementById('optGraphics').addEventListener('change', e => {
  settings.graphicsQuality = e.target.value || 'auto';
  applyGraphicsQuality();
  saveGame();
});
document.getElementById('optClouds').addEventListener('change', e => { settings.fewerClouds = e.target.checked; saveGame(); });
document.getElementById('optDebris').addEventListener('change', e => { settings.fewerDebris = e.target.checked; saveGame(); });
document.getElementById('timeSpeedBtn').addEventListener('click', () => {
  gameSpeedMultiplier = gameSpeedMultiplier === 1 ? 2 : 1;
  document.getElementById('timeSpeedBtn').classList.toggle('aim-on', gameSpeedMultiplier > 1);
  log(`Ускорение времени ×${gameSpeedMultiplier}`);
});
// ── Лифт: две скорости — «медленно» (без лифта) и «быстро» (×2.5 от без лифта) ──
// Режим хранится в settings.liftMode и восстанавливается в init().
function _liftBaseMul() {
  let base = 1 + 0.20 * (economy.upgrades.descentSpeed || 0)
              + 0.5  * (economy.upgrades.kingLift || 0)
              + 0.20 * (economy.upgrades.kingLiftSpeed || 0);
  if ((economy.upgrades.kingLiftTurbo || 0) > 0) base *= 4;
  return base;
}
function _liftNoLiftMul() {
  return 1 + 0.20 * (economy.upgrades.descentSpeed || 0);
}
const LIFT_FAST_RATIO = 2.5;
const LIFT_TURBO_BONUS = 1.6;
function _liftFastTotalMul() {
  const noLift = _liftNoLiftMul();
  const turbo = (economy.upgrades.kingLiftTurbo || 0) > 0 ? LIFT_TURBO_BONUS : 1;
  return noLift * LIFT_FAST_RATIO * turbo;
}
function _applyLiftMode(mode) {
  const base = _liftBaseMul();
  const noLift = _liftNoLiftMul();
  settings.liftMode = (mode === 'fast') ? 'fast' : 'slow';
  if (settings.liftMode === 'fast') {
    liftSpeedMul = _liftFastTotalMul() / base;
  } else {
    liftSpeedMul = noLift / base;
  }
}
// Индикация активного режима лифта: без неё обе кнопки выглядели
// одинаково, и игрок не понимал, какой режим включён сейчас.
function _refreshLiftButtons() {
  const slow = document.getElementById('liftSlowBtn');
  const fast = document.getElementById('liftFastBtn');
  if (!slow || !fast) return;
  const isFast = settings.liftMode === 'fast';
  slow.classList.toggle('aim-on', !isFast);
  fast.classList.toggle('aim-on', isFast);
}
document.getElementById('liftSlowBtn').addEventListener('click', () => {
  _applyLiftMode('slow');
  _refreshLiftButtons();
  log(`Лифт: медленно (×${_liftNoLiftMul().toFixed(2)} — как без лифта)`);
  if (typeof saveGame === 'function') saveGame();
});
document.getElementById('liftFastBtn').addEventListener('click', () => {
  _applyLiftMode('fast');
  _refreshLiftButtons();
  const turbo = (economy.upgrades.kingLiftTurbo || 0) > 0;
  log(`Лифт: быстро (×${_liftFastTotalMul().toFixed(2)}${turbo ? ' с турбо' : ''})`);
  if (typeof saveGame === 'function') saveGame();
});
const waveBtn = document.getElementById('waveBtn');
waveBtn.addEventListener('click', () => {
  if (wave.active) { audio.error(); return; }
  if (wave.countdown > 30) wave.countdown = 30;
});
setInterval(() => {
  const canPress = !wave.active && wave.countdown > 30;
  waveBtn.classList.toggle('cooldown', !canPress);
}, 300);
function init(preserveEconomy = false) {
  applyGraphicsQuality();
  layout();
  paused = false;
  const world = window._pendingWorld;
  window._pendingWorld = null;
  const savedTower = (world && world.tower && Array.isArray(world.tower.plan))
                     ? world.tower
                     : null;

  if (savedTower && savedTower.config && savedTower.config.floors > 0 && Array.isArray(savedTower.plan)) {
    BUILD_CONFIG.floors        = savedTower.config.floors;
    BUILD_CONFIG.baseCols      = savedTower.config.baseCols;
    BUILD_CONFIG.taperStrength = savedTower.config.taperStrength;
    plan = savedTower.plan;
  } else {
    plan = makePlan();
  }
  buildVerticalIndex();

  // ── Сдвиг плана башни, если GROUND_Y изменился между сессиями ──────────
  {
    const savedGY = (world && typeof world.groundY === 'number') ? world.groundY : GROUND_Y;
    const dy = GROUND_Y - savedGY;
    if (Math.abs(dy) > 0.5) {
      for (const p of plan) {
        p.y += dy;
        if (typeof p.standY === 'number') p.standY += dy;
      }
      if (typeof log === 'function') log(`Сдвиг башни на ${dy.toFixed(0)}px`);
    }
  }

  cherry.x = BUILD.centerX;
  cherry.count = (world && world.cherryState && world.cherryState.count)
                 || (1 + Math.min(prestigeLevel, 5));
  cherry.y = planTopY() - 34;
  cherry.ready = false; cherry.collected = false;
  sticks.length = 0; tiks.length = 0; trees.length = 0;
  triangles.length = 0; bullets.length = 0; scraps.length = 0;
  bossBullets.length = 0; playerProjectiles.length = 0;
  bossExplosions.length = 0;
  particles.length = 0; damageNumbers.length = 0;
  pitSticks.length = 0; clouds.length = 0;
  installed.clear(); reserved.clear();
  if (typeof _stickChunks !== 'undefined') _stickChunks.length = 0;

  if (savedTower && Array.isArray(savedTower.installed)) {
    for (const d of savedTower.installed) {
      if (!plan[d.idx]) continue;
      const s = new Stick(d.cx, d.cy, d.ca, {
        length: d.length, thickness: d.thickness, kind: d.kind,
        color: d.color, woodType: d.woodType,
      });
      s.setStatic(d.cx, d.cy, d.ca);
      s.location = 'installed';
      s.planIdx = d.idx;
      s.hasNail = !!d.hasNail;
      s.reinforced = d.reinforced || 0;
      s.hp = d.hp || 1;
      s.maxHp = d.maxHp || 1;
      installed.set(d.idx, s);
      sticks.push(s);
    }
  }
  
  // ── Сдвиг установленных балок на ту же dy ────────────────────────────────
  {
    const savedGY = (world && typeof world.groundY === 'number') ? world.groundY : GROUND_Y;
    const dy = GROUND_Y - savedGY;
    if (Math.abs(dy) > 0.5) {
      for (const s of installed.values()) {
        s.cy += dy;
        s.p1.y += dy;
        s.p2.y += dy;
        s.syncEndpoints();
      }
    }
  }

  sawmill.sticksByType = { pine: 0, oak: 0, birch: 0 };
  sawmill.processTimer = 0; sawmill.logQueue = []; sawmill.currentLog = null;
  stagingSticks = [];
  forge.scrap = 0; forge.nails = 0; forge.processTimer = 0; forge.nailsSinceFuel = 0;
  PALLET.nails = 0;
  MINE.ore = 0; MINE.timer = 0;
  MINE.cartState = 'inside'; MINE.cartT = 0;
  MINE.cartOutTimer = 0; MINE.insideTimer = 0;
  if (!preserveEconomy) resetEconomy();
  wave.active = false;
  wave.countdown = 900;
  wave.num = 0;
  wave.miniBossQueued = false;
  if (world && world.wave) {
    if (world.wave.active) {
      wave.num = Math.max(0, (world.wave.num || 1) - 1);
      wave.active = false;
      wave.countdown = 120;
      wave.toSpawn = 0;
      wave.spawnDelay = 0;
      wave.miniBossQueued = false;
    } else {
      wave.num        = world.wave.num || 0;
      if (typeof world.wave.countdown === 'number') wave.countdown = world.wave.countdown;
      wave.active     = false;
      wave.toSpawn    = 0;
      wave.spawnDelay = 0;
      wave.miniBossQueued = false;
    }
  }
  player.cooldown = 0; player.burstQueue = [];
  boss = null; bossSpawnedForThisClimb = false;
  king = new King(throne.x, throne.y);
  victory = null;
  document.getElementById('prestigeBtn').classList.remove('shown');
  let kingHasCherry = false;
  let kingStateSaved = null;
  let kingXSaved = null, kingYSaved = null, kingColSaved = null;
  let kingFacingSaved = null, kingVySaved = null, kingTimerSaved = 0;

  if (world && world.kingState) {
    kingHasCherry = !!world.kingState.hasCherry;
    kingStateSaved = world.kingState.state || null;
    if (typeof world.kingState.x === 'number') kingXSaved = world.kingState.x;
    if (typeof world.kingState.y === 'number') kingYSaved = world.kingState.y;
    if (typeof world.kingState.climbCol === 'number') kingColSaved = world.kingState.climbCol;
    if (typeof world.kingState.facing === 'number') kingFacingSaved = world.kingState.facing;
    if (typeof world.kingState.vy === 'number') kingVySaved = world.kingState.vy;
    if (typeof world.kingState.takingTimer === 'number') kingTimerSaved = world.kingState.takingTimer;
  }
  const cherryWasCollected = world && world.cherryState && world.cherryState.collected;
  const wasVictory = world && world.victoryState;

  if (wasVictory) {
    victory = { time: performance.now() };
    king.hasCherry = true;
    king.state = 'on_throne';
    king.x = throne.x;
    king.y = throne.y;
    cherry.collected = true;
    cherry.ready = false;
    paused = true;
    document.getElementById('prestigeBtn').classList.add('shown');
  } else if (kingHasCherry && kingStateSaved) {
    cherry.collected = true;
    cherry.ready = false;
    king.hasCherry = true;
    king.state = kingStateSaved;
    if (kingXSaved    !== null) king.x = kingXSaved;
    if (kingYSaved    !== null) king.y = kingYSaved;
    if (kingColSaved  !== null) king.climbCol = kingColSaved;
    if (kingFacingSaved !== null) king.facing = kingFacingSaved;
    if (kingVySaved   !== null) king.vy = kingVySaved;
    king.takingTimer = kingTimerSaved;
    bossSpawnedForThisClimb = !!world.bossSpawned;
  } else if (kingHasCherry) {
    cherry.collected = true;
    cherry.ready = false;
    king.hasCherry = true;
    king.state = 'returning';
    king.y = GROUND_Y - 6;
    bossSpawnedForThisClimb = false;
  } else if (kingStateSaved && (kingStateSaved === 'to_base'
                              || kingStateSaved === 'climbing'
                              || kingStateSaved === 'to_cherry')) {
    cherry.collected = false;
    cherry.ready = false;
    king.hasCherry = false;
    king.state = kingStateSaved;
    if (kingXSaved   !== null) king.x = kingXSaved;
    if (kingYSaved   !== null) king.y = kingYSaved;
    if (kingColSaved !== null) king.climbCol = kingColSaved;
    if (kingFacingSaved !== null) king.facing = kingFacingSaved;
    bossSpawnedForThisClimb = !!world.bossSpawned;
    // Проверка опоры: если climbing на сломанной балке — сразу падаем
    if (king.state === 'climbing') {
      const savedFloor = Math.max(0, Math.floor((GROUND_Y - king.y) / STICK_LEN));
      if (!kingFloorSupported(king, savedFloor)) {
        king.state = 'falling';
        king.vy = 0;
      }
    }
  } else if (cherryWasCollected) {
    cherry.collected = false;
    cherry.ready = false;
    king.hasCherry = false;
    king.state = 'on_throne';
    bossSpawnedForThisClimb = false;
  }

  if (king && king.hasCherry && king.state === 'on_throne' && !victory) {
    victory = { time: performance.now() };
    cherry.collected = true;
    cherry.ready = false;
    paused = true;
    bossSpawnedForThisClimb = false;
    document.getElementById('prestigeBtn').classList.add('shown');
    log('Восстановлена победа после загрузки');
  }
  if (world && world.bossState && !wasVictory) {
    const bs = world.bossState;
    const b = makeBossByVariant(bs.variant);
    if (typeof bs.x === 'number') b.x = bs.x;
    if (typeof bs.baseY === 'number') { b.baseY = bs.baseY; b.y = bs.baseY; }
    if (typeof bs.hp === 'number') b.hp = bs.hp;
    if (typeof bs.maxHp === 'number') b.maxHp = bs.maxHp;
    if (typeof bs.r === 'number') b.r = bs.r;
    if (typeof bs.rot === 'number') b.rot = bs.rot;
    if (typeof bs.bobPhase === 'number') b.bobPhase = bs.bobPhase;
    if (typeof bs.shotsPerVolley === 'number') b.shotsPerVolley = bs.shotsPerVolley;
    if (typeof bs.shootCooldown === 'number') b.shootCooldown = bs.shootCooldown;
    if (typeof bs.laserCooldown === 'number' && b.laserCooldown !== undefined) b.laserCooldown = bs.laserCooldown;
    if (typeof bs.teleportCooldown === 'number' && b.teleportCooldown !== undefined) b.teleportCooldown = bs.teleportCooldown;
    if (typeof bs.spawnCooldown === 'number' && b.spawnCooldown !== undefined) b.spawnCooldown = bs.spawnCooldown;
    if (typeof bs.riftCooldown === 'number' && b.riftCooldown !== undefined) b.riftCooldown = bs.riftCooldown;
    if (typeof bs.flareCooldown === 'number' && b.flareCooldown !== undefined) b.flareCooldown = bs.flareCooldown;
    if (typeof bs.shield === 'number' && b.shield !== undefined) {
      b.shield = bs.shield;
      b.maxShield = (typeof bs.maxShield === 'number') ? bs.maxShield : b.maxShield;
    }
    boss = b;
    bossSpawnedForThisClimb = true;
  }

  if (!wasVictory && !kingHasCherry && world && world.bossSpawned && !boss
      && king.state !== 'climbing'
      && king.state !== 'to_base'
      && king.state !== 'to_cherry') {
    king.state = 'on_throne';
    bossSpawnedForThisClimb = false;
  }

  if (world && world.traderState) {
    const ts = world.traderState;
    trader.state = ts.state || 'away';
    trader.x = typeof ts.x === 'number' ? ts.x : -260;
    trader.targetX = typeof ts.targetX === 'number' ? ts.targetX : 0;
    trader.stayTimer = typeof ts.stayTimer === 'number' ? ts.stayTimer : 0;
    trader.awayTimer = typeof ts.awayTimer === 'number' ? ts.awayTimer : 60 * 60;
  } else {
    trader.state = 'away'; trader.x = -260; trader.awayTimer = 60 * 60;
  }
  // На mobile — жёсткий кап 6 облаков, даже если пользователь отключил
  // «Меньше облаков» в настройках. Облака — крупные радиальные градиенты
  // (drawCloudShadows: 1 gradient × облако × 60 fps), плюс сами Cloud.draw
  // на 4–6 arc'ов каждый. 16 облаков на телефоне даёт заметный нагрев GPU
  // ради почти невидимого эффекта.
  // На мобиле 4 вместо 6: каждое облако — 8 arc + 2 fill + save/restore
  // в draw(), плюс они стабильно в кадре. 4 достаточно для «на небе
  // что-то плывёт», на 5" разница между 4 и 6 не читается.
  const _cloudCap = (typeof _isMobileCoarse !== 'undefined' && _isMobileCoarse) ? 4 : 16;
  const cloudCount = settings.fewerClouds ? 6 : _cloudCap;
  for (let i = 0; i < cloudCount; i++) {
    const size = 50 + Math.random() * 80;
    const speed = 0.1 + Math.random() * 0.25;
    clouds.push(new Cloud(Math.random() * WORLD.w, 0, size, speed));
  }
  // ── Деревья: восстанавливаем из сейва, если есть ──────────────────
  const savedTrees = world && Array.isArray(world.treeState) ? world.treeState : null;
  if (savedTrees && savedTrees.length > 0) {
    for (const td of savedTrees) {
      const tr = new Tree(td.x, td.type, td.growth ?? 0.2);
      tr.state = td.state || 'growing';
      tr.growth = td.growth ?? 0.2;
      tr.regrowTimer = td.regrowTimer || 0;
      if (typeof td._regrowMax === 'number') tr._regrowMax = td._regrowMax;
      tr.falling = !!td.falling;
      tr.fallAngle = td.fallAngle || 0;
      tr.fallTarget = td.fallTarget || 0;
      tr.chopProgress = td.chopProgress || 0;
      trees.push(tr);
    }
  } else {
    spawnTrees(true);
  }
  // ── Ресурсы: пилорама, кузница, шахта, паллет, яма ────────────────
  if (world && world.resources) {
    const r = world.resources;
    if (r.sawmill) {
      if (r.sawmill.sticksByType) {
        sawmill.sticksByType = {
          pine: r.sawmill.sticksByType.pine || 0,
          oak:  r.sawmill.sticksByType.oak  || 0,
          birch: r.sawmill.sticksByType.birch || 0,
        };
      }
      if (Array.isArray(r.sawmill.logQueue)) {
        sawmill.logQueue = r.sawmill.logQueue.map(l => ({ planks: l.planks, woodType: l.woodType }));
      }
      if (r.sawmill.currentLog) sawmill.currentLog = { ...r.sawmill.currentLog };
      if (typeof r.sawmill.processTimer === 'number') sawmill.processTimer = r.sawmill.processTimer;
    }
    if (r.forge) {
      if (typeof r.forge.scrap === 'number') forge.scrap = r.forge.scrap;
      if (typeof r.forge.nails === 'number') forge.nails = r.forge.nails;
      if (typeof r.forge.processTimer === 'number') forge.processTimer = r.forge.processTimer;
    }
    if (r.mine) {
      if (typeof r.mine.ore === 'number') MINE.ore = r.mine.ore;
      if (typeof r.mine.timer === 'number') MINE.timer = r.mine.timer;
    }
    if (r.pallet && typeof r.pallet.nails === 'number') {
      PALLET.nails = r.pallet.nails;
    }
    if (Array.isArray(r.pit)) {
      pitSticks.length = 0;
      for (const p of r.pit) pitSticks.push({ t: p.t, ang: p.ang });
    }
    if (Array.isArray(r.staging)) {
      stagingSticks = r.staging.slice();
    }
  }
  // ── Восстановление юнитов/предметов ──────────────────────────────
  if (world && world.unitState) {
    const us = world.unitState;
    // 1. Стики (кроме installed — они восстанавливаются выше)
    const stickRefs = [];
    if (Array.isArray(us.sticks)) {
      for (const d of us.sticks) {
        // Пропускаем installed — их уже создал блок savedTower.installed
        if (d.location === 'installed') { stickRefs.push(null); continue; }
        const cx = typeof d.cx === 'number' ? d.cx : 0;
        const cy = typeof d.cy === 'number' ? d.cy : GROUND_Y;
        const ca = typeof d.ca === 'number' ? d.ca : 0;
        const s = new Stick(cx, cy, ca, {
          length: d.length, thickness: d.thickness, kind: d.kind,
          color: d.color, woodType: d.woodType, planks: d.planks,
        });
        s.broken = !!d.broken;
        s.hasNail = !!d.hasNail;
        if (cy >= GROUND_Y - 6) {
          // Стик на земле — фиксируем статикой
          s.setStatic(cx, Math.min(cy, GROUND_Y - 4), ca);
          s.location = 'ground';
        } else {
          // Стик в воздухе — оставляем dynamic, пусть падает
          s.cx = cx; s.cy = cy; s.ca = ca;
          s.mode = 'dynamic'; s.asleep = false;
          s.vx = 0; s.vy = 0; s.va = 0;
          s.location = 'falling';
          s.syncEndpoints();
        }
        sticks.push(s);
        stickRefs.push(s);
      }
    }
    // 2. Скрапы
    if (Array.isArray(us.scraps)) {
      for (const d of us.scraps) {
        const sc = new Scrap(d.x, d.y);
        sc.vx = d.vx || 0; sc.vy = d.vy || 0;
        sc.size = d.size || 4;
        sc.rot = d.rot || 0;
        sc.rotSpeed = d.rotSpeed || 0;
        sc.mode = d.mode || 'ground';
        scraps.push(sc);
      }
    }
    // 3. Тики
    if (Array.isArray(us.tiks)) {
      for (const d of us.tiks) {
        const tik = new Tik(d.role, d.x, d.y);
        tik.state = 'idle';
        tik.haulKind = d.haulKind || null;
        tik.haulAmount = d.haulAmount || 0;
        tik.carryingNail = !!d.carryingNail;
        // Носимый стик не восстанавливаем в руках — при 'idle' он бы
        // «приклеился» к тику. Роняем на землю рядом с тиком; логика
        // при следующем тике сама подберёт его заново.
        if (typeof d.carryingIdx === 'number' && d.carryingIdx >= 0 && stickRefs[d.carryingIdx]) {
          const st = stickRefs[d.carryingIdx];
          st.carriedBy = null;
          st.location = 'ground';
          const nx = tik.x + 10;
          const ny = GROUND_Y - 4;
          st.setStatic(nx, ny, 0);
          st.location = 'ground';
        }
        // Носимая ноша (nails/ore) не сохраняется в руках — возвращаем в источник.
        if (d.haulKind === 'nails' && d.haulAmount > 0) {
          forge.nails = Math.min(getMaxNails(), forge.nails + d.haulAmount);
        } else if (d.haulKind === 'ore' && d.haulAmount > 0) {
          MINE.ore = Math.min(getMaxOre(), MINE.ore + d.haulAmount);
        }
        tik.haulKind = null;
        tik.haulAmount = 0;
        tik.carryingNail = false;
        tiks.push(tik);
      }
    }
    // Осиротевшие "carried" без хозяина — на землю
    for (const s of sticks) {
      if (s.location === 'carried' && !s.carriedBy) {
        s.location = 'ground';
        s.setStatic(s.cx, Math.min(s.cy, GROUND_Y - 4), 0);
      }
    }
  } else {
    spawnStartingTiks();
  }
  autoFitCamera();
  clampCamera();
  buildTraderDOM(); updateTraderUI();
  buildTreeDOM();
  updateCurrencyUI();
  if ((economy.upgrades.unlockAim || 0) > 0) {
    const ab = document.getElementById('aimBtn');
    if (ab) {
      ab.style.display = '';
      ab.classList.toggle('aim-on', !!settings.aimAssist);
    }
  }
  if ((economy.upgrades.timeSpeed || 0) > 0) {
    const tb = document.getElementById('timeSpeedBtn');
    tb.style.display = '';
    tb.classList.toggle('aim-on', gameSpeedMultiplier > 1);
  }
  if ((economy.upgrades.kingLift || 0) > 0) {
    document.getElementById('liftSlowBtn').style.display = '';
    document.getElementById('liftFastBtn').style.display = '';
    _applyLiftMode(settings.liftMode || 'slow');
    if (typeof _refreshLiftButtons === 'function') _refreshLiftButtons();
  } else {
    liftSpeedMul = 1;
  }
  initFireflies();
  initBgScene();
  resetBgScene();
  birds.length = 0;
  if (!preserveEconomy) {
    for (const k in stats) stats[k] = 0;
    for (const q of QUESTS) questState[q.id].completed = false;
    window._qsCherryTracked = false;
    window._qsBossWasAlive = false;
    renderQuests();
  }
}

function doPrestige() {
  if (!victory) return;
  prestigeLevel++;
  init(true);
  paused = false;
  economy.shards += 50 + prestigeLevel * 25;
  economy.gold += 25 + prestigeLevel * 15;
  updateCurrencyUI();
  log(`Престиж ${prestigeLevel}`);
  saveGame();
}

document.getElementById('pauseBtn').addEventListener('click', () => {
  if (menuOpen || victory) return;
  paused = !paused;
  log(paused ? '⏸ Пауза' : '▶ Продолжение');
});
document.getElementById('resetCam').onclick = autoFitCamera;
const aimBtn = document.getElementById('aimBtn');
if (aimBtn) {
  aimBtn.addEventListener('click', () => {
    settings.aimAssist = !settings.aimAssist;
    aimBtn.classList.toggle('aim-on', settings.aimAssist);
    saveGame();
  });
}
document.getElementById('prestigeBtn').addEventListener('click', () => doPrestige());
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left, my = e.clientY - rect.top;
  const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
  zoomAt(mx, my, factor);
}, { passive: false });

// ── Touch: панорамирование 1 пальцем, тап = выстрел, пинч = зум ────────
canvas.style.touchAction = 'none';
canvas.style.webkitUserSelect = 'none';
canvas.style.userSelect = 'none';
{
  let _touches = [];
  let _touchStartT = 0;
  let _pinchStartDist = 0;
  let _pinchStartScale = 1;
  let _pinchMidX = 0, _pinchMidY = 0;
  let _touchMoved = 0;
  let _touchLastX = 0, _touchLastY = 0;

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    audio.init(); audio.resume();
    if (music.enabled && !music.playing && audio._ready) music.start();
    _touches = Array.from(e.touches);
    if (_touches.length === 1) {
      const t = _touches[0];
      _touchStartT = performance.now();
      _touchMoved = 0;
      _touchLastX = t.clientX;
      _touchLastY = t.clientY;
    } else if (_touches.length === 2) {
      const t1 = _touches[0], t2 = _touches[1];
      _pinchStartDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) || 1;
      _pinchStartScale = camera.scale;
      _pinchMidX = (t1.clientX + t2.clientX) / 2;
      _pinchMidY = (t1.clientY + t2.clientY) / 2;
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches.length === 1 && _touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - _touchLastX;
      const dy = t.clientY - _touchLastY;
      camera.x += dx; camera.y += dy;
      clampCamera();
      _touchMoved += Math.abs(dx) + Math.abs(dy);
      _touchLastX = t.clientX; _touchLastY = t.clientY;
    } else if (e.touches.length === 2) {
      const t1 = e.touches[0], t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) || 1;
      const factor = dist / _pinchStartDist;
      const ns = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, _pinchStartScale * factor));
      const w = screenToWorld(_pinchMidX, _pinchMidY);
      camera.scale = ns;
      camera.x = _pinchMidX - w.x * ns;
      camera.y = _pinchMidY - w.y * ns;
      clampCamera();
      _touchMoved += 5;   // пинч = точно не тап
    }
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    const wasSingle = _touches.length === 1;
    if (e.touches.length === 0 && wasSingle) {
      const dt = performance.now() - _touchStartT;
      // Быстрый тап без смещения = выстрел (или крик короля, если попал по нему)
      if (dt < 300 && _touchMoved < 12 && !paused && !menuOpen) {
        const t = _touches[0];
        mouseX = t.clientX; mouseY = t.clientY;
        // Hit-зона 30px в экранных координатах — тап по королю даёт крик.
        if (king) {
          const rect = canvas.getBoundingClientRect();
          const ksx = rect.left + king.x * camera.scale + camera.x;
          const ksy = rect.top  + king.y * camera.scale + camera.y;
          const kdx = t.clientX - ksx, kdy = t.clientY - ksy;
          if (kdx * kdx + kdy * kdy < 900) { king.kingRoar(); return; }
        }
        shoot({ clientX: t.clientX, clientY: t.clientY, button: 0 });
      }
    }
    _touches = Array.from(e.touches);
    if (_touches.length === 2) {
      const t1 = _touches[0], t2 = _touches[1];
      _pinchStartDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) || 1;
      _pinchStartScale = camera.scale;
      _pinchMidX = (t1.clientX + t2.clientX) / 2;
      _pinchMidY = (t1.clientY + t2.clientY) / 2;
    } else if (_touches.length < 2) {
      _pinchStartDist = 0;
    }
    if (_touches.length === 1) {
      // после пинча — продолжаем как панорама одним пальцем
      _touchLastX = _touches[0].clientX;
      _touchLastY = _touches[0].clientY;
      _touchMoved = 99;    // блокируем случайный «тап на отпускании после пинча»
    }
  }, { passive: false });

  canvas.addEventListener('touchcancel', (e) => {
    _touches = [];
    _pinchStartDist = 0;
    _touchMoved = 0;
  }, { passive: false });
}
canvas.addEventListener('mousedown', (e) => {
  dragBtn = e.button;
  dragging = true; dragMoved = 0;
  lastMX = e.clientX; lastMY = e.clientY;
  canvas.classList.add('dragging');
  if (e.button !== 0) e.preventDefault();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('mousemove', (e) => {
  mouseX = e.clientX; mouseY = e.clientY;
  if (!dragging) return;
  const dx = e.clientX - lastMX, dy = e.clientY - lastMY;
  camera.x += dx; camera.y += dy;
  clampCamera();
  dragMoved += Math.abs(dx) + Math.abs(dy);
  lastMX = e.clientX; lastMY = e.clientY;
});
window.addEventListener('mouseup', (e) => {
  const wasDragging = dragging, moved = dragMoved, btn = dragBtn;
  dragging = false; dragBtn = -1;
  canvas.classList.remove('dragging');
  if (wasDragging && moved < 6 && btn === 0) {
    // Клик по королю — крик. Hit-зона 30px в экранных координатах
    // (king.r = 7, попасть сложно; промах = выстрел как обычно).
    if (king) {
      const rect = canvas.getBoundingClientRect();
      const ksx = rect.left + king.x * camera.scale + camera.x;
      const ksy = rect.top  + king.y * camera.scale + camera.y;
      const kdx = e.clientX - ksx, kdy = e.clientY - ksy;
      if (kdx * kdx + kdy * kdy < 900) { king.kingRoar(); return; }
    }
    shoot(e);
  }
});
window.addEventListener('keydown', (e) => {
  const step = 60;
  if (e.target && e.target.tagName === 'INPUT') return;
  switch (e.key) {
    case 'ArrowLeft':  camera.x += step; clampCamera(); break;
    case 'ArrowRight': camera.x -= step; clampCamera(); break;
    case 'ArrowUp':    camera.y += step; clampCamera(); break;
    case 'ArrowDown':  camera.y -= step; clampCamera(); break;
    case ' ':
      if (menuOpen) break;
      if (victory) break;
      paused = !paused;
      log(paused ? '⏸ Пауза' : '▶ Продолжение');
      e.preventDefault();
      break;
    case 'Home': autoFitCamera(); break;
    case 'Tab':
      e.preventDefault();
      if (uiPanelEl.classList.contains('shown')) uiClose();
      else uiOpen();
      break;
    case '1': case '2': case '3': {
      if (!uiPanelEl.classList.contains('shown')) break;
      const tabs = ['tree', 'quests', 'settings'];
      const tt = tabs[+e.key - 1];
      if (tt) uiSetTab(tt);
      break;
    }
    case 't': case 'T':
      if (uiPanelEl.classList.contains('shown') && uiActiveTab === 'tree') uiClose();
      else uiOpen('tree');
      break;
    case 'q': case 'Q':
      if (uiPanelEl.classList.contains('shown') && uiActiveTab === 'quests') uiClose();
      else uiOpen('quests');
      break;
    case 's': case 'S':
      if (uiPanelEl.classList.contains('shown') && uiActiveTab === 'settings') uiClose();
      else uiOpen('settings');
      break;
    case '+': case '=': zoomAt(W / 2, H / 2, 1.15); break;
    case '-': case '_': zoomAt(W / 2, H / 2, 1 / 1.15); break;
    case 'Escape':
      uiClose();
      document.getElementById('resetTreeModal').classList.remove('shown');
      break;
  }
});
['click','keydown','mousedown','touchstart'].forEach(ev => {
  window.addEventListener(ev, () => {
    audio.init();
    audio.resume();
    if (music.enabled && !music.playing && audio._ready) music.start();
  }, { once: false, passive: true });
});
// ── Периодические проверки: было setInterval ×4, теперь frameCounter % N.
let _lastBoss = null;
function _tickBossSound() {
  if (boss && boss !== _lastBoss) { audio.bossSpawn(); _lastBoss = boss; }
  if (!boss) _lastBoss = null;
}
function _tickVictorySound() {
  if (victory && !victory._played) { victory._played = true; audio.victory(); }
}

let _lastChopSound = 0;
function _tickChopSound() {
  // Защита от слишком частых вызовов (frameCounter может сработать на
  // ~133 мс, а нам нужно ~140 мс).
  const now = performance.now();
  if (now - _lastChopSound < 140) return;
  const zoomFrac = Math.max(0, Math.min(1, (camera.scale - 0.75) / 0.25));
  if (zoomFrac < 0.05) return;
  // Indexed for + Math.sqrt: _tickChopSound срабатывает каждые ~8 кадров и
  // перебирает все тики. hypot в разы дороже sqrt.
  const center = screenToWorld(W / 2, H / 2);
  const MAX_DIST = 220;
  const FADE = 80;
  const _cx = center.x, _cy = center.y;
  const _MAX2 = MAX_DIST * MAX_DIST;
  const _tLen = tiks.length;
  for (let i = 0; i < _tLen; i++) {
    const t = tiks[i];
    if (t.state !== 'chop' || t.swingAnim <= 0) continue;
    const dx = t.x - _cx, dy = t.y - _cy;
    const d2 = dx*dx + dy*dy;
    if (d2 > _MAX2) continue;
    const dist = Math.sqrt(d2);
    const distVol = Math.max(0, 1 - Math.max(0, dist - FADE) / (MAX_DIST - FADE));
    const vol = zoomFrac * distVol;
    if (vol < 0.05) continue;
    audio.chop(vol);
    _lastChopSound = now;
    break;
  }
}
function _tickBirdSound() {
  if (!audio._ready) return;
  const dayAmt = (1 - Math.cos(dayCycle.t * Math.PI * 2)) / 2;
  if (dayAmt < 0.55) return;
  if (Math.random() > 0.4) return;
  const zoomFrac = Math.max(0, Math.min(1, (camera.scale - 0.9) / 0.3));
  if (zoomFrac < 0.05) return;
  const center = screenToWorld(W / 2, H / 2);
  // Indexed for + Math.sqrt: _tickBirdSound вызывается раз в 228 кадров, но
  // внутри сравнивает все живые объекты birds. hypot в разы дороже sqrt,
  // а переполнение при координатах ≤ W+300 невозможно.
  const _cx = center.x, _cy = center.y;
  let nearest = null, nearestD2 = Infinity;
  const _bLen = birds.length;
  for (let i = 0; i < _bLen; i++) {
    const b = birds[i];
    const dx = b.x - _cx, dy = b.y - _cy;
    const d2 = dx*dx + dy*dy;
    if (d2 < nearestD2) { nearestD2 = d2; nearest = b; }
  }
  const nearestD = nearest ? Math.sqrt(nearestD2) : Infinity;
  if (!nearest || nearestD > 260) return;
  const distVol = Math.max(0, 1 - Math.max(0, nearestD - 60) / 200);
  const vol = zoomFrac * distVol * 0.55;
  if (vol < 0.05) return;
  audio.bird(vol);
}
function _tickCherryTracker() {
  if (cherry.collected && !window._qsCherryTracked) { stats.cherriesCollected++; window._qsCherryTracked = true; }
  if (!cherry.collected && king && !king.hasCherry) window._qsCherryTracked = false;
}
QUESTS.forEach(q => questState[q.id] = { completed: false });
setInterval(checkQuests, 400);
// Cherry tracker: перенесено в loop() → _tickCherryTracker (см. выше).
document.getElementById('questCollapse')?.addEventListener('click', () => {
  const list = document.getElementById('questList');
  if (list.style.display === 'none') {
    list.style.display = 'flex';
    document.getElementById('questCollapse').textContent = '–';
  } else {
    list.style.display = 'none';
    document.getElementById('questCollapse').textContent = '+';
  }
});
// ── UI-клики: кнопки панели ─────────────────────────────────────────
for (const btn of document.querySelectorAll('#actionBar button')) {
  btn.addEventListener('click', () => audio.uiClick());
}
// Idempotent-подключение pauseBtn: cloneNode(true) снимает ВСЕ прежние
// листенеры (в т.ч. от предыдущих патчей), затем вешаем ровно один.
// Так не будет двойного toggle, если обработчик уже стоял.
{
  const _pb = document.getElementById('pauseBtn');
  if (_pb) {
    const _fresh = _pb.cloneNode(true);
    _pb.parentNode.replaceChild(_fresh, _pb);
    _fresh.addEventListener('click', () => {
      if (menuOpen || victory) return;
      paused = !paused;
      log(paused ? '⏸ Пауза' : '▶ Продолжение');
    });
  }
}
// ── UI-клики: вкладки uiPanel ───────────────────────────────────────
for (const btn of uiPanelEl.querySelectorAll('.ui-tab-btn')) {
  btn.addEventListener('click', () => audio.uiTab());
}

// Мобилка: автосейв реже. JSON.stringify + localStorage.setItem на большой
// башне (200+ sticks, installed, unitState) блокирует main thread на
// 30-100ms. Раз в 3с это ощущается как периодические фризы; на телефоне
// растягиваем до 8с. beforeunload и visibilitychange тоже сохраняют —
// потеря прогресса при вылете минимальна.
setInterval(saveGame, (typeof _isMobileCoarse !== 'undefined' && _isMobileCoarse) ? 8000 : 3000);
window.addEventListener('beforeunload', () => {
  if (!_wiping) saveGame();
  // Позиция/зум дерева сохраняются в uiClose; при F5 с открытой панелью
  // без этого сбрасывались бы к эмблеме при следующем открытии.
  // _saveTreeView() — no-op для дефолтного view.
  if (typeof _saveTreeView === 'function') _saveTreeView();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && !_wiping) saveGame(); });
optSound.checked = true;
optSound.addEventListener('change', e => {
  audio.enabled = e.target.checked;
  if (audio.master) audio.master.gain.value = e.target.checked ? soundVolume : 0;
  saveGame();
});
optVolume.addEventListener('input', e => {
  soundVolume = (+e.target.value) / 100;
  if (audio.master) audio.master.gain.value = audio.enabled ? soundVolume : 0;
});
optVolume.addEventListener('change', saveGame);
if (window._pendingAudioSettings) {
  optSound.checked = window._pendingAudioSettings.soundOn;
  optVolume.value = Math.round(window._pendingAudioSettings.volume * 100);
  soundVolume = window._pendingAudioSettings.volume;
  music.enabled = window._pendingAudioSettings.musicOn;
  music.volume  = window._pendingAudioSettings.musicVolume;
  if (optMusic) optMusic.checked = music.enabled;
  if (optMusicVol) optMusicVol.value = Math.round(music.volume * 100);
}

optMusic.checked = music.enabled;
optMusicVol.value = Math.round(music.volume * 100);
optMusic.addEventListener('change', e => {
  music.enabled = e.target.checked;
  if (music.enabled) music.start();
  else music.stop();
  saveGame();
});
optMusicVol.addEventListener('input', e => {
  music.setVolume(+e.target.value / 100);
});
optMusicVol.addEventListener('change', saveGame);
{
  const _wipeBtn = document.getElementById('wipeSaveBtn');
  if (_wipeBtn) _wipeBtn.addEventListener('click', async () => {
    const first = await showConfirm({
      title: 'Стереть весь прогресс?',
      text: 'Это необратимо. Всё сохранение, экономика, дерево, престиж и текущая башня будут удалены.',
      okLabel: 'Стереть',
    });
    if (!first) return;
    const second = await showConfirm({
      title: 'Последний раз: уверен?',
      text: 'Восстановить прогресс после стирания будет невозможно.',
      okLabel: 'Да, стереть',
    });
    if (!second) return;
    _wiping = true;
    wipeSave();
    location.reload();
  });
}
renderQuests();
let frameCounter = 0;
let lastFrameTime = performance.now();
function loop() {
  try {
  const now = performance.now();
  // Throttle: не тикаем чаще ~60 fps. Порог 8.5ms отсекает 120Hz, не
  // трогает 90Hz/60Hz. Чинит ×2-ускорение на 120Hz — счётчики
  // инкрементятся на каждый loop(), а не на dt. Ранний return попадает
  // в finally ниже (requestAnimationFrame(loop)).
  if (now - lastFrameTime < 8.5) return;
  const dt = now - lastFrameTime;
    NOW = now;
    VB.x0 = (0 - camera.x) / camera.scale;
    VB.y0 = (0 - camera.y) / camera.scale;
    VB.x1 = (W - camera.x) / camera.scale;
    VB.y1 = (H - camera.y) / camera.scale;
  lastFrameTime = now;
  if (dt > 0) {
    fpsAccum += 1000 / dt;
    fpsFrames++;
    if (fpsFrames >= 20) { lastFps = fpsAccum / fpsFrames; fpsAccum = 0; fpsFrames = 0; }
  }
  // Открытая UI-панель (дерево/настройки/квесты/трейдер) — останавливаем
  // update: canvas замирает, таймеры волн, физика, тики — стоят. Раньше
  // игра крутилась в фоне за панелью, что вместе с updateTreeUI давало
  // ощутимую просадку FPS, пока игрок листает дерево.
  const _uiPanelOpen = uiPanelEl && uiPanelEl.classList.contains('shown');
  const loops = (paused || menuOpen || _uiPanelOpen) ? 0 : (dbgSpeedMul * gameSpeedMultiplier);
  for (let s = 0; s < loops; s++) {
    // Обратный обход + splice dissolved: обломок башни после касания
    // земли помечается location='dissolved' в Stick.update, здесь
    // удаляется из массива. Порядок обратный — splice не ломает итерацию.
    // Заодно: instanced-обработка остальных sticks не меняется.
    for (let _si = sticks.length - 1; _si >= 0; _si--) {
      sticks[_si].update();
      if (sticks[_si].location === 'dissolved') sticks.splice(_si, 1);
    }
    collide();
    for (let _tri = 0; _tri < trees.length; _tri++) trees[_tri].update();
    updateSawmill();
    updateForge();
    updateMine();
    // updateTrader вызывается только когда торговец реально существует
    // (проверка внутри функции — так что вызов дёшев, но лишний tick
    // не помешает).
    updateTrader();
    for (let _ki = 0; _ki < tiks.length; _ki++) tiks[_ki].update();
    if (king) king.update();
    if (king) {
      if (king.hasCherry) cherry.ready = false;
      else cherry.ready = (installed.size === plan.length);
    }
    if (king && king.state === 'climbing' && !king.hasCherry && !bossSpawnedForThisClimb) {
      bossSpawnedForThisClimb = true;
      boss = makeBoss();
    }
    if (king && king.state === 'on_throne') {
      if (!king.hasCherry && !cherry.ready) bossSpawnedForThisClimb = false;
      if (king.hasCherry) { if (boss && boss.alive) boss.alive = false; boss = null; }
    }
    if (king && king.state === 'falling' && !king.hasCherry) {
      if (boss) { boss.alive = false; boss = null; }
      bossSpawnedForThisClimb = false;
    }
    if (boss && boss.alive) boss.update();
    if (boss && boss.alive && boss.hp <= 0) {
      killBoss();
    }
    if (boss && !boss.alive) boss = null;
    for (let i = bossBullets.length - 1; i >= 0; i--) {
      const b = bossBullets[i]; b.update();
      if (!b.alive) bossBullets.splice(i, 1);
    }
    updateWave();
    for (let i = triangles.length - 1; i >= 0; i--) {
      const t = triangles[i]; t.update();
      if (!t.alive) triangles.splice(i, 1);
    }
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i]; b.update();
      if (!b.alive) bullets.splice(i, 1);
    }
    for (let i = playerProjectiles.length - 1; i >= 0; i--) {
      const p = playerProjectiles[i]; p.update();
      if (!p.alive) playerProjectiles.splice(i, 1);
    }
    for (let i = player.burstQueue.length - 1; i >= 0; i--) {
      const q = player.burstQueue[i];
      if (q.delay <= 0) {
        playerProjectiles.push(new PlayerProjectile(q.originX, q.originY, q.vx, q.vy, q.kind, q.damage, q.explosive));
        player.burstQueue.splice(i, 1);
      } else q.delay--;
    }
    // Обратный обход + splice dissolved: beamDebris после растворения
    // помечается mode='dissolved', здесь удаляется из массива.
    for (let _sci = scraps.length - 1; _sci >= 0; _sci--) {
      scraps[_sci].update();
      if (scraps[_sci].mode === 'dissolved') scraps.splice(_sci, 1);
    }
    for (let _ci = 0; _ci < clouds.length; _ci++) clouds[_ci].update();
    updateParticles();
    if (player.cooldown > 0) player.cooldown--;
    updateShake();
    updateMotes();
    if (!paused && !menuOpen) dayCycle.t = (dayCycle.t + dayCycle.speed * (dbgSpeedMul * gameSpeedMultiplier)) % 1;
    updateFireflies();
    updateBirds();
    updateBgScene();
  }
  if (!paused && !menuOpen) {
    updateWeather();
    updateShootingStars();
  }
  // Зачистка растворённых/лежащих обломков башни раз в 15 кадров.
  // Если основной splice в Stick.update не сработал (старый сейв, edge
  // case) — sweep гарантированно уберёт broken-обломки из массива.
  // Проверка тривиальная (2 флага на stick), не влияет на FPS.
  // Очередь частиц каскада — 5 spawnParticles/кадр. На паузе не спавним:
  // updateParticles() не тикает (loops=0), частицы зависли бы.
  if (!paused && !menuOpen) _processCascadeParticles();
  if (frameCounter % 15 === 0) _sweepDissolvedSticks();
  if (frameCounter % 180 === 0) {
    // Без spread [...reserved]: итерация по Set напрямую. Удаление из Set
    // во время for..of по Set безопасно по spec (SetIterator корректно
    // пропускает удалённые элементы). Экономит аллокацию массива каждые
    // 180 кадров + индексированный обход tiks.
    const active = new Set();
    for (let _ti = 0; _ti < tiks.length; _ti++) {
      const t = tiks[_ti];
      if (t.role === 'builder' && t.targetSlotIdx >= 0) active.add(t.targetSlotIdx);
    }
    for (const idx of reserved) if (!active.has(idx)) reserved.delete(idx);
  }
  // Удаляем лишние falling-балки только У ЗЕМЛИ (cy > GROUND_Y - 80).
  // Раньше удалялись прямо в воздухе — при 6-колонной башне (200+
  // установленных) каскад превышал MAX_TOTAL_STICKS, и балки «немного
  // пролетев» исчезали на полпути. Теперь долетают до земли, где
  // растворение по _willLand естественно или удаление срабатывает.
  if (frameCounter % 60 === 0 && sticks.length > MAX_TOTAL_STICKS) {
    for (let i = 0; i < sticks.length && sticks.length > MAX_TOTAL_STICKS; i++) {
      const s = sticks[i];
      if (s.mode === 'dynamic' && s.location === 'falling'
          && s.cy > GROUND_Y - 80) {
        sticks.splice(i, 1); i--;
      }
    }
  }
  if (frameCounter % 600 === 0 && (economy.upgrades.regeneration || 0) > 0) {
    const heal = economy.upgrades.regeneration;
    for (const s of installed.values()) {
      if (s.hp < s.maxHp) {
        s.hp = Math.min(s.maxHp, s.hp + heal);
        s._damagedColor = null;
      }
    }
  }
  // ── Периодические проверки (перенесено из отдельных setInterval).
  // Частоты (при 60 fps): 15≈250мс, 12≈200мс, 8≈133мс, 228≈3.8с, 30≈500мс.
  // frameCounter инкрементится здесь же ниже (пост-инкремент), поэтому
  // проверки используют «текущее» значение — частота та же, что была у
  // setInterval. Работает и на паузе: эти проверки стоят вне ветки
  // `loops = 0` (paused) и вне раннего return при menuOpen, поэтому
  // выполняются независимо от того, идёт ли update/render.
  if (frameCounter % 15 === 0) _tickBossSound();
  if (frameCounter % 12 === 0) _tickVictorySound();
  if (frameCounter % 8  === 0) _tickChopSound();
  if (frameCounter % 228 === 0) _tickBirdSound();
  if (frameCounter % 30 === 0) _tickCherryTracker();
  // Пока UI-панель открыта — не дёргаем DOM-обновления: updateCurrencyUI
  // пишет в 3 DOM-элемента каждый кадр, updateTreeUI (при открытом дереве)
  // обходит ~172 DOM/SVG-элемента и делает isNodeVisible ×86, updateTraderUI
  // обходит 5 кнопок + 2 range. Всё это бессмысленно, пока игрок читает
  // дерево — данные обновятся в uiClose/на покупке. Экономит просадку
  // FPS при открытом дереве, даже когда canvas уже не рисуется.
  if (!_uiPanelOpen) {
    updateCurrencyUI();
    if (frameCounter % 20 === 0) {
      updateTraderUI();
      if (treeModalEl.classList.contains('shown')) updateTreeUI();
    }
  }
  // Динамический auto: раз в секунду пересчитываем уровень по нагрузке.
  // На маленькой башне auto поднимает графику, на большой — снижает.
  // Пока меню/UI-панель открыты — не дёргаем (бессмысленно, canvas не рисуется).
  if (frameCounter % 60 === 0 && !menuOpen && !_uiPanelOpen
      && settings.graphicsQuality === 'auto') {
    _refreshAutoQuality();
  }
  frameCounter++;
  // Не рисуем только когда открыто стартовое меню/оверлей меню.
  // При paused (пробел или победа) update уже пропускается через
  // `loops = 0` — состояние заморожено. Но draw продолжает выполняться,
  // чтобы:
  //  - при победе показать заставку «КОРОЛЬ ЗАБРАЛ ВИШЕНКУ!» из drawHUD;
  //  - при ручной паузе показать «⏸ ПАУЗА» из drawHUD;
  //  - после reload при victory не оставаться с пустым (коричневым) canvas
  //    (body.background: #2a1a0a просачивался наружу, потому что canvas
  //    не перерисовывался ни разу).
  // _uiPanelOpen объявлена выше в этой же функции loop — используется для
  // остановки update и теперь для остановки render. Пока панель открыта,
  // canvas не перерисовывается (остаётся с последнего кадра). Это
  // дополнительно снижает нагрузку при листании дерева навыков.
  const _startMenuShown = startMenuEl && startMenuEl.classList.contains('shown');
  if (menuOpen || _startMenuShown || _uiPanelOpen) {
    return;
  }
  // Мобильный адаптивный DPR — чётче при отдалении
  if (typeof maybeAdjustDpr === 'function') maybeAdjustDpr();
  ctx.setTransform(_DPR, 0, 0, _DPR, 0, 0);
  ctx.fillStyle = '#fafafa';
  ctx.fillRect(0, 0, W, H);
  // Math.random() вызывается только при активной тряске; в покое
  // (amp === 0) пропускаем 120 бесплатных вызовов/сек.
  let sX = 0, sY = 0;
  if (shakeState.amp > 0) {
    sX = (Math.random() - 0.5) * shakeState.amp;
    sY = (Math.random() - 0.5) * shakeState.amp;
  }
  ctx.setTransform(camera.scale * _DPR, 0, 0, camera.scale * _DPR,
                   (camera.x + sX) * _DPR, (camera.y + sY) * _DPR);
  drawSky();
  drawShootingStars();
  drawGodRays();
  drawHills();
  drawBgScene();
  for (const c of clouds) c.draw();
  drawBirds();
  drawMotes();
  drawGround();
  drawCloudShadows();
  drawFireflies();
  drawSawmill();
  drawForge();
  drawMine();
  drawPit();
  drawBuildSite();
  drawStaging();
  drawThrone();
  drawPlanOverlay();
  for (const t of trees) t.draw();
  drawSticksFrame();
  for (const sc of scraps) sc.draw();
  drawTrader();
  for (const t of triangles) t.draw();
  for (const b of bullets) b.draw();
  for (const b of bossBullets) b.draw();
  for (const p of playerProjectiles) p.draw();
  for (const t of tiks) t.draw();
  drawPlayer();
  if (boss && boss.alive) boss.draw();
  if (king) king.draw();
  drawExplosions();
  drawParticles();
  drawRain();
  drawAmbientTint();
  drawHUD();
  drawWaveBanner();
  drawVignette();
  } catch (err) {
    console.error('[loop] exception caught:', err);
  } finally {
    requestAnimationFrame(loop);
  }
}

let _resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(_resizeTimer);
  _resizeTimer = setTimeout(() => {
    resize(); autoFitCamera();
    // Раньше centerTree() — на большом дереве давал fit ≈ 0.2 («отдалено
    // и размыто» после каждого resize). Теперь: пересчёт rect'а, клэмп
    // pan'а в новых границах, reflow слоя под новый размер.
    _refreshTreeRect();
    if (treeModalEl.classList.contains('shown')) {
      _clampTreeView();
      applyTreeTransform();
      _reflowTreeLayer();
    }
  }, 150);
});
resize();
buildGroundTexture();
const _loaded = loadGame();
_applySkillCostOverride();
document.getElementById('optFPS').checked    = settings.showFPS;
document.getElementById('optClouds').checked = settings.fewerClouds;
document.getElementById('optDebris').checked = settings.fewerDebris;
init(_loaded);
initMotes();
renderQuests();
if (window._pendingAudioSettings) {
  optSound.checked = window._pendingAudioSettings.soundOn;
  optVolume.value = Math.round(window._pendingAudioSettings.volume * 100);
  music.enabled = window._pendingAudioSettings.musicOn;
  music.volume  = window._pendingAudioSettings.musicVolume;
  if (optMusic) optMusic.checked = music.enabled;
  if (optMusicVol) optMusicVol.value = Math.round(music.volume * 100);
  window._pendingAudioSettings = null;
}

log('Игра запущена');
const startMenuEl = document.getElementById('startMenu');
const menuNewGameBtn = document.getElementById('menuNewGame');
if (localStorage.getItem(SAVE_KEY)) menuNewGameBtn.style.display = '';
document.getElementById('menuPlay').addEventListener('click', () => {
  menuOpen = false;
  startMenuEl.classList.remove('shown');
  audio.init(); audio.resume();
  if (music.enabled && audio._ready) music.start();
});
document.getElementById('menuSettings').addEventListener('click', () => {
  uiOpen('settings');
});
menuNewGameBtn.addEventListener('click', async () => {
  const yes = await showConfirm({
    title: 'Начать новую игру?',
    text: 'Текущий прогресс будет удалён безвозвратно. Дерево навыков, экономика, престиж и сохранённая башня — всё обнулится.',
    okLabel: 'Начать заново',
  });
  if (!yes) return;
  _wiping = true;
  wipeSave();
  location.reload();
});
requestAnimationFrame(loop);

// =========================================================================
// Врапперы (установлены fix_3.py)
// Порядок: сначала звук, потом квесты — как в оригинале.
// =========================================================================
(function installWrappers() {
  const isFn = (x) => typeof x === 'function';

  // ── shoot ───────────────────────────────────────────────────────────────
  if (isFn(shoot)) {
    const original = shoot;
    shoot = function(e) {
      const hadCd = player.cooldown > 0;
      original(e);
      if (!hadCd && player.cooldown > 0) audio.shoot();
    };
  }

  // ── Tree.prototype.update ───────────────────────────────────────────────
  if (typeof Tree !== 'undefined' && isFn(Tree.prototype.update)) {
    const original = Tree.prototype.update;
    Tree.prototype.update = function() {
      const prevState = this.state;
      original.call(this);
      if (prevState === 'mature' && this.state === 'chopped') {
        if (this.x > VB.x0 - 100 && this.x < VB.x1 + 100) audio.thud();
      }
      // статистика для квестов
      if (prevState === 'mature' && this.state === 'chopped') stats.treesChopped++;
    };
  }

  // ── Tik.prototype.install ───────────────────────────────────────────────
  if (typeof Tik !== 'undefined' && isFn(Tik.prototype.install)) {
    const original = Tik.prototype.install;
    Tik.prototype.install = function(slot) {
      original.call(this, slot);
      audio.build();
      stats.sticksInstalled++;
    };
  }

  // ── tryBuyNode: звук + квесты в одном враппере ─────────────────────────
  if (isFn(tryBuyNode)) {
    const original = tryBuyNode;
    tryBuyNode = function(node) {
      const before = economy.upgrades[node.id] || 0;
      const ok = original(node);
      if (ok) {
        if ((economy.upgrades[node.id] || 0) > before) stats.upgradesPurchased++;
        audio.levelUp();
        saveGame();
      } else {
        audio.error();
      }
      return ok;
    };
  }

  // ── tryBuyFromTrader: звук + квесты ────────────────────────────────────
  if (isFn(tryBuyFromTrader)) {
    const original = tryBuyFromTrader;
    tryBuyFromTrader = function(key) {
      const ok = original(key);
      if (ok) {
        // Счётчик найма — только для реальных наёмов. Покупка оружия/апгрейда
        // оружия тоже проходит через tryBuyFromTrader, но наймом не является.
        const _item = TRADER_ITEMS[key];
        if (_item && _item.kind === 'hire') stats.totalHires++;
        if (key === 'shooter') stats.shootersHired++;
        audio.pop();
        saveGame();
      } else {
        audio.error();
      }
      return ok;
    };
  }

  // ── doMassSellBoard ─────────────────────────────────────────────────────
  if (isFn(doMassSellBoard)) {
    const original = doMassSellBoard;
    doMassSellBoard = function() {
      const before = sawmillTotalSticks();
      const goldBefore = economy.gold;
      original();
      const sold = before - sawmillTotalSticks();
      if (sold > 0) {
        stats.boardsSold += sold;
        stats.goldEarned += economy.gold - goldBefore;
        audio.coin();
      }
    };
  }

  // ── doMassSellNail ──────────────────────────────────────────────────────
  if (isFn(doMassSellNail)) {
    const original = doMassSellNail;
    doMassSellNail = function() {
      const goldBefore = economy.gold;
      original();
      if (economy.gold > goldBefore) {
        stats.goldEarned += economy.gold - goldBefore;
        audio.coin();
      }
    };
  }

  // ── Triangle.prototype.takeDamage ───────────────────────────────────────
  if (typeof Triangle !== 'undefined' && isFn(Triangle.prototype.takeDamage)) {
    const original = Triangle.prototype.takeDamage;
    Triangle.prototype.takeDamage = function(amount) {
      const wasAlive = this.alive;
      const res = original.call(this, amount);
      if (wasAlive && !this.alive) stats.enemiesKilled++;
      return res;
    };
  }

  // ── doPrestige ──────────────────────────────────────────────────────────
  if (isFn(doPrestige)) {
    const original = doPrestige;
    doPrestige = function() {
      const had = !!victory;
      original();
      if (had) audio.prestige();
    };
  }

  console.log('[fix_3] wrappers installed');
})();
