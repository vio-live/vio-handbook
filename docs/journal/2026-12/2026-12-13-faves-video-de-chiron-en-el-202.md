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
  915 páginas vistas del artículo (545 sesiones desde dagbladet.no, 370 directas), 83 clics en productos, 37 fichas vistas, 1 añadido al
  al carrito y ninguna compra todavía.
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
- **Clics del carrusel:** en el carrusel de Replit (content `202`) hay 50 clics y solo 4 fichas vistas, mientras
  que en los reels los clics y las fichas van 1 a 1. Abrir una ficha desde el carrusel sí manda `view_item` con
  la campaña 10 y el producto correcto; pero cada apertura manda también `select_item` y `cta_click`, y cerrar la
  ficha manda otro `cta_click`. Sin investigar todavía por qué el colector cuenta tan pocas fichas vistas.

## Decisions

- Prueba A/B (pantalla completa al cargar frente a Standard) y tutorial encendidos en el reel 4 (Angelo, ~18:05 UTC).
- Segunda posición y con sus productos (Angelo). Las marcas de tiempo y el texto de la sección (noruego) los puse
  yo; Angelo puede cambiarlos.

## Next session

- Si Michael quiere otro texto para la sección de Chiron, se cambia con el mismo tipo de parche en Replit.
- Mirar por qué el colector cuenta tan pocas fichas vistas desde el carrusel del artículo (50 clics, 4 fichas).
- Leer la prueba `ab-20261213-hgifbc` cuando cada mitad pase de 100 lectores.
