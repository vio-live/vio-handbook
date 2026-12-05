---
status: accepted
date: 2026-12-02
deciders: [angelo, claude]
---

# ADR-0044: Promociones automáticas de la marca en Vio (espejo de los descuentos automáticos de Shopify)

## Contexto

Una marca de Shopify hace promociones que su web aplica sola, sin que el cliente teclee nada. Caso piloto: Villoid
(cuenta 1323), «PARTY25», 25 % del 2/12 al 7/12, con mínimo de 2 artículos y 699 kr, solo Noruega. En villoid.no el
Hedvig Mini Dress sale a 899 kr; en Mote & Livsstil, con Vio, a 1.199 kr. Las reglas de Villoid están en el
[journal del 2/12](../journal/2026-12/2026-12-02-shopify-villoid-promociones-automaticas.md).

Hechos que condicionan el diseño:
- Shopify no aplica descuentos automáticos a los pedidos creados por API (los que crea Vio).
- Villoid hace sus promociones con un `DiscountAutomaticApp` de la app «Endless Discount Options», cuyas reglas viven
  en metafields del descuento (`EndlessDiscountOptions.buyxgetyconfigrule` y `…configmeta`). Antes usaba
  `DiscountAutomaticBasic`.
- Los productos de Vio no traen las etiquetas de Shopify (`transfromShopifyProduct` las descarta y `product.tags` es
  `varchar(255)`).
- Las apps de cliente tienen `read_discounts`, pero no `write_draft_orders` ni scopes de Storefront.

Angelo (2/12): «quiero el bien hecho» (genérico, no un apaño para Villoid) y «empezamos con Vipps».

## Decisión

**Vio lee las promociones automáticas vivas de la tienda de la marca, las normaliza, comprueba en Shopify qué
productos entran y aplica el descuento en el carrito, en el servidor, con la misma guarda de pago que los códigos.**

1. **Fuentes** (extensions): `DiscountAutomaticBasic` con porcentaje, y `DiscountAutomaticApp` de «Endless Discount
   Options» con `percentage_discount`. Cualquier otro tipo, o una regla que no se entienda, sale como
   `supported: false` con su motivo y no se aplica. Nunca se adivina.
2. **Pertenencia:** se pregunta a Shopify `product.inCollection` con los productos concretos (los del carrito, o los del
   canal para la vitrina). No se evalúan reglas de colecciones inteligentes en local ni se usan las etiquetas.
3. **Cálculo** (shopcart): dentro de `discountsOfCart`, por marca, a precio de lista; un porcentaje por unidad en øre,
   como los códigos; por línea gana el mayor descuento (código o promoción). No ocupa el hueco de «un código por
   carrito».
4. **Pago:** la promoción solo se ofrece y se aplica si el canal ofrece un método con `discounts` (hoy Vipps). Con una
   promoción aplicada el carrito solo deja pagar con esos métodos. Al empezar el pago se recalcula con datos frescos;
   si el importe cambia, `PROMOTION_CHANGED`.
5. **Pedido en Shopify:** la línea neta (camino actual de Vipps) y el título de la promoción como descuento del
   pedido.
6. **SDK:** insignia y precio de promoción en tarjetas y ficha, «Kampanje (TÍTULO)» en el carrito y la pista para
   desbloquearla («Legg til én vare til …»). Las sugerencias de productos quedan para una segunda fase.

## Alternativas descartadas

- **Que Shopify calcule** (`draftOrderCalculate` con `acceptAutomaticDiscounts`, o la Cart API de Storefront): sería
  exacto para cualquier app, pero pide scopes nuevos (cada tienda tiene que aceptarlos otra vez) y no está comprobado
  que Endless corra ahí. Se puede añadir más adelante como verificación.
- **Leer las etiquetas `BS_DT_…`:** es una convención del tema de Villoid; además las fechas son locales y la
  importación no las guarda.
- **Un código de Vio que imite la promoción:** no es «lo mismo» (sin mínimo de unidades) y hay que crearlo a mano cada
  semana.

## Consecuencias

- Endless es un formato privado: si cambia, la promoción sale `supported: false` (no se aplica) y no se cobra mal.
- El mínimo de importe de Endless (`cart_total_purchase_value`) se mide en v1 sobre el subtotal de mercancía a precio de
  lista de las líneas de la marca, en la moneda de la promoción. Si la moneda del carrito es otra, la promoción no se
  aplica.
- Un código de pedido y una promoción no se acumulan en v1 (gana el mayor por línea). Es una desviación de Shopify y
  queda documentada.
- Klarna, Kustom y Stripe siguen sin descuentos hasta la fase 2 de pagos.

## Contrato

### extensions

`POST /promotions/live` `{ data: { userId } }` →

```json
{
  "platform": "SHOPIFY",
  "connected": true,
  "missingScope": null,
  "unavailable": null,
  "promotions": [{
    "id": "1641234567890",
    "title": "PARTY25",
    "source": "shopify_endless",
    "supported": true,
    "reason": null,
    "startsAt": "2026-12-01T23:00:00Z",
    "endsAt": "2026-12-07T01:00:00Z",
    "percentage": 25,
    "minQuantity": 2,
    "maxQuantity": 80,
    "minSubtotal": { "amount": 699, "currency": "NOK" },
    "markets": ["NO"],
    "combinesWith": { "productDiscounts": true, "orderDiscounts": false, "shippingDiscounts": false },
    "qualifying": { "all": false, "collections": ["gid://shopify/Collection/89453363235"], "products": [] },
    "target": { "sameAsQualifying": true, "all": false, "collections": [], "products": [] }
  }]
}
```

- Solo las vivas (`status: ACTIVE`). `percentage` va de 1 a 90 (un importe fijo sale `supported:false`, `reason:
  "fixed_amount"`). Las cantidades van en unidades mayores.
- `markets` va en ISO mayúsculas, o `null` si no se restringe. `minQuantity` y `minSubtotal` cuentan sobre las líneas
  que cualifican.
- Caché por marca 5 min (Redis). La respuesta vacía también se cachea. `?fresh=1` (o `data.fresh: true`) se salta la
  caché: se usa al empezar el pago.
- Mismos errores que `/coupons/list`: `connected:false`, `missingScope:"read_discounts"`, `unavailable:"status_401"`…
  Nunca 500 por lo que diga Shopify.

`POST /promotions/eligibility` `{ data: { userId, productIds: [vioProductId…], fresh? } }` →

```json
{ "promotions": [{ "id": "1641234567890", "qualifyingProductIds": [422163], "targetProductIds": [422163] }] }
```

- Mapea los ids de Vio a ids de Shopify y pregunta `inCollection` con un solo `nodes(ids:)` por bloque (reutilizar
  `shopifyCollectionsQuery`, `shopifyGid` y `vioProductsOfShopifyIds`). Caché por (promoción, producto) 5 min.
- `all: true` cualifica todos los productos de la marca. Con `products`, se compara por id.

**Pedido a Shopify** (`createOrder`): con promoción y sin código, el título de la promoción va como
`discount_codes: [{ code: título, amount, type: "fixed_amount" }]`. Con código y promoción, el código queda como
`discount_codes` y la promoción va en `note_attributes` (`vio_promotion: "TÍTULO -X NOK"`) y en la propiedad de cada
línea. Arreglar que un `code` null llegue a Shopify.

### shopcart

- En `discountsOfCart`, antes de la salida temprana sin `discount_cart`: para cada marca del carrito cuyo canal ofrezca
  un método con `discounts` y que tenga promociones vivas `supported` (caché en proceso 60 s, vacíos incluidos), pedir
  la elegibilidad de los productos del carrito.
  - Se aplica si la moneda del carrito coincide con la de `minSubtotal` (o no hay mínimo), si el país del carrito está en
    `markets` (o `markets` es null) y si se cumplen `minQuantity` y `minSubtotal` sobre las líneas que cualifican.
  - Se aplica a las líneas `target`. Mismo cálculo por unidad que los códigos (`cartDiscounts`), con conjuntos
    separados de cualificación y destino, `minUnits` y un espacio de ids propio (`promotion:<id>`).
- Varias promociones de una marca: cada línea toma la mejor.
- **Respuesta de carrito y checkout:**
  - `promotions: [{ id, title, percentage, saving, currency_code, ends_at }]` (aplicadas);
  - `promotion_hints: [{ id, title, percentage, items_missing, amount_missing, potential_saving, currency_code,
    ends_at }]` (vivas que entrarían si se añade algo, con al menos una línea que cualifica en el carrito);
  - por línea, `price_data.promotion_id` cuando su descuento viene de una promoción;
  - `totals.discounts` ya incluye la promoción, y se añade `totals.promotion_discounts`.
  - `discount_code` y `discount_source` siguen siendo solo de códigos.
- **Pago:**
  - `prepareSale` y `assertDiscountPayable` cuentan la promoción como descuento aplicado (misma guarda de métodos).
  - Al empezar el pago, recálculo con `fresh`; si el total difiere del mostrado, error `PROMOTION_CHANGED`.
  - Si extensions no responde al pagar, se usa la caché si tiene menos de 5 min; si no, la promoción no se aplica (y si
    el total cambia, `PROMOTION_CHANGED`).
  - En Vipps Express, `allowedCountries` limitado a `markets` cuando hay promoción.
- **Foto del descuento** (`origin_payment_body.discount`): incluye `promotions: [{ id, title, amount }]`.
- `by-orders-ids` devuelve `applied_promotions: [{ id, title, amount, currency }]`.

### graphql (gateway)

- `CartDTO` y `CheckoutDTO`: `promotions: [AppliedPromotion]` y `promotion_hints: [PromotionHint]` con los campos de
  arriba.
- `PriceDataDTO`: `promotion_id: String`. `TotalsDTO`: `promotion_discounts: Float`.
- Sin cambios en `discount_code` ni en `discount_source`.

### campaigns (bootstrap `/v2/mobile/config`, `/v2/web/brands` y la foto del CDN)

En `buildSponsorBlock`, `commerce.promotions: [{ id, title, percentage, startsAt, endsAt, minQuantity, minSubtotal:
{ amount, currency }, markets, productIds: [vioProductId…] }]`.
- `productIds` son los productos del canal que son destino.
- Solo promociones `supported`, y solo si `discountMethods` no está vacío (misma puerta que `withCampaignDiscount`).
- Caché igual que el resto del bloque. Nunca el campo `discount` ni `discount_percentage`, que Vev pinta como insignia.

### web-sdk

- **Tipos:** `SponsorCommerceBlock.promotions` y el carrito/checkout con `promotions`, `promotionHints` y
  `promotionId` por línea.
- **Tarjeta y ficha:** si el producto está en `productIds` de una promoción viva (comprobando `[startsAt, endsAt)` en el
  cliente), mostrar una insignia con el título y el precio con el porcentaje aplicado, junto al precio de lista tachado
  (si ya había precio anterior, se tacha ese). Nunca se sobrescribe `price.*`.
- **Carrito y checkout:**
  - fila «Kampanje (TÍTULO)» con el ahorro;
  - pista por marca cuando haya `promotionHints`: «Legg til én vare til for å låse opp 25 % rabatt», «Legg til én vare
    til for minst {rest} …», «Handle for {rest} til …», con una píldora «TÍTULO · Spar X»;
  - con una promoción aplicada, solo los métodos con `discounts` y el aviso «Med kampanjerabatt kan du bare betale med
    Vipps»;
  - `PROMOTION_CHANGED` refresca el carrito y avisa «Kampanjen er endret – prisene er oppdatert».
- Textos nuevos en `discount-texts.ts`.

## Fases

1. **v1 (esta ADR):** extensions, shopcart, graphql, campaigns y web-sdk, en QA. Prueba con una promoción automática en
   la tienda de QA (`alan-test-supplier`) y fixtures con los metafields reales de Villoid.
2. Sugerencias de productos para desbloquear; etiquetas de Shopify en Vio (columna TEXT) y colores de insignia;
   webhooks `discounts/*` para invalidar la caché; Kustom, Klarna y Stripe.

> [claude, 2026-12-02] Aclaración tras la revisión cruzada: el mínimo de importe y el de unidades se miden sobre las
> **líneas que cualifican**, a precio de lista (como dice el contrato de shopcart), no sobre todas las líneas de la marca
> como decía «Consecuencias». Es más estricto que Endless cuando la colección que cualifica es menor que el carrito.

> [claude, 2026-12-03] Aclaración tras instalar Endless en QA: el `markets` de los metafields de Endless no son códigos
> de país, son los **handles de los mercados** de la tienda (QA guardó `["norway"]`; el mercado de Noruega de la marca
> piloto se llama `no`, y por eso coincidía). Vio lee los mercados de la tienda con `read_markets` y traduce cada handle a
> sus países; sin ese permiso, un handle de dos letras se sigue tomando como país y cualquier otro deja la promoción en
> `markets_unresolved`. Las apps de cliente piden `read_markets`
> ([extensions#81](https://github.com/vio-live/vio-extensions-microservice/pull/81)).

> [claude, 2026-12-05] El tope (`maxQuantity`), la caché al pagar y el pedido en Shopify quedan actualizados por la
> [ADR-0049](0049-promociones-tope-cache-pago-y-pedido-en-shopify.md).
