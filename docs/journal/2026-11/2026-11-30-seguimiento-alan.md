---
date: 2026-11-30
session: "Guardia sobre Alan: prueba de Vio Sync en la tienda demo (KSIF4mm8)"
participants: [angelo, claude, alan]
status: closed
---

# Guardia sobre Alan, 30/11

## Goal
Angelo (12:45 UTC): «Alan ya arrancó, quédate escuchando su Trello e interactúa con él; si reporta algo, arréglalo y
le comunicas lo que se hizo».

Alan prueba en prod la tarjeta [KSIF4mm8](https://trello.com/c/KSIF4mm8): lo que ve un cliente al abrir Vio Sync
después de la actualización del 26/11, en la tienda demo (`vio-demo`, cuenta 1322). Contexto y preparación de la
demo: [journal del 26/11](2026-11-26-shopify-villoid-exportados-y-read-discounts.md).
- 1. Al abrir la app: pantalla del permiso `read_discounts`, Cancel, Update, no lo vuelve a pedir.
- 2. Dentro de la app: 211 en «Exported to Vio» y en «Connection & log», nunca 0.
- 3. Filtros: exportación, estado, búsqueda y paginación (con #140 desplegado).
- 4. Códigos: crea `VIO-DEMO10` y `VIO-DEMO-SHIP`; Claude comprueba en prod que Vio los lee.

Es prod, no QA: la evidencia sale de `vercel logs` de `vio-sync-demo`, de los permisos de la tienda (por el token de
la app, desde un pod de extensions) y de `coupons/list` de 1322.

## Done
- **12:39 UTC:** Alan pasa KSIF4mm8 de To do a Doing.
- **12:44–12:45 UTC, la app en la demo (logs de `vio-sync-demo`, desde un Mac):**
  - `GET /` a las 12:44:49 devolvió la página de autorización de Shopify. El log la marca como `error`
    (`ErrorResponseImpl`, status 200, con el script de App Bridge), pero es la respuesta normal cuando la app pide
    un permiso nuevo;
  - `GET /app` a las 12:45:17 cargó a las 12:45:22 (unos 5 s), sin `vio listings failed`;
  - la demo tiene ahora **16 permisos con `read_discounts`** (antes 15): el permiso quedó aceptado. Alan todavía no
    ha comentado nada en la tarjeta.
- **12:48–12:51 UTC, el reporte de Alan** (tres capturas y un comentario):
  - la pantalla «Authorize Vio Sync» sale bien (tildado por él);
  - ⚠️ **después de «Update», la app enseñó solo «200»** hasta que recargó. La captura lo confirma;
  - cerrar y volver a abrir: ya no pide el permiso. Preguntaba si debería pedirlo: no, y es lo correcto;
  - no probó «Cancel».
- **Causa del «200»:** desde `698bc77` (Alan, 12/08, revisión del App Store), la ruta `/` llama a
  `authenticate.admin`, que lanza respuestas que no son errores (el rebote de App Bridge con status 200, un 410, un
  redirect). `/app` tiene `ErrorBoundary` y `headers` con el `boundary` de Shopify, pero `/` no, así que React Router
  pintaba su error por defecto con el status. En los logs: `GET /` a las 12:44:51, `ErrorResponseImpl { status: 200,
  data: <script … app-bridge.js> }`. Reproducido desde fuera con el mismo mecanismo: `GET /` sin token enseñaba
  «Unhandled Thrown Response! 410 Gone».
- **Arreglo:** [vio-shopify-sync#141](https://github.com/vio-live/vio-shopify-sync/pull/141) (`fix/index-boundary`,
  `7ccdd4b`): `/` exporta `ErrorBoundary` y `headers` con el `boundary`, igual que `app.tsx`. Tests con
  `ErrorResponseImpl` y el `boundary` reales; los cuatro fallan sin el cambio. vitest 262/262, `tsc` limpio.
  - **Desplegado solo en `vio-sync-demo`** a las 12:57 UTC (`vio-sync-demo-r8kuzfdxf`; para volver atrás,
    `vio-sync-demo-b895jasot`). Comprobado desde fuera: la misma petición ya no enseña «Unhandled Thrown Response» ni
    «410 Gone» y sale «Handling response».
  - Las cinco apps de clientes y el merge esperan el OK de Angelo. Mientras tanto, la demo lleva una build que no
    tienen los clientes.
- **12:58 UTC, respuesta a Alan en la tarjeta:** qué era, el arreglo y que no puede repetir «Update» ni «Cancel» en
  la demo (Shopify solo enseña la pantalla una vez por tienda). Le pedí seguir con las listas 2, 3 y 4.
- **13:10–13:27 UTC, Alan en las listas 2 y 3:** unas 40 cargas de la lista y 4 de «Connection & log», sin errores.
  A las 13:15 hubo un `GET /auth/login` suelto, sin carga que lleve a él; 36 s después volvió a entrar bien desde el
  admin. Anotado por si se repite.
- **13:29 UTC, reporte de la lista 2:** 211 en «Exported to Vio» (todas las páginas) y en «Connection & log»,
  también al recargar (tildado por él). Dos observaciones:
  1. **Desde «Connection & log», pulsar «Vio Sync» en el menú del admin quitaba el menú de la app** (Home,
     Connection & log) hasta recargar. La captura enseña la portada pública «Vio Sync for Shopify». Causa: App
     Bridge navega *dentro* de la app a `/`, sin `shop`, y el loader del índice devuelve la portada, que está fuera
     del layout de `app.tsx` (sin `s-app-nav`). No hay petición de documento a esa hora; las otras veces que pulsó
     el nombre se recargó la página entera, con `shop`, y funcionó. Arreglo: `clientLoader` en el índice, que dentro
     del iframe va a `/app`. Descartado `rel="home"`: según los tipos de App Bridge, oculta «Home» del menú.
  2. **«N selected · Products» se quedaba en 20**: contaba la selección de otras páginas, pero Export/Remove solo
     actúan sobre la visible y «Select all» la reemplaza. Arreglo: la selección se limpia al cambiar de página o de
     filtro.
  - Los dos van en #141, segundo commit `2925c2c`. Los tres tests nuevos fallan sin el cambio; vitest 265/265.
  - Desplegado solo en `vio-sync-demo` a las 13:34 UTC (`vio-sync-demo-r0egenpd6`). Comprobado en el bundle
    desplegado: el módulo de `/` lleva `if(window.top!==window.self)throw r("/app")`.
  - Ojo: el `rm -rf .vercel` de los despliegues borra `.vercel/react-router-build-result.json`, que está versionado
    (lo subió `698bc77`). Lo restauré antes de commitear. Los despliegues no dependen de él, porque Vercel lo
    regenera al compilar.
- **13:34 UTC, respuesta a Alan en la tarjeta:** qué era cada cosa, cómo volver a probarla y que siga con las listas 3
  y 4.
- **#141 desplegado en las cinco apps de clientes y mergeado** (Angelo, 13:35 UTC: «despliégalo en todas y mergea
  tú», «y le avisas»; otra excepción puntual a ADR-0001):
  - desplegado `2925c2c` = `custom/client-app` (`d671672`) más los dos commits, con vitest 265/265, entre las 13:37 y
    las 13:38 UTC. Deploys: `vio-sync-gladkokken-i3ae8qp0g`, `vio-sync-makeupmekka-dkmyb59mh`,
    `vio-sync-client-4jxsanuh3`, `vio-sync-careless-95vqachfj`, `vio-sync-floyd-h456cemi3`; la demo ya tenía
    `vio-sync-demo-r0egenpd6`;
  - en las seis, `healthz` da ok y el bundle desplegado lleva `window.top!==window.self` en la ruta `/`. En los logs
    de los 10 minutos siguientes, ningún error;
  - para volver atrás: los deploys de #140 (`…-4kslmvd6h`, `…-p5203oc83`, `…-ei8pysj8i`, `…-601rwnwuu`,
    `…-dpbj7vsc0`; demo `…-b895jasot`);
  - mergeado a las 13:39 UTC con los 14 checks de CI en verde (merge commit `a528ea4`). `custom/client-app` es
    idéntica a lo desplegado. Esta vez no se borró el archivo versionado de `.vercel`: solo se quitan `project.json`
    y `README.txt` entre enlaces;
  - 13:40 UTC: aviso a Alan en la tarjeta.
- **13:42 UTC, Alan valida los dos arreglos** (el menú y el contador funcionan bien). Pregunta si hay forma de
  exportar todo de una vez o si con muchos productos hay que ir página a página.
  - **13:44 UTC, respuesta:** hoy sí, de 20 en 20. Lo más rápido: «Not exported» → «Select all» → «Export selected» →
    «Next» y repetir. Primero escribí que los 20 siguientes entraban en la misma página; lo corregí en el mismo
    comentario: la app marca los exportados al momento, pero Vio tarda unos segundos por producto en importarlos y,
    al recargar antes, vuelven a salir un rato como no exportados.
  - **Para Angelo (producto):** exportar todo lo filtrado de una vez, o por colección. Villoid tiene más de 10.000
    productos en Shopify y para exportar 136 hizo unas 30 tandas. La acción del servidor ya acepta hasta 1.000 ids.
- **13:48 UTC, Alan propone** un selector de 20 / 50 / 100 productos por página, como alternativa a «exportar todo»,
  para que lo decida Angelo.
- **14:11 UTC, reporte de la lista 3:** los 8 puntos dan lo esperado. Sus dos ⚠️ en las búsquedas no son fallos: el
  «(antes, 0)» de la tarjeta era el comportamiento previo a #140. Pidió que le tildara lo que diera por bueno; tildé
  los 8 con sus capturas como base. **Fallo grave:** con los tres filtros en blanco, «No products match your
  filters».
  - **Causa, demostrada con `polaris.js` del CDN en una página aparte:** `<s-option value="">` se pinta como un
    `<option>` nativo sin atributo `value`, así que vale su texto. Elegir «All statuses» mandaba
    `status=All statuses`, el loader buscaba `status:All statuses` y salían 0 productos; «All products» mandaba
    `synced=All products`. Afecta a las seis apps desde que existe el filtro. El botón ⓧ del buscador sí manda `""`.
  - **Arreglo:** [vio-shopify-sync#142](https://github.com/vio-live/vio-shopify-sync/pull/142)
    (`fix/filtro-todos`, `3053bbd`). Las opciones «todos» valen `ALL` (`"all"`), `setFilter` lo traduce a quitar el
    filtro, y `statusParam` / `syncedParam` (`app/lib/filterParams.ts`) ignoran cualquier valor desconocido en el
    loader y en el cliente. Comprobado con `polaris.js`: la opción vale `"all"` y se sigue viendo «All statuses».
    vitest 270/270; los dos tests de la ruta fallan sin el cambio.
  - **Desplegado solo en `vio-sync-demo`** a las 14:18 UTC (`vio-sync-demo-9q9a5hivb`; para volver atrás,
    `vio-sync-demo-r0egenpd6`). En el bundle desplegado, `b="all"` y `value:b` en las dos opciones «All».
  - La prueba local necesitó un servidor: se usó un `.claude/launch.json` temporal en `vio-shopify`, en el puerto
    8791, porque el 8765 lo ocupa un `http.server` de otra sesión del 25/11. Se borró al acabar.
  - **14:18 UTC, respuesta a Alan:** el arreglo, cómo volver a probarlo (punto nuevo en la lista 3), la aclaración de
    las búsquedas y que le queda la lista 4.
- **#142 desplegado en las cinco apps de clientes y mergeado** (Angelo: «despliégalo en todas, mergea tú y le
  avisas»):
  - desplegado `3053bbd` = `custom/client-app` (`a528ea4`) más el arreglo, con vitest 270/270, entre las 14:26 y las
    14:27 UTC. Deploys: `vio-sync-gladkokken-gjp9r29p1`, `vio-sync-makeupmekka-jmc7601f2`,
    `vio-sync-client-3r88r4gaf`, `vio-sync-careless-8xn26zoic`, `vio-sync-floyd-8d43dde5j`; la demo ya tenía
    `vio-sync-demo-9q9a5hivb`;
  - en las seis, `healthz` da ok y el bundle del home lleva `="all"`. En los logs de los 10 minutos siguientes, ningún
    error;
  - para volver atrás: los deploys de #141 (`…-i3ae8qp0g`, `…-dkmyb59mh`, `…-4jxsanuh3`, `…-95vqachfj`,
    `…-h456cemi3`; demo `…-r0egenpd6`);
  - mergeado a las 14:28 UTC (merge commit `bb53890`), con los 14 checks en verde. `custom/client-app` es idéntica a
    lo desplegado.
- **14:26 UTC, Alan valida #142 en la demo** («Ahora sí»; él lo tildó). Propone enseñar el número de productos que
  encuentra cada búsqueda o filtro, porque comprobar la lista 3 página a página fue tedioso.
- **14:29 UTC, aviso a Alan:** #142 en todas las apps y mergeado; sus propuestas, apuntadas para Angelo; le queda la
  lista 4.
- **14:33 UTC, Alan crea los códigos de la lista 4** en la demo (`VIO-DEMO10` y `VIO-DEMO-SHIP`, con capturas). A
  las 14:54 pregunta si la lista está bien.
- **15:12 UTC, lista 4 comprobada en prod.** Le respondí con unos 18 minutos de retraso, porque la vuelta de la
  guardia llegó tarde.
  - En Shopify, por `codeDiscountNodes` con el token de la app: `VIO-DEMO10`, Basic, 10 % en todo, activo y sin
    límites; `VIO-DEMO-SHIP`, envío gratis, activo. Además, 3 códigos de ejemplo de la dev store.
  - En Vio, con la misma llamada que el selector de la campaña (`POST /coupons/list` de extensions, puerto 8000 del
    pod, `{ data: { userId: 1322 } }`): `connected: true`, `missingScope: null`, 5 códigos. `VIO-DEMO10`
    `supported: true` («10 % on everything»). `VIO-DEMO-SHIP` `COUPON_NOT_SUPPORTED` (`free_shipping`).
    `coupons/resolve` da lo mismo para los dos. **Primera vez que Vio lee en prod los códigos de una tienda con el
    token de una app custom desplegada.**
  - Tildada la lista 4, con la salida en la tarjeta.
- **Estado de KSIF4mm8:** 1) 3/4 (falta «Cancel», que ya no se puede repetir en la demo), 2) 3/3, 3) 9/9, 4) 3/3.
  Cómo se cierra lo decide Angelo.
- **15:12 UTC, Alan pasa a [S8MLhT5c](https://trello.com/c/S8MLhT5c)** (imágenes de producto: copias que no
  vuelven a la tienda, WebP y tamaños; 32 puntos en QA y, en prod, solo mirar). La creó la sesión de imágenes de hoy
  ([journal](2026-11-30-imagenes-copias-que-no-vuelven-y-webp.md)). La guardia sigue sus reportes ahí también;
  antes de tocar nada de imágenes, mirar ese journal por si esa sesión ya está en ello.
- **16:39 y 16:46 UTC, S8MLhT5c:** Alan pide un XML para probar. Después cuenta que con el feed de Boots las
  imágenes se quedan en boots.no.
  - **Verificado en QA (solo lectura):** importó 4.002 productos en la cuenta **1348** (ids 416275–420282, 15:59–16:13
    UTC, origen `NATIVE`, fuera de `product_feed`, que solo tiene el feed 1 de Kondomeriet). A las 16:53, 1.568
    productos con imagen nuestra (`container-staging.vio.live`) y 2.442 imágenes todavía en boots.no. El job de
    copia (`imagesConsolidate` en products) va en orden de id, unos 28 productos por minuto con 1 réplica: de 416461
    a las 16:03 a 417848 a las 16:53. **No es un fallo; miró a mitad.** Debería acabar hacia las 18:20 UTC.
  - **Observación para la sesión de imágenes / Angelo:** con una importación grande, la tienda sigue sirviendo sus
    URLs durante horas, porque la copia es secuencial. En prod, Boots (2.562 imágenes) tardaría ~1,5 h al mismo ritmo.
    Desde aquí, boots.no devuelve 503; el job de QA sí las descarga.
  - **16:55 UTC, respuesta a Alan:** la explicación con ids copiados y sin copiar (416300/416301 frente a
    420200/420201), y un feed pequeño adjunto (`vio-qa-feed-imagenes.xml`, 5 entradas, una por punto de la lista A,
    dos de ellas variantes) para subir como Gist secreto. Le aviso de que lo que importe antes de las 18:20 puede
    esperar en la cola.
- **17:42 UTC, la copia de Boots en QA se frena:** de 418010 (17:05) a 418392 (17:42), unos 10 productos/min frente a
  28 antes. Estimación corregida a Alan en la tarjeta: acaba hacia las 21:00 UTC, no a las 18:20. Alan sin actividad
  en Trello desde las 16:46 UTC.
- **18:34 UTC, S8MLhT5c, punto A1:** Alan importa el feed pequeño (subido a
  `containerqasc.blob.core.windows.net/public/vio-qa-feed-imagenes.xml`, cuenta **1349**, 18:00 UTC, productos
  420291–420294) y las imágenes siguen en boots.no.
  - **Esta vez sí era un fallo.** El `consolidate-images-user` de 1349 se encoló (`queueImageConsolidation`) y no
    había empezado una hora después. El de 1348 (Boots) se reentregaba de dos en dos cada ~14 minutos desde las
    16:05. Causas, leídas en `product.busConsumer.service.ts` de `develop`:
    1. `receiver.subscribe` con las opciones por defecto, así que el bloqueo solo se renueva ~5 minutos, y la copia
       de una cuenta entera iba en un solo mensaje durante horas. El bloqueo caducaba y el mensaje volvía con su
       número de orden, por delante de los nuevos.
    2. El manejador de la DLQ devuelve a la cola todo lo que le llega (17:34 y 17:48), así que el bucle no acaba.
    3. Varias vueltas a la vez sobre 1348 explican que la copia bajara de ~28 a ~9 productos/min.
  - **Arreglo:** [products#74](https://github.com/vio-live/vio-products-microservice/pull/74)
    (`fix/consolidacion-por-tandas`, `743dd1d`, merge `9cbac12`). `imagesConsolidateByUserBatch` copia lotes de 25
    en orden de id desde `afterId` y el consumidor encola el siguiente al final de la cola. Desaparece el reencolado
    por `someError`, que nunca se disparaba. `imagesConsolidateByUser` (el endpoint HTTP) no cambia; el manejador de
    la DLQ, tampoco. Tests: `images-consolidate-batch.spec.ts`, 4, que fallan sin el cambio. Se corrieron en local
    con ts-jest sin diagnósticos y sin el setup de base de datos, porque el `node_modules` local no tiene `sharp`.
    tsc: 0 errores en los archivos tocados.
  - **Desplegado en QA** (merge a `develop`, run 46489082513, 18:52–18:59 UTC; pod nuevo a las 18:57). En el primer
    minuto: 1349, 8 productos en 12 s y fin de la cadena; **1299 (Kondomeriet), 11 productos que también estaban
    atascados**; 1348, lotes de 25 en ~9 s. En la base: los 4 productos de Alan con imagen
    `container-staging…/product-images/<40>`, y las variantes S y M de 420294 con su copia cada una (A6). Boots,
    2.768/4.002 a las 19:01.
  - **19:01 UTC, respuesta a Alan:** el fallo, el arreglo, lo comprobado y que siga con A1 a A5.
- **19:00–19:20 UTC, products#74 comprobado en QA y llevado a prod.**
  - QA: las cadenas desde `afterId: 0` son solo los tres mensajes de 1348 que esperaban en la cola (18:59–19:00); después,
    ninguna más y nada por la DLQ. **Boots terminó a las 19:16 UTC**: 4.002/4.002 productos con copia, y las 4.007
    imágenes de 1348 en `container-staging`.
  - Prod: en las últimas 12 h no hubo ningún `consolidate-images-user`, así que hoy no estaba pasando. Pero mañana a las
    04:13 corre Boots y, según el journal de imágenes, una parte de sus copias vuelve una vez a la URL del feed y se
    encola una copia grande. Release [products#75](https://github.com/vio-live/vio-products-microservice/pull/75)
    (`release/consolidacion-por-tandas` desde `master`, cherry-pick de `743dd1d`; solo los 3 archivos; el código
    fuente queda idéntico al de `develop`). Mergeado a las 19:11 UTC (`5672bd2`); run 46492449684 en verde a las
    19:19. Products en prod: 2/2 réplicas nuevas, Nest arrancado, procesando el bus sin errores; API 200. Para
    volver atrás: revertir `5672bd2` en `master`.
  - 19:21 UTC, aviso a Alan: A1 ya se puede cerrar y el arreglo está en prod.
- **19:27 UTC:** Alan tilda el A1 de S8MLhT5c. Prod a las 19:47: products sin errores propios del cambio; un
  `addShippingOrReturnPrevious … 503` puntual en la importación Shopify del producto 421187 (19:40), ajeno a #75.
- **20:08–20:10 UTC, Alan cierra la lista A de S8MLhT5c** (A2–A6, con capturas). Verificado en la base de QA y en
  su feed (`containerqasc…/vio-qa-feed-imagenes.xml`): 420291 a 1000.00 con la misma copia (`7053a012…e15f270d.jpg`);
  420292 con la imagen nueva copiada; 420293 con la primera copia intacta (`86708d40…`) y la segunda copiada aparte
  (`8b346695…`); 420294 con S y M copiadas. 20:20 UTC, confirmación a Alan; le quedan B–F.
- **20:55 y 21:06 UTC, lista B de S8MLhT5c (Woo y Shopify):** Alan tilda B1–B3. Verificado en QA: Shopify 420296
  (cuenta 1340, editado a las 21:05, 1 imagen nuestra y sin duplicar) y Woo 420295 (cuenta 1331, `WOOCOMMERCE`,
  editado a las 20:53, 2 imágenes nuestras y distintas). 21:19 UTC, confirmación a Alan; le queda B4.
- **21:48–22:14 UTC, S8MLhT5c:** Alan tilda B4, C1, C2 y C4 con capturas.
  - **B4 no cubre lo que pide:** probó páginas de Vev y GraphQL (Vio lee las imágenes copiadas), pero B4 es publicar
    desde Vio hacia la tienda y ver que la imagen llega. Lo dejé tildado como él lo marcó, con la nota, y se lo pedí
    para mañana.
  - C1, C2 y C4 van por su palabra y sus capturas; no los verifiqué en la base.
  - 22:16 UTC: cola para mañana en la tarjeta (B4, C3, D, F; E espera a la SDK 0.44.0).

## Decisions
- **Angelo, ~14:24 UTC: «tienes autorización para desplegar, no me pidas más por hoy».** Los arreglos de lo que
  reporte Alan hoy se despliegan en las seis apps y se mergean sin volver a preguntar, y se le avisa en la tarjeta.
  Antes, para #141 y #142, lo pidió explícitamente («despliégalo en todas, mergea tú y le avisas»). Vale solo para
  hoy, 30/11.
- Con esa autorización, también se llevó a prod el arreglo de la copia de imágenes (products#75), porque la
  importación de Boots de las 04:13 del 1/12 lo habría disparado. Fue una release solo con ese commit, como las
  anteriores de products.

## Blockers
- Ninguno técnico abierto. (El acceso de Alan al admin de `vio-demo` se resolvió: entró a las 12:44 UTC.)

## Next
- **Cierre de la guardia, 22:52 UTC** (QA se apaga a las 23:00). Alan, sin actividad desde las 22:16.
- **Hoy, en resumen.** KSIF4mm8 (Vio Sync en la demo) quedó completa salvo «Cancel», que no se puede repetir. Salieron
  cuatro arreglos en las seis apps de clientes, todos mergeados: #141 (el «200», el menú y el contador) y #142 («All
  statuses»). Se arregló la copia de imágenes por lotes (products#74 en QA, #75 en prod). De S8MLhT5c (imágenes):
  A 6/6 verificado; B1–B3 verificados; B4 por repetir; C1, C2 y C4 por su palabra.
- **Cola de Alan para mañana** (escrita en S8MLhT5c a las 22:16): B4 (publicar desde Vio hacia la tienda), C3, D y F;
  E cuando Angelo publique la SDK 0.44.0.
- **Para Angelo:** escribir a Villoid (la condición, que Alan lo probara, está cumplida; texto en el journal del
  26/11); cerrar KSIF4mm8 sin «Cancel»; qué hacer con los 200 productos de prueba de la demo; Vipps para la demo
  (número de organización y pasar la tienda a NOK) o la URL del artículo de QA de Replit para probar el código
  automático.
- 1/12, después de las 04:13 UTC: en prod, que el `consolidate-images-user` de Boots vaya por lotes (`processed:… lastId:… more:`) y termine, sin reentregas ni DLQ. La sesión de imágenes también tiene programada la comprobación de Boots.
- Angelo decide si se hace «exportar todo lo filtrado» o «por colección» en Vio Sync, o el selector de 20 / 50 / 100 por página y el número de resultados por búsqueda que propone Alan.
