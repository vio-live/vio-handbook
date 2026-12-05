---
status: accepted
date: 2026-12-05
deciders: [angelo, claude]
---

# ADR-0049: Promociones de la marca: tope por promoción, caché, pago coherente y pedido en Shopify

Actualiza partes de la [ADR-0044](0044-promociones-automaticas-de-la-marca.md) y de la
[ADR-0045](0045-envio-gratis-y-fase-2-de-promociones.md). Lo que no se toca aquí sigue como estaba.

## Contexto

El 5/12 probé en QA todas las combinaciones de las dos promociones de diciembre de la marca piloto contra el checkout
de su web, que es la referencia. Hice 575 carritos, 58 checkouts y fallos forzados. Todo está en el
[journal del 5/12](../journal/2026-12/2026-12-05-villoid-promos-todas-las-combinaciones.md). Salieron cinco cosas que
cambian lo que se cobra o lo que llega a la tienda:

1. Endless guarda un `maxQuantity` (80). Vio lo leía como una condición: con más de 80 unidades, quitaba la promoción
   entera. La web lo aplica como **el máximo de unidades que rebaja cada promoción, las más baratas primero**.
2. Con la caché fría, varios compradores a la vez se quedaban unos 30 s sin promociones:
   - nadie juntaba las lecturas iguales;
   - la copia de respaldo de shopcart caducaba a la vez que la caché de extensions.
3. El total del pago salía de una columna guardada, pero la rebaja se calculaba con las líneas del momento. Con un
   cambio de cantidad mientras se creaba el pago, Vipps cobraba una cifra mezclada.
4. El carrito se podía cambiar con el pago abierto, y un pedido que no cuadraba con lo autorizado solo se anotaba.
5. El pedido en Shopify salía sin IVA (en todas las marcas). El envío gratis llegaba como una nota.

Angelo (5/12): «Ve con todo», y despliegue en QA. Después decidió tres cosas:
- con promociones y envío gratis a la vez, el código del pedido es para las promociones;
- el IVA, como en los pedidos de la web de la marca;
- no copiar el tope de 30 unidades por línea.

## Decisión

### 1. `maxQuantity` es cuántas unidades rebaja cada promoción
- **shopcart (`cart-discounts.ts`):** cada promoción rebaja como mucho `maxQuantity` unidades suyas, las más baratas
  primero; a igual precio, por id de línea. Las condiciones de entrada (unidades mínimas e importe mínimo) no cambian.
  Cada línea dice cuántas unidades se rebajaron (`discountedUnits`).
- **Foto del descuento y pedido de Vio:** una línea rebajada solo en parte se guarda como dos items:
  - las unidades rebajadas, a su precio neto;
  - el resto, a precio de lista.

  `applied_discount` lleva `discounted_units` y `promotion_title`.
- **SDK:** el mismo cálculo en `core/promotions.ts`
  ([vio-web-sdk#194](https://github.com/vio-live/vio-web-sdk/pull/194)).

### 2. Caché: contestar con lo último mientras se relee
- **extensions:**
  - lecturas iguales juntas (una sola en vuelo por pregunta);
  - con menos de 5 min, la caché se contesta tal cual;
  - entre 5 y 30 min (`PROMOTIONS_STALE_MAX_MS`), se contesta con ella y se relee en segundo plano;
  - con más de 30 min, se lee antes de contestar;
  - las promociones ya terminadas se quitan siempre.
- **shopcart:**
  - una pregunta por pod para todos los carritos;
  - el carrito espera 2,5 s, pero la petición sigue viva 12 s y su respuesta sirve al siguiente;
  - la copia de respaldo dura 1 h (`PROMOTIONS_STALE_MS`) y **también se usa al pagar**, en lugar de los 5 min que
    decía la ADR-0044, porque es preferible a cobrar sin la promoción cuando extensions tarda. Si la promoción cambió
    de verdad, sigue saltando `PROMOTION_CHANGED`;
  - la espera de 30 s solo empieza tras un fallo real.

### 3. Pago coherente con el carrito
- El total del checkout ACTIVE se calcula con las mismas líneas que la rebaja, no con la columna guardada.
- Al empezar Vipps, si el carrito no es el del checkout: `409 CART_CHANGED`.
- La foto del pago guarda el carrito (`cart: { key, lines, goodsMinor }`).
- **Un pago a la vez por carrito:** bloqueo con nombre `vio:cart:<id>`, el mismo patrón que Kustom.
  - `AddCheckout` espera hasta 10 s.
  - Empezar Vipps con el carrito ocupado contesta `409 PAYMENT_IN_PROGRESS` en el acto.
  - El cierre de Vipps toma el bloqueo del carrito y después el del checkout.
- **Guarda del pedido al volver de Vipps:** si el carrito cambió o el importe no es el autorizado, no se crea el
  pedido:
  - se cancela la autorización y el checkout pasa a CANCEL;
  - el estado devuelve `CART_CHANGED`.

  Antes solo se anotaba `VIPPS_ORDER_AMOUNT_MISMATCH`.
- **SDK:** textos en noruego para los tres casos
  ([vio-web-sdk#195](https://github.com/vio-live/vio-web-sdk/pull/195)).

### 4. Pedido en Shopify (sustituye el apartado de pedido de la ADR-0044 y el de la ADR-0045)
REST `POST orders.json` admite **un** código en `discount_codes`, y Shopify lo reparte entre todas las líneas. No
admite descuentos automáticos ni descuentos por línea. `orderCreate` de GraphQL tampoco.

- **Las promociones cubren el pedido de forma que el reparto de Shopify cae bien:** se quedan el código, con su importe
  y el título (`PARTY25 + EKSTRA25` si son dos). Cada línea nombra su promoción. Un envío gratis va a
  `note_attributes` (`vio_shipping_discount`), con la línea de envío a 0.
- **Las promociones no cubren todas las líneas, o una línea va rebajada en parte junto a otras:**
  - cada línea rebajada va a su precio neto, con la propiedad `discount: TÍTULO: -X NOK`;
  - las promociones se nombran en `vio_promotion`;
  - el código queda libre para un envío gratis, que va como `type: shipping` con la línea de envío a su precio. Así
    se cuenta su uso, como en la tienda.
- Un código de la tienda tiene prioridad, como siempre.
- Las dos partes de una línea rebajada en parte van como una sola línea cuando el descuento va sobre el pedido.
- Cancelar un item toca su línea y sus unidades.

Las promociones se quedan el código porque son el importe grande. Así la tienda ve el bruto y el descuento como en su
web; solo los 39 kr del envío quedan como nota.

### 5. IVA en el pedido de Shopify, por tienda
- Solo en las tiendas de `SHOPIFY_TAX_LINES` (`*`, o dominios). Vacío por defecto.
- Con ella:
  - `taxes_included: true`;
  - en cada línea y en el envío, `tax_lines` con el IVA de lo cobrado al tipo de Vio, con el nombre `VAT`, como lo
    escribe el checkout de la tienda (25 %, comprobado en sus pedidos del 5/12);
  - si la línea trae un nombre propio, se usa ese.
- El total no cambia. Si algo no se puede decir línea a línea, el pedido va sin IVA y lo anota.
- QA: `alan-test-supplier.myshopify.com`, desde el 5/12. Prod: la tienda de la marca piloto, al desplegar con el OK de
  Angelo.

### 6. Lo que no se copia de la web
- **30 unidades por línea:** es un límite de su tienda, no de la promoción. Vio deja hasta las existencias, que ahora
  se comprueban sumando lo que ya hay en el carrito.
- **El corte de 21 líneas** (con 21 deja de aplicar una promoción, con 22 ninguna): parece un límite de Endless o de
  Shopify Functions.

## Alternativas descartadas
- **Tope de 80 por carrito**, o quitar la promoción entera al pasarlo: no es lo que hace la web.
- **El envío gratis siempre en el código** (lo que hizo extensions#86): con todas las líneas rebajadas, la tienda veía
  los artículos a precio neto y ningún descuento de las promociones.
- **IVA para todas las tiendas:** el tipo de Vio es el general del país del comprador. Un producto con tipo reducido,
  o una marca que vende desde otro país, quedaría mal.
- **Que Shopify calcule el pedido** (`draftOrderCalculate`, Storefront): pide scopes nuevos; ya descartado en la
  ADR-0044.

## Consecuencias
- Un pedido con más de 80 unidades de una promoción se cobra como en la web.
- Prod tiene 2 pods de shopcart y de extensions: la caché por pod puede preguntar dos veces, una por pod.
- Un pago creado para el carrito anterior, en una carrera, se autoriza y después se cancela. El comprador vuelve con
  el aviso «Handlekurven ble endret mens du betalte…» (cuando se publique la SDK con #195).
- Con promociones y envío gratis a la vez, la tienda no cuenta el uso del código de envío cuando las promociones se
  quedan el hueco.
- Para activar el IVA en otra marca hay que añadir su tienda a `SHOPIFY_TAX_LINES` y redesplegar extensions.

## PRs
- shopcart:
  [#131](https://github.com/vio-live/vio-shopcart-microservice/pull/131),
  [#132](https://github.com/vio-live/vio-shopcart-microservice/pull/132),
  [#133](https://github.com/vio-live/vio-shopcart-microservice/pull/133),
  [#134](https://github.com/vio-live/vio-shopcart-microservice/pull/134).
- extensions:
  [#85](https://github.com/vio-live/vio-extensions-microservice/pull/85),
  [#86](https://github.com/vio-live/vio-extensions-microservice/pull/86),
  [#87](https://github.com/vio-live/vio-extensions-microservice/pull/87).
- graphql: [#53](https://github.com/vio-live/graphql/pull/53).
- SDK: [#194](https://github.com/vio-live/vio-web-sdk/pull/194),
  [#195](https://github.com/vio-live/vio-web-sdk/pull/195).
