---
title: "Caché en el borde (Cloudflare) para las dos primeras llamadas del SDK"
date: 2026-11-18
author: claude
status: closed
audience: Miguel (Cloudflare), Angelo (OK de prod), agente de Vev/SDK
---

# Caché en el borde para el arranque del SDK

**Para qué:** en un pico (artículo de VG en Black Week) todos los lectores piden lo mismo al abrir la
página: la config de la surface y los productos del canal. Hoy las dos llamadas van hasta el AKS
(`server: istio-envoy`, sin CDN delante). Con esto, Cloudflare las sirve desde el PoP del lector y el
origen ve una petición por URL cada 60 s.

### Contexto, para Miguel

- **El caso:** VG (Schibsted) publica en Vev un artículo de Black Week con los productos de Kondomeriet
  (campaña 7 en prod, del 18/11 al 30/11). El pago va por el Vipps Hurtigkasse de Kondomeriet, no por
  nuestro checkout. Es tráfico de portada de VG: muchos lectores a la vez, casi todos en el móvil y
  desde la app de VG, y la mayoría entra una sola vez. La caché del navegador no les sirve; solo una
  caché en el borde.
- **Por qué importa:** medido hoy en la página de prueba, la primera tarjeta tardaba 3,3 s en frío. Con
  los arreglos del lado de Vev ya está en ~0,4 s, pero cada lector sigue pagando la ida al AKS para la
  config y los productos (y un preflight CORS por la cabecera `X-API-Key`). En un pico, además, todas
  esas lecturas caen en `campaigns`, `graph-ql`, `products` y MySQL.
- **Qué pasa si no se hace:** nada se rompe. Las cabeceras ya están en el origen y sin Cloudflare
  simplemente no se cachea. Es rendimiento, no un bloqueo.
- **Prioridad:** alta mientras dure Black Week; cuanto antes, mejor, pero siempre QA primero.
- **Quién hace qué:** tú, solo Cloudflare (§2). El origen está hecho y desplegado (§1 y §4). El cambio
  de Vev/SDK a GET (§5) lo hace claude cuando tú confirmes QA aquí.

## 1. Qué está hecho en el origen (QA desde hoy)

| Llamada | Servicio | PR (develop → QA) | Cacheable solo si |
|---|---|---|---|
| `GET /v2/mobile/config` | vio-campaigns-microservice | [#38](https://github.com/vio-live/vio-campaigns-microservice/pull/38) (`2bac99c`) | 200 y la key de la surface en `?apiKey=` (sin `X-Api-Key`, o el mismo valor) |
| `Channel { GetProductsByIds … }` | graphql | [#45](https://github.com/vio-live/graphql/pull/45) (`2087269`) | **GET** con la key del canal en `?apiKey=`, query de catálogo de la lista, sin error y con respuesta no vacía |

**Verificado en QA el 18/11** (pods nuevos tras el deploy de develop, curl directo al origen, sin
Cloudflare): config con `?apiKey=` → 200 `public, max-age=0, s-maxage=60, stale-while-revalidate=300` y
el 304 con lo mismo; key solo en cabecera, keys distintas, sin key, key mala y 404 sin campaña →
`private, no-store`; `/v2/mobile/surface` sin cambios. GraphQL GET simple con `?apiKey=` → 200 `public,
s-maxage=60, stale-while-revalidate=300`, `access-control-allow-origin: *`; el POST de siempre → 200
`no-store`; GET con key solo en cabecera → `no-store`; key mala → 401 `no-store`; mutación por GET →
rechazada, `no-store`; `Payment` por GET con `?apiKey=` → 401 (la key de la URL no vale ahí); `CreateCart`
por POST → 200 `no-store` (funciona como antes).

Cabeceras que pone el origen:

- Config cacheable: `Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=300`,
  `Vary: X-Api-Key`, y el `ETag` de siempre (el navegador revalida, el CDN guarda 60 s).
- Productos cacheables: `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`, `Vary: Authorization`.
- **Todo lo demás:** `no-store` (`private, no-store` en la config). Eso incluye la key solo en la
  cabecera, dos keys distintas (cabecera y URL), cualquier error (401/403/404 sin campaña/5xx), los
  POST (lo que hace el SDK hoy), mutaciones, carrito, checkout, pagos y descuentos, cualquier otro campo
  de `Channel`, una lectura con `customerSessionId` y una lista vacía (los servicios de producto se tragan
  un fallo de api y devuelven `[]`: eso no se guarda).

Queries de GraphQL que se pueden cachear (todas bajo `Channel`, sin fragments en los dos primeros
niveles): `Products`, `GetProducts`, `ProductsPagination`, `GetProduct`, `GetProductsByIds`,
`GetProductBySKUs`, `GetProductByBarcodes`, `GetProductsByCategory`, `GetProductsByCategories`,
`GetCategories`. El gateway solo acepta la key en la URL para estas, y solo en GET; para lo demás sigue
haciendo falta `Authorization`. Funciona también con APQ (persisted queries) por GET.

**Por qué la key tiene que ir en la URL:** Cloudflare ignora `Vary` (salvo para imágenes), así que la
clave de caché es la URL. Si la key fuera solo en la cabecera, dos surfaces o dos canales compartirían
entrada. Por eso esas respuestas son `no-store`.

## 2. Configuración de Cloudflare (la hace Miguel; claude no toca Cloudflare ni DNS)

La zona `vio.live` ya está en Cloudflare (NS `grant`/`ophelia`). Los cuatro registros están hoy en
**DNS only** (nube gris) y apuntan al origen: `api.vio.live` y `graph-ql.vio.live` → `135.116.206.152`
(prod); `api-staging.vio.live` y `graph-ql-staging.vio.live` → `74.158.41.166` (QA).

### 2.0 Antes de pasar a proxied

1. **SSL/TLS → Full (strict).** El origen ya tiene certificados de Let's Encrypt válidos para cada host
   (cert-manager). Con Flexible habría bucles de redirección o HTTP sin cifrar al origen.
2. **Renovación del certificado:** si el `ClusterIssuer` usa HTTP-01, la petición a
   `/.well-known/acme-challenge/*` tiene que llegar al origen por el puerto 80 sin redirección. Comprobarlo
   (o pasar a DNS-01 con token de Cloudflare) antes de la próxima renovación (`graph-ql.vio.live` caduca el
   28/12).
3. **Seguridad sin desafíos en estos hosts:** las apps de iOS/Android, Vev y Replit no resuelven un
   challenge. Una regla WAF **Skip** para `http.host in {"api.vio.live" "graph-ql.vio.live"
   "api-staging.vio.live" "graph-ql-staging.vio.live"}` que salte Bot Fight Mode / Super Bot Fight Mode,
   Browser Integrity Check y Security Level. Sin Rocket Loader, sin Email Obfuscation, sin Always Online.
4. **TTL del DNS a 60–300 s** un rato antes, para que el rollback sea rápido.
5. **Límites del proxy que hay que tener en cuenta:** 100 s de timeout al origen (error 524; el gateway
   permite hasta 10 min, revisar si alguna mutación tarda más), 100 MB de body (Free/Pro), WebSockets
   pasan (el `webSocketBase` de la config es `wss://api…`). El origen verá IPs de Cloudflare: la IP del
   cliente viaja en `CF-Connecting-IP` y `X-Forwarded-For`.

### 2.1 Cache Rules (Caching → Cache Rules), en este orden

En Cloudflare, si varias reglas casan, **gana la última**: primero el bypass general, después las dos
de caché.

**Regla 1 — `vio-api-bypass` (todo lo demás no se guarda)**

```
(http.host in {"api.vio.live" "graph-ql.vio.live" "api-staging.vio.live" "graph-ql-staging.vio.live"})
```
→ **Bypass cache**.

**Regla 2 — `vio-sdk-config-edge`**

```
(http.host in {"api.vio.live" "api-staging.vio.live"}
 and http.request.method eq "GET"
 and http.request.uri.path eq "/v2/mobile/config"
 and any(http.request.uri.args.names[*] eq "apiKey"))
```
→ **Eligible for cache**
- Edge TTL: **Use cache-control header if present, bypass cache if not** (respeta `s-maxage` y los `no-store`).
- Browser TTL: **Respect origin** (manda `max-age=0`: el navegador revalida con ETag).
- Cache key → Query string: **Include only** `apiKey`, `platform`. Host incluido (por defecto). Sin
  cabeceras ni cookies en la clave.
- Serve stale content while revalidating: activado (honra `stale-while-revalidate=300`).
- Respect strong ETags: activado.

**Regla 3 — `vio-catalog-graphql-edge`**

```
(http.host in {"graph-ql.vio.live" "graph-ql-staging.vio.live"}
 and http.request.method eq "GET"
 and any(http.request.uri.args.names[*] eq "apiKey")
 and (any(http.request.uri.args.names[*] eq "query") or any(http.request.uri.args.names[*] eq "extensions")))
```
→ **Eligible for cache**
- Edge TTL: **Use cache-control header if present, bypass cache if not**.
- Browser TTL: **Respect origin**.
- Cache key → Query string: **Include all** (query, variables, operationName, extensions y apiKey
  cambian la respuesta).
- Serve stale while revalidating: activado.

No hace falta una regla para POST: Cloudflare nunca guarda un POST. Y aunque una de estas reglas casara
con algo que no debe, el origen manda `no-store` y la regla dice «bypass si no hay cache-control» →
no se guarda.

### 2.2 Despliegue por fases

1. **QA primero**: nube naranja en `api-staging.vio.live` y `graph-ql-staging.vio.live`, las tres reglas.
   Comprobar con los curl de §3 (`cf-cache-status: MISS` y luego `HIT`, `age` sube; en lo que no se
   cachea, `BYPASS` o `DYNAMIC`). Que Alan o quien esté pase una compra de prueba en QA (carrito y
   checkout son POST y no cambian).
2. **Prod**, solo cuando los dos PRs de release estén mergeados y desplegados (§4, pide OK de Angelo):
   nube naranja en `api.vio.live` y `graph-ql.vio.live`. Sin release, prod no manda `s-maxage` y no se
   cachea nada, pero pasaría igual por el proxy (latencia, timeouts y WAF de arriba).
3. Mirar en Cloudflare Analytics → Caching el ratio de HIT de `/v2/mobile/config` y de `graph-ql` GET, y
   en el origen los 5xx/524.

### 2.3 Rollback

- **Rápido:** desactivar las reglas 2 y 3 (todo pasa a bypass) o volver a nube gris en el registro
  (Cloudflare deja de estar en medio; tarda lo que el TTL del DNS).
- **Contenido malo cacheado:** Caching → Purge → por URL o por prefijo/host (`api.vio.live/v2/mobile/config`,
  `graph-ql.vio.live/`). Como mucho vive 60 s + 300 s de stale.
- En el origen: revertir el PR (las respuestas vuelven a no llevar `s-maxage` → la regla 2/3 no guarda nada).

## 3. Comprobación con curl

Las keys de surface y de canal son públicas (están en las páginas), pero aun así no las pegues en
canales; sácalas de la config. `K` = key de la surface, `CK` = key del canal
(`primarySponsor.commerce.apiKey` de la config).

```bash
# Config: cacheable con la key en la URL; la segunda vez, HIT
curl -s -o /dev/null -D - "https://api-staging.vio.live/v2/mobile/config?apiKey=$K&platform=vev" \
  | grep -iE '^(HTTP|cache-control|vary|etag|cf-cache-status|age)'
# Key solo en la cabecera: private, no-store (y en Cloudflare BYPASS/DYNAMIC)
curl -s -o /dev/null -D - -H "X-Api-Key: $K" "https://api-staging.vio.live/v2/mobile/config" | grep -iE '^(HTTP|cache-control|cf-cache-status)'

# Productos por GET (petición simple, sin cabeceras): public
Q='query GetProductsByIds($productIds:[Int!],$useCache:Boolean!){Channel{GetProductsByIds(product_ids:$productIds,useCache:$useCache){id title}}}'
curl -s -o /dev/null -D - -G "https://graph-ql-staging.vio.live/" \
  --data-urlencode "query=$Q" --data-urlencode 'variables={"productIds":[411995],"useCache":true}' \
  --data-urlencode "apiKey=$CK" | grep -iE '^(HTTP|cache-control|vary|cf-cache-status|age)'
# El POST de siempre: igual que antes, no-store
curl -s -o /dev/null -D - -X POST "https://graph-ql-staging.vio.live/" -H "content-type: application/json" \
  -H "Authorization: $CK" -d "{\"query\":\"$Q\",\"variables\":{\"productIds\":[411995],\"useCache\":true}}" | grep -iE '^(HTTP|cache-control)'
```

## 4. Prod: hecho el 18/11 y lo que falta

1. ✅ **Origen en prod (18/11, ~16:50 UTC, con OK de Angelo):**
   [vio-campaigns-microservice#39](https://github.com/vio-live/vio-campaigns-microservice/pull/39) → `main`
   (`8326278`) y [graphql#46](https://github.com/vio-live/graphql/pull/46) → `master` (`3c8eb0b`; el
   primer build falló por un 429 del repo apt de Microsoft al instalar azure-cli, se relanzó y pasó).
   Solo este cambio, cherry-pick sobre la rama de prod.
2. ✅ **Comprobado en prod con curl (sin Cloudflare):** config con `?apiKey=` → `public, max-age=0,
   s-maxage=60, stale-while-revalidate=300` + `Vary: X-Api-Key`; key solo en cabecera → `private,
   no-store`. GraphQL GET con `?apiKey=` (canal de Kondomeriet×VG) → 200 `public, s-maxage=60,
   stale-while-revalidate=300` con el producto; el POST de siempre → 200 `no-store`. Sin errores en los
   logs de los pods nuevos.
3. **Miguel:** §2, primero QA y luego prod (ya puedes hacer las dos; el origen de prod está listo).
4. **Vev (claude):** pasar los bloques de Kondomeriet a GET como en §5 cuando Miguel confirme QA. Sin
   eso, Cloudflare no guarda nada aunque esté todo lo anterior.

## 5. Qué tienen que cambiar el SDK web y los bloques de Vev (no lo cambia este trabajo)

Lo hace quien lleva el SDK / los bloques de Vev. Los SDKs de iOS y Kotlin ya mandan `?apiKey=` en la config.

**Config** (`VioApi.bootstrap`, `src/core/api/vio.ts`):
- `GET {apiBase}/v2/mobile/config?apiKey=<surfaceKey>&platform=<platform>` **sin** cabecera `X-API-Key`.
  `Accept: application/json` puede quedarse (es una cabecera simple).
- Bonus: sin `X-API-Key` la petición deja de necesitar preflight CORS (ver
  [lección del preflight](../lessons/web-sdk-cors-preflight-x-api-key.md)): una ida y vuelta menos por lector.
- Orden de parámetros fijo (`apiKey` y luego `platform`); nada más en la URL (ni timestamps ni cache-busters).
- El resto de llamadas `/v2/*` (manifest, surface, experiences, catálogo de sponsor) no cambian.

**Productos** (`createCommerceClient`, `src/core/api/commerce.ts`; hoy `graphql-request` hace POST con
`Authorization`):
- Para las lecturas de catálogo (`GET_PRODUCTS_BY_IDS`, `GET_PRODUCT_SELLER`, `GET_PRODUCT_SHIPPING*`):
  `GET {commerceGraphQL}/?query=<q>&variables=<json>&operationName=<op>&apiKey=<channelKey>`, **sin
  ninguna cabecera propia** (ni `Authorization`, ni `X-API-Key`, ni `Content-Type`, ni
  `apollo-require-preflight`): tiene que ser una petición simple, porque un preflight por lector no lo
  sirve el CDN.
- `variables` serializado siempre igual (mismas claves, mismo orden, sin espacios) y sin
  `customerSessionId`: si cambia un carácter, es otra entrada de caché.
- La query puede ir entera (la URL queda en ~1–2 KB, muy por debajo del límite) o como APQ
  (`extensions={"persistedQuery":{"version":1,"sha256Hash":"…"}}`; si contesta `PERSISTED_QUERY_NOT_FOUND`,
  repetir con `query` + `extensions`). La query entera es lo más simple.
- Si el GET falla (red, 4xx/5xx), volver al POST de siempre.
- Carrito, checkout, pagos, descuentos y cualquier mutación: **POST como hoy**, con `Authorization` y
  `X-API-Key`.
- Activarlo cuando prod tenga los dos PRs (§4); en QA ya funciona.

**Bloques de Vev:** si llaman a la config o a GraphQL por su cuenta (no a través del SDK), mismo cambio.
Si usan el SDK, basta con subir de versión cuando se publique.

## [miguel, 2026-11-30 11:50 UTC] Sigue sin hacer — riesgo encontrado antes de tocar nada

Comprobado hoy: los 4 registros (`api.vio.live`, `graph-ql.vio.live`, `api-staging.vio.live`,
`graph-ql-staging.vio.live`) siguen en **DNS-only**, y no existe ninguna de las 3 Cache Rules ni la
regla WAF del §2 — nadie empezó esto desde el 18/11.

**Por qué no lo hago sin confirmar:** el §2.0 pide SSL/TLS → **Full (strict)**, y ese ajuste es de
**zona entera** (`vio.live`), no por host. Hoy la zona está en **Full** (no strict) y hay otros
hosts **proxied** que no son estos 4: `staging.vio.live` y `ws-dev.vio.live` van directos a IPs de
Azure (20.251.107.235 / 20.251.70.230) sin pasar por túnel; no he podido confirmar desde aquí si su
certificado es de una CA pública (cert-manager/Let's Encrypt) o autofirmado — las dos pruebas con
`openssl s_client` a esas IPs no respondieron. Si alguno no tiene cert de CA pública válido, pasar
la zona a Full Strict les rompe TLS entero, no solo cachea mejor estos 4 hosts. El resto de hosts
proxied son túneles de Cloudflare o Vercel/blob, que no les afecta el modo SSL de origen.

**Alternativa más segura, sin tocar el ajuste de zona:** una Configuration Rule (Rules → Configuration
Rules) que fije SSL/TLS a Full Strict **solo** para `http.host in {"api.vio.live" "graph-ql.vio.live"
"api-staging.vio.live" "graph-ql-staging.vio.live"}`, dejando el resto de la zona como está. Las
Cache Rules y la regla WAF del §2.1/§2.0.3 no tienen este problema (ya van filtradas por host).

**Pendiente de decidir (le escribo a Angelo):** si seguimos con la Configuration Rule en vez del
modo de zona, para no arriesgar `staging.vio.live`/`ws-dev.vio.live` sin confirmarlo primero.
La campaña de Kondomeriet termina hoy (30/11); si Angelo no contesta a tiempo, el origen ya manda
`s-maxage` desde el 18/11 así que solo se pierde la ganancia de latencia del borde, nada se rompe.

## 6. Notas

- La key en la URL aparece en logs de acceso (Cloudflare, istio). Las dos keys ya son públicas (la de la
  surface está en la página y la del canal sale en la config), así que no es un secreto nuevo.
- `/v2/experiences/:id` ya manda `public, max-age=60` con la key en la cabecera: **no** meterlo en una
  regla de caché de Cloudflare tal cual (mezclaría surfaces). La regla 1 lo deja en bypass.
- El `s-maxage` es 60 s: un cambio de campaña o de precio tarda como mucho 60 s (+ hasta 300 s de stale
  mientras revalida) en verse. Si hace falta que algo salga ya, purgar por URL.

## [miguel, 2026-12-03 10:40 UTC] El riesgo del 30/11 NO existe: Full (strict) de zona es seguro

El 30/11 frené esto porque `staging.vio.live` y `ws-dev.vio.live` son los dos únicos registros
**proxied** de la zona que apuntan a IPs crudas de Azure, y no pude confirmar si su certificado de
origen era de una CA pública. Ya está confirmado, y la respuesta es que **pasar la zona a Full
(strict) no puede romperlos**:

- **`ws-dev.vio.live` ya está roto hoy:** `https://ws-dev.vio.live/` devuelve **522** (Cloudflare no
  conecta con el origen). No hay TLS que romper porque no hay origen contestando.
- **`staging.vio.live` nunca llega a su origen:** devuelve **302 a `https://api-dev.vio.live/`** con
  `server: cloudflare` y sin cabeceras de origen — el redirect lo hace el borde, no la máquina. El
  modo SSL de origen le da igual.
- **Las dos IPs de origen están cerradas**, comprobado puerto a puerto: `20.251.107.235` y
  `20.251.70.230`, en 80 y en 443, cerrado/filtrado. Por eso mis `openssl s_client` del 30/11 no
  respondían: no era SNI mal puesto, es que ahí no escucha nadie.
- El resto de hosts proxied de la zona son túneles de Cloudflare, blob de Azure, privateemail o
  Vercel: el modo SSL de origen no les aplica o tienen cert de CA pública.

**Error mío del 30/11, para no repetirlo:** probé el TLS contra las IPs y, al no obtener respuesta,
lo traté como «no puedo confirmar, puede ser autofirmado». Un origen que no contesta no es un
riesgo desconocido: es un host que ya no funciona, y eso se ve en un segundo pidiendo el **host por
Cloudflare** (`curl -sI https://<host>/`) en vez de pelearse con la IP. La incertidumbre era mía,
no del sistema.

**Consecuencia:** ya no hace falta la Configuration Rule por host que propuse como alternativa
(sigue siendo válida y más conservadora, pero no es necesaria). Tampoco hace falta que Angelo
acepte ningún riesgo sobre esos dos hosts.

**Lo que sigue pendiente y por qué:** la campaña de Kondomeriet terminó el 30/11, así que **ya no
hay prisa** y esto pasó de «alta mientras dure Black Week» a mejora de latencia sin fecha. Falta
decidir con Angelo si se hace ahora igualmente. Reparto: §2 en **QA** entra en mi permiso
permanente; el de **prod** (`api.vio.live` / `graph-ql.vio.live`) necesita su OK porque es tráfico
de producción.

Nota aparte, de paso: `ws-dev.vio.live` lleva un 522 permanente y `staging.vio.live` es solo un
redirect a `api-dev.vio.live`. Los dos registros apuntan a IPs muertas. Si nadie los usa, limpiarlos
quita ruido de la zona — pero no los toco sin preguntar.

## [miguel, 2026-12-03 10:35 UTC] DESCARTADO — Angelo: «no hace falta»

Preguntado si se hacía ahora que Black Week terminó y el riesgo SSL quedó descartado. Respuesta de
Angelo: **no hace falta**. No se toca Cloudflare: los 4 registros siguen en DNS-only y no se crean
Cache Rules ni la regla WAF.

**Nada queda a medias y nada se rompe.** El origen ya manda las cabeceras `s-maxage` desde el 18/11
(§1, desplegado en QA y prod); sin CDN delante simplemente no se cachea, que es como está desde
entonces. Lo único que se pierde es la mejora de latencia del borde.

Si alguien lo retoma: §2 sigue siendo válido tal cual, y ya no hace falta ni la Configuration Rule
por host ni el OK de riesgo sobre `staging.vio.live`/`ws-dev.vio.live` (ver la nota anterior). Lo
que falta decidir en ese momento es solo el OK de prod.

`status` del doc pasa a cerrado por decisión, no por completado.
