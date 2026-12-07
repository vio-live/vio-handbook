#!/bin/bash
# One line per QA deployment that uses the database: pod, restarts, driver in the image, live connections to MySQL (port 3306 = hex 0CEA).
CTX=kubernetesqa-sc
for d in api base-api campaigns collections extensions middleware orders payment-processors products shopcart templates tracking users; do
  pod=$(kubectl --context $CTX get pod -n default -l app=$d -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
  [ -z "$pod" ] && pod=$(kubectl --context $CTX get pod -n default -o name 2>/dev/null | grep "pod/$d-" | grep -v -E "reconcile|report|check|pdf" | head -1 | sed 's#pod/##')
  info=$(kubectl --context $CTX get pod -n default "$pod" -o jsonpath='{.status.containerStatuses[?(@.name!="istio-proxy")].restartCount} {.status.startTime}' 2>/dev/null)
  inpod=$(kubectl --context $CTX exec -n default "$pod" -c $d -- sh -c 'printf "%s " "$(cat /proc/net/tcp /proc/net/tcp6 2>/dev/null | awk "\$3 ~ /:0CEA\$/ && \$4 == \"01\"" | wc -l)"; node -p "require(\"mysql2/package.json\").version" 2>/dev/null' 2>/dev/null)
  printf "%-20s %-40s restarts=%-2s started=%s  db-connections=%-3s mysql2=%s\n" "$d" "$pod" $(echo $info | awk '{print $1}') $(echo $info | awk '{print $2}') $(echo $inpod | awk '{print $1}') $(echo $inpod | awk '{print $2}')
done
