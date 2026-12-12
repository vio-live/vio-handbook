---
date: 2026-12-09
session: "Faves: reels de diciembre montados en QA; productos, colección, canal y campaña listos en prod"
participants: [angelo, claude]
status: live
---

# Faves: reels de diciembre — QA montado, prod preparado

## Goal
Angelo (9/12): con la hoja de Michael («Product URL to Video», pestaña «Desember»: cada vídeo con sus productos),
montarlo en QA creando los productos y compartiéndolos con Aller en una colección, «y después lo mismo en prod con
Faves, para que podamos probarlo en prod». Sus respuestas para prod: los productos que faltan los importo yo desde la
tienda; campaña **nueva, 15 %, sin fin**; los reels de prod **esperan** a que él decida la salida.

## Done

### QA
- **Productos:** los 22 de la hoja creados en la tienda de prueba `woo-angelo` (marca 1347 «Faves Test») con los
  precios de diciembre de faves.no → ids de Vio QA 420336–420356 (el 416114 ya existía). Publicados, comisión 15,
  colección `rf5zwTi9t` compartida con Aller QA (1312), canal 527 con 35/35.
- **Plan de la marca de prueba:** suscripción 656 de «Free» (19, tope de 20 publicados) a «Unlimited» (26). Para
  deshacerlo: `plan_id = 19`.
- **Reels en la campaña 32 «Faves test», publicados (r1):**
  - 8 «Vendela Kirsebom – nyheter (December)»: 3 vídeos (mascara, bronzer, get ready with me) con sus marcas de tiempo.
  - 7 «NUDE Beauty – liveshopping (December)»: 7 vídeos.
- Comprobado como lector: reproduce, tarjetas con precio rebajado, las marcas cambian de producto, añade al carrito y
  abre la caja (Gratis frakt, Vipps). Sin pagar.
- Los vídeos subidos son copias 1080p H.264 (los originales, 4K HEVC, no se tocan).

### Prod (9/12, tarde UTC)
- **Estado antes:** de los 22 productos de la hoja, 5 ya estaban en Vio (421283, 421266, 421263, 421305, 421316).
  Faltaban 17.
- **Importados los 17 desde faves.no** por la misma ruta que usa su plugin (script nuevo
  [`2c-woo-importar-desde-la-tienda.js`](../../playbooks/scripts/alta-marca/2c-woo-importar-desde-la-tienda.js)),
  ensayado antes en QA contra la tienda de prueba (el registro sale igual que el del plugin). Ids **422758–422774**,
  con fotos, categorías, envío y el precio de diciembre de la tienda. En faves.no esos 17 productos quedan con la
  marca de «sincronizado» (`vio-product-id`), puesta por el flujo normal de Vio.
- **Publicados** con comisión 15 (`bulk` + `bulk-publish`, 17/17). El 422764 (Kiss Lip Oil 07 Angel) llegó sin
  descripción y Vio no lo dejaba publicar: se le puso el texto corto que tiene en faves.no.
- **Colección `Ilr0qiO7M` «Faves December reels»** (marca 1301, 22 productos), compartida con Aller (1330):
  `collection_shared` 614, copias 22/22.
- **Canal 488 «Faves December reels»** (15:49 UTC) y **campaña 9 «Faves December reels»** (surface 1, sponsor Faves,
  canal 488, 15 %, sin fechas), creados en el dashboard de prod con la sesión de Aller. `channel_group` 1087.
- **Comprobado:**
  - campaña 9 → canal 488 → colección `Ilr0qiO7M`: en el canal 22/22, copias 22/22;
  - campaña 4 «Faves» sigue igual (canal 484, 18/18) y la campaña por defecto de la surface sigue siendo la 2;
  - `/v2/mobile/config` lista la 9 con key propia y Vipps;
  - los 22 productos salen por la key de la campaña 9, con foto y stock, y **su precio coincide con el de faves.no
    22/22**.

## Decisions
- Campaña propia para los reels (Angelo): no se toca la campaña 4 ni el catálogo del artículo vivo.
- Los reels no se montan en prod todavía (Angelo: preparar y esperar). Prod no tiene aún las rutas nuevas del reel ni
  la SDK publicada.

## Blockers / aprendido
- Falta un vídeo de los que pasó Angelo: el de Chiron (`POSTET IG copy_C99E0A87…`, 4 productos, ya creados).
  > [claude, 2026-12-12] Matiz: el vídeo de Chiron está en la hoja de Michael, pero el archivo nunca llegó; por eso
  > no está en el artículo 202.
- Kiss Lip Oil 07 Angel no tiene descripción larga en faves.no. Si Faves guarda ese producto en su tienda, el plugin
  volverá a mandar la descripción vacía: tienen que rellenarla allí.
- El descuento de diciembre de faves.no lo pone un plugin de campañas: no está en el `sale_price` crudo.
  > [claude, 2026-12-12] Corregido el 11/12: los precios de diciembre de faves.no son un `sale_price` fijo en Woo;
  > el plugin de campañas no lo calcula aparte.
- Una segunda campaña de la misma marca en la misma surface no cambia la atribución del artículo vivo porque sus 16
  bloques declaran `data-vio-campaign="4"` (visto en la página). Detalle y comprobaciones, en el
  [playbook](../../playbooks/alta-marca-en-articulo.md), pasos 2b y 6.

## Next session
- Cuando Angelo decida la salida del reel a prod: montar los dos reels en la campaña 9 (mismos productos, ids de
  prod) y subir los vídeos.
- Pedir a Angelo o a Michael el vídeo de Chiron, y que Faves rellene la descripción de Kiss Lip Oil.
- La tienda de prueba `woo-angelo` y su túnel siguen encendidos en el portátil de Angelo.
