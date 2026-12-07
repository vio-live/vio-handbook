---
title: "La base de producción se reinició, o un servicio quedó colgado: qué mirar y qué hacer"
last-updated: 2026-12-07
owner: angelo
status: live
---

# La base de producción se reinició, o un servicio quedó colgado

Sirve para tres avisos que llegan por correo desde Azure y para el síntoma «los productos no salen en los
artículos». El porqué de todo esto está en la lección
[un servicio vivo pero colgado tras reiniciarse la base](../lessons/servicio-vivo-pero-colgado-tras-reinicio-de-la-base.md).

## Qué avisa y qué significa

| Aviso | Qué pasó | Qué hace el sistema solo |
|---|---|---|
| `mysql-prod-sc-reinicio` | La base de producción lleva menos de 15 min encendida: se reinició. | La guarda reinicia los 13 servicios que usan la base, en los 5 min siguientes. |
| `TareaProgramadaFallida` con `vio-guard-…` | La guarda terminó en fallo: la base no le contesta, o una ruta sigue sin contestar después de reiniciar su servicio. | Nada más: hay que mirar. |
| `TareaProgramadaFallida` con otro nombre | Falló el informe diario, el chequeo de códigos, un reconcile o el backup. | Nada: hay que mirar el log de esa tarea. |
| `ServicioConReplicasDeMenos`, `PodReiniciandose` | Un servicio no arranca o se cae en bucle. | Nada. |

## Comprobar desde fuera, sin tocar nada

```bash
# 1. ¿La base se reinició? (segundos encendida; un valor bajo = reinicio reciente)
ID=$(az mysql flexible-server show -g rg-vio-databases -n vio-ecom-db-prod-sc --query id -o tsv)
az monitor metrics list --resource "$ID" --metric Uptime --interval PT5M --aggregation Maximum \
  --start-time "$(date -u -v-1H +%FT%TZ)" --query "value[0].timeseries[0].data[-3:].[timeStamp,maximum]" -o tsv

# 2. ¿Qué dijo la guarda en sus últimas pasadas?
kubectl --context vio-commerce-prod-sc get jobs | grep vio-guard
kubectl --context vio-commerce-prod-sc logs job/<el último vio-guard>

# 3. ¿Contesta lo que lee la base? Una key inventada basta: un servicio sano responde 401 al momento,
#    uno colgado no responde.
curl -s -o /dev/null -w '%{http_code} en %{time_total}s\n' --max-time 15 \
  -H 'X-Api-Key: no-es-una-key' 'https://api.vio.live/v2/mobile/config?platform=web'
```

La salud (`/health`) **no sirve** para esto: un servicio colgado la contesta bien.

`base-api` se comprueba aparte, desde dentro del cluster, con una ruta que lee la base y una key inventada con el
formato correcto (responde 401 al momento si tiene conexión):

```bash
kubectl --context vio-commerce-prod-sc exec deploy/api -c api -- node -e \
  "require('http').get('http://base-api/vipps/payment/1',{headers:{Authorization:'AAAAAAA-BBBBBBB-CCCCCCC-DDDDDDD'}},r=>{console.log(r.statusCode);process.exit(0)});setTimeout(()=>{console.log('no contesta');process.exit(1)},12000)"
```

(Probado en QA el 7/12. El `process.exit` importa: sin él el proceso se queda vivo dentro del pod.)

Si en su log de arranque aparece «Cannot connect database», arrancó sin base y hay que reiniciarlo.

Cuando producción lleve el conector nuevo ([ADR-0052](../decisions/0052-conector-mysql-3-24-por-el-kernel.md)), los
12 microservicios vuelven solos a los pocos segundos de arrancar la base. Hasta entonces, y siempre para `base-api`,
vale lo de abajo.

## Qué dice el log de la guarda

- `ok db_up=…s config=ok payment-methods=ok`: todo contesta.
- `the database restarted … restarting what uses it` y una línea `restarted <servicio>` por cada uno: hizo su
  trabajo. Si después dice `ok`, no hay nada que hacer.
- `<ruta> does not answer` + `restarted <servicio>` + `…=healed`: un servicio estaba colgado y volvió.
- `PROBLEM …=FAIL(…)-after-restart`: reinició el servicio y sigue sin contestar. No es un pool muerto: mirar el
  log del servicio y de lo que depende (campaigns depende de `api` para productos y métodos de pago).
- `ERROR the database did not answer`: la base no contesta a la guarda. No reinicia nada con solo eso.

## Reiniciar a mano

Un reinicio no cambia de versión **si la etiqueta `latest` del registro es la que ya corre**. Comprobarlo antes:

```bash
D=api   # el servicio
kubectl --context vio-commerce-prod-sc get pods -o name | grep "pod/$D-" | head -1 | xargs -I{} \
  kubectl --context vio-commerce-prod-sc get {} -o "jsonpath={.status.containerStatuses[?(@.name==\"$D\")].imageID}"; echo
az acr manifest list-metadata --registry vioprodsc --name $D --orderby time_desc --top 1 --query "[0].digest" -o tsv
# Si coinciden:
kubectl --context vio-commerce-prod-sc rollout restart deploy/$D
kubectl --context vio-commerce-prod-sc rollout status deploy/$D --timeout=300s
```

Reiniciar un servicio de producción necesita el OK de Angelo, salvo lo que hace la guarda sola.

## Después

- El informe diario que no salió: `kubectl --context vio-commerce-prod-sc create job --from=cronjob/campaigns-report-daily campaigns-report-daily-manual-$(date -u +%m%d%H%M)`.
  Manda el de **ayer** (Oslo), una sola vez; un día anterior no se puede reenviar por esta vía.
- Comprobar un artículo real de Aller y que el snapshot del CDN es de hace menos de 10 minutos (la SDK no usa uno
  más viejo).
- Avisar a Replit si su sitio dio 504/522 mientras tanto: su servidor espera 12 s a nuestra API en cada artículo.
