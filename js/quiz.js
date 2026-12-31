/* =========================================================
   仕訳を入力する出題と、回答後の解説
   ========================================================= */
function ytLinks(cid) {
  const c = CATS.find(x => x.id === cid);
  return (
    `<div class="yts">${c.yt.map(k => `<a class="yt" href="${ytUrl(k)}" target="_blank" rel="noopener">${YT_ICON}${esc(k.replace('工業簿記 ', ''))}</a>`).join('')}</div>` +
    (cid === 'renketsu'
      ? '<p class="sub" style="margin:4px 0 0;font-size:11px">※連結会計の講義はメンバーシップ限定の回があります</p>'
      : '')
  );
}
const YT_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15.1V8.9L15.5 12z"/></svg>';
function thinkHTML(q) {
  const li = (side, [a]) => {
    const t = KTYPE[KMAP[a]];
    return `<li><span class="sd ${side}">${side === 'd' ? '借方' : '貸方'}</span><span><b>${esc(a)}</b>（${t.n}）<br><span class="sub">${t[side]}</span></span></li>`;
  };
  return `<ul class="think">${q.d.map(l => li('d', l)).join('')}${q.c.map(l => li('c', l)).join('')}</ul>`;
}

/* =========================================================
   仕訳を入力する出題
   ========================================================= */
let sess = null;
function startSession(ids, mode, extra = {}) {
  if (!ids.length) {
    toast('出題できる問題がありません');
    return;
  }
  sess = { ids, mode, i: 0, results: [], combo: 0, xp: 0, newBadges: [], ...extra };
  saveResume(0);
  go('quiz');
  renderQuiz();
}
// 途中で抜けても「続きから」再開できるように、進み具合を保存
function saveResume(nextI) {
  if (nextI >= sess.ids.length) delete S.resume;
  else
    S.resume = {
      ids: sess.ids,
      mode: sess.mode,
      i: nextI,
      results: sess.results,
      combo: sess.combo,
      xp: sess.xp,
      catId: sess.catId,
    };
  save();
}
function resumeSession() {
  const r = S.resume;
  if (!r) return;
  const ids = r.ids.filter(id => QMAP[id]);
  if (r.i >= ids.length) {
    delete S.resume;
    save();
    renderHome();
    return;
  }
  sess = {
    ids,
    mode: r.mode,
    i: r.i,
    results: (r.results || []).filter(x => QMAP[x.id]),
    combo: r.combo || 0,
    xp: r.xp || 0,
    catId: r.catId,
    newBadges: [],
  };
  go('quiz');
  renderQuiz();
}
function leaveToHome() {
  go('home');
  if (S.resume) toast('途中の問題は「続きから」で再開できます');
}
function rowHTML() {
  return `<div class="row"><button type="button" class="accbtn empty" data-act="pickrow">勘定科目</button>${
    S.set.amount
      ? '<input class="amt" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="金額" autocomplete="off" aria-label="金額">'
      : ''
  }<button class="del" data-act="delrow" aria-label="行を削除">×</button></div>`;
}
function histText(id) {
  const r = S.rec[id];
  return r ? `この問題：${r.n}回中${r.c}回正解${r.last === false ? '（前回×）' : ''}` : '';
}
const MODE_LABEL = { smart: 'おすすめ', random: 'じっくり', review: '復習', cat: '分野別', one: '1問だけ' };
function renderQuiz() {
  const q = QMAP[sess.ids[sess.i]],
    cat = CMAP[q.cat];
  sess.opts = shuffle([...new Set([...q.d.map(l => l[0]), ...q.c.map(l => l[0]), ...q.x])]);
  sess.done = false;
  sess.hint = false;
  newPage();
  view.innerHTML = `
    <div class="qhead"><div class="qtop"><button class="homebtn" data-act="home">🏠 ホーム</button>
      <div class="qtop-r">${sess.combo >= 2 ? `<span class="combo">🔥${sess.combo}連続</span>` : ''}<span class="prog">${sess.i + 1} / ${sess.ids.length}</span>
      ${padBtnHTML()}<button class="iconbtn" data-act="basics" aria-label="仕訳のきほん">？</button></div></div>
    <div class="bar"><span style="width:${(sess.i / sess.ids.length) * 100}%"></span></div></div>
    <div class="card">
      <div class="tags"><span class="tag ${cat.grp === '商業' ? 'g1' : 'g2'}">${cat.grp}簿記</span><span class="tag">${esc(cat.name)}</span>${
        sess.mode === 'review' ? '<span class="tag warn">復習</span>' : ''
      }${S.rec[q.id] ? '' : '<span class="tag new">NEW</span>'}${starHTML(q.id)}</div>
      <p class="qtext">${esc(q.q)}</p>
      ${histText(q.id) ? `<p class="hist">${histText(q.id)}</p>` : ''}
    </div>
    <div class="card" id="ans"></div>
    <div id="hintbox"></div>
    <div id="fb"></div>
    <div class="actions sticky" id="actions"></div>`;
  renderAns();
}
// 解答欄（勘定科目をタップ＋金額）
function renderAns() {
  const q = QMAP[sess.ids[sess.i]];
  document.getElementById('ans').innerHTML = `
      <p class="pal-h">${S.set.amount ? '① 勘定科目をタップ　② 金額を入力' : '勘定科目をタップ（金額の入力はオフ）'}</p>
      <div class="palette">${sess.opts.map(o => `<button class="pchip" data-act="chip" data-acc="${esc(o)}">${esc(o)}</button>`).join('')}</div>
      ${
        S.set.amount && textNums(q).length
          ? `<p class="pal-h">問題文の金額（タップで入力）</p>
      <div class="palette">${textNums(q)
        .map(n => `<button class="pchip amtchip" data-act="amtchip" data-v="${n}">${yen(n)}</button>`)
        .join('')}</div>`
          : ''
      }
      <div class="side d"><div class="sh">借方 <small>（左）</small></div><div class="rows" data-side="d">${rowHTML()}</div><button class="add" data-act="addrow" data-side="d">＋ 借方に行を追加</button></div>
      <div class="side c"><div class="sh">貸方 <small>（右）</small></div><div class="rows" data-side="c">${rowHTML()}</div><button class="add" data-act="addrow" data-side="c">＋ 貸方に行を追加</button></div>
      <p class="sub" style="margin:4px 0 0;font-size:12px">入れ直したいときは、欄をタップしてから科目をタップ。金額の計算は右上の「✏️ メモ」に手書きできます。</p>`;
  document.getElementById('actions').innerHTML = `
      <button class="btn ghost" data-act="hint">💡 ヒント</button>
      <button class="btn ghost" data-act="giveup">答え</button>
      <button class="btn primary" data-act="submit">解答する</button>`;
  setActive(view.querySelector('.rows[data-side="d"] .row'));
}
function setActive(row) {
  view.querySelectorAll('#ans .row.active').forEach(r => r.classList.remove('active'));
  sess.active = row || null;
  if (row) row.classList.add('active');
}
function textNums(q) {
  return [...new Set((q.q.match(/[\d,]+(?=円)/g) || []).map(x => +x.replace(/,/g, '')).filter(n => n >= 1000))];
}
function fillAmount(n) {
  if (sess.done) return;
  const rows = [
    ...view.querySelectorAll('.rows[data-side="d"] .row'),
    ...view.querySelectorAll('.rows[data-side="c"] .row'),
  ];
  const row = rows.find(r => r.dataset.acc && !r.querySelector('.amt').value) || sess.active;
  if (!row) {
    toast('先に勘定科目を入れてください');
    return;
  }
  row.querySelector('.amt').value = yen(n);
  buzz(8);
}
function firstEmpty(side) {
  return [...view.querySelectorAll(`.rows[data-side="${side}"] .row`)].find(r => !r.dataset.acc);
}
function fillChip(acc) {
  if (sess.done) return;
  let row = sess.active || firstEmpty('d') || firstEmpty('c');
  if (!row) {
    toast('入れたい欄をタップするか、行を追加してください');
    return;
  }
  row.dataset.acc = acc;
  const b = row.querySelector('.accbtn');
  b.textContent = acc;
  b.classList.remove('empty');
  buzz(8);
  const side = row.parentElement.dataset.side;
  setActive(firstEmpty(side) || (side === 'd' ? firstEmpty('c') : null));
}
function collect(side) {
  const lines = [];
  let err = null;
  view.querySelectorAll(`.rows[data-side="${side}"] .row`).forEach(r => {
    const a = r.dataset.acc || '';
    const amtEl = r.querySelector('.amt');
    const raw = amtEl ? amtEl.value.replace(/[^0-9]/g, '') : '';
    if (!a && !raw) return;
    if (!a) {
      err = '勘定科目が入っていない行があります';
      return;
    }
    if (S.set.amount && !raw) {
      err = '金額が入力されていない行があります';
      return;
    }
    lines.push([a, S.set.amount ? Number(raw) : 0]);
  });
  return { lines, err };
}
function jtable(d, c, opt = {}) {
  const n = Math.max(d.length, c.length, 1);
  const cell = (l, side) => {
    if (!l) return '<td></td>';
    let cls = '';
    if (opt.check) {
      const m = opt.check[side];
      cls = m.has(l[0]) && (!opt.useAmt || m.get(l[0]) === l[1]) ? 'okc' : 'ngc';
    }
    return `<td class="${cls}"><span class="a">${esc(l[0])}</span>${opt.noAmt ? '' : `<span class="m">${yen(l[1])}</span>`}</td>`;
  };
  let h = '<table class="jt"><thead><tr><th>借方</th><th>貸方</th></tr></thead><tbody>';
  for (let i = 0; i < n; i++) h += `<tr>${cell(d[i], 'd')}${cell(c[i], 'c')}</tr>`;
  return h + '</tbody></table>';
}
function showHint() {
  if (sess.done || sess.hint) return;
  const q = QMAP[sess.ids[sess.i]];
  sess.hint = true;
  document.getElementById('hintbox').innerHTML = `<div class="card hintcard">
    <p style="margin:0 0 6px;font-size:14px"><b>💡 ヒント</b>　正解は <b>借方${q.d.length}行・貸方${q.c.length}行</b></p>
    <p style="margin:0;font-size:14px">${esc(EX[q.id].p)}</p>
    <p class="sub" style="margin:6px 0 0;font-size:11px">ヒントを見て正解すると +5XP（通常 +10XP）</p></div>`;
  view.querySelector('[data-act=hint]').disabled = true;
}
function explainHTML(q, ok) {
  return `${EX[q.id] ? `<div class="point"><span>💡 ポイント</span>${esc(EX[q.id].p)}</div>` : ''}
      <details class="think-box"${ok ? '' : ' open'}><summary>🧭 1行ずつの考え方</summary>${thinkHTML(q)}</details>
      <p class="jlabel" style="margin:12px 0 4px">📝 解説</p>
      <p class="expl">${q.e}</p>
      ${EX[q.id] ? `<div class="trap"><span>⚠️ ひっかけ・覚え方</span>${esc(EX[q.id].t)}</div>` : ''}
      <p class="jlabel" style="margin:12px 0 6px">📺 この単元を動画で復習（ふくしままさゆき）</p>
      ${ytLinks(q.cat)}`;
}
function grade(giveup) {
  if (sess.done) return;
  const q = QMAP[sess.ids[sess.i]];
  const useAmt = S.set.amount;
  let ok = false,
    yours = '';
  if (!giveup) {
    const D = collect('d'),
      C = collect('c');
    if (D.err || C.err) {
      toast(D.err || C.err);
      return;
    }
    if (!D.lines.length || !C.lines.length) {
      toast('借方・貸方の両方を入力してください');
      return;
    }
    const um = { d: merge(D.lines), c: merge(C.lines) };
    ok = sameMap(um.d, merge(q.d), useAmt) && sameMap(um.c, merge(q.c), useAmt);
    yours = `<p class="jlabel">あなたの解答</p>${jtable([...um.d], [...um.c], { check: { d: merge(q.d), c: merge(q.c) }, useAmt, noAmt: !useAmt })}`;
  }
  setActive(null);
  document.getElementById('ans').classList.add('locked');
  view.querySelectorAll('#ans input, #ans .accbtn').forEach(el => (el.disabled = true));
  finishQ(ok, giveup ? '答えはこちら' : '× おしい！', ok ? '' : yours);
}
function finishQ(ok, ngLabel, yours = '') {
  const q = QMAP[sess.ids[sess.i]];
  sess.done = true;
  record(q.id, ok);
  sess.results.push({ id: q.id, ok });
  sess.combo = ok ? sess.combo + 1 : 0;
  saveResume(sess.i + 1);
  if (sess.combo > S.best.combo) S.best.combo = sess.combo;
  if (ok && sess.mode === 'review') S.best.revenge = (S.best.revenge || 0) + 1;
  const giveup = ngLabel === '答えはこちら';
  const xp = ok ? (sess.hint ? 5 : 10) + (sess.combo >= 3 ? 5 : 0) : giveup ? 1 : 2;
  sess.xp += xp;
  addXP(xp);
  checkBadges();
  const last = sess.i === sess.ids.length - 1;
  const verdict = ok
    ? `<b>○ 正解！</b><span class="xpgain">+${xp} XP</span>${sess.combo >= 2 ? `<span class="combo-msg">🔥 ${sess.combo}連続正解！</span>` : ''}`
    : `<b>${ngLabel}</b><span class="xpgain">+${xp} XP</span>`;
  document.getElementById('fb').innerHTML = `
    <div class="card fb ${ok ? 'ok' : 'ng'}" id="fbcard">
      <div class="verdict">${verdict}<span style="margin-left:auto">${starHTML(q.id)}</span></div>
      <p class="jlabel">正解の仕訳</p>
      ${jtable(q.d, q.c)}
      ${yours}
      ${explainHTML(q, ok)}
    </div>`;
  document.getElementById('actions').innerHTML =
    `<button class="btn primary" data-act="next">${last ? '結果を見る' : '次の問題へ →'}</button>`;
  if (ok) {
    confetti(sess.combo >= 3 ? 60 : 30);
    buzz(15);
  } else {
    document.getElementById('ans').classList.add('shake');
    buzz([30, 50, 30]);
  }
  setTimeout(
    () => document.getElementById('fbcard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    ok ? 250 : 400
  );
  flushCelebrate();
}
function next() {
  if (sess.i < sess.ids.length - 1) {
    sess.i++;
    renderQuiz();
    window.scrollTo(0, 0);
  } else renderDone();
}
function renderDone() {
  cur = 'done';
  setPadable(false);
  delete S.resume;
  save();
  const n = sess.results.length,
    ok = sess.results.filter(r => r.ok).length;
  const wrong = sess.results.filter(r => !r.ok).map(r => r.id);
  const rate = n ? Math.round((ok / n) * 100) : 0;
  if (n >= 5 && ok === n && !S.best.perfect) {
    S.best.perfect = true;
    checkBadges();
  }
  const msg =
    rate === 100
      ? 'パーフェクト！'
      : rate >= 80
        ? 'よくできました！'
        : rate >= 60
          ? 'あと少し！'
          : 'まちがえた所が伸びしろ！';
  const lv = lvInfo(S.xp);
  view.innerHTML = `
    <div class="card center">
      <p class="sub" style="margin:0">${MODE_LABEL[sess.mode] || ''}の結果</p>
      <div class="big">${ok} / ${n}</div>
      <p style="margin:0;font-weight:700" class="r-${rateClass(rate)}">正答率 ${rate}%　${msg}</p>
      <div class="gain"><div><b style="color:var(--violet)">+${sess.xp}</b><span>XP</span></div><div><b>Lv.${lv.lv}</b><span>${esc(lv.title)}</span></div><div><b>${S.days[todayKey()] || 0}/${S.set.goal}</b><span>今日の問題数</span></div></div>
      <div class="xpbar" style="margin-top:12px"><span style="width:${(lv.cur / lv.need) * 100}%"></span></div>
      ${
        sess.newBadges.length
          ? `<p style="margin:10px 0 0;font-size:14px">🏅 新しいバッジ：${sess.newBadges
              .map(id => {
                const b = BADGES.find(x => x.id === id);
                return b.i + b.n;
              })
              .join('、')}</p>`
          : ''
      }
    </div>
    <div class="card">
      <ul class="rlist">${sess.results
        .map(r => {
          const q = QMAP[r.id];
          const t = plain(q.q);
          return `<li><span class="mk ${r.ok ? 'o' : 'x'}">${r.ok ? '○' : '×'}</span><span><span class="tag" style="margin-right:4px">${esc(CMAP[q.cat].name)}</span>${esc(t.length > 48 ? t.slice(0, 48) + '…' : t)}</span></li>`;
        })
        .join('')}</ul>
    </div>
    ${wrong.length ? `<div class="card"><h2>📺 まちがえた単元を動画で復習</h2>${[...new Set(wrong.map(id => QMAP[id].cat))].map(cid => `<p class="label" style="margin:8px 0 6px">${esc(CMAP[cid].name)}</p>${ytLinks(cid)}`).join('')}</div>` : ''}
    ${wrong.length ? `<button class="btn warn" data-act="retry">まちがえた${wrong.length}問をもう一度</button>` : ''}
    <button class="btn primary" data-act="again">もう1セット</button>
    <button class="btn ghost" data-act="go" data-v="home">ホームへ戻る</button>`;
  sess.wrong = wrong;
  if (rate === 100 && n >= 3) confetti(120);
  window.scrollTo(0, 0);
  flushCelebrate();
}
