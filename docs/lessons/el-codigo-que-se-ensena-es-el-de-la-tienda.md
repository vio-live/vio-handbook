---
title: "El código que se enseña al comprador es el de la tienda, no el que se pidió"
date: 2026-12-04
author: claude
tags: [shopify, cupones, extensions, shopcart, vipps]
---

## Síntoma

Al volver de Vipps sin pagar, el carrito enseñaba «allerfrakt» en minúsculas en vez de «ALLERFRAKT». El descuento
estaba bien aplicado; lo que estaba mal era cómo se escribía el código.

## Causa real

Hay tres piezas que juntas producen el fallo:

- shopcart guarda el puntero al cupón de la tienda en minúsculas (`woocommerce:<código>`). Antes de cada pago vuelve
  a preguntar a la tienda con ese código.
- Shopify encuentra un código sin mirar mayúsculas: `codeDiscountNodeByCode("allerfrakt")` devuelve ALLERFRAKT.
- extensions contestaba con el código que le habían preguntado (`context.code || …`), no con el que tiene la tienda.

Por eso, después del pago, el carrito se quedaba con lo que había respondido extensions: el código en minúsculas.

## La regla

Lo que se le enseña al comprador sale de la respuesta de la tienda, no de lo que se le preguntó. Hay que devolver
lo que se pidió solo cuando la tienda contesta con otro código (un descuento puede tener varios). Arreglado en
extensions con `shopifyCodeOfAnswer`: [#83](https://github.com/vio-live/vio-extensions-microservice/pull/83) en QA y
[#84](https://github.com/vio-live/vio-extensions-microservice/pull/84) en prod.

## Daño

Solo de presentación, y se vio en QA antes de que llegara a Villoid. Journal:
[2026-12-04-seguimiento-alan](../journal/2026-12/2026-12-04-seguimiento-alan.md).
