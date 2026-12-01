# Auditoría UX y rendimiento: Careless, Faves y Boots en Mote & Livsstil

**Fecha:** 1/12/2026, 11:44–12:20 CET. **Autor:** agente auditor (solo lectura). Todas las visitas con
`?vio_internal=1` y `localStorage vio.internal.v1 = 1`. No se añadió nada al carrito, no se abrió la kasse ni se
inició ningún pago. En el aviso de cookies se pulsó «Avvis alle».

Leyenda: **[C]** comprobado hoy (con el cómo al lado) · **[H]** sale del handbook (dato de otra sesión, con fecha) ·
**[S]** supuesto o inferencia sin comprobar.

Ficheros de esta auditoría (carpeta `…/scratchpad/`):
- `perf/lh-{careless,faves,boots}.json`: Lighthouse 12, móvil, `--throttling-method=devtools`.
- `perf/medir-{careless,faves,boots}.json`: `~/vio-reportes/perf/medir-articulo.mjs`, 3 pasadas, perfil `movil4g`
  (412×915, DPR 2,625, 150 ms, 1,6 Mbps, CPU 4×), Chrome nuevo en cada pasada.
- `perf/filmstrip-{careless,faves,boots}.png`: tira de fotogramas de Lighthouse.
- `captura/*-viewport.png`, `*-pagina.png` (página entera), `*-ficha-<id>.png`, `*-tarjeta-<id>.png`: iPhone
  390×844 emulado con Playwright.
- `captura/{careless,faves,boots}.json`: tallas tal como salen en cada ficha, texto de cada ficha y llamadas a Vio.
- `snap/snap-productos.json`: stock por variante de la foto del CDN que usa la página
  (`container.vio.live/…/snapshots/04481de5….web.js`, generada a las 11:04 UTC).
- `tiendas/faves-comparacion.json`, `tiendas/boots-comparacion.json`: precios frente a la tienda propia.
- `hero.log`: 180 sondeos de las tres fotos principales (cada 20 s, de 11:59 a 12:22).

## Los tres artículos

| Campaña | URL | Contenido |
|---|---|---|
| Careless (Vipps) | `https://www.moteoglivsstil.no/mote/annet/norsksuksesskvinnerfarikkenokavdisseplaggene` | 189, campaña 2 |
| Faves (Woo + Vipps) | `https://www.moteoglivsstil.no/skjonnhet/trender/16-skjonnhetsfavoritter-vi-ikke-far-nok-av` | 192, campaña 4 |
| Boots (Kustom) | `https://www.moteoglivsstil.no/skjonnhet/guider/arets-skjonnhetsgaver-pa-tilbud-no7-favorittene-du-kan-legge-under-treet` | 196, campaña 8 |

Fuente: handbook (journals 27/10, 5/11, 9/11, 25/11) y los `data-vio-slot` del HTML (`article-189/192/196-block-N`).
La web lleva la SDK **0.44.0** [C: cadena `"0.44.0"` en `/assets/chunk-IBIMJ4WV-*.js`; ficha, carrito y kasse son
los componentes de la SDK, en `/assets/heavy-elements-*.js`]. `main` de la SDK va por la 0.44.1.

---

## 1. Hallazgos ordenados por cuánto pueden explicar la baja conversión

### 1.1 La mayoría se va antes de ver un producto, y en Careless y Faves el primero está a casi dos pantallas
- **[H]** Boots, 25/11 (el único día con volumen): 2 755 abrieron el artículo, 907 vieron productos (33 %); mediana
  de permanencia 4,5 s, el 64 % se fue en menos de 10 s, el 77 % no pasó del primer cuarto de la página.
- **[C] Dónde está la primera tarjeta** (iPhone 390×844, `getBoundingClientRect` de la primera `[data-vio-product-id]`):

  | | Primera tarjeta | Altura de página | Tarjetas / productos |
  |---|---|---|---|
  | Careless | 1 426 px = **1,69 pantallas** | 15 492 px | 12 / 12 |
  | Faves | 1 642 px = **1,95 pantallas** | 20 212 px | 16 / 16 |
  | Boots | 448 px = **0,53 pantallas** (carrusel arriba) | 22 357 px | 26 / 17 |

  En Careless y Faves la primera pantalla es título, entradilla, firma, «Saken inneholder annonselenker» y la foto
  principal (capturas `captura/careless-viewport.png`, `faves-viewport.png`). Con la permanencia de Boots, la mitad
  de los lectores de esos dos artículos no llegaría a ver un producto **[S]**: Boots es el único con datos de
  permanencia y es el que tiene el producto más arriba.
- **[C] Aviso de cookies tarde:** en la tira de Lighthouse el modal de Didomi aparece a los **12,7 s** (Careless),
  **11,7 s** (Faves) y **16,1 s** (Boots) y tapa la página entera. En Boots el LCP es el texto de ese aviso (12,9 s).
  Es justo cuando el lector que se queda está bajando hacia los productos. Ver `perf/filmstrip-*.png`.

### 1.2 La oferta no es mejor que en la tienda de la marca, salvo en Faves (que es la que más vende)
- **Careless [C]**, leído en `careless.no/products.json` y `/pages/careless-club` desde el navegador del panel:
  - Mismos precios en los 11 productos que existen allí (599, 699, 1 499, 199/799). El propio artículo dice
    «Merk: Prisene her er de samme som på nettsiden».
  - En careless.no: **−15 % en la primera compra** al hacerse del Careless Club, **1 punto por corona** (2 000
    puntos = 100 kr), **envío gratis desde 1 500 kr** y, hoy, «−30 % på alle jeans» hasta el 6/12 y «3 for 2» en
    pijamas.
  - En el artículo: precio completo, sin club ni puntos, «Frakt fra 59 Kr» en la ficha (texto de las 12 fichas).
  - No hay ninguna razón de precio para comprar en el artículo, y una lectora del club tiene dos para no hacerlo.
- **Faves [C]**, Store API pública de WooCommerce (`faves.no/wp-json/wc/store/v1/products`), 16 productos:
  - Más baratos en el artículo: 8 (los «−25 %»: Zangani 524 frente a 699, Power Glow 893 frente a 1 190, HAAR
    Conditioner 299 frente a 399…).
  - Más baratos en faves.no: **3**: Chiron Self Tan **100** (artículo 149), Drama Queen Mascara **187** (249),
    Saint Germain Perfume **449** (599). faves.no tiene ahora «25 % på utvalgt makeup, duft og tilbehør» y −50 % en
    Chiron, y la SDK no lo ha recogido.
  - Iguales: 5.
  - Envío: el artículo dice «Du får fri frakt når du handler produktene direkte fra saken» y las fichas «Gratis frakt
    · Sendes innen 1-3 virkedager». En faves.no «Frakt beregnes i kassen basert på vekt og leveringsadresse»
    (`/vilkar-og-betingelser/`). Pago en faves.no: Vipps, tarjeta, Klarna, Walley; en el artículo, solo Vipps.
  - Es la única campaña con una ventaja real (precio y envío) y es la que hizo 7 pedidos el día de salida **[H]**
    (5/11).
- **Boots [C]**, JSON-LD de las 16 fichas de boots.no (`tiendas/boots/*.html`):
  - Precios idénticos en los 16.
  - El artículo dice «HOT TIPS: Handle for over 399 og få gratis frakt!». Las fichas de Vio dicen «Fri frakt over
    399,-* · *For Boots Bedre-medlemmer» y «Frakt beregnes i kassen».
  - En boots.no (`/frakt-og-levering`): buzón 19 kr, recogida 49 kr, gratis para miembros por encima de 399 kr;
    Klikk & Hent gratis.
  - **[H]** el pedido real 4146 (25/11, 599,50 kr) pagó **49 kr de envío**: la promesa del artículo no se cumple
    para quien compra en él sin ser miembro. Tampoco se ganan los puntos ni el envío de Boots Bedre.

### 1.3 Careless: las primeras tarjetas son productos casi agotados o en preventa
- **[C]** Las tallas tachadas de cada ficha (atributo `disabled` de los botones de talla, 12 fichas abiertas) cuadran
  una a una con el stock de la foto del CDN y con `available` de careless.no. **No es un fallo de sincronización:
  es stock real y es lo que ve la lectora.**

  | Bloque | Producto | Tallas disponibles (de 7) | careless.no |
  |---|---|---|---|
  | 2 (1.ª tarjeta) | Vilde genser – Brun | **S, M** (XS, L, XL, XXL, 3XL agotadas) | igual |
  | 3 | Active pile fleece half-zip – Brun | **XS, S** | igual |
  | 4 | Active flared tights uten frontsøm – Svart | las 7, pero la descripción dice «**Forventet på lager uke 49!**» y la ficha «På lager» | igual (preventa) |
  | 5 | Vilde genser – Burgunder | S, M, L | igual |
  | 6 | Sofie genser – Brun | 6 (sin XS) | igual |
  | 7, 9 | Cassia jakke Svart / Brun | 7 | igual |
  | 8 | Active flared tights m/3 lommer – Chocolate brown | 7 | igual |
  | 10 | Active flared tights m/3 lommer – **Svart** (421213) | XS, M, 3XL | **no está publicado en careless.no** (no sale en `products.json`, 663 productos) |
  | 11 | Hennie cardigan – Beige | 5 (sin XS, S) | igual |
  | 12 | Hennie cardigan – Svart | 5 (sin XS, XXL) | igual |
  | 13 | Active melert half-zip dame – Grå | 7 | igual |

- **[H]** Vilde genser Brun fue el producto más visto y más pulsado (2 121 impresiones, 187 clics, un tercio de
  todos, 27–28/10) y el que peor convertía (2,1 %). Hoy le quedan 2 tallas de 7: una lectora de L o XL abre la ficha,
  ve todo tachado y se va **[S, coherente con los datos]**.
- 7 de 12 productos tienen huecos y 4 tienen 4 o más tallas agotadas. Tres de las cuatro primeras tarjetas son de
  esos.

### 1.4 La tarjeta no vende: «SE MER», sin envío y sin el ahorro donde lo hay
- **[C]** (capturas `captura/*-tarjeta-*.png`): marca, título, 3–4 líneas de descripción, «Vis mer», precio y un
  botón negro **«SE MER»**. «Se mer» suena a «leer más», no a comprar. En la tarjeta no hay envío, plazo, tallas
  disponibles ni Vipps; la etiqueta «DIREKTE KJØP» está encima del bloque.
- **[C] Careless, la mejor oferta escondida:** «Active melert half-zip dame – Grå» enseña **«199 kr»** solo en la
  tarjeta, mientras la ficha dice **199 / 799**. La foto del CDN trae `compare_at` a `null` en el producto y 799
  solo en la variante. Es un −75 % que la lectora no ve, en la última tarjeta.
- **[C] Faves:** los títulos salen con `&amp;` literal en tarjeta y ficha («Conditioner **&amp;** Mask», «Face
  **&amp;** Body»).
- **[C] Boots:** «Boots Beauty Int Number 7 | No7 Restore and Renew Duo» en la cabecera de una ficha (dato del feed,
  ya visto el 25/11).

### 1.5 Productos que se venden como «På lager» y no lo están en la tienda
- **[C] Boots 420210** «No7 Restore and Renew Duo», 499 kr: su `origin_url` de boots.no da **404** y no aparece en la
  búsqueda de boots.no. En el artículo sale «På lager».
- **[C] Las 18 referencias de Boots** tienen `quantity: 999` en la foto del CDN: un valor fijo, no el stock de Boots.
  Vio no se entera si algo se agota allí.
- **[C] Careless 421213:** ver la tabla de 1.3; es la tights negra con costura delantera, sustituida en la tienda
  por la «uten frontsøm».
- **[S]** Riesgo de vender algo que la marca no envía. No se comprobó en la base de pedidos.

### 1.6 Confianza: el lector no sabe que puede comprar aquí ni a quién
- **Etiquetado [C]** (texto del HTML): arriba «Saken inneholder annonselenker.», abajo «Siden inneholder
  annonselenker som gir Aller Media inntekter.», y en el pie «Denne nettsiden er eid av Aller Media». No hay
  «Annonse», «Sponset» ni «i samarbeid med Careless/Faves/Boots». «Annonselenker» es lenguaje de afiliación: promete
  un enlace a otra tienda, no una compra dentro del artículo.
- **«Om oss» [C]** (`/om-oss`, leído renderizado): dice que la web es de Aller Media y explica la afiliación («når du
  klikker … og gjennomfører et kjøp, kan Aller Media motta en provisjon fra forhandleren») y que «Aller Media har
  ikke ansvar for innhold på eksterne nettsider». No dice nada de la compra directa: ni quién vende, ni a quién
  reclamar un pedido. El contacto es `moteoglivsstil@aller.com`.
- **Firma [C]:**
  - Careless: «JOURNALIST · 26. oktober 2026», sin nombre; en JSON-LD `author: Redaksjonen`.
  - Faves y Boots: «Silje Olsen · Innholdsprodusent». «Innholdsprodusent» se lee como contenido comercial, no
    periodístico.
- **El sitio [C]:**
  - `moteoglivsstil.no` se registró el **2025-09-02** (whois de Norid): tiene 15 meses.
  - No tiene perfil en Trustpilot (`trustpilot.com/review/moteoglivsstil.no` da 404).
  - Una búsqueda web (motor de EE. UU., valor limitado) no devuelve ninguna página del sitio ni lo relaciona con
    Aller.
  - El aviso de Didomi dice «Denne nettsiden er en del av Aller Media AS».
  - **[S]** No es una cabecera que el lector conozca como KK o Dagbladet: es una web nueva que llega con tráfico de
    Dagbladet.
- **Lo que sí está en la ficha [C]** (texto de las fichas, SDK 0.44.0):
  - «Du handler direkte hos Careless/Faves/Boots.» con enlaces «Kjøpsvilkår» y «Angrerett og retur».
  - «14 dagers angrerett», plazo de entrega («2-5 virkedager» Careless, «1-3 virkedager» Faves), precio del envío o
    «Frakt beregnes i kassen», y el logo de la marca en la cabecera.
  - Pero solo se ve **después** de abrir la ficha; la tarjeta no da ninguna de esas señales.

### 1.7 Carga: las tarjetas ya salen con la página; las fotos y el aviso de cookies no
**Medianas de 3 pasadas, `medir-articulo.mjs`, móvil 4G, primera visita, segundos:**

| | Careless | Faves | Boots | Boots 25/11 [H] | Boots 26/11 [H] |
|---|---|---|---|---|---|
| TTFB | 0,35 | 0,35 | 0,54 | | |
| FCP | 1,54 | 1,54 | 1,72 | 1,0 | 1,1 |
| Título | 1,39 | 1,41 | 1,58 | | |
| **Primera tarjeta en el DOM** | **1,39** | **1,41** | **1,58** | 10,2 | 6,3 |
| **Foto de la primera tarjeta** | **7,20** | 3,86 | 2,39 | 11,6 | 6,3 |
| Todas las tarjetas | 7,65 | 7,62 | 8,68 | 15,3 | |
| LCP | 8,38 (foto principal) | 6,96 (foto principal) | 10,09 (aviso de cookies) | 3,7 | 5,0 |
| CLS | 0,025 | 0,072 | 0,013 | 0 | 0,011 |
| TBT | 0,46 | 0,50 | 0,58 | 0,48 | 0,41 |
| Peticiones | 48 | 50 | 60 | 106 | 57 |
| Peso | 1,73 MB | 1,64 MB | 1,85 MB | 1,7–3,1 MB | 2,9 MB |
| JavaScript | 949 kB | 949 kB | 949 kB | 952 kB | 939 kB |
| `/api/auth/me` (401) | 3 | 3 | 3 | 22 | 3 |

**Lighthouse (móvil, devtools):**

| | Careless | Faves | Boots |
|---|---|---|---|
| Nota | 48 | 49 | 49 |
| FCP | 2,2 | 2,3 | 2,3 |
| LCP | 10,0 | 8,2 | 12,9 |
| Speed Index | 9,9 | 9,4 | 11,2 |
| TBT | 0,62 | 0,61 | 0,55 |
| CLS | 0,014 | 0,047 | 0,014 |

- **[C] Gran mejora desde el 25/11:** las tarjetas llegan en el HTML del servidor (24 `data-vio-product-id` en el
  HTML, también con `&fbclid=` o `&utm_source=` en la URL, comprobado con curl) y en Boots se pintan a los 3,2 s en
  la tira de Lighthouse, antes 10,2 s.
- **[C] «En el DOM» no es «pintado»:** en Careless la tarjeta está a 1,4 s pero su foto llega a 7,2 s. Las fotos de
  Careless salen de `cdn.shopify.com` a tamaño original (188 kB la Vilde genser), con una URL rota
  (`…jpg?v=1790024231?size=large`: el `?size=large` va dentro del valor de `v`, así que Shopify no redimensiona).
  Las de Faves salen de `faves.no/wp-content/…webp?size=large`, que tampoco redimensiona. Solo Boots usa el CDN de
  Vio.
- **[C] La descarga doble del `srcset` sigue en la web real:** en Boots, 9 imágenes de producto se descargan dos
  veces, `…medium.webp` y `…large.webp` (`perf/lh-boots.json`). La lección
  `lessons/srcset-descarga-doble.md` lo da por arreglado en la 0.44.1, pero la web va en la 0.44.0.
- **[C] Fotos principales sin caché en Cloudflare:**
  - `cf-cache-status: DYNAMIC` en cada petición, aunque llevan `cache-control: public, max-age=2592000, immutable`:
    cada lector pide la imagen al origen de Replit (`via: 1.1 google`).
  - Pesos: 419 kB (Careless), 286 kB (Faves), 201 kB (Boots); 307/157/131 kB servidas a Lighthouse.
  - La foto de la autora (`author-silje.png`) pesa 199 kB y se pinta a 24 px.
  - **El 522 que reportó el coordinador no se reprodujo:** 180 sondeos (11:59–12:22), todos 200, tiempos de 0,1 a
    2,2 s.
  - **[S]** Encaja con un origen que se satura con un pico de tráfico (empujón de Dagbladet), porque nada lo
    absorbe Cloudflare. Es intermitente o dependía de la carga de ese momento.
- **[C] CLS de Faves (0,047–0,072):** a 2,9 s el texto de debajo de la firma se pinta y a 4,4 s desaparece cuando
  entra el marco de la foto principal (tira de Lighthouse).

### 1.8 El camino de compra (SDK 0.44.0, leído en código y en las fichas reales)
- **Vipps (Careless y Faves) [C]**, `vio-product-detail.ts` (`buyWithVipps`, `startVippsExpressOrCheckout`) y texto
  de las fichas:
  1. toque en la tarjeta o en «SE MER» → la ficha se abre como hoja sobre el artículo;
  2. talla (Careless; `requireSelection()` obliga a elegir, ya no viene XS preseleccionada: los botones salen sin
     selección en la captura);
  3. «Kjøp nå med Vipps» → Vipps Express: la página **sale** del artículo hacia Vipps;
  4. en la app, dirección y envío ya rellenos, aprobar (Face ID);
  5. vuelta al artículo.
  - Son 3–4 toques en la web y 1–2 en Vipps, sin formularios.
  - Bajo el botón: «Vipps fyller inn navn og adresse – du godkjenner og betaler i appen».
  - El total con envío no se ve antes de Vipps; la ficha dice «Frakt fra 59 Kr» (Careless) o «Gratis frakt» (Faves).
  - Si ya había algo en el carrito, el botón paga **todo el carrito** y lo avisa («Betaler hele handlekurven ·
    n varer · total»).
  - **[H]** Riesgos conocidos: el salto en navegadores in-app (Facebook, apps de noticias) puede no abrir Vipps
    (27/10); una vuelta de Vipps cancelada dejaba la kasse en «Henter betalingsmåter…» (arreglado en 0.37.1, 30/10).
    **[S]** No probado hoy: probarlo exige iniciar un pago.
  - Es un flujo corto. Que Careless no venda **no** se explica por el número de pasos.
- **Kustom (Boots) [C]**, ficha real: no hay botón de Vipps en la ficha, solo «Legg i handlekurv» y «Kjøp nå».
  «Kjøp nå» añade al carrito y abre la kasse con el iframe de Kustom (`buyNow`). **[H, 25/11]** Dentro de Kustom:
  - correo, código postal, nombre, dirección y teléfono;
  - el Shipping Assistant pide la dirección **antes** de enseñar el envío;
  - método de pago (Klarna, Vipps, tarjeta, Apple Pay o Google Pay) y «godtar Boots Apoteks vilkår».
  - Son unas 10–15 interacciones. **[H, 27/11]** 11 abrieron la kasse y 2 pagaron; 3 de los 9 que no pagaron iban
    por debajo de 399 kr y se toparon con el envío.
- **Señales de un checkout típico (Baymard) frente a lo que hay:**
  - Presentes: vendedor nombrado («Du handler direkte hos …»), angrerett de 14 días, enlace a condiciones y
    devoluciones, plazo de entrega, precio del envío (salvo Boots), marca de pago conocida (Vipps), logo de la marca.
  - Ausentes:
    - nada de eso está en la tarjeta;
    - ningún contacto de atención al cliente para el pedido (ni de la marca ni de Aller);
    - ninguna explicación de por qué comprar aquí («samme pris og frakt som hos Careless», ventaja propia);
    - sin reseñas ni valoraciones de producto;
    - sin guía de tallas en la ficha (careless.no tiene «Størrelsesguide»), solo medidas en la descripción;
    - el total con envío no se ve antes del salto a Vipps;
    - en Boots, la contradicción del envío gratis.

---

## 2. Comprobaciones y método, por punto del encargo

1. **URLs:** grep de `moteoglivsstil` en `vio-handbook/docs` y en la memoria del proyecto. Faves =
   `16-skjonnhetsfavoritter-vi-ikke-far-nok-av` (journal 2026-11-09, `content_id` del pedido 4142).
2. **Carga:** comandos en la lista de ficheros de arriba. Un sondeo de las fotos principales corría a la vez que las
   medidas y añade poca carga.
3. **Anatomía:** `curl` del HTML con UA de iPhone; extracción del `<main>` (`extract.py`); grep de marcas de
   publicidad; JSON-LD; Playwright para el DOM renderizado y las posiciones.
4. **Flujo:** código de la SDK de `origin/main` exportado con `git archive` (sin tocar el repo) y cotejado con la
   versión en la web (0.44.0; los textos de la ficha cuadran); 12 + 16 + 17 fichas abiertas en la web real.
5. **Oferta:**
   - careless.no da 403/429 a curl y WebFetch (control de bots); se leyó `products.json` y la página del club desde
     el navegador del panel de Claude, como un visitante normal.
   - faves.no con su Store API pública.
   - boots.no con el JSON-LD de cada ficha (`origin_url` de la foto del CDN).
6. **Confianza:** whois de Norid, `/om-oss` renderizado, Trustpilot, búsqueda web.

## 3. Lo que no se pudo comprobar
- Qué ve el comprador dentro de Vipps (envío elegido y total) y dentro de Kustom: exigiría añadir al carrito e
  iniciar un pago.
- El comportamiento en navegadores in-app reales (Facebook, Dagbladet) y en un iPhone físico.
- Medios de pago de careless.no (no se leyó su kasse).
- La permanencia y el scroll de los lectores de Careless y Faves (solo existe el cruce de Boots del 25/11).
- Si Aller enlaza el artículo como «annonse» en Dagbladet (lo que ve el lector antes de entrar).

## 4. Qué haría primero (para que Angelo decida; nada ejecutado)
1. Careless: sacar de las primeras posiciones los productos con 2–3 tallas o en preventa (Vilde Brun, Pile fleece
   Brun, tights «uke 49») y quitar la 421213. Es configuración de campaña o de slots.
2. Una razón para comprar en el artículo: el −15 % del club de Careless para lectores (o envío gratis); para Boots,
   envío gratis real desde 399 o corregir el texto del artículo; para Faves, que la SDK recoja los precios rebajados
   de la tienda.
3. La tarjeta: CTA de compra («Kjøp med Vipps» o «Velg størrelse») en lugar de «SE MER», envío y devolución en la
   tarjeta, y el precio de antes cuando solo viene en la variante (half-zip 199/799).
4. El primer producto en la primera pantalla en Careless y Faves (como el carrusel de Boots).
5. Técnico:
   - Replit a la 0.44.1 (descarga doble);
   - caché de Cloudflare para `/api/storage/objects/uploads/*` y fotos principales redimensionadas;
   - fotos de producto de Careless y Faves por el CDN de Vio (o arreglar el `?v=…?size=large`);
   - `&amp;` de los títulos;
   - stock real de Boots en vez de 999 y retirar la 420210.
6. Confianza: etiqueta clara de compra directa («Kjøp direkte fra Careless – betal med Vipps, 14 dagers angrerett»)
   junto al primer bloque, y una línea en «Om oss» sobre las compras directas y a quién reclamar.
