---
date: 2026-12-01
session: Villoid acepta el permiso de descuentos; colas de products y orders (copia única por pod, tope en la DLQ)
participants: [angelo, claude]
status: live
---

# 1/12: Villoid acepta `read_discounts`; arreglos de las colas en QA

## Goal
Que Villoid acepte hoy el permiso de descuentos de su app y saber qué códigos suyos puede usar Vio. Antes, subir y
llevar a QA los dos arreglos de las colas que quedaban del 30/11.

## Done
- **Colas de products y orders, en QA (no en prod).** OK de Angelo: «súbelos, mergea tú y despliega en QA».
  - [products#76](https://github.com/vio-live/vio-products-microservice/pull/76), merge `6e383f2`:
    - **Una copia por pod.** `ListenerModule` declaraba otra vez `ProductBusConsumerService` y
      `ProductChannelUserService` en sus `providers`, así que había dos consumidores por pod, cada uno con sus
      receptores, su vigilante de feeds y su `consolidationQueued`. Por eso la importación de Boots del 1/12 a las
      04:13 encoló 4 copias de imágenes (2 pods × 2). Ahora solo `ProductModule` los provee, con
      `maxConcurrentCalls: 2`.
    - **Tope en la DLQ** (ver el PR de orders).
  - [orders#55](https://github.com/vio-live/vio-orders-microservice/pull/55), merge `7abce41`:
    - **Tope en la DLQ.** La cuenta viaja en `metadata.dlqRequeues` y a la tercera vuelta se descarta con un error en
      el log. En orders, sin el cuerpo, porque lleva los datos del comprador.
  - **Despliegue en QA:** runs 46629101748 y 46629112476 en verde (10:41–10:48 UTC). Pods nuevos sin errores; el
    `dist` del pod de products ya no declara el consumidor en `listener.module.js`; colas y DLQ de QA a 0.
  - **Lo que queda:** una copia por pod, no una por importación. El bus es Basic, sin deduplicación; dejarla en una
    exige una marca en `product_feed_run` (migración del kernel).
  - **Ojo:** el run de orders del 26/11 (`dc6666a`) salió en rojo por `exceeded its progress deadline`, aunque el pod
    acabó con la imagen `latest`.
- **Villoid ([journal del 26/11](../2026-11/2026-11-26-shopify-villoid-exportados-y-read-discounts.md)).**
  - **Antes de mandar el correo, comprobado en prod (solo lectura):** 166 productos (`findSearch/1323` con los
    filtros de listings); `coupons/list` con `missingScope: read_discounts`; app en `vio-sync-client-3r88r4gaf`
    (#142).
  - **El correo:** el texto noruego del 26/11, traducido al inglés a pedido de Angelo, con el link
    `admin.shopify.com/store/villoid/apps/vio-sync-6`. Lo mandó Angelo hacia las 12:05 UTC.
  - **13:22 UTC, aceptado.** Abrieron la app, aprobaron «View discounts» y `coupons/list` pasó a
    `missingScope: null`. A las 13:25 volvieron a entrar y navegaron sin errores ni cortes por tiempo. Angelo confirma
    que ya ven sus productos.
  - **No reinstalaron.** Desde las 12:00 UTC no llegó `app/uninstalled` ni hubo auth nueva de la app; solo esas
    aperturas.
  - **Sus códigos, recorridos enteros con `coupons/list`** (2.785 páginas de 10; el adaptador da 10 por página aunque
    `limit` sea 50):
    - 27.816 códigos, casi todos de Klaviyo, uno por cliente: 27.483 caducados, 173 gastados.
    - De los 160 activos, Vio no admite 145: 75 por clientes concretos, 48 de un uso por cliente, 14 de envío
      gratis, 3 de importe fijo, 2 de app, 2 sin productos en Vio y 1 por variante.
    - Los 15 que Vio admite son personales o internos: amigos y familia, VIP, inversores y dos de pruebas activos
      (`100 %` sin límite y `97 %`), avisados a Angelo.
    - Ninguno sirve para una campaña pública y no tienen un código «vio» (la búsqueda `search` funciona).

## Decisions
- Los arreglos de vio-shopify-sync se quedan en las apps de cliente; no se portan a `master` (Angelo, 1/12; byline en
  el journal del 26/11).
- A Villoid se le pide un código propio para Vio: porcentaje, para todos los clientes, sin «un uso por cliente».

## Blockers
- Villoid tiene que crear ese código.
- products#76 y orders#55 en prod: pendiente del OK de Angelo (sería un release por cherry-pick, como #75).

## Next session
- Cuando Daniel cree el código: buscarlo en el selector de la campaña, ponerlo y hacer la compra de prueba en prod
  (código y uso +1 en Shopify, Vipps cobra el neto) y cancelarla.
- En la próxima importación de feed en QA, comprobar en los logs que sale una sola copia de imágenes por pod.
