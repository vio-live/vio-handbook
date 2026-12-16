---
title: "Vio Red a QA: lo hecho la noche del 15/12 y el guion para cuando QA se encienda"
date: 2026-12-16
author: claude
participants: [angelo, claude]
status: live
---

# Vio Red a QA

Angelo pidió el 15/12 a las 22:45 UTC «abre las PRs y súbelo a QA». QA (cluster `kubernetesqa-sc` y MySQL
`vio-ecom-db-staging-sc`) se apaga a las 22:00 UTC y se enciende a las 07:30 UTC, de lunes a viernes, y tarda
unos 25 minutos en servir ([journal del 01/12](../journal/2026-12/2026-12-01-horario-apagado-staging-23-0830-oslo.md)).
Esa noche se hizo todo lo que no necesita el cluster. Lo demás va en el guion de abajo.

Contrato y decisiones: [ADR-0058](../decisions/0058-vio-red-red-de-afiliados-fase-1.md).

## Hecho la noche del 15/12 (22:45–23:10 UTC)

**PRs abiertas:**

| Repo | PR | Base | Estado |
|---|---|---|---|
| package-database | [#45](https://github.com/vio-live/package-database/pull/45) | develop | mergeada el 16/12; kernel 1.0.302 |
| vio-campaigns-microservice | [#83](https://github.com/vio-live/vio-campaigns-microservice/pull/83) | develop | mergeada el 16/12 |
| vio-analytics | [#55](https://github.com/vio-live/vio-analytics/pull/55) | main | **mergeada** (`fb68f3d`, CI verde) |
| vio-extensions-microservice | [#98](https://github.com/vio-live/vio-extensions-microservice/pull/98) | develop | mergeada el 16/12 |
| vio-users-microservice | [#34](https://github.com/vio-live/vio-users-microservice/pull/34) | develop | mergeada el 16/12 |
| vio-base-api | [#78](https://github.com/vio-live/vio-base-api/pull/78) | develop | mergeada el 16/12 |
| webapp-vio-commerce | [#136](https://github.com/vio-live/webapp-vio-commerce/pull/136) | develop | mergeada el 16/12 (dashboard-staging) |
| vio-woocommerce-sync | [#3](https://github.com/vio-live/vio-woocommerce-sync/pull/3) | main | abierta; **sin tag**: un tag publica en WordPress.org |
| vio-shopify-sync | [#143](https://github.com/vio-live/vio-shopify-sync/pull/143) + [#144](https://github.com/vio-live/vio-shopify-sync/pull/144) | custom/client-app | mergeadas el 16/12; solo desplegada la gemela de QA |

**Colector de staging** (`events-staging.vio.live`, VM 129.151.196.99), con su `docs/DESPLIEGUE.md`:
- Desplegado `fb68f3d`.
- Variables nuevas en `/opt/vio-analytics/.env`: `VIO_RED_CLICK_SECRETS`, `VIO_RED_SNAPSHOT_TOKEN`,
  `LINKS_SNAPSHOT_URL=https://api-staging.vio.live/api/vio-red/links-snapshot`,
  `LINKS_CACHE_FILE=/opt/vio-analytics/.links-snapshot.json` y `LINK_HOST=events-staging.vio.live`.
  Copia previa en `.env.backup-pre-vio-red-20261215`.
- nginx: `location /r/` con `access_log off` y `X-Forwarded-For $remote_addr` en el vhost de
  `events-staging`. Copia previa en `/etc/nginx/sites-available/vio-staging.backup-pre-vio-red-20261215`.
- Verificado:
  - `/health` dice `version fb68f3d`, `ready true` y `links.enabled true`.
  - `/r/<código desconocido>` da 404, y ninguna línea de `/r/` llega a `access.log` ni al journal.
  - La tabla `link_clicks` existe en `vio_staging`.
  - La instantánea falla por timeout mientras campaigns de QA está apagado; es lo esperado.
- **Rollback:** desplegar `e02e4e2` igual y restaurar las dos copias.

**`.env` compartido de QA** (blob `containerqasc` / `env-file-microservices` / `.env.local`; se hornea en cada imagen al
construir):
- Añadido al final:
  - `VIO_RED_ENABLED=true`
  - `CAMPAIGNS_URL=http://campaigns`
  - `VIO_RED_INTERNAL_TOKEN`
  - `VIO_RED_SNAPSHOT_TOKEN`
  - `VIO_RED_CLICK_SECRETS`
  - `VIO_RED_LINK_HOST=events-staging.vio.live`
  - `VIO_RED_ACCEPT_TEST_ORDERS=true`
- El blob pasa de 17715 a 18267 bytes. Verificado releyéndolo.
- Copia previa en `.env.local.backup-pre-vio-red-20261215`.
- Los secretos de QA (los mismos en el blob y en el colector) están en `~/.config/vio/vio-red-qa.env` del portátil
  de Angelo, con permisos 600. Producción tendrá otros.
- `ANALYTICS_INTERNAL_TOKEN` del blob es el token **completo** del colector de staging, puesto por Miguel el 20/10 para
  el espejo de compensaciones. Sirve para las lecturas de Vio Red. En prod, campaigns tiene que llevar uno de solo
  lectura (`INTERNAL_READ_TOKENS`).

## Hecho el 16/12 con QA encendido (09:24–10:10 UTC)

Angelo: «dale hoy».

1. **Migración** en la MySQL de QA a las 09:25, con el script de abajo. La salida fue exactamente la esperada: las 8
   tablas y la fila `VioRed1794400000000` en `migrations`.
2. **Micros mergeados a `develop`**, todos con su `CI/CD` en verde:
   - users #34, base-api #78 y campaigns #83, a las 09:25;
   - extensions #98, a las 09:34, con campaigns ya arriba.
3. **Comprobado en QA:**
   - **campaigns:**
     - la instantánea de enlaces contesta 200 con `links: []`, y 401 sin token;
     - `/internal/vio-red/shops`, desde un pod, contesta 200 con `[]`;
     - `/internal/vio-red/approve` contesta 403 `INTERNAL_ONLY` desde fuera;
     - el CronJob `campaigns-vio-red-approve` corre a las `30 8 * * 1-5`.
   - **extensions:** escribe `[vioRed] on, campaigns at http://campaigns` y Redis conecta.
   - **El colector de staging** leyó la instantánea de campaigns a las 09:35.
4. **Kernel:**
   - #45 mergeado con `[skip ci]`, y `pkg=all` (run 49766531059) publicó los 7 paquetes en la **1.0.302** con su tag.
   - Ojo: ya existía una **1.0.301 a medias** (4 paquetes) del 11/12, que el freno paró por las migraciones de
     package-database#43/#44. Esas migraciones ya estaban en QA y en prod, así que la 1.0.302 lleva las dos tandas.
   - El freno retuvo los bumps, como debía. Despachados a mano a los 12 micros entre las 09:46 y las 09:50, con 20 s
     entre uno y otro. Los 12 pinan la 1.0.302 en `develop`, desplegaron en verde, tienen 0 reinicios y ningún
     `Unknown column`, `Cannot find module` ni `QueryFailedError` al arrancar.
5. **Panel:** webapp #136 mergeado. En Vercel, `develop` despliega al entorno `staging`, que es
   `dashboard-staging.ecom.vio.live`. El despliegue está en Ready. Falta verlo con sesión iniciada.
6. **App gemela de QA:**
   - vio-shopify-sync #143 mergeado.
   - El primer deploy de `vio-client-dev` falló: «Webhook subscription names must be unique». Shopify crea una
     suscripción por topic, y el bloque con dos topics y un solo nombre da dos iguales. `config validate` no lo detecta.
   - Arreglado en [#144](https://github.com/vio-live/vio-shopify-sync/pull/144) (mergeado): dos bloques,
     `vio-red-orders-create` y `vio-red-orders-paid`, en los 7 toml.
   - Desplegada la versión `vio-client-dev-vio-red-1` **solo** en la gemela.

**Para prod, más adelante:**
- `develop` de los 12 micros ya lleva el kernel 1.0.302, con las entidades de Vio Red. No rompe nada sin las tablas:
  - campaigns contesta 503 `VIO_RED_NOT_READY`;
  - extensions está apagado sin `VIO_RED_ENABLED`.
- Aun así, la migración de Vio Red en prod va antes de encenderlo, como cualquier otra.

**Queda la prueba de punta a punta (punto 7 del guion).** Necesita a Angelo para dos cosas: iniciar sesión en el panel
y meter la contraseña de la tienda de desarrollo.

## Guion con QA encendido (desde ~07:55 UTC)

Orden: migración → micros → comprobar → kernel → panel → app gemela de QA. Si un paso no da lo esperado, parar ahí
y no improvisar.

### 0. QA vivo

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://api-staging.vio.live/v2/mobile/config   # 401 = vivo
kubectl --context kubernetesqa-sc get pods -n default | grep -v -E 'Running|Completed'
```

### 1. Migración en la MySQL de QA

Script idempotente y probado dos veces contra un MySQL 8: [`assets/2026-12-16-vio-red-qa/m-vio-red-qa.js`](./assets/2026-12-16-vio-red-qa/m-vio-red-qa.js).
Ejecuta el SQL plano del kernel tal cual. Antes comprueba que `user.id` y `surface.id` son `int`; si no lo son,
para sin crear nada.

```bash
P=$(kubectl --context kubernetesqa-sc get pods -n default --field-selector=status.phase=Running -o name | grep -E 'pod/users-' | head -1 | cut -d/ -f2)
kubectl --context kubernetesqa-sc cp docs/handoff/assets/2026-12-16-vio-red-qa/m-vio-red-qa.js default/$P:/usr/src/app/m-tmp-vio-red.js -c users
kubectl --context kubernetesqa-sc cp ~/vio-commerce/worktrees/package-database-vio-red/src/migrations/sql/1794400000000-vio-red.sql default/$P:/usr/src/app/m-tmp-vio-red.sql -c users
kubectl --context kubernetesqa-sc exec -n default $P -c users -- node /usr/src/app/m-tmp-vio-red.js
kubectl --context kubernetesqa-sc exec -n default $P -c users -- rm -f /usr/src/app/m-tmp-vio-red.js /usr/src/app/m-tmp-vio-red.sql
```

Salida esperada:
- `ids: {"surface":"int","user":"int"}` y `antes: (ninguna)`.
- Ocho `ok network_*` y `fila migrations insertada`.
- `estado:`
  - `network_event_outbox=6`
  - `network_journey_check=8`
  - `network_link=13`
  - `network_program=15`
  - `network_sale=36`
  - `network_sale_adjustment=11`
  - `network_settlement=7`
  - `network_title=8`

### 2. Micros a `develop` (despliegan a QA)

Orden: users #34, base-api #78, campaigns #83, extensions #98. Campaigns va antes que extensions: extensions pide la
lista de tiendas a campaigns al arrancar.

Para cada uno, en orden:
1. `gh pr merge <n> --repo vio-live/<repo> --merge`.
2. Esperar su `deploy.yml` en `develop`.
3. Comprobar el pod:
   - `kubectl rollout status deploy/<micro> --timeout=240s`;
   - 0 reinicios;
   - logs de arranque sin `error|Unknown column|Cannot find module`.

Qué mirar en los logs de los dos que cambian:
- campaigns: no debe salir el aviso de `VIO_RED_LINK_HOST`.
- extensions: `[vioRed] on, campaigns at http://campaigns`.

Una tanda roja con `Progress deadline exceeded` no se relanza: ver la nota del 11/11 en el
[playbook de migraciones](../playbooks/vio-commerce-cambio-con-migracion.md).

### 3. Comprobar Vio Red en QA

Los tokens salen de `~/.config/vio/vio-red-qa.env` y no se imprimen.

1. **La instantánea de enlaces.** `GET https://api-staging.vio.live/api/vio-red/links-snapshot` con
   `x-internal-token: $VIO_RED_SNAPSHOT_TOKEN` tiene que dar 200 y `links: []`. Un 503 `VIO_RED_NOT_READY` significa
   que falta la migración.
2. **La lista de tiendas.** Desde un pod, `GET http://campaigns/internal/vio-red/shops` con
   `x-internal-token: $VIO_RED_INTERNAL_TOKEN` tiene que dar 200 y `[]`.
3. **El colector.** En `curl -s https://events-staging.vio.live/health`, `links.snapshot.source` tiene que decir
   `campaigns` y `lastError` tiene que ser null. Se refresca cada 5 minutos.
4. **El CronJob.** `kubectl --context kubernetesqa-sc get cronjob | grep vio-red-approve` tiene que mostrarlo, con la
   programación `30 8 * * 1-5`.

### 4. Kernel

Va después, porque los micros no lo necesitan para compilar: usan SQL propio.

1. Mergear #45 con `[skip ci]` en el título del merge:
   `gh pr merge 45 --repo vio-live/package-database --merge --subject "Merge pull request #45 from vio-live/feature/vio-red [skip ci]"`.
2. `gh workflow run 350049503 --repo vio-live/package-database --ref develop -f pkg=all`.
3. Seguir el run hasta que publique los 7 paquetes con su tag. **No cancelarlo.** (Salió la 1.0.302: ver arriba.)
4. El freno de migraciones no despacha los bumps. Con la migración ya aplicada, despacharlos a mano a los 12 micros:

```bash
for r in vio-users-microservice vio-tracking-microservice vio-template-microservice vio-shopcart-microservice \
         vio-products-microservice vio-payment-processors-microservice vio-orders-microservice \
         vio-middleware-microservice vio-extensions-microservice vio-collection-microservice \
         vio-api-microservice vio-campaigns-microservice; do
  gh api repos/vio-live/$r/dispatches -f event_type=kernel-published -f 'client_payload[version]=1.0.302'
done
```

5. Comprobar que el `develop` de cada micro pina la versión nueva y que los 12 despliegan.

### 5. Panel

1. Mergear webapp #136 a `develop`, que Vercel despliega en dev. Comprobar en el navegador contra qué API sale y que la sección carga.
2. `dashboard-staging` sale de la rama `staging`. Promocionarla arrastra trabajo ajeno que esté en `develop`, así que
   antes hay que preguntar a Angelo.

### 6. App gemela de QA (vio-shopify-sync)

1. Mergear #143 a `custom/client-app`.
2. Desplegar **solo** `vio-client-dev`, que va al Pub/Sub de QA:
   `shopify app deploy --config vio-client-dev --allow-updates` (hecho, tras el arreglo de #144).

Las seis apps de cliente son producción. No se tocan: además, falta la decisión 7 del ADR (dos apps o las seis).

### 7. Prueba de punta a punta (con Angelo)

1. **Enlace.** Crear un programa, un título y un enlace en el panel como usuario interno. El publisher del programa
   necesita una fila de rol `publisher` activa; si no la tiene, campaigns da 422 `PUBLISHER_NOT_FOUND`.
2. **Clic.** `https://events-staging.vio.live/r/<código>?vio_internal=1` tiene que dar un 302 con `vio_click`.
3. **Compra.** Una compra en la tienda de desarrollo de Shopify, con la app gemela instalada. La contraseña de la
   tienda la mete Angelo.
4. **Resultado.** Tiene que crearse la venta en `network_sale`. Con `VIO_RED_ACCEPT_TEST_ORDERS=true`, el pedido de
   prueba y el clic interno cuentan como normales.

## Lo que no entra en QA

- **Plugin de Woo.** Sin tag, porque el tag lo publica en WordPress.org. La prueba es contra reembolso en `woo-angelo`.
- **Producción.** Nada.
