---
date: 2026-12-05
session: "Promociones de Villoid en QA: todas las combinaciones contra villoid.no, checkout, pedidos, rendimiento y fallos forzados"
participants: [angelo, claude]
status: live
---

# Promociones de Villoid: todas las combinaciones contra villoid.no, 5/12

## Goal
Angelo (5/12, 09:00 UTC): que pruebe yo todas las combinaciones posibles, con villoid.no como referencia, y compruebe
que en Vio todo llega igual y que el total es el que debe ser, como hacía Alan. Después: «usa varios agentes para ir
revisando todo, números, acciones, performances, forzar errores». Hoy no se escribe a Alan.

Entorno: QA, marca 1340, tienda de prueba `alan-test-supplier` (conexión 559), canal 529, campaña 37. Los 25
productos de diciembre tienen los mismos precios y promociones que Villoid (comprobado a las 08:58 UTC).

## Reglas reales de Villoid (el oráculo)
Sacadas del checkout de villoid.no con enlaces de carrito (`/cart/VARIANTE:CANTIDAD,...`), sin pagar y a ritmo de
navegador, porque villoid.no contesta 429 a los scripts. Son 26 checkouts.
1. Una promoción entra con **2 o más unidades** de cualquier producto y **699 kr o más** antes de descuentos.
   Solo en Noruega.
2. PARTY25 (6 productos) y EKSTRA25 (8 productos) rebajan un 25 % por unidad, en øre exactos. Los 11 productos
   restantes cuentan para las condiciones pero no se rebajan. Ningún producto está en las dos.
3. **Cada promoción rebaja como mucho 80 unidades suyas, las más baratas primero.** No es un tope del carrito:
   - con 81, 90 y 120 unidades sigue habiendo descuento;
   - con Livunn 30 + Idun 30 + Ingali 30 quedan 10 Idun sin rebaja.
4. villoid.no no deja más de **30 unidades por línea**.
5. Con **21 líneas distintas** deja de aplicar EKSTRA25 y con **22 o más** no aplica ninguna. Parece un límite de
   Endless o de Shopify Functions, no una regla de la promoción.
6. GAVE y el resto de descuentos automáticos de Villoid no tocan estos 25 productos.

En prod, solo leyendo, he mirado los 130 pedidos de villoid.no con las promociones (5/12, 23:31–09:29 UTC). La tienda
las guarda como `AutomaticDiscountApplication` PARTY25 y EKSTRA25, repartidas línea a línea (`EACH`, `ENTITLED`), con
`taxesIncluded: true` y el 25 % de IVA en cada línea y en el envío. En los últimos 100 pedidos que no vienen de la
web no hay ninguno de Vio con el que comparar.

## Done

| Qué | Cuántos | Resultado |
|---|---|---|
| Carritos en lote por la API de la SDK: sueltos, parejas, cantidades, mezclas | 575 | Antes de los arreglos, 574 al øre; después, 575 |
| Escenarios del agente de números: umbral, pistas, mercado SE, `DeleteItem`, tallas, `AddItem` doble | 67 carritos, 203 estados | 186 cuadran; los 17 que no son >80 unidades o >30 por línea |
| Checkouts: Express y estándar, ALLERFRAKT, hasta la URL de Vipps sin pagar | 58 | 50 cuadran; 6 son >80 u. y 2 no se crearon por falta de existencias |
| Pedidos pagados del 3 y 4/12 (4790–4808): Vio, Vipps y Shopify | 19 | 15 cuadran del todo; 4791, 4796 y 4790 ya tienen causa o arreglo |
| Rendimiento: secuencial y 1/5/10 en paralelo, caché fría y caliente, carrito de 25 líneas | 1.170 llamadas, 197 carritos | Ningún error; caída de promociones con caché fría (abajo) |
| Fallos forzados: carreras, cantidades raras, varias marcas, país, clave, extensions caído | 18 pagos de Vipps de prueba sin autorizar | 5 fallos de importe (abajo) |

Lo que funciona igual que villoid.no:
- precios y rebajas por unidad;
- el umbral de 2 unidades y 699 kr;
- las dos promociones juntas;
- el mercado (SE, SEK y EUR no rebajan; pasar de NO a SE y volver quita y repone);
- carritos de varias marcas (solo cuenta Villoid, y el checkout dice `CART_NOT_SINGLE_BRAND`);
- ALLERFRAKT en mayúsculas y con el envío descontado;
- `PROMOTION_CHANGED` cuando cambia la promoción antes de pagar.

Los tres pedidos raros ya están explicados:
- 4791 salió sin promociones por la caída de 14:51–15:14 del 4/12, ya en el journal del 4/12 (el `app dev` de Alan);
- 4796 lo arregló extensions #82;
- 4790 lo arregló extensions #83.

### Fallos que cambian lo que se cobra
1. **Más de 80 unidades: Vio quita la promoción entera.**
   - Ejemplo: Enelin 30 + Livunn 30 + Mari 21 da 62 619 en QA; villoid.no, 46 964,25.
   - Dónde: shopcart `cart-discounts.ts`, `promotionStanding` (`overMax`) y `cartDiscounts`, que no elige las 80
     más baratas; la SDK `core/promotions.ts`; extensions `endlessMetaOf` le llama `maxQuantity`.
   - Al arreglarlo aparecen líneas rebajadas solo en parte. shopcart no sabe guardarlas (`netOrderOf` en
     `discount-photo.ts`), y extensions las mandaría como un código repartido entre todas las líneas.
2. **Con la caché fría, varios compradores a la vez se quedan sin promociones unos 30 s.**
   - Pasa tras 5 minutos sin tráfico:
     - con 10 compradores (09:35:36), ninguna de las 50 respuestas trae promociones;
     - con 5 (09:46:12), ninguna de las 25.
   - Causa:
     - cada petición lee Shopify por su cuenta: ni shopcart ni extensions juntan las lecturas iguales;
     - la cola de Shopify va a 2 por segundo por pod y cada lectura son 2 llamadas;
     - shopcart espera 2,5 s;
     - la copia de respaldo de shopcart dura 5 minutos, lo mismo que la caché de extensions, así que no está cuando
       hace falta;
     - tras el fallo, shopcart no vuelve a preguntar en 30 s.
   - Al pagar se vuelve a preguntar (8 s). Si entonces sale la promoción, `PROMOTION_CHANGED` bloquea el pago y el
     comprador tiene que volver a mirar el carrito. Si esa pregunta también falla, se cobra precio de lista. En la
     ráfaga de 10, extensions tardó hasta 9,4 s; esto es supuesto, no probado.
   - Prod tiene 2 pods de shopcart y 2 de extensions.
3. **Si se cambia la cantidad mientras se crea el pago, Vipps cobra una cifra mezclada.** Pasó 6 veces de 7.
   - De 2 a 3 Enelin cobra 398,75 en vez de 717,75. De 3 a 2, 957 en vez de 638.
   - Causa: en `GetCheckoutById`, `totals.total` sale de la columna guardada `checkout.total_price`, pero la
     rebaja se calcula con las líneas del momento (`addDataDiscountCheckout`) y se resta de ese total.
     `vipps.service.ts` cobra el resultado. Comprobado en el código de develop.
4. **El carrito se puede cambiar después de crear el pago.**
   - El checkout sigue ACTIVE y el pedido se monta con el carrito tal como esté al volver.
   - Si el pedido no cuadra con lo autorizado, solo se anota (`VIPPS_ORDER_AMOUNT_MISMATCH`, «said, never
     enforced», `checkout.service.ts`).
   - Comprobado en el código; no se ejecutó, porque habría que autorizar el pago.
5. **`AddItem` no valida la cantidad ni la variante.** Solo se puede provocar llamando a la API directamente, con
   la clave del canal, que va en la página del artículo:
   - una cantidad negativa resta: Isabella + Livunn + Mari −1 cobra 2 317 en vez de 3 216;
   - el controlador tipa el cuerpo `SendCreateItemDto | any`, así que no se valida;
   - la variante se busca solo por id (`cart.service.ts`): el precio sale de una variante y la promoción del
     `product_id` de otro producto.
6. **Doble clic en comprar: dos `CreateCheckout` a la vez dejan dos checkouts ACTIVE con su pago.**
   - El bloqueo por carrito que se puso tras los pedidos duplicados 4710/4711 solo existe para Kustom.
   - Dos pagos a la vez sobre el mismo checkout dan al comprador el error crudo «Vipps 409: Idempotency error».

### Arreglos desplegados en QA (5/12, 10:38–11:00 UTC)
Angelo (5/12): «Ve con todo! Tienes autorización para desplegar en qa». Todo en `develop`, cada despliegue esperado
antes del siguiente merge. Prod sigue igual hasta su OK.

| PR | Qué arregla |
|---|---|
| [shopcart#131](https://github.com/vio-live/vio-shopcart-microservice/pull/131) | `AddItem` validado (cantidad entera ≥1, la variante es del producto); existencias contando lo que ya hay en el carrito; cada escritura de línea bloquea el carrito (`SELECT … FOR UPDATE`); `UpdateItem` con 0 quita la línea; `CreateCart` rechaza monedas sin tipo de cambio; mensajes legibles |
| [extensions#85](https://github.com/vio-live/vio-extensions-microservice/pull/85) + [shopcart#132](https://github.com/vio-live/vio-shopcart-microservice/pull/132) | Caché fría: lecturas iguales juntas en los dos servicios; extensions contesta con lo leído hasta 30 min mientras relee; shopcart espera 2,5 s pero la respuesta tardía sirve al siguiente carrito y guarda su copia 1 h |
| [shopcart#133](https://github.com/vio-live/vio-shopcart-microservice/pull/133) | Tope de 80 como villoid.no: por promoción, las unidades más baratas primero; una línea rebajada en parte se guarda como dos items |
| [extensions#86](https://github.com/vio-live/vio-extensions-microservice/pull/86) | Pedido en Shopify: el envío gratis va como código `shipping` con la línea de envío a su precio; las dos partes de una línea rebajada en parte van juntas; cancelar un item toca su línea; IVA solo para las tiendas en `SHOPIFY_TAX_LINES` (vacío por defecto) |
| [shopcart#134](https://github.com/vio-live/vio-shopcart-microservice/pull/134) | Pago coherente: el total del checkout sale de las mismas líneas que la rebaja; empezar Vipps con el carrito cambiado da `CART_CHANGED`; un solo pago a la vez por carrito (`PAYMENT_IN_PROGRESS`); el pedido que no cuadra con lo autorizado se rechaza y se cancela la autorización; secretos enmascarados en el log |
| [graphql#53](https://github.com/vio-live/graphql/pull/53) | `UpdateItem` con 0 llega a shopcart |
| [extensions#87](https://github.com/vio-live/vio-extensions-microservice/pull/87) (14:10 UTC) | Tras las decisiones de Angelo: con promociones sobre todo el pedido, las promociones se quedan el código y el envío gratis va como nota con el envío a 0; el IVA se llama `VAT`, como en los pedidos de la web de la marca |
| [extensions#88](https://github.com/vio-live/vio-extensions-microservice/pull/88) (15:27 UTC) | `total_tax` con el IVA: el primer pedido pagado de verdad llegó con las líneas de IVA pero con `totalTaxSet` a 0, y los pedidos de la web de la marca lo llevan |
| [extensions#89](https://github.com/vio-live/vio-extensions-microservice/pull/89) | `SHOPIFY_PROMOTIONS`: qué tiendas tienen promociones automáticas (`*` o dominios; vacío, ninguna). Sin estar en la lista, `/promotions/live` y `/eligibility` contestan sin promociones y no preguntan a Shopify. Para llevar a prod solo las de Villoid |

Pendientes de publicar (Alan tiene el token de npm): [vio-web-sdk#194](https://github.com/vio-live/vio-web-sdk/pull/194) (tope de 80 en la SDK) y
[vio-web-sdk#195](https://github.com/vio-live/vio-web-sdk/pull/195) (textos en noruego para `CART_CHANGED`, `PAYMENT_IN_PROGRESS` y la vuelta de Vipps con el
carrito cambiado).

### Verificación después del despliegue
| Qué | Resultado |
|---|---|
| Lote de 575 carritos repetido | 575 de 575 cuadran al øre (antes 574: el de 81 unidades, ahora 43 979,25) |
| Escenarios del agente de números | 203 de 203 estados (antes 186) |
| Checkouts Express y estándar, 29 carritos | 56 hasta la URL de Vipps, todos al øre, también 81, 90 y 120 unidades; los otros 2 no hay existencias para montarlos |
| Falsos `CART_CHANGED` / `PAYMENT_IN_PROGRESS` / `PROMOTION_CHANGED` | Ninguno en 56 checkouts ni en 11 flujos extra (reintento, cambio y pago enseguida, Express y luego estándar) |
| Carreras y fallos forzados repetidos | Pago y cambio de cantidad a la vez: importe coherente o `CART_CHANGED`, nunca mezclado; doble `CreateCheckout`: un checkout ACTIVE; dos pagos a la vez: uno sale y el otro `PAYMENT_IN_PROGRESS`; 30 + 30 con 46 en stock rechazado; cinco +1 a la vez dan 6 |
| Ráfaga de 10 compradores con la caché pasada | 62 de 62 respuestas con las promociones (antes 0 de 50); shopcart preguntó una vez para los 10 carritos |

Sin comprobar, porque hace falta autorizar un pago de verdad en Vipps: la guarda del pedido al volver de Vipps (que no
rechace pagos buenos y que rechace y cancele los de carrito cambiado) y la forma nueva del pedido en Shopify. Esta
última solo está simulada dentro del pod, sin crear nada en la tienda.

Pedido de Shopify con extensions#87, simulado dentro del pod (sin crear nada en la tienda):
- 4792 (dos promociones, todo rebajado): 4 278 en artículos, código `PARTY25 + EKSTRA25` −1 069,50, envío 0 con
  ALLERFRAKT en `vio_shipping_discount`, IVA `VAT` 25 % 470,85 y 170,85, `taxes_included`. Transacción 3 208,50.
- 4793 (Enelin ×2 + Mabelle, una línea sin rebaja): Enelin a 239,25 con su nota `EKSTRA25`, ALLERFRAKT como código
  `shipping` 39 con la línea de envío a 39, IVA 47,85 + 47,85 + 79,80. Transacción 877,50.
- Sin avisos en ninguno de los dos.

Configuración de QA: `SHOPIFY_TAX_LINES=alan-test-supplier.myshopify.com` en `.env.local` del contenedor
`env-file-microservices` (copia previa `.env.local.backup-2026-12-05-tax-lines`). El pod nuevo de extensions lo
anuncia al arrancar.

Menores que no cambian importes:
- el gateway pierde el mensaje de error de `CreateCart` y de las existencias (`INTERNAL_SERVER_ERROR`);
- los rechazos esperados salen como `[ERROR]` en el log;
- `origin_payment_body` guarda el `callbackToken` de Vipps en claro y el log de `by-orders-ids` lo escribe.

### Pagos de verdad en Vipps (QA, Angelo, 5/12)
Todo por Vipps Express: Angelo confirma que en el artículo se paga siempre así, también con varios artículos, así que el
checkout estándar no se prueba. ALLERFRAKT lo aplica la SDK sola (código de la campaña 37); nadie lo escribe.

| Hora UTC | Carrito | Vio y Vipps | Shopify (tienda de prueba) |
|---|---|---|---|
| 15:23 | Idun + Livunn (PARTY25) | 2 638 − 659,50, envío gratis: 1 978,50 autorizado. Pedido 4809 | #1147: código `PARTY25` −659,50 repartido 374,75 + 284,75; envío 0 con ALLERFRAKT en nota; IVA `VAT` 25 % 224,85 + 170,85, pero `totalTaxSet` 0 → [extensions#88](https://github.com/vio-live/vio-extensions-microservice/pull/88) |
| 18:40 | 1 Idun (una unidad: sin promoción) | 1 499, envío gratis. Pedido 4810 | #1148: ALLERFRAKT como código de envío (39 → 0, cuenta su uso); IVA 299,80, también en `totalTaxSet` (#88 en QA) |
| 18:45 | 3 Hennie Puffer (EKSTRA25) | 3 357 − 839,25: 2 517,75. Pedido 4811 | #1149: código `EKSTRA25` −839,25; ALLERFRAKT en nota; IVA 503,55 en la línea y en el total |
| 18:48 | 3 Idun, y con Vipps abierto una Livunn desde otra pestaña | Autorizado 3 372,75 por las 3 Idun; el carrito pasó a 4 unidades (18:49:04). Al aprobar (18:49:39): `CART_CHANGED`, autorización cancelada en Vipps, checkout CANCEL, ningún pedido | Nada |

La guarda del pedido al volver de Vipps queda comprobada con un pago real: no rechazó ninguno de los tres buenos y
rechazó y canceló el del carrito cambiado. El carrito sigue con sus 4 unidades para volver a pagar.

### Prod (5/12, tarde)
Angelo: «Ve desplegando ya a prod, tienes mi autorización»; solo las promociones de Villoid, y «Sí, escribe en la base».

| Hora UTC | Qué |
|---|---|
| ~18:55 | Base de prod: las 4 migraciones del kernel (1793500000000–1793800000000), con un script idempotente desde un pod; registradas en `migrations`; esquema igual que QA |
| 19:07 | extensions [#90](https://github.com/vio-live/vio-extensions-microservice/pull/90) (release desde `master` con develop salvo `charts/`) |
| 19:17 | `SHOPIFY_PROMOTIONS` y `SHOPIFY_TAX_LINES` = `villoid.myshopify.com` en el Secret `env-sc-extensions` (copia `env-sc-extensions-backup-20261205`) y `rollout restart`. Antes se había editado por error el blob `.env` de la raíz de `env-file-microservices`, que no usa ningún pod: devuelto a su copia, idéntico byte a byte ([playbook](../../playbooks/commerce-deploy.md)) |
| 19:22 | shopcart [#135](https://github.com/vio-live/vio-shopcart-microservice/pull/135) |
| ~19:27 | graphql [#54](https://github.com/vio-live/graphql/pull/54) |
| 19:31–19:34 | Comprobación en vivo (abajo) |
| ~20:05 | extensions [#92](https://github.com/vio-live/vio-extensions-microservice/pull/92) y shopcart [#137](https://github.com/vio-live/vio-shopcart-microservice/pull/137): códigos que no se combinan ([ADR-0050](../../decisions/0050-codigo-de-la-tienda-que-no-se-combina-va-solo.md)) |

**Comprobación en prod**, sin pagar. Un solo carrito en el canal 485 (los 26 productos de Villoid), sesión
`qa-agent-prod-`, vaciado entre pruebas para que solo haya un evento «Create a Cart» en Mixpanel:
- `/promotions/live` de Villoid (1323) da PARTY25 (acaba el 7/12 01:00 UTC), EKSTRA25 (10/12 00:30 UTC) y CHARMS20.
  Las otras marcas Shopify no tienen ninguna;
- los productos de cada promoción en Vio son los mismos que dice la tienda (`inCollection`): 7 de PARTY25, 8 de
  EKSTRA25 y 11 en ninguna. CHARMS20 no toca ningún producto del canal;
- los precios de Vio prod son los de la tienda, variante a variante;
- los 18 carritos de la tabla de villoid.no, más uno con el bolso sin variantes, dan la cifra de la web al øre: de
  1 139 a 92 780 (90 de PARTY25, 10 Idun sin rebaja). 19 de 19, antes y después del arreglo de los códigos;
- 0 `[ERROR]` en shopcart, extensions y graphql.

**Códigos de la tienda junto a las promociones** (Angelo: «deben funcionar con lo que ellos tienen»). Casi todos los
códigos abiertos de la tienda dicen que no se combinan con descuentos de producto. Comprobado en el checkout de
villoid.no con uno del 15 % sobre todo:
- vestido de PARTY25 + abrigo sin promoción: la web se queda solo con el código (2 242,30). Vio prod mezclaba
  promoción y código línea a línea (2 128,40);
- dos vestidos: la web deja PARTY25 y el código no se usa (1 708,50). Vio, igual.

Arreglado como hace Shopify: el que no se combina va solo si ahorra más, y si no, no rebaja nada
([ADR-0050](../../decisions/0050-codigo-de-la-tienda-que-no-se-combina-va-solo.md);
[extensions#91](https://github.com/vio-live/vio-extensions-microservice/pull/91),
[shopcart#136](https://github.com/vio-live/vio-shopcart-microservice/pull/136)).
- QA, con QA-PCT10: 2 203,35 → 2 353,25 y 3 552,45 → 3 723,30, lo que da la regla. Los 276 carritos de promociones sin
  código siguen cuadrando.
- Prod: 2 242,30 y 1 708,50, lo mismo que la web.

### Diferencias con villoid.no que no son de importe
- **Más de 30 unidades por línea:** Vio las acepta. Además, la comprobación de existencias no suma: 30 + 30 = 60 con
  46 en stock. El checkout rechaza la línea de 60, pero con el mensaje «[object Object]».
- **21 líneas o más:** Vio rebaja donde villoid.no no.
- **Cómo llega el pedido a Shopify** (QA, pedidos 4790–4808). Las cifras cuadran, la forma no:
  - con todas las líneas rebajadas, el descuento va como uno manual titulado «PARTY25 + EKSTRA25»;
  - con líneas sin rebaja, va como precio neto por línea más la nota «EKSTRA25: -79.75 NOK»;
  - el envío llega ya a 0 y, cuando hay promoción, ALLERFRAKT queda solo en una nota: la tienda contó 6 usos de 17;
  - **IVA 0 en todos los pedidos.** extensions `createOrder` manda `tax_lines: []` y lo que las rellenaba está
    comentado. Pasa en todas las marcas de Shopify, no solo con las promociones.
- Orejeras y bolso salen en Vio y en el recibo de Vipps con SKU propios de Vio. Shopify recibe la variante buena.

### Menores
- `UpdateItem` con 0 no hace nada: el gateway lo descarta (`if (request.data.qty)`) y shopcart hace lo mismo. La SDK
  usa `DeleteItem`.
- `AddItem` con 0 deja una línea fantasma.
- Cinco `AddItem` +1 a la vez dejan 2 unidades en vez de 6. El checkout cobra bien.
- Una moneda inventada en `CreateCart` acaba en «Unknown column 'NaN'».
- Sin país, se aplica Noruega.
- shopcart escribe en claro el `callbackAuthorizationToken` de Vipps en la línea de log del error 409.
- Rendimiento con la caché caliente: shopcart es 1 pod con 1 CPU en QA y llega a 6–8 peticiones/s. AddItem pasa de
  unos 400 ms a 3,1 s con 10 compradores a la vez. Una línea más cuesta unos 14 ms.

## Decisions
- La referencia es el checkout de villoid.no. Lo que es límite de su plataforma (21 líneas o más) se anota como
  diferencia y no como fallo de Vio.
- Angelo autoriza todos los arreglos y el despliegue en QA. Prod, con su OK.
- La caché de shopcart se usa hasta 1 h también al pagar, y no 5 min como decía ADR-0044: preferible a cobrar sin la promoción cuando extensions tarda.
- Angelo (5/12), con promociones y envío gratis a la vez: el único código del pedido de Shopify es para las
  promociones; el envío gratis va como nota.
- Angelo (5/12): el IVA del pedido de Shopify, como en los pedidos de la web de la marca en prod. En QA solo para la
  tienda de prueba; en prod, la de la marca, al desplegar con su OK.
- Angelo (5/12): no se copia el tope de 30 unidades por línea. Tampoco el corte de 21 líneas.
- Angelo (5/12): el pago de prueba de verdad en Vipps lo hace él. En el artículo todo se paga por Express.
- Todo lo anterior queda en la [ADR-0049](../../decisions/0049-promociones-tope-cache-pago-y-pedido-en-shopify.md).
- Angelo (5/12, tarde): a prod solo las promociones de Villoid (`SHOPIFY_PROMOTIONS`), con permiso para escribir las
  migraciones en la base.
- Un código de la tienda que no se combina con descuentos de producto va solo, como en Shopify
  ([ADR-0050](../../decisions/0050-codigo-de-la-tienda-que-no-se-combina-va-solo.md)).

## Blockers
- Las pistas de villoid.no no se han comparado: solo salen en el carrito, no en el checkout.
- 699 kr exactos no se pueden montar con estos precios.

## Next session
- Publicar la SDK con #194 y #195 (y 0.46.4): lo hace Alan. Hasta entonces, la SDK de prod no tiene los textos de
  `CART_CHANGED` / `PAYMENT_IN_PROGRESS`.
- La campaña de Villoid en prod no tiene código de envío gratis (ALLERFRAKT solo existe en la tienda de prueba de QA).
  Preguntar a Angelo si hace falta uno.
- Menores: mensaje de error del gateway, nivel de log de los rechazos esperados, `callbackToken` en claro.
- PARTY25 acaba el 7/12 a las 01:00 UTC y EKSTRA25 el 10/12 a las 00:30 UTC (en la tienda de Villoid). Vio las quita
  solas al terminar.
  > [claude, 2026-12-05] Comprobación programada en la máquina de Angelo para el 7/12 01:30 UTC y el 10/12 01:00 UTC
  > (`~/vio-commerce/tools/fin-promos-villoid/`): la tienda como referencia, el carrito de pruebas de prod, solo lectura
  > si falla. Cada una anota aquí su resultado. Con las dos activas (5/12): 2 Livunn ahorran 569,50 y 3 Enelin 239,25.
  > [claude, 2026-12-07] Comprobado en prod a las 01:55 y 08:31 UTC: FALLA (`all_ok` false). PARTY25 EXPIRED en la tienda
  > y sin aplicar en Vio (2 Livunn, saving 0, subtotal 2278), pero EKSTRA25 sigue ACTIVE en la tienda y Vio tampoco la
  > aplica (3 Enelin, saving 0 en vez de 239,25, subtotal 957), así que el 0 de PARTY25 no prueba el filtro por fecha.
  > Causa, leyendo logs: shopcart registra `[promotionsOfCart] ... PAYMENT_METHODS_UNVERIFIED; no promotion` porque
  > `api` no responde. En los dos pods de `api` (6 días levantados) toda ruta que lee la base (`available-payment-methods/:id`,
  > `channel-user/.../all-items`) se queda colgada desde la última respuesta buena, el 6/12 a las 01:59 UTC: INIT sin FINISH,
  > unas 100 + 330 peticiones colgadas en canales 482-487 a las 08:xx; las que no tocan la base sí responden. shopcart y
  > extensions (desplegados hace ~29 h) leen la base bien. Hipótesis sin confirmar: pool MySQL de `api` muerto desde ~02:00
  > del 6/12 (avisos `got packets out of order`). Impacto probable mayor que las promociones: sin la lista de métodos
  > shopcart rechaza también los pagos (ADR-0028) y `all-items` alimenta los productos de los canales. No se tocó nada
  > (sin reinicios ni despliegues); queda para Angelo decidir, p. ej. reiniciar `api`, y repetir run.sh después.
  > [claude, 2026-12-10] Comprobado en prod a las 01:01 UTC: INCOMPLETO (`all_ok` false). En la tienda las dos EXPIRED
  > (EKSTRA25 terminó el 10/12 00:30 UTC). PARTY25 sigue fuera de Vio (2 Livunn, sin aplicar ni sugerir, saving 0,
  > subtotal 2278). EKSTRA25 no se pudo probar: shopcart rechaza la línea con `Variant (318665) is not a variant of
  > product (422701)` (400), así que los ids fijos de Enelin en `check.js` ya no casan con el catálogo de Vio (la
  > variante se habrá recreado al sincronizar). No es caché ni la promoción, por eso no se repitió a los 30 min. Carrito
  > de pruebas vacío al acabar. No se tocó nada; falta actualizar el `variant_id` de Enelin y volver a lanzar run.sh.
- Scripts y resultados en el scratchpad de la sesión (`combis/`, `combis/post/`, `combis/acciones/`, `combis/iva/`,
  `combis/pago-real/`, `combis/prod-vivo/`, `combis/regresion/`).
