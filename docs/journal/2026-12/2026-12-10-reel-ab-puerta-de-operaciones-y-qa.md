---
date: 2026-12-10
session: "Reel: pulido en el móvil, prueba A/B, puerta de operaciones, y todo a QA"
participants: [angelo, claude]
status: live
---

# Reel: prueba A/B, control por API y todo desplegado en QA

## Goal
Pulir el reel con Angelo probándolo en su teléfono, poder repartir a los lectores entre dos reproductores y
comparar, y que Claude pueda cambiar la configuración de un reel por API el día del lanzamiento. Por la tarde,
«ve con todo ahora»: subir, fusionar y desplegar en QA. Producción no entraba.

## Done
- Decisiones escritas: [ADR-0055](../../decisions/0055-reel-prueba-ab-del-reproductor.md) (tres ajustes del
  reproductor, avisos de primera vez, prueba A/B) y
  [ADR-0056](../../decisions/0056-puerta-de-operaciones-de-campanas.md) (puerta de operaciones).
- **Campañas**, fusionado en `develop` y en QA (imagen `campaigns:94`):
  - [#68](https://github.com/vio-live/vio-campaigns-microservice/pull/68): `player` con tres ajustes,
    `player.hints`, `experiment`, marca, textos y etiquetas del reel.
  - [#73](https://github.com/vio-live/vio-campaigns-microservice/pull/73): la puerta `/ops/experiences/:id` y
    `scripts/reel-ops.mjs`.
  - [#74](https://github.com/vio-live/vio-campaigns-microservice/pull/74): el chart de QA lee el hash de la
    clave de un Secret opcional.
- **Colector**, fusionado en `main` y desplegado **solo en staging** (`/health` dice `da943ce`):
  [#52](https://github.com/vio-live/vio-analytics/pull/52) (números por revisión) y
  [#53](https://github.com/vio-live/vio-analytics/pull/53) (dónde se toca, y las dos mitades de una prueba).
  El de producción sigue en `a29de5f`.
- **Dashboard**, fusionado en `develop` y desplegado en staging:
  [#131](https://github.com/vio-live/webapp-vio-commerce/pull/131) («By configuration», la sección de la
  prueba A/B, los toques).
- **SDK**, fusionado en `main` y **sin publicar en npm** (npm sigue en 0.52.0, sin nada de esto):
  [#214](https://github.com/vio-live/vio-web-sdk/pull/214), que llevaba dentro los commits de
  [#213](https://github.com/vio-live/vio-web-sdk/pull/213). Lo del día: el vídeo siguiente listo antes de llegar, sonido que se mantiene al deslizar en iPhone (tres
  reproductores fijos), avisos de primera vez, deslizar también desde las tarjetas de producto, esqueletos,
  prueba A/B, dos arreglos de analítica (un reel a pantalla completa no contaba como visto; se perdía el
  `view_item_list` del primer vídeo) y el **marco fijo** en el cambio de vídeo: marca, botones, tarjetas y
  barra quietos, los vídeos pasando por debajo, y formas grises en su sitio mientras se mueven. Medido en
  Chrome con la CPU frenada 4× y 6×: ningún fotograma tarde. Sin medir en un teléfono real.
- **Clave de operaciones de QA** creada. La clave está solo en el Mac de Angelo; el clúster guarda su hash en
  el Secret `campaigns-ops`. Comprobado en QA: sin clave o con otra, 401; con la buena, 200; por el gateway
  público, 404 con cualquier clave; una escritura de ida y vuelta en el borrador de un reel de prueba, con su
  línea de log (`by Vio operations (claude)`).
- Enlace de prueba para enseñar el reel fuera: una copia empaquetada del artículo de demostración, servida
  por un túnel. El sitio de demostración (`vio-web`) sigue solo en local.

## Decisions
- La prueba A/B se activa en Vio, solo el equipo de Vio, y la reparte la SDK por navegador. Nada en la URL
  (ADR-0055).
- La puerta de operaciones es solo interna al clúster y cerrada por defecto (ADR-0056).
- El hash de la clave de QA va en un Secret propio, no en el `.env.local` compartido.
- En el cambio de vídeo, Angelo no quiso las formas que viajan con el vídeo que entra. Eligió un marco fijo:
  marca, botones, tarjetas y barra quietos, y los vídeos pasando por debajo. Hecho; falta que lo vea en su
  iPhone.
- La SDK no se fusionó en `main` hasta llevar ese marco fijo, para que un release no se llevara lo descartado.
- La SDK sigue sin publicarse en npm (decisión de Angelo).

## Blockers
- **El editor del dashboard no ofrece «A/B test» ni el interruptor de avisos en QA**: el dashboard toma la
  SDK de npm (`@vio-live/web-sdk ^0.48.1`). Hasta publicar la SDK, eso se cambia por la puerta de operaciones.
- **Producción**: nada de esto está. Orden cuando toque: colector, campañas, SDK publicada, dashboard. Un reel
  con prueba no debe llegar a lectores de producción antes que el colector nuevo.
- «By configuration» suma revisiones: quien vio dos revisiones cuenta dos veces (ya dicho en ADR-0054). Las
  mitades de una prueba no tienen ese problema.
- Dos specs del chart de campañas (`chart-discount-check`, `chart-report-daily`) fallan desde antes: esperan
  horas que ya no son las del chart.
- El portátil de Angelo se quedó sin disco durante la sesión (138 MB libres). Hay 422 copias de trabajo
  limpias y ya fusionadas (unos 22 GB) que se pueden quitar con su OK.

## Next session
- Que Angelo vea el marco fijo y el deslizar desde las tarjetas en su iPhone.
- El próximo release de la SDK se lleva todo lo del reel y la apertura nueva de la ficha de producto: `main`
  ya los tiene.
- Decisiones abiertas de Angelo: si la autoría de la puerta de operaciones va a la base; si un publisher que
  restaura una revisión antigua debe recuperar su prueba; el artículo oficial de diciembre (un reel o dos,
  pantalla completa o prueba A/B).
- Release a producción y clave de operaciones de producción: cuando Angelo lo pida.
