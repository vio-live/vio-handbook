---
date: 2026-11-30
session: Imágenes de producto — copias que no vuelven a la tienda, variantes WebP y tamaños en la foto; números de Kondomeriet × VG
participants: [angelo, claude]
status: live
---

# 30/11: las imágenes copiadas ya no vuelven a la tienda; WebP y tamaños en la foto del CDN

## Goal
Angelo: bajar el tiempo de carga empezando por el backend. De cuatro opciones eligió las dos primeras:
reescalados para todas las imágenes y todos los tamaños en la foto del CDN. Antes, los números de
Kondomeriet × VG y por qué son bajos.

## Done
- **Kondomeriet × VG** (campaña 7, `client_app_id` 3, colector de prod, artículo
  `vg.no/annonsorinnhold/kondomeriet/black-week-2026-b`, en vivo desde el 28/11; hasta el 30/11 12:00 de Oslo):
  9.740 visitas, 6.751 con productos a la vista, 309 con algún clic (3,2 %), 40 clics en «Kjøp med Vipps»
  (37 visitas como mucho, 0,38 %). Las ventas no se ven: la Hurtigkasse es de Kondomeriet y la postback de
  Circlewise quedó aparcada el 26/11.
  - Por titular de portada (`utm_medium`): los dos de «hvor det onaneres mest» traen el 73 % y dan 2,4–2,6 clics
    por 100 visitas; «gamechanger for menn» 10,5, «slikkemaskin tar av» 7,3, «mest solgte sexleketøy» 6,7.
  - Por bloque (móvil, 17 pantallas): primer producto en la pantalla 3; lo ven 64 % → 58 → 34 → 24 → 21 → 16 y el
    carrusel 15 %. La primera tarjeta (Womanizer Liberty 2) tiene 0,4 clics por 100 vistas; la segunda, 2,0.
  - Ficha: 282 visitas la abren y 3 tocan Vipps desde ahí (precio y botón bajo la primera pantalla, sin botón fijo).
- **Replit:** la copia duplicada del artículo (`window.__SEO_HTML__`) sigue sin quitarse; la web real sirve aún la
  versión del 27/11 20:24 UTC (`index-wrUMzWqw.js`).
- **Causa de las imágenes de Boots en boots.no** (leído en prod con OK de Angelo): la corrida del feed del 30/11
  04:13 UTC cambió 2.562 productos y devolvió sus imágenes a `www.boots.no` (4,8 MB para los 17 del artículo, un
  PNG de 1,5 MB). La copia en nuestro almacenamiento se llamaba `product-images/<Date.now()>.jpg`: no se podía
  emparejar con la url del feed, así que `feedFingerprint` veía el producto cambiado, `replaceFeedImages` escribía
  otra vez la url del feed y la copia sólo se encolaba si la corrida **creaba** un producto.
- **Arreglo y variantes WebP, en QA** (rama `feat/imagenes-reescaladas` en los cinco repos):

  | Repo | PR a develop | Qué |
  |---|---|---|
  | products | [#72](https://github.com/vio-live/vio-products-microservice/pull/72) | copia con nombre fijo por url de origen (`sha1`); la huella, el feed y el emparejado de Shopify/Woo tratan la url de origen y la copia como la misma imagen; no se vuelve a bajar una copia completa; la corrida encola la copia también cuando un producto actualizado queda con una imagen fuera (`imagesPending`); el job por usuario encuentra las imágenes que cuelgan de variantes; cada tamaño también en WebP |
  | base-api | [#75](https://github.com/vio-live/vio-base-api/pull/75) | gemela WebP de cada variante; `originalOfVariant` reconoce la gemela; el backfill escribe las que faltan |
  | api | [#82](https://github.com/vio-live/vio-api-microservice/pull/82) | `images[].sizes` (los seis), null si la imagen no tiene variantes propias |
  | graphql | [#49](https://github.com/vio-live/graphql/pull/49) | `Image.sizes { thumbnail medium large thumbnail_webp medium_webp large_webp }` |
  | campaigns | [#57](https://github.com/vio-live/vio-campaigns-microservice/pull/57) | la foto pide `sizes { thumbnail_webp medium_webp large_webp }` |

  - Backfill en QA (pod propio, imagen de base-api por digest, 1,5 GiB): 5.931 imágenes, 17.784 WebP creadas, 6
    copias, 0 fallos. Un JPEG de 26,3 KB en `medium` queda en 17,7 KB en WebP.
  - Comprobado en QA: el gateway devuelve `sizes` para las imágenes nuestras y null para las de fuera; la consulta
    vieja sigue igual; las cuatro urls responden 200; pasada de la foto `surfaces=10 written=80 failed=0` con
    `sizes` en los ficheros.
- **Prod, hecho el 30/11 con las tres frases de Angelo** (desplegar, backfill de WebP, copiar las imágenes de
  Boots), en este orden. Ramas `release/imagenes-reescaladas` con sólo el commit de hoy sobre la rama de prod:
  - 12:36–12:43 UTC: products [#73](https://github.com/vio-live/vio-products-microservice/pull/73) y base-api
    [#76](https://github.com/vio-live/vio-base-api/pull/76).
  - 12:46 UTC: copiadas las imágenes de los 17 productos del artículo de Boots
    (`GET http://products/images/consolidate/:productId` desde el pod de users, 15 s); después el job del usuario
    1308 (`/images/consolidate/by-user/1308`): a las 13:13 UTC las 4.425 imágenes de Boots están en
    `container.vio.live`, ninguna en `boots.no`.
  - 12:44–12:59 UTC: backfill en pod propio (imagen de base-api por digest), 18.092 imágenes, 54.276 WebP creadas,
    0 copias, 0 fallos; muestra de 60 comprobada dentro del cluster.
  - 13:00–13:06 UTC: api [#83](https://github.com/vio-live/vio-api-microservice/pull/83) y graphql
    [#50](https://github.com/vio-live/graphql/pull/50). El gateway de prod devuelve `sizes` (canal de Boots: 18
    productos, 18 con `sizes`; la consulta vieja, igual).
  - 13:08–13:12 UTC: campaigns [#58](https://github.com/vio-live/vio-campaigns-microservice/pull/58). Pasada de las
    13:13 UTC: `surfaces=2 written=16 failed=0`; la foto de Aller lleva `sizes` en 356 imágenes y null en 246 (las
    que siguen en los hosts de las tiendas); pesa 57,6 KB en la red (antes 50,9).
  - Artículo de Boots en la web real, 13:12 UTC: 26 tarjetas, las 26 desde `container.vio.live` (`…medium.jpg`).
    Los 17 `medium.jpg` suman 690 KB y los 17 `medium.webp` 269 KB; antes, 4,8 MB.
- **SDK web 0.44.0, en `main` sin publicar** ([#180](https://github.com/vio-live/vio-web-sdk/pull/180), release
  [#181](https://github.com/vio-live/vio-web-sdk/pull/181)): `imageSources(image, role)` y `primaryImage(product)`;
  `<vio-product image-srcset image-sizes>`; el carrusel, el reel y la ficha cargan la variante WebP de su sitio;
  la consulta de productos pide `images { sizes }`. Comprobado en el navegador contra QA con la página de ejemplo:
  tarjetas y ficha con `srcset` y cargando `.webp`. Copia lista para publicar en
  `~/vio-commerce/worktrees/sdk-publish-0440` (en `main`, `43ea4b4`).
- **Tarjeta para Alan:** [S8MLhT5c](https://trello.com/c/S8MLhT5c), en To do, 32 puntos en seis bloques (feed,
  Shopify y Woo, WebP, API, SDK, prod sólo mirar).

- **Pendientes de la tarde («vamos con los pendientes»):**
  - SDK, [#182](https://github.com/vio-live/vio-web-sdk/pull/182), dentro de la 0.44.0 (sin publicar): las miniaturas
    del carrito y del checkout cargan la WebP de 150 px (`CartLineItem.imageSizes`, que la línea conserva del producto
    con que se añadió; `imageUrl` no cambia, es lo que reciben los proveedores de pago); y `Image.sizes` pasa a ser
    la característica `image_sizes` de `gateway-features`: un gateway sin el campo recibe la consulta de productos
    otra vez sin él en vez de rechazarla entera. `main` en `176c2fd`, build comprobada; la copia para publicar
    (`~/vio-commerce/worktrees/sdk-publish-0440`) está en ese commit.
  - Tarea programada única `boots-imagenes-tras-feed-0112` (1/12, 06:30 de Oslo): mira el artículo y la foto del CDN
    tras la corrida del feed y anota aquí el resultado.
  - Informe diario de Boots: el CronJob `campaigns-report-daily` de prod salió bien el 28, 29 y 30/11
    (`checked 1, sent 1, failed 0`); borrado el respaldo local del Secret que quedaba del 26/11.

- **SDK 0.44.0 en npm** (publicada por Angelo; npm la aceptó a las 13:30 UTC con un 202 y apareció en el registro
  hacia las 13:33 UTC, `latest`). El paquete publicado lleva `imageSources`, `sizes` en la consulta y el reintento
  `image_sizes`. Texto para Replit entregado a Angelo y guardado en el
  [handoff](../../handoff/2026-10-15-replit-y-demo-web-a-commerce.md).

- **Replit publicó la 0.44.0 (~14:05 UTC, `index-CmgHJJXV.js`) y la medida destapó un fallo de la SDK.**
  - HTML de la web real: 26 tarjetas, `src` `…medium.webp`, `srcset` con la de 500 y la de 1024, `sizes`
    `auto, (max-width: 640px) 50vw, 320px`; 2 inmediatas y 24 diferidas; sin precargas. `window.__SEO_HTML__` sigue.
  - Lighthouse 12, las mismas siete pasadas que el 27/11 (`scratchpad/ssr/lh/webp-*.json`): FCP en móvil lento
    2,12–2,49 s (27/11: 1,99–2,34); móvil sin límite 0,91 s (0,56–0,96); escritorio 0,96–1,18 s (0,61–0,69, con la
    hoja de Google Fonts tardando 730 ms en estas pasadas frente a 170 ms: ruido de un tercero). Sin mejora.
  - **Cada imagen de tarjeta se bajaba dos veces.** En móvil (412 px a 1,75x) las 9 imágenes de arriba llegan
    primero en 500 px y otra vez en 1024 px, 7 de ellas justo al montar la app: 18 peticiones y 585 KB de imágenes
    de producto, frente a 8 y 388 KB el 27/11 (JPEG de 500). En escritorio, 4 de 9.
  - Replit, por su lado: comprobaciones de su lista todas bien, y en un móvil 3x la tarjeta de dos columnas pide
    585 px y carga la de 1024 (118 KB donde el JPEG de 500 eran 34): la segunda tarjeta pinta unos 2 s más tarde
    en el perfil lento.
  - Causa: el `srcset` que definí en `imageSources` (dos ficheros a elegir y `sizes` con `auto`).
  - **SDK 0.44.1** ([#183](https://github.com/vio-live/vio-web-sdk/pull/183), en `main` `55bf5a4`, **sin publicar**;
    copia en `~/vio-commerce/worktrees/sdk-publish-0441`): `imageSources()` da un solo fichero (`src`): tarjeta
    500 px, ficha 1024 px, miniatura 150 px, en WebP. `srcset` y `sizes` no se ponen nunca. Un host que usa
    `imageSources` sólo tiene que subir de versión.

> [claude, 2026-12-01] Tras la corrida del feed de las 04:13 UTC: comprobado a las 05:30 UTC. El artículo público de Boots tiene 26 tarjetas de producto y las 26 cargan la imagen de `container.vio.live`, ninguna de `www.boots.no`. La foto del CDN (`last-modified` 01/12 05:29 GMT, o sea de hoy) tiene 0 apariciones de `www.boots.no/media`, 356 `"sizes":{` y 254 `"sizes":null`. El arreglo (products #72/#73) aguantó la importación: las copias no volvieron a la dirección de la tienda. No hizo falta repetir a los 20 minutos.

## Decisions
- No se añadieron tamaños nuevos (300 y 600 px): los tres de siempre (150, 500, 1024), cada uno también en WebP.
- La foto lleva sólo las WebP; las del formato original se deducen de `url`.
- La release a prod va por cherry-pick, no con `develop` entero: en estos repos `develop` va por detrás de prod en
  los charts y en los mercados de graphql (igual que el 25/11).
- Redis para los productos de un artículo, descartado: la foto del CDN ya evita el backend y lo que tarda no son
  los datos.

## Blockers
- La SDK 0.44.0 la publica Angelo; después Replit tiene que usar `imageSources` en sus tarjetas (texto en el
  [handoff](../../handoff/2026-10-15-replit-y-demo-web-a-commerce.md)). Hasta entonces Replit carga `…medium.jpg`.
- 246 imágenes de la foto de Aller siguen en los hosts de las tiendas (Faves, QKC, Shopify): nadie ha lanzado su
  copia. Es escribir en prod por marca; no se ha pedido.

## Next session
- **Nota de la guardia sobre Alan (30/11, 19:20 UTC):** la copia de imágenes por usuario se atascaba con catálogos
  grandes. En QA, con el feed de Boots (4.002 productos), el mensaje duraba horas, el bloqueo del bus caducaba, Service
  Bus lo reentregaba por delante de los demás y la DLQ lo devolvía a la cola; las copias de otras cuentas no empezaban.
  Ahora va por lotes de 25: [products#74](https://github.com/vio-live/vio-products-microservice/pull/74) en QA y
  [#75](https://github.com/vio-live/vio-products-microservice/pull/75) en prod desde las 19:19 UTC. Detalle en el
  [journal de la guardia](2026-11-30-seguimiento-alan.md). Lo de que el job no reintenta las imágenes rotas sigue igual:
  ahora se saltan, sin bucle.
- 1/12, tras la corrida del feed de las 04:13 UTC: comprobar que las imágenes de Boots siguen en
  `container.vio.live` (es la prueba real del arreglo; en QA no se lanzó una importación).
- Las copias con nombre de reloj se convierten solas: al primer cambio del feed vuelven una vez a la url del feed y
  el job encolado las copia con el nombre nuevo.
- Publicar la SDK 0.44.0 (Angelo) y pasar el texto a Replit; medir el artículo de Boots con Lighthouse.
- Decidir si se copian las imágenes de las demás marcas.
- El job de copia no reintenta: `centralizedImages` se traga el fallo de una descarga y el filtro de reintento del
  consumidor (`someError`) nunca devuelve nada. Arreglarlo pide contar intentos, o una imagen rota para siempre
  encolaría el job sin fin. Sin hacer.
- Decisiones de Angelo pendientes: copiar las imágenes de las demás marcas de Aller (frase de prod), renombrar la
  surface 1 («Mote Livsstil Hub» → «Mote & Livsstil», sale en el título del informe), remitente con dominio propio
  para que el informe no caiga en spam, y si se invierte en el paquete de Vev de Kondomeriet (pintar nombre y foto
  en el HTML publicado) ahora que acaba Black Week.
- Kondomeriet: subir el carrusel, cambiar el primer producto, botón de Vipps fijo en la ficha, pintar nombre y foto
  en el HTML publicado.

> [claude, 2026-12-01] **SDK 0.44.1 publicada y en Replit; medida repetida.** Angelo publicó la 0.44.1 a las 07:56 UTC (el primer intento dio 404 porque la sesión de `npm login` de ayer había caducado: sin sesión npm responde 404, no 401, al PUT). Replit subió la build `index-BFhdx0ge.js` hacia las 12:35 UTC. En el artículo de Boots las 26 tarjetas salen con `…medium.webp` y sin `srcset` ni `sizes`, en el HTML del servidor y tras montar. Siete pasadas de Lighthouse 12 (mismas condiciones que el 27/11 y el 30/11):
>
> | | 27/11 (JPEG 500) | 30/11 (0.44.0) | 1/12 (0.44.1) |
> |---|---|---|---|
> | FCP móvil lento | 1,99–2,34 s | 2,12–2,49 s | 2,24–2,35 s |
> | FCP móvil sin límite | 0,56–0,96 s | 0,91 s | 0,64–0,87 s |
> | FCP escritorio | 0,61–0,69 s | 0,96–1,18 s | 0,62–0,65 s |
> | Imágenes de producto, móvil lento | 8 / 388 KB | 18 / 585 KB | 9 / 136 KB |
> | Imágenes repetidas en dos tamaños | 0 | 9 | 0 |
> | Última foto de producto, móvil lento | 10,1–13,8 s | 11,6–14,1 s | 4,7–4,8 s |
> | Peso total de la página, móvil lento | 1,93 MB | 2,0–2,2 MB | 1,70 MB |
>
> El primer pintado no cambia (no depende de las fotos); lo que cambia es que las fotos de arriba terminan de llegar en 4,7 s en vez de 10–14 s y con un tercio de los datos. El LCP de Lighthouse en móvil lento (~11 s) es el aviso de cookies de Didomi, no una tarjeta. En Chrome real: ficha `…large.webp`, miniatura del carrito `…thumbnail.webp`, 9 peticiones de imagen y ninguna repetida al recorrer el artículo. No abrí la caja de Kustom. Lo que queda grande y es de Replit: `author-silje.png` (199 KB para un avatar de 30 px), la imagen de cabecera (131 KB) y `window.__SEO_HTML__` aún en el HTML. Bloque E de la tarjeta de Alan (S8MLhT5c) reescrito para la 0.44.1.
