/* =========================================================
   ホーム画面・仕訳のきほん
   ========================================================= */
/* ---------- ホーム ---------- */
function scopePool() {
  const s = S.set;
  if (s.scope === 'shogyo') return QS.filter(q => CMAP[q.cat].grp === '商業');
  if (s.scope === 'kogyo') return QS.filter(q => CMAP[q.cat].grp === '工業');
  if (s.scope === 'custom') return QS.filter(q => s.cats.includes(q.cat));
  return QS;
}
function greeting() {
  const h = new Date().getHours();
  const g = h < 5 ? '夜ふかしおつかれさま' : h < 11 ? 'おはようございます' : h < 18 ? 'こんにちは' : 'こんばんは';
  const done = S.days[todayKey()] || 0;
  const msg =
    done >= S.set.goal
      ? '今日の目標達成！🎉 余裕があればもう少しだけ'
      : done > 0
        ? `今日の目標まであと${S.set.goal - done}問`
        : pick(['1問だけでもOK。さっそくやってみよう', 'スキマ時間に1問どう？', '今日も仕訳を1つ覚えよう']);
  return { g, msg };
}
function ringSVG(val, max) {
  const r = 36,
    c = 2 * Math.PI * r,
    p = Math.min(val / max, 1);
  const col = val >= max ? 'var(--gold)' : 'var(--accent)';
  return `<svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--line)" stroke-width="8"/>
    <circle cx="42" cy="42" r="${r}" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/></svg>`;
}
function weekHTML() {
  const wd = '日月火水木金土',
    d = new Date();
  d.setDate(d.getDate() - 6);
  const days = Array.from({ length: 7 }, () => {
    const k = todayKey(d),
      o = { n: S.days[k] || 0, w: wd[d.getDay()] };
    d.setDate(d.getDate() + 1);
    return o;
  });
  const max = Math.max(S.set.goal, ...days.map(x => x.n));
  return `<div class="week">${days.map((x, i) => `<div class="${i === 6 ? 't' : ''}"><i class="${x.n >= S.set.goal ? 'goal' : x.n ? 'on' : ''}" style="height:${Math.max(4, (x.n / max) * 34)}px"></i><span>${x.w}</span></div>`).join('')}</div>`;
}
function renderHome() {
  const s = S.set,
    lv = lvInfo(S.xp),
    { g, msg } = greeting();
  const today = S.days[todayKey()] || 0,
    wr = wrongIds().length;
  let examHtml = '';
  if (s.exam) {
    const diff = Math.ceil((new Date(s.exam + 'T00:00:00') - new Date(todayKey() + 'T00:00:00')) / 86400000);
    if (diff >= 0)
      examHtml = `<div class="kpi"><b>${diff}<small style="font-size:11px">日</small></b><span>試験まで</span></div>`;
  }
  const poolN = scopePool().length;
  const catChips = ['商業', '工業']
    .map(
      gr =>
        `<div class="grp">${gr}簿記</div><div class="chips">${CATS.filter(c => c.grp === gr)
          .map(
            c =>
              `<button class="chip ${s.cats.includes(c.id) ? 'on' : ''}" data-act="cat" data-id="${c.id}">${esc(c.name)}</button>`
          )
          .join('')}</div>`
    )
    .join('');
  view.innerHTML = `
    <div class="hello"><div><p class="sub">${g}</p><h1>簿記2級 トレーニング</h1><p class="sub">${esc(msg)}</p></div></div>
    ${
      S.resume && S.resume.i < S.resume.ids.length
        ? `
    <div class="card resume">
      <div class="t"><b>▶ 続きから</b><span class="sub">${MODE_LABEL[S.resume.mode] || ''} ・ ${S.resume.i + 1}/${S.resume.ids.length}問目から</span></div>
      <button class="link" data-act="dropResume" aria-label="続きを破棄">✕</button>
      <button class="btn primary" data-act="resume">再開</button>
    </div>`
        : ''
    }
    ${
      S.seenIntro
        ? ''
        : `
    <div class="card intro">
      <h2>👋 はじめまして！</h2>
      <p style="margin:0 0 6px;font-size:14px">簿記2級の合格に向けて、3つの練習ができます。</p>
      <ol>
        <li><b>仕訳</b>：「サクッと5問」。勘定科目をタップして答える（第1問・第4問の対策）</li>
        <li><b>本試験形式</b>：計算問題を、問題用紙に手書きしながら解く。90分の模擬試験も</li>
        <li><b>教科書・過去問</b>：手持ちの問題を写真で取り込んで書き込む</li>
      </ol>
      <div class="actions"><button class="btn ghost" data-act="basics">仕訳のきほん</button><button class="btn primary" data-act="introOk">まずは仕訳を5問</button></div>
    </div>`
    }
    <div class="hgrid"><div class="hA">
    <div class="card lvcard" data-act="go" data-v="stats" role="button">
      <div class="lvbadge"><small>Lv.</small><b>${lv.lv}</b></div>
      <div class="lvbody"><div class="lvtitle">${esc(lv.title)}</div>
        <div class="xpbar"><span style="width:${(lv.cur / lv.need) * 100}%"></span></div>
        <div class="sub" style="font-size:11px">次のレベルまで ${lv.need - lv.cur} XP ・ バッジ ${Object.keys(S.badges).length}/${BADGES.length}</div></div>
    </div>
    <div class="card today">
      <div class="ring">${ringSVG(today, s.goal)}<div class="num"><b>${today}</b><span>/${s.goal}問</span></div></div>
      <div class="today-r">
        <div class="kpis">
          <div class="kpi"><b>🔥${streak()}<small style="font-size:11px">日</small></b><span>連続学習</span></div>
          <div class="kpi"><b>⭐${masteredCount()}</b><span>マスター</span></div>
          ${examHtml}
          ${(() => {
            const P = predict();
            return P.any
              ? `<div class="kpi" data-act="go" data-v="stats" role="button"><b class="r-${P.total >= 70 ? 'good' : P.total >= 60 ? 'mid' : 'bad'}">🎯${P.total}<small style="font-size:11px">点</small></b><span>予想得点</span></div>`
              : '';
          })()}
        </div>
        ${weekHTML()}
      </div>
    </div>
    </div><div class="hB">
    <button class="btn primary bigbtn" data-act="smart"><span class="ic">▶</span><span><b>サクッと5問</b><small>苦手・未学習・復習どきの問題からおすすめ</small></span></button>
    <button class="btn exbig" data-act="go" data-v="exams"><span class="ic">📝</span><span><b>本試験形式で解く</b><small>⏱ 90分の模擬試験・第2〜5問の形式・教科書や過去問の写真にも書き込める</small></span></button>
    <div id="lastdoc"></div>
    <div class="quick">
      <button data-act="ox"><span class="ic">⚡</span><b>○×スピード</b><small>10問・1タップで答える</small></button>
      <button data-act="one"><span class="ic">🎲</span><b>1問だけ</b><small>30秒でできる</small></button>
      <button data-act="review" ${wr ? '' : 'disabled'}>${wr ? `<span class="dot">${wr}</span>` : ''}<span class="ic">🔁</span><b>まちがい復習</b><small>${wr ? '正解するとリストから消える' : 'いまは0問'}</small></button>
      <button data-act="basics"><span class="ic">📖</span><b>仕訳のきほん</b><small>借方・貸方の決め方</small></button>
    </div>
    </div><div class="hC">
    <details class="card">
      <summary>📚 じっくり出題（範囲・問題数を選ぶ）</summary>
      <p class="label">出題範囲</p>
      <div class="seg">
        ${[
          ['all', 'すべて'],
          ['shogyo', '商業'],
          ['kogyo', '工業'],
          ['custom', '分野選択'],
        ]
          .map(([k, l]) => `<button class="${s.scope === k ? 'on' : ''}" data-act="scope" data-v="${k}">${l}</button>`)
          .join('')}
      </div>
      ${s.scope === 'custom' ? catChips : ''}
      <p class="label">問題数</p>
      <div class="seg">
        ${[
          [10, '10問'],
          [20, '20問'],
          [0, '全問'],
        ]
          .map(([k, l]) => `<button class="${s.count === k ? 'on' : ''}" data-act="count" data-v="${k}">${l}</button>`)
          .join('')}
      </div>
      <button class="btn primary" data-act="start" ${poolN ? '' : 'disabled'}>スタート（${poolN ? (s.count ? Math.min(s.count, poolN) : poolN) + '問' : '分野を選んでください'}）</button>
    </details>
    </div></div>
    <p class="note">学習記録はこの端末のブラウザ内に保存されます</p>`;
  DB.docs()
    .then(async ds => {
      const box = document.getElementById('lastdoc'),
        d = ds.sort((a, b) => (b.opened || b.ts) - (a.opened || a.ts))[0];
      if (!box || !d) return;
      const pos = await DB.ink(d.id + ':pos').catch(() => null);
      box.innerHTML = `<button class="btn docbig" data-act="lastdoc" data-id="${d.id}"><span class="ic">📖</span><span><b>${esc(d.name)}</b><small>教科書・問題集の続き${pos && pos.n != null ? `（問題 ${pos.n}）` : ''}</small></span><i>›</i></button>`;
    })
    .catch(() => {});
  if (sessionStorage.getItem('openDetails')) {
    view.querySelector('details').open = true;
    sessionStorage.removeItem('openDetails');
  }
}

/* ---------- 仕訳のきほん ---------- */
function showBasics() {
  openModal(`
    <h2>📖 仕訳のきほん</h2>
    <p style="margin:0;font-size:14px">仕訳は「<b>何が増えた？減った？</b>」を、左（借方）と右（貸方）に書き分けるだけ。</p>
    <table class="basics"><tr><th>借方（左）に書く</th><th>貸方（右）に書く</th></tr>
      <tr><td>資産が<b>増えた</b></td><td>資産が<b>減った</b></td></tr>
      <tr><td>負債が減った</td><td>負債が<b>増えた</b></td></tr>
      <tr><td>純資産が減った</td><td>純資産が<b>増えた</b></td></tr>
      <tr><td>費用が<b>発生</b></td><td>収益が<b>発生</b></td></tr></table>
    <div class="point"><span>💡 覚え方</span>資産・費用は「左」がふるさと。負債・純資産・収益は「右」がふるさと。ふるさと側に書けば増加、反対側なら減少です。</div>
    <p class="label" style="margin-top:12px">迷ったときの3ステップ</p>
    <ol class="help"><li>取引で動いた勘定科目を2つ以上見つける</li><li>それぞれ 資産／負債／純資産／収益／費用 のどれか考える</li><li>増えたか減ったかで、左右を決める</li></ol>
    <p class="sub" style="margin:10px 0 14px">最後に「借方の合計 ＝ 貸方の合計」になっているか確認しよう。</p>
    <button class="btn primary" data-act="closeModal">とじる</button>`);
}
