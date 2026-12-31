/* =========================================================
   番号チェック画面（あやしい番号をまとめて直す）
   ========================================================= */
let bmr = null; // {filter:'sus'|'all', sel:'p:3:1', buf:''}
function bmAll() {
  return ['prob', 'sheet', 'ans'].flatMap(p =>
    bmPane(p).map(v => ({
      ...v,
      pane: p,
      id: `${v.k}:${v.i}:${(v.k === 'a' ? docv.bm.a : docv.bm.p)[v.i].indexOf(v.m)}`,
    }))
  );
}
function bmSuspects() {
  // どれが「あやしい」か：自信なし／順番がおかしい／連番が飛んでいる／問題編にない番号
  const sus = new Map(),
    probNums = new Set(bmPane('prob').map(v => v.m.n)),
    probMax = Math.max(0, ...probNums);
  for (const pane of ['prob', 'sheet', 'ans']) {
    const list = bmPane(pane);
    list.forEach((v, i) => {
      const m = v.m,
        prev = i ? list[i - 1].m.n : null;
      let why = null;
      if (m.c) return;
      if (m.u || m.lo) why = '読み取りに自信なし';
      else if (prev != null && m.n <= prev) why = '順番がおかしい';
      else if (pane !== 'sheet' && prev != null && m.n !== prev + 1) why = `${prev + 1} が抜けている？`;
      else if (pane === 'sheet' && m.n < probMax && !probNums.has(m.n)) why = '問題編にない番号';
      if (why) sus.set(m, why);
    });
  }
  return sus;
}
// 覚えた数字の形で、まだ確かめていない番号を読み直す
function bmReread() {
  for (const pane of ['prob', 'sheet', 'ans']) {
    const vs = bmPane(pane),
      list = vs.map(v => v.m);
    list.forEach(rawRead);
    fixSeq(
      list,
      pane !== 'sheet',
      vs.map((v, i) => !i || vs[i - 1].i !== v.i)
    );
  }
}
function bmReview() {
  if (!docv) return;
  if (docv.bmEdit) bmToggle(false);
  const all = bmAll();
  bmr = bmr || { filter: bmSuspects().size ? 'sus' : 'all', sel: null, buf: '' };
  bmrRender();
  document.getElementById('modal').classList.add('show');
}
function bmrRender() {
  if (!docv || !bmr) return;
  const all = bmAll(),
    sus = bmSuspects(),
    nSus = all.filter(v => sus.has(v.m)).length,
    noThumb = all.some(v => !v.m.t && !v.m.c);
  const shown = bmr.filter === 'sus' ? all.filter(v => sus.has(v.m) || v.id === bmr.sel) : all;
  if (bmr.sel && !shown.some(v => v.id === bmr.sel)) bmr.sel = null;
  const card = v => {
    const m = v.m,
      why = sus.get(m),
      sel = v.id === bmr.sel;
    return `<button class="bmc ${why ? 'sus' : ''} ${m.c ? 'ok' : ''} ${sel ? 'sel' : ''}" data-act="bmrsel" data-id="${v.id}">
      ${m.t ? `<img src="${m.t}" alt="">` : '<span class="noimg">写真なし</span>'}
      <b>${sel && bmr.buf ? esc(bmr.buf) + '<i>▏</i>' : m.n}${m.c ? ' <em>✓</em>' : ''}</b>${why ? `<small>${why}</small>` : ''}</button>`;
  };
  const gaps = bmGaps(),
    it = docv.items[docv.qi];
  const sec = pane => {
    if (!it[pane].length) return '';
    const l = shown.filter(v => v.pane === pane),
      g = gaps[pane],
      soft = pane === 'sheet';
    const gapHTML = g.length
      ? `<div class="gapbox ${soft ? 'soft' : ''}"><span>${soft ? '解答用紙が見つかっていない問題（ノートで解く問題ならこのままでOK）' : '⚠️ 抜けている番号'}　<small>タップ → 写真の見出しをタップして追加</small></span>
      <div class="gapchips">${g.map(n => `<button class="gapchip" data-act="bmradd" data-pane="${pane}" data-n="${n}">＋ ${n}</button>`).join('')}</div></div>`
      : soft
        ? ''
        : '<p class="sub" style="margin:0 0 6px;font-size:12px">✓ 番号の抜けはありません</p>';
    return `<p class="label" style="margin:14px 0 6px">${ROLE[pane]}（${all.filter(v => v.pane === pane).length}か所${g.length && !soft ? `・<b class="r-bad">抜け ${g.length}</b>` : ''}）${!soft && all.some(v => v.pane === pane) ? ` <button class="mini" data-act="bmrenum" data-pane="${pane}">続き番号で付け直す</button>` : ''}</p>${gapHTML}${l.length ? `<div class="bmgrid">${l.map(card).join('')}</div>` : ''}`;
  };
  const box = document.querySelector('#modal');
  let sheet = box.querySelector('.sheet');
  if (!sheet || !sheet.classList.contains('bmrsheet')) {
    box.innerHTML = '<div class="sheet bmrsheet"></div>';
    sheet = box.querySelector('.sheet');
  }
  const top = sheet.querySelector('.bmrbody')?.scrollTop || 0;
  sheet.innerHTML = `<div class="bmrbody"><h2>🔖 問題番号のチェック</h2>
    <p class="sub" style="margin:0 0 8px">写真の番号と、その下の数字（読み取った番号）を見くらべて、<b>ちがうものをタップ → 正しい番号を押す</b>だけ。直すたびに数字の形を覚えて、ほかの番号も読み直します。</p>
    <div class="seg" style="margin-bottom:4px"><button class="${bmr.filter === 'sus' ? 'on' : ''}" data-act="bmrfilter" data-v="sus">あやしいものだけ（${nSus}）</button><button class="${bmr.filter === 'all' ? 'on' : ''}" data-act="bmrfilter" data-v="all">すべて（${all.length}）</button></div>
    ${noThumb ? `<p class="trap" style="margin:8px 0 0"><span>写真の切り抜きがありません</span>前のバージョンで付けた番号です。<button class="mini" data-act="bmauto">写真から読み取り直す</button> と、切り抜きつきで確認できます。</p>` : ''}
    ${
      !all.length
        ? '<p class="sub center" style="margin:20px 0">番号がまだありません。「写真から読み取り直す」か「ページ上で追加」を使ってください。</p>'
        : (!shown.length
            ? `<p class="center" style="margin:14px 0 4px;font-weight:700">あやしい番号はありません${bmGapCount() ? '' : ' 🎉'}<br><span class="sub" style="font-weight:400">念のため「すべて」でも確認できます</span></p>`
            : '') + ['prob', 'sheet', 'ans'].map(sec).join('')
    }
    </div>
    <div class="bmpad">${bmr.sel ? `<div class="bmkeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d => `<button class="ck" data-act="bmrkey" data-k="${d}">${d}</button>`).join('')}<button class="ck fn" data-act="bmrkey" data-k="←">←</button><button class="ck fn cl" data-act="bmrkey" data-k="del">番号を消す</button><button class="ck eq" data-act="bmrkey" data-k="ok">${bmr.buf ? '決定 →' : '合っている →'}</button></div>` : '<p class="sub center" style="margin:6px 0">直したい番号をタップしてください</p>'}
      <div class="actions" style="margin-top:8px"><button class="btn ghost" data-act="bmrpage">ページ上で追加・写真の削除</button><button class="btn ghost" data-act="bmauto">読み取り直す</button><button class="btn ghost" data-act="docsort">${docv.d.sortBm ? (docv.d.pages.some(p => p.o != null) ? '整理した順に表示' : '取り込んだ順に表示') : '番号順に並べて表示'}</button><button class="btn primary" data-act="bmrclose">完了</button></div></div>`;
  sheet.querySelector('.bmrbody').scrollTop = top;
  sheet.querySelector('.bmc.sel')?.scrollIntoView({ block: 'nearest' });
}
function bmRenum(pane) {
  // 上から順に 1, 2, 3… と付け直す（読み取りがほとんど外れたとき用）
  if (!docv) return;
  const list = bmPane(pane);
  if (!list.length) return;
  const v = prompt(
    `${ROLE[pane]}の番号を、上から順に続き番号で付け直します。\nいちばん最初の問題は何番ですか？`,
    list[0].m.n
  );
  if (v == null) return;
  const n0 = parseInt(toNum(v), 10);
  if (!(n0 >= 1)) return;
  list.forEach((x, i) => {
    x.m.n = n0 + i;
    x.m.c = true;
    delete x.m.u;
    delete x.m.lo;
  });
  if (bmr) {
    bmr.sel = null;
    bmr.buf = '';
  }
  saveBm();
  bmrRender();
  toast(`${n0}〜${n0 + list.length - 1} を付けました`);
}
function bmrGet(id) {
  const [k, i, x] = id.split(':'),
    list = (k === 'a' ? docv.bm.a : docv.bm.p)[+i];
  return { list, x: +x, m: list && list[+x] };
}
function bmrCommit() {
  // 入力中の数字を確定。その番号から数字の形を覚えて、ほかを読み直す
  if (!bmr || !bmr.sel) return;
  const { m } = bmrGet(bmr.sel);
  if (!m) return;
  const n = parseInt(bmr.buf, 10);
  if (bmr.buf && n >= 1) {
    m.n = n;
  }
  m.c = true;
  delete m.u;
  delete m.lo;
  bmr.buf = '';
  if (learnMarker(m)) bmReread();
  saveBm();
}
function bmrNext(fromId) {
  // 次のあやしい番号（なければ次の番号）へ
  const all = bmAll(),
    sus = bmSuspects(),
    i = all.findIndex(v => v.id === fromId);
  const rest = [...all.slice(i + 1), ...all.slice(0, Math.max(i, 0))];
  const nx = rest.find(v => sus.has(v.m)) || (bmr.filter === 'all' ? rest.find(v => !v.m.c) : null);
  bmr.sel = nx ? nx.id : null;
}
function bmrKey(k) {
  if (!bmr || !bmr.sel) return;
  if (/^\d$/.test(k)) {
    if (bmr.buf.length < 3) bmr.buf = (bmr.buf === '0' ? '' : bmr.buf) + k;
  } else if (k === '←') bmr.buf = bmr.buf.slice(0, -1);
  else if (k === 'ok') {
    const id = bmr.sel;
    bmrCommit();
    bmrNext(id);
  } else if (k === 'del') {
    const { list, x } = bmrGet(bmr.sel),
      all = bmAll(),
      i = all.findIndex(v => v.id === bmr.sel),
      nx = all[i + 1];
    list.splice(x, 1);
    bmr.buf = '';
    // 同じページの後ろの番号は1つずつ前にずれる
    bmr.sel = null;
    if (nx) {
      const [k2, i2, x2] = nx.id.split(':'),
        [k1, i1] = all[i].id.split(':');
      bmr.sel = k1 === k2 && i1 === i2 ? `${k2}:${i2}:${+x2 - 1}` : nx.id;
    }
    bmReread();
    saveBm();
  }
  bmrRender();
  buzz(6);
}
function bmrSelect(id) {
  if (!bmr) return;
  if (bmr.sel && bmr.sel !== id && bmr.buf) bmrCommit(); // 入力途中でほかをタップしたら、そこまでを確定
  bmr.sel = bmr.sel === id && !bmr.buf ? null : id;
  bmr.buf = '';
  bmrRender();
}
function bmrClose() {
  if (bmr && bmr.sel && bmr.buf) bmrCommit();
  bmr = null;
  closeModal();
  if (!docv) return;
  renderBm();
  const nums = bmNumbers();
  if (nums.length) goBm(nums.includes(docv.bmCur) ? docv.bmCur : nums[0], false);
}
