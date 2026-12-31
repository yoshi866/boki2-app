/* =========================================================
   写真の整理（取り込んだあとの並び替え・種類の変更・回転・削除）
   ========================================================= */
let busy = false; // 保存の途中は、画面の外をタップしても閉じない

/* ---------- 写真の整理：並び替え・種類の変更・回転・削除（取り込んだあと、いつでも） ----------
   org.list … いまの並び。k＋i がその写真の保存場所（並び替えても保存場所は変えず、順番 o だけを書きかえるので、書き込みはずれない） */
let org = null;
const ROLES = ['prob', 'sheet', 'ans'];
const orgKey = p => p.k + p.i;
async function openOrganizer() {
  if (!docv) return;
  const dv = docv,
    it = dv.items[dv.qi];
  if (!it) return;
  await Promise.all(Object.values(dv.pending).map(f => f()));
  const th = (await DB.ink(dv.id + ':th').catch(() => null)) || {},
    list = [];
  for (const r of ROLES)
    for (const i of it[r]) {
      const k = r === 'ans' ? 'a' : 'p',
        pg = (k === 'a' ? dv.d.ans : dv.d.pages)[i];
      list.push({
        k,
        i,
        role: r,
        role0: r,
        rot: 0,
        del: false,
        lost: !!pg.lost,
        th: th[k + i] || null,
        nums: ((k === 'a' ? dv.bm.a : dv.bm.p)[i] || []).map(m => m.n),
      });
    }
  if (docv !== dv) return;
  org = { id: dv.id, qi: dv.qi, name: dv.d.name, list, sel: [], span: 'rest', hist: [], move: false, thMap: th };
  openModal('');
  document.querySelector('#modal .sheet').className = 'sheet bmrsheet orgsheet';
  orgRender();
  // 前のバージョンで取り込んだ写真には一覧用の小さい画像がないので、ここで作る
  let made = 0;
  const me = org;
  for (const p of list)
    if (!p.th && !p.lost) {
      const bl = await pageBlob(dv.id, p.k, p.i);
      if (org !== me) break;
      if (bl)
        try {
          const im = await blobImg(bl);
          p.th = me.thMap[orgKey(p)] = thumbOf(im, im.naturalWidth, im.naturalHeight);
          made++;
          const el = document.querySelector(`.orgp[data-k="${orgKey(p)}"] .ph`);
          if (el) el.innerHTML = `<img src="${p.th}" alt="">`;
        } catch (e) {}
    }
  if (made) DB.putInk(dv.id + ':th', me.thMap).catch(() => {});
}
async function blobImg(bl) {
  const u = URL.createObjectURL(bl),
    im = new Image();
  im.src = u;
  try {
    await im.decode();
  } finally {
    URL.revokeObjectURL(u);
  }
  return im;
}
const numLabel = ns => {
  const a = [...new Set(ns)].sort((x, y) => x - y);
  if (!a.length) return '';
  const seq = a.every((n, i) => !i || n === a[i - 1] + 1);
  return a.length > 2 && seq ? `${a[0]}〜${a[a.length - 1]}` : a.join('・');
};
function orgRender() {
  if (!org) return;
  const sheet = document.querySelector('#modal .orgsheet');
  if (!sheet) return;
  const o = org,
    live = o.list.filter(p => !p.del),
    top = sheet.querySelector('.bmrbody')?.scrollTop || 0,
    nm = sheet.querySelector('#orgname');
  if (nm) o.name = nm.value;
  const cell = (p, x) => {
    const s = o.sel.indexOf(orgKey(p));
    return `<button class="orgp ${s >= 0 ? 'sel' : ''}" data-act="orgsel" data-k="${orgKey(p)}" aria-label="${ROLE[p.role]} ${x + 1}枚目"><span class="ph" style="transform:rotate(${p.rot}deg)">${p.th ? `<img src="${p.th}" alt="">` : p.lost ? '読めない写真' : '…'}</span>
      <span class="cap"><b>${x + 1}</b>${p.nums.length ? `<small>問題 ${numLabel(p.nums)}</small>` : ''}</span>${s >= 0 ? `<i class="sn">${o.sel.length > 1 ? s + 1 : '✓'}</i>` : ''}</button>`;
  };
  const sec = r => {
    const l = live.filter(p => p.role === r),
      sug = l.length > 1 && orgSortGain(l);
    return `<section class="orgs r-${r}"><h3>${ROLE[r]}<span>${l.length ? l.length + '枚' : 'なし'}</span>${sug ? `<button class="mini" data-act="orgsort" data-r="${r}">番号の順に並べる</button>` : ''}</h3>
      ${l.length || o.move ? `<div class="orgg">${l.map(cell).join('')}${o.move ? `<button class="orgend" data-act="orgend" data-r="${r}">ここへ<br>入れる</button>` : ''}</div>` : `<p class="sub">${r === 'prob' ? '写真がありません' : `${ROLE[r]}の最初の写真をタップして、下の「${ROLE[r]}」を押すと分けられます`}</p>`}</section>`;
  };
  const lead =
    '写真をタップして選ぶと、<b>種類の変更・並び替え・回転・削除</b>ができます。書き込みはそのまま残ります。';
  const one = o.sel.length === 1,
    sp = one ? o.list.find(p => orgKey(p) === o.sel[0]) : null;
  const bar = o.move
    ? `<p class="center" style="margin:4px 0 8px;font-weight:700">どの写真の前に入れますか？ 写真をタップ</p><button class="btn ghost" data-act="orgmove">やめる</button>`
    : o.sel.length
      ? `<div class="orgk"><span>種類</span>${ROLES.map(r => `<button class="tool rk-${r} ${sp && sp.role === r ? 'on' : ''}" data-act="orgrole" data-r="${r}">${ROLE[r]}</button>`).join('')}</div>
      ${one ? `<label class="orgspan"><input type="checkbox" id="orgspan" ${o.span === 'rest' ? 'checked' : ''}> 種類を変えるとき、つづきの写真もまとめて変える</label>` : `<p class="sub center" style="margin:4px 0">${o.sel.length}枚を選択中（「移動」すると、タップした順に並びます）</p>`}
      <div class="orgt"><button class="tool" data-act="orgstep" data-v="-1" aria-label="1つ前へ">◀</button><button class="tool" data-act="orgstep" data-v="1" aria-label="1つ後ろへ">▶</button><button class="tool" data-act="orgmove">📍 移動</button><button class="tool" data-act="orgrot">⟳ 回転</button>${one ? '<button class="tool" data-act="orgzoom">🔍 拡大</button>' : ''}<button class="tool del" data-act="orgdel">🗑 削除</button></div>
      <div class="actions"><button class="btn ghost" data-act="orgundo" ${o.hist.length ? '' : 'disabled'}>↶ 戻す</button><button class="btn ghost" data-act="orgclear">選択をやめる</button><button class="btn primary" data-act="orgdone">完了</button></div>`
      : `<div class="actions">${o.hist.length ? '<button class="btn ghost" data-act="orgundo">↶ 戻す</button>' : ''}<button class="btn ghost" data-act="orgcancel">変更をやめる</button><button class="btn primary" data-act="orgdone">完了</button></div>`;
  sheet.innerHTML = `<div class="bmrbody"><h2>🗂 写真の整理</h2><input class="wizname" id="orgname" value="${esc(o.name)}" aria-label="名前" placeholder="名前（例：テキスト第3章）" autocomplete="off">
    <p class="sub" style="margin:0 0 6px">${lead}</p>${ROLES.map(sec).join('')}</div><div class="bmpad">${bar}</div>`;
  sheet.querySelector('.bmrbody').scrollTop = top;
}
function orgPush() {
  org.moved = true;
  org.hist.push(JSON.stringify(org.list.map(({ k, i, role, rot, del }) => ({ k, i, role, rot, del }))));
  if (org.hist.length > 50) org.hist.shift();
}
function orgUndo() {
  const h = org && org.hist.pop();
  if (!h) return;
  const by = new Map(org.list.map(p => [orgKey(p), p]));
  org.list = JSON.parse(h).map(s => Object.assign(by.get(orgKey(s)), s));
  org.sel = org.sel.filter(k => !by.get(k).del);
  org.move = false;
  orgRender();
}
const orgSel = () => org.sel.map(k => org.list.find(p => orgKey(p) === k)).filter(p => p && !p.del);
const orgGroup = () => {
  org.list = ROLES.flatMap(r => org.list.filter(p => p.role === r));
};
function orgRole(r) {
  let ps = org.list.filter(p => org.sel.includes(orgKey(p)));
  if (!ps.length) return;
  const from = ps[0].role,
    to = ROLES.indexOf(r);
  if (ps.length === 1) {
    if (from === r) return;
    if (org.span === 'rest') {
      // 後ろの種類へ：この写真から後ろ全部／前の種類へ：ここまで全部
      const l = org.list.filter(p => p.role === from && !p.del),
        x = l.indexOf(ps[0]);
      ps = to > ROLES.indexOf(from) ? l.slice(x) : l.slice(0, x + 1);
    }
  }
  orgPush();
  // 並びがくずれないように、後ろの種類へは先頭に、前の種類へは末尾に入れる
  const fwd = ps.filter(p => ROLES.indexOf(p.role) < to),
    back = ps.filter(p => ROLES.indexOf(p.role) > to),
    mv = new Set([...fwd, ...back]);
  const rest = org.list.filter(p => !mv.has(p));
  mv.forEach(p => (p.role = r));
  org.list = ROLES.flatMap(q =>
    q === r ? [...fwd, ...rest.filter(p => p.role === r), ...back] : rest.filter(p => p.role === q)
  );
  org.sel = [];
  orgRender();
  toast(`${mv.size}枚を「${ROLE[r]}」にしました`);
}
function orgInsert(r, before) {
  // 選んだ写真を、r の種類の before の前（なければ最後）へ、タップした順で入れる
  const ps = orgSel();
  if (!ps.length || ps.includes(before)) return;
  orgPush();
  ps.forEach(p => (p.role = r));
  const rest = org.list.filter(p => !ps.includes(p)),
    at = before ? rest.indexOf(before) : rest.length;
  org.list = [...rest.slice(0, at), ...ps, ...rest.slice(at)];
  orgGroup();
  org.move = false;
  org.sel = [];
  orgRender();
}
function orgStep(v) {
  const ps = org.list.filter(p => org.sel.includes(orgKey(p)) && !p.del);
  if (!ps.length) return;
  const r = ps[0].role;
  if (ps.some(p => p.role !== r)) {
    toast('ちがう種類の写真はいっしょに動かせません');
    return;
  }
  const l = org.list.filter(p => p.role === r && !p.del),
    nb = v < 0 ? l[l.indexOf(ps[0]) - 1] : l[l.indexOf(ps[ps.length - 1]) + 1];
  if (!nb) {
    toast(v < 0 ? 'いちばん前です' : 'いちばん後ろです');
    return;
  }
  orgPush();
  const rest = org.list.filter(p => !ps.includes(p)),
    at = rest.indexOf(nb) + (v < 0 ? 0 : 1);
  org.list = [...rest.slice(0, at), ...ps, ...rest.slice(at)];
  orgRender();
}
// 番号の順に並べたほうが自然か（1か所の読み違いくらいでは提案しない）
function orgSorted(l) {
  let last = -1;
  return l
    .map((p, x) => {
      const n = p.nums.length ? Math.min(...p.nums) : last;
      last = n;
      return { p, n, x };
    })
    .sort((a, b) => a.n - b.n || a.x - b.x)
    .map(v => v.p);
}
function orgSortGain(l) {
  const c = a => {
    let last = -1,
      bad = 0;
    a.forEach(p =>
      p.nums.forEach(n => {
        if (n <= last) bad++;
        last = n;
      })
    );
    return bad;
  };
  const s = orgSorted(l);
  return s.some((p, i) => p !== l[i]) && c(l) > 0 && c(s) === 0;
}
async function orgZoom() {
  const p = orgSel()[0];
  if (!p) return;
  const bl = await pageBlob(org.id, p.k, p.i);
  if (!bl) {
    toast('この写真は読めません');
    return;
  }
  const u = URL.createObjectURL(bl),
    el = document.createElement('button');
  el.className = 'zoomview';
  el.setAttribute('aria-label', '閉じる');
  el.innerHTML = `<img src="${u}" alt="" style="transform:rotate(${p.rot}deg)${p.rot % 180 ? ' scale(.75)' : ''}"><span>タップで閉じる</span>`;
  el.onclick = () => {
    URL.revokeObjectURL(u);
    el.remove();
  };
  document.body.appendChild(el);
}
async function orgRot() {
  const ps = orgSel(),
    ok = [];
  for (const p of ps) {
    const ink = p.k === 'p' ? await DB.ink(org.id + ':' + p.i).catch(() => null) : null;
    if (!(ink && ink.length)) ok.push(p);
  }
  if (!org) return;
  if (ok.length < ps.length) toast('書き込みがある写真は回転できません（書き込みの位置がずれるため）');
  if (!ok.length) return;
  orgPush();
  ok.forEach(p => (p.rot = (p.rot + 90) % 360));
  orgRender();
}
function orgDel() {
  const ps = orgSel();
  if (!ps.length) return;
  orgPush();
  ps.forEach(p => (p.del = true));
  org.sel = [];
  orgRender();
  toast(`${ps.length}枚を消しました（「完了」までは ↶ で戻せます）`);
}
async function rotateBlob(bl, deg) {
  const im = await blobImg(bl),
    w = im.naturalWidth,
    h = im.naturalHeight,
    c = document.createElement('canvas'),
    sw = deg % 180 !== 0;
  c.width = sw ? h : w;
  c.height = sw ? w : h;
  const x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2);
  x.rotate((deg * Math.PI) / 180);
  x.drawImage(im, -w / 2, -h / 2);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88)),
    o = { blob, w: c.width, h: c.height, thumb: thumbOf(c, c.width, c.height) };
  c.width = c.height = 0;
  return o;
}
async function orgDone() {
  const o = org;
  if (!o || busy) return;
  o.name = (document.getElementById('orgname')?.value || '').trim() || o.name;
  const gone = o.list.filter(p => p.del);
  if (gone.length && !confirm(`${gone.length}枚の写真を削除します。書き込みも消え、元に戻せません。よろしいですか？`))
    return;
  busy = true;
  try {
    const id = o.id,
      d = toV2(await DB.doc(id)),
      bm = (await DB.ink(id + ':bm').catch(() => null)) || { p: {}, a: {} },
      marks = await docMarks(id),
      th = o.thMap;
    bm.p = bm.p || {};
    bm.a = bm.a || {};
    d.ans = d.ans || [];
    d.name = o.name;
    marks.st = marks.st || {};
    const rec = k => (k === 'a' ? d.ans : d.pages),
      store = k => (k === 'a' ? bm.a : bm.p),
      drop = [];
    for (const p of gone) {
      const pg = rec(p.k)[p.i];
      pg.del = true;
      delete pg.lost;
      delete pg.mv;
      store(p.k)[p.i] = [];
      delete th[orgKey(p)];
      drop.push([p.k, p.i]);
      if (p.k === 'p') {
        await DB.putInk(id + ':' + p.i, []);
        delete marks.st[p.i];
      }
    }
    let ord = 0;
    const want = { prob: [], sheet: [], ans: [] };
    for (const p of o.list) {
      if (p.del) continue;
      let pg = rec(p.k)[p.i];
      if (p.rot && !pg.lost) {
        const bl = await pageBlob(id, p.k, p.i);
        if (bl) {
          const r = await rotateBlob(bl, p.rot);
          await DB.putImg(imgKey(id, p.k, p.i), { b: await r.blob.arrayBuffer(), t: 'image/jpeg' });
          pg.w = r.w;
          pg.h = r.h;
          th[orgKey(p)] = r.thumb;
          try {
            store(p.k)[p.i] = await detectPage(r.blob);
          } catch (e) {}
        }
      }
      const k2 = p.role === 'ans' ? 'a' : 'p';
      if (k2 !== p.k) {
        // 問題・解答用紙 ⇔ 解答：保存場所がちがうので、写真と番号を移す（書き込みは元の場所に残し、戻したときに復活させる）
        const img = await DB.img(imgKey(id, p.k, p.i));
        let j;
        if (k2 === 'p' && pg.from != null && d.pages[pg.from] && d.pages[pg.from].mv) {
          j = pg.from;
          const old = d.pages[j];
          delete old.del;
          delete old.mv;
          Object.assign(old, { w: pg.w, h: pg.h });
          const c = stampCount(await DB.ink(id + ':' + j).catch(() => null));
          if (c) marks.st[j] = c;
        } else {
          j = rec(k2).length;
          rec(k2).push({ w: pg.w, h: pg.h, q: o.qi });
          if (k2 === 'a') d.ans[j].from = p.i;
        }
        const np = rec(k2)[j];
        if (pg.lost) np.lost = true;
        if (img) await DB.putImg(imgKey(id, k2, j), img);
        store(k2)[j] = store(p.k)[p.i] || [];
        store(p.k)[p.i] = [];
        th[k2 + j] = th[orgKey(p)];
        delete th[orgKey(p)];
        pg.del = true;
        if (p.k === 'p') pg.mv = true;
        delete pg.lost;
        if (p.k === 'p') delete marks.st[p.i];
        drop.push([p.k, p.i]);
        pg = np;
      }
      if (k2 === 'p') pg.role = p.role;
      pg.o = ord++;
      want[p.role].push(rec(k2).indexOf(pg));
    }
    solveDoc(d, bm, o.qi, true);
    if (d.sortBm) {
      const its = docItems(d);
      sortItemsByBm(its, bm);
      if (its[o.qi] && ROLES.some(r => its[o.qi][r].join() !== want[r].join())) {
        d.sortBm = false;
        d.manual = true;
      }
    } else if (o.moved) d.manual = true;
    await DB.putDoc(d);
    await DB.putInk(id + ':bm', bm);
    await DB.putInk(id + ':marks', marks);
    await DB.putInk(id + ':th', th);
    for (const [k, i] of drop) await DB.delImg(imgKey(id, k, i)); // 元の写真を消すのは、新しい並びを保存し終えてから
    busy = false;
    org = null;
    closeModal();
    await openDoc(id, { q: o.qi });
    const n = bmNumbers();
    toast(n.length ? `保存しました。上の「問題 ${numLabel(n)}」から番号で移動できます` : '保存しました');
  } catch (e) {
    console.warn(e);
    busy = false;
    toast('保存できませんでした（容量不足の可能性）。もう一度「完了」を押してください');
  }
}
