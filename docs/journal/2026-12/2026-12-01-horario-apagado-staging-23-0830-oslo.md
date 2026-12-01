---
date: 2026-12-01
session: "Horario de apagado/encendido de staging (QA Sweden Central) a 23:00 / 08:30 Oslo"
participants: [angelo, miguel]
status: closed
---

# Horario de power de staging movido a 23:00 / 08:30 Oslo — miguel

- **Quién:** miguel, a pedido de Angelo por Discord DM.
- **Dónde:** Azure, `rg-vio-qa-sc` (Sweden Central). Los 4 Container App Jobs que apagan y
  encienden staging: cluster AKS `kubernetesqa-sc` y MySQL Flexible Server
  `vio-ecom-db-staging-sc`.
- **Cuándo:** 2026-12-01, ~09:05 UTC.

## Contexto

Angelo preguntó si staging se apagaba cada noche. Sí se apagaba, y los 4 jobs venían
ejecutándose en verde (último stop 30/11 23:00 UTC, último start 01/12 06:30 UTC).

El problema que salió al verificar: **el cron de los Container App Jobs es solo UTC, no acepta
zona horaria.** Estaba fijado en `23:00` / `06:30` UTC, que en verano (CEST, UTC+2) daba las
01:00 / 08:30 Oslo documentadas, pero con el cambio a invierno (CET, UTC+1) se había corrido a
**00:00 / 07:30 Oslo** sin que nadie lo tocara. Angelo pidió fijarlo en 23:00 / 08:30 Oslo.

## Hecho

Cambiados los 4 cron con `az containerapp job update --cron-expression`, y verificados con un
`job list` posterior (el `exit 0` de `az` no se tomó como prueba):

| Job | Antes (UTC) | Ahora (UTC) | Equivale en Oslo (CET) |
|---|---|---|---|
| `job-qa-sc-aks-stop` | `0 23 * * 1-5` | `0 22 * * 1-5` | 23:00 |
| `job-qa-sc-mysql-stop` | `15 23 * * 1-5` | `15 22 * * 1-5` | 23:15 |
| `job-qa-sc-mysql-start` | `25 6 * * 1-5` | `25 7 * * 1-5` | 08:25 |
| `job-qa-sc-aks-start` | `30 6 * * 1-5` | `30 7 * * 1-5` | 08:30 |

Se respetó el orden que ya tenían y que importa: **al apagar, el cluster primero** y la base 15
min después (si se para la base antes, los pods llenan el log de errores); **al encender, la base
primero** y el cluster 5 min después (el cluster la necesita en cuanto arrancan los pods).

También corregido `~/.openclaw/workspace-miguel/scripts/restaurar-cron-apagado-qa.sh`, que tenía
el horario viejo (`0 23` / `15 23`) escrito a mano: si alguien lo corría, revertía este cambio en
silencio.

Los 4 jobs siguen en `1-5` (lun-vie), así que **el viernes a las 23:00 se apaga y no vuelve hasta
el lunes 08:30**: todo el fin de semana apagado. Eso es intencional y no cambió.

## Pendiente

**Al cambiar la hora a verano (CEST, último domingo de marzo) hay que bajar los cuatro cron una
hora** (`0 21`, `15 21`, `25 6`, `30 6`) o el horario se correrá a 00:00 / 09:30 Oslo. No hay nada
automático que lo haga. Ver la lección
[`cron-de-container-app-jobs-es-solo-utc.md`](../../lessons/cron-de-container-app-jobs-es-solo-utc.md).
