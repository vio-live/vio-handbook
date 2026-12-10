---
status: accepted
date: 2026-12-10
deciders: [angelo, claude]
---

# ADR-0056: Una puerta de operaciones en campañas para que Vio cambie un reel por API

Angelo (10/12): «algo que me gustaría, es que dejes todo eso disponible para cambiarlo tú vía api. lo que me
gustaría es que tú estés escuchando cuando vayamos live y en base a la data vayas optimizando o tomando
decisiones. junto conmigo.» El qué es suyo, y también que la puerta sea solo interna (lo eligió el mismo
día). El resto del cómo es propuesta de Claude.

## Contexto

- La configuración de un reel (reproductor, prueba A/B, textos) se cambiaba solo desde el editor: con la
  sesión del dashboard o con la management key de un publisher. Ninguna de las dos es una identidad que un
  agente deba usar por script.
- Los números del reel los da el colector; el servicio de campañas ya tiene un token de solo lectura para el
  informe diario.

## Decisión

1. **Una puerta propia en el servicio de campañas**: `/ops/experiences/:id`. Lee el reel y lo que cambiaría
   una publicación, lee sus números, y cambia el reproductor, la prueba A/B y los textos; publica y vuelve a
   una revisión anterior. Cada escritura pasa por el mismo servicio y la misma validación que el dashboard,
   como un actor nuevo (`operations`), con `If-Match`.
2. **Entra quien trae la clave**: cabecera `X-Vio-Ops-Key`. El servicio no guarda la clave, solo su SHA-256
   (`CAMPAIGNS_OPS_KEY_SHA256`; varias separadas por coma, para rotar sin corte) y compara en tiempo constante.
3. **Cerrada por defecto**: sin ningún hash configurado la puerta no existe. Responde el 404 de una ruta
   desconocida, en cualquier entorno.
4. **Solo desde dentro del clúster.** Responde a peticiones dirigidas al servicio por sus nombres internos o
   por el loopback de un `port-forward`. A lo que llega por el gateway público le responde el mismo 404, con
   la clave buena o sin ella.
5. **El hash vive en un Secret del clúster** (`campaigns-ops`, clave `key-sha256`), que el chart de QA lee
   como variable opcional. No va en Git ni en el `.env.local` que comparten todos los servicios de QA.
6. **Producción no tiene clave ni la lee**: `values-prod.yaml` no lleva esa entrada. Abrirla allí pide el OK
   de Angelo, añadir la entrada, crear el Secret y un release.
7. **Quién lo hizo, al log**: `X-Vio-Ops-Actor` nombra a quien actúa y sale en la línea de log de cada
   escritura. No da ningún permiso. La revisión publicada se guarda como `dashboard`: sin cambio de esquema.
8. **Un script**, `scripts/reel-ops.mjs`, es la misma puerta desde una terminal. La clave y la URL vienen solo
   del entorno; toda escritura es un ensayo hasta que se añade `--yes`, y enseña antes → después.
9. **Forma de trabajo en un lanzamiento**: Claude mira los números y propone; Angelo decide con él; Claude
   aplica. Ningún cambio por cuenta propia.

## Alternativas descartadas

- **Usar la management key del publisher o la sesión del dashboard de Angelo.** Son identidades de otro, y
  lo hecho quedaría a su nombre.
- **Abrirla por el gateway público, protegida solo por la clave.** Más cómoda de usar (sin `kubectl`), pero es
  una puerta de escritura en internet. Angelo eligió que sea solo interna.
- **Guardar el hash en el `.env.local` compartido de QA.** Lo leen todos los servicios, cambiarlo pide un rol
  de Storage que no todos tienen y reconstruir la imagen.
- **Guardar la autoría en la base** (un valor nuevo en `published_by`). Es un cambio de esquema en
  `package-database`, que pide su propio OK. Queda como decisión abierta.

## Consecuencias

- Usarla pide acceso al clúster: `kubectl port-forward svc/campaigns 18080:80` y la clave en el entorno.
- La regla «solo interna» se apoya en que el gateway enruta por host: una petición de fuera no puede nombrar
  un host interno y llegar al servicio. Comprobado en QA el 10/12 (404 desde fuera, también con un `Host`
  interno).
- Quien puede crear Secrets en el clúster puede abrir la puerta. Ya tenía ese nivel de confianza.
- Sin verificar: que producción conserve las líneas de log donde va el nombre del actor.
- Estado al 10/12: en QA, con una clave. La clave está solo en el Mac de Angelo.

## Dónde está

- README › Operations del servicio; `src/auth/vio-ops-key.guard.ts`
  ([vio-campaigns-microservice#73](https://github.com/vio-live/vio-campaigns-microservice/pull/73)).
- El Secret opcional en el chart
  ([vio-campaigns-microservice#74](https://github.com/vio-live/vio-campaigns-microservice/pull/74)).
