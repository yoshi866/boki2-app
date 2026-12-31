/* =========================================================
   画面の切り替えと、重ねて出す画面（モーダル）
   ========================================================= */
let cur = 'home';
const PLAY = ['quiz', 'done', 'ox', 'exsheet', 'doc'];
const PADS = ['quiz', 'ox', 'exsheet', 'doc'];
const padKey = () => (['exsheet', 'doc'].includes(cur) ? 'padEx' : 'pad');
function go(v) {
  if (cur === 'doc' && v !== 'doc') closeDoc();
  if (cur === 'exsheet' && v !== 'exsheet') {
    INKS.sheet?.destroy();
    delete INKS.sheet;
  }
  cur = v;
  view.className = 'v-' + v;
  clearInterval(oxTimer);
  clearInterval(exTimer);
  // スマホの「戻る」操作でアプリから抜けないよう、出題中は履歴を1つ積む
  if (PLAY.includes(v)) {
    if (location.hash !== '#play') history.pushState(null, '', '#play');
  } else if (location.hash === '#play') history.replaceState(null, '', location.pathname + location.search);
  document.body.classList.toggle('quiz', PLAY.includes(v));
  setPadable(PADS.includes(v));
  document.body.classList.toggle('pad-on', !!S.set[padKey()]);
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  ({ home: renderHome, stats: renderStats, settings: renderSettings, exams: renderExams })[v]?.();
  window.scrollTo({ top: 0, behavior: 'instant' });
}
function openModal(html) {
  const m = document.getElementById('modal');
  m.innerHTML = `<div class="sheet">${html}</div>`;
  m.classList.add('show');
}
function closeModal() {
  document.getElementById('modal').classList.remove('show');
  rev = null;
  ez = null;
  org = null;
  document.querySelector('.zoomview')?.click();
  if (bmr) {
    bmr = null;
    if (docv) renderBm();
  }
}
