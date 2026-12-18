---
title: Encendido y apagado automático de staging/QA (kubernetesqa-sc + MySQL)
last-updated: 2026-12-01
owner: miguel
---

# Scheduler de staging (QA)

Reemplaza a los crons de OpenClaw `qa-cluster-start` / `qa-cluster-stop`, que desde el 2026-09-22 están deshabilitados. No usa ningún LLM ni depende del Mac de Angelo.

## Recursos (RG `rg-vio-qa-sc`, Sweden Central)

Los cuatro jobs vivos están aquí. **En el RG viejo `qa` (Norway East) ya no queda ningún
Container App Job** — verificado el 2026-12-01: `az containerapp job list -g qa` devuelve vacío.
Los nombres `job-qa-aks-*` / `cae-qa-ops` / `id-qa-aks-scheduler` que aparecían antes en este doc
son históricos; los vivos llevan `-sc`.

- `cae-qa-sc-ops`: Container Apps Environment, solo Consumption. Sin costo mientras no corre nada.
- `job-qa-sc-mysql-start`: cron `25 7 * * 1-5` (UTC).
- `job-qa-sc-aks-start`: cron `30 7 * * 1-5` (UTC).
- `job-qa-sc-aks-stop`: cron `0 22 * * 1-5` (UTC).
- `job-qa-sc-mysql-stop`: cron `15 22 * * 1-5` (UTC).
- `id-qa-sc-scheduler`: user-assigned identity. Tiene solo los roles custom de start/stop (read,
  start y stop) con scope en el cluster `kubernetesqa-sc` y en el servidor
  `vio-ecom-db-staging-sc`. No puede borrarlos ni modificarlos.
- `log-qa-ops`: Log Analytics con retención de 30 días, para los logs de los jobs.

Imagen: `mcr.microsoft.com/azure-cli:latest`, 0,25 CPU / 0,5 Gi, timeout de 30 min y 1 reintento.

## Horario

**Vigente desde el 2026-12-01 (pedido de Angelo): apagado 23:00 y encendido 08:30 hora de Oslo.**

**Container Apps solo acepta cron en UTC** y no tiene campo de zona horaria, así que el horario
local se corre una hora en cada cambio de hora y **hay que moverlo a mano dos veces al año**. Ver
la lección [`cron-de-container-app-jobs-es-solo-utc.md`](../lessons/cron-de-container-app-jobs-es-solo-utc.md).

| Job | Invierno CET (vigente) | Verano CEST (hay que poner) | Hora Oslo |
|---|---|---|---|
| `job-qa-sc-aks-stop` | `0 22 * * 1-5` | `0 21 * * 1-5` | 23:00 |
| `job-qa-sc-mysql-stop` | `15 22 * * 1-5` | `15 21 * * 1-5` | 23:15 |
| `job-qa-sc-mysql-start` | `25 7 * * 1-5` | `25 6 * * 1-5` | 08:25 |
| `job-qa-sc-aks-start` | `30 7 * * 1-5` | `30 6 * * 1-5` | 08:30 |

Los cuatro están en `1-5`, así que los fines de semana queda apagado: **el viernes a las 23:00
Oslo se apaga y no vuelve hasta el lunes a las 08:30**.

### Lo que corre dentro de la ventana (mirar antes de mover el horario)

Cambiar la hora de arranque cambia el contrato de todo lo programado dentro del cluster. CronJobs
vivos en QA:

| CronJob | Schedule (UTC) | Nota |
|---|---|---|
| `campaigns-report-daily` | `15 8 * * 1-5` | 45 min después del arranque: el pull de imágenes tarda ~25 min |
| `campaigns-discount-check` | `15 8 * * 1-5` | igual |
| `orders-reconcile` | `*/15 * * * *` | falla en cada ventana de apagado y se recupera solo |
| `shopcart-reconcile` | `*/10 * * * *` | igual |

Los dos primeros estuvieron en `0 7 * * *` y **fallaron del 02/12 al 05/12** porque el arranque
pasó a 07:30 UTC: ver la lección
[mover la ventana de encendido](../lessons/mover-la-ventana-de-encendido-rompe-lo-que-corre-dentro.md).
Comprobar con `kubectl get cronjobs -A` antes de tocar el horario.

## Lógica

Cada job es idempotente:
1. `az login --identity`.
2. Lee `powerState`. Si está en el estado de origen, ejecuta `az aks start|stop`; si no, no hace nada.
3. Vuelve a leer el estado y termina con error si no quedó como se esperaba. Así la ejecución queda como Failed en Azure.

## Operar

```bash
# ver los cuatro cron de un tirón (siempre en UTC)
az containerapp job list -g rg-vio-qa-sc \
  --query "[].{name:name, cronUTC:properties.configuration.scheduleTriggerConfig.cronExpression}" -o table
# historial
az containerapp job execution list -g rg-vio-qa-sc -n job-qa-sc-aks-stop -o table
# correr a mano
az containerapp job start -g rg-vio-qa-sc -n job-qa-sc-aks-start
# logs (el workspace es log-qa-sc-ops en rg-vio-qa-sc, NO log-qa-ops en el RG qa)
az monitor log-analytics query -w $(az monitor log-analytics workspace show -g rg-vio-qa-sc -n log-qa-sc-ops --query customerId -o tsv) \
  --analytics-query "ContainerAppConsoleLogs_CL | where ContainerJobName_s startswith 'job-qa-aks' | project TimeGenerated, ContainerJobName_s, Log_s | order by TimeGenerated desc | take 20"
```

## Dejar QA arriba una noche concreta (receta, 2026-10-13)

Los jobs de Container Apps **no tienen un "enabled"** que se pueda bajar y subir. Lo que sí
funciona, y es quirúrgico, es **sacar ese día de la semana del cron** y devolverlo después:

```bash
# un martes por la noche, para que no se apague
az containerapp job update -g rg-vio-qa-sc -n job-qa-sc-aks-stop   --cron-expression '0 22 * * 1,3,4,5'
az containerapp job update -g rg-vio-qa-sc -n job-qa-sc-mysql-stop --cron-expression '15 22 * * 1,3,4,5'
# a la mañana siguiente, restaurar
az containerapp job update -g rg-vio-qa-sc -n job-qa-sc-aks-stop   --cron-expression '0 22 * * 1-5'
az containerapp job update -g rg-vio-qa-sc -n job-qa-sc-mysql-stop --cron-expression '15 22 * * 1-5'
```

La hora de estos ejemplos es la de invierno (CET). En verano va una hora menos: ver la tabla de
horario de arriba. El script `scripts/restaurar-cron-apagado-qa.sh` del workspace de miguel
automatiza la restauración y **lleva el horario escrito a mano**: hay que actualizarlo en la misma
pasada en que se cambie el cron, o la próxima vez que se corra revierte el cambio en silencio.

**No hay que tocar los jobs de arranque:** son idempotentes, así que a la mañana siguiente ven el
cluster ya `Running` y no hacen nada.

**La restauración hay que garantizarla**, porque el olvido no se nota hasta el martes siguiente:
el 13/10 lo hice con un cron de OpenClaw para la mañana del 14 **y** una entrada en el
`HEARTBEAT.md` como segunda red. Ojo con el cron de OpenClaw: al crearlo **descarta `exec`** del
`toolsAllow`, así que hay que corregirlo con
`openclaw cron edit <id> --tools exec,read,write,message` o el aviso llega sin poder ejecutar nada.

**Cuesta dinero:** una noche extra de cluster más base. No hay créditos de Azure desde el 16/09.

## La MySQL de staging ya tenía sus propios jobs (corrección del 2026-09-30)

El 30/09 añadí el arranque y el apagado de `vio-ecom-db-staging` a los jobs del cluster, creyendo
que la base corría 24/7. **Estaba equivocado: `job-qa-mysql-start` y `job-qa-mysql-stop` existen
desde el 2026-09-25 y funcionan.**

El coste lo deja claro:

| Día | USD |
|---|---|
| 19-21/09 (antes) | 9,10 |
| 23-25/09 | ~4,55 |
| 26-27/09 (sábado y domingo, con jobs) | **0,46** |
| 28-29/09 (laborables, con jobs) | ~3,5 |

O sea que **el ahorro ya estaba hecho y mi cambio no aportó nada**. Lo revertí el mismo día: los
jobs del cluster vuelven a ocuparse sólo del cluster.

### El diseño que ya había es el correcto

Cuatro jobs, y el orden sale de la hora, no de un script que hace las dos cosas:

| Job | Qué hace |
|---|---|
| `job-qa-sc-mysql-start` | la base **antes** que el cluster (5 min de margen) |
| `job-qa-sc-aks-start` | el cluster |
| `job-qa-sc-aks-stop` | el cluster **antes** que la base (15 min de margen) |
| `job-qa-sc-mysql-stop` | la base |

(Los cron de cada uno están en la tabla de horario, más arriba: se mueven con el cambio de hora,
los márgenes de 5 y 15 minutos no.)

Ese orden importa por lo de siempre: si el cluster sube antes que la base, los pods arrancan sin
base y entran en CrashLoopBackOff. Separarlo en cuatro jobs con 5 y 15 minutos de margen lo resuelve
mejor que encadenarlo dentro de un script.

La identidad `id-qa-aks-scheduler` tiene el rol custom **`MySQL Start-Stop (vio-ecom-db-staging)`**
(read, start y stop) con scope en ese único servidor.

## Pendiente

- **Sigue sin haber alerta si un job falla, y el 18/12 costó cuatro horas**: `job-qa-sc-mysql-start`
  falló a las 07:45 UTC, el cluster arrancó igual (los jobs son independientes y el de AKS no mira
  si la base quedó lista) y staging estuvo medio caído hasta las 11:40, cuando se miró por
  casualidad. Hay que mirar el historial a mano con `az containerapp job execution list`.
  Ver el [journal del 18/12](../journal/2026-12/2026-12-18-la-base-de-staging-no-arranca-internalservererror.md).
- **Al cambiar la hora a verano (último domingo de marzo) hay que bajar los cuatro cron una hora**,
  y al volver a invierno (último domingo de octubre) subirlos. No hay nada automático que lo haga;
  el síntoma de olvidarlo es que todo sale `Succeeded` pero a la hora local equivocada. **Al moverlos,
  mover también los CronJobs de la tabla de arriba**, que van en UTC y se quedarían fuera de ventana.
- Los informes de QA del 02/12 y 03/12 no se generaron (cronjob fuera de ventana) y no se rehicieron.
