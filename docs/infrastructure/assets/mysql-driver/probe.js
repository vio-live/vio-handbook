// Same pool as the services: typeorm 0.2.41 + the `extra` block of database.service.ts.
// Usage: (cd <variant dir> && DBPW=… node ../probe.js <seconds>)   NOSSL=1 drops TLS.
const { createRequire } = require('module');
const req = createRequire(process.cwd() + '/');
req('reflect-metadata');
const { createConnection } = req('typeorm');
const mysql2v = JSON.parse(require('fs').readFileSync(process.cwd() + '/node_modules/mysql2/package.json', 'utf8')).version;
const seconds = Number(process.argv[2] || 60);
const t0 = Date.now();
const at = () => ((Date.now() - t0) / 1000).toFixed(1).padStart(5);
const extra = { enableKeepAlive: true, keepAliveInitialDelay: 30000, idleTimeout: 10000 };
if (!process.env.NOSSL) extra.ssl = { rejectUnauthorized: false };
if (process.env.EXTRA) Object.assign(extra, JSON.parse(process.env.EXTRA));
process.on('uncaughtException', (e) => console.log(at(), 'UNCAUGHT', e.code || '', e.message));
process.on('unhandledRejection', (e) => console.log(at(), 'UNHANDLED', e && (e.code || ''), e && e.message));
(async () => {
  const c = await createConnection({
    type: 'mysql', host: '127.0.0.1', port: 33306, username: 'root',
    password: process.env.DBPW, database: 'outshifter', timezone: 'Z', extra,
  });
  const pool = c.driver.pool;
  const stats = () => {
    const n = (x) => (x == null ? '?' : x.length);
    return `all=${n(pool._allConnections)} free=${n(pool._freeConnections)} queue=${n(pool._connectionQueue)}`;
  };
  const warm = Number(process.env.WARM || 5);
  await Promise.all(Array.from({ length: warm }, () => c.query('SELECT SLEEP(0.2)')));
  console.log(`mysql2 ${mysql2v}  tls=${!process.env.NOSSL}  warm: ${stats()}`);
  let firstBad = null, lastBad = null, ok = 0, hung = 0, err = 0, lastState = '';
  const tick = async () => {
    const started = Date.now();
    let state;
    try {
      state = await Promise.race([
        c.query('SELECT 1 AS one').then(() => 'ok'),
        new Promise((r) => setTimeout(() => r('HUNG'), 4000)),
      ]);
    } catch (e) { state = 'err:' + (e.code || e.message).slice(0, 60); }
    if (state === 'ok') ok++; else { state === 'HUNG' ? hung++ : err++; firstBad = firstBad ?? at(); lastBad = at(); }
    if (state !== lastState) { console.log(at(), state.padEnd(34), stats(), `(${Date.now() - started} ms)`); lastState = state; }
  };
  const timer = setInterval(tick, 1000);
  setTimeout(async () => {
    clearInterval(timer);
    const final = await Promise.race([
      c.query('SELECT 1').then(() => 'ok', (e) => 'err:' + (e.code || e.message)),
      new Promise((r) => setTimeout(() => r('HUNG'), 4000)),
    ]);
    console.log(`END  ok=${ok} hung=${hung} err=${err}  firstBad=${firstBad} lastBad=${lastBad}  final=${final}  ${stats()}`);
    process.exit(0);
  }, seconds * 1000);
})().catch((e) => { console.log('START FAILED', e.code, e.message); process.exit(2); });
