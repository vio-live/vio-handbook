// Read-only probes of QA through its public entry points, one per service of the purchase path.
// Nothing is created: the cart and checkout ids asked for do not exist. Keys are read from files and never printed.
import { readFileSync } from 'node:fs'
// SURFACE_KEY_FILE: a file holding the PUBLIC key of a QA surface (never commit the key itself)
const surfaceKey = readFileSync(process.env.SURFACE_KEY_FILE, 'utf8').trim().split(/\s+/).pop()
const get = (url, init = {}) => fetch(url, { ...init, signal: AbortSignal.timeout(Number(process.env.TIMEOUT || 20000)) })
let bad = 0
const line = (label, ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${text}`) }
const timed = async (label, fn) => {
  const t0 = Date.now()
  try { const r = await fn(); line(label, r.ok, `${r.text} in ${Date.now() - t0} ms`); return r.value }
  catch (e) { line(label, false, `NO ANSWER (${e?.name}) after ${Date.now() - t0} ms`); return null }
}
const config = await timed('campaigns · config of surface 13', async () => {
  const res = await get('https://api-staging.vio.live/v2/mobile/config?platform=web', { headers: { 'X-Api-Key': surfaceKey } })
  const body = await res.json().catch(() => null)
  return { ok: res.status === 200 && Array.isArray(body?.campaigns), text: `HTTP ${res.status}, ${body?.campaigns?.length ?? '?'} campaigns`, value: body }
})
const sponsors = []
for (const c of config?.campaigns ?? []) for (const s of [c.primarySponsor, ...(c.secondarySponsors ?? [])])
  if (s?.commerce?.apiKey && !sponsors.some((x) => x.key === s.commerce.apiKey)) sponsors.push({ name: s.name, key: s.commerce.apiKey, channel: s.commerce.channelId ?? s.commerce.channel ?? '?' })
const first = sponsors[0]
const gql = (label, query, variables = {}, key = first?.key, expect = () => true) => timed(label, async () => {
  const res = await get('https://graph-ql-staging.vio.live/', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: key }, body: JSON.stringify({ query, variables }) })
  const body = await res.json().catch(() => null)
  const err = body?.errors?.[0]?.message
  const hung = /timeout|ETIMEDOUT|ECONNRESET|socket hang up|503|504/i.test(String(err || ''))
  return { ok: !hung && body !== null && expect(body), text: `HTTP ${res.status}${err ? ' — answered: ' + String(err).slice(0, 70) : ' — ' + JSON.stringify(body?.data ?? {}).slice(0, 90)}`, value: body }
})
if (!first) line('sponsors with a commerce key', false, 'none in the config, the GraphQL probes are skipped')
else {
  const ghost = '00000000-0000-4000-8000-000000000000'
  await gql('shopcart · GetCart of a cart that does not exist', `query($id:String!){ Cart { GetCart(cart_id:$id) { cart_id } } }`, { id: ghost }, first.key, (b) => /not found/i.test(b?.errors?.[0]?.message ?? ''))
  await gql('shopcart · GetCheckout of a checkout that does not exist', `query($id:String!){ Checkout { GetCheckout(checkout_id:$id) { id } } }`, { id: ghost }, first.key, (b) => /not found/i.test(b?.errors?.[0]?.message ?? ''))
  for (const s of sponsors.slice(0, 4)) await gql(`api · payment methods (${s.name})`, `query{ Payment { GetAvailablePaymentMethods { name } } }`, {}, s.key, (b) => Array.isArray(b?.data?.Payment?.GetAvailablePaymentMethods))
  await gql(`api+products · products of the channel (${first.name})`, `query{ Channel { GetProducts(currency:"NOK", shipping_country_code:"NO", image_size: large) { id title } } }`, {}, first.key, (b) => (b?.data?.Channel?.GetProducts?.length ?? 0) > 0)
}
console.log(bad ? `${bad} probe(s) failed` : 'all probes answered')
process.exit(bad ? 1 : 0)
