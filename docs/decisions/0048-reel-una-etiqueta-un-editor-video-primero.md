---
status: accepted
date: 2026-12-03
deciders: [angelo, claude]
---

# ADR-0048: El reel se integra con una etiqueta, se edita con un solo editor de la SDK, y el vídeo va primero

## Contexto

Angelo (3/12), al retomar el reel ([ADR-0042](0042-vio-reel-experiencias-gestionadas-desde-commerce.md),
[ADR-0043](0043-analitica-del-reel.md)): «terminemos toda la parte del backend nuestra, la del dashboard. Y después, como
un módulo aparte en el sdk, creemos las cosas para replit. Cosa que replit solo tenga que conectarse». El trasfondo:
control desde nuestro dashboard y que Aller dependa de nosotros. Después: «un editor», «todo en QA primero», y «ves
planteando cómo anidamos todo en el sdk, incluso los componentes, así como lo hacemos con el checkout que viene de
nosotros. Y lo más importante, piensa en performance: el vídeo tiene que cargarse rápido».

Estado al empezar, verificado en código, QA y producción:

- Replit tenía su propia página de administración del reel y un marco propio con nuestro `<vio-reel>` dentro; el
  dashboard tenía otro editor. Dos editores para lo mismo.
- La página tenía que colocar, además del reel, la ficha, el carrito y el checkout, y su propio botón de carrito.
- El reel exigía `experience-id` en la página: cambiar lo que se ve en un artículo era tocar el artículo.
- En un perfil de móvil 4G (1,6 Mbps, 150 ms, CPU 4×), primera visita, el primer fotograma tardaba 5,0 s. Un vídeo dado
  por URL (un mp4 suelto) se paraba 4 veces (8,9 s parado) en sus primeros 15 s.

## Decisión

### 1. Un solo editor, en la SDK

`@vio-live/web-sdk/studio` trae `<vio-reel-studio>` (lista y alta) y `<vio-reel-editor>` (una experiencia). Lo montan
igual nuestro dashboard y el CMS de un publisher; solo cambia el transporte.

El CMS no recibe la key de gestión en el navegador. Su servidor pide un **pase de editor**
(`POST /v2/experiences/sessions` con `X-Management-Key`, o `createEditorSession()` de
`@vio-live/web-sdk/studio/server`) y la página edita con ese pase en `X-Editor-Session`:

- El pase es `vio_es_<datos>.<firma>`, firmado con HMAC-SHA256 usando la key de gestión de la surface. No se guarda en
  ninguna tabla: rotar la key lo anula.
- Vale de 1 minuto a 8 horas (1 hora por defecto) y puede quedar acotado a una campaña.
- Un pase no puede pedir otro pase.

### 2. El hueco decide qué reel se ve

El bootstrap (`/v2/mobile/config`) trae `experienceId` en `campaigns[].slots[]` cuando una experiencia **publicada** de
esa campaña está puesta en el hueco. La SDK muestra esa, con o sin `experience-id` en la página. Un hueco tiene una
sola experiencia publicada por campaña; la que entra saca a la anterior, dentro de una transacción.

### 3. Una etiqueta para el lector

`<vio-reel>` trae la ficha, el carrito y el checkout cuando la página no los tiene:

- Los crea en `document.body` en el primer uso (tocar un producto o el botón de carrito), marcados `data-vio-shell`, con
  el aspecto de la experiencia. No antes, para no duplicar los de un host que monta los suyos un momento después.
- Abre el checkout que él mismo creó cuando el carrito o la ficha lo piden (`vio:checkout-open`).
- Muestra un botón de carrito dentro del reel en cuanto hay algo en el carrito.
- Lo que la página ya tiene es de la página. `no-shell` deja todo en manos de la página.
- En pantalla completa, sale de ella antes de abrir algo que se dibuja sobre la página.

### 4. El vídeo va primero

| | Antes | Ahora |
|---|---|---|
| Primer fotograma, primera visita (móvil 4G, mediana de 5) | 5,0 s | 3,6 s |
| Primer fotograma, visita repetida | 0,4 s | 0,6 s |
| Primer fotograma, escritorio | 1,2 s | 1,1 s |
| Calidad a los 12 s en 4G | 240p | 360p y subiendo |

Qué cambió, por orden de efecto medido:

- **Quién va primero en la conexión** (`core/connection.ts`). Hasta el primer fotograma del reel esperan la instantánea
  de la surface y el código de ficha, carrito y checkout (5 s como máximo). Mientras, el bootstrap y los productos salen
  de la API.
- **El arranque del stream se pide de golpe.** Mientras baja `hls.js`, la SDK pide la lista de calidades, las listas de
  audio y vídeo y sus primeros trozos; `hls.js` los encuentra en la caché del navegador. Comprobado en la traza: no hay
  descarga doble.
- **`hls.js` en todo menos en los navegadores de Apple**, también en Chrome, que dice reproducir HLS por sí mismo: su
  reproductor pedía cada pieza en fila (2,9 s de la lista al primer fotograma, contra 2,0 s) y se quedaba en la calidad
  más baja. `hls.js` va con `testBandwidth: false`: con la opción por defecto descarga el primer trozo solo para medir,
  lo tira y lo vuelve a pedir (9 s medidos).
- **El reel se dibuja en cuanto se sabe cuál es.** Los productos llenan sus tarjetas después, y el reel propio de la
  página no espera al bootstrap.
- **Un reel a más de una pantalla del lector no descarga vídeo.**
- **`video_start` lleva `startup_ms`** (cuánto esperó ese lector) y `height` (la calidad con que empezó).

### 5. Todo vídeo va por streaming

Media nueva `import`: Cloudflare Stream se trae el archivo desde su URL y lo sirve como una subida. El editor usa
`import` al pegar una URL; solo un manifiesto HLS se usa tal cual. `url` (el archivo tal cual) sigue existiendo y es a
lo que cae el editor donde no hay streaming.

Una media que reproduce una revisión publicada no se puede borrar (`409 MEDIA_IN_USE`).

## Alternativas descartadas

- **Que Replit mantenga su editor y nosotros el nuestro.** Es lo que había. Dos sitios donde arreglar cada cosa, y Aller
  no depende de nosotros para editar.
- **Dar a la página del CMS la key de gestión, o pasar todo por el servidor del publisher.** La primera expone una key
  que crea, publica y borra todo; la segunda obliga a cada publisher a mantener un proxy de todas las rutas.
- **Guardar los pases en una tabla.** Hace falta una migración y una limpieza; firmar con la key da la anulación gratis.
- **Dejar el reproductor propio de Chrome.** No carga `hls.js` (100 kB), pero la cadena en fila y la calidad fija pesan
  más: medido.
- **Ficha, carrito y checkout dentro del reel**, para que se vean en pantalla completa. Mover un checkout con un pago
  abierto entre contenedores rompe los iframes del proveedor de pago.
- **Cambiar el comportamiento de `url`** para que copie siempre. Habría cambiado bajo los pies a quien ya la usa: una
  media que hoy responde lista pasaría a responder pendiente.

## Consecuencias

- Un publisher integra el reel con una etiqueta y el editor con otra más una ruta en su servidor.
- Una página con un reel en pantalla al cargar recibe la instantánea después del primer fotograma. Las tarjetas de
  producto de esa misma página piden a la API mientras tanto.
- El administrador y el marco propios de Replit quedan para retirar cuando adopten la versión nueva de la SDK.
- Producción no cambia hasta que se libere: allí no hay proveedor de vídeo configurado, así que `import` responde 503 y
  el editor cae a `url`.

## Pendiente

- Publicar la SDK (lo hace Angelo) y pasar el dashboard al editor de la SDK.
- Un reel solo con hueco hace una petición más que uno con `experience-id` (espera al bootstrap para saber cuál es).
  Llevar la experiencia publicada dentro del bootstrap lo quitaría.
- Empezar la carga antes de que corra el JavaScript del publisher (una línea en su cabecera): en el artículo de Boots
  de Aller nuestro bloque aparecía a los 6,3 s en 4G porque espera al JavaScript de Replit (medida del 26/11).
- Mostrar `startup_ms` en el dashboard.

## Dónde está

- campaigns: [#60](https://github.com/vio-live/vio-campaigns-microservice/pull/60) (pase de editor, hueco, catálogo) y
  [#61](https://github.com/vio-live/vio-campaigns-microservice/pull/61) (`import`, protección de borrado), en develop y
  desplegados en QA.
- SDK: [#185](https://github.com/vio-live/vio-web-sdk/pull/185), abierto. README → *Shoppable video* y *Studio*.
- Medidas: `~/vio-reportes/perf/medir-reel.mjs` y los `reel-hls-2026-12-03-*.json` (base y final).
