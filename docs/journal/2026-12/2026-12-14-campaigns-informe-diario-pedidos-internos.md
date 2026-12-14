---
date: 2026-12-14
session: "Informe diario: los pedidos que analytics no cuenta pasan a ser venta; vistas y botones aclarados"
participants: [angelo, claude]
status: live
---

# Informe diario: pedidos que analytics no cuenta, vistas y botones

## Goal

Angelo revisó el primer informe diario de la plataforma de la campaña 10 (artículo 202, 13/12) y dijo que algo no
cuadraba. Lo encontrado:

- El informe decía 0 pedidos, y Commerce tenía 3 pedidos pagados (498 kr) de un comprador real. A esa persona el equipo
  le pasó el enlace del artículo con la marca de prueba (`vio_internal`, ADR-0041), así que analytics la trató como
  nuestra y dejó sus pedidos fuera de todo.
- Angelo: «es una venta y hay dinero de por medio»; «esos pedidos deben ser visibles y los números deben calzar con esos
  3 pedidos».
- Además, el punto 3 llamaba «produktvisninger» a vistas de bloques y vídeos.
- El punto 8 contradecía al 4 y dejaba sin traducir el swipe del carrusel.

## Done

- [vio-campaigns-microservice#81](https://github.com/vio-live/vio-campaigns-microservice/pull/81) (develop) y
  [#82](https://github.com/vio-live/vio-campaigns-microservice/pull/82) (release a main). Los pedidos pagados que Commerce
  atribuye a la campaña y el colector no cuenta pasan a ser venta:
  - entran en kjøp, kjøpere y salg del día, en el «mot i går» y en «hittil»;
  - entran en cada producto, solo las líneas pagadas: el regalo a 0 no es compra de ese producto;
  - visitas y clics siguen siendo los de analytics;
  - una línea bajo el punto 7 dice cuántos son y por qué.
- **Cómo se calcula.** Commerce: `order` / `order_item` de la campaña y la surface, en días de Oslo.
  - Sin borrados ni `test_origen`.
  - Líneas activas a precio cobrado × cantidad, sin envío.
  - Compradores por `buyer_ref`.

  A eso se le restan los ids de `/v1/stats/campaigns/:id/orders` del colector, leído hasta el día siguiente. Si alguna
  lectura falla, o el colector llega a su tope de 500, sale el informe solo con analytics.
- **Punto 3:** «visninger av produktblokker og videoer». El pie dice qué es una vista, y una nota bajo la tabla de
  productos explica por qué suma más.
- **Punto 8:** sin las filas de «abrir producto», que ya están en el 4; `carousel_swipe` sale como «Bladde i karusellen».
- **Comprobado:**
  - La consulta del adaptador, ejecutada solo lectura en prod para el 13/12, da 3 pedidos de 1 comprador
    (224 + 149 + 125 = 498, el regalo a 0).
  - El informe del 13/12, generado en local con las lecturas reales: 3 kjøp, 1 kjøper, 498 kr, snittordre 166 kr, y los
    3 productos con 1 pedido cada uno.
  - Pasan los 81 tests del informe.
  - En los otros informes encendidos en prod (campañas 5 y 8), los pedidos que analytics no cuenta están cancelados,
    reembolsados o son de prueba: no se suma nada.
- **Despliegues:**
  - #81 mergeada a develop (63fa488): QA en la imagen 101, el pod arranca y la consulta corre contra la base de QA.
  - #82 mergeada a main (9de9b02): prod en la imagen 102, el pod arranca limpio.
- **Verificado en prod** con «Preview PDF» del dashboard para el 13/12 de la campaña 10:
  - punto 7: 3 kjøp, 1 kjøper, 498 kr, snittordre 166 kr, 2,1 % de conversión, y la línea «Inkludert over: 3 betalte
    ordrer (498 kr)…»;
  - punto 5: los tres productos con 1 pedido cada uno (125, 149 y 224 kr);
  - punto 8: empieza por «Bladde i karusellen».

## Decisions

- **Un pedido pagado que Commerce atribuye a la campaña es venta en el informe**, aunque el navegador estuviera marcado
  como interno. Se suma con una línea que lo dice; nunca se reescriben los datos del colector.
- **El punto 3 se queda con 3 068**, la cifra del dashboard. Se cambió la etiqueta, no el número: la suma por producto
  (5 768) no es el total.
- **Bots: no se tocan en el informe.** Es la definición del colector para todos los informes y el dashboard.
- **Consecuencia para el equipo:** una compra de prueba del equipo en prod, desde un navegador marcado, cuenta como venta
  en el informe de su campaña si no se cancela, se reembolsa o se marca `test_origen` en Commerce.
- **Enlaces a compradores reales:** van sin la marca interna (Angelo: «lo enviaremos normal»).

## Blockers

- 5 tests del chart de Helm (`chart-*.spec.ts`) ya fallan en develop. Se cambió el horario de QA el 7/12 y el `.tgz`
  quedó desfasado el 10 y 11/12. No se tocan aquí; está apuntado como tarea aparte.

## Next session

- El informe del 15/12 a las 06:00 UTC: «hittil» con los 3 pedidos, ahora desde el colector (sin la línea «Inkludert over»).
- La nota a Michael con la corrección del 13/12 la revisa Angelo antes de enviarse.

## Tarde: el comprador, desmarcado en los datos del colector

> [claude, 2026-12-14] El dashboard de la campaña 10 seguía dando 0 pedidos y 0 % de conversión el 13/12: el embudo,
> «Over time» y «Articles» leen del colector, que no cuenta nada de un navegador marcado (ADR-0041 §5). Angelo
> decidió corregir el dato, no la regla («metelo en la data»). Esto sustituye la decisión de la mañana de no
> reescribir nunca los datos del colector, para este caso.

- **El navegador:** uno solo, encontrado por los checkouts de los `order_paid` de 4154–4156 (sus 3 `add_payment_info`).
  Tenía 99 eventos, todos `internal = 1`: 66 del 13/12 (1 visita, 23:41–23:54 Oslo) y 33 del 14/12 (1 visita, volvió).
  No estaba en la lista manual `internal_browsers`. Ninguno de sus eventos traía `vio_internal` en la URL: la marca
  venía de antes (el SDK la guarda en `localStorage`).
- **El cambio:** en `vio_production.events` (VM `vio-analytics-ch`, `79.76.61.149`),
  `ALTER TABLE events UPDATE internal = 0 WHERE client_app_id = 1 AND anon_id = <ese navegador> AND internal = 1`
  con `mutations_sync = 2`. Mutación cerrada (`is_done 1`, `parts_to_do 0`, sin fallo); 99 filas pasan a `internal 0`; total
  de la tabla igual (206 950). Antes hubo un ensayo en seco con el mismo script, que solo imprime conteos.
- **Copia previa:** `/home/ubuntu/backups/events-comprador-4154-4156-antes-de-desmarcar-20261214.jsonl` en esa VM
  (99 líneas, md5 `61cc143f4e193908333ad5ea3a8570a0`, permisos 600). Para deshacer basta con el `UPDATE` inverso.
- **Después, colector 13/12:** 1 042 visitas, 48 con clic, 2 a pago, 1 con pedido; 3 compras, 498 kr, 1 sesión
  compradora; `/orders` devuelve 4154–4156. El dashboard lo enseña en el embudo (Ordered 1, 0,1 % de las visitas),
  en Vipps (1 pagado) y en Articles (3 pedidos, 498 kr).
- **El informe diario no los cuenta dos veces:** `notCountedOf` solo suma los pedidos de Commerce que el colector no
  conoce; ahora los conoce, así que la línea «Inkludert over…» deja de salir y las cifras vienen del colector. El
  informe del 13/12 ya enviado decía 1 041 visitas; los datos dicen ahora 1 042.
- **Lo que queda abierto:**
  - El navegador sigue marcado en el propio teléfono del comprador: si vuelve, sus visitas nuevas no contarán.
  - Ese día hubo 66 navegadores marcados en la campaña 10, y el 14/12 hay 18. Algunos llegan desde dagbladet.no
    (6 el 13/12) o desde Facebook (5 el 14/12). Solo 3–4 por día traen la marca en la URL. Probablemente son
    teléfonos del equipo: sin consentimiento el `anon_id` cambia en cada carga, pero la marca se queda. No está
    comprobado, y no se ha tocado.
