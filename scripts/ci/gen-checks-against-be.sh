#!/bin/sh
# Rehearses the CI's generated-file checks (pnpm gen:api:check, pnpm gen:catalog:check)
# against the openapi.json and catalog.json the be has committed on a ref (default
# origin/develop), without a be checkout next to this repo.
#
# Variables:
#   BE_REPO  be clone, relative to the fe repo root (default ../low-and-slow-cooking-lab-be)
#   BE_REF   ref to read the two files from (default origin/develop; fetched when origin/*)
#
# Exit codes: 0 both checks current, 1 a generated file is stale, 2 the be is unreadable.
set -eu

BE_REPO="${BE_REPO:-../low-and-slow-cooking-lab-be}"
BE_REF="${BE_REF:-origin/develop}"

cd "$(dirname "$0")/../.."

if ! git -C "$BE_REPO" rev-parse >/dev/null 2>&1; then
  echo "cannot read be repo at $BE_REPO" >&2
  exit 2
fi

case "$BE_REF" in
  origin/*)
    if ! git -C "$BE_REPO" fetch -q origin "${BE_REF#origin/}"; then
      echo "cannot fetch $BE_REF in $BE_REPO" >&2
      exit 2
    fi
    ;;
esac

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/be"
for f in openapi.json catalog.json; do
  if ! git -C "$BE_REPO" show "$BE_REF:$f" >"$tmp/be/$f"; then
    echo "cannot read $f at $BE_REF in $BE_REPO" >&2
    exit 2
  fi
done

status=0
run_check() {
  name="$1"
  shift
  if "$@"; then
    echo "ok $name"
  else
    rc=$?
    echo "failed $name (exit $rc)" >&2
    [ "$status" -ne 0 ] || status=$rc
  fi
}

run_check gen:api:check env API_SCHEMA="$tmp/be/openapi.json" pnpm -s gen:api:check
run_check gen:catalog:check env CATALOG_JSON="$tmp/be/catalog.json" pnpm -s gen:catalog:check
exit "$status"
