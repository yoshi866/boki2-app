// まちがい探し：問題やコードを直したあとに実行する（追加のインストールは不要）
//   node tests/check.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const errors = [];
const check = (ok, message) => { if (!ok) errors.push(message); };
const list = dir => fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map(f => `${dir}/${f}`.replace(/\\/g, '/')).filter(f => /\.(js|css)$/.test(f));

/* ---------- ファイル：全部が index.html から読み込まれているか、書きまちがいがないか ---------- */
const html = read('index.html');
const linked = [...html.matchAll(/(?:src|href)="((?:css|js)\/[^"]+)"/g)].map(m => m[1]);
const onDisk = [...list('css'), ...list('js')];
onDisk.filter(f => !linked.includes(f)).forEach(f => check(false, `${f} が index.html から読み込まれていません`));
linked.filter(f => !onDisk.includes(f)).forEach(f => check(false, `index.html にある ${f} が見つかりません`));
const scripts = linked.filter(f => f.endsWith('.js') && onDisk.includes(f));
try {
  // 全部つなげて文法を調べる（同じ名前の const / let が2つのファイルにあると、ここで見つかる）
  new vm.Script(scripts.map(read).join('\n'));
} catch (e) {
  check(false, `文法エラー：${e.message}`);
  scripts.forEach(f => { try { new vm.Script(read(f), { filename: f }); } catch (x) { check(false, `  → ${x.stack.split('\n')[0]} ${x.message}`); } });
}

/* ---------- ボタン：data-act="名前" と actions.js の対応 ---------- */
const code = html + scripts.map(read).join('\n');
const actions = [...read('js/actions.js').matchAll(/^ {2}(\w+): /gm)].map(m => m[1]);
new Set([...code.matchAll(/data-act="(\w+)"/g)].map(m => m[1])).forEach(a => check(actions.includes(a), `data-act="${a}" の処理が actions.js にありません`));
actions.filter((a, i) => actions.indexOf(a) !== i).forEach(a => check(false, `actions.js に ${a} が2つあります`));

/* ---------- 問題データ ---------- */
const data = {};
try {
  const src = scripts.filter(f => f.startsWith('js/data/')).map(read).join('\n');
  Object.assign(data, vm.runInNewContext(`${src}\n;({ QS, EX, CATS, EXAMS, KMAP, KTYPE })`));
} catch (e) {
  check(false, `問題データを読めません：${e.message}`);
}
const { QS = [], EX = {}, CATS = [], EXAMS = [], KMAP = {} } = data;
const sum = lines => lines.reduce((a, [, v]) => a + v, 0);
const unique = (items, what) => items.forEach((x, i) => check(items.indexOf(x) === i, `${what} ${x} が重なっています`));
unique(QS.map(q => q.id), '仕訳の id');
unique(EXAMS.map(x => x.id), '本試験形式の id');
QS.forEach(q => {
  check(CATS.some(c => c.id === q.cat), `${q.id}：分野 ${q.cat} が categories.js にありません`);
  check(sum(q.d) === sum(q.c), `${q.id}：借方合計 ${sum(q.d)} と貸方合計 ${sum(q.c)} が合いません`);
  check(EX[q.id], `${q.id}：explanations.js に解説がありません`);
  const answers = [...q.d, ...q.c].map(([a]) => a);
  answers.forEach(a => check(KMAP[a], `${q.id}：勘定科目「${a}」の分類が accounts.js にありません`));
  q.x.forEach(a => check(!answers.includes(a), `${q.id}：ひっかけ「${a}」が正解と重なっています`));
});
Object.keys(EX).forEach(id => check(QS.some(q => q.id === id), `explanations.js の ${id} に対応する問題がありません`));
EXAMS.forEach(x => {
  const boxes = [...x.sheet.matchAll(/\[\[([^\]:=]+)[^\]]*\]\]/g)].map(m => m[1]);
  unique(boxes, `${x.id}：解答欄`);
  boxes.forEach(k => check(k in x.ans, `${x.id}：解答欄 [[${k}]] の正解がありません`));
  Object.keys(x.ans).forEach(k => check(boxes.includes(k), `${x.id}：正解 ${k} の解答欄がありません`));
});

if (errors.length) {
  console.error(`✗ ${errors.length}件の問題が見つかりました\n` + errors.map(e => `  ・${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ 問題なし（ファイル ${linked.length}、ボタンの処理 ${actions.length}、仕訳 ${QS.length}問、本試験形式 ${EXAMS.length}題）`);
