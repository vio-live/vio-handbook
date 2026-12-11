---
title: "Replit (Mote & Livsstil) y la demo web: pasar a Vio Commerce"
date: 2026-10-15
owner: angelo
status: live
---

# Replit (Mote & Livsstil) y la demo web: pasar a Vio Commerce

Qué necesita cada host web que embebe el SDK para funcionar solo contra Commerce, y el prompt listo
para pegar al agente de Replit. Contexto: [web-sdk](../architecture/web-sdk.md),
[ADR-0030](../decisions/0030-api-staging-por-dns-al-micro-y-hosts-vio-api-vs-commerce.md),
[journal del 15/10](../journal/2026-10/2026-10-15-audit-analytics-y-tiempo-real-sdks.md).

## Qué cambia para un host web

| Pieza | Antes (vio-backend) | Ahora (Commerce) |
|---|---|---|
| Host | `api-staging.vio.live` servido por vio-backend en Oracle | mismo host, micro de campañas en AKS QA (se apaga de noche y fines de semana) |
| Key | key de client app de vio-backend | **key de surface** del dashboard de Commerce (Surfaces). Las viejas → `401 Invalid API key` |
| SDK | `@vio-live/web-sdk` 0.19.0 | **0.21.0** (npm, 15/10): `campaign_id` real, `order_id` solo de Vio, `X-Api-Key` en el fetch; API de `init`, componentes y eventos `vio:*` sin cambios; solo se quita el tipo `BootstrapResponse.campaignId` |
| `GET /v2/web/brands` | key | igual |
| `GET /v2/mobile/config` | lo llama el SDK | igual |
| `GET /v2/commerce/sponsors/:id/catalog` | **sin auth** | **key de surface** y el `id` tiene que ser brand de la surface; misma respuesta; Commerce caído → **502** en 8 s (antes 200 con `total: 0` tras 40 s); caché de 45 s. Micro [#13](https://github.com/vio-live/vio-campaigns-microservice/pull/13), mergeado 15/10 tarde |
| Ids de brand | `sponsors.id` de vio-backend | id de usuario de la brand en Commerce: **los `vio_sponsor_id` guardados en artículos viejos ya no corresponden** |
| Analytics | `events-staging` con la key vieja | `events-staging` con la key de surface; el colector la valida contra el micro |

**Lo que hace falta de nuestro lado antes de que el host pueda probar:** una surface por host en el
dashboard (publisher Aller, tipo web) con una campaña cuya brand tenga channel con key, y pasarle la key
al agente. Sin campaña, `/v2/web/brands` devuelve `[]` y el bootstrap da 404 `NO_ACTIVE_CAMPAIGN`.

## Prompt para el agente de Replit (Mote & Livsstil)

> **Contexto en dos líneas.** El backend de Vio al que apuntabas (`api-staging.vio.live` servido por *vio-backend*) ha sido sustituido por Vio Commerce: mismo host, otro servidor. Las keys antiguas ya no valen, el SDK tiene versión nueva y una de las tres rutas que usas cambia de auth. Nada más cambia en tu integración.
> 
> ## 1. SDK: `@vio-live/web-sdk` 0.19.0 → **0.21.0**
> ```bash
> pnpm add @vio-live/web-sdk@0.21.0
> ```
> - Sin cambios en `Vio.init(...)`, en los componentes ni en los eventos `vio:*` que escuchas. La única eliminación es de tipos: `BootstrapResponse.campaignId` (nunca existió en la respuesta; si lo leías, era `undefined`).
> - Nuevo (opcional): el `detail` de `vio:payment-success` trae `checkoutId`; exports `resolveCampaignId` y `purchaseFromPaymentSuccess` si quieres la misma atribución que el SDK.
> - Qué arregla para ti: los eventos de analytics llevan `campaign_id` real (antes siempre 0), `order_id` consistente (siempre el id de Vio, nunca el del proveedor de pago) y la key viaja en la cabecera `X-Api-Key` (antes el colector os limitaba por IP).
> 
> ## 2. Key y entorno
> - **Key nueva**: `VIO_API_KEY=<key de la surface "Mote & Livsstil (Replit)">` (te la pasa Angelo; viene del dashboard de Commerce → Surfaces). La anterior responde `401 Invalid API key`.
> - `Vio.init({ apiKey, environment: 'testing' })` como hasta ahora. No pongas `apiBase`/`graphQLBase` a mano.
> - Comprobación de arranque: `curl -s -H "X-Api-Key: $VIO_API_KEY" https://api-staging.vio.live/v2/web/brands` → `{ "surface": {...}, "brands": [ ... ] }` con la brand que Angelo os asigne. Si sale `[]`, la surface aún no tiene campaña con esa brand: avisad.
> 
> ## 3. Las tres rutas
> | Ruta | Antes | Ahora |
> |---|---|---|
> | `GET /v2/web/brands` | key en `X-Api-Key` | igual |
> | `GET /v2/mobile/config` | la llama el SDK | igual |
> | `GET /v2/commerce/sponsors/{id}/catalog` | **sin auth** | **requiere `X-Api-Key`** con la key de la surface, y el `{id}` tiene que ser una brand de esa surface (si no, 404). Misma respuesta y mismos errores (`422 SPONSOR_MISSING_COMMERCE_KEY`, `502`). Llamadla desde vuestro servidor, donde ya vive la key, no desde el navegador. |
> 
> `{id}` sigue siendo el `id` que devuelve `/v2/web/brands` (el `vio_sponsor_id` que guardáis en el artículo). Ojo: **los ids de brand cambiaron** con la migración a Commerce: los `vio_sponsor_id` guardados en artículos antiguos ya no corresponden. Revisadlos contra `/v2/web/brands` y reasignad la brand en los artículos de prueba.
> 
> ## 4. Horario
> `api-staging` se apaga de noche (23:00 UTC) y los fines de semana. Fuera de ese horario el bootstrap del SDK y el picker fallan; el colector de analytics sigue aceptando eventos de keys conocidas.
> 
> ## 5. Qué probar y reportar (con ids: surface, checkout, orden)
> 1. Arranque: `/v2/web/brands` con la key nueva → la brand; artículo con bloque de productos → el picker lista productos (precio, imagen).
> 2. Página pública: carrusel/ficha/carrito/checkout con Vipps y Stripe test (la key de commerce del checkout la da el bootstrap; no la pegáis vosotros).
> 3. Vuelta de pago por query string (Qliro/Kustom/Walley) → `vio:payment-success` con `checkoutId`.
> 4. Analytics: en un rato, Angelo comprueba en el dashboard de Commerce que llegan vistas, clics y compras con `campaign_id` ≠ 0.
> 5. Klarna sigue en 401 en QA: es la credencial de la brand en Klarna, no vuestro código. Marcadlo y seguid.

## La demo de ventas `vio-web` (`vio-demo.vercel.app`)

El repo de GitHub `angelosv/vio-web` (12/08) es una cáscara de desarrollo que aliasa el SDK desde un
checkout local, no desde npm: no refleja lo que está publicado. La copia que se despliega vive en Replit.
Mismo prompt que arriba, con su propia surface, y además: pasar de `environment: 'development'` a
`'testing'`, sacar `apiBase`/`graphQLBase` del `init` (con `environment` basta) y, si la base del demo
sigue en 0.5.x, revisar la API usada (`Vio.cart.addManual`, `Vio.checkout.startKlarnaInstant`,
`resumeKlarnaReturn`, `selectPaymentMethod`) contra 0.21.0 antes de subir.

## Slots, artículo y atribución por campaña (SDK web 0.23.1, 16/10) — instrucciones para el agente de Replit

Lo que la página tiene que hacer es mínimo y es **el mismo estándar que Vev** (ADR-0034):

1. `npm i @vio-live/web-sdk@0.24.0` (ni la 0.23.0 ni la 0.23.1: la 0.24.0 añade la campaña de la página) y
   `Vio.init({ apiKey, platform: 'web' })` (o `'custom-web'`). **Campaña por artículo, el estándar de Vev:** la página del
   artículo lleva `data-vio-campaign="<id de la campaña>"` en el `body` (junto al `data-vio-scope`); sus componentes se
   registran bajo esa campaña y el dashboard la ve como «From page» y puede reasignar. Sin el atributo, campaña por defecto.
2. **Un slot por sitio de la plantilla, sin nombrar nada:** cada `<vio-product>`, `<vio-product-carousel>` y
   `<vio-product-detail>` se registra solo con un id automático (`carousel-1`, `card-3`…) y aparece en la surface del
   dashboard para asignarle campaña. Si la misma plantilla sirve varios artículos y se quiere **campaña por artículo**,
   la página del artículo lleva una sola línea:
   `<body data-vio-scope="article-<id>" data-vio-scope-name="<título del artículo>">` → los slots pasan a ser
   `article-<id>-carousel-1`, con nombre legible «Carousel 1 · <título>». Un `vio-slot="..."` explícito en un elemento
   sigue valiendo para nombrar o agrupar; `vio-slot-name` pone el nombre.
3. **El artículo** se resuelve solo: `<link rel="canonical">`/`og:url` y `og:title`/`<title>`; para fijarlo,
   `<meta name="vio:content-id" content="...">` y `<meta name="vio:content-title" content="...">` (id ≤ 128 chars; si
   la URL es más larga el SDK pasa al siguiente candidato).
4. **Atribución**: todos los eventos de cada elemento llevan slot, campaña, sponsor y artículo; el carrito recuerda de
   qué componente vino cada unidad y la compra se reporta una vez por campaña presente en el carrito. La página no tiene
   que hacer nada.

Comprobación: en la surface del dashboard aparecen los slots con su nombre; al asignar una campaña a uno, ese componente
muestra los productos de esa campaña en la siguiente carga; en analytics los eventos de ese componente llevan su
`campaign_id` y `content_id`. PRs: [vio-web-sdk #82](https://github.com/vio-live/vio-web-sdk/pull/82) y
[#83](https://github.com/vio-live/vio-web-sdk/pull/83).


## Replit a la 0.26.1 y paridad con Vev (21/10) — prompt completo para el agente de Replit

> [claude, 2026-10-21] Sustituye a las dos secciones de prompt anteriores (0.21.0 y 0.24.0): es la integración entera,
> de cero a lo que hoy hace Vev. **Estado observado el 21/10:** el sitio publicado `www.moteoglivsstil.no` no carga el
> SDK (ni una referencia a Vio en su bundle) y el artículo
> [«10 nyheter vi ønsker oss nå»](https://www.moteoglivsstil.no/mote/annet/10-nyheter-vi-onsker-oss-na) tiene cinco
> cajas de producto estáticas de afiliación, todas de Careless. Lo de Vio, si existe, está solo en el entorno de
> desarrollo de Replit.

### Lo que tiene que existir en QA antes de pasar el prompt (nuestro lado)

1. **Surface web** «Mote & Livsstil (Replit)» del publisher Aller, con su key, en el dashboard de staging.
2. **Brand Careless en QA** con un channel activo (Stripe test y Vipps test) y los cinco productos del artículo
   (no están en prod: salen de la tienda de Careless con el import de
   [`assets/2026-10-21-careless-qa`](./assets/2026-10-21-careless-qa/README.md)).
3. **Una campaña** «Careless · 10 nyheter» en esa surface con Careless de brand principal, activa. Careless en QA
   es el usuario 1338, con los cinco productos ya importados; falta su channel.
4. La key de la surface, al agente de Replit (la pega Angelo; nunca en el repo).

### El prompt

> [claude, 2026-10-21, tarde] Reescrito con el modelo de Vev: configuración global con la key, y sponsor y
> campaña por artículo (pedido de Angelo).

> **Contexto.** Mote & Livsstil vende dentro del artículo con Vio: el lector añade al carrito y paga sin salir del sitio, y cada venta queda atribuida al artículo, a la marca (sponsor) y a la campaña. Esto sustituye a las instrucciones anteriores de Vio. Es el mismo modelo que ya usa Vev: una configuración global con la key y, en cada artículo, un sponsor y una campaña.
>
> **1. SDK.** `npm i @vio-live/web-sdk@0.26.1`. Importa `Vio` y registra los elementos con `import '@vio-live/web-sdk/ui'`, o usa los wrappers de `@vio-live/web-sdk/react`.
>
> **2. Configuración global (ya la tenéis).** La key de la surface vive en vuestra configuración global. Con ella:
> ```ts
> Vio.init({ apiKey: VIO_API_KEY, environment: 'testing', platform: 'web', campaignId: <vioCampaignId del artículo, o nada> })
> Vio.analytics.start({ host: 'replit', requireConsent: true })
> // CMP (Didomi): con consentimiento de medición → Vio.analytics.setConsent(true); si se retira → setConsent(false)
> ```
> - `environment: 'testing'` es QA (`api-staging.vio.live`). No pongas `apiBase` ni `graphQLBase`. En producción: otra key y `'production'`.
> - Sin `Vio.analytics.start()` no se envía ningún evento.
> - La key es de tienda, como la publicable de Stripe: puede ir al navegador.
> - Al cambiar de artículo en la SPA con otra campaña, vuelve a llamar a `Vio.init` con el `campaignId` nuevo, o pon `data-vio-campaign` en el `<body>` antes de montar los bloques (punto 4).
>
> **3. En el CMS, dos campos por artículo: «Vio-sponsor» y «Vio-kampanje».** Usad estos nombres: «Kampanjer» ya son vuestras ofertas de afiliación. Los datos salen de vuestro servidor con la key en la cabecera `X-Api-Key`:
> - **Vio-kampanje:** `GET https://api-staging.vio.live/v2/mobile/config?platform=web` → `availableCampaigns[]` con `id`, `name`, `status` (`active`, `paused`, `scheduled`), `isDefault`, `startDate`, `endDate`. Listadlas con su estado, activas primero. Vacío = sin campaña propia. Se puede elegir una pausada o programada: el artículo queda preparado.
> - **Vio-sponsor:** `GET https://api-staging.vio.live/v2/web/brands` → las marcas de la surface, con `connected`. Deshabilitad las que no están conectadas.
> - **La regla que une los dos, igual que en Vev:**
>   1. Si la campaña elegida está **activa**, el artículo vende por el **sponsor principal de esa campaña**: `campaigns[]` de la misma config, entrada con ese `id`, campo `primarySponsor`. El campo Vio-sponsor muestra ese sponsor y no se edita. Avisad al editor: «Los bloques venden por el sponsor principal de esta campaña».
>   2. Si no hay campaña, o está pausada o programada, vende por el **Vio-sponsor** elegido. Cuando la campaña se active, pasa a la regla 1.
>   3. Si el sponsor o la campaña guardados ya no aparecen en la respuesta, no valen: decídselo al editor y usad el primer sponsor de la lista.
> - **El selector de productos** pide el catálogo del sponsor que resulta de esa regla: `GET /v2/commerce/sponsors/{sponsorId}/catalog`, desde el servidor con la key. Guardad cada producto como `sponsorId:productId`.
> - **Si cambia el sponsor que resulta, vaciad los productos elegidos:** los ids son de un canal concreto y en otro sponsor no existen o son otro producto.
>
> **4. La página del artículo.** En el `<body>`, antes de montar los bloques:
> ```html
> <body data-vio-scope="article-<id>" data-vio-scope-name="<título>" data-vio-campaign="<vioCampaignId>">
> ```
> - `data-vio-campaign` solo si el artículo tiene campaña. El SDK lee estos atributos al montar cada bloque y no observa el `<body>`: en un cambio de ruta, actualizadlos y volved a montar los bloques. Quitadlos fuera de los artículos.
> - Mantened por ruta `<link rel="canonical">`, `og:url` y `og:title`, o poned `<meta name="vio:content-id" content="article-<id>">` y `<meta name="vio:content-title" content="<título>">`. El id no pasa de 128 caracteres.
>
> **5. Bloques de producto.** Las cajas estáticas «Anbefalte produkter (annonselenker)» pasan a ser elementos de Vio con referencias, nunca con precio ni imagen copiados:
> ```html
> <vio-product sponsor-id="<sponsorId>" product-id="<productId>"></vio-product>
> <vio-product-carousel product-refs="<sponsorId>:<productId>,<sponsorId>:<productId>" disclaimer="annonselenker"></vio-product-carousel>
> <vio-cart></vio-cart>  <!-- una vez, en la raíz de la app -->
> ```
> - No nombréis los slots: cada bloque se registra solo (`article-<id>-card-1`, `article-<id>-carousel-1`) y sale en el dashboard con el título del artículo. `vio-slot-name` es opcional.
> - El dashboard puede reasignar un slot a otra campaña: la atribución sigue al dashboard y el bloque sigue mostrando sus productos.
> - Mantened el aviso *annonse* junto al bloque.
>
> **6. Botones propios.** Si añadís al carrito con un botón vuestro: `Vio.cart.addProduct({ product, sponsorId, origin: Vio.attribution(slot) })`, o `origin: e.detail.origin` desde el evento del bloque.
>
> **7. Pagos.** Stripe y Vipps de test en QA. La vuelta del pago llega a la misma URL con parámetros (`vio_payment`, `vio_method`, `checkout_id`): el router no debe borrar la query al cargar. Al terminar se emite `vio:payment-success` con `checkoutId` y `buyerRef`.
>
> **8. Vuestra analítica, opcional.** Para copiar el embudo a `/api/track`, escuchad `vio:product-click`, `vio:added-to-cart`, `vio:checkout-open` y `vio:payment-success`. Nunca guardéis un email; `buyerRef` sí.
>
> **9. Lo que hace Vio solo.** La privacidad de la surface (`standard` o `minimal`) la aplica el SDK. Si una campaña termina, el artículo sigue vendiendo por la marca de la surface, sin campaña.
>
> **10. Horario.** QA se apaga de 23:00 a 06:30 UTC y los fines de semana.
>
> **11. Qué comprobar y reportar,** con ids de artículo, checkout y orden:
> 1. En el CMS, Vio-kampanje lista «Careless · 10 nyheter» y Vio-sponsor lista Careless.
> 2. Con la campaña activa, el selector de productos muestra el catálogo de Careless.
> 3. En el artículo, los bloques muestran producto, precio e imagen en vivo.
> 4. En la consola, `Vio.attribution()` devuelve `campaignId`, `sponsorId`, `contentId` y `contentTitle` del artículo.
> 5. Una compra con Vipps test y otra con Stripe test: `vio:payment-success` con `checkoutId`.

### Probar el flujo con Replit en QA (nuestro lado, después de su deploy)

1. **Dashboard → surface de Replit:** aparecen los slots `article-<id>-…` con el título del artículo y «From page» en la
   campaña elegida.
2. **Compra de dos artículos distintos** en un carrito, con Vipps test: la orden tiene `surface_id`, `campaign_id`,
   `content_url` y una línea por origen; en analytics, una compra en la campaña con `content_id` del artículo.
3. **Reasignar desde el dashboard** un slot a otra campaña: en la siguiente carga el bloque sigue al dashboard.
4. **Cancelar la orden** desde el portal: el dinero vuelve y el dashboard resta la venta (ADR-0036).
5. **Pausar la campaña:** el artículo sigue vendiendo sin campaña (ADR-0037).

## SDK 0.27.0: nombre y logo de la brand (21/10, pedido de Replit)

> [claude, 2026-10-21] Replit pidió que el SDK muestre el nombre y el logo del sponsor en la ficha, el checkout y la
> confirmación, siempre del pedido y no del artículo, también al volver de Vipps y al recargar.
> [vio-web-sdk #91](https://github.com/vio-live/vio-web-sdk/pull/91) y el release
> [#92](https://github.com/vio-live/vio-web-sdk/pull/92) (`main` `4d4e1e2`). Publicar en npm: Angelo.

Texto para el agente de Replit, cuando la 0.27.0 esté en npm:

> Actualizad a `@vio-live/web-sdk@0.27.0`. Lo que pedisteis ya lo hace el SDK:
> - **Ficha** (`<vio-product-detail>`): arriba, el logo de la marca que vende. Sin logo, la línea superior ya nombra al
>   vendedor.
> - **Checkout:** en la cabecera, «Du handler hos» con el logo o el nombre de la marca del carrito que se paga.
> - **Confirmación del SDK:** «Takk for bestillingen! Du har handlet hos {marca}.» con el logo, también al volver de Vipps.
> - **Vuestra propia confirmación:** `vio:checkout-open` y `vio:payment-success` traen `detail.sponsor = { id, name,
>   logoUrl }`. Tras recargar, `await Vio.checkout.getOrderReference(checkoutId, sponsorId)` devuelve
>   `{ orderNumber, buyerRef, sponsor }`; guardad `checkoutId` y `sponsorId` en la URL de vuestra confirmación.
>   `Vio.sponsorIdentity(sponsorId)` da `{ id, name, logoUrl, avatarUrl }` en cualquier momento.
> - La marca es siempre la del checkout que se paga, nunca la del artículo abierto. Sin logo, el nombre.

---

## PRODUCCIÓN (23/10) — prompt para el agente de Replit, con luz verde de Angelo

> [miguel, 2026-10-23] Angelo: «tengo luz verde para migrar a Replit de prod». Esta sección
> **sustituye** a la del 21/10 para el salto a producción. Todo lo de aquí está **medido contra
> prod hoy**, no inferido de QA.

### La corrección que hay que leer antes de copiar nada: la key NO es la del channel

El checklist decía (B3, B6) que la api key del channel 480 — `DWWWP0S-…` — «es la que va en el
Replit». **Es falso y es bloqueante.** El bootstrap del SDK pega contra `api.vio.live`, que es
**el micro de campañas entero** (`virtual-service-campaigns-prod`), y su guarda es
`SurfaceKeyGuard`: busca la clave en `surface.api_key` y exige `status = 'active'`. Con la key del
channel responde **401 `Invalid API key`** y la página no arranca.

Medido hoy contra prod:

| Petición | Key del channel | Key de la surface |
|---|---|---|
| `GET /v2/mobile/config?platform=web` | **401** | **200** |
| `GET /v2/web/brands` | **401** | **200** |
| `GET /v2/commerce/sponsors/1327/catalog` | — | **200**, 14 productos |

**La key del channel no hay que pasarla a nadie: viene dentro de la respuesta.** El bootstrap
devuelve `primarySponsor.commerce = { apiKey, channelId: "480", paymentMethods: ["vipps"] }` y el
SDK la usa solo para hablar con `graph-ql.vio.live`. Un solo secreto en el Replit, no dos.

La surface de producción es la **1, «Mote Livsstil Hub»**, publisher Aller (1330), `status active`,
`markets []`, `privacy_mode standard`. Su `api_key` empieza por `mote_livsstil_hub_api_key_…`;
el valor **no va al repo** (está en el TOOLS.md de Miguel, y lo pega Angelo en Replit).

### Lo que resuelve `environment: 'production'` (leído del paquete publicado 0.28.0)

```
production: { apiBase: 'https://api.vio.live',
              graphQLBase: 'https://graph-ql.vio.live',
              eventsBase: 'https://events.vio.live' }
```

Los tres responden desde `www.moteoglivsstil.no`: CORS comprobado hoy en graph-ql (`204`,
`allow-origin: *`) y en el colector (`204`, refleja el origen). **No hay que poner `apiBase` ni
`graphQLBase` a mano** — si se ponen, se pierde el mapeo y se acaba apuntando a `graph-ql-dev`,
que es el valor por defecto del paquete.

### El prompt

> **Contexto.** Pasáis de QA a producción. Cambia la key, el `environment` y el host de las
> llamadas de vuestro servidor. El resto de la integración (puntos 3 a 9 del prompt del 21/10)
> **no cambia**.
>
> **1. Versión del SDK: `0.28.0` exacta.**
> ```
> npm i --save-exact @vio-live/web-sdk@0.28.0
> ```
> Sin `^`. Es la `latest` de npm desde el 22/10 18:13 Oslo y coincide con `main` (`gitHead`
> `3840330`, nada mergeado sin publicar). **Nosotros no publicamos nada después de la congelación
> del viernes**, así que fijarla exacta cierra el riesgo de que un publish os cambie la página en
> vivo el lunes.
>
> **2. Configuración.**
> ```ts
> Vio.init({
>   apiKey: VIO_SURFACE_KEY,            // la key de la surface de PRODUCCION (os la pasa Angelo)
>   environment: 'production',          // NO pongais apiBase ni graphQLBase
>   platform: 'web',
>   campaignId: <vioCampaignId del articulo, o nada>,
> })
> Vio.analytics.start({ host: 'replit', requireConsent: true })
> ```
>
> **3. Vuestro servidor: mismo contrato, otro host.** `api-staging.vio.live` → `api.vio.live`,
> con la key de producción en `X-Api-Key`:
> - `GET https://api.vio.live/v2/mobile/config?platform=web` — campañas y sponsor principal
> - `GET https://api.vio.live/v2/web/brands` — marcas de la surface
> - `GET https://api.vio.live/v2/commerce/sponsors/1327/catalog` — catálogo del sponsor
>
> **4. Lo que hay hoy en producción**, para que sepáis qué tenéis que ver:
> - Surface **1 «Mote Livsstil Hub»**, publisher Aller.
> - Campaña **1 «Careless Aller (test)»**, por defecto, activa del 22/10 22:17 al 29/10 23:17 UTC,
>   sponsor principal **Careless (1327)**, comisión 15 %.
> - **14 productos** en el catálogo, todos de Careless, de 299 a 1.499 NOK.
> - Slots ya registrados de la prueba: `article-146-block-2/3/4` (card) y `-block-5` (carousel).
>   Con el artículo real cambian solos (`article-<id>-block-<n>`).
> - El bootstrap ya trae `termsUrl` y `refundPolicyUrl` de Careless: los enlaces
>   «Kjøpsvilkår · Angrerett» salen solos en la ficha.
>
> **5. Pagos: en producción solo hay Vipps, y es dinero real.** `paymentMethods: ["vipps"]`. No hay
> Stripe. Cada compra de prueba cobra de verdad en la cuenta de Careless, así que importe mínimo y
> avisadnos antes.
>
> **6. El bloqueo al volver de Vipps sigue abierto y en producción es peor.** Es vuestra guarda de
> surfaces, no el SDK: con `vio_payment` en la URL, saltáosla e iniciad con la surface del carrito.
> Sin eso, un comprador del lunes ve «Handlekurven tilhører en annen Vio-surface» en vez de la
> confirmación, con el pago ya hecho.
>
> **7. Del salto 0.26.1 → 0.28.0, lo que se rompe en silencio** (`⚠️ Upgrade notes`):
> `.sponsor-header` / `.topbar-brand` ya no existen (ahora `::part(sponsor)`); si tenéis vuestra
> propia pantalla de «cargando Vipps», `preventDefault()` en `vio:payment-redirect-start`; si
> bloqueáis la página al abrir una hoja, quitadlo (lo hace el SDK); vuestra confirmación necesita
> `checkoutId` + `sponsorId` en su propia URL para sobrevivir a una recarga.
> Si no da tiempo al CSS, subid igual y restaurad el aspecto con `detailImageAspect: '1 / 1'`,
> `detailImageFit: 'contain'`, `detailOptionHeight: '42px'`, `detailBuyPosition: 'static'`.
> **El bump no es estético:** en 0.26.1 el `commerce.order_id` del evento `purchase` es el uuid del
> checkout en todo pago por redirección — y Vipps lo es. Con eso las devoluciones no netean nunca.
>
> **8. Consentimiento (Didomi).** Elegid **uno**: o vuestro CMP carga el script de Vio solo después
> de aceptar (y entonces `requireConsent` sobra), o se carga siempre con `requireConsent: true` y
> llamáis `setConsent(true)` al aceptar. Lo que no vale es cargarlo antes de aceptar sin
> `requireConsent`: eso escribe en `localStorage` sin consentimiento.
>
> **9. Qué reportar**, con ids de artículo, checkout y orden: que `Vio.attribution()` devuelve
> `campaignId 1`, `sponsorId 1327` y el `contentId` del artículo; que los bloques pintan precio e
> imagen en vivo; y una compra con Vipps en **Safari móvil, ventana normal**, que es donde apareció
> el bloqueo del punto 6.

### Lo que verifiqué yo antes de pasar esto (23/10, 11:0x–11:3x UTC, solo lectura)

- Los **cuatro** endpoints del bootstrap existen y responden en prod con la key de la surface:
  `mobile/config`, `mobile/surface`, `web/brands`, `commerce/sponsors/:id/catalog`, más
  `mobile/campaigns/1/components` (200, con los 4 slots). `mobile/components/manifest` es **POST**
  y solo acepta `locations[]`: un GET da 404 y no es un fallo.
- Guion de C3 completo contra prod con la key del channel y las credenciales de Vipps:
  **9 OK · 2 OJO · 0 MAL**. Los dos `OJO` son los que solo cierra el pago real (A3).
  Escaparate 14 productos, Vipps ofrecido, Cassia a 1499 con IVA, webhook registrado apuntando a
  shopcart de prod, unidad **1179558 Careless AS** `paymentAllowed: true`.

---

## SDK 0.29.0 (24/10) — texto para el agente de Replit

> [claude, 2026-10-24] Va con la 0.29.0 publicada en npm. Incluye el arreglo del producto de más en el
> carrito (opción B), el envío con Vipps Express y lo de ADR-0039. El colector `2343c7b` ya está en prod.

> Actualizad a `@vio-live/web-sdk@0.29.0` (y `SDK_VERSION` si lo fijáis en algún sitio). No hay que tocar las
> keys ni la configuración. Cambia esto:
>
> 1. **«Kjøp nå med Vipps» en la ficha solo va directo a Vipps cuando el carrito está vacío.** Si el carrito ya
>    tiene productos, el SDK añade el producto y emite `vio:checkout-open` con Vipps preseleccionado, para que
>    el comprador vea todas las líneas y el total antes de pagar. Apple Pay en la ficha hace lo mismo, con
>    `detail.paymentMethod: 'apple-pay'`. **Comprobad que vuestro handler de `vio:checkout-open` abre
>    `<vio-checkout>` también cuando el evento viene de la ficha**, no solo del carrito:
>    `Vio.checkout.open(detail.sponsorId)` y luego `checkout.show()`.
> 2. **Si pintáis vuestro propio carrito o badge**, escuchad `vio:cart-updated` en `document`
>    (`{ sponsorId, cartId, items, itemCount, subtotal, currency, source }`) o el `change` de `Vio.cart`. Las
>    líneas pueden cambiar sin un toque en esa pestaña: el SDK relee el carrito del servidor antes de pagar y
>    escucha a las otras pestañas de la web.
> 3. **Vipps Express: el envío se elige dentro de Vipps.** Con Vipps como método, el checkout ya no suma
>    nuestra tarifa: la fila «Frakt» dice «Velges i Vipps» y el total y el botón son solo los productos. Si
>    tenéis un resumen propio, no sumáis el envío con Vipps.
> 4. **Analytics: nada que hacer.** El SDK emite `add_payment_info` al crear el checkout y envía la compra al
>    momento al volver de Vipps. Seguid devolviendo al comprador a una página que cargue el SDK.
>
> Prueba antes de publicar:
> - Con el carrito vacío, «Kjøp nå med Vipps» en una ficha va directo a Vipps con un solo producto.
> - Con un producto en el carrito, «Kjøp nå» en otra ficha abre el checkout con las dos líneas, y Vipps cobra
>   ese total.
> - Con Vipps elegido, el checkout dice «Frakt: Velges i Vipps» y el total no incluye envío.
> - El badge del carrito coincide con lo que se paga.

## SDK 0.30.0 y conversión del artículo de Careless (28/10): texto para el agente de Replit

> [claude, 2026-10-28] Se pasa cuando Angelo publique `@vio-live/web-sdk@0.30.0` en npm. Las mejoras de la SDK del plan
> de conversión (talla obligatoria, envío visible, aviso tras «Legg i handlekurv», carrito por flujo estándar con
> teléfono) llegan en la versión siguiente. Este texto cubre lo que solo puede cambiar Replit. Plan completo:
> `handoff/2026-10-27-mote-livsstil-conversion.md`. Aller pidió el punto 2 (correo del 27/10).

> Actualizad a `@vio-live/web-sdk@0.30.0`. No hay que tocar keys ni configuración. Además, en el artículo de Mote &
> Livsstil:
>
> 1. **SDK 0.30.0:** Stripe.js ya no se descarga en marcas que solo cobran con Vipps, como Careless (~300 KB menos).
>    Para el equipo, abrir cualquier página con `?vio_internal=1` marca el navegador como interno y sus visitas dejan
>    de contar en las estadísticas. `?vio_internal=0` lo desmarca. No tenéis que hacer nada para esto.
> 2. **Un solo botón por tarjeta, el de Vipps.** Cambiad «Kjøp her fra Careless» por un botón con la marca oficial de
>    Vipps («Kjøp med Vipps»), siguiendo la guía de marca de Vipps MobilePay. Al pulsarlo se abre la ficha del
>    producto (`vio-product-detail`) para elegir talla, y desde ahí se paga con Vipps. No saquéis al lector a la web
>    de la marca. Debajo del botón, una línea: «Du betaler med Vipps og blir værende i saken».
> 3. **Navegadores dentro de apps (Dagbladet, Facebook, Instagram).** Si `localStorage` o `sessionStorage` fallan,
>    la página no puede bloquear la compra. Envolved cada acceso en `try/catch` con un valor en memoria (por ejemplo
>    `ml.vio.carts.v1`, `ml.vio.surface`, `ml.vio.cartScope`, `ml:vio-origins:v1`) y comprobad en Instagram y en la
>    app de Dagbladet que se puede abrir la ficha, elegir talla y llegar a Vipps.
> 4. **El salto a Vipps tiene que salir del toque.** En iOS, si entre el toque en «Kjøp nå med Vipps» y la redirección
>    pasan varios segundos de llamadas encadenadas, el navegador puede no abrir la app. No pongáis vuestras propias
>    llamadas (`/api/track`, `bootstrap`, etc.) delante de la redirección. Dejad que la SDK la haga en cuanto tenga
>    la URL, y lanzad vuestro tracking sin `await`.
> 5. **Las tarjetas no deben aparecer de golpe.** Reservad su alto (`min-height` o un esqueleto) mientras carga el
>    catálogo, para que el texto del artículo no salte.
>
> Probad en staging con la surface de staging y decidnos qué versión queda publicada.

## SDK 0.32: opciones generales de la ficha y las tarjetas (28/10): texto para el agente de Replit

> [claude, 2026-10-28] Se pasa cuando Angelo publique `@vio-live/web-sdk@0.32.0` (release `03f7d27`; lleva también
> lo de 0.30.0 y 0.31.0, que no se publicaron sueltas). Primero en **staging**; prod después de la migración y el
> despliegue de Commerce en prod. Todo lo nuevo de la SDK es una opción: nada cambia en la página si
> Replit no la activa, salvo el orden de la ficha y «Beskrivelse» con vista previa (ver CHANGELOG → Unreleased).
> Lo que se pide es que Replit lo ofrezca como **ajustes generales** en su configuración, no que lo fije en el código
> del artículo. Referencia completa: README de la SDK → *Options of the detail and the product cards (0.32)*.

> [claude, 2026-10-28, tarde] Reescrito tras leer el documento técnico de Replit («Vio en Mote & Livsstil —
> contexto técnico»): usan la SDK solo para ficha, carrito y checkout; **sus tarjetas y carruseles son componentes
> propios** (`VioProductsBlock`, `ShoppingCarousel`), la ficha la retocan con un adaptador de shadow DOM
> (`lib/vioDetailLayout.ts`), están en 0.29.0 exacta y el proyecto editorial de destino es solo-Prod.
>
> Pasad la **copia de desarrollo** (la que conecta con Staging) a `@vio-live/web-sdk@0.33.0`. El proyecto editorial
> de producción, cuando lo hayáis probado allí: Commerce ya está en prod con todo lo que necesita. 0.33.0 lleva también
> 0.30.0, 0.31.0 y 0.32.0: leed sus «Upgrade notes» en el CHANGELOG.
>
> **A. Ficha de producto: ajustes generales en «Vio config» (`/admin/vio`).** Una sola configuración para toda la
> web, aplicada con `applyVioTheme({ … })` en `lib/vio.ts`. Nada por artículo.
> 1. **Galería:** «Miniaturas» (por defecto) o «Carrusel» → `detailGallery`; en carrusel, `detailCarouselPeek`.
> 2. **Descripción:** «Vista previa» (por defecto), «Cerrada» o «Abierta» → `detailDescriptionMode`;
>    `detailDescriptionPreviewLines` (3).
> 3. **Promesas de la marca:** mostrar (por defecto) u ocultar → `detailHighlightsDisplay: 'none'`. Los textos los
>    escribe la marca en su dashboard y llegan en el bootstrap: vuestro proxy de `/api/vio/bootstrap` tiene que pasar
>    el bloque del sponsor tal cual (como ya pasa `termsUrl`).
> 4. **Frakt & retur:** mostrar (por defecto) u ocultar → `detailShippingReturnsDisplay: 'none'`.
> 5. **Botón de compra fijo abajo:** no (por defecto) o sí → `detailBuyPosition: 'sticky'`.
> 6. **Aviso «Lagt i handlekurven»** (nuevo en 0.31, encendido por defecto): si vuestro host ya responde a
>    `vio:added-to-cart` con su propia UI, elegid uno de los dos (`no-added-toast` en `<vio-product-detail>` apaga el
>    de la SDK). Su «Til kassen» usa vuestro handler de `vio:checkout-open`.
>
> **Quitad el adaptador `lib/vioDetailLayout.ts`.** En 0.31 y 0.32 cambió el interior de la ficha (las tallas
> dentro de la zona de compra, la nota de envío bajo las tallas, descripción con vista previa, franja de promesas,
> «Frakt & retur», carrusel), así que sus selectores ya no apuntan a lo mismo y pueden pelearse con el layout nuevo.
> Lo que pedía el diseño ya es configurable sin tocar el shadow DOM:
> - márgenes interiores de 10 px en móvil → `detailPaddingX: '10px'` (y `detailImageInset`);
> - esquinas superiores redondeadas → `radiusXl`;
> - altura de la imagen controlada → `detailImageMaxHeight` (o `detailImageAspect`);
> - título, precio y opciones compactos → `detailTitleSize`, `detailPriceSize`, `detailOptionHeight`,
>   `detailOptionGap`;
> - marca arriba, imagen en `cover`, miniaturas en una fila, Vipps encima de «Legg i handlekurv» → ya es así por
>   defecto;
> - cierre por gesto → la hoja ya se cierra tirando hacia abajo desde cualquier punto cuando está arriba.
> Si algo de vuestro diseño no tiene opción, pedídnosla y la añadimos a la SDK en vez de tocar su interior.
>
> **B. Vuestras tarjetas y carruseles (`VioProductsBlock`, `ShoppingCarousel`): ajustes por bloque, en vuestro
> editor.** Siguen siendo vuestros (las opciones de tarjeta de la SDK son para quien usa `vio-product-carousel`, como
> Vev). Lo que pedimos es que el editor del bloque permita, y que los bloques de Careless queden así:
> 7. **Disposición:** lista (una debajo de otra, a todo el ancho de la columna) o carrusel. Careless: lista.
> 8. **Descripción:** mostrar sí/no por bloque. Por defecto la del producto de Vio (texto, sin HTML, cortada a cuatro
>    líneas); si el editor escribió la suya en el producto del bloque («descripción editorial»), esa. Careless: sí.
> 9. **Botón:** una barra a todo el ancho con el texto «Kjøp» (editable) que abre la ficha para elegir talla. El
>    botón de compra directa con Vipps sigue siendo una opción del bloque, que el editor activa o no (la que ya
>    tenéis).
> 10. **Estilo** (el aprobado para Careless): marco fino `1px solid rgba(230,230,230,.6)`; imagen 3:4 entera
>     (`contain`) con 12 px de margen sobre `rgba(247,246,244,.6)`; marca en versalitas pequeñas encima del título;
>     título en Lato 16 px; descripción gris 14 px; precio en Cormorant Garamond seminegrita 20 px; 16 px de relleno.
>     Mantened «DIREKTE KJØP» y la identificación publicitaria.
>
> **C. Lo que cambia en 0.30 y 0.31 para vuestro host** (en el CHANGELOG, «Upgrade notes»):
> - El botón Vipps del carrito abre ahora el checkout por `vio:checkout-open` con `paymentMethod: 'vipps'` (pago
>   estándar con el móvil en el formulario, sin la pantalla de perfil de Vipps). Ya lo escucháis: comprobad que
>   preselecciona Vipps. Los `vio:payment-redirect-*` con `source: 'cart'` ya no existen.
> - `Vio.checkout.open()` lanza también con un carrito de 0 kr: el `catch` que ya tenéis debe cubrirlo.
> - Si rellenáis el checkout con `Vio.checkout.setAddress()`, incluid `phone`.
> - Los botones de compra de la ficha no se deshabilitan sin talla: muestran «Velg størrelse».
> - Abrir cualquier página con `?vio_internal=1` marca vuestro navegador como interno y deja de contar en las
>   estadísticas (`?vio_internal=0` lo desmarca). Usadlo en todas vuestras pruebas en prod.
>
> **D. Atribución:** como las tarjetas son vuestras, las impresiones de bloque las emite `useVioImpression`. Desde
> 0.30 las de la SDK llevan los productos mostrados, y el embudo por producto los necesita: comprobad que las
> vuestras también los envían.
>
> **E. Carritos por conexión:** el riesgo que anotasteis (dos pestañas con conexiones distintas adoptando por un
> momento el carrito de la otra) venía de la SDK: todas las conexiones compartían `vio.cart.v1`. Está corregido en
> 0.33.0: cada conexión (entorno + huella de la key) guarda su propio carrito, una
> pestaña solo escucha el suyo, y `Vio.init` con otra key cambia `Vio.cart` a los carritos de esa conexión. Cuando
> la tengáis, vuestro archivo/restauración por conexión (`vioCartConnections`) puede simplificarse; repetid la prueba
> de vuestro punto 13 para certificarlo.
>
> **G. Varias campañas en la misma web (Villoid y QRK llegan después de Careless).** La regla es un artículo = una
> campaña = un canal = una marca; la SDK no mezcla marcas en un carrito. Para que cada artículo venda y cuente para
> su propia campaña:
> 1. En cada `vio:product-click` pasad todo el contexto: `{ productId, sponsorId (la marca del producto),
>    campaignId (la del artículo), slot, contentId, contentTitle }`. Sin `sponsorId` la ficha cae en la marca de la
>    campaña por defecto de la web.
> 2. Poned `data-vio-campaign="<id>"` en el contenedor del artículo (o en `<body>`, actualizándolo en cada cambio de
>    ruta de la SPA). **No** fijéis `campaignId` en `Vio.init` para toda la web.
> 3. En `vio:checkout-open`, `Vio.checkout.open(detail.sponsorId)`: nunca un sponsor fijo. Desde 0.33.0 la SDK usa
>    la key del canal de la campaña del artículo y cada carrito recuerda su canal; la campaña del pedido siempre es de
>    la marca que vende.
> 4. El badge del carrito: `Vio.cart.itemCount` en el evento `change` de `Vio.cart`, no el `itemCount` de
>    `vio:cart-updated` (ese es de una sola marca).
> 5. La misma surface (la misma key) en todos los artículos, y `<vio-checkout>` montado en todas las páginas: la
>    vuelta de Vipps aterriza en la URL del artículo.
> 6. Una campaña que termina deja de vender en su artículo (su marca desaparece del bootstrap): el artículo sigue
>    publicado, pero sus bloques Vio tienen que mostrarse como no disponibles, no rotos.
>
> **F. Incidencias del lanzamiento:** para investigarlas necesitamos ejemplos concretos: URL del artículo o
> carrusel, dispositivo y navegador (o app: Dagbladet, Instagram…), hora aproximada, pasos, y qué esperabais y qué
> pasó. Sin datos de pago.
>
> Probad en la copia de desarrollo con la conexión Staging (Careless en QA tiene ya sus promesas y su
> «Frakt & retur») y decidnos qué versión queda publicada.

## Datos limpios: pruebas fuera de prod y una campaña por artículo (30/10) — texto para el agente de Replit

Por qué: del 23/10 al 29/10, las páginas de prueba de la copia (`mote-livsstil-hub-vio.replit.app`) mandaron sus eventos con la
key de prod, y sus bloques quedaron registrados en la campaña de Careless. Los clics, carritos e idas a Vipps de las
pruebas se mezclaron con los del artículo real. Lo arreglamos a mano: bloques movidos a la campaña de test y navegadores
de prueba metidos en la lista de internos del colector. Esto es para que no vuelva a pasar con los artículos que vienen. No
hace falta una versión nueva de la SDK: todo funciona con la 0.37.0.

> 1. **Las páginas de prueba no cuentan.** En la copia de pruebas (`mote-livsstil-hub-vio.replit.app`) y en
>    cualquier vista previa o borrador, llamad a `Vio.analytics.setInternal(true)` justo después de `Vio.init()`.
>    Así todos los eventos salen marcados como internos y el colector no los cuenta en ninguna cifra. Si la copia
>    puede usar la surface de **staging**, mejor todavía: los datos de prueba no llegan a prod.
> 2. **El equipo editorial tampoco cuenta.** En la web real, cuando hay una sesión de editor (`/api/auth/me` responde
>    200), llamad a `Vio.analytics.setInternal(true)`. La marca se guarda en ese navegador, así que no hace falta
>    quitarla al cerrar sesión. Para comprobarlo a mano, sirve abrir cualquier página con `?vio_internal=1`
>    (`?vio_internal=0` la quita).
> 3. **Cada artículo declara su campaña.** Poned `data-vio-campaign="<id de la campaña del artículo>"` en el
>    contenedor del artículo, también en las páginas de prueba (allí, la campaña de test). No dejéis que una página
>    use la campaña por defecto de la web: un bloque se queda registrado en la campaña con la que se montó por primera
>    vez.
> 4. **Una copia de prueba no reutiliza el `contentId` ni los slots del artículo real.** Si duplicáis un artículo para
>    probar, que la copia tenga su propio `contentId`. Así sus slots (`article-<contentId>-block-N`) serán otros y no
>    caerán en la campaña real.
> 5. **Antes de publicar un artículo nuevo** (Villoid, QRK…), abridlo en vista previa con `?vio_internal=1`, comprobad
>    que la campaña es la suya y que el botón de compra abre la marca correcta, y después publicad.

> 6. **SDK 0.37.1** (publicada el 30/10): subid `@vio-live/web-sdk` a `0.37.1` en este mismo publish. No cambia ninguna
>    API. Arregla la vuelta de Vipps cuando la página se lee antes de `Vio.init()`: ahora vuelve a abrir el carrito
>    correcto. También arregla la vuelta de Kustom.

## SDK 0.39.0 (11/11) — texto para el agente de Replit

Replit solo sube de versión. Los códigos de descuento se configuran en Vio (dashboard, por campaña y marca) y el
carrito de la SDK los aplica solo. Cómo funciona por dentro: README de la SDK y
[journal del 11/11](../journal/2026-11/2026-11-11-codigos-descuento-plataforma.md).

> Subid la SDK a la 0.39.0 exacta y publicad: `npm i --save-exact @vio-live/web-sdk@0.39.0`.
>
> No hay que cambiar código. Los códigos de descuento se configuran en Vio, por campaña y marca, y el carrito de la
> SDK los aplica solo. No pongáis códigos de descuento en la página.
>
> Después de publicar, comprobad en la copia de pruebas que los artículos se ven y venden igual que antes.

## SDK 0.40.1 a producción (18/11) — texto para el agente de Replit

El 17/11 llegó a producción el release de Commerce con los códigos de descuento (código por campaña y marca, cupones de
tienda con regalo, y el endurecimiento de los permisos de descuentos) y el backend del reel
([journal del release](../journal/2026-11/2026-11-17-release-codigos-y-reel-prod.md)). El 18/11 la web real
(`moteoglivsstil.no`) seguía con la SDK 0.37.7, y su `Vio.init` solo pasa entorno, key y URLs: basta con subir la
versión. Las notas de actualización de la 0.38.0 a la 0.40.1 dependen de Commerce, que ya está en producción.

> Subid la SDK a la 0.40.1 exacta y publicad en producción: `npm i --save-exact @vio-live/web-sdk@0.40.1`.
>
> No hay que cambiar código.
>
> Después de publicar, en un artículo de producción con productos: añadid uno al carrito y comprobad que el carrito se
> abre y suma igual que antes. En la pestaña Red del navegador, los envíos a `events.vio.live` llevan
> `"sdk_version":"0.40.1"`.

## Boots en la copia de pruebas, con Kustom (24/11) — texto para el agente de Replit

Boots (marca 1308) vende en Mote & Livsstil con su propia cuenta de Kustom, no con Vipps. Campaña **8 «Boots»** en la
surface de producción (la misma key que ya usáis), canal 487, 18 productos No7 (desde el 25/11). El envío lo calcula el Shipping
Assistant de Boots dentro del widget de Kustom. Comprobado por nuestro lado el 24/11 (journal
[Boots prod](../journal/2026-11/2026-11-24-boots-no7-coleccion-prod.md)).

La copia de pruebas lleva la SDK 0.39.0 y la web real la 0.37.7. Los arreglos de Kustom (reabrir el checkout sin
duplicar la orden y no perder un producto añadido con el widget abierto) llegaron en la 0.39.1 y la 0.39.2.
La **0.40.2** (publicada el 25/11, [web-sdk#165](https://github.com/vio-live/vio-web-sdk/pull/165)) quita el
«Gratis» del resumen antes de que Kustom diga el envío: hasta entonces se lee «Beregnes ved kasse».

> 1. En la copia de pruebas (`mote-livsstil-hub-vio.replit.app`), subid la SDK a la **0.40.2 exacta**:
>    `npm i --save-exact @vio-live/web-sdk@0.40.2`. No hay que cambiar código.
> 2. Cread un artículo de prueba de Boots:
>    - con su **propio `contentId`** (por ejemplo `boots-no7-test`), que no sea el de otro artículo;
>    - con `data-vio-campaign="8"` en el contenedor del artículo;
>    - con `Vio.analytics.setInternal(true)` justo después de `Vio.init()`;
>    - con un carrusel y dos o tres tarjetas de producto de Boots (`sponsorId` 1308), por ejemplo 421638
>      (Good Intent Skin Sip Moisture Milk, 183,92 kr) y 421579 (Ultimate Beauty Julekalender, 1.749,50 kr).
> 3. Comprobad, en móvil y en escritorio:
>    - antes de rellenar la dirección, el envío del resumen dice «Beregnes ved kasse» (nunca «Gratis»);
>    - los productos salen con el precio de boots.no y el precio anterior tachado;
>    - al pasar por caja, el único método de pago es **Kustom**, y el widget muestra «Boots Apoteks vilkår»;
>    - tras rellenar nombre, dirección y móvil, salen **las opciones de entrega de Boots** (a domicilio, punto de
>      recogida, recogida en Boots Apotek), y al cambiar de opción el total cambia en el widget y en el resumen.
> 4. **No pulséis «Betal ordren».** Es la cuenta real de Boots: un pago crea una venta real. La compra de prueba la
>    hace Angelo.
> 5. Mandad capturas del widget con las opciones de entrega y del resumen antes de rellenar la dirección.

## SDK 0.41.1: carga rápida de los artículos (25/11) — texto para el agente de Replit

Desde el 25/11, campaigns publica en el CDN, cada ~90 s, una **foto** de cada surface: la config del bootstrap y los productos
de sus campañas activas. La SDK 0.41.x la carga con un `<script>` desde `container.vio.live` y con ella pinta la config y las
primeras tarjetas sin esperar a la API ni a GraphQL. Además, el carrito, el checkout y la ficha se cargan en un segundo
tiempo (~78 KB comprimidos antes de los productos, frente a ~138 KB). Todo está en prod
([journal](../journal/2026-11/2026-11-25-sdk-carga-rapida-foto-cdn.md)). El artículo de Boots tardaba ~2,4 s en enseñar los
productos.

> 1. Subid la SDK a la **0.41.0 exacta**, primero en la copia de pruebas (`mote-livsstil-hub-vio.replit.app`):
>    `npm i --save-exact @vio-live/web-sdk@0.41.1`.
> 2. Cambios en el código:
>    - **Quitad vuestro proxy `/api/vio/bootstrap` y la línea que asigna `cachedBootstrap`.** `Vio.bootstrap()` ya
>      contesta desde la foto al instante y luego la refresca con la API; un bootstrap puesto desde fuera se salta la foto.
>    - **Arrancad la foto lo antes posible.** En cuanto tengáis la key, antes de cargar la SDK:
>      ```ts
>      import { preloadVio } from '@vio-live/web-sdk/preload'   // unos KB, sin la SDK dentro
>      preloadVio({ apiKey: KEY, environment: 'production', platform: 'web' })
>      ```
>      El `Vio.init()` de después usa la misma key, entorno y `platform` (o ninguno: `web` es el de por defecto).
>    - **No esperéis a `import('@vio-live/web-sdk/ui')` para llamar a `Vio.init()` y pedir los productos.** Lanzad las dos
>      cosas a la vez.
>    - `/ui` ya no exporta `VioCart`, `VioCheckout` ni `VioProductDetail` como valores, solo como tipos. Si los usáis como
>      clases (`instanceof`, `new`), sacadlos de `await loadVioElements()` (de `@vio-live/web-sdk/ui`). Si creáis uno de
>      esos elementos y llamáis `show()` justo después, haced `await loadVioElements()` antes. Las tarjetas y los
>      `<vio-cart>`/`<vio-checkout>`/`<vio-product-detail>` que ya están en la página funcionan sin tocar nada.
>    - Si la página tiene Content-Security-Policy, añadid `https://container.vio.live` a `script-src`.
> 3. Comprobad en el artículo de Boots (`boots-no7-test`), en móvil y en escritorio, con la pestaña Red abierta:
>    - sale una petición a `container.vio.live/reachu-uploads-production/snapshots/….web.js` con 200;
>    - al cargar **no** sale ninguna `GetProductsByIds` a `graph-ql.vio.live` para las tarjetas;
>    - los productos salen con el precio de boots.no, el logo de Boots arriba en la ficha y sus tres promesas debajo
>      de la compra;
>    - la ficha, el carrito y el checkout de Kustom se abren igual que antes. **No pulséis «Betal ordren».**
> 4. Mandad el tiempo hasta ver las tarjetas, antes y después, medido en la pestaña Rendimiento o a ojo con
>    la caché vacía. Si todo va bien, publicad lo mismo en la web real (`moteoglivsstil.no`).

## SDK 0.42.0: precio anterior en carrito y kasse, logos de Kustom bajo el botón de compra (26/11) — texto para el agente de Replit

> [claude, 2026-11-26] Se pasa cuando Angelo publique `@vio-live/web-sdk@0.42.0` en npm (`main` en `e455910`:
> [web-sdk#173](https://github.com/vio-live/vio-web-sdk/pull/173), [#174](https://github.com/vio-live/vio-web-sdk/pull/174)
> y [#175](https://github.com/vio-live/vio-web-sdk/pull/175)). Lleva también lo de la 0.41.2 (las tarifas de envío
> salen de la foto del CDN), que la web real aún no tiene. Detalle en el
> [journal](../journal/2026-11/2026-11-26-sdk-ahorro-y-logos-kustom.md).
>
> [claude, 2026-11-26, tarde] Reescrito: Angelo quitó la fila «Du sparer» antes de publicar. Queda solo el precio
> anterior tachado junto al actual.

Dos pedidos de Boots, hechos para todas las marcas. No hay que cambiar código en Replit.

> 1. Subid la SDK a la **0.42.0 exacta**, primero en la copia de pruebas (`mote-livsstil-hub-vio.replit.app`):
>    `npm i --save-exact @vio-live/web-sdk@0.42.0`. No hay cambios de código.
> 2. Comprobad en el artículo de Boots (`boots-no7-test`), en móvil:
>    - **Ficha:** debajo de «Kjøp nå» sale una fila de logos (Klarna, Vipps, Visa, Mastercard, Apple Pay, Google Pay)
>      y debajo la marca de Kustom.
>    - **Carrito:** un producto rebajado enseña el precio anterior tachado encima del precio de ahora; debajo de
>      «Til kassen» sale la misma fila de logos.
>    - **Kasse:** en el resumen, bajo el widget de Kustom, la línea lleva el precio anterior tachado encima del
>      precio de ahora. **No pulséis «Betal ordren».**
>    - «Sum» y «Totalt» son los mismos que antes.
> 3. Comprobad en un artículo de una marca que cobra con Vipps (Careless): **no** salen los logos; el precio anterior
>    tachado sale solo en los productos que lo tengan.
> 4. Si vuestro CSS toca los precios del carrito o del resumen (`::part(line-list-price)`, `::part(line-net-price)`),
>    miradlo: los dos precios van uno sobre otro, también con código de descuento (antes iban en fila).
> 5. Si los logos no encajan con el diseño de la página, se ocultan sin tocar la SDK:
>    `applyVioTheme({ paymentMarksDisplay: 'none' })`. Avisad antes de hacerlo.
> 6. Mandad una captura de la ficha, del carrito y de la kasse del artículo de Boots. Con el OK de Angelo, publicad lo
>    mismo en la web real (`moteoglivsstil.no`).

## Carga de los artículos: productos siempre en el HTML y caché (27/11) — texto para el agente de Replit

> [claude, 2026-11-27] Sale de la [medida del artículo de Boots](../journal/2026-11/2026-11-27-replit-medida-de-carga-articulo-boots.md).
> Los puntos 1 a 5 no dependen de ninguna versión nueva de la SDK (valen con la 0.42.0). El punto 6 espera a que
> Angelo publique la **0.43.0** ([web-sdk#176](https://github.com/vio-live/vio-web-sdk/pull/176) y
> [#177](https://github.com/vio-live/vio-web-sdk/pull/177), mergeados el 27/11).
> [claude, 2026-11-27 16:05 UTC] **La 0.43.0 está en npm** (`latest`, 16:00 UTC): el punto 6 ya se puede aplicar.

Medimos el artículo de Boots en `moteoglivsstil.no`. Con todo en caché las tarjetas salen a ~1 s. El problema es la
primera visita: el HTML tarda de 1 a 2,4 s cuando no está en la caché del CDN, llega sin productos, y el navegador
hace 18 llamadas a `/api/vio/article-products` (1,6–2,5 s cada una) y 18 a `graph-ql.vio.live`.

> 1. **`window.__VIO_PRODUCTS__` siempre en el HTML.** Hoy solo va cuando la caché del servidor está caliente; en frío
>    el HTML sale sin productos (29 KB en vez de 47 KB). El servidor debe tener siempre a mano los productos de los
>    artículos publicados: refrescadlos en segundo plano cada 2 minutos (no al llegar un lector) y servid siempre la
>    última copia. El navegador descarta una copia de más de 5 minutos (`fetchedAt`), así que el refresco tiene que
>    ser más corto que eso. La fuente más barata es la foto del CDN de Vio, una sola petición con todos los productos
>    de la surface (precios, envío y stock, regenerada cada ~90 s):
>    `https://container.vio.live/reachu-uploads-production/snapshots/04481de528542747b4666db8ddbb0040.web.json`
>    (`products` es la lista; `catalogs` dice qué ids son de cada campaña y sponsor).
> 2. **La foto, en el `<head>` del HTML** de los artículos con productos de Vio, para que empiece a bajar con la página
>    y no después del JavaScript:
>    ```html
>    <link rel="preconnect" href="https://container.vio.live">
>    <script async src="https://container.vio.live/reachu-uploads-production/snapshots/04481de528542747b4666db8ddbb0040.web.js"></script>
>    ```
>    La SDK usa esa etiqueta si ya está en la página (no añade otra). `preloadVio` se queda como está.
> 3. **Caché del HTML.** Ahora es `max-age=60, s-maxage=30` y cada URL distinta es otra entrada: un lector que llega
>    con `?fbclid=…` o `?utm_…` cae siempre en frío (1–2,4 s). Dos cambios:
>    - quitar de la clave de caché los parámetros de seguimiento: `fbclid`, `gclid`, `utm_*`, `vio_internal`
>      (ninguno cambia el HTML);
>    - añadir `stale-while-revalidate=600` para servir la copia anterior mientras se regenera por detrás.
> 4. **Una llamada en vez de 18.** `/api/vio/article-products` se pide una vez por bloque. Si hace falta (porque
>    `__VIO_PRODUCTS__` no está), pedid todos los ids del artículo en una sola llamada. Y que sea cacheable:
>    hoy responde `cache-control: private`; con `public, s-maxage=60, stale-while-revalidate=300` la sirve el CDN.
> 5. **Los ficheros de `/assets/`** llevan hash en el nombre pero se sirven con `max-age=60` y sin caché del CDN
>    (`cf-cache-status: BYPASS`). Ponedles `cache-control: public, max-age=31536000, immutable`. En los artículos con
>    `vioEnabled`, añadid `<link rel="modulepreload">` del chunk `VioProductsBlock` y del chunk de la SDK.
> 6. **Subid la SDK a la `0.43.0` exacta** (ya está en npm): `npm i --save-exact @vio-live/web-sdk@0.43.0`. No hay que cambiar código:
>    `getByIds` espera a la foto antes de preguntar a GraphQL y junta en una sola petición las llamadas de todos los
>    bloques.
> 7. **Comprobad, en una ventana de incógnito y con la pestaña Red abierta**, este artículo con una query que no
>    esté en caché: `…/arets-skjonnhetsgaver-pa-tilbud-no7-favorittene-du-kan-legge-under-treet?fbclid=prueba123&vio_internal=1`
>    - el HTML llega en menos de 0,3 s y lleva `__VIO_PRODUCTS__`;
>    - no sale ninguna llamada a `/api/vio/article-products`;
>    - no sale ninguna `GetProductsByIds` a `graph-ql.vio.live` (con la SDK nueva);
>    - mandad el tiempo hasta ver las tarjetas, antes y después, en escritorio y en móvil.
>
> Directo en la web real (`moteoglivsstil.no`): Angelo lo aprobó el 27/11 («voy a ir directo a prod»). Desplegad los
> puntos 1 a 5 de uno en uno, repetid la comprobación del punto 7 tras cada uno y tened a mano el despliegue anterior
> para volver atrás.

Queda para después, aparte: pintar las tarjetas en el servidor (que vengan dibujadas en el HTML y la SDK solo active
los clics). Es lo que baja el caso bueno de ~1 s a casi instantáneo, pero es un cambio mayor en Replit.

## Tarjetas de producto pintadas en el servidor (27/11) — texto para el agente de Replit

> [claude, 2026-11-27, ~19:15 UTC] **Corrección: esta versión pinta más lento que la anterior y hay que volver
> atrás** (móvil lento 23–25 s frente a ~7,6 s, medido por Replit). Causa: el punto 4 de este texto pide
> `eager` + `fetchpriority="high"` para todas las imágenes del primer bloque; en un carrusel de 7 son 1,4 MB a
> prioridad alta (variante `large`). **El punto 4 queda sustituido:** solo las tarjetas visibles en pantalla cargan
> ya (sin `fetchpriority="high"` ni `preload`), el resto `lazy`, y las tarjetas usan la variante `medium`. Detalle
> en la [corrección del journal](../journal/2026-11/2026-11-27-replit-medida-de-carga-articulo-boots.md).
>
> [claude, 2026-11-27, ~18:10 UTC] **Publicado en la web real y comprobado**
> ([tercera medida](../journal/2026-11/2026-11-27-replit-medida-de-carga-articulo-boots.md)): 24 tarjetas en el HTML
> del servidor, en el DOM a 0,37 s (escritorio) y 0,49 s (ancho de móvil), sin movimiento al montar, una impresión
> por bloque (18 de 18), clic temprano, detalle y caja de Kustom correctos. Quedan: quitar la copia del artículo en
> `window.__SEO_HTML__` (121 KB de 283 KB), la regla de Cloudflare para `/assets/` y el «después» del perfil de
> móvil lento, que lo mide Replit.

> [claude, 2026-11-27] Fase siguiente de la carga, pedida por Angelo. Sale de la
> [segunda medida](../journal/2026-11/2026-11-27-replit-medida-de-carga-articulo-boots.md): con los productos ya en el
> HTML las tarjetas salen a 0,66–0,83 s porque esperan al JavaScript (244 KB comprimido). El servidor de Replit ya
> pinta el artículo en `#root` (`data-seo-shell`: titular, foto, texto y títulos), pero se salta los bloques
> `vioProducts`. **No hace falta ningún cambio en la SDK**: las tarjetas son componentes React de Replit. El texto se
> entrega en inglés.

**Product cards rendered on the server**

Today the server already renders the article into `#root` (the `data-seo-shell` markup: kicker, headline, hero image,
paragraphs and headings), and `window.__VIO_PRODUCTS__` carries the products. But the `vioProducts` blocks are left
out of that markup, so the cards only appear when React mounts (0.66–0.83 s, after the 244 KB bundle). The goal: the
cards are in the HTML the server sends, in their place in the article, and React takes over without anything moving.

> 1. **Render every `vioProducts` block in the server markup, where it sits in `content`.** Use the same products the
>    server already inlines as `__VIO_PRODUCTS__`. For each product: image, brand, title, price now
>    (`price.amount_incl_taxes`), the price before struck through when `price.compare_at_incl_taxes` is higher, the
>    discount badge, and the button (`ctaText`, «Kjøp her»). A product that is not in the server's copy is left out;
>    React adds it later as it does today.
> 2. **Same look as the React card, so nothing jumps when React mounts.** The best way is to produce the markup from
>    the same component (`renderToStaticMarkup` of the block in a static mode, or real SSR with `hydrateRoot` if you
>    prefer). If you write separate markup, it must use the same classes and sizes. Reserve the space of anything the
>    static card does not show (shipping label, brand logo), so the layout does not shift when it appears.
> 3. **Both layouts.** `layout: "stack"` renders one card per product. `layout: "carousel"` renders the row with the
>    same card width and horizontal scroll (CSS scroll is enough before React; arrows and snapping come with React).
> 4. **Images.** Give every product image its `width`/`height` or an `aspect-ratio`, so the card has its final height
>    before the image loads. The images of the first block: `loading="eager"` and `fetchpriority="high"`; the rest
>    `loading="lazy"`.
> 5. **A click before React is ready must not be lost.** Put `data-vio-product-id` (and the sponsor and campaign ids)
>    on each static card. A small inline script remembers the last card clicked before the app mounts and shows it as
>    pressed; when the block mounts, it opens that product's detail the same way a click does today.
> 6. **The static markup sends nothing to Vio.** No impressions, no slot registration, no SDK calls from it. The React
>    block keeps doing all of that exactly once, as today (`registerSlot`, the impression observer, `getByIds`). After
>    the change the article must send the same events as before, not more.
> 7. **Prices stay honest.** The server's copy is at most ~2 minutes old (keep the background refresh). When React and
>    the SDK load, they update price and stock from the snapshot as today. The cart and the checkout always use live
>    prices, so nothing changes there.
> 8. **Verify**, on the Boots article
>    (`…/arets-skjonnhetsgaver-pa-tilbud-no7-favorittene-du-kan-legge-under-treet?vio_internal=1`):
>    - «View source» contains the cards, with image, title, price and button, between the right paragraphs;
>    - with JavaScript disabled the cards are visible and laid out correctly;
>    - with JavaScript on, nothing moves when the app mounts (layout shift under 0.05 in the Performance panel);
>    - a click on «Kjøp her» in the first half second still opens the product detail;
>    - the Network tab shows the same `events.vio.live` calls as before (one impression per block, not two);
>    - the product detail, the cart and the Kustom checkout open as before. **Do not press «Betal ordren».**
>    - send the time until the cards are visible, before and after, on desktop and on mobile, and a screenshot of the
>      article on mobile.
>
> ~~Do it on the test copy first.~~ **Directo a la web real**, por decisión de Angelo (27/11: «no quiero en la prueba,
> sino en prod»): publicar, tener a mano el despliegue anterior y pasar las comprobaciones del punto 8 en el artículo
> real con `?vio_internal=1`; si alguna falla, volver atrás primero.
>
> [claude, 2026-11-27] Replit lo tiene hecho en local (SSR con los mismos componentes React, 24 tarjetas en el HTML,
> CLS 0 en móvil, una impresión por bloque). Su línea de base en la web real: 0,55–0,7 s con buena red y **~7,6 s en
> móvil con perfil lento** (150 ms, 1,6 Mbit/s, CPU ×4), que es donde debe notarse. Caché de las páginas con tarjetas:
> `max-age=60, s-maxage=60, stale-while-revalidate=60`.

## Quitar la copia duplicada del artículo en el HTML (27/11) — texto para el agente de Replit

> [claude, 2026-11-27] Pedido por Angelo tras quedar en prod la versión con tarjetas en servidor (20:24 UTC,
> `index-wrUMzWqw.js`). El artículo viaja dos veces: pintado en `#root` y como texto en `window.__SEO_HTML__`
> (121 KB de 280 KB; 37 KB → 24 KB comprimido). Línea de base de esa versión con Lighthouse (throttling aplicado):
> FCP 1,99–2,34 s en móvil lento, 0,56–0,96 s en móvil y 0,61–0,69 s en escritorio. Detalle en el
> [journal](../journal/2026-11/2026-11-27-replit-medida-de-carga-articulo-boots.md).

> Remove the duplicate article markup from the page. Go straight to the live site; Angelo has approved it.
>
> 1. **Drop `window.__SEO_HTML__`** from the server response. On the client, read the markup from `#root`
>    (`innerHTML`) once, before React replaces the server content, and use that wherever the string was used.
> 2. **Nothing else changes**: same cards in the server HTML, same images (2 eager, 22 lazy, `medium`, no preloads,
>    no `fetchpriority`), same early-click handling (`__VIO_PENDING_CLICK__`), same takeover when the app mounts.
> 3. **Rollback target** is the current live build (published 20:24 UTC, `index-wrUMzWqw.js`). Keep it ready.
> 4. **Checks right after publishing**, on the live Boots article with `?vio_internal=1`: «View source» has the
>    24 cards once and no `__SEO_HTML__`; nothing moves or flashes when the app mounts (CLS under 0.05); one
>    impression per block on `events.vio.live`; a click before the app mounts still opens the right product
>    detail; cart and Kustom checkout open. **Do not press «Betal ordren».**
> 5. **Speed is judged on paint only**: Lighthouse first contentful paint plus filmstrip, devtools throttling
>    (150 ms, 1.6 Mbit/s, CPU ×4, cold cache), for mobile, desktop and mobile slow profile. No DOM-based measures.
>    If a functional check in point 4 fails, roll back first and report after. Do not roll back on speed numbers
>    alone: send them and wait.

## Tamaños de imagen en las tarjetas de Replit (30/11) — texto para el agente de Replit

> [claude, 2026-11-30] SDK 0.44.0 publicada por Angelo el 30/11 (npm la aceptó a las 13:30 UTC). Contexto en el
> [journal del 30/11](../journal/2026-11/2026-11-30-imagenes-copias-que-no-vuelven-y-webp.md).

```text
Product images: load the size variant, as WebP (SDK 0.44.0)

Commerce now gives, for every product image kept in its own storage, WebP variants of 150, 500 and 1024 px:
image.sizes { thumbnail_webp, medium_webp, large_webp }. It is null for an image that is still on the merchant's
host. The SDK has a function that says which file to load for each place. This goes straight to the live site.

1. Bump @vio-live/web-sdk to 0.44.0.

2. In your product cards, remove your own rewrite of the image url (…large.jpg → …medium.jpg) and use:

     import { imageSources, primaryImage } from '@vio-live/web-sdk'
     const s = imageSources(primaryImage(product), 'card')   // { src, srcset?, sizes? } or undefined

   Write the <img> with sizes, srcset and src, in that order, and leave sizes and srcset out when they are
   undefined (then src is the only file there is). Keep your loading rule as it is: eager for the cards on
   screen, lazy for the rest. No fetchpriority, no preload.

   The function is pure and has no DOM: use the same call in the server render and in the client, so both
   write the same attributes.

3. If you add to the cart with Vio.cart.addManual(...), also pass imageSizes: image.sizes (the same image whose
   url you pass as imageUrl). With Vio.cart.addProduct(...) there is nothing to do. The cart and the checkout
   then load a 150 px thumbnail instead of the 1024 px file. Do not change imageUrl.

4. Nothing else changes: product detail, cart and checkout are the SDK's own and already do this in 0.44.0.

5. Rollback target: the build that is live now. Roll back only if a check below fails, never on speed numbers
   alone.

6. Checks on the live Boots article, with ?vio_internal=1:
   - every card image is …medium.webp or …large.webp from container.vio.live; none is a .jpg or from boots.no;
   - the server HTML and the mounted page have the same src, srcset and sizes on each card image;
   - 26 cards once, CLS under 0.05 at mount, one impression per block, an early click opens the right detail;
   - the detail's main image is …large.webp (…medium.webp on a phone) and its thumbnails …thumbnail.webp;
   - the cart line's thumbnail is …thumbnail.webp or …medium.webp;
   - cart and Kustom checkout open. Do not press «Betal ordren».

7. Speed is judged on paint only: Lighthouse FCP and filmstrip with devtools throttling, as agreed on 27/11.
   Report those numbers for the build before and after.
```

### Respuesta a Replit tras su medida (30/11) — SDK 0.44.1

> [claude, 2026-11-30] Para pasar cuando Angelo publique la 0.44.1.

```text
Image sizes, follow-up: bump to SDK 0.44.1

Your checks stand and there is no rollback. The second-card delay is ours, and it is bigger than the 3x case: in
our own Lighthouse traces of the live article (412 px at 1.75x) every card image near the top was fetched twice —
the 500 px file from the server HTML and the 1024 px one when the app mounted. 18 product-image requests and
585 KB, against 8 and 388 KB on the build of 27/11. The cause is the srcset the SDK gave you.

1. Bump @vio-live/web-sdk to 0.44.1. imageSources() now returns one file, src alone: 'card' the 500 px WebP,
   'detail' the 1024 px one, 'thumb' the 150 px one. srcset and sizes come undefined.

2. No code change if your <img> leaves sizes and srcset out when they are undefined, as point 2 of the previous
   note said. Check that it does: no empty sizes="" or srcset="" in the server HTML.

3. Rollback target: the build that is live now.

4. Checks on the live Boots article, with ?vio_internal=1:
   - the 26 card images are …medium.webp, with no srcset and no sizes, in the server HTML and after mount;
   - each product image is requested once: no …large.webp for a card, at 1.75x and on a 3x phone;
   - the detail's main image is …large.webp and the cart line's thumbnail …thumbnail.webp;
   - 26 cards once, CLS under 0.05, one impression per block, early click, cart and Kustom checkout open.
     Do not press «Betal ordren».

5. Report, for the slow profile, before and after: Lighthouse FCP, the filmstrip time of the first and of the
   second card image, and the number and total KB of product-image requests.
```


## SDK 0.45.0: promociones automáticas de la marca, envío gratis y precio de antes y después (3/12) — texto para el agente de Replit

> [claude, 2026-12-03] Se pasa cuando Angelo publique `@vio-live/web-sdk@0.45.0`. Contexto:
> [ADR-0044](../decisions/0044-promociones-automaticas-de-la-marca.md), [0045](../decisions/0045-envio-gratis-y-fase-2-de-promociones.md),
> [0046](../decisions/0046-precio-antes-y-despues-activable-desde-vio.md) y [0047](../decisions/0047-promociones-gestionadas-por-campana-y-sdk-automatica.md).
> Todo se gestiona desde el dashboard de Vio, en la campaña. Replit solo sube la versión y marca sus tarjetas una vez.

```
Vio now applies each brand's own store promotions automatically (for example "25 % when you buy 2 items for at
least 699 kr", or free shipping), the same way the brand's own website does. Vio decides per campaign in its
dashboard. You do not configure promotions or prices anywhere.

1. Bump @vio-live/web-sdk to 0.45.0 (exact), first on the test copy, then on the live site.
   Cart, checkout, product detail, free shipping and all texts update by themselves.

2. Mark your server-rendered product cards once, so the SDK can find them:
   - on every .seo-product-card (and any other product card you render): data-vio-product-id="<Vio product id>"
     and data-vio-sponsor-id="<brand id>" (the same ids you already use to build the card);
   - on the card's price element (.price): data-vio-price.
   Keep rendering your price as today: it is the fallback. When a promotion is live, the SDK replaces the content of
   [data-vio-price] with the campaign price and the struck before-price, and adds the promotion badge to the card.
   When the promotion ends, your original content comes back. Cards added later (carousels, infinite lists) are
   picked up by themselves.

3. Nothing else. The campaign banner ("25 % ekstra ... t.o.m. 06.12") is inserted by the SDK at the top of the
   article container you already mark with data-vio-campaign, only when the campaign has it switched on.

4. Checks on the test copy, on an article of a campaign whose brand has a live promotion (we will tell you which):
   - cards show the badge and the campaign price after load; no layout jump of the card height (CLS under 0.05);
   - a card with no promotion looks exactly as before;
   - cart with 1 eligible item: the "Legg til én vare til for å låse opp 25 % rabatt." line; with 2: the
     discounted lines and "Kampanje (TITLE)";
   - with a promotion applied, only Vipps is offered;
   - no console errors.
   Do not complete real purchases on the live site.

5. Report: the version deployed, screenshots of a card before and after load, and the cart in both states.
```

### Prueba en la copia de Replit con QA: campaña 37 (3/12)

> [claude, 2026-12-03] Campaña de QA para probar lo de arriba en la copia de pruebas (`mote-livsstil-hub-vio.replit.app`,
> surface 13 «Mote Livestill Hub»):
> - campaña 37 «Promo-test desember (QA)», marca `alan-test-supplier` (1340), canal test30nov (529);
> - promociones de la marca encendidas: PARTY25 (6 vestidos) y EKSTRA25 (8 prendas), copiadas de las de Villoid;
> - código de campaña SNAGES (envío gratis a Noruega);
> - cabecera encendida.
>
> Angelo: SDK 0.45.0 completa, no beta, y a Replit se le pide crear un artículo. Los 25 productos de diciembre son
> 420306–420330; entran en el canal 529 el 4/12 a las 06:30 UTC. QA funciona de 06:30 a 22:00 UTC los días laborables.

```
Please create a new test article on the test copy (mote-livsstil-hub-vio.replit.app, Vio staging) to try Vio's
new brand promotions. Only the test copy: do not touch the live site.

1. Bump @vio-live/web-sdk to 0.45.0 (exact) on the test copy.

2. Create the article for Vio campaign 37 ("Promo-test desember (QA)", brand id 1340), on the staging surface the
   test copy already uses ("Mote Livestill Hub"), with your usual shoppable article layout:
   - data-vio-campaign="37" on the article container;
   - one product card for each of these Vio products, with data-vio-product-id="<id>" and data-vio-sponsor-id="1340"
     on the card and data-vio-price on its .price element:
     - promotion PARTY25 (25 % when the cart has 2 items for at least 699 kr): 420320, 420317, 420321, 420319,
       420316, 420309
     - promotion EKSTRA25 (same rule): 420323, 420314, 420306, 420310, 420322, 420315, 420313, 420328
     - no promotion (they only count towards the 2 items and 699 kr): 420308, 420312, 420318, 420311, 420307,
       420324, 420329, 420327, 420330
   Keep rendering titles, images and prices as you do today. Vio adds the badges, the promotion prices and the
   campaign banner by itself.
   Staging is up 06:30–22:00 UTC on weekdays; outside those hours the products do not load.

3. Send us the article URL. Then check, each test in a new private window:
   - the campaign banner appears at the top of the article; cards of the first two groups get the badge and the
     campaign price with the struck before-price; cards of the third group look exactly as you render them;
   - cart with one PARTY25 dress: a line telling to add one more item; add any second item so the cart reaches
     699 kr: 25 % off the dress only, never on the second item if it is from the third group;
   - one PARTY25 dress + one EKSTRA25 item: 25 % on each, each under its own promotion;
   - two items of 319 kr (420313 x2 = 638 kr): no discount, and a line saying how much is missing to 699 kr;
   - shipping: with no discounted item in the cart, shipping is free ("Frakt: Gratis"); with a discounted item,
     shipping is charged (the brand's promotions do not combine with free shipping);
   - with a promotion or the free shipping applied, only Vipps is offered;
   - no console errors.
   Pay only with Vipps test. No purchases on the live site.

4. Report: the SDK version installed, the article URL, screenshots of a card before and after load, and the cart in
   each case above.
```

### SDK 0.46.0 en la copia de Replit: «Dine rabatter», «Du sparer» y ALLERFRAKT (4/12)

> [claude, 2026-12-04] `@vio-live/web-sdk@0.46.0` publicada por Angelo el 4/12 (`latest`). Junta la 0.45.1, que no se
> publicó: precios redondeados como en la web de la marca, sin «Siste laveste pris» en lo que no está rebajado, textos «… ekstra …» y «over X totalt». Lo
> nuevo de la 0.46.0: en el carrito, todos los descuentos juntos en «Dine rabatter» (promociones, el código con su
> «Fjern» y el envío gratis) y «Du sparer» con el total ahorrado, en un verde suave.
> La campaña 37 tiene ahora el código ALLERFRAKT (envío gratis a Noruega) en lugar de SNAGES, y lo enseña al comprador
> (interruptor «Show the code to shoppers» de la campaña, apagado por defecto en las demás).
> A la copia del artículo le faltaban 420325 (orejeras) y 420326 (bolso); son del grupo sin promoción.

```
Please update the test copy (mote-livsstil-hub-vio.replit.app, Vio staging). Only the test copy: do not touch the
live site.

1. Bump @vio-live/web-sdk to 0.46.0 (exact). Nothing else to change in your code: the cart, its texts and its
   styles come with the SDK.

2. In the test article for Vio campaign 37, add two product cards to the group without promotion, marked like the
   others (data-vio-product-id="<id>" and data-vio-sponsor-id="1340" on the card, data-vio-price on its .price):
   420325 and 420326.

3. Check, each test in a new private window (staging is up 06:30-22:00 UTC on weekdays):
   - one PARTY25 dress + one EKSTRA25 item: the cart shows a "Dine rabatter" box listing PARTY25 and EKSTRA25 with
     what each takes off, the code ALLERFRAKT with "Fjern" and "Gratis frakt", and a "Du sparer" row with the total
     saved (the two discounts plus the shipping). Shipping reads "Frakt" with 39 Kr struck through and "Gratis";
   - one item without promotion (for example 420325): only ALLERFRAKT in "Dine rabatter" and shipping free;
   - "Fjern" next to ALLERFRAKT takes the code off: shipping is charged again and the code leaves the list;
   - only Vipps is offered; no console errors.
   Pay only with Vipps test. No purchases on the live site.

4. Report: the SDK version installed and screenshots of the cart in each case above.
```

## SDK 0.46.5 y artículo de Villoid en la web real (7/12) — texto para el Replit de QA, que pasa la parte B al de prod

> [claude, 2026-12-07] Angelo: hoy no hay artículo de Villoid en prod y hay que crearlo. El 193 («15 julebordkjoler vi
> elsker nå») es del piloto de noviembre: no lleva `data-vio-campaign` ni las marcas de producto. Se pasa cuando se
> cumplan las dos condiciones:
> - Angelo ha publicado `@vio-live/web-sdk@0.46.5`;
> - [campaigns#63](https://github.com/vio-live/vio-campaigns-microservice/pull/63) (promociones en el bootstrap de prod)
>   está desplegado. Sin él, el carrito aplica EKSTRA25, pero las tarjetas, la ficha y la cabecera no la enseñan.
>
> Datos de prod:
> - campaña 5 «Villoid test», surface 1, marca 1323, canal 485 (solo Vipps);
> - los 25 productos de la colección `B6_bAHpAF`, en los grupos de la hoja de Villoid;
> - EKSTRA25 (hasta el 10.12, 00:30 UTC), según su tienda a las 09:00 UTC del 7/12, cubre 13: 422677, 422678, 422680,
>   422681, 422690, 422691, 422692, 422694, 422699, 422700, 422701, 422702 y 422703. PARTY25 terminó el 7.12 a la 01:00 UTC.
>
> [claude, 2026-12-07] Las dos condiciones se cumplieron hacia las 09:00 UTC. Para el precio antes/después hicieron falta
> además [products#78](https://github.com/vio-live/vio-products-microservice/pull/78), la reimportación de los 25
> productos y [api#85](https://github.com/vio-live/vio-api-microservice/pull/85): `lowest_price` estaba en develop y no
> en master. Con el precio antes/después encendido para la marca, los 9 productos rebajados en su tienda sin EKSTRA25
> también enseñan «Opprinnelig». El paso 5 se corrigió para decirlo y para comprobar el banner.
>
> La copia de pruebas sigue forzando el color de las insignias:
> `.vio-promo-badge,::part(promotion-badge){color:#fff!important;…background:#9a0808!important}`.

```
Vio is launching a shoppable article for the brand Villoid on the LIVE site (www.moteoglivsstil.no, Vio
production). The SDK version is published and the backend is ready. You look after the test copy; the live site
belongs to the production Replit agent. Do part A yourself, then send part B to the production agent, and report
back with both results.

PART A - on the test copy (you)

1. Bump @vio-live/web-sdk to 0.46.5 (exact):
   npm i --save-exact @vio-live/web-sdk@0.46.5
   No code changes are needed for the bump.

2. Badge colours: your CSS forces ".vio-promo-badge, ::part(promotion-badge)" to background #9a0808 and color #fff
   with !important. Remove "background" and "color" from that rule (keep the rest if you like). Each promotion has
   the brand's own colours, and the SDK paints them.

3. Check on the test copy: pages with Vio products load with no console errors, requests to events.vio.live carry
   "sdk_version":"0.46.5", and promotion badges, where there are any, are no longer forced to red.

4. Send part B to the production Replit agent word for word. It does not know this conversation, so everything it
   needs must be in what you send. Add, from the test copy, the markup of a marked product card and the CSS rule as
   you left it in step 2, so it can copy them.

PART B - for the production Replit agent (live site www.moteoglivsstil.no)

1. Bump @vio-live/web-sdk to 0.46.5 (exact) on the live site:
   npm i --save-exact @vio-live/web-sdk@0.46.5
   No code changes are needed for the bump. The live site is still on 0.44.1, so it also gets what the test copy
   already has: the brand's promotions on product cards and on the product page, "Dine rabatter" and "Du sparer" in
   the cart, and the free shipping lines.

2. Product cards must be marked as on the test copy (if the card component is shared, this is already done): on
   every .seo-product-card, data-vio-product-id="<Vio product id>" and data-vio-sponsor-id="<brand id>"; on its
   .price element, data-vio-price. Keep rendering your price as today: it is the fallback. The test copy agent
   attaches its markup as a reference.

3. Badge colours: if your CSS forces ".vio-promo-badge, ::part(promotion-badge)" to a background or a color, remove
   those two properties. Each promotion has the brand's own colours, and the SDK paints them.

4. Create the article on the live site, on the production surface the live site already uses:
   - data-vio-campaign="5" on the article container, and a new contentId of its own (not 193: that one belongs to
     an older article);
   - 25 product cards, all with data-vio-sponsor-id="1323", in these groups:
     - Jakker: 422678, 422681, 422682, 422690, 422691, 422692, 422693
     - Topper: 422677, 422685, 422701, 422702, 422703
     - Kjoler: 421856, 422680, 422694, 422695, 422696, 422699, 422700
     - Fottøy: 422679, 422683, 422688, 422689
     - Accessories: 422684, 422687
   - keep titles, images and prices as you render them. Vio adds the badges, the campaign prices, the brand's
     price lines and the banner at the top;
   - do not write promotions into the article text (names, percentages or dates): Vio shows the live ones and
     removes them when they end;
   - keep it unlisted (not on the front page, in category lists or in the sitemap) until we confirm. We test it
     there first.

5. Checks on the live article, with ?vio_internal=1 on the URL (do not complete any purchase: we place one
   controlled test order ourselves):
   - 25 cards, and the campaign banner at the top of the article;
   - the 13 cards of 422677, 422678, 422680, 422681, 422690, 422691, 422692, 422694, 422699, 422700, 422701, 422702
     and 422703 show the EKSTRA25 badge and the campaign price, with the brand's lines under it ("Opprinnelig" with
     the struck recommended price and, where the brand has it, "Siste laveste pris");
   - the 9 cards of 421856, 422682, 422683, 422685, 422687, 422689, 422693, 422695 and 422696 have no badge: they show
     the brand's sale price with the same "Opprinnelig" / "Siste laveste pris" lines;
   - the 3 cards of 422679, 422684 and 422688 (not reduced) look exactly as you render them;
   - cart with 2 x 422701 (638 kr): no discount, and a line saying how much is missing to 699 kr; with 3 x 422701
     (957 kr): EKSTRA25 takes 239.25 off;
   - only Vipps is offered; no console errors;
   - requests to events.vio.live carry "sdk_version":"0.46.5".

6. Report back: the article URL, the SDK version on the live site, and screenshots of a card with the badge, of a
   reduced card without it, and of the cart in both cases.

YOUR REPORT (test copy agent): the SDK version on the test copy and a screenshot of a badge there, plus the
production agent's report as it sent it.
```

## SDK 0.47.0: el envío gratis de la campaña (7/12) — texto para el Replit de QA, que pasa la parte B al de prod

> [claude, 2026-12-07] Angelo: «necesito que vayamos live hoy». La 0.47.0 trae el tag «Gratis frakt» del envío gratis
> que da la campaña ([ADR-0051](../decisions/0051-envio-gratis-por-campana-dos-caminos.md), vio-web-sdk#197/#198).
> Backend en prod el 7/12: extensions#94, shopcart#139, campaigns#66, webapp#125. En prod, la campaña 5 da gratis
> Posten (marca 1323) y Posten vuelve a 29 kr en la marca; en QA, la campaña 37 da gratis Posten de la marca 1340 (en
> QA solo el 420307 tiene Posten, y la 37 lleva además el código ALLERFRAKT, así que la ficha puede decir
> «ALLERFRAKT · Gratis frakt»).

```
Vio has published @vio-live/web-sdk 0.47.0: a campaign can now give the brand's standard shipping (Posten) for free,
and the SDK shows it ("Gratis frakt" on the product page, a "Gratis frakt" row in "Dine rabatter", "Frakt: Gratis"
in the cart). The backend is live. You look after the test copy; the live site belongs to the production Replit
agent. Do part A yourself, then send part B to the production agent, and report back with both results.

PART A - on the test copy (you)

1. Check that npm has it: npm view @vio-live/web-sdk version must say 0.47.0. If it still says 0.46.5, npm is
   processing it: wait a few minutes and check again. Then bump (exact):
   npm i --save-exact @vio-live/web-sdk@0.47.0
   No code changes are needed.

2. Check on the test article /mote/shoppingtips/promo-test-desember-qa (campaign 37), with ?vio_internal=1 and
   without completing any purchase:
   - open "Francis Lace Mini Dress - Black" (product 420307): under the price there is a green "Gratis frakt" line
     (it may read "ALLERFRAKT · Gratis frakt": this test campaign also has that code);
   - add it to the cart: the cart says "Frakt" with 29 kr struck and "Gratis", and the total has no shipping;
   - no console errors; requests to events.vio.live carry "sdk_version":"0.47.0".

3. Send part B to the production Replit agent word for word. It does not know this conversation, so everything it
   needs must be in what you send.

PART B - for the production Replit agent (live site www.moteoglivsstil.no)

1. Check that npm has it: npm view @vio-live/web-sdk version must say 0.47.0 (if not, wait a few minutes). Then
   bump (exact) on the live site:
   npm i --save-exact @vio-live/web-sdk@0.47.0
   No code changes are needed. Do not write "free shipping" into the article text: Vio shows it while the campaign
   gives it, and removes it when it stops.

2. Checks on the Villoid article (data-vio-campaign="5"), with ?vio_internal=1 on the URL. Do not complete any
   purchase: we place one controlled test order ourselves.
   - open any product of the article, for example 422701: under the price there is a green "Gratis frakt" line,
     already before anything is in the cart;
   - cart with 1 x 422701: "Dine rabatter" has a "Gratis frakt" row, "Frakt" shows 29 kr struck and "Gratis", and
     the total is the product alone;
   - in the checkout, the shipping method Posten is free and Helthjem costs 39 kr;
   - EKSTRA25 still works with it: 3 x 422701 (957 kr) gets 239.25 off, and shipping stays free;
   - only Vipps is offered; no console errors; requests to events.vio.live carry "sdk_version":"0.47.0".

3. Report back: the SDK version on the live site, and screenshots of the product page with "Gratis frakt" and of
   the cart with "Dine rabatter".

YOUR REPORT (test copy agent): the SDK version on the test copy and a screenshot of the product page there, plus the
production agent's report as it sent it.
```

> [claude, 2026-12-07] Al pasar la parte B a prod, la web en vivo seguía en la 0.44.1 (`sdk_version` "0.44.1" en el
> bundle servido): la parte B de la 0.46.5 de la mañana (marcado de tarjetas, colores de los badges y el artículo nuevo
> de Villoid, sin listar) no había llegado a la web. La de la 0.47.0 da ese artículo por hecho, así que va con este
> añadido:

```
ADDENDUM to PART B (0.47.0) - for the production Replit agent

The live site www.moteoglivsstil.no still serves SDK 0.44.1 (its bundle sends "sdk_version":"0.44.1" to
events.vio.live), so the 0.46.5 part B from earlier today has not reached the live site. Before the 0.47.0 checks:

1. If you already did the 0.46.5 part B in your workspace: bump to 0.47.0 as described and publish (redeploy) the live
   site. Changes in the workspace are not live until the deployment is published again.
2. If you have not done it: do its steps 2 to 4 now (product card markup, badge colours, and the new unlisted Villoid
   article with data-vio-campaign="5", its own new contentId and the 25 products), with 0.47.0 instead of 0.46.5, and
   then publish the live site. If you do not have that text, say so and we send it again.
3. Then run both checklists on the new article: the 0.46.5 checks (cards, badges, EKSTRA25) and the 0.47.0 checks
   (Gratis frakt).
4. Report: the new article URL, and the sdk_version the live site sends after publishing.
```

> [claude, 2026-12-08] Angelo: «falta el tag de gratis frakt». El tag verde «Gratis frakt» de las tarjetas es de la web
> (no de la SDK): sale cuando `getShippingRates` da un envío a 0 kr. Valía con Posten a 0 kr en la marca; con el camino 2
> (ADR-0051) Posten vuelve a 29 kr y el gratis lo pone la campaña, así que el tag desaparece. Comprobado en vivo:
> `Vio.campaignFreeShipping(1323, { campaignId: 5 })` da Posten `c484657e…` y los rates de los productos lo traen con ese
> mismo `id` a 29 kr. Texto para los dos Replit:

```
Fix: the green "Gratis frakt" tag on the product cards (test copy and live site)

Since today Vio can give free shipping per campaign: the brand's Posten keeps its price (29 kr) and the campaign
makes it free in the cart. Your card tag (the green "Gratis frakt", data-testid vio-free-shipping-<id>) only looks
for a shipping rate that costs 0, so it no longer shows on the Villoid article. Make it also show when the campaign
gives free shipping:

1. In the same queryFn where you call getShippingRates, after importing Vio:
     const free = Vio.campaignFreeShipping(sponsorId, { campaignId })
     const campaignFree = !!free && free.countries.includes('NO')
2. Show the tag when either:
   - a rate costs 0 (what you do today; keep the store pickup exclusion), or
   - campaignFree is true and one of the product's rates has id === free.shippingId.
3. Hardcode nothing (brands, campaigns, methods): when the campaign stops giving free shipping, Vio stops returning
   it and the tag goes away by itself.

Checks with ?vio_internal=1: on the Villoid article all 25 cards show the green "Gratis frakt" tag; the Careless and
No7 articles look exactly as before. Publish the site, and report back with a screenshot of two Villoid cards.
```

> [claude, 2026-12-08] Angelo, sobre el artículo de Villoid en prod (id 200): quiere «Se mer» escondido, el tag de envío
> gratis abajo en la imagen del producto (no junto al precio) y en el cover «Gratis frakt bare i artikkelen», como en la
> copia de QA (artículo 153). Diferencias encontradas: el 153 tiene `vioDiscount: { mode: "campaign", label: "Gratis
> frakt" }` y `showCta: false` en sus bloques; el 200, `vioDiscount: null` y los bloques sin `showCta`. Y el modo
> «campaign» de la web solo cuenta si el sponsor tiene código de campaña (camino 1); la campaña 5 va por el camino 2. El
> tag junto al precio del texto anterior sobra. Texto para el Replit de prod:

```
Villoid article (id 200, /mote/shoppingtips/villoid-vinterens-favoritter): make it work like the test copy article
(promo-test-desember-qa, id 153)

1. Undo the previous change: take the campaign check out of the green "Gratis frakt" tag next to the price
   (vio-free-shipping-<id>). That tag goes back to exactly what it did before (only a shipping rate that costs 0).

2. Hide "Se mer" on the cards: showCta: false on the 5 product blocks of the article, as on the test copy.

3. Set the article's vioDiscount as on the test copy: { "mode": "campaign", "label": "Gratis frakt", "field": true,
   "code": null }.

4. Today the "campaign" mode only counts when the campaign has a discount code for the sponsor (the function that
   looks at bootstrapCache.campaigns[...].primarySponsor / secondarySponsors and their discount). Campaign 5 has no
   code: Vio makes the brand's Posten free in the campaign. Make that function also return true when
     const free = Vio.campaignFreeShipping(sponsorId, { campaignId })
     free && free.countries.includes('NO')
   Nothing else needs to change: with it, the cover shows the green "Gratis frakt bare i artikkelen" pill under
   "−25 % · EKSTRA25", and the article gets data-vio-free, so every product image shows the green "Gratis frakt" at
   its bottom left (your existing CSS).

Checks with ?vio_internal=1: no "Se mer" buttons; the cover shows "−25 % · EKSTRA25" and "Gratis frakt bare i
artikkelen"; the 25 product images have "Gratis frakt" at the bottom left, and there is no green tag next to the
price; the Careless and No7 articles look exactly as before. Keep the article unlisted. Publish, and send screenshots
of the cover and of two cards.
```

> [claude, 2026-12-08] La copia de QA seguía en la 0.46.5 (no hizo la parte A de la 0.47.0) y su función del modo
> «campaign» solo mira el código de campaña. Para el pedido de prueba, la campaña 37 de QA quedó como la 5 de prod: sin
> código (ALLERFRAKT apagado) y con Posten en los 14 productos del artículo. Sin código, la copia perdió la pastilla verde
> y el tag de las fotos. Angelo quiere QA exactamente como prod. Texto para el Replit de QA:

```
Test copy: make the test article look and behave exactly like the live Villoid article

Since this morning, test campaign 37 works like the live campaign 5: it has no discount code any more (ALLERFRAKT is
off), and Vio makes the brand's Posten free in the campaign. Your copy is still on SDK 0.46.5 and only knows the code,
so the test article lost its green "Gratis frakt bare i artikkelen" pill and the "Gratis frakt" on the product images.
Do not change anything in Vio or in the campaign settings.

1. Bump the SDK (exact). Check first that npm view @vio-live/web-sdk version says 0.47.0:
   npm i --save-exact @vio-live/web-sdk@0.47.0

2. The function that decides the "campaign" mode of an article's vioDiscount (it looks at
   Vio.bootstrapCache.campaigns[...].primarySponsor / secondarySponsors and their discount) must also return true when
   the campaign gives free shipping, exactly as on the live site:
     const free = Vio.campaignFreeShipping(sponsorId, { campaignId })
     free && free.countries.includes('NO')
   (code check first, as now; if it is false, this one).

3. Leave as they are:
   - the green tag next to the price (vio-free-shipping-<id>): it keeps showing only for a shipping rate that costs 0,
     so on this article it does not show;
   - the article's data: vioDiscount { "mode": "campaign", "label": "Gratis frakt", "field": true, "code": null } and
     showCta: false on its product blocks. Both are already right.

Checks on /mote/shoppingtips/promo-test-desember-qa with ?vio_internal=1. Do not complete any purchase: we place one
controlled test order ourselves.
- the cover shows "-25 % · EKSTRA25" and, under it, the green "Gratis frakt bare i artikkelen";
- every product image has the green "Gratis frakt" at its bottom left; no "Se mer" buttons; no green tag next to the
  price;
- open "Francis Lace Mini Dress - Black" (420307): a green "Gratis frakt" line under the price, without any code name;
- cart with that dress and "Hennie Puffer Belt Jacket - Black" (420310): "Dine rabatter" shows EKSTRA25 -279.75 and a
  "Gratis frakt" row; in the checkout, Posten is free and Helthjem costs 39 kr;
- only Vipps is offered; no console errors; requests to events.vio.live carry "sdk_version":"0.47.0".

Publish, and report: the SDK version on the test copy, and screenshots of the cover, two cards and the cart.
```

## SDK 0.47.1: «Frakt & retur» con el envío gratis de la campaña (8/12) — texto para el Replit de QA

> [claude, 2026-12-08] Angelo, con el artículo de Villoid en prod: la ficha «no muestra las opciones reales de villoid
> de envio, y no pone que es gratis»; quiere «Gratis» en el tipo de envío y «solo en el artículo», llamativo. La 0.47.1
> (vio-web-sdk#199/#200) pinta en «Frakt & retur» el envío que da gratis la campaña: «~~29 Kr~~ Gratis» en fila verde
> con la pastilla «Bare i artikkelen», con el carrito vacío o con líneas. Las opciones reales de Villoid (7, con tramo
> en 1.000 kr) no se añaden hoy: Vio sigue con Posten y Helthjem. Primero QA; el texto de prod va tras revisarlo.

```
Vio has published @vio-live/web-sdk 0.47.1: on the product page, the "Frakt & retur" fold now shows the delivery the
campaign makes free ("29 Kr" struck, "Gratis", on a green row with a "Bare i artikkelen" pill). Test copy only for
now; do not send anything to the production agent yet.

1. Check that npm has it: npm view @vio-live/web-sdk version must say 0.47.1 (if it still says 0.47.0, wait a few
   minutes). Then bump (exact):
   npm i --save-exact @vio-live/web-sdk@0.47.1
   No code changes are needed.

2. Checks on /mote/shoppingtips/promo-test-desember-qa with ?vio_internal=1. Do not complete any purchase.
   - open "Francis Lace Mini Dress - Black" (420307) and open "Frakt & retur": the Posten row is green, shows 29 Kr
     struck and "Gratis", and has a green "Bare i artikkelen" pill under its name; Helthjem shows 39 Kr as before;
   - add the dress to the cart, open another product of the article: its "Frakt & retur" shows the same;
   - everything else as before: cover pill, "Gratis frakt" on the product images, no "Se mer";
   - the other test articles look as before;
   - no console errors; requests to events.vio.live carry "sdk_version":"0.47.1".

Publish, and report: the SDK version on the test copy and a screenshot of "Frakt & retur" open on 420307.
```

> [claude, 2026-12-08] Angelo pasa la 0.47.1 a la vez a QA y a prod: el cambio solo toca «Frakt & retur», está
> comprobado en local contra QA y la web en vivo ya sirve la 0.47.0 (con `campaignFreeShipping`). Texto para el Replit
> de prod:

```
Vio has published @vio-live/web-sdk 0.47.1 (the live site serves 0.47.0 today): on the product page, the
"Frakt & retur" fold now shows the delivery the campaign makes free ("29 Kr" struck, "Gratis", on a green row with a
"Bare i artikkelen" pill). Only a version bump.

1. Check that npm has it: npm view @vio-live/web-sdk version must say 0.47.1 (if it still says 0.47.0, wait a few
   minutes). Then bump (exact):
   npm i --save-exact @vio-live/web-sdk@0.47.1
   No code changes are needed.

2. Checks on the Villoid article (id 200, /mote/shoppingtips/villoid-vinterens-favoritter, data-vio-campaign="5")
   with ?vio_internal=1. Do not complete any purchase, and keep the article unlisted.
   - open product 422701 and open "Frakt & retur": the Posten row is green, shows 29 Kr struck and "Gratis", and has a
     green "Bare i artikkelen" pill under its name; Helthjem shows 39 Kr as before;
   - add 422701 to the cart, open another product of the article: its "Frakt & retur" shows the same;
   - everything else as before: cover pill, "Gratis frakt" on the product images, no "Se mer";
   - on the Careless and No7 articles, "Frakt & retur" looks exactly as before (no green row);
   - no console errors; requests to events.vio.live carry "sdk_version":"0.47.1".

Publish the live site, and report: the sdk_version the live site sends after publishing, and a screenshot of
"Frakt & retur" open on 422701.
```

> [claude, 2026-12-08] Angelo, en el artículo de Villoid en prod: «W Disquette - Chestnut» sale «1599 kr» y el resto
> «2 239 Kr». El importe es dinámico (sale de Vio en cada carga), pero las tarjetas sin rebaja ni promoción las escribe la
> web con su formateador (`${importe} kr`, sin separador de miles); las que llevan rebaja o promoción las pinta la SDK
> (`formatPrice`, «1 599 Kr»). Texto para el Replit (vale igual para la copia de QA):

```
Fix: Vio product prices on the cards must be written exactly like the Vio SDK writes them

On the Villoid article (id 200), "W Disquette - Chestnut" shows its price as "1599 kr", while every price the SDK
paints reads like "2 239 Kr" (thousands separated by a space, "Kr" with a capital K). The amount is right and already
comes from Vio on each load: keep it that way. Change only how the number is written; never hardcode a price.

1. Your function that formats Vio card prices (today it returns `${amount} kr` for NOK; it is used for the card price,
   the original price and the price of the chosen size) must write them as the SDK's formatPrice does:
   - amount.toLocaleString('nb-NO', { minimumFractionDigits: d, maximumFractionDigits: d }), with d = 0 when the
     amount has no øre (Math.round(amount * 100) % 100 === 0) and 2 otherwise;
   - every non-breaking or narrow space in the result becomes a normal space;
   - then a space and "Kr" for NOK and DKK; other currencies keep their code after the number.
   Examples: 1599 -> "1 599 Kr", 499 -> "499 Kr", 349.5 -> "349,50 Kr".
   If importing formatPrice from "@vio-live/web-sdk" does not pull the SDK into the first bundle the page loads, use
   it directly; otherwise write the equivalent as above.
2. Use the same format wherever the server writes those prices into the HTML (server-rendered cards), so the first
   paint and the hydrated card read the same.
3. The structured data (JSON-LD Offer price) must still get the plain number (1599): check that it still parses the
   new format.

Checks with ?vio_internal=1: on the Villoid article, "W Disquette - Chestnut" reads "1 599 Kr"; the cards with a sale
or a promotion look exactly as before; plain prices on the other articles use the same format; in the page source
the JSON-LD price is still 1599. Keep the Villoid article unlisted. Publish, and send a screenshot of the W Disquette
card.
```

## Marca de cada producto en las tarjetas (8/12) — sin cambios en Replit, solo comprobar

> [claude, 2026-12-08] Angelo pidió que las tarjetas del artículo de Villoid muestren la marca de cada producto (p. ej.
> «UGG») y no «VILLOID». Los productos de Shopify no traían marca: products#79/#80 la toman del `vendor` de la tienda
> y la release products#81 la llevó a prod el 8/12; los productos existentes se reimportaron (496 de 501 con marca;
> los 25 del artículo de Villoid, todos). **En Replit no hace falta código:** su bloque ya pinta la marca del producto
> de Vio y solo cae al nombre del vendedor cuando viene vacía (`VioProductsBlock`: `brand: n.brand?.trim() || a`; la
> tarjeta «careless»: `$.brand || e.sponsorName`). Por eso salía «VILLOID». Al 8/12 la SDK en la web real ya recibe
> la marca (snapshot con «Francis Lace Mini Dress - Black» → «Love Lolina»). Texto por si las tarjetas no cambian:

```
Vio now sends each product's brand (product.brand) for the Villoid products in production; until today it was empty,
which is why the cards fell back to the sponsor name "VILLOID". Your card code already prefers product.brand, so no
code change should be needed.

Check on the Villoid article (id 200, /mote/shoppingtips/villoid-vinterens-favoritter) with ?vio_internal=1, after
your server-side product cache has refreshed (or clear it):
- the cards show the product's brand above the title: "W Disquette - Chestnut" -> UGG, "Francis Lace Mini Dress -
  Black" -> LOVE LOLINA, "Shearling Low Velcro - Grey" -> INUIKII;
- the same in the server-rendered HTML ("view source"), so nothing changes when React mounts;
- the Careless and No7 articles look exactly as before.
If any card still shows "VILLOID", find where that card or the server copy takes the brand from and make it use
product.brand first, the sponsor name only when it is empty. Keep the article unlisted, and send a screenshot of the
first row of Villoid cards.
```

## SDK 0.48.1: la línea con promoción tacha el «Opprinnelig» (8/12) — texto para los dos Replit

> [claude, 2026-12-08] Michael, tras su pedido real en el artículo de Villoid: la ficha dice «Opprinnelig 1 299 Kr» y la
> línea del carrito tachaba 899 Kr (el precio actual), y «Du sparer» da 333,50 (EKSTRA25 + envío), no los ~885 contra
> el «Opprinnelig». Angelo eligió que la línea tache el «Opprinnelig» como la ficha y que «Du sparer» no cambie (el
> 26/11 había quitado sumar la rebaja de la tienda). Reproducido en QA: el carrito sí manda `compare_at_incl_taxes`;
> solo `renderPromotionLinePrice` lo ignoraba. vio-web-sdk#202 (arreglo) y #203 (release 0.48.1). La 0.48.1 incluye la
> 0.48.0 (reel); un artículo sin reel no tiene que hacer nada por ella. Publica Angelo: 0.48.0 y luego 0.48.1.

```
Vio has published @vio-live/web-sdk 0.48.1 (it includes 0.48.0). On the articles the only visible change is in the
cart: a line with the brand's promotion now strikes the product's original price ("Opprinnelig"), as the product page
shows it, instead of its current price: "1 299 Kr" struck and 674,25 Kr, where it said "899 Kr" struck. The rest of
0.48.0 is about <vio-reel>: a page without a reel needs nothing.

1. Check that npm has it: npm view @vio-live/web-sdk version must say 0.48.1 (if it still says less, wait a few
   minutes). Then bump (exact):
   npm i --save-exact @vio-live/web-sdk@0.48.1
   No code changes are needed.

2. Checks with ?vio_internal=1 — production: the Villoid article (id 200, /mote/shoppingtips/villoid-vinterens-favoritter);
   test copy: /mote/shoppingtips/promo-test-desember-qa. Do not complete any purchase, and keep the Villoid article
   unlisted.
   - add "Mari Wool Sweater - Dark Brown" and "Enelin Sl Cardigan 7442 - Buttercream" to the cart: the lines read
     "1 299 Kr" struck and 674,25 Kr, and "499 Kr" struck and 239,25 Kr, each with its EKSTRA25 chip;
   - the totals as before: Sum 1 218 Kr, Kampanje (EKSTRA25) -304,50 Kr, Frakt Gratis, Du sparer 333,50 Kr, Totalt
     fra 913,50 Kr;
   - "Til kassen": the order summary shows the same two struck prices;
   - a line without a promotion looks as before; the Careless and No7 articles look as before;
   - no console errors; requests to events.vio.live carry "sdk_version":"0.48.1".

Publish, and report: the sdk_version the site sends after publishing, and a screenshot of the cart with the two lines.
```

## Artículo de Faves, un reel por vídeo, en la copia de pruebas (11/12) — texto para el Replit de QA

> [claude, 2026-12-11] Angelo: «ir avanzando con el artículo en Replit; después actualizamos el SDK para los bloques;
> primero en QA, después en prod, para probar». Modelo (confirmado por Angelo): un reel = un vídeo con sus productos,
> un bloque por reel; en pantalla completa, todos los reels de la página en un solo reproductor; el primer reel decide
> pantalla completa, pistas y prueba A/B para todos.
>
> Datos de QA:
> - campaña 38 «Faves Reels», marca 1347 «Faves Test», surface 13 «Mote Livestill Hub»; códigos de campaña
>   bufferbrush (regalo) + gratisfrakt (envío gratis);
> - reels 10–19, uno por vídeo, creados desde el reel 9 (cada uno con una media `url` al mismo HLS, sin volver a
>   subir nada). El 10 lleva pantalla completa al cargar, pistas y la prueba `ab-20261211-7lhsgn` (A pantalla completa,
>   B estándar); los demás, estándar. El reel 9 (los diez vídeos juntos) queda sin usar;
> - la demo `vio-web` (`/artikkel/video-faves-reels`) ya usa los reels 10–19.
>
> Con la 0.52.0 de npm cada reel funciona por su cuenta: reproduce y se amplía con su botón, pero ignora el
> reproductor y la prueba de Vio (sin pantalla completa al cargar, sin pistas, sin `experiment_exposure`). La unión en
> un solo reproductor, las pistas y la prueba llegan con la próxima versión publicada (la publica Angelo).
>
> Prod, cuando toque: reels en prod (prod aún no tiene las rutas nuevas del reel), varios códigos por campaña en prod,
> la web real a la versión que se publique, y los ids de prod (campaña y productos).

```
Please create a new shoppable article on the TEST COPY (mote-livsstil-hub-vio.replit.app, Vio staging) for the
brand Faves: ten short beauty videos, each in its own block with a short text and its products right under it.
Only the test copy: do not touch the live site. The same article goes to the live site later, with production ids,
once we have tested it here.

PART 1 - The reel comes from the Vio SDK

1. Bump the SDK on the test copy to 0.52.0 (exact):
   npm i --save-exact @vio-live/web-sdk@0.52.0
   Read the "Upgrade notes" of 0.49.0 to 0.52.0 in the package's CHANGELOG.md. Your product blocks, product page,
   cart and checkout need no change.

2. Your reel block keeps storing one thing: the Vio experience id (as your remote reel block does today). Render it
   with the SDK's own element instead of your player, inside the article's usual Vio context (data-vio-scope,
   data-vio-scope-name and data-vio-campaign, exactly as your product blocks have today):

     <vio-reel experience-id="123"></vio-reel>

   React: import { VioReel } from '@vio-live/web-sdk/react/reel' -> <VioReel experienceId={123} />.
   Load the reel's code only in the reel block, next to the imports your ensureVio() already does:
     await import('@vio-live/web-sdk/reel')
   An article without a reel must not import it.

   The reel brings everything: the player, the product cards over the video, the product page, the cart and the
   analytics, and it registers its own slot. Do not wrap it, copy it, style its inside (no shadowRoot queries, no
   ::part(), no injected CSS), add buttons over it, fetch or cache experiences for it, or send analytics for it.
   If something should look or behave differently, tell Vio: it is changed in the SDK.

   Keep your own reel code for now; it is removed later, once the SDK block has been accepted on the test copy.

PART 2 - The article

Vio campaign 38 ("Faves Reels"), brand id 1347, on the staging surface the test copy already uses
("Mote Livestill Hub").

- Section: Skjønnhet. Breadcrumbs: Skjønnhet > Trender. Slug: desemberfavorittene-fra-faves-qa
- Author: Silje Olsen, Innholdsprodusent (her usual photo).
- data-vio-campaign="38" on the article container. Its own contentId (do not reuse another article's).
- Title: Desemberfavorittene fra Faves – se dem i bruk
- Ingress: Øyenskygge, mascara, bronzer, bryn, lepper og duft: vi har samlet månedens favoritter fra Faves i korte
  videoer, så du ser farge, finish og teknikk før du bestemmer deg. Alt kan handles rett fra saken.
- Main image: a gallery of these three, hosted as you host other article images:
  https://faves.no/wp-content/uploads/2026/08/NUDE-BEAUTY-MYKONOS-EDP-PERFUME-2.webp
  https://faves.no/wp-content/uploads/2026/10/VENDELA-BEAUTY-BRONZING-POWDER-2.webp
  https://faves.no/wp-content/uploads/2026/08/NUDE-BEAUTY-LIP-OIL-ANGEL-2.webp
  Caption: Duft og leppeolje fra NUDE Beauty og bronzer fra Vendela Kirsebom er blant månedens favoritter. Foto: Faves

Body, in this order. Each video section is: heading (h2), paragraph, reel block, product block. Product block: your
vioProducts block with sponsorId 1347, seller "Faves" and the product ids in this order; layout "carousel" when there
are 3 or more products, "stack" (big single cards) with 1 or 2. Cards keep data-vio-product-id, data-vio-sponsor-id
and data-vio-price on the price element, as in your other articles.

  Paragraph: Desember er høysesong for julebord, gaveønsker og en sminkeveske som skal tåle litt mer enn ellers. Da er
  det godt å vite hvilke produkter som faktisk holder det de lover.

  Paragraph: Noen ting må rett og slett ses i bruk. Derfor har vi samlet korte videoer med månedens favoritter hos
  Faves: øyenskygge, mascara og bronzer fra Vendela Kirsebom, og bryn, lepper, kinn og duft fra NUDE Beauty. Under hver
  video ligger produktene, klare til å handles.

  1. h2: Get ready with me: øyenskygge i stift
     p: Øyenskygge i stiftform er det enkleste vi vet om en travel desembermorgen. Her bygges hele looken opp med
        Vendela Kirsebom Eye Shadow Sticks i Vanilla Nude, Olive Smoke og Mulberry Mood, og fullføres med mascara,
        bronzer, lipgloss og duft fra samme serie.
     reel: experience-id 10
     products (carousel): 420336, 420343, 420338, 420337, 420339, 420340, 420341

  2. h2: Nyhet: Élégance Mascara
     p: Den nye mascaraen fra Vendela Kirsebom kommer i en gyllen hylse som fortjener en fast plass i sminkevesken. Se
        hvordan den legger seg på vippene.
     reel: experience-id 11
     products (stack): 420337

  3. h2: Nyhet: Bronzer
     p: Litt varme i ansiktet gjør mye i årets mørkeste måned. Vendela Kirseboms nye bronzer legges på med Bronzer &
        Powder Brush, og alt får plass i sminkevesken fra samme serie.
     reel: experience-id 12
     products (carousel): 420339, 420344, 420342

  4. h2: Shaping Brow Gel
     p: En god brynsgel former brynene og holder dem på plass. Shaping Brow Gel fra NUDE Beauty er en av de små tingene
        som gjør stor forskjell.
     reel: experience-id 13
     products (stack): 420345

  5. h2: Kiss Lip Oil
     p: Leppeolje er vinterens beste venn når kulden tørker ut leppene. Kiss Lip Oil fra NUDE Beauty i nyansen Angel
        gir glans og pleie i ett.
     reel: experience-id 14
     products (stack): 420348

  6. h2: To dufter: Saint Germain og Courage
     p: To parfymer fra NUDE Beauty med hver sin personlighet. Se dem side om side og finn den som er deg – eller den
        perfekte julegaven.
     reel: experience-id 15
     products (stack): 416114, 420347

  7. h2: Mykonos
     p: Mykonos fra NUDE Beauty er duften for deg som allerede drømmer om sommer.
     reel: experience-id 16
     products (stack): 420346

  8. h2: Sculpting Wand Mauvy Matte
     p: Kontur i flytende form, med applikatoren rett i tuben. Sculpting Wand fra NUDE Beauty i nyansen Mauvy Matte
        gir form til ansiktet – se hvordan den blendes ut.
     reel: experience-id 17
     products (stack): 420350

  9. h2: High Define Brow Pencil
     p: For deg som vil fylle inn og tegne bryn hår for hår: High Define Brow Pencil fra NUDE Beauty i nyansen Ash
        Brown, sett i bruk.
     reel: experience-id 18
     products (stack): 420351

  10. h2: Cream Blush Cupid
      p: Kremrouge gir kinnene en frisk glød, også i desember. Her legges Cream Blush i nyansen Cupid på med Double
         Ended Buffer Brush fra NUDE Beauty.
      reel: experience-id 19
      products (stack): 420349, 420352

  h2: Alt kan handles rett fra saken
  p: Fant du noe du likte? Du legger produktene i handlekurven og betaler med Vipps uten å forlate saken, og
     bestillingen sendes rett fra Faves.

What Vio adds by itself (nothing to build): the brand's campaign gives a free gift (a Double Ended Buffer Brush) and
free shipping with any purchase. Both appear in the cart as soon as a product is added. Only Vipps is offered.

With 0.52.0 each reel plays on its own in the article and covers the screen with its own expand button. A later SDK
version plays all the reels of an article as one feed when a reader opens one full screen, and takes the reel's
full-screen setting and its first-time hints from Vio. That will need only the version bump.

Staging is up 06:30-23:00 UTC on weekdays; outside those hours the products and the reels do not load.

PART 3 - Check and report

Check with ?vio_internal=1, each test in a new private window, on an iPhone (Safari) and an Android phone (Chrome):
- every reel plays muted in the article, with its own products on the cards over the video;
- the expand button makes a reel cover the screen; the close button brings the article back at the same place;
- a product card (in the reel and in the product block under it) opens the product page;
- after adding a product, the cart shows it plus the free brush ("Gratis") and free shipping;
- the Vipps button opens Vipps test. Do not complete any purchase: we place the test order ourselves.
- no [vio-reel] or [Vio] warnings and no errors in the console.

Report: the SDK version installed (npm ls @vio-live/web-sdk shows one copy, 0.52.0), the article URL, a screenshot of
the first two sections on a phone, a screenshot of the cart after adding one product, and any warning you saw.
```

> [claude, 2026-12-11] **Hecho en la copia de pruebas (publicada 11/12 ~13:05 UTC).** Lo montó el agente de Replit con
> el texto de arriba; Claude lo condujo y lo publicó.
> - Artículo: `https://mote-livsstil-hub-vio.replit.app/skjonnhet/trender/desemberfavorittene-fra-faves-qa?vio_internal=1`
>   (Staging, campaña 38). Lo crea un importador de arranque que solo actúa en la copia de pruebas y donde está la
>   conexión de Staging (como el de Boots). La conexión de desarrollo vuelve a quedar en Prod.
> - Bloque nuevo «Vio reel (SDK)»: guarda solo el experience id y pinta `<vio-reel experience-id>`; carga
>   `@vio-live/web-sdk/reel` solo ahí. El reel propio de la web (`vioRemoteReel`, `/demo/vio-reel`) no se tocó.
> - Comprobado por Claude en el publicado: el reel 10 se reproduce con sus productos, la ficha abre, el carrito trae la
>   brocha gratis y el envío gratis (−238), y con el reel en pantalla completa el carrito sale por encima.
> - **Cambio de CSS de toda la web**: se quitó `z-index: 0` de `.seo-crossfade__app`. Con él, la ficha y el carrito de
>   la página (nivel 1100) quedaban atrapados por debajo del reel ampliado (nivel 90). Villoid y Boots salen idénticos
>   en las capturas del agente. **Al llevar el artículo a la web real hay que llevar también este cambio.**
> - Pendiente para el SDK: la ficha dice «Frakt fra 59 Kr» aunque la campaña da envío gratis (el carrito sí lo muestra).
