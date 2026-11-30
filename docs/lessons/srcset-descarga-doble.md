---
date: 2026-11-30
author: claude
status: live
---

# Un `srcset` con dos tamaños puede bajar los dos

## Qué pasó
La SDK web 0.44.0 daba al navegador la imagen de producto en dos tamaños WebP (500 y 1024 px) con un `srcset` y un
`sizes` que empezaba por `auto`. La idea era que cada tarjeta cargara el que le tocaba. Medido en la web real
(artículo de Boots, Lighthouse en un móvil de 412 px a 1,75x) el mismo día:

- cada imagen de tarjeta se descargó **dos veces**: la de 500 px al leer el HTML y la de 1024 px cuando la app
  montó sus tarjetas. 450 KB de más sobre los 130 KB necesarios;
- en un móvil 3x, una tarjeta de dos columnas (195 px) pide 585 px y el navegador elige la de 1024 px: 118 KB donde
  el JPEG de 500 px de antes pesaba 34 KB.

El primer pintado no mejoró y la segunda tarjeta se pintaba 2 s más tarde en el perfil lento.

## Por qué no se vio antes
En QA se comprobó que las tarjetas llevaban `srcset` y que cargaban `.webp`, a 2x y en una página sin render en
servidor. No se contaron las peticiones de imagen ni se probó con una página que pinta en servidor y luego monta.

## Qué hacer
- **Un fichero por sitio.** Tarjeta 500 px, ficha 1024 px, miniatura 150 px. Es lo que hace `imageSources()` desde
  la 0.44.1. Un `srcset` sólo si se ha medido que no duplica.
- **Al cambiar cómo se cargan imágenes, contar peticiones y bytes**, no sólo mirar el atributo: en la traza de
  Lighthouse, las peticiones de imagen de producto antes y después, y si una misma imagen sale en dos tamaños.
- **Probar en una densidad que no sea 2x** (1,75x de Lighthouse, 3x de un iPhone): los umbrales de `srcset` caen
  justo ahí.

Journal: [30/11](../journal/2026-11/2026-11-30-imagenes-copias-que-no-vuelven-y-webp.md).
