---
status: proposed
date: 2026-12-15
deciders: [angelo, claude]
---

# ADR-0058: Vio Red, la red de afiliados de Vio (fase 1)

Plan: [sprint Vio Red fase 1](../sprints/2026-12-vio-red-fase-1.md). Este ADR sale de tres trabajos del 15/12: el mapa técnico (W0), la prueba de atribución (W2) y una revisión adversaria del primer borrador desde tres ángulos (seguridad, dinero e integración, 53 hallazgos). Es el contrato que siguen los agentes que construyen la fase 1.

**Valores provisionales.** Los que dependen de una decisión de Angelo están marcados con «(decisión N)». En el código van como configuración o como campo del programa, nunca fijos. Angelo (15/12): «tu avanza y después lo vemos».

## Contexto

Un publisher pone enlaces a marcas de Vio en sus artículos. El lector compra en la tienda de la marca y Vio atribuye la venta, la aprueba o la rechaza, calcula la comisión y la liquida cada mes. La compra dentro del artículo ya existe y no cambia.

Hechos de W0 y W2 que condicionan el diseño:

- **Woo.** El plugin 1.0.2 ya entrega `order.created` y `order.updated` de todos los pedidos. Extensions descarta los que no son de Vio (`woo.service.ts`, `processOrderUpdated`).
  - La meta con guion bajo **sí** viaja en `meta_data`.
  - Los webhooks **no van firmados** y `/woo/webhooks` de base-api no tiene autenticación ni reintento.
  - base-api registra en el log el body del callback de conexión, con las claves REST de la tienda (`wooController.ts:60-65`).
- **Shopify.** Las apps de cliente tienen `read_orders`, pero no suscriben `orders/create`. Llega por Pub/Sub a `handleExportWebhook`, que renueva el token antes de despachar.
  - `customerJourneySummary` no viene en el webhook y puede tardar hasta 48 h (`ready`). Cubre como mucho 30 días, o desde el último pedido del comprador.
  - Sin consentimiento de cookies (EEE) el resumen puede llegar vacío.
  - `read_orders` solo lee 60 días.
  - `shopify_connection` solo guarda el dominio myshopify.
- **Infraestructura.**
  - Las tablas van en el kernel `package-database`: la última migración es `1794300000000`. `architecture/vio-commerce.md` está desfasado en esto.
  - El gateway público envía todo `api.vio.live` y `campaigns.vio.live` a campaigns, también `/api/*` y `/internal/*`.
  - El Redis de QA no tiene persistencia y QA se apaga de noche.
  - El colector va fuera del clúster, en una VM pequeña con nginx delante.

## Decisiones

### D1. Nombres

| Concepto | En el código | En la interfaz |
|---|---|---|
| La red | `network` | Vio Red |
| Acuerdo marca–publisher | `network_program` | Programa |
| Título del publisher | `network_title` | Título |
| Enlace | `network_link` | Enlace |
| Venta | `network_sale` | Venta |
| Cierre mensual | `network_settlement` | Liquidación |

No se usan «channel» o «canal» (en Commerce es el grupo de productos, ADR-0026) ni «surface».

### D2. Modelo de datos

**Dónde va.** Migración `1794400000000-vio-red` en `package-database`, idempotente (`CREATE TABLE IF NOT EXISTS`), con entidades y repositorios como en el commit `2f9ae1b`. Todo lo de la red tiene que ir en esta migración: cambiarla después es otra release del kernel.

**Importes.** Se guardan en unidades menores enteras (`bigint`, céntimos) y siempre junto a su `currency`. Nunca se suman monedas distintas.

**Datos personales.** Ninguna tabla guarda nombre, email, teléfono, dirección, IP ni user agent.

**`network_program`**

| Columna | Notas |
|---|---|
| `id`, `brand_user_id`, `publisher_user_id` | |
| `status` | `active` \| `paused` \| `ended` |
| `commission_type` | `percent` \| `fixed` |
| `commission_value` | decimal(10,4). Si es porcentaje, en puntos: 10 = 10 %. |
| `commission_currency` | NULL. Obligatoria con `fixed`. |
| `vio_share_pct` | decimal(5,2) NOT NULL, sin valor por defecto (decisión 5) |
| `attribution_window_days` | Por defecto 30 (decisión 2) |
| `approval_days` | Por defecto 30, máximo 55 por la ventana de 60 días de Shopify (decisión 3) |
| `destination_hosts` | JSON: dominio primario, dominios por mercado, el myshopify o la URL de Woo. Lo rellena el equipo interno. |
| `starts_at`, `ends_at`, marcas de tiempo | |

Clave única: `(brand_user_id, publisher_user_id)`.

**`network_title`**: `id`, `publisher_user_id`, `name`, `slug`, `domains` (JSON), `surface_id` NULL y marcas de tiempo.

**`network_link`**: `id`, `code` (único, 10 caracteres base62), `program_id`, `title_id`, `article_url`, `destination_url`, `product_ref` NULL, `label`, `status` (`active` \| `paused`), `created_by` y marcas de tiempo.

**`network_sale`**

| Columna | Notas |
|---|---|
| `id`, `program_id`, `link_id`, `title_id` | |
| `click_id`, `clicked_at`, `click_source` | `click_source` vale `meta` \| `note_attribute` \| `landing_site` \| `journey` \| `native_attribution` |
| `platform`, `shop`, `shop_order_id`, `ordered_at` | `platform` vale `shopify` \| `woo`. `shop` va normalizado (D6). |
| `currency` | |
| `commission_type`, `commission_value`, `commission_currency`, `vio_share_pct` | Se copian del programa al crear y no cambian |
| `base_minor` | Base de la comisión |
| `refunds` | JSON `[{id, netMinor}]` |
| `refunded_base_minor` | Σ de `refunds`, como mucho `base_minor` |
| `commission_minor`, `publisher_minor`, `vio_minor` | |
| `paid`, `paid_at` | |
| `test` | |
| `status` | `pending` \| `approved` \| `rejected` |
| `reject_reason` | Ver D10 |
| `needs_review`, `review_reason` | |
| `approve_after`, `decided_at` | |
| `settlement_id` | NULL |
| `lines` | JSON `[{productId, variantId, qty, unitNetMinor}]` |
| marcas de tiempo | |

Clave única: `(platform, shop, shop_order_id)`.

**`network_sale_adjustment`**: `id`, `sale_id`, `refund_id` NULL, `currency`, `base_delta`, `commission_delta`, `publisher_delta`, `vio_delta`, `reason`, `settlement_id` NULL y `created_at`. Recoge los cambios en ventas ya liquidadas (D11).

**`network_settlement`**: `id`, `month` (`YYYY-MM`, meses de Oslo), `status` (`open` \| `closed`), `closed_at`, `closed_by` y marcas de tiempo.

**`network_journey_check`**: `id`, `shop`, `order_gid`, `ordered_at`, `next_at`, `attempts`, `claimed_until` y `created_at`. Guarda las comprobaciones pendientes del recorrido de Shopify (D7).

**`network_event_outbox`**: `id`, `payload` (JSON del evento de D6, sin datos del comprador), `next_at`, `attempts`, `claimed_until` y `created_at`. Guarda los eventos de Woo que no se pudieron entregar.

### D3. Enlaces y destino

- **Formato.** `https://<LINK_HOST>/r/<code>`, con `LINK_HOST` por configuración (decisión 4).
- **Un código por combinación** de programa, título, artículo y destino. El artículo va en el enlace; no nos fiamos del Referer.
- **`article_url`.** Tiene que ser https y su host tiene que estar en `network_title.domains`.
- **`destination_url`.** Tiene que ser https y su host tiene que estar en `program.destination_hosts`. La comparación es de host exacto, tras pasarlo a minúsculas y quitar `www.`, nunca por sufijo. Se valida al crear el enlace y otra vez al redirigir.

### D4. Identificador del clic (`vio_click`)

Lo firma el colector y lo verifica campaigns sin consultar ClickHouse.

**Formato:** `<kid><flags>_<linkId base36>_<ts base36>_<nonce>_<sig>`

| Parte | Qué es |
|---|---|
| `kid` | Un carácter `[0-9a-z]`: qué secreto firmó |
| `flags` | `0` normal, `i` interno o prueba, `b` bot |
| `ts` | Segundos UTC |
| `nonce` | 6 caracteres base62 |
| `sig` | Los 8 primeros bytes de HMAC-SHA256(secreto[kid], `<kid><flags>_<linkId>_<ts>_<nonce>`) como entero big-endian sin signo, en base62 con el alfabeto `0-9A-Za-z`, rellenado con `0` a la izquierda hasta 11 caracteres |

- **Regex en todos los puntos:** `^[A-Za-z0-9_]{8,64}$`.
- **Secretos:** `VIO_RED_CLICK_SECRETS` = `kid:secreto,kid:secreto`. El primero firma y todos verifican, lo que permite rotar sin romper los clics en vuelo. Son distintos por entorno.
- **Vector de prueba**, que los tests de los dos repos tienen que pasar: secreto `vio-red-test-secret-0001`, kid `a`, flags `0`, linkId 42, ts 1765800000 y nonce `Ab3dE9` dan `a0_16_t7b800_Ab3dE9_8mW9xdlb4Nk`.

### D5. Redirección y clics (colector, pieza A)

**Instantánea de enlaces.** Campaigns la sirve en `GET /api/vio-red/links-snapshot` con `x-internal-token` = `VIO_RED_SNAPSHOT_TOKEN`. Ese token es de solo lectura: solo vale para esta ruta.
- Respuesta: `{generatedAt, links:[{code, linkId, programId, titleId, titleSlug, articleUrl, destinationUrl, linkStatus, programActive, destinationHosts}]}`, con `Cache-Control: private, no-store`.
- Incluye los enlaces pausados y los de programas no activos.
- El colector la refresca cada 5 minutos, la guarda en disco y, si falla, sigue con la anterior.

**`GET /r/:code`:**

| Caso | Respuesta |
|---|---|
| Código mal formado | 404 |
| Código con forma válida que no está en la instantánea | Refresco bajo demanda (una sola petición en vuelo, como mucho una cada 30 s, caché negativa de 60 s) y se busca otra vez. Si sigue sin estar, 404. |
| Enlace pausado o programa no activo | 302 al destino sin `vio_click` |
| `HEAD` | 302 sin `vio_click` y sin registrar el clic |
| Por encima del límite de tasa | 302 al destino sin `vio_click` y sin registrar. Nunca 429. |
| Clic normal | 302 al destino, conservando su query y fijando `vio_click`, `utm_source=vio`, `utm_medium=affiliate`, `utm_campaign=<titleSlug>` y `utm_content=<vio_click>`. Antes se revalida el host de destino. |

- **Internos y bots.** `?vio_internal=1` en el enlace pone `flags=i`. Los bots y previsualizadores reciben `flags=b`.
- **Límite de tasa.** Es un cubo propio de `/r/`, con la IP como única clave, nunca `X-Api-Key`. `trustProxy` se limita a 127.0.0.1 y nginx pone `X-Forwarded-For $remote_addr`.
- **Tabla ClickHouse `link_clicks`.** Va aparte; nunca en `events`. Campos: `click_id`, `link_id`, `program_id`, `title_id`, `article_url`, `ts`, `device_type`, `os`, `browser`, `is_bot` e `internal`. Sin IP ni user agent.
- **Logs.** En `/r/`, Fastify usa un serializer de `req` sin `remoteAddress` ni query, también en el camino de error. En nginx, `location /r/ { access_log off; }` en los vhosts de staging, de prod y del `LINK_HOST` (D13).

### D6. Eventos de pedido: extensions → campaigns

**Rutas.** `POST /internal/vio-red/order-events` y `GET /internal/vio-red/shops`, con `x-internal-token` = `VIO_RED_INTERNAL_TOKEN`.
- Es un token distinto del de la instantánea: un token vacío o ausente cierra la ruta, y la comparación es en tiempo constante.
- ClusterOnlyGuard se añade además cuando se haya comprobado en QA, con un curl desde el pod de extensions, que deja pasar las llamadas con sidecar (tarea de W4).

**`/shops`.** Devuelve `[{platform, shop, brandUserId}]`.
- Campaigns lo calcula de las conexiones de Shopify y de Woo de cada marca con un programa en cualquier estado que tenga ventas sin liquidar.
- `shop` va normalizado: host en minúsculas, sin esquema, sin `www.` y sin barra final.
- Extensions lo guarda 5 minutos en Redis y, si falla el refresco, sigue con la lista anterior.

**Evento.** Lleva siempre `platform`, `shop`, `shopOrderId`, `brandUserId` y `type`, y nunca datos del comprador. Los demás campos dependen del tipo:

| `type` | Campos | Cuándo |
|---|---|---|
| `snapshot` | `orderedAt` (UTC con offset), `currency`, `test`, `paid`, `paidAt`, `cancelled`, `clickId`, `clickSource`, `otherNetworkAfterClick`, `netItemsMinor`, `lines`, `refunds` | Foto completa del pedido: crea la venta o la reconcilia |
| `paid` | `paidAt` | |
| `cancelled` | — | |
| `refunded` | `currency`, `refunds:[{id, netMinor}]` | |

**Base de la comisión** (`netItemsMinor`): suma de las líneas después de descuentos, sin IVA, sin envío y sin tarjetas regalo, en la moneda de la tienda. Funciones puras con tests:
- **Woo:** `Σ line_items.total`, sin productos de tarjeta regalo.
- **Shopify:** `Σ (price × qty − Σ discount_allocations)`, sin `gift_card`. Si `taxes_included`, se resta el impuesto de cada línea.

**Importe de un reembolso** (`netMinor`), con la misma regla que la base:
- **Shopify:** `Σ refund_line_items` (`subtotal_set.shop_money` menos `total_tax_set.shop_money` si el IVA va incluido). Nunca las transactions. Un reembolso sin líneas se prorratea por base ÷ total bruto.
- **Woo:** `GET orders/{id}/refunds` y `Σ |line_items.total|`. Un reembolso solo de importe se prorratea igual.

**Validación.** Solo cuando la venta se crea, con un `snapshot` de un pedido que todavía no es venta:
- firma del clic;
- `flags` distinto de `b`;
- enlace existente;
- programa activo;
- la marca del enlace es `brandUserId`;
- `(platform, shop)` pertenece a esa marca;
- `clicked_at ≤ orderedAt ≤ clicked_at + ventana`.

Si una falla, la venta se crea `rejected` con su motivo, para poder responder a reclamaciones. Un evento sin venta previa y sin clic se ignora.

**Fusión.** Upsert por `(platform, shop, shopOrderId)`, monótono:
- `paid` solo pasa de false a true.
- Los reembolsos se unen por `id`: nunca se suman a ciegas ni se reemplazan.
- El clic, el programa, `ordered_at`, la moneda y las condiciones se fijan al crear.
- La base y las líneas solo cambian con un `snapshot` y nunca con null.
- Los eventos sobre una venta existente no piden clic ni programa activo.

**Otra red después del clic.** Si después del clic de Vio el comprador entró por otra fuente de afiliados o de pago (`otherNetworkAfterClick`), la venta es `rejected` con el motivo `other_network`. La regla definitiva la decide Angelo (decisión 9).

**Varios pedidos por clic.** Un clic puede atribuir hasta 3 pedidos distintos dentro de la ventana. A partir del cuarto, `needs_review`.

**Precedencia.** Un pedido de Vio nunca es venta de la red: en Woo lo marca la meta `vio-app`, en Shopify `note_attributes.vio_order_id` o `source_name`.

**Fallos.**
- **Shopify:** un fallo hablando con campaigns hace nack para que Pub/Sub reintente. Es una rama aparte que no toca los pedidos de Vio.
- **Woo:** el webhook siempre responde éxito y el evento va a `network_event_outbox`, que se reintenta.

**Interruptor:** `VIO_RED_ENABLED`. Con la red apagada o una tienda fuera de la lista, `orders/create` y `orders/paid` hacen ack al principio de `handleExportWebhook`, antes de buscar la conexión o renovar el token.

**Pedidos de prueba.** No se descartan: se mandan con `test=true` y la venta queda `rejected` con el motivo `test_order`. En QA, `VIO_RED_ACCEPT_TEST_ORDERS=true` (en campaigns) los trata como normales, igual que los clics con `flags=i`.

### D7. Shopify (pieza C)

**Suscripción.** Va aparte, en las apps de cliente (`vio/custom/client-app`), a `orders/create` y `orders/paid`, al mismo URI de Pub/Sub y con `include_fields`:
- `id`, `admin_graphql_api_id`, `created_at`, `test`, `source_name`, `app_id`, `landing_site`, `note_attributes`, `currency`, `taxes_included`, `financial_status` y `cancelled_at`;
- de `line_items`: id, product_id, variant_id, quantity, price, gift_card, discount_allocations y tax_lines;
- `total_discounts`.

Sin cliente, direcciones ni `browser_ip`. La app pública queda fuera de la fase 1 (necesita la revisión de datos protegidos).

**Rama `orders/create`:**
1. Ack temprano si la red está apagada o la tienda no está en la lista (D6).
2. Descarta los pedidos de Vio.
3. **Vía rápida:** busca el clic en `note_attributes._vio_click`, o en `vio_click` o `utm_content` del query de `landing_site`. Si lo encuentra, manda un `snapshot` construido con el webhook.
4. **Si no:** crea una fila en `network_journey_check`, con reintentos a +30 min, 3 h, 12 h, 24 h y 48 h. Termina con `ready=true` o a las 72 h. No guarda nada más del pedido.

**Bucle de comprobaciones.** Uno solo, en un provider propio (no en ShopifyService), con reclamo atómico: `UPDATE … WHERE next_at ≤ now AND claimed_until < now`. En QA procesa las vencidas al arrancar.
- Consulta `customerJourneySummary { ready lastVisit firstVisit moments }` con `landingPage` y `utmParameters`, sin `referrerUrl`.
- Si da el clic, relee el pedido por GraphQL en `shopMoney` y manda un `snapshot` completo. La relectura incluye:
  - las `lineItems` con `currentQuantity`, `originalUnitPriceSet`, `discountAllocations`, `taxLines` y `isGiftCard`;
  - `taxesIncluded`, `currencyCode`, `displayFinancialStatus`, `cancelledAt` y `refunds` con sus líneas;
  - `test`, `sourceName` y `customAttributes`.
- `otherNetworkAfterClick` vale true si hay una visita posterior al clic con `utm_medium` `affiliate` o `cpc` y una fuente distinta de `vio`.

**Cliente GraphQL.** No registra cuerpos (como `adminGraphqlQuiet`) y tiene un limitador propio. `landing_site`, `note_attributes` y `landingPage` solo se usan en memoria. Los logs llevan gid, tienda y resultado.

**Otros webhooks.** `orders/paid` → `paid`. `refunds/create` → `refunded`, con el importe del cuerpo (D6) y sin releer. `orders/cancelled` → `cancelled`.

**Plan B,** solo si falla la prueba real de W2: una app embed que escribe `_vio_click` en los atributos del carrito.

### D8. Woo (pieza D)

**Plugin 1.1.0, clase `Click_Tracker`:**
- Captura `vio_click` en `template_redirect` y pone la cookie `viosync_click` = `<id>.<ts>`: 30 días, HttpOnly, SameSite=Lax y Secure.
- El respaldo en JS, para las páginas en caché, escribe otra cookie, `viosync_click_js`. En el checkout gana la de `ts` más reciente.
- Escribe `_vio_click` y `_vio_click_at` en el pedido desde el checkout clásico, el de bloques y `woocommerce_new_order`. Este último solo en peticiones del navegador y nunca si el pedido trae `vio-app`.
- El ajuste «Vio Red» va apagado por defecto. Si la tienda tiene WP Consent API, la cookie espera al consentimiento «marketing». Sin Consent API decide Angelo (decisión 6).

**Extensions:**
- Trata `order.created` y `order.updated` de tiendas de la lista que no traen `vio-app` y tienen clic. El clic sale de `_vio_click`, o como respaldo de `_wc_order_attribution_utm_source=vio` con `vio_click` dentro de `_wc_order_attribution_session_entry`.
- Antes de mandar el `snapshot`, relee el pedido por la REST de la tienda, con la conexión `(shop, brandUserId)`. La relectura se deduplica en Redis por `(shop, orderId)` unos minutos y tiene un tope por tienda y minuto.
- `otherNetworkAfterClick` vale true si `_wc_order_attribution_source_type=utm` y `utm_source` no es `vio`.
- Estados:
  - `processing` o `completed` → `paid`;
  - `pending`, `on-hold` o `failed` → `paid=false`, que no es una cancelación;
  - `cancelled` → `cancelled`;
  - `refunded` o `refunds[]` → `refunded`.

**Riesgo aceptado.** Releer el pedido demuestra que existe con esa meta, no que la meta saliera del checkout: quien tenga las claves REST puede fabricar ventas. Mitigaciones:
- antes de encender Woo, quitar las claves del log de `wooAuthCallbackGlobal` en base-api y rotar las claves de las tiendas piloto si esos logs se conservan;
- la comprobación de clics de D10.

A medio plazo, webhooks con `secret` y verificación de `X-WC-Webhook-Signature`.

### D9. Comisión

Se calcula con las condiciones copiadas en la venta, nunca con las del programa actual, en unidades menores y con redondeo half-up:

- `net = base_minor − refunded_base_minor`.
- `commission = half_up(net × commission_value / 100)`. Si la comisión es `fixed`, es `commission_value` por pedido, solo si la moneda coincide; si no coincide, `needs_review`.
- `vio = half_up(commission × vio_share_pct / 100)`.
- `publisher = commission − vio`.

Un reembolso total pasa la venta a `rejected` con el motivo `refunded`.

### D10. Estados y aprobación (pieza F)

**Al nacer.** La venta nace `pending`, con `approve_after = ordered_at + approval_days`, o `paid_at + approval_days` si se pagó más tarde.

**Aprobación.** Un CronJob diario llama a `POST /internal/vio-red/approve` (ClusterOnlyGuard, como `report-daily`). Para cada venta `pending` vencida:

1. Pide a extensions la foto actual del pedido (`POST /vio-red/order-snapshot`, con el token interno) y la aplica. Si la lectura falla, no aprueba ese día.
2. Comprueba en el colector, por una ruta interna, que el `click_id` existe con `is_bot=0` e `internal=0`. Si no cuadra, `needs_review`. Si ClickHouse está caído, se retrasa.
3. Aprueba si `paid`, sin `test`, sin `needs_review` y sin reembolso total.

Es un UPDATE condicional por lotes e idempotente.

**Motivos de rechazo** (`reject_reason`):

| Final | Se puede reabrir |
|---|---|
| `refunded`, `test_order`, `manual`, `invalid_click`, `outside_window`, `brand_mismatch`, `other_network` | `cancelled`, `unpaid` |

Una venta rechazada por `cancelled` o `unpaid` vuelve a `pending` si después llega un pago y no está liquidada.

**Revisión manual.** El rechazo manual y la resolución de `needs_review` los hace solo el equipo interno.

### D11. Liquidación

- **Cierre.** Mensual, en meses de Oslo. Lo hace a mano el equipo interno y nunca antes de que termine el mes. Toma todas las ventas `approved` sin liquidación con `decided_at` anterior al fin del mes, más los ajustes sin liquidación.
- **Después del cierre.** Una venta liquidada no cambia sus importes: cualquier diferencia posterior crea un `network_sale_adjustment` que entra en el cierre siguiente. El total de una liquidación es la suma de sus ventas más sus ajustes.
- **Exportación.** CSV por marca (para facturar) y por publisher (para pagar), por moneda y sin datos del comprador. Las celdas que empiezan por `=`, `+`, `-`, `@`, tabulador o CR llevan un `'` delante.

### D12. Panel e informes (piezas G y H)

**Rutas** en campaigns, con FirebaseAuthGuard:

| Ruta | Permiso | Notas |
|---|---|---|
| `GET /api/vio-red/{summary,sales,links,titles,programs,settlements}` | `network:read` | Proyección por rol |
| `POST /api/vio-red/links`, `PATCH /links/:id` (pausar) | `network:links` | El programa y el título tienen que ser del publisher. 422 con `code`, por ejemplo `DESTINATION_NOT_ALLOWED`. |
| `POST/PATCH /api/vio-red/{programs,titles}` | `network:manage` | Solo internal |
| `POST /api/vio-red/sales/:id/reject`, `POST /sales/:id/review` | `network:manage` | |
| `POST /api/vio-red/settlements/:month/close` | `network:manage` | |
| `GET /api/vio-red/settlements/:id/export?by=brand\|publisher&currency=` | `network:manage` | CSV |

**Proyecciones por rol:**
- la marca nunca ve `publisher_minor`, `vio_minor` ni `vio_share_pct` (ADR-0035 §2.3);
- el publisher nunca ve `vio_minor` ni `vio_share_pct`.

**Permisos.** `network:links` y `network:read` para publisher e internal; `network:read` también para la marca; `network:manage` solo para internal. Van en `account-type.ts` de campaigns y en su copia de users.

**Clics.** Los cruza campaigns en el servidor con una ruta interna del colector registrada aparte (`registerNetworkStats`), que filtra `internal=0 AND is_bot=0` y usa días de Oslo:

`GET /v1/stats/network/clicks?program_id&title_id&link_id&from&to&tz=Europe/Oslo&by=day|title|article|link`

**Panel.** Sección «Vio Red» en webapp-vio-commerce, en el grupo Publishing, con enlaces, ventas, liquidaciones y exportación. Si una ruta da 404 sin `code`, se oculta.

**Informe diario.** El PDF por campaña no cambia en la fase 1. Un correo interno aparte es opcional.

### D13. Despliegue

**Paso 0. Variables por servicio y entorno**, y dónde va cada una:

| Servicio | Variables | Dónde |
|---|---|---|
| Campaigns | `VIO_RED_CLICK_SECRETS`, `VIO_RED_SNAPSHOT_TOKEN`, `VIO_RED_INTERNAL_TOKEN`, `VIO_RED_ACCEPT_TEST_ORDERS` (solo QA), `EXTENSIONS_URL` | QA: el `.env` del blob, más un commit para que se hornee en la imagen. Prod: el Secret `env-sc-campaigns`. |
| Extensions | `CAMPAIGNS_URL=http://campaigns`, `VIO_RED_INTERNAL_TOKEN`, `VIO_RED_ENABLED` | El `.env` del blob de cada entorno |
| Colector | `LINK_HOST`, `VIO_RED_CLICK_SECRETS`, `LINKS_SNAPSHOT_URL`, `VIO_RED_SNAPSHOT_TOKEN`, `LINKS_CACHE_FILE` | El `.env` de la VM. Todas opcionales: sin ellas `/r/` da 404 y el resto sigue igual. |

**Orden:**
1. Kernel: migración y publicación.
2. Campaigns, con MissingTableGuard.
3. Colector, más `access_log off` en `/r/` en nginx.
4. Extensions, con `VIO_RED_ENABLED`.
5. El toml de la gemela de QA (`vio-client-dev`) y después los de las apps de cliente. El handler va siempre antes que el toml.
6. Plugin, con el ajuste apagado.

**QA de punta a punta:**
- **Shopify:** `alan-test-supplier` con un pago manual (`test=false`), la contraseña metida en otra sesión 35 minutos antes del clic, un programa con `approval_days=0` y el approve lanzado a mano.
- **Woo:** `woo-angelo` con contra reembolso.

**Prod:** solo con el OK de Angelo, paso a paso. Antes de Woo, el log de base-api tiene que estar arreglado (D8).

## Pendiente de Angelo

1. Nivel de piloto automático: push, PRs, merge a develop y QA.
2. Ventana de atribución (30 días provisional).
3. Días hasta aprobar (30 provisional, como mucho 55).
4. `LINK_HOST`: `go.vio.live` (DNS y vhost nuevos) o `events.vio.live/r/`.
5. `vio_share_pct`, es decir, qué parte se queda Vio.
6. Consentimiento de la cookie del plugin sin Consent API.
7. `orders/create`: solo Villoid y Careless, o las 6 apps de cliente.
8. Quién corre las migraciones del kernel en QA y en prod.
9. La regla de otra red después del clic: provisionalmente, la venta se rechaza con `other_network`.

## Consecuencias

- **Lo bueno:**
  - No hay nada nuevo que instalar en las tiendas Shopify.
  - La atribución no depende de ClickHouse.
  - Las ventas de la red no tocan `order` ni las cifras de la compra dentro del artículo.
  - Las liquidaciones cerradas no cambian.
- **Riesgos aceptados en la fase 1:**
  - Se pierden las compras de días después sin consentimiento.
  - En Shopify la ventana es de 30 días como máximo y se reinicia con cada pedido.
  - El colector es un único proceso en el camino del lector.
  - En Woo, quien tenga las claves REST de la tienda puede fabricar meta.
- **Documentación desfasada que hay que corregir:**
  - `architecture/vio-commerce.md` (el esquema está en el kernel).
  - Cabecera de `vio-client-dev.toml` y `docs/CUSTOM-APP.md:122`.
  - `infra/README.md` y `DESPLIEGUE.md` del colector.
  - Brief de extensions (todavía dice EventBridge).
