---
date: 2026-12-04
session: "Envío gratis antes de elegir transportista, SDK 0.46.0, ALLERFRAKT y el código de campaña visible por campaña"
participants: [angelo, claude]
status: live
---

# Envío gratis en el carrito, SDK 0.46.0 y ALLERFRAKT

## Goal
Angelo contestó (9:10 UTC) las tres decisiones que quedaron del 3/12
([journal](2026-12-03-shopify-promociones-en-qa-y-endless.md)):
- sí a desplegar shopcart #128 en QA;
- sí al código de envío gratis «ALLERFRAKT», como código real visible, y visible solo si la campaña lo elige;
- sí a una 0.46.0 de la SDK.

## Done
- **shopcart [#128](https://github.com/vio-live/vio-shopcart-microservice/pull/128)** mergeada en develop (`7b4f4d1`) y
  desplegada en QA (run 47304777715: build y deploy correctos).
  - Sin transportista elegido, el envío gratis se calcula contra la tarifa más barata: un carrito de la campaña 37 con
    PARTY25 y EKSTRA25 da `shipping_discounts` con 39 kr y total 1 693,50.
  - En la página de Replit, que sigue con la 0.45.0, el carrito ya enseña «Frakt ~~39 Kr~~ Gratis».
- **SDK 0.46.0:**
  - [#187](https://github.com/vio-live/vio-web-sdk/pull/187) mergeada (`6093ba1`), con el commit de release y la
    0.45.1, que nunca se publicó, metida en el changelog de la 0.46.0;
  - build y `npm pack --dry-run` correctos en `~/vio-commerce/worktrees/sdk-publish-0460`;
  - la publica Angelo; la 0.45.1 no se publica.
- **ALLERFRAKT** creado en `alan-test-supplier`: envío gratis, solo Noruega, combinable con descuentos de producto.
  Es el código de la campaña 37 en lugar de SNAGES.
- **La app gemela de QA** se paró al cerrar la sesión de anoche. El token de la tienda caducó a las 08:51 y el dashboard
  no podía leer los códigos. Se volvieron a arrancar el túnel, `app dev` y el bucle de tokens.

## Decisions
- **Códigos de campaña visibles solo si la campaña lo elige** (Angelo, 4/12):
  - un interruptor por código, apagado por defecto;
  - por defecto sigue la regla del 11/11: un cupón de la tienda también vale en la web de la marca;
  - se implementa con una columna `surface_campaign_discount_code.show_code`, la API de campaigns, el interruptor del
    dashboard y shopcart enseñando el código cuando está encendido.
- **Una sola 0.46.0** con #186 y #187, en vez de publicar la 0.45.1 aparte.

## Blockers
- Ninguno.

## Next session
- Revisar, mergear y desplegar en QA las PRs del interruptor (kernel con la migración, campaigns, webapp y shopcart).
- Encender el interruptor en la campaña 37 y comprobar que el carrito dice «ALLERFRAKT».
- Con la 0.46.0 publicada: Replit sube a la 0.46.0 y añade 420325 y 420326 al artículo.
- Poner al día la #495 de Alan.
