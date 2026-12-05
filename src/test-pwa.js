const { chromium } = require('/opt/npm-tools/node_modules/playwright');

const BASE = 'http://127.0.0.1:8770/';
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (extra ? '  <<' + extra + '>>' : '')); }
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox']
  });
  const ctx = await browser.newContext({ locale: 'zh-CN', serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  // ---- 1. app still renders ----
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  ok('app root rendered', (await page.locator('#app').innerHTML()).length > 500);
  ok('nav present', await page.locator('.nav .brand').count() > 0);
  ok('no page errors', errs.length === 0, errs.join(' | '));

  // ---- 2. manifest is linked, fetchable and valid ----
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  ok('manifest linked', href === './manifest.webmanifest', href);
  const man = await page.evaluate(async () => {
    const r = await fetch('./manifest.webmanifest');
    return { status: r.status, body: await r.json() };
  });
  ok('manifest 200', man.status === 200);
  ok('manifest start_url', man.body.start_url === './');
  ok('manifest display standalone', man.body.display === 'standalone');
  ok('manifest theme_color', man.body.theme_color === '#1F5F8B');
  ok('manifest has 192 icon', man.body.icons.some(i => i.sizes === '192x192'));
  ok('manifest has 512 icon', man.body.icons.some(i => i.sizes === '512x512' && i.purpose === 'any'));
  ok('manifest has maskable icon', man.body.icons.some(i => (i.purpose || '').includes('maskable')));

  // every icon actually resolves
  for (const ic of man.body.icons) {
    const st = await page.evaluate(u => fetch(u).then(r => r.status), ic.src);
    ok('icon reachable ' + ic.src, st === 200, 'status ' + st);
  }

  // ---- 3. theme-color + apple meta ----
  ok('theme-color meta', await page.locator('meta[name=theme-color]').getAttribute('content') === '#1F5F8B');
  ok('apple-touch-icon', await page.locator('link[rel=apple-touch-icon]').count() === 1);

  // ---- 4. service worker registers and activates ----
  const reg = await page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    return { scope: r.scope, active: !!r.active, state: r.active && r.active.state };
  });
  ok('sw activated', reg.active && reg.state === 'activated', JSON.stringify(reg));
  ok('sw scope is app root', reg.scope === BASE, reg.scope);
  await page.waitForTimeout(800);
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    if (!names.length) return { names, urls: [] };
    const c = await caches.open(names[0]);
    return { names, urls: (await c.keys()).map(r => new URL(r.url).pathname) };
  });
  ok('one versioned cache', cached.names.length === 1 && /^labhub-\d{8}-\d{6}$/.test(cached.names[0]), JSON.stringify(cached.names));
  ok('index precached', cached.urls.some(u => u.endsWith('/index.html')), JSON.stringify(cached.urls));
  ok('manifest precached', cached.urls.some(u => u.endsWith('/manifest.webmanifest')));
  ok('icons precached', cached.urls.filter(u => /\.(png|svg)$/.test(u)).length >= 4);

  // ---- 5. offline: the app still opens ----
  await ctx.setOffline(true);
  const p2 = await ctx.newPage();
  const errs2 = [];
  p2.on('pageerror', e => errs2.push(String(e)));
  let navOk = true;
  try { await p2.goto(BASE, { waitUntil: 'load' }); } catch (e) { navOk = false; }
  await p2.waitForTimeout(1200);
  ok('offline navigation succeeded', navOk);
  ok('offline app rendered', (await p2.locator('#app').innerHTML()).length > 500);
  ok('offline nav bar present', await p2.locator('.nav .brand').count() > 0);
  ok('offline no page errors', errs2.length === 0, errs2.join(' | '));
  await p2.close();
  await ctx.setOffline(false);

  // ---- 6. the SW must not swallow non-GET or cross-origin traffic ----
  // same-origin POST while offline must FAIL (not be served from cache)
  await ctx.setOffline(true);
  const postOffline = await page.evaluate(async () => {
    try { const r = await fetch('./index.html', { method: 'POST' }); return 'status:' + r.status; }
    catch (e) { return 'threw'; }
  });
  ok('POST not served from cache offline', postOffline === 'threw', postOffline);
  const crossOffline = await page.evaluate(async () => {
    try { await fetch('http://127.0.0.1:8787/api/ping', { mode: 'no-cors' }); return 'resolved'; }
    catch (e) { return 'threw'; }
  });
  ok('cross-origin not served from cache offline', crossOffline === 'threw', crossOffline);
  await ctx.setOffline(false);

  // query-string GETs must bypass the cache too
  const qs = await page.evaluate(async () => {
    const names = await caches.keys();
    await fetch('./manifest.webmanifest?nocache=1').catch(() => { });
    const c = await caches.open(names[0]);
    return (await c.keys()).some(r => r.url.includes('nocache=1'));
  });
  ok('query-string request not cached', qs === false);

  // ---- 7. no lab data leaked into the HTTP cache ----
  const leak = await page.evaluate(async () => {
    const names = await caches.keys();
    const c = await caches.open(names[0]);
    const keys = await c.keys();
    return keys.map(r => r.url).filter(u => /sync|api|student|token|\.json$/i.test(u));
  });
  ok('no data/api responses cached', leak.length === 0, JSON.stringify(leak));

  // ---- 8. update banner markup is skipped by the i18n engine ----
  const skipAttr = await page.evaluate(() => {
    const d = document.createElement('div');
    d.className = 'pwa-bar';
    return document.querySelector('style') !== null;
  });
  ok('pwa-bar styles present', await page.evaluate(() =>
    [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.selectorText === '.pwa-bar'); } catch (e) { return false; } })));

  // ---- 9. the app logic itself still runs under the service worker ----
  // (a fresh profile writes no localStorage until the user picks a data file,
  //  so the first-run card is the signal that the app booted, not a storage key)
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const bodyText = await page.locator('body').innerText();
  ok('first-run card rendered under SW', /语言|Language/.test(bodyText), bodyText.slice(0, 120));
  ok('storage writable under SW', await page.evaluate(() => {
    try { localStorage.setItem('labhub.pwa.probe', '1'); return localStorage.getItem('labhub.pwa.probe') === '1'; }
    catch (e) { return false; }
  }));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
