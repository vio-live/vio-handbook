---
status: accepted
date: 2026-12-02
deciders: [angelo, claude]
---

# ADR-0046: Precio de antes y después en la SDK, activable desde Vio por marca

## Contexto

Angelo (2/12): «y el precio ese de antes y después, ¿cómo lo hacen? Agrégalo al SDK automático, cosa que eso se active
desde Vio».

Cómo lo hace Villoid (`theme.js` `updateCompareHistoricalPrices` y el producto Hedvig Mini Dress, leído el 2/12):
- **Datos por variante:**
  - `price`: precio de venta;
  - `compare_at_price`: su «veiledende pris». Lo tienen puesto en todos los productos, incluso igual al precio: la
    colección «ALL» es `compare_at > 1` y tiene 54.265 productos;
  - `lowestPrice`: «siste laveste pris», el más bajo de los últimos 30 días. El tema lo lee del objeto de variantes de
    Swym; el producto tiene además el metafield `custom.lowestprice` (899,25 en el Hedvig).
- **Precio principal:** el de venta; con una promoción viva (`data-bs-dt-active`) es `round(precio × (1 − pct/100))`
  en céntimos, en rojo.
- **«Opprinnelig: <s>veiledende</s> −X %»:** X = `round((efectivo / veiledende − 1) × 100)`, o la diferencia en kr si
  la tienda usa «save type dollar». En la ficha, en línea, solo cuando hay una promoción viva.
- **«Siste laveste pris: <s>más bajo</s> −Y %»:** solo si existe y es distinto del veiledende.
- **Nota del ⓘ:** «Varens veiledende pris og vår laveste pris siste 30 dager» si coinciden; si no, «Varens veiledende
  pris».
- **Carrito:** precio de lista tachado y neto en rojo por línea, y la etiqueta de la promoción con el ahorro.

## Decisión

Una configuración **por marca en Vio**, `priceDisplay`, que activa ese formato en la SDK sin tocar la página del
publisher. Por defecto está apagada: así no cambia nada para las marcas que no la activen.

### Configuración (campaigns; tabla nueva en el kernel)

`brand_price_display`:

| Campo | Tipo | Defecto |
|---|---|---|
| `user_id` | PK, la marca | — |
| `enabled` | bool | — |
| `original_label` | varchar | «Opprinnelig» |
| `show_lowest` | bool | — |
| `lowest_label` | varchar | «Siste laveste pris» |
| `save_type` | `'percent'` \| `'amount'` | `'percent'` |
| `lowest_source` | varchar, el metafield de Shopify `namespace.key` | `null` |
| `info_note` | bool, mostrar la nota del ⓘ | — |
| `updated_at` | | |

- La API del dashboard en campaigns es `GET` y `PUT /api/brands/:id/price-display`, con el mismo guard que las
  experiencias (cuenta interna o la propia marca).
- En el bootstrap: `commerce.priceDisplay: { enabled, originalLabel, showLowest, lowestLabel, saveType, infoNote } |
  null`. Va solo cuando está activado.

### Datos de producto

- **Precio de comparación:** products guarda el `compare_at` de cada variante y del producto de forma fiable. Lo
  pone a `null` cuando se quita en Shopify (hoy queda el viejo).
- **Precio más bajo:** si la marca tiene `lowest_source`, extensions pide ese metafield en la importación y products lo
  guarda en `product.lowest_price` (DECIMAL, nullable, con `lowest_price_at`). Es por producto, como el metafield de
  Villoid.
- **graphql:** `Product.lowest_price: Float`, en el payload de los productos y en la foto del CDN.

### SDK (automático cuando `priceDisplay.enabled`)

- **Tarjeta y ficha:**
  - precio principal = precio de promoción si hay una viva; si no, el de venta;
  - debajo, «{originalLabel}: <s>compare_at</s> −X %» cuando `compare_at` > precio principal (en kr con
    `saveType: amount`);
  - «{lowestLabel}: <s>lowest</s> −Y %» si `showLowest`, existe y difiere de `compare_at`;
  - ⓘ con la nota si `infoNote`.
- **Carrito:** igual que la promoción (tachado y neto, y la etiqueta con el ahorro).
- **Sin activar:** comportamiento de hoy.
- Textos en `discount-texts.ts`; las etiquetas vienen de la configuración.

## Consecuencias

- Mostrar un precio tachado es una afirmación de precio frente al comprador. La responsabilidad sobre qué precio de
  referencia y qué «laveste pris» se enseñan es de la marca; Vio reproduce sus datos. Por eso va apagado por defecto y
  se activa por marca.
- Villoid tiene dos fuentes del precio más bajo (Swym en el tema y `custom.lowestprice`). Para Villoid se configura
  `custom.lowestprice` hasta que la marca confirme cuál es la buena.

> [claude, 2026-12-03] Aclaración tras la revisión: un precio de comparación quitado en Shopify se guarda como `0`, no
> como `null`. Es la convención de todo Vio: GraphQL solo manda `compare_at` cuando es mayor que 0, y la SDK solo tacha
> cuando `compare_at` es mayor que el precio.
