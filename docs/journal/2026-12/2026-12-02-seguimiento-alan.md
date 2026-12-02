---
date: 2026-12-02
session: guardia
participants: [angelo, claude]
status: live
---

# Session — 2026-12-02 — guardia sobre Alan (S8MLhT5c, imágenes)

## Goal
Cerrar los dos puntos que le quedan a Alan en S8MLhT5c (imágenes de producto): F5 (prod, después de la importación
de las 04:13 UTC) y E6 (el reel). Ayer quedó en A–D completos, E 8/9 y F 4/5
([journal del 1/12](2026-12-01-seguimiento-alan.md)).

## Done
- **09:10 UTC, arranque.** QA arriba (200). Alan sin actividad en Trello desde las 21:15 UTC de ayer; mandó a Angelo
  un resumen («el 99 % de la tarjeta re-testeado», faltan E6 y F5).
- **F5 comprobado en prod.** A las 04:13 UTC, tras la importación, la consolidación de imágenes de la cuenta 1308
  (Boots, `consolidate-images-user`) terminó en una pasada (`processed:4 lastId:422676
  more:false`), un solo consumo, sin reentregas. A las 09:10 UTC el HTML del artículo de Boots tiene 0 fotos de
  `www.boots.no`, 70 direcciones distintas de `container.vio.live` (103 `.webp`, 17 `.jpg`) y las 17 fichas con
  `"sizes":{`.
- **E6, por qué no se podía probar y cómo se prepara.** En QA, la surface 13 tiene dos experiencias: la 1 (campaña 12,
  ya inactiva) y la 2, «Tst», en la campaña 30 (activa, sponsor 1342), creada el 16/11 pero vacía y sin publicar. El
  editor del dashboard acepta un vídeo por URL (proveedor `url`); el MP4 del reel de prueba sigue en pie (200,
  15 MB). Productos de 1342 con imagen nuestra y tamaños: 416094 y 420300.
- **09:13 UTC, respuesta a Alan** en S8MLhT5c: F5 confirmado, que lo tilde; para E6, los pasos (rellenar «Tst» con ese
  vídeo y esos productos, publicar, abrir `reel.html` con `experience=2&campaign=30`).
- **Aparte, prod:** el pod `products-55fccf9985-pszh7` se reinició ayer a las 19:03 UTC (exit 1): una llamada a
  `http://extensions/shopify/handleProductUpdated/422097` cortada por la malla (`upstream connect error … connection
  termination`) quedó sin capturar y tumbó el proceso. Pasado a Angelo.

- **09:29–10:32 UTC, vueltas sin actividad de Alan.** El reel «Tst» sigue vacío.
- **10:45 UTC, tarjeta nueva para Alan, [#494 i6y0IdLw](https://trello.com/c/i6y0IdLw)** (pedido de Angelo: los códigos
  pasan a Replit; Alan prueba el flujo completo con foco en Replit, crea el código en Shopify y fuerza el front). 7 listas,
  35 puntos: códigos en su Shopify, campaña nueva en la surface 13 con la marca 1340, artículo en el CMS de la copia de
  Replit, camino feliz con el código de campaña, campo «Rabattkode», front forzado y después de pagar. Lo comprobado para
  prepararla:
  - la copia de pruebas ya inicializa la SDK con `discountField: true` (el campo sale aunque el artículo no tenga
    código propio);
  - sus artículos llevan `vioSurfaceId` de Replit: la surface de prod (`9447de1e…`) contesta en
    `/api/vio/public-config`, la de QA (`f17c3ac0…`, la del artículo de prueba de la campaña 30) responde
    «Vio-surface er ikke tilgjengelig». **Bloquea la lista 3**; pasado a Angelo, que está hablando con Replit;
  - la tienda `alan-test-supplier` (1340) en QA: `connected=true`, sin falta de permiso, pero Shopify da 401
    (`unavailable: status_401`, token caducado). Alan tiene que arrancar la app gemela (`custom/client-app`) antes;
  - en la surface 13 no hay campaña de la marca 1340 (solo la 12, la 30 y la 32): la crea Alan.

- **11:03–15:12 UTC, vueltas sin actividad de Alan.** La surface de QA de Replit sigue «ikke tilgjengelig» en cada vuelta.
- **15:27–15:38 UTC, Alan empieza la #494:** listas 1 y 2 tildadas. Comprobado desde QA: `coupons/list` de la 1340
  responde 200 (la app gemela vuelve a refrescar el token) con sus 10 códigos `QA-R*` y el estado correcto de cada uno
  (5 válidos; `QA-REXP` caducado, `QA-RFUT` programado; `QA-RSHIP`, `QA-RBXGY`, `QA-RONCE` no soportados con motivo).
  Campaña 36 «Shopify Alan»: surface 13, marca 1340, canal 529, `QA-RCOL15` activo (`source: store`, sin `problem`).
  15:43 UTC, confirmado en la tarjeta; la lista 3 sigue pendiente de la surface de QA de Replit.

- **16:12 UTC, la surface de QA de Replit ya contesta** (`environment: testing`, `api-staging.vio.live`). Con su key, el
  bootstrap (`/v2/mobile/config`) trae las campañas 36, 30 y 32; la 36 con sponsor 1340, `discountMethods: [vipps]`,
  `discount.ref` de `QA-RCOL15` y `discountCode: null`; el texto del código no aparece. Avisado a Alan: lista 3
  desbloqueada.

- **16:21 UTC, lista 3 de la #494 tildada:** artículo `replit-codigos-alan` en la copia de Replit (surface de QA
  `f17c3ac0…`, sponsor 1340, campaña 36, Vio activado; carrusel con los 9 productos y dos bloques sueltos). Comprobado en
  el HTML del artículo y con `coupons/resolve`: `QA-RCOL15` cubre 8 de los 9 del artículo; fuera queda 412004
  («Ølglass 35 cl»). `QA-RPROD20` cubre 411996 y 411997. Confirmado a Alan con esa tabla para las listas 4 y 5.

- **16:32–17:47 UTC, Alan sin acciones** (ni en Trello ni pedidos en QA).
- **18:01–18:15 UTC, lista 4 de la #494 tildada (6/6).** Compra 1 = orden 4778 (QA, 18:12 UTC, Vipps, 239,50 NOK,
  `price_compare_at` 280, envío 10) = pedido Shopify #1116 (`supplier_shopify_order_id` 19053320863902). Carrito:
  Harvey ølkrus variante 6 a 270, «Rabatt lagt til», −40,50 (15 %), solo Vipps. Shopify: `QA-RCOL15` en el pedido,
  pagado 239,50. Dashboard de Vio: 239,50. Network: el bootstrap trae `discount.ref` y `discountCode: null`. 18:19 UTC,
  confirmado a Alan (y que no pegue la respuesta entera del bootstrap, que trae la key pública del canal).

- **18:20–18:26 UTC, lista 5 de la #494, puntos 1–3 tildados.** 1 y 2 bien (`  qa-r10  ` entra; la fila muestra el
  código tal cual se tecleó). En el 3 faltaban los tres no soportados (`QA-RSHIP`, `QA-RBXGY`, `QA-RONCE`); pedidas
  sus capturas a las 18:29 UTC. Hallazgo menor: con `COUPON_NOT_STARTED` la SDK 0.44.1 enseña el texto genérico
  «Rabattkoden kunne ikke brukes.» (`couponReasonText` no tiene caso para ese motivo). Mejora para Angelo, junto a la
  miniatura de la confirmación de una 0.44.2.

- **18:29–18:34 UTC, lista 5 de la #494, puntos 4 y 5 tildados**, y las capturas de los 3 no soportados del punto 3
  («Rabattkoden kan ikke brukes her.»: cerrado).
  - `QA-RPROD20`: −75,80 = 20 % de 379 (411997); el resto sin rebaja. Bien.
  - `QA-RMIN500`: con 2 unidades (558) entra; al bajar a 1 (279) la rebaja desaparece y el cobro es correcto (orden
    4779: ítem 279, envío 10, sin `price_amount` ni `price_compare_at`, como cualquier orden sin descuento; pedido de
    Shopify `19053351403678`). **Hallazgo de front (SDK 0.44.1):** tras bajar del mínimo, el campo «Rabattkode» sigue
    mostrando el código con «Fjern», como aplicado, sin el motivo («Handlekurven er under minstebeløpet…»). Para
    Angelo. Falta la captura de teclear el código por debajo de 500 (pedida).
  - Orden 4780 (18:35 UTC): 411998 a 40,41 (44,90 −10 %), total 50,41; pendiente de que Alan la cuente.
  18:38 UTC, respuesta a Alan.

- **18:42 UTC, `QA-RLIMIT1` (1 uso) entra dos veces:** órdenes 4780 (18:35:56) y 4781 (18:38:33), 2 min 37 s, las dos a
  50,41 (411998 −10 %). A las 18:46 `coupons/resolve` ya da `COUPON_USAGE_LIMIT`. Es la limitación aceptada por Angelo
  el 17/11 (`QA-LIMIT1D`, órdenes 4759/4760): Vio usa la cuenta de usos de Shopify, que llega con minutos de retraso.
  18:47 UTC, explicado a Alan; que lo tilde con esa nota.

- **19:11–19:21 UTC, #494:** `QA-RLIMIT1` tildado con la nota de la limitación; lista 5 completa salvo la captura de
  `QA-RMIN500` por debajo del mínimo (pedida tres veces). «Bruk» se bloquea al primer clic (una llamada); texto con
  `<b>` y comillas sale como texto («Rabattkoden finnes ikke.»), sin inyección. Lista 6, punto 1: `?vio_discount=QA-R10`
  gana al de la campaña (−10 %, «Rabatt (QA-R10)»); vacío lo olvida y vuelve el 15 % de la campaña. 19:24 UTC,
  confirmado.

- **19:26–19:27 UTC, #494:** captura de `QA-RMIN500` por debajo del mínimo («Handlekurven er under minstebeløpet…»):
  lista 5 cerrada (8/8). 100 caracteres sin romper el campo. Lista 6, punto 2 (recargar, atrás/adelante, cerrar y
  abrir) tildado por su palabra, sin descuento doble. 19:34 UTC, confirmado.

- **19:37 UTC, #494 lista 6 punto 3 (dos pestañas) tildado, con un hallazgo posible.** Antes de pagar, la pestaña 1
  enseñaba 379 + 10 = 389, sin descuento, campo vacío y Stripe activo (el código se quitó con «Fjern» en la otra
  pestaña). La orden 4782 (19:35:55 UTC, Vipps) se cobró 332,15 con el 15 % de la campaña (−56,85), y el «Takk» lo
  enseña así. El carrito y el cobro no coinciden (a favor del comprador). Hipótesis sin verificar: tras «Fjern», la SDK
  vuelve a aplicar el código de la campaña al construir el pago (`ensureDiscountCodes` antes de checkout/pago). Pedido
  a Alan: el importe de la pantalla de Vipps y repetirlo en una sola pestaña. 19:43 UTC.

- **19:47–19:49 UTC, #494:** Alan dice que la pestaña 1 sin código «es porque se quitó» y no contesta las dos
  preguntas. Lista 6 punto 4 tildado: `QA-RCOL15` desactivado en Shopify con el carrito abierto → al pulsar «Betal med
  Vipps», «Rabattkoden er ikke lenger gyldig. Handlekurven er oppdatert – prøv igjen.» y total 389. Bien. El código
  quedó desactivado: pedido que lo reactive (es el de la campaña 36). Repetida la petición de la prueba en una sola
  pestaña. 19:53 UTC.

- **19:49–20:57 UTC, Alan sin acciones.** `QA-RCOL15` reactivado en Shopify (Vio lo resuelve como válido a las 20:00).
  La prueba en una sola pestaña no llegó (ninguna orden nueva tras la 4782). **20:57 UTC, guardia cerrada.**

## Decisions
- La #494 se prueba en QA con la copia de Replit apuntando a la surface de QA (`f17c3ac0…`, campaña 36, marca 1340,
  tienda `alan-test-supplier`): Alan crea los códigos, la campaña y el artículo él mismo, como pidió Angelo («flujo
  completo», «crear el código en Shopify y forzar el front»).
- `QA-RLIMIT1` dentro de los primeros minutos: se trata como la limitación aceptada el 17/11, no como fallo nuevo.

## Blockers
- **Hallazgos de front para Angelo (SDK 0.44.1), candidatos a una 0.44.2** junto con la miniatura de la confirmación
  (`it.imageUrl` en `.confirm-thumb`, del 1/12):
  1. Al bajar del mínimo con `QA-RMIN500` puesto, la rebaja desaparece y el cobro es correcto, pero el campo sigue
     mostrando el código con «Fjern» y sin el motivo («Handlekurven er under minstebeløpet…»).
  2. `COUPON_NOT_STARTED` enseña el texto genérico «Rabattkoden kunne ikke brukes.» (`couponReasonText` sin ese caso).
  3. Dos pestañas: tras «Fjern» en una, la otra enseña el carrito sin descuento (389) pero el pago lleva el 15 % de la
     campaña (orden 4782, 332,15). Hipótesis por el código: `askedDiscountCode` (el «Fjern») vive solo en la página que
     lo pulsó; la otra sigue queriendo el código de la campaña y lo aplica al construir el pago. Falta la prueba en una
     sola pestaña.
- **Prod:** el pod `products-55fccf9985-pszh7` se reinició el 1/12 a las 19:03 UTC por un error de axios sin capturar
  (llamada a `extensions /shopify/handleProductUpdated/422097` cortada por la malla). Pasado a Angelo.
- **S8MLhT5c:** F5 comprobado (Alan no lo ha tildado); E6 sin hacer (el reel «Tst» de la campaña 30 sigue vacío).
- **Decisiones de Angelo que siguen abiertas:** release a prod de products#76 y orders#55; QKC (F3); fotos por variante
  en el dashboard; KSIF4mm8 sin «Cancel»; 1vZPbtOG (Kondomeriet, parada desde el 20/11).

## Next session
- #494 (27/35): lista 6, puntos 5–9 («Active» apagado, «Kjøp nå med Vipps», red lenta, teléfonos reales, cambiar de
  artículo) y lista 7 (fulfill, reembolso de una línea con descuento, comentario final). Pedirle la prueba en una sola
  pestaña del hallazgo 3.
- S8MLhT5c: que Alan tilde F5 y haga E6 con los pasos del comentario de las 09:13 UTC.
- Arrancar la guardia al empezar el día de Alan y preguntar una vez por la autorización de despliegue (hoy no hubo
  respuesta: no se desplegó nada).
