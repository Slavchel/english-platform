#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE="$ROOT_DIR/Caddyfile"
TARGET="${CADDYFILE_PATH:-/etc/caddy/Caddyfile}"
BACKUP="${TARGET}.bak.$(date +%Y%m%d%H%M%S)"

if [[ ! -f "$SOURCE" ]]; then
  echo "Caddyfile not found: $SOURCE" >&2
  exit 1
fi

if ! command -v caddy >/dev/null 2>&1; then
  echo "caddy is not installed or not in PATH" >&2
  exit 1
fi

# Validate before touching the live file.
caddy validate --adapter caddyfile --config "$SOURCE"

if [[ -f "$TARGET" ]]; then
  cp -a "$TARGET" "$BACKUP"
  echo "Backup: $BACKUP"
fi

install -m 0644 "$SOURCE" "$TARGET"

if ! systemctl reload caddy; then
  if [[ -f "$BACKUP" ]]; then
    cp -a "$BACKUP" "$TARGET"
    systemctl reload caddy
  fi
  echo "Caddy reload failed; previous config restored." >&2
  exit 1
fi

echo "Caddyfile deployed and Caddy reloaded."
