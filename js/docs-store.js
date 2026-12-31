/* =========================================================
   自分の過去問・問題集（PDF・写真）を取り込んで書き込む
   データは IndexedDB（このブラウザの中）に保存

   保存のしかた（IndexedDB）
   docs … 問題セットの名前や、各ページの大きさ・種類など（文字データだけ）
   img  … 写真そのもの。1枚ずつ、生のバイト列（ArrayBuffer）で保存
   ink  … 書き込み・番号のしおり・○△× など
   ※ 以前は写真を Blob のまま docs に入れていたが、iPad / iPhone の Safari では、アプリを開き直すと
     保存した Blob が読めなくなることがある。バイト列で保存すればこの問題は起きない
   ========================================================= */
const DB = {
  p: null,
  open() {
    return (
      this.p ||
      (this.p = new Promise((res, rej) => {
        const r = indexedDB.open('boki2_docs', 2);
        r.onupgradeneeded = () => {
          const db = r.result,
            has = n => db.objectStoreNames.contains(n);
          if (!has('docs')) db.createObjectStore('docs', { keyPath: 'id' });
          if (!has('ink')) db.createObjectStore('ink');
          if (!has('img')) db.createObjectStore('img');
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      }))
    );
  },
  async run(store, mode, fn) {
    const d = await this.open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode),
        q = fn(t.objectStore(store));
      t.oncomplete = () => res(q && q.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  },
  docs() {
    return this.run('docs', 'readonly', s => s.getAll());
  },
  doc(id) {
    return this.run('docs', 'readonly', s => s.get(id));
  },
  putDoc(d) {
    return this.run('docs', 'readwrite', s => s.put(d));
  },
  ink(k) {
    return this.run('ink', 'readonly', s => s.get(k));
  },
  putInk(k, v) {
    return this.run('ink', 'readwrite', s => s.put(v, k));
  },
  img(k) {
    return this.run('img', 'readonly', s => s.get(k));
  },
  putImg(k, v) {
    return this.run('img', 'readwrite', s => s.put(v, k));
  },
  delImg(k) {
    return this.run('img', 'readwrite', s => s.delete(k));
  },
  async delDoc(d) {
    const all = IDBKeyRange.bound(d.id + ':', d.id + ':￿');
    await this.run('docs', 'readwrite', s => s.delete(d.id));
    await this.run('ink', 'readwrite', s => {
      s.delete(all);
    });
    await this.run('img', 'readwrite', s => {
      s.delete(all);
    });
  },
};
const imgKey = (id, kind, i) => `${id}:${kind}:${i}`; // kind … 'p'（問題・解答用紙）／'a'（解答）
async function pageBlob(id, kind, i) {
  // 保存してある写真を取り出す。なければ null
  const r = await DB.img(imgKey(id, kind, i)).catch(() => null);
  return r && r.b && r.b.byteLength ? new Blob([r.b], { type: r.t || 'image/jpeg' }) : null;
}
// 問題セットを保存。新しく足したページ（blob を持っている）の写真は img に移し、docs には文字データだけ残す
async function saveDoc(d) {
  for (const [kind, list] of [
    ['p', d.pages],
    ['a', d.ans || []],
  ])
    for (let i = 0; i < list.length; i++) {
      const pg = list[i];
      delete pg.thumb;
      if (!pg.blob) continue;
      const bl = pg.blob;
      delete pg.blob;
      if (pg.del) continue;
      const b = await bl.arrayBuffer();
      if (b.byteLength) await DB.putImg(imgKey(d.id, kind, i), { b, t: bl.type || 'image/jpeg' });
      else pg.lost = true;
    }
  d.fmt = 3;
  await DB.putDoc(d);
}
// 以前の形式（写真を Blob のまま docs に保存）から移す。もう読めなくなっている写真は lost の印を付ける
async function migrateDoc(d) {
  toV2(d);
  let lost = 0;
  for (const [kind, list] of [
    ['p', d.pages],
    ['a', d.ans || []],
  ])
    for (let i = 0; i < list.length; i++) {
      const pg = list[i],
        bl = pg.blob;
      delete pg.blob;
      if (pg.del || pg.lost) continue;
      let b = null;
      if (bl) {
        try {
          b = await Promise.race([
            bl.arrayBuffer(),
            new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000)),
          ]);
        } catch (e) {
          b = null;
        }
      }
      if (b && b.byteLength) await DB.putImg(imgKey(d.id, kind, i), { b, t: bl.type || 'image/jpeg' });
      else {
        pg.lost = true;
        lost++;
      }
    }
  d.fmt = 3;
  await DB.putDoc(d);
  return lost;
}
const lostCount = d => [...d.pages, ...(d.ans || [])].filter(p => p.lost && !p.del).length;
function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = res;
    s.onerror = () => rej(new Error('load'));
    document.head.appendChild(s);
  });
}
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
async function pdfPages(file, prog) {
  if (!window.pdfjsLib) {
    await loadScript(PDFJS + 'pdf.min.js');
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
  }
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise,
    out = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    prog(`PDFを変換中… ${i}/${pdf.numPages}ページ`);
    const page = await pdf.getPage(i),
      v0 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: Math.min(1600 / v0.width, 3) });
    const c = document.createElement('canvas');
    c.width = Math.round(vp.width);
    c.height = Math.round(vp.height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    out.push({
      blob: await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)),
      w: c.width,
      h: c.height,
      thumb: thumbOf(c),
    });
    c.width = c.height = 0;
  }
  return out;
}
// 確認画面用の小さな画像（大きな写真を何十枚も並べると iPhone のメモリが足りなくなるため）
function thumbOf(c, cw = c.width, ch = c.height) {
  const t = document.createElement('canvas'),
    k = 240 / Math.max(cw, ch * 0.75);
  t.width = Math.round(cw * k);
  t.height = Math.max(1, Math.round(ch * k));
  t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
  const u = t.toDataURL('image/jpeg', 0.6);
  t.width = t.height = 0;
  return u;
}
async function imgPage(file) {
  const url = URL.createObjectURL(file),
    img = new Image();
  img.src = url;
  await img.decode();
  URL.revokeObjectURL(url);
  const k = Math.min(1, 1600 / img.naturalWidth),
    c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)),
    w = c.width,
    h = c.height,
    thumb = thumbOf(c);
  c.width = c.height = 0;
  return { blob, w, h, thumb };
}
const MK = { o: { t: '○', n: 'できた' }, s: { t: '△', n: 'あやしい' }, x: { t: '×', n: 'できなかった' } };
const ROLE = { prob: '問題', sheet: '解答用紙', ans: '解答' };
async function docMarks(id) {
  try {
    return (await DB.ink(id + ':marks')) || {};
  } catch (e) {
    return {};
  }
}
function markSummary(m, n) {
  const c = { o: 0, s: 0, x: 0 };
  Object.values(m).forEach(v => {
    if (v && c[v.v] !== undefined) c[v.v]++;
  });
  const done = c.o + c.s + c.x;
  return done
    ? `<span class="r-good">○${c.o}</span> <span class="r-mid">△${c.s}</span> <span class="r-bad">×${c.x}</span>${done < n ? `・未${n - done}` : ''}`
    : '未着手';
}
const stampCount = strokes => {
  const c = { o: 0, s: 0, x: 0 };
  let n = 0;
  (strokes || []).forEach(k => {
    if (k.st && c[k.st] !== undefined) {
      c[k.st]++;
      n++;
    }
  });
  return n ? c : null;
};
const stampTotals = m => {
  const t = { o: 0, s: 0, x: 0 };
  Object.values((m && m.st) || {}).forEach(c => {
    t.o += c.o;
    t.s += c.s;
    t.x += c.x;
  });
  return t;
};
const stampHTML = t =>
  `<span class="r-good">○${t.o}</span> <span class="r-mid">△${t.s}</span> <span class="r-bad">×${t.x}</span>`;
function docSummary(m, n) {
  const t = stampTotals(m),
    hasSt = t.o + t.s + t.x > 0,
    qm = Object.keys(m).some(k => k !== 'st');
  if (n > 1 || qm) return `${n}問・${markSummary(m, n)}${hasSt ? `／スタンプ ${stampHTML(t)}` : ''}`;
  return hasSt ? `1セット・${stampHTML(t)}` : '1セット・未着手';
}
/* 1問 ＝ 問題（prob）・解答用紙（sheet）・解答（ans）のセット
   doc.v=2：pages[i] = {blob,w,h, role:'prob'|'sheet', q}、ans[i] = {blob,w,h, q}
   旧形式（v なし）：1ページ＝1問、解答は全問共通 */
function docItems(d) {
  if (d.v !== 2) return d.pages.map((_, i) => ({ prob: [i], sheet: [], ans: (d.ans || []).map((_, j) => j) }));
  const n = Math.max(0, ...d.pages.map(p => p.q + 1), ...(d.ans || []).map(a => (a.q == null ? 0 : a.q + 1)));
  const items = Array.from({ length: n }, () => ({ prob: [], sheet: [], ans: [] }));
  d.pages.forEach((p, i) => {
    if (!p.del) items[p.q][p.role === 'sheet' ? 'sheet' : 'prob'].push(i);
  }); // 削除した写真（del）は飛ばす
  (d.ans || []).forEach((a, j) => {
    if (a.del) return;
    if (a.q == null) items.forEach(it => it.ans.push(j));
    else items[a.q].ans.push(j);
  });
  const od = l => (a, b) => (l[a].o ?? 1e6 + a) - (l[b].o ?? 1e6 + b); // 「写真の整理」で決めた順番（o）。あとから足した写真は最後
  items.forEach(it => {
    it.prob.sort(od(d.pages));
    it.sheet.sort(od(d.pages));
    it.ans.sort(od(d.ans || []));
  });
  return items;
}
function toV2(d) {
  if (d.v === 2) return d;
  d.pages.forEach((p, i) => {
    p.role = 'prob';
    p.q = i;
  });
  (d.ans || []).forEach(a => {
    a.q = null;
  });
  d.v = 2;
  return d;
}
async function renderDocList() {
  const box = document.getElementById('doclist');
  if (!box) return;
  let docs = [];
  try {
    docs = await DB.docs();
    const old = docs.filter(d => d.fmt !== 3);
    if (old.length) {
      box.innerHTML =
        '<p class="sub" style="margin:10px 0 0">⏳ 写真の保存形式を新しくしています…（閉じずにお待ちください）</p>';
      for (const d of old) await migrateDoc(d);
    }
    docs.sort((a, b) => (b.opened || b.ts) - (a.opened || a.ts));
  } catch (e) {
    box.innerHTML =
      '<p class="sub" style="margin:10px 0 0">このブラウザでは保存領域が使えません（プライベートブラウズでは使えません）</p>';
    return;
  }
  const marks = await Promise.all(docs.map(d => docMarks(d.id)));
  if (!document.getElementById('doclist')) return;
  box.innerHTML = docs.length
    ? docs
        .map((d, i) => {
          const n = docItems(d).length;
          return `<div class="docrow"><button class="exrow" data-act="docopen" data-id="${d.id}">
      <span class="exl"><b>📄 ${esc(d.name)}</b><small>${docSummary(marks[i], n)}${lostCount(d) ? `<br><b class="r-bad">⚠ 写真${lostCount(d)}枚が読めません（開いて入れ直せます）</b>` : ''}</small></span><span class="exs">›</span></button>
      <button class="link" data-act="docshare" data-id="${d.id}" aria-label="ほかの端末に送る">📤</button>
      <button class="link" data-act="docdel" data-id="${d.id}" aria-label="削除">🗑</button></div>`;
        })
        .join('')
    : '<p class="sub" style="margin:10px 0 0">まだありません。教科書・問題集の 問題・解答用紙・解答 の写真を取り込みましょう。</p>';
}
async function filesToPages(files, prog, strict) {
  // 読めない写真は飛ばして残りを返す（pages.bad … 飛ばした数）。strict … 1枚でも読めなければ中止
  const pages = [];
  let bad = 0,
    err = null;
  for (const [x, f] of files.entries()) {
    try {
      if (isPdf(f)) pages.push(...(await pdfPages(f, prog)));
      else {
        prog(`画像を読み込み中… ${x + 1}/${files.length}枚目`);
        pages.push(await imgPage(f));
      }
    } catch (e) {
      if (strict) throw e;
      console.warn(e);
      bad++;
      err = e;
    }
  }
  if (!pages.length && err) throw err;
  pages.bad = bad;
  return pages;
}
const badMsg = n => `取り込みました。ただし${n}枚は読み込めませんでした（JPEG・PDFにして追加してください）`;
function importError(e) {
  console.warn(e);
  toast(
    String(e && e.message) === 'load'
      ? 'PDFの読み込みにはインターネット接続が必要です'
      : '取り込めませんでした（容量不足・未対応の形式の可能性）'
  );
}
// 読めなくなった写真を選び直す：読めない枚数ぶん（その場所へ順に）、または その種類の全部（全部を順に置きかえ）
async function refillPages(kind, files) {
  if (!docv || !files.length) return;
  const id = docv.id,
    qi = docv.qi,
    it = docv.items[qi],
    isA = kind === 'ans',
    meta = isA ? docv.d.ans : docv.d.pages;
  const slots = it[kind],
    lost = slots.filter(i => meta[i].lost),
    msg = document.getElementById('lostmsg');
  try {
    const pages = await filesToPages(
      files,
      t => {
        if (msg) msg.textContent = '⏳ ' + t;
      },
      true
    );
    const target = pages.length === lost.length ? lost : pages.length === slots.length ? slots : null;
    if (!target) {
      toast(
        `枚数が合いません（選んだのは${pages.length}枚）。読めない${lost.length}枚ぶん、または${ROLE[kind]}の全${slots.length}枚を選んでください`
      );
      openDoc(id, { q: qi });
      return;
    }
    const d = await DB.doc(id),
      list = isA ? d.ans : d.pages;
    for (const [x, i] of target.entries()) {
      const pg = pages[x];
      await DB.putImg(imgKey(id, isA ? 'a' : 'p', i), {
        b: await pg.blob.arrayBuffer(),
        t: pg.blob.type || 'image/jpeg',
      });
      list[i].w = pg.w;
      list[i].h = pg.h;
      delete list[i].lost;
    }
    await DB.putDoc(d);
    toast(`${ROLE[kind]}の写真を${target.length}枚入れ直しました`);
    openDoc(id, { q: qi });
  } catch (e) {
    importError(e);
    openDoc(id, { q: qi });
  }
}
async function delDoc(id) {
  const d = await DB.doc(id);
  if (!d) return;
  if (!confirm(`「${d.name}」と書き込みを削除しますか？`)) return;
  await DB.delDoc(d);
  toast('削除しました');
  renderDocList();
}
