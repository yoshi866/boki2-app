/* =========================================================
   ○×スピード（表示された仕訳が正しいか1タップで答える）
   ========================================================= */
let oxs = null,
  oxTimer = null;
function makeOx(q) {
  if (Math.random() < 0.5) return { id: q.id, d: q.d, c: q.c, truth: true };
  const nums = [...new Set((q.q.match(/[\d,]+(?=円)/g) || []).map(s => +s.replace(/,/g, '')).filter(n => n >= 1000))];
  for (let k = 0; k < 12; k++) {
    let d = q.d.map(l => [...l]),
      c = q.c.map(l => [...l]);
    const kind = pick(['swap', 'acc', 'acc', 'amt']);
    if (kind === 'swap') {
      [d, c] = [c, d];
    } else if (kind === 'acc') {
      const used = new Set([...d, ...c].map(l => l[0])),
        cands = q.x.filter(x => !used.has(x));
      if (!cands.length) continue;
      pick([...d, ...c])[0] = pick(cands);
    } else {
      if (d.length === 1 && c.length === 1) {
        const alt = nums.filter(n => n !== d[0][1]);
        if (!alt.length) continue;
        d[0][1] = c[0][1] = pick(alt);
      } else {
        const l = pick([...d, ...c]),
          alt = nums.filter(n => n !== l[1]);
        if (!alt.length) continue;
        l[1] = pick(alt);
      }
    }
    if (!(sameMap(merge(d), merge(q.d), true) && sameMap(merge(c), merge(q.c), true)))
      return { id: q.id, d, c, truth: false };
  }
  return { id: q.id, d: q.d, c: q.c, truth: true };
}
function startOx() {
  oxs = { cards: smartPick(10).map(id => makeOx(QMAP[id])), i: 0, ok: 0, combo: 0, xp: 0, t0: Date.now(), results: [] };
  sess = { newBadges: [] };
  go('ox');
  renderOx();
  oxTimer = setInterval(() => {
    const t = document.getElementById('oxtime');
    if (t) t.textContent = ((Date.now() - oxs.t0) / 1000).toFixed(1) + '秒';
  }, 100);
}
function renderOx() {
  const card = oxs.cards[oxs.i],
    q = QMAP[card.id],
    cat = CMAP[q.cat];
  oxs.answered = false;
  newPage();
  view.innerHTML = `
    <div class="qhead"><div class="qtop"><button class="homebtn" data-act="home">🏠 ホーム</button>
      <div class="qtop-r">${oxs.combo >= 2 ? `<span class="combo">🔥${oxs.combo}</span>` : ''}<span class="timer" id="oxtime">${((Date.now() - oxs.t0) / 1000).toFixed(1)}秒</span><span class="prog">${oxs.i + 1} / ${oxs.cards.length}</span>${padBtnHTML()}</div></div>
    <div class="bar"><span style="width:${(oxs.i / oxs.cards.length) * 100}%"></span></div></div>
    <div class="card" id="oxcard">
      <div class="tags"><span class="tag ${cat.grp === '商業' ? 'g1' : 'g2'}">${cat.grp}簿記</span><span class="tag">${esc(cat.name)}</span></div>
      <p class="oxq">${esc(q.q)}</p>
      <p class="oxask">この仕訳は正しい？</p>
      ${jtable(card.d, card.c)}
    </div>
    <div id="oxfb"></div>
    <div class="oxbtns sticky" id="oxbtns">
      <button class="oxo" data-act="oxans" data-v="1">○<small>正しい</small></button>
      <button class="oxx" data-act="oxans" data-v="0">×<small>まちがい</small></button>
    </div>`;
}
function answerOx(choice) {
  if (oxs.answered) return;
  oxs.answered = true;
  const card = oxs.cards[oxs.i],
    q = QMAP[card.id],
    ok = choice === card.truth;
  oxs.results.push({ id: card.id, ok });
  S.ox.n++;
  if (ok) {
    S.ox.c++;
    oxs.ok++;
  }
  oxs.combo = ok ? oxs.combo + 1 : 0;
  if (oxs.combo > S.best.combo) S.best.combo = oxs.combo;
  const xp = ok ? 3 : 1;
  oxs.xp += xp;
  countToday();
  addXP(xp);
  checkBadges();
  document.getElementById('oxcard').classList.add(ok ? 'flash-ok' : 'flash-ng');
  const lastCard = oxs.i === oxs.cards.length - 1;
  if (ok && card.truth) {
    buzz(12);
    confetti(20);
    document.getElementById('oxfb').innerHTML =
      `<div class="verdict center" style="justify-content:center"><b style="color:var(--ok)">○ 正解！</b><span class="xpgain">+${xp} XP</span></div>`;
    document.getElementById('oxbtns').style.visibility = 'hidden';
    setTimeout(() => {
      if (celebQ.length) {
        flushCelebrate();
        showOxNext(lastCard);
      } else oxNext();
    }, 650);
    return;
  }
  if (ok) buzz(12);
  else {
    buzz([30, 50, 30]);
    document.getElementById('oxcard').classList.add('shake');
  }
  document.getElementById('oxfb').innerHTML = `
    <div class="card fb ${ok ? 'ok' : 'ng'}">
      <div class="verdict"><b>${ok ? '○ 正解！' : '× ざんねん'}</b><span class="xpgain">+${xp} XP</span></div>
      <p style="margin:0 0 4px;font-size:14px">${card.truth ? 'さっきの仕訳は<b>正しい</b>仕訳でした。' : 'さっきの仕訳は<b>まちがい</b>。正しくはこちら：'}</p>
      ${card.truth ? '' : jtable(q.d, q.c)}
      <div class="point"><span>💡 ポイント</span>${esc(EX[q.id].p)}</div>
    </div>`;
  showOxNext(lastCard);
  flushCelebrate();
}
function showOxNext(lastCard) {
  document.getElementById('oxbtns').outerHTML =
    `<div class="actions sticky" id="oxbtns"><button class="btn primary" data-act="oxnext">${lastCard ? '結果を見る' : '次へ →'}</button></div>`;
}
function oxNext() {
  if (oxs.i < oxs.cards.length - 1) {
    oxs.i++;
    renderOx();
    window.scrollTo(0, 0);
  } else oxDone();
}
function oxDone() {
  clearInterval(oxTimer);
  cur = 'done';
  setPadable(false);
  const n = oxs.cards.length,
    sec = (Date.now() - oxs.t0) / 1000;
  let best = '';
  if (oxs.ok === n) {
    if (!S.best.oxTime || sec < S.best.oxTime) {
      best = '<p style="margin:6px 0 0;font-weight:800;color:var(--gold)">🏁 全問正解の自己ベスト更新！</p>';
      S.best.oxTime = sec;
    }
    confetti(120);
  }
  save();
  const wrongCats = [...new Set(oxs.results.filter(r => !r.ok).map(r => QMAP[r.id].cat))];
  view.innerHTML = `
    <div class="card center">
      <p class="sub" style="margin:0">⚡ ○×スピードの結果</p>
      <div class="big">${oxs.ok} / ${n}</div>
      <p style="margin:0;font-weight:700">タイム ${sec.toFixed(1)}秒${S.best.oxTime ? `（全問正解ベスト ${S.best.oxTime.toFixed(1)}秒）` : ''}</p>
      ${best}
      <div class="gain"><div><b style="color:var(--violet)">+${oxs.xp}</b><span>XP</span></div><div><b>${S.days[todayKey()] || 0}/${S.set.goal}</b><span>今日の問題数</span></div></div>
    </div>
    ${wrongCats.length ? `<div class="card"><h2>📺 まちがえた単元を動画で復習</h2>${wrongCats.map(cid => `<p class="label" style="margin:8px 0 6px">${esc(CMAP[cid].name)}</p>${ytLinks(cid)}`).join('')}</div>` : ''}
    <button class="btn primary" data-act="ox">もう1回 ⚡</button>
    <button class="btn" data-act="smart">仕訳を書く練習（5問）</button>
    <button class="btn ghost" data-act="go" data-v="home">ホームへ戻る</button>`;
  window.scrollTo(0, 0);
  flushCelebrate();
}
