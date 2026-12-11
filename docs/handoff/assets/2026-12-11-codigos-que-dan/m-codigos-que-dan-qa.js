// Migraciones 1794100000000 (position), 1794200000000 (gives_*) y 1794300000000 (discount_cart.gift_units)
// en la MySQL de QA (outshifter), desde el pod de users. Idempotente; mismo SQL que package-database.
// MODE=apply aplica; cualquier otro valor solo describe. No imprime credenciales.
require('dotenv').config({ path: '/usr/src/app/.env.local' });
const mysql = require('mysql2/promise');
const e = process.env; const APPLY = e.MODE === 'apply';
const MIGS = [[1794100000000, 'CampaignDiscountCodePosition1794100000000'], [1794200000000, 'CampaignDiscountCodeGives1794200000000'], [1794300000000, 'DiscountCartGiftUnits1794300000000']];
(async () => {
  const c = await mysql.createConnection({ host: e.DB_HOST || e.TYPEORM_HOST, port: Number(e.DB_PORT || e.TYPEORM_PORT || 3306),
    user: e.DB_USERNAME || e.TYPEORM_USERNAME, password: e.DB_PASSWORD || e.TYPEORM_PASSWORD, database: e.DB_NAME || e.TYPEORM_DATABASE, ssl: { rejectUnauthorized: false } });
  const has = async (t, col) => { const [[{ n }]] = await c.query('SELECT COUNT(*) n FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=?', [t, col]); return n > 0; };
  const pk = async () => { const [r] = await c.query("SELECT COLUMN_NAME name FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='surface_campaign_discount_code' AND index_name='PRIMARY' ORDER BY SEQ_IN_INDEX"); return r.map((x) => x.name).join(','); };
  const state = async () => ({ position: await has('surface_campaign_discount_code', 'position'), pk: await pk(),
    gives_gift: await has('surface_campaign_discount_code', 'gives_gift'), gives_free_shipping: await has('surface_campaign_discount_code', 'gives_free_shipping'),
    gives_checked_at: await has('surface_campaign_discount_code', 'gives_checked_at'), gift_units: await has('discount_cart', 'gift_units'),
    migrations: (await c.query('SELECT name FROM migrations WHERE timestamp IN (?)', [MIGS.map((m) => m[0])]))[0].map((x) => x.name) });
  const [[{ db }]] = await c.query('SELECT DATABASE() db');
  console.log('base', db, '| antes', JSON.stringify(await state()));
  if (APPLY) {
    const cl = [];
    if (!(await has('surface_campaign_discount_code', 'position'))) cl.push('ADD `position` tinyint UNSIGNED NOT NULL DEFAULT 0');
    if ((await pk()) !== 'campaign_id,brand_user_id,position') cl.push('DROP PRIMARY KEY', 'ADD PRIMARY KEY (`campaign_id`, `brand_user_id`, `position`)');
    if (cl.length) { await c.query('ALTER TABLE `surface_campaign_discount_code` ' + cl.join(', ')); console.log('1794100000000 ALTER'); }
    for (const [col, type] of [['gives_gift', 'tinyint'], ['gives_free_shipping', 'tinyint'], ['gives_checked_at', 'datetime(6)']]) {
      if (!(await has('surface_campaign_discount_code', col))) { await c.query(`ALTER TABLE \`surface_campaign_discount_code\` ADD \`${col}\` ${type} NULL DEFAULT NULL`); console.log('1794200000000 ADD', col); }
    }
    if (!(await has('discount_cart', 'gift_units'))) {
      const [[{ s }]] = await c.query('SELECT @@SESSION.lock_wait_timeout s'); await c.query('SET SESSION lock_wait_timeout = 5');
      try { await c.query('ALTER TABLE `discount_cart` ADD COLUMN `gift_units` json NULL, ALGORITHM=INSTANT'); console.log('1794300000000 ADD gift_units'); }
      finally { await c.query(`SET SESSION lock_wait_timeout = ${Number(s)}`); }
    }
    for (const [ts, name] of MIGS) { const [[{ m }]] = await c.query('SELECT COUNT(*) m FROM migrations WHERE name=?', [name]); if (!m) { await c.query('INSERT INTO migrations (timestamp, name) VALUES (?, ?)', [ts, name]); console.log('fila migrations', name); } }
  }
  console.log('después', JSON.stringify(await state()));
  const [cols] = await c.query("SELECT table_name t, column_name col, COLUMN_TYPE ty, IS_NULLABLE nn, COLUMN_DEFAULT d FROM information_schema.columns WHERE table_schema=DATABASE() AND ((table_name='surface_campaign_discount_code' AND column_name IN ('position','gives_gift','gives_free_shipping','gives_checked_at')) OR (table_name='discount_cart' AND column_name='gift_units'))");
  console.log('columnas', JSON.stringify(cols));
  await c.end();
})().catch((err) => { console.log('ERR', String(err.message).split('\n')[0]); process.exit(1); });
