/* =========================================================
   問題番号のしおり（番号で移動・追加・削除）
   ========================================================= */
const NOTE0 = 100000; // ノート（解答用紙がない問題用の白紙）の書き込みは「100000＋問題番号」のページとして保存
function bmPane(pane) {
  // いま開いているセットの、その種類のしおりを上から順に
  const it = docv.items[docv.qi],
    out = [];
  if (pane === 'ans') it.ans.forEach(j => (docv.bm.a[j] || []).forEach(m => out.push({ m, k: 'a', i: j })));
  else
    it[pane].forEach(i =>
      (docv.bm.p[i] || [])
        .slice()
        .sort((a, b) => a.y - b.y)
        .forEach(m => out.push({ m, k: 'p', i }))
    );
  return out;
}
const bmFind = (pane, n) => bmPane(pane).find(v => v.m.n === n);
function bmNumbers() {
  return [...new Set(['prob', 'sheet', 'ans'].flatMap(p => bmPane(p).map(v => v.m.n)))].sort((a, b) => a - b);
}
function saveBm() {
  DB.putInk(docv.id + ':bm', docv.bm).catch(() => toast('しおりを保存できませんでした'));
}
function renderBm() {
  if (!docv) return;
  document.querySelectorAll('.bmt, .bmlayer, .pgdel').forEach(el => el.remove());
  const sus = bmSuspects();
  const todo = sus.size + bmGapCount();
  document.querySelectorAll('.bmbtn').forEach(b => {
    b.classList.toggle('warn', todo > 0);
    b.querySelector('.lb').textContent = todo ? ` 番号（要確認${todo}）` : ' 番号';
  });
  const put = (wrap, k, i) => {
    const list = (k === 'a' ? docv.bm.a : docv.bm.p)[i] || [];
    wrap.insertAdjacentHTML(
      'beforeend',
      `<div class="bmlayer" data-act="bmadd" data-k="${k}" data-i="${i}"></div><button class="pgdel" data-act="pgdel" data-k="${k}" data-i="${i}">🗑 この写真を削除</button>` +
        list
          .map(
            (m, x) =>
              `<button class="bmt ${sus.has(m) ? 'u' : ''}" data-act="bmedit" data-k="${k}" data-i="${i}" data-x="${x}" style="top:${(m.y * 100).toFixed(2)}%">${m.n}${sus.has(m) ? '?' : ''}</button>`
          )
          .join('')
    );
  };
  document.querySelectorAll('#docq .pg:not(.note), #padProb .pg').forEach(w => put(w, 'p', +w.dataset.i));
  document.querySelectorAll('#padAns .anspg').forEach(w => put(w, 'a', +w.dataset.j));
  const nums = bmNumbers(),
    nav = document.getElementById('bmnav'),
    sel = document.getElementById('bmsel');
  if (nav) {
    nav.classList.toggle('has', nums.length > 0);
    sel.innerHTML = nums
      .map(
        n =>
          `<option value="${n}">問題 ${n}${bmFind('sheet', n) || !docv.items[docv.qi].sheet.length ? '' : '（ノート）'}</option>`
      )
      .join('');
    if (docv.bmCur != null && nums.includes(docv.bmCur)) sel.value = docv.bmCur;
  }
}
function bmScroll(pane, n, smooth) {
  const f = bmFind(pane, n);
  if (!f) return false;
  const hasSheet = docv.items[docv.qi].sheet.length > 0;
  const inMain = pane === 'sheet' || (pane === 'prob' && !hasSheet);
  const box = inMain ? null : document.getElementById(pane === 'ans' ? 'padAns' : 'padProb');
  const w = (box || view).querySelector(f.k === 'a' ? `.anspg[data-j="${f.i}"]` : `.pg[data-i="${f.i}"]`);
  if (!w) return false;
  if (box) {
    if (!box.offsetParent) return false;
    const r = w.getBoundingClientRect(),
      b = box.getBoundingClientRect();
    box.scrollTop = r.top - b.top + box.scrollTop + f.m.y * r.height - 6;
    delete box.dataset.st;
  } else {
    const r = w.getBoundingClientRect(),
      head = (view.querySelector('.exhead')?.offsetHeight || 150) + 8;
    window.scrollTo({
      top: Math.max(0, r.top + window.scrollY + f.m.y * r.height - head),
      behavior: smooth ? 'smooth' : 'instant',
    });
  }
  return true;
}
function bmApplyPend() {
  if (!docv || !docv.bmPend) return;
  for (const pane of ['prob', 'ans'])
    if (docv.bmPend[pane] != null) {
      const el = document.getElementById(pane === 'ans' ? 'padAns' : 'padProb');
      if (el && el.offsetParent) {
        bmScroll(pane, docv.bmPend[pane]);
        docv.bmPend[pane] = null;
      }
    }
}
function showNote(n) {
  const box = document.getElementById('notebox'),
    g = INKS.doc;
  if (!box || !g) return;
  if (docv.noteIdx != null) {
    docv.pending[docv.noteIdx]?.();
    g.pages[docv.noteIdx]?.destroy();
    delete g.pages[docv.noteIdx];
    docv.noteIdx = null;
  }
  if (n == null) {
    box.innerHTML = '';
    return;
  }
  const i = NOTE0 + n;
  box.innerHTML = `<div class="qbar"><span class="tag warn">ノート</span><span class="sub" style="flex:1">問題${n} は解答用紙がありません。ここに書いて解けます（保存されます）</span></div>
    <div class="pgwrap"><div class="inkwrap pg note" data-i="${i}" style="aspect-ratio:1000/620"></div></div>`;
  inkPage(i, box.querySelector('.pg')).wake();
  docv.noteIdx = i;
}
function savePos() {
  if (docv) DB.putInk(docv.id + ':pos', { q: docv.qi, n: docv.bmCur ?? null }).catch(() => {});
} // 次に開いたとき、続きから
function goBm(n, smooth = true) {
  if (!docv) return;
  docv.bmCur = n;
  savePos();
  const sel = document.getElementById('bmsel');
  if (sel) sel.value = n;
  const hasSheet = docv.items[docv.qi].sheet.length > 0,
    b = document.body.classList;
  if (b.contains('pad-ans')) hasSheet ? setPadTab('prob') : setPadTab('memo'); // 次の問題の解答が見えてしまわないように
  docv.bmPend = { prob: hasSheet ? n : null, ans: n };
  const onSheet = hasSheet && !!bmFind('sheet', n);
  showNote(hasSheet && !onSheet ? n : null);
  if (hasSheet) {
    if (onSheet) bmScroll('sheet', n, smooth);
    else window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'instant' });
  } else bmScroll('prob', n, smooth);
  bmApplyPend();
}
function bmStep(d) {
  const nums = bmNumbers();
  if (!nums.length) return;
  const i = nums.indexOf(docv.bmCur),
    j = i < 0 ? 0 : i + d;
  if (j < 0 || j >= nums.length) {
    toast(d > 0 ? '最後の問題です' : '最初の問題です');
    return;
  }
  goBm(nums[j]);
}
const BM_MSG = '見出しをタップ → 番号を追加／番号をタップ → 修正・削除／写真の右上の 🗑 → 写真を削除';
function bmToggle(on) {
  if (!docv) return;
  docv.bmEdit = on === undefined ? !docv.bmEdit : on;
  if (!docv.bmEdit) docv.bmAddN = null;
  document.body.classList.toggle('bm-edit', docv.bmEdit);
  const msg = document.getElementById('bmbarmsg');
  if (msg)
    msg.innerHTML = docv.bmAddN
      ? `<b>${ROLE[docv.bmAddN.pane]}</b>の「<b>問題 ${docv.bmAddN.n}</b>」の見出しをタップしてください`
      : BM_MSG;
}
// タップした場所の切り抜き（手で追加した番号も、チェック画面で写真と見くらべられるように）
function tapThumb(wrap, xf, yf) {
  const img = wrap.querySelector('img');
  if (!img || !img.naturalWidth) return undefined;
  try {
    const W = img.naturalWidth,
      H = img.naturalHeight,
      sw = W * 0.52,
      sh = sw * 0.18,
      sx = Math.max(0, Math.min(W - sw, xf * W - sw * 0.2)),
      sy = Math.max(0, Math.min(H - sh, yf * H - sh * 0.5));
    const c = document.createElement('canvas');
    c.width = 252;
    c.height = Math.round((252 * sh) / sw);
    c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const u = c.toDataURL('image/jpeg', 0.7);
    c.width = c.height = 0;
    return u;
  } catch (e) {
    return undefined;
  }
}
function bmAdd(b, e) {
  if (!docv || !docv.bmEdit) return;
  const r = b.getBoundingClientRect(),
    yt = (e.clientY - r.top) / r.height,
    y = Math.min(0.99, Math.max(0, yt - 0.01)),
    k = b.dataset.k,
    i = +b.dataset.i;
  const pane = k === 'a' ? 'ans' : docv.d.pages[i].role === 'sheet' ? 'sheet' : 'prob',
    want = docv.bmAddN;
  let n;
  if (want) {
    // チェック画面の「抜けている番号」から来たとき：番号は決まっているので、場所をタップするだけ
    if (want.pane !== pane) {
      toast(`${ROLE[want.pane]}のページをタップしてください`);
      return;
    }
    n = want.n;
  } else {
    const before = bmPane(pane)
      .filter(v => v.i < i || (v.i === i && v.m.y < y))
      .pop();
    const v = prompt(`${ROLE[pane]}：ここは問題何番？`, before ? before.m.n + 1 : 1);
    if (v == null) return;
    n = parseInt(toNum(v), 10);
    if (!(n >= 1)) return;
  }
  const store = k === 'a' ? docv.bm.a : docv.bm.p;
  (store[i] = store[i] || []).push({ y, n, c: true, t: tapThumb(b.parentElement, (e.clientX - r.left) / r.width, yt) });
  store[i].sort((a, c) => a.y - c.y);
  saveBm();
  renderBm();
  if (want) {
    bmToggle(false);
    toast(`${ROLE[pane]}に「問題 ${n}」を追加しました`);
    bmr = null;
    bmReview();
  }
}
// 番号の抜け：全体で出てくる番号の範囲のうち、その種類にないもの
function bmGaps() {
  // 範囲は「問題」と「解答」の番号から決める（解答用紙は本全体ぶんあることが多いので、範囲には入れない）
  const nums = p => new Set(bmPane(p).map(v => v.m.n)),
    P = nums('prob'),
    S2 = nums('sheet'),
    A = nums('ans');
  const all = P.size || A.size ? [...P, ...A] : [...S2];
  if (!all.length) return { prob: [], sheet: [], ans: [] };
  const lo = Math.min(...all),
    hi = Math.max(...all),
    miss = set => {
      const o = [];
      for (let n = lo; n <= hi; n++) if (!set.has(n)) o.push(n);
      return o;
    };
  const it = docv.items[docv.qi];
  return {
    prob: it.prob.length ? miss(P) : [],
    sheet: it.sheet.length ? miss(S2) : [],
    ans: it.ans.length ? miss(A) : [],
  };
}
const bmGapCount = () => {
  const g = bmGaps();
  return g.prob.length + g.ans.length;
}; // 解答用紙は「ない問題」も普通にあるので数えない
function bmrAdd(pane, n) {
  // 抜けている番号を追加：その種類のページを出して、見出しをタップしてもらう
  if (!docv) return;
  if (bmr && bmr.sel && bmr.buf) bmrCommit();
  bmr = null;
  closeModal();
  docv.bmAddN = { pane, n };
  bmToggle(true);
  const hasSheet = docv.items[docv.qi].sheet.length > 0;
  if (pane === 'ans') openPad('ans');
  else if (pane === 'prob' && hasSheet) openPad('prob');
  // 前後の番号の近くまでスクロールしておく
  const near =
    bmPane(pane)
      .map(v => v.m.n)
      .filter(x => x < n)
      .pop() ??
    bmPane(pane)
      .map(v => v.m.n)
      .find(x => x > n);
  if (near != null) bmScroll(pane, near, false);
  toast(`${ROLE[pane]}の「問題 ${n}」の見出しをタップしてください`);
}
async function delPage(b) {
  if (!docv) return;
  const k = b.dataset.k,
    i = +b.dataset.i,
    id = docv.id;
  if (!confirm('この写真を削除しますか？\n（この写真への書き込みと番号も消えます。元に戻せません）')) return;
  flushDocInk();
  try {
    const d = toV2(await DB.doc(id)),
      pg = (k === 'a' ? d.ans : d.pages)[i];
    if (!pg) return;
    pg.del = true;
    delete pg.lost; // 場所だけ残して中身を消す（ほかの写真の番号がずれないように）
    await DB.putDoc(d);
    await DB.delImg(imgKey(id, k === 'a' ? 'a' : 'p', i));
    (k === 'a' ? docv.bm.a : docv.bm.p)[i] = [];
    await DB.putInk(id + ':bm', docv.bm);
    if (k !== 'a') {
      await DB.putInk(id + ':' + i, []);
      if (docv.marks.st && docv.marks.st[i]) {
        delete docv.marks.st[i];
        await DB.putInk(id + ':marks', docv.marks);
      }
    }
    const q = docv.qi,
      cur = docv.bmCur,
      tab = ['ans', 'prob'].find(t => document.body.classList.contains('pad-' + t));
    await openDoc(id, { q, edit: true, tab });
    if (docv && cur != null && bmNumbers().includes(cur)) docv.bmCur = cur;
    toast('写真を削除しました');
  } catch (e) {
    console.warn(e);
    toast('削除できませんでした');
  }
}
function bmEdit(b) {
  if (!docv || !docv.bmEdit) return;
  const list = (b.dataset.k === 'a' ? docv.bm.a : docv.bm.p)[+b.dataset.i],
    m = list[+b.dataset.x];
  const v = prompt('問題番号を直す（空にして OK で削除）', m.n);
  if (v == null) return;
  const n = parseInt(toNum(v) ?? '', 10);
  if (v.trim() === '') list.splice(+b.dataset.x, 1);
  else if (n >= 1) {
    m.n = n;
    m.c = true;
    delete m.u;
    delete m.lo;
    learnMarker(m);
  } else return;
  saveBm();
  renderBm();
}
async function bmAuto() {
  if (!docv) return;
  if (bmNumbers().length && !confirm('問題番号を写真から読み取り直しますか？（いまの番号は置きかえます）')) return;
  const dv = docv,
    hd = document.querySelector('#modal.show .sheet h2');
  try {
    const init = { p: {}, a: {} }; // 写真が読めなくなっているページの番号は、消さずに残す
    dv.d.pages.forEach((pg, i) => {
      if (pg.lost && dv.bm.p[i]) init.p[i] = dv.bm.p[i];
    });
    (dv.d.ans || []).forEach((pg, i) => {
      if (pg.lost && dv.bm.a[i]) init.a[i] = dv.bm.a[i];
    });
    const r = await detectDoc(dv.d, init, t => (hd ? (hd.textContent = '⏳ ' + t) : toast(t)));
    if (docv !== dv) return;
    dv.bm = r.bm;
    saveBm();
    renderBm();
    if (!r.found) toast('番号の四角が見つかりませんでした。「ページ上で追加」で手で付けられます');
    bmr = null;
    bmReview();
  } catch (e) {
    console.warn(e);
    toast('番号を探せませんでした');
  }
}
