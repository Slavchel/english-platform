#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOOK="$ROOT_DIR/.git/hooks/post-merge"

if [[ ! -d "$ROOT_DIR/.git/hooks" ]]; then
  echo "Not a git repository: $ROOT_DIR" >&2
  exit 1
fi

cat > "$HOOK" <<'EOF'
#!/usr/bin/env bash
set -e
ROOT_DIR="$(git rev-parse --show-toplevel)"
exec bash "$ROOT_DIR/scripts/deploy-caddy.sh"
EOF

chmod +x "$HOOK"
echo "Installed post-merge hook: $HOOK"
