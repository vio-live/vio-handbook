// Paso 2b. Trae a Vio productos de la Woo de una marca que todavía no están, igual que lo hace el plugin de la tienda
// (vio-woocommerce-sync 1.0.2, Product_Mapper::to_dto), pero desde nuestro lado. Autocontenido: no requiere ./_db.
// BRAND=<user_id> IDS=<ids de producto de Woo, con comas> MODE=dry|apply EDGE=<https://api-ecom.vio.live | https://api-ecom-staging.vio.live>
// Opcionales: DUMP=1 (imprime el registro que se manda), COMPARE=1 (en dry, también los que ya están en Vio),
// EXPECT='{"<wooId>":["<precio normal>","<precio rebajado>"]}' (lo que enseña la página de la tienda, para cotejar).
// - Lee la tienda con las claves que Vio ya guarda de la marca (solo lectura en la tienda).
// - Título y descripción salen del contexto `edit`; los PRECIOS del contexto normal: un descuento de campaña puesto por un
//   plugin no está en `sale_price` crudo (Faves, 9/12: crudo 229/-, en la tienda 229/172).
// - MODE=apply manda el lote a la misma ruta que usa el plugin (`POST <edge>/api/products/create-sqs`) con la credencial
//   de la propia marca. Vio hace lo de siempre: lee el producto de la tienda, lo guarda, enlaza envío y categorías y
//   escribe su id en la tienda (meta `vio-product-id`). Llegan en Draft y con `referral_fee` 0: después, paso 2b.
// - Solo manda productos simples, publicados, con precio y que no estén ya en Vio. No escribe en la base. No imprime claves.
require('dotenv').config({ path: require('path').resolve('/usr/src/app', process.env.ENV_FILE || '.env') });
const mysql = require('mysql2/promise'); const e = process.env;
const B = Number(e.BRAND); const IDS = String(e.IDS || '').split(',').map((x) => Number(x.trim())).filter(Boolean);
const APPLY = e.MODE === 'apply'; const EXPECT = JSON.parse(e.EXPECT || '{}'); /* optional: {wooId: [regular, sale]} as the shop's own pages show them */ const EDGE = String(e.EDGE || '').replace(/\/$/, '');
// Woo REST devuelve `name` con entidades HTML («Lip &amp; Cheek»); Vio guarda el título en texto plano, como extensions
// desde el 8/11 (89fc577). Sin esto, el 9/12 entraron títulos con «&amp;» a prod.
const decodeEntities = (s) => String(s ?? '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const toDto = (p, currency) => {
  const regular = p.regular_price; const sale = p.sale_price;
  let amount = regular; let compareAt = '';
  if (sale && Number(sale) < Number(regular)) { amount = sale; compareAt = regular; }
  const dto = {
    title: decodeEntities(p.name), description: p.description,
    price: { amount, compareAt, currencyCode: currency },
    origin: 'WOOCOMMERCE', originId: p.id,
    images: (p.images || []).map((im, i) => ({ order: i, image: String(im.src).replace(/^http:\/\//, 'https://') })),
    quantity: parseInt(p.stock_quantity, 10) || 0, barcode: '', sku: p.sku,
    optionsEnabled: false, options: [], variants: [], currency, from: 'WOOCOMMERCE',
  };
  if (p.weight !== '' && p.weight != null) dto.weight = p.weight;
  const d = p.dimensions || {};
  if (d.width !== '' && d.width != null) dto.width = d.width;
  if (d.height !== '' && d.height != null) dto.height = d.height;
  if (d.length !== '' && d.length != null) dto.depth = d.length;
  return dto;
};
(async () => {
  if (!B || !IDS.length || (APPLY && !/^https:\/\/api-ecom(-staging)?\.vio\.live$/.test(EDGE))) throw new Error('BRAND, IDS and (for apply) a known EDGE are required');
  const c = await mysql.createConnection({ host: e.DB_HOST || e.TYPEORM_HOST, port: Number(e.DB_PORT || e.TYPEORM_PORT || 3306), user: e.DB_USERNAME || e.TYPEORM_USERNAME, password: e.DB_PASSWORD || e.TYPEORM_PASSWORD, database: e.DB_NAME || e.TYPEORM_DATABASE, ssl: { rejectUnauthorized: false }, timezone: 'Z', charset: 'utf8mb4' });
  await c.query('SET SESSION TRANSACTION READ ONLY'); // this script never writes to the database itself
  const q = async (s, p) => (await c.query(s, p))[0];
  const [w] = await q('SELECT id, shop, consumer_key k, consumer_secret s, currency FROM woo_connection WHERE user_id = ? ORDER BY id DESC LIMIT 1', [B]);
  if (!w) throw new Error(`brand ${B} has no woo_connection`);
  const base = `${w.shop.replace(/\/$/, '')}/wp-json/wc/v3/`;
  const auth = 'Basic ' + Buffer.from(`${w.k}:${w.s}`).toString('base64');
  const get = async (p) => { const r = await fetch(base + p, { headers: { Authorization: auth, 'User-Agent': 'Vio/1.0' } }); if (!r.ok) throw new Error(`store ${p.split('?')[0]} → ${r.status}`); return r.json(); };
  console.log(`brand ${B} · store ${w.shop} · currency ${w.currency} · ${IDS.length} ids · ${APPLY ? 'APPLY' : 'dry run'}`);
  const have = await q('SELECT id, origin_id, deleted_at IS NOT NULL borrado FROM product WHERE user_id = ? AND origin_id IN (?)', [B, IDS.map(String)]);
  const send = [];
  for (const id of IDS) {
    const inVio = have.filter((h) => String(h.origin_id) === String(id));
    if (inVio.length && !(e.COMPARE && !APPLY)) { console.log(`SKIP ${id}: already in Vio as ${inVio.map((h) => h.id + (h.borrado ? ' (deleted)' : '')).join(', ')}`); continue; }
    let p; let shown; try { p = await get(`products/${id}?context=edit`); shown = await get(`products/${id}`); } catch (err) { console.log(`SKIP ${id}: ${err.message}`); continue; }
    // The plugin reads prices through WooCommerce's getters, so a campaign plugin's discount is in them; the raw fields do not have it.
    const raw = `${p.regular_price}/${p.sale_price || '-'}`;
    p.regular_price = shown.regular_price; p.sale_price = shown.sale_price;
    const want = EXPECT[String(id)]; const priceNote = `raw ${raw} · shown ${shown.regular_price}/${shown.sale_price || '-'} (price ${shown.price}, on_sale ${shown.on_sale})` + (want ? (String(want[0]) === String(shown.regular_price) && String(want[1] || '') === String(shown.sale_price || '') ? ' · = shop page' : ` · SHOP PAGE SAYS ${want[0]}/${want[1] || '-'}`) : '');
    const why = p.type !== 'simple' ? `type ${p.type}` : p.status !== 'publish' ? `status ${p.status}` : !p.regular_price ? 'no price' : '';
    const dto = toDto(p, w.currency);
    console.log([why ? `SKIP (${why})` : 'send', p.id, p.sku, String(p.name).slice(0, 56), `${dto.price.amount}${dto.price.compareAt ? ' (før ' + dto.price.compareAt + ')' : ''} ${w.currency}`, `stock ${dto.quantity}${p.manage_stock ? '' : ' (store does not manage stock)'}`, `img ${dto.images.length}`, `cat ${(p.categories || []).map((x) => x.name).join('/')}`, `desc ${String(p.description || '').length} ch`, p.date_on_sale_to ? `sale until ${p.date_on_sale_to}` : '', priceNote].filter(Boolean).join(' | '));
    if (e.DUMP) console.log('DTO ' + JSON.stringify(dto));
    if (!why) send.push(dto);
  }
  console.log(`to send: ${send.length}`);
  if (APPLY && send.length) {
    const creds = await q('SELECT ac.id, ac.api_token t, (SELECT COUNT(*) FROM ecom_user eu WHERE eu.api_credential_id = ac.id AND eu.woo_connection_id = ? AND eu.deleted_at IS NULL) deLaTienda FROM api_credential ac WHERE ac.user_id = ? ORDER BY deLaTienda DESC, ac.id DESC', [w.id, B]);
    if (!creds.length || !creds[0].t) throw new Error('the brand has no API credential');
    console.log(`credential ${creds[0].id}${creds[0].deLaTienda ? ' (the store connection\'s own)' : ''} of ${creds.length}`);
    for (let i = 0; i < send.length; i += 10) {
      const batch = send.slice(i, i + 10);
      const r = await fetch(`${EDGE}/api/products/create-sqs`, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json; charset=utf-8', Authorization: creds[0].t }, body: JSON.stringify({ products: batch.map((product) => ({ product })) }) });
      const body = await r.json().catch(() => null);
      console.log(`batch ${i / 10 + 1}: ${batch.map((d) => d.originId).join(',')} → HTTP ${r.status}, messageId ${body && body.messageId ? 'yes' : 'NO'}`);
    }
  }
  await c.end();
})().catch((err) => { console.log('ERR', String(err.message).split('\n')[0]); process.exit(1); });
