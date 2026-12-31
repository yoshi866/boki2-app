/* =========================================================
   手書き（Apple Pencil / 指 / マウス）
   - 筆圧に合わせて線の太さが変わる
   - Apple Pencil を一度使うと、手のひらの誤タッチ防止のため指では書かない（設定で変更可）
   - 消しゴムは「触れた線をまるごと消す」方式。元に戻す／やり直しつき
   ========================================================= */
const INKS = {};
const INK_VARS = { ink: '--text', red: '--ng', blue: '--debit' };
const PAPER_INK = { ink: '#1f2933', red: '#dc2626', blue: '#1d4ed8' }; // 取り込んだ紙（白地）用
const fingerOK = () => S.set.finger || !S.set.penSeen;
const INTERACTIVE = 'button,input,select,textarea,a,label,.bmlayer';
function inkColors() {
  const cs = getComputedStyle(document.documentElement);
  return Object.fromEntries(Object.entries(INK_VARS).map(([k, v]) => [k, cs.getPropertyValue(v).trim() || '#000']));
}
function distSeg(p, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
/* opt:
   name   … ツールバーと結びつける名前
   scroll … 長い用紙。指はスクロール用（「指でも書く」がオンのときだけ指で書く）
   norm   … 幅1000の座標で記録（画面を回して幅が変わっても書き込みがずれない）
   paper  … 白い紙の上に書く（ダークモードでも黒インク）
   onPush/onChange/onDown … 変更通知 */
class Ink {
  constructor(wrap, opt = {}) {
    this.wrap = wrap;
    this.opt = opt;
    this.name = opt.name;
    this.base = opt.width || 2.2;
    this.noScroll = !!opt.noScroll;
    this.cv = document.createElement('canvas');
    wrap.appendChild(this.cv);
    this.ctx = this.cv.getContext('2d');
    this.strokes = [];
    this.undoS = [];
    this.redoS = [];
    this.tool = opt.tool || 'ink';
    this.cur = null;
    this.w = 0;
    this.h = 0;
    this.s = 1;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(wrap);
    wrap.addEventListener('pointerdown', e => this.down(e));
    wrap.addEventListener('pointermove', e => this.move(e));
    wrap.addEventListener('pointerup', e => this.up(e));
    wrap.addEventListener('pointercancel', e => this.up(e));
    // iPad：Apple Pencil のときはスクロールさせずに書く。指はスクロールに使える
    const tch = e => {
      if (e.target.closest?.(INTERACTIVE)) return;
      if (this.noScroll || [...e.touches].some(t => t.touchType === 'stylus') || this.fingerOK()) e.preventDefault();
    };
    wrap.addEventListener('touchstart', tch, { passive: false });
    wrap.addEventListener('touchmove', tch, { passive: false });
    this.syncTouch();
  }
  fingerOK() {
    return this.opt.scroll ? !!S.set.finger : fingerOK();
  }
  syncTouch() {
    this.wrap.style.touchAction = this.noScroll || this.fingerOK() ? 'none' : 'pan-x pan-y';
  }
  destroy() {
    this.ro.disconnect();
    this.sleep();
  }
  sleep() {
    this.asleep = true;
    this.cv.width = this.cv.height = 0;
  } // 画面外のページはメモリを解放
  wake() {
    if (!this.asleep) return;
    this.asleep = false;
    this.resize();
  }
  resize() {
    if (this.asleep) return;
    const r = this.wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // iPad の canvas サイズ上限に収まるように解像度を調整
    const dpr = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(14e6 / (r.width * r.height)));
    this.s = this.opt.norm ? r.width / 1000 : 1;
    this.w = r.width / this.s;
    this.h = r.height / this.s;
    this.cv.width = Math.round(r.width * dpr);
    this.cv.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr * this.s, 0, 0, dpr * this.s, 0, 0);
    this.redraw();
  }
  pt(e) {
    const r = this.wrap.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / this.s,
      y: (e.clientY - r.top) / this.s,
      p: e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5,
    };
  }
  down(e) {
    if (e.target.closest?.(INTERACTIVE)) return; // ボタン・入力欄はそのまま操作できる
    if (e.pointerType === 'pen' && !S.set.penSeen) {
      S.set.penSeen = true;
      save();
      Object.values(INKS).forEach(k => k.syncTouch());
    }
    if (e.pointerType === 'touch' && !this.fingerOK()) return; // 手のひら・指は無視
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.cur || this.asleep) return; // すでに書いている途中（マルチタッチ）
    e.preventDefault();
    try {
      this.wrap.setPointerCapture(e.pointerId);
    } catch (_) {}
    this.pid = e.pointerId;
    this.opt.onDown?.();
    const p = this.pt(e);
    if (this.tool.startsWith('st:') && !(e.buttons & 32)) {
      // ○△×スタンプ：タップした場所に押す
      const st = { st: this.tool.slice(3), x: p.x, y: p.y };
      this.push(this.strokes.slice());
      this.strokes.push(st);
      this.stamp(this.ctx, st);
      this.changed();
      buzz(8);
      return;
    }
    if (this.tool === 'eraser' || e.buttons & 32) {
      this.cur = { erase: true, before: this.strokes.slice() };
      this.eraseAt(p);
    } else {
      this.cur = { c: this.tool, w: this.base, pts: [p] };
      this.colors = this.palette();
      this.strokes.push(this.cur);
      this.dot(this.cur);
    }
  }
  move(e) {
    if (!this.cur || e.pointerId !== this.pid) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of evs.length ? evs : [e]) {
      const p = this.pt(ev);
      if (this.cur.erase) {
        this.eraseAt(p);
        continue;
      }
      const pts = this.cur.pts,
        last = pts[pts.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) < 0.8 / this.s) continue;
      pts.push(p);
      if (pts.length === 2)
        this.redraw(); // 最初の点の「丸」を線に置きかえる
      else this.seg(this.ctx, this.cur, pts.length - 1);
    }
  }
  up(e) {
    if (!this.cur || e.pointerId !== this.pid) return;
    const c = this.cur;
    this.cur = null;
    if (c.erase) {
      if (c.before.length !== this.strokes.length) this.push(c.before);
    } else {
      if (c.pts.length > 1) this.tail(this.ctx, c);
      this.push(this.strokes.slice(0, -1));
    }
    this.changed();
  }
  push(before) {
    this.undoS.push(before);
    if (this.undoS.length > 200) this.undoS.shift();
    this.redoS = [];
    this.opt.onPush?.();
  }
  palette() {
    return this.opt.paper ? PAPER_INK : inkColors();
  }
  width(s, p) {
    return s.w * (0.45 + p * 1.1);
  }
  style(ctx, s) {
    ctx.strokeStyle = ctx.fillStyle = this.colors[s.c] || this.colors.ink;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }
  dot(s) {
    const p = s.pts[0];
    this.style(this.ctx, s);
    this.ctx.beginPath();
    this.ctx.arc(p.x, p.y, this.width(s, p.p) / 2, 0, Math.PI * 2);
    this.ctx.fill();
  }
  // 点 i-1 を制御点にした2次曲線で、なめらかにつなぐ
  seg(ctx, s, i) {
    const P = s.pts,
      a = P[i - 1],
      b = P[i];
    const st = i === 1 ? P[0] : { x: (P[i - 2].x + a.x) / 2, y: (P[i - 2].y + a.y) / 2 };
    this.style(ctx, s);
    ctx.lineWidth = this.width(s, a.p);
    ctx.beginPath();
    ctx.moveTo(st.x, st.y);
    ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.stroke();
  }
  tail(ctx, s) {
    const P = s.pts,
      n = P.length,
      a = P[n - 2],
      b = P[n - 1];
    this.style(ctx, s);
    ctx.lineWidth = this.width(s, b.p);
    ctx.beginPath();
    ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  redraw() {
    if (this.asleep || !this.w) return;
    const ctx = this.ctx;
    this.colors = this.palette();
    ctx.clearRect(0, 0, this.w, this.h);
    for (const s of this.strokes) {
      if (s.st) {
        this.stamp(ctx, s);
        continue;
      }
      if (s.pts.length === 1) {
        const p = s.pts[0];
        this.style(ctx, s);
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.width(s, p.p) / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      for (let i = 1; i < s.pts.length; i++) this.seg(ctx, s, i);
      if (s !== this.cur) this.tail(ctx, s);
    }
  }
  eraseAt(p) {
    const R = 12 / this.s,
      before = this.strokes.length;
    this.strokes = this.strokes.filter(s => {
      if (s.st) return Math.hypot(p.x - s.x, p.y - s.y) > R + 16;
      const P = s.pts;
      if (P.length === 1) return Math.hypot(p.x - P[0].x, p.y - P[0].y) > R;
      for (let i = 1; i < P.length; i++) if (distSeg(p, P[i - 1], P[i]) <= R + s.w) return false;
      return true;
    });
    if (this.strokes.length !== before) this.redraw();
  }
  stamp(ctx, s) {
    const r = 18,
      c = { o: '#16a34a', s: '#d97706', x: '#dc2626' }[s.st] || '#dc2626';
    ctx.strokeStyle = c;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (s.st === 'o') ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    else if (s.st === 's') {
      ctx.moveTo(s.x, s.y - r);
      ctx.lineTo(s.x + r * 1.05, s.y + r * 0.8);
      ctx.lineTo(s.x - r * 1.05, s.y + r * 0.8);
      ctx.closePath();
    } else {
      const d = r * 0.8;
      ctx.moveTo(s.x - d, s.y - d);
      ctx.lineTo(s.x + d, s.y + d);
      ctx.moveTo(s.x + d, s.y - d);
      ctx.lineTo(s.x - d, s.y + d);
    }
    ctx.stroke();
  }
  // 書き込みだけ消す（○△×スタンプは残す）
  clearInk() {
    const keep = this.strokes.filter(s => s.st);
    if (keep.length === this.strokes.length) return false;
    this.push(this.strokes.slice());
    this.strokes = keep;
    this.redraw();
    this.changed();
    return true;
  }
  clear() {
    if (!this.strokes.length) return;
    this.push(this.strokes.slice());
    this.strokes = [];
    this.redraw();
    this.changed();
  }
  undo() {
    if (!this.undoS.length) return;
    this.redoS.push(this.strokes);
    this.strokes = this.undoS.pop();
    this.redraw();
    this.changed();
  }
  redo() {
    if (!this.redoS.length) return;
    this.undoS.push(this.strokes);
    this.strokes = this.redoS.pop();
    this.redraw();
    this.changed();
  }
  setTool(t) {
    this.tool = t;
    this.changed();
  }
  changed() {
    this.opt.onChange?.();
    syncBar(this.name);
  }
}
// 複数ページをまとめて1つのツールバーで操作する（取り込んだ問題用）
class InkGroup {
  constructor(name) {
    this.name = name;
    this.pages = [];
    this.tool = 'ink';
    this.order = [];
    this.redoOrder = [];
    this.cur = 0;
  }
  get undoS() {
    return this.order;
  }
  get redoS() {
    return this.redoOrder;
  }
  get strokes() {
    return this.pages[this.cur]?.strokes || [];
  }
  add(i, ink) {
    this.pages[i] = ink;
  }
  pushed(i) {
    this.order.push(i);
    this.redoOrder = [];
    this.cur = i;
  }
  setTool(t) {
    this.tool = t;
    this.pages.forEach(p => p && (p.tool = t));
    syncBar(this.name);
  }
  undo() {
    const i = this.order.pop();
    if (i === undefined) return;
    this.redoOrder.push(i);
    this.pages[i]?.undo();
    syncBar(this.name);
  }
  redo() {
    const i = this.redoOrder.pop();
    if (i === undefined) return;
    this.order.push(i);
    this.pages[i]?.redo();
    syncBar(this.name);
  }
  clear() {
    this.pages[this.cur]?.clear();
  }
  redraw() {
    this.pages.forEach(p => p?.redraw());
  }
  syncTouch() {
    this.pages.forEach(p => p?.syncTouch());
  }
  destroy() {
    this.pages.forEach(p => p?.destroy());
  }
}
const IC = {
  eraser:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L11 21z"/><path d="M22 21H7M5 11l9 9"/></svg>',
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>',
  trash:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
};
function inkBarHTML(name, stamps) {
  const pen = (op, v, l) =>
    `<button class="tool" data-act="ink" data-op="${op}" aria-label="${l}"><i class="pdot" style="background:var(${v})"></i></button>`;
  return `<div class="inkbar" data-ink="${name}">
    ${pen('ink', '--text', '黒ペン')}${pen('red', '--ng', '赤ペン')}${pen('blue', '--debit', '青ペン')}
    <button class="tool" data-act="ink" data-op="eraser" aria-label="消しゴム">${IC.eraser}</button>
    ${stamps ? `<span class="stps">${['o', 's', 'x'].map(v => `<button class="tool stp ${v}" data-act="ink" data-op="st:${v}" aria-label="${MK[v].t}のスタンプ">${MK[v].t}</button>`).join('')}</span>` : ''}
    <span class="sp"></span>
    <button class="tool" data-act="ink" data-op="undo" aria-label="元に戻す">${IC.undo}</button>
    <button class="tool" data-act="ink" data-op="redo" aria-label="やり直し">${IC.redo}</button>
    <button class="tool" data-act="ink" data-op="clear" aria-label="全部消す">${IC.trash}</button>
  </div>`;
}
function syncBar(name) {
  const k = INKS[name];
  document.querySelectorAll(`.inkbar[data-ink="${name}"]`).forEach(bar => {
    if (!k) {
      return;
    }
    bar.querySelectorAll('[data-op]').forEach(b => {
      const op = b.dataset.op;
      if (op in INK_VARS || op === 'eraser' || op.startsWith('st:')) b.classList.toggle('on', k.tool === op);
      else b.disabled = op === 'undo' ? !k.undoS.length : op === 'redo' ? !k.redoS.length : !k.strokes.length;
    });
  });
}
function inkOp(name, op) {
  const k = INKS[name];
  if (!k) return;
  if (op in INK_VARS || op === 'eraser' || op.startsWith('st:')) {
    k.setTool(op);
    if (op.startsWith('st:') && !S.seenStampTip) {
      S.seenStampTip = true;
      save();
      toast('問題番号の横などをタップすると、スタンプを押せます');
    }
  } else if (op === 'clear') {
    const n = k.strokes.length;
    k.clear();
    if (n)
      toast(
        k instanceof InkGroup ? 'このページの書き込みを消しました（↶で戻せます）' : '全部消しました（↶で元に戻せます）'
      );
  } else k[op]();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () =>
  Object.values(INKS).forEach(k => k.redraw())
);
