/* =========================================================
   写真・PDFの取り込み（おまかせ／1問ずつ／まとめて）
   ========================================================= */
/* ---------- 取り込み（1問ずつ／まとめて） ---------- */
let wiz = null;
function openWizard(docId, q) {
  wiz = {
    docId,
    q,
    files: { prob: [], sheet: [], ans: [] },
    bulk: [],
    group: 3,
    split: 'set',
    base: docId && docv && docv.id === docId ? docv.items.length : 0,
  };
  const pick = (
    r,
    req
  ) => `<label class="pickrow"><span class="pr-l"><b>${r === 'prob' ? '①' : r === 'sheet' ? '②' : '③'} ${ROLE[r]}</b><small>なければ空のままでOK</small></span>
    <span class="pr-c" id="wc-${r}">未選択</span><span class="mini">選ぶ</span><input type="file" class="wizfile" data-role="${r}" accept="application/pdf,image/*" multiple hidden></label>`;
  const addTo = q != null;
  openModal(`<h2>📷 ${addTo ? `問${q + 1}にページを追加` : docId ? '問題を追加で取り込む' : '問題を取り込む'}</h2>
    ${!docId ? `<input class="wizname" id="wizname" placeholder="名前（例：テキスト第3章、予想問題 第1回）" autocomplete="off">` : ''}
    ${
      addTo
        ? ''
        : `<div class="easybox"><b>写真・PDFを、まとめて選ぶだけ</b>
      <p>問題・解答用紙・解答の写真を、<b>種類も順番もバラバラのまま</b>まとめて選んでください（PDFも可。何十枚でもOK）。<b>種類分けと番号順の並べ替えは、アプリが自動でやります。</b>あとで確認画面が出ます。</p>
      <label class="btn primary filebtn">📷 写真・PDFをまとめて選ぶ<input type="file" id="easyfile" accept="application/pdf,image/*" multiple hidden></label>
      <p class="sub" style="margin:8px 0 0;font-size:12px">💡 撮るのは、本の順番どおりに次々でOK。iPhone の「ファイル」アプリ →「…」→「書類をスキャン」なら、ページを向けるだけで自動で撮れて、傾きも直ります。</p></div>
      <details class="wizmore"><summary>自分で種類を分けて選ぶ（見出しの形がちがう本など）</summary>`
    }
    ${addTo ? '' : '<div class="wseg seg"><button class="on" data-act="wizmode" data-v="one">種類ごとに選ぶ</button><button data-act="wizmode" data-v="bulk">順番に並んだ写真<br><small>問題→解答用紙→解答…</small></button></div>'}
    <div id="wiz-one">
      <p class="sub" style="margin:0 0 8px">${addTo ? 'この問題に足す写真を、種類ごとに選んでください。' : '<b>1章ぶんの 問題・解答用紙・解答 を、それぞれまとめて</b>選んでください（写真は何枚でも。PDFもOK）。'}</p>
      ${pick('prob')}${pick('sheet')}${pick('ans')}
      ${
        addTo
          ? ''
          : `<p class="label" style="margin:12px 0 6px">分け方</p>
      <div class="seg" style="margin:0"><button class="on" data-act="wizsplit" data-v="set">まるごと1セット<br><small>1ページに何問もある本（おすすめ）</small></button><button data-act="wizsplit" data-v="page">1ページ＝1問に分ける<br><small>1問ずつ別のページの本</small></button></div>
      <p class="sub" style="margin:6px 0 0;font-size:12px">まるごと1セットなら、分ける作業はいりません。写真の「問題 5」「解答 5」のような番号を自動で読み取り、<b>問題番号を選ぶと 問題・解答用紙・解答 がその場所へ移動</b>します。</p>`
      }
      <button class="btn primary" data-act="wizgo" style="margin-top:12px">${addTo ? '追加する' : '取り込む'}</button>
      ${addTo ? '' : '<p class="sub" style="margin:8px 0 0;font-size:12px">💡 iPhone の「ファイル」アプリ →「…」→「書類をスキャン」で撮ると、自動で傾きを直したPDFになり、選ぶのも1ファイルで済みます。</p>'}
    </div>
    <div id="wiz-bulk" hidden>
      <p class="sub" style="margin:0 0 8px">写真が<b>「問題 → 解答用紙 → 解答」の順にくり返し</b>並んでいるとき用。選んだ順に、自動で1問ずつに分けます。</p>
      <div class="seg" style="margin-bottom:8px"><button class="on" data-act="wizgroup" data-v="3">3枚で1問<br><small>問題・解答用紙・解答</small></button><button data-act="wizgroup" data-v="2">2枚で1問<br><small>問題・解答</small></button></div>
      <label class="btn filebtn">写真をまとめて選ぶ<input type="file" id="bulkfile" accept="image/*" multiple hidden></label>
      <div id="bulkprev"></div>
    </div>
    ${addTo ? '' : '</details>'}
    <button class="btn ghost" data-act="closeModal" style="margin-top:10px">やめる</button>`);
}
function wizSet(role, files) {
  if (!wiz) return;
  wiz.files[role] = files;
  const el = document.getElementById('wc-' + role);
  if (el) el.innerHTML = files.length ? `<b class="r-good">✓ ${files.length}枚</b>` : '未選択';
}
const BULK_ROLES = { 3: ['prob', 'sheet', 'ans'], 2: ['prob', 'ans'] };
function bulkPreview() {
  const box = document.getElementById('bulkprev');
  if (!box || !wiz) return;
  wiz.urls?.forEach(u => URL.revokeObjectURL(u));
  const g = wiz.group,
    roles = BULK_ROLES[g],
    f = wiz.bulk;
  if (!f.length) {
    box.innerHTML = '';
    return;
  }
  wiz.urls = f.map(x => URL.createObjectURL(x));
  const n = Math.ceil(f.length / g),
    rest = f.length % g;
  box.innerHTML = `<p class="label" style="margin:10px 0 6px">${n}問に分けます${rest ? `（最後の問${wiz.base + n}は${rest}枚だけ）` : ''}。順番が合っているか確認してください。</p>
    <div class="bgrid">${f.map((x, i) => `<figure><img src="${wiz.urls[i]}" alt=""><figcaption>問${wiz.base + Math.floor(i / g) + 1}<br><b>${ROLE[roles[i % g]]}</b></figcaption></figure>`).join('')}</div>
    <button class="btn primary" data-act="wizbulk" style="margin-top:10px">この分け方で取り込む</button>`;
}

/* ---------- 種類ごとにまとめて選んだ写真を、問題ごとに分ける確認画面 ----------
   最初は「1枚＝1問」。写真をタップすると「前の写真の続き（同じ問題）」に切り替わる */
let rev = null;
async function wizKind() {
  const w = wiz,
    f = w.files;
  if (!f.prob.length && !f.sheet.length && !f.ans.length) {
    toast('写真（またはPDF）を選んでください');
    return;
  }
  const st = t => {
    const b = document.querySelector('#modal .sheet h2');
    if (b) b.textContent = '⏳ ' + t;
  };
  const name = (document.getElementById('wizname')?.value || '').trim();
  document.querySelectorAll('#modal button, #modal label').forEach(el => (el.style.pointerEvents = 'none'));
  try {
    const roles = {};
    for (const r of ['prob', 'sheet', 'ans'])
      roles[r] = f[r].length ? await filesToPages(f[r], t => st(`${ROLE[r]}：${t}`)) : [];
    const bad = Object.values(roles).reduce((a, p) => a + (p.bad || 0), 0);
    rev = { docId: w.docId, name, roles, base: w.base, bad };
    wiz = null;
    // まるごと1セット（または、どの種類も1枚以下）なら、分けずにそのまま保存
    if (w.split !== 'page' || Object.values(roles).every(a => a.length <= 1)) {
      Object.values(roles).forEach(a => a.forEach((p, i) => (p.cont = i > 0)));
      return revSave();
    }
    revRender();
  } catch (e) {
    importError(e);
    rev = null;
    closeModal();
  }
}
function revCount(r) {
  return rev.roles[r].filter((p, i) => i === 0 || !p.cont).length;
}
function revRender() {
  if (!rev) return;
  const used = ['prob', 'sheet', 'ans'].filter(r => rev.roles[r].length),
    counts = used.map(revCount),
    n = Math.max(...counts),
    same = counts.every(c => c === n);
  const sec = r => {
    let q = rev.base;
    return `<p class="label" style="margin:12px 0 6px">${ROLE[r]}：${rev.roles[r].length}枚 → <b class="${same ? '' : 'r-bad'}">${revCount(r)}問</b></p>
    <div class="bgrid rev">${rev.roles[r]
      .map((p, i) => {
        const c = i > 0 && p.cont;
        if (!c) q++;
        return `<figure class="${c ? 'cont' : ''} ${q % 2 ? 'odd' : ''}" data-act="revtog" data-r="${r}" data-i="${i}"><img src="${p.thumb}" alt=""><figcaption>${c ? `↳ 問${q}の続き` : `<b>問${q}</b>`}</figcaption></figure>`;
      })
      .join('')}</div>`;
  };
  const box = document.querySelector('#modal .sheet'),
    top = box.scrollTop;
  box.innerHTML = `<h2>📷 問題ごとに分ける</h2>
    <p class="sub" style="margin:0 0 8px">選んだ順に、1枚ずつ1問に分けました。<b>1問が2ページ以上あるときは、2ページ目以降の写真をタップ</b>して「続き」にしてください（もう一度タップで戻ります）。</p>
    <div class="actions"><button class="btn" data-act="revall" data-v="0">1枚＝1問</button><button class="btn" data-act="revall" data-v="1">全部で1問にまとめる</button></div>
    ${used.map(sec).join('')}
    ${same ? '' : `<p class="trap" style="margin-top:12px"><span>⚠️ 問題数がそろっていません</span>${used.map((r, i) => `${ROLE[r]} ${counts[i]}問`).join(' ／ ')}。同じ問題の写真を「続き」にして、数をそろえてください（そろえなくても保存はできます）。</p>`}
    <button class="btn primary" data-act="revsave" style="margin-top:14px">この分け方で保存（${n}問）</button>
    <button class="btn ghost" data-act="revcancel" style="margin-top:8px">やめる</button>`;
  box.scrollTop = top;
}
async function revSave() {
  const r0 = rev;
  if (!r0) return;
  try {
    let d = r0.docId ? toV2(await DB.doc(r0.docId)) : null;
    if (!d)
      d = {
        id: 'd' + Date.now(),
        name: r0.name || `取り込んだ問題 ${new Date().toLocaleDateString('ja-JP')}`,
        v: 2,
        pages: [],
        ans: [],
        ts: Date.now(),
      };
    const q0 = docItems(d).length;
    let n = 0;
    for (const r of ['prob', 'sheet', 'ans']) {
      let q = q0 - 1;
      r0.roles[r].forEach((p, i) => {
        if (i === 0 || !p.cont) q++;
        const pg = { blob: p.blob, w: p.w, h: p.h, q };
        if (r === 'ans') d.ans.push(pg);
        else {
          pg.role = r;
          d.pages.push(pg);
        }
      });
      n = Math.max(n, q - q0 + 1);
    }
    await saveDoc(d);
    let found = 0;
    try {
      const hd = document.querySelector('#modal .sheet h2');
      const r = await detectDoc(d, await DB.ink(d.id + ':bm').catch(() => null), t => {
        if (hd) hd.textContent = '⏳ ' + t;
      });
      await DB.putInk(d.id + ':bm', r.bm);
      found = r.found;
    } catch (e) {
      console.warn(e);
    }
    rev = null;
    closeModal();
    toast(
      r0.bad
        ? badMsg(r0.bad)
        : found
          ? `取り込みました。問題番号を${found}か所見つけました`
          : n === 1
            ? '取り込みました。解いたら ○△× スタンプで採点しよう'
            : `${n}問取り込みました`
    );
    openDoc(d.id, { q: q0, review: found > 0 });
  } catch (e) {
    importError(e);
  }
}

async function photoTime(file) {
  // JPEG に記録された撮影時刻（なければ null）
  try {
    const v = new DataView(await file.slice(0, 131072).arrayBuffer());
    if (v.getUint16(0) !== 0xffd8) return null;
    let p = 2;
    while (p + 4 < v.byteLength) {
      const mk = v.getUint16(p),
        len = v.getUint16(p + 2);
      if ((mk & 0xff00) !== 0xff00 || mk === 0xffda) return null;
      if (mk === 0xffe1 && v.getUint32(p + 4) === 0x45786966) {
        // "Exif"
        const t = p + 10,
          le = v.getUint16(t) === 0x4949,
          u16 = o => v.getUint16(o, le),
          u32 = o => v.getUint32(o, le);
        const tags = o => {
          const r = {},
            n = u16(o);
          for (let i = 0; i < n; i++) r[u16(o + 2 + i * 12)] = o + 2 + i * 12;
          return r;
        };
        const str = e => {
          const n = u32(e + 4),
            o = n > 4 ? t + u32(e + 8) : e + 8;
          let s = '';
          for (let i = 0; i < n; i++) {
            const c = v.getUint8(o + i);
            if (!c) break;
            s += String.fromCharCode(c);
          }
          return s;
        };
        const i0 = tags(t + u32(t + 4));
        if (!i0[0x8769]) return null;
        const ex = tags(t + u32(i0[0x8769] + 8));
        if (!ex[0x9003]) return null;
        const s = str(ex[0x9003]);
        return /^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d/.test(s) && !s.startsWith('0000')
          ? s + '.' + (ex[0x9291] ? str(ex[0x9291]) : '0')
          : null;
      }
      p += 2 + len;
    }
  } catch (e) {}
  return null;
}
const isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
async function shotOrder(files) {
  // 撮った順に並べた、もとの番号の列。わからなければ選んだ順
  const idx = files.map((_, i) => i);
  if (files.some(isPdf)) return idx;
  const t = await Promise.all(files.map(photoTime));
  if (t.filter(Boolean).length > files.length / 2 && new Set(t.filter(Boolean)).size > 1) {
    // 撮った時刻のない写真（スクリーンショットなど）は、選んだときの1つ前の写真のすぐ後ろ
    const k = [];
    let prev = '';
    idx.forEach(i => {
      k[i] = t[i] || prev;
      prev = k[i];
    });
    return idx.sort((a, b) => (k[a] < k[b] ? -1 : k[a] > k[b] ? 1 : !t[a] - !t[b] || a - b));
  }
  const nm = files.map(f => /^(.*?)(\d+)\.[^.]+$/.exec(f.name));
  if (nm.every(Boolean) && new Set(nm.map(m => m[1])).size === 1 && new Set(nm.map(m => m[2])).size === files.length)
    return idx.sort((a, b) => nm[a][2] - nm[b][2]);
  return idx;
}
/* ---------- おまかせ取り込み：写真を全部まとめて選ぶだけ。種類分けと番号順の並べ替えはアプリがやる ---------- */
let ez = null; // {docId, name, pages:[{blob,w,h,thumb,marks,kind,cont}]}
const EZ_KINDS = ['prob', 'sheet', 'ans', 'skip'],
  EZ_LABEL = { prob: '問題', sheet: '解答用紙', ans: '解答', skip: '取り込まない' };
async function easyImport(files) {
  if (!files.length) return;
  const name = (document.getElementById('wizname')?.value || '').trim(),
    docId = wiz ? wiz.docId : null;
  const hd = () => document.querySelector('#modal .sheet h2'),
    st = t => {
      const h = hd();
      if (h) h.textContent = '⏳ ' + t;
    };
  document
    .querySelectorAll('#modal button, #modal label, #modal details')
    .forEach(el => (el.style.pointerEvents = 'none'));
  try {
    st('撮った順を調べています…');
    const ord = await shotOrder(files),
      pages = await filesToPages(
        ord.map(i => files[i]),
        st
      ),
      bad = pages.bad || 0;
    for (let i = 0; i < pages.length; i++) {
      st(`種類と問題番号を調べています… ${i + 1}/${pages.length}枚`);
      try {
        const r = await analyzePage(pages[i].blob);
        pages[i].marks = r.marks;
        pages[i].kind = r.kind;
      } catch (e) {
        pages[i].marks = [];
        pages[i].kind = null;
      }
    }
    // 番号の四角がないページ（長い問題・解答の2ページ目など）は、直前のページと同じ種類の「続き」とみなす
    let last = 'prob';
    pages.forEach(p => {
      if (p.kind) {
        last = p.kind;
      } else {
        p.kind = last;
        p.cont = true;
      }
    });
    ez = { docId, name, pages, bad };
    wiz = null;
    ezRender();
  } catch (e) {
    importError(e);
    ez = null;
    closeModal();
  }
}
// 種類ごとに、問題番号の順に並べる（番号のないページは、直前のページのすぐ後ろ）
// 「撮った順のまま」と「読んだ番号の順」のうち、番号の並びに無理が少ないほうを土台にして読み違いを直し、直した番号（ns）の順にする
function ezOrder(kind) {
  const con = kind !== 'sheet',
    shot = ez.pages.map((p, i) => ({ p, i, ms: p.marks.map(m => ({ ...m })) })).filter(v => v.p.kind === kind);
  const byNum = l => {
    let prev = -Infinity;
    const o = l.map((v, x) => {
      const ns = v.ms.map(m => m.n).filter(n => n != null),
        key = ns.length ? Math.min(...ns) : prev;
      prev = key;
      return { v, x, key };
    });
    return o.sort((a, b) => a.key - b.key || a.x - b.x).map(o => o.v);
  };
  const cost = l =>
      seqCosts(
        l.map(v => v.ms),
        con
      ).pop(),
    read = byNum(shot),
    base = cost(read) < cost(shot) - 1e-6 ? read : shot;
  fixSeq(
    base.flatMap(v => v.ms),
    con,
    base.flatMap(v => v.ms.map((_, x) => x === 0))
  );
  base.forEach(v => {
    v.ns = v.ms.map(m => m.n);
  });
  return byNum(base);
}
const ezNums = (p, ns) => {
  return ns.length
    ? ns.length > 1
      ? `問${ns[0]}〜${ns[ns.length - 1]}`
      : `問${ns[0]}`
    : p.cont
      ? '（続き）'
      : '番号なし';
};
function ezRender() {
  if (!ez) return;
  const m = document.getElementById('modal');
  let sheet = m.querySelector('.sheet');
  if (!sheet) {
    m.innerHTML = '<div class="sheet"></div>';
    sheet = m.querySelector('.sheet');
  }
  m.classList.add('show');
  const top = sheet.scrollTop,
    sec = k => {
      const l = ezOrder(k);
      if (k === 'skip' && !l.length) return '';
      return `<p class="label" style="margin:14px 0 6px">${EZ_LABEL[k]}（${l.length}枚）</p>${l.length ? `<div class="bgrid rev ez">${l.map(v => `<figure class="k-${k}" data-act="ezkind" data-i="${v.i}"><img src="${v.p.thumb}" alt=""><figcaption><b>${ezNums(v.p, v.ns)}</b><small>タップで変更</small></figcaption></figure>`).join('')}</div>` : '<p class="sub" style="margin:0">なし</p>'}`;
    };
  sheet.innerHTML = `<h2>📷 種類と順番の確認</h2>
    <p class="sub" style="margin:0 0 6px">見出しの色と番号から、<b>自動で種類分けして番号順に並べました</b>。ちがう種類に入っている写真があれば、タップすると「問題 → 解答用紙 → 解答 → 取り込まない」の順に切り替わります。並び替え・回転・削除は、取り込んだあと「🗂 写真の整理」でできます。</p>
    ${ez.bad ? `<p class="trap"><span>⚠️ ${ez.bad}枚は読み込めませんでした</span>残りはこのまま取り込めます。読めなかった写真は、スクリーンショットか JPEG・PDF にして、あとから追加してください。</p>` : ''}
    ${EZ_KINDS.map(sec).join('')}
    <button class="btn primary" data-act="ezsave" style="margin-top:14px">この内容で取り込む（${ez.pages.filter(p => p.kind !== 'skip').length}枚）</button>
    <button class="btn ghost" data-act="ezcancel" style="margin-top:8px">やめる</button>`;
  sheet.scrollTop = top;
}
function ezKind(b) {
  if (!ez) return;
  const p = ez.pages[+b.dataset.i];
  p.kind = EZ_KINDS[(EZ_KINDS.indexOf(p.kind) + 1) % EZ_KINDS.length];
  buzz(6);
  ezRender();
}
async function ezSave() {
  const z = ez;
  if (!z) return;
  const h = document.querySelector('#modal .sheet h2');
  if (h) h.textContent = '⏳ 保存しています…';
  document.querySelectorAll('#modal button, #modal figure').forEach(el => (el.style.pointerEvents = 'none'));
  try {
    let d = z.docId ? toV2(await DB.doc(z.docId)) : null;
    if (!d)
      d = {
        id: 'd' + Date.now(),
        name: z.name || `取り込んだ問題 ${new Date().toLocaleDateString('ja-JP')}`,
        v: 2,
        pages: [],
        ans: [],
        ts: Date.now(),
      };
    const its = docItems(d),
      q = its.length > 1 ? its.length : 0; // ふつうは同じセットに足す（1ページ＝1問のセットなら、新しい1問として足す）
    const bm = (z.docId ? await DB.ink(d.id + ':bm').catch(() => null) : null) || { p: {}, a: {} };
    bm.p = bm.p || {};
    bm.a = bm.a || {};
    for (const k of ['prob', 'sheet', 'ans']) {
      for (const { p, ms } of ezOrder(k)) {
        const pg = { blob: p.blob, w: p.w, h: p.h, q };
        if (k === 'ans') {
          d.ans.push(pg);
          bm.a[d.ans.length - 1] = ms;
        } else {
          pg.role = k;
          d.pages.push(pg);
          bm.p[d.pages.length - 1] = ms;
        }
      }
    }
    if (!d.manual) d.sortBm = true; // 開くときも、問題番号の順に並べて表示する（自分で並べ替えたセットでは、その順番を守って最後に足す）
    await saveDoc(d);
    await DB.putInk(d.id + ':bm', bm);
    ez = null;
    closeModal();
    toast('取り込みました');
    openDoc(d.id, { review: true });
  } catch (e) {
    importError(e);
  }
}
async function wizImport(groups) {
  // groups: [{prob:[File], sheet:[File], ans:[File]}]
  const st = t => {
    const b = document.querySelector('#modal .sheet h2');
    if (b) b.textContent = '⏳ ' + t;
  };
  const w = wiz;
  let bad = 0;
  try {
    let d = w.docId ? toV2(await DB.doc(w.docId)) : null;
    if (!d) {
      const nm =
        (document.getElementById('wizname')?.value || '').trim() ||
        `取り込んだ問題 ${new Date().toLocaleDateString('ja-JP')}`;
      d = { id: 'd' + Date.now(), name: nm, v: 2, pages: [], ans: [], ts: Date.now() };
    }
    let q0 = w.q != null ? w.q : docItems(d).length;
    for (const [gi, gr] of groups.entries()) {
      const q = w.q != null ? w.q : q0 + gi;
      for (const r of ['prob', 'sheet', 'ans']) {
        if (!gr[r] || !gr[r].length) continue;
        const pages = await filesToPages(gr[r], t => st(`問${q + 1}の${ROLE[r]}：${t}`)).catch(e => {
          if (groups.length === 1) throw e;
          const z = [];
          z.bad = gr[r].length;
          return z;
        });
        bad += pages.bad || 0;
        pages.forEach(p => {
          p.q = q;
          if (r === 'ans') d.ans.push(p);
          else {
            p.role = r;
            d.pages.push(p);
          }
        });
      }
    }
    if (!d.pages.length && !d.ans.length) throw new Error('empty');
    await saveDoc(d);
    closeModal();
    wiz = null;
    toast(bad ? badMsg(bad) : w.q != null ? `問${w.q + 1}にページを追加しました` : `${groups.length}問取り込みました`);
    openDoc(d.id, { q: w.q != null ? w.q : q0 });
  } catch (e) {
    importError(e);
    closeModal();
  }
}
