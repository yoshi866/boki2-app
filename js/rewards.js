/* =========================================================
   レベル・バッジ・お祝いの演出
   ========================================================= */
/* ---------- レベル ---------- */
const TITLES = [
  [1, '簿記ビギナー'],
  [3, '仕訳見習い'],
  [5, '仕訳の使い手'],
  [8, '2級チャレンジャー'],
  [12, '合格圏内'],
  [16, '仕訳マスター'],
  [22, '簿記2級の達人'],
];
function lvInfo(xp) {
  let lv = 1,
    need = 100,
    rest = xp;
  while (rest >= need) {
    rest -= need;
    lv++;
    need = 100 + (lv - 1) * 20;
  }
  const title = TITLES.filter(t => lv >= t[0]).pop()[1];
  return { lv, cur: rest, need, title };
}
function addXP(n) {
  const before = lvInfo(S.xp).lv;
  S.xp += n;
  const after = lvInfo(S.xp);
  if (after.lv > before) queueCelebrate('🎉', `レベルアップ！ Lv.${after.lv}`, `称号「${after.title}」`, true);
}

/* ---------- バッジ ---------- */
const BADGES = [
  { id: 'first', i: '🌱', n: 'はじめの一歩', d: 'はじめて問題に答えた', t: () => totalAnswers() >= 1 },
  { id: 'q50', i: '📗', n: '50問突破', d: 'のべ50問に回答', t: () => totalAnswers() >= 50 },
  { id: 'q200', i: '📘', n: '200問突破', d: 'のべ200問に回答', t: () => totalAnswers() >= 200 },
  { id: 'q500', i: '📚', n: '500問突破', d: 'のべ500問に回答', t: () => totalAnswers() >= 500 },
  { id: 'combo5', i: '🔥', n: '5連続正解', d: '5問連続で正解', t: () => S.best.combo >= 5 },
  { id: 'combo10', i: '💥', n: '10連続正解', d: '10問連続で正解', t: () => S.best.combo >= 10 },
  { id: 'perfect', i: '💯', n: 'パーフェクト', d: '5問以上のセットで全問正解', t: () => S.best.perfect },
  {
    id: 'goal',
    i: '🎯',
    n: '目標達成',
    d: '1日の目標問題数をクリア',
    t: () => (S.days[todayKey()] || 0) >= S.set.goal,
  },
  { id: 'streak3', i: '📅', n: '3日連続', d: '3日続けて学習', t: () => streak() >= 3 },
  { id: 'streak7', i: '🗓️', n: '1週間連続', d: '7日続けて学習', t: () => streak() >= 7 },
  { id: 'streak30', i: '👑', n: '30日連続', d: '30日続けて学習', t: () => streak() >= 30 },
  {
    id: 'allcat',
    i: '🧭',
    n: '全分野制覇',
    d: '全15分野に挑戦',
    t: () => CATS.every(c => QS.some(q => q.cat === c.id && S.rec[q.id])),
  },
  { id: 'master10', i: '⭐', n: '10問マスター', d: '10問を★3（3回連続正解）に', t: () => masteredCount() >= 10 },
  { id: 'masterAll', i: '🏆', n: '全問マスター', d: '全問を★3に', t: () => masteredCount() >= QS.length },
  { id: 'ox30', i: '⚡', n: '○×の鬼', d: '○×スピードで30問正解', t: () => S.ox.c >= 30 },
  { id: 'review10', i: '🩹', n: 'リベンジ', d: '復習モードで10問正解', t: () => (S.best.revenge || 0) >= 10 },
];
function checkBadges() {
  BADGES.forEach(b => {
    if (!S.badges[b.id] && b.t()) {
      S.badges[b.id] = Date.now();
      if (sess) sess.newBadges.push(b.id);
      queueCelebrate(b.i, `バッジ獲得！「${b.n}」`, b.d, false);
    }
  });
  save();
}

/* ---------- お祝い演出 ---------- */
const celebQ = [];
let celebTimer;
function closeCeleb() {
  clearTimeout(celebTimer);
  document.getElementById('celebrate').classList.remove('show');
  flushCelebrate();
}
function queueCelebrate(icon, title, sub, big) {
  celebQ.push({ icon, title, sub, big });
}
function flushCelebrate() {
  const el = document.getElementById('celebrate');
  if (el.classList.contains('show') || !celebQ.length) return;
  const c = celebQ.shift();
  el.innerHTML = `<div class="box"><div class="ic">${c.icon}</div><h2>${esc(c.title)}</h2><p class="sub" style="margin:0 0 16px">${esc(c.sub)}</p><button class="btn primary" data-act="closeCeleb">やったね！</button></div>`;
  el.classList.add('show');
  clearTimeout(celebTimer);
  celebTimer = setTimeout(closeCeleb, 3500);
  confetti(c.big ? 140 : 70);
  buzz([20, 40, 20]);
}
function confetti(n = 80) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.getElementById('confetti'),
    ctx = cv.getContext('2d');
  const W = (cv.width = innerWidth),
    H = (cv.height = innerHeight);
  const cols = ['#0f766e', '#2dd4bf', '#f59e0b', '#ef4444', '#7c3aed', '#3b82f6', '#22c55e'];
  const ps = Array.from({ length: n }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.3,
    y: H * 0.35,
    vx: (Math.random() - 0.5) * 12,
    vy: -Math.random() * 12 - 4,
    s: Math.random() * 6 + 4,
    r: Math.random() * 6,
    vr: (Math.random() - 0.5) * 0.3,
    c: cols[Math.floor(Math.random() * cols.length)],
  }));
  let frames = 0;
  (function tick() {
    ctx.clearRect(0, 0, W, H);
    let alive = 0;
    ps.forEach(p => {
      p.vy += 0.35;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      if (p.y < H + 20) {
        alive++;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      }
    });
    if (alive && ++frames < 240) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, W, H);
  })();
}
function buzz(p) {
  try {
    navigator.vibrate && navigator.vibrate(p);
  } catch (e) {}
}
