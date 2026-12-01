---
title: El cron de los Azure Container App Jobs es solo UTC, y el horario se corre con el cambio de hora
last-updated: 2026-12-01
---

# El cron de los Container App Jobs es solo UTC

## Síntoma

El apagado/encendido programado de staging (o de cualquier cosa que corra en un Container App Job)
pasa **una hora antes o después de lo documentado**, sin que nadie haya tocado nada y con todas
las ejecuciones en verde. Visto el 2026-12-01: el horario documentado del power de staging era
«01:00 / 08:00 Oslo» y en realidad estaba pasando a las 00:00 / 07:30.

## Causa real

`scheduleTriggerConfig.cronExpression` **se interpreta siempre en UTC** y no hay campo de zona
horaria en el recurso. Cuando se fijó el cron, Oslo estaba en CEST (UTC+2); al pasar a CET (UTC+1)
el mismo cron en UTC equivale a una hora local distinta. No es un fallo del job: el job hizo
exactamente lo que se le pidió.

Que todas las ejecuciones salgan `Succeeded` no dice nada sobre la hora local, así que el síntoma
no se ve en el historial — solo comparando la hora UTC del cron con la hora local deseada.

## Cómo se arregla / se evita

Al leer o escribir uno de estos cron, convertir a mano y dejar escrito a qué hora local equivale
y en qué estación:

- invierno Oslo (CET) = UTC+1 → hora local − 1 = UTC
- verano Oslo (CEST) = UTC+2 → hora local − 2 = UTC

```bash
# leer
az containerapp job list -g rg-vio-qa-sc \
  --query "[].{name:name, cronUTC:properties.configuration.scheduleTriggerConfig.cronExpression}" -o table

# escribir, y VERIFICAR leyendo de vuelta (el exit 0 de az no basta)
az containerapp job update -g rg-vio-qa-sc -n job-qa-sc-aks-stop --cron-expression "0 22 * * 1-5"
```

Los dos cambios de hora al año (último domingo de marzo y de octubre) exigen mover la hora de los
cuatro jobs de power de staging a mano. El horario vigente y los valores de cada estación están en
el [journal del 01/12](../journal/2026-12/2026-12-01-horario-apagado-staging-23-0830-oslo.md).

Y revisar los scripts que reescriben el cron: `scripts/restaurar-cron-apagado-qa.sh` del workspace
de miguel lleva el horario escrito a mano y hay que actualizarlo en la misma pasada, o la próxima
vez que alguien lo corra revierte el cambio en silencio.
