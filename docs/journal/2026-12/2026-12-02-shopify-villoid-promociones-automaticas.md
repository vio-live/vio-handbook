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

- **Revisión cruzada** (dos revisores independientes) y correcciones:
  - Bloqueante front: la ficha enseñaba precio de campaña junto a «Kjøp nå med Vipps» de una sola unidad (no cumple el
    mínimo). Ahora lleva una línea con la condición y la compra rápida pasa por el carrito; si se cumple, solo métodos
    con descuento.
  - Bloqueante dinero: Apple Pay y Google Pay cobraban `totals.total` de otra lectura distinta de la de la guarda. Ahora
    la guarda va sobre lo cobrado (`assertChargedDiscount`).
  - Además:
    - código de 0 ahorro fuera del pedido a Shopify;
    - caché de shopcart compartida en Redis (o 20 s por pod);
    - timeouts de pago a 8 s;
    - comprobaciones baratas antes del SQL;
    - sin promoción si la marca no puede cobrar con Vipps en esa moneda;
    - mercado comprobado al completar Vipps estándar;
    - `endsAt` nulo como abierta;
    - recarga del carrito al acabar la promoción;
    - `PROMOTION_MARKET_MISMATCH` en la SDK;
    - bootstrap en paralelo con presupuesto de 1,5 s;
    - `maxQuantity` en el bloque;
    - los rechazos con código llegan como 400 con `extensions.code` en los 11 métodos (antes 500; también los códigos
      que ya existían).
  - Commits finales:
    - extensions `0a75d70` `9f9934d`;
    - shopcart `dde2743`;
    - graphql `fa9c91f`;
    - campaigns `5a4b3a1`;
    - web-sdk `bb3f4d7` `53e25b6` `24de092`.
- **Prueba con datos reales** (solo lectura, conexión 542):
  - la consulta de la rama contra villoid.myshopify.com cuesta 99 puntos y devuelve 5 automáticos activos;
  - el normalizador saca PARTY25 `supported` (25 %, mín. 2, máx. 80, 699 NOK, `["NO"]`, cualifica la colección «ALL»);
  - los otros 4 salen `supported:false` con su motivo (`app:checkout-blocks`, `endless_type:conditional`,
    `app:elisa-io`, `app:lookfy-lookbook-gallery`);
  - el Hedvig (Shopify 8498005147845) está en «ALL» (`inCollection` true).
- shopcart en prod tiene `CACHE_ENABLED=true`; QA sin comprobar (el clúster estaba apagado).

- **Uso real de Villoid desde el 1/7** (Admin API, solo lectura; 223.000 usos):
  | Tipo | Usos |
  |---|---|
  | Automáticas semanales Endless | 73 % |
  | Códigos de campaña públicos | 13 % |
  | Klaviyo | 5 % |
  | Automáticas de una marca | 3 % |
  | Apps de 2025 | 3 % |
  | Envío gratis | 2 % |
  | Clientes concretos | 1 % |
  De 89 automáticas, la v1 leía 70 (94 % de sus usos). Angelo: «ve con los de 2026 y que no sean específicos o de
  cumple» → [ADR-0045](../../decisions/0045-envio-gratis-y-fase-2-de-promociones.md).
- **Capturas de villoid.no** (carrito anónimo, vaciado): ficha con «Opprinnelig» y bloque de campaña, cabecera de
  colección, carrito con 1 artículo (píldora «Tilgjengelig», frase y 3 sugerencias) y con 2 (chip «PARTY25 −350 kr», «Rabatt
  −349», total 1.049).
- **Precio de antes y después de Villoid** (`theme.js` `updateCompareHistoricalPrices`):
  - «Opprinnelig» es su `compare_at` (= precio en todos los productos);
  - «Siste laveste pris» sale del `lowestPrice` de Swym (el producto tiene además `custom.lowestprice`);
  - el precio efectivo es `round(precio × (1 − pct))` con una promoción viva.
  Angelo: «agrégalo al SDK automático, que se active desde Vio» →
  [ADR-0046](../../decisions/0046-precio-antes-y-despues-activable-desde-vio.md).
- **Fase 2 y ADR-0046 implementados en ramas locales:**
  - extensions hasta `ea260ed`: Endless condicional, mercados (necesita `read_markets`), HØST20, envío gratis
    (códigos y automático), envío en el pedido a Shopify, webhooks `discounts/*` y metafield del precio más bajo;
  - shopcart `162db21`: envío gratis;
  - graphql `32e3333` `95e315e` `47a029e`;
  - campaigns `f635c4c` `b200def`: `kind`, colores desde `origin_tags`, API y bootstrap de `priceDisplay`;
  - web-sdk hasta `82759d5`: envío gratis, sugerencias, `<vio-promotion-banner>`, colores, retoques como Villoid,
    antes/después, Vipps `PROMOTION_MARKET_MISMATCH`;
  - kernel `6972876` (`1793500000000-product-origin-tags`) y `bd35d9f` (`1793600000000-brand-price-display`);
  - products `3b58a55`: etiquetas, precio más bajo y `compare_at` del producto desde la primera variante;
  - api `aeabef5`: `lowest_price`;
  - webapp `2882475` `d87f2fd`: tarjeta «Price display» en /discounts;
  - vio-shopify-sync `d9b58f7` (`feature/discount-webhooks`): topics `discounts/*` en las apps de cliente.
- **Segunda revisión cruzada lanzada.**

- **3/12 madrugada: segunda revisión cruzada y correcciones; ADR-0047.**
  - Revisión del front, dos bloqueantes: el envío gratis quedaba viejo en el carrito tras cambiar la entrega; el «−X %»
    se calculaba contra un precio distinto del tachado. Corregidos en la SDK `1db1c2e`.
  - Revisión del backend, sin bloqueantes:
    - el envío gratis de 0 se colaba por la guarda con Klarna, Kustom y Qliro;
    - el mínimo del envío gratis combinado iba a precio de lista;
    - el pedido a Shopify iba sin línea de envío;
    - las migraciones no eran INSTANT;
    - un fallo puntual borraba el precio más bajo;
    - la caché no se invalidaba tras el UPDATE.
    Corregidos en shopcart `8b62e8e`, extensions `261f33d` `e6ceb6c`, kernel `9d031b7` y products `158010c`.
  - [ADR-0047](../../decisions/0047-promociones-gestionadas-por-campana-y-sdk-automatica.md) (Angelo: «lo gestionamos
    desde el dashboard en la campaña», «el SDK debería arreglarlo automáticamente»):
    - kernel `cd6348a` (tabla `surface_campaign_promotion_settings`);
    - campaigns `d91512c` (API y bootstrap por campaña);
    - shopcart `8b62e8e` (campaña de cada línea desde `cart_item.origins`);
    - SDK `94d98b2` (tarjetas del host con `data-vio-*` y cabecera automática en `[data-vio-campaign]`);
    - webapp `b210866` (sección «Promotions» en cada sponsor de la campaña).
  - Texto para Replit (SDK 0.45.0 y dos atributos en sus tarjetas) en el
    [handoff](../../handoff/2026-10-15-replit-y-demo-web-a-commerce.md).
- **Autorización de Angelo:** desplegar a QA, replicar allí la configuración de Villoid, verificar y subir a prod.
- **Pendiente de Angelo:**
  - sí explícito para instalar Endless Discount Options en una tienda de QA;
  - publicar en npm el kernel (migraciones 1793500000000, 1793600000000 y 1793700000000) y la SDK 0.45.0, porque el
    clasificador bloquea `npm publish`.

## Decisions
- Angelo: el «bien hecho», genérico (promociones automáticas de la marca leídas de Shopify y aplicadas por Vio), no un
  apaño para Villoid.
- Alcance (Angelo): todo lo de 2026 para cualquier comprador; fuera Klaviyo, cumpleaños, clientes concretos, 2025 y Suecia.
- Precio de antes y después activable por marca desde Vio, apagado por defecto (ADR-0046).
- Pagos: Angelo, «empezamos con Vipps». Misma guarda que los códigos (métodos con `discounts`; hoy solo Vipps).

## Blockers
- Push, merge y despliegue en QA de las cinco ramas: pendiente del OK de Angelo. La SDK necesita una versión (0.45.0)
  publicada por Angelo para Replit y Vev; en QA se prueba con la página de ejemplo construida desde la rama.
- Para probar en QA hace falta un descuento automático en una tienda de QA (por ejemplo, uno básico del 25 % con mínimo de
  2 en `alan-test-supplier`).

## Next session
- Contrato común y agentes de implementación por repo (ramas locales; sin push ni despliegue sin OK).
