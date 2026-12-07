# Pruebas del conector de MySQL

Scripts usados el 7/12/2026 para demostrar por qué los servicios se colgaban tras un reinicio de la base y para
comprobar el cambio a `mysql2` 3.24.6 ([ADR-0052](../../../decisions/0052-conector-mysql-3-24-por-el-kernel.md)).
Sirven para repetir la prueba antes de volver a cambiar de versión del conector o de TypeORM.

## En local: ¿se recupera el pool de un reinicio?

Hace falta Docker y Node 22.

```bash
# Una base de usar y tirar, con TLS (la imagen trae certificados propios)
openssl rand -hex 16 > .dbpw && chmod 600 .dbpw
docker run -d --name vio-mysqlfix -p 127.0.0.1:33306:3306 \
  -e MYSQL_ROOT_PASSWORD="$(cat .dbpw)" -e MYSQL_DATABASE=outshifter mysql:8.0

# Una carpeta por versión a comparar, al lado de los scripts
mkdir old && (cd old && npm init -y >/dev/null && npm i mysql2@1.5.2 typeorm@0.2.41 reflect-metadata)
mkdir new && (cd new && npm init -y >/dev/null && npm i mysql2@3.24.6 typeorm@0.2.41 reflect-metadata)

./run.sh old restart      # reinicio ordenado a los 7 s
./run.sh old kill         # corte en seco
./run.sh new restart
NOSSL=1 ./run.sh old restart   # lo mismo sin TLS
```

`probe.js` abre el mismo pool que los servicios, hace un `SELECT 1` por segundo con un límite de 4 s y escribe cada
cambio de estado junto con el pool (`all`, `free`, `queue`). `WARM=10` calienta las 10 conexiones antes.

- Colgado: `HUNG` sin fin, `free=0` y la cola creciendo.
- Recuperado: unos segundos de `ERR` y otra vez `ok`.

`idle.js` prueba el otro corte: el servidor cierra por inactividad (`wait_timeout`).

## En local: ¿el conector nuevo lee y escribe lo mismo?

`shape.js` monta las tablas a partir de las entidades del kernel (hay que copiar su `dist` a `kdist/` dentro de cada
carpeta e instalar `typeorm-naming-strategies` y `shortid`), escribe dos filas por tabla por TypeORM y las vuelve a
leer.

```bash
(cd old && DBPW="$(cat ../.dbpw)" node ../shape.js write kw_old)
(cd new && DBPW="$(cat ../.dbpw)" node ../shape.js write kw_new)
# comparar los volcados de kw_old y kw_new con mysqldump
(cd old && TZ=UTC DBPW="$(cat ../.dbpw)" node ../shape.js read kw_old read-old.json)
(cd new && TZ=UTC DBPW="$(cat ../.dbpw)" node ../shape.js read kw_old read-new.json)
(cd new && DBPW="$(cat ../.dbpw)" node ../shape.js vars)   # variables de sesión
```

Correr la lectura con `TZ=UTC`, como los pods: fuera de UTC el conector viejo desplaza las fechas y el nuevo no.

## En QA: alrededor de un reinicio de la base

Solo leen. `SURFACE_KEY_FILE` es un fichero con la key **pública** de una surface de QA; la key no va en el repo.

```bash
./qa-pods.sh                                   # pod, reinicios, conexiones abiertas a la base y versión del conector
SURFACE_KEY_FILE=… node qa-sweep.mjs           # una pasada por las rutas públicas que leen la base
SURFACE_KEY_FILE=… node qa-watch.mjs 1800 5    # una línea cada 5 s durante 30 min
```

En `qa-pods.sh` cada conexión del pool cuenta dos veces (la del proceso y la del sidecar de Istio). Un servicio con 0
no está roto: abre conexiones cuando recibe la primera petición.

Reiniciar la base de QA:
`az mysql flexible-server restart -g rg-vio-qa-sc -n vio-ecom-db-staging-sc`. El 7/12 tardó 21 minutos, no los 2 o 3
que tarda normalmente.

No usar una ruta de `base-api` que llame a otro servicio para vigilar: si ese servicio contesta con error, `base-api`
se cae.
