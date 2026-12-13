#!/usr/bin/env bash
# Deploy the current build to the private preview at https://riftward.nightveil.dev.
# Run as root on the machine that runs the tunnel. Dev-time tooling, never shipped.
#
#   tools/nightveil/deploy.sh             build (with the test-only models, such as ?kaede=pbr), copy dist/
#                                         into a new release, switch to it
#   tools/nightveil/deploy.sh --no-build  copy the dist/ that is already built
#   tools/nightveil/deploy.sh --install   also install server.py and the systemd unit, then restart
#
# Layout: /opt/riftward-preview/server.py, releases/<time>-<commit>/, and `site`, a link to
# the live release (switched atomically; the newest three releases are kept).
# The password lives only as a PBKDF2 hash in /etc/riftward-preview.env (root, 0600). To set
# or change it, put the password alone on one line in a private file, then:
#   python3 -I tools/nightveil/server.py --hash < that-file > /etc/riftward-preview.env
#   chmod 600 /etc/riftward-preview.env && systemctl restart riftward-preview
# A new password ends every open session. The tunnel route is in /etc/cloudflared/config.yml.
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/../.." && pwd)
BASE=/opt/riftward-preview
USER_NAME=riftward-preview
PORT=8241
build=1
install=0
for arg in "$@"; do
  case "$arg" in
    --no-build) build=0 ;;
    --install) install=1 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done

cd "$ROOT"
# The preview keeps the test-only models that the jam build drops (TEST_ONLY in vite.config.ts).
if [ "$build" = 1 ]; then RIFTWARD_TEST_MODELS=1 node --run build; fi
[ -f dist/index.html ] || { echo "dist/index.html is missing: build first" >&2; exit 1; }

id -u "$USER_NAME" >/dev/null 2>&1 || useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin "$USER_NAME"
install -d -o root -g "$USER_NAME" -m 0750 "$BASE" "$BASE/releases"

if [ "$install" = 1 ]; then
  [ -f /etc/riftward-preview.env ] || { echo "/etc/riftward-preview.env is missing: set the password first (see the header)" >&2; exit 1; }
  install -o root -g "$USER_NAME" -m 0640 tools/nightveil/server.py "$BASE/server.py"
  install -o root -g root -m 0644 tools/nightveil/riftward-preview.service /etc/systemd/system/riftward-preview.service
  systemctl daemon-reload
fi

release="$(date -u +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD)"
git diff --quiet HEAD -- . 2>/dev/null || release="$release-dirty"
staging="$BASE/releases/.$release"
rm -rf "$staging"
cp -r dist "$staging"
chown -R "root:$USER_NAME" "$staging"
find "$staging" -type d -exec chmod 0750 {} +
find "$staging" -type f -exec chmod 0640 {} +
mv "$staging" "$BASE/releases/$release"
ln -sfn "releases/$release" "$BASE/site.next"
mv -T "$BASE/site.next" "$BASE/site"

# Keep the newest three releases.
ls -1d "$BASE"/releases/*/ 2>/dev/null | sort | head -n -3 | xargs -r rm -rf

if [ "$install" = 1 ]; then
  systemctl enable --quiet riftward-preview
  systemctl restart riftward-preview
  sleep 1
fi
curl -fsS "http://127.0.0.1:$PORT/healthz" >/dev/null && echo "live: $release (https://riftward.nightveil.dev)"
