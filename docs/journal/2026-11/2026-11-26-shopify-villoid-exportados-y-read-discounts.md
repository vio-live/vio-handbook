---
date: 2026-11-26
session: "Shopify: Villoid ve 0 exportados (listings con timeout) y read_discounts en las seis apps de clientes"
participants: [angelo, claude]
status: live
---

# Villoid ve 0 exportados, y el permiso de códigos en las apps de clientes

## Goal
Daniel (Villoid) escribió el 25/11 en Slack:
- en la app, «Exported to Vio» sale vacío y «Connection & log» dice 0 productos exportados;
- usan sobre todo códigos de descuento, y sin ellos un artículo solo con precio rebajado queda flojo.

Angelo: buscar el estado de los códigos de Shopify y de las pruebas de Alan, y arreglar todo a la vez.

## Done
- **Causa de los 0 exportados.** La exportación estaba bien: la cuenta 1323 tiene **166 productos** en Vio, todos
  `SHOPIFY`. Lo que fallaba era la lectura de la lista.
  - Las dos pantallas salen de `GET /api/listings?page=0&size=1000`. La app corta a los 10 s y cuenta el fallo como 0.
  - Logs de `vio-sync-client`, 25/11 14:04–14:09 UTC: todas las llamadas terminan en `failed: timeout`.
  - En base-api esas mismas llamadas tardaron entre 7 y 120 s. Los reintentos de la app las amontonaron; algunas
    dieron 400 a los 120 s.
  - El servicio de productos convierte la moneda de cada variante, dos veces cada una, cuando se piden variantes,
    y `/api/listings` las pide por defecto. Medido en prod contra `products/findSearch/1323` con los filtros de
    base-api: **11,8 s con variantes** (166 productos, 894 variantes, 1,8 MB) y **1,4 s sin ellas** (0,6 MB).
  - El 2/11 eran 136 productos y la llamada todavía entraba en los 10 s.
- **Arreglo:** [vio-shopify-sync#138](https://github.com/vio-live/vio-shopify-sync/pull/138) añade `&variants=false`
  a `vio.listings()`. La app solo usa `id`, `originId` y `title`.
  - Comprobado en prod que `variants: "false"` como string, que es como llega desde el query de base-api, salta la
    conversión: 166 de 166 con `originId` y `title`.
  - vitest 242/242, `tsc` limpio y CI verde. **Sin mergear al cierre.**
- **Estado de los códigos de Shopify:**
  - el backend está en prod desde el release del 17/11 (extensions #79, con los arreglos línea a línea de #78);
  - las pruebas de Alan están completas: Trello [#490 XRMIf1WS](https://trello.com/c/XRMIf1WS), cupones de Shopify,
    33/33; [#480 DiIsksLg](https://trello.com/c/DiIsksLg), Woo y códigos de Vio con Vipps, 74/74;
  - lo único que faltaba era el permiso: las seis apps de clientes seguían con su versión de octubre, sin
    `read_discounts` ([#136](https://github.com/vio-live/vio-shopify-sync/pull/136) mergeado y nunca desplegado).
- **`read_discounts` desplegado en las seis apps** (OK de Angelo, «ve con ello»):
  - antes, `config pull` de cada una y comparación por contenido con el `toml` del repo: el único cambio era el scope;
  - `shopify app deploy --allow-updates --no-input`, primero en la demo y comprobando los tokens antes de seguir;
  - versiones nuevas: `vio-sync-4` en demo, Gladkokken, Makeup Mekka y Careless; `vio-sync-3` en Floyd y Villoid;
  - después del deploy, `/internal/token` da 200 en las cinco tiendas instaladas y los 15 permisos de antes siguen
    vigentes. Ninguna aceptó todavía `read_discounts`: Shopify se lo pide a cada tienda al abrir la app;
  - en prod, `POST extensions/coupons/list` responde `connected: true, missingScope: read_discounts` para 1322,
    1323, 1324, 1325 y 1327. Cuando acepten, el selector de la campaña lista sus códigos sin tocar nada más.
- **Arreglo desplegado en los seis proyectos de Vercel** (OK de Angelo, «despliega», con #138 todavía sin mergear):
  - por ADR-0001 no lo mergeé yo; desplegué la punta de la rama del PR, `6445241`, que es exactamente
    `custom/client-app` (`5fa6e06`) más el commit del arreglo. Cuando se mergee no hace falta volver a desplegar;
  - vitest 253/253 en el worktree del deploy;
  - deploys nuevos: `vio-sync-demo-ofpc7us87`, `vio-sync-gladkokken-6w01ffwg0`, `vio-sync-makeupmekka-e2bxval3b`,
    `vio-sync-client-3aws1fw9s`, `vio-sync-careless-6gbi1d9yk`, `vio-sync-floyd-ds4u8r1j1`. Los seis dominios de
    producción apuntan a ellos y `healthz` da 200. Para volver atrás en Villoid: `vio-sync-client-75c8st80e`;
  - el manifiesto del navegador sigue en `manifest-6aa160b4`, como era de esperar: `vioEndpoints.ts` es solo de
    servidor, así que el manifiesto no sirve para saber qué build está en producción; lo que vale es `vercel inspect`;
  - comprobado en prod desde un pod de base-api, con la key de 1323 y la misma llamada que la app:
    `GET /api/listings?page=0&size=1000&variants=false` da HTTP 200 en **1,75 s**, 0,6 MB, 166 productos, los 166
    con `originId` y `title`;
  - logs de los 30 minutos siguientes: ningún `failed`; nadie había abierto todavía las pantallas de la app.
- **#138 mergeado** a las 12:00 UTC (merge commit `1fd057c`, como los PR anteriores). Lo mergeé yo por orden expresa
  de Angelo («mergea tú»), que es una excepción puntual a ADR-0001. `custom/client-app` queda idéntica a lo
  desplegado (`git diff 6445241 1fd057c` vacío) y los seis dominios siguen en los mismos deploys tras el merge.
- **Revisión «¿está todo en prod?»:** lo de Villoid está en la campaña **5 «Villoid test»** (Aller 1330, surface 1,
  marca principal 1323, sin fin). La web de la surface 1 va con la SDK 0.41.1 desde el 25/11, que ya aplica códigos
  de campaña (hacen falta ≥ 0.40.1). En prod hay un solo código elegido, el de Faves (campaña 4 × 1301); para la
  5 × 1323 no hay ninguno, y se elige cuando Villoid acepte el permiso.
  - **Corrección:** primero dije que campaigns [#37](https://github.com/vio-live/vio-campaigns-microservice/pull/37)
    (regalo del código en el canal y chequeo diario) no estaba en prod; me fié del blocker del 25/11 sin mirar el
    repo. **Está en prod desde el 25/11:**
    - campaigns: release [#47](https://github.com/vio-live/vio-campaigns-microservice/pull/47) a las 15:00 UTC; la
      imagen de prod es la build 65 = `e799abf`, la punta de `main`;
    - migración 1793300: aplicada (`surface_campaign_discount_code.problem` y `problem_notified_at` existen en prod);
    - shopcart #125, la cobertura con los regalos: release
      [#126](https://github.com/vio-live/vio-shopcart-microservice/pull/126) a las 15:14 UTC; `src/modules/discount`
      es idéntico entre `main` y `develop`;
    - api `POST /notifications/saveStatic` en `master`; dashboard: webapp #117 vía la release #118;
    - CronJob `campaigns-discount-check` (06:00 UTC): hoy revisó 1 código, el de Faves, con 0 problemas y HTTP 200.
- **Floyd no instaló nunca.** Su link venció el 5/11 y `/internal/token` sigue en 409 `no_session`. La app y el
  proyecto de Vercel están listos (registro del playbook); si quieren seguir, hay que crear otra app, como con Villoid.

## Decisions
- **Combinar dos códigos en una compra no se hace por ahora.** Shopify sí lo permite, pero lo calcula su checkout,
  y los pedidos de Vio se crean por la Admin API con los importes ya calculados. Haría falta replicar las reglas
  de Shopify (`combinesWith`, primero los descuentos de producto, después los de pedido) en shopcart y extensions.
  Primero se mira si los códigos de Villoid tienen la combinación activada.
- Varios códigos en paralelo ya funcionan sin desarrollo: uno por campaña, uno por link (`?vio_discount=`) o el
  campo «Rabattkode» si la página lo activa.

## Blockers
- Ninguno técnico. Falta que Villoid abra la app y acepte `read_discounts`.
  - 29/11: terminó la vigilancia de 72 h y ninguna tienda aceptó. Comprobado a mano: demo, Gladkokken, Makeup Mekka,
    Villoid y Careless dan token 200 con los 15 permisos de antes, sin `read_discounts`; Floyd sigue en 409 `no_session`.
- > [claude, 2026-11-30] **La espera terminó.** Alan probó KSIF4mm8 el 30/11 en la demo (18 de 19 puntos; «Cancel»
  > no se puede repetir). Lo que encontró se arregló y está en las seis apps, mergeado:
  > [#141](https://github.com/vio-live/vio-shopify-sync/pull/141) (el «200» tras «Update», el menú y el contador) y
  > [#142](https://github.com/vio-live/vio-shopify-sync/pull/142) («All statuses»). Vio lee en prod los códigos de la
  > demo con el token de la app. El mensaje a Daniel ya se puede mandar. Detalle en el
  > [journal de la guardia](2026-11-30-seguimiento-alan.md).
- **Mensaje a Villoid:** listo abajo; lo mandan Angelo o Michael. **En espera** (Angelo, 26/11) de que Alan pruebe en
  la demo lo que verá un cliente al abrir la app actualizada. Tarjeta [KSIF4mm8](https://trello.com/c/KSIF4mm8)
  (Dev / To do, Alan, creada el 30/11 con el OK de Angelo, «hazlo»). Angelo pidió que la tarjeta no mezcle a Villoid.
  - Tienda `vio-demo` (cuenta 1322), misma build y misma versión de la app que los clientes. La demo no ha aceptado
    el permiso a propósito, para que Alan vea la pantalla igual que un cliente.
  - **Simular el fallo de Villoid:** con los 11 productos de la demo no sale nunca. Medido el 30/11 en prod con la
    llamada de antes (`/api/listings?page=0&size=1000`, con variantes): demo 0,4 s; Villoid **12,05 s** (166
    productos), por encima del corte de 10 s; con `variants=false`, 1,7 s.
  - **Preparado por Claude el 30/11** (Angelo: «osea preparar», «impórtalos tú»), para que Alan solo haga lo que hará
    un cliente (abrir la app, el permiso y ver sus productos):
    - CSV de 200 productos × 6 variantes (plantilla oficial de Shopify; vendor «Vio Test», etiqueta
      `vio-test-katalog`) importado en el admin de `vio-demo` desde el Chrome de Angelo, sin publicar en todos los
      canales (solo Online Store). El campo de archivo de Shopify vive en un shadow DOM que las herramientas del
      navegador no alcanzan: el CSV se generó dentro de la página y se cargó con `DataTransfer`. El stock quedó en 0
      (la plantilla nueva no lo aplicó en una tienda con varias ubicaciones); da igual para la lista.
    - Comprobado por la Admin API (token de la app demo): 200 productos, 1.200 variantes.
    - Exportados a Vio con la misma llamada que «Export selected» (`POST /api/products/shopify-sqs {ids}` con la
      key de 1322), en 10 tandas de 20: las 10 dieron 200. Vio tardó ~8 min en importarlos; las tandas 7 y 8
      llegaron las últimas, y por un momento pareció que se habían perdido. Resultado: 211 productos de 1322 en Vio.
    - **Fallo reproducido**: `/api/listings` de 1322 con variantes, 15,0 y 15,4 s (211 productos, 1.211
      variantes, 1,66 MB); sin variantes, 1,6 y 2,3 s.
    - La demo sigue sin aceptar `read_discounts`.
  - **Filtros del home de la app, revisados el 30/11** sin abrir la app (abrirla obliga a aceptar el permiso y le
    quitaría la prueba a Alan): un script corre la misma lógica del loader de `app._index.tsx` (las consultas a
    Shopify copiadas y los helpers de `exportFilter.server.ts` del commit desplegado, empaquetados con esbuild) contra
    `vio-demo`, dentro de un pod de extensions para que el token no salga. 60 combinaciones de búsqueda × estado ×
    exportación, recorriendo todas las páginas hacia delante y hacia atrás (309 llamadas): **estado, exportación y
    paginación, bien en todas** (todos 217 en 11 páginas; «Exported to Vio» 211; «Not exported» 6; sin duplicados
    ni huecos).
  - **Lo único raro, la búsqueda de varias palabras:** la vista normal busca con Shopify (`title:*…*`, palabra a
    palabra, en cualquier orden) y «Exported to Vio» busca el texto tal cual en `pageExported`, después de quitar
    `\ : * " ( )` del texto buscado pero no del título. El mismo texto da resultados distintos según el filtro:
    «Collection Snowboard: Liquid» (el título exacto de un producto exportado) o «collection liquid» encuentran 1 en
    la vista normal y 0 en «Exported to Vio»; «vio test 1» da 200 en la normal y 0 en la de exportados. No tiene que
    ver con #138 ni bloquea a Villoid.
  - **Arreglado en [vio-shopify-sync#140](https://github.com/vio-live/vio-shopify-sync/pull/140)** (Angelo,
    «arréglalo»). Al arreglarlo apareció cómo busca Shopify de verdad (sonda de
    24 búsquedas en la demo): por **palabras que empiezan por** lo escrito («board» no encuentra «Snowboard», «o» da
    2 y no 215; el `*` inicial de `title:*…*` no hace nada), y en `title:*a b*` **solo la primera palabra se limita
    al título**: las demás buscan en todos los campos, por eso «vio test 1» daba 200. El PR pone `title:` en cada
    palabra (`shopifyTitleQuery`) y hace que `pageExported` corte el título en palabras como Shopify y exija que
    cada palabra buscada sea el principio de alguna (`searchWords`). Comprobado con datos de la demo: con `title:`
    por palabra, Shopify coincide al 100 % con esa regla; en 28 combinaciones de búsqueda × estado, «Exported to
    Vio» y «Not exported» son exactamente lo de «All products» exportado y sin exportar. vitest 258/258, `tsc`
    limpio.
  - **#140 desplegado y mergeado** (Angelo, «despliégalo y mergea tú», otra excepción puntual a ADR-0001):
    - desplegada la punta del PR, `3e98d99` = `custom/client-app` (`1fd057c`) + el arreglo, con vitest 258/258;
    - deploys: `vio-sync-demo-b895jasot`, `vio-sync-gladkokken-4kslmvd6h`, `vio-sync-makeupmekka-p5203oc83`,
      `vio-sync-client-ei8pysj8i`, `vio-sync-careless-601rwnwuu`, `vio-sync-floyd-dpbj7vsc0`. Los seis dominios
      apuntan a ellos, `healthz` da ok y en los logs de los 15 minutos siguientes no hay errores;
    - para volver atrás: los deploys de #138 (`…-ofpc7us87`, `…-6w01ffwg0`, `…-e2bxval3b`, `…-3aws1fw9s`,
      `…-6gbi1d9yk`, `…-ds4u8r1j1`);
    - mergeado a las 11:18 UTC con los 14 checks de CI en verde (merge commit `d671672`). `custom/client-app` queda
      idéntica a lo desplegado.
  - A la tarjeta de Alan se le añadió la lista «3. Filtros» (8 puntos, con los números de la demo), y quedó anotado
    que #140 ya está desplegado.
  - La tarjeta quedó en dos listas: «Al abrir la app» (pantalla, Cancel, Update, no lo vuelve a pedir) y «Dentro de
    la app» (211 en «Exported to Vio» y en «Connection & log», nunca 0 al recargar).
  - Los productos de prueba se quedan en la tienda y en Vio prod hasta que Angelo decida.
  - Fuera de la tarjeta: los códigos (el cliente no los ve en la app) y la compra con código en prod, que se hace con
    Villoid cuando acepten (comprar con código ya está probado en QA, #490 33/33).

## Mensajes listos para mandar
**A Daniel (Villoid).** Comprobado en la demo (26/11): al abrir la app, Shopify muestra primero «Authorize Vio Sync»
(«Vio Sync needs access to: View store data · View discounts — Discount codes and promotions», botones Cancel y
Update), y la app no carga detrás. El link directo usa el handle de la app en cada tienda (sacado con
`currentAppInstallation.app.handle`): demo `vio-sync-3`, Gladkokken `vio-sync-2`, Makeup Mekka `vio-sync-4`,
Careless `vio-sync-5`, Villoid `vio-sync-6`.


> Hei Daniel!
>
> Takk for beskjed. Vi har sett på begge deler, og begge er klare.
>
> **Åpne Vio Sync her:** https://admin.shopify.com/store/villoid/apps/vio-sync-6
>
> Første gang ber Shopify dere godkjenne en ny tilgang: «Vio Sync needs access to: View discounts». Trykk
> **Update** (eller «Oppdater»). Vio leser bare rabattkodene, vi endrer ingenting. Appen åpner seg først når dette
> er godkjent.
>
> **1. Eksporterte produkter.** Eksporten deres har fungert hele tiden – dere har 166 produkter i Vio. Feilen lå i
> appen: listen over eksporterte produkter tok for lang tid å hente, og da viste appen 0. Det er rettet nå: dere ser
> alle 166 under «Exported to Vio» og i «Connection & log». Dere trenger ikke eksportere noe på nytt.
>
> **2. Rabattkoder.** Med den nye tilgangen kan Vio bruke rabattkodene deres fra Shopify.
>
> Slik fungerer det:
> - Hver kampanje bruker én kode, som velges i Vio. Kunden trenger ikke skrive noe: rabatten legges på automatisk i
>   artikkelen, og selve koden vises ikke. Vi kan også lage egne lenker med en annen kode, for eksempel til
>   nyhetsbrev eller Instagram.
> - Vi anbefaler at dere lager en egen kode for Vio, så dere ser hvilke salg som kommer derfra.
> - Støttes: prosent på hele handlekurven, på utvalgte produkter eller kolleksjoner, fast beløp per vare, og
>   minstebeløp for handlekurven.
> - Støttes ikke ennå: én gang per kunde, fri frakt, kjøp X få Y, rabatter fra apper og minimum antall varer.
> - Rabattkoder fungerer foreløpig bare med Vipps.
> - Én kode per handlekurv – to koder kan ikke kombineres foreløpig.
>
> Når dere har godkjent, sjekker vi hvilke av kodene deres som fungerer, og så avtaler vi hvilken som skal brukes
> i kampanjen.

**A Gladkokken, Makeup Mekka y Careless** (opcional, para que el aviso del permiso no los sorprenda):

> Hei! Vi har oppdatert Vio Sync-appen. Neste gang dere åpner den i Shopify, ber Shopify dere godkjenne en ny
> tilgang: lese rabatter. Trykk godkjenn – da kan Vio bruke rabattkodene deres fra Shopify i kampanjene. Vio leser
> bare kodene, vi endrer ingenting i butikken. Si fra hvis dere har spørsmål!

## Next session
> [claude, 2026-12-01] **Villoid aceptó `read_discounts` el 1/12 a las 13:22 UTC** tras el correo (en inglés) de
> Angelo, y ya ve sus 166 productos en la app. Sus códigos están recorridos: ninguno sirve para una campaña pública;
> se les pide uno propio para Vio. Detalle en
> [2026-12-01-shopify-villoid-permiso-y-colas](../2026-12/2026-12-01-shopify-villoid-permiso-y-colas.md).

1. Cuando Daniel abra la app, confirmar en `vercel logs` de `vio-sync-client` que no hay `failed: timeout` y que
   ve los 166.
2. Cuando Villoid acepte `read_discounts`:
   - `coupons/list` de 1323 para saber qué códigos admite Vio;
   - la consulta de `codeDiscountNodes`, para ver tipo, alcance, `appliesOncePerCustomer` y `combinesWith`;
   - con Daniel, elegir el código de la campaña y hacer una compra de prueba en prod (código y uso +1 en Shopify,
     Vipps cobra el neto) y cancelarla.
3. Si se decide, mandar a Gladkokken, Makeup Mekka y Careless el aviso del permiso nuevo (texto arriba).
4. > [claude, 2026-11-30] **La app pública (`master` de vio-shopify-sync) tiene dos de los fallos** arreglados solo
   > en `custom/client-app`:
   > - el «200» al abrir la app tras un permiso nuevo y el menú que desaparece: la ruta `/` llama a
   >   `authenticate.admin` sin `boundary` ni `clientLoader` (#141);
   > - el 0 de exportados con catálogos grandes: `listings` sin `variants=false` (#138).
   >
   > Los filtros de #140 y #142 no le afectan, porque su pantalla de productos es otra. Hay que portarlos antes de la
   > próxima versión de la app pública.
   >
   > [claude, 2026-12-01] **Descartado.** Angelo: los arreglos solo tienen que estar en las apps de cliente; no se
   > portan a `master`. Corrección a la línea anterior: `app.products.tsx` de `master` también tiene los patrones de
   > #140 (`title:*${safeQ}*`) y de #142 (`<s-option value="">`). Queda anotado por si algún día se retoma la app
   > pública, no como pendiente.
5. > [claude, 2026-11-30] La demo (`vio-demo`, cuenta 1322) se queda con 211 productos (200 de prueba «Vio Test», sin
   > stock) y con `read_discounts` aceptado. Si se borran o se quedan, lo decide Angelo.
