// 簿記2級 トレーニング：オフライン対応
//
// アプリは index.html と、そこから読み込む css / js の複数のファイルでできている。
// 新しい版と古い版のファイルが混ざると動かなくなるので、
//   ・画面を開くたびに全部のファイルを取りにいき、全部そろったときだけ、保存してある版と入れかえる
//   ・ひとつでも取れなければ（つながらない・電波が弱くて時間切れ）、保存してある版をそのまま使う
// ファイルの一覧は index.html から自動で読み取るので、ここに書き足す必要はない。
const CACHE = 'boki2-v1';
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/';
const PAGE = new URL('./', self.registration.scope).href;
const WAIT = 8000; // 画面を開くとき、最新版をここまで待つ（ミリ秒）。すぎたら保存してある版で開く
const EXTRA = ['icon-180.png', 'manifest.webmanifest'];

// 最後まで受け取り終えてから返す（途中で通信が切れたファイルを保存しないため）
async function fresh(url, signal) {
  const res = await fetch(url, { cache: 'no-cache', signal });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const body = await res.arrayBuffer();
  return new Response(body, { headers: { 'Content-Type': res.headers.get('Content-Type') || '' } });
}

// 全部のファイルを最新版にする。1つでも失敗したら、保存してある版には手をつけない
async function update(signal) {
  const page = await fresh(PAGE, signal);
  const html = await page.clone().text();
  const files = [...html.matchAll(/(?:src|href)="((?:css|js)\/[^"]+)"/g)].map(m => m[1]);
  const urls = [...files, ...EXTRA].map(f => new URL(f, PAGE).href);
  const got = await Promise.all(urls.map(u => fresh(u, signal)));
  const cache = await caches.open(CACHE);
  await Promise.all([cache.put(PAGE, page), ...urls.map((u, i) => cache.put(u, got[i]))]);
}

const saved = req => caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }));

self.addEventListener('install', e => {
  e.waitUntil(update().then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // PDF読み込み用ライブラリ（バージョン固定）は、一度取れたら保存した版を使う
  if (req.url.startsWith(CDN)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }))));
    return;
  }
  if (!req.url.startsWith(PAGE)) return;
  const path = req.url.slice(PAGE.length).split(/[?#]/)[0];
  if (req.mode === 'navigate' && (path === '' || path === 'index.html')) {
    e.respondWith(
      update(AbortSignal.timeout?.(WAIT)).catch(() => {}).then(() => saved(PAGE)).then(hit => hit || fetch(req))
    );
    return;
  }
  // css / js などは、画面を開いたときにそろえた版を使う
  e.respondWith(saved(req).then(hit => hit || fetch(req)));
});
