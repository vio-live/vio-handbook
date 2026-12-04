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
- **SDK 0.46.0 publicada** por Angelo (~10:00 UTC). npm la da como `latest`; el shasum (`e0150934…`, 40 ficheros) es
  el del paquete preparado en `sdk-publish-0460`.
- **Interruptor «Show the code to shoppers»**, mergeado y desplegado en QA:
  - kernel [package-database#39](https://github.com/vio-live/package-database/pull/39): migración 1793800000000, aplicada
    en la base de QA con el script idempotente del pod y registrada en `migrations`;
  - [campaigns#62](https://github.com/vio-live/vio-campaigns-microservice/pull/62): API (`PATCH …/discount-code { showCode }`);
  - [webapp#123](https://github.com/vio-live/webapp-vio-commerce/pull/123): el interruptor en la campaña. El webapp lo
    despliega Vercel (staging, 3b63890, 09:41 UTC), no GitHub Actions;
  - [shopcart#129](https://github.com/vio-live/vio-shopcart-microservice/pull/129): shopcart nombra el código cuando
    `show_code = 1`.
- **El gateway volvía a tapar el código.** Con el interruptor encendido en la campaña 37, shopcart contestaba
  `discount_code: "ALLERFRAKT"`, pero el gateway lo dejaba en null: desde el 11/11 pone a null todo código que llegue
  con `CAMPAIGN`, como red de seguridad. Solo pasaba el título del envío gratis.
  - Arreglo, sin quitar esa red: shopcart dice `discount_code_shown: true` cuando la campaña enseña su código
    ([shopcart#130](https://github.com/vio-live/vio-shopcart-microservice/pull/130)), y el gateway solo deja pasar el
    código con ese `true` ([graphql#52](https://github.com/vio-live/graphql/pull/52)). Da igual cuál se despliegue
    primero. Mergeadas y desplegadas en QA (10:05 UTC).
  - Verificado en QA:
    - con el interruptor encendido, carrito, checkout y envío gratis dicen «ALLERFRAKT»;
    - apagado, «Gratis frakt» y ningún código.
    - Queda encendido en la campaña 37, puesto en la base, porque el dashboard pide el login de Angelo.
  - En el carrito de la 0.46.0 (preview local contra QA): «Dine rabatter» con PARTY25 −284,75, EKSTRA25 −784,75 y
    ALLERFRAKT «Gratis frakt −39 Kr» con «Fjern»; «Frakt ~~39 Kr~~ Gratis (ALLERFRAKT)»; «Du sparer 1 108,50 Kr»;
    total 3 208,50. «Fjern» quita el código y el envío vuelve a 39 Kr. Sin errores en consola.
- **Texto para Replit** de la 0.46.0 en el
  [handoff](../../handoff/2026-10-15-replit-y-demo-web-a-commerce.md#sdk-0460-en-la-copia-de-replit-dine-rabatter-du-sparer-y-allerfrakt-412).
  Incluye 420325 y 420326, que faltaban en el artículo. Son del grupo sin promoción y el carrito los acepta sin variante.

- **Tarjeta de Alan reescrita** ([#495 BImWEHHa](https://trello.com/c/BImWEHHa), arriba de To do, 10:44 UTC).
  Angelo: explicarle qué cambió y por qué, que Villoid quería exactamente lo mismo que en su web, y que hoy lo estrese
  todo para mandarlo a prod.
  - **Descripción:** por qué, qué se hizo el 3 y el 4/12, lo que en QA es distinto de Villoid a propósito, dónde se
    prueba y los productos por grupo.
  - **Listas:** 7, con 32 pruebas:
    1. antes de empezar;
    2. igual que villoid.no;
    3. carrito;
    4. checkout y pago;
    5. estrés;
    6. dashboard y cambios en vivo;
    7. go / no-go.
  - Las 7 listas del 3/12 estaban sin marcar; se quitaron y queda una copia en el scratchpad de la sesión.
  - La gemela de QA sigue en la máquina de Angelo: Alan no arranca la suya hoy.
- **La cabecera del artículo de Replit no es la de la SDK.** Pone las condiciones delante de «t.o.m.» y las fechas sin
  el ajuste de la SDK: 07.12 y 10.12, cuando villoid.no y la SDK dicen 06.12 y 09.12 (PARTY25 acaba el 07/12 a la
  01:00 UTC y EKSTRA25 el 10/12 a las 00:30 UTC). Está como prueba en la lista 2 de Alan. Hay que pedirle a Replit que
  use la de la SDK.
- **Corrección:** la 0.45.1/0.46.0 no quita Apple Pay. Stripe y Apple Pay se ocultaron en la configuración del canal
  529 el 3/12. Corregido en el handoff.

## Decisions
- **Códigos de campaña visibles solo si la campaña lo elige** (Angelo, 4/12):
  - un interruptor por código, apagado por defecto;
  - por defecto sigue la regla del 11/11: un cupón de la tienda también vale en la web de la marca;
  - se implementa con una columna `surface_campaign_discount_code.show_code`, la API de campaigns, el interruptor del
    dashboard y shopcart enseñando el código cuando está encendido.
- **Una sola 0.46.0** con #186 y #187, en vez de publicar la 0.45.1 aparte.
- **El gateway no se fía de un código de campaña sin la señal de shopcart** (`discount_code_shown: true`). Así se
  mantiene la red de seguridad del 11/11 en vez de quitarla.

## Blockers
- Ninguno.

## Next session
- Pasar a Replit el texto de la 0.46.0 (handoff) y revisar su informe.
- Ver en el dashboard de QA el interruptor de la campaña 37 encendido; hace falta el login de Angelo.
- Seguir la #495 de Alan (estrés de hoy) y, con su go y el OK de Angelo, prod.
- Pedirle a Replit que use la cabecera de la SDK, no la suya.
- Prod, solo con autorización de Angelo:
  - migración 1793800000000;
  - kernel en los micros;
  - campaigns, webapp, shopcart #128/#129/#130 y graphql #52.
  El gateway y shopcart se pueden desplegar en cualquier orden.
