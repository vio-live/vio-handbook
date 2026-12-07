---
status: accepted
date: 2026-12-07
deciders: [angelo, claude]
---

# ADR-0052: El conector de MySQL sube a `mysql2` 3.24.6, por el kernel

Cierra la causa de fondo del incidente del 6/12
([lección](../lessons/servicio-vivo-pero-colgado-tras-reinicio-de-la-base.md)). Angelo (7/12): «empieza con el
conector de base de datos en QA».

## Contexto

- Los 12 microservicios y `base-api` usaban `mysql2` 1.5.2 (2018). Los microservicios lo reciben solo a través de
  `@vio-/database`; `base-api` lo declara él mismo.
- **Causa demostrada** (en local y después en QA): con TLS, ese conector no se entera cuando el servidor cierra una
  conexión del pool sin mandar antes un paquete, que es lo que pasa en un reinicio. Las conexiones muertas se quedan
  en el pool; una consulta escrita en una de ellas no recibe respuesta nunca y la conexión no se devuelve. Con las 10
  entregadas, cada petición nueva se queda en cola para siempre. Sin error y sin log.
- Sin TLS el mismo conector sí se recupera. Y un corte por inactividad (`wait_timeout`) sí lo detecta, porque MySQL
  manda un paquete de error antes de cerrar. Por eso los servicios aguantan semanas y solo mueren en un reinicio.
- Los ajustes `enableKeepAlive`, `keepAliveInitialDelay` e `idleTimeout` que tienen los servicios no existen en
  1.5.2: no hacían nada.

## Decisión

1. **`mysql2` 3.24.6, versión exacta**, en `package-database` (kernel 1.0.298) y en `base-api`.
2. **Sube por el flujo normal del kernel**: los 7 paquetes alineados (`pkg=all`) y el bump automático de los 12
   microservicios. Nada de `resolutions` ni de fijar el conector en un servicio suelto.
3. **No se toca nada más**: ni TypeORM (0.2.41 en los microservicios, 0.2.36 en `base-api`) ni la configuración de
   conexión de cada servicio.
4. **La guarda `vio-guard` se queda** en producción como red: cubre lo que el conector no cubre (un servicio colgado
   por otra causa) y avisa.
5. **A producción va con el siguiente release**, con el OK de Angelo. Desde hoy, cualquier release de `develop` a
   producción lleva el conector nuevo.

## Alternativas descartadas

- **2.3.3.** También se recupera, pero es una línea sin mantenimiento.
- **3.26.1 (la última).** También se recupera. Las 3.25 y 3.26 tenían una semana o menos y cambian cómo se escapan
  valores y parámetros: no es el momento de estrenarlas en 13 servicios.
- **Quitar TLS.** El conector viejo sin TLS se recupera, pero la base va por TLS y así se queda.
- **Dejar solo la guarda.** Tarda hasta 5 minutos, reinicia los 13 servicios y no ve un pod colgado de varios.
- **Subir también TypeORM.** No hace falta para esto y es un cambio mucho mayor.

## Consecuencias

- **Tras un reinicio de la base los servicios vuelven solos.** Medido en QA el 7/12: mientras la base estuvo caída
  respondieron error en ~130 ms en vez de colgarse, y volvieron a responder bien a los pocos segundos de arrancar
  la base, con los mismos pods y sin ningún reinicio.
- **Las fechas.** El conector viejo, al leer un `DATETIME`, ignoraba `timezone: 'Z'` y usaba la zona del proceso; el
  nuevo la respeta. En un proceso en UTC el resultado es idéntico, y los pods corren en UTC. En un portátil con otra
  zona, lo que antes se leía desplazado ahora se lee bien. **Los servicios tienen que seguir corriendo en UTC** (sin
  `TZ` en el deployment).
- **Diferencias menores vistas:** el resultado de una escritura trae una clave más (`changedRows`); `idleTimeout` solo
  actúa si `maxIdle` es menor que `connectionLimit` (hoy no lo es); cuatro servicios pasan una opción `onDestroy` que
  el conector no conoce y escribe un aviso al arrancar.
- **`base-api` sigue teniendo dos fragilidades propias**, que no son del conector: si la base no contesta al
  arrancar, arranca sin conexión y no reintenta; y se cae si otro servicio le contesta con error en ciertas rutas.
  Tras un reinicio largo de la base hay que mirarlo.
- **El kernel 1.0.298 incluye la entidad `show_code` de la 1.0.297.** Antes de llevarlo a producción, esa migración
  tiene que estar aplicada allí.

## Evidencia

- **Local** (MySQL 8.0 en Docker, mismo pool que los servicios): 1.5.2 con TLS se cuelga para siempre tras un
  reinicio ordenado y tras un `kill`; 3.24.6 da errores unos 4 s y vuelve. Mismas variables de sesión; escrituras por
  las 120 tablas del kernel con volcado idéntico; lecturas idénticas en UTC; tests de `campaigns` contra MySQL y tests
  de `base-api` con el mismo resultado que antes.
- **QA:** [el día](../journal/2026-12/2026-12-07-kernel-conector-mysql-en-qa.md).
- Los scripts de las pruebas están en [`infrastructure/assets/mysql-driver/`](../infrastructure/assets/mysql-driver/).

## Referencias

- [package-database#40](https://github.com/vio-live/package-database/pull/40),
  [vio-base-api#77](https://github.com/vio-live/vio-base-api/pull/77).
- [ADR-0011](0011-kernel-en-npm-de-vio.md) (cómo se publica el kernel).
- [La guarda de producción](../infrastructure/guarda-de-produccion.md).
