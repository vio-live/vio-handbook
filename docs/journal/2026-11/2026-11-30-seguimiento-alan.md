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

## Decisions

## Blockers
- **#141 en las apps de clientes:** necesita el OK de Angelo para desplegar en las cinco y mergear.
- El acceso de Alan al admin de `vio-demo` lo da Angelo; no consta si ya lo tiene.

## Next
