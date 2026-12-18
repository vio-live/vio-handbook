---
date: 2026-12-18
session: "La MySQL de staging no arranca: InternalServerError en cuatro intentos"
participants: [angelo, miguel]
status: open
---

# La base de staging no arranca — miguel

- **Quién:** miguel. Encontrado al hacer un chequeo de estado cuando Angelo saludó, no por una alerta.
- **Dónde:** `rg-vio-qa-sc`, MySQL Flexible Server `vio-ecom-db-staging-sc` (Burstable
  `Standard_B2s`, 8.0.21, 64 GB, zona 2, Sweden Central).
- **Cuándo:** 2026-12-18, desde las 07:25 UTC.

## Qué pasa

**Staging quedó a medias:** el cluster `kubernetesqa-sc` arrancó bien a las 07:30 UTC y la base **no**.
`api-ecom-staging.vio.live` no responde (código 000, ni siquiera 503).

Cuatro intentos de arranque, todos con el mismo error y el servidor quedando en `Stopped`:

| Hora UTC | Quién | Resultado |
|---|---|---|
| 07:25 | `job-qa-sc-mysql-start` (1.ª pasada) | `InternalServerError`, tracking `93606410-6b08-4f10-a250-1250b310c0dd` |
| 07:36 | el mismo job (reintento) | `InternalServerError`, tracking `1384dad2-938b-405b-8147-8cce153bc303` |
| 10:39 | miguel, a mano | `InternalServerError`, tracking `2939a11f-1a30-4bca-bfab-bfa28e8257c9` |
| 10:50 | miguel, a mano | `InternalServerError`, tracking `2e3ac889-2daa-49e2-8204-b7a787977eb6` |

Cada intento tarda ~9 min en fallar. El activity log registra los `start/action` como
`Started` → `Accepted` → `Failed`, sin más detalle que el error genérico.

**El job no tiene la culpa y funcionó como debía:** pidió el arranque, comprobó el estado final y
reportó `Failed`. El `job-qa-sc-aks-start` de las 07:30 salió `Succeeded` porque es independiente y
no mira si la base llegó a estar lista — de ahí el cluster arriba sin base.

## Descartado

- **Service Health:** sin incidencias en Sweden Central.
- **Resource Health:** dice `Available` con «no known problems». Es engañoso y no sirve para esto:
  describe el recurso, no que esté parado ni que falle el arranque.
- No es configuración ni permisos: el mismo job llevaba semanas arrancando la base sin problema
  (16/12 y 17/12 `Succeeded`).

Sospecha, sin confirmar: es un **Burstable `Standard_B2s`**, y los fallos de arranque de servidores
parados en esa familia suelen ser **falta de capacidad en la zona**, que Azure envuelve en un
`InternalServerError` genérico. No hay forma de confirmarlo desde la API: `list-skus` no expone
capacidad real.

## Red de seguridad, comprobada

- **Point-in-time restore disponible desde el 2026-12-11T11:00 UTC** (retención 7 días,
  `geoRedundantBackup` deshabilitado). Si el servidor no se recupera, se puede restaurar a uno nuevo.
- Los dumps del blob `containerproductionsc/db-backups` son **todos de producción**; para staging la
  vía es el PITR.

## Pendiente

- **Ticket a Azure (de Angelo):** es lo que corresponde con cuatro `InternalServerError` seguidos.
  Los cuatro tracking IDs están en la tabla de arriba, que es lo primero que pide soporte.
- **Decidir qué hacer con el cluster mientras tanto:** está arriba y es inútil sin base (~45 NOK/día).
  Pendiente de Angelo si se apaga o se deja.
- Alternativa si urge: restaurar por PITR a un servidor nuevo y repuntar los micros. No se hizo
  porque cambia el nombre del servidor y toca el `.env` de QA; no es una decisión para tomar solo.

## Lo que esto deja claro

**Sigue sin haber alerta cuando un job de power falla**, que es un pendiente abierto en
[`qa-aks-scheduler.md`](../../infrastructure/qa-aks-scheduler.md) desde octubre. El job falló a las
07:45 y el problema se descubrió a las 11:40, **casi cuatro horas después**, y solo porque Angelo
pasó a saludar. Con la mitad del entorno caído, el único rastro era una ejecución en `Failed` que
nadie mira.

Corrección de un dato del propio doc: el workspace de Log Analytics de estos jobs es
**`log-qa-sc-ops` en `rg-vio-qa-sc`** (customerId `4fb09d69-3afb-4815-bd08-68dd4b0b026a`), no
`log-qa-ops` en el RG `qa` como decía la sección «Operar». Ya corregido allí.
