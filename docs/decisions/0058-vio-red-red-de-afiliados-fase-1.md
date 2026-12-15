---
status: proposed
date: 2026-12-15
deciders: [angelo, claude]
---

# ADR-0058: Vio Red, la red de afiliados de Vio (fase 1)

Plan: [sprint Vio Red fase 1](../sprints/2026-12-vio-red-fase-1.md). Este ADR sale del mapa técnico (W0) y de la prueba de atribución (W2) del 15/12. Es el contrato que siguen los agentes que construyen la fase 1.

**Valores provisionales.** Los que dependen de una decisión de Angelo están marcados con «(decisión)». En el código van como configuración o como campo del programa, nunca fijos. Angelo (15/12): «tu avanza y después lo vemos».

## Contexto

Un publisher pone enlaces a marcas de Vio en sus artículos. El lector compra en la tienda de la marca y Vio atribuye la venta, la aprueba o la rechaza, calcula la comisión y la liquida cada mes. La compra dentro del artículo ya existe y no cambia.

Qué encontramos en W0 y W2:

- **Woo.** El plugin 1.0.2 ya hace que lleguen a Commerce `order.created` y `order.updated` de todos los pedidos de la tienda. Extensions descarta los que no son de Vio (`woo.service.ts` `processOrderUpdated`, salidas `ignored` y `success` sin acción).
  - La meta con guion bajo **sí** viaja en `meta_data` del webhook.
  - Los webhooks de Woo **no van firmados** y `/woo/webhooks` de base-api no tiene autenticación.
- **Shopify.** Las apps de cliente tienen `read_orders`, pero no suscriben `orders/create`. Los webhooks llegan por Pub/Sub a `handleExportWebhook`, que renueva el token antes de despachar.
  - `customerJourneySummary` no viene en el webhook. Hay que consultarlo después, con `ready` que puede tardar hasta 48 h. Cubre como mucho 30 días, o desde el último pedido de ese comprador.
  - Sin consentimiento de cookies en el EEE el resumen puede llegar vacío o limitado.
- **Esquema.** Las tablas nuevas van en el kernel `package-database` (`@vio-/database`), no en base-api. La última migración es `1794300000000`.
- **Colector.** Corre fuera del clúster, así que no puede usar `/internal` de campaigns (ClusterOnlyGuard). Es un único proceso en una VM pequeña, y ClickHouse ya se cayó del 23 al 25/11.

## Decisiones

### D1. Nombres

| Concepto | En el código | En la interfaz |
|---|---|---|
| La red | `network` | Vio Red |
| Acuerdo marca–publisher | `network_program` | Programa |
| Título del publisher (Dagbladet, KK…) | `network_title` | Título |
| Enlace | `network_link` | Enlace |
| Venta atribuida | `network_sale` | Venta |
| Cierre mensual | `network_settlement` | Liquidación |

Nunca «channel» ni «canal», que en Commerce es el grupo de productos (ADR-0026), ni «surface».

### D2. Modelo de datos

Migración `1794400000000-vio-red` en `package-database`, idempotente (`CREATE TABLE IF NOT EXISTS`), con entidades y repositorios como en el commit `2f9ae1b`. Los importes van en `decimal(12,2)` y siempre con su `currency`; nunca se suman monedas distintas.

**`network_program`**

| Columna | Tipo | Notas |
|---|---|---|
| `id` | pk | |
| `brand_user_id` | int | |
| `publisher_user_id` | int | |
| `status` | `active` \| `paused` \| `ended` | |
| `commission_type` | `percent` \| `fixed` | |
| `commission_value` | decimal(10,4) | |
| `vio_share_pct` | decimal(5,2) NOT NULL | Sin valor por defecto (decisión) |
| `attribution_window_days` | int | Por defecto 30 (decisión) |
| `approval_days` | int | Por defecto 30 (decisión) |
| `starts_at`, `ends_at` | datetime | `ends_at` NULL |
| `created_at`, `updated_at` | | |

Clave única: `(brand_user_id, publisher_user_id)`.

**`network_title`**: `id`, `publisher_user_id`, `name`, `slug`, `domains` (JSON), `surface_id` (NULL) y marcas de tiempo.

**`network_link`**: `id`, `code` (único, 10 caracteres base62), `program_id`, `title_id`, `article_url` (varchar 2048), `destination_url` (varchar 2048), `product_ref` (NULL), `label`, `status` (`active` \| `paused`), `created_by` y marcas de tiempo.

**`network_sale`**

| Columna | Tipo | Notas |
|---|---|---|
| `id`, `program_id`, `link_id`, `title_id` | | |
| `click_id` | varchar(64) | |
| `clicked_at` | datetime | |
| `click_source` | `meta` \| `note_attribute` \| `landing_site` \| `journey` \| `native_attribution` | |
| `platform` | `shopify` \| `woo` | |
| `shop` | | Host normalizado: minúsculas, sin esquema, sin `www.`, sin barra final |
| `shop_order_id` | varchar(64) | |
| `ordered_at` | datetime | |
| `currency` | | |
| `base_amount`, `refunded_base_amount`, `commission_amount`, `publisher_amount`, `vio_amount` | decimal(12,2) | |
| `paid` | bool | |
| `test` | bool | |
| `status` | `pending` \| `approved` \| `rejected` | |
| `reject_reason` | NULL | Ver D10 |
| `approve_after`, `decided_at` | datetime | |
| `settlement_id` | NULL | |
| `lines` | JSON | `[{productId, variantId, qty, unitNet}]`, sin datos del comprador |
| `created_at`, `updated_at` | | |

Clave única: `(platform, shop, shop_order_id)`, que es la que da la idempotencia.

**`network_settlement`**: `id`, `month` (`YYYY-MM`, meses de Oslo), `status` (`open` \| `closed`), `closed_at`, `closed_by` y marcas de tiempo. Los totales se calculan; no se guardan.

**Datos personales:** ninguna tabla guarda nombre, email, teléfono, dirección, IP ni user agent del comprador o del lector.

### D3. Enlaces y destino

- **Formato.** `https://<LINK_HOST>/r/<code>`. `LINK_HOST` va por configuración (decisión 4). En QA es el host del colector de staging.
- **Un código por combinación** de programa, título, artículo y destino. El artículo va en el enlace: no nos fiamos del Referer.
- **Sin redirección abierta.** `destination_url` tiene que ser `https` y su host tiene que ser un dominio de la tienda de la marca: el `myshopify` o el dominio primario de su conexión de Shopify, o la URL de su tienda Woo. Se valida al crear el enlace (B) y otra vez al redirigir (A).

### D4. Identificador del clic (`vio_click`)

Lo firma el colector y lo verifica campaigns sin consultar ClickHouse, así que la atribución no depende de él.

- **Formato:** `<linkId base36>_<ts base36>_<flags>_<nonce 6 base62>_<sig 12 base62>`.
  - `ts` es el segundo del clic, en UTC.
  - `flags` es `0` o `i` (interno o prueba).
  - `sig` es HMAC-SHA256 truncado sobre `linkId_ts_flags_nonce`.
- **Secreto:** `VIO_RED_CLICK_SECRET`, compartido entre el colector y campaigns.
- **Regex de validación en todos los puntos:** `^[A-Za-z0-9_]{8,64}$`.

### D5. Redirección y clics (colector, pieza A)

- **Ruta.** `GET /r/:code`.
  - Resuelve el código con una instantánea de los enlaces activos: se pide a campaigns cada 5 minutos, se guarda en disco y, si la petición falla, se sigue usando la anterior.
  - Campaigns la expone en `GET /api/vio-red/links-snapshot` con la cabecera `x-internal-token`, comparada en tiempo constante. No usa ClusterOnlyGuard, porque el colector está fuera del clúster.
- **Qué hace según el caso:**

  | Caso | Respuesta |
  |---|---|
  | Código desconocido o mal formado | 404 sin consultar nada |
  | Enlace pausado o programa no activo | 302 al destino sin `vio_click` |
  | `HEAD` | 302 sin registrar clic |

- **Clic normal.** Responde 302 al destino conservando su query y fijando estos parámetros: `vio_click`, `utm_source=vio`, `utm_medium=affiliate`, `utm_campaign=<slug del título>` y `utm_content=<vio_click>`.
- **Internos y bots.**
  - Si el enlace trae `?vio_internal=1`, el clic sale con `flags=i` y la venta queda como prueba.
  - Los bots y los previsualizadores se marcan `is_bot`, con un id normal.
- **Tabla ClickHouse `link_clicks`.** Es aparte; nunca va en `events`. Campos: `click_id`, `link_id`, `program_id`, `title_id`, `article_url`, `ts`, `device_type`, `os`, `browser`, `is_bot` e `internal`. Sin IP ni user agent crudo.
- **Logs y abuso.** El log de peticiones de Fastify va desactivado en `/r/`, para que no quede la IP ni la URL. Hay límite de tasa.

### D6. Entrada de pedidos (extensions, piezas C, D y E) → campaigns

- **Envío.** Extensions manda eventos a `POST /api/vio-red/order-events`, con `x-internal-token` = `VIO_RED_INTERNAL_TOKEN`. No usa ClusterOnlyGuard: con sidecar de Istio no está probado.
- **Cuerpo**, sin datos del comprador:

  ```json
  {
    "platform": "shopify|woo",
    "shop": "<host normalizado>",
    "shopOrderId": "string",
    "brandUserId": 123,
    "event": "created|paid|updated|cancelled|refunded",
    "orderedAt": "ISO",
    "currency": "NOK",
    "test": false,
    "paid": true,
    "status": "<estado de la plataforma>",
    "clickId": "string|null",
    "clickSource": "meta|note_attribute|landing_site|journey|native_attribution|null",
    "netItemsAmount": "123.45",
    "lines": [{ "productId": "…", "variantId": "…", "qty": 1, "unitNet": "99.00" }],
    "refunds": [{ "id": "…", "netAmount": "10.00" }]
  }
  ```

- **`netItemsAmount`** es la base de la comisión: la suma de las líneas después de descuentos, sin IVA y sin envío. Cada plataforma la calcula con una función pura con tests:
  - **Woo:** `Σ line_items.total`.
  - **Shopify:** `Σ (price × qty − Σ discount_allocations)`. Si `taxes_included`, se resta el impuesto de cada línea.
- **Lista de tiendas con programa.** Extensions la pide a `GET /api/vio-red/shops` (mismo token) y la guarda 5 minutos en Redis. Los pedidos de las demás tiendas se descartan antes de tocar la base o el token.
- **Interruptor:** `VIO_RED_ENABLED` (por defecto `false`).
- **El código de la red nunca hace fallar el webhook.** Se captura todo y se devuelve éxito: Woo desactiva el webhook tras 5 fallos y cortaría también los pedidos de Vio.
- **Campaigns valida antes de crear o actualizar la venta:**
  - firma del clic;
  - enlace existente;
  - programa activo;
  - la marca del enlace es `brandUserId`;
  - `clicked_at ≤ orderedAt ≤ clicked_at + ventana`.

  Si algo falla, no crea la venta y lo registra solo con ids. Es idempotente por `(platform, shop, shopOrderId)`.
- **Precedencia.** Un pedido de Vio (compra dentro del artículo) nunca es venta de la red. En Woo es la meta `vio-app`; en Shopify, `note_attributes.vio_order_id` o `source_name` de Vio.

### D7. Shopify (pieza C)

- **Suscripción nueva.** En las apps de cliente (`vio/custom/client-app`), una suscripción aparte a `orders/create` y `orders/paid`, al mismo URI de Pub/Sub, con `include_fields`. Campos: `id`, `admin_graphql_api_id`, `created_at`, `test`, `source_name`, `app_id`, `landing_site`, `note_attributes`, `currency`, `taxes_included`, `financial_status`, `cancelled_at`, `line_items` (id, product_id, variant_id, quantity, price, discount_allocations, tax_lines) y `total_discounts`. Sin cliente, direcciones ni `browser_ip`.
  - La app pública queda fuera de la fase 1: necesita la revisión de datos protegidos.
- **Rama `orders/create`** en `handleExportWebhook`, antes de renovar el token:
  1. Descarta los pedidos de prueba, los de Vio y los de tiendas sin programa.
  2. **Vía rápida:** `note_attributes._vio_click`, o `vio_click` o `utm_content` en el query de `landing_site`.
  3. **Si no aparece:** programa una comprobación del recorrido en Redis (+30 min, 3 h, 12 h, 24 h y 48 h; para con `ready=true` o a las 72 h). Consulta `customerJourneySummary { ready lastVisit firstVisit moments }` con `landingPage` y `utmParameters.content`.
  4. Mientras espera, solo guarda el gid del pedido, la tienda y la fecha. Lo borra al terminar.
- **`orders/paid`** → evento `paid`. **`refunds/create`** y **`orders/cancelled`** de tiendas con programa → eventos `refunded` y `cancelled`. El importe sale del cuerpo, sin releer el pedido, por la ventana de 60 días.
- **Plan B**, solo si la prueba real de W2 falla: una app embed que escribe `_vio_click` en los atributos del carrito.

### D8. Woo (pieza D)

- **Plugin 1.1.0, clase `Click_Tracker`:**
  - Captura `vio_click` en `template_redirect` y pone la cookie `viosync_click` = `<id>.<ts>`: 30 días, HttpOnly, SameSite=Lax y Secure.
  - Hay un respaldo en JS para páginas servidas desde caché.
  - Escribe `_vio_click` y `_vio_click_at` en el pedido desde el checkout clásico, el de bloques y `woocommerce_new_order`. Este último solo en peticiones del navegador, nunca si el pedido trae `vio-app`.
- **Interruptor por tienda.** El ajuste «Vio Red» va apagado por defecto. La versión de wordpress.org llega a todas las tiendas a la vez, así que nada se activa solo.
- **Consentimiento.** Si la tienda tiene WP Consent API, la cookie espera al consentimiento «marketing». La política sin Consent API la decide Angelo (decisión 6); mientras tanto, va con el interruptor apagado.
- **Extensions:**
  - `order.created` y `order.updated` de tiendas con programa, sin `vio-app` y con clic (`_vio_click`, o como respaldo `_wc_order_attribution_utm_source=vio` y `vio_click` dentro de `_wc_order_attribution_session_entry`).
  - **Antes de mandar el evento, relee el pedido por la REST de la tienda**, porque el webhook no va firmado.
  - `processing` o `completed` → `paid`; `cancelled`, `failed` o `refunded` y `refunds[]` → `cancelled` o `refunded`.

### D9. Comisión

- **Cálculo base:**
  - `commission = percent × (base_amount − refunded_base_amount)`, o el importe fijo por pedido.
  - `vio_amount = commission × vio_share_pct / 100`.
  - `publisher_amount = commission − vio_amount`.
- **Redondeo:** a 2 decimales, half-up, al final.
- **Reembolso parcial:** recalcula los importes.
- **Reembolso total o cancelación:** la venta pasa a `rejected`.

### D10. Estados y aprobación (pieza F)

- **Venta nueva:** nace `pending`, con `approve_after = ordered_at + approval_days`.
- **Aprobación:** un CronJob diario llama a `POST /internal/vio-red/approve` (ClusterOnlyGuard, como `report-daily`). Aprueba las `pending` con `approve_after ≤ now`, `paid = true`, `test = false` y no reembolsadas del todo. Es un UPDATE condicional por lotes e idempotente.
- **Motivos de rechazo** (`reject_reason`): `cancelled`, `refunded`, `unpaid` (sin pagar al vencer), `test_order`, `invalid_click`, `outside_window`, `brand_mismatch` y `manual`.
- **Rechazo manual:** solo el equipo interno.

### D11. Liquidación

- **Cierre.** Es mensual, en meses de Oslo, y lo hace a mano el equipo interno. Las ventas `approved` sin liquidación con `decided_at` dentro del mes reciben el `settlement_id`. Una liquidación cerrada no cambia.
- **Cambios posteriores.** Un ajuste posterior (reembolso de una venta ya liquidada) se apunta en la liquidación siguiente como línea negativa.
- **Exportación.** CSV por marca (para facturar) y por publisher (para pagar), por moneda y sin datos del comprador.

### D12. Lectura, panel e informe (piezas G y H)

- **Endpoints.** Campaigns expone `GET /api/vio-red/{summary,sales,links,titles,programs,settlements}` con FirebaseAuthGuard. Quién ve qué:
  - el publisher, sus títulos y su parte;
  - la marca, su programa, sin la parte del publisher (ADR-0035 §2.3);
  - el equipo interno, todo.
- **Permisos.** Features nuevas `network:links`, `network:read` y `network:manage` en `account-type.ts`, en campaigns y en su copia de users.
- **Clics.** Los cruza campaigns en el servidor con una ruta interna nueva del colector, `GET /v1/stats/network/clicks?program_id&title_id&link_id&from&to&tz=Europe/Oslo&by=day|title|article|link`, que excluye `is_bot` e internos. Se usan los mismos días de Oslo en los dos lados.
- **Panel.** Sección «Vio Red» en webapp-vio-commerce (grupo Publishing) para el publisher y el equipo interno: generador de enlaces, lista de ventas, liquidaciones y exportación. Si una ruta del micro da 404 sin `code`, la sección se oculta.
- **Informe diario.** Fase 1: ningún cambio en el PDF por campaña, cuyo test dorado se queda igual. Un correo interno aparte con los clics, las ventas y la comisión del día es opcional en la fase 1.

### D13. Orden de despliegue

1. Kernel (migración).
2. Campaigns, con MissingTableGuard.
3. Colector.
4. Extensions, con `VIO_RED_ENABLED`.
5. Tomls de las apps de cliente: el handler va antes que el toml.
6. Plugin con el interruptor apagado.

QA primero. Prod solo con el OK de Angelo, paso a paso.

## Pendiente de Angelo

1. Nivel de piloto automático: push, PRs, merge a develop y QA.
2. Ventana de atribución (30 días provisional).
3. Días hasta aprobar (30 provisional).
4. `LINK_HOST`: `go.vio.live` (DNS y vhost nuevos) o `events.vio.live/r/`.
5. `vio_share_pct`, es decir, qué parte se queda Vio.
6. Consentimiento de la cookie del plugin cuando la tienda no tiene Consent API.
7. `orders/create`: solo en Villoid y Careless, o en las 6 apps de cliente («todas las privadas en la misma versión»).
8. Quién corre las migraciones del kernel en QA y en prod.

## Consecuencias

- **Lo bueno:**
  - Sin nada nuevo que instalar en las tiendas Shopify.
  - La atribución no depende de ClickHouse.
  - Las ventas de la red no tocan `order` ni las cifras de la compra dentro del artículo.
- **Riesgos que se aceptan en la fase 1:**
  - Se pierden las compras de días después sin consentimiento.
  - En Shopify la ventana es de 30 días como máximo y se reinicia con cada pedido.
  - El colector es un único proceso en el camino del lector.
- **Documentación desfasada que hay que corregir:**
  - `architecture/vio-commerce.md` (dice que el esquema está en base-api).
  - Cabecera de `vio-client-dev.toml`.
  - `infra/README.md` del colector.
