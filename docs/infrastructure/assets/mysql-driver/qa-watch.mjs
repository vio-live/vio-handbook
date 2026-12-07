// One line every few seconds: do QA's public entry points answer? Used around a database restart.
// node qa-watch.mjs <seconds> [intervalSeconds]. Read-only, keys from files, never printed.
import { readFileSync } from 'node:fs'
// SURFACE_KEY_FILE: a file holding the PUBLIC key of a QA surface (never commit the key itself)
const surfaceKey = readFileSync(process.env.SURFACE_KEY_FILE, 'utf8').trim().split(/\s+/).pop()
const seconds = Number(process.argv[2] || 300), every = Number(process.argv[3] || 5)
const get = (url, init = {}) => fetch(url, { ...init, signal: AbortSignal.timeout(8000) })
let channelKey = null
const probe = async (fn) => { const t0 = Date.now(); try { const ok = await fn(); return `${ok ? 'ok' : 'ERR'}(${Date.now() - t0})` } catch (e) { return `${e?.name === 'TimeoutError' ? 'HUNG' : 'DOWN'}(${Date.now() - t0})` } }
const gql = async (query, variables, check) => {
  const res = await get('https://graph-ql-staging.vio.live/', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: channelKey }, body: JSON.stringify({ query, variables }) })
  const body = await res.json().catch(() => null); return check(body)
}
const end = Date.now() + seconds * 1000
let last = ''
while (Date.now() < end) {
  const t = new Date().toISOString().slice(11, 19)
  const config = await probe(async () => {
    const res = await get('https://api-staging.vio.live/v2/mobile/config?platform=web', { headers: { 'X-Api-Key': surfaceKey } })
    const body = await res.json().catch(() => null)
    const s = body?.campaigns?.flatMap((c) => [c.primarySponsor, ...(c.secondarySponsors ?? [])]).find((x) => x?.commerce?.apiKey)
    if (s) channelKey = s.commerce.apiKey
    return res.status === 200 && Array.isArray(body?.campaigns)
  })
  let rest = 'methods=–  products=–  cart=–'
  if (channelKey) {
    const [m, p, c] = await Promise.all([
      probe(() => gql(`query{ Payment { GetAvailablePaymentMethods { name } } }`, {}, (b) => Array.isArray(b?.data?.Payment?.GetAvailablePaymentMethods))),
      probe(() => gql(`query{ Channel { GetProducts(currency:"NOK", shipping_country_code:"NO", image_size: large) { id } } }`, {}, (b) => (b?.data?.Channel?.GetProducts?.length ?? 0) > 0)),
      probe(() => gql(`query($id:String!){ Cart { GetCart(cart_id:$id) { cart_id } } }`, { id: '00000000-0000-4000-8000-000000000000' }, (b) => /not found/i.test(b?.errors?.[0]?.message ?? ''))),
    ])
    rest = `methods=${m}  products=${p}  cart=${c}`
  }
  const state = `config=${config}  ${rest}`.replace(/\(\d+\)/g, '')
  if (state !== last || process.env.ALL) { console.log(`${t}  config=${config}  ${rest}`); last = state }
  await new Promise((r) => setTimeout(r, every * 1000))
}
console.log(`${new Date().toISOString().slice(11, 19)}  end — last state: ${last}`)
