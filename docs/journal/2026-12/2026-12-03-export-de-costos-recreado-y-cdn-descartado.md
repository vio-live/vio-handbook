---
date: 2026-12-03
session: "Export de costo diario recreado en containerproductionsc; CDN del SDK descartado"
participants: [angelo, miguel]
status: closed
---

# Export de costo diario recreado, y el CDN del SDK descartado — miguel

- **Quién:** miguel, con OK explícito de Angelo («ve con ello») por Discord DM.
- **Dónde:** suscripción `3d276f7e-0783-4581-8a49-ad0a2c432c63`,
  `Microsoft.CostManagement/exports/costo-diario`; destino
  `containerproductionsc` / `cost-exports` (RG `rg-vio-commerce-prod-sc`).
- **Cuándo:** 2026-12-03, 10:30–10:50 UTC.

## Contexto

Esta mañana se vio que el reporte diario de costos llevaba días diciendo «Azure aún no publica datos
de costo» cuando lo real era que la cuenta de storage y el export habían desaparecido
([journal de hoy](2026-12-03-reporte-de-costos-roto-y-export-inexistente.md)). Pedí el OK antes de
tocarlo porque `containerproductionsc` está en la lista de cosas de producción que no toco sin
Angelo; lo dio.

## Hecho

**El container ya existía con datos viejos.** `containerproductionsc/cost-exports` tenía una copia
del run del 29/09 (`azure/costo-diario/20260901-20260930/…/part_0_0001.csv` + `manifest.json`),
arrastrada en la migración a Sweden Central. El `manifest.json` fue la fuente de la verdad para
reproducir la configuración: `type Usage`, `timeFrame MonthToDate`, `granularity Daily`,
`rootFolderPath azure`, CSV sin comprimir. Su `containerUri` apuntaba todavía a
`containerproduction2` en el RG `prod-reachu`, la cuenta borrada.

**Export recreado** (`PUT .../exports/costo-diario?api-version=2023-08-01`), diario, `Active`,
`from 2026-12-04T02:00:00Z`. Dos rechazos por el camino, los dos informativos:

- `Invalid definition type 'ActualCost'; valid values: 'Usage'` — a nivel de suscripción el tipo es
  `Usage`, no `ActualCost` (que sí vale en la API de `query`).
- `PartitionData is currently only supported for GTM (modern) and EA (legacy) channels. Current
  channel is 'WebDirect'` — **esta suscripción no admite `partitionData`**, aunque el export viejo lo
  tuviera activado cuando era Sponsorship.

**Run manual para no esperar a mañana:** `POST …/run` → `OnDemand Completed`, 10:33:12 → 10:33:26
UTC, y escribió `azure/costo-diario/20261201-20261231/costo-diario_6a9517a5-….csv` (207.937 bytes).

**Arreglo en el script, por lo de `partitionData`.** `scripts/azure-cost-daily.sh` sumaba **todos**
los CSV de la carpeta del último run, que es lo correcto con datos particionados. Sin partición cada
run escribe **un CSV con un GUID distinto en el nombre, y todos los runs del mes caen en la misma
carpeta** (`20261201-20261231`): sumarlos habría añadido una copia entera del mes cada día y el
gasto habría salido multiplicado **sin que nada fallara**. Ahora lee solo el CSV más reciente, que
es lo válido en este canal; el comentario del código explica cuándo habría que volver a sumar (si la
suscripción pasa a EA/MCA y se activa la partición). Esto es robusto además a que
`OverwritePreviousReport` reemplace o no el fichero anterior.

**Verificado end-to-end**, el script da números reales otra vez:

```
Costo Azure 2026-12-02: 312.64 NOK (mes en curso: 643.08 NOK)
- mc_rg-vio-commerce-prod-sc_vio-commerce-prod-sc_swedencentral: 159.58
- mc_rg-vio-qa-sc_kubernetesqa-sc_swedencentral: 44.81
- rg-vio-databases: 43.11
- rg-vio-commerce-prod-sc: 29.46
- rg-vio-qa-sc: 26.87
```

Coherente: 643,08 NOK en dos días ≈ 321/día, y el día 02 da 312,64 — sin señal de duplicado. Son
~9.700 NOK/mes de run-rate. Recordar que el último día o dos pueden venir incompletos (lección de
septiembre), así que para run-rate va el último día cerrado.

## CDN del SDK: descartado

Angelo, preguntado si se hacía ahora que Black Week terminó: **«no hace falta»**. El
[handoff](../../handoff/2026-11-18-cdn-edge-cache-sdk.md) queda cerrado por decisión, no por
completado. No se tocó Cloudflare; el origen ya manda `s-maxage` desde el 18/11 y sin CDN delante
simplemente no se cachea. Antes de cerrarlo quedó descartado el riesgo que lo frenaba desde el
30/11: `ws-dev.vio.live` da 522 y `staging.vio.live` es un redirect del borde, con las dos IPs de
origen cerradas en 80 y 443, así que Full (strict) de zona no podía romper nada.

## Pendiente

- **Comprobar mañana (04/12) que el run programado de las 02:00 UTC escribió** y que el reporte no
  duplica: el mes en curso debe subir en el gasto de un día, no doblarse.
- Dos registros de la zona apuntan a IPs muertas (`ws-dev.vio.live` → 522,
  `staging.vio.live` → solo redirect). Limpiarlos quitaría ruido; no los toco sin preguntar.

## [miguel, 2026-12-05 08:35 UTC] Verificado el run programado — y el reporte estaba mintiendo a la baja

**Lo que se vino a comprobar, bien:** los dos runs programados (04/12 y 05/12 a las 02:00 UTC)
salieron `Scheduled Completed` y **no hay duplicado**. Comprobado a mano sobre el CSV más reciente:
la suma de los días (330,73 + 330,73 + 330,01 + 145,43) iguala el total de 1.136,90 NOK al céntimo.

**Confirmado que `OverwritePreviousReport` no borra nada en esta suscripción:** la carpeta del mes
acumula un CSV por run (tres el 05/12). O sea que el arreglo del 03/12 —leer solo el más reciente—
no era precaución, era necesario: sin él el reporte de hoy habría sumado tres copias del mes.

**El problema que sí había:** el reporte daba el gasto de **ayer**, y ayer está a medio llenar.

| Día | Lo que reporté | Lo que cerró |
|---|---|---|
| 02/12 | 312,64 NOK | 330,73 NOK |
| 03/12 | **148,76 NOK** | **330,01 NOK** |

Las cifras que pasé a Angelo el 03 y el 04 subestimaban el gasto casi a la mitad. **El run-rate real
es ~330 NOK/día ≈ 9.900 NOK/mes**, no los ~150 que se venían viendo. La lección de septiembre ya
avisaba («el último día o dos vienen incompletos, usar el último día cerrado») y escribí el script
contra ese mismo día.

**Arreglado:** `scripts/azure-cost-daily.sh` reporta ahora el **último día cerrado** con su desglose,
publica el de ayer aparte y marcado `PROVISIONAL`, y añade el run-rate. Lección:
[`el-gasto-de-ayer-en-azure-esta-a-medio-llenar.md`](../../lessons/el-gasto-de-ayer-en-azure-esta-a-medio-llenar.md).

Con esto el pendiente del 04/12 queda cerrado.
