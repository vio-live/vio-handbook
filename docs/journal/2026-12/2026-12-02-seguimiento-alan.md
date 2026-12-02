---
date: 2026-12-02
session: guardia
participants: [angelo, claude]
status: live
---

# Session — 2026-12-02 — guardia sobre Alan (S8MLhT5c, imágenes)

## Goal
Cerrar los dos puntos que le quedan a Alan en S8MLhT5c (imágenes de producto): F5 (prod, después de la importación
de las 04:13 UTC) y E6 (el reel). Ayer quedó en A–D completos, E 8/9 y F 4/5
([journal del 1/12](2026-12-01-seguimiento-alan.md)).

## Done
- **09:10 UTC, arranque.** QA arriba (200). Alan sin actividad en Trello desde las 21:15 UTC de ayer; mandó a Angelo
  un resumen («el 99 % de la tarjeta re-testeado», faltan E6 y F5).
- **F5 comprobado en prod.** El feed de la cuenta 1308 corrió a las 03:13 UTC en trozos de 5 minutos; a las 04:13 UTC
  la consolidación de imágenes (`consolidate-images-user`) terminó en una pasada (`processed:4 lastId:422676
  more:false`), un solo consumo, sin reentregas. A las 09:10 UTC el HTML del artículo de Boots tiene 0 fotos de
  `www.boots.no`, 70 direcciones distintas de `container.vio.live` (103 `.webp`, 17 `.jpg`) y las 17 fichas con
  `"sizes":{`.
- **E6, por qué no se podía probar y cómo se prepara.** En QA, la surface 13 tiene dos experiencias: la 1 (campaña 12,
  ya inactiva) y la 2, «Tst», en la campaña 30 (activa, sponsor 1342), creada el 16/11 pero vacía y sin publicar. El
  editor del dashboard acepta un vídeo por URL (proveedor `url`); el MP4 del reel de prueba sigue en pie (200,
  15 MB). Productos de 1342 con imagen nuestra y tamaños: 416094 y 420300.
- **09:13 UTC, respuesta a Alan** en S8MLhT5c: F5 confirmado, que lo tilde; para E6, los pasos (rellenar «Tst» con ese
  vídeo y esos productos, publicar, abrir `reel.html` con `experience=2&campaign=30`).
- **Aparte, prod:** el pod `products-55fccf9985-pszh7` se reinició ayer a las 19:03 UTC (exit 1): una llamada a
  `http://extensions/shopify/handleProductUpdated/422097` cortada por la malla (`upstream connect error … connection
  termination`) quedó sin capturar y tumbó el proceso. Pasado a Angelo.

## Decisions

## Blockers

## Next session
