---
date: 2026-12-03
session: "Staging encendido a mano fuera de su ventana, a pedido de Angelo"
participants: [angelo, miguel]
status: closed
---

# Staging encendido fuera de horario — miguel

- **Quién:** miguel, a pedido de Angelo por Discord DM («puedes encender staging?»).
- **Dónde:** `rg-vio-qa-sc` — cluster `kubernetesqa-sc` y MySQL `vio-ecom-db-staging-sc`.
- **Cuándo:** 2026-12-03, 22:20–22:50 UTC (23:20–23:50 Oslo).

## Contexto

Staging se había apagado 19 minutos antes, a las 22:00 UTC (23:00 Oslo), con el horario que se fijó
esta mañana ([journal del 01/12](2026-12-01-horario-apagado-staging-23-0830-oslo.md)).

## Hecho

`scripts/staging-power.sh start` del workspace de miguel: base primero y cluster después (si el
cluster sube antes, los pods arrancan sin base y entran en CrashLoopBackOff). Estado final
`cluster=Running base=Ready`.

**Tardó ~25 min en servir tráfico, y no por un fallo.** Los pods pasaron un buen rato en
`PodInitializing`; el `istio-init` terminó bien en todos y lo que faltaba era **bajar las imágenes
de aplicación de `vioqasc.azurecr.io`**: en un arranque en frío el ACR sirve ~50 imágenes a la vez y
el pull del contenedor de `api` solo tardó más de 11 minutos. Un `PodInitializing` largo tras
encender el cluster es eso, no un pod roto: se distingue mirando
`kubectl describe pod` → eventos `Pulling`/`Pulled`, y los init containers en `ready=true`.

**Verificado al final** (48 pods `Running`, 2 `Completed`):

| Endpoint | Código | Lectura |
|---|---|---|
| `api-ecom-staging.vio.live/` | 200 | sirviendo |
| `api-staging.vio.live/v2/mobile/config` | 401 | vivo (sin key da 401; 503 era estar caído) |
| `graph-ql-staging.vio.live/` (POST `{__typename}`) | 401 | vivo, pide auth |
| `events-staging.vio.live/health` | 200 | nunca se apaga, vive en la VM de Oracle |

**Queda encendido hasta mañana viernes 23:00 Oslo:** los jobs de apagado de esta noche ya habían
corrido, y los de arranque son idempotentes (mañana verán el cluster `Running` y no harán nada).
Avisado a Angelo.

## Hallazgo menor: los jobs de reconciliación fallan en cada apagón

`shopcart-reconcile` (cada 10 min) y `orders-reconcile` (cada 15 min) siguen disparándose mientras
el cluster está apagado o arrancando, y fallan con `Failed to connect to orders:80` /
`http_status=000` porque su servicio destino todavía no responde. **Se arreglan solos**: en esta
pasada, `shopcart-reconcile-29938960` volvió a `Complete` a los pocos minutos.

No es un problema de corrección, es ruido: cada ventana de apagado deja unos cuantos registros de
job en `Failed` (se ven otros de 15 h antes, del apagón anterior). Si algún día molesta para
distinguir un fallo real, la vía es suspender esos dos CronJobs durante la ventana o ponerles un
`startingDeadlineSeconds`. No se tocó nada.
