---
date: 2026-12-04
session: "Guardia sobre Alan: estrés de las promociones de Villoid en QA antes de prod (#495)"
participants: [angelo, claude, alan]
status: closed
---

# Guardia sobre Alan, 4/12

## Goal
Angelo (12:44 UTC): «Replit ya desplegó, compruébalo, y empieza a escuchar a Alan, que ya arrancó».

Alan prueba en QA la tarjeta [#495 BImWEHHa](https://trello.com/c/BImWEHHa), reescrita a las 12:29 UTC: lo de
Villoid en Vio, de punta a punta, antes de prod. Contexto y todo lo montado: [journal del día](2026-12-04-shopify-envio-gratis-y-codigo-visible.md).
Lo importante, por orden:
1. los pedidos llegan bien a su Shopify (`alan-test-supplier`, con los 25 productos de diciembre de Villoid);
2. las combinaciones son iguales que en villoid.no, sin contar el envío;
3. todos los escenarios: Vipps, carrito, ficha, estrés y cambios en vivo.

## Done
- **12:44 UTC, arranque:** QA arriba (`/health` 200). Alan no ha tocado Trello desde anoche (0 acciones desde las
  23:00 UTC del 3/12).
- **12:45 UTC, el artículo de Replit con la SDK 0.46.2**
  (https://mote-livsstil-hub-vio.replit.app/mote/shoppingtips/promo-test-desember-qa):
  - el bundle de Replit lleva `SDK_VERSION "0.46.2"`, y su chunk de componentes trae el carrito nuevo
    (`cart-summary`) y el envío gratis de la ficha (`free-shipping-note`);
  - las 25 tarjetas, de la 420306 a la 420330;
  - la cabecera ya es la de la SDK, con «t.o.m. 06.12» y «t.o.m. 09.12», como villoid.no (antes Replit pintaba
    la suya, con 07.12 y 10.12);
  - a 375 px: con la Levante Parka en el carrito, el resumen va debajo de los productos y Vipps queda fijo y
    último; «Dine rabatter» con ALLERFRAKT (−39 Kr, «Fjern») y lo que falta para EKSTRA25. La ficha de Livunn
    enseña «ALLERFRAKT · Gratis frakt» y «Gratis frakt» en la línea de envío.
- **12:44–14:48 UTC, sin rastro de Alan:** 0 acciones en Trello y 0 pedidos y checkouts en la base de QA. Hubo
  carritos nuevos hasta las 12:58 y luego nada; alguno era de la comprobación de las 12:45.
- **14:49–14:56 UTC, Alan cierra la lista 1 («Antes de empezar»), todo OK.**
  - 7 capturas y un comentario:
    - el carrito de la 0.46.2 con los totales debajo de los productos;
    - las 25 tarjetas, incluidas la 420325 y la 420326, revisadas en el inspector;
    - el stock en su Shopify;
    - la campaña 37 en el dashboard de QA.
  - En su primera captura no se ve el botón de Vipps. Es Safari de escritorio con la ventana recortada: reproducido
    a 820×1180, «Betal med Vipps» queda abajo del todo.
  - Stock de partida para comparar tras los pedidos: Livunn Cord Dress 249 (7 variantes), Levante Parka 44 (5),
    Enelin Sl Cardigan 112 (5).
  - Contestado en la tarjeta (14:56): que marque la lista 1 y siga con la 2. Después de cada pedido, en Shopify
    solo tiene que bajar la variante comprada, en la cantidad comprada. Cursor de la guardia en 14:56:34.
  - Apuntado para Replit, sin reporte de Alan: sus tarjetas ponen «Kr» en el precio rebajado y «kr» en los demás.
- **15:17 UTC, pedido A sin descuentos.** Alan: «No veo descuentos al hacer la compra». Livunn + Levante salió
  por 4 278 en vez de 3 208,50. Lo pagó igual para ver el flujo:
  - es el pedido 4791, creado en su Shopify (201) con las 2 líneas;
  - el stock bajó bien y los datos de Vipps son los suyos.
  - **Causa.** Sobre las 14:48 UTC Alan arrancó su propio `shopify app dev` de `vio-client-dev` y se quedó con
    el dev preview de la gemela en su tienda. Al recuperarlo, la CLI avisó de que le quitaba el dev preview a la
    cuenta de Alan. Lo arrancó con una config sin `read_markets`.
    - En la tienda de QA, PARTY25 y EKSTRA25 de Endless tienen el mercado `["norway"]`. Sin ese permiso,
      extensions no lo traduce a NO (`missing_scope:read_markets` → `markets_unresolved`).
    - Resultado: «2 live, 0 supported» de 14:51 a 15:14. El dashboard decía «Not applied: its markets can't be
      read».
    - Además, la sesión offline de la gemela se perdió y el token caducó a las 15:21: `unavailable:status_401`
      a las 15:22.
  - **Arreglo, 15:20–15:26 UTC:**
    - se rearrancó el `app dev` de la gemela (dev preview recuperado, `read_markets` auto-concedido);
    - se abrió la app en el admin de la tienda, que creó la sesión nueva;
    - se volvió a arrancar el bucle de tokens, que deja el token hasta las 16:23.
    - A las 15:26: «2 automatic discounts, 2 live, 2 supported». En el artículo, Livunn + Levante dan PARTY25
      −284,75, EKSTRA25 −784,75, ALLERFRAKT y total 3 208,50.
  - Contestado en la tarjeta (15:27): que pare su `app dev` y no lo vuelva a arrancar hoy, que repita el pedido A
    y que guarde el 4791 para la prueba de cancelar. Cursor en 15:27:06.
- **15:31–15:40 UTC, pedido A repetido, OK.** Vio 4792 = Shopify #1130:
  - las 2 líneas con su SKU, a 3 139 y 1 139;
  - descuento «PARTY25 + EKSTRA25» −1 069,50, como un solo código de pedido;
  - Helthjem a 0 y total 3 208,50;
  - `vio_shipping_discount: ALLERFRAKT -39.00 NOK` en los detalles del pedido;
  - en el dashboard de Vio, el mismo total, con las líneas ya rebajadas (2 354,25 y 854,25);
  - tras el fulfill, Vipps capturó 320850 (3 208,50).
  - Alan ejecutaba `shopify app dev` cada hora para arreglar el token. Contestado (15:41): no tiene que hacerlo,
    la gemela renueva el token sola; si algo huele a token, que avise en la tarjeta.
  - ~~Pendiente de comprobar el reparto por línea en un pedido mixto~~: resuelto con el B, más abajo. Ya estaba
    diseñado así en extensions (`shopifyOrderDiscount`).
  - Para la SDK, sin bloquear: la confirmación «Takk!» enseña las líneas ya rebajadas y luego resta otra vez
    «Kampanje (PARTY25/EKSTRA25)». El total está bien, pero parece que se resta dos veces. Además tacha 1 899 en
    Livunn, mientras el carrito tacha 1 139.
- **15:43 UTC, pedido B OK** (Vio 4793): 2 Enelin, en S y en XL, y una Mabelle; EKSTRA25 solo en las Enelin.
  - En el carrito, −79,75 por Enelin, total 877,50.
  - En Shopify:
    - las Enelin van a 239,25 con el descuento dentro de la línea, y la Mabelle a 399;
    - `discount_codes` EKSTRA25 con importe 0, solo para nombrarlo;
    - total 877,50 y nada pendiente.
  - Así es como está diseñado: si el descuento no cubre todas las líneas, va línea a línea para que Shopify no lo
    reparta; si las cubre todas por igual, va como descuento de pedido, como en el A. Contestado (15:45).
  - La confirmación «Takk!» vuelve a tachar el precio de catálogo (499) en las Enelin, y el carrito tacha 319.
- **15:48 UTC, pedido C OK** (Vio 4794): dos prendas sin promoción, la 420311 y la 420318.
  - En Shopify, a precio de catálogo; `discount_codes` ALLERFRAKT con importe 0; Helthjem a 0; total 2 498.
  - Sin promociones, ALLERFRAKT es el código del pedido. Con promociones va en `vio_shipping_discount`, como en
    A y B. Contestado (15:49).
- **16:24 UTC, pedido D OK** (Vio 4795): Francis Lace L-Svart, eligiendo Posten 29 en Vipps.
  - En Shopify: envío «Posten - Til postkasse…» a 0; ALLERFRAKT como código; total 1 679.
  - Contestado (16:25).
  - Ruido sin efecto: `asyncrefreshTokenIfApply … Could not find any entity of type "ShopifyConnection"` en cada
    `getShopInfo` con un token recién renovado. Busca la conexión por el token nuevo antes de guardarlo; el token
    queda bien igual.
- **16:27 UTC, pedido E: en Shopify queda el envío por cobrar** (Vio 4796 = Shopify #1134). Astrid Faux Fur Coat
  quitando ALLERFRAKT, Helthjem 39.
  - Alan lo dio por bueno. En Vio y en el pedido de Shopify, el total es 1 499 + 39 = 1 538.
  - Pero en Shopify el pago registrado es 1 499: quedan 39 pendientes y sale «Collect payment».
  - Vipps: el pago se crea por 149900 con envío dinámico. El envío se elige en Vipps y la captura
    (`captureFullPayment`) se lleva lo que quede por capturar en Vipps, así que al comprador se le cobran los 1 538.
    El descuadre es solo en Shopify.
  - **Causa, nuestra y de antes.** El servicio de órdenes manda `total_order_amount` con solo las líneas, sin el
    envío. Extensions, cuando las líneas van a precio de catálogo (sin líneas netas), mandaba la venta como ese total
    menos el descuento (y menos lo que el envío gratis le quita al envío).
    - En `master` (prod) es `total_order_amount - total_discount`, igual desde abril. Afecta a cualquier pedido de
      Shopify con envío pagado que no vaya por líneas netas. Sin comprobar todavía en la base de prod.
    - Los tests de extensions lo tapaban: daban el total con el envío dentro (747 = 698 + 49).
  - **Arreglo,** commit local `52212ea` en `fix/shopify-transaccion-con-envio` (extensions, sobre `develop`), sin
    subir.
    - La venta pasa a ser las líneas, menos el descuento, más la línea de envío tal como va a Shopify. Es la misma
      suma que hace Shopify para su total. Las líneas netas no cambian.
    - Fixtures corregidos a solo las líneas, y casos nuevos que reproducen el E.
    - Tests: 83 de 83 en verde. Con el código de antes fallan 16.
  - Abierto: el pedido 4796 tiene `price_amount` a null en la base de QA. Los anteriores con envío pagado lo tienen.
    Sin efecto visible; queda por mirar.
  - Contestado (16:34): es nuestro y lo arreglamos; cuando esté en QA, que repita el E. Mientras, que haga el
    fulfill del E y pegue el aggregate de Vipps: tiene que capturar 153800.
- **16:29 UTC, cancelación, OK:** Alan canceló el C (4794 = Shopify #1132) y no el 4791.
  - Shopify: cancelado y reembolsado 2 498. Vio: CANCELLED.
  - Vipps: CANCELLED por 249800. No estaba capturado, así que se libera la reserva.
  - Lista 2 cerrada entera. Cursor en 16:34:47.
- **16:49 UTC, Alan pregunta qué es «al øre».** Contestado (16:52): son los céntimos de la corona. El importe final de
  Vipps, ya con el envío elegido, tiene que ser el «Totalt» con decimales. El A (3 208,50) y el B (877,50) lo prueban.
  Lo marcó a las 16:51.
- **16:50 UTC, arreglo de la venta con envío en QA:** Angelo dio el OK («no tienes que pedirme autorización»).
  [extensions#82](https://github.com/vio-live/vio-extensions-microservice/pull/82) mergeado a `develop` (`94c6b9f`).
  - El run de CI/CD terminó bien. El pod nuevo `extensions-5dc79c6f67-vktfd` arrancó a las 16:56 con `saleAmount` en
    el `dist`, kernel 1.0.296 y logs de arranque limpios.
  - El artículo sigue enseñando PARTY25 y EKSTRA25. El monitor de promociones vigila ahora la etiqueta del deployment,
    no el nombre del pod.
  - Contestado (16:57): que repita el E. En Shopify, pagado 1 538 y nada pendiente; Vipps captura 153800.
- **Prod, solo lectura:** en 2026 hay 7 pedidos de Shopify con envío pagado, todos sin descuento, así que todos con la
  venta sin el envío.
  - 4 de Dignity Collect, de octubre (4126 a 4129, envío 59). Los dos vivos son el 4128 y el 4129, COMPLETED: en su
    Shopify deberían salir con 59 por cobrar cada uno, salvo que la tienda los marcara como pagados a mano.
  - 3 de Villoid, de noviembre (4131, 4132 y 4140, envío 29), cancelados o reembolsados.
  - El dinero está bien en los 7. Vipps capturó, canceló o reembolsó siempre el total con el envío: el 4128 capturó
    65800 y el 4132 reembolsó 122800. El descuadre es solo en el libro de Shopify.

- **16:57 UTC, pedido 4797, el primero tras el arreglo, OK.** Francis Lace XL con Helthjem gratis: venta 1 679,
  envío 0 y ALLERFRAKT como código.
- **17:02 UTC, Alan: «Totalt fra 1 708» con ALLERFRAKT.** Fallo de presentación de la SDK.
  - Con Francis Lace (Posten 29 y Helthjem 39, sin envío elegido), el carrito enseñaba «ALLERFRAKT −29» y «Du sparer
    29», pero «Totalt fra 1 708». Se cobró 1 679.
  - Causa: la SDK no aplicaba el envío gratis a un precio «fra». Pero shopcart, antes de elegir envío, lo calcula
    contra la tarifa más barata, y ese es el `amount` que manda.
  - Arreglo: [vio-web-sdk#190](https://github.com/vio-live/vio-web-sdk/pull/190) mergeado. Ahora sale «fra 29 Kr»
    tachado con «Gratis (ALLERFRAKT)», y «Totalt fra 1 679 Kr».
  - Release 0.46.3 ([#191](https://github.com/vio-live/vio-web-sdk/pull/191)), compilada en
    `~/vio-commerce/worktrees/sdk-publish-0463`. Falta que Angelo la publique en npm y que Replit la despliegue.
  - El test `vio-cart.stepper` ya fallaba en local sin el cambio. Queda apuntado para mirarlo.
  - Contestado (17:05).
- **17:08 UTC, lista 3: lo que enseña Vipps, OK.**
  - Antes de pagar y en el recibo de Vipps sale el comercio («NewCo AS Test MSN», el de pruebas de Vipps; en prod, el
    de Vio) y el texto del pedido, sin líneas ni descuentos.
  - Es lo esperado: a Vipps solo le mandamos el importe y el texto. Mandarle el detalle del pedido para que lo enseñe
    con los descuentos sería una mejora; no bloquea nada.
  - Su pedido del Idun Sparkle Dress (1 499, recogida en punto) llegó bien a Shopify: venta 1 499, envío a 0,
    ALLERFRAKT. Contestado (17:09).
- **17:11 UTC, cancelar en Vipps y volver, OK** (web y móvil): el carrito sigue entero y no hay pedido. Comprobado en
  la base: el último pedido sigue siendo el 4798.
- **17:13 UTC, la 0.46.3 la publica Alan:** Angelo, «él tiene token para publicar». Se le pidió en la tarjeta con el
  commit `95b1df7` y los comandos.
- **17:25 UTC, pago de Vipps caducado, OK:** caduca a los 6 min 14 s (límite de Vipps). Con «Go back» vuelve al
  carrito como estaba, y no hay pedidos desde las 17:10. Contestado (17:26).
- **17:38 UTC, la publicación de la 0.46.3 no sale, y queda un token de npm expuesto.**
  - `npm publish` hizo el build y el tarball bien, pero se paró pidiendo autenticarse en el navegador como la cuenta
    `vio-` (la dueña del scope), y Alan no entra con esa cuenta.
  - Para que lo publicara yo, Alan subió su `.npmrc` con el token al blob `others/.npmrc` de `containerqasc`. Responde
    200 sin autenticar, así que es público desde las 17:37 UTC.
  - No se usó la credencial ni se descargó el fichero; solo se miraron las cabeceras.
  - Contestado (17:39): que borre el blob, quite el enlace de su comentario y corte el `npm publish`.
  - Angelo tiene que revocar el token y emitir otro.
  - 17:44 UTC: el blob ya da 404 (Alan lo borró). Estuvo público unos 7 minutos. Hay que revocar el token igual.
- **17:47 UTC, Vipps con una dirección de Suecia, OK:** no hay envíos fuera de Noruega, así que no devolvemos opciones
  y Vipps no deja seguir («The business can't ship to this address»). Contestado (17:49).
- **18:03 UTC, Alan: la Hennie (420306) enseña 839 en la tarjeta y cobra 1 119 con una unidad.**
  - El cobro está bien. EKSTRA25 pide 2 prendas y un total de al menos 699 kr. Con una unidad no aplica, y el carrito
    lo dice: AddItem trae la pista con `items_missing: 1`. Con 2 unidades sale −559,50 y un total de 1 678,50.
  - En villoid.no, mirado a las 18:07 UTC con la misma chaqueta:
    - la ficha enseña 839 kr y «Rabatten din på 25% ekstra er aktivert · Gjelder ved kjøp av 2 varer over 699kr
      totalt», igual que nuestra ficha (SDK 0.46.2);
    - las tarjetas (colección de la app de búsqueda, búsqueda y «You may also like» del tema) enseñan la insignia
      EKSTRA25 con 1 119 kr (−30 % y −13 %). Las nuestras enseñan 839 (−48 % y −34 %).
  - Es una diferencia de la tarjeta frente a villoid.no. El ADR-0046 dice «precio de promoción en tarjeta y ficha», y
    salió de leer el tema, pero la web hoy no lo hace en las tarjetas. Angelo (18:11): «Ya lo haremos». Queda
    para más adelante y no se toca ahora.
  - Contestado (18:09): el cobro está bien y la tarjeta la reviso yo. Que siga con la lista 3.
  - **Corrección (19:22 UTC):** villoid.no enseña dos precios según la página. En la página de cada promoción
    (`/collections/ekstra25` y `/collections/party25`, con «Rabattkoden din er aktivert» y «Prisene som vises er
    inkludert rabattkoden»), las tarjetas llevan el precio con la promoción: la Hennie sale a 839 kr. Solo los
    listados generales (búsqueda, marca, recomendaciones) enseñan 1 119. El artículo hace de página de campaña, así
    que la tarjeta está bien y el ADR-0046 vale. Lo único que falta es la frase «Prisene som vises er inkludert
    rabattkoden». Lo vio Alan con una captura de la página de PARTY25. Corregido en la tarjeta (19:22).
- **19:25–19:29 UTC, lista 4: porcentajes de dos tarjetas, OK.** Alan comprobaba con la calculadora el «−50 %» de
  la Astrid Faux Fur Coat (1 499 frente a 2 999) y el «−48 %» de la Isabella Wool Maxi Coat (EKSTRA25: 3 149 × 0,75 =
  2 361,75, frente a 4 499 −47,5 % y frente a 3 374 −30 %). Las dos coinciden con la ficha de villoid.no.
  Contestado (19:31) con las cuentas.
- **19:34 UTC, Alan: en villoid.no el «−n %» va en otro color.** Lo va en el rojo del precio (rgb(196, 0, 0) en la
  ficha y en las tarjetas). En la SDK salía gris.
  - Arreglado: [vio-web-sdk#192](https://github.com/vio-live/vio-web-sdk/pull/192), `.price-ref-off` con
    `--vio-promo-price-color`. Comprobado en local contra QA (campaña 37).
  - Release 0.46.4: [vio-web-sdk#193](https://github.com/vio-live/vio-web-sdk/pull/193), commit `90c25c8`, build
    en `~/vio-commerce/worktrees/sdk-publish-0464`. Lleva también lo de la 0.46.3, que ya no se publica.
  - Contestado (19:37): que marque las tarjetas y siga con la ficha.
- **19:38 UTC, lista 4: ficha OK** (Idun sin «ekstra», Levante con «ekstra», Astrid sin aviso).
- **Insignias sin los colores de Villoid (visto en su captura de la Levante).** villoid.no: PARTY25 #74373f con
  texto blanco, EKSTRA25 #e09ea5 con texto negro. El artículo: las dos en #9a0808 con texto blanco. La causa es el CSS de
  Replit: `.vio-promo-badge, ::part(promotion-badge) { background: rgb(154, 8, 8) !important; color: #fff !important }`,
  que pinta sus tarjetas y pisa la insignia de la SDK en la ficha. Contestado (19:39): que desmarque el punto de las
  tarjetas, con un prompt para Replit (quitar los colores del `!important`, usar `promotion.badge` en sus tarjetas y
  `--vio-promo-price-color: #c40000`, el rojo de villoid.no).
- **19:42–19:52 UTC, lista 4: carritos de referencia.** Con captura y al øre: (b) Livunn + Astrid, total
  2 353,25; (c) Livunn + Bessie, −284,75 y −279,75, total 1 693,50; (d) Enelin + Mabelle, −79,75, total 638,25; (e) 2
  Enelin, sin descuento y «Handle for 61 Kr til…». (a) y (f) los marcó sin captura. Contestado (19:54): que pase
  esas dos capturas y siga con las 10 combinaciones.
  - 19:55: capturas de (a), la Livunn sola, con la pista de PARTY25 y total 1 139, y de (f), 2 Harvey sin promoción, con
    total 4 198. Los 6 quedan con evidencia. Contestado (19:57).
- **19:59–20:07 UTC, lista 4: las 10 combinaciones (13 capturas), OK.** Todas al øre, y con las mismas promociones
  que villoid.no, mirado producto a producto en sus colecciones `ekstra25` y `party25`. El bolso Dalliea (rebajado,
  959), las orejeras y la Francis Lace no están en ninguna. Entre ellas:
  - por debajo y por encima de 699: 2 Enelin, 638, sin descuento y «Handle for 61 Kr til…»; 3 Enelin, 957, EKSTRA25
    −239,25, total 717,75;
  - las dos promociones a la vez: −329,75 y −279,75, total 4 186,50;
  - la Slfgabriella sola (649): «Legg til én vare til for minst 50 Kr», con tres sugerencias de EKSTRA25.
  - Contrastado con la base de QA (carrito `d7980c22`) y con `POST /promotions/eligibility` de extensions: solo la
    Ingali entra en PARTY25 entre la Ingali, las orejeras y el bolso.
  - Con la Francis Lace, «Frakt fra 39 Kr» sumado al total con ALLERFRAKT en −39: el fallo de las 17:02, arreglado
    en #190 y pendiente de publicar con la 0.46.4.
  - **Diferencia nueva con villoid.no, sin tocar:** en el carrito de la SDK, las líneas con promoción enseñan el
    precio por unidad y las demás el total de la línea (orejeras ×2: 2 798). villoid.no pone el precio por unidad en
    todas, en el desplegable y en `/cart`. Se miró metiendo 2 orejeras y 2 Ingali en un carrito de villoid.no, vaciado
    después.
  - **Otra, que Alan no reportó:** la SDK enseña la variante como «40-Svart-26-4». El desplegable de villoid.no pone
    solo «Størrelse: 40», y `/cart` «Size: 40 · Farge: Svart». Ninguno de los dos enseña la temporada («Season»,
    26-4).
  - Contestado (20:09): las 13 bien, lo del envío ya está arreglado, y lo del precio por línea lo apunto yo. La lista
    4 está completa; sigue con la 5.
- **20:12 UTC, lista 5: Livunn + Levante, OK.** −284,75 y −784,75 (1 069,50), total 3 208,50, «Du sparer» 1 108,50
  con el envío. El título «Dine rabatter» no sale: el artículo lo oculta con
  `vio-cart::part(discount-list-heading) { display: none }`. villoid.no tampoco lo tiene, así que se deja. Contestado
  (20:12).
- **20:14–20:15 UTC, lista 5: Astrid sola y «Fjern» en ALLERFRAKT, OK.** Astrid: solo ALLERFRAKT y total 1 499. Con
  «Fjern»: sale el campo «Rabattkode», envío 39 y total 1 538. Al recargar, ALLERFRAKT vuelve sola. Es lo que hace
  la SDK (`removeDiscountCode`: ningún código «for the rest of this page load»): al recargar, la campaña lo vuelve a
  poner, salvo que el carrito ya tenga otro código. Contestado (20:16).
- **20:17–20:18 UTC, lista 5: subir y bajar cantidades, OK.** 11 Bessie: −3 077,25, total 9 231,75. 1 Bessie: sin
  descuento y «Legg til én vare til…». Bessie + Hennie: −279,75 en cada una, total 1 678,50. Contestado (20:19).
- **20:23–20:35 UTC, lista 5: redondeo y cobro con øre, OK.** Livunn (854,25) + Cordelia (674,25): Vipps pide
  1 528,50. 3 Jessie: 6 747,75 en el carrito y en Vipps. Alan creía no haber probado el 854,25: está en ese
  carrito. Los dos pagos se completaron: pedidos 4799 (1 528,50) y 4800 (6 747,75) en QA, envío 0, al øre.
  - Ficha y envío gratis: lo marcó con capturas del carrito, no de la ficha. Contestado (20:35): que pase la ficha
    con el carrito vacío y la ficha después de añadir una prenda.
- **20:38–20:41 UTC, lista 5: móvil, OK** (iPhone, Safari). Productos a la vista al abrir, totales y promesas al
  bajar, «Betal med Vipps» fijo encima de la barra. Idun + Cordelia: −599,50, total 1 798,50.
  - Entre las sugerencias de PARTY25 salen «Silkeskjerf (QA)» y «Ullgenser krem (QA)» (420303 y 420304). Son los
    productos «(QA)» de la tienda de pruebas, que siguen en el canal 529 y en la colección PARTY25 desde el 3/12. Es
    cosa del entorno de QA, no de la SDK: en prod el canal de Villoid solo tiene sus productos. Contestado (20:42).
- **20:43 UTC, lista 5: solo Vipps, OK.** En la ficha, «Kjøp nå med Vipps»; en el carrito, «Betal med Vipps». Su
  captura de la ficha de la Levante cubre la mitad «después de añadir» del punto de la ficha; falta la ficha con el
  carrito vacío.
  - La ficha de la SDK enseña los selectores «COLOR: SVART» y «SEASON: 26-4», con una sola opción cada uno. La de
    villoid.no solo «Velg størrelse». Va con la decisión de qué opciones de la variante enseñar. Contestado (20:45).
- **20:46–20:49 UTC, lista 6: carrito grande, OK salvo las cantidades.** 10 líneas de los tres grupos, todas a 1:
  PARTY25 −1 806,50, EKSTRA25 −1 251,50, total 12 632. Pedido 4801 en QA y #1139 en Shopify, pagado 12 632,00, con
  el descuento de cada línea en sus propiedades y ALLERFRAKT en `vio_shipping_discount`.
  - Sin cantidades de 3 a 5. En vez de repetirlo, se le pidió la captura en Shopify del 4800 (3 Jessie: 2 249,25 × 3).
  - En el «Takk!» se ven la doble resta de las «Kampanje» y el tachado del precio de antes de la rebaja de la tienda.
    Ya estaba apuntado para la SDK. Contestado (20:51).
- **20:51–20:55 UTC, lista 5: ficha con el carrito vacío, OK.** Livunn a 854 con PARTY25, sin el bloque de
  ALLERFRAKT y con «Frakt fra 39 Kr · 14 dagers angrerett». Con la de la Levante (20:43), el punto de la ficha queda
  con evidencia y la lista 5, completa.
- **20:55 UTC, lista 6: clics rápidos, OK.** Alan: varios clics en «Legg i handlekurv» sin problema, y «Fjern» y el
  botón de Vipps se bloquean tras el primer clic. Comprobado en QA:
  - ningún carrito tocado desde las 20:30 tiene dos líneas activas del mismo producto y variante;
  - un solo checkout de Vipps (`attempt: 1`, sin referencias anteriores) y un solo pedido, el 4802: 1 139 con el
    envío a 0 por ALLERFRAKT;
  - en `shopcart`, todas las respuestas HTTP de los últimos 40 min son 200 o 201.
  - Le sigue faltando la captura del 4800 en Shopify. Contestado (20:57); siguiente punto, dos pestañas.
- **20:58 UTC, lista 6: dos pestañas, OK.** Añadir, cambiar cantidad y quitar se ven en la otra pestaña al
  recargar; sus dos capturas, iguales (Isabella 3 149, ALLERFRAKT, aviso de EKSTRA25). En QA, un solo carrito
  (`8aa8332c`) para las dos pestañas: la Isabella entró a las 20:57:19 y se borró a las 20:58:18. Contestado (20:59);
  siguiente punto, recarga a mitad.
- **21:03 UTC, lista 6: recarga a mitad, OK.** Carrito Levante + Hennie (`01ad8d0f`): checkout de Vipps `124b6181`
  en `CANCEL`/`ABORTED`, sin pedido, las dos líneas siguen; su captura al volver: EKSTRA25 −784,75 y −279,75, total
  3 193,50. (Antes pagó un Livunn + Cordelia: pedido 4803, 1 528,50, como el 4799.)
  - **Hallazgo nuestro: al volver de Vipps el código sale «allerfrakt» en minúsculas.** En `shopcart` el
    `discount_code` del carrito pasa de `ALLERFRAKT` a `allerfrakt` justo al pagar o cancelar; pasa desde las 15:08 en
    todos los carritos que llegan al checkout (14 hoy), pero solo se ve si el carrito sobrevive (cancelar en Vipps).
    Causa: el puntero del carrito guarda el código en minúsculas (`woocommerce:allerfrakt`, por diseño), antes de un
    pago `storeCouponDiscounts` pregunta otra vez a la tienda con ese código, y `extensions` contestaba con el código tal
    como se le preguntó (Shopify lo encuentra sin mirar mayúsculas). Ningún importe cambia.
  - Arreglo: vio-extensions-microservice
    [#83](https://github.com/vio-live/vio-extensions-microservice/pull/83) (`shopifyCodeOfAnswer`: el código como lo
    escribe la tienda si es el preguntado; si el primer código de la tienda es otro, el preguntado). Mergeado a
    develop a las 21:16 para QA. Contestado (21:05): que no lo reporte, se le avisa para repetirlo.
  - 21:20: desplegado en QA (pod `extensions-84d64f6fbd`). Comprobado en el pod: `/coupons/resolve` de 1340 con
    `allerfrakt` contesta `ALLERFRAKT` (antes, `allerfrakt`). Falta la vuelta de Alan: cancelar en Vipps y volver.
- **21:22 UTC, lista 6: red lenta y móviles, OK con lo que usó.** iPhone real, Safari, 4G a media antena: fluido.
  Android: Chrome de escritorio emulando un Pixel 9 en 3G, no un Android de verdad: más lento (imágenes,
  sugerencias y descuento tardan en pintarse; una captura con la ficha aún vacía), pero nada a medias. Sus cifras
  cuadran (Livunn + Cordelia −509,50; Livunn sola 1 139). Contestado (21:23): queda apuntado que el Android fue
  emulado; siguiente punto, 5 pagos seguidos, el primero con la vuelta de Vipps cancelada para ver «ALLERFRAKT».
- **21:24–21:28 UTC, lista 6: 5 pagos seguidos, OK.** Pedidos de Vio 4804–4808 = Shopify #1142–#1146, uno a uno y
  con el mismo total (2 248,50; 4 716,00; 1 958,25; 2 518,25; 2 273,25), también en el dashboard. Cada uno, un solo
  checkout de Vipps (`attempt: 1`, sin referencias anteriores); ningún duplicado.
  - Con extensions #83 en QA: en `shopcart`, 0 respuestas con `allerfrakt` y 74 con `ALLERFRAKT` desde las 21:20,
    con los 5 carritos pasando por el pago (antes del arreglo, cada carrito pagado cambiaba a minúsculas ahí).
  - No hizo la vuelta de cancelar en Vipps (ningún checkout cancelado desde las 21:20). Contestado (21:30): que la
    haga con captura, y siguiente punto, consola limpia.
  - Nota del dashboard, no de Alan: el 4804 (una línea, 2 Idun) sale «0/1 shipped», cuenta líneas; Shopify dice
    «2 items».
- **21:32 UTC, lista 6: consola limpia, OK con base escrita.** Su captura (Safari de escritorio, ventana privada)
  empieza a las 21:31 UTC, al borrar la consola: ningún error rojo; lo anterior, por su palabra. Carrito de la
  captura: PARTY25 −1 319,25, total 3 957,75.
  - En la captura, «Prevented https://mote-livsstil-hub-vio.replit.app/… from accessing QueryParameters» ×47: la
    protección de la navegación privada de Safari. La SDK lee `vio_payment`, `vio_method` y `checkout_id` de
    `window.location.search` al volver de Vipps (`vio-checkout.ts`, `checkReturnPaymentStatus`): si Safari se los
    oculta, la vuelta en ventana privada podría no enseñar el «Takk!». No probado aún. Contestado (21:33): en la
    misma ventana privada, cancelar en Vipps y volver (de paso, la vuelta pendiente de «ALLERFRAKT») y luego pagar y
    volver, con captura y consola.
- **21:34 UTC, lista 7: promociones de la campaña 37, OK.** El dashboard enseña PARTY25 y EKSTRA25 al 25 %, 2–80
  prendas, mínimo 699 kr, NO, hasta 06.12 y 09.12, con «Applies»; el párrafo del artículo, las mismas fechas.
  Coincide con `/promotions/live` de 1340 en QA (fin 07.12 01:00Z y 10.12 00:30Z, que la regla de Oslo − 6 h deja en
  06.12 y 09.12). No hizo antes la prueba de la ventana privada: contestado (21:35) que la haga antes de seguir.
- **21:38 UTC, lista 7: código de la campaña visible u oculto, a medias.** Con «Show the code to shoppers» apagado, un
  carrito nuevo enseña «Kampanjekode · Gratis frakt» sin el nombre; en QA `show_code = 1` otra vez a las 21:37:51.
  Faltan la ficha con el código apagado y el carrito con «ALLERFRAKT» tras encenderlo. Contestado (21:40): esas dos
  capturas, y que haga antes la prueba de la ventana privada (ningún checkout desde las 21:28).
- **21:37 UTC, extensions a prod con el OK de Angelo («continua subiendo»).** Prod tenía el mismo fallo (shopcart
  `main` vuelve a preguntar con el puntero en minúsculas antes de pagar; extensions `master` devolvía el código
  preguntado). develop lleva #80–#82 sin publicar, así que release solo con el arreglo:
  [#84](https://github.com/vio-live/vio-extensions-microservice/pull/84), cherry-pick de #83 sobre `master` sin la
  parte de envío gratis (`master` no tiene cupones de envío gratis). 120 pruebas, `tsc` y lint en verde. Mergeado
  21:37; en prod a las 21:43 (pods `extensions-696b579c8d-*`, los dos con `shopifyCodeOfAnswer` en `dist`, arranque
  limpio, 0 errores). No se llamó a `/coupons/resolve` en prod para no tocar la tienda de ninguna marca.
- **21:43 UTC, lista 7: interruptores de la campaña, a medias.** «Apply brand promotions» apagado: tarjetas sin insignia
  ni precio de promoción (Livunn 1 139, la rebaja de la tienda). «Campaign banner» apagado: fuera las insignias de la
  foto, la cuenta atrás y el párrafo de fechas. En QA, `surface_campaign_promotion_settings` de 37/1340 vuelve a
  promociones 1, banner 1, `price_display = inherit` (21:41:55). Pero en su captura «todo apagado» siguen
  «Opprinnelig» y «Siste laveste pris»: o no puso «Price before/after» en «Off», o no se aplicó. Contestado (21:44):
  que lo diga, o que lo ponga en «Off» con captura de tarjetas y ficha.
  - Para Replit, sin decírselo aún a Alan: en sus tarjetas el precio sin rebaja sale «1499 kr» (sin separador, «kr»
    en minúscula) y el rebajado «1 139 Kr». Mirar el formato de villoid.no antes de pedir nada.
- **21:50 UTC, lista 7, punto 4: PARTY25 al 30 % en Endless y vuelta al 25 %. Pasa.** Comprobado:
  - el metafield de Endless en su tienda de QA estaba a 30 y a las 21:50:53 ya estaba otra vez a 25;
  - capturas: cabecera «−30 % · PARTY25»;
  - carrito de 2 Idun: 2 998 − 899,40, ALLERFRAKT −39, total 2 098,60, todo al øre; la línea a 1 049,30 por unidad;
  - ficha de la Cordelia: 629 Kr (899 × 0,70), «Opprinnelig 1 499 −58 %», «Siste laveste pris 899 −30 %» y el aviso
    «30 % ekstra».

  La vuelta a −25 % en el artículo no está capturada: se le pidió (21:51) que salga una insignia de PARTY25 en las
  capturas del punto 5. Recordados los pendientes: «Price before/after» en «Off», ventana privada de Safari, las dos
  capturas del código oculto y el pedido 4800 en Shopify.
- **21:56 UTC, lista 7, punto 5: EKSTRA25 desactivada y reactivada. Pasa, pero se perdió su fecha de fin.**
  - En QA, a las 21:54:29 «1 automatic discounts, 1 live». En sus capturas, la cabecera solo con «−25 % · PARTY25»
    (también cierra la vuelta a −25 % del punto 4), y las chaquetas sin EKSTRA25, con el precio de la tienda.
  - A las 21:57, en Shopify EKSTRA25 (`1629398532254`) está `ACTIVE` otra vez, pero con `endsAt: null`. Antes
    acababa el 10/12 a las 00:30 UTC. Desactivar y reactivar en Shopify borra la fecha de fin.
  - La SDK lo trata como promoción sin final (`openEnded` en `core/promotions.ts`): sigue viva y la cabecera no
    pone «t.o.m.».
  - Contestado (21:58): que le vuelva a poner el final, el 9/12 a las 19:30 (la tienda de QA está en
    `America/New_York`), y mande una captura de la cabecera. Después, la lista 8.
  - Para prod: si Villoid desactiva y reactiva una promoción, pierde la fecha de fin y el artículo la enseña sin
    final. Es así en Shopify, no es nuestro.
- **22:02 UTC, Alan: fin de EKSTRA25 puesto, pero en la hora equivocada.** En su captura de Endless puso
  2026-12-10 00:30 en la hora de la tienda (EST): son las 05:30 UTC del 10/12, cinco horas más tarde que en Villoid, y la
  cabecera diría «t.o.m. 10.12». Contestado (22:04): que lo ponga el 2026-12-09 a las 19:30 EST, y que la captura de la
  cabecera y los pendientes quedan para cuando QA vuelva. Sin comprobar en Shopify: la consulta va por el pod de QA.
- **22:00 UTC, QA apagado.** `kubectl` contestaba a las 21:57:13 y a las 22:02:56 ya no resolvía el API del clúster;
  `/health` en 000 a las 22:03. Es la tercera vez esta semana (1/12, 3/12, 4/12) que se apaga a las 22:00 UTC, no a las
  23:00 que decía el playbook: corregido allí.
- **22:08 UTC, Alan, ya con la guardia cerrada (leído el 5/12):** dos capturas.
  - Pedido 4800 en Shopify (#1138): 3 Jessie a 2 999, PARTY25 −2 249,25, envío 0 con `vio_shipping_discount`
    ALLERFRAKT −39, total 6 747,75. Igual que en QA, al øre.
  - Fin de EKSTRA25 corregido a 2026-12-09 19:30 EST (00:30 UTC del 10/12). Visto solo en su captura: con QA apagado
    no se puede consultar Shopify.
  - Sin contestar en la tarjeta todavía; el cursor sigue en 22:04:11.
- **22:05 UTC, guardia cerrada.** Bucle parado, y también los dos monitores, el túnel, el `shopify app dev` de la app
  gemela y el bucle de tokens. Cursor en 22:04:11.
- **18:11 UTC, Alan: un carrito de las 14:54 UTC con 2 Hennie sin EKSTRA25** (total 2 238, solo ALLERFRAKT).
  - Comprobado en la base: el carrito `2f261bcd` tenía la primera Hennie desde las 14:37 UTC y la segunda desde las
    14:53:45 UTC. Cae dentro de «2 live, 0 supported» (14:51–15:14 UTC), la caída que provocó su `shopify app dev`.
  - Desde el arreglo de las 15:26 funciona: en su prueba de las 18:03 salió EKSTRA25 −559,50 con 2 unidades.
  - Contestado (18:15): que repita el mismo carrito si quiere cerrarlo (total 1 678,50) y que no arranque
    `shopify app dev` hoy.
- **18:36 UTC, Alan: el artículo pone «PARTY25 (t.o.m. 07.12) og EKSTRA25 (t.o.m. 10.12)», y villoid.no 06.12 y
  09.12.** Es un párrafo propio de Replit (`p.container` debajo de la imagen y la cuenta atrás), lo que quedó de su
  cabecera antigua. La cabecera de la SDK del mismo artículo ya dice 06.12 y 09.12. Contestado (18:37): que lo apunte
  para Replit, que quite el párrafo o use las fechas de la SDK.
  - 18:40: a petición suya, se le dejó en la tarjeta el prompt para Replit (quitar el párrafo; si quieren texto propio,
    la regla de la SDK: fecha de Oslo de `endsAt` menos 6 h). Lo comprobaré cuando Replit lo despliegue.
  - 19:16: Replit lo desplegó y Alan marcó el punto de la cabecera. Comprobado a las 19:18: el párrafo dice «t.o.m.
    06.12» y «t.o.m. 09.12», como la SDK y villoid.no. Contestado (19:19).
- **Vigilante de promociones:** con `kubectl logs -l …` sale solo la cola de 10 líneas por contenedor, así que desde
  las 16:56 no veía nada. Mirado en el pod: «2 live, 2 supported» cada 6 min, sin caídas. Rearmado con `--tail=-1`.

## Decisions
- Angelo, 4/12: los arreglos de la guardia van a QA sin pedirle autorización. A prod, con su OK.

## Blockers
- Ninguno en QA. El arreglo de la venta con envío falta en prod: va con el próximo lote de prod.

## Next session
- Alan, en la #495, cuando QA esté encendido:
  - captura de la cabecera con «t.o.m. 09.12» (el fin de EKSTRA25 ya lo corrigió a las 22:08);
  - la ventana privada de Safari (cancelar en Vipps y volver; luego pagar y volver);
  - las dos capturas del código oculto;
  - «Price before/after» en «Off»;
  - después, la lista 8 (Go/No-Go).
- PARTY25 de su tienda acaba, como la de Villoid, el 7/12 a las 01:00 UTC: el lunes ya no estará viva. Decidir con
  Angelo si se alarga en la tienda de prueba o se aprovecha para probar que desaparece sola al acabar.
- Replit: formato del precio sin rebaja en sus tarjetas («1499 kr» frente a «1 139 Kr»). Mirar villoid.no antes de
  pedir nada.
- SDK: decir «Prisene som vises er inkludert rabattkoden» junto a la cabecera de promociones, como las páginas de
  promoción de villoid.no.
- Publicar la 0.46.4 desde `90c25c8` (cuenta `vio-` de npm) y subir Replit a ella. Las fechas del párrafo ya están
  bien.
- Replit: insignias con los colores de cada promoción y precio en #c40000 (prompt en la #495, 19:39). Comprobar al desplegar.
- SDK, a decidir con Angelo (cambia el carrito de todas las marcas): precio por unidad también en las líneas sin
  promoción, como villoid.no; y qué opciones de la variante se enseñan, en el carrito y en los selectores de la ficha
  (villoid.no: solo la talla en el desplegable y en la ficha, nunca la temporada).
- SDK, confirmación «Takk!»: las líneas salen ya rebajadas y debajo se restan otra vez las «Kampanje» (el total sí
  está bien), y se tacha el precio de antes de la rebaja de la tienda en vez del de antes de la promoción, como hace
  el carrito.
