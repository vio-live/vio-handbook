---
date: 2026-12-09
session: "Reel: pantalla completa sí o no desde Vio, y números por configuración"
participants: [angelo, claude]
status: live
---

# Reel: la configuración del reproductor se decide en Vio

## Goal
Angelo (9/12): activar o no la pantalla completa del reel desde Vio, para probar configuraciones sin pasar por Replit,
y ver qué configuración vende más y menos.

## Done
- Decisión escrita: [ADR-0054](../../decisions/0054-reel-configuracion-del-reproductor-desde-vio.md).
- Cuatro PR abiertos, ninguno mergeado:
  - [vio-campaigns-microservice#68](https://github.com/vio-live/vio-campaigns-microservice/pull/68) (→ develop): el
    ajuste `player.fullscreen` en el borrador y en el documento publicado.
  - [vio-web-sdk#213](https://github.com/vio-live/vio-web-sdk/pull/213) (→ main): el reel obedece el ajuste, sección
    «Player» en el editor, y un arreglo aparte (una reproducción interrumpida al cambiar de documento dejaba el reel
    en pausa).
  - [vio-analytics#52](https://github.com/vio-live/vio-analytics/pull/52) (→ main): números del reel por revisión.
  - [webapp-vio-commerce#131](https://github.com/vio-live/webapp-vio-commerce/pull/131) (→ develop): «By
    configuration» en la tarjeta de vídeo de la campaña.
- Antes, el mismo día: [ADR-0053](../../decisions/0053-reel-revision-nueva-en-la-misma-visita.md) y la guía para
  Replit del reel que viene entero de la SDK
  ([handoff](../../handoff/2026-12-09-vio-reel-replit-sdk-only.md), borrador).

## Decisions
- Una configuración es una revisión publicada: se compara antes y después por fechas, no con un reparto simultáneo de
  lectores. Un A/B de verdad queda como siguiente paso.
- No se publica la SDK en npm por ahora (Angelo: vienen más cambios).

## Blockers
- Nada llega a lectores ni al dashboard de staging hasta que haya publicación en npm y los cuatro merges.
- Tras el merge de analytics#52 hay que desplegar el colector (staging; prod con el OK de Angelo).

## Next session
- Orden de merge: campaigns#68, web-sdk#213, analytics#52 (y despliegue del colector), webapp#131.
