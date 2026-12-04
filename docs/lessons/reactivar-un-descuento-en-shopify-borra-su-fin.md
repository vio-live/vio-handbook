---
title: "Desactivar y reactivar un descuento en Shopify le borra la fecha de fin"
date: 2026-12-04
author: claude
tags: [shopify, promociones, fechas, villoid]
---

## Síntoma

En la prueba de cambios en vivo, Alan desactivó EKSTRA25 en su tienda de QA y la volvió a activar. Después, en
Shopify seguía `ACTIVE` pero con `endsAt: null`. Antes acababa el 10/12 a las 00:30 UTC, igual que en Villoid.

## Causa real

Desactivar un descuento en Shopify le pone como fin «ahora». Reactivarlo le quita el fin. Nada avisa de que se ha
perdido la fecha que tenía.

Al volver a ponerla hay otra trampa: el admin de Shopify y Endless piden la fecha en la hora de la tienda. La tienda
de QA está en `America/New_York`. Alan escribió «10/12 00:30», que en esa tienda son las 05:30 UTC: cinco horas
tarde, y la cabecera de la SDK habría dicho «t.o.m. 10.12» en vez de «09.12».

## La regla

- Después de reactivar una promoción, comprobar su `endsAt` en Shopify y volver a ponerlo.
- Pasar las horas a la zona de la tienda (`shop { ianaTimezone }`) antes de dictarlas: «00:30 UTC del 10/12» es
  «9/12 19:30» en Nueva York y «10/12 01:30» en Oslo.
- La SDK trata `endsAt: null` como promoción sin final (`openEnded` en `core/promotions.ts`): la sigue mostrando, pero
  sin «t.o.m.». No falla, así que el error no se nota.

## Daño

Ninguno en QA. Para prod: si Villoid desactiva y reactiva una promoción, el artículo la enseñará sin final hasta que
vuelvan a poner la fecha. Journal: [2026-12-04-seguimiento-alan](../journal/2026-12/2026-12-04-seguimiento-alan.md).
