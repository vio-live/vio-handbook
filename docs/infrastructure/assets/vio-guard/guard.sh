#!/bin/bash
# vio-guard — keeps the services from staying hung after the database restarts.
#
# What it guards against (incident of 2026-12-06): Azure restarted the production MySQL server. The
# services whose connection pool did not recover (campaigns and api that day) stayed "alive" for
# Kubernetes — /health answers — while every request that touches the database waited forever, with
# no error and nothing in the logs. Thirty hours without products in the articles.
#
# What it does, every 5 minutes:
#   1. Reads how long the database has been up. If it (re)started since the last time this ran,
#      it restarts every deployment that uses the database (the same PATCH `kubectl rollout restart`
#      sends: rolling, same image).
#   2. Asks two routes that read the database, inside the cluster. One that does not answer in three
#      tries gets its deployment restarted and is asked again.
#   3. Ends with 0 when everything answers (also after healing), with 1 when something stays broken.
#      A failed job is what the alert in Azure watches.
#
# It never reads or writes a table: `SHOW GLOBAL STATUS LIKE 'Uptime'` is a counter of the server.
# Needs: bash, curl, the mysql client (image mysql:8.0), and the service account of the manifest.
set -u

NS="${GUARD_NAMESPACE:-default}"
STATE_CM="${GUARD_STATE_CONFIGMAP:-vio-guard-state}"
DB_DEPLOYMENTS="${GUARD_DB_DEPLOYMENTS:?the deployments that use the database}"
STAGGER_SECONDS="${GUARD_STAGGER_SECONDS:-20}"
# name|deployment|url|header (header may be empty), one per line
PROBES="${GUARD_PROBES:-}"
DRY_RUN="${GUARD_DRY_RUN:-0}"

API=https://kubernetes.default.svc
SA=/var/run/secrets/kubernetes.io/serviceaccount
problems=0

log() { echo "$(date -u +%FT%TZ) vio-guard: $*"; }
kube() { curl -sS --max-time 20 --cacert "$SA/ca.crt" -H "Authorization: Bearer $(cat "$SA/token")" "$@"; }

restart() {
  local deployment=$1 why=$2 now code
  now=$(date -u +%FT%TZ)
  if [ "$DRY_RUN" = "1" ]; then log "dry run: would restart $deployment ($why)"; return 0; fi
  code=$(kube -o /dev/null -w '%{http_code}' -X PATCH -H 'Content-Type: application/strategic-merge-patch+json' \
    "$API/apis/apps/v1/namespaces/$NS/deployments/$deployment" \
    -d "{\"spec\":{\"template\":{\"metadata\":{\"annotations\":{\"kubectl.kubernetes.io/restartedAt\":\"$now\",\"vio.live/restarted-by\":\"vio-guard: $why\"}}}}}")
  if [ "$code" = "200" ]; then log "restarted $deployment ($why)"; return 0; fi
  log "ERROR could not restart $deployment: the cluster answered HTTP $code"
  return 1
}

read_state() {
  kube "$API/api/v1/namespaces/$NS/configmaps/$STATE_CM" 2>/dev/null | sed -n 's/.*"dbStart": *"\([0-9]*\)".*/\1/p' | head -1
}
write_state() {
  [ "$DRY_RUN" = "1" ] && return 0
  local code
  code=$(kube -o /dev/null -w '%{http_code}' -X PATCH -H 'Content-Type: application/merge-patch+json' \
    "$API/api/v1/namespaces/$NS/configmaps/$STATE_CM" -d "{\"data\":{\"dbStart\":\"$1\",\"handledAt\":\"$(date -u +%FT%TZ)\"}}")
  [ "$code" = "200" ] || { log "ERROR could not write the state: HTTP $code"; return 1; }
}

# ── 1. Did the database restart? ─────────────────────────────────────────────
db_ok=1
uptime=$(MYSQL_PWD="$DB_PASSWORD" mysql --ssl-mode=REQUIRED --connect-timeout=10 -h "$DB_HOST" -u "$DB_USER" -N -B \
  -e "SHOW GLOBAL STATUS LIKE 'Uptime'" 2>/dev/null | awk '{print $2}')
if ! [[ "$uptime" =~ ^[0-9]+$ ]]; then
  db_ok=0
  problems=1
  log "ERROR the database did not answer how long it has been up: nothing is restarted on that alone"
else
  started=$(( $(date +%s) - uptime ))
  last=$(read_state)
  if [ -z "$last" ]; then
    log "first run: the database has been up $uptime s; remembered"
    write_state "$started" || problems=1
  elif [ $(( started - last )) -gt 120 ]; then
    log "the database restarted (up $uptime s, since $(date -u -d "@$started" +%FT%TZ)): restarting what uses it"
    failed=0
    for deployment in $DB_DEPLOYMENTS; do
      restart "$deployment" "the database restarted" || failed=1
      sleep "$STAGGER_SECONDS"
    done
    if [ "$failed" = "0" ]; then write_state "$started" || problems=1; else problems=1; fi
    # Give the new pods a moment before asking them anything.
    [ "$DRY_RUN" = "1" ] || sleep 90
  fi
fi

# ── 2. Do the routes that read the database answer? ──────────────────────────
ask() { # url header → 0 when it answers 200 in one of three tries
  local url=$1 header=$2 try code
  # A header may carry the page's public key without it being written in the manifest.
  header=${header//@SURFACE_KEY@/${GUARD_SURFACE_KEY:-}}
  for try in 1 2 3; do
    if [ -n "$header" ]; then code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 -H "$header" "$url")
    else code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$url"); fi
    [ "$code" = "200" ] && return 0
    sleep 5
  done
  last_code=$code
  return 1
}

summary=""
while IFS='|' read -r name deployment url header; do
  [ -z "$name" ] && continue
  if ask "$url" "$header"; then summary="$summary $name=ok"; continue; fi
  if [ "$db_ok" = "0" ]; then
    summary="$summary $name=FAIL($last_code)"
    problems=1
    continue
  fi
  log "$name does not answer (HTTP $last_code in three tries)"
  if restart "$deployment" "$name did not answer"; then
    [ "$DRY_RUN" = "1" ] || sleep 120
    if ask "$url" "$header"; then summary="$summary $name=healed"; else summary="$summary $name=FAIL($last_code)-after-restart"; problems=1; fi
  else
    summary="$summary $name=FAIL($last_code)"
    problems=1
  fi
done <<< "$PROBES"

if [ "$problems" = "0" ]; then log "ok db_up=${uptime}s$summary"; exit 0; fi
log "PROBLEM db_up=${uptime:-?}s$summary"
exit 1
