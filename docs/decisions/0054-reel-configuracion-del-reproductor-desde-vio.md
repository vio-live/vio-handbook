---
status: accepted
date: 2026-12-09
deciders: [angelo, claude]
---

# ADR-0054: La configuración del reproductor del reel se decide en Vio y se compara por revisión

Angelo (9/12): «quiero tener la opción de activar el full screen o no desde vio. Para probar diferentes
configuraciones sin pasar por replit para cambiarlos. Además todo el tracking de qué configuración vende más y
menos.» El qué es suyo; el cómo (dónde vive el ajuste, el valor por defecto, comparar por revisión) es
propuesta de Claude.

Sigue a [ADR-0042](0042-vio-reel-experiencias-gestionadas-desde-commerce.md) (el reel se gestiona desde
Commerce), [ADR-0043](0043-analitica-del-reel-de-video.md) (analítica del reel) y
[ADR-0048](0048-un-solo-editor-del-reel-en-la-sdk.md) (un solo editor, en la SDK).

Código, los cuatro PRs **abiertos** al escribir esto:
[campaigns#68](https://github.com/vio-live/vio-campaigns-microservice/pull/68),
[web-sdk#213](https://github.com/vio-live/vio-web-sdk/pull/213),
[analytics#52](https://github.com/vio-live/vio-analytics/pull/52),
[webapp#131](https://github.com/vio-live/webapp-vio-commerce/pull/131).

## Contexto

- El reel siempre ofrecía pantalla completa (el botón de expandir), y además la página podía abrirlo con el
  atributo `expanded`. Quitarla o ponerla era cosa de la página: pedírselo a Replit cada vez.
- Cada evento del reel ya dice qué revisión publicada tenía el lector (`experience_revision`, columna propia
  en el colector desde ADR-0043): la impresión, los de vídeo y el clic en un producto.

## Decisión

1. **El ajuste vive en la experiencia**: `player: { fullscreen: boolean }` en el borrador y en el documento
   publicado. Por defecto `true`; un borrador o una revisión de antes del campo se leen como «con pantalla
   completa», así que nada de lo publicado cambia. Va dentro del JSON que ya existe: sin cambio de esquema.
2. **Manda Vio, no la página.** Con el ajuste apagado el reel no pinta el botón de expandir y se queda en el
   artículo aunque la página ponga `expanded`.
3. **Es parte del borrador**: se guarda, se previsualiza y se publica como lo demás (cambiarlo enciende
   «Publish»). El editor tiene una sección «Player» con el interruptor.
4. **Cada revisión conserva el ajuste con el que salió**, y la lista de revisiones lo dice.
5. **Una configuración es una revisión.** No hay evento ni columna nuevos: la lectura `reel` del colector
   gana `revisions[]` (las mismas cifras de la experiencia, por revisión, con el primer y último día que tuvo
   eventos), y el dashboard cruza el número de revisión con el ajuste que el servicio de campañas dice que
   llevaba. La tarjeta «Video» de la campaña lo enseña en «By configuration»: una fila por ajuste (suma de sus
   revisiones) y una por revisión.
6. Los ajustes del reproductor que vengan después van al mismo sitio (`player`) y se comparan igual.

## Alternativas descartadas

- **Un atributo en la página** (`no-fullscreen`). Es justo lo que se quiere evitar: cada prueba pasa por el
  publisher.
- **Mandar la configuración en una columna o evento propio del colector.** Pide tocar el esquema del colector
  y desplegarlo en prod, y la revisión ya la identifica. (La impresión lleva `fullscreen` en sus `props`, por
  si hace falta mirarlo en crudo; la lectura no lo usa.)
- **Reparto simultáneo (A/B) ahora.** Es la comparación buena, pero es otra pieza: dos configuraciones vivas
  a la vez en el documento, asignación estable por lector y la lectura partida por variante. El colector ya
  tiene columnas de experimento y variante (las usan los layouts de la ficha de producto), así que no
  necesitaría cambio de esquema. Queda como siguiente paso si comparar por fechas no basta.

## Consecuencias

- **Es un antes/después, no un reparto**: las revisiones corren una detrás de otra, en días distintos. La
  tarjeta enseña los días de cada una para leerlo con eso delante.
- Una sesión que tuvo dos revisiones (se publicó durante su visita, ADR-0053) cuenta en las dos.
- Lo que no dice su revisión (una vista previa, una SDK anterior al campo) no entra en el desglose: sus filas
  pueden sumar menos que la experiencia.
- No hay evento de «abrió la pantalla completa»: se sabe qué configuración vende más, no cuántos la abrieron.
- Orden de despliegue: el servicio antes que la SDK. Una SDK vieja ignora `player`; el editor nuevo contra un
  servicio viejo pierde el campo al guardar (el interruptor vuelve a encendido), sin romper nada.
- No llega a ningún lector hasta que la SDK que lo lleva se publique en npm y cada sitio la suba, y el
  interruptor no se ve en el dashboard hasta que este tome esa versión. La publicación está aplazada por
  Angelo (9/12: «no con el publish porque vendrán más cambios»).
- Visto al probarlo en WebKit, y arreglado en el mismo PR de la SDK: si otro documento sustituía al que
  estaba en pantalla antes de que arrancara su primer vídeo (una revisión nueva a un lector que vuelve,
  ADR-0053), el navegador cortaba el arranque (`AbortError`) y el reel lo tomaba por «este navegador no deja
  reproducir solo»: se quedaba en pausa esperando un toque. Ahora un arranque cortado se vuelve a pedir y solo
  un rechazo de verdad (`NotAllowedError`) deja la marca de play.
