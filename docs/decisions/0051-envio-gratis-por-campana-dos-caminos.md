---
status: accepted
date: 2026-12-07
deciders: [angelo, claude]
---

# ADR-0051: Envío gratis por campaña, por dos caminos, decidido desde el dashboard

Completa la [ADR-0045](0045-envio-gratis-y-fase-2-de-promociones.md) (envío gratis de la tienda) y la
[ADR-0047](0047-promociones-gestionadas-por-campana-y-sdk-automatica.md) (ajustes por campaña y marca).

## Contexto

Villoid pregunta cómo dar el envío gratis en el artículo de Aller. Angelo (7/12):
- «la idea es que demos uno de los envíos, el más barato y estándar, gratis»;
- «que en prod la orden llegue como debe, para que se envíen los mails, pero también el 3PL mande los productos»;
- «el tag necesitamos que se siga mostrando en el artículo, tanto en QA como en el que viene de prod»;
- «deberíamos cubrir los dos caminos, y que desde nuestro dashboard se pueda activar, o no»;
- «la idea es que tengamos mucho control sobre las campañas y los artículos para modificar qué, y cómo»;
- «hagamos ambos caminos, y lo decidimos nosotros».

Lo que hay hoy:
- **Camino código:** la campaña lleva un código de envío gratis de la tienda (ALLERFRAKT en QA), con «mostrar el
  código» (campaigns#62, webapp-vio-commerce#123, en develop). El carrito lleva un `shipping_discounts` con
  `source: CODE` y la SDK pinta el tag «ALLERFRAKT · Gratis frakt», o solo «Gratis frakt» si el código va oculto.
- **Envío a 0 kr en la marca:** desde el 7/12 Posten de Villoid vale 0 kr en Vio (`shipping_country`). El pedido llega
  a Shopify con su línea `brn-pip` a 0, porque está mapeada en `SHOPIFY_SHIPPING_LINES`. Pero no hay descuento de
  envío, así que la SDK no pinta el tag, y vale para todas las campañas de la marca.

## Decisión

Dos caminos, los dos con el mismo tag y elegidos por campaña y marca en el dashboard:

1. **Código de la tienda:** el que ya existe (código de la campaña + «mostrar el código»). Va a prod tal cual.
2. **Envío gratis de Vio:** un método de envío de la marca, gratis en esa campaña. Sin código.

### 1. Datos

Columna nueva en `surface_campaign_promotion_settings` (migración `1793900000000-campaign-free-shipping`, idempotente):

| Campo | Tipo |
|---|---|
| `free_shipping_shipping_id` | VARCHAR(36) NULL: el `shipping.id` de la marca que es gratis en esta campaña. NULL = apagado |

Sin FK: `shipping` se borra en blando. Un método borrado o de otra marca cuenta como apagado. campaigns y shopcart la
leen con SQL directo, como `show_code`, y toleran que la columna aún no exista (apagado).

### 2. campaigns

- `PUT /api/campaigns/:id/sponsors/:brandId/promotion-settings` acepta `freeShippingShippingId: string | null`.
  Tiene que ser un método vivo de esa marca (`shipping.user_id = brandId`, sin `deleted_at`); si no, 400
  `INVALID_FREE_SHIPPING` con `details.field = 'freeShippingShippingId'`.
- `GET /api/campaigns/:id/sponsors/:brandId/promotions`:
  - `settings.freeShippingShippingId`;
  - `shippingMethods: [{ id, name, prices: [{ country, amount, currency }] }]`, los métodos vivos de la marca, para el
    selector.
- **Bootstrap**, por campaña y sponsor, con el método vivo: `commerce.freeShipping: { shippingId, name, countries }`
  (`countries` = los países de `shipping_country` del método). Sin él, no hay campo.

### 3. shopcart

- Por cada marca del carrito: si alguna de sus líneas viene de una campaña (origen de la línea, o la campaña del
  carrito) con `free_shipping_shipping_id` vivo para esa marca, una oferta de envío gratis más
  (`FreeShippingOffer`):
  - `source: 'CAMPAIGN'`, `code: null`, `promotionId: null`, `title: 'Gratis frakt'`, `brandId`;
  - `countries`: los del método;
  - `maxShippingMinor`: el precio del método para el país del carrito (IVA incluido). Así es gratis ese método y
    cualquiera que no cueste más, y no uno más caro;
  - sin mínimo de importe ni de unidades;
  - `combinesWithProductDiscounts: true`: se suma a promociones y códigos.
- Sale en `shipping_discounts` con `source: "CAMPAIGN"`, `code: null` y `title: "Gratis frakt"`, y en los totales y el
  importe de pago como cualquier envío gratis.

> [claude, 2026-12-07] Tras la revisión de shopcart y extensions:
> - **La campaña tiene que estar viva**, con las mismas condiciones que el código de la campaña del camino 1
>   (`campaignCodeFor`): activa y en fechas, la marca sigue de sponsor y el canal del carrito es de la campaña. El
>   `campaign_id` del origen de la línea lo manda el navegador sin validar, así que sin esto cualquiera lo conseguiría
>   desde otro canal, y una campaña terminada lo seguiría dando hasta ponerlo en «Off». Si no se puede saber, no hay
>   envío gratis.
> - **Una sola oferta de envío gratis por marca:** si aplican varias (un código de la tienda y la campaña, o dos
>   campañas), la del tope más alto; con la entrega elegida, la que la cubre. Lo que el carrito enseña como gratis se
>   ofrece gratis en Vipps Express.
> - **Métodos de pago:** como cualquier envío gratis (ADR-0045), con él activo solo pagan los métodos que aceptan
>   descuentos. Por eso campaigns solo manda `commerce.freeShipping` a la SDK si el canal tiene alguno.

### 4. extensions (pedido en la tienda)

Un envío gratis con `source: CAMPAIGN` va como el de una promoción: nunca en `discount_codes`, una nota
`vio_shipping_discount` y la línea de envío con su `code`/`source` mapeados, a lo cobrado (0). El 3PL la recibe igual
que una de pago. En Woo, la línea con su método e importe 0.

> [claude, 2026-12-07] Corrección: el envío gratis de una promoción **sí** va a `discount_codes` (su título, como
> descuento de envío) cuando el hueco del código está libre (ADR-0049 §4). El de `CAMPAIGN` no va nunca: solo la nota
> `vio_shipping_discount` y la línea mapeada a 0, y el hueco del código queda para el descuento de los productos.
> extensions lo distingue por `applied_shipping_discount.source`, que shopcart añade en `by-orders-ids` (también en
> `brands[]`).
>
> [claude, 2026-12-07] En un pago con varias marcas, cada pedido de tienda usa la entrada de su marca en
> `applied_shipping_discount.brands[]`, no la de arriba (que lleva el origen de la primera y la suma de todas). Sin
> `brands[]` (shopcart viejo), se queda como antes.

### 5. SDK

- El tag «Gratis frakt» de la ficha también sale con un envío gratis `CAMPAIGN` del carrito (sin nombre de código).
- Antes de que el carrito tenga líneas, sale con `commerce.freeShipping` del sponsor en la campaña de la página.
- «Dine rabatter»: la fila del envío gratis `CAMPAIGN` se llama «Gratis frakt».
- Versión 0.47.0.

### 6. Dashboard

En la sección «Promotions» de cada marca de la campaña, un selector «Free shipping»: «Off» o uno de sus métodos (con
su precio). Guarda con el `PUT` de arriba. El código de la campaña y «Show the code to shoppers» siguen en su sección.

### 7. Villoid

- Hoy: Posten a 0 kr en la marca, sin tag en prod, hasta que este camino llegue a prod.
- Después: Posten vuelve a 29 kr en la marca y la campaña 5 lo pone gratis. Apagarlo en el dashboard lo vuelve de pago
  solo en esa campaña.

## Alternativas descartadas

- **Solo el envío a 0 kr en la marca:** sin tag, y vale para todas las campañas de la marca.
- **Que la SDK pinte el tag cuando un envío vale 0:** una recogida gratis en tienda no es «Gratis frakt», y no se
  controla por campaña.
- **Un código de Vio:** los códigos de Vio no tienen envío gratis, y un código no hace falta para que lo decida Vio.

## Consecuencias

- Quien paga el porte en el camino 2 es la marca, como con el envío a 0 kr. Si Vio quiere pagarlo, es otra decisión.
- El tope por precio hace gratis también un método más barato que el elegido, si lo hay.
- **Orden de despliegue:** extensions antes que shopcart. Con el extensions viejo, el envío de la campaña entraría en
  `discount_codes` como un código falso «Gratis frakt». Y la columna no se rellena en ninguna campaña hasta que los dos
  estén desplegados (un pod viejo de shopcart descartaría la entrada `CAMPAIGN` al volver de Vipps).
