# Un servicio puede estar «vivo» y colgado: tras reiniciarse la base, hay que reiniciar lo que la usa

**Síntoma.** El lunes 7/12/2026 Angelo vio que los artículos de Aller en producción ya no mostraban productos. No
había ningún error visible: los pods estaban `Running`, sin reinicios, `/health` respondía 200 y los logs no decían
nada.

**Lo que pasó de verdad.**

- El domingo 6/12 a las ~02:00 UTC Azure reinició el servidor MySQL de producción (`vio-ecom-db-prod-sc`). Nadie lo
  pidió: no hay operación en el registro de actividad. La métrica `Uptime` pasó de 4.379.741 s (50 días) a 353 s, y
  las conexiones activas de 67 a 9. El servidor volvió a las 02:02:37.
- Los 13 servicios que usan la base perdieron sus conexiones. **`campaigns` y `api` no volvieron a conectarse**:
  se quedaron con cero conexiones a la base (visto en `/proc/net/tcp` de sus pods) y sin abrir ninguna nueva. Toda
  petición que tocaba la base esperaba para siempre, sin error y sin log. Del resto, seis se comprobaron
  respondiendo con la base; de cinco no se pudo confirmar pod por pod.
- La última línea útil de `campaigns` es su pase de snapshot de las 01:59:40. A partir de ahí, solo «Redis
  connected» cada hora.
- Efecto: la configuración de la SDK (`/v2/mobile/config`) no contestaba; el snapshot del CDN dejó de renovarse, y
  la SDK no usa uno de más de 10 minutos; `api` no devolvía productos ni métodos de pago, así que el servidor de
  Replit respondía 504 a los 12,5 s y el bloque de productos no se pintaba. El informe diario de Boots no salió ni
  el 6 ni el 7.
- Duró unas **30 horas**, hasta que alguien miró un artículo.

**Por qué nadie se enteró.**

1. La sonda de vida de Kubernetes pregunta `/health`, que no toca la base. Para Kubernetes los pods estaban sanos.
2. No había ningún aviso de «la base se reinició» ni de «una tarea programada falló». Los dos CronJobs de campañas
   fallaron el 6 y el 7 a las 06:25 UTC (25 minutos esperando una respuesta) y solo quedó un `Error` en la lista de
   pods.
3. Los avisos que sí existían (CPU, memoria, conexiones, almacenamiento de la base) no saltan con un reinicio.

**Por qué no reconectaron.** Demostrado el mismo 7/12, en local y en QA
([ADR-0052](../decisions/0052-conector-mysql-3-24-por-el-kernel.md)). Todos los servicios usaban el conector
`mysql2` 1.5.2 (2018). Con TLS, ese conector no se entera cuando el servidor cierra una conexión sin mandar antes un
paquete, que es lo que pasa en un reinicio. Las conexiones muertas se quedan en el pool; una consulta escrita en una
de ellas no recibe respuesta nunca y la conexión no se devuelve. Con las 10 entregadas, todo lo demás espera en cola
para siempre. Los ajustes `enableKeepAlive`, `keepAliveInitialDelay` e `idleTimeout` de la configuración son de
versiones posteriores: no hacían nada.

Un corte por inactividad sí lo detecta, porque MySQL avisa antes de cerrar. Por eso los servicios aguantaban semanas
y solo morían en un reinicio. Que el 6/12 fueran `campaigns` y `api` y no otros es cuestión de cuántas conexiones
tenía abiertas cada uno en el momento del corte: `campaigns` escribe un snapshot cada 90 s y `api` tiene tráfico
constante.

**Cómo se arregló.** Reinicio de `campaigns` (08:23 UTC) y de `api` (08:39 UTC) con la misma imagen. Después, por
precaución, de `payment-processors`, `orders`, `users`, `base-api` y `tracking`, que nadie pudo confirmar contra la
base pod por pod. A las 08:41 los productos volvían a salir.

**Qué queda puesto para que no se repita** ([guarda de producción](../infrastructure/guarda-de-produccion.md)):

- El CronJob `vio-guard`, cada 5 minutos: si la base se reinició, reinicia los 13 servicios que la usan; si la
  configuración de campañas o los métodos de pago de `api` no contestan, reinicia ese servicio.
- Avisos por correo desde Azure: la base se reinició, una tarea programada falló, un servicio tiene réplicas de
  menos, un pod se reinicia en bucle, la guarda no pasa.
- El conector nuevo (`mysql2` 3.24.6, kernel 1.0.298): con él los servicios vuelven solos cuando la base arranca.
  En QA desde el 7/12; en producción cuando salga el siguiente release.

**Reglas que salen de aquí.**

- **«Running» y `/health` 200 no dicen que un servicio funcione.** Para saberlo hay que pedirle algo que lea la
  base. Una key inventada basta: un servicio sano responde 401 al momento; uno colgado no responde.
- **Después de un reinicio de la base se reinicia todo lo que la usa**, sin esperar a ver quién falla. Con el
  conector nuevo ya no hace falta para los microservicios, pero `base-api` sí hay que mirarlo: si la base no contesta
  cuando él arranca, se queda sin conexión y no reintenta.
- **Una opción de configuración que la versión instalada no conoce no da error: simplemente no hace nada.** Los
  ajustes de keep-alive llevaban años puestos sin efecto. Comprobar contra la versión que de verdad corre.
- **Una tarea programada que falla tiene que avisar.** Un `Error` en `kubectl get pods` no lo ve nadie.
- **Antes de reiniciar un deployment con etiqueta `latest`, comprobar que `latest` es lo que ya corre.** Si no, el
  reinicio es un despliegue.
- **Antes de reiniciar un servicio colgado, sacar la foto** (conexiones abiertas, último log): el reinicio borra la
  evidencia.

Relacionado: [un aviso publicado con tu propio usuario no te avisa](un-aviso-publicado-con-tu-usuario-no-te-avisa.md),
[playbook](../playbooks/reinicio-de-la-base-de-produccion.md).
