/* =========================================================
   どの画面からも使う小さな関数と、おすすめ出題
   ========================================================= */
const view = document.getElementById('view');
const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const yen = n => Number(n).toLocaleString('ja-JP');
const plain = html => html.replace(/<[^>]+>/g, '');
const pick = a => a[Math.floor(Math.random() * a.length)];
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function rateClass(r) {
  return r === null ? 'none' : r >= 80 ? 'good' : r >= 60 ? 'mid' : 'bad';
}
function merge(lines) {
  const m = new Map();
  lines.forEach(([a, v]) => m.set(a, (m.get(a) || 0) + v));
  return m;
}
function sameMap(a, b, useAmt) {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) {
    if (!b.has(k)) return false;
    if (useAmt && b.get(k) !== v) return false;
  }
  return true;
}
function starHTML(id) {
  const s = stars(id);
  return `<span class="stars" title="習熟度">${'★'.repeat(s)}<span class="off">${'★'.repeat(3 - s)}</span></span>`;
}

/* ---------- おすすめ出題（苦手・復習時期・未学習を優先） ---------- */
const DAY = 86400000,
  GAP = [0, 1, 3, 7, 14];
function smartPick(n, pool = QS) {
  const now = Date.now();
  return pool
    .map(q => {
      const r = S.rec[q.id];
      let w;
      if (!r)
        w = 1.6; // 未学習
      else if (r.last === false)
        w = 3; // 前回まちがえた
      else {
        const s = Math.min(r.s !== undefined ? r.s : 1, 4);
        w = now - (r.ts || 0) >= GAP[s] * DAY ? (s >= 3 ? 1.2 : 2) : 0.15; // 復習のタイミングが来たか
      }
      return { id: q.id, k: Math.pow(Math.random(), 1 / w) };
    })
    .sort((a, b) => b.k - a.k)
    .slice(0, n)
    .map(o => o.id);
}
