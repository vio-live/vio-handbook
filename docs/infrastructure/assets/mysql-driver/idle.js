// What happens to pooled connections the server drops for inactivity (wait_timeout)?
const { createRequire } = require('module');
const req = createRequire(process.cwd() + '/');
req('reflect-metadata');
const { createConnection } = req('typeorm');
const v = JSON.parse(require('fs').readFileSync(process.cwd() + '/node_modules/mysql2/package.json', 'utf8')).version;
(async () => {
  const c = await createConnection({ type: 'mysql', host: '127.0.0.1', port: 33306, username: 'root', password: process.env.DBPW,
    database: 'outshifter', timezone: 'Z', extra: { enableKeepAlive: true, keepAliveInitialDelay: 30000, idleTimeout: 10000, ssl: { rejectUnauthorized: false } } });
  const pool = c.driver.pool;
  const st = () => `all=${pool._allConnections.length} free=${pool._freeConnections.length} queue=${pool._connectionQueue.length}`;
  await c.query('SET GLOBAL wait_timeout = 5');
  await c.close();
  const d = await createConnection({ type: 'mysql', host: '127.0.0.1', port: 33306, username: 'root', password: process.env.DBPW,
    database: 'outshifter', timezone: 'Z', extra: { enableKeepAlive: true, keepAliveInitialDelay: 30000, idleTimeout: 10000, ssl: { rejectUnauthorized: false } } });
  const p2 = d.driver.pool; const st2 = () => `all=${p2._allConnections.length} free=${p2._freeConnections.length} queue=${p2._connectionQueue.length}`;
  await Promise.all([1, 2, 3].map(() => d.query('SELECT SLEEP(0.2)')));
  console.log(`mysql2 ${v}: 3 connections open, now idle 12 s with wait_timeout=5 …  ${st2()}`);
  await new Promise((r) => setTimeout(r, 12000));
  console.log(`after idle: ${st2()}`);
  for (let i = 1; i <= 5; i++) {
    const r = await Promise.race([d.query('SELECT 1').then(() => 'ok', (e) => 'err:' + (e.code || e.message)), new Promise((r) => setTimeout(() => r('HUNG'), 3000))]);
    console.log(`  query ${i}: ${r.padEnd(30)} ${st2()}`);
  }
  const admin = await createConnection({ name: 'a', type: 'mysql', host: '127.0.0.1', port: 33306, username: 'root', password: process.env.DBPW, database: 'outshifter' });
  await admin.query('SET GLOBAL wait_timeout = 28800'); process.exit(0);
})().catch((e) => { console.log('FAILED', e.code, e.message); process.exit(2); });
