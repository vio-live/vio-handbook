---
date: 2026-12-03
session: "Promociones de marca en QA: copia de Villoid de punta a punta, Endless instalado y mercados por handle"
participants: [angelo, claude]
status: live
---

# Promociones de marca en QA: la copia de Villoid funciona de punta a punta

## Goal
Angelo (2–3/12): «despliega hasta QA y créale a Alan la tarjeta», «pruebas todo tú simulando Villoid y me dejas
screenshots», «replica la configuración de Villoid en QA» y, al ver el fallo de los mercados, «hazlo, agrega
read_markets a la gemela, haz todo lo que sea necesario». Producción, solo con su autorización y después de QA.
Contexto: [journal del 2/12](2026-12-02-shopify-villoid-promociones-automaticas.md), ADR
[0044](../../decisions/0044-promociones-automaticas-de-la-marca.md)–[0047](../../decisions/0047-promociones-gestionadas-por-campana-y-sdk-automatica.md).

## Done
- **Migraciones** 1793500000000, 1793600000000 y 1793700000000 aplicadas en la base de QA. Merges a develop (QA) de
  extensions, shopcart, graphql, products, api, webapp y campaigns (#59).
- **Campaigns no compilaba:** su secreto `NPM_CONTENT_FILE` dejó de valer el 2/12; el 30/11 aún compilaba. Angelo puso un
  token nuevo de solo lectura de la cuenta `vio-` (10:27 UTC) y #59 salió a QA.
- **Kernel 1.0.296 publicado (13:50–14:20 UTC).** El primer release `pkg=all` (run 47083079522) falló en `npm publish`
  con un 404: el secreto de la organización `NPM_AUTOMATION_TOKEN` es un token de escritura, npm los limita a 90 días, y
  el del 3/9 caducó el 2/12. Angelo creó uno nuevo (granular, lectura y escritura sobre `@vio-`) y lo puso él
  (`gh auth refresh -s admin:org` y `gh secret set --org`, visibilidad `private`, solo el token: el workflow arma el
  `.npmrc`). El release run 47119920806 publicó los 7 paquetes en 1.0.296. Como trae las 3 migraciones (ya aplicadas en
  QA), el freno no despachó los bumps: los mandé a mano a los 12 micros, de uno en uno; todos compilaron y desplegaron
  en QA.
- **«Siste laveste pris» en QA:** las filas de producto importadas antes del kernel no tenían `lowest_price`. Se
  reimportaron Hedvig y Ullgenser por el mismo camino que un webhook `products/update`
  (`POST products/receive/update/shopify/listing` con el id de Shopify; products vuelve a leer el producto por
  extensions, con el metafield). La conexión de Vio no puede escribir productos en la tienda, así que no se tocó Shopify.
  Ullgenser enseña «Siste laveste pris: 499 Kr −10 %»; Hedvig no, porque su 899,25 es igual al precio rebajado (regla
  del ADR-0046). La #495 de Alan, actualizada.
- **Copia de Villoid en `alan-test-supplier` (marca 1340):**
  - 4 productos «(QA)»; colección «ALL (QA kampanje)» (`compare_at > 1`);
  - **Endless Discount Options instalada.** Antes Angelo tuvo que verificar su identidad con Stripe: Shopify lo exige para
    instalar apps de terceros en tiendas de desarrollo. No hubo cobro;
  - PARTY25 en Endless (`advance_buy_x_get_y`, id 1629088514206): 25 %, de 2 a 80 unidades de la colección, carrito
    ≥ 699, solo Noruega, hasta el 07.12. Es la misma configuración que el de Villoid; el PARTY25 básico quedó desactivado;
  - `SNAGES` (envío gratis, solo Noruega);
  - `brand_price_display` de 1340 activado (Opprinnelig, Siste laveste pris con `custom.lowestprice`, nota ⓘ);
  - `surface_campaign_promotion_settings` de las campañas 33 y 36 con la cabecera encendida.
- **Comprobado de punta a punta en QA** (carritos por el gateway y la SDK en una página tipo publisher):
  - 1 prenda → pista «falta 1»; 2 bufandas (698) → «Handle for 1 Kr til»; 948 → −237; con envío a Suecia, ni promoción ni
    pista;
  - cabecera «t.o.m. 07.12 · ved kjøp av 2 varer for minst 699 Kr», insignias y precio rebajado con «Opprinnelig» en las
    tarjetas que pinta la página;
  - checkout solo con Vipps («Med kampanjerabatt…»), y Stripe rechazado con `PROMOTION_PAYMENT_METHOD_UNSUPPORTED`;
  - los tres interruptores de la sección «Promotions» del dashboard cambian la página y el carrito en segundos.
- **Fallos encontrados y arreglados:**
  - SDK: las tarjetas del host se pintaban antes de que el snapshot del CDN se pudiera leer y no se repintaban (insignia
    sin precio). Ahora se repintan cuando el snapshot termina de cargar (`Vio.whenSnapshotSettles`), con un test que falla
    sin el arreglo. `5ef378f` en la rama de la SDK#184, más la página de prueba `examples/publisher.html` (`2b13cd3`).
  - Dashboard: «until 08.12» contra el «t.o.m. 07.12» de la SDK; ahora usa la misma regla (el día de seis horas antes del
    fin). [webapp-vio-commerce#122](https://github.com/vio-live/webapp-vio-commerce/pull/122), en QA.
  - **Endless guarda handles de mercado, no países:** QA guardó `["norway"]` y Vio lo rechazaba; a Villoid le funciona
    porque su mercado se llama `no`. Ahora extensions lee los mercados de la tienda con `read_markets` y traduce cada
    handle a sus países; sin el permiso, el comportamiento es el de antes.
    [extensions#81](https://github.com/vio-live/vio-extensions-microservice/pull/81), en QA. ADR-0044 con la aclaración.
- **Villoid real contra Vio (15:40 UTC, solo lectura):** las 7 automáticas vivas de su tienda, pasadas por el código de
  extensions de QA: PARTY25, EKSTRA25 (nueva, del 2 al 10/12) y CHARMS20 salen soportadas con sus condiciones; «Gratis
  frakt på Villoid Vintage» (Checkout Blocks), «Live Special» (Elisa), Lookfy y «autobuygettest» (BXGY, creada hoy) no se
  aplican y salen con su motivo. De las 193 prendas de Villoid en Vio, 41 son de PARTY25, 17 de EKSTRA25 y 135 solo
  cuentan para la condición. Carritos anónimos en villoid.no (vaciados) frente al cálculo de shopcart con los mismos
  datos: iguales al øre (1 prenda nada; PARTY25 + una que solo cuenta → −262,25 solo en la de PARTY25; PARTY25 +
  EKSTRA25 → cada una en su línea, −637).
- **Los 25 productos de diciembre de Villoid, copiados en QA (21:15–21:45 UTC).** Angelo: «agrega estos productos que
  pone de diciembre en la tienda de prueba, que sean exactamente igual, los sincronizamos y probamos los códigos como si
  fuera Villoid» (hoja «Villoid – top products», pestaña «Products for Desember»).
  - **Lectura:** leídos de la tienda de Villoid (solo lectura).
  - **Importación:** CSV en `alan-test-supplier`. Comprobados campo a campo: títulos, descripciones, etiquetas (con las
    `BS_DT_…`), las 133 variantes (SKU, código de barras, precio, precio anterior), las 193 imágenes y
    `custom.lowestprice`.
  - **Stock:** la importación lo dejó a 0, así que se puso el mismo que en Villoid con `inventorySetQuantities` (la gemela
    tiene `write_inventory`).
  - **Colecciones, como las de Villoid:**
    - «ALL (QA kampanje)» pasa a ser solo `compare_at > 1`, igual que la «ALL» de Villoid;
    - «PARTY25» por etiqueta. Lleva la de Villoid y la de los productos «(QA)» de Alan, para no romper la #495;
    - «EKSTRA25» por su etiqueta.
  - **Promociones en Endless:**
    - PARTY25 ahora rebaja solo la colección PARTY25 y se combina con descuentos de producto;
    - EKSTRA25 es nueva (id 1629398532254) y termina el 10/12 a las 00:30 UTC, como la de Villoid.
  - **Lo que lee extensions:** las normaliza igual que las de Villoid.
  - **Exportación:** los 25 exportados a Vio QA con la gemela (productos 420306–420330), con el precio más bajo.
  - **Carritos:** los mismos 6 en el gateway de QA y en villoid.no (anónimos, vaciados), iguales al øre:
    - un vestido de PARTY25 solo: nada, pista «falta 1»;
    - ese vestido + un abrigo que solo cuenta: −284,75, solo en el vestido;
    - PARTY25 + EKSTRA25: −284,75 y −279,75, cada uno en su prenda;
    - una chaqueta de punto de EKSTRA25 (319) + un top que solo cuenta (399): −79,75;
    - dos chaquetas de punto (638): nada, pista «faltan 61 kr»;
    - dos prendas que solo cuentan: nada.

    Con envío a Suecia, Vio no aplica nada.
- **Envíos y envío gratis con esos productos (21:45–22:00 UTC).**
  - **Envíos:** se copiaron a la marca 1340 los dos que Villoid tiene en Vio prod, solo a Noruega: Helthjem 39 y Posten 29.
    Se asignaron como allí: los 25 llevan Helthjem y Francis Lace también Posten. Se les quitó el «Default Shipping» de
    10 kr que la importación pone sola.
  - **SNAGES como código de la campaña 33:** el código de campaña lo pone la SDK al crear el carrito (`ApplyDiscount` con
    `campaign_id`).
    - Abrigo solo: Helthjem 39 → 0. Francis con Posten: 29 → 0.
    - PARTY25 + EKSTRA25: se cobra el envío, porque gana lo que más ahorra (564,50 frente a 39).
    - Marcar SNAGES para combinarse con descuentos de producto no basta: Vio, como Shopify, solo suma el envío gratis a
      una línea rebajada si la promoción de esa línea permite combinarse con descuentos de envío. Con EKSTRA25 así un
      momento, la chaqueta EKSTRA25 + el abrigo dieron −279,75 y −39 a la vez. EKSTRA25 volvió a la configuración de
      Villoid.
  - **Para Villoid:** un código de envío gratis solo para Vio, combinable con descuentos de producto. Si quieren que vaya
    también con sus promociones, tienen que marcar PARTY25/EKSTRA25 como combinables con descuentos de envío. Eso
    vale también en su web.
- **Campaña 37 «Promo-test desember (QA)»** en la surface 13 (Mote Livestill Hub, la de la copia de Replit): marca 1340,
  canal test30nov (529), SNAGES como código de campaña, promociones y cabecera encendidas. Texto para Replit en el
  [handoff](../../handoff/2026-10-15-replit-y-demo-web-a-commerce.md).
- **QA se apagó a las 22:00 UTC** (las 23:00 de Oslo), con tres cosas a medias.
- **QA volvió a arrancar hacia las 22:26 UTC.** Replit avisó de que el canal 529 no devolvía los productos nuevos.
  - Los 420306–420330 entraron en la colección compartida de la marca («Shopify Alan Brand», `k7Y98DFIE`) con
    `POST collections/collectionItem/add/multiple`, el mismo camino que los cuatro «(QA)» por la mañana. Eso los copia
    a los canales que la tienen: el 529 pasó de 14 a 39 productos.
  - `GetProductsByIds` con la key del 529 los devuelve los 25, con caché y sin ella. El catálogo del sponsor
    (`GET /v2/commerce/sponsors/1340/catalog`) devuelve 39 una vez caducada su caché en memoria de 45 s.
  - SNAGES, quitado de la campaña 33. Sigue en la 37.
- **Artículo de Replit** (`/mote/shoppingtips/promo-test-desember-qa`, campaña 37) frente a villoid.no (23:00 UTC):
  - **Igual que en Villoid:**
    - las tarjetas marcadas salen con el 25 % ya incluido, como Villoid («Prisene som vises er inkludert
      rabattkoden»);
    - las insignias PARTY25 y EKSTRA25 llevan los colores de Villoid;
    - Opprinnelig y Siste laveste pris salen con los mismos valores y porcentajes;
    - la ficha de producto enseña el aviso «Rabatten din … er aktivert».
  - **Arreglado en QA:**
    - PARTY25 de la tienda de prueba ahora termina el 07/12 a la 01:00 UTC, como el de Villoid. La cabecera pasa a
      «t.o.m. 06.12», como su web; EKSTRA25 ya decía 09.12;
    - Stripe, oculto en el canal 529 a petición de Angelo: el checkout ofrece Vipps y Apple Pay. Afecta también a las
      campañas 33 y 36.
  - **Pendiente de decidir:**
    - Villoid redondea a coronas el precio con código (854, no 854,25), aunque cobra 854,25;
    - Villoid no enseña «Siste laveste pris» en lo que no está rebajado. Vio sí lo enseña: W Disquette sale
      «1 199 Kr +33 %» y W Classic Mini «+18 %»;
    - textos del aviso: Villoid dice «25% ekstra» (en lo ya rebajado) y «over 699 kr totalt»;
    - Villoid enseña en Astrid un precio más bajo (1 349) que no está en `custom.lowestprice`;
    - en el artículo faltan las orejeras (420325) y el bolso (420326), que no estaban en la lista que se le pasó a
      Replit.
- **Ajustes pedidos por Angelo (23:10–23:30 UTC):**
  - **Métodos de pago:** Stripe y Apple Pay ocultos en el canal 529; solo Vipps, como el canal de Villoid en prod.
  - **Marca de prueba 1340 en QA, con los datos de Villoid en prod:**
    - promesas: «Levering samme dag», «Årets butikk», «Angrerett»;
    - nombre «Villoid» y su logo, que antes eran «alan-test-supplier» y el logo de QA.

    El artículo, la ficha y el carrito ya enseñan «Villoid», su logo y las promesas.
  - **PARTY25 y EKSTRA25 en QA, combinables con descuentos de envío:** es lo que habría que pedirle a Villoid para
    dar envío gratis junto a sus promociones.
  - **SDK 0.45.1** (PR [#186](https://github.com/vio-live/vio-web-sdk/pull/186), mergeada, `00da796`):
    - importes redondeados a la corona en una tienda sin øre;
    - sin «Siste laveste pris» en lo que no está rebajado;
    - el aviso de la ficha con «ekstra» y «over … totalt».

    Lista para publicar en `~/vio-commerce/worktrees/sdk-publish-0451`.
  - **El envío gratis no sale en el carrito de la página:**
    - shopcart calcula el envío gratis contra el transportista elegido;
    - antes de Vipps no hay ninguno, así que devuelve `shipping_discounts` con importe 0;
    - la SDK enseña su estimación (39 kr) y solo pinta «Gratis» con importe > 0.

    Con el transportista elegido sí aplica: PARTY25 + EKSTRA25 + envío gratis = 1 693,50, comprobado por el gateway.
    Propuesta: que shopcart calcule contra la tarifa más barata cuando no hay ninguna elegida (respeta el tope del
    código). Pendiente del OK para desplegar en QA.
- **Carrito con los códigos juntos (00:30–01:30 de Oslo).** Angelo, con captura del carrito en el móvil: «queda raro que
  los códigos se vean arriba y abajo parezca que tiene que agregarlos… que se muestre uno y otro… más visible cuánto
  la gente se ahorra»; pidió un verde más sutil.
  - **SDK, PR [#187](https://github.com/vio-live/vio-web-sdk/pull/187), sin mergear:**
    - «Dine rabatter» sobre los totales: las promociones aplicadas, el código con «Fjern», el envío gratis y las
      promociones bloqueadas con lo que les falta;
    - «Du sparer»;
    - verde suave;
    - sin la pastilla de promoción encima de las líneas.

    Probado en la página de ejemplo de la campaña 37 a tamaño móvil.
  - **shopcart, PR [#128](https://github.com/vio-live/vio-shopcart-microservice/pull/128), sin mergear ni
    desplegar:**
    - el envío gratis se calcula contra la tarifa más barata cuando no hay transportista elegido; los totales no
      cambian;
    - sin él la SDK sigue descartando la entrada de importe 0, y el carrito enseña «Frakt 39 Kr».
  - **Pendiente de Angelo:**
    - desplegar #128 en QA;
    - cómo se llama el código de envío gratis («ALLERFRAKT» como código real que se ve, o un nombre de Vio con el
      código secreto, que necesita un campo nuevo);
    - publicar la SDK (0.46.0 con #186 y #187).
- **SDK 0.45.0** (Angelo: «vamos con una versión total»):
  - commit de release `dc43151` y PR [#184](https://github.com/vio-live/vio-web-sdk/pull/184) mergeada en main
    (`7dd9448`);
  - build y `npm pack --dry-run` correctos en `~/vio-commerce/worktrees/sdk-publish-0450`. **Angelo la publicó a las
    22:16 UTC** (`latest` = 0.45.0; el paquete de npm lleva `SDK_VERSION` 0.45.0 y el código de las tarjetas del host);
  - es segura contra producción: si el gateway no tiene los campos nuevos, la SDK repite la consulta sin ellos;
  - los tests de vitest ya fallaban en main (0.44.1), así que no son de esta versión: con Node 26 caen 16 porque
    `localStorage` es el de Node y no el de jsdom; con Node 22, 2 de `klarna-confirm.test.ts`.
- **`read_markets`:** concedido a la app gemela `vio-client-dev` en QA. En las 6 apps de cliente está en la rama
  `feature/discount-webhooks` de vio-shopify-sync (`854c2a1`), **sin desplegar**.
- **Tarjeta de Alan** [BImWEHHa](https://trello.com/c/BImWEHHa) (#495): genérica, con el entorno preparado; 7 listas
  (dashboard, página del publisher, carrito, pago, código de campaña, envío gratis y cambios en vivo).
- **#494 de Alan** comprobada contra los pedidos 4783–4789 y contestada.

## Decisions
- Precio más bajo de Villoid: `custom.lowestprice` (Angelo, 3/12), hasta que la marca confirme. Vio no puede leer lo de
  Swym.
- Endless sí se instala en QA, para probar las dos condiciones de verdad (Angelo, 3/12).
- Los mercados de Endless se resuelven por handle con `read_markets`; sin el permiso, solo los handles de dos letras. Nada
  se adivina.

## Blockers
- El envío gratis no sale en el carrito antes de Vipps hasta desplegar shopcart #128.
- Ninguno más en QA. El token de escritura de npm vuelve a caducar a los 90 días (principios de marzo): valorar «trusted
  publishing».

## Next session
- **Decisiones de Angelo pendientes (4/12):**
  - desplegar shopcart [#128](https://github.com/vio-live/vio-shopcart-microservice/pull/128) en QA (el envío gratis
    antes de elegir transportista);
  - nombre del código de envío gratis: «ALLERFRAKT» como código real visible, o un nombre de Vio con el código secreto
    (campo nuevo en dashboard y base);
  - mergear la SDK [#187](https://github.com/vio-live/vio-web-sdk/pull/187) y publicar una 0.46.0 con #186 y #187,
    sin publicar la 0.45.1 aparte. Después, Replit sube a la 0.46.0 y añade al artículo 420325 y 420326.
- **La #495 de Alan ya no cuadra con QA:**
  - la marca 1340 se ve como «Villoid»;
  - PARTY25 dice «t.o.m. 06.12»;
  - el canal 529 solo tiene Vipps;
  - PARTY25 y EKSTRA25 se combinan con descuentos de envío. Esto es distinto de Villoid, a propósito, para enseñar el
    envío gratis.

  Hay que actualizarla antes de que él pruebe.
- La copia de Replit ya tiene el artículo de la campaña 37 (`/mote/shoppingtips/promo-test-desember-qa`) con la 0.45.0.
- Valorar «trusted publishing» de npm para el kernel, que no caduca.
- Seguir la #495 de Alan. Cuando él arranque su gemela desde `feature/discount-webhooks`, parar la mía (túnel, `app dev`
  y bucle de tokens).
- Producción, con autorización de Angelo:
  - migraciones;
  - kernel 1.0.296 en los micros de producción y SDK 0.45.0;
  - pines y merges a main;
  - despliegue de la config de las apps de cliente: webhooks de descuentos y `read_markets`. Villoid tiene que aceptar el
    permiso nuevo;
  - ajustes de la campaña de Villoid;
  - Replit, con los atributos del ADR-0047.
- Pendientes menores:
  - recibo «Takk» tras Vipps en Safari privado del iPhone;
  - `kind: null` en las promociones aplicadas;
  - la decoración del host no se repinta si el bootstrap de fondo trae cambios: la página va hasta unos 90 s por detrás
    del snapshot.
