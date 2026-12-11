// Solo lectura, PROD (sin filtrar por `applied`: en un carrito vivo vale 0 aunque el código esté puesto), antes de desplegar shopcart con `gift_units`: carritos vivos con un código aplicado,
// agrupados por código y campaña. Un código que regala algo y aparece aquí no podrá quitarse suelto por ref
// en ese carrito (no tiene registro de unidades). Esperado: ninguno con regalo.
// Correr desde el pod de users de prod: kubectl exec -i <pod> -c users -- sh -c 'cd /usr/src/app && node -' < este.js
require('dotenv').config({ path: require('path').resolve('/usr/src/app', process.env.ENV_FILE || '.env') });
const mysql = require('mysql2/promise'); const e = process.env;
(async () => {
  const c = await mysql.createConnection({ host: e.DB_HOST || e.TYPEORM_HOST, port: Number(e.DB_PORT || e.TYPEORM_PORT || 3306),
    user: e.DB_USERNAME || e.TYPEORM_USERNAME, password: e.DB_PASSWORD || e.TYPEORM_PASSWORD, database: e.DB_NAME || e.TYPEORM_DATABASE, ssl: { rejectUnauthorized: false } });
  const [rows] = await c.query(`SELECT d.code, d.brand_user_id brand, dc.campaign_id campaign, COUNT(*) carritos, MAX(dc.updated_at) ultimo
    FROM discount_cart dc JOIN discount d ON d.id = dc.discount_id
    WHERE dc.deleted_at IS NULL AND dc.updated_at > NOW() - INTERVAL 14 DAY
    GROUP BY d.code, d.brand_user_id, dc.campaign_id ORDER BY carritos DESC`);
  console.log(JSON.stringify(rows, null, 1));
  await c.end();
})().catch((err) => { console.log('ERR', String(err.message).split('\n')[0]); process.exit(1); });
