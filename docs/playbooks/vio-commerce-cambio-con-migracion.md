---
title: "Playbook: un cambio de Vio Commerce que necesita migración"
last-updated: 2026-09-03
owner: angelo
status: live
---

# Un cambio de Vio Commerce que necesita migración

Cómo llevar a QA/staging y a producción un cambio que toca el schema. Escrito el día
en que una migración con el nombre de columna equivocado tiró 700 mensajes cada 5 minutos
a la DLQ de `products` (journal
[2026-09-03](../journal/2026-09/2026-09-03-release-kernel-1.0.245-qliro.md)).

## Los entornos, sin eufemismos

| Rama | Cluster | Hostnames | Base MySQL |
|---|---|---|---|
| `develop` | `kubernetesqa` | `graph-ql-staging.vio.live` **y** `graph-ql-dev.vio.live` | `vio-ecom-db-staging` / `outshifter` |
| `pre-develop` | "staging" (`ACR_STAGING`) | — | — |
| `main` / `master` | `vio-commerce-prod` | producción | `vio-ecom-db-prod` |

Al 2026-09-03 el cluster de `pre-develop` **no existe** en la suscripción: hay dos clusters,
QA y prod. "Staging" es QA. **Mergear a `develop` es desplegar a staging.**

## El orden, que es lo único que importa

Un micro con un kernel que declara una columna que la base no tiene **se cae en el primer
query** (`Unknown column`). Los micros no corren migraciones al arrancar. Por eso:

1. **Kernel primero.** La rama de `package-database` con la migración **y** el cambio de
   entidad entra a `develop` por PR.
2. **Release del kernel** (ver ADR-0011): `change-version-packages.js pkg=all type=1` →
   `publish-packages.js pkg=all type=1` (una persona; publica los 7 con la nueva versión).
3. **Migración en la base del entorno, antes de cualquier deploy.** Desde el repo del kernel
   en `develop`, con `.env` (`TYPEORM_*` + `TYPEORM_DRIVER_EXTRA` con `ssl`; el ejemplo está
   en el repo) y **una migración por vez**:
   `DB_MIGRATION_FILE=<archivo>.ts yarn migration:execute`. Verificar columnas con una
   consulta a `information_schema`, no con el exit code.
4. **Micros**: bump de los pins a la nueva versión (los 11, siempre juntos) + el código que
   usa la columna, por PR, `yarn install && yarn build` en local contra el registro real
   antes de abrir el PR. Mergear → despliega.
5. **Verificar en runtime, no en la pipeline**: el Deploy no espera readiness. Pods `Running`
   con 0 reinicios, logs de arranque sin `error|Unknown column|Cannot find module`, y un
   smoke por el gateway (`Channel.GetProducts`, `Payment.GetAvailablePaymentMethods`).
   Mirar **especialmente el consumer de bus de `products`**: es el que une más tablas.

Para producción, los mismos 5 pasos con `main` y `vio-ecom-db-prod`, sin publicar de nuevo
el kernel (ya está).

## Reglas que evitan lo que ya pasó

- **Nombres de columna en snake_case.** El kernel usa `SnakeNamingStrategy`: la entidad
  `orderWebhookUrl` consulta `order_webhook_url`. La migración tiene que crear ese nombre,
  o la entidad llevar `@Column({ name: … })`. Compararlo a ojo antes de mergear el kernel.
- **`dist` se genera, no se edita.** El `dist` commiteado sale del `yarn build` del script de
  publicación. Un `dist` editado a mano (Qliro decía `kustom`) o desactualizado no se ve en
  el PR.
- **Rama viva, `develop` fresco.** Antes de correr cualquier script de release:
  `git checkout -B develop origin/develop` en los 8 repos. Un `develop` local viejo hizo que
  `publish-packages.js` no publicara nada y saliera con exit 0.
- **Ramas de kernel sin publicar → canary.** Si un micro necesita un cambio del kernel que
  todavía no está en `develop`, publicar canary (`type=2`) y apuntar el micro ahí. Las ramas
  de Walley y hardening no compilan justamente por saltarse esto.
- **Migración por archivo.** `runMigrations` sin `DB_MIGRATION_FILE` corre *todas* las
  pendientes; si la tabla `migrations` del entorno no coincide con `src/`, reaplica cosas.

## Lo que todavía es manual y podría no serlo

- Correr la migración (paso 3) depende de una persona con la contraseña de `dbadmin`.
  La salida limpia es un Job de Kubernetes en el deploy, o autenticación Entra en el
  servidor. Propuesta abierta en el journal del 2026-09-02.
- No hay CI en PRs: el merge es la primera compilación. Un workflow de `pull_request` con
  `yarn install && yarn build` en cada micro cerraría eso.
- No hay guardia automática de "las migraciones producen el schema que las entidades
  esperan". Un test en `package-database` que corra las migraciones en SQLite y compare con
  el schema builder de TypeORM habría atrapado el bug de hoy antes del merge.

## Nota 2026-10-19 — el freno de migraciones y los runs cancelados

> [claude, 2026-10-19] Con `kernel-release.yml` (push publica lo cambiado; `pkg=all` alinea los 7) el freno compara las
> migraciones nuevas contra el **último tag**. Si se cancela el run de push para lanzar `pkg=all` y el cancel llega tarde,
> el run ya publicó el paquete y creó el tag con la migración dentro: el `pkg=all` siguiente no ve migración nueva y
> **dispara los bumps a los 12 micros**. Pasó con 1.0.278 → 1.0.279. Regla práctica: con migración, aplicarla en el
> entorno (script idempotente desde el pod de users, assets `m-*-{qa,prod}.js`) **antes** de mergear el kernel, y no
> cancelar runs. Entre dos merges al mismo micro, ~2 min (carrera de helm). Arreglo de fondo pendiente: que el freno
> compare contra la última versión bumpeada en los micros, no contra el último tag.

## Nota 2026-10-21 — un cambio en un solo paquete del kernel (sin migración)

> [claude, 2026-10-21] El paso «Read published version» del workflow lee la versión de **`package-database`** y es la que
> se manda a los micros en `kernel-published`. Si el cambio es solo de otro paquete (p. ej. `@vio-/logger`), el run de
> push lo publica a X+1 pero los micros reciben la versión de database, que no cambió: el arreglo **no llega a nadie**.
> Cómo se hizo con el logger sin credenciales (1.0.280): mergear el PR del paquete **con `[skip ci]` en el título del
> merge** (para que no corra el run de push de un solo paquete) y lanzar `pkg=all`
> (`gh workflow run 350049503 --repo vio-live/package-database --ref develop -f pkg=all`): publica los siete alineados y,
> como no hay migración nueva, despacha el bump a los 12 micros solo. Comprobar después que `develop` de cada micro pina
> la versión nueva. De noche QA está apagado: los deploys de develop salen rojos y se relanzan por la mañana.

## Nota 2026-12-10 — el merge sin `[skip ci]` publica el kernel a medias

> [claude, 2026-12-12] Con la feature de reseñas y especificaciones (package-database#42), el merge se hizo sin
> `[skip ci]`. El run de push publicó la **1.0.299 con solo 4 de los 7 paquetes**. Arreglo: lanzar `pkg=all` (comando
> de la nota anterior), que sacó la **1.0.300** con los siete y despachó el bump a los 12 micros. Si ya ha pasado,
> no pines la versión a medias: espera a la siguiente completa y comprueba que cada micro la pina.

## Nota 2026-11-11 — deploys rojos por la descarga simultánea de imágenes

> [claude, 2026-11-11] Con el bump a 1.0.291, 9 de los 12 deploys de QA salieron rojos con `Progress deadline
> exceeded`. No estaban rotos. Las 12 imágenes (~850 MB) se descargaron a la vez en un solo nodo, la descarga tardó
> ~10 min 40 s y el `progressDeadlineSeconds` (600 s) venció antes de que los pods arrancaran. Helm dio el upgrade por
> fallido, pero Kubernetes no revierte: el rollout siguió y los 12 terminaron bien. Mientras tanto los pods viejos
> siguieron sirviendo.
>
> Qué hacer cuando la tanda sale roja:
> 1. **No relanzar.** Primero `kubectl rollout status deploy/<micro> --timeout=240s` en cada uno.
> 2. Mirar los eventos del pod nuevo: `Pulled … in 10m…` confirma que fue la descarga.
> 3. Revisar los reinicios: un `exit 137` en el arranque es el liveness matando un pod que arrancaba con la CPU
>    repartida entre nueve; si a la segunda arranca limpio, no hay que hacer nada.
> 4. Revisar los logs de arranque, sin `Unknown column` ni `Cannot find module`.
>
> Arreglo de fondo pendiente: subir `progressDeadlineSeconds` en los charts, o escalonar los dispatches de
> `kernel-published`.

## Nota 2026-11-26 — `yarn build` del kernel rojo por `@babel/types` 7.29.15

> [claude, 2026-11-26] `publish-packages.js` borra el `yarn.lock` de cada paquete e instala lo último. El 20/11 salió
> `@babel/types` 7.29.15, cuyo `lib/index.d.ts` usa `infer N extends Node` (TypeScript ≥ 4.7); seis paquetes del kernel
> compilan con TypeScript 4.1.3 y el release falló en `yarn build` con `TS1005` dentro de `node_modules` (run
> 45786729538, no publicó nada). Arreglo: `"@babel/types": "7.29.14"` en `resolutions` de utils, config, logger,
> database, testing y definitions (PRs #10/#10/#11/#37/#10/#10, mergeados con `[skip ci]`), igual que el pin de
> `@types/babel__traverse` que ya existía. `service` usa TypeScript 4.7 y no lo necesita. Si vuelve a pasar con otro
> paquete de tipos: probar el `.d.ts` de la versión nueva con `tsc --noEmit` 4.1.3 y fijar la anterior. Arreglo de fondo
> pendiente: que el release no borre el lockfile, o subir TypeScript en el kernel.
