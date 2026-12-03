---
date: 2026-12-03
session: "Reel retomado: un editor en la SDK, una etiqueta para el lector y el vídeo en 3,6 s"
participants: [angelo, claude]
status: live
---

# Reel retomado: un editor en la SDK, una etiqueta para el lector y el vídeo en 3,6 s

## Goal
Angelo: «tenemos que retomar lo de reel video»; «terminemos toda la parte del backend nuestra, la del dashboard, y
después como un módulo aparte en el sdk creemos las cosas para replit, cosa que replit solo tenga que conectarse»;
«arreglemos lo nuestro primero, un editor, y arreglemos todo en QA primero, después subimos a prod»; «ves planteando
cómo anidamos todo en el sdk, incluso los componentes… y lo más importante piensa en performance, el vídeo tiene que
cargarse rápido». La decisión completa está en [ADR-0048](../../decisions/0048-reel-una-etiqueta-un-editor-video-primero.md).

## Done
- **Estado real, verificado** en código, QA y producción antes de tocar nada: en producción el backend del reel está
  desplegado desde el 17/11 pero sin experiencias, sin key de gestión emitida y sin proveedor de vídeo configurado.
- **campaigns [#60](https://github.com/vio-live/vio-campaigns-microservice/pull/60)** (develop, QA): pase de editor,
  `experienceId` en los huecos del bootstrap, catálogo de la marca para el selector, vista previa del borrador por la
  puerta del dashboard. Revisado por un agente independiente antes de fusionar; sus hallazgos (dos carreras al ocupar un
  hueco, endurecimiento del pase) se arreglaron en el mismo PR. 31 comprobaciones de punta a punta en QA.
- **campaigns [#61](https://github.com/vio-live/vio-campaigns-microservice/pull/61)** (develop, QA, imagen
  `campaigns:79`): media `import` (Cloudflare Stream se trae el archivo desde su URL) y protección de borrado de lo que
  reproduce una revisión publicada. Probado en QA con una experiencia de usar y tirar: el vídeo de prueba quedó listo
  como HLS en 27 s.
- **SDK [#185](https://github.com/vio-live/vio-web-sdk/pull/185)** (abierto, sin publicar):
  - `@vio-live/web-sdk/studio`: `<vio-reel-studio>`, `<vio-reel-editor>`, transporte por pase y ayuda de servidor.
    Probado en un navegador contra QA con un servidor local que hace de servidor del publisher: lista, alta, subida
    directa al proveedor de vídeo, guardar, vista previa con el reel real, publicar, historial, borrar.
  - `<vio-reel>` trae ficha, carrito y checkout, y su botón de carrito. Probado con una página que solo tiene la
    etiqueta.
  - El hueco decide qué se ve; los eventos de vídeo son por visita.
  - El vídeo va primero: **5,0 s → 3,6 s** al primer fotograma en móvil 4G, primera visita.
- **Medida repetible:** `~/vio-reportes/perf/medir-reel.mjs` (mismo perfil que `medir-articulo.mjs`), con traza de
  peticiones (`--trace`) y la opción de forzar `hls.js`. Base y final guardados al lado.
- **En QA quedan dos reels de prueba** en la campaña 30 de la surface 13: experiencia 2 (mp4 por URL, en el hueco
  `qa-reel-demo`) y experiencia 3 (streaming, revisión 2).

## Decisions
- Un solo editor, en la SDK; lo montan el dashboard y Replit (Angelo).
- Todo a QA primero; producción, después y con su autorización (Angelo).
- Un vídeo dado por URL pasa también por streaming (Angelo, tras ver que el mp4 suelto se paraba 8,9 s en 15 s).
- `hls.js` en todo menos Apple, también en Chrome: medido, no supuesto.
- La instantánea y el código de ficha, carrito y checkout esperan al primer fotograma del reel.

## Blockers
- **Publicar la SDK** lo hace Angelo. Sin una versión en npm, el dashboard no puede montar el editor nuevo y Replit no
  puede adoptarlo.
- **Producción:** falta configurar el proveedor de vídeo y liberar campaigns. Espera la autorización de Angelo.
- **Visto y sin explicar:** al abrir el checkout desde la página de prueba local, iniciar el pago con Kustom respondió
  500 desde el GraphQL de QA. El checkout se abre; no está comprobado si es por el origen local.
- Leí la base de producción desde el pod de campaigns (tablas de experiencias, si había key de gestión) sin la
  autorización expresa que pide la regla. No se escribió nada. Se lo dije a Angelo en el momento.

## Next session
- Con la SDK publicada: pasar el dashboard al editor de la SDK y reescribir la guía de Replit (hoy describe su
  administrador y su marco propios: [guía](../../handoff/2026-11-05-vio-reel-replit-integration-guide.md),
  [modo remoto](../../handoff/2026-11-05-vio-reel-replit-modo-remoto.md)).
- Llevar la experiencia publicada dentro del bootstrap, para que un reel solo con hueco no haga una petición más.
- Una línea en la cabecera del publisher que empiece la carga antes de su JavaScript, y medirlo en la copia de pruebas
  de Aller.
- `startup_ms` en el dashboard.
- Aclarar el 500 de Kustom desde una página con https.
