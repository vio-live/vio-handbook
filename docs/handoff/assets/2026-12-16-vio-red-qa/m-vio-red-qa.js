// Migración 1794400000000-vio-red (VioRed1794400000000) en la MySQL de QA (outshifter), desde el pod de users.
// Ejecuta el SQL plano del kernel tal cual (package-database src/migrations/sql/1794400000000-vio-red.sql),
// copiado al pod junto a este script. Idempotente: las 8 tablas son CREATE TABLE IF NOT EXISTS y la fila de
// `migrations` solo se inserta si falta. Antes de crear nada comprueba que `user.id` y `surface.id` son `int`,
// porque las claves foráneas lo exigen. No imprime valores de .env.
//
//   kubectl --context kubernetesqa-sc cp m-vio-red-qa.js default/$P:/usr/src/app/m-tmp-vio-red.js -c users
//   kubectl --context kubernetesqa-sc cp 1794400000000-vio-red.sql default/$P:/usr/src/app/m-tmp-vio-red.sql -c users
//   kubectl --context kubernetesqa-sc exec $P -c users -- node /usr/src/app/m-tmp-vio-red.js
//   kubectl --context kubernetesqa-sc exec $P -c users -- rm -f /usr/src/app/m-tmp-vio-red.js /usr/src/app/m-tmp-vio-red.sql
require('dotenv').config({ path: '/usr/src/app/.env.local' });
const fs = require('fs');
const mysql = require('mysql2/promise');
const e = process.env;
const SQL_FILE = process.argv[2] || '/usr/src/app/m-tmp-vio-red.sql';
const NAME = 'VioRed1794400000000';
const TABLES = [
  'network_program', 'network_title', 'network_link', 'network_settlement',
  'network_sale', 'network_sale_adjustment', 'network_journey_check', 'network_event_outbox',
];
(async () => {
  const body = fs.readFileSync(SQL_FILE, 'utf8').split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
  const statements = body.split(/;\s*$/m).map((s) => s.trim()).filter(Boolean);
  const created = statements.map((s) => (s.match(/^CREATE TABLE IF NOT EXISTS `(network_[a-z_]+)`/) || [])[1]);
  if (statements.length !== TABLES.length || created.some((t) => !TABLES.includes(t))) {
    console.log('ERR el SQL no son las 8 CREATE TABLE IF NOT EXISTS esperadas:', JSON.stringify(created));
    process.exit(1);
  }
  const c = await mysql.createConnection({
    host: e.DB_HOST || e.TYPEORM_HOST, port: Number(e.DB_PORT || 3306),
    user: e.DB_USERNAME || e.TYPEORM_USERNAME, password: e.DB_PASSWORD || e.TYPEORM_PASSWORD,
    database: e.DB_NAME || e.TYPEORM_DATABASE, ssl: { rejectUnauthorized: false },
  });
  const [[{ db }]] = await c.query('SELECT DATABASE() db');
  console.log('base', db);
  const [ids] = await c.query(
    "SELECT table_name t, column_type ty FROM information_schema.columns WHERE table_schema=DATABASE() AND column_name='id' AND table_name IN ('user','surface')",
  );
  const types = Object.fromEntries(ids.map((x) => [x.t, x.ty]));
  console.log('ids:', JSON.stringify(types));
  if (types.user !== 'int' || types.surface !== 'int') {
    console.log('ERR user.id y surface.id tienen que ser int para las claves foráneas; no se crea nada');
    process.exit(1);
  }
  const [before] = await c.query("SELECT table_name t FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name LIKE 'network\\_%'");
  console.log('antes:', before.map((x) => x.t).sort().join(',') || '(ninguna)');
  for (let i = 0; i < statements.length; i++) {
    await c.query(statements[i]);
    console.log('ok', created[i]);
  }
  const [[{ m }]] = await c.query('SELECT COUNT(*) m FROM migrations WHERE name=?', [NAME]);
  if (Number(m) === 0) {
    await c.query('INSERT INTO migrations (timestamp, name) VALUES (1794400000000, ?)', [NAME]);
    console.log('fila migrations insertada');
  } else console.log('fila migrations ya existía');
  const [after] = await c.query(
    'SELECT table_name t, COUNT(*) n FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name IN (?) GROUP BY table_name',
    [TABLES],
  );
  console.log('estado:', after.map((x) => x.t + '=' + x.n).sort().join(' | '));
  if (after.length !== TABLES.length) {
    console.log('ERR faltan tablas');
    process.exit(1);
  }
  const [last] = await c.query('SELECT name FROM migrations ORDER BY timestamp DESC LIMIT 2');
  console.log('migrations:', JSON.stringify(last.map((x) => x.name)));
  await c.end();
})().catch((err) => {
  console.log('ERR', String(err.message).split('\n')[0]);
  process.exit(1);
});
