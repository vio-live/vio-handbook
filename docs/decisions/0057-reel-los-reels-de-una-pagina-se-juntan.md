---
status: accepted
date: 2026-12-11
deciders: [angelo, claude]
---

# ADR-0057: Un reel por bloque, y a pantalla completa todos los reels de la página son un solo reproductor

Sigue a [ADR-0054](0054-reel-configuracion-del-reproductor-desde-vio.md) y
[ADR-0055](0055-reel-prueba-ab-del-reproductor.md). Angelo (11/12): «si hacemos full screen todos los reels se
muestran juntos, todos los que estén en el artículo, y hablamos de un reproductor para eso, y diferentes para
los diferentes vídeos»; «en Replit deberíamos simplemente dejar agregar un componente y seleccionar el reel y
ya, todo lo demás desde Vio». El modelo es suyo; la regla de quién decide el reproductor (punto 4) es propuesta
de Claude, dicha a Angelo ese día.

## Contexto

- El artículo de Faves de diciembre lleva diez vídeos, cada uno con sus productos, repartidos entre el texto.
- Se había montado en QA como un reel con diez vídeos, y se pedía un atributo `video` en `<vio-reel>` para que
  cada bloque del artículo eligiera reel y vídeo. Angelo: «eso lo vamos a cambiar».
- El artículo lo publica otro (Aller, en Replit): cuanto menos tenga que elegir su editor, mejor.

## Decisión

1. **Un reel es un bloque.** Un reel con varios vídeos es un bloque que los muestra todos; un vídeo que necesita
   su propio bloque es su propio reel. En palabras de Angelo: «se sube un vídeo y se agregan x productos, se
   puede agregar más de un vídeo y x productos por vídeo, pero eso se mostraría todo junto en un bloque».
2. **El editor del artículo elige un reel, nunca un vídeo.** Una etiqueta por bloque:
   `<vio-reel experience-id="N">`. No hay atributo `video`.
3. **A pantalla completa, todos los reels de la página son un solo reproductor**: los vídeos de cada
   `<vio-reel>` en el orden de la página, cada uno una vez, en anillo. Se abre en el vídeo de la etiqueta que lo
   abrió («8/10»). Al cerrar, cada etiqueta vuelve a ser su propio reel. Cada vídeo conserva lo de su reel:
   marca, textos, productos y precios.
4. **El primer reel de la página decide cómo es el reproductor**: pantalla completa o no, cuándo se abre, los
   avisos de primera vez y la prueba A/B. Lo de los demás reels no se lee en esa página. La exposición de una
   prueba se manda una vez, por el primer reel.
5. **Los números de una prueba sobre varios reels** se leen juntos: la lectura `reel` del colector lleva
   `tests[]`, una prueba sobre todos los reels que la nombran, con cada lector contado una vez.

## Alternativas descartadas

- **Un reel con diez vídeos y un atributo `video` por bloque.** El editor del artículo tendría que elegir dos
  cosas, y un vídeo dejaría de tener sus propios textos, marca y prueba. Descartada por Angelo.
- **Cada reel con su propio reproductor a pantalla completa.** El lector saldría y entraría diez veces.

## Consecuencias

- Para operar: pantalla completa, avisos y prueba A/B se ponen en el reel del **primer** bloque del artículo.
  Cambiar los de otro reel no hace nada en esa página.
- Un reel solo en otra página usa lo suyo: el mismo reel puede comportarse distinto según dónde esté.
- El artículo de Faves en producción son diez reels de un vídeo (reels 1 a 10 de la campaña 10).
- Detalle para quien integra: README de la SDK, «Every reel of the page is one player in full screen»
  ([vio-web-sdk#220](https://github.com/vio-live/vio-web-sdk/pull/220), SDK 0.53.0). Lectura de la prueba:
  [vio-analytics#54](https://github.com/vio-live/vio-analytics/pull/54). Puerta de operaciones:
  [vio-campaigns-microservice#76](https://github.com/vio-live/vio-campaigns-microservice/pull/76).
