---
date: 2026-12-11
session: "Faves: campaña 10 en prod, varios códigos por campaña de punta a punta, envíos, títulos con «&amp;», tracking de add_to_cart y el artículo 202"
participants: [angelo, claude]
status: live
---

# Faves: campaña 10, dos códigos por campaña y el artículo 202

Escrito el 12/12 a partir de la sesión, para cubrir el hueco del journal. Esta es la sesión que llevó el artículo
de Faves, el setup y la subida a prod. El reel, el colector, la puerta de operaciones y la SDK 0.53.0/0.54.0 están
en el [journal de la otra sesión](2026-12-11-reel-ultimos-detalles-y-en-produccion.md). El dashboard de varios
códigos está en [front-commerce](2026-12-11-front-commerce-varios-codigos.md). Horas en UTC.

## Goal

- Angelo: «hoy tenemos que dejar lo de reel funcionando, porque el domingo vamos live con faves y reel».
- Alcance: «es solo diciembre» (hoja de Michael, pestaña «Desember»: 11 vídeos, 22 productos).
- Los códigos de Faves «tal como su tienda y como extra el cupon de gratis frakt», así que dos códigos por campaña.
- Carrito según el diseño `Handlekurv-html`.
- Todo a prod, con tracking, sin pagar.

## Done

- **Campañas «Faves Reels»:**
  - QA: campaña 38, marca 1347, surface 13;
  - prod: campaña 10, canal nuevo 489, 22 productos, 15 %, sin fechas. Comprobados los 22 productos y Vipps.
  - La campaña 9 y el canal 488 del 9/12 quedan sin usar.
- **Códigos de faves.no:**
  - `gratisfrakt` es especial para Vio;
  - `faves25` descontaría dos veces y no se usa;
  - el regalo de la brocha Double Ended Buffer Brush es automático, con un mínimo de 10 kr;
  - los precios de diciembre son un `sale_price` fijo.
- **Varios códigos por campaña, backend** (columnas nuevas `gives_gift` y `gives_free_shipping`):
  - develop: extensions#95/#96, shopcart#140/#141, campaigns#75/#77, graphql#58, webapp#132/#133,
    package-database#43/#44 (kernel 1.0.301);
  - prueba de punta a punta en QA a las 14:43 con la campaña 38: regalo, envío gratis y quitar un solo código;
  - prod, con el OK de Angelo («Subir ya y arreglar en paralelo»):
    - antes, comprobado que no quedaba ningún carrito vivo con un código de regalo (scripts en
      `handoff/assets/2026-12-11-codigos-que-dan/`); después, las migraciones;
    - shopcart#142 (16:10), graphql#59 (16:17), extensions#97 (16:22), campaigns#78 (16:28) y webapp#135 (16:34).
- **Códigos en prod:**
  - campaña 4, la del artículo de Faves que ya estaba vivo: `gratisfrakt`;
  - campaña 10: el regalo de la brocha y `gratisfrakt`.
  Comprobado en la base.
- **Envíos de Faves en prod**, como los de su tienda:
  - los cuatro métodos a 59, 99, 59 y 59 kr;
  - `WOO_SHIPPING_LINES` de faves.no apunta a flat_rate 6/8/9/10, con variantes gratis 5/7/11/12.
  - Con el código, el carrito de la campaña 4 sale con envío gratis.
- **Títulos con «&amp;»:** se arreglaron 19 a mano, pero volvían porque el plugin los reenvía. Arreglo de raíz en
  products#86 (develop) y #87 (master, 16:43). Script 2c del playbook de alta corregido (d35df9d).
- **Carrito según el diseño** (SDK #221, en la 0.53.0):
  - el regalo se añade solo;
  - se paga solo con Vipps, sin «Til kassen»;
  - cada × quita solo su código;
  - «Du sparer» con la suma correcta.
- **Tracking:** arreglado `add_to_cart` en Replit de prod; visto en ClickHouse a las 17:04.
- **Replit de prod:**
  - en 0.53.0 entre las 16:45 y las 16:52, con el CSS y el bloque «Vio reel (SDK)»;
  - en 0.54.0 hacia las 21:40, tras el fallo de props de React de los reels en blanco.
  - En esa subida ya llevaba el parche propio sobre el SDK; ver
    [la lección](../../lessons/replit-parcheaba-el-sdk-con-pnpm-patch.md).
- **Artículo 202** (`/skjonnhet/trender/desemberfavorittene-fra-faves`):
  - creado en borrador hacia las 13:27;
  - publicado hacia las 21:49 («publica el 202») y comprobado como lector anónimo;
  - texto recortado en el 202 y el 155 a petición de Michael (de 364 a 166 palabras);
  - de vuelta a borrador hacia las 23:41 («pon el articulo de prod en draft despues»). La API pública da 404.
- **Puerta de operaciones en prod** (ADR-0056):
  - imagen `campaigns:100` desplegada hacia las 18:37;
  - con la clave responde 200, con una mala 401 y desde fuera 404;
  - la clave está solo en el Mac de Angelo.
  - A/B `ab-20261211-5rrzwn` en el reel 1 (pantalla completa frente a Standard), con las dos mitades y sus eventos
    comprobados. La otra sesión lo apagó a las 22:02.

## Decisions

- «pues a poner varios agentes para que soportemos dos codigos de descuentos»; «Columnas nuevas en la BD»; «Dos
  píldoras».
- «hay que hacer que el producto gratis se aplique automaticamente al cart»; «el til kassen no va. solo se paga con
  vipps»; «Cada × quita solo lo suyo».
- «gratis double ended buffer brush es el que regalan ahora».
- «AB sí o sí, y con la posibilidad de desactivarlo en vio es clave».
- La versión con el fallo de props salió como 0.54.0 y no como la «0.53.1» que pidió Angelo: la #224 cambia cómo se
  ve el reel, y CONTRIBUTING pide versión menor en ese caso.
- «la orden esperamos a michael manana».

## Blockers

- Pago de prueba con Vipps sin hacer, en QA y en prod. Lo hace Angelo.
- El plugin de Woo reenvía las imágenes en cada vuelta.

## Next session

- Comprobar que el próximo envío del plugin guarda el «&» bien.
- El vídeo de Chiron no ha llegado.
- Llevar el parche de Kustom al SDK y contar `add_to_cart` en el SDK. El parche quedó hecho el 12/12, ver
  [ese journal](2026-12-12-faves-feedback-de-michael-sdk-057-y-058.md).
