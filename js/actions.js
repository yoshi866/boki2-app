/* =========================================================
   ボタン操作：HTML の data-act="名前" を押すと、ここの同じ名前の処理が動く
   ========================================================= */
const ACT = {
  /* ---------- 画面の移動・ホーム・設定 ---------- */
  go: b => go(b.dataset.v),
  home: () => {
    if (cur === 'exsheet' && ex?.mode === 'mock' && !ex.graded) {
      if (!confirm('模擬試験を中断しますか？（「続きから」で再開できます）')) return;
      clearTimeout(mockTimer);
      saveMockState();
      go('exams');
      toast('途中まで保存しました');
      return;
    }
    if (cur === 'exsheet') {
      if (
        ex &&
        !ex.saved &&
        (INKS.sheet?.strokes.length || ex.graded) &&
        !confirm('一覧に戻りますか？（この問題の書き込みは消えます）')
      )
        return;
      go('exams');
      return;
    }
    if (cur === 'doc') {
      go('exams');
      return;
    }
    leaveToHome();
  },
  scope: b => {
    S.set.scope = b.dataset.v;
    save();
    sessionStorage.setItem('openDetails', '1');
    renderHome();
  },
  count: b => {
    S.set.count = Number(b.dataset.v);
    save();
    sessionStorage.setItem('openDetails', '1');
    renderHome();
  },
  cat: b => {
    const id = b.dataset.id,
      a = S.set.cats;
    S.set.cats = a.includes(id) ? a.filter(x => x !== id) : [...a, id];
    save();
    sessionStorage.setItem('openDetails', '1');
    renderHome();
  },
  goal: b => {
    S.set.goal = Number(b.dataset.v);
    save();
    renderSettings();
    toast(`1日の目標を${S.set.goal}問にしました`);
  },
  basics: () => showBasics(),
  introOk: () => {
    S.seenIntro = true;
    save();
    ACT.smart();
  },
  closeModal: () => closeModal(),
  closeCeleb: () => closeCeleb(),
  badge: b => {
    const x = BADGES.find(y => y.id === b.dataset.id);
    toast(`${x.i} ${x.n}：${x.d}${S.badges[x.id] ? '（獲得済み）' : ''}`);
  },
  resume: () => resumeSession(),
  dropResume: () => {
    if (confirm('途中の問題を破棄しますか？（回答済みの記録は残ります）')) {
      delete S.resume;
      save();
      renderHome();
    }
  },
  export: () => {
    document.getElementById('exp').innerHTML =
      `<textarea readonly id="expText" style="margin-top:10px">${esc(JSON.stringify(S))}</textarea>
      <button class="btn primary" data-act="copy" style="margin-top:6px">コピーする</button>
      <p class="sub" style="margin:6px 0 10px">コピーした文字列をメモアプリなどに貼り付けて保存してください。</p>`;
  },
  copy: () => {
    const t = document.getElementById('expText');
    const done = () => toast('コピーしました');
    if (navigator.clipboard && window.isSecureContext)
      navigator.clipboard.writeText(t.value).then(done, () => {
        t.select();
        document.execCommand('copy');
        done();
      });
    else {
      t.select();
      document.execCommand('copy');
      done();
    }
  },
  import: () => {
    document.getElementById('imp').innerHTML =
      `<textarea id="impText" placeholder="バックアップの文字列を貼り付け" style="margin-top:10px"></textarea>
      <button class="btn primary" data-act="doimport" style="margin-top:6px">この内容で復元する</button>`;
  },
  doimport: () => {
    try {
      const s = JSON.parse(document.getElementById('impText').value);
      if (!s || typeof s.rec !== 'object') throw 0;
      if (!confirm('現在の記録を上書きして復元します。よろしいですか？')) return;
      localStorage.setItem(KEY, JSON.stringify(s));
      S = load();
      save();
      toast('復元しました');
      go('home');
    } catch (e) {
      toast('文字列の形式が正しくありません');
    }
  },
  reset: () => {
    if (!confirm('学習記録（XP・バッジを含む）をすべて消去します。元に戻せません。よろしいですか？')) return;
    const set = S.set;
    S = defaults();
    S.set = set;
    S.seenIntro = true;
    save();
    toast('記録を消去しました');
    go('home');
  },

  /* ---------- 仕訳の出題（quiz.js） ---------- */
  smart: () => {
    if (!S.seenIntro) {
      S.seenIntro = true;
      save();
    }
    startSession(smartPick(5), 'smart');
  },
  one: () => startSession(smartPick(1), 'one'),
  start: () => {
    const ids = shuffle(scopePool().map(q => q.id));
    startSession(S.set.count ? ids.slice(0, S.set.count) : ids, 'random');
  },
  review: () => startSession(shuffle(wrongIds()), 'review'),
  catstart: b => {
    const pool = QS.filter(q => q.cat === b.dataset.id);
    startSession(smartPick(S.set.count || pool.length, pool), 'cat', { catId: b.dataset.id });
  },
  amtchip: b => fillAmount(Number(b.dataset.v)),
  chip: b => fillChip(b.dataset.acc),
  pickrow: b => {
    if (!sess.done) setActive(b.closest('.row'));
  },
  addrow: b => {
    if (sess.done) return;
    const rows = b.previousElementSibling;
    rows.insertAdjacentHTML('beforeend', rowHTML());
    setActive(rows.lastElementChild);
  },
  delrow: b => {
    if (sess.done) return;
    const row = b.closest('.row'),
      rows = row.parentElement;
    if (rows.children.length > 1) {
      const wasActive = row === sess.active;
      row.remove();
      if (wasActive) setActive(firstEmpty('d') || firstEmpty('c'));
    } else {
      delete row.dataset.acc;
      const ab = row.querySelector('.accbtn');
      ab.textContent = '勘定科目';
      ab.classList.add('empty');
      const a = row.querySelector('.amt');
      if (a) a.value = '';
      setActive(row);
    }
  },
  hint: () => showHint(),
  submit: () => grade(false),
  giveup: () => grade(true),
  next: () => next(),
  retry: () => startSession(shuffle(sess.wrong), 'review'),
  again: () => {
    const m = sess.mode;
    if (m === 'review') return wrongIds().length ? ACT.review() : ACT.smart();
    if (m === 'random') return ACT.start();
    if (m === 'cat') return ACT.catstart({ dataset: { id: sess.catId } });
    ACT.smart();
  },

  /* ---------- ○×スピード（ox.js） ---------- */
  ox: () => startOx(),
  oxans: b => answerOx(b.dataset.v === '1'),
  oxnext: () => oxNext(),

  /* ---------- 手書き・計算メモ・電卓（ink.js / pad.js / calc.js） ---------- */
  ink: b => inkOp(b.closest('.inkbar').dataset.ink, b.dataset.op),
  finger: () => {
    S.set.finger = !S.set.finger;
    save();
    Object.values(INKS).forEach(k => k.syncTouch());
    document.querySelectorAll('.fingerbtn').forEach(x => x.classList.toggle('on', S.set.finger));
    toast(
      S.set.finger ? '指で書けます（そのあいだ用紙はスクロールしません）' : '指はスクロール、書くのは Apple Pencil'
    );
  },
  pad: () => {
    const k = padKey();
    S.set[k] = !S.set[k];
    save();
    document.body.classList.toggle('pad-on', S.set[k]);
    if (S.set[k] && !S.seenPadTip) {
      S.seenPadTip = true;
      save();
      toast('パネル上のタブで「メモ・電卓・問題・解答」を切り替えられます');
    }
    document.querySelectorAll('.padbtn').forEach(x => x.classList.toggle('on', S.set[k]));
  },
  padside: () => setPadSide(!S.set.padLeft),
  padsideSet: b => {
    setPadSide(b.dataset.v === 'left');
    renderSettings();
  },
  padtab: b => setPadTab(b.dataset.v),
  padsize: () => setPadTall(!document.body.classList.contains('pad-tall')),
  padzoom: () => setZoom(),
  ck: b => calcKey(b.dataset.k),
  calcins: () => calcInsert(),

  /* ---------- 本試験形式・模擬試験（exam.js） ---------- */
  exopen: b => startExam(b.dataset.id),
  exinput: b => setExInput(b.dataset.v),
  chs: b => chooseEx(b),
  exgrade: () => gradeExam(),
  mark: b => markEx(b),
  markrest: () => {
    Object.keys(ex.akeys).forEach(k => {
      if (ex.mk[k] === undefined) ex.mk[k] = true;
    });
    paintMarks();
    updateExScore();
  },
  msec: b => showSec(+b.dataset.v),
  mockstart: async () => {
    const st = await DB.ink('mock:state').catch(() => null);
    if (st && !confirm('途中の模擬試験があります。破棄して新しく始めますか？')) return;
    startMock();
  },
  mockresume: () => resumeMock(),
  exsave: () => saveExam(),
  exagain: () => (ex.mode === 'mock' ? startMock() : startExam(ex.cfg.id)),
  exlist: () => go('exams'),

  /* ---------- 取り込んだ問題セット（docs-view.js / docs-store.js / docs-share.js） ---------- */
  docopen: b => openDoc(b.dataset.id),
  lastdoc: b => openDoc(b.dataset.id),
  docdel: b => delDoc(b.dataset.id),
  docshare: b => shareDoc(b.dataset.id),
  tomydocs: () => document.getElementById('mydocs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
  docsort: async () => {
    if (!docv) return;
    const d = await DB.doc(docv.id);
    d.sortBm = !d.sortBm;
    d.manual = !d.sortBm && d.pages.some(p => p.o != null);
    await DB.putDoc(d);
    toast(
      d.sortBm
        ? '問題番号の順に並べて表示します'
        : d.manual
          ? '「写真の整理」の順に表示します'
          : '取り込んだ順に表示します'
    );
    bmr = null;
    closeModal();
    openDoc(docv.id, { q: docv.qi });
  },
  docans: () => showAnswers(),
  docprob: () => openPad('prob'),
  docq: b => docGo(+b.dataset.v),
  docbad: () => docNextBad(),
  docfilter: () => toggleDocFilter(),
  pmark: b => markPage(b),
  pclear: () => clearPage(),

  /* ---------- 写真の取り込み（docs-import.js） ---------- */
  wiznew0: () => openWizard(null, null),
  wiznew: () => docv && openWizard(docv.id, null),
  wizadd: () => docv && openWizard(docv.id, docv.qi),
  wizmode: b => {
    document.getElementById('wiz-one').hidden = b.dataset.v !== 'one';
    document.getElementById('wiz-bulk').hidden = b.dataset.v !== 'bulk';
    b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  },
  wizsplit: b => {
    if (!wiz) return;
    wiz.split = b.dataset.v;
    b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelector('[data-act=wizgo]').textContent =
      wiz.split === 'page' ? '次へ（問題ごとに分ける）' : '取り込む';
  },
  wizgroup: b => {
    wiz.group = +b.dataset.v;
    b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    bulkPreview();
  },
  wizgo: () => {
    if (!wiz) return;
    const f = wiz.files;
    if (wiz.q == null) return wizKind();
    if (!f.prob.length && !f.sheet.length && !f.ans.length) {
      toast('写真を選んでください');
      return;
    }
    wizImport([f]);
  },
  wizbulk: () => {
    if (!wiz || !wiz.bulk.length) return;
    const g = wiz.group,
      roles = BULK_ROLES[g],
      groups = [];
    wiz.bulk.forEach((file, i) => {
      const gi = Math.floor(i / g);
      (groups[gi] = groups[gi] || { prob: [], sheet: [], ans: [] })[roles[i % g]].push(file);
    });
    wizImport(groups);
  },
  revtog: b => {
    const i = +b.dataset.i;
    if (!rev || i === 0) return;
    const p = rev.roles[b.dataset.r][i];
    p.cont = !p.cont;
    revRender();
    buzz(6);
  },
  revall: b => {
    if (!rev) return;
    const v = b.dataset.v === '1';
    Object.values(rev.roles).forEach(a => a.forEach((p, i) => (p.cont = v && i > 0)));
    revRender();
  },
  revsave: () => revSave(),
  revcancel: () => {
    if (confirm('取り込みをやめますか？（選んだ写真は取り込まれません）')) {
      rev = null;
      closeModal();
    }
  },
  ezkind: b => ezKind(b),
  ezsave: () => ezSave(),
  ezcancel: () => {
    if (confirm('取り込みをやめますか？（選んだ写真は取り込まれません）')) {
      ez = null;
      closeModal();
    }
  },

  /* ---------- 写真の整理（docs-organize.js） ---------- */
  organize: () => openOrganizer(),
  orgsel: b => {
    if (!org) return;
    const k = b.dataset.k;
    if (org.move) {
      const p = org.list.find(v => orgKey(v) === k);
      if (org.sel.includes(k)) toast('ほかの写真をタップしてください');
      else orgInsert(p.role, p);
      return;
    }
    org.sel = org.sel.includes(k) ? org.sel.filter(v => v !== k) : [...org.sel, k];
    orgRender();
    buzz(6);
  },
  orgrole: b => org && orgRole(b.dataset.r),
  orgstep: b => org && orgStep(+b.dataset.v),
  orgmove: () => {
    if (org) {
      org.move = !org.move;
      orgRender();
    }
  },
  orgend: b => org && orgInsert(b.dataset.r, null),
  orgsort: b => {
    if (!org) return;
    orgPush();
    const r = b.dataset.r,
      l = orgSorted(org.list.filter(p => p.role === r && !p.del));
    org.list = ROLES.flatMap(q =>
      q === r ? [...l, ...org.list.filter(p => p.role === r && p.del)] : org.list.filter(p => p.role === q)
    );
    orgRender();
  },
  orgrot: () => org && orgRot(),
  orgzoom: () => org && orgZoom(),
  orgdel: () => org && orgDel(),
  orgundo: () => org && orgUndo(),
  orgclear: () => {
    if (org) {
      org.sel = [];
      orgRender();
    }
  },
  orgcancel: () => {
    if (!org || (org.hist.length && !confirm('変更をやめて、元の並びに戻しますか？'))) return;
    org = null;
    closeModal();
  },
  orgdone: () => orgDone(),

  /* ---------- 問題番号のしおり・番号チェック（number-marks.js / number-review.js） ---------- */
  bmstep: b => bmStep(+b.dataset.v),
  bmtoggle: () => bmToggle(),
  bmadd: (b, e) => bmAdd(b, e),
  bmedit: b => bmEdit(b),
  bmauto: () => bmAuto(),
  pgdel: b => delPage(b),
  bmreview: () => {
    bmr = null;
    bmReview();
  },
  bmrfilter: b => {
    if (bmr) {
      bmr.filter = b.dataset.v;
      bmrRender();
    }
  },
  bmrsel: b => bmrSelect(b.dataset.id),
  bmrkey: b => bmrKey(b.dataset.k),
  bmrclose: () => bmrClose(),
  bmrpage: () => {
    bmrClose();
    bmToggle(true);
  },
  bmradd: b => bmrAdd(b.dataset.pane, +b.dataset.n),
  bmrenum: b => bmRenum(b.dataset.pane),
};
