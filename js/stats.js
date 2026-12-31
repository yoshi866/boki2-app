/* =========================================================
   予想得点・成績画面
   ========================================================= */
/* ---------- 予想得点（いまの実力で本試験を受けたら何点か） ---------- */
function jRate(g) {
  const qs = QS.filter(q => CMAP[q.cat].grp === g);
  let learned = 0,
    ok = 0;
  qs.forEach(q => {
    const r = S.rec[q.id];
    if (r) {
      learned++;
      if (r.last !== false) ok++;
    }
  });
  return { rate: learned ? ok / learned : null, learned, total: qs.length };
}
function exRate(part) {
  const ps = EXAMS.filter(p => p.part === part && S.exr && S.exr[p.id]);
  if (!ps.length) return { rate: null, n: 0, total: EXAMS.filter(p => p.part === part).length };
  return {
    rate: ps.reduce((a, p) => a + S.exr[p.id].last / exTotal(p), 0) / ps.length,
    n: ps.length,
    total: EXAMS.filter(p => p.part === part).length,
  };
}
function predict() {
  const js = jRate('商業'),
    jk = jRate('工業'),
    e2 = exRate('第2問'),
    e3 = exRate('第3問'),
    e4 = exRate('第4問(2)'),
    e5 = exRate('第5問');
  const pt = (r, full) => (r.rate === null ? 0 : Math.round(r.rate * full));
  const rows = [
    {
      n: '第1問',
      d: '仕訳（商業）',
      full: 20,
      pts: pt(js, 20),
      none: js.rate === null,
      note: `学習 ${js.learned}/${js.total}問`,
      act: 'smart',
    },
    {
      n: '第2問',
      d: '個別論点・連結など',
      full: 20,
      pts: pt(e2, 20),
      none: e2.rate === null,
      note: `${e2.n}/${e2.total}題`,
      act: 'exams',
    },
    {
      n: '第3問',
      d: '財務諸表の作成',
      full: 20,
      pts: pt(e3, 20),
      none: e3.rate === null,
      note: `${e3.n}/${e3.total}題`,
      act: 'exams',
    },
    {
      n: '第4問',
      d: '工業 仕訳＋計算',
      full: 28,
      pts: pt(jk, 12) + pt(e4, 16),
      none: jk.rate === null && e4.rate === null,
      part: jk.rate === null || e4.rate === null,
      note: `仕訳 ${jk.learned}/${jk.total}問・計算 ${e4.n}/${e4.total}題`,
      act: jk.rate === null ? 'smart' : 'exams',
    },
    {
      n: '第5問',
      d: '標準原価・CVPなど',
      full: 12,
      pts: pt(e5, 12),
      none: e5.rate === null,
      note: `${e5.n}/${e5.total}題`,
      act: 'exams',
    },
  ];
  const total = rows.reduce((a, r) => a + r.pts, 0),
    none = rows.filter(r => r.none || r.part).length;
  const lowCov = js.learned < js.total * 0.5 || jk.learned < jk.total * 0.5;
  const weak = rows.slice().sort((a, b) => a.pts / a.full - b.pts / b.full)[0];
  return { rows, total, none, lowCov, weak, any: rows.some(r => !r.none) };
}
function predictHTML() {
  const P = predict(),
    last = (S.mock || []).slice(-1)[0];
  return `<div class="card pred"><h2>🎯 予想得点　<b class="big2 r-${P.total >= 70 ? 'good' : P.total >= 60 ? 'mid' : 'bad'}">${P.total}</b><span class="sub">/100点（合格70点）</span></h2>
    ${P.rows
      .map(
        r => `<div class="prow"><span class="pn"><b>${r.n}</b><small>${r.d}</small></span>
      <span class="meter"><span class="bg-${rateClass(Math.round((r.pts / r.full) * 100))}" style="width:${(r.pts / r.full) * 100}%"></span><i style="left:70%"></i></span>
      <span class="pp">${r.none ? '<span class="sub">未挑戦</span>' : `<b>${r.pts}</b>/${r.full}`}</span></div>
      <p class="pnote">${r.note}${r.part && !r.none ? '（一部未挑戦）' : ''}</p>`
      )
      .join('')}
    <p class="sub" style="margin:8px 0 0">${P.none ? `未挑戦の大問は0点で計算しています。` : ''}${P.lowCov ? '仕訳はまだ学習した問題が半分未満なので、予想は参考程度に。' : ''}各問題の<b>最新の結果</b>から計算しています。${last ? `直近の模擬試験は <b>${last.score}点</b>。` : ''}</p>
    ${P.any ? `<button class="btn primary" style="margin-top:10px" data-act="${P.weak.act === 'smart' ? 'smart' : 'go'}" data-v="exams">いちばん伸ばせる ${P.weak.n}（${P.weak.d}）を練習</button>` : `<button class="btn primary" style="margin-top:10px" data-act="go" data-v="exams">模擬試験・本試験形式に挑戦</button>`}
  </div>`;
}

/* ---------- 成績 ---------- */
function catStats(cid) {
  const qs = QS.filter(q => q.cat === cid);
  let n = 0,
    c = 0,
    learned = 0,
    wrong = 0,
    master = 0;
  qs.forEach(q => {
    const r = S.rec[q.id];
    if (r) {
      n += r.n;
      c += r.c;
      learned++;
      if (r.last === false) wrong++;
    }
    if (stars(q.id) >= 3) master++;
  });
  return { total: qs.length, n, c, learned, wrong, master, rate: n ? Math.round((c / n) * 100) : null };
}
function renderStats() {
  let tot = 0,
    ok = 0;
  Object.entries(S.rec).forEach(([id, r]) => {
    if (QMAP[id]) {
      tot += r.n;
      ok += r.c;
    }
  });
  const lv = lvInfo(S.xp);
  const groups = ['商業', '工業']
    .map(g => {
      const rows = CATS.filter(c => c.grp === g)
        .map(c => {
          const s = catStats(c.id),
            rc = rateClass(s.rate);
          return `<div class="cat">
        <div class="cat-h"><b>${esc(c.name)}</b><span class="rate r-${rc}">${s.rate === null ? '未学習' : s.rate + '%'}</span></div>
        <div class="meter"><span class="bg-${rc}" style="width:${s.rate || 0}%"></span></div>
        <div class="cat-f"><span>学習 ${s.learned}/${s.total}問・⭐${s.master}${s.wrong ? `・<span class="r-bad">要復習 ${s.wrong}</span>` : ''}</span>
        <span style="display:flex;gap:6px;flex:0 0 auto"><a class="mini" style="border-color:var(--yt);color:var(--yt)" href="${ytUrl(c.yt[0])}" target="_blank" rel="noopener">動画</a><button class="mini" data-act="catstart" data-id="${c.id}">解く</button></span></div>
      </div>`;
        })
        .join('');
      let gn = 0,
        gc = 0;
      CATS.filter(c => c.grp === g).forEach(c => {
        const s = catStats(c.id);
        gn += s.n;
        gc += s.c;
      });
      return `<div class="card"><h2>${g}簿記 <span class="sub" style="font-weight:400">${gn ? `正答率 ${Math.round((gc / gn) * 100)}%` : ''}</span></h2>${rows}</div>`;
    })
    .join('');
  const weak = CATS.map(c => ({ c, s: catStats(c.id) }))
    .filter(o => o.s.n >= 3 && o.s.rate < 80)
    .sort((a, b) => a.s.rate - b.s.rate)
    .slice(0, 3);
  view.innerHTML = `
    <h1>成績</h1>
    <div class="hgrid" style="margin-top:10px"><div class="hA">${predictHTML()}
    <div class="card lvcard">
      <div class="lvbadge"><small>Lv.</small><b>${lv.lv}</b></div>
      <div class="lvbody"><div class="lvtitle">${esc(lv.title)}</div>
        <div class="xpbar"><span style="width:${(lv.cur / lv.need) * 100}%"></span></div>
        <div class="sub" style="font-size:11px">累計 ${S.xp} XP ・ 次のレベルまで ${lv.need - lv.cur} XP</div></div>
    </div>
    <div class="hero">
      <div class="stat"><b>${tot}</b><span>仕訳の回答</span></div>
      <div class="stat"><b>${tot ? Math.round((ok / tot) * 100) + '%' : '-'}</b><span>正答率</span></div>
      <div class="stat"><b>⭐${masteredCount()}<small style="font-size:11px">/${QS.length}</small></b><span>マスター</span></div>
      <div class="stat"><b>${S.ox.n ? Math.round((S.ox.c / S.ox.n) * 100) + '%' : '-'}</b><span>○×正答率</span></div>
    </div>
    <div class="card"><h2>🏅 バッジ <span class="sub" style="font-weight:400">${Object.keys(S.badges).length}/${BADGES.length}</span></h2>
      <div class="badges">${BADGES.map(b => `<div class="badge ${S.badges[b.id] ? 'on' : ''}" data-act="badge" data-id="${b.id}"><i>${b.i}</i>${esc(b.n)}</div>`).join('')}</div></div>
    ${weak.length ? `<div class="card"><h2>苦手な分野</h2>${weak.map(o => `<div class="cat-f" style="padding:4px 0;font-size:14px"><span>${esc(o.c.name)}　<b class="r-${rateClass(o.s.rate)}">${o.s.rate}%</b></span><button class="mini" data-act="catstart" data-id="${o.c.id}">解く</button></div>`).join('')}</div>` : ''}
    </div><div class="hB">${groups}</div></div>
    <p class="note">⭐＝3回連続正解でマスター。正答率＝正解した回数÷回答した回数</p>`;
}
