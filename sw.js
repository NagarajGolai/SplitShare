const CACHE = 'splitshare-v1';
const urls = ['index.html','dashboard.html','groups.html','expenses.html','balances.html','settle-up.html','reports.html','create-group.html','add-members.html','review-group.html','404.html',
  'assets/css/style.css','assets/css/sidebar.css','assets/css/dashboard.css','assets/css/forms.css','assets/css/table.css','assets/css/animations.css','assets/css/responsive.css',
  'assets/js/utils.js','assets/js/storage.js','assets/js/ui.js','assets/js/group.js','assets/js/member.js','assets/js/expense.js','assets/js/balance.js','assets/js/settle.js','assets/js/report.js','assets/js/dashboard.js','assets/js/settings.js','assets/js/app.js',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(urls)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).catch(() => caches.match('index.html')))
  );
});
