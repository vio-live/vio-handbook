---
date: 2026-12-02
session: "Villoid: cómo funcionan los descuentos de su web y arranque de «promociones de marca» en Vio"
participants: [angelo, claude]
status: live
---

# Villoid: las reglas de los descuentos de su web, para tenerlas igual en Vio

## Goal
Angelo: «quiero saber qué reglas o cómo funciona Villoid con sus descuentos de la web; quiero lo mismo» y «quiero el
bien hecho». Punto de partida: en villoid.no el Hedvig Mini Dress sale a 899 kr; en Mote & Livsstil (campaña 5, Vio)
cuesta 1.199 kr, porque Vio no aplica la promoción viva (PARTY25).

## Done
Leído con el permiso `read_discounts` de la conexión 542 (solo lectura, Admin GraphQL 2026-07) y del tema de villoid.no.

**Las reglas de Villoid:**
1. **Una promoción es un nombre con el porcentaje dentro** (`PARTY25`, `EKSTRA25`, `BLACKFRIDAY25`, `PINK25`,
   `SINGLE22`…). El tema saca el porcentaje del último número del nombre (1–90). Casi una por semana; a veces se solapan.
2. **Los productos entran por etiqueta:** `BS_DT_<inicio>_<fin>_<fondo>_<texto>_<NOMBRE>` (también `DT_…` con 5
   partes, sin inicio). Sin prefijo = Noruega; `SE_` = Suecia. Viva si inicio ≤ ahora < fin (`Date.parse` de la fecha).
   Un producto acumula las etiquetas de todas sus promociones; solo cuentan las vivas.
3. **En la web (tema):** insignia con el nombre en esos colores (máx. 2 por producto, por prioridad), precio de tarjeta
   y ficha ya con el descuento («Prisene som vises er inkludert rabattkoden»), una colección por promoción (smart:
   `TAG EQUALS BS_DT_…`) con cabecera «25 % ekstra … med kode PARTY25 · Rabattkoden din er aktivert · Gjelder på merkede
   produkter t.o.m. 06.12 ved kjøp av to varer for minst 699 kr».
4. **El cobro no es un código:** es un `DiscountAutomaticApp` de la app **Endless Discount Options**
   (`advance_buy_x_get_y`), con el título del nombre y las mismas fechas (de 23:00 UTC a ~01:00 UTC del día siguiente al
   fin). Configuración en metafields del descuento:
   - `EndlessDiscountOptions.buyxgetyconfigrule`: `product_rule` = colección 89453363235 «ALL» (smart,
     `VARIANT_COMPARE_AT_PRICE GREATER_THAN 1`, 54.265 productos); `cart_rule` = total ≥ 699;
     `customer_get_product_rule` = la colección de la promoción (vacía en PARTY25).
   - `EndlessDiscountOptions.buyxgetyconfigmeta`: `percentage_discount`, `discountValue` 25,
     `customerBuyQuantity` 2 (rango 0–80), `markets` `["no"]`.
   - `combinesWith`: solo con descuentos de producto.
   - Antes usaban `DiscountAutomaticBasic` (porcentaje sobre una colección: SINGLES22, EXTRA20, DENIM20…).
5. **Carrito (bloque propio `bsdt`):** con 1 artículo o menos de 700 kr, busca la promoción viva de mayor ahorro entre
   las etiquetas de las líneas y enseña una píldora «candado · PARTY25 · Spar X kr», una frase («Legg til én vare til for
   å låse opp 25 % rabatt» / «… for minst {rest} …» / «Handle for {rest} til …») y hasta 3 productos sugeridos (lista en un
   metafield de la tienda) para llegar a 699.
6. Otras insignias por etiqueta: DEAL (`TechTag_7` / `SE_TechTag_7`), BESTSELGER, NYHET, HYPE, PRESALE, VILLOID
   EXCLUSIVE, «Utsolgt».

**En Vio hoy:** `product.tags` existe pero los 193 productos de 1323 no traen ninguna `BS_DT_`; extensions solo lee
descuentos con código (`codeDiscountNodes`); los pedidos que Vio crea en Shopify no pasan por su checkout, así que un
descuento automático nunca se aplica allí.

- **Diseño:** tres agentes de lectura (lado Shopify; carrito y pagos; bootstrap, gateway y SDK) y, con eso,
  [ADR-0044](../../decisions/0044-promociones-automaticas-de-la-marca.md) con el contrato v1. Hallazgos que lo
  condicionan:
  - las etiquetas de Shopify se piden por GraphQL pero `transfromShopifyProduct` no las guarda (`product.tags`
    `varchar(255)`);
  - `createOrder` es REST con un solo código;
  - el calculador `cartDiscounts` de shopcart ya sabe de mínimos por líneas propias;
  - Kustom, Klarna y Stripe construyen sus propias líneas de descuento (fase 2);
  - Vev pinta insignia si ve `discount`/`discount_percentage`;
  - la app de Villoid no tiene `write_draft_orders` (descarta que Shopify calcule).
- **Implementación lanzada** (cinco agentes, uno por repo, rama local `feature/promociones-marca` en
  `~/vio-commerce/worktrees/<svc>-promociones-marca`, sin push): extensions, shopcart, graphql, campaigns y web-sdk.

- **Implementación v1 terminada en ramas locales** (`feature/promociones-marca`, sin push; `node_modules` enlazados de
  otros worktrees porque el registro privado da 404 con el kernel 1.0.294):
  - extensions `095b1c9` `a8c14f6` `5844389`: `POST /promotions/live` y `/promotions/eligibility` (Basic y Endless;
    otros tipos `shopify_other`, `supported:false`; 502 con cuerpo si Shopify no responde; Redis 5 min); pedido a Shopify
    con el título como código o en `note_attributes`, y nunca un código nulo. jest 684/686 (2 fallos previos).
  - shopcart `e9e086e` `ea7e577` `eac4ee1`: cálculo por unidad con conjuntos de cualificación y destino, pistas, guarda
    de pago (`PROMOTION_PAYMENT_METHOD_UNSUPPORTED`, `PROMOTION_CHANGED`, `PROMOTION_MARKET_MISMATCH`), foto de Vipps y
    `applied_promotions`. 1476 bien, 6 fallos previos en `store-coupon-cart`.
  - graphql `b7c6d3c` `45c71dc`: `promotions`, `promotion_hints`, `price.promotion_id`, `totals.promotion_discounts`.
    739/739.
  - campaigns `4ba1499` `bf2d451`: `commerce.promotions[]` en el bloque del sponsor (bootstrap, marcas y foto del CDN),
    tope de 500 productos del canal, 502 = desconocido 10 s. 661 bien.
  - web-sdk `6e1f136` `9c7559c` `2aafcc4`: insignia y precio de campaña en tarjetas y ficha, «Kampanje (TÍTULO)», pistas,
    solo métodos con descuento, `PROMOTION_CHANGED`. 1739 bien, 2 fallos previos (klarna-confirm). Sin publicar.
- **Revisión cruzada lanzada:** dos revisores independientes (dinero y backend; front).

## Decisions
- Angelo: el «bien hecho», genérico (promociones automáticas de la marca leídas de Shopify y aplicadas por Vio), no un
  apaño para Villoid.
- Pagos: Angelo, «empezamos con Vipps». Misma guarda que los códigos (métodos con `discounts`; hoy solo Vipps).

## Blockers
- (diseño en curso)

## Next session
- Contrato común y agentes de implementación por repo (ramas locales; sin push ni despliegue sin OK).
