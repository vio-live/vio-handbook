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
| Carritos en lote por la API de la SDK: sueltos, parejas, cantidades, mezclas | 575 | Con ≤80 unidades por promoción, todos cuadran al øre |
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
- Ningún arreglo aplicado todavía: se proponen a Angelo (abajo).

## Blockers
- Las pistas de villoid.no no se han comparado: solo salen en el carrito, no en el checkout.
- 699 kr exactos no se pueden montar con estos precios.

## Next session
- Arreglos propuestos a Angelo, pendientes de su elección:
  - robustez en shopcart y extensions: juntar lecturas iguales, que la copia de respaldo dure más que la caché y
    una espera más corta tras un fallo;
  - total del pago sacado de las mismas líneas;
  - validar cantidad y variante en `AddItem`;
  - bloquear el carrito mientras haya un pago abierto, y un bloqueo por carrito en el checkout como el de Kustom;
  - tope de 80 por promoción como villoid.no (shopcart, SDK, líneas en parte);
  - forma de los pedidos en Shopify (títulos por promoción, IVA).
- Decisiones de negocio:
  - ¿30 por línea?
  - ¿Copiar el corte de 21 líneas? Mi recomendación: no.
- PARTY25 de la tienda de prueba acaba el 7/12 a las 01:00 UTC.
- Scripts y resultados en el scratchpad de la sesión (`combis/`). No se ha hecho commit en ningún repo de código.
