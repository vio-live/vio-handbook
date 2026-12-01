---
title: "Lesson: un mensaje del bus no puede durar más que su bloqueo"
last-updated: 2026-11-30
owner: angelo
status: live
---

# Lección: un mensaje del bus no puede durar más que su bloqueo

## Qué nos costó

El 30/11, en QA, Alan importó el feed de Boots: 4.002 productos. `products` copia las imágenes de una cuenta con un
mensaje `consolidate-images-user`, y ese mensaje copiaba **el catálogo entero**, producto a producto, durante horas.

- El consumidor se suscribe con las opciones por defecto del SDK de Azure (`receiver.subscribe({ processMessage,
  processError })`), y el bloqueo del mensaje solo se renueva unos 5 minutos.
- Al caducar, Service Bus volvió a entregar el mismo mensaje. **Conserva su número de orden**, así que pasa por
  delante de los mensajes nuevos: en los logs, dos entregas de la misma cuenta cada ~14 minutos durante tres horas.
- El manejador de la DLQ **devuelve a la cola todo lo que le llega**, así que el bucle no tenía fin.
- **El resultado:**
  - la copia de otra cuenta, encolada a las 18:00, no había empezado una hora después;
  - Kondomeriet también tenía una copia atascada;
  - las vueltas a la vez sobre la misma cuenta bajaron la copia de ~28 a ~9 productos por minuto.

Nada daba error. Desde fuera solo se veía «las imágenes siguen en la tienda».

Arreglo: [products#74](https://github.com/vio-live/vio-products-microservice/pull/74) en QA y
[#75](https://github.com/vio-live/vio-products-microservice/pull/75) en prod. Cada mensaje copia un lote de 25 en orden
de id y encola el siguiente desde el último. Detalle en el
[journal de la guardia del 30/11](../journal/2026-11/2026-11-30-seguimiento-alan.md).

## La regla

**Un mensaje del bus hace un trabajo corto, de minutos.** Si el trabajo es grande, se parte:
- cada mensaje hace un lote;
- encola el siguiente con un cursor (un id, un offset);
- al reencolarlo va al final de la cola, así que los demás trabajos tienen su turno.

Avanzar por un cursor, y no «lo que quede pendiente», hace que sea una sola pasada: un elemento que falla siempre se
queda atrás en vez de volver en cada lote.

Subir `maxAutoLockRenewalDurationInMs` a horas no lo arregla: el mensaje sigue ocupando el consumidor todo ese tiempo
y los demás esperan.

## Señales

- El mismo mensaje se recibe varias veces, cada pocos minutos, con el mismo cuerpo.
- Un trabajo se ralentiza con el tiempo, sin carga nueva (son varias vueltas a la vez sobre lo mismo).
- Trabajos de otros usuarios encolados después no empiezan.
- `Original DLQ message marked as completed` en los logs: algo ha pasado por la DLQ y ha vuelto a la cola.

## Pendiente

- ~~El manejador de la DLQ que reencola todo sigue así en `products` y en `orders`.~~
  > [claude, 2026-12-01] Hecho y en QA, no en prod: la cuenta viaja en el mensaje (`metadata.dlqRequeues`) y a la
  > tercera vuelta se descarta con un error en el log
  > ([products#76](https://github.com/vio-live/vio-products-microservice/pull/76),
  > [orders#55](https://github.com/vio-live/vio-orders-microservice/pull/55)). En `products` el mismo PR quita un
  > segundo consumidor por pod (el servicio estaba en los `providers` de dos módulos), que pedía cada copia de
  > imágenes dos veces por pod. Journal: `2026-12-01-shopify-villoid-permiso-y-colas`.
- Revisar los demás `consolidate-*` y trabajos por usuario o por catálogo de los microservicios con el mismo
  criterio.
