/* =========================================================
   電卓
   ========================================================= */
const CK = [
  ['MC', 'fn'],
  ['MR', 'fn'],
  ['M−', 'fn'],
  ['M＋', 'fn'],
  ['C', 'fn cl'],
  ['←', 'fn'],
  ['%', 'fn'],
  ['÷', 'op'],
  ['7'],
  ['8'],
  ['9'],
  ['×', 'op'],
  ['4'],
  ['5'],
  ['6'],
  ['−', 'op'],
  ['1'],
  ['2'],
  ['3'],
  ['＋', 'op'],
  ['0'],
  ['00'],
  ['.'],
  ['=', 'eq'],
];
function calcHTML() {
  return `<div class="calcui" id="padCalc"><div class="cdisp"><div class="cl"><span class="cm" id="cmem"></span><span id="cexpr"></span>
    <button class="mini cins" data-act="calcins">→ 解答欄へ</button></div><b id="cval">0</b></div>
    <div class="ctape" id="ctape"></div>
    <div class="ckeys">${CK.map(([k, c]) => `<button class="ck ${c || ''}" data-act="ck" data-k="${k}">${k}</button>`).join('')}</div></div>`;
}
const CS = { acc: null, op: null, cur: '0', fresh: true, rec: false, mem: 0, err: false, tape: [] };
const cfix = x => Number(Number(x).toPrecision(12));
const cfmt = x => {
  if (!isFinite(x)) return 'E';
  return cfix(x).toLocaleString('ja-JP', { maximumFractionDigits: 8 });
};
function cshow() {
  const cur = CS.cur,
    [i, d] = cur.split('.');
  const main = CS.err
    ? 'E'
    : CS.fresh && CS.acc !== null && CS.op
      ? cfmt(CS.acc)
      : Number(i).toLocaleString('ja-JP') + (cur.includes('.') ? '.' + (d || '') : '');
  document.getElementById('cval').textContent = cur.startsWith('-') && !CS.fresh ? '-' + main.replace('-', '') : main;
  document.getElementById('cexpr').textContent = CS.op && CS.acc !== null ? `${cfmt(CS.acc)} ${CS.op}` : '';
  document.getElementById('cmem').textContent = CS.mem ? 'M' : '';
  document.getElementById('ctape').innerHTML = CS.tape
    .slice(-5)
    .map(t => `<div>${esc(t)}</div>`)
    .join('');
  const tp = document.getElementById('ctape');
  tp.scrollTop = tp.scrollHeight;
}
function capply(a, op, b) {
  return op === '＋' ? a + b : op === '−' ? a - b : op === '×' ? a * b : b === 0 ? NaN : a / b;
}
function cequal(b) {
  const res = cfix(capply(CS.acc, CS.op, b));
  CS.tape.push(`${cfmt(CS.acc)} ${CS.op} ${cfmt(b)} = ${cfmt(res)}`);
  if (!isFinite(res)) {
    CS.err = true;
    CS.acc = null;
    CS.op = null;
    CS.cur = '0';
    CS.fresh = true;
    return;
  }
  CS.cur = String(res);
  CS.acc = null;
  CS.op = null;
  CS.fresh = true;
}
function calcKey(k) {
  if (CS.err && k !== 'C') return;
  const num = () => Number(CS.cur),
    rec = CS.rec;
  CS.rec = false;
  if (/^\d+$/.test(k)) {
    if (CS.fresh || rec) {
      CS.cur = k === '00' ? '0' : k;
      CS.fresh = false;
    } else if (CS.cur.replace(/[-.]/g, '').length < 12) CS.cur = CS.cur === '0' ? (k === '00' ? '0' : k) : CS.cur + k;
  } else if (k === '.') {
    if (CS.fresh || rec) {
      CS.cur = '0.';
      CS.fresh = false;
    } else if (!CS.cur.includes('.')) CS.cur += '.';
  } else if (['＋', '−', '×', '÷'].includes(k)) {
    if (CS.op && !CS.fresh) {
      cequal(num());
      if (CS.err) return cshow();
    }
    if (CS.acc === null) CS.acc = num();
    CS.op = k;
    CS.fresh = true;
  } else if (k === '=') {
    if (CS.op) cequal(CS.fresh ? CS.acc : num());
  } else if (k === '%') {
    if (CS.op) {
      const b = CS.op === '＋' || CS.op === '−' ? (CS.acc * num()) / 100 : num() / 100;
      cequal(b);
    } else {
      CS.cur = String(cfix(num() / 100));
      CS.fresh = true;
    }
  } else if (k === 'C') {
    Object.assign(CS, { acc: null, op: null, cur: '0', fresh: true, err: false });
  } else if (k === '←') {
    if (!CS.fresh && !rec) {
      CS.cur = CS.cur.length > 1 ? CS.cur.slice(0, -1) : '0';
      if (CS.cur === '-') CS.cur = '0';
    }
  } else if (k === 'MC') CS.mem = 0;
  else if (k === 'MR') {
    CS.cur = String(CS.mem);
    CS.fresh = false;
    CS.rec = true;
  } else if (k === 'M＋' || k === 'M−') {
    if (CS.op && !CS.fresh) cequal(num());
    const v = CS.fresh && CS.acc !== null && CS.op ? CS.acc : num();
    CS.mem = cfix(CS.mem + (k === 'M＋' ? v : -v));
    CS.fresh = true;
  }
  cshow();
  buzz(5);
}
let lastAnsInput = null;
document.addEventListener('focusin', e => {
  if (e.target.matches?.('.exin, .jamt, .amt')) lastAnsInput = e.target;
});
function calcInsert() {
  const el = lastAnsInput;
  if (!el || !document.contains(el) || el.disabled) {
    toast('先に解答欄（⌨️ 入力モード）や金額欄をタップしてから押してください');
    return;
  }
  const v = CS.fresh && CS.acc !== null && CS.op ? CS.acc : Number(CS.cur);
  el.value = Number.isInteger(v) ? v.toLocaleString('ja-JP') : String(v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  toast(`${el.value} を入れました`);
}
document.addEventListener('keydown', e => {
  const b = document.body.classList;
  if (
    !b.contains('pad-calc') ||
    !b.contains('pad-on') ||
    !b.contains('padable') ||
    e.target.matches?.('input, select, textarea') ||
    e.metaKey ||
    e.ctrlKey
  )
    return;
  const map = {
    '+': '＋',
    '-': '−',
    '*': '×',
    '/': '÷',
    Enter: '=',
    '=': '=',
    Backspace: '←',
    Escape: 'C',
    Delete: 'C',
    '%': '%',
    '.': '.',
  };
  const k = /^\d$/.test(e.key) ? e.key : map[e.key];
  if (k) {
    e.preventDefault();
    calcKey(k);
  }
});
