// 오프라인 지원. 앱 전체가 파일 몇 개뿐이라 설치 시점에 통째로 캐시한다.
// 앱을 수정하면 CACHE 이름의 숫자를 반드시 올려야 새 버전이 반영된다.
const CACHE = 'bvq-v49';
const ASSETS = [
  './',
  './index.html',
  './data/toddler.js',
  './data/child.js',
  './data/elem.js',
  './data/mid.js',
  './data/high.js',
  './data/univ.js',
  './data/work.js',
  './data/talk.js',
  './manifest.webmanifest',
  './icons/favicon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  // addAll 은 하나라도 실패하면 전부 취소돼 오프라인 캐시가 통째로 빠진다. 데이터가 11MB라 한 파일씩 따로 담는다.
  e.waitUntil(
    caches.open(CACHE)
      // cache:'reload' — 브라우저의 HTTP 캐시(GitHub Pages는 10분)에 남은 옛 파일이 새 버전 캐시에 담기지 않게 한다
      .then(c => Promise.all(ASSETS.map(u => c.add(new Request(u, {cache:'reload'})).catch(() => {}))))
      .catch(() => {})
  );
});

// 새 버전은 바로 교체하지 않고 대기한다. 페이지 하단 배너에서 '업데이트'를 눌러야
// SKIP_WAITING 메시지를 받아 교체되고, 페이지는 controllerchange에서 새로고침된다.
self.addEventListener('message', e => {
  if(e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    // 현재 버전의 캐시만 본다. caches.match(요청)은 옛 버전 캐시까지 뒤져서, 업데이트 직후 옛 데이터를 줄 수 있다.
    caches.open(CACHE).then(c => c.match(e.request)).then(hit => {
      if (hit) {
        // 데이터 파일은 용량이 커서 매번 다시 받지 않는다(CACHE 버전을 올리면 갱신됨)
        if (e.request.url.includes('/data/')) return hit;
        // 캐시를 먼저 주고, 뒤에서 조용히 최신본을 받아 둔다
        fetch(e.request).then(res => {
          if (res && res.ok) caches.open(CACHE).then(c => c.put(e.request, res.clone()));
        }).catch(() => {});
        return hit;
      }
      // 미리 못 담은 같은 출처 파일은 처음 받을 때 캐시에 담아 두어, 다음부터 오프라인에서도 열리게 한다
      return fetch(e.request).then(res => {
        if(res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      }).catch(() => e.request.mode === 'navigate'   // 화면 이동일 때만 앱 본체로 대체(스크립트 요청에 HTML을 주면 오류가 난다)
        ? caches.open(CACHE).then(c => c.match('./index.html'))
        : Response.error());
    })
  );
});
