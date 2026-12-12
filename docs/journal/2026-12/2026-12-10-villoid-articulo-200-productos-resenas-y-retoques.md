---
date: 2026-12-10
session: "Artículo de Villoid (campaña 5, artículo 200): reapertura de la campaña, nuevos productos, reseñas y especificaciones en prod, SDK 0.52.0 y retoques de la noche"
participants: [angelo, claude]
status: live
---

# Artículo de Villoid: campaña reabierta, productos nuevos, reseñas y retoques

Escrito el 12/12 a partir de la sesión, para cubrir el hueco del journal. Horas en UTC. Sin cifras de la tienda de
Villoid, que no se publican.

## Goal

Contexto: campaña 5, artículo 200, sponsor 1323, `moteoglivsstil.no/mote/shoppingtips/villoid-vinterens-favoritter`.

- Un documento para Michael sobre el artículo del 9/12.
- Arreglar «se cayó prod / los productos desaparecieron».
- Traer al artículo productos en rebaja y los más vendidos.
- Reseñas y especificaciones de producto de punta a punta: «ve con lo bueno ahora, usa agentes… al final subimos
  todo a la vez».
- Por la noche, retoques de conversión en el artículo.

## Done

- **Documento para Michael** (00:01–00:37): análisis del artículo con hipótesis y propuestas, sin nada técnico y
  sin cifras de la tienda. Versión en noruego en el mismo enlace y una copia en Google Docs sin compartir: se la pasa
  Angelo. Las ideas de Angelo van como sugerencias; su prueba es el 40 % en el artículo junto con el enlace de
  afiliado.
- **«Se cayó prod»** (08:31): prod estaba sano.
  - La campaña 5 tenía `ends_at` = 10/12 00:30. Al vencer, la marca sale de la configuración del SDK y los
    carruseles dan error.
  - Con el OK de Angelo, `ends_at` = NULL a las 08:37. Volvieron los 5 carruseles. El texto del artículo no se tocó.
  - El contador «Kampanjen slutter om» desapareció por otra razón: contaba hasta un código que ya había terminado en
    la tienda.
- **Productos nuevos** (en vivo a las 11:10):
  - 80 productos rebajados y más vendidos, importados de Shopify con Posten a la colección «Villoid Dec26», 16 por
    carrusel, en lugar de los anteriores;
  - secciones reordenadas según cómo convirtió cada una el día anterior;
  - etiqueta «Bestselger» en 20 productos (13:22).
- **Reseñas y especificaciones de producto** (nuevas columnas `review_rating`, `review_count`, `specs`; migración
  `1794000000000-product-reviews-specs`):
  - develop: package-database#42, graphql#56, vio-products-microservice#82, vio-api-microservice#86 y
    vio-campaigns-microservice#71;
  - kernel: la 1.0.299 publicó solo 4 de los 7 paquetes porque el merge no llevaba `[skip ci]`; la 1.0.300 salió
    con los 7 y se subió a los 12 microservicios;
  - QA: migración y prueba de punta a punta con el producto 420320 (nota, número de reseñas, ajuste, material e
    indicación de talla);
  - prod: migración a las 16:03, products#83, graphql#57, api#87 y campaigns#72 (16:04–16:12);
  - los 81 productos del artículo reimportados en prod.
- **SDK 0.52.0** (#217, beta #218, release #219; npm a las 17:22). Hacia las 17:40 el sitio la servía y la ficha
  muestra estrellas, talla, «Passform» y «Materiale». Las tarjetas las pinta Replit, así que las estrellas y
  etiquetas de las tarjetas las hizo su agente.
- **Nombres con caracteres que latin1 no guarda:** ver [ese journal](2026-12-10-products-import-caracteres-latin1.md).
  Las dos zapatillas Adidas quedaron importadas (422845, 422846), sin carrusel.
- **Retoques de la noche** (bloque HTML del artículo 200 y ajustes en `/admin/vio` del sitio):
  - «Bestselger» en rojo, cinta «Salg» o «Julesalg»;
  - contadores en negro con segundos, que se quitan solos el lunes 14/12 a las 23:00;
  - carruseles más arriba, la imagen entera y botón de compra fijo;
  - «60 dagers retur · Utvidet returfrist til 31. januar» en lugar de «Gratis frakt · 14 dagers angrerett».
  Compra de prueba en prod hasta Vipps, sin pagar.
- **Llevar esos parches al dashboard de Vio:** propuesta de una sección «Presentation» por marca, junto a
  «Promotions» (fecha de fin, contadores, cinta, devoluciones, tarjetas). Aparcada por Angelo el 11/12.

## Decisions

- Campaña 5: «Reabrir sin fecha de fin»; «No no lo cambies el texto… Solo haz que aparezca».
- Productos: «Sí, los 40», «Sustituir», «16 por carrusel».
- Subida: «vamos primero con QA y replit y despues prod».
- Documento para Michael: sin cifras de la tienda («lo que no puedes decir es que sabes…»).
- Retoques: «ve con esto menos el 3»; «dejamos una hora así, vemos, medimos».

## Blockers

- Guía de tallas: falta la URL de la marca.
- Las tallas en las tarjetas de «Kjoler» dependen de que Replit trate como «solo talla» los productos con opciones
  de un solo valor. Sin respuesta.
- La api recuerda para siempre el `lowest_price`: sin arreglar.

## Next session

- Decidir «Se alle» y poner en un carrusel las dos Adidas.
- 15/12, al acabar la campaña: quitar los parches del artículo (cinta, contadores, textos de devolución).
- Kernel: migrar a utf8mb4 y rellenar `origin_data`.
- El caso 1.0.299/1.0.300 (merge sin `[skip ci]`) se añade al
  [playbook de cambios con migración](../../playbooks/vio-commerce-cambio-con-migracion.md).
