/* =========================================================
   学習記録の保存と集計（localStorage。写真・書き込みは docs-store.js の IndexedDB）
   ========================================================= */
const KEY = 'boki2_trainer_v1';
const QMAP = Object.fromEntries(QS.map(q => [q.id, q]));
const CMAP = Object.fromEntries(CATS.map(c => [c.id, c]));

const IS_WIDE = matchMedia('(min-width: 900px)').matches;
function defaults() {
  return {
    v: 2,
    rec: {},
    days: {},
    xp: 0,
    badges: {},
    ox: { n: 0, c: 0 },
    best: { combo: 0, perfect: false, oxTime: 0 },
    seenIntro: false,
    exr: {},
    set: {
      amount: true,
      scope: 'all',
      cats: [],
      count: 10,
      exam: '',
      goal: 10,
      pad: IS_WIDE,
      padEx: false, // 計算メモを開いておく（仕訳／本試験形式）
      padLeft: false, // 計算メモを左側に出す（左利き用）
      exInput: IS_WIDE || (matchMedia('(min-width: 700px)').matches && navigator.maxTouchPoints > 1) ? 'hand' : 'key', // 本試験形式の解答欄：手書き or キーボード
      finger: false,
      penSeen: false,
    },
  }; // 指でも書く／Apple Pencilを使ったことがある
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.rec) {
      const d = defaults();
      const m = {
        ...d,
        ...s,
        set: { ...d.set, ...(s.set || {}) },
        best: { ...d.best, ...(s.best || {}) },
        ox: { ...d.ox, ...(s.ox || {}) },
        badges: s.badges || {},
      };
      if (typeof s.xp !== 'number') {
        // 旧バージョンの記録からXPを引き継ぐ
        m.xp = Object.values(s.rec).reduce((a, r) => a + r.c * 10 + (r.n - r.c) * 2, 0);
        m.seenIntro = Object.keys(s.rec).length > 0;
      }
      return m;
    }
  } catch (e) {}
  return defaults();
}
let S = load();
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {
    toast('記録を保存できませんでした（プライベートブラウズでは保存されません）');
  }
}

function todayKey(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function countToday() {
  const t = todayKey();
  S.days[t] = (S.days[t] || 0) + 1;
}
function record(id, ok) {
  const r = S.rec[id] || { n: 0, c: 0 };
  if (r.s === undefined) r.s = r.last ? 1 : 0;
  r.n++;
  if (ok) r.c++;
  r.last = ok;
  r.s = ok ? r.s + 1 : 0;
  r.ts = Date.now();
  S.rec[id] = r;
  countToday();
  save();
}
function wrongIds() {
  return QS.filter(q => S.rec[q.id] && S.rec[q.id].last === false).map(q => q.id);
}
function stars(id) {
  const r = S.rec[id];
  if (!r) return 0;
  return Math.min(r.s !== undefined ? r.s : r.last ? 1 : 0, 3);
}
function masteredCount() {
  return QS.filter(q => stars(q.id) >= 3).length;
}
function totalAnswers() {
  return Object.values(S.days).reduce((a, b) => a + b, 0);
}
function streak() {
  let n = 0;
  const d = new Date();
  if (!S.days[todayKey(d)]) d.setDate(d.getDate() - 1);
  while (S.days[todayKey(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
