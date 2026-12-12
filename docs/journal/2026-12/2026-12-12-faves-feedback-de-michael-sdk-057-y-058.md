---
date: 2026-12-12
session: "Artículo de Faves (202) en prod: el feedback de Michael, SDK 0.57.0 y 0.58.0, y fuera el parche de Replit sobre el SDK"
participants: [angelo, claude]
status: live
---

# Artículo de Faves: el feedback de Michael, SDK 0.57.0 y 0.58.0

## Goal

Michael (Aller) mandó su feedback sobre el artículo de Faves en moteoglivsstil.no
(`/skjonnhet/trender/desemberfavorittene-fra-faves`, artículo 202). Angelo fue decidiendo punto por punto:
«muéstrame aquí primero y si el fix va en el sdk mejor», «toca el sdk, ya te lo dije. No quiero arreglos a
medias». Todo a prod hoy, sin pagar. Dos sesiones: esta llevó el artículo, Replit y la ficha del producto; la otra
(«Vio - Commerce Backend») llevó los avisos del reel, el «Gratis frakt» del vídeo y el producto del regalo. Horas
en UTC. La mañana está abajo, en [Mañana](#mañana).

## Done

### Mañana

- Angelo republicó el 202 a las 10:52.
- **La brocha del regalo no se vende:** quitada del último bloque de producto del 202 y del 155, y del reel 10 de
  prod (publicado a las 10:59). En QA, el reel 19 aún la tiene: QA está apagado el fin de semana.
- **El artículo contra la hoja de Michael:** los 10 vídeos coinciden. El de Chiron no está porque el vídeo nunca
  llegó.
- **Bloque de perfumes:** pasa a carrusel. Solo los vídeos de un producto llevan tarjeta.
- **NUDE:** sus 7 secciones suben por encima de Vendela en el 202 y la intro se reordena. QA no se toca.
- **Pantalla completa al cargar:** primero en el reel 4 (Shaping Brow Gel) a las 11:29, con el reel 1 en Standard; a
  las 11:34 la otra sesión puso los 10 reels en pantalla completa.
- **Etiquetas en las 19 tarjetas** («−25%», «Gratis frakt», «Kjøp nå og få en gave»): las puso el agente de Replit de
  prod y se publicaron a las 11:49. Angelo: «Perfecto».

### Tarde

- **Fin de la campaña de Faves:** 31/12 a las 23:59, hora de Oslo. Con eso sale el contador en el vídeo y en la
  ficha.
- **Titular y entradilla de Michael** publicados en el artículo 202, con la misma URL.
- **Tarjetas del artículo (código de Replit):**
  - precio en sans;
  - «Kjøp nå og få gave»;
  - «Gratis frakt» y el regalo abajo a la izquierda;
  - sin contador.
  En prod a las 13:17.
- **Flechas de las tarjetas (Replit):**
  - móvil, ninguna;
  - ordenador, las del carrusel fuera de las tarjetas;
  - fotos, sin flechas en ningún tamaño; se cambia de foto deslizando o con los puntos, que ahora son botones
    («Vis bilde 2 av 6»).
  En prod a las 15:10.
- **SDK 0.56.0** ([#230](https://github.com/vio-live/vio-web-sdk/pull/230), release
  [#231](https://github.com/vio-live/vio-web-sdk/pull/231); no se publicó en npm):
  - la ficha muestra la oferta (etiquetas y contador) cuando la campaña de la marca tiene algo que decir (regalo,
    envío gratis o fecha de fin), se abra desde el vídeo o desde una tarjeta del artículo;
  - el texto corto del regalo;
  - «Gratis frakt» y el regalo abajo a la izquierda en la ficha;
  - `--vio-price-font` para el precio del vídeo.
- **SDK 0.57.0** (release [#233](https://github.com/vio-live/vio-web-sdk/pull/233); Angelo la publicó en npm a
  las 15:39; el sitio la sirve desde las 15:49):
  - la marca de sonido dura 3 s, así que el dedo entre vídeos sale hacia el segundo 4
    ([#229](https://github.com/vio-live/vio-web-sdk/pull/229));
  - los avisos de primera vez esperan mientras algo de la página tapa el reel
    ([#228](https://github.com/vio-live/vio-web-sdk/pull/228), de la otra sesión);
  - fuera la línea «Betaler hele handlekurven · n varer · total» bajo «Kjøp nå med Vipps»
    ([#232](https://github.com/vio-live/vio-web-sdk/pull/232)).
  Lleva dentro la 0.55.0 y la 0.56.0, que no se publicaron.
- **Frase del Cream Blush** en el 202: «… lagt på med Double Ended Buffer Brush – som du får med på kjøpet.»
  Guardada a las 15:56 y vista en la página.
- **El sitio de Replit llevaba un parche propio sobre el SDK.**
  - Era un `pnpm patch` (`patches/@vio-live__web-sdk@<versión>.patch` + `patchedDependencies`).
  - Lo puso su agente al integrar la 0.47.0 el 7/12 (commit `3183898` de Replit) y lo fue arrastrando por cada
    subida.
  - Se vio al subir a la 0.57.0: se llevó tal cual a la 0.57.0 para no cambiar nada en prod, y se decidió qué
    hacer con él.
  - Lección: [Replit parcheaba el SDK](../../lessons/replit-parcheaba-el-sdk-con-pnpm-patch.md).
- **Del parche al SDK:** [#236](https://github.com/vio-live/vio-web-sdk/pull/236).
  - Con un código que deja el envío gratis, el envío elegido en el checkout sale tachado y con «Gratis», como el
    resumen; antes decía «49 Kr».
  - Vale para las tres listas de envíos: el formulario propio, el express de Klarna y Nexi.
  - Tests nuevos (`vio-checkout.ship-option-discount.dom.test.ts` y uno en `vio-checkout.nexi-shipping`) que
    fallan sin el arreglo.
- **SDK 0.58.0** (release [#237](https://github.com/vio-live/vio-web-sdk/pull/237), la sacó la otra sesión;
  Angelo la publicó en npm a las 16:41):
  - #236;
  - «Gratis frakt» solo en la tarjeta, ya no sobre el vídeo
    ([#234](https://github.com/vio-live/vio-web-sdk/pull/234));
  - el producto del regalo bajo «Kjøp nå og få gave» ([#235](https://github.com/vio-live/vio-web-sdk/pull/235)).
    No se ve hasta que Commerce mande `discount.giftProductId`.
- **Replit en 0.58.0 y sin parche** (commit `774df7d1` de Replit; en prod a las 16:52):
  - borrado el archivo del parche y su test (`vioSdkShippingPatch.test.ts`);
  - `node_modules/@vio-live/web-sdk` sin parchear;
  - `docs/villoid/REPORT.md` explica la baja del parche.
- **Comprobado en vivo con la 0.58.0** (con `?vio_internal=1`):
  - ficha desde una tarjeta: −25% arriba, «Gratis frakt» y el regalo abajo, contador, sin la línea de Vipps;
  - carrito: el regalo entra solo, «Gratis frakt −59 Kr», «Betal med Vipps». No se pulsó Vipps y el carrito de
    prueba se vació;
  - la otra sesión, en móvil y ordenador: sobre el vídeo «−25%», el regalo y el contador, sin «Gratis frakt»; la
    tarjeta dice «Gratis frakt».

- **Primer pedido real, de Michael** (17:47; comprobado leyendo la base, la Woo de Faves y el colector):
  - pedido 4153 de Vio, campaña 10, artículo 202: Brow Pencil 187 kr, Brow Gel 134 kr, la brocha de regalo a 0;
  - envío gratis (Posten, paquete en el buzón); total 321 kr;
  - Vipps autorizó 321 kr, con los 59 kr del envío descontados;
  - en la Woo de Faves es el pedido 142507, «Under behandling»: mismas líneas e IVA del 25 %, los dos códigos,
    stock rebajado y los correos «Ny ordre» y de confirmación enviados;
  - en analytics cuenta como 1 pedido y 321 kr de la campaña 10, pero sin atribuir a una visita, porque el
    navegador no mandó eventos. Lo más probable es que abriera el enlace con `?vio_internal=1`. Angelo: lo
    importante es que llegó a Faves; el resto de compradores no usará ese enlace.
  - En la tabla `checkout`, el pedido figura con el total antes de descuentos (559 = 500 + 59). Lo cobrado está bien
    en el pedido, en Vipps, en Woo y en analytics. Pendiente revisar quién lee ese campo.

## Decisions

- **Contador:** en la ficha al abrirla, desde cualquier tarjeta; no en las tarjetas del artículo. En el vídeo se
  queda. «El countdown solo en la ficha de producto», «No en el carrusel». El de debajo del titular también se
  queda.
- **Dedo entre vídeos antes:** marca de sonido de 3 s.
- **Precio en sans** también en el vídeo.
- **Flechas:**
  - móvil sin flechas;
  - las de las fotos se quitan («Las quitamos»);
  - las del carrusel, fuera en el ordenador.
- **Línea de Vipps con el carrito lleno:** «Quitarla».
- **Cream Blush:** decir que la brocha es el regalo.
- **Parche de Replit:**
  - el precio del envío elegido va al SDK, en todas las listas;
  - la regla `shippingPickedAtCheckout` se queda con `every` («Dejar el SDK como está»). El parche la cambiaba a
    `some`, que hoy no cambia nada en el sitio porque todas las marcas tienen un solo medio de pago. Con Kustom y
    Vipps a la vez, las tarifas de Vio son el precio real de quien paga con Vipps.
- **Una sola publicación en npm** para #236 y #234: la 0.58.0.

## Blockers

- **Precio del envío elegido:** no se ha visto en vivo. Faves paga con Vipps Express desde el carrito y el envío
  se elige dentro de Vipps, así que su recorrido no pasa por esa lista. Lo cubren los tests del SDK.
- **Test del panel de admin que falla en Replit:** `AdminVioSurfaces.test.tsx` (2 tests; falta
  `getGetVioPresentationSettingsQueryKey` en el mock de `@workspace/api-client-react`). Ya fallaba antes de la
  0.58.0: el agente lo comprobó en `7540a17c`.

## Next session

- Angelo lo está mirando él mismo en el artículo; lo que quiera cambiar, mañana.
- **Flecha sobre la foto de la ficha:** la ficha del SDK tiene su propia «›» sobre la foto. ¿Se quita como en las
  tarjetas? Sin respuesta.
- Revisar quién lee `checkout.total_price`, que guarda el total antes de descuentos.
- **Producto del regalo:** Commerce tiene que mandar `discount.giftProductId`. Es cambio de esquema más campaigns,
  lo lleva la otra sesión y necesita el OK de Angelo.
- Limpiar worktrees viejos del SDK: `sdk-check-229`, `sdk-publish-0.56.0`, `sdk-publish-0.57.0`,
  `sdk-ship-price-discount`.
