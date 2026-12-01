// Cuándo aparece el aviso de cookies (Didomi) y la primera tarjeta, con tres perfiles de red.
import { chromium } from '/Users/angelo/vio-reportes/perf/node_modules/playwright-core/index.mjs';

const URLS = {
  careless: 'https://www.moteoglivsstil.no/mote/annet/norsksuksesskvinnerfarikkenokavdisseplaggene?vio_internal=1',
  boots: 'https://www.moteoglivsstil.no/skjonnhet/guider/arets-skjonnhetsgaver-pa-tilbud-no7-favorittene-du-kan-legge-under-treet?vio_internal=1',
};
const PROFILES = {
  rapido: { net: null, cpu: 1 }, // wifi de la laptop, sin limitar
  '4g_normal': { net: { latency: 40, downloadThroughput: (20e6) / 8, uploadThroughput: (5e6) / 8 }, cpu: 2 },
  '4g_lento': { net: { latency: 150, downloadThroughput: (1.6e6) / 8, uploadThroughput: (750e3) / 8 }, cpu: 4 },
};
const RUNS = 3;

const INIT = `
  try { localStorage.setItem('vio.internal.v1', '1') } catch {}
  window.__t = {};
  const sel = '#didomi-popup, #didomi-notice, .didomi-popup-container';
  const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0; };
  const tick = () => {
    if (!window.__t.didomi) { const el = document.querySelector(sel); if (visible(el)) window.__t.didomi = performance.now(); }
    if (!window.__t.card) { const c = [...document.querySelectorAll('img')].find(i => i.closest('.group') && i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().width > 100); if (c) window.__t.cardImg = window.__t.cardImg || performance.now(); }
    if (!(window.__t.didomi && window.__t.cardImg)) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__t.fcp = e.startTime; }).observe({ type: 'paint', buffered: true });
`;

const med = (a) => { const v = a.filter((x) => x != null).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
const s = (ms) => (ms == null ? '—' : (ms / 1000).toFixed(1) + ' s');

const out = [];
for (const [name, url] of Object.entries(URLS)) {
  for (const [pname, P] of Object.entries(PROFILES)) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      const browser = await chromium.launch({ channel: 'chrome', headless: true });
      const context = await browser.newContext({
        viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, locale: 'nb-NO',
        userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      });
      await context.addInitScript(INIT);
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      if (P.net) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...P.net });
      if (P.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: P.cpu });
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
      await page.waitForFunction(() => window.__t && window.__t.didomi, null, { timeout: 40000 }).catch(() => {});
      const t = await page.evaluate(() => window.__t).catch(() => ({}));
      runs.push(t);
      await browser.close();
    }
    const row = { articulo: name, perfil: pname, fcp: s(med(runs.map((r) => r.fcp))), fotoTarjeta: s(med(runs.map((r) => r.cardImg))), avisoCookies: s(med(runs.map((r) => r.didomi))), pasadas: runs.map((r) => s(r.didomi)).join(' / ') };
    out.push(row);
    console.log(JSON.stringify(row));
  }
}
