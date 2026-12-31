/* =========================================================
   起動：入力欄などのイベント登録と、最初の画面の表示（必ず最後に読み込む）
   ========================================================= */
document.addEventListener('click', e => {
  if (e.target.id === 'modal') {
    if (!rev && !ez && !org && !busy) closeModal();
    return;
  }
  if (e.target.id === 'celebrate') {
    closeCeleb();
    return;
  }
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  ACT[b.dataset.act]?.(b, e);
});
// 過去問・問題集の取り込み
document.addEventListener('change', e => {
  if (e.target.id === 'docqsel') {
    showDocQ(+e.target.value);
    return;
  }
  if (e.target.id === 'bmsel') {
    goBm(+e.target.value);
    return;
  }
  if (e.target.classList.contains('refill')) {
    const f = [...e.target.files],
      k = e.target.dataset.kind;
    e.target.value = '';
    refillPages(k, f);
    return;
  }
  if (e.target.id === 'orgspan') {
    if (org) org.span = e.target.checked ? 'rest' : 'one';
    return;
  }
  if (e.target.classList.contains('wizfile')) {
    wizSet(e.target.dataset.role, [...e.target.files]);
    return;
  }
  if (e.target.id === 'setfile') {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) importSetFile(f);
    return;
  }
  if (e.target.id === 'easyfile') {
    const f = [...e.target.files];
    e.target.value = '';
    easyImport(f);
    return;
  }
  if (e.target.id === 'bulkfile' && wiz) {
    wiz.bulk = [...e.target.files];
    bulkPreview();
    return;
  }
});
// 本試験形式：数字入力欄は3桁カンマ、Enterで次の欄へ
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches?.('.exin, .jamt')) return;
  e.preventDefault();
  const all = [...view.querySelectorAll('.msec.on .exin, .msec.on .jamt, .msec:only-of-type .exin')],
    i = all.indexOf(e.target);
  (all[i + 1] || e.target).focus();
  if (!all[i + 1]) e.target.blur();
});
document.addEventListener('input', e => {
  if (e.target.matches?.('.exin, .jamt')) mockDirty();
});
document.addEventListener('change', e => {
  if (e.target.matches?.('.jsel')) mockDirty();
});
document.addEventListener('focusout', e => {
  if (e.target.matches?.('.exin, .jamt')) {
    const n = toNum(e.target.value);
    if (n !== null && Number.isInteger(n) && Math.abs(n) >= 1000) e.target.value = n.toLocaleString('ja-JP');
  }
});
// 金額入力：全角数字→半角、3桁カンマ区切り
document.addEventListener('input', e => {
  if (!e.target.classList.contains('amt')) return;
  const d = e.target.value
    .replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[^0-9]/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, 12);
  e.target.value = d ? Number(d).toLocaleString('ja-JP') : '';
});
// 金額欄をタップしたら、その行を選択中にする
document.addEventListener('focusin', e => {
  if (e.target.classList?.contains('amt') && sess && !sess.done) setActive(e.target.closest('.row'));
});
// Enterキーで解答
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && cur === 'quiz' && e.target.classList?.contains('amt')) {
    e.preventDefault();
    if (!sess.done) grade(false);
  }
});

// iPad でアプリを切り替えたときも、模擬試験の途中経過を保存
document.addEventListener('visibilitychange', () => {
  if (document.hidden && cur === 'exsheet' && ex?.mode === 'mock' && !ex.graded) {
    clearTimeout(mockTimer);
    saveMockState();
  }
});
// スマホの「戻る」操作：出題中ならホームへ戻る（アプリからは抜けない）
window.addEventListener('popstate', () => {
  closeModal();
  if (cur === 'exsheet' && ex?.mode === 'mock' && !ex.graded) {
    clearTimeout(mockTimer);
    saveMockState();
  }
  if (cur === 'exsheet' || cur === 'doc') go('exams');
  else if (PLAY.includes(cur)) leaveToHome();
});
if (location.hash === '#play') history.replaceState(null, '', location.pathname + location.search);

// 学習記録・取り込んだ写真が消えにくいよう、保存領域の保護をお願いする
try {
  navigator.storage?.persist?.();
} catch (e) {}
// オフラインでも開けるようにする（電車の中など）
if ('serviceWorker' in navigator && location.protocol.startsWith('http'))
  navigator.serviceWorker.register('sw.js').catch(() => {});

checkBadges();
celebQ.length = 0; // 起動時は演出しない
setupPad();
go('home');
