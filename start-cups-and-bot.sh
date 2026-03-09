#!/usr/bin/env bash
set -euo pipefail

CUPS_PID=""
BOT_PID=""

shutdown() {
    if [[ -n "${BOT_PID:-}" ]] && kill -0 "${BOT_PID}" 2>/dev/null; then
        kill "${BOT_PID}" 2>/dev/null || true
    fi

    if [[ -n "${CUPS_PID:-}" ]] && kill -0 "${CUPS_PID}" 2>/dev/null; then
        kill "${CUPS_PID}" 2>/dev/null || true
    fi

    [[ -n "${BOT_PID:-}" ]] && wait "${BOT_PID}" 2>/dev/null || true
    [[ -n "${CUPS_PID:-}" ]] && wait "${CUPS_PID}" 2>/dev/null || true
}

trap shutdown INT TERM

if [[ -z "${DISCORD_TOKEN:-}" ]]; then
    echo "DISCORD_TOKEN is required to start the bot." >&2
    exit 1
fi

/usr/sbin/cupsd -f &
CUPS_PID=$!

cd /app
bun run src/index.ts &
BOT_PID=$!

set +e
wait -n "${CUPS_PID}" "${BOT_PID}"
EXIT_CODE=$?
set -e

shutdown
exit "${EXIT_CODE}"
