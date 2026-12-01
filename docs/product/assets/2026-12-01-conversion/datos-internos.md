# Por qué no convierten Careless, Faves y Boots en Mote & Livsstil: datos internos cruzados

Fecha del análisis: 1/12/2026. Analista: Claude (agente de datos). Solo lectura.

**Cómo leer este informe**
- **[M]** = dato medido (sale tal cual de un fichero o de una lectura del colector).
- **[I]** = inferencia mía. Puede estar equivocada.
- **[R]** = referencia externa o de mercado, con su fuente.
- Lecturas del colector: `https://events.vio.live/v1/stats/...` con el token interno de solo lectura
  (`client_app_id=1`, `tz=Europe/Oslo`), por los mismos caminos que `pdf.py`. Las respuestas en bruto están en
  `/private/tmp/claude-501/-Users-angelo--claude-spares-spare-KxzXBA/9b363eaa-19d0-4c40-b7ce-90e85d5f7616/scratchpad/raw/`
  (`sf_*` = session-funnel, `sfp_*` = embudo por producto, `orders_*`, `cta_*`, `slots_*`, `ts_*` = series por hora,
  `bd_*` = desgloses). El colector ya quita el tráfico interno (`internal=1` y la lista `internal_browsers`).
- **Unidad.** «Visita» = sesión con algún evento de la campaña. En la práctica es una **sesión que vio un bloque de
  productos**: no llega `session_start` y Replit no reenvía eventos sin bloque (ver §7). No son lectores del artículo.
  Los pasos siguen ADR-0041: sesiones en orden (vieron → abrieron un producto → fueron a pagar → pedido). «Carrito»
  es una cifra lateral: no corta el embudo, porque «Kjøp nå» salta el carrito.

---

## 1. Resumen en cifras

| | Careless (c2) | Faves (c4) | Boots (c8) | Total |
|---|---|---|---|---|
| Periodo | 26/10–30/11 | 4/11–30/11 | 25/11–30/11 | |
| Pago | Vipps Express | Vipps (Woo) | Kustom (widget embebido) | |
| Visitas (vieron productos) | 3 051 | 736 | 2 499 | 6 286 |
| Abrieron un producto | 649 (21,3 %) | 102 (13,9 %) | 287 (11,5 %) | 1 038 (16,5 %) |
| Añadieron al carrito (lateral) | 18 (2,8 % de los que abrieron) | 14 (13,7 %) | 20 (7,0 %) | 52 (5,0 %) |
| Fueron a pagar | 11 (1,7 %) | 9 (8,8 %) | 16 (5,6 %) | 36 (3,5 %) |
| Sesiones con pedido | 1 | 6 | 3 | 10 |
| Pedidos | 1 | 10 | 3 | 14 |
| Importe (kr) | 699 | 3 553 | 3 248,4 | 7 500,4 |
| Pago → pedido (sesiones) | 1/11 = 9 % | 6/9 = 67 % | 3/16 = 19 % | 10/36 = 28 % |
| Abrieron → compraron | 0,15 % (IC95 0,03–0,87) | 5,9 % (IC95 2,7–12,2) | 1,05 % (IC95 0,36–3,0) | 0,96 % (IC95 0,52–1,76) |
| Visita → compra | 0,033 % | 0,82 % | 0,12 % | 0,16 % |

Fuente [M]: `GET /stats/campaigns/{2,4,8}/session-funnel?from=<go-live>&to=2026-11-30` (`raw/sf_c*_total.json`);
pedidos e importe: `GET /stats/campaigns/{id}/funnel` (`purchases_net`, `gmv`) y `/stats/campaigns/{id}/orders`.
Intervalos de Wilson al 95 %, calculados por mí (`stats.py`).

**Dónde se pierde más, campaña a campaña [M + I]:**
- **Careless:** entre abrir la ficha y el carrito (2,8 %, la mitad del suelo de la banda) y, después, en el pago (1 de 11).
- **Faves:** no tiene una pérdida anómala. Convierte por encima de todas las referencias.
- **Boots:** en la kasse de Kustom (3 de 16). Antes de eso, lo que más pesa es que dos de cada tres lectores ni llegan
  a ver productos (§4.3).
- **En total:** el paso más débil frente a las referencias es pago → compra (28 % frente al ~45–60 % que da la
  referencia). Abrir → carrito (5,0 %) cae justo en el suelo de la banda: Faves lo sube y Careless lo hunde.

---

## 2. Referencias que uso y de dónde salen

| Paso | Referencia | Fuente |
|---|---|---|
| Ficha → carrito | 6–10 % (moda/beauty móvil) | Del encargo de Angelo; sin fuente citada en el handbook. Los agentes del 27/10 dicen «en moda lo normal es 6–7 %» (`handoff/2026-10-27-mote-livsstil-conversion.md`), también sin fuente. `paridad.py` usa 5–10 % («bandas de referencia», sin fuente). |
| Carrito → compra | 30–50 % | Del encargo. Lo más parecido en el handbook es Baymard: un 70,19 % de abandono medio de carrito (≈30 % de compra) y un 80,2 % en móvil (≈20 %) (`product/conversion-benchmarks.md`). |
| Pago empezado → compra | ~45–60 % | Del encargo. `paridad.py` usa 45–60 % para carrito → pago y 50–70 % para pago → compra, sin fuente. |
| Visita a tienda → compra | mediana 1,1 %, top 20 % 2,0 %, top 10 % 2,6 % | Littledata, 71 tiendas Shopify de moda (`product/conversion-benchmarks.md`, «la más sólida»). No es lo mismo que nuestra «visita», que es un lector expuesto a productos sin intención de compra. |
| Clic → compra | afiliado 0,5–1 % (moda ~0,6–0,7 %); compra en el artículo ~1–3 %; **objetivo Vio ≥ 2 %** | `product/conversion-benchmarks.md` (fiabilidad media-baja). |

[I] Comparo «abrieron un producto» con «vista de ficha» de una tienda, que es lo más parecido.

---

## 3. Careless (campaña 2, artículo 189, desde el 26/10)

### 3.1 Embudo por día [M] (`raw/sf_c2_<día>.json`, `raw/orders_c2.json`)

| Día | Visitas | Abrieron | % | Carrito | % s/abrieron | Fueron a pagar | % s/abrieron | Pedidos | Importe |
|---|---|---|---|---|---|---|---|---|---|
| 26/10 | 1 342 | 259 | 19,3 % | 6 | 2,3 % | 3 | 1,2 % | 0 | 0 |
| 27/10 | 802 | 182 | 22,7 % | 8 | 4,4 % | 6 | 3,3 % | 1 | 699 |
| 28/10 | 548 | 116 | 21,2 % | 2 | 1,7 % | 0 | 0 % | 0 | 0 |
| 29/10 | 314 | 79 | 25,2 % | 2 | 2,5 % | 1 | 1,3 % | 0 | 0 |
| 30/10–30/11 | 32 en total (1–8 por día) | 8 | | 0 | | 0 | | 0 | 0 |
| **Acumulado** | **3 051** | **649** | **21,3 %** | **18** | **2,8 %** | **11** | **1,7 %** | **1** | **699** |

- Al lado del embudo [M]: abrieron el checkout 6, fueron a Vipps 7. Resultado en Vipps: 1 pagado, 2 caducados (29/10)
  y 4 «abiertos». Los 4 abiertos son del 26–27/10, antes de que shopcart #109 emitiera el resultado; no se sabe si
  cancelaron o caducaron (`handoff`/journal 2026-11-06).
- Eventos [M] (`raw/fun_c2.json`): 20 777 impresiones, 863 clics (CTR 4,2 %), 20 `add_to_cart`, 6 `begin_checkout`.
- Los informes diarios en noruego (`~/vio-reportes/mote-livsstil/pdf/epost-*.json`) cuadran: dag 1 1 344 usuarios,
  341 clics, 2 til kassen, 0 kjøp; dag 2 800 / 247 / 3 / 1 kjøp.
- **Pruebas internas:** el colector ya resta los 9 navegadores de `internos.txt` (todos `[colector]`) y 20 de la copia
  de Replit. Del 23 al 29/10, las páginas de prueba de Replit contaron en la campaña 2; desde el 30/10 están en la
  campaña 1 (memoria `project-replit-pruebas-en-campana-careless`). Por artículo, la campaña 2 da 3 049 visitas en el
  `content_id` 189 y 2 sin artículo (`raw/sf_c2_by_content.json`): las pruebas restantes son residuales. [M]

### 3.2 Dónde se rompe [M + I]
- **Arriba funciona.** Un 21 % de quien ve productos abre uno, y el CTR por impresión es del 4,2 % (banda 2–6 %).
- **Abrir → carrito: 2,8 % (IC95 1,8–4,3).** Con una tasa real del 5 %, ver 18 carritos o menos en 649 pasa un 0,35 %
  de las veces; con un 6 %, un 0,01 %. **Es señal, no ruido.**
- **Pago → compra: 1 de 11.** Con una tasa real del 45 %, P(≤1) = 1,4 %; con un 30 %, 11 %. Es débil pero sospechoso.
- **Abrir → compra: 0,15 %**, por debajo incluso del enlace de afiliado (0,6 %). Con un 1 % real, ver 1 compra o
  menos pasa un 1,1 % de las veces; con un 0,6 %, un 10 %.
- Por producto [M] (`raw/sfp_c2.json`): la Vilde genser Brun (599 kr) se lleva 250 de las 649 aperturas y da 4 carritos
  y 3 pagos empezados, ninguno terminado. Cinco productos (Cassia Brun, las 3 tights, Vilde Burgunder) suman 172
  aperturas y 0 carritos. Lo único vendido son unas tights de 699 kr con **0 carritos**: se compraron con «Kjøp nå med
  Vipps» directo desde la ficha.
- Por bloque [M] (`raw/slots_c2.json`): el bloque 2 (Vilde Brun) se ve en 2 953 sesiones y saca 295 clics y 5 carritos.
  El bloque 4 (tights, 699 kr) es el único con compra.

### 3.3 Segmentos [M] (`raw/sf_c2_by_device.json`, `…by_source.json`, `bd_c2_*.json`, `ts_c2_*.json`)

| Segmento | Visitas | Abrieron | Fueron a pagar | Pedidos |
|---|---|---|---|---|
| Móvil | 2 218 | 541 (24 %) | 5 | 0 |
| Escritorio | 489 | 63 (13 %) | 4 | 0 |
| Tableta | 321 | 35 (11 %) | 0 | 0 |
| Navegador in-app | 22 | 10 | 2 | **1** |
| dagbladet.no | 1 709 | 353 (21 %) | 5 | 0 |
| Sin referrer («direct») | 1 308 | 280 (21 %) | 3 | 1 |
| google.com | 14 | 7 | 3 | 0 |

- iOS: 1 739 sesiones, 11 carritos, 1 compra. Android: 822 sesiones, 5 carritos, 0 compras.
- **Hora (Oslo):** el 26/10, el tráfico va de las 14 a las 21 h (un empujón de ~8 h, 0 pedidos). El 27–29/10 hay
  empujones de tarde-noche, de 19 a 23 h. El único pedido es del 27/10 a las 20:51.
- **SDK:** todo el empujón (26–29/10) fue con la 0.29.0. La 0.37.1 (30/10) y la 0.37.7 (4/11) llegaron cuando ya no
  había tráfico (journals del 27/10 y del 3/11). No se puede comparar entre versiones.
- **Botones:** `cta_click` existe desde el 29/10 (colector 89f2766). El 26–28/10 no hay datos de botones. El 29/10:
  65 aperturas desde la tarjeta, 33 «Se mer», 29 «Lukk», 2 «Legg i handlekurv» y 1 «Kjøp nå med Vipps» (`raw/cta_c2_2026-10-29.json`).
- UTM: ninguna (`bd_c2_utm_source.json`: el 100 % sale como «(unknown)»).

### 3.4 Ventaja comercial frente a careless.no
- [M, observado por los agentes el 27/10, no verificado hoy] En careless.no: **−15 % del Careless Club en la primera
  compra**, envío gratis desde 1 500 kr y outlet. En el artículo: precio completo, sin código, y el envío solo se veía en
  Vipps («Frakt: Velges i Vipps», SDK 0.29.0) (`handoff/2026-10-27-mote-livsstil-conversion.md`, journal 27/10).
- [M] Precios en el artículo, tomados de la foto del CDN de hoy (`raw/snapshot.json`): 599–1 499 kr, sin tachado.
  Envío: Helthjem 59 kr o Bring 79 kr.
- [I] Con prendas de 599–699 kr, el envío gratis desde 1 500 kr de careless.no tampoco se aplica a una compra de una
  pieza. **La desventaja real es el −15 %**: el artículo era unos 90–105 kr más caro por prenda que la tienda propia
  para un cliente nuevo.
- [M] Fallos que estaban en vivo durante el empujón (P0 del diagnóstico, sin arreglar entonces): talla XS
  preseleccionada (aviso «Få igjen» falso), barra sticky tapando las tallas en escritorio, Stripe/Klarna asomando
  mientras cargan los métodos y navegadores in-app de Dagbladet/Facebook con problemas de `localStorage` y un salto a
  Vipps lento (9 llamadas en serie).
- **Cruce ventaja × conversión [I]:** Careless es la campaña con **peor oferta relativa** (más cara que la tienda
  propia) y la de **peor conversión**. Además es ropa con talla, más cara y con más fricción en la ficha.

### 3.5 El pedido
- [M] **4129**: 27/10 a las 20:51, tights «Active flared tights u/søm – Svart», 699 kr, 1 unidad, Vipps, móvil
  (navegador in-app), entrada directa, bloque 4 (`raw/orders_c2.json`). Comprado con «Kjøp nå» sin pasar por el carrito.
- [Falta] Cuánto tardó entre ver el bloque y pagar: `/stats/recent` solo mira 24 h atrás y no hay lectura por evento
  más antigua (ver §7).

### 3.6 Lo que dice el publisher del artículo 189 [M] (`referencia/moteoglivsstil.db`, volcado del 28/10 18:10)
- 4 613 vistas en 7 días (en la práctica del 26 al 28/10), lectura media de 50 s, scroll del 57 %, rebote del 26,6 %.
- En el mismo periodo, Vio vio ~2 156 sesiones con productos (26/10 + 27/10 + 28/10 hasta las 18 h, de `ts_c2_*`).
- [I] Solo ~47 % de las vistas acaban en una sesión que ve productos. Las unidades no son iguales: vistas frente a
  sesiones.

---

## 4. Faves (campaña 4, artículo 192 «16 skjønnhetsfavoritter», desde el 4/11)

### 4.1 Embudo por día [M] (`raw/sf_c4_<día>.json`, `raw/orders_c4.json`)

| Día | Visitas | Abrieron | % | Carrito | % s/abrieron | Fueron a pagar | % s/abrieron | Sesiones con pedido | Pedidos | Importe |
|---|---|---|---|---|---|---|---|---|---|---|
| 04/11 | 2 | 1 | | 0 | | 0 | | 0 | 0 | 0 |
| 05/11 | 403 | 59 | 14,6 % | 8 | 13,6 % | 5 | 8,5 % | 4 | 8 | 2 946 |
| 08/11 | 322 | 41 | 12,7 % | 5 | 12,2 % | 2 | 4,9 % | 1 | 1 | 208 |
| 09/11 | 3 | 1 | | 1 | | 1 | | 1 | 1 | 399 |
| Resto (6, 11, 12, 27, 29/11) | 9 | 1 | | 0 | | 1 | | 0 | 0 | 0 |
| **Acumulado** | **736** | **102** | **13,9 %** | **14** | **13,7 %** | **9** | **8,8 %** | **6** | **10** | **3 553** |

- Resultado en Vipps [M]: 8 fueron a Vipps, 6 pagaron y 2 caducaron (una el 8/11 y otra el 11/11). Ningún cancelado.
- Eventos [M]: 5 851 impresiones, 124 clics (CTR 2,1 %, el más bajo de las tres), 18 `add_to_cart`.
- **Interno [M]:** el pedido 4133 (5/11, 416 kr) viene de un navegador marcado `internal=1` y no cuenta en ninguna
  lectura. Queda por confirmar con Michael (memoria `project-informe-faves-y-colector-compra-vacia`). Con él serían
  11 pedidos y 3 969 kr.
- Los informes en noruego (`pdf/faves/epost-*.json`) dicen «8 kjøp av 4 kjøpere, 2 946 kr» el 5/11, igual que el
  colector. **No hay JSON del día 1 (4/11).**

### 4.2 Por qué convierte [M + I]
- **Abrir → compra: 5,9 % (IC95 2,7–12,2)**, por encima del objetivo de Vio (≥ 2 %). **Visita → compra: 0,82 %**,
  cerca de la mediana de una tienda de moda (1,1 %) aunque el lector no llegaba a comprar.
- **Abrir → carrito: 13,7 %**, por encima de la banda. **Pago → compra: 67 %**, por encima de la referencia.
- **Botones [M]** (`raw/cta_c4.json`): las tarjetas de Faves llevan un botón que dice **«Legg i handlekurv»**. En
  realidad abre la ficha (`cta=open`). Lo usaron 29 sesiones y **las 6 sesiones compradoras pasaron por él**. Luego,
  en la ficha, «Legg i handlekurv» lo usaron 14 sesiones (5 compraron) y «Kjøp nå med Vipps» 4 (3 compraron).
  - [I] Esto puede ser autoselección: quien ya quiere comprar elige el botón de compra. No prueba que la etiqueta
    cause la compra. Pero en Boots pasa lo mismo (§5.2).
- **Precio [M]:** lo vendido va de 104 a 599 kr, con ticket medio de 355 kr (3 553 / 10). Según la foto de hoy, casi
  todos con un 25 % de tachado (p. ej. Courage Shower Foam 104, antes 139).
  - [I] El tachado de hoy puede no ser el del 5/11. El pedido 4136 del 5/11 pagó 104 kr por ese mismo producto, así que
    al menos ese precio ya estaba.
- **Repetición [M]** (journal 2026-11-05): un mismo comprador hizo 4 pedidos seguidos, un producto por checkout.
  10 pedidos salen de 6 sesiones compradoras. En ese journal, 5 compradores el 5/11 con el 4133 dentro.
- **Productos vendidos [M]** (`raw/sfp_c4.json`): Courage Shower Foam (3 sesiones con pedido, 5 unidades, 520 kr),
  Eyelash Serum (2, 674 kr), ANUA Mist (399), Saint Germain Perfume (599), Skin Restore Day Cream (524), Medicube Mask
  (389), Chiron Self Tan (149) y Anti-Redness Cleanser (299). El producto más abierto (HAAR Conditioner, 31 aperturas)
  no vendió.

### 4.3 Segmentos [M]

| Segmento | Visitas | Abrieron | Fueron a pagar | Sesiones con pedido |
|---|---|---|---|---|
| Móvil | 571 | 91 (16 %) | 8 | **6** |
| Escritorio | 99 | 7 | 1 | 0 |
| Tableta | 56 | 3 | 0 | 0 |
| dagbladet.no | 425 | 51 (12 %) | 3 | 2 |
| Sin referrer | 308 | 50 (16 %) | 5 | 4 |

- **SO [M]:** los 10 pedidos son de iOS. Por navegador: Safari 7 y «(unknown)» 3. Android: 211 sesiones y 0 pedidos.
- **Hora [M]:** el 5/11 el tráfico llega de las 19 a las 23 h, con 5 pedidos en la franja de las 20 h y 2 a las 23 h.
  El 8/11 llega de las 19 a las 22 h, con el pedido a las 22:23. Todos los pedidos van de las 19:49 a las 23:13 (Oslo).
- **Bloque [M]** (`raw/slots_c4.json`): venden bloques de toda la página, del 3 al 16. Cinco de los ocho bloques con
  venta están del 9 en adelante.
- **SDK:** Faves corrió con la 0.37.7, el bundle de Replit del 4/11 (journal 2026-11-25).

### 4.4 Ventaja comercial y el regalo
- [M] **Envío gratis** en el artículo (Posten Postkasse a 0 kr desde el 3/11 por la noche). En faves.no es gratis
  desde 800 kr (journal 2026-11-03). Con un ticket medio de 355 kr, **el artículo era más barato que la tienda propia
  en el envío** en prácticamente todos los pedidos [I]. Los precios con tachado salen del propio Woo de Faves.
  - [I] Probablemente los mismos que en faves.no. Sin verificar.
- [M] **El regalo gratis con código NO coincidió con el tráfico.**
  - El cupón `gratis_face_mask` se eligió en la campaña 4 el 18/11 a las 09:16 UTC (journal 2026-11-17).
  - Para aplicarse en la página hace falta la SDK ≥ 0.40.1, y la web real pasó de la 0.37.7 a la 0.41.1 el 25/11
    (journal 2026-11-26).
  - El cupón caducaba el 29/11.
  - Visitas de Faves del 25 al 29/11: 0, 0, 1, 0 y 1.
  - **Conclusión: el efecto del regalo es imposible de juzgar.** Los 10 pedidos son anteriores y sin regalo.
- **Cruce ventaja × conversión [I]:** Faves es la única campaña con ventaja clara frente a la tienda propia (envío
  gratis siempre) y la única que convierte. Coinciden también otras diferencias que no se pueden separar: productos
  baratos sin talla y belleza, no moda.

### 4.5 Los pedidos [M] (`raw/orders_c4.json`; hora de Oslo)
| Pedido | Hora | Importe | Unidades | Bloque | Entrada |
|---|---|---|---|---|---|
| 4134 | 05/11 19:49 | 208 | 2 | 3 | directa |
| 4135 | 05/11 20:04 | 149 | 1 | 7 | directa |
| 4136 | 05/11 20:49 | 104 | 1 | 3 | dagbladet.no |
| 4137 | 05/11 20:52 | 337 | 1 | 10 | directa |
| 4138 | 05/11 20:58 | 599 | 1 | 15 | directa |
| 4139 | 05/11 20:59 | 299 | 1 | 16 | directa |
| 4141 | 05/11 23:11 | 524 | 1 | 9 | directa |
| 4142 | 05/11 23:13 | 726 | 2 (2 productos) | 13 | directa |
| 4143 | 08/11 22:23 | 208 | 2 | 3 | directa |
| 4144 | 09/11 21:18 | 399 | 1 | 5 | directa |

Todos con Vipps y en móvil. [Falta] Cuánto tardó cada pedido entre la primera tarjeta y el pago (§7).

---

## 5. Boots (campaña 8, artículo 196 No7, desde el 25/11)

### 5.1 Embudo por día [M] (`raw/sf_c8_<día>.json`)

| Día | Visitas | Abrieron | % | Carrito | % s/abrieron | Abrieron la kasse (Kustom) | % s/abrieron | Pedidos | Importe |
|---|---|---|---|---|---|---|---|---|---|
| 25/11 | 907 | 128 | 14,1 % | 11 | 8,6 % | 11 | 8,6 % | 2 | 1 498,9 |
| 26/11 | 6 | 3 | | 2 | | 1 | | 0 | 0 |
| 27/11 | 124 | 15 | 12,1 % | 1 | 6,7 % | 1 | 6,7 % | 0 | 0 |
| 28/11 | 1 040 | 100 | 9,6 % | 5 | 5,0 % | 2 | 2,0 % | 1 | 1 749,5 |
| 29/11 | 430 | 41 | 9,5 % | 1 | 2,4 % | 1 | 2,4 % | 0 | 0 |
| 30/11 | 14 | 1 | | 0 | | 0 | | 0 | 0 |
| **Acumulado** | **2 499** | **287** | **11,5 %** | **20** | **7,0 %** | **16** | **5,6 %** | **3** | **3 248,4** |

- Eventos [M]: 8 332 impresiones, 509 clics, 34 `add_to_cart`, 23 `begin_checkout` (`raw/fun_c8.json`).
- **Kustom no emite resultado de pago**: `payment_outcomes` sale todo a 0. Dentro del widget no vemos nada.
- **25/11 visto desde fuera de Vio** (journals 2026-11-26 y 2026-11-27):
  - 500 000 exposiciones (dato de Aller) → 2 755 abrieron el artículo (rastreador de Replit, 0,55 %) → 907 vieron
    productos (33 %) → 128 abrieron uno → 11 carritos → 11 kasse → 2 compras.
  - Permanencia según Replit: mediana de 4,5 s; el 64 % se queda menos de 10 s.
- **Pruebas internas:** el 26/11 hubo 22 visitas de prueba fuera de las cifras. La corrección del 27/11 añadió el
  filtro `internal=1`, y este informe ya lo usa.

### 5.2 Dónde se rompe [M + I]
- **Antes de los productos.** Solo el 33 % de quien abre el artículo llega a ver productos (25/11). En móvil 4G, la
  primera tarjeta salía a los 10,2 s con la 0.37.7 y a los 6,3 s con la 0.42.0, mientras la mitad de los lectores se
  va antes de 4,5 s (journals 2026-11-25 y 2026-11-26).
- **Abrir → carrito: 7,0 % (IC95 4,6–10,5):** dentro de la banda.
- **Kasse → compra: 3 de 16 = 19 % (IC95 7–43).** Con un 45 % real, P(≤3) = 2,8 %; con un 30 %, 25 %.
  **Es la pérdida relativa más clara de Boots.**
- **Abandonos en la kasse del 25/11 [M]:** de los 9 que no pagaron, 3 llevaban menos de 399 kr (179, 184 y 299), 4
  llevaban 599 y 2 llevaban 1 798 (journal 2026-11-27).
- **Permanencia [M]** (25/11, del primer bloque visto al último evento): de las 443 visitas de menos de 10 s salen
  7 aperturas, 0 carritos y 0 compras. Las 2 compras salen de las 27 visitas de más de 3 minutos.
- **Bloque [M]** (`raw/slots_c8.json`): el carrusel de arriba (bloque 1) se lleva 337 de 509 clics y 13 de 34
  carritos, pero ningún pedido. Los pedidos salen de los bloques 5 (Ultimate Julekalender 1 749,5), 6 (25 Days
  599,50) y 24 (Lift & Luminate 899,40). Los Good Intent sueltos (bloques 14–19) apenas se abren.
- **Botones [M]** (`raw/cta_c8.json`): «Kjøp her» en la tarjeta lo usaron 42 sesiones, **3 compraron (todas las
  compradoras)**. «Se mer» lo usaron 35 sesiones y 0 compraron. En la ficha, «Legg i handlekurv» 20 sesiones (2 con
  compra) y «Kjøp nå» 10 (2 con compra).

### 5.3 Segmentos [M]

| Segmento | Visitas | Abrieron | Kasse | Pedidos |
|---|---|---|---|---|
| Móvil | 1 967 | 235 (12 %) | 14 | **3** |
| Escritorio | 269 | 29 | 2 | 0 |
| Tableta | 161 | 12 | 0 | 0 |
| In-app | 95 | 11 | 0 | 0 |
| dagbladet.no | 1 474 | 159 (11 %) | 10 | **3** |
| Sin referrer | 1 019 | 125 (12 %) | 5 | 0 |

- Por SO: iOS 1 324 sesiones y 2 pedidos; Android 904 y 1.
- **Hora [M]:** el 25/11 el tráfico va de las 15 a las 23 h y los 2 pedidos son a las 23:12 y 23:15. El 28/11 hay
  tráfico todo el día (pico de 473 sesiones entre las 18 y las 20 h) y el pedido es a las 23:28. El 29/11 el tráfico
  es diurno y no hay pedidos.
- **SDK [M]** (journal 2026-11-27):
  - 25/11: la 0.37.7 hasta las 18:08 de Oslo (288 lectores) y la 0.41.1 después (621). Los 2 pedidos son de la 0.41.1.
  - La 0.42.0 llega a la web real el 26/11 a las 15:00 UTC.
  - El 28/11, versión sin comprobar (0.42.0 o 0.43.0).
  - No hay embudo por versión en el colector: `sdk_version` no es una dimensión de `breakdown`.

### 5.4 Ventaja comercial frente a boots.no
- [M] **Precio idéntico a boots.no** en los 18 productos (revisión del 25/11 a las 12:25 UTC, journal 2026-11-25).
  Las ofertas (−40 % y −50 % en calendarios y colecciones) son las del feed y también están en boots.no.
- [M] **Envío:**
  - En boots.no: Klikk & Hent gratis; buzón 19 kr, punto de recogida 49 kr y domicilio 89 kr, gratis para miembros
    desde 399 kr.
  - En el artículo: las tarjetas decían «Gratis frakt» hasta el 25/11 por la tarde (el envío de Vio pasó a 1 kr a las
    15:08 UTC; desde la 0.40.2/0.41.1 se lee «Beregnes ved kasse»).
  - El Shipping Assistant de Boots en Kustom cobró 49 kr en el 4146 (599,50) y 0 kr en el 4147 (899,40).
- **Cruce [I]:** sin ventaja de precio y con un envío que en la kasse puede costar más de lo que se anunciaba (y más
  que en boots.no para un miembro), la kasse es donde cae Boots. No se puede probar: no vemos dentro de Kustom.

### 5.5 Los pedidos [M] (`raw/orders_c8.json`; hora de Oslo)
| Pedido | Hora | Producto | Importe | Bloque | Entrada |
|---|---|---|---|---|---|
| 4146 | 25/11 23:12 | 25 Days Of Beauty Julekalender (−50 %) | 599,50 (+49 de envío) | 6 | dagbladet.no |
| 4147 | 25/11 23:15 | Lift & Luminate Collection (−40 %) | 899,40 (envío 0) | 24 | payments.klarna.com (vuelta de Klarna; la entrada original se perdió) |
| 4148 | 28/11 23:28 | Ultimate Beauty Julekalender (−50 %) | 1 749,50 | 5 | dagbladet.no |

- Tiempo hasta comprar [M, solo el 25/11]: las 2 compras llegaron a los 6 y a los 22 minutos de ver el primer bloque.
  En el 4147, la cantidad bajó de 2 a 1.

---

## 6. Lo común a los 14 pedidos [M] y lo que sugiere [I]
- **Los 14 son de móvil** (`raw/orders_c*.json`). Escritorio (857 visitas) y tableta (538) suman 1 395 visitas y 0 pedidos en las tres campañas.
- **Los 14 se hicieron entre las 19:49 y las 23:28 de Oslo.** El tráfico diurno (Careless el 26/10, de 14 a 19 h;
  Boots el 28–29/11 por el día) no produjo ningún pedido.
  - [I] Compra quien lee con calma por la noche. Coincide con que las compras de Boots salen de los que se quedan
    más de 3 minutos.
- **13 de 14 son de un solo producto.** No hay cestas grandes: ticket medio de 536 kr (7 500 / 14).
- **Todos los compradores de Faves y de Boots usaron el botón de la tarjeta con verbo de compra** («Legg i handlekurv»
  o «Kjøp her»). [I] Puede ser autoselección.
- **dagbladet.no frente a sin referrer:**
  - Careless: el único pedido entró sin referrer.
  - Faves: 2 con Dagbladet y 4 sin referrer.
  - Boots: 3 con Dagbladet y 0 sin referrer.
  - No hay patrón estable. [I] «Sin referrer» mezcla apps (la de Dagbladet, Facebook) y enlaces directos; sin UTM no
    se puede separar.

---

## 7. Lagunas de medida y qué hipótesis no se pueden juzgar

| Laguna | Efecto | Hipótesis que deja sin juzgar |
|---|---|---|
| No llega `session_start`: Replit pasa su `ml_analytics_sid` y la SDK no emite el evento (memoria `project-sdk-session-start-con-sesion-del-host`). Además, Replit descarta todo evento sin bloque salvo `purchase`, `begin_checkout`, `add_to_cart`, `remove_from_cart` y `sdk_error` (journal 2026-11-26). | Nuestra «visita» empieza al ver el primer bloque. No sabemos cuántos abren el artículo. | Si la carga lenta (antes de las tarjetas) es la mayor fuga. Solo medido el 25/11 con el rastreador de Replit (33 %) y con el volcado del publisher del 28/10 para Careless (~47 %). |
| Sin `utm_*` en ningún enlace (`bd_c*_utm_source.json`: el 100 % sale «(unknown)»). | No se distingue teaser de portada, app de Dagbladet, newsletter ni redes. | Qué empujón de Aller trae compradores; si el tráfico de app (in-app, «(unknown)») convierte distinto. |
| Kustom no emite eventos internos ni resultado de pago. | Sabemos que 16 abrieron la kasse y 3 pagaron; nada del medio. | Si la caída de Boots es por el envío, el formulario de dirección, el medio de pago o los errores. |
| Vipps: resultado por pago (pagado, cancelado, caducado) solo desde el 27/10 (shopcart #109); nada de los pasos dentro de Vipps. | 4 pagos de Careless del 26–27/10 sin resultado. | Si en Careless se abandona al ver el envío en Vipps Express (el envío no se mostraba antes). |
| `/stats/recent` solo mira 24 h atrás y no hay otra lectura por evento con el token. | No puedo reconstruir la línea de tiempo de cada pedido de Careless y Faves, ni el valor de los carritos abandonados. | En qué paso tardaron los pedidos de Careless y Faves; si los abandonos de Careless/Faves tenían envío por encima del umbral. **Dato que falta** (necesita una consulta directa a ClickHouse, fuera de lo permitido aquí). |
| `cta_click` solo desde el 29/10. | Sin datos de botones para el 75 % del tráfico de Careless (26–28/10). | Si la talla XS preseleccionada o la barra sticky frenaron el «Legg i handlekurv» de Careless. |
| Los `select_item` de los bloques de Replit en Boots llegan sin producto (nombre vacío, precio 0; journal 2026-11-26). | El embudo por producto de Boots en «abrieron» está incompleto. | Qué productos del carrusel atraen y no cierran. |
| No hay embudo por versión de SDK (`sdk_version` no es dimensión de `breakdown`), y el `view` de Replit no lleva versión. | No se puede separar el efecto de la 0.41/0.42 del efecto de la hora. | Si la SDK más rápida aumentó la proporción de lectores que ven productos (25/11: 25–30 % por la tarde y 44–45 % por la noche, sin poder separarlo). |
| Precios de la competencia (careless.no club, faves.no, boots.no) observados una vez y no en cada día del empujón. La foto del CDN es de hoy, con precios de Black Week. | La «ventaja comercial» por día es aproximada. | Si un cambio de precio en la tienda propia durante el empujón explica algo. |
| Faves: el pedido 4133, con navegador marcado como interno, sin confirmar. | ±1 pedido y 416 kr. | — |
| El regalo de Faves activo (18/11 en la campaña; desde el 25/11 en la página) sin tráfico. | 0 exposiciones reales. | **El efecto del regalo es imposible de juzgar.** |
| Mixpanel no consultado (el conector necesita autorización). Según la memoria, prod no tiene datos útiles. | — | — |

---

## 8. Volumen: ¿se puede afirmar algo?

Probabilidades de Poisson y binomiales, calculadas por mí (`stats.py`) [I sobre datos M]:

| Afirmación | Cálculo | Lectura |
|---|---|---|
| Careless convierte por debajo de lo normal (abrir → compra) | 1 compra en 649 sesiones que abrieron. Con un 1 % real, P(≤1) = 1,1 %; con un 2 %, ≈0; con el 0,6 % del afiliado, 10 % | **Sí, con bastante seguridad**: está por debajo incluso del enlace de afiliado. |
| Careless pierde en ficha → carrito | 18 de 649. Con un 5 % real, P(≤18) = 0,35 % | **Sí.** |
| Careless pierde en el pago | 1 de 11. Con un 45 % real, P = 1,4 %; con un 30 %, 11 % | Indicio, no prueba. |
| Faves convierte bien | 6 de 102. IC95 2,7–12,2 % | **Sí, por encima del 2 %**, aunque con solo 6 sesiones compradoras y dos noches de tráfico. |
| Boots está por debajo del objetivo de Vio (≥ 2 %) | 3 de 287. Con un 2 % real, P(≤3) = 18 %; con un 3 %, 2,8 % | No se puede decir que esté por debajo del 2 %. Sí que no llega al 3 %. Compatible con un 1 %. |
| Boots pierde en la kasse | 3 de 16. Con un 45 % real, P = 2,8 %; con un 30 %, 25 % | Indicio fuerte frente al 45 %, no frente al 30 %. |
| Las tres juntas | 10 de 1 038. IC95 0,52–1,76 %. Con un 2 % real, P(≤10) = 0,7 %; con un 1 %, 54 % | **El canal en conjunto convierte en torno al 1 % de quien abre un producto, no al 2 %.** Faves sube la media y Careless la hunde. |
| Visita → compra frente a la mediana de una tienda (1,1 %) | 10 de 6 286 = 0,16 % | Muy por debajo, pero la comparación no es justa: nuestra «visita» es un lector expuesto, no un visitante de tienda. |

- **Volumen por campaña:** 2–3 noches con tráfico real cada una (Careless 26–29/10, Faves 5/11 y 8/11, Boots 25/11
  y 28–29/11). El resto de días tiene 0–14 visitas.
- [I] **Ningún artículo tiene tráfico sostenido:** todo depende de que Aller empuje. El propio handoff del 27/10 pedía
  7–14 días y otro empujón para juzgar Careless, y Careless no volvió a tener tráfico después del 29/10.

---

## 9. Lectura frente a la hipótesis de Angelo («no sale del artículo y es rápido»)
- **«Es rápido»:**
  - [M para Boots] No lo es en la parte alta. En móvil 4G, las tarjetas tardaban 10,2 s (0.37.7) o 6,3 s (0.42.0),
    y la mitad de los lectores se va antes de 4,5 s. Solo el 33 % de quien abre el artículo llega a ver productos.
  - [I] Careless y Faves usaban el mismo Replit con SDK más antiguas (0.29.0 y 0.37.7): lo probable es que fuera igual
    o peor. Sin medida directa.
- **«No sale del artículo»:**
  - [M] Cierto para Boots, con Kustom embebido. Aun así, su kasse convierte el 19 %.
  - [M] Con Vipps, el comprador salta a la app de Vipps y vuelve. Careless (Vipps) convierte el 9 % del pago y Faves
    (Vipps) el 67 %.
  - [I] **El medio de pago no explica la diferencia: lo que separa a Faves de Careless es la oferta** (envío gratis
    frente a −15 % en la tienda propia), **el precio** (355 kr de ticket frente a 599–1 499 kr) y **la fricción de la
    talla**.
- [I] **Dónde mirar primero, por orden:**
  1. **Oferta propia del lector**, igual o mejor que la de la tienda de la marca. Es lo único que Faves tenía y las otras no.
  2. **Que el envío se vea antes de la kasse y coincida con lo anunciado** (Boots: «Gratis frakt» frente a 49 kr).
  3. **Instrumentar Kustom y el envío en Vipps** para dejar de adivinar en el paso que más pierde.
  4. **UTM y el `session_start`** para medir la entrada.
  5. **Empujones de tarde-noche y móvil**, que es donde caen los 14 pedidos.
