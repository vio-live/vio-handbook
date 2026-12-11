---
date: 2026-12-11
session: "Reel: últimos detalles con Angelo, SDK 0.53.0 y 0.54.0, colector en producción y el artículo de Faves en vivo"
participants: [angelo, claude]
status: live
---

# Reel: últimos detalles y salida a producción

## Goal
Angelo: «hoy vamos con los últimos detalles y ya lo hacemos que sea real» y «todo tiene que estar en prod hoy».
Dos sesiones: otra llevó el artículo de Faves, el setup y el release a producción de campañas y dashboard; esta,
los detalles del reel con Angelo en su teléfono, el colector, y revisar el trabajo de la otra. Horas en UTC.

## Done
- **Decisión escrita:** [ADR-0057](../../decisions/0057-reel-los-reels-de-una-pagina-se-juntan.md), un reel por
  bloque y un solo reproductor a pantalla completa para toda la página.
- **SDK 0.53.0** (en npm a las 16:20): [vio-web-sdk#220](https://github.com/vio-live/vio-web-sdk/pull/220).
  Los reels de la página se juntan; nombres de producto en dos líneas; avisos de primera vez con regla nueva
  (se dan por vistos tras 1,5 s en pantalla; un cuarto aviso, «añadir al carrito», en la ficha); cantidad y
  «Legg i handlekurv» fijos abajo en la ficha que abre el reel, con Vipps; etiquetas de la oferta y cuenta atrás
  sobre el vídeo y en la ficha. En la misma versión, el carrito con una píldora por código de la otra sesión
  ([#221](https://github.com/vio-live/vio-web-sdk/pull/221)).
- **SDK 0.54.0** (release [#225](https://github.com/vio-live/vio-web-sdk/pull/225); Angelo la publicó en npm a
  las 21:30): [#224](https://github.com/vio-live/vio-web-sdk/pull/224), los tres «últimos cambios» de Angelo
  (precio rebajado y etiquetas en rojo, título del vídeo algo mayor, tarjetas de producto en proporción al ancho
  del reel), y [#223](https://github.com/vio-live/vio-web-sdk/pull/223) (los componentes de React volvían a no
  recibir sus props).
- **Colector:** [vio-analytics#54](https://github.com/vio-live/vio-analytics/pull/54) (gestos por mitad de una
  prueba, y `tests[]`). Desplegado `e02e4e2` en staging y en **producción** (reinicio de prod a las 16:18) con
  el OK de Angelo. Comprobado: `/health`, la lectura `reel` responde con `tests`, y una visita interna quedó
  guardada. Vuelta atrás: redesplegar `a29de5f`.
- **Campañas:** [#76](https://github.com/vio-live/vio-campaigns-microservice/pull/76) (prueba A/B de los avisos
  por la puerta de operaciones) fusionado en `develop` y en QA. A producción, por la otra sesión:
  [#78](https://github.com/vio-live/vio-campaigns-microservice/pull/78) (release) y
  [#79](https://github.com/vio-live/vio-campaigns-microservice/pull/79) /
  [#80](https://github.com/vio-live/vio-campaigns-microservice/pull/80) (la puerta de operaciones abierta en
  producción). Dashboard: [webapp#135](https://github.com/vio-live/webapp-vio-commerce/pull/135).
- **En vivo** desde las 21:30–22:00: el artículo de Faves en moteoglivsstil.no
  (`/skjonnhet/trender/desemberfavorittene-fra-faves`), publicado por la otra sesión, con la SDK 0.54.0 y diez
  reels (reels 1 a 10 de la campaña 10 de producción).
- **Prueba A/B apagada en producción** a las 22:02, a petición de Angelo («desactiva el ab test y pon todos a
  full screen»): por la puerta de operaciones, el reel 1 quedó en «Full screen (on load)», sin prueba, revisión
  2. Los reels 2 a 10 no se tocaron (ADR-0057: decide el primero). Comprobado en el artículo vivo con teléfonos
  emulados, uno de ellos con la mitad B guardada: todos abren a pantalla completa. Vuelta atrás: restaurar la
  revisión 1 del reel 1.
- **Entrada suave en carrito y kasse:** [vio-web-sdk#226](https://github.com/vio-live/vio-web-sdk/pull/226),
  fusionado a las 22:44 con el «fusiona y prepara la versión» de Angelo. Lo que llega cuando ya están abiertos
  (píldoras de los códigos, la línea del regalo, filas de descuento, ahorro o envío, avisos y errores) se abre
  hasta su altura y aparece poco a poco, en vez de saltar. Probado en WebKit y Chrome con los componentes
  reales y datos simulados.
- **SDK 0.55.0 preparada, sin publicar:** release
  [#227](https://github.com/vio-live/vio-web-sdk/pull/227) fusionado en `main` (`56cbec7`) a las 22:46. Solo
  lleva #226. npm sigue en 0.54.0 y el artículo en vivo también.
- **Revisión del trabajo de la otra sesión** (varios códigos por campaña, quitar un código, carrito nuevo, lo
  que da un código): solo lectura, hallazgos pasados a esa sesión.

## Decisions
- ADR-0057 (Angelo): un reel por bloque; Replit elige un reel, nunca un vídeo; a pantalla completa, todos juntos.
- Los avisos de primera vez salen una vez por navegador. Angelo quiere medir en vivo avisos sí contra avisos no;
  la prueba está construida (#76, #54) y no se ha activado.
- La fila de compra fija es una opción de la ficha, apagada por defecto; la pide el reel para los productos que
  abre. Las fichas de otras páginas no cambian (alcance elegido por Claude, dicho a Angelo).
- 0.54.0 y no 0.53.1: #224 cambia cómo se ve el reel.
- El artículo salió sin prueba A/B y con todos los reels a pantalla completa (Angelo, 22:00).
- La puerta de operaciones de producción se usa solo con la palabra de Angelo para cada cambio.

## Blockers
- **El diálogo de cookies de Aller tapa el reel a pantalla completa** en la primera visita: cubre la fila de
  productos, y los avisos de primera vez corren y se dan por vistos debajo. Propuesta a Angelo, sin respuesta:
  que los avisos esperen mientras algo tapa el reproductor.
- En moteoglivsstil.no el rojo del precio rebajado es el del sitio (`#9a0808`), no el de Villoid (`#c40000`):
  el sitio fija `--vio-promo-price-color`. Recomendado dejarlo; sin respuesta.
- La entrada suave (#226, 0.55.0) no se probó contra un backend: QA estaba dormido. Tampoco en un iPhone real.
- No se comprobó si #76 (prueba de los avisos) está en la imagen de campañas de producción.
- Sin lectores reales todavía: la lectura `reel` de producción responde vacía.
- En el Mac de Angelo (Node 26) fallan 16 tests de la SDK también en `main` sin tocar
  (`klarna-confirm`, `cart-manager.quantity`, `vio-cart.stepper`): no dicen nada de un cambio.

## Next session
- Angelo publica la 0.55.0 en npm desde `main`; después Replit sube de 0.54.0 a 0.55.0 para que la entrada
  suave llegue a los lectores. Comprobarla entonces en el artículo vivo.
- Con lectores reales, leer los números del reel de producción y proponer (pantalla completa, avisos).
- El pago de prueba con Vipps en el artículo vivo queda para mañana con Michael (lo lleva la otra sesión).
- Pendientes de Angelo: los avisos y el diálogo de cookies; el rojo; si «el título» que pidió agrandar era el
  del vídeo.
