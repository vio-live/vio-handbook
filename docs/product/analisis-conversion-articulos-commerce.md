---
title: Por qué no convierten los artículos con commerce (Careless, Faves, Boots)
last-updated: 2026-12-01
owner: angelo
status: live
---

# Por qué no convierten los artículos con commerce

Análisis del 1/12/2026 sobre las tres campañas de Mote & Livsstil: Careless (campaña 2, desde 26/10, Vipps),
Faves (4, desde 4/11, Woo + Vipps) y Boots (8, desde 25/11, Kustom). Junta los datos internos, una auditoría de los
artículos y del flujo de compra y la evidencia externa sobre cada hipótesis. Los informes completos, con cada cifra y
su fuente, están en [`assets/2026-12-01-conversion/`](assets/2026-12-01-conversion/):
[datos internos](assets/2026-12-01-conversion/datos-internos.md),
[auditoría UX y carga](assets/2026-12-01-conversion/auditoria-ux.md),
[evidencia externa](assets/2026-12-01-conversion/evidencia-externa.md).

Marcas: **[M]** medido en nuestros datos · **[C]** comprobado a mano el 1/12 · **[E]** evidencia externa ·
**[S]** supuesto sin comprobar.

## En corto

1. **La premisa se queda corta.** No salir de la página no basta para convertir más. Faves demuestra que el canal
   puede convertir bien (5,9 % de quien abre un producto compra); Careless (0,15 %) y Boots (1 %) no, en la misma web,
   con el mismo SDK y el mismo tráfico de Dagbladet. Lo que cambia entre ellas no es la tecnología: es **la oferta**,
   **la tarjeta** y **el surtido**.
2. **Causa principal: no hay razón para comprar aquí.** Faves es la única con ventaja frente a la tienda de la marca
   (envío gratis siempre, −25 %). Careless llega a escribir en el artículo que los precios son los mismos que en su
   web, donde además el club da −15 %. Boots promete envío gratis que solo es para sus socios.
3. **Después, fricciones concretas y arreglables:** primera tarjeta por debajo del pliegue (Careless, Faves), botón
   «Se mer» en vez de comprar, carrusel que se mueve solo (Boots), tallas agotadas en los productos de arriba
   (Careless), envío desconocido hasta la kasse y una kasse de Kustom que cierra 3 de 16.
4. **Lo que no es la causa principal:** la carga (ya bajó de 10 s a ~1,5 s para las tarjetas; quedan las fotos) y
   el número de pasos de Vipps (3–4 toques).
5. **Poco volumen:** 2–3 noches de tráfico real por campaña. Se puede afirmar que Careless está por debajo de lo
   normal y Faves por encima; Boots no se distingue de un 1 %.

## Los números

Acumulado hasta el 30/11, sin tráfico interno [M] (colector, `/stats/campaigns/:id/session-funnel`, `/funnel`,
`/orders`).

| | Careless | Faves | Boots | Total |
|---|---|---|---|---|
| Visitas que vieron productos | 3 051 | 736 | 2 499 | 6 286 |
| Abrieron un producto | 649 (21 %) | 102 (14 %) | 287 (11,5 %) | 1 038 |
| Al carrito / abrieron | 2,8 % | 13,7 % | 7,0 % | 5,0 % |
| Pago iniciado → pedido | 1 / 11 | 6 / 9 | 3 / 16 | 10 / 36 |
| Pedidos e importe | 1 · 699 kr | 10 · 3 553 kr | 3 · 3 248 kr | 14 · 7 500 kr |
| Abrieron → compraron (IC 95 %) | 0,15 % (0,03–0,87) | 5,9 % (2,7–12,2) | 1,05 % (0,36–3,0) | 0,96 % (0,52–1,76) |

Lo que tienen en común los 14 pedidos [M]: **todos desde móvil** (1 395 visitas de escritorio y tableta, 0 pedidos),
**todos entre las 19:49 y las 23:28** de Oslo y 13 de 14 de un solo producto. Las compras de Boots del 25/11 llegaron a
los 6 y 22 minutos, de lectores que se quedaron más de 3.

Referencia externa [E]: en afiliación, de clic a compra se mueve en torno al 2,3 % (Geniuslink 2022, dato de
proveedor). En total estamos en ~1 %: ni mejor ni peor que mandar a la tienda, en la banda de un enlace de afiliado.

## El experimento natural: las tres campañas lado a lado

| | Faves (convierte) | Boots (a medias) | Careless (no convierte) |
|---|---|---|---|
| Ventaja frente a la tienda de la marca | Envío gratis siempre (en faves.no desde 800 kr), −25 % en 9 de 16; 8 productos más baratos aquí, 3 más baratos en faves.no [C] | Ninguna: precio idéntico a boots.no [C] | Ninguna, y peor: el artículo dice «Prisene her er de samme som på nettsiden»; careless.no da −15 % de club en la primera compra, puntos y −30 % en vaqueros [C] |
| Envío que ve el lector | «GRATIS FRAKT» en cada tarjeta y en el texto del artículo [C] | «Frakt beregnes i kassen»; la ficha promete «Fri frakt over 399» con letra pequeña «for Boots Bedre-medlemmer»; el pedido 4146 pagó 49 kr [C][M] | «Frakt fra 59 Kr» en la ficha [C] |
| Botón de la tarjeta | «Legg i handlekurv» (las 6 sesiones compradoras lo usaron) [C][M] | «Se mer»; las 3 compradoras usaron «Kjøp her» [C][M] | «Se mer» [C] |
| Surtido | Sin tallas, 104–599 kr, ticket medio 355 kr [M] | Stock fijo 999 (no vemos el real); 1 producto da 404 en boots.no [C] | 7 de 12 con tallas agotadas; las dos primeras tarjetas casi agotadas (S–M; XS–S) [C] |
| Primera tarjeta en iPhone | a 1,95 pantallas [C] | a 0,53 (carrusel arriba) [C] | a 1,69 [C] |
| Pago | Vipps Express | Kustom, sin botón de Vipps en la ficha | Vipps Express |

Careless y Faves usan los dos Vipps y convierten el 9 % y el 67 % de los pagos iniciados [M]: el medio de pago no
explica la diferencia. Faves es además una tienda nueva y desconocida («Ny nettbutikk», dice el artículo): la marca
conocida no es lo que decide.

## Hipótesis, una por una

### 1. «No salir de la página convierte más» — insuficiente por sí sola

- [E] Meta retiró el checkout nativo de Instagram/Facebook en 2025 diciendo que las compras subirían al pagar en la web
  de la marca; Pinterest cerró los Buyable Pins en 2018. Las tiendas propias de BuzzFeed y Group Nine rindieron por
  debajo de la afiliación; según Narrativ, la mitad de las compras que inicia un publisher acaba en Amazon, donde el
  comprador ya tiene cuenta y confianza.
- [E] Lo que sí convierte mejor es un checkout donde el comprador ya está identificado y paga con algo en lo que confía.
  Vipps cubre el pago, pero no la confianza en el vendedor ni el motivo para comprar.
- **Veredicto:** la rapidez y el no salir quitan fricción, pero no crean intención. Sin una razón para comprar aquí, el
  canal rinde como un enlace de afiliado.

### 2. Falta una ventaja superior al comprar desde el artículo — confirmada, la causa más fuerte

- [M][C] Ver la tabla de arriba: la única campaña con ventaja (Faves) convierte entre 6 y 40 veces más que las otras.
- [C] El propio texto de Careless le dice al lector que no gana nada comprando aquí.
- [E] El commerce editorial vive de las ofertas: los sitios de cupones se llevan el 42 % de la afiliación en EE. UU.
  frente al 16 % de los de contenido, y Black Week triplica las ventas de afiliación. Noruega es el país nórdico que más
  prioriza el precio más bajo.
- [M] El regalo de Faves no se puede evaluar: nunca coincidió con tráfico (se activó el 18/11, funciona en la web real
  desde el 25/11, caducó el 29/11; entre el 25 y el 29 hubo 2 visitas). Los 10 pedidos de Faves no lo tuvieron.

### 3. Confianza en Mote & Livsstil como lugar de compra — probable, secundaria

- [C] El dominio se registró el 2/9/2025, no tiene perfil en Trustpilot y una búsqueda web no lo encuentra. La única
  marca comercial es «Saken inneholder annonselenker» (lenguaje de afiliación): no se dice que se puede comprar aquí ni
  quién vende hasta abrir la ficha. «Om oss» explica la afiliación y no la compra directa ni a quién reclamar. Careless
  va firmado «JOURNALIST», sin nombre.
- [C] La ficha sí da buenas señales («Du handler direkte hos …», 14 dagers angrerett, condiciones, plazo), pero solo
  después de abrirla.
- [E] Medietilsynet (2024): el 58–62 % de los noruegos toma contenido editorial por comercial; el lector parte de la
  sospecha. Baymard: el 19 % abandona por no fiarse con el pago y el 13 % por la política de devoluciones.
- **Veredicto:** frena, pero no bloquea: Faves vendió en la misma web. Es barato de mejorar.

### 4. Tiempo de carga — ya no es el cuello principal, pero quedan cosas

- [C] Las tarjetas vienen en el HTML del servidor desde el 27/11: aparecen a 1,4–1,6 s en móvil 4G (en Boots eran
  10,2 s el 25/11).
- [C] Pendiente:
  - la foto de la primera tarjeta llega a 7,2 s en Careless (las fotos de Shopify van a tamaño original por una URL
    rota, `?v=…?size=large`), 3,9 s en Faves y 2,4 s en Boots;
  - la descarga doble del `srcset` sigue en la web real (SDK 0.44.0; el arreglo está en 0.44.1, sin publicar);
  - el aviso de cookies de Didomi tapa toda la página. Cuándo aparece depende de la red (medido el 1/12, móvil,
    mediana de 3 pasadas, `didomi-tiempo.mjs`): ~0,9 s con red rápida, ~1,5 s en 4G normal (20 Mbps, 40 ms) y
    9–10 s en 4G lento (1,6 Mbps, 150 ms, CPU 4×; Lighthouse da 12–16 s con ese perfil). Para la mayoría de
    lectores no llega tarde: es lo primero que ven, antes de leer nada;
  - las fotos principales de los artículos salen del almacenamiento de Replit sin caché de Cloudflare
    (`cf-cache-status: DYNAMIC`, hasta 419 kB). El 1/12 por la mañana vimos 522 y 524 en las de Careless y Faves; luego
    180 sondeos (11:59–12:22) dieron 200. [S] Encaja con caídas en los picos de un empujón de Dagbladet.
- [M][E] Antes del cambio, el 67 % de quien abría el artículo de Boots se iba sin ver un producto (mediana de
  permanencia 4,5 s). Google/Deloitte: 0,1 s menos en móvil da +8,4 % de conversión. Efectos de un dígito: no explican
  diferencias de 10 a 40 veces entre campañas.

### 5. Diseño del artículo — confirmado, varios fallos concretos

- [C] Primera tarjeta por debajo del pliegue en Careless (1,69 pantallas) y Faves (1,95). [E] NN/g: el 57 % de la
  atención va a la primera pantalla.
- [C] En Careless cada producto es un bloque de ~1 130 px (más de una pantalla y media por producto en móvil).
- [C] **El carrusel de Boots avanza solo** cada pocos segundos. Al probarlo, se tocó el calendario de 599,50 kr y se
  abrió el de 1 749,50 kr. [M] Aun así, el carrusel trae el 73 % de las aperturas de Boots: arriba y quieto rendiría
  más.
- [C] La tarjeta no empuja a comprar: «Se mer» suena a «leer más»; no enseña envío ni tallas. El half-zip de Careless
  muestra «199 kr» sin el «799» anterior (un −75 % escondido). En Faves salen títulos con «&amp;» literal.
- [M] Boots 25/11: las seis Good Intent sueltas en mitad del artículo, una apertura; los mismos productos en el
  carrusel, 24. La posición pesa más que el producto.

### 6. Diseño del checkout — Vipps bien; Kustom y el envío, mal

- [C] Vipps Express son 3–4 toques sin formularios; la talla ya es obligatoria (el fallo de XS preseleccionada del 27/10
  está corregido). En Careless el número de pasos no explica nada.
- [M] Kustom cierra 3 de 16 pagos iniciados en Boots (con un 45 % típico, verlo pasa un 2,8 % de las veces). La kasse son
  10–15 interacciones y no vemos lo que pasa dentro.
- [C][M] El envío de Boots no se conoce hasta la kasse; la tarjeta decía «Gratis frakt» hasta el 25/11 por la tarde y
  luego se cobró. [E] Los costes extra son el 40 % de los motivos de abandono (Baymard); PostNord 2026: 6 de cada 10
  noruegos cancelaron una compra en el checkout en tres meses, sobre todo por el envío.

### 7. Surtido y stock — confirmado en Careless y Boots

- [C] Careless: 7 de 12 productos con tallas agotadas, y son los de arriba (Vilde genser: S y M de 7; Pile fleece: XS y
  S). Coincide con careless.no: es stock real. Las tights se venden como «På lager» con entrega «uke 49». La 421213 ya
  no está publicada en careless.no y se sigue vendiendo aquí. [M] Vilde fue el producto más abierto y el que peor
  convirtió.
- [C] Boots: los 18 productos con stock fijo 999 (no vemos el real); el 420210 da 404 en boots.no.

### 8. Intención y tráfico — pesa, mal medido

- [M] Todo el tráfico real son 2–3 empujones de portada por campaña; el tráfico de día no dio ningún pedido y todos
  llegaron de noche.
- [E] El tráfico de portada se parece al social (~0,7–1 % de conversión), no al de búsqueda; el 42 % de los carritos
  abandonados es gente que «solo miraba» (Baymard); moda y belleza piden varias visitas antes de comprar a una marca.
- [M] No sabemos cuántos abren el artículo: no llega `session_start`, Replit descarta los eventos sin bloque y ningún
  enlace lleva UTM.

## Comparación: dagbladet.no/black-friday (1/12)

Aller dice que esa página convierte mejor que cualquier artículo. Lo que es [C]:

- **No vende en la página:** es un feed de ofertas de afiliación. Los 35 enlaces de compra van a redes de afiliados
  (Tradedoubler, Awin, Adtraction, TradeTracker…) y abren la tienda en otra pestaña («Klikk her ↗»). La compra pasa en
  Boozt, Komplett, Sephora, Kitch'n…, donde el comprador ya tiene cuenta y confianza.
- **Es una página de intención, no un artículo:** buscador «Hva ønsker du å kjøpe?», filtros por categoría, y cada
  tarjeta es una oferta con su gancho visible (−50 %, «opptil 70 %», código, «testvinner», «−2 800 kr») y el logo de una
  tienda conocida. No hay que leer nada para entender qué se gana. Está marcada «Annonsørinnhold».
- **Villoid sale ahí** con códigos «PINK25» y «OSMINE30»: las marcas dan a la página de afiliación las ventajas que no
  dan a nuestros artículos.
- **Las cifras no se comparan tal cual [S]:** la afiliación atribuye cualquier compra en la tienda dentro de la ventana de
  la cookie (a menudo 30 días, cualquier producto); nosotros contamos solo la compra del producto en la misma sesión.
  Antes de aceptar «convierte mejor», pedir a Aller su definición (¿clic → venta según la red?, ¿ventana?, ¿qué cuenta
  como venta?).

**La segunda oportunidad que no tenemos.** Cuando el lector llega a la tienda por afiliación, el píxel de la marca le
mete en sus audiencias: anuncios en Meta y Google, correos de carrito abandonado, el club. Si compra días después y la
cookie de afiliación sigue viva (y nadie la pisa con otro último clic), la venta cuenta para la página. Con Vio el
lector nunca pisa la tienda: la marca no le puede volver a impactar, nosotros no tenemos su contacto hasta que paga y
solo contamos la compra en la misma sesión. El carrito sí se guarda (`localStorage` del sitio, `cart-manager.ts`), pero
nada le trae de vuelta. Tampoco contamos lo que el artículo hace vender en la tienda de la marca. Formas de igualarlo:

- **Medir igual:** compras del mismo navegador (`anon_id`) en 7 y 30 días tras ver o abrir un producto, en cualquier
  superficie de Vio, y reportarlo junto al número de la sesión.
- **Medir el efecto en la tienda:** un código único del artículo que funcione también en la tienda de la marca (como
  hace Villoid con Dagbladet) o pedir a la marca sus ventas de los productos del artículo en los días de empujón.
- **Volver a traer al lector, desde el lado del publisher:** audiencias de Aller con quien abrió un producto o dejó el
  carrito, y anuncios que lleven de vuelta al artículo con el carrito guardado. La compra sigue siendo nuestra. Pasar
  datos del lector al píxel de la marca exige consentimiento y el acuerdo de Aller: no por defecto. Propuesta técnica: [retargeting desde el publisher](retargeting-desde-el-publisher.md).

Lectura: confirma la hipótesis 2 y la 8. Convierte por la intención (quien entra busca ofertas, en Black Week) y por la
ventaja explícita en cada tarjeta, no por el layout en sí ni por no salir. La oportunidad para Vio es juntar las dos
cosas: el formato de feed de ofertas con compra directa con Vipps y una ventaja exclusiva.

## Qué hacer, por orden

Formato: **qué** · quién · por qué.

1. **Ninguna campaña sale sin ventaja exclusiva del artículo.** Mínimo: envío gratis sin letra pequeña + algo que la
   tienda no da (−10/15 %, regalo, pack) e igualar siempre la mejor oferta de la tienda (club, primera compra). Nunca
   escribir «prisene er de samme». Al copy: «Kun her: fri frakt og …». · Vio + marca (comercial) + Aller (texto). ·
   Hipótesis 2.
2. **Tarjeta que vende:** botón de compra («Legg i handlekurv» / «Kjøp nå med Vipps»), precio anterior siempre visible,
   envío en la tarjeta, Vipps visible. Arreglar «&amp;» y el descuento oculto. · Replit (pinta la tarjeta) con
   referencia nuestra. · Hipótesis 5.
3. **Primer producto en la primera pantalla y carrusel quieto:** carrusel justo debajo del titular, sin autoplay,
   tarjetas compactas (no un producto por pantalla y media). · Replit + Aller. · Hipótesis 5.
4. **Surtido por disponibilidad:** nada con tallas agotadas en las primeras posiciones; esconder o bajar lo que tiene
   media talla; quitar lo despublicado en la tienda; stock real de Boots. · Vio (colección y sync) + marca. ·
   Hipótesis 7.
5. **Envío honesto antes de la kasse:** precio real en ficha y carrito, «X kr igjen til fri frakt» cuando hay umbral; en
   Boots, nada de prometer la condición de Bedre. · Vio (SDK + perfil de marca). · Hipótesis 6.
6. **Confianza visible en el artículo:** una línea antes del primer producto («Kjøp direkte fra [marca] her i saken –
   betal med Vipps, 14 dagers angrerett»), autor con nombre, «Om oss» que explique la compra directa y a quién
   reclamar. · Aller + Replit. · Hipótesis 3.
7. **Kasse de Boots:** instrumentar los eventos del widget de Kustom (la SDK ya los escucha en
   `src/core/checkout/payments/kustom.ts`: `load`, `shipping_option_change`, `can_not_complete_order`,
   `redirect_initiated`, pero no los manda al colector) y valorar Vipps directo en la ficha. · Vio. · Hipótesis 6.
8. **Carga pendiente:** publicar la SDK 0.44.1, corregir la URL de las fotos de Careless, caché de Cloudflare para las
   fotos de Replit y que el aviso de Didomi no tape la página. · Vio (SDK) + Replit + Aller. · Hipótesis 4.
9. **Medir lo que hoy no vemos:** UTM en los empujones, `session_start` (Replit filtra), eventos de Kustom, atribución
   de compras posteriores a 7–30 días y, cuando haya volumen, un A/B de compra en el artículo frente a enlace a la
   tienda en la misma posición. · Vio + Replit + Aller. · Todas.
10. **Tráfico:** empujones de noche (todas las compras llegaron entre las 19:49 y las 23:28) y más noches por campaña
    antes de juzgar. · Aller.

Los puntos 1, 2 y 4 son los que más mueven y cuestan poco: son decisiones comerciales y de montaje, no desarrollo.

## Lo que no se pudo comprobar

- Qué ve el comprador dentro de Vipps y de Kustom (exige iniciar un pago) y el comportamiento en navegadores in-app y en
  un móvil físico.
- La permanencia de los lectores de Careless y Faves (solo existe la de Boots del 25/11, del rastreador de Replit).
- La línea de tiempo de cada pedido de Careless y Faves y el valor de sus carritos abandonados (necesita una consulta a
  ClickHouse que no se hizo).
- Mixpanel (el conector está sin autorizar).
- Ningún A/B público de checkout embebido frente a redirección en un medio, ni datos de conversión de Vipps Checkout.
