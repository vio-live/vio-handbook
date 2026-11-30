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
- **Release a prod preparada, sin mergear:** ramas `release/imagenes-reescaladas` con sólo el commit de hoy sobre
  la rama de prod: products [#73](https://github.com/vio-live/vio-products-microservice/pull/73), base-api
  [#76](https://github.com/vio-live/vio-base-api/pull/76), api
  [#83](https://github.com/vio-live/vio-api-microservice/pull/83), graphql
  [#50](https://github.com/vio-live/graphql/pull/50), campaigns
  [#58](https://github.com/vio-live/vio-campaigns-microservice/pull/58).

## Decisions
- No se añadieron tamaños nuevos (300 y 600 px): los tres de siempre (150, 500, 1024), cada uno también en WebP.
- La foto lleva sólo las WebP; las del formato original se deducen de `url`.
- La release a prod va por cherry-pick, no con `develop` entero: en estos repos `develop` va por detrás de prod en
  los charts y en los mercados de graphql (igual que el 25/11).
- Redis para los productos de un artículo, descartado: la foto del CDN ya evita el backend y lo que tarda no son
  los datos.

## Blockers
- Prod: faltan las frases de Angelo para desplegar, para el backfill de WebP y para volver a copiar las imágenes de
  Boots (usuario 1308).
- La SDK web y Replit todavía no usan `sizes`: hasta entonces la ganancia en prod es que las imágenes vuelven a
  nuestro almacenamiento (Replit ya pide la de 500 px).

## Next session
- Prod, en orden: products y base-api → backfill → api → graphql → campaigns → copiar las imágenes de Boots.
- Las copias con nombre de reloj se convierten solas: al primer cambio del feed vuelven una vez a la url del feed y
  el job encolado las copia con el nombre nuevo.
- SDK: usar `sizes` en tarjetas, ficha y carrito (`srcset` con 500 y 1024).
- Kondomeriet: subir el carrusel, cambiar el primer producto, botón de Vipps fijo en la ficha, pintar nombre y foto
  en el HTML publicado.
