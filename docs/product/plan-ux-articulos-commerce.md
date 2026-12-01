---
title: Plan de acción UX — artículos con commerce (a partir de Boots 25/11)
last-updated: 2026-12-01
owner: angelo
status: draft
---

# Plan de acción UX — artículos con commerce

Sale del análisis de Boots × Mote & Livsstil del 25/11/2026
([Google Doc para el cliente](https://docs.google.com/document/d/1di2M8Pq0tga-6Pnn5LF8JrvG_E9_3GRMgr-g8BCt7nY/edit),
cifras en el [journal del 27/11](../journal/2026-11/2026-11-27-boots-embudo-por-tiempo-y-bloque.md) y el
[del 26/11](../journal/2026-11/2026-11-26-aller-500k-eksponeringer-embudo.md)). Vale para cualquier artículo con
productos, no solo para Boots.

**Embudo del 25/11:** 500 000 exposiciones (Aller) → 2 755 abren el artículo (Replit) → 907 ven productos → 128 abren
uno → 11 al carrito y a la kasse → 2 compran. Un solo día con volumen: las tasas de abajo son orientativas.

## Ya hecho desde el 25/11 (falta medirlo con tráfico)

| Cambio | Cuándo | Qué debería mover |
|---|---|---|
| Tarjetas pintadas en el servidor por Replit (24 en el HTML) | 27/11, prod | «Ven productos / abren el artículo» (33 % el 25/11) |
| SDK 0.43–0.44: foto del CDN, menos peticiones, WebP | 27–30/11 | Lo mismo, sobre todo en móvil 4G |
| Ahorro tachado + «Du sparer» en carrito y kasse; logos de Kustom bajo el botón (SDK 0.42) | 26/11 | Carrito → compra |
| Envío de Boots a 1 kr para que no se lea «Gratis» | 25/11 | Sorpresas en la kasse |

La recomendación 1 del documento («vis produktene med en gang») ya está aplicada. Lo que falta es medir el efecto, y
el 26/11 solo hubo 6 lectores reales: hace falta otro empujón de Aller.

## Prioridades

Formato: **qué** · por qué (dato) · quién · esfuerzo · cómo se mide.

### P0 — Medir antes de rediseñar

1. **Próximo empujón de Aller con UTM y clics por teaser.** · Hoy 0 lectores con `utm_*` y los clics sobre las
   500 000 exposiciones solo los tiene Aller: no sabemos si el 0,55 % es el teaser o la página. · Angelo → Aller. ·
   Bajo. · Clics del teaser, `utm_source/medium/campaign` en el colector.
   Pedir además que el empujón sea **de noche**: quien llegó después de las 22 h abrió un 19 % (media 14 %) e hizo
   4 de los 11 carritos y las 2 compras.
2. **Cruce permanencia × productos por lector.** · «Quien se queda 10 s ve productos» se dedujo comparando totales,
   no lector a lector. Replit registra `dwellMs` y `scrollPct` con el mismo `ml_analytics_sid` que nos pasa. · Replit
   (CSV o acceso de lectura) + Vio. · Bajo. · Una tabla por lector: permanencia, vio productos, abrió, carrito.
3. **Instrumentar la caja de Kustom.** · 9 de 11 abren la kasse y no pagan, y hoy no vemos qué pasa dentro. La SDK
   ya escucha los eventos del widget (`installKustomListeners` en `src/core/checkout/payments/kustom.ts`: `load`,
   `shipping_option_change`, `can_not_complete_order`, `redirect_initiated`) pero no los manda a analítica. · Vio
   (SDK + contrato del colector, que rechaza nombres de evento que no conoce). · Bajo-medio. · Embudo de la kasse por
   paso: widget cargado → envío elegido → pago rechazado / redirect. Comprobar en la doc de Kustom si hay evento de
   dirección (`shipping_address_change` o similar) para tener un paso más.

### P1 — Montaje del artículo (lo que más mueve, y es editorial)

4. **El carrusel, dentro de la primera pantalla del móvil, con el producto estrella primero.** · El 73 % de las
   aperturas sale del carrusel (94 de 128). El primer bloque estaba a 1,1 pantallas: justo por debajo del pliegue.
   El calendario «25 Days of Beauty» trajo 49 de 128 aperturas, 5 de 11 carritos y 1 compra. · Replit/Aller (sitio
   del bloque) + Vio (orden de la colección o del slot). · Bajo. · % de lectores con impresión del carrusel y
   aperturas por lector.
5. **Una serie = un bloque.** · Los seis Good Intent sueltos (bloques 14–19) los vieron 73–130 lectores y se abrieron
   una vez. Los mismos productos en el carrusel: 24 aperturas. · Aller (editorial) con propuesta nuestra. · Bajo. ·
   Aperturas por bloque.
6. **Artículos más cortos.** · El 44 % ve un solo bloque, el 18 % llega al final de la primera sección y el 6 % ve el
   último producto. Por encima de unos 8–10 bloques, cada bloque más sobra. · Aller + Vio. · Bajo. · Profundidad de
   scroll y aperturas por bloque.
7. **Escribirlo como regla de montaje** en el [playbook de alta de marca](../playbooks/alta-marca-en-articulo.md):
   carrusel en la primera pantalla, estrella primero, series agrupadas, tope de bloques. · Vio. · Bajo.

### P2 — Carrito y kasse (SDK)

8. **«X kr igjen til fri frakt» en el carrito (y en la ficha si hay algo en el carrito).** · 3 de los 9 que
   abandonan la kasse llevaban menos de 399 kr, el umbral de envío gratis de Boots. Con Kustom y el Shipping
   Assistant de Boots, Commerce no conoce el umbral: el 1 kr es un marcador, no un precio. · Vio: un campo
   «umbral de envío gratis» en el perfil de marca (dashboard + Commerce + SDK). **Toca el schema compartido: avisar
   antes de cambiar `package-database`.** · Medio. · Abandonos en la kasse con carrito por debajo del umbral.
9. **Más adelante, si (8) funciona:** sugerir un producto que complete el importe que falta. · Vio. · Medio.
10. **Los otros 6 abandonos** (carritos de 599 y 1 798 kr, por encima del umbral) no se explican con el envío. No
    rediseñar la kasse hasta tener (3).

### P3 — Después de ver productos

11. **La tarjeta tiene que vender la oferta de un vistazo.** · La mitad de quien ve productos se va en menos de 10 s
    sin tocar nada; el artículo es de ofertas (40–50 % en calendarios y cajas). La tarjeta del artículo la pinta
    Replit en el servidor: comprobar que enseña precio anterior tachado o el % de descuento, como ya hacen carrito y
    kasse. · Replit, con referencia nuestra. · Bajo. · Aperturas por impresión del carrusel.
12. **Escritorio y tableta: no priorizar.** · 174 lectores, 15 aperturas, 0 carritos; muestra demasiado pequeña y el
    81 % del tráfico es móvil.

## Lo que no hacer todavía

- Rediseñar la kasse sin datos de dentro del widget (P0.3).
- Sacar tasas de conversión «de referencia» de este día para vender: 11 carritos y 2 compras no lo aguantan.
- Atribuir la diferencia entre la tarde y la noche a la versión de la SDK: coincide con el cambio a las 18:08 y no se
  puede separar de la hora.

## Siguiente paso

Con el próximo empujón de Aller (P0.1), repetir el embudo del 27/11 y comparar el paso «abren el artículo → ven
productos» con el 33 % del 25/11. Si no hay empujón previsto, (3) y (7) se pueden hacer ya; (4)–(6) se acuerdan con
Aller antes del siguiente artículo.
