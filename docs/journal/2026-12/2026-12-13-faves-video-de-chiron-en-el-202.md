---
date: 2026-12-13
session: "Faves: el vídeo de Chiron entra en el artículo 202 como reel 11, en segunda posición"
participants: [angelo, claude]
status: live
---

# Faves: el vídeo de Chiron en el artículo 202

## Goal

Angelo (13/12), con el archivo que faltaba (`POSTET IG copy_C99E0A87….mov`): «puedes poner el video en el articulo en
segunda posicion, con sus productos?». Es el vídeo de Chiron de la hoja de Michael, el que no llegó el 9/12
([journal del 9/12](2026-12-09-faves-reels-de-diciembre-qa-y-prod.md)).

## Done

- **Vídeo:** el original (4K HEVC, 60 fps, 19,4 s, 92 MB) pasado a 1080×1920 H.264 a 30 fps y unos 4,7 Mbit/s,
  como los otros diez. El original no se toca.
- **Reel 11 «Chiron Self Tan» en la campaña 10 de prod** (surface 1, marca 1301), creado desde el dashboard de prod
  con la sesión de Aller por las rutas del editor (`/api/experiences`), igual que los otros diez el 11/12:
  - vídeo en Cloudflare Stream, media 11, listo, 19,43 s;
  - productos en el orden de la hoja: 421305 (Mousse Medium), 421316 (Gradual Lotion), 422769 (Mousse Dark) y
    422774 (Mitt);
  - marcas de tiempo vistas en el vídeo: Mitt a los 0 s (el kit completo), Lotion a los 2 s y Mousse Medium a los
    3 s (se aplica con brocha hasta el final). La Mousse Dark no sale en el vídeo: va solo en la fila de productos;
  - mismos ajustes que el reel 10: pantalla completa al cargar, marca Faves y etiqueta «Gratis frakt»;
  - publicado (revisión 1). La lectura pública con la clave del artículo devuelve el reel con el vídeo.
- **Artículo 202:** el agente de Replit de prod añadió una sección después de «Shaping Brow Gel» y antes de «Kiss Lip
  Oil»:
  - título «Chiron Self Tan»;
  - una frase;
  - el bloque del reel 11;
  - un carrusel con los cuatro productos.

  Como desde el workspace la base de prod es de solo lectura, lo hizo con un parche idempotente que se aplica al
  arrancar (`artifacts/api-server/src/lib/favesChironPatch.ts`, con pruebas), igual que los parches anteriores del
  artículo. Republicado por mí hacia las 12:08 UTC.
- **Comprobado en vivo** (12:12 UTC):
  - La API del artículo trae la sección con `experienceId` 11.
  - En la página el orden es reel 4, reel 11, reel 5 y el resto como antes.
  - El carrusel muestra los cuatro con foto y precio de diciembre (125/249, 100/199, 125/249 y 30/59 kr) y sus
    etiquetas (−50 % o −49 %, «Gratis frakt», «Kjøp nå og få gave»).
  - En pantalla completa el reproductor cuenta 11 vídeos y el 2/11 es Chiron, con la Mousse Medium «I videoen nå»
    a los 3 s.

- **Tráfico (tarde):** Aller empezó a mandar lectores. A las 18:05 UTC el colector daba para la campaña 10, hoy:
  915 páginas vistas del artículo (545 sesiones desde dagbladet.no, 370 directas), 83 clics en productos, 37 fichas
  vistas, 1 añadido al carrito y ninguna compra todavía.
- **Prueba A/B y tutorial en prod** (Angelo: «activa el AB test, y el tutorial»):
  - prueba `ab-20261213-hgifbc` en el reel 4, que es el primero de la página y por eso decide el reproductor
    (ADR-0057): mitad A a pantalla completa al cargar, mitad B en el artículo («Standard»), 50/50. Puesta por la
    puerta de operaciones y publicada como revisión 3 a las 18:07 UTC. Vuelta atrás: `reel-ops rollback 4 2 --yes`;
  - el tutorial son los avisos de primera vez (`player.hints`). Ya estaban encendidos en el reel 4 y siguen
    encendidos en las dos mitades. Solo salen a pantalla completa y en pantallas táctiles, así que la mitad B no
    los ve;
  - comprobado en vivo con las dos mitades forzadas: la B deja el reel en el artículo y lo reproduce ahí; la A
    abre a pantalla completa (1/11) y, en móvil emulado, salen el aviso de deslizar y el de «Trykk for å se
    produktet»;
  - a las 18:09 UTC la lectura de la prueba ya repartía lectores reales: 3 en la A y 5 en la B, sobre los reels
    4, 5 y 11.
- **Fallo del carrusel encontrado y arreglado** (Angelo: «si investiga»; «Sí, arréglalo ya»):
  - el desfase entre clics y fichas del carrusel (content `202`: 50 clics, 4 fichas) era una sola sesión: un
    iPhone con Safari que tocó «Se mer» 46 veces en un minuto (16:55 UTC) sin que se abriera ninguna ficha. Los
    otros cuatro lectores reales que usaron el carrusel o una tarjeta abrieron su ficha;
  - causa, en el código del sitio en Replit: `VioCommerceHost` monta `<vio-cart>`, `<vio-checkout>` y
    `<vio-product-detail>` solo al recibir `ml:vio-ready`, que la inicialización de Vio lanza una sola vez. Si
    llega antes de que el componente escuche, la visita se queda sin ficha y «Se mer» manda el clic pero no abre
    nada (solo la crea el reel del SDK si el lector toca antes un producto del vídeo). Afecta a las dos mitades
    de la prueba y aceptes o no las cookies;
  - reproducido en WebKit con perfil de iPhone y visitas nuevas marcadas como internas: la ficha faltaba en 3 de
    8 cargas;
  - arreglo del agente de Replit de prod, con pruebas, typecheck y build: `src/lib/vio.ts` recuerda que está
    listo (`isVioReady()`) y `VioCommerceHost.tsx` lo mira al montar, y el `false` inicial ya no puede pisar un
    `true` (más un test del aviso perdido). Republicado por mí; en vivo desde las 18:49 UTC;
  - comprobado después: la ficha existe en 15 de 15 visitas nuevas y «Se mer» abre el producto correcto en todas
    las probadas, en las dos mitades;
  - de paso: en la analítica, «clic» es `select_item` y «ficha vista» es `view_item`. Abrir una ficha manda
    además `cta_click`, que no cuenta como clic.
- **Prueba A/B del reel 4 decidida a las 20:15 de Oslo** (Angelo: «dejes el que mejor funciona»):
  - por mitades, 0 compras y 0 carritos en las dos. Por el criterio fijado antes de mirar, gana la pantalla completa;
  - A, pantalla completa: 64 lectores, 86 % ven un vídeo, 22 s de vídeo por lector, 3,2 vídeos por espectador;
  - B, vídeo en el artículo: 91 lectores, 48 % ven un vídeo, 11 s, 5,3 vídeos por espectador. En el artículo los
    vídeos arrancan solos al pasar;
  - aplicado con `reel-ops set 4 fullscreen-load` y `publish 4`: revisión 4 a las 19:15 UTC, sin prueba y con el tutorial
    encendido. Para volver atrás: `reel-ops rollback 4 3 --yes`;
  - comprobado en vivo: abre a pantalla completa aunque se fuerce cualquier mitad, y no sale ningún `experiment_exposure`;
  - el reparto 64/91 quedó sin investigar; no cambia nada con los resultados empatados a cero.
- **Los toques del reel no llegan al colector (ningún día):**
  - el colector no tiene ni un `cta_click` con `cta_location=reel` en la superficie desde el 1/12: ni deslizar, ni
    play, ni sonido, ni cerrar. Por eso «cambió de vídeo» y «deslizó los productos» salen siempre a 0;
  - causa: el SDK lanza el toque y lo construye, pero sin el artículo de origen. `tapContext` de `vio-reel.ts` toma
    `contentId`/`contentTitle` solo de los atributos `vio-content-id`/`vio-content-title`, que el sitio no pone. Los
    eventos de vídeo usan `attribution()`, que sí los trae de `Vio.attribution(slot)`. El filtro del sitio (la envoltura
    `hostWrapped` de `analytics.track`) tira todo evento sin artículo ni ranura conocida;
  - reproducido en WebKit con perfil de iPhone: `reel_close` y `reel_next` llegan a `window` y no sale nada;
  - arreglo en el SDK (Angelo: «Dale»): [vio-web-sdk#238](https://github.com/vio-live/vio-web-sdk/pull/238). El toque toma
    ranura y artículo de `attribution()` como los vídeos, y los atributos del tag siguen mandando. Dos tests; el
    primero falla sin el arreglo. Typecheck y build limpios. La suite completa tiene 16 fallos que salen igual en `main`
    en esta máquina con Node 26 (mock de `fetch` en carrito y Klarna); no hay CI en el repo. Comprobado en vivo antes de
    escribirlo: el mismo toque con el artículo pasa el filtro del sitio y sin él no;
  - mergeada por mí con el OK de Angelo («Mergea»), y la versión 0.58.1 en
    [vio-web-sdk#239](https://github.com/vio-live/vio-web-sdk/pull/239) (`main` en `700b944`). Falta: `npm publish` de Angelo
    desde el worktree limpio `~/Documents/GitHub/vio-web-sdk-wt-reel-tap-content`, subir Replit a 0.58.1, republicar y
    comprobar en `…/reel` que salen `taps[]`.
- **Sin pedidos al cierre de la tarde:** 1.038 visitas, 1.017 ven Vio, 46 abren un producto, 1 llega a Vipps y deja caducar
  el pago, 0 pedidos. El tráfico cae de unas 4 visitas por minuto (18:30–19:00 de Oslo) a 4 lectores entre las 20:00 y las
  20:30: el empuje de dagbladet.no parece terminado. Propuesto a Angelo preguntar a Aller por el enlace y otro empuje.
- **Lectura indirecta de si se pasa de vídeo** (todo el día; casi todo con pantalla completa al cargar):
  - el primer vídeo lo ven 804 lectores y solo 138 hasta el final; el segundo lo ven 460 (57 %);
  - la cadena sigue 460, 328, 246, 188, 152, 125, 103, con menos del 15 % de finales en cada vídeo. La mayoría pasa
    de vídeo por su cuenta, no porque se acabe el anterior;
  - no se puede separar deslizar de cerrar y bajar por el artículo: eso es lo que dirían los toques perdidos.

- **SDK 0.58.1 en prod (20:13 UTC):** Angelo la publicó en npm a las 20:00. El agente de Replit subió `@vio-live/web-sdk`
  a 0.58.1 en los dos `package.json`, el lockfile, la exclusión de `minimumReleaseAgeExclude` y la aserción de versión, sin
  parche ni otros cambios (el primer `pnpm install` dio 404 mientras npm propagaba el paquete). Typecheck, tests y builds
  pasan; republicado. Comprobado en vivo con WebKit (iPhone): el toque `reel_close` sale con `content_id`/`content_title`
  y se envía al colector. Antes del arreglo se descartaba en el navegador.
- **Por qué no convierte (análisis pedido por Angelo, ~21:30 Oslo):**
  - El flujo funciona: recorrido en vivo reel → ficha → carrito (regalo y envío gratis) → Vipps, que muestra
    «Faves.no, 134 kr». Sin `sdk_error` ni `checkout_error` en todo el día.
  - Quien abre un producto se comporta como en los artículos anteriores: 1 de 46 añade al carrito.
  - Lo anómalo es que casi nadie abre productos: el 4,4 % de las visitas, frente al 14–21 % de los cuatro artículos
    anteriores (Careless 2, Faves 4, Boots 8, campaña 5), con la misma mezcla de tráfico (unos 60 % dagbladet.no, 40 % directo).
  - El reel a pantalla completa al cargar lo ven 804 lectores, unos 7 s de media, en silencio (17 activan el sonido), y
    23 abren el producto (2,7 %).
  - Al cerrarlo, arriba quedan el titular y una foto que no se compra. El primer producto queda a unas dos pantallas, en
    una página de unas 34 pantallas con 11 vídeos.
  - Los bloques de producto bajo los vídeos: 28 sesiones deslizan y 11 abren.
  - Con 46 aperturas, lo esperable eran 0–1 pedidos. El cero viene de las pocas aperturas, no de un fallo de compra.

- **Cambios para que se abran más productos (Angelo: «ve con ambas»):**
  - **Reel 4 en Standard (20:22 UTC):** con `reel-ops set 4 standard` y `publish 4`, que deja la revisión 5. Comprobado en
    3 de 3 visitas nuevas que ya no se abre a pantalla completa al entrar. Para volver: `reel-ops rollback 4 4 --yes`.
  - **Carrusel de productos arriba (en vivo 20:34 UTC):** el mismo mecanismo de bloque principal que el artículo 200.
    - Es un bloque `vioProducts` en carrusel con slot propio `article-202-vio-top` y 10 productos: 422766, 422761,
      422764, 421305, 422768, 422760, 422773, 422769, 422762, 421266.
    - Lo mete un parche de arranque de un solo uso, `favesTopCarouselPatch.ts`, en el api-server. Solo toca el 202 y no
      hace nada si ya se aplicó.
    - Con él va el slot explícito en `ArticleRenderer` (`vioBlockSlot`). Los slots `-vio-1…11` no cambian.
    - Orden en móvil: titular, autor, contador, carrusel, entradilla, foto de cabecera, cuerpo.
    - Comprobado en vivo con WebKit (iPhone): los 10 ids en orden, la ficha se abre, y `select_item`, `view_item` y
      `cta_click` llegan al colector con el artículo.

- **Foto de cabecera al final y textos recortados (en vivo 20:48 UTC; Angelo eligió «al final del artículo» y los dos
  textos cortos):**
  - Hecho con el ajuste por artículo `heroCollage.placement = "end"`. Se conserva en el editor y en el CMS.
  - Los textos van con un parche de arranque de un solo uso (`favesHeroEndTextsPatch.ts`). Solo cambia si todavía está
    el texto viejo.
  - Entradilla nueva: «Se månedens Faves-favoritter i bruk – kun her får du 25 % på Nude Beauty og Vendela Kirsebom,
    gratis frakt og gave på kjøpet.»
  - Primer párrafo nuevo: «Noen produkter må rett og slett ses i bruk. I de korte videoene under viser vi månedens
    favoritter fra NUDE Beauty, Vendela Kirsebom og andre bestselgere hos Faves – og du kan handle dem rett under hver
    video.»
  - Comprobado en vivo en iPhone: arriba quedan contador, carrusel, entradilla, párrafo y Shaping Brow Gel. El primer
    vídeo sube de 1.816 a 1.385 px.
  - La foto y su pie quedan tras la última sección, antes de «Skrevet av». `og:image` no cambia.

- **Informe diario de la plataforma encendido para la campaña 10 (22:20 UTC, decisión de Angelo):**
  - Lo encendí desde el dashboard, en la tarjeta «Daily report» del detalle de la campaña. Mismos destinatarios que
    Villoid (Angelo y Michael), sin Cc, y Day 1 = 13/12.
  - Comprobado: sigue encendido al recargar y «Preview PDF» del 13/12 sale bien («Dag 1», 3 páginas).
  - El primero, el del 13/12, lo manda el CronJob `campaigns-report-daily` el 14/12 a las 06:00 UTC.
  - Hasta ahora ningún informe cubría el 202. El PDF local de Faves de las 00:01 es de la campaña 4, el artículo de
    noviembre, y el de la plataforma solo estaba encendido para la 5 y la 8.

## Decisions

- Prueba A/B (pantalla completa al cargar frente a Standard) y tutorial encendidos en el reel 4 (Angelo, ~18:05 UTC).
- Decidir la prueba a las 20:15 de Oslo aunque el fallo del carrusel perjudicara antes a la mitad B (Angelo). Criterio
  fijado antes de mirar: compras por lector asignado; si empatan, carrito por lector asignado; si siguen empatadas,
  pantalla completa, que era lo que había.
- Segunda posición y con sus productos (Angelo). Las marcas de tiempo y el texto de la sección (noruego) los puse
  yo; Angelo puede cambiarlos.
- Reel 4 en Standard y carrusel arriba en el 202 (Angelo, 13/12 ~20:20 UTC). Los 10 productos y su orden los elegí yo:
  los más abiertos del día, alternando marcas.

## Next session

- Si Michael quiere otro texto para la sección de Chiron, se cambia con el mismo tipo de parche en Replit.
- Leer la prueba `ab-20261213-hgifbc` cuando cada mitad pase de 100 lectores.
- Mañana (14/12), comparar el porcentaje de visitas que abre un producto antes y después de las 20:34 UTC del 13/12.
  Antes estaba en el 4,4 %; los artículos anteriores, en el 14–21 %. Mirar también los toques del reel, que ya llegan.
