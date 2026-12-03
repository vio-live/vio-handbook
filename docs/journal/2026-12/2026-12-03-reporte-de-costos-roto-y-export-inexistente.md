---
date: 2026-12-03
session: "El reporte diario de costos de Azure estaba roto y reportaba una causa falsa"
participants: [angelo, miguel]
status: open
---

# El reporte diario de costos llevaba días mintiendo — miguel

- **Quién:** miguel. Encontrado al revisar los avisos automáticos del 01/12 y 02/12.
- **Dónde:** suscripción `3d276f7e-0783-4581-8a49-ad0a2c432c63` (Microsoft Azure Sponsorship);
  script `scripts/azure-cost-daily.sh` del workspace de miguel.
- **Cuándo:** 2026-12-03, ~10:15 UTC.

## Contexto

Los avisos automáticos de costo del 01/12 y 02/12 decían «Azure aún no publica datos de costo para
la suscripción», que es un mensaje plausible y tranquilizador. Al verificarlo resultó ser falso.

## Hecho

Diagnóstico, con el stderr que el script estaba tirando:

- La cuenta de storage **`containerproduction2` ya no existe**: `az storage blob list` responde
  `Storage account 'containerproduction2' not found` y el host ni resuelve en DNS. Las cuentas
  vivas en la suscripción son 11, y la de prod hoy es `containerproductionsc` (Sweden Central).
- **No hay ningún export de costo configurado**:
  `GET /providers/Microsoft.CostManagement/exports?api-version=2023-08-01` devuelve `[]`.
  El export `costo-diario` desapareció (probablemente junto con la cuenta, en la migración a
  Sweden Central o en el recorte de costos de septiembre).
- La vía alternativa, `POST /providers/Microsoft.CostManagement/query`, **devuelve 429** de forma
  insistente (dos intentos espaciados 45 s, los dos rechazados). No sirve como reemplazo directo
  sin una política de reintentos.

Corregido `scripts/azure-cost-daily.sh` para que no vuelva a disfrazar un fallo de acceso como
falta de datos: ahora separa «no pude leer» (con el error real y `exit 1`) de «accesible pero
vacío» (`exit 0`). Verificado corriéndolo: informa la cuenta inexistente. Lección en
[`stderr-silenciado-convierte-un-fallo-en-dato-que-falta.md`](../../lessons/stderr-silenciado-convierte-un-fallo-en-dato-que-falta.md).

## Pendiente

**No hay reporte de costos hasta que se decida el destino.** Angelo tiene que elegir entre:

1. Recrear el export de costo apuntando a `containerproductionsc` y actualizar `SA`/`C` en el
   script (el `SA` viejo quedó anotado en el propio script con el aviso).
2. Pasar el script a consultar `CostManagement/query` directo, sin blob — menos infraestructura,
   pero hay que resolver el 429.

Mientras tanto no hay visibilidad del gasto diario, que importa porque **no hay créditos de Azure
desde el 16/09**.
