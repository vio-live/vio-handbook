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

## Decisions

- Segunda posición y con sus productos (Angelo). Las marcas de tiempo y el texto de la sección (noruego) los puse
  yo; Angelo puede cambiarlos.

## Next session

- Si Michael quiere otro texto para la sección de Chiron, se cambia con el mismo tipo de parche en Replit.
