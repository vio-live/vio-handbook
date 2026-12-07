#!/bin/bash
# run.sh <variant> <scenario> [seconds]   scenario: restart | kill | none
S="$(cd "$(dirname "$0")" && pwd)"; V=$1; SC=$2; SECS=${3:-45}
source ~/.nvm/nvm.sh >/dev/null 2>&1; nvm use 22 >/dev/null
until docker exec vio-mysqlfix mysqladmin ping -uroot -p"$(cat $S/.dbpw)" --silent >/dev/null 2>&1; do sleep 1; done
echo "### $V / $SC / tls=$([ -n "$NOSSL" ] && echo off || echo on)"
(cd $S/$V && DBPW="$(cat $S/.dbpw)" node ../probe.js $SECS 2>&1 | grep -v -i 'password') &
P=$!
sleep 7
case $SC in
  restart) echo "      >>> docker restart (graceful)"; docker restart -t 20 vio-mysqlfix >/dev/null;;
  kill)    echo "      >>> docker kill + start"; docker kill vio-mysqlfix >/dev/null; sleep 4; docker start vio-mysqlfix >/dev/null;;
  none)    ;;
esac
wait $P
