---
title: "La guarda de producción (vio-guard) y los avisos de Azure"
last-updated: 2026-12-07
---

# La guarda de producción (`vio-guard`) y los avisos de Azure

Existe desde el 7/12/2026, por el incidente del 6/12 (ver la
[lección](../lessons/servicio-vivo-pero-colgado-tras-reinicio-de-la-base.md)). Qué hacer cuando llega un aviso:
[playbook](../playbooks/reinicio-de-la-base-de-produccion.md).

## Qué hay

| Pieza | Dónde | Qué hace |
|---|---|---|
| CronJob `vio-guard` | AKS `vio-commerce-prod-sc`, namespace `default`, cada 5 min | Si la base se reinició, reinicia los 13 servicios que la usan. Si la configuración de campañas o los métodos de pago de `api` no contestan en tres intentos, reinicia ese servicio y vuelve a preguntar. Termina en fallo si algo sigue roto. |
| Aviso `mysql-prod-sc-reinicio` | Azure Monitor, `rg-vio-databases` | Correo cuando la base de producción lleva menos de 15 min encendida. |
| Grupo de reglas `vio-prod-avisos` | Azure Monitor (Prometheus gestionado), `rg-vio-commerce-prod-sc` | Correo cuando una tarea programada falla (`TareaProgramadaFallida`), un servicio lleva 15 min con réplicas de menos (`ServicioConReplicasDeMenos`), un pod se reinicia 3 veces en 30 min (`PodReiniciandose`) o la guarda lleva 20 min sin pasar bien (`GuardaSinPasar`). |

Todos los correos salen por el grupo de acción `ag-vio-commerce-staging` (el mismo de los avisos de CPU, memoria,
conexiones y almacenamiento de la base). Hoy tiene un solo destinatario.

## La guarda por dentro

El manifiesto y el script están en [`assets/vio-guard/`](assets/vio-guard/): `vio-guard.yaml` y `guard.sh`.

- **Imagen:** `mysql:8.0` (trae `bash`, `curl` y el cliente `mysql`; ya está en los nodos por `image-orphan-sweep`).
- **Sin sidecar de Istio**, `concurrencyPolicy: Forbid`, `activeDeadlineSeconds: 900`, `backoffLimit: 0`, como pide
  la convención de los CronJobs de infra de este cluster ([backup](backup-db-prod.md)).
- **Permisos:** una cuenta de servicio propia que solo puede hacer `patch` de esos 13 deployments y leer y escribir
  el ConfigMap `vio-guard-state`. No puede borrar, escalar ni leer secretos.
- **Reiniciar** es el mismo cambio que hace `kubectl rollout restart`: escalonado, con la misma imagen. Deja en el
  deployment la anotación `vio.live/restarted-by` con el motivo.
- **Cómo sabe que la base se reinició:** lee `SHOW GLOBAL STATUS LIKE 'Uptime'` (un contador del servidor, ninguna
  tabla), calcula cuándo arrancó y lo compara con lo que guardó en `vio-guard-state`. La primera pasada solo lo
  guarda.
- **Las dos rutas que pregunta**, dentro del cluster y sin cambiar nada:
  `campaigns/v2/mobile/config` (con la key **pública** de una surface) y `api/channel/available-payment-methods/487`.
- **Si la base no le contesta, no reinicia nada**: reiniciar servicios no arregla una base caída. Termina en fallo y
  avisa.

Secretos que lee (los valores no están en este repo): `db-backup-creds/DB_PASSWORD`, el del backup, y
`vio-guard-probe/SURFACE_KEY`, la key pública de la surface de Aller.

### Instalar o cambiar

```bash
cd docs/infrastructure/assets/vio-guard
K="kubectl --context vio-commerce-prod-sc -n default"
$K create configmap vio-guard-script --from-file=guard.sh --dry-run=client -o yaml | $K apply -f -
$K apply -f vio-guard.yaml
```

### Parar la guarda

```bash
kubectl --context vio-commerce-prod-sc patch cronjob vio-guard -p '{"spec":{"suspend":true}}'
```

Hay que pararla antes de un mantenimiento en el que la base vaya a reiniciarse a propósito o un servicio vaya a
estar caído a propósito. Parada más de 20 minutos, salta `GuardaSinPasar`: es lo esperado.

## Qué no cubre

- **Un solo pod colgado de varios.** Las dos rutas se preguntan al servicio, no a cada pod: si un pod de dos está
  colgado, la mitad de las peticiones se quedan esperando y la guarda puede no verlo. Lo que sí lo cubre es el
  reinicio general tras un reinicio de la base, que fue la causa real.
- **Los servicios sin ruta de prueba** (todos menos campaigns y `api`) solo se reinician cuando la base se reinicia.
- **`latest`.** Los deployments de producción usan la etiqueta `latest` con `imagePullPolicy: Always`: un reinicio
  baja lo que `latest` señale en ese momento. Hoy coincide siempre con lo desplegado porque el mismo workflow
  publica y despliega; si alguien publicara una imagen sin desplegarla, el siguiente reinicio la pondría.
- **La causa de fondo.** En producción el conector de MySQL de todos los servicios sigue siendo `mysql2` 1.5.2
  (2018), cuyo pool no se recupera de un reinicio de la base. El cambio a 3.24.6 está hecho y probado en QA desde el
  7/12 ([ADR-0052](../decisions/0052-conector-mysql-3-24-por-el-kernel.md)) y llega a producción con el siguiente
  release. Cuando esté, los servicios volverán solos y el reinicio general de la guarda será solo una red.
- **`base-api` arrancando sin base.** Si la base no contesta cuando `base-api` arranca, se queda encendido sin
  conexión y no reintenta. La guarda lo reinicia junto con los demás cuando ve que la base se reinició, pero no
  tiene una ruta de prueba para él.
- **La contraseña.** La guarda entra a la base con el usuario administrador del backup, solo para leer un contador.
  Un usuario propio sin permisos sería mejor.

## Pruebas hechas (7/12/2026, en QA)

Con el mismo script y manifiesto, apuntando a la base de QA y con un solo servicio en la lista:

1. Primera pasada: guarda cuándo arrancó la base y no reinicia nada.
2. Segunda pasada: nada que hacer.
3. Marca guardada retrasada a mano (como si la base se hubiera reiniciado): reinicia el servicio de la lista,
   guarda la marca nueva y termina bien. No toca ningún otro.
4. Una ruta que responde 404: reinicia su servicio, vuelve a preguntar, sigue fallando y termina en fallo.

La guarda se retiró de QA después: allí la base y los pods arrancan juntos cada mañana.
