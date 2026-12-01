---
title: Propuesta — Deal Night en Mote & Livsstil (convertir el artículo en un evento)
last-updated: 2026-12-01
owner: angelo
status: draft
---

# Propuesta: Deal Night

Propuesta del 1/12/2026 para la próxima campaña. Sale del
[análisis de conversión](analisis-conversion-articulos-commerce.md) y de lo aprendido en los liveshows de Tipio.
El club de Aller se valoró y **se descartó** (Angelo, 1/12).

## Por qué

Los liveshows de Tipio convierten muy bien porque juntan tres cosas. Nuestros artículos no tienen ninguna:

| | Liveshow de Tipio | Artículo de hoy |
|---|---|---|
| Oferta | Buena y clara | Igual o peor que en la tienda de la marca (Careless, Boots) |
| Urgencia | Real: se acaba cuando acaba el directo | Ninguna |
| Modo del usuario | Entra a comprar, lo ha decidido | Llega de paso desde una portada |

Nuestros datos apuntan a lo mismo:

- La única campaña con ventaja clara (Faves: envío gratis, −25 %) convierte el 5,9 % de quien abre un producto; Careless
  el 0,15 % y Boots el 1 %.
- Los 14 pedidos llegaron entre las 19:49 y las 23:28, todos desde móvil, de lectores que se quedaron.
- La página de ofertas de Dagbladet (afiliación) funciona porque es una página de intención con la ventaja visible en
  cada tarjeta.

La idea no es que el artículo convierta un poco más, sino **convertirlo en un evento**: una cita anunciada, con una
oferta exclusiva que se acaba de verdad, para gente que viene a comprar.

## El formato

**Una marca, 48 horas, una oferta que no existe en ningún otro sitio.**

1. **Anuncio previo** (Aller): uno o dos días antes, en Dagbladet y en Mote & Livsstil.
   «Torsdag kl. 20: Mote & Livsstil Deal Night – −20 % og fri frakt på [marca], kun i 48 timer».
   El artículo ya publicado muestra una cuenta atrás hasta el inicio.
2. **Inicio a las 20:00** con el empujón en la portada de Dagbladet: es cuando compran.
3. **La página del evento** (el artículo, rehecho como página de ofertas):
   - Primera pantalla: titular con la oferta, cuenta atrás hasta el final y el reel o el carrusel de productos.
     Nada de texto antes de los productos.
   - Una línea de confianza antes del primer producto: «Kjøp direkte her – betal med Vipps, 14 dagers angrerett».
   - Tarjetas con precio de evento, precio normal tachado, «Fri frakt» y botón de compra directa con Vipps (en productos
     sin talla, sin abrir la ficha).
   - Productos de menos de ~500 kr arriba (compra fácil); los caros, más abajo. Nada con tallas agotadas en las
     primeras posiciones.
   - Texto corto por producto: por qué este (premio, más vendido, para regalar), no la ficha copiada de la tienda.
4. **Final real:** a las 48 horas el código caduca y la página lo dice («Deal Night er over»), con el aviso de la
   próxima.

## La oferta

- **Exclusiva del evento** y mejor que la mejor oferta de la tienda de la marca en ese momento (club, primera compra,
  rebajas). Si la marca no quiere bajar precio, regalo o pack que no dé en su web.
- **Envío gratis sin letra pequeña.**
- **Legal:** el precio normal tachado y el porcentaje tienen que ser reales; la cuenta atrás tiene que corresponder al
  final real de la oferta. Forbrukertilsynet persigue las cuentas atrás falsas y los «antes» inflados.
- Se monta con un código de descuento de la campaña que la página aplica sola (`?vio_discount=CODIGO`, ya existe en la
  SDK) y que caduca a las 48 horas.

## Qué existe y qué falta

| Pieza | Estado |
|---|---|
| Códigos de descuento por campaña, aplicados por URL | Existe (`?vio_discount`, SDK; códigos de Vio o de la tienda de la marca) |
| Fecha de fin de un descuento o de una asignación | Existe en Commerce (`endDate` de los descuentos, `endsAt` de las asignaciones) |
| Reel comprable | Existe y está en prod por nuestra parte (ADR-0042, analítica en ADR-0043); falta que Replit lo integre |
| Envío gratis por marca | Existe (tarifa a 0 en la marca; ya se hizo con Faves) |
| Precio tachado en carrito y kasse | Existe (SDK 0.42) |
| **Cuenta atrás** que lea la fecha real de fin | **Falta** (SDK): componente que muestre «starter om» / «slutter om» desde la fecha de Commerce |
| **Compra con Vipps desde la tarjeta** | **Falta en la tarjeta del artículo** (la pinta Replit); Vipps Express ya existe en la ficha |
| **Estado «terminado»** de la página | **Falta**: qué ve el lector cuando el código caduca |
| Tarjetas y página del evento | Replit, con nuestra referencia |
| Anuncio previo y empujón de las 20:00 | Aller |

Además, lo que conviene arreglar para cualquier campaña y que esta necesita sí o sí (del análisis): primer producto en
la primera pantalla, carrusel sin autoplay, surtido por disponibilidad, envío visible antes de la kasse y pedir a Aller
que el aviso de cookies sea una barra y no un modal que tapa la página (sale a ~1,5 s en 4G normal).

## Cómo se mide

- **UTM en todos los enlaces** del anuncio y del empujón (hoy no llevan ninguna).
- **Métrica principal:** compras / visitas que abrieron un producto, comparada con Faves (5,9 %), Boots (1 %) y
  Careless (0,15 %). Secundarias: carrito / abrieron, pagos iniciados / carritos, pedidos e importe, compras por hora.
- **Volumen mínimo para leer algo:** con ~1 000 visitas que abren un producto se distingue un 1 % de un 4 %. Con
  menos, decir que es orientativo.
- **Compras diferidas:** las del mismo navegador a 7 días, aparte.
- **Criterio de éxito propuesto:** ≥ 3 % de quien abre un producto compra y un importe que la marca considere
  rentable frente a su coste de captación.

## Riesgos

- **La marca no da una oferta exclusiva** → no hacer el evento con esa marca; sin oferta, el formato no sirve.
- **Poco tráfico el día del evento** → depende del empujón de Aller; acordarlo por escrito antes.
- **El vídeo pesa** → el reel no puede retrasar las tarjetas; medir la carga antes de salir.
- **Stock** → con stock que no vemos (Boots, 999 fijo) no se puede prometer «quedan pocas»; mejor marcas con stock real.

## Siguientes pasos

1. Elegir la marca y cerrar la oferta exclusiva (comercial).
2. Vio: cuenta atrás desde la fecha de fin real, estado «terminado» y referencia de tarjeta con compra directa.
3. Replit: página del evento y reel; Aller: anuncio previo, empujón a las 20:00 y aviso de cookies.
4. Ensayo en QA con todo el flujo y salida un jueves.
