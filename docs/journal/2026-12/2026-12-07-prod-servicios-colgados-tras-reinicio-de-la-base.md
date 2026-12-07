---
date: 2026-12-07
session: "Producción: productos sin salir 30 h por un reinicio de la base; arreglo, guarda y avisos"
participants: [angelo, claude]
status: live
---

# Producción: productos sin salir 30 h por un reinicio de la base

## Goal
Angelo: «puedes revisar por qué los productos en los artículos de prod ya no se muestran?» y, con el diagnóstico
delante, «arréglalo todo y también haz lo que sea necesario para que no vuelva a pasar o nos enteremos».

## Done
- **Causa:** Azure reinició el MySQL de producción el domingo 6/12 a las ~02:00 UTC (volvió a las 02:02:37).
  `campaigns` y `api` no reconectaron y quedaron colgados sin dar error. Detalle y evidencia en la
  [lección](../../lessons/servicio-vivo-pero-colgado-tras-reinicio-de-la-base.md).
- **Arreglo (con el OK de Angelo, misma imagen en todos):** reinicio de `campaigns` (08:23 UTC) y `api` (08:39);
  después `payment-processors`, `orders`, `users`, `base-api` (08:48–08:52) y `tracking` (08:56), que nadie pudo
  confirmar contra la base pod por pod. Antes de cada uno se comprobó que la etiqueta `latest` del registro era el
  digest que ya corría.
- **Verificado después:** configuración de la SDK en 0,5 s; productos por GraphQL en ~150 ms; métodos de pago de los
  cinco canales; carrito y checkout responden; snapshot del CDN regenerado a las 08:40:25; la ruta de Replit
  `/api/vio/article-products` responde 200 con 16 productos y el artículo de Aller los pinta.
- **Informe diario de Boots:** lanzado a mano; salió el del 6/12 (campaña 8, 2 destinatarios). El del 5/12 no se
  puede reenviar por esa vía (la ruta manda solo el de ayer).
- **Guarda `vio-guard`** instalada en producción, probada antes en QA (cuatro casos) y retirada de QA:
  [qué es y cómo se opera](../../infrastructure/guarda-de-produccion.md).
- **Avisos por correo desde Azure:** `mysql-prod-sc-reinicio` (la base se reinició) y el grupo `vio-prod-avisos`
  (tarea programada fallida, réplicas de menos, pod en bucle, guarda sin pasar). La regla de tareas fallidas,
  evaluada sobre las métricas de esta mañana, habría saltado a las 06:25 UTC del 6/12.
- **Playbook** para cuando llegue uno de esos avisos:
  [reinicio de la base de producción](../../playbooks/reinicio-de-la-base-de-produccion.md).
- Coordinado con la sesión «Vio Shopify», que llegó a la misma causa por `api` (promociones de Villoid sin aplicar)
  y desplegó campaigns#63 a producción a las 09:01 UTC.

## Decisions
- Tras un reinicio de la base se reinicia todo lo que la usa, sin esperar a ver quién falla (lo hace la guarda).
- La guarda no reinicia nada si la base no le contesta: reiniciar no arregla una base caída.
- Los avisos van al grupo de acción que ya existía para la base (`ag-vio-commerce-staging`), no a Slack.

## Blockers
- **Causa de fondo sin tocar:** el conector `mysql2` 1.5.2 de los 13 servicios. Actualizarlo es un cambio en todos y
  pide su propia pasada por QA.
  > [claude, 2026-12-07] Hecho en QA esa misma tarde, con la causa demostrada:
  > [conector de MySQL nuevo en QA](2026-12-07-kernel-conector-mysql-en-qa.md). Producción sigue pendiente.
- **Un pod colgado de varios** no lo ve la guarda (pregunta al servicio, no a cada pod). Lo cubriría una
  comprobación dentro de cada proceso, en el kernel.
- La guarda entra a la base con el usuario administrador del backup para leer un contador.
- El sitio de Replit dio 522 en sus propias fotos y 404 en `/api/products/category/` mientras Angelo miraba: son
  rutas de su servidor, no nuestras. Las fotos respondían 200 al probarlas después.

## Next session
- Decidir con Angelo: actualizar el conector de MySQL (kernel y servicios), y la comprobación por proceso.
- Proponer a Replit que su ruta de productos sirva la última respuesta buena cuando la nuestra no contesta.
- Un segundo destinatario en el grupo de avisos.
