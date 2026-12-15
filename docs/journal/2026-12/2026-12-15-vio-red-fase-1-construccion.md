---
date: 2026-12-15
session: vio-red-fase-1-construccion
participants: [angelo, claude]
status: live
---

# Vio Red fase 1: diseño y construcción con agentes (15/12)

## Goal

Construir la fase 1 de **Vio Red**, la red de afiliados propia de Vio. Angelo (14-15/12):
- quiere **competir con Adtraction**, no complementarla;
- Aller se queja del poco seguimiento y soporte de Adtraction, y de lo que tardan en traer clientes nuevos;
- primeros clientes de la red: Faves, Villoid, Careless y Boots.

Encargo: plan técnico y construcción con un equipo de agentes en piloto automático («si lanzalo», «tu avanza y despues lo vemos»).
Límite que me puse: todo en ramas locales con tests y revisión. **Nada de push, PRs, QA ni prod sin su OK.**

## Done

- **Plan:** [sprint Vio Red fase 1](../../sprints/2026-12-vio-red-fase-1.md).
- **Diseño:** [ADR-0058](../../decisions/0058-vio-red-red-de-afiliados-fase-1.md) (propuesto).
  - Sale del mapa técnico (W0), la prueba de atribución (W2) y una revisión adversaria de 53 hallazgos.
  - El 15/12 se le añadió la sección «Contrato fijado durante la construcción» con todo lo que se decidió al construir.
- **Construcción** (rondas W3a y W3b, todo en `~/vio-commerce/worktrees/`, ramas solo locales, sin upstream):

| Repo | Rama | Commits | Qué |
|---|---|---|---|
| `package-database` (kernel) | `feature/vio-red` | d261403, 99b15b9 | Migración `1794400000000-vio-red`: 8 tablas `network_*`, `link_key`, `review_cleared_reason`. Sin publicar. |
| `vio-campaigns-microservice` | `feature/vio-red` | 24 (7328d75 … e23f8c9) | Núcleo de la red, rutas del panel, aprobación diaria (CronJob), liquidación, CSV, contrato con extensions y colector. |
| `vio-analytics` (colector) | `feature/vio-red` | 12 (86db6b9 … 6304dd9) | `vio_click` firmado, `/r/<code>`, `link_clicks` en ClickHouse, lecturas para campaigns, docs de despliegue y rotación. |
| `vio-extensions-microservice` | `feature/vio-red` | 11 (f27101d … 202ebb7) | Eventos de pedido de Shopify y Woo, `POST /vio-red/order-snapshot`, outbox. |
| `vio-woocommerce-sync` (plugin) | `feature/vio-red` | c7518c2, 9cb53ff, 4b2535a | 1.1.0 con `Click_Tracker`, apagado por defecto. |
| `vio-sync` (apps de cliente) | `feature/vio-red-shopify-orders` (sobre `custom/client-app`) | 551067b | `orders/create` y `orders/paid` en los toml de las 6 apps de cliente y la gemela de QA. |
| `vio-users-microservice` | `feature/vio-red-permisos` | 7e5fa82 | Permisos `network:*` en `account-type.ts`. |
| `vio-base-api` | `feature/woo-callback-sin-claves-en-log` | 84f6408 | Sacar del log las claves REST del callback de Woo (requisito de D8). |
| `webapp-vio-commerce` (panel) | `feature/vio-red` | 12 (bc95f21 … ff85bd0) | Sección «Vio Red» en `/vio-red` (pieza H): resumen, enlaces, ventas, liquidaciones, programas y títulos. |

- **Tests:** en verde en todos los repos. Los únicos fallos ya estaban antes y no son de Vio Red:
  - extensions: `shopify-compensacion` ×2;
  - campaigns: `chart-*` ×2 (hora del CronJob) y la deriva del kernel en `typeorm-store`;
  - kernel: suites vacías y 2 suites MySQL antiguas.
- **Prueba de punta a punta en local** (docker: MySQL 8 y ClickHouse; campaigns y colector reales; extensions con sus funciones puras y un stub). Pasaron los 9 pasos:
  1. Kernel aplicado dos veces.
  2. Colector con la instantánea de campaigns.
  3. Alta de programas, título y enlaces.
  4. Clic con 302 y fila en `link_clicks`.
  5. Ventas Woo y Shopify.
  6. Aprobación, con rechazos y revisiones.
  7. Reembolsos parciales y totales.
  8. Cierre de mes y CSV.
  9. Clics cruzados en el resumen.

  Extras: rotación de secretos, y 0 fugas de IP, UA, tokens ni secretos en los logs.
  - **No cubierto:** el proceso real de extensions (Redis, Pub/Sub, relectura GraphQL y recorrido de Shopify), el plugin Woo, la liquidación con ventas reales (diciembre no ha terminado), Firebase real y la UI del panel en vivo.
- **Arreglo mío tras la ronda:** el panel había vuelto a mostrar el número de pedido al publisher. Su revisor leyó campaigns antes de 500bef4, que lo quita. Se revirtió en el panel (5085644) y el ADR deja fijado que el publisher no lo ve.
- **Arreglos menores tras la revisión del panel** (agente aparte):
  - el cierre de mes propone el mes abierto más viejo y avisa si el elegido se lleva meses anteriores. Campaigns da `openFrom` para no proponer meses sin nada que liquidar;
  - textos para los motivos de revisión de pedidos ilegibles;
  - nombre del CSV igual que en campaigns, con `Content-Disposition` expuesto en el CORS;
  - ø, æ y ß en el slug;
  - comentario y README de campaigns sobre los permisos de users.
  - Commits: panel 1bccba0, 4f0abc2, eee68a1, 0c07ca5 y ff85bd0; campaigns 1dfb882, c8a197a, d439fdd y e23f8c9.
- **Docs corregidas:**
  - [arquitectura](../../architecture/vio-commerce.md): las migraciones viven en el kernel, no en base-api;
  - brief de extensions en `~/vio-commerce` (cab6644): los webhooks llegan por Pub/Sub, no por EventBridge;
  - el colector y vio-sync ya actualizan sus docs en sus ramas.
- Análisis del 14/12 sobre pedidos internos que se colaron por un enlace compartido: [journal del 14/12](2026-12-14-campaigns-informe-diario-pedidos-internos.md).

## Decisions

- El contrato que quedó fijado está en el ADR-0058, sección «Contrato fijado durante la construcción». Lo principal:
  - un evento por llamada;
  - normalización de la tienda con fixture compartido;
  - `link_key` único;
  - `orders/paid` repite `create`;
  - refunds y cancels de Shopify nunca hacen nack (van al outbox);
  - 503 `VIO_RED_NOT_READY` si falta el esquema;
  - rotación de secretos sin perder ventas;
  - el publisher no ve el número de pedido.
- Todo lo que depende de Angelo va como configuración o campo del programa, con valores provisionales.

## Blockers

Decisiones de Angelo (ADR-0058, «Pendiente de Angelo», 1-10):
1. Nivel de piloto automático.
2. Ventana de atribución.
3. Días hasta aprobar.
4. `LINK_HOST`.
5. Parte de Vio.
6. Consentimiento sin Consent API.
7. `orders/create` en 2 apps o en las 6.
8. Quién corre las migraciones.
9. Otra red después del clic.
10. Qué ve el publisher de cada venta.

## Next session

- Angelo revisa y decide los 10 puntos. Con su OK: push y PRs por repo, el kernel publicado (lo publica él) y QA en el orden de D13.
- Dos pruebas reales de atribución que necesitan a Angelo:
  - compra Shopify en la dev store, con la contraseña metida 35 min antes;
  - Woo contra reembolso en `woo-angelo` con el túnel.
- Pendientes técnicos anotados por los agentes:
  - comprobar en QA y prod que los publishers reales tienen la fila de rol `publisher` (si no, 422 al crear programas);
  - `cancelOrderSupplier` de Vio, si falla siempre, impide que Vio Red vea la cancelación (valorar try/finally);
  - outbox sin tope de intentos para `shopify_refresh`;
  - rotar las claves Woo de las tiendas piloto;
  - cabecera «Tested up to» del plugin;
  - `shopify app config validate` antes de desplegar los toml.
- Aparte (tarea propuesta, no es de Vio Red): proteger `/woo/auth/callback` de base-api y que `PUT /woo/config` no devuelva las claves.

> [claude, 2026-12-16] A las 22:45 UTC Angelo dio el OK: «abre las PRs y súbelo a QA». Las 10 decisiones siguen
> abiertas; QA va con los valores provisionales. Esa misma noche:
> - Las 9 PRs están abiertas.
> - El colector está mergeado y desplegado en staging.
> - Las variables de Vio Red están en el `.env` compartido de QA.
>
> El resto espera a que QA se encienda (07:30 UTC). Guion y estado:
> [`handoff/2026-12-16-vio-red-a-qa.md`](../../handoff/2026-12-16-vio-red-a-qa.md).
>
> Corrección a la línea de arriba: el kernel no lo publica Angelo. Desde octubre lo publica `kernel-release.yml`
> (`pkg=all`) en GitHub Actions, y lo puedo lanzar yo.
