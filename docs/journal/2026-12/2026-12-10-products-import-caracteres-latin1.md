---
date: 2026-12-10
session: quick-fix
participants: [angelo, claude]
status: live
---

# Session — 2026-12-10 — products: import de Shopify con caracteres que latin1 no guarda

## Goal

En prod, a las 10:04 UTC, fallaron dos imports de Shopify de una tienda de moda. Son zapatillas con tallas como «36 ⅔»:

- `gid://shopify/Product/8774311215301`: `Incorrect string value: '\xE2\x85\x93' for column 'sku'` («⅓»);
- `gid://shopify/Product/8345761317061`: `'\xE2\x85\x94 / ...' for column 'origin_data'` («⅔»).

Pasos: diagnóstico solo lectura en QA y prod, el arreglo mínimo y seguro, PR a develop, verificación en QA y el
release a prod preparado, sin mergear.

## Done

- **Diagnóstico** (solo lectura, QA y prod iguales):
  - MySQL 8.0.46, `STRICT_TRANS_TABLES`. La base y las tablas están en latin1. La conexión es utf8mb4: TypeORM no
    fija charset y mysql2 3.24 usa `UTF8MB4_UNICODE_CI`.
  - En utf8mb4 solo están `product.title`, `product.description`, `product.origin_tags`, `product.specs` y
    `variant.title`.
  - En latin1 está lo que escribe el import:
    - `variant`: `sku`, `barcode`, `origin_data` (varchar(21844));
    - `option`: `name`, `values` (varchar(21844));
    - `product`: `sku`, `barcode`, `brand`, `origin_url`;
    - `image.url`.
  - El error sale en la columna que va primero en el INSERT de la variante: `sku`, y si el sku no lleva la fracción,
    `origin_data`. Después habría fallado `option.values`.
  - Tamaño en prod (COUNT exacto):

    | tabla | filas | datos |
    |---|---|---|
    | product | 10.072 | ~12,5 MB |
    | variant | 4.626 | ~12,5 MB |
    | option | 232.574 | ~11,5 MB |

  - Lo que MySQL latin1 guarda por encima de U+007F se midió con `SELECT CONVERT` sobre todo el BMP: 128 puntos
    (cp1252, más 0x81, 0x8D, 0x8F, 0x90 y 0x9D).
- **Arreglo** [products#84](https://github.com/vio-live/vio-products-microservice/pull/84), mergeado en develop
  (`addaa2b`) y desplegado en QA:
  - `helpers/latin1-columns.ts`:
    - `toLatin1`: lo que latin1 ya guarda queda igual; «⅓» pasa a «1/3» y «36⅔» a «36 2/3»; otros caracteres
      pasan a su equivalente o se descomponen; los invisibles y los emoji se quitan; otro alfabeto queda en «?».
    - `latin1Json`: `origin_data` guarda el mismo JSON, con escapes `\uXXXX`.
    - `fitShopifyProductToLatin1`.
  - Se aplica justo después de `transfromShopifyProduct`, antes de emparejar con las variantes guardadas por título,
    y donde se arma `origin_data` (import y `doUpdate`).
  - Tests:
    - `latin1-columns.spec.ts`: nuevo, con 15 casos, uno de ellos sobre todo el BMP;
    - un caso de import en `variant-price-paths.spec.ts`, que falla sin el cambio;
    - suite sin BD: 40 suites y 472 tests;
    - tsc limpio, y lint limpio en lo que se tocó.
- **QA**:
  - La conexión 559 (`alan-test-supplier`) está revocada (`refresh_rejected`) y extensions da 500 en
    `findProductById`. Por eso no hubo listing real.
  - En una tabla TEMPORAL con las mismas columnas latin1, el texto crudo da los mismos tres 1366 que prod. Lo ajustado
    por el helper desplegado entra, y `origin_data` vuelve como el mismo JSON.
  - Se importó un listing hecho a mano con la forma de `findProductById`: producto ficticio del supplier 1340,
    origin_id `1000000000001`, Vio 420359.
    - Respuesta 200 y opciones «36,36 2/3,37 1/3,38».
    - Variantes «36 2/3» y «37 1/3», con sku «QA-SNK-36 2/3» y «QA-SNK-37 1/3».
    - El título utf8mb4 del producto queda intacto y todo lo demás es latin1.
    - Después se borró con `deleteByOriginId` (soft delete).
  - `origin_data` salió NULL en ese import: la variante se pide a Shopify, y la conexión está revocada.
  - El producto 416062 no se tocó.
- **Release** [products#85](https://github.com/vio-live/vio-products-microservice/pull/85) a master, abierta y sin
  mergear:
  - rama `release/import-caracteres-fuera-de-charset`, con cherry-pick `-x` de `56bffa7` solo;
  - tsc limpio y 458 tests.
- **Prod**:
  - La tienda es la conexión 542, supplier 1323.
  - Los dos productos no existen en Vio, ni siquiera borrados, porque el INSERT se revirtió.

## Decisions

- **Hoy se arregla en el import (a), no con una migración (b).**
  - Cambiar el charset de una columna en MySQL 8 es ALGORITHM=COPY: se lee, pero las escrituras esperan.
  - Las tablas son pequeñas, pero `origin_data` y `option.values` son varchar(21844). En utf8mb4 un varchar llega a
    16383 caracteres, así que habría que cambiarles el tipo en el kernel, publicarlo y subirlo en los servicios.
- **`variant.title` pasa por la misma función aunque sea utf8mb4.** Extensions busca la variante reconstruyendo el
  título desde `option.values`, y shopcart lo parte por «-». La función va carácter a carácter: ajustar cada valor y
  unirlos da lo mismo que ajustar el título.
- **`origin_data` se escapa, no se translitera.** No se pierde nada, y nadie lo lee salvo products.

## Blockers / open questions

- El sku guardado puede no ser el de la tienda («SNK-36⅓» queda «SNK-36 1/3»). `getStockByShopAndSku` no lo
  encontraría con el sku original. Hoy ese producto ni entraba.
- La conexión 559 de QA está revocada: hay que reconectarla con la app gemela (necesita el login de Angelo en el admin
  de la tienda).
- Arreglo de fondo pendiente: migrar a utf8mb4 en el kernel las columnas latin1 que escriben los imports, con cambio de
  tipo para `origin_data` y `option.values`. El import de Woo escribe las mismas columnas y no tiene guarda; el feed de
  Google tiene la suya (`feed-text.ts`), que solo quita invisibles.

## Next session

- Angelo: mergear #85 (despliegue a prod) y reimportar en prod los dos productos por id de Shopify, con supplier 1323
  y conexión 542. `reimport-prod.js` selecciona por id de Vio y no los encontraría.
