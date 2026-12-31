/* =========================================================
   写真から問題番号とページの種類を読み取る

   教科書の「問題 5」「解答 5」の黒い四角の番号を写真から自動で見つけて、
   「問題5」を選ぶと 問題・解答用紙・解答 が同時にその位置へ移動するようにする。
   bm = {p:{ページ番号:[{y, n, u}]}, a:{解答ページ番号:[…]}}  y…ページの高さに対する位置(0〜1)／n…問題番号／u…自信なし
   ========================================================= */
function ccBoxes(mask, W, H) {
  // つながっている画素のかたまり（4方向）ごとの外接四角
  const out = [],
    stack = new Int32Array(W * H);
  for (let s = 0; s < W * H; s++) {
    if (mask[s] !== 1) continue;
    let sp = 0,
      x0 = W,
      y0 = H,
      x1 = 0,
      y1 = 0,
      n = 0;
    stack[sp++] = s;
    mask[s] = 2;
    while (sp) {
      const p = stack[--sp],
        x = p % W,
        y = (p - x) / W;
      n++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0 && mask[p - 1] === 1) {
        mask[p - 1] = 2;
        stack[sp++] = p - 1;
      }
      if (x < W - 1 && mask[p + 1] === 1) {
        mask[p + 1] = 2;
        stack[sp++] = p + 1;
      }
      if (y > 0 && mask[p - W] === 1) {
        mask[p - W] = 2;
        stack[sp++] = p - W;
      }
      if (y < H - 1 && mask[p + W] === 1) {
        mask[p + W] = 2;
        stack[sp++] = p + W;
      }
    }
    out.push({ x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n, s });
  }
  return out;
}
const GS = 20;
function normGlyph(src, sx, sy, sw, sh) {
  // 文字を20×20にそろえる（縦横比は保つ）
  const c = document.createElement('canvas');
  c.width = c.height = GS;
  const k = GS / Math.max(sw, sh),
    w = Math.max(1, Math.round(sw * k)),
    h = Math.max(1, Math.round(sh * k)),
    x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, GS, GS);
  x.drawImage(src, sx, sy, sw, sh, (GS - w) >> 1, (GS - h) >> 1, w, h);
  const d = x.getImageData(0, 0, GS, GS).data,
    out = new Float32Array(GS * GS);
  let n = 0;
  for (let i = 0; i < GS * GS; i++) {
    out[i] = d[i * 4] / 255;
    n += out[i] * out[i];
  }
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < GS * GS; i++) out[i] /= n;
  return out;
}
/* 数字の見本：端末のフォントから作るもの ＋ 実際の教科書の数字（SEED_GLYPHS）＋ 利用者が直して覚えたもの（この端末に保存） */
const g2s = v => {
  let s = '';
  for (let i = 0; i < v.length; i++) s += String.fromCharCode(Math.round(Math.min(1, v[i]) * 255));
  return btoa(s);
};
const s2g = s => {
  const b = atob(s),
    v = new Float32Array(b.length);
  let n = 0;
  for (let i = 0; i < b.length; i++) {
    v[i] = b.charCodeAt(i) / 255;
    n += v[i] * v[i];
  }
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
};
const BANK_KEY = 'boki2_glyphs';
let DIGIT_TPL = null,
  GLYPH_BANK = null;
function glyphBank() {
  if (!GLYPH_BANK) {
    try {
      GLYPH_BANK = JSON.parse(localStorage.getItem(BANK_KEY)) || {};
    } catch (e) {
      GLYPH_BANK = {};
    }
  }
  return GLYPH_BANK;
}
function digitTemplates() {
  if (DIGIT_TPL) return DIGIT_TPL;
  const fonts = [
    'bold 64px Helvetica, Arial, sans-serif',
    'italic bold 64px Helvetica, Arial, sans-serif',
    'bold 64px "Hiragino Sans", "Noto Sans JP", sans-serif',
  ];
  const c = document.createElement('canvas');
  c.width = c.height = 110;
  const x = c.getContext('2d', { willReadFrequently: true });
  DIGIT_TPL = [];
  for (const f of fonts)
    for (let dg = 0; dg < 10; dg++) {
      x.fillStyle = '#000';
      x.fillRect(0, 0, 110, 110);
      x.fillStyle = '#fff';
      x.font = f;
      x.fillText(String(dg), 25, 82);
      const d = x.getImageData(0, 0, 110, 110).data;
      let x0 = 110,
        y0 = 110,
        x1 = 0,
        y1 = 0;
      for (let i = 0; i < 110 * 110; i++)
        if (d[i * 4] > 128) {
          const px = i % 110,
            py = (i - px) / 110;
          if (px < x0) x0 = px;
          if (px > x1) x1 = px;
          if (py < y0) y0 = py;
          if (py > y1) y1 = py;
        }
      if (x1 >= x0) DIGIT_TPL.push({ d: dg, v: normGlyph(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1) });
    }
  const bank = glyphBank();
  for (let dg = 0; dg < 10; dg++)
    for (const s of [...(SEED_GLYPHS[dg] || []), ...(bank[dg] || [])]) DIGIT_TPL.push({ d: dg, v: s2g(s), real: true });
  return DIGIT_TPL;
}
// 直した番号から、その本の数字の形を覚える
function learnMarker(m) {
  if (!m.g || String(m.n).length !== m.g.length) return false;
  const bank = glyphBank();
  String(m.n)
    .split('')
    .forEach((d, i) => {
      const a = (bank[d] = bank[d] || []);
      if (!a.includes(m.g[i])) {
        a.unshift(m.g[i]);
        if (a.length > 12) a.length = 12;
      }
    });
  try {
    localStorage.setItem(BANK_KEY, JSON.stringify(bank));
  } catch (e) {}
  DIGIT_TPL = null;
  return true;
}
// 切り出した数字（20×20）の列 → 番号。読めなければ null
function classifyGlyphs(gs) {
  const tpl = digitTemplates(),
    digs = [];
  for (const v of gs) {
    const sc = new Float32Array(10);
    for (const t of tpl) {
      let dot = 0;
      for (let i = 0; i < GS * GS; i++) dot += v[i] * t.v[i];
      if (dot > sc[t.d]) sc[t.d] = dot;
    }
    const rank = [...sc.keys()].sort((a, c) => sc[c] - sc[a]);
    if (sc[rank[0]] < 0.5) return null;
    digs.push({ d: rank[0], d2: rank[1], gap: sc[rank[0]] - sc[rank[1]] });
  }
  if (!digs.length) return null;
  const n = parseInt(digs.map(v => v.d).join(''), 10);
  if (!(n >= 1 && n <= 300)) return null;
  // いちばん自信のない桁を次点の数字に替えた「第2候補」も返す（前後の番号と合うほうを選ぶため）
  const weak = digs.reduce((a, v) => (v.gap < a.gap ? v : a)),
    alt = weak.gap < 0.1 ? parseInt(digs.map(v => (v === weak ? v.d2 : v.d)).join(''), 10) : null;
  return { n, alt, gap: weak.gap };
}
function squareGlyphs(img, bx, k) {
  // 黒い四角の中の白い数字を、1文字ずつ20×20の形にして返す
  const T = 168,
    sc = T / (bx.w / k),
    cw = T,
    ch = Math.round((bx.h / k) * sc);
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, bx.x0 / k, bx.y0 / k, bx.w / k, bx.h / k, 0, 0, cw, ch);
  const d = x.getImageData(0, 0, cw, ch).data,
    g = new Uint8Array(cw * ch),
    hist = new Float64Array(256);
  for (let i = 0; i < cw * ch; i++) {
    g[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
    hist[g[i]]++;
  }
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sb = 0,
    wb = 0,
    best = 0,
    th = 127; // 大津の方法で白黒に分ける
  for (let i = 0; i < 256; i++) {
    wb += hist[i];
    if (!wb || wb === cw * ch) continue;
    sb += i * hist[i];
    const mb = sb / wb,
      mf = (sum - sb) / (cw * ch - wb),
      v = wb * (cw * ch - wb) * (mb - mf) * (mb - mf);
    if (v > best) {
      best = v;
      th = i;
    }
  }
  const m = new Uint8Array(cw * ch);
  for (let i = 0; i < cw * ch; i++) m[i] = g[i] > th ? 1 : 0;
  const gl = ccBoxes(m, cw, ch)
    .filter(b => b.x0 > 1 && b.y0 > 1 && b.x0 + b.w < cw - 1 && b.y0 + b.h < ch - 1 && b.h >= ch * 0.3)
    .sort((a, b) => a.x0 - b.x0);
  if (!gl.length || gl.length > 3) return [];
  const tmp = document.createElement('canvas'),
    tx = tmp.getContext('2d'),
    out = [];
  for (const b of gl) {
    // この文字の画素だけを取り出す（となりの文字が外接四角に入り込んでも混ざらないように）
    const lab = new Uint8Array(b.w * b.h),
      st = [b.s],
      seen = new Set([b.s]);
    while (st.length) {
      const p = st.pop(),
        px = p % cw,
        py = (p - px) / cw;
      lab[(py - b.y0) * b.w + (px - b.x0)] = 1;
      for (const q of [p - 1, p + 1, p - cw, p + cw]) {
        if (q < 0 || q >= cw * ch || seen.has(q) || m[q] !== 2) continue;
        const qx = q % cw;
        if (Math.abs(qx - px) > 1) continue;
        seen.add(q);
        st.push(q);
      }
    }
    tmp.width = b.w;
    tmp.height = b.h;
    const id = tx.createImageData(b.w, b.h);
    for (let i = 0; i < b.w * b.h; i++) {
      const v = lab[i] ? 255 : 0;
      id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v;
      id.data[i * 4 + 3] = 255;
    }
    tx.putImageData(id, 0, 0);
    out.push(normGlyph(tmp, 0, 0, b.w, b.h));
  }
  return out;
}
// 丸（ページ番号など）と四角を見分ける：中心からいちばん遠い点までの距離で作った円の面積 ÷ 実際の面積。丸なら約1、四角なら約1.5
function squareness(mask, W, H, b) {
  const st = [b.s],
    seen = new Set([b.s]),
    lo = new Int32Array(b.h).fill(1e9),
    hi = new Int32Array(b.h).fill(-1),
    pts = [];
  while (st.length) {
    const p = st.pop(),
      px = p % W,
      py = (p - px) / W,
      r = py - b.y0;
    pts.push(p);
    if (px < lo[r]) lo[r] = px;
    if (px > hi[r]) hi[r] = px;
    for (const q of [p - 1, p + 1, p - W, p + W]) {
      if (q < 0 || q >= W * H || seen.has(q) || mask[q] !== 2) continue;
      if (Math.abs((q % W) - px) > 1) continue;
      seen.add(q);
      st.push(q);
    }
  }
  let area = 0,
    cx = 0,
    cy = 0;
  for (let r = 0; r < b.h; r++)
    if (hi[r] >= 0) {
      const n = hi[r] - lo[r] + 1;
      area += n;
      cx += (n * (lo[r] + hi[r])) / 2;
      cy += n * (b.y0 + r);
    }
  cx /= area;
  cy /= area;
  let rm = 0;
  for (const p of pts) {
    const px = p % W,
      py = (p - px) / W,
      d = (px - cx) * (px - cx) + (py - cy) * (py - cy);
    if (d > rm) rm = d;
  }
  return (Math.PI * rm) / area;
}
function stripThumb(img, bx, k) {
  // 見出しの切り抜き（番号チェック画面で、写真の番号と見くらべる用）
  const sx = Math.max(0, (bx.x0 - bx.w * 2.6) / k),
    sy = Math.max(0, (bx.y0 - bx.h * 0.45) / k);
  const sw = Math.min(img.naturalWidth - sx, (bx.w * 10.5) / k),
    sh = Math.min(img.naturalHeight - sy, (bx.h * 1.9) / k);
  const c = document.createElement('canvas');
  c.width = 252;
  c.height = Math.max(1, Math.round((252 * sh) / sw));
  c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const u = c.toDataURL('image/jpeg', 0.7);
  c.width = c.height = 0;
  return u;
}
async function detectPage(blob) {
  return (await analyzePage(blob)).marks;
}
/* 見出しの色で、ページの種類を見分ける（この形式の教科書用）
   ・問題編　：番号の右の帯が緑
   ・解答用紙：番号の右の帯が灰色
   ・解答　　：番号の左の「解答」の箱が緑で塗りつぶし
   写真ごとに明るさや色味がちがうので、近くの紙の白さとの差で比べる */
function headFeat(d, W, H, b) {
  const at = (x, y) => {
    x = Math.max(0, Math.min(W - 1, x | 0));
    y = Math.max(0, Math.min(H - 1, y | 0));
    const i = (y * W + x) * 4;
    return [d[i], d[i + 1], d[i + 2]];
  };
  const br = c => (c[0] + c[1] + c[2]) / 3,
    teal = c => (c[1] + c[2]) / 2 - c[0];
  const sample = []; // 紙の色：見出しのまわりで、いちばん明るい部分
  for (let y = b.y0 - b.h; y < b.y0 + 2 * b.h; y += 2)
    for (let x = b.x0 - 3 * b.w; x < b.x0 + 9 * b.w; x += 3) sample.push(at(x, y));
  sample.sort((p, q) => br(q) - br(p));
  const top = sample.slice(0, Math.max(1, Math.round(sample.length * 0.08)));
  const P = [0, 1, 2].map(j => top.reduce((a, c) => a + c[j], 0) / top.length),
    Pb = br(P),
    Pt = teal(P);
  const region = (x0, x1, y0, y1) => {
    // その範囲の色（中央値）の、紙との差
    const r = [],
      g = [],
      bl = [];
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x += 2) {
        const c = at(x, y);
        r.push(c[0]);
        g.push(c[1]);
        bl.push(c[2]);
      }
    const med = a => {
        a.sort((p, q) => p - q);
        return a[a.length >> 1] || 0;
      },
      m = [med(r), med(g), med(bl)];
    return { d: Pb - br(m), t: teal(m) - Pt };
  };
  let bar = { d: 0, t: -99 }; // 帯は傾いていることがあるので、高さを3通り試していちばん緑らしいものを使う
  for (const f of [0.25, 0.5, 0.75]) {
    const yc = b.y0 + b.h * f,
      r = region(b.x0 + b.w * 2.2, b.x0 + b.w * 6, yc - b.h / 6, yc + b.h / 6);
    if (r.t > bar.t) bar = r;
  }
  const lab = region(b.x0 - b.w * 1.6, b.x0 - b.w * 0.35, b.y0 + b.h * 0.25, b.y0 + b.h * 0.75);
  return { ld: lab.d, lt: lab.t, bd: bar.d, bt: bar.t };
}
function pageKind(fs) {
  if (!fs.length) return null;
  const ans = fs.filter(f => f.ld / 60 + f.lt / 18 > 1.6).length;
  if (ans * 2 > fs.length) return 'ans';
  if (fs.some(f => f.bt > 20)) return 'prob';
  return 'sheet';
}
async function analyzePage(blob) {
  const url = URL.createObjectURL(blob),
    img = new Image();
  img.src = url;
  try {
    await img.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
  const W = 800,
    k = W / img.naturalWidth,
    H = Math.round(img.naturalHeight * k);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data,
    dark = new Uint8Array(W * H);
  for (let i = 0, p = 0; i < W * H; i++, p += 4) {
    const r = d[p],
      g = d[p + 1],
      b = d[p + 2];
    if (r + g + b < 255 && Math.max(r, g, b) - Math.min(r, g, b) < 60) dark[i] = 1;
  }
  // 黒くて四角い、ページ幅の2〜7%くらいの大きさのもの。右端（となりのページ）と、丸いもの（ページ番号）は除く
  const boxes = ccBoxes(dark, W, H)
    .filter(
      b =>
        b.w >= 0.022 * W &&
        b.w <= 0.075 * W &&
        b.h >= 0.022 * W &&
        b.h <= 0.075 * W &&
        b.w / b.h >= 0.6 &&
        b.w / b.h <= 1.7 &&
        b.n / (b.w * b.h) >= 0.5 &&
        b.x0 + b.w / 2 < 0.6 * W
    )
    .filter(b => squareness(dark, W, H, b) > 1.22)
    .sort((a, b) => a.y0 - b.y0);
  const feats = boxes.map(b => headFeat(d, W, H, b));
  c.width = c.height = 0;
  const marks = boxes.map(b => {
    const gs = squareGlyphs(img, b, k),
      r = gs.length ? classifyGlyphs(gs) : null;
    const m = {
      y: Math.max(0, (b.y0 - b.h * 0.6) / H),
      n: r ? r.n : null,
      alt: r ? r.alt : null,
      g: gs.map(g2s),
      t: stripThumb(img, b, k),
    };
    if (!r) m.u = true;
    else if (r.gap < 0.05) m.lo = true;
    return m;
  });
  return { marks, kind: pageKind(feats), feats };
}
/* 見出しの番号の列を、全体として いちばん無理のない並びに直す。
   1文字ずつの読み違いは避けられないので、「問題も解答も 1, 2, 3… と続く」ことを使って決める（動的計画法）。
   consecutive … 問題・解答（ふつう連番）／false … 解答用紙（番号がとぶことがある） */
const SEQ_MAX = 320,
  SEQ_BACK = 3,
  SEQ_BACK_PAGE = 1.2; // 番号が戻る無理：同じページの中ではまず起きないが、ページの境目では写真の順番ちがいで起きる
const seqJump = con => (con ? 0.9 : 0.15);
function seqEmit(m, v) {
  if (m.c) return m.n === v ? 0 : 1000;
  if (m.n == null) return 0.6;
  return v === m.n ? 0 : v === m.alt ? 0.35 : m.lo ? 0.8 : 1;
}
function seqStep(prev, m, con, top, from) {
  // prev[v] … 直前の番号が v のときの最小の無理。from を渡すと、どこから来たかを記録
  const cur = new Float64Array(SEQ_MAX),
    J = seqJump(con);
  let mn = Infinity,
    mi = 0,
    all = Infinity,
    ai = 0;
  for (let v = 1; v < SEQ_MAX; v++)
    if (prev[v] < all) {
      all = prev[v];
      ai = v;
    }
  cur[0] = Infinity;
  for (let v = 1; v < SEQ_MAX; v++) {
    if (v > 2 && prev[v - 2] < mn) {
      mn = prev[v - 2];
      mi = v - 2;
    }
    let b = all + (top ? SEQ_BACK_PAGE : SEQ_BACK),
      f = ai; // 番号が戻る
    if (mn + J < b) {
      b = mn + J;
      f = mi;
    } // 番号がとぶ
    if (v > 1 && prev[v - 1] < b) {
      b = prev[v - 1];
      f = v - 1;
    } // 次の番号
    cur[v] = b + seqEmit(m, v);
    if (from) from[v] = f;
  }
  return cur;
}
const seqStart = m => {
  const c = new Float64Array(SEQ_MAX);
  c[0] = Infinity;
  for (let v = 1; v < SEQ_MAX; v++) c[v] = seqEmit(m, v);
  return c;
};
function seqCosts(pages, con) {
  // 先頭から j ページぶんの番号を1続きとみたときの、無理の大きさ（j = 0〜）
  const out = [0];
  let c = null;
  for (const ms of pages) {
    for (const [x, m] of ms.entries()) c = c ? seqStep(c, m, con, x === 0) : seqStart(m);
    out.push(c ? Math.min(...c.subarray(1)) : 0);
  }
  return out;
}
function fixSeq(list, consecutive, tops = []) {
  // tops[i] … そのページの最初の番号か。利用者が確かめた番号（c）は変えない
  if (!list.length) return;
  const back = [];
  let c = seqStart(list[0]);
  for (let i = 1; i < list.length; i++) {
    const f = (back[i] = new Int16Array(SEQ_MAX));
    c = seqStep(c, list[i], consecutive, tops[i], f);
  }
  let v = 1;
  for (let x = 2; x < SEQ_MAX; x++) if (c[x] < c[v]) v = x;
  const val = [];
  for (let i = list.length - 1; i >= 0; i--) {
    val[i] = v;
    if (i) v = back[i][v];
  }
  const hit = list.map((m, i) => m.c || m.n === val[i]);
  const chain = (i, s) => {
    for (let j = i; list[j + s]; j += s) {
      if (val[j + s] !== val[j] + s) return false;
      if (hit[j + s]) return true;
    }
    return false;
  }; // 連番のまま、読めた番号につながるか
  list.forEach((m, i) => {
    const L = chain(i, -1),
      R = chain(i, 1);
    if (!m.c) {
      const first = m.n;
      m.n = val[i];
      if (hit[i]) {
        delete m.u;
        if (L || R) delete m.lo;
      } else {
        delete m.lo;
        if (consecutive ? (L && R) || ((L || R) && first == null) : L && R) delete m.u;
        else m.u = true;
      }
    }
    delete m.alt;
  });
}
const byOrder = list =>
  (list || [])
    .map((p, i) => [p, i])
    .sort((a, b) => (a[0].q ?? -1) - (b[0].q ?? -1) || (a[0].o ?? 1e6 + a[1]) - (b[0].o ?? 1e6 + b[1]));
const rawRead = m => {
  if (m.c || !m.g || !m.g.length) return;
  const r = classifyGlyphs(m.g.map(s2g));
  m.n = r ? r.n : null;
  m.alt = r ? r.alt : null;
  delete m.u;
  delete m.lo;
  if (r && r.gap < 0.05) m.lo = true;
};
// 1セットぶんの番号を、いまの並びと種類で決め直す（reread … 数字の形から読み直してから）
function solveDoc(d, bm, qi, reread) {
  const run = (list, store, con) => {
    const ms = list
      .filter(v => !v[0].del && (v[0].q === qi || v[0].q == null))
      .flatMap(v => (store[v[1]] || []).sort((a, b) => a.y - b.y).map((m, x) => [m, x === 0]));
    if (reread) ms.forEach(v => rawRead(v[0]));
    fixSeq(
      ms.map(v => v[0]),
      con,
      ms.map(v => v[1])
    );
  };
  const P = byOrder(d.pages);
  run(
    P.filter(v => v[0].role !== 'sheet'),
    bm.p,
    true
  );
  run(
    P.filter(v => v[0].role === 'sheet'),
    bm.p,
    false
  );
  run(byOrder(d.ans), bm.a, true);
}
// まだ調べていないページから番号を探して bm に足す
async function detectDoc(d, bm, prog) {
  bm = bm || { p: {}, a: {} };
  bm.p = bm.p || {};
  bm.a = bm.a || {};
  const P = byOrder(d.pages); // 並び替えたあとの順番で見る
  const jobs = [
    ['prob', P.filter(v => v[0].role !== 'sheet'), bm.p],
    ['sheet', P.filter(v => v[0].role === 'sheet'), bm.p],
    ['ans', byOrder(d.ans), bm.a],
  ];
  const total = jobs.reduce((a, j) => a + j[1].filter(v => !j[2][v[1]]).length, 0);
  let done = 0,
    found = 0;
  for (const [pane, list, store] of jobs) {
    const fresh = [],
      tops = [];
    for (const [pg, i] of list) {
      if (pg.del) {
        store[i] = [];
        continue;
      }
      if (store[i]) continue;
      prog && prog(`問題番号を探しています… ${++done}/${total}ページ`);
      try {
        const bl = await pageBlob(d.id, pane === 'ans' ? 'a' : 'p', i);
        store[i] = bl ? await detectPage(bl) : [];
      } catch (e) {
        store[i] = [];
      }
      store[i].forEach((m, x) => {
        fresh.push(m);
        tops.push(x === 0);
      });
    }
    fixSeq(fresh, pane !== 'sheet', tops);
    found += fresh.length;
  }
  return { bm, found };
}

/* ---------- 数字の見本 ---------- */
// 実際の教科書の見出し番号から取った数字の形（20×20の濃淡を文字列にしたもの）。端末のフォントとちがっても読めるようにするための見本
const SEED_GLYPHS = {
  1: [
    'AAAAAAAAAAAAEx0dHQAAAAAAAAAAAAAAAAAAABwdHR0dAAAAAAAAAAAAAAAAAAAdHR0dHR0AAAAAAAAAAAAAAAAAAB0dHR0dHQAAAAAAAAAAAAAAAAAAHR0dHR0dAAAAAAAAAAAAAAAAAAAAAB0dHR0AAAAAAAAAAAAAAAAAAAAAHR0dHQAAAAAAAAAAAAAAAAAAAAAdHR0dAAAAAAAAAAAAAAAAAAAAAB0dHRQAAAAAAAAAAAAAAAAAAAAAHR0dFAAAAAAAAAAAAAAAAAAAAAAdHR0UAAAAAAAAAAAAAAAAAAAAAB0dHRQAAAAAAAAAAAAAAAAAAAAAHR0dAAAAAAAAAAAAAAAAAAAAAAAdHR0AAAAAAAAAAAAAAAAAAAAAAB0dHQAAAAAAAAAAAAAAAAAAAAAAHR0dAAAAAAAAAAAAAAAAAAAAAAAdHR0AAAAAAAAAAAAAAAAAAAAAAB0dHQAAAAAAAAAAAAAAAAAAAAAbHR0dAAAAAAAAAAAAAAAAAAAAAAAdHR0AAAAAAAAAAA==',
    'AAAAAAAAAAACHBwcFQAAAAAAAAAAAAAAAAAAFRwcHBwcAAAAAAAAAAAAAAAAABkcHBwcHBwAAAAAAAAAAAAAAAAAHBwcHBwcHAAAAAAAAAAAAAAAAAAcHBwcHBwcAAAAAAAAAAAAAAAAAAAAABwcHBcAAAAAAAAAAAAAAAAAAAAAHBwcDAAAAAAAAAAAAAAAAAAAAAMcHBwMAAAAAAAAAAAAAAAAAAAAAxwcHAwAAAAAAAAAAAAAAAAAAAADHBwcAAAAAAAAAAAAAAAAAAAAABwcHBwAAAAAAAAAAAAAAAAAAAAAHBwcHAAAAAAAAAAAAAAAAAAAAAAcHBwcAAAAAAAAAAAAAAAAAAAAABwcHBwAAAAAAAAAAAAAAAAAAAAAHBwcHAAAAAAAAAAAAAAAAAAAAAAcHBwcAAAAAAAAAAAAAAAAAAAAABwcHBwAAAAAAAAAAAAAAAAAAAAAHBwcHAAAAAAAAAAAAAAAAAAAAAAcHBwXAAAAAAAAAAAAAAAAAAAAABwcHAAAAAAAAAAAAA==',
    'AAAAAAAAAAAAFBsbAAAAAAAAAAAAAAAAAAAACBsbGxsNAAAAAAAAAAAAAAAAAAAbGxsbGxsAAAAAAAAAAAAAAAAAGxsbGxsbGwAAAAAAAAAAAAAAAAAbGxsbGxsbAAAAAAAAAAAAAAAAABsbGxsbGxsAAAAAAAAAAAAAAAAAAAAAGxsbGwAAAAAAAAAAAAAAAAAAAAAbGxsbAAAAAAAAAAAAAAAAAAAAABsbGxsAAAAAAAAAAAAAAAAAAAAAGxsbGwAAAAAAAAAAAAAAAAAAAAAbGxsbAAAAAAAAAAAAAAAAAAAAABsbGxsAAAAAAAAAAAAAAAAAAAAAGxsbGwAAAAAAAAAAAAAAAAAAAAAbGxsbAAAAAAAAAAAAAAAAAAAAABsbGxsAAAAAAAAAAAAAAAAAAAAAGxsbGwAAAAAAAAAAAAAAAAAAAAAbGxsbAAAAAAAAAAAAAAAAAAAAABsbGxsAAAAAAAAAAAAAAAAAAAAAGxsbGwAAAAAAAAAAAAAAAAAAAAAVGxsIAAAAAAAAAA==',
    'AAAAAAAAAAAADh4eHgAAAAAAAAAAAAAAAAAAAB4eHh4eAAAAAAAAAAAAAAAAAAAZHh4eHh4AAAAAAAAAAAAAAAAAAB4eHh4eHgAAAAAAAAAAAAAAAAAAHh4eHh4eAAAAAAAAAAAAAAAAAAAAAAAeHh4AAAAAAAAAAAAAAAAAAAAAAB4eHgAAAAAAAAAAAAAAAAAAAAAAHh4eAAAAAAAAAAAAAAAAAAAAAAAeHh4AAAAAAAAAAAAAAAAAAAAAAB4eHgAAAAAAAAAAAAAAAAAAAAAAHh4eAAAAAAAAAAAAAAAAAAAAAAAeHh4AAAAAAAAAAAAAAAAAAAAAFx4eHgAAAAAAAAAAAAAAAAAAAAASHh4eAAAAAAAAAAAAAAAAAAAAAAAeHh4AAAAAAAAAAAAAAAAAAAAAAB4eHgAAAAAAAAAAAAAAAAAAAAAAHh4eAAAAAAAAAAAAAAAAAAAAABceHh4AAAAAAAAAAAAAAAAAAAAAAB4eHgAAAAAAAAAAAAAAAAAAAAAAHh4PAAAAAAAAAA==',
  ],
  2: [
    'AAAAAAAAAAwVFRUVDQAAAAAAAAAAAAAAAA4VFRUVFRUVFQUAAAAAAAAAAAAVFRUVFRUVFRUVFQAAAAAAAAAAABUVFRUVFRUVFRUVEQAAAAAAAAAGFRUVFQAAABEVFRUVAAAAAAAAAAkVFRUAAAAAABUVFRUAAAAAAAAAAAQEAAAAAAAAFRUVFQAAAAAAAAAAAAAAAAAAABQVFRUVAAAAAAAAAAAAAAAAAAAQFRUVFQoAAAAAAAAAAAAAAAAAABUVFRUVAAAAAAAAAAAAAAAAAAAVFRUVFQAAAAAAAAAAAAAAAAAAFRUVFRUGAAAAAAAAAAAAAAAAABUVFRUVBAAAAAAAAAAAAAAAAAAVFRUVFQQAAAAAAAAAAAAAAAAAFRUVFRURAAAAAAAAAAAAAAAAABUVFRUVFQUAAAAAAAAAAAAAAAAJFRUVFRUVFRUVFRUDAAAAAAAAABUVFRUVFRUVFRUVFRUAAAAAAAAAFRUVFRUVFRUVFRUVFQAAAAAAAAAFFRUVFRUVFRUVFRUGAAAAAA==',
    'AAAAAAAAAAAOFxcXFwAAAAAAAAAAAAAAAAAUFxcXFxcXFxEAAAAAAAAAAAAAFxcXFxcXFxcXFwIAAAAAAAAAAAAXFxcXDg4XFxcXFwAAAAAAAAAADhcXFwAAAAAXFxcXAAAAAAAAAAAOFxcCAAAAABcXFxcAAAAAAAAAAAAUAAAAAAAAFxcXFwAAAAAAAAAAAAAAAAAAAAAXFxcOAAAAAAAAAAAAAAAAAAAAFxcXFwAAAAAAAAAAAAAAAAAAABcXFxcAAAAAAAAAAAAAAAAAAAAUFxcXFAAAAAAAAAAAAAAAAAAABRcXFxcAAAAAAAAAAAAAAAAAAA4XFxcXAAAAAAAAAAAAAAAAAAACFxcXFwAAAAAAAAAAAAAAAAAAABcXFxcRAAAAAAAAAAAAAAAAAAAXFxcXFwAABQgAAAAAAAAAAAAAExcXFxcXFxcXFxcTAAAAAAAAAAAXFxcXFxcXFxcXFxcAAAAAAAAAABcXFxcXFxcXFxcXDAAAAAAAAAAAExcXDg4OAAAAAAAAAAAAAA==',
    'AAAAAAAAAAAYGBgYAAAAAAAAAAAAAAAAAAAYGBgYGBgYGAAAAAAAAAAAAAAAGBgYGBgYGBgYAAAAAAAAAAAAAAAYGBgLAAAYGBgYAAAAAAAAAAAAEhgYDwAAAAAYGBgAAAAAAAAAAAASGBgAAAAAABgYGAAAAAAAAAAAAAAAAAAAAAAFGBgYAAAAAAAAAAAAAAAAAAAAABgYGAAAAAAAAAAAAAAAAAAAAAAAGBgYAAAAAAAAAAAAAAAAAAAAABgYGAcAAAAAAAAAAAAAAAAAAAAYGBgYAAAAAAAAAAAAAAAAAAAAFxgYGAAAAAAAAAAAAAAAAAAAAAAYGBgAAAAAAAAAAAAAAAAAAAAAGBgYCwAAAAAAAAAAAAAAAAAAABgYGBYAAAAAAAAAAAAAAAAAAAAGGBgYAAAAAAAAAAAAAAAAAAAABxgYGBgRGBgYGBQAAAAAAAAAAAAYGBgYGBgYGBgYGAAAAAAAAAAAABgYGBgYGBgYGBgUAAAAAAAAAAAAGBgYGBQUAAAAAAAAAAAAAA==',
    'AAAAAAAAAAAADxkZGQYAAAAAAAAAAAAAAAAADhkZGRkZGRcAAAAAAAAAAAAAAAsZGRkZGRkZGQMAAAAAAAAAAAAAGRkZDAAMGRkZGQAAAAAAAAAAABMZGRkAAAAIGRkZAAAAAAAAAAAAFBkZAAAAAAgZGRkAAAAAAAAAAAAAAAAAAAAAGRkZEQAAAAAAAAAAAAAAAAAAAAAZGRkAAAAAAAAAAAAAAAAAAAAAGRkZGQAAAAAAAAAAAAAAAAAAAAUZGRkAAAAAAAAAAAAAAAAAAAAFGRkZAwAAAAAAAAAAAAAAAAAAABkZGREAAAAAAAAAAAAAAAAAAAAZGRkZAAAAAAAAAAAAAAAAAAAAFBkZGQAAAAAAAAAAAAAAAAAAAAYZGRkAAAAAAAAAAAAAAAAAAAAAGRkZAAAAAAAAAAAAAAAAAAAAABkZGRkUCxkZGQsAAAAAAAAAAAAWGRkZGRkZGRkZGQAAAAAAAAAAABkZGRkZGRkZGRkAAAAAAAAAAAAAFhkZGREREQAAAAAAAAAAAA==',
  ],
  3: [
    'AAAAAAAAAAAXFxcXEAAAAAAAAAAAAAAAAAAXFxcXFxcXFwAAAAAAAAAAAAAAFxcXFxcXFxcXFwAAAAAAAAAAAA4XFxcAAAAWFxcXEAAAAAAAAAAAFxcXCQAAAAAXFxcXAAAAAAAAAAAPFwEAAAAAABcXFxcAAAAAAAAAAAAAAAAAAAAAFxcXEAAAAAAAAAAAAAAAAAAAABQXFxcAAAAAAAAAAAAAAAAABxcXFxcXAAAAAAAAAAAAAAAAAAAXFxcXFxcAAAAAAAAAAAAAAAAAABcXFxcXFwQAAAAAAAAAAAAAAAAAAAAAFxcXFwAAAAAAAAAAAAAAAAAAAAAAFxcXFwAAAAAAAAAAAAAAAAAAAAAHFxcXAAAAAAAAAAAAAAAAAAAAAAcXFxcAAAAAAAAAABcXFwAAAAAAFxcXFwAAAAAAAAAAFxcXFwAAABQXFxcQAAAAAAAAAAAJFxcXFxcXFxcXFwAAAAAAAAAAAAAWFxcXFxcXFxcAAAAAAAAAAAAAAAAAFRcXFxcAAAAAAAAAAA==',
    'AAAAAAAAAAoXFxcXFwAAAAAAAAAAAAAAAAAXFxcXFxcXFwoAAAAAAAAAAAAAFxcXFxcXFxcXFwAAAAAAAAAAAAwXFxcDAAADFxcXDQAAAAAAAAAAFxcXBgAAAAAVFxcXAAAAAAAAAAAIEAUAAAAAAAoXFxQAAAAAAAAAAAAAAAAAAAAAFxcXBwAAAAAAAAAAAAAAAAAAABcXFxcAAAAAAAAAAAAAAAAAEhcXFxcXAAAAAAAAAAAAAAAAAAAXFxcXFxcAAAAAAAAAAAAAAAAAABcXFxcXFxcAAAAAAAAAAAAAAAAAAAAAFBcXFw0AAAAAAAAAAAAAAAAAAAAAEBcXFwAAAAAAAAAAAAAAAAAAAAAEFxcXAAAAAAAAAAAAAAAAAAAAAAMXFxcAAAAAAAAAABcXFwUAAAAAFxcXFwAAAAAAAAAAFxcXFwMAABYXFxcNAAAAAAAAAAAKFxcXFxcXFxcXFwAAAAAAAAAAAAAVFxcXFxcXFxYAAAAAAAAAAAAAAAAAFRcXFxYAAAAAAAAAAA==',
    'AAAAAAAAAAAYGBgYGAAAAAAAAAAAAAAAAAAWGBgYGBgYGBUAAAAAAAAAAAAAAxgYGBgYGBgYGAAAAAAAAAAAAAAYGBgPAAAAGBgYEwAAAAAAAAAADxgYDgAAAAAYGBgYAAAAAAAAAAAAAwMAAAAAAAcYGBgAAAAAAAAAAAAAAAAAAAAAGBgYEAAAAAAAAAAAAAAAAAAAAAAYGBgAAAAAAAAAAAAAAAAADxgYGBgYCQAAAAAAAAAAAAAAAAAYGBgYGBgAAAAAAAAAAAAAAAAAABgYGBgYGBgAAAAAAAAAAAAAAAAAAAAAGBgYGAYAAAAAAAAAAAAAAAAAAAAAGBgYGAAAAAAAAAAAAAAAAAAAAAAHGBgYAAAAAAAAAAAAAAAAAAAAAAAYGBgAAAAAAAAAABgYGAAAAAAADRgYFQAAAAAAAAAAGBgYGAAAAA8YGBgAAAAAAAAAAAACGBgYGBgYGBgYGAAAAAAAAAAAAAATGBgYGBgYGBgAAAAAAAAAAAAAAAAAGBgYGBgPAAAAAAAAAA==',
  ],
  4: [
    'AAAAAAAAAAAAAAoVFQAAAAAAAAAAAAAAAAAAAAAAFRUVFQAAAAAAAAAAAAAAAAAAABUVFRUIAAAAAAAAAAAAAAAAAAAHFRUVFQAAAAAAAAAAAAAAAAAAABUVFRURAAAAAAAAAAAAAAAAAAAMFRUVFQAAAAAAAAAAAAAAAAAAABUVFRUBAAAAAAAAAAAAAAAAAAASFRUVFQAAAAAAAAAAAAAAAAAAABUVFRUAABEVEQAAAAAAAAAAAAAVFRUVEAAAFRUVAwAAAAAAAAAAABUVFRUAAAAVFRUNAAAAAAAAAAAVFRUVFAAAEBUVFQ0AAAAAAAAABxUVFRUAAAATFRUVFQAAAAAAAAAVFRUVFQAAARUVFRUVAAAAAAAADRUVFRUVFRUVFRUVFRUVAAAAAAAVFRUVFRUVFRUVFRUVFRUAAAAAABUVFRUVFRUVFRUVFRUSAAAAAAAAFRUVFRUVFQMVFRUVFQAAAAAAAAAADwAAAAAAAAAVFRUVAAAAAAAAAAAAAAAAAAAAABEVFQUAAAAAAA==',
  ],
  5: [
    'AAAAAAAKERUVFRUVFRURAAAAAAAAAAAAERUVFRUVFRUVFRUAAAAAAAAAAAAVFRUVFRUVFRUVFQAAAAAAAAAAABUVFRUVFRUVFRUEAAAAAAAAAAAAFRUVFQAAAAAAAAAAAAAAAAAAAAAVFRUVAAAAAAAAAAAAAAAAAAAAABUVFRUFFBUVEQAAAAAAAAAAAAAAFRUVFRUVFRUVFQMAAAAAAAAAAAAVFRUVFRUVFRUVFQAAAAAAAAAAABUVFRUVFRUVFRUVDAAAAAAAAAAAChUVFQEAAAwVFRUVAAAAAAAAAAAACAIAAAAAABUVFRUAAAAAAAAAAAAAAAAAAAAAFRUVFQAAAAAAAAAAAAAAAAAAAAAVFRUVAAAAAAAAAAAAAAAAAAAAABUVFRUAAAAAAAAAABUVFQUAAAADFRUVDAAAAAAAAAAAFRUVFRUDAxUVFRUAAAAAAAAAAAAKFRUVFRUVFRUVEwAAAAAAAAAAAAAVFRUVFRUVFRUAAAAAAAAAAAAAAAAIFRUVFRQJAAAAAAAAAA==',
    'AAAAAAAAAAAAAA0XFxcTAAAAAAAAAAAAAA4XFxcXFxcXFxcAAAAAAAAAAAAAFxcXFxcXFxcXFwAAAAAAAAAAAAAXFxcXFxcXFxcAAAAAAAAAAAAAABcXFwcAAAAAAAAAAAAAAAAAAAAAFxcXBwAAAAAAAAAAAAAAAAAAAAAXFxcOABcQAgAAAAAAAAAAAAAAABcXFxcXFxcXFwAAAAAAAAAAAAAAFxcXFxcXFxcXDAAAAAAAAAAAAAAXFxcXFxcXFxcXAAAAAAAAAAAAABcXFwAAABcXFxcAAAAAAAAAAAAAEBIAAAAAABcXFwAAAAAAAAAAAAAAAAAAAAAAFxcXAAAAAAAAAAAAAAAAAAAAAAAXFxcAAAAAAAAAAAAAAAAAAAAAFxcXFwAAAAAAAAAAAAsXFwoAAAAXFxcPAAAAAAAAAAAAFxcXFwAAFxcXFwAAAAAAAAAAAAAOFxcXFxcXFxcWAAAAAAAAAAAAAAAXFxcXFxcXFwAAAAAAAAAAAAAAAAAOEhcXDgcAAAAAAAAAAA==',
  ],
  6: [
    'AAAAAAAAAAAAChYWFgAAAAAAAAAAAAAAAAAAAAEWFhYWAAAAAAAAAAAAAAAAAAAAFhYWFg4AAAAAAAAAAAAAAAAAAAAWFhYWAAAAAAAAAAAAAAAAAAAAFhYWFgQAAAAAAAAAAAAAAAAAAAIWFhYWAAAAAAAAAAAAAAAAAAAAFhYWFgMAAAAAAAAAAAAAAAAAAAAWFhYWCwAAAAAAAAAAAAAAAAAADhYWFhYWFhYWAAAAAAAAAAAAAAQWFhYWFhYWFhYWAAAAAAAAAAAAFhYWFhYWFhYWFhYLAAAAAAAAAAUWFhYWAAAAFBYWFhYAAAAAAAAAFhYWFgkAAAAAFhYWFgAAAAAAAAAWFhYWAAAAAAAWFhYWAAAAAAAAABYWFhYAAAAAABYWFhYAAAAAAAAAFhYWFgAAAAAUFhYWCwAAAAAAAAAWFhYWFhULFhYWFhYAAAAAAAAAAAUWFhYWFhYWFhYWBQAAAAAAAAAAABYWFhYWFhYWFgMAAAAAAAAAAAAAAAsWFhYWFg0AAAAAAAAAAA==',
    'AAAAAAAAAAAAABoaAAAAAAAAAAAAAAAAAAAAAAACGhoAAAAAAAAAAAAAAAAAAAAAABoaGgAAAAAAAAAAAAAAAAAAAAAAGhoIAAAAAAAAAAAAAAAAAAAAABoaGgAAAAAAAAAAAAAAAAAAAAAAGhoaAAAAAAAAAAAAAAAAAAAAAAAaGgAAAAAAAAAAAAAAAAAAAAAAGhoaAxIaAAAAAAAAAAAAAAAAAAAaGhoaGhoaAAAAAAAAAAAAAAAAABoaGhoaGhoaAAAAAAAAAAAAAAAaGhoaGhoaGhoAAAAAAAAAAAAAABoaGgAAABoaGgAAAAAAAAAAAAAXGhoAAAAAGhoaAAAAAAAAAAAAABoaGgAAAAAaGhoAAAAAAAAAAAAAGhoaAAAAABoaAAAAAAAAAAAAAAAaGhoAAAAaGhoAAAAAAAAAAAAAABoaGgAAGhoaEwAAAAAAAAAAAAAAGhoaGhoaGhoAAAAAAAAAAAAAAAAXGhoaGhoIAAAAAAAAAAAAAAAAAAASGhoAAAAAAAAAAAAAAA==',
  ],
  7: [
    'AAAAAAAAAAAAARsbGxsbAAAAAAAAAAAAAAAbGxsbGxsbGxsAAAAAAAAAAAAAGxsbGxsbGxsbGwAAAAAAAAAAAAAbGxsbGxsbGxsZAAAAAAAAAAAAABsbGwAAABYbGwAAAAAAAAAAAAAAGxsbAAAAGxsbAAAAAAAAAAAAAAAbGxIAAAAbGxsAAAAAAAAAAAAAAAAFAAAAGRsbDQAAAAAAAAAAAAAAAAAAAAAbGxsAAAAAAAAAAAAAAAAAAAAAABsbGwAAAAAAAAAAAAAAAAAAAAACGxsNAAAAAAAAAAAAAAAAAAAAABsbGwAAAAAAAAAAAAAAAAAAAAAAGxsbAAAAAAAAAAAAAAAAAAAAAAcbGxYAAAAAAAAAAAAAAAAAAAAAGxsbAQAAAAAAAAAAAAAAAAAAAAAbGxsAAAAAAAAAAAAAAAAAAAAAABsbGwAAAAAAAAAAAAAAAAAAAAAZGxsDAAAAAAAAAAAAAAAAAAAAABsbGwAAAAAAAAAAAAAAAAAAAAAAGxsYAAAAAAAAAAAAAA==',
  ],
  8: [
    'AAAAAAAAAAARFRUVDAAAAAAAAAAAAAAAAAAPFRUVFRUVFQAAAAAAAAAAAAAAFRUVFRUVFRUVFQAAAAAAAAAAAA0VFRUVAAAVFRUVDQAAAAAAAAAAFRUVFAAAAAAVFRUVAAAAAAAAAAAVFRUAAAAAAA0VFRIAAAAAAAAAABUVFQ0AAAAAFRUVDQAAAAAAAAAAEBUVFQAAAA0VFRUAAAAAAAAAAAAAFRUVFRUVFRUVBAAAAAAAAAAAAAAAFRUVFRUVFRUAAAAAAAAAAAAAAAEVFRUVFRUVFRUAAAAAAAAAAAAAFRUVFQAAERUVFQ4AAAAAAAAAABUVFRUAAAAADRUVFQAAAAAAAAAAFRUVAAAAAAAAFRUVAAAAAAAAAAAVFRUAAAAAAAAVFRUAAAAAAAAAABUVFQ0AAAAADRUVFQAAAAAAAAAAFRUVFQcAABQVFRUNAAAAAAAAAAAAFRUVFRUVFRUVFQAAAAAAAAAAAAAOFRUVFRUVFRUAAAAAAAAAAAAAAAAAEBUVFRUFAAAAAAAAAA==',
  ],
  9: [
    'AAAAAAAAAAsWFhYWCwAAAAAAAAAAAAAAAAEWFhYWFhYWFgMAAAAAAAAAAAADFhYWFhYWFhYWFgAAAAAAAAAAABYWFhYWEA4WFhYWCQAAAAAAAAAWFhYWFgAAAAIWFhYWAAAAAAAAABYWFhYAAAAAABYWFhYAAAAAAAAAFhYWFgAAAAAAFhYWFgAAAAAAAAAWFhYWAAAAAA0WFhYQAAAAAAAAABYWFhYWAAALFhYWFgAAAAAAAAAADxYWFhYWFhYWFhYWAAAAAAAAAAAAFhYWFhYWFhYWFgAAAAAAAAAAAAAAFhYWFhYWFhYWAAAAAAAAAAAAAAAAAAAHFhYWFgAAAAAAAAAAAAAAAAAAAA4WFhYWAAAAAAAAAAAAAAAAAAAAFhYWFgAAAAAAAAAAAAAAAAAAABAWFhYJAAAAAAAAAAAAAAAAAAAAFhYWFgAAAAAAAAAAAAAAAAAAABUWFhYHAAAAAAAAAAAAAAAAAAAAFhYWFgAAAAAAAAAAAAAAAAAAAAAWFhYAAAAAAAAAAAAAAA==',
  ],
};
