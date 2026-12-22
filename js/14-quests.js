// ===== 14-quests.js — квесты =====

const stats = {
  totalHires: 0, treesChopped: 0, sticksInstalled: 0, boardsSold: 0,
  enemiesKilled: 0, upgradesPurchased: 0, shootersHired: 0,
  bossesKilled: 0, cherriesCollected: 0, goldEarned: 0,
};
const questState = {};
function renderQuests() {
  const el = document.getElementById('questList');
  if (!el) return;
  el.innerHTML = '';
  for (const q of QUESTS) {
    const st = questState[q.id];
    const cur = stats[q.stat] || 0;
    const prog = Math.min(cur, q.target);
    const row = document.createElement('div');
    row.className = 'quest-item' + (st.completed ? ' done' : '');
    row.dataset.qid = q.id;
    const parts = [];
    if (q.reward.shards) parts.push('◆' + q.reward.shards);
    if (q.reward.gold)   parts.push('◉' + q.reward.gold);
    if (q.reward.cherries) parts.push('🍒' + q.reward.cherries);
    row.innerHTML = `
      <div class="q-check"></div>
      <div class="q-body">
        <div class="q-text">${q.text}</div>
        <div class="q-prog">${prog} / ${q.target}</div>
      </div>
      <div class="q-reward">${parts.join(' ')}</div>
    `;
    el.appendChild(row);
  }
}

function showQuestToast(text, reward) {
  const el = document.createElement('div');
  el.className = 'quest-toast';
  el.textContent = `${text} — ${reward}`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3100);
}

function grantQuestReward(q) {
  const parts = [];
  if (q.reward.shards) { economy.shards += q.reward.shards; parts.push('+'+q.reward.shards+' ◆'); }
  if (q.reward.gold)   { economy.gold += q.reward.gold; stats.goldEarned += q.reward.gold; parts.push('+'+q.reward.gold+' ◉'); }
  if (q.reward.cherries){ economy.cherries += q.reward.cherries; parts.push('+'+q.reward.cherries+' 🍒'); }
  updateCurrencyUI();
  if (typeof updateTreeUI === 'function') updateTreeUI();
  showQuestToast('📜 ' + q.text, parts.join(' '));
  audio.questDone();
  const row = document.querySelector(`.quest-item[data-qid="${q.id}"]`);
  if (row) row.classList.add('flash');
  saveGame();
}

function checkQuests() {
  for (const q of QUESTS) {
    if (questState[q.id].completed) continue;
    const cur = stats[q.stat] || 0;
    if (cur >= q.target) {
      questState[q.id].completed = true;
      grantQuestReward(q);
      renderQuests();
    }
  }
}

