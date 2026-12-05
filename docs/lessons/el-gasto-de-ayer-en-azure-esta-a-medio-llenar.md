---
title: El gasto de «ayer» en Azure está a medio llenar, y un reporte diario que lo use miente a la baja
last-updated: 2026-12-05
---

# «Costo Azure de ayer: 148 NOK» cuando el día cerró en 330

## Síntoma

El reporte diario de costos daba cifras plausibles y estables, sin ningún error, y estaba
**subestimando el gasto casi a la mitad**:

| Día | Lo que reportó | Lo que cerró |
|---|---|---|
| 2026-12-02 | 312,64 NOK | 330,73 NOK |
| 2026-12-03 | **148,76 NOK** | **330,01 NOK** |

El run-rate que se leía era ~150 NOK/día cuando el real es ~330 NOK/día (~9.900 NOK/mes). Nada en
la salida avisaba: el número venía del export, la suma de los días cuadraba con el total al céntimo
y el export corría en verde.

## Causa real

**Azure no cierra el día de inmediato.** El export programado corre a las 02:00 UTC y a esa hora el
día anterior solo tiene una parte de sus registros; se sigue completando y revisando al alza durante
uno o dos días. El script pedía justamente ese día («ayer»), que es el menos fiable de todos.

Lo peor es que la lección ya estaba escrita. `azure-sponsorship-sin-datos-de-costo.md` decía desde
septiembre: *«El último día o dos vienen incompletos. Para un run-rate fiable hay que usar el último
día cerrado, no el de hoy.»* El script se escribió reportando ese día de todos modos.

## Cómo se arregla / se evita

El día de referencia es el **último cerrado** (dos días atrás en la práctica), y el de ayer se
publica aparte y etiquetado:

```
Costo Azure 2026-12-03: 330.01 NOK  (último día cerrado)
- mc_rg-vio-commerce-prod-sc_...: 170.46
...
2026-12-04: 145.43 NOK PROVISIONAL — aún sin cerrar, suele subir bastante.
Mes en curso: 1136.90 NOK (4 días) · run-rate ~330 NOK/día ≈ 9900 NOK/mes
```

Reglas que salen de esto:

- **Un dato que el proveedor sigue revisando no se publica como cifra firme.** Si se muestra, va con
  la palabra provisional al lado, porque alguien va a tomar una decisión con él.
- **El desglose tiene que ser del mismo día que el titular.** Al cambiar el día de referencia hay
  que mover también el desglose por grupo de recursos, o se comparan cosas distintas.
- **Comprobar un reporte contra el dato ya cerrado, no solo contra sí mismo.** Aquí la verificación
  que faltaba era volver días después y comparar lo que se dijo con lo que quedó; la suma interna
  cuadraba perfectamente y no detectaba nada.

El script es `scripts/azure-cost-daily.sh` del workspace de miguel.

## De paso: `OverwritePreviousReport` no borra nada aquí

Al verificarlo se vio que los runs **acumulan** un CSV por pasada en la carpeta del mes
(`costo-diario_<GUID>.csv`, tres el 05/12), aunque el export esté configurado con
`dataOverwriteBehavior: OverwritePreviousReport`. Un lector que sume todos los CSV de la carpeta
multiplica el gasto por el número de runs del mes. Hay que leer **solo el más reciente**, salvo que
la suscripción admita `partitionData` (ver la lección de costos de septiembre).
