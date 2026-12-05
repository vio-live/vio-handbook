---
date: 2026-12-05
session: "Staging encendido en sábado; mi cambio de horario del 01/12 llevaba 3 días rompiendo dos cronjobs de QA"
participants: [angelo, miguel]
status: closed
---

# El cambio de horario del 01/12 rompió el informe diario de QA — miguel

- **Quién:** miguel. Encontrado al verificar el arranque de staging que pidió Angelo.
- **Dónde:** `kubernetesqa-sc` (QA, Sweden Central), CronJobs `campaigns-report-daily` y
  `campaigns-discount-check`.
- **Cuándo:** 2026-12-05, 08:30–09:10 UTC.

## Lo que pidió Angelo

«enciende staging», un sábado a las 08:28 UTC (los jobs son lun-vie, así que estaba apagado desde el
viernes 22:00 UTC y no habría vuelto hasta el lunes). Encendido con
`scripts/staging-power.sh start`; 48 pods `Running`, `api-ecom-staging` 200, `api-staging` y
`graph-ql-staging` 401 (vivos). Tardó ~27 min, otra vez por el pull de imágenes del ACR; esta vez
más porque los hashes de `campaigns`, `extensions` y `graph-ql` cambiaron el viernes, así que no
había ningún layer en caché en los nodos.

## El fallo que encontré, y es mío

Entre los pods en `Error` no estaban solo los `*-reconcile` de siempre: también
`campaigns-report-daily` y `campaigns-discount-check`, los dos con
`Failed to connect to campaigns:80` y `http_status=000`.

**Los dos corren a las 07:00 UTC. El 01/12 moví el arranque del cluster de 06:30 a 07:30 UTC**
(para dejar la ventana en 08:30 Oslo, como pidió Angelo). Desde entonces el cronjob dispara **media
hora antes de que el cluster exista**, de modo que falla todos los días laborables. No lo vi venir
al hacer el cambio: comprobé que los jobs de power salían en verde y no miré qué más dependía de esa
ventana.

El historial lo confirma:

| Día | Resultado | Por qué |
|---|---|---|
| 30/11 lun, 01/12 mar | Complete | el cambio se aplicó el 01/12 a las 09:05 UTC, después del run |
| **02/12 mié, 03/12 jue** | **Failed** | primeros días con el arranque a 07:30 — roto por mi cambio |
| 04/12 vie | Complete | **por casualidad**: Angelo pidió encender staging el jueves a las 22:20 y se quedó arriba toda la noche |
| 05/12 sáb | Failed | fin de semana, el cluster no arranca (habría fallado igual) |

O sea que el único día que funcionó desde mi cambio fue por accidente.

## Arreglado

Los dos CronJobs pasan de `0 7 * * *` a **`15 8 * * 1-5`**: 08:15 UTC deja 45 min desde el arranque
del cluster (07:30) para los ~25 min de pull de imágenes, y `1-5` los limita a los días en que el
cluster existe (antes disparaban también sábado y domingo, condenados a fallar).

**Verificado, no solo configurado:** con el cluster caliente, un job lanzado a mano desde el CronJob
(`kubectl create job --from=cronjob/campaigns-report-daily`) terminó `Complete` con
`report-daily http_status=200` y `{"checked":0,"sent":0,"skipped":0,"failed":0}`. El job de prueba se
borró.

## Lo que me llevo

**Cambiar una ventana de encendido es cambiar el contrato de todo lo que corre dentro.** Al mover el
horario comprobé los jobs de power y los endpoints, que es mirarse a uno mismo; lo que había que
mirar es `kubectl get cronjobs` y cualquier tarea programada cuya hora cayera en el hueco nuevo. La
señal de que algo se rompió no apareció en ningún sitio durante tres días: el pod fallido queda como
un registro más entre el ruido de `*-reconcile` que deja cada apagón.

Lección: [`mover-la-ventana-de-encendido-rompe-lo-que-corre-dentro.md`](../../lessons/mover-la-ventana-de-encendido-rompe-lo-que-corre-dentro.md).

## Pendiente / notas

- **En producción estos cronjobs no se tocaron** y allí el cluster no se apaga, así que su 07:00 UTC
  sigue siendo válido. Conviene confirmarlo antes de dar por bueno que los informes de prod salieron
  estos días: el fallo descrito aquí es solo de QA.
- Los informes de QA del **02/12 y 03/12 no se generaron** y no se han rehecho.
- Staging queda encendido: los jobs de apagado son lun-vie, así que **nadie lo baja hasta el lunes
  23:00 Oslo** (~62 h). Avisado a Angelo, pendiente de si quiere que lo apague antes.
