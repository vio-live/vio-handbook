---
status: accepted
date: 2026-12-05
deciders: [angelo, claude]
---

# ADR-0050: Un código de la tienda que no se combina con descuentos de producto va solo junto a las promociones

Completa la [ADR-0044](0044-promociones-automaticas-de-la-marca.md) y la
[ADR-0049](0049-promociones-tope-cache-pago-y-pedido-en-shopify.md) en un punto: qué pasa cuando el carrito lleva a la
vez una promoción automática de la marca y un código de su tienda.

## Contexto

La ADR-0044 decía «por línea gana el mejor descuento, código o promoción». El 5/12, con las promociones de la marca
piloto ya en prod, Angelo pidió que funcionen con los códigos que la tienda tiene de verdad. La SDK enseña el campo
«Rabattkode» cuando el artículo lo activa, o cuando el enlace trae `?vio_discount=`.

En su tienda:
- PARTY25 y EKSTRA25 se combinan con descuentos de producto;
- de los códigos abiertos a cualquier cliente, casi todos dicen que **no** se combinan con ninguno (`combinesWith`).

La documentación de Shopify dice que, cuando dos descuentos no se pueden combinar, se aplica el mejor para el carrito.
Se comprobó en el checkout de la web de la marca, con un código del 15 % sobre todo que no se combina:

| Carrito | Web de la marca | Vio prod antes |
|---|---|---|
| Vestido de PARTY25 (1 139) + abrigo sin promoción (1 499) | Solo el código: −395,70, total 2 242,30 (PARTY25 fuera) | PARTY25 al vestido y el código al abrigo: −509,60, total 2 128,40 |
| Dos vestidos de PARTY25 | Solo PARTY25: −569,50, total 1 708,50. El código no se usa | Igual |

Vio rebajaba más que la tienda cuando el carrito mezclaba líneas con y sin promoción. Además, extensions solo pasaba
`combinesWith` en los códigos de envío gratis.

## Decisión

- **extensions:** los códigos de porcentaje llevan su `combinesWith`, como los de envío gratis
  ([extensions#91](https://github.com/vio-live/vio-extensions-microservice/pull/91)).
- **shopcart (`cart-discounts.ts`, `cartDiscounts`)**
  ([shopcart#136](https://github.com/vio-live/vio-shopcart-microservice/pull/136)):
  - cuando el carrito tiene alguna promoción que aplica, se calcula con dos tipos de opción:
    - el conjunto de los que se combinan con descuentos de producto, o no lo dicen;
    - cada código, y cada promoción, que no se combina, por separado;
  - gana la opción que más ahorra al carrito. Un empate deja el conjunto que se combina;
  - dentro del conjunto, como antes: en cada línea, el mejor descuento.
- Si gana el conjunto, el código que no se combina no rebaja nada, pero el carrito lo sigue llevando. extensions ya lo
  quita del pedido de Shopify (`droppedCode`), así que la tienda no cuenta un uso que la web no contaría.
- No cambian:
  - los códigos de Vio (no dicen `combinesWith`): siguen combinándose;
  - un carrito sin promociones;
  - las promociones entre ellas cuando las dos se combinan (PARTY25 y EKSTRA25).

  Una promoción que no se combina, como CHARMS20 en la tienda de la marca, va sola frente a las demás.
- Prod: [extensions#92](https://github.com/vio-live/vio-extensions-microservice/pull/92) y
  [shopcart#137](https://github.com/vio-live/vio-shopcart-microservice/pull/137), 5/12 hacia las 20:05 UTC. Solo afecta a
  carritos con promociones, y en prod solo las tiene la tienda de `SHOPIFY_PROMOTIONS`.

## Alternativas descartadas

- **Seguir con el mejor descuento por línea:** Vio cobraría menos que la web de la marca con los códigos que más se usan.
- **Que un código siempre quite las promociones, o al revés:** no es lo que hace Shopify. Elige lo que más ahorra al
  carrito, y lo comprobamos en los dos sentidos.
- **Sumar dos descuentos en la misma línea:** Shopify solo lo hace en Plus y con etiquetas en los dos descuentos. No se
  modela; sigue ganando el mejor de la línea.

## Consecuencias

- Con un código que no se combina, el comprador ve el código puesto y, si las promociones ahorran más, un descuento que
  no crece. La web hace lo mismo: el código no se usa.
- Los empates exactos no se han visto en la web. Se deja la promoción porque es lo que el carrito ya tenía.
- Una tienda que cambie el `combinesWith` de un código lo verá en Vio cuando caduque la caché del código.
