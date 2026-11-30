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

## Decisions

## Blockers
- El acceso de Alan al admin de `vio-demo` lo da Angelo; no consta si ya lo tiene.

## Next
