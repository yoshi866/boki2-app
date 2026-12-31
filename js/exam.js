/* =========================================================
   本試験形式：一覧・問題用紙・採点
   ========================================================= */
const CIRC = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
let ex = null,
  exTimer = null;
const fmtAns = v => (typeof v === 'number' ? yen(v) : esc(v));
const toNum = s => {
  const t = String(s)
    .replace(/[０-９．]/g, c => (c === '．' ? '.' : String.fromCharCode(c.charCodeAt(0) - 0xfee0)))
    .replace(/[^0-9.\-]/g, '');
  return t === '' ? null : Number(t);
};
const MOCK_MIN = 90,
  J_PT = 4; // 本試験：90分・仕訳1問4点
// 採点の単位：金額＋有利/不利（キー＋c）は1セット
function exItems(p) {
  const keys = Object.keys(p.ans);
  return keys
    .filter(k => !(k.endsWith('c') && keys.includes(k.slice(0, -1))))
    .map(k => ({ k, keys: keys.includes(k + 'c') ? [k, k + 'c'] : [k], pt: (p.pts && p.pts[k]) || 2 }));
}
const exTotal = p => exItems(p).reduce((a, it) => a + it.pt, 0);
function blankHTML(part, key, mod, no) {
  const pk = part.pre + key,
    ch = mod && mod.includes('|') ? mod.split('|') : null;
  const inner = ch
    ? ch.map(o => `<button class="chb" data-act="chs" data-k="${pk}" data-v="${esc(o)}">${esc(o)}</button>`).join('')
    : S.set.exInput === 'key'
      ? `<input class="exin" data-k="${pk}" type="text" inputmode="decimal" autocomplete="off" aria-label="解答${no}">`
      : '';
  return (
    `<span class="bk ${ch ? 'c' : mod || ''}" data-k="${pk}"><span class="bx"><b class="no">${no}</b>${inner}</span>` +
    `<span class="ca"><em>${fmtAns(part.p.ans[key])}</em>${ch ? '' : `<button class="mkb o" data-act="mark" data-k="${pk}" data-v="1" aria-label="正解">○</button><button class="mkb x" data-act="mark" data-k="${pk}" data-v="0" aria-label="不正解">×</button>`}</span></span>`
  );
}
function sheetHTML(part) {
  let n = 0;
  return part.p.sheet.replace(/\[\[(\w+)(?:([:=])([^\]]+))?\]\]/g, (_, k, sep, mod) =>
    blankHTML(part, k, mod, CIRC[n++] || n)
  );
}
// 第1問・第4問(1)の仕訳（本試験CBTと同じく、勘定科目は選択・金額は入力）
function jformHTML(j, n) {
  const q = QMAP[j.id],
    opt = `<option value=""></option>` + j.opts.map(o => `<option>${esc(o)}</option>`).join('');
  const row = r =>
    ['d', 'c']
      .map(
        sd => `<td><select class="jsel" data-j="${j.pre}" data-sd="${sd}" data-r="${r}" aria-label="${sd === 'd' ? '借方' : '貸方'}科目">${opt}</select></td>
    <td><input class="jamt" data-j="${j.pre}" data-sd="${sd}" data-r="${r}" type="text" inputmode="numeric" autocomplete="off" aria-label="金額"></td>`
      )
      .join('');
  return `<div class="mq" data-j="${j.pre}"><p class="mqq"><b>${n}.</b> ${esc(q.q)}</p>
    <table class="tb jf"><tr><th colspan="2" class="dh">借方</th><th colspan="2" class="ch">貸方</th></tr>
    <tr><th>勘定科目</th><th>金額</th><th>勘定科目</th><th>金額</th></tr>
    ${[0, 1, 2, 3].map(r => `<tr>${row(r)}</tr>`).join('')}</table><div class="jres"></div></div>`;
}
function partHTML(part, head) {
  const p = part.p;
  return `${
    head
      ? `<div class="tags"><span class="tag ${p.grp === '商業' ? 'g1' : 'g2'}">${p.grp}簿記 ${p.part}</span><span class="tag">${part.full || exTotal(p)}点</span></div>
      <h2 class="extitle">${esc(p.title)}</h2>`
      : `<p class="sh2">${esc(p.title)}</p>`
  }
    <div class="exbody">${p.body}</div>
    <h3 class="ansh">解答欄</h3>
    <div class="exans">${sheetHTML(part)}</div>`;
}
/* cfg … {mode:'single'|'mock', secs:[{n:'第1問', js:[{id,opts}], parts:[{id, full}]}], t0, id} */
function buildEx(cfg) {
  const e = {
    cfg,
    mode: cfg.mode,
    t0: cfg.t0 || Date.now(),
    graded: false,
    saved: false,
    mk: {},
    ch: {},
    parts: [],
    js: [],
    akeys: {},
  };
  cfg.secs.forEach((sc, si) => {
    sc._parts = sc.parts.map((x, pi) => {
      const part = { p: EXMAP[x.id], full: x.full, pre: `s${si}p${pi}_`, si };
      e.parts.push(part);
      Object.entries(part.p.ans).forEach(([k, v]) => (e.akeys[part.pre + k] = { part, k, v }));
      return part;
    });
    sc._js = sc.js.map((x, ji) => {
      const j = { ...x, pre: `s${si}j${ji}`, si };
      e.js.push(j);
      return j;
    });
  });
  return e;
}
function startExam(id) {
  const p = EXMAP[id];
  if (!p) return;
  runExam({ mode: 'single', id, secs: [{ n: p.part, js: [], parts: [{ id }] }] });
}
function pickOne(pred) {
  const pool = EXAMS.filter(p => pred(p) && !p.noMock);
  return pick(pool).id;
}
function jOpts(id) {
  const q = QMAP[id];
  return shuffle([...new Set([...q.d.map(l => l[0]), ...q.c.map(l => l[0]), ...q.x])]);
}
function startMock() {
  const sho = QS.filter(q => CMAP[q.cat].grp === '商業'),
    kou = QS.filter(q => CMAP[q.cat].grp === '工業');
  const js = (n, pool) => smartPick(n, pool).map(id => ({ id, opts: jOpts(id) }));
  runExam({
    mode: 'mock',
    secs: [
      { n: '第1問', js: js(5, sho), parts: [] },
      { n: '第2問', js: [], parts: [{ id: pickOne(p => p.part === '第2問'), full: 20 }] },
      { n: '第3問', js: [], parts: [{ id: pickOne(p => p.part === '第3問'), full: 20 }] },
      { n: '第4問', js: js(3, kou), parts: [{ id: pickOne(p => p.part === '第4問(2)'), full: 16 }] },
      { n: '第5問', js: [], parts: [{ id: pickOne(p => p.part === '第5問'), full: 12 }] },
    ],
  });
}
function runExam(cfg, restore) {
  ex = buildEx(cfg);
  const mock = ex.mode === 'mock',
    secs = cfg.secs;
  go('exsheet');
  const secHTML = (sc, si) => {
    let body = '';
    if (sc._js.length)
      body += `<p class="sh2">${mock && si === 0 ? '次の取引について仕訳しなさい。勘定科目は選択肢から選ぶこと。（各4点）' : '次の取引について仕訳しなさい。（各4点）'}</p>${sc._js.map((j, ji) => jformHTML(j, ji + 1)).join('')}`;
    body += sc._parts.map(part => partHTML(part, !mock)).join('');
    return `<section class="msec ${si === 0 ? 'on' : ''}" data-s="${si}">
      <div class="inkwrap exsheet" data-s="${si}"><div class="paper">
        ${mock ? `<div class="tags"><span class="tag warn">模擬試験</span><span class="tag">${sc.n}（${secPts(sc)}点）</span></div>` : ''}
        ${body}
        <div class="calc"><span>計算用スペース（どこにでも書き込めます）</span></div>
      </div></div><div class="msex"></div></section>`;
  };
  view.innerHTML = `
    <div class="qhead exhead"><div class="qtop"><button class="homebtn" data-act="home">${mock ? '中断' : '← 一覧'}</button>
      <div class="qtop-r"><span class="timer" id="extime"></span><span class="prog">${mock ? `制限${MOCK_MIN}分・100点` : `目安${EXMAP[cfg.id].min}分`}</span>${padBtnHTML()}</div></div>
      ${mock ? `<div class="seg mtabs">${secs.map((sc, si) => `<button class="${si === 0 ? 'on' : ''}" data-act="msec" data-v="${si}">${sc.n}</button>`).join('')}</div>` : ''}
      <div class="extools">${inkBarHTML('sheet')}
        <div class="seg exmode">${[
          ['hand', '✍️', ' 手書き'],
          ['key', '⌨️', ' 入力'],
        ]
          .map(
            ([k, i, l]) =>
              `<button class="${S.set.exInput === k ? 'on' : ''}" data-act="exinput" data-v="${k}" aria-label="${l.trim()}">${i}<span class="lb">${l}</span></button>`
          )
          .join('')}</div>
        <button class="tool fingerbtn ${S.set.finger ? 'on' : ''}" data-act="finger" aria-label="指でも書く">✋<span class="lb"> 指で書く</span></button></div></div>
    ${secs.map(secHTML).join('')}
    <div id="exres"></div>
    <div class="actions sticky" id="exact"></div>`;
  INKS.sheet?.destroy();
  const g = new InkGroup('sheet');
  INKS.sheet = g;
  view.querySelectorAll('.exsheet').forEach(w => {
    const i = +w.dataset.s;
    g.add(
      i,
      new Ink(w, {
        name: 'sheet',
        width: 2,
        scroll: true,
        tool: g.tool,
        onDown: () => {
          g.cur = i;
        },
        onPush: () => g.pushed(i),
        onChange: () => mockDirty(),
      })
    );
  });
  syncBar('sheet');
  if (restore) restoreMock(restore);
  ex.sec = 0;
  exActions();
  tickEx();
  exTimer = setInterval(tickEx, 1000);
  if (!S.seenExTip && IS_WIDE_NOW()) {
    S.seenExTip = true;
    save();
    toast('Apple Pencil で書く・指でスクロール');
  }
}
function secPts(sc) {
  return sc._js.length * J_PT + sc._parts.reduce((a, pt) => a + (pt.full || exTotal(pt.p)), 0);
}
function tickEx() {
  const t = document.getElementById('extime');
  if (!t || !ex) return;
  const s = Math.floor((Date.now() - ex.t0) / 1000),
    mm = x => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`;
  if (ex.mode === 'mock') {
    const left = MOCK_MIN * 60 - s;
    t.textContent = left >= 0 ? `残り ${mm(left)}` : `超過 ${mm(-left)}`;
    t.classList.toggle('over', left < 0);
    if (left === 0) toast('⏰ 90分たちました。本試験ならここで終了です');
  } else {
    t.textContent = mm(s);
    t.classList.toggle('over', s > EXMAP[ex.cfg.id].min * 60);
  }
}
function showSec(i) {
  if (!ex) return;
  ex.sec = i;
  view.querySelectorAll('.msec').forEach(s => s.classList.toggle('on', +s.dataset.s === i));
  view.querySelectorAll('.mtabs button').forEach(b => b.classList.toggle('on', +b.dataset.v === i));
  if (INKS.sheet) INKS.sheet.cur = i;
  exActions();
  window.scrollTo({ top: 0 });
}
function exActions() {
  const el = document.getElementById('exact');
  if (!el || !ex) return;
  if (ex.graded) {
    updateExScore();
    return;
  }
  const mock = ex.mode === 'mock',
    last = ex.sec === ex.cfg.secs.length - 1;
  el.innerHTML =
    mock && !last
      ? `<button class="btn ghost" data-act="exgrade">採点</button><button class="btn primary" data-act="msec" data-v="${ex.sec + 1}">${ex.cfg.secs[ex.sec + 1].n}へ →</button>`
      : `<button class="btn primary" data-act="exgrade">${mock ? '全体を採点する' : '採点する'}</button>`;
}
function setExInput(v) {
  if (!ex || ex.graded || S.set.exInput === v) return;
  const vals = {};
  view.querySelectorAll('.exin').forEach(i => (vals[i.dataset.k] = i.value));
  S.set.exInput = v;
  save();
  view.querySelectorAll('.exmode button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  view.querySelectorAll('.exans .bk:not(.c) .bx').forEach(bx => {
    const k = bx.parentElement.dataset.k,
      inp = bx.querySelector('input');
    if (v === 'key' && !inp) {
      bx.insertAdjacentHTML(
        'beforeend',
        `<input class="exin" data-k="${k}" type="text" inputmode="decimal" autocomplete="off">`
      );
      bx.lastChild.value = vals[k] || '';
    }
    if (v === 'hand' && inp) inp.remove();
  });
  toast(v === 'key' ? '数字を入力すると自動で採点します' : '解答欄に直接書いて、採点後に自分で○×をつけます');
}
function chooseEx(b) {
  if (!ex || ex.graded) return;
  const k = b.dataset.k;
  ex.ch[k] = ex.ch[k] === b.dataset.v ? undefined : b.dataset.v;
  view.querySelectorAll(`.chb[data-k="${k}"]`).forEach(x => x.classList.toggle('on', x.dataset.v === ex.ch[k]));
  buzz(8);
  mockDirty();
}
function collectJ(pre) {
  const side = sd => {
    const lines = [];
    let bad = false;
    view.querySelectorAll(`.jsel[data-j="${pre}"][data-sd="${sd}"]`).forEach(s => {
      const a = view.querySelector(`.jamt[data-j="${pre}"][data-sd="${sd}"][data-r="${s.dataset.r}"]`),
        n = toNum(a.value);
      if (s.value) lines.push([s.value, n || 0]);
      else if (n) bad = true;
    });
    return { lines, bad };
  };
  return { d: side('d'), c: side('c') };
}
function gradeExam() {
  if (!ex || ex.graded) return;
  if (ex.mode === 'mock' && !confirm('全体を採点します。採点後は解答を直せません。よろしいですか？')) return;
  ex.graded = true;
  clearInterval(exTimer);
  ex.secs = Math.floor((Date.now() - ex.t0) / 1000);
  for (const [pk, a] of Object.entries(ex.akeys)) {
    if (typeof a.v !== 'number') {
      ex.mk[pk] = ex.ch[pk] === a.v;
      continue;
    }
    const inp = view.querySelector(`.exin[data-k="${pk}"]`);
    if (inp) ex.mk[pk] = inp.value.trim() !== '' && toNum(inp.value) === a.v;
  }
  ex.js.forEach(j => {
    const q = QMAP[j.id],
      u = collectJ(j.pre);
    const ok =
      !u.d.bad &&
      !u.c.bad &&
      sameMap(merge(u.d.lines), merge(q.d), true) &&
      sameMap(merge(u.c.lines), merge(q.c), true);
    ex.mk['J' + j.pre] = ok;
    const box = view.querySelector(`.mq[data-j="${j.pre}"]`);
    box.classList.add(ok ? 'ok' : 'ng');
    box.querySelector('.jres').innerHTML =
      `<p class="jlabel"><b class="${ok ? 'r-good' : 'r-bad'}">${ok ? '○ 正解' : '× 不正解'}</b>　正解の仕訳</p>${jtable(q.d, q.c)}${EX[q.id] ? `<div class="point"><span>💡 ポイント</span>${esc(EX[q.id].p)}</div>` : ''}`;
  });
  view.querySelectorAll('.exin, .chb, .jsel, .jamt').forEach(el => (el.disabled = true));
  view.querySelectorAll('.chb').forEach(b => {
    if (b.dataset.v === ex.akeys[b.dataset.k]?.v) b.classList.add('ans');
  });
  view.querySelectorAll('.exans').forEach(x => x.classList.add('graded'));
  ex.cfg.secs.forEach((sc, si) => {
    const box = view.querySelector(`.msec[data-s="${si}"] .msex`);
    if (box && sc._parts.length)
      box.innerHTML = sc._parts
        .map(pt => `<div class="card"><h2>📝 解説：${esc(pt.p.title)}</h2><div class="exex">${pt.p.ex}</div></div>`)
        .join('');
  });
  paintMarks();
  document.getElementById('exres').innerHTML = `<div class="card fb" id="exscore"></div>`;
  clearMockState();
  updateExScore();
  if (Object.keys(ex.akeys).some(k => ex.mk[k] === undefined)) toast('解答欄の下の正解を見て、○か×をつけてください');
  if (ex.mode === 'mock') {
    document.getElementById('exscore').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else view.querySelector('.exans').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function paintMarks() {
  view.querySelectorAll('.exans .bk').forEach(bk => {
    const m = ex.mk[bk.dataset.k];
    bk.classList.toggle('ok', m === true);
    bk.classList.toggle('ng', m === false);
    bk.querySelectorAll('.mkb').forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === m && m !== undefined));
  });
}
function markEx(b) {
  if (!ex || !ex.graded || ex.saved) return;
  const k = b.dataset.k,
    v = b.dataset.v === '1';
  ex.mk[k] = ex.mk[k] === v ? undefined : v;
  paintMarks();
  updateExScore();
  buzz(8);
}
function partScore(part) {
  const raw = exItems(part.p).reduce((a, it) => a + (it.keys.every(k => ex.mk[part.pre + k] === true) ? it.pt : 0), 0),
    tot = exTotal(part.p);
  return { raw, tot, pts: part.full ? Math.round((raw * part.full) / tot) : raw };
}
function secScore(sc) {
  return (
    sc._js.reduce((a, j) => a + (ex.mk['J' + j.pre] ? J_PT : 0), 0) +
    sc._parts.reduce((a, pt) => a + partScore(pt).pts, 0)
  );
}
function updateExScore() {
  const el = document.getElementById('exscore');
  if (!el) return;
  const secs = ex.cfg.secs,
    mock = ex.mode === 'mock';
  const left = Object.keys(ex.akeys).filter(k => ex.mk[k] === undefined).length;
  const tot = secs.reduce((a, sc) => a + secPts(sc), 0),
    score = secs.reduce((a, sc) => a + secScore(sc), 0);
  ex.score = score;
  ex.total = tot;
  const rate = Math.round((score / tot) * 100),
    mm = Math.floor(ex.secs / 60),
    ss = ex.secs % 60;
  const limit = mock ? MOCK_MIN : EXMAP[ex.cfg.id].min;
  const pass = mock ? score >= 70 : rate >= 70;
  el.className = `card fb ${left ? '' : pass ? 'ok' : 'ng'}`;
  el.innerHTML = `<div class="verdict"><b class="r-${left ? 'none' : rateClass(rate)}">${score} / ${tot}点</b>${mock && !left ? `<b class="${pass ? 'r-good' : 'r-bad'}" style="font-size:18px">${pass ? '🎉 合格ライン' : '不合格ライン'}</b>` : ''}<span class="sub">時間 ${mm}分${ss}秒（${mock ? '制限' : '目安'}${limit}分）</span></div>
    ${mock ? `<table class="tb mres">${secs.map((sc, si) => `<tr><td><button class="link" data-act="msec" data-v="${si}">${sc.n}</button></td><td class="n"><b>${secScore(sc)}</b> / ${secPts(sc)}点</td><td><span class="meter"><span class="bg-${rateClass(Math.round((secScore(sc) / secPts(sc)) * 100))}" style="width:${(secScore(sc) / secPts(sc)) * 100}%"></span></span></td></tr>`).join('')}</table>` : ''}
    ${
      left
        ? `<p class="selfq">あと <b>${left}か所</b> ○×をつけてください${mock ? '（各大問のタブで確認）' : ''}。<button class="mini" data-act="markrest" style="margin-left:6px">残りを全部○にする</button></p>`
        : `<p style="margin:0;font-weight:700" class="r-${rateClass(rate)}">${mock ? (pass ? '本番もこの調子！ 点が低い大問を重点的に復習しよう' : `合格まであと${70 - score}点。点が低い大問から復習しよう`) : rate >= 90 ? '完ぺき！ この形式はもう大丈夫' : rate >= 70 ? '合格ライン（7割）クリア！' : 'まちがえた所は解説の計算の流れを確認しよう'}</p>`
    }`;
  document.getElementById('exact').innerHTML = ex.saved
    ? `<button class="btn ghost" data-act="exagain">${mock ? 'もう1回（別の問題）' : 'もう一度'}</button><button class="btn primary" data-act="exlist">一覧へ</button>`
    : `<button class="btn primary" data-act="exsave" ${left ? 'disabled' : ''}>${left ? `○×をつけてください（残り${left}）` : '記録して終える'}</button>`;
}
function saveExam() {
  if (!ex || ex.saved) return;
  S.exr = S.exr || {};
  ex.parts.forEach(part => {
    const { raw } = partScore(part),
      r = S.exr[part.p.id] || { n: 0, best: 0 };
    r.n++;
    r.last = raw;
    r.best = Math.max(r.best, raw);
    r.ts = Date.now();
    S.exr[part.p.id] = r;
  });
  ex.js.forEach(j => {
    record(j.id, !!ex.mk['J' + j.pre]);
  });
  if (ex.mode === 'mock') {
    S.mock = S.mock || [];
    S.mock.push({ ts: Date.now(), score: ex.score, s: ex.cfg.secs.map(secScore), sec: ex.secs });
    if (S.mock.length > 50) S.mock.shift();
  }
  ex.saved = true;
  const xp = Math.round((ex.score / ex.total) * 30) + 5 + (ex.mode === 'mock' ? 30 : 0);
  addXP(xp);
  checkBadges();
  save();
  if (ex.score === ex.total || (ex.mode === 'mock' && ex.score >= 70)) confetti(120);
  toast(`記録しました（+${xp} XP）`);
  updateExScore();
  flushCelebrate();
}
/* ---------- 模擬試験の途中保存（iPadでアプリが再読み込みされても続きから） ---------- */
let mockTimer = null;
function mockDirty() {
  if (!ex || ex.mode !== 'mock' || ex.graded) return;
  clearTimeout(mockTimer);
  mockTimer = setTimeout(saveMockState, 800);
}
function saveMockState() {
  if (!ex || ex.mode !== 'mock' || ex.graded) return;
  const cfg = { mode: 'mock', t0: ex.t0, secs: ex.cfg.secs.map(sc => ({ n: sc.n, js: sc.js, parts: sc.parts })) };
  const vals = {};
  view.querySelectorAll('.exin, .jsel, .jamt').forEach(el => {
    if (el.value) vals[el.dataset.k || `${el.dataset.j}:${el.dataset.sd}:${el.dataset.r}:${el.tagName}`] = el.value;
  });
  const ink = (INKS.sheet?.pages || []).map(k => (k ? k.strokes : []));
  DB.putInk('mock:state', { cfg, vals, ch: ex.ch, ink, ts: Date.now() }).catch(() => {});
}
function clearMockState() {
  clearTimeout(mockTimer);
  DB.putInk('mock:state', null).catch(() => {});
}
function restoreMock(st) {
  Object.entries(st.vals || {}).forEach(([k, v]) => {
    let el;
    if (k.includes(':')) {
      const [j, sd, r, tag] = k.split(':');
      el = view.querySelector(`${tag === 'SELECT' ? '.jsel' : '.jamt'}[data-j="${j}"][data-sd="${sd}"][data-r="${r}"]`);
    } else el = view.querySelector(`.exin[data-k="${k}"]`);
    if (el) el.value = v;
  });
  ex.ch = st.ch || {};
  Object.entries(ex.ch).forEach(([k, v]) =>
    view.querySelectorAll(`.chb[data-k="${k}"]`).forEach(x => x.classList.toggle('on', x.dataset.v === v))
  );
  (st.ink || []).forEach((s, i) => {
    const k = INKS.sheet.pages[i];
    if (k && s) {
      k.strokes = s;
      k.redraw();
    }
  });
}
async function resumeMock() {
  const st = await DB.ink('mock:state').catch(() => null);
  if (!st) {
    toast('続きのデータが見つかりませんでした');
    renderExams();
    return;
  }
  st.cfg.secs.forEach(sc => (sc.parts = sc.parts.filter(x => EXMAP[x.id])));
  runExam(st.cfg, st);
}
function renderExams() {
  const rec = S.exr || {};
  const row = p => {
    const r = rec[p.id],
      tot = exTotal(p);
    return `<button class="exrow" data-act="exopen" data-id="${p.id}">
      <span class="exl"><b>${esc(p.title)}</b><small>目安${p.min}分・${tot}点満点${r ? `・${r.n}回` : ''}</small></span>
      <span class="exs ${r ? 'r-' + rateClass(Math.round((r.best / tot) * 100)) : 'r-none'}">${r ? `${r.best}<small>/${tot}</small>` : '未'}</span></button>`;
  };
  const ms = (S.mock || []).slice(-5).reverse();
  const grp = (g, parts) =>
    parts
      .map(pt => {
        const ps = EXAMS.filter(p => p.grp === g && p.part.startsWith(pt));
        return ps.length ? `<p class="grp" style="margin-top:8px">${pt}</p>${ps.map(row).join('')}` : '';
      })
      .join('');
  view.innerHTML = `
    <h1>本試験形式で解く</h1>
    <p class="sub" style="margin:0 0 12px">第1〜5問と同じ形式のオリジナル問題。Apple Pencil で問題用紙の余白に計算を書き、解答欄に直接答えを書いて採点します。</p>
    <button class="mini jumpdocs" data-act="tomydocs">📷 教科書・過去問の写真を取り込む／送る ↓</button>
    <div class="hgrid"><div class="hA">
    <div class="card mockcard"><h2>⏱ 模擬試験（90分・100点）</h2>
      <p class="sub" style="margin:0 0 10px">第1問〜第5問を本試験と同じ配点で出題。70点以上で合格ライン。途中でアプリを閉じても続きから再開できます。</p>
      <div id="mockresume"></div>
      <button class="btn primary" data-act="mockstart">模擬試験をはじめる</button>
      ${ms.length ? `<p class="label" style="margin:12px 0 4px">最近の結果</p><ul class="rlist">${ms.map(m => `<li><span class="mk ${m.score >= 70 ? 'o' : 'x'}">${m.score >= 70 ? '○' : '×'}</span><span style="flex:1"><b>${m.score}点</b>　<span class="sub">${m.s.map((x, i) => `第${i + 1}問 ${x}`).join('・')}</span></span><span class="sub">${new Date(m.ts).toLocaleDateString('ja-JP')}</span></li>`).join('')}</ul>` : ''}
    </div>
    </div><div class="hB">
    <div class="card"><h2>🏢 商業簿記（第2問・第3問）</h2>${grp('商業', ['第2問', '第3問'])}</div>
    <div class="card"><h2>🏭 工業簿記（第4問・第5問）</h2>${grp('工業', ['第4問', '第5問'])}</div>
    </div><div class="hC">
    <div class="card" id="mydocs"><h2>📷 教科書・過去問の写真に書き込む</h2>
      <p class="sub" style="margin:0 0 10px">教科書・問題集・過去問の<b>問題・解答用紙・解答</b>の写真（PDFも可）を、<b>種類も順番もバラバラのまま、まとめて選ぶだけ</b>で取り込めます（種類分けと番号順の並べ替えは自動）。解答用紙に Apple Pencil で書き、問題は横に表示、「📖 解答」で答え合わせ。写真の<b>問題番号を自動で読み取る</b>ので、番号を選ぶだけで問題・解答用紙・解答がその場所に移動します。<b>○△× のスタンプ</b>で採点し、「次の×△」で解き直す場所へ飛べます。データはこの端末の中だけに保存されます。</p>
      <button class="btn primary" data-act="wiznew0">＋ 問題を取り込む（写真・PDF）</button>
      <label class="btn filebtn" style="margin-top:8px">📥 共有ファイルから取り込む（.boki2）<input type="file" id="setfile" hidden></label>
      <p class="sub" style="margin:8px 0 0;font-size:12px">iPhone で撮って取り込んだ問題は、一覧の 📤 から AirDrop などで iPad に送れます（書き込みと○△×も一緒に送られます）。</p>
      <div id="doclist"><p class="sub" style="margin:10px 0 0">読み込み中…</p></div>
    </div></div></div>
    <p class="note">問題はこのアプリのために作成したオリジナルです（市販問題集・過去問の転載ではありません）</p>`;
  renderDocList();
  DB.ink('mock:state')
    .then(st => {
      const box = document.getElementById('mockresume');
      if (st && box) {
        const m = Math.floor((Date.now() - st.t0) / 60000);
        box.innerHTML = `<div class="resume card" style="margin:0 0 10px"><div class="t"><b>▶ 続きから</b><span class="sub">開始から${m}分経過</span></div><button class="btn primary" data-act="mockresume">再開</button></div>`;
      }
    })
    .catch(() => {});
}
