---
status: accepted
date: 2026-12-02
deciders: [angelo, claude]
---

# ADR-0045: Envío gratis y fase 2 de las promociones de marca

## Contexto

Sigue a [ADR-0044](0044-promociones-automaticas-de-la-marca.md). Uso real de los descuentos de Villoid desde el 1/7/2026
(223.000 usos):

| Tipo | Usos |
|---|---|
| Promoción automática semanal (Endless) | 73 % |
| Códigos de campaña públicos | 13 % |
| Klaviyo personales | 5 % |
| Automáticas de una marca | 3 % |
| Apps de 2025 | 3 % |
| Envío gratis | 2 % |
| Solo ciertos clientes | 1 % |

Angelo (2/12): «ve con los de 2026 y que no sean específicos o de cumple o cosas así».

## Decisión

Se cubre todo lo de 2026 que vale para cualquier comprador. Queda fuera:
- lo personal: Klaviyo, cumpleaños `HBD-`, un uso por cliente, clientes o segmentos concretos, personal e inversores;
- lo de 2025 (códigos de app);
- Suecia;
- las apps ajenas (Checkout Blocks, Sprii, Lookfy).

1. **Envío gratis:**
   - **Códigos** (`DiscountCodeFreeShipping`: SNAGES del 9/12 al 23/12, FRIFRAKT): soportados cuando son para todos los
     clientes y no son de un uso por cliente.
   - **Automáticos** (`DiscountAutomaticFreeShipping`): son promociones con `kind: "free_shipping"`.
   - Condiciones:
     - países de destino (`destinationSelection`) → `markets`;
     - `minimumRequirement` → mínimo de importe o de unidades;
     - `maximumShippingPrice` → si el envío cuesta más, no aplica.
   - Efecto: el envío de esa marca cuesta 0. Misma guarda de pago que los demás descuentos (Vipps). Se combina con
     descuentos de producto según `combinesWith.productDiscounts`; si no combina, gana lo que más ahorra al
     carrito.
2. **Endless «conditional»** (CHARMS20): `EndlessDiscountOptions.conditionalconfigrule` y `…conditionalconfigmeta`.
   - `product_rule` (colección) → cualifica y es destino;
   - `cart_rule` `qualified_cart_item_quantity_[_based_on_product_rule_]` ≥ N → `minQuantity`;
   - `cart_total_purchase_value` → `minSubtotal`;
   - `percentage_discount` → `percentage`;
   - `markets: []` → sin restricción;
   - `lineItemLevelConfig.enabled` o `maximumDiscountCartLimit` con valor → no soportado.
3. **Automáticas Basic limitadas a mercados** (`context: DiscountMarkets`) → `markets`.
4. **Endless con `customerGetQuantity` ≥ el máximo** → sin restricción extra.
5. **Lo que se ve en la web de la marca:**
   - **Sugerencias para desbloquear** (SDK): hasta 3 productos del canal que cualifican, en stock, que no estén en el
     carrito y que lleguen al importe que falta, como el bloque `bsdt` de Villoid.
   - **Cabecera de campaña** (SDK, componente nuevo): título, porcentaje, condiciones y fecha de fin («t.o.m. 06.12»).
   - **Colores de la insignia:** etiquetas de Shopify en Vio (columna nueva `product.origin_tags` TEXT, mantenida en
     cada importación y webhook). La promoción toma `badge: { background, text }` de la etiqueta
     `[SE_]BS_DT_<inicio>_<fin>_<fondo>_<texto>_<TÍTULO>` de sus productos de destino, si la hay. Si no, estilo por
     defecto.
   - **Cambios al momento:** webhooks `discounts/create|update|delete` de las apps de cliente → invalidar la caché de
     la marca en extensions.

## Contrato (añadidos a ADR-0044)

- **extensions `/coupons/resolve` y `/coupons/list`:** el envío gratis sale como `discountType: "free_shipping"`,
  `supported: true`, con `countries` (ISO, o `null` = todos), `maxShippingPrice` (`{ amount, currency }` o `null`) y el
  `minimumAmount` / `minimumQuantity` de siempre.
- **extensions `/promotions/live`:**
  - campo nuevo `kind: "percentage" | "free_shipping"` (por defecto `"percentage"`);
  - con `free_shipping`: `percentage: null`, `maxShippingPrice`, y `markets` desde los países.
- **shopcart, respuesta de carrito y checkout:**
  - `shipping_discounts: [{ source: "CODE" | "PROMOTION", code, promotion_id, title, amount, currency_code }]`
    (siempre un array);
  - `totals.shipping_discount` (importe; el total ya lo resta);
  - una pista de envío gratis cuando falta importe: `promotion_hints` con `kind: "free_shipping"`.
- **shopcart, `by-orders-ids`:** `applied_shipping_discount: { title, code, amount, currency }`.
- **extensions, pedido a Shopify:** `shipping_lines` con el precio ya descontado y el código o título en el
  `discount_codes` si no hay otro. Si lo hay, va en `note_attributes`.
- **graphql:**
  - `CartDTO` y `CheckoutDTO`: `shipping_discounts: [ShippingDiscountDTO!]`;
  - `TotalsDTO`: `shipping_discount: Float`;
  - `PromotionHintDTO`: `kind: String`.
- **campaigns:** `commerce.promotions[]` con `kind`, `maxShippingPrice` y `badge: { background, text } | null`.
- **SDK:**
  - «Frakt: Gratis (CÓDIGO)» o «Frakt: Gratis (TÍTULO)», y el precio de envío tachado;
  - pista «Handle for {rest} til for gratis frakt»;
  - sugerencias, cabecera de campaña y colores de la insignia.

> [claude, 2026-12-05] Cómo llega el envío gratis al pedido de Shopify queda actualizado por la
> [ADR-0049](0049-promociones-tope-cache-pago-y-pedido-en-shopify.md) (apartado 4).
