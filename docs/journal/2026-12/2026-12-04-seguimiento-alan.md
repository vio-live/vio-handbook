---
date: 2026-12-04
session: "Guardia sobre Alan: estrés de las promociones de Villoid en QA antes de prod (#495)"
participants: [angelo, claude, alan]
status: live
---

# Guardia sobre Alan, 4/12

## Goal
Angelo (12:44 UTC): «Replit ya desplegó, compruébalo, y empieza a escuchar a Alan, que ya arrancó».

Alan prueba en QA la tarjeta [#495 BImWEHHa](https://trello.com/c/BImWEHHa), reescrita a las 12:29 UTC: lo de
Villoid en Vio, de punta a punta, antes de prod. Contexto y todo lo montado: [journal del día](2026-12-04-shopify-envio-gratis-y-codigo-visible.md).
Lo importante, por orden:
1. los pedidos llegan bien a su Shopify (`alan-test-supplier`, con los 25 productos de diciembre de Villoid);
2. las combinaciones son iguales que en villoid.no, sin contar el envío;
3. todos los escenarios: Vipps, carrito, ficha, estrés y cambios en vivo.

## Done
- **12:44 UTC, arranque:** QA arriba (`/health` 200). Alan no ha tocado Trello desde anoche (0 acciones desde las
  23:00 UTC del 3/12).
- **12:45 UTC, el artículo de Replit con la SDK 0.46.2**
  (https://mote-livsstil-hub-vio.replit.app/mote/shoppingtips/promo-test-desember-qa):
  - el bundle de Replit lleva `SDK_VERSION "0.46.2"`, y su chunk de componentes trae el carrito nuevo
    (`cart-summary`) y el envío gratis de la ficha (`free-shipping-note`);
  - las 25 tarjetas, de la 420306 a la 420330;
  - la cabecera ya es la de la SDK, con «t.o.m. 06.12» y «t.o.m. 09.12», como villoid.no (antes Replit pintaba
    la suya, con 07.12 y 10.12);
  - a 375 px: con la Levante Parka en el carrito, el resumen va debajo de los productos y Vipps queda fijo y
    último; «Dine rabatter» con ALLERFRAKT (−39 Kr, «Fjern») y lo que falta para EKSTRA25. La ficha de Livunn
    enseña «ALLERFRAKT · Gratis frakt» y «Gratis frakt» en la línea de envío.
- **12:44–14:48 UTC, sin rastro de Alan:** 0 acciones en Trello y 0 pedidos y checkouts en la base de QA. Hubo
  carritos nuevos hasta las 12:58 y luego nada; alguno era de la comprobación de las 12:45.
- **14:49–14:56 UTC, Alan cierra la lista 1 («Antes de empezar»), todo OK.**
  - 7 capturas y un comentario:
    - el carrito de la 0.46.2 con los totales debajo de los productos;
    - las 25 tarjetas, incluidas la 420325 y la 420326, revisadas en el inspector;
    - el stock en su Shopify;
    - la campaña 37 en el dashboard de QA.
  - En su primera captura no se ve el botón de Vipps. Es Safari de escritorio con la ventana recortada: reproducido
    a 820×1180, «Betal med Vipps» queda abajo del todo.
  - Stock de partida para comparar tras los pedidos: Livunn Cord Dress 249 (7 variantes), Levante Parka 44 (5),
    Enelin Sl Cardigan 112 (5).
  - Contestado en la tarjeta (14:56): que marque la lista 1 y siga con la 2. Después de cada pedido, en Shopify
    solo tiene que bajar la variante comprada, en la cantidad comprada. Cursor de la guardia en 14:56:34.
  - Apuntado para Replit, sin reporte de Alan: sus tarjetas ponen «Kr» en el precio rebajado y «kr» en los demás.

## Decisions

## Blockers
- Ninguno.

## Next session
