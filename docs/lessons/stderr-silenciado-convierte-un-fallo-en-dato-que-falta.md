---
title: Silenciar stderr convierte "esto está roto" en "todavía no hay datos"
last-updated: 2026-12-03
---

# Un `2>/dev/null` convirtió una cuenta borrada en "Azure aún no publica datos"

## Síntoma

El reporte diario de costos de Azure avisaba, día tras día y sin dar error:

> Costo Azure 2026-12-01: el export 'costo-diario' todavía no dejó archivos en
> containerproduction2/cost-exports. Azure aún no publica datos de costo para la suscripción.

Suena a un retraso normal de facturación de Azure, así que no se investiga. El script terminaba en
`exit 0`, o sea que para cualquier monitor la ejecución estaba **en verde**.

## Causa real

Nada que ver con los datos de Azure. La cuenta de storage **`containerproduction2` ya no existe**
(ni resuelve el DNS) y **no hay ningún export de costo configurado en la suscripción**:
`GET .../providers/Microsoft.CostManagement/exports` devuelve `[]`.

El script hacía:

```bash
blobs=$(az storage blob list --account-name $SA -c $C --auth-mode key --prefix azure/ ... 2>/dev/null)
if [ -z "$blobs" ]; then
  echo "... Azure aún no publica datos de costo ..."; exit 0
fi
```

`az storage blob list` devuelve **lista vacía por stdout** tanto cuando el container está vacío
como cuando la cuenta no existe o la auth falla — la diferencia está **solo en stderr y en el
código de salida**, y el `2>/dev/null` tiraba lo uno mientras el `if` ignoraba lo otro. La rama de
"no hay datos todavía" se comió los tres casos y encima afirmaba una causa concreta y falsa.

## Cómo se arregla / se evita

El patrón que falla es **una sola rama para "vacío" que también atrapa los errores**. Hay que
separar los tres estados: error de acceso, accesible y vacío, accesible y con datos.

```bash
ERR=$(mktemp)
blobs=$(az storage blob list ... -o tsv 2>"$ERR"); RC=$?
if grep -qiE 'not found|ResourceNotFound|Failed to resolve|AuthorizationFailure|AuthenticationFailed' "$ERR" || [ $RC -ne 0 ]; then
  echo "NO SE PUDO LEER: no es falta de datos, es fallo de acceso:"; grep -i error "$ERR" | head -3
  exit 1          # <- distinto de 0: el fallo tiene que verse como fallo
fi
[ -z "$blobs" ] && { echo "accesible pero vacío"; exit 0; }
```

Dos reglas que salen de esto:

- **No silenciar stderr en un comando del que se interpreta la salida vacía.** Si molesta el ruido,
  filtrarlo después (`grep -v WARNING`), no tirarlo antes.
- **Un reporte no debe afirmar la causa de la ausencia de datos** si no la comprobó. «Todavía no
  hay datos» y «no pude leer» son mensajes distintos, y el segundo tiene que salir con `exit`
  distinto de 0 o ningún monitor lo va a ver.

El script corregido es `scripts/azure-cost-daily.sh` del workspace de miguel.

## Pendiente

Mientras no se recree un export de costo (o el script pase a consultar la API de Cost Management),
el reporte diario sólo puede informar el fallo de acceso. Ojo con la API: `CostManagement/query`
devuelve **429 con facilidad**, así que no sirve para un sondeo frecuente sin reintentos espaciados.
