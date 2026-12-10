---
status: accepted
date: 2026-12-10
deciders: [angelo, claude]
---

# ADR-0055: La prueba A/B del reproductor del reel se activa en Vio y la reparte la SDK

Sigue a [ADR-0054](0054-reel-configuracion-del-reproductor-desde-vio.md), que dejó el reparto simultáneo como
siguiente paso. Angelo (10/12): «podríamos hacer internamente A/B testing? por ejemplo a la mitad le mostramos
full screen, a la otra no. y la data la comparamos después». Y sobre cómo se activa: «quiero que solo sea,
activo el split, y el tracking o una de las opciones que nosotros decidamos en el dashboard de vio». El qué es
suyo; el cómo (dónde vive la prueba, quién reparte, con qué se mide) es propuesta de Claude.

## Contexto

- ADR-0054 comparaba configuraciones por revisión: una detrás de otra, en días distintos.
- Desde el 9/12 el ajuste del reproductor ya no es un interruptor: son tres (ver punto 1).
- El colector ya tenía columnas de experimento y variante (las usan los layouts de la ficha de producto).
- El artículo lo publica otro (Aller, en Replit): lo que dependa de que su página o sus enlaces lleven algo no
  está en nuestra mano.

## Decisión

1. **El reproductor tiene tres ajustes**, no dos: `player.fullscreen` y `player.opens` (`'load' | 'view'`).
   «Full screen · on load» (por defecto: el reel cubre la pantalla al cargar la página), «Full screen · when
   reached» (se abre cuando el lector se para en él) y «Standard» (sin pantalla completa). Sustituye el
   interruptor único del punto 1 de ADR-0054.
2. **Los avisos de primera vez se apagan desde Vio**: `player.hints: false`. Sin el campo, se muestran.
3. **La prueba vive en el documento del reel**, junto a `player`:
   `experiment: { id, variants: [{ id, weight, player }, …] }`. Dos mitades, `a` y `b`, al 50 %, cada una con
   su propio `player`. Por defecto, pantalla completa al cargar contra estándar.
4. **Se activa en Vio y solo la activa el equipo de Vio.** En «Player» hay tres opciones: «Full screen»,
   «Standard» y «A/B test». La tercera solo la ve una cuenta interna de Vio en el dashboard. La sesión del
   editor de un publisher no puede escribirla: el servicio conserva la prueba que el borrador ya tenía.
5. **Reparte la SDK, en el navegador.** Coloca a cada navegador en una mitad una vez por prueba y la recuerda
   (`localStorage`, clave `vio.ab.<id de la prueba>`). Sin almacenamiento o sin consentimiento de analítica,
   la mitad vale solo para esa página. Se decide antes de pintar el reel.
6. **Nada viene de la URL y la página no hace nada.**
7. **El denominador es «le tocó esta mitad», no «vio el reel».** La SDK manda `experiment_exposure` una vez
   por página vista y reel, al asignar la mitad y antes de la impresión. Todos los eventos del reel llevan
   `experiment_id` y `variant_id`. La lectura `reel` del colector gana `variants[]`: una fila por prueba y
   mitad, con los lectores asignados (`assigned_sessions`) y cada tasa sobre ese número.
8. `experiment_exposure` no es algo que hizo el lector: queda fuera de las lecturas generales (sesiones,
   embudo, eventos por día).

## Alternativas descartadas

- **Un parámetro en la URL que ponga el publisher** (`?s=true`, `?vio_ab`). Se habló y se descartó: depende
  de que Aller lo ponga en cada enlace con el que manda tráfico, y sin él no hay prueba (Angelo: «si no ponen
  el parámetro ya no tenemos ab»).
- **Medir cada mitad sobre los que vieron el reel.** La mitad que cubre la pantalla al cargar la ve casi todo
  el mundo; la que se queda en el artículo, solo quien baja hasta ella. Comparar sobre «lo vio» favorece a la
  segunda. Por eso existe `experiment_exposure`.
- **Seguir comparando solo por fechas** (ADR-0054). Sirve para ajustes sueltos; no separa el efecto del ajuste
  del efecto del día.

## Consecuencias

- **Orden de despliegue**: el colector primero. Un colector anterior rechaza `experiment_exposure`, así que un
  reel con prueba no debe llegar a lectores de un entorno antes que el colector nuevo. Después el servicio de
  campañas, y después la SDK.
- **El dashboard toma la SDK de npm.** Hasta que la SDK que lo lleva se publique y el dashboard la suba, su
  editor no ofrece «A/B test» ni el interruptor de avisos. Mientras tanto se activa por la puerta de
  operaciones ([ADR-0056](0056-puerta-de-operaciones-de-campanas.md)).
- Con menos de 100 lectores en una mitad, la tarjeta de la campaña avisa de que aún no se puede leer.
- Un lector que borra los datos del navegador o cambia de dispositivo puede caer en la otra mitad.
- Abierto: si un publisher restaura una revisión antigua desde su editor, vuelve la prueba que llevaba.
- Estado al 10/12: en QA y en el colector de staging. En producción, nada.

## Dónde está

- SDK: `src/core/experiment.ts`, README › «A/B test of the player»
  ([vio-web-sdk#214](https://github.com/vio-live/vio-web-sdk/pull/214)).
- Campañas: `experiment` y `player.hints` en el borrador y en lo publicado
  ([vio-campaigns-microservice#68](https://github.com/vio-live/vio-campaigns-microservice/pull/68)).
- Colector: `docs/EVENTS_CONTRACT.md`, lectura `reel`
  ([vio-analytics#53](https://github.com/vio-live/vio-analytics/pull/53)).
- Dashboard: sección «A/B test · Vio team only» de la tarjeta «Video»
  ([webapp-vio-commerce#131](https://github.com/vio-live/webapp-vio-commerce/pull/131)).
