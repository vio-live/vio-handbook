---
title: "Cómo desplegar — Vio Commerce (microservicios + base-api + graph-ql)"
last-updated: 2026-11-17
owner: miguel
status: live
---

# Cómo desplegar — Vio Commerce

Verificado en vivo 2026-09-03 leyendo `.github/workflows/deploy.yml` de los repos + estado real de los clusters. Para el mapa de servicios/módulos ver [`architecture/vio-commerce.md`](../architecture/vio-commerce.md); para URLs por entorno ver [`infrastructure/environments-and-endpoints.md`](../infrastructure/environments-and-endpoints.md).

## El flujo, en una frase

**Push a una rama → GitHub Actions build+push a ACR → `helm upgrade` al AKS del entorno. Automático, sin aprobación humana, sin excepción.**

## Paso a paso

1. Trabajás sobre `develop` (o una feature branch que mergeás a `develop` por PR).
2. Al hacer push/merge a `develop`, el workflow `deploy.yml` del repo del servicio corre solo:
   - `docker build` de la imagen, tag `:${{ run_number }}` y `:latest`
   - `docker push` a `reachuqa2.azurecr.io/<APP_PREFIX>`
   - `helm upgrade --install <APP_PREFIX> ./charts/<APP_PREFIX>-0.1.0.tgz` contra el AKS `kubernetesqa`
   - `kubectl delete pod -l app.kubernetes.io/instance=<APP_PREFIX>` (fuerza que los pods nuevos levanten con la imagen recién pusheada)
3. Eso es "QA" — que hoy **es lo mismo que staging y que dev** (ver nota de abajo). No hay paso intermedio de aprobación.
4. Cuando el cambio está listo para prod: merge a `master`. Mismo workflow, mismo mecanismo, pero apunta a `reachuprod2.azurecr.io` + cluster `vio-commerce-prod`.

**No hay `pre-develop` en uso real hoy.** El workflow lo soporta (mapea a secrets `_STAGING` separados), pero nadie pushea ahí — confirmado revisando el historial de runs de varios repos. Si algún día se activa, dejaría de ser cierto que QA=staging=dev.

## Qué NO hay

- No hay gate de aprobación manual entre push y deploy — un push a `develop` o `master` despliega solo.
- No hay ambiente de pre-prod real distinto de QA hoy (ver arriba).
- No hay rollback automático — si algo rompe, es `helm rollback <APP_PREFIX>` a mano contra el cluster correspondiente, o revertir el commit y dejar que el pipeline redeploye.
- No hay tests bloqueantes en el pipeline (no vi step de `test`/`jest` en `deploy.yml` — el build no falla si los tests fallan, porque ni se corren).

## Desplegar manualmente (si el pipeline no sirve, ej. debugging)

```bash
az acr login --name reachuqa2   # o reachuprod2 para prod
docker build -t reachuqa2.azurecr.io/<servicio>:debug .
docker push reachuqa2.azurecr.io/<servicio>:debug

az aks get-credentials --resource-group qa --name kubernetesqa --overwrite-existing
kubectl set image deployment/<servicio> <servicio>=reachuqa2.azurecr.io/<servicio>:debug -n default
```

## Cambiar variables del entorno de QA (`.env.local` en el storage)

El entorno **no** se lee en runtime: el `Dockerfile` de cada microservicio descarga en el **build**
el blob que indica el secret `ENV_FILE_STAGING` del repo (storage `containerqasc`, contenedor
`env-file-microservices`, archivo `.env.local`) y lo hornea en la imagen. Por eso un cambio de
variable es: editar el blob → **relanzar el workflow de deploy** del servicio (re-run del último run
de `develop` **en el repo de `vio-live`**, o un push) → comprobar el pod nuevo. Nunca desde el repo antiguo
ni desde un fork: empujan al mismo `:latest` con código viejo (ver
[lección](../lessons/dos-repos-empujan-la-misma-imagen-latest.md)). Un `rollout restart` solo **no** sirve: la imagen
sigue llevando el env viejo.

Hace falta rol *Storage Blob Data Contributor* sobre el storage (Miguel lo tiene; la cuenta
`angelo@tipio.no` no al 2026-10-06). Las variables nunca se copian a Git, al handbook ni a Trello:
los valores viajan por privado y se pegan en el blob.

Comprobación tras el deploy: `kubectl --context kubernetesqa-sc exec deploy/<svc> -c <svc> -- sh -c
'grep -c ^NOMBRE_VAR= /usr/src/app/.env.local'` (cuenta, no imprime el valor).

## Cambiar variables del entorno de prod (Secret `env-sc-<servicio>`)

En prod (clúster `vio-commerce-prod-sc`) el `.env` **no** es el de la imagen ni el de los blobs de
`containerproductionsc/env-file-microservices` (`.env` de la raíz, `<servicio>/.env`): cada pod monta el Secret
`env-sc-<servicio>` en `/usr/src/app/.env` (subPath). Un cambio de variable es:

1. copia del Secret (`kubectl get secret env-sc-<svc> -o yaml` a un Secret `env-sc-<svc>-backup-AAAAMMDD`, sin
   imprimir valores);
2. leer el `.env` en base64 con un script, cambiar la línea y aplicar con `kubectl patch secret env-sc-<svc> --type merge
   --patch-file` (el valor nunca en la línea de comandos);
3. `kubectl rollout restart deployment/<svc>` y comprobar en el log de arranque o contando la variable (`grep -c`).

El 5/12 se editó primero el blob `.env` de la raíz pensando que era el de prod: no lo usa ningún pod. Se devolvió a su
copia (idéntica byte a byte) y el cambio se hizo en el Secret
([journal](../journal/2026-12/2026-12-05-villoid-promos-todas-las-combinaciones.md)).

### Variables que deciden comportamiento por entorno

| Variable | Dónde | Qué hace |
|---|---|---|
| `EMAIL_DELIVERY` | orders-ms, users-ms, api-ms (vía `@vio-/service`, kernel ≥ 1.0.268) | `off` (por defecto, también si falta): no sale ni se escribe nada en Mailjet, una línea `[mailService] … skipped` por llamada. `sandbox`: Mailjet valida sin entregar. `on`: entrega real, contactos y listas incluidos. **Apagado en todos los entornos, prod incluido** (Angelo, 2026-10-21: «los mails siempre apagados»; reemplaza el «prod debe llevar `on`» del 06/10). Prod lo tuvo `on` en orders, users y api entre el release del 16/10 y el **22/10**, cuando se quitó del Secret `env-sc-<servicio>` y del blob por servicio, y se recrearon los pods ([journal](../journal/2026-10/2026-10-22-prod-correos-apagados.md)). Hoy **ningún entorno la tiene**. |
| `SHOPIFY_PROMOTIONS` | extensions | Tiendas Shopify con promociones automáticas en Vio (`*` o dominios separados por comas; vacío: ninguna). Sin estar en la lista, `/promotions/live` y `/promotions/eligibility` contestan sin promociones. QA: `*`. Prod: `villoid.myshopify.com` desde el 5/12 ([ADR-0049](../decisions/0049-promociones-tope-cache-pago-y-pedido-en-shopify.md)). El arranque lo dice: `[shopifyService] promociones automáticas (SHOPIFY_PROMOTIONS): …`. |
| `SHOPIFY_TAX_LINES` | extensions | Tiendas Shopify cuyo pedido lleva IVA por línea y `total_tax` (`*` o dominios; vacío: ninguna). QA: `alan-test-supplier.myshopify.com`. Prod: `villoid.myshopify.com` desde el 5/12. |

## Kernel compartido (`@vio-/*`) — no se "despliega", se publica

Los paquetes `package-*` (`config`, `database`, `logger`, `utils`, `service`, `definitions`, `testing`) no corren en un cluster — se publican a npm (`registry.npmjs.org`, scope `@vio-`) y cada microservicio los consume como dependencia. Bump de versión + publish, después cada microservicio actualiza su `package.json` y sigue el flujo normal de deploy de arriba.

## Migraciones de DB

Separadas del deploy de código — no las corre el pipeline. Ver [`playbooks/commerce-db-migrations.md`](./commerce-db-migrations.md). Los microservicios NO corren `runMigrations()` al arrancar (su `TypeOrmModule` solo tiene `synchronize`), así que un deploy de código nunca aplica schema — hay que correr las migraciones a mano, aparte, antes o después según si el código nuevo depende de la columna.

## Qué está en prod ahora (sin preguntarle a nadie)

Como un merge a `master`/`main` despliega solo, "¿qué hay en prod?" es "¿qué tiene `develop`
que la rama de prod no?". Por repo; ojo, shopcart, middleware, collection, template y
tracking usan `main`:

```bash
for r in vio-users-microservice:master vio-products-microservice:master vio-orders-microservice:master \
         vio-payment-processors-microservice:master vio-api-microservice:master vio-base-api:master \
         graphql:master webapp-vio-commerce:master vio-extensions-microservice:master \
         vio-shopcart-microservice:main vio-middleware-microservice:main vio-collection-microservice:main \
         vio-template-microservice:main vio-tracking-microservice:main; do
  repo=${r%%:*}; base=${r##*:}
  echo "$repo: $(gh api repos/vio-live/$repo/compare/$base...develop --jq .ahead_by) pendientes |" \
       "último en $base: $(gh api repos/vio-live/$repo/commits/$base --jq '.commit.author.date[0:16] + " " + (.author.login // .commit.author.name)')"
done
```

Para confirmar que el deploy terminó: la edad de los pods
(`kubectl --context vio-commerce-prod get pods -n default`) y
`gh run list --repo vio-live/<repo> --branch <rama>`. Así se vio el 28/09 que los 13
servicios habían salido a prod sin aviso.

## Release multi-repo a prod (la de los códigos, 17/11)

> [claude, 2026-11-17] Procedimiento que se usó para subir 13 servicios a la vez
> ([journal](../journal/2026-11/2026-11-17-release-codigos-y-reel-prod.md)).

1. **Inventario por parche, no por `ahead_by`:** `git cherry -v origin/<prod> origin/develop` en cada repo.
2. **Ramas `release/<slug>` desde la rama de prod**, con cherry-pick de lo que falta (los merges de PR con
   `-m 1` cuando un merge resolvió conflictos). Objetivo: `git diff origin/develop` vacío salvo `charts/`. Si no lo
   está, se explica en el PR ([lección](../lessons/arreglos-solo-en-master-se-pierden.md)).
3. **Migraciones en prod antes del primer merge**, con scripts idempotentes desde el pod de users, enviados por stdin
   (`kubectl exec -i … -- sh -c 'cd /usr/src/app && node -' < script.js`). Comprobar antes la tabla `migrations`.
4. **Un servicio cada vez**, en orden de dependencias: merge → esperar el run de la rama de prod → `kubectl rollout
   status` → pods nuevos sin errores en el log → siguiente. Nunca dos merges seguidos al mismo servicio.
5. **Comprobación en vivo** al final (endpoints públicos con la key de un canal, smoke de carrito sin pagar).
6. Autorizaciones de Angelo: una frase por tipo de acción (leer prod, escribir en la base de prod, desplegar), pedidas
   juntas al principio.

## Gotchas conocidos (ver `lessons/`)

- [SnakeNamingStrategy vs migración raw SQL](../lessons/raw-sql-migration-column-name-must-match-naming-strategy.md) — una migración mal escrita puede tumbar un servicio en producción sin que el deploy de código tenga la culpa.
- `shopify-import` está deployado y corriendo en prod hoy pese a que otra doc vieja decía que estaba deprecado — confirmar con el equipo antes de asumir cualquiera de las dos cosas.
- **El deploy instala el `.tgz`, no el directorio del chart.** `helm upgrade --install <APP_PREFIX> ./charts/<APP_PREFIX>-0.1.0.tgz`: un cambio en `charts/<svc>/templates/` que no se re-empaqueta (`helm package charts/<svc> -d charts/`) y se commitea junto con el tgz **no llega nunca al cluster**. La versión del chart tiene que seguir siendo `0.1.0`: el workflow referencia el tgz por nombre. (Visto al agregar el CronJob de reconciliación a shopcart, [journal 2026-09-18](../journal/2026-09/2026-09-18-reconcile-cronjob-qa.md).)
- **Dos merges seguidos al mismo servicio = un solo deploy, y no necesariamente el del head.** helm admite una operación por release (`another operation (install/upgrade/rollback) is in progress`) y la imagen es `:latest`, que queda como la del build que hizo push **último**. Mergear un PR por servicio a la vez; si ya pasó, `gh run rerun <run del head>` completo (no `--failed`). ([lesson](../lessons/merges-seguidos-del-mismo-servicio-chocan-en-helm.md))
- **CronJobs en el namespace `default` (Istio inyecta sidecar):** un pod de Job con Envoy nunca termina — anotar el pod con `sidecar.istio.io/inject: "false"` (mTLS es permisivo, HTTP plano al Service funciona). Y como QA se apaga todas las noches, poner `startingDeadlineSeconds` (p. ej. 300): sin él, pasados 100 ticks perdidos el controller deja de programar el CronJob. Ejemplo: `charts/shopcart/templates/cronjob-reconcile.yaml` ([PR shopcart#32](https://github.com/vio-live/vio-shopcart-microservice/pull/32)). En el pod del Job, poner solo la etiqueta `app.kubernetes.io/name`, nunca el selector entero del Service (name + instance): con las dos, el pod pasa a ser un endpoint del Service y recibe tráfico. Ejemplo: `charts/campaigns/templates/cronjob-discount-check.yaml`.
