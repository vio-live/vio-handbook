---
date: 2026-12-01
session: guardia sobre Alan (QA)
participants: [angelo, claude]
status: live
---

# Guardia sobre Alan, 1/12

## Goal
Seguir lo que Alan reporta en Trello hoy, verificarlo y contestarle. Cola: [S8MLhT5c](https://trello.com/c/S8MLhT5c)
(imágenes: C3, E, F) y [KSIF4mm8](https://trello.com/c/KSIF4mm8) (Vio Sync en la demo, 18/19, pendiente de que
Angelo decida si se cierra sin «Cancel»).

## Done
- **La guardia arrancó tarde, a las 13:10 UTC.** Alan había escrito desde las 12:34 sin respuesta; Angelo lo avisó.
- **12:37–12:47 UTC, S8MLhT5c bloque D (API en QA), 4/4.** Revisado en sus capturas: una imagen nuestra (420295)
  trae las seis direcciones de `sizes`; una que no es nuestra trae `sizes: null` con su `url`; la consulta sin
  `sizes` responde como antes.
- **13:01 UTC, Alan prueba el bloque E en una página de Vev y ve `…large.jpg`.** Es lo esperado: el repo `vev`
  lleva su propia copia de la SDK (`vio-sdk/`, 0.40.1, última del 17/11) y `card-view.tsx` pinta
  `primaryImageUrl()`, o sea la `url`. Vev todavía no usa `imageSources`; es trabajo aparte.
  - 13:09 UTC, respuesta a Alan: el bloque E se hace con la página de ejemplo de `vio-web-sdk` (`main` = 0.44.1,
    `npm run dev`, `?env=testing`). Lista E y descripción de la tarjeta corregidas para decirlo.
  - Otra sesión (la de `vio-backend`, la de la SDK) ya había adaptado los puntos de E a la 0.44.1 a las 12:46 UTC; al
    editar pisé el texto de E1 y lo restauré tal cual.
- **13:33 UTC, E1 tildado por Alan** en la página de ejemplo de `vio-web-sdk`: la captura (Elementos) muestra la
  tarjeta de 420296 con `…medium.webp`. Falta la prueba de que se baja una sola vez (pestaña Red), que es justo lo que
  arregló la 0.44.1; 13:37 UTC, pedida.
- **13:44 UTC, E2 tildado por Alan** (imagen de la tienda, carga la de siempre). Bien; confirmado a las 13:51.
  - Su captura saca otra cosa: en QA, 6 productos `NATIVE` de la cuenta 1342 (prueba de Boots; 416027, 416028, 416031,
    416032, 416034 y 416096, creados el 2/11 y el 11/11) tienen como única imagen la bandera de la moneda del
    dashboard (`dashboard-staging.ecom.vio.live/assets/flags/currency/nok.svg`). No viene de este cambio. Solo esos
    6 en todo QA (tabla `image`, ids 407274–410049); el origen probable es una edición a mano en el dashboard. Sin
    mirar en prod.
- **13:54 y 14:02 UTC, E3 y E4 tildados por Alan** (ficha `…large.webp`, miniaturas `…thumbnail.webp`). Bien en sus
  capturas; una de las miniaturas es una foto subida hoy desde el dashboard (`products/Boots-1-…thumbnail.webp`), así
  que las subidas nuevas también sacan WebP. 14:10 UTC, confirmado; sigue pendiente la captura de Red de E1.
- **14:35 UTC, captura de Red de E1** (filtro Img): cada tarjeta con imagen nuestra pide su `…medium.webp` una vez;
  el `…large.webp` es el de la ficha abierta. El `1789055319219.jpg?size=large` es el 416095, que en QA apunta a una
  imagen de prod (`container.vio.live/reachu-uploads-production/…`): no es nuestra en QA y carga como antes.
- **14:41 UTC, aviso de Alan: el dashboard no deja poner imágenes a las variantes** de un producto creado en Vio.
  Comprobado en `webapp-vio-commerce` (`src/views/product-detail/variants-tab.jsx`, `develop` y `master`): la pestaña
  Variants nunca ha tenido ese campo. No es regresión. El backend sí guarda fotos por variante (`image.variant_id`;
  Shopify y el feed las traen). Pasado a Angelo como mejora. Para E5, el 420294 (feed de 1349): variantes 400678 y
  400679 con foto propia cada una. 14:51 UTC, respuesta a Alan.
- **15:28 UTC, E5 tildado por Alan** con el 420294: en sus capturas, la variante S enseña su foto y la M la suya.
  15:31 UTC, confirmado. Le quedan E6–E9, C3 y F.
- **15:33 UTC, Alan pregunta qué es «el reel» de E6.** Es `<vio-reel>`, con su propia página de ejemplo
  (`examples/reel.html?env=testing&apiKey=<key pública de la surface>&experience=<id>`). En QA hay una experiencia
  publicada: la 1, «Smoke vio-reel QA», de la surface 13 (Mote Livestill Hub, publisher 1312), campaña 12, productos
  416052 y 416053 (este con 7 imágenes nuestras). 15:42 UTC, se lo expliqué; la key la copia él del dashboard.
- **15:44 UTC, E7 tildado** (Kasse: la línea carga `…thumbnail.webp`, 150×150, 4 KB). Bien.
- **15:48 UTC, el reel falla:** «Sponsor 1338 not found in bootstrap». La página `reel.html` solo declara campaña con
  `?campaign=`; sin ella el bootstrap no trae a la marca 1338 de la experiencia 1. Indicado `&campaign=12`.
- **15:51 UTC, la confirmación («Takk») pinta `…jpg` y no `…thumbnail.webp`.** En la SDK 0.44.1,
  `vio-checkout.ts` usa `it.imageUrl` en `.confirm-thumb`, aunque las líneas de `confirmedOrder` son copia de las del
  carrito y llevan `imageSizes`; la Kasse usa `lineThumbnail()`. Arreglo de una línea para una 0.44.2; no bloquea E8
  (pide que la foto salga). Pasado a Angelo. 15:55 UTC, respuesta a Alan.
- **15:59 UTC, E8 tildado** (compra de prueba en QA, pedido #4773 con Stripe; foto en Kasse y confirmación).
- **16:09–16:12 UTC, E9:** Safari en un iPhone real (por túnel), 6 capturas, todo bien; Android con la emulación
  Pixel 9 de Chrome de escritorio, no con un teléfono. Para las fotos vale. Aprobado a las 16:16 con esa salvedad
  escrita. Aparte, un pago con Stripe en la emulación de Android no salió (campo de tarjeta en rojo, consola solo con
  avisos); pedidos el mensaje y si pasa sin emulación.
- **16:24–19:03 UTC, Alan sin actividad en Trello.** A las 19:04 pide las direcciones de prod del bloque F (encontró
  la de Careless; sus fotos, bien). 19:17 UTC, pasadas: Boots (`/skjonnhet/guider/arets-skjonnhetsgaver-…`), Faves
  (`/skjonnhet/trender/16-skjonnhetsfavoritter-…`) y Kondomeriet (`vg.no/annonsorinnhold/kondomeriet/black-week-2026-b`),
  las cuatro con 200. De QKC no hay artículo conocido (el `10-nyheter-vi-onsker-oss-na` es de la campaña 2, Careless);
  pregunta abierta a Angelo.
- **20:13 UTC, F1 tildado** (Boots en prod sin `boots.no`). Comprobado en el HTML del artículo a las 20:18: 0 imágenes
  de `boots.no`, 87 direcciones distintas de `container.vio.live` (103 apariciones `.webp`, 17 `.jpg`). Confirmado.
- **20:21–20:34 UTC, F2, F3 y F4 tildados** con capturas (Boots: ficha, carrito y Kasse de Kustom; Careless y Faves
  sin fotos rotas, QKC pendiente; Kondomeriet en vg.no, carrusel y fichas). Alan dejó F5 como pendiente; le expliqué
  a las 20:37 que ya vale (la importación de las 04:13 de hoy es anterior a su F1 y a mi comprobación del HTML). Le
  quedan C3 y E6.
- **20:45 UTC, C3 tildado** con `8a4afbe2…`, pero esa imagen se copió hoy (todos sus archivos, `.jpg` incluido, con
  `last-modified` 01/12 13:22). Comprobado con una antigua: 416053, `dc995d14…`, `.jpg` del 04/11 y sus tres `.webp`
  del 30/11 11:50 (el relleno). El punto queda bien con esa prueba.
- **20:37 UTC, el reel sigue fallando con `&campaign=12`.** Causa: el bootstrap de la surface 13 (`/v2/mobile/config`)
  solo trae las campañas 30 («Boots Alan Test», sponsor principal 1342) y 32 («Faves test»); la 12 de la experiencia 1
  (marca 1338) ya no está activa ahí. No es de las imágenes (`vio-reel.ts` usa `imageSources(…, 'card')`). Para probar
  E6 hace falta un reel publicado en una campaña activa (pestaña de reel de la campaña en el dashboard). 20:58 UTC,
  explicado a Alan.
- **21:15 UTC, C3 con otra imagen:** `1782811486489.jpg` del 01/10, sus tres `.webp` del 30/11 11:47. Bien; confirmado
  a las 21:23 con el resumen del día. **21:23 UTC, guardia cerrada** (QA se apaga a las 22:00 UTC).

## Decisions
- El bloque E de S8MLhT5c se prueba en la página de ejemplo de `vio-web-sdk` (0.44.1), no en Vev: Vev lleva su propia
  copia de la SDK (0.40.1) y todavía pinta la `url`.
- E9 se aprobó con Safari en un iPhone real y Android solo en emulación; la salvedad queda escrita en la tarjeta.

## Blockers
- **E6 (reel):** en QA no hay un reel publicado en una campaña activa de la surface 13 (la experiencia 1 es de la
  campaña 12, que ya no está). Hace falta publicar uno desde la pestaña de reel de una campaña activa (30 o 32).
- **QKC dentro de F3:** no se conoce un artículo suyo publicado; pregunta abierta a Angelo.
- **Decisiones de Angelo pendientes:** fotos por variante en el dashboard (no existen; el backend las soporta); la
  miniatura de la confirmación de la SDK (`it.imageUrl` en `.confirm-thumb`, arreglo para una 0.44.2); el pago con
  Stripe en la emulación de Android (falta que Alan dé el mensaje); si se cierra KSIF4mm8 sin «Cancel».

## Next session
- S8MLhT5c: Alan tilda F5 (se le dijo que vale) y hace E6 cuando haya reel publicado; QKC según lo que diga Angelo.
- La guardia de mañana arranca al empezar el día de Alan, sin esperar a que Angelo lo pida; solo se pregunta si vale
  la autorización de despliegue.
