---
title: "`kubectl logs -l` solo trae las últimas 10 líneas de cada contenedor"
date: 2026-12-04
author: claude
tags: [kubernetes, logs, monitores, guardia]
---

## Síntoma

En la guardia del 4/12, el vigilante de las promociones de la tienda de Alan
(`kubectl logs -l app.kubernetes.io/instance=extensions --since=3m | grep "livePromotions] user 1340"`)
dejó de ver nada desde las 16:56 UTC. No avisó de nada: parecía que todo iba bien.

## Causa real

Con un selector (`-l`), `kubectl logs` pone `--tail=10` por defecto, por contenedor, aunque se pase `--since`. En un
pod con tráfico, la línea buscada casi nunca está entre las 10 últimas. Con el nombre del pod (sin `-l`) no pasa:
ahí el valor por defecto es todo el log.

## La regla

- Con `-l`, poner siempre `--tail=-1` junto a `--since`.
- Un vigilante que filtra con `grep` tiene que avisar también cuando lleva un rato sin ver ninguna línea (en este
  caso, 15 minutos sin lecturas). Si no ve nada, no sabe si todo va bien o si se ha quedado ciego.

## Daño

Unas dos horas sin vigilancia de las promociones en QA. Se comprobó a mano en el pod que no hubo caídas («2 live,
2 supported» cada 6 min). Journal: [2026-12-04-seguimiento-alan](../journal/2026-12/2026-12-04-seguimiento-alan.md).
