---
date: 2026-12-18
session: "Producción apagada para las vacaciones; prod-power.sh apuntaba a los recursos de Noruega"
participants: [angelo, miguel]
status: closed
---

# Producción apagada para las vacaciones — miguel

- **Quién:** miguel, por orden explícita de Angelo (12:35 OSL): «lo que quiero es que apagues prod,
  porque nos vamos de vacaciones y cualquier cosa que nos ahorremos está bien».
- **Dónde:** AKS `vio-commerce-prod-sc` (`rg-vio-commerce-prod-sc`) y MySQL `vio-ecom-db-prod-sc`
  (`rg-vio-databases`), Sweden Central.
- **Cuándo:** 2026-12-18, 12:39–12:44 UTC.

## El fallo que había que arreglar antes de tocar nada

**`scripts/prod-power.sh` apuntaba a los recursos de Noruega**, de antes de la mudanza a Sweden
Central:

- esperaba `vio-commerce-prod` en `rg-vio-commerce-prod` y `vio-ecom-db-prod` en `rg-vio-databases`;
  ninguno de los dos existe (`az aks show` y `az mysql flexible-server show` devuelven vacío)
- el target `backend` entero apuntaba a `ca-api-vio-production`, `ca-analytics-vio-production` y
  `pg-api-vio-production`: **no hay ni una Container App ni un PostgreSQL en toda la suscripción**

Correrlo tal cual no habría apagado nada y **no habría fallado de forma evidente**: habría dicho que
sí mientras producción seguía encendida y facturando durante toda la vacación. El script se escribió
el 16/09, antes de la migración, y nadie lo volvió a usar desde el encendido del 12/10.

Corregido: nombres reales de Sweden Central, el target `backend` eliminado, y una comprobación
`check_exists` que **aborta con exit 3 si no encuentra los recursos**, en vez de apagar la nada.
Verificado primero con `commerce status` (solo lectura) antes de ejecutar el stop.

## Antes de apagar: prod estaba prácticamente inactiva

Para que la decisión no dependiera de una impresión, se midió el tráfico real en ClickHouse:

| Día | Eventos | Visitantes |
|---|---|---|
| 11/12 | 624 | 21 |
| 12/12 | 2.298 | 23 |
| **13/12** | **17.009** | **1.169** |
| 14/12 | 504 | 32 |
| 15/12 | 318 | 11 |
| 16/12 | 367 | 16 |
| 17/12 | 50 | 3 |
| 18/12 | 20 | 5 |

Del pico del 13/12 el tráfico cayó a entre 3 y 16 visitantes al día. En 14 días: 75 `add_to_cart`,
11 `begin_checkout`, 17 `add_payment_info` y **ninguna compra completada**. Apagar en Navidad no
interrumpe actividad real.

## Hecho y verificado

`./scripts/prod-power.sh commerce stop` — cluster primero, base después, con el tag `vio-power=off`
en los dos recursos. Verificación independiente, no solo el `exit 0` del script:

- `powerState` del cluster: `Stopped` · estado de la base: `Stopped`
- `api-ecom.vio.live` y `api.vio.live`: **000** (dejaron de responder, como se esperaba)
- `events.vio.live`: **200** — el colector de analytics vive en VMs de Oracle, fuera de Azure, y
  sigue arriba a propósito

## El guardián, que es lo que importa en una vacación larga

**Azure reenciende sola una MySQL Flexible Server parada a los 30 días.** Sin nada que lo impida,
producción volvería a estar arriba y facturando a mediados de enero sin que nadie la tocara.

- Recreado el flag `PROD_DEBE_ESTAR_APAGADA` en el workspace, con la instrucción de borrarlo
  **antes** de encender (si no, el guardián vuelve a apagar lo que se acaba de encender).
- `scripts/prod-apagada-guard.sh` ya era correcto (apunta a los recursos `-sc`); el único problema
  era que **no estaba programado**: el crontab solo tenía el health-check.
- **`crontab <fichero>` se cuelga en este Mac** (lectura sí, escritura no: es cosa de permisos de
  macOS). Dos intentos terminaron en SIGTERM sin escribir nada; el crontab original quedó intacto y
  respaldado en `monitoring/crontab.backup-20261218-124418`. Resuelto con un **LaunchAgent**,
  `~/Library/LaunchAgents/com.miguel.prod-apagada-guard.plist`, a las 08:00 y 20:00.
- **Probado ejecutándolo**, no solo cargándolo: `launchctl kickstart` lo corrió y dejó
  `2026-12-18 12:50:23 ok aks=Stopped db=Stopped` en `monitoring/prod-guard.log`.

## Lo que sigue costando con prod apagada

Apagar el cluster y la base quita las dos partidas grandes (~176 NOK/día del pool de nodos y
~45 NOK/día de la base). **Siguen facturando** los recursos que no se apagan: discos, IPs públicas y
balanceador de `rg-vio-commerce-prod-sc` (~29 NOK/día), Log Analytics de
`defaultresourcegroup-swedencentral` (~7 NOK/día) y `rg-vio-shared` (~2 NOK/día). O sea, del orden
de 38 NOK/día que no se evitan sin borrar recursos, cosa que no se hace por un parón de vacaciones.

## Para volver a encender

```bash
cd ~/.openclaw/workspace-miguel
rm PROD_DEBE_ESTAR_APAGADA          # ANTES de encender, o el guardián la vuelve a apagar
./scripts/prod-power.sh commerce start
```

El `start` enciende la base primero y el cluster después, y espera a que `api-ecom.vio.live` y
`graph-ql.vio.live` respondan. Contar con que los pods tardan ~25 min más por la descarga de
imágenes del ACR: [por qué](../../infrastructure/arranque-lento-de-qa-por-que-y-opciones.md).

## Pendiente

- **La base de staging sigue sin arrancar** desde esta mañana, y es un problema aparte:
  [journal](2026-12-18-la-base-de-staging-no-arranca-internalservererror.md). Necesita ticket a
  Azure. Conviene saber que **el fallo es en un Burstable `Standard_B2s`**; la base de prod es
  `GeneralPurpose Standard_D2ds_v4`, otro pool de capacidad, así que el riesgo de que no arranque en
  enero es bastante menor, pero no es cero.

## [miguel, 2026-12-18 12:10 UTC] Staging también apagado, y los arranques desarmados

Angelo: «bueno, ve apagando». Apagado también el cluster de staging. Dos cosas que había que
resolver antes de que quedara de verdad apagado:

**1. El cluster estaba en `provisioningState: Failed` y Azure no dejaba apagarlo.**
«Unable to perform 'stopping' operation since the cluster is in 'failed' provision state». El node
pool `b2mspool` también figuraba `Failed`, con los nodos `Running`. El activity log no registra
ninguna operación fallida sobre el cluster, así que no se sabe qué lo dejó así; coincide en el día
con el fallo de arranque de la base, pero no hay nada que lo relacione.

Se arregló con un reconcile. Ojo: **`az aks update` sin argumentos revienta con un traceback del CLI**
(2.84.0) en vez de reconciliar; hay que darle algo que cambiar:

```bash
az aks update -g rg-vio-qa-sc -n kubernetesqa-sc --tags reconcile=20261218
```

Con eso pasó a `Succeeded` y el stop funcionó a la primera.

**2. Los jobs de arranque habrían encendido staging el lunes 21 y cada día laborable.**
Apagarlo sin tocar el horario no ahorraba nada más allá del fin de semana. Los dos jobs de arranque
quedan parados en un cron que no dispara, `0 7 29 2 *` (29 de febrero, no vuelve hasta 2028), que es
la única forma de desarmar un Container App Job: no tienen `enabled`. **Los dos de apagado se dejan
activos a propósito**, como red de seguridad por si algo enciende el entorno.

| Job | Antes | Ahora |
|---|---|---|
| `job-qa-sc-mysql-start` | `25 7 * * 1-5` | `0 7 29 2 *` |
| `job-qa-sc-aks-start` | `30 7 * * 1-5` | `0 7 29 2 *` |
| `job-qa-sc-aks-stop` | `0 22 * * 1-5` | sin cambios |
| `job-qa-sc-mysql-stop` | `15 22 * * 1-5` | sin cambios |

## Estado final verificado

| Recurso | Estado |
|---|---|
| prod cluster `vio-commerce-prod-sc` | `Stopped` |
| prod base `vio-ecom-db-prod-sc` | `Stopped` |
| staging cluster `kubernetesqa-sc` | `Stopped` (prov. `Succeeded`) |
| staging base `vio-ecom-db-staging-sc` | `Stopped` |
| `api-ecom.vio.live` | 000 |
| `api-ecom-staging.vio.live` | 000 |
| `events.vio.live` | 200 — Oracle, fuera de Azure, encendido a propósito |

El procedimiento de vuelta está en `workspace-miguel/VOLVER-A-ENCENDER-TODO.md`, con el orden, los
cron a restaurar (y su variante de horario de verano) y el aviso de que **la base de staging sigue
sin arrancar** y hay que probarla a mano antes de rearmar su horario.
