---
date: 2026-12-07
session: "Conector de MySQL nuevo en QA: la causa del cuelgue demostrada y los servicios vuelven solos"
participants: [angelo, claude]
status: live
---

# Conector de MySQL nuevo en QA (`mysql2` 3.24.6, kernel 1.0.298)

Sigue al [incidente de la mañana](2026-12-07-prod-servicios-colgados-tras-reinicio-de-la-base.md).

## Goal
Angelo: «empieza con el conector de base de datos en QA». Quitar la causa de fondo por la que `campaigns` y `api` se
quedaron colgados 30 horas tras el reinicio de la base de producción.

## Done
- **Causa demostrada en local** (MySQL 8.0 en Docker, mismo pool que los servicios): `mysql2` 1.5.2 con TLS no nota
  que el servidor cerró sus conexiones en un reinicio; el pool se queda con las 10 muertas y todo espera para
  siempre. 3.24.6 da errores unos 4 s y vuelve. Detalle en la
  [ADR-0052](../../decisions/0052-conector-mysql-3-24-por-el-kernel.md).
- **Comprobado que el conector nuevo lee y escribe lo mismo:** variables de sesión, escrituras por las 120 tablas del
  kernel (volcado idéntico), lecturas (idénticas en UTC), tests de `campaigns` contra MySQL (426 → 427 de 431; los
  dos que fallan ya fallaban) y tests de `base-api` (970).
- **Subido a QA:**
  - [package-database#40](https://github.com/vio-live/package-database/pull/40) → kernel **1.0.298**, los 7 paquetes,
    y el bump automático de los 12 microservicios.
  - [vio-base-api#77](https://github.com/vio-live/vio-base-api/pull/77): el mismo cambio en `base-api`, que declara
    el conector él mismo.
  - Los 13 corren `mysql2` 3.24.6 (visto dentro de cada pod), sin reinicios y con los logs limpios.
- **Prueba real: reinicio de la base de QA con los servicios en marcha.**
  - Pedido a las 16:29:53 UTC. Azure tardó **21 minutos** en devolverla (16:50:30), no los 2 o 3 normales. El
    registro de actividad solo dice que el reinicio empezó; no se sabe por qué tardó.
  - Con la base caída, los 12 microservicios respondieron error en ~130 ms. Ninguno se colgó ni se reinició.
  - 16:50:38: las rutas públicas (configuración de la SDK, métodos de pago, productos, carrito) responden bien otra
    vez. 16:50:43: `users` y `templates` también. **Mismos pods, 0 reinicios.**
  - Después se pidió una lectura a `collections`, `products` y `extensions`: responden y abren conexiones nuevas.
  - Las tareas programadas `orders-reconcile` y `shopcart-reconcile`, que fallaron durante el corte, pasaron las
    dos en la tanda de las 17:00.
  - Visto de paso: con el conector nuevo, cuando la base cierra una conexión por inactividad (300 s en QA) el
    servicio la suelta y abre otra en la siguiente petición. Un servicio con 0 conexiones abiertas está sano.
- **`base-api` fue la excepción, y no por el conector.** Se cayó 6 veces durante el corte porque la sonda que puse
  llamaba a una ruta suya que a su vez llama a `products`, y `base-api` se cae cuando otro servicio le contesta con
  error. En su último arranque la base aún no estaba y se quedó encendido sin conexión («Cannot connect database»),
  sin reintentar. Reiniciado a las 16:53:46 UTC; desde entonces responde con la base.
- **Arreglo de paso en `campaigns`:** su despliegue fallaba por un conflicto de helm: el horario de
  `campaigns-discount-check` se había cambiado a mano en el cluster el 5/12 y el chart seguía con el viejo.
  [vio-campaigns-microservice#64](https://github.com/vio-live/vio-campaigns-microservice/pull/64) pone en el chart el
  horario que ya corría (08:15 UTC, lunes a viernes) para las dos tareas.
- Documentado: ADR-0052, la [lección](../../lessons/servicio-vivo-pero-colgado-tras-reinicio-de-la-base.md) (la causa
  ya no es una sospecha), el [playbook](../../playbooks/reinicio-de-la-base-de-produccion.md) (cómo comprobar
  `base-api`) y los [scripts de las pruebas](../../infrastructure/assets/mysql-driver/).
- Coordinado con la sesión «Vio Shopify», que esperó a que cerrara la prueba para seguir con el envío gratis
  (package-database#41 y sus PRs).

## Decisions
- `mysql2` 3.24.6 exacto, por el kernel; ni 2.3.3 (sin mantenimiento) ni 3.26.1 (una semana de vida y cambia cómo se
  escapan los valores). ADR-0052.
- La guarda de producción se queda como red.
- Nada a producción sin el OK de Angelo.

## Blockers
- **Producción sigue con el conector viejo.** Para subirlo: OK de Angelo; la migración `show_code` (kernel 1.0.297)
  aplicada en la base de producción; confirmar que los pods de producción corren en UTC (los deployments no fijan
  `TZ`; falta mirar su fichero de entorno).
- **`base-api`:** arranca sin base si la base no contesta y no reintenta; se cae si otro servicio le contesta con
  error; y escribe la contraseña de la base en su log al arrancar. Ninguna es nueva.
- **Un cambio a mano en el cluster que no llega al chart rompe el siguiente despliegue** de ese servicio (helm aplica
  del lado del servidor y ve el conflicto).

## Next session
- Llevar el conector a producción cuando Angelo lo diga, con las tres comprobaciones de arriba.
- Decidir qué se hace con las fragilidades de `base-api`.
- Siguen abiertas de la mañana: la comprobación por proceso en el kernel, un segundo destinatario de los avisos, un
  usuario propio de la base para la guarda y proponer a Replit que sirva la última respuesta buena.
