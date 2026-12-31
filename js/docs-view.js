/* =========================================================
   取り込んだ問題セットを解く画面
   ========================================================= */
let docv = null;
function flushDocInk() {
  if (docv) Object.values(docv.pending).forEach(f => f());
}
function clearDocQ() {
  if (!docv) return;
  flushDocInk();
  docv.io?.forEach(o => o.disconnect());
  docv.io = null;
  INKS.doc?.destroy();
  delete INKS.doc;
  document.getElementById('padProb').innerHTML = '';
  document.getElementById('padAns').innerHTML = '';
}
function closeDoc() {
  if (!docv) return;
  clearDocQ();
  docv.urlMap.forEach(u => URL.revokeObjectURL(u));
  document.body.classList.remove('has-ans', 'has-prob', 'bm-edit');
  if (['ans', 'prob'].some(t => document.body.classList.contains('pad-' + t))) setPadTab('memo');
  docv = null;
}
function setPadTab(v) {
  // タブを切り替えても、問題・解答のスクロール位置を覚えておく
  const els = ['padProb', 'padAns'].map(id => document.getElementById(id)).filter(Boolean);
  els.forEach(el => {
    if (el.offsetParent) el.dataset.st = el.scrollTop;
  });
  ['ans', 'calc', 'prob'].forEach(t => document.body.classList.toggle('pad-' + t, v === t));
  els.forEach(el => {
    if (el.offsetParent && el.dataset.st) el.scrollTop = +el.dataset.st;
  });
  bmApplyPend();
  document.querySelectorAll('#pad .padtabs button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
}
function openPad(tab) {
  S.set.padEx = true;
  save();
  document.body.classList.add('pad-on');
  document.querySelectorAll('.padbtn').forEach(x => x.classList.add('on'));
  setPadTab(tab);
}
function showAnswers() {
  if (!docv) return;
  if (!docv.items[docv.qi].ans.length) {
    openWizard(docv.id, docv.qi);
    return;
  }
  openPad('ans');
}
function setZoom() {
  if (!docv) return;
  docv.zoom = docv.zoom >= 2 ? 1 : docv.zoom + 0.5;
  document.querySelectorAll('#pad .zwrap').forEach(z => (z.style.width = docv.zoom * 100 + '%'));
  toast(`拡大 ${docv.zoom * 100}%`);
}
// 表示の順番だけを問題番号の順にする（保存しているページの順番や書き込みは変えない）
function sortItemsByBm(items, bm) {
  items.forEach(it =>
    ['prob', 'sheet', 'ans'].forEach(k => {
      const store = k === 'ans' ? bm.a : bm.p;
      let prev = -Infinity;
      const l = it[k].map((i, pos) => {
        const ns = (store[i] || []).map(m => m.n).filter(n => n != null);
        const key = ns.length ? Math.min(...ns) : prev;
        prev = key;
        return { i, pos, key };
      });
      it[k] = l.sort((a, b) => a.key - b.key || a.pos - b.pos).map(v => v.i);
    })
  );
}
async function openDoc(id, opt = {}) {
  const d = await DB.doc(id);
  if (!d) {
    toast('見つかりませんでした');
    return;
  }
  if (d.fmt !== 3) await migrateDoc(d);
  const marks = await docMarks(id);
  closeDoc();
  d.opened = Date.now();
  DB.putDoc(d).catch(() => {});
  go('doc');
  const bm = (await DB.ink(id + ':bm').catch(() => null)) || { p: {}, a: {} };
  bm.p = bm.p || {};
  bm.a = bm.a || {};
  const items = docItems(d);
  if (d.sortBm) sortItemsByBm(items, bm);
  docv = { id, d, items, marks, bm, timers: {}, pending: {}, cache: {}, filter: false, zoom: 1, urlMap: new Map() };
  view.innerHTML = `
    <div class="qhead exhead"><div class="qtop"><button class="homebtn" data-act="home">← 一覧</button>
      <div class="qtop-r"><span class="prog doctitle">${esc(d.name)}</span><button class="homebtn ansbtn" data-act="docans"></button>${padBtnHTML()}</div></div>
      <div class="qnav"><span class="qmulti"><button class="tool" data-act="docq" data-v="-1" aria-label="前の問題">◀</button>
        <select id="docqsel" aria-label="問題を選ぶ"></select>
        <button class="tool" data-act="docq" data-v="1" aria-label="次の問題">▶</button>
        <button class="tool filtbtn" data-act="docfilter" aria-label="○以外だけ">×△だけ</button></span>
        <span class="bmnav" id="bmnav"><button class="tool" data-act="bmstep" data-v="-1" aria-label="前の問題へ">◀</button><select id="bmsel" aria-label="問題番号を選ぶ"></select><button class="tool" data-act="bmstep" data-v="1" aria-label="次の問題へ">▶</button></span>
        <button class="tool bmbtn" data-act="bmreview" aria-label="問題番号をチェック・修正">🔖<span class="lb"> 番号</span></button>
        <span class="stsum" id="stsum"></span><button class="tool" data-act="docbad" aria-label="次の×△のスタンプへ">次の×△ ↓</button></div>
      <div class="bmbar"><span class="sub" id="bmbarmsg" style="flex:1"></span><button class="mini" data-act="bmauto">🔍 写真から自動で探す</button><button class="mini" data-act="bmtoggle" style="background:var(--accent);color:var(--accent-text)">完了</button></div>
      <div class="extools">${inkBarHTML('doc', true)}<button class="tool fingerbtn ${S.set.finger ? 'on' : ''}" data-act="finger" aria-label="指でも書く">✋<span class="lb"> 指で書く</span></button></div></div>
    <div id="docq"></div>
    <div class="docadd">
      <button class="btn" data-act="wizadd">＋ この問題にページを追加</button>
      <button class="btn" data-act="wiznew">＋ 次の問題を取り込む</button>
      <button class="btn" data-act="organize" style="grid-column:1 / -1">🗂 写真の整理（並び替え・種類の変更・回転・削除・名前）</button>
    </div>
    <p class="note">書き込みと○△×は自動で保存されます</p>`;
  const pos = opt.q == null ? await DB.ink(id + ':pos').catch(() => null) : null; // 番号を指定せずに開いたら、前回の続きから
  if (!docv || docv.id !== id) return;
  const qi = Math.min(Math.max(opt.q ?? pos?.q ?? 0, 0), docv.items.length - 1);
  if (pos && pos.n != null) docv.bmCur = pos.n;
  showDocQ(qi);
  if (opt.answers) showAnswers();
  if (opt.review && (bmSuspects().size || bmGapCount())) {
    bmr = null;
    bmReview();
  }
  if (opt.edit) {
    bmToggle(true);
    if (opt.tab) openPad(opt.tab);
  }
}
function qLabel(i) {
  const m = docv.marks[i];
  return `問${i + 1}${m ? ' ' + MK[m.v].t : ''}`;
}
function inkPage(i, wrap) {
  const g = INKS.doc,
    dv = docv,
    key = dv.id + ':' + i;
  const save = () => {
    clearTimeout(dv.timers[i]);
    delete dv.pending[i];
    return DB.putInk(key, k.strokes).catch(() => toast('書き込みを保存できませんでした'));
  };
  const k = new Ink(wrap, {
    name: 'doc',
    norm: true,
    scroll: true,
    paper: true,
    width: 2.8,
    tool: g.tool,
    onDown: () => {
      g.cur = i;
    },
    onPush: () => g.pushed(i),
    onChange: () => {
      if (docv !== dv) return;
      dv.cache[i] = k.strokes;
      clearTimeout(dv.timers[i]);
      dv.pending[i] = save;
      dv.timers[i] = setTimeout(save, 400);
      // スタンプの数を集計しておく（一覧と上の集計に表示）
      const st = (dv.marks.st = dv.marks.st || {}),
        c = stampCount(k.strokes);
      if (JSON.stringify(st[i] || null) !== JSON.stringify(c)) {
        if (c) st[i] = c;
        else delete st[i];
        DB.putInk(dv.id + ':marks', dv.marks).catch(() => {});
        updateStampSum();
      }
    },
  });
  k.sleep(); // 画面の近くに来たら canvas を用意する（iPad のメモリ対策）
  g.add(i, k);
  if (dv.cache[i]) {
    k.strokes = dv.cache[i];
    k.redraw();
  } else
    DB.ink(key)
      .then(st => {
        if (st && st.length && docv === dv) {
          dv.cache[i] = st;
          if (!k.strokes.length) {
            k.strokes = st;
            k.redraw();
          }
        }
      })
      .catch(() => {});
  return k;
}
const LOST_HTML =
  '<div class="lostpg"><b>📷 この写真は読めなくなっています</b><span>上の「写真を入れ直す」から、同じ写真を選び直してください。書き込みと番号は残っています。</span></div>';
const pageImgHTML = (kind, i, p, label) =>
  p.lost ? LOST_HTML : `<img data-k="${kind}" data-i="${i}" alt="${label}" draggable="false" decoding="async">`;
const pageHTML = (i, label) => {
  const p = docv.d.pages[i];
  return `<div class="pgwrap"><div class="inkwrap pg" data-i="${i}" style="aspect-ratio:${p.w}/${p.h}">${pageImgHTML('p', i, p, label)}</div></div>`;
};
// 写真を保存領域から読んで表示する（画面の近くに来たページだけ）
async function loadPageImg(img) {
  if (!docv || img.dataset.ld) return;
  img.dataset.ld = '1';
  const dv = docv,
    kind = img.dataset.k,
    i = +img.dataset.i,
    key = kind + ':' + i;
  let u = dv.urlMap.get(key);
  if (!u) {
    const bl = await pageBlob(dv.id, kind, i);
    if (docv !== dv) return;
    if (!bl) {
      img.outerHTML = LOST_HTML;
      return;
    }
    u = dv.urlMap.get(key) || URL.createObjectURL(bl);
    dv.urlMap.set(key, u);
  }
  img.src = u;
}
function updateStampSum() {
  const el = document.getElementById('stsum');
  if (!el || !docv) return;
  const t = stampTotals(docv.marks);
  el.parentElement.classList.toggle('nostamp', !(t.s + t.x));
  el.innerHTML = t.o + t.s + t.x ? stampHTML(t) : '<span class="sub">○△×スタンプで採点</span>';
}
function docNextBad() {
  const g = INKS.doc;
  if (!g || !docv) return;
  const ys = [];
  view.querySelectorAll('#docq .pg').forEach(w => {
    const i = +w.dataset.i,
      r = w.getBoundingClientRect(),
      st = g.pages[i]?.strokes.length ? g.pages[i].strokes : docv.cache[i] || [];
    st.forEach(k => {
      if (k.st === 'x' || k.st === 's') ys.push(r.top + window.scrollY + (k.y * r.width) / 1000);
    });
  });
  if (!ys.length) {
    toast('このページに ×・△ のスタンプはありません');
    return;
  }
  ys.sort((a, b) => a - b);
  const head = (view.querySelector('.exhead')?.offsetHeight || 150) + 40,
    now = window.scrollY + head;
  let y = ys.find(v => v > now + 24);
  if (y === undefined) {
    y = ys[0];
    toast('最初の ×・△ に戻りました');
  }
  window.scrollTo({ top: Math.max(0, y - head), behavior: 'smooth' });
}
function showDocQ(qi) {
  if (!docv) return;
  clearDocQ();
  docv.qi = qi;
  const it = docv.items[qi],
    n = docv.items.length,
    m = docv.marks[qi],
    hasSheet = it.sheet.length > 0;
  const main = hasSheet ? it.sheet : it.prob;
  document.getElementById('docqsel').innerHTML = docv.items
    .map((_, i) => `<option value="${i}" ${i === qi ? 'selected' : ''}>${qLabel(i)} / ${n}問</option>`)
    .join('');
  const ab = view.querySelector('.ansbtn');
  ab.textContent = it.ans.length ? '📖 解答' : '📖 解答を追加';
  docv.noteIdx = null;
  const lostN = k => it[k].filter(i => (k === 'ans' ? docv.d.ans : docv.d.pages)[i].lost).length,
    anyLost = lostN('prob') + lostN('sheet') + lostN('ans');
  document.getElementById('docq').innerHTML = `${
    anyLost
      ? `<div class="card lostbar"><b>⚠️ 読めなくなっている写真があります</b>
      <p class="sub" id="lostmsg" style="margin:4px 0 8px">以前の保存方法の不具合で、アプリを開き直したときに写真が読めなくなっていました（今は直っています）。<b>同じ写真を、同じ順番で選び直す</b>と、書き込みと問題番号はそのまま使えます。</p>
      <div class="lostbtns">${['prob', 'sheet', 'ans']
        .filter(lostN)
        .map(
          k =>
            `<label class="btn">${ROLE[k]}の写真を入れ直す<small>読めない${lostN(k)}枚ぶん、または全${it[k].length}枚</small><input type="file" class="refill" data-kind="${k}" accept="application/pdf,image/*" multiple hidden></label>`
        )
        .join('')}</div></div>`
      : ''
  }<div id="notebox"></div>
    ${hasSheet ? `<div class="qbar"><span class="tag">解答用紙</span><button class="mini" data-act="docprob">📄 問題を横に表示</button></div>` : it.prob.length ? '' : '<p class="sub">この問題には写真がありません。「＋ この問題にページを追加」から追加してください。</p>'}
    <div class="docpages">${main.map(i => pageHTML(i, hasSheet ? '解答用紙' : '問題')).join('')}</div>
    <div class="pgfoot"><span class="pgno">問${qi + 1} / ${n}</span>
      <span class="pmk">${['o', 's', 'x'].map(v => `<button class="pmb ${v} ${m && m.v === v ? 'on' : ''}" data-act="pmark" data-v="${v}" aria-label="${MK[v].n}">${MK[v].t}</button>`).join('')}</span>
      <button class="link" data-act="pclear">🧹 書き込みを消す</button></div>
    ${qi < n - 1 ? `<button class="btn primary" data-act="docq" data-v="1">次の問題へ ▶</button>` : '<p class="sub center">最後の問題です</p>'}`;
  // 横のパネル：📄 問題（解答用紙があるときだけ）と 📖 解答（この問題のぶんだけ）
  document.body.classList.toggle('has-prob', hasSheet);
  document.body.classList.toggle('has-ans', it.ans.length > 0);
  document.getElementById('padProb').innerHTML = hasSheet
    ? `<div class="zwrap" style="width:${docv.zoom * 100}%">${it.prob.map(i => pageHTML(i, '問題')).join('')}</div>`
    : '';
  document.getElementById('padAns').innerHTML = `<div class="zwrap" style="width:${docv.zoom * 100}%">${it.ans
    .map((j, k) => {
      const p = docv.d.ans[j];
      return `<div class="anspg" data-j="${j}" style="aspect-ratio:${p.w}/${p.h}">${pageImgHTML('a', j, p, '解答' + (k + 1))}</div><p class="pgno">解答 ${k + 1} / ${it.ans.length}</p>`;
    })
    .join('')}</div>`;
  const g = new InkGroup('doc');
  INKS.doc = g;
  const io = root =>
    new IntersectionObserver(
      es =>
        es.forEach(e => {
          if (e.isIntersecting) {
            const im = e.target.querySelector('img[data-k]');
            if (im) loadPageImg(im);
          }
          const k = e.target.classList.contains('pg') && INKS.doc === g && g.pages[+e.target.dataset.i];
          if (!k) return;
          e.isIntersecting ? k.wake() : k.cur || k.sleep();
        }),
      { root, rootMargin: '1000px 0px' }
    );
  docv.io = [io(null), io(document.getElementById('padProb')), io(document.getElementById('padAns'))];
  view.querySelectorAll('#docq .pg').forEach(w => {
    inkPage(+w.dataset.i, w);
    docv.io[0].observe(w);
  });
  document.querySelectorAll('#padProb .pg').forEach(w => {
    inkPage(+w.dataset.i, w);
    docv.io[1].observe(w);
  });
  document.querySelectorAll('#padAns .anspg').forEach(w => docv.io[2].observe(w));
  ['padProb', 'padAns'].forEach(id => delete document.getElementById(id).dataset.st);
  view.querySelector('.qnav').classList.toggle('single', n === 1);
  updateStampSum();
  g.cur = main[0] ?? 0;
  syncBar('doc');
  // 次の問題に進んだら、解答はいったん隠す（ネタバレ防止）
  const b = document.body.classList;
  if (b.contains('pad-ans') || b.contains('pad-prob') || hasSheet) hasSheet ? openPadIfWide('prob') : setPadTab('memo');
  window.scrollTo({ top: 0 });
  renderBm();
  const nums = bmNumbers();
  if (nums.length) goBm(nums.includes(docv.bmCur) ? docv.bmCur : nums[0], false);
  else savePos();
}
function openPadIfWide(tab) {
  if (S.set.padEx || IS_WIDE_NOW()) openPad(tab);
  else setPadTab(tab);
}
const IS_WIDE_NOW = () => matchMedia('(min-width: 900px)').matches;
function docGo(step) {
  if (!docv) return;
  const n = docv.items.length;
  let i = docv.qi;
  do {
    i += step;
  } while (docv.filter && i >= 0 && i < n && docv.marks[i] && docv.marks[i].v === 'o');
  if (i < 0 || i >= n) {
    toast(step > 0 ? (docv.filter ? '×・△の問題はここまでです' : '最後の問題です') : '最初の問題です');
    return;
  }
  showDocQ(i);
}
function markPage(b) {
  if (!docv) return;
  const i = docv.qi,
    v = b.dataset.v,
    m = docv.marks;
  if (m[i] && m[i].v === v) delete m[i];
  else m[i] = { v, ts: Date.now() };
  DB.putInk(docv.id + ':marks', m).catch(() => toast('保存できませんでした'));
  view.querySelectorAll('.pmb').forEach(x => x.classList.toggle('on', !!m[i] && x.dataset.v === m[i].v));
  const sel = document.getElementById('docqsel');
  if (sel) sel.options[i].textContent = `${qLabel(i)} / ${docv.items.length}問`;
  buzz(8);
}
function toggleDocFilter() {
  if (!docv) return;
  docv.filter = !docv.filter;
  view.querySelector('.filtbtn').classList.toggle('on', docv.filter);
  const left = docv.items.map((_, i) => i).filter(i => !(docv.marks[i] && docv.marks[i].v === 'o'));
  if (!docv.filter) {
    toast('すべての問題を表示');
    return;
  }
  if (!left.length) {
    toast('×・△の問題はありません 🎉');
    return;
  }
  toast(`○以外の${left.length}問を順に解き直します`);
  if (!left.includes(docv.qi)) showDocQ(left[0]);
}
function clearPage() {
  const g = INKS.doc;
  if (!g) return;
  if (!g.pages.some(p => p && p.strokes.some(k => !k.st))) {
    toast('書き込みはありません');
    return;
  }
  if (!confirm('書き込みを消しますか？（○△×スタンプは残ります。↶で戻せます）')) return;
  g.pages.forEach((p, i) => {
    if (p) {
      g.cur = i;
      p.clearInk();
    }
  });
  toast('書き込みを消しました。×・△の問題を解き直そう');
}
