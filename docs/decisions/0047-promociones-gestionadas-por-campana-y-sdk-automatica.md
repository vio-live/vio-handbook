---
status: accepted
date: 2026-12-03
deciders: [angelo, claude]
---

# ADR-0047: Promociones gestionadas por campaña en el dashboard, y SDK automática en las páginas del publisher

## Contexto

Angelo (2–3/12): «en principio el sdk debería arreglar eso automáticamente y lo gestionamos desde el Dashboard de Vio
en la campaña». Viene de las ADR [0044](0044-promociones-automaticas-de-la-marca.md),
[0045](0045-envio-gratis-y-fase-2-de-promociones.md) y [0046](0046-precio-antes-y-despues-activable-desde-vio.md).

Las tarjetas de producto de Replit (`.seo-product-card`, `.price`, `.price .original`) se pintan en su servidor y no
llevan ningún identificador. Los artículos sí llevan `data-vio-campaign="<id>"` en el contenedor (handoff del 30/10).

## Decisión

### 1. Ajustes por campaña y marca

Tabla nueva en el kernel, `surface_campaign_promotion_settings`:

| Campo | Tipo |
|---|---|
| `campaign_id` | INT, FK a `surface_campaign` |
| `brand_user_id` | INT, FK a `user` |
| `promotions_enabled` | TINYINT NOT NULL DEFAULT 1 |
| `banner_enabled` | TINYINT NOT NULL DEFAULT 0 |
| `price_display` | ENUM('inherit','on','off') NOT NULL DEFAULT 'inherit' |
| `created_at`, `updated_at` | |

La clave primaria es `(campaign_id, brand_user_id)`. Que no haya fila equivale a los valores por defecto: las
promociones se aplican, no hay cabecera y el precio de antes y después hereda la configuración de la marca.

### 2. campaigns

- **Dashboard:**
  - `GET /api/campaigns/:id/sponsors/:brandId/promotions` devuelve `{ settings, live, priceDisplay }`:
    - `live` son las promociones vivas de la tienda, también las no soportadas con su `reason`, con kind, título,
      fechas, porcentaje y condiciones;
    - `priceDisplay` es la configuración de la marca (ADR-0046).
  - `PUT /api/campaigns/:id/sponsors/:brandId/promotion-settings`: actualización parcial, mismo guard que el resto de
    la campaña.
- **Bootstrap, por campaña y sponsor:**
  - `promotions_enabled = 0` → sin `commerce.promotions` para ese sponsor en esa campaña;
  - `banner_enabled = 1` → `commerce.promotionBanner: true`;
  - `commerce.priceDisplay` efectivo: `on` usa la configuración de la marca aunque la tenga apagada (con los textos por
    defecto si nunca la configuró), `off` lo quita e `inherit` deja la de la marca.

### 3. shopcart

Una promoción no se aplica, ni se sugiere, en las líneas de una campaña que la tenga apagada para esa marca. Se lee la
tabla directamente: la base es compartida y basta con el `campaign_id` de la línea o del carrito. Así lo que se ve y lo
que se cobra no se separan.

### 4. SDK, automática

- **Tarjetas del host:** cualquier elemento con `data-vio-product-id` y `data-vio-sponsor-id` (y, si quiere,
  `data-vio-campaign-id`) recibe:
  - la insignia de la promoción viva (dentro de `[data-vio-badge-slot]` si existe; si no, al principio del elemento);
  - el precio de promoción y el de antes y después, dentro de `[data-vio-price]`.

  Lo que pintó el servidor se queda como respaldo hasta que carga la SDK y si no hay nada que mostrar. Un
  `MutationObserver` cubre las tarjetas que se añaden después.
- **Cabecera:** con `commerce.promotionBanner` en la campaña, la SDK inserta una sola vez un `<vio-promotion-banner>` al
  principio de `[data-vio-campaign="<id>"]`.
- Nada de esto cambia si la página no tiene esos atributos.

### 5. Dashboard

En el detalle de la campaña, en la fila de cada marca, una sección «Promotions» con:
- la lista de promociones vivas (cuáles se aplican y por qué no las otras);
- tres interruptores: «Apply brand promotions», «Campaign banner» y «Price before/after» (Inherit / On / Off).

### 6. Replit

- Sube la SDK a la versión nueva.
- Añade una vez `data-vio-product-id` y `data-vio-sponsor-id` en `.seo-product-card` y `data-vio-price` en `.price`.
- Nada más: el resto se gestiona desde el dashboard.

## Consecuencias

- Las promociones vienen de Shopify (por marca), pero se encienden o se apagan por campaña. La configuración del precio
  de antes y después sigue por marca, con anulación por campaña.
- Una migración más en el kernel. Mismo orden que ADR-0046.
