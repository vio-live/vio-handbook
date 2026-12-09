---
status: accepted
date: 2026-12-09
deciders: [angelo, claude]
---

# ADR-0053: Una revisión nueva del reel llega en la misma visita, si no se le quita nada al lector

Afina el punto 8 de [ADR-0042](0042-vio-reel-experiencias-gestionadas-desde-commerce.md) («una revisión nueva
se aplica en la siguiente apertura o carga, nunca a mitad de una interacción»). Sale de la lista de lo que
faltaba para que Replit solo consuma el reel; Angelo (9/12): «ve con lo que falta». El umbral de 3 s y la regla
de «no tocado» son propuesta de Claude.

Código: [web-sdk#211](https://github.com/vio-live/vio-web-sdk/pull/211) (abierto al escribir esto; la versión
de la SDK que lo lleva no está en npm).

## Contexto

- La SDK cumplía el punto 8 de la forma más prudente: a quien ya tenía una revisión guardada se le enseñaba
  esa, y la publicada después quedaba para su visita siguiente.
- Quien publica en el dashboard y luego abre el artículo **es** ese lector: parecía que el cambio no había
  salido.
- Dos cosas más, vistas al mirarlo (QA, 9/12):
  - Un reel borrado seguía viéndose hasta una semana a quien lo tenía guardado: cualquier fallo de la
    comprobación, también un 404, dejaba la copia.
  - La comprobación no llegaba al servicio. La respuesta es cacheable un minuto y se sirve caducada diez más;
    una página en otro origen no puede leer el `ETag` (la API no lo expone por CORS), así que el
    `If-None-Match` de la SDK nunca salía de un navegador y contestaba la caché del propio navegador: 1–3 ms,
    sin tocar el servicio, hasta once minutos después de la última vez.
- En QA no hay CDN delante de la API (contesta `istio-envoy`): la purga «en el CDN» del punto 8 no existe hoy.

## Decisión

1. **Se mantiene**: lo guardado se enseña al instante, y nunca se cambia nada a mitad de una interacción.
2. **La comprobación de quien ya tiene una revisión llega siempre al servicio** (`cache: 'no-cache'`: el
   navegador revalida él mismo; si no cambió, sigue sin costar cuerpo). La primera visita es una petición
   normal.
3. **Si hay otra revisión, sustituye a la que está en pantalla en esa misma carga** solo si no se le quita
   nada al lector: no ha tocado el reel, no lo tiene a pantalla completa y el vídeo lleva menos de 3 s
   (`REEL_NEWER_UNTIL_S`). Si no, queda guardada para la siguiente apertura, como antes.
4. Si la respuesta llega antes de que la guardada esté en pantalla, se enseña directamente la nueva.
5. **Un 404 no es un fallo de red**: la copia se olvida y el reel se retira bajo la misma regla. Con la red
   caída o el servicio fallando se sigue enseñando la guardada.
6. La impresión que aún no se había enviado es la de lo que está en pantalla.

## Alternativas descartadas

- **Esperar siempre a la red antes de pintar.** Una petición más en el camino del primer fotograma para todo
  el que vuelve.
- **Cambiar siempre, también a mitad de uso.** Le quita el vídeo de debajo al lector; es lo que el punto 8
  prohíbe.
- **Exponer el `ETag` por CORS y dejar la SDK como estaba.** Mismo efecto (con un `If-None-Match` propio el
  navegador deja de usar su caché), pero pide cambio y despliegue de backend. Queda como mejora opcional.
- **Bajar `max-age`.** Afecta a todos y no arregla a quien tiene la copia guardada.

## Consecuencias

- Quien publica ve su cambio al recargar: lo guardado aparece al instante y lo nuevo ≈0,1 s después (medido
  contra QA).
- Cada carga de un reel por un lector que vuelve es una petición condicional al servicio de experiencias (sin
  cuerpo si no cambió). Antes la absorbía la caché del navegador durante esos once minutos. Sin CDN delante,
  es carga directa: a vigilar si un reel recibe mucho tráfico.
- En la visita en que el cambio ocurre con el vídeo ya empezado, `video_start` se cuenta para las dos
  revisiones.
- No llega a nadie hasta que se publique en npm la versión de la SDK que lo lleva y cada sitio la suba.
