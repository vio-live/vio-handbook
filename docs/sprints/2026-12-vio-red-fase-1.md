---
date: 2026-12-15
session: Vio Red — plan de construcción de la fase 1 con un equipo de agentes
participants: [angelo, claude]
status: draft
---

# Vio Red: plan de construcción de la fase 1

Vio Red es la red de afiliados de Vio, en el mismo terreno que Adtraction.

**Cómo funciona.** Un publisher, Aller el primero, pone enlaces a marcas de Vio en sus artículos. El lector compra en la tienda de la marca. Vio atribuye la venta, cobra la comisión a la marca y paga al publisher. Esto se suma a la compra dentro del artículo, que ya existe.

Este documento es el plan técnico de la fase 1, que es el piloto, y explica cómo construirla con agentes en piloto automático.

## 1. De dónde partimos (verificado el 15/12)

| Pieza | Hoy | Dónde |
|---|---|---|
| Plugin de Woo | Registra los webhooks `Vio order.created` y `Vio order.updated`, así que todos los pedidos de la tienda llegan a Commerce. | `vio-woocommerce-sync` 1.0.2, `includes/class-plugin.php` |
| Commerce con pedidos de Woo | Procesa solo los pedidos de Vio. Las ventas propias de la tienda se ignoran a propósito. | `extensions`: `src/modules/woo/providers/woo.service.ts`; test `woo-pedidos-ajenos.unit.spec.ts` |
| App de Shopify | Escucha `orders/fulfilled`, `fulfillments/update`, `orders/cancelled` y `refunds/create`, pero **no** `orders/create`. Ya tiene `read_orders`, así que las marcas no tienen que aprobar permisos nuevos. | `vio-sync`, `shopify.app.*.toml`. Las apps de cliente van en la rama `custom/client-app` (playbook [`shopify-app-custom-por-cliente`](../playbooks/shopify-app-custom-por-cliente.md)). |
| Colector | Recibe los eventos del SDK, los guarda en ClickHouse y da estadísticas por campaña. | `vio-analytics` (events.vio.live) |
| Campañas | Marcas, canales, campañas e informe diario. | `vio-campaigns-microservice` |
| Panel de la marca | Dashboard del seller. | `webapp-vio-commerce` (Next, Vercel) |
| Devoluciones | Ya llegan: `refunds/create` en Shopify y `order.updated` con reembolsos en Woo. Hoy solo se usan para pedidos de Vio. | `extensions` |

`read_orders` de Shopify solo ve los últimos 60 días (lección `shopify-read-orders-ventana-60-dias`).

## 2. Cómo funciona una venta por enlace

```mermaid
sequenceDiagram
  participant R as Redactor (publisher)
  participant L as Lector
  participant E as Vio (enlaces)
  participant T as Tienda de la marca
  participant X as Vio (Commerce)
  R->>E: crea el enlace en el panel
  L->>E: clic en el artículo
  E->>E: registra el clic (click id)
  E->>L: 302 a la tienda con vio_click=<id>
  L->>T: compra (en la misma visita o días después)
  T->>X: pedido nuevo (webhook de la app o del plugin)
  X->>X: ¿trae vio_click? Si lo trae, es venta de la red y queda pendiente
  T->>X: devolución: la venta baja o se anula
  X->>X: pasado el plazo queda aprobada; a fin de mes se liquida
```

No se instala nada nuevo en la tienda: el pedido llega por la app o el plugin que ya tiene.

Reglas de atribución, que se fijan en el diseño (W1). La propuesta:

- **Último clic.** Cuenta el último clic de Vio Red dentro de la ventana de atribución, que proponemos de 30 días.
- **Compra dentro del artículo.** Nunca cuenta además como venta por enlace. Son caminos distintos: el pedido de Vio ya lleva su propio id.
- **Marcas que ya están en otra red** del mismo publisher. En la fase 1 Vio Red no les pone enlaces; solo se usa la compra dentro del artículo. Así nunca hay dos redes reclamando el mismo pedido.

## 3. Qué hay que construir

| # | Pieza | Repo | Agente |
|---|---|---|---|
| A | **Enlaces y clics.** `GET /r/<código>` registra el clic y redirige a la tienda con `vio_click` y `utm_source=vio`. | `vio-analytics` | `svc-analytics` (nuevo) |
| B | **Modelo de la red.** Programa: marca, regla de comisión, ventana y días hasta aprobar. Canal: título del publisher. Enlace. Venta, con estado pendiente, aprobada o rechazada (con motivo), como en Adtraction. Liquidación. | `vio-campaigns-microservice` y el esquema | `svc-campaigns` (nuevo) |
| C | **Pedidos de Shopify.** Suscribir `orders/create`, leer la página de entrada del pedido (`customerJourneySummary`) y sacar el `vio_click`. | `vio-sync` (config) y `extensions` | `shopify-app` (nuevo) y `svc-extensions` |
| D | **Pedidos de Woo.** El plugin guarda `vio_click` en una cookie propia cuando llega el lector y lo escribe en el pedido. Commerce deja de ignorar los pedidos que lo traen. | `vio-woocommerce-sync` y `extensions` | `woo-plugin` (nuevo) y `svc-extensions` |
| E | **Devoluciones y cancelaciones** de las ventas de la red. | `extensions` → `campaigns` | `svc-extensions` |
| F | **Aprobación automática.** Las ventas pendientes sin devolución pasan a aprobadas tras N días. | `vio-campaigns-microservice` | `svc-campaigns` |
| G | **Informe.** Clics, ventas y comisión por título y por artículo, separados de la compra dentro del artículo. Entra en el informe diario. | `vio-analytics` y `vio-campaigns-microservice` | `svc-analytics` y `svc-campaigns` |
| H | **Panel.** Generador de enlaces, lista de ventas y exportación de fin de mes. | `webapp-vio-commerce`, o el panel que confirme W0 | `front-commerce` |

Commerce solo guarda los pedidos que traen `vio_click`, y sin datos del comprador: importe, productos y estado. El resto de las ventas de la tienda no se guarda.

**Fuera de este plan** (fases 2 y 3):

- Script de enlaces automáticos en el SDK.
- Códigos de descuento por título.
- Importar las cifras que el publisher tiene en otra red.
- Tiendas sin plugin, como Magento.
- Alta de marcas sin intervención nuestra, con la app pública.
- Facturas y pagos automáticos.

## 4. El equipo de agentes

- **Orquestador.** Es la sesión principal de Claude, con cwd `~/vio-commerce`. Lanza cada tanda, lee el resultado, fija los contratos entre piezas y se detiene en cada puerta.
- **Agentes de servicio.** Viven en `~/vio-commerce/.claude/agents/` y siguen las reglas de `CONVENTIONS.md`: un agente por repo y ramas `feature/<slug>`.
  - Ya existen `svc-extensions` y `front-commerce`.
  - Hay que crear `svc-campaigns`, `svc-analytics`, `woo-plugin` y `shopify-app`, cada uno con su brief en `briefs/`.
- **Revisor.** Revisa cada rama con ojo adversario (corrección, seguridad y datos personales) antes de dar una pieza por buena.
- **Caminante de QA.** Recorre el flujo entero en QA como lo haría un lector real (regla de Angelo: nada está listo sin recorrerlo entero como el usuario real).

## 5. Las tandas

Cada tanda es un workflow. El orquestador lee el resultado antes de lanzar la siguiente. Cada tanda tiene como mucho unos 8 a 10 agentes.

| Tanda | Qué hace | Agentes | Qué escribe | Con qué sale |
|---|---|---|---|---|
| **W0 Mapa** | Busca los puntos exactos de inserción en cada repo, cómo se crean las tablas (esquema compartido, migraciones del kernel), dónde vive el panel y qué entornos de QA hay para Woo y Shopify. | 6 lectores en paralelo | Nada, solo lee | Mapa técnico y preguntas abiertas |
| **W1 Diseño** | Fija los contratos: modelo de datos, endpoints, formato del enlace y reglas de atribución. Dos diseños independientes y un juez. | 3–4 | ADR en borrador | **Puerta 1: Angelo aprueba el diseño** |
| **W2 Prueba de atribución** | En la tienda de desarrollo de Shopify, compra con un enlace con `vio_click` y mira si el id aparece en la página de entrada del pedido. Lo mismo en la tienda de QA de Woo. | 2 | Nada en código | Sí o no por plataforma |
| **W3a Backend** | Piezas A a F. Cada una se implementa, pasa tests y revisión adversaria, y se corrige, en su rama y en su worktree. | unos 8 | Ramas locales | Ramas con los tests en verde |
| **W3b Informe y panel** | Piezas G y H, con el mismo ciclo. | unos 4 | Ramas locales | Ramas con los tests en verde |
| **W4 QA** | Despliega en QA y recorre todo: clic, compra en la tienda de prueba, venta pendiente, devolución, aprobación e informe. | 2–3 | QA | El recorrido con pruebas (capturas e ids) |
| **W5 Prod** | Migraciones y despliegues, `orders/create` en las apps de Villoid y Careless, el plugin nuevo en Faves y los primeros enlaces. | — | Prod | **Puertas de Angelo, una a una** |

W0 y W2 pueden ir a la vez. W2 decide cómo se construye la pieza C. Si Shopify no guarda la página de entrada, el plan B es una extensión de tema que guarda el id en el carrito.

## 6. Qué hace solo el piloto automático

| Nivel | Qué |
|---|---|
| **Solo, sin preguntar** | Leer código y datos de QA, diseñar, escribir código y tests en ramas `feature/vio-red-*`, revisar y escribir el journal en el handbook. |
| **Con OK de Angelo** (puede darlo de una vez para este proyecto) | Push de ramas, PRs, merge a `develop` y despliegue a QA. |
| **Siempre con OK, una a una** | Todo lo de prod: migraciones, despliegues y escrituras en la base. `shopify app deploy` en las apps de cliente, porque cambia los webhooks de tiendas reales. Publicar el plugin nuevo en Faves. Hablar con publishers o marcas. |

## 7. Decisiones antes de arrancar

1. El nivel de piloto automático (sección 6).
2. La ventana de atribución. Propuesta: 30 días.
3. Los días hasta aprobar una venta. Propuesta: 30, para cubrir el envío y el derecho de desistimiento.
4. El dominio de los enlaces, por ejemplo `go.vio.live`.
5. Qué parte de cada comisión se queda Vio.

## 8. Riesgos

- **Cookies.** Si el lector vuelve días después sin haber aceptado las cookies de la tienda, se pierde la atribución. El respaldo son los códigos de descuento, en la fase 2.
- **Shopify.** Puede que la página de entrada no esté disponible en algunos pedidos. Lo dirá W2.
- **Esquema compartido de MySQL.** Las tablas nuevas tienen que entrar por el camino de migraciones del kernel. Lo confirma W0.
- **Datos personales.** Solo se guardan los pedidos atribuidos, sin datos del comprador. El revisor lo comprueba en cada rama.
