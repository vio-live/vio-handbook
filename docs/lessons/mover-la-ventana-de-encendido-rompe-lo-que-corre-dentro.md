---
title: Mover la ventana de encendido de un cluster rompe las tareas programadas que caen en el hueco nuevo
last-updated: 2026-12-05
---

# Cambiar la hora de arranque del cluster dejó dos cronjobs fuera de la ventana

## Síntoma

Tres días después de mover el horario de encendido de staging, dos CronJobs de QA
(`campaigns-report-daily` y `campaigns-discount-check`) fallaban **todos los días laborables** con
`Failed to connect to campaigns:80` y `http_status=000`. Nadie se enteró: el único rastro es un pod
en `Error`, y cada apagón nocturno ya deja varios pods `Failed` de los jobs `*-reconcile`, así que
el fallo nuevo pasa por ruido conocido.

Encima hubo un día que sí funcionó, por casualidad (alguien pidió encender el cluster la noche
anterior y se quedó arriba), lo que hace el patrón aún menos evidente.

## Causa real

Los dos cronjobs disparan a las **07:00 UTC**. El arranque del cluster se movió de **06:30 a 07:30
UTC** para dejar la ventana en 08:30 Oslo. Desde entonces el cronjob se ejecuta media hora antes de
que el cluster exista.

El error de método: al cambiar la ventana se comprobó que **los jobs de power** salieran en verde y
que los endpoints respondieran. Eso es verificar el cambio contra sí mismo. Lo que había que
comprobar es **qué más vivía dentro de esa ventana**.

Hay un segundo fallo del mismo tipo, más viejo: los dos cronjobs estaban en `* * *` (todos los días)
mientras el cluster solo existe de lunes a viernes, así que sábado y domingo fallaban desde siempre.

## Cómo se arregla / se evita

Antes de mover una ventana de encendido, inventariar lo que depende de ella:

```bash
kubectl get cronjobs -A -o custom-columns='NAME:.metadata.name,SCHEDULE:.spec.schedule,SUSPEND:.spec.suspend'
```

Y revisar, además, tareas programadas de fuera del cluster que le peguen (cron del host,
automations, Container App Jobs, pipelines).

Reglas:

- **Toda tarea programada tiene que caer dentro de la ventana, con margen para el arranque.** No
  basta el instante del `az aks start`: tras un arranque en frío los pods tardan ~25 min bajando
  imágenes del ACR. Aquí se dejó el cronjob a 08:15 UTC con el cluster arrancando a 07:30.
- **Los días también cuentan.** Si el cluster es `1-5`, las tareas de dentro van `1-5`; dejarlas en
  `* * *` las condena a fallar el fin de semana.
- **Verificar ejecutando, no configurando.** Con el cluster caliente:
  `kubectl create job --from=cronjob/<nombre> prueba-<algo>`, mirar que termine `Complete` con el
  código de estado bueno en el log, y borrar el job de prueba.
- Un fallo que solo se ve como un pod en `Error` entre el ruido habitual **no es una alerta**. Si
  importa que la tarea corra, hace falta que alguien mire su resultado.

## Qué se hizo

Journal
[2026-12-05](../journal/2026-12/2026-12-05-mi-cambio-de-horario-rompio-el-informe-diario-de-qa.md):
los dos cronjobs pasaron de `0 7 * * *` a `15 8 * * 1-5` y se verificó con un job lanzado a mano
(`http_status=200`). El horario vigente del power de staging está en
[`qa-aks-scheduler.md`](../infrastructure/qa-aks-scheduler.md).
