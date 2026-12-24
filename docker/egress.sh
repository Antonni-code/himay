#!/bin/sh
# Closes the firewall first, then starts the proxy without the right to open it again.
set -eu
nft -f /himay/docker/egress.nft
add() {
  for item in $(echo "$2" | tr ',' ' '); do
    case "$item" in *:*) nft add element inet himay "$1"6 "{ $item }" ;; *) nft add element inet himay "$1"4 "{ $item }" ;; esac
  done
}
add denied "${EGRESS_DENY:-}"
add resolvers "${EGRESS_DNS:-}"
exec setpriv --reuid=node --regid=node --clear-groups --bounding-set=-all --inh-caps=-all --no-new-privs \
  node "${1:-apps/egress/src/main.ts}"
