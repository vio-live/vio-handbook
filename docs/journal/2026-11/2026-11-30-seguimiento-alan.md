---
date: 2026-11-30
session: "Guardia sobre Alan: prueba de Vio Sync en la tienda demo (KSIF4mm8)"
participants: [angelo, claude, alan]
status: live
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

## Decisions

## Blockers
- El acceso de Alan al admin de `vio-demo` lo da Angelo; no consta si ya lo tiene.

## Next
- Angelo decide si se hace «exportar todo lo filtrado» o «por colección» en Vio Sync.
