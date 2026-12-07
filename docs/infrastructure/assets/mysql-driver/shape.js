// Differential test of the driver through the real kernel entities.
//   (cd <variant> && DBPW=… node ../shape.js write <db>)        create schema from entities, insert through typeorm
//   (cd <variant> && DBPW=… node ../shape.js read  <db> <out>)  read every entity + raw rows, tagged JSON
//   (cd <variant> && DBPW=… node ../shape.js vars)              session variables the driver sets up
const { createRequire } = require('module');
const fs = require('fs');
const req = createRequire(process.cwd() + '/');
req('reflect-metadata');
const typeorm = req('typeorm');
const { SnakeNamingStrategy } = req('typeorm-naming-strategies');
const [phase, db, out] = process.argv.slice(2);
const Entity = req('./kdist/entity');
const entities = Object.keys(Entity).map((k) => Entity[k]).filter((e) => typeof e === 'function');
const base = {
  type: 'mysql', host: '127.0.0.1', port: 33306, username: 'root', password: process.env.DBPW,
  namingStrategy: new SnakeNamingStrategy(), timezone: 'Z',
  extra: { enableKeepAlive: true, keepAliveInitialDelay: 30000, idleTimeout: 10000, ssl: { rejectUnauthorized: false } },
};
const tag = (k, v) => v;
function tagged(value) {
  return JSON.stringify(value, function (k, v) {
    const raw = this[k];
    if (raw instanceof Date) return { $date: isNaN(raw) ? 'Invalid' : raw.toISOString() };
    if (Buffer.isBuffer(raw)) return { $buf: raw.toString('hex') };
    if (typeof raw === 'bigint') return { $bigint: raw.toString() };
    if (raw === undefined) return { $undef: 1 };
    if (typeof raw === 'number' && !Number.isFinite(raw)) return { $num: String(raw) };
    return v;
  }, 1);
}
const FANCY = `Blåbær «æøå» 😀 O'Brien \\ "q" %_ ; -- é中`;
function valueFor(meta, col, row) {
  const t = typeof col.type === 'function' ? col.type.name.toLowerCase() : String(col.type);
  const nullable = col.isNullable;
  if (row === 2 && nullable && !col.isPrimary) return null;
  if (col.enum && col.enum.length) return col.enum[(row - 1) % col.enum.length];
  switch (t) {
    case 'boolean': case 'bool': case 'tinyint': return row === 1;
    case 'int': case 'integer': case 'number': case 'smallint': case 'mediumint': return row === 1 ? 2147483000 + row : -7;
    case 'bigint': return row === 1 ? '9007199254740993' : '12';
    case 'decimal': case 'numeric': {
      const ints = (Number(col.precision) || 10) - (Number(col.scale) || 0);
      return row === 1 ? (ints >= 4 ? 1234.5 : 12.5) : '0.30';
    }
    case 'double': case 'float': case 'real': return row === 1 ? 0.1 + 0.2 : -1.5e-7;
    case 'datetime': case 'timestamp': case 'date': {
      if (t === 'date') return row === 1 ? '2026-03-29' : '2026-12-31';
      return row === 1 ? new Date('2026-03-29T01:30:45.123Z') : new Date('2026-12-31T23:59:59.999Z');
    }
    case 'json': case 'simple-json': return { a: 1, b: ['æ', '😀'], c: { d: null, e: true }, f: `quote"'\\`, n: 1.5 };
    case 'simple-array': return ['a', 'b'];
    case 'uuid': return `00000000-0000-4000-8000-00000000000${row}`;
    default: {
      const len = Number(col.length) || (t === 'text' || t === 'longtext' || t === 'mediumtext' ? 65000 : 255);
      const uniq = `${meta.tableName}.${col.databaseName}.${row}`;
      if (len >= FANCY.length + uniq.length + 1) return `${FANCY} ${uniq}`;
      const short = `${row}${uniq.replace(/[^a-z0-9]/gi, '')}`;
      return short.slice(0, Math.max(1, Math.min(len, short.length)));
    }
  }
}
(async () => {
  if (phase === 'vars') {
    const c = await typeorm.createConnection({ ...base, database: 'outshifter' });
    const r = await c.query(`SELECT @@character_set_client csc, @@character_set_connection cscon, @@character_set_results csr,
      @@collation_connection coll, @@time_zone tz, @@sql_mode mode, @@autocommit ac, @@transaction_isolation iso, @@max_allowed_packet map`);
    const ssl = await c.query(`SHOW SESSION STATUS WHERE Variable_name IN ('Ssl_version','Ssl_cipher')`);
    console.log(tagged({ vars: r[0], ssl }));
    await c.close(); return;
  }
  if (phase === 'write') {
    const admin = await typeorm.createConnection({ ...base, name: 'admin', database: 'outshifter' });
    await admin.query(`DROP DATABASE IF EXISTS \`${db}\``);
    await admin.query(`CREATE DATABASE \`${db}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
    await admin.query('SET GLOBAL foreign_key_checks = 0');
    await admin.close();
    const c = await typeorm.createConnection({ ...base, database: db, entities, synchronize: false });
    // the real schema comes from migrations; a few entities declare lengths MySQL refuses on sync
    for (const meta of c.entityMetadatas) for (const col of meta.columns) {
      if (String(col.type) === 'varchar' && Number(col.length) > 16383) { col.type = 'text'; col.length = ''; }
    }
    const up = (await c.driver.createSchemaBuilder().log()).upQueries;
    let made = 0; const ddlFailed = [];
    for (const q of up) {
      let sql = q.query;
      for (let i = 0; i < 6; i++) {
        try { await c.query(sql); if (/^CREATE TABLE/i.test(sql)) made++; break; }
        catch (e) {
          // schema quirks only migrations know about: give a keyed TEXT column a key length and retry
          const m = /BLOB\/TEXT column '([^']+)' used in key/.exec(e.message);
          if (m && i < 5) { sql = sql.replace(new RegExp('`' + m[1] + '` (text|longtext|mediumtext)', 'i'), '`' + m[1] + '` varchar(191)'); continue; }
          ddlFailed.push(`${sql.slice(0, 60)} :: ${String(e.message).slice(0, 90)}`); break;
        }
      }
    }
    console.log(`schema ${db}: tables created=${made} ddl failed=${ddlFailed.length}`);
    fs.writeFileSync(`${process.cwd()}/ddl-${db}.failed.txt`, ddlFailed.join('\n') + '\n');
    let okTables = 0; const failed = [];
    for (const meta of c.entityMetadatas) {
      if (meta.tableType !== 'regular' || meta.isJunction) continue;
      try {
        for (const row of [1, 2]) {
          const obj = {};
          for (const col of meta.columns) {
            if (col.isGenerated && col.generationStrategy === 'increment') continue;
            if (col.isVirtual && !col.relationMetadata) continue;
            if (col.relationMetadata && col.referencedColumn) {
              if (col.isVirtual) {
                const rel = col.relationMetadata;
                if (row === 2 && col.isNullable && !col.isPrimary) continue;
                obj[rel.propertyName] = { ...(obj[rel.propertyName] || {}), [col.referencedColumn.propertyName]: valueFor(meta, col.referencedColumn, row) };
                continue;
              }
            }
            col.setEntityValue(obj, valueFor(meta, col, row));
          }
          await c.createQueryBuilder().insert().into(meta.target).values(obj).execute();
        }
        okTables++;
      } catch (e) { failed.push(`${meta.tableName}: ${(e.code || '')} ${String(e.message).slice(0, 110)}`); }
    }
    // update path: repository.update with Date / boolean / json params on every table that took rows
    let updated = 0;
    for (const meta of c.entityMetadatas) {
      const col = meta.columns.find((x) => !x.isPrimary && !x.relationMetadata && !x.isVirtual &&
        ['datetime', 'json'].includes(String(x.type)) && !x.isCreateDate && !x.isUpdateDate && !x.isDeleteDate);
      if (!col) continue;
      try {
        const v = String(col.type) === 'json' ? { upd: ['ø', 2, null], s: `it's "x"` } : new Date('2026-10-25T00:59:59.500Z');
        const r = await c.createQueryBuilder().update(meta.target).set(col.createValueMap(v)).where('1=1').execute();
        updated += r.affected || 0;
      } catch (e) { failed.push(`UPDATE ${meta.tableName}: ${String(e.message).slice(0, 110)}`); }
    }
    console.log(`write ${db}: tables ok=${okTables} failed=${failed.length} rowsUpdated=${updated}`);
    fs.writeFileSync(`${process.cwd()}/write-${db}.failed.txt`, failed.sort().join('\n') + '\n');
    await c.close(); return;
  }
  if (phase === 'read') {
    const c = await typeorm.createConnection({ ...base, database: db, entities, synchronize: false });
    const res = {}; let n = 0; const errs = [];
    for (const meta of c.entityMetadatas) {
      if (meta.tableType !== 'regular') continue;
      try {
        res[`raw:${meta.tableName}`] = await c.query(`SELECT * FROM \`${meta.tableName}\` ORDER BY 1, 2`);
        if (!meta.isJunction) {
          const rows = await c.getRepository(meta.target).find({ withDeleted: true });
          res[`orm:${meta.tableName}`] = rows; n += rows.length;
          const cnt = await c.getRepository(meta.target).count({ withDeleted: true });
          res[`count:${meta.tableName}`] = cnt;
        }
      } catch (e) { errs.push(`${meta.tableName}: ${String(e.message).slice(0, 120)}`); res[`err:${meta.tableName}`] = String(e.message).slice(0, 200); }
    }
    const agg = await c.query(`SELECT COUNT(*) c, SUM(1.5) s, AVG(2) a, MAX(NOW() > '2020-01-01') b, CAST('12.340' AS DECIMAL(10,3)) d,
      CAST(9007199254740993 AS SIGNED) big, CAST('2026-03-29 01:30:45.123' AS DATETIME(3)) dt, CAST('2026-03-29' AS DATE) dd, JSON_OBJECT('k', 'ø') j, NULL nn, 0x4142 bin`);
    res.agg = agg;
    const ins = await c.query('CREATE TEMPORARY TABLE IF NOT EXISTS _t (id INT AUTO_INCREMENT PRIMARY KEY, v VARCHAR(10))');
    res.ddl = Object.keys(ins || {}).sort();
    fs.writeFileSync(out, tagged(res));
    console.log(`read ${db}: entities with rows=${n} errors=${errs.length}`); if (errs.length) console.log(errs.slice(0, 8).join('\n'));
    await c.close(); return;
  }
})().catch((e) => { console.log('FAILED', e.code || '', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')); process.exit(2); });
