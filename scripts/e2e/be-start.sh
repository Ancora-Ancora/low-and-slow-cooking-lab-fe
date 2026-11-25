#!/bin/sh
# Starts the be of the sibling worktree (../be) on port 8000, fully detached: stdin, stdout and stderr
# are redirected (to $E2E_BE_LOG, default /tmp/e2e-be.log), so the caller's pipes stay free. Returns at once.
be="$(cd "$(dirname "$0")/../../../be" && pwd)"
(cd "$be" && setsid nohup uv run uvicorn low_and_slow_be.main:app --port 8000) \
  >"${E2E_BE_LOG:-/tmp/e2e-be.log}" 2>&1 </dev/null &
