/* =========================================================
   計算メモのパネル（電卓・問題・解答のタブもここに出る）
   ========================================================= */
function setupPad() {
  document.body.insertAdjacentHTML(
    'beforeend',
    `<aside id="pad" aria-label="計算メモ">
    <button class="grab" data-act="padsize" aria-label="パネルの大きさを変える"></button>
    <div class="padhead"><div class="seg padtabs" role="tablist">${[
      ['memo', '✏️', 'メモ'],
      ['calc', '🧮', '電卓'],
      ['prob', '📄', '問題'],
      ['ans', '📖', '解答'],
    ]
      .map(
        ([v, i, l]) =>
          `<button class="tab-${v} ${v === 'memo' ? 'on' : ''}" role="tab" data-act="padtab" data-v="${v}"><i>${i}</i><span>${l}</span></button>`
      )
      .join('')}</div>
      <span class="sp"></span><button class="tool sizebtn" data-act="padsize" aria-label="パネルを大きくする"><i>⬆</i><span>大きく</span></button><button class="tool sidebtn" data-act="padside" aria-label="パネルを左右に移動">⇆</button><button class="tool closebtn" data-act="pad" aria-label="パネルを閉じる">✕</button></div>
    <div class="padtools">${inkBarHTML('pad')}<button class="tool zbtn" data-act="padzoom" aria-label="拡大">🔍 拡大</button></div>
    <div class="inkwrap padpaper" id="padInk"></div><div class="padans padprob" id="padProb"></div><div class="padans" id="padAns"></div>${calcHTML()}</aside>`
  );
  INKS.pad = new Ink(document.getElementById('padInk'), { name: 'pad', width: 2, noScroll: true });
  syncBar('pad');
  document.body.classList.toggle('pad-on', !!S.set.pad);
  document.body.classList.toggle('pad-left', !!S.set.padLeft);
  setPadTall(!!S.set.padTall, true);
}
// iPhone など縦長の画面：下のパネルの大きさを切り替える（ふつう／大きく）
function setPadTall(on, quiet) {
  if (!quiet) {
    S.set.padTall = on;
    save();
  }
  document.body.classList.toggle('pad-tall', on);
  document.querySelectorAll('.sizebtn').forEach(b => {
    b.innerHTML = on ? '<i>⬇</i><span>小さく</span>' : '<i>⬆</i><span>大きく</span>';
    b.setAttribute('aria-label', on ? 'パネルを小さくする' : 'パネルを大きくする');
  });
}
function setPadSide(left) {
  S.set.padLeft = left;
  save();
  document.body.classList.toggle('pad-left', left);
  toast(left ? '計算メモを左側に表示します（左利き用）' : '計算メモを右側に表示します');
}
function setPadable(on) {
  document.body.classList.toggle('padable', on);
}
function padBtnHTML() {
  return `<button class="homebtn padbtn ${S.set[padKey()] ? 'on' : ''}" data-act="pad" aria-label="メモ・電卓のパネルを開く／閉じる">✏️ メモ・電卓</button>`;
}
function newPage() {
  const k = INKS.pad;
  if (!k) return;
  k.clear();
  if (k.tool === 'eraser') k.setTool('ink');
} // 問題が変わったら計算メモを新しいページに（↶で戻せる）
