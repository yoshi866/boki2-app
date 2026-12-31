/* =========================================================
   問題セットのファイル共有（.boki2）
   問題セットをファイルにして、ほかの端末（iPhone → iPad など）に送る
   形式（.boki2）："BOKI2SET" ＋ ヘッダー長（4バイト）＋ ヘッダーJSON ＋ 画像データを順に連結
   ========================================================= */
const SET_MAGIC = 'BOKI2SET';
async function buildSetFile(id) {
  const d = toV2(await DB.doc(id)),
    marks = await docMarks(id),
    ink = {};
  const bm = await DB.ink(id + ':bm').catch(() => null);
  const noteIdx = bm
    ? [...new Set([...Object.values(bm.p || {}), ...Object.values(bm.a || {})].flat().map(m => NOTE0 + m.n))]
    : [];
  for (const i of [...d.pages.keys(), ...noteIdx]) {
    const st = await DB.ink(id + ':' + i).catch(() => null);
    if (st && st.length) ink[i] = st;
  }
  const empty = new Blob([]),
    pb = await Promise.all(d.pages.map((p, i) => (p.del ? null : pageBlob(id, 'p', i)))),
    ab = await Promise.all((d.ans || []).map((p, i) => (p.del ? null : pageBlob(id, 'a', i))));
  const meta = (pg, bl) => ({
    w: pg.w,
    h: pg.h,
    q: pg.q,
    role: pg.role,
    o: pg.o,
    size: bl ? bl.size : 0,
    type: (bl && bl.type) || 'image/jpeg',
    del: pg.del || undefined,
    lost: (!bl && !pg.del) || undefined,
  });
  const head = new TextEncoder().encode(
    JSON.stringify({
      v: 1,
      name: d.name,
      ts: d.ts,
      sortBm: d.sortBm,
      manual: d.manual,
      pages: d.pages.map((p, i) => meta(p, pb[i])),
      ans: (d.ans || []).map((p, i) => meta(p, ab[i])),
      marks,
      ink,
      bm,
    })
  );
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, head.length, true);
  const blob = new Blob([SET_MAGIC, len, head, ...pb.map(x => x || empty), ...ab.map(x => x || empty)], {
    type: 'application/octet-stream',
  });
  const fname = d.name.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) + '.boki2';
  return { file: new File([blob], fname, { type: 'application/octet-stream' }), d };
}
async function shareDoc(id) {
  toast('共有ファイルを作っています…');
  let file, d;
  try {
    ({ file, d } = await buildSetFile(id));
  } catch (e) {
    console.warn(e);
    toast('ファイルを作れませんでした');
    return;
  }
  const mb = (file.size / 1048576).toFixed(1);
  // iPhone / iPad：共有メニュー（AirDrop・ファイルに保存 など）を出す
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: d.name });
      toast('送りました。受け取った端末で「📥 共有ファイルから取り込む」');
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  // 共有メニューが使えないとき：ファイルとして保存
  const url = URL.createObjectURL(file),
    a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast(`「${file.name}」（${mb}MB）を保存しました。AirDrop などで送ってください`);
}
async function importSetFile(file) {
  const box = document.getElementById('doclist');
  if (box) box.innerHTML = '<p class="sub" style="margin:10px 0 0">⏳ 共有ファイルを読み込み中…</p>';
  try {
    const magic = await file.slice(0, 8).text();
    if (magic !== SET_MAGIC) throw new Error('format');
    const hl = new DataView(await file.slice(8, 12).arrayBuffer()).getUint32(0, true);
    const h = JSON.parse(await file.slice(12, 12 + hl).text());
    if (h.v !== 1 || !Array.isArray(h.pages)) throw new Error('format');
    let off = 12 + hl;
    const take = async m => {
      const b = new Blob([await file.slice(off, off + m.size).arrayBuffer()], { type: m.type || 'image/jpeg' });
      off += m.size;
      if (b.size !== m.size) throw new Error('format');
      const pg = { blob: b, w: m.w, h: m.h, q: m.q, role: m.role };
      if (m.del) pg.del = true;
      if (m.lost) pg.lost = true;
      if (typeof m.o === 'number') pg.o = m.o;
      return pg;
    };
    const pages = [];
    for (const m of h.pages) pages.push(await take(m));
    const ans = [];
    for (const m of h.ans || []) {
      const pg = await take(m);
      delete pg.role;
      ans.push(pg);
    }
    const id = 'd' + Date.now();
    await saveDoc({
      id,
      name: String(h.name || '受け取った問題').slice(0, 60),
      v: 2,
      pages,
      ans,
      sortBm: h.sortBm === true,
      manual: h.manual === true,
      ts: Date.now(),
    });
    for (const [i, st] of Object.entries(h.ink || {}))
      if (Array.isArray(st) && (pages[i] || +i >= NOTE0)) await DB.putInk(id + ':' + i, st);
    if (h.bm && typeof h.bm === 'object') await DB.putInk(id + ':bm', { p: h.bm.p || {}, a: h.bm.a || {} });
    if (h.marks && Object.keys(h.marks).length) await DB.putInk(id + ':marks', h.marks);
    toast(`「${h.name}」を取り込みました`);
    openDoc(id);
  } catch (e) {
    console.warn(e);
    toast(
      e && e.message === 'format'
        ? 'このアプリの共有ファイル（.boki2）ではないようです'
        : '取り込めませんでした（容量不足の可能性）'
    );
    renderDocList();
  }
}
