#!/usr/bin/env bash
# One-time setup of flipbaz.com on 13.140.168.178, next to sellpify.com and the rankkw sites (run as root, from the
# cloned repo). Safe to re-run.
#
#   git clone https://github.com/empireonekw/flipbaz.git /www/wwwroot/flipbaz
#   nano /www/wwwroot/flipbaz/.env.local      # paste Flip Baz's settings (same as your local .env.local), save
#   bash /www/wwwroot/flipbaz/scripts/server/setup.sh
#
# 1. Checks Node.js + PM2 (already installed for the other sites).
# 2. Settings: sets the live site address and the proxy setting in .env.local.
# 3. Database: moves it from MongoDB Atlas to this server's MongoDB (scripts/server/mongo-local.sh).
# 4. Builds and starts the site as PM2 app `flipbaz` on 127.0.0.1 (first free port from 4820), started on boot.
# 5. Puts nginx in front for flipbaz.com (Cloudflare connects on port 443, SSL/TLS mode "Full").
# Other sites on this server are left untouched.
set -euo pipefail

main() {

APP=flipbaz
DOMAIN=${DOMAIN:-flipbaz.com}
APP_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
ENV_FILE="$APP_DIR/.env.local"

say()  { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
warn() { printf '\n\033[1;33m!!  %s\033[0m\n' "$*"; }
die()  { printf '\n\033[1;31mXX  %s\033[0m\n' "$*"; exit 1; }

[ "$(id -u)" = 0 ] || die "Please run this as root."
cd "$APP_DIR"
[ -f package.json ] && grep -q '"name": "flip-baz"' package.json || die "Run this from the Flip Baz code folder (got $APP_DIR)."

# ---------------------------------------------------------------- 1. tools
say "1/6 Tools"
node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>20||(a===20&&b>=9)?0:1)' 2>/dev/null ||
  die "Node.js 20.9+ is required (found $(node -v 2>/dev/null || echo 'none'))."
command -v pm2 >/dev/null 2>&1 || { say "Installing PM2"; npm install -g pm2 >/dev/null; }
echo "Node.js $(node -v), PM2 $(pm2 -v)"

# ---------------------------------------------------------------- 2. settings
say "2/6 Settings (.env.local)"
[ -s "$ENV_FILE" ] || die "$ENV_FILE is missing. Create it with:  nano $ENV_FILE  (paste your settings, Ctrl+O, Enter, Ctrl+X), then run this again."
grep -q '^MONGODB_URI=' "$ENV_FILE" || die "MONGODB_URI is missing in $ENV_FILE."
grep -q '^JWT_SECRET=' "$ENV_FILE" || die "JWT_SECRET is missing in $ENV_FILE."
set_env() { # set_env NAME value: replace the line or add it
  if grep -q "^$1=" "$ENV_FILE"; then sed -i "s|^$1=.*|$1=\"$2\"|" "$ENV_FILE"; else printf '%s="%s"\n' "$1" "$2" >> "$ENV_FILE"; fi
}
set_env NEXT_PUBLIC_SITE_URL "https://$DOMAIN"
# Cloudflare -> nginx -> app: nginx passes the real visitor IP (from Cloudflare's header) as the last X-Forwarded-For
# entry, which Flip Baz's rate limits and IP blocks use.
set_env TRUST_PROXY_HOPS "1"
# Port: the one already chosen (re-runs), else the first free one from 4820 (other sites on this server use ports too).
# Kept in .env.local, where PM2 (ecosystem.config.cjs) and scripts/deploy.sh read it.
PORT=$(grep -m1 '^PORT=' "$ENV_FILE" | grep -o '[0-9]\+' || true)
if [ -z "$PORT" ]; then
  for candidate in $(seq 4820 10 4990); do
    if ! ss -ltnH "sport = :$candidate" 2>/dev/null | grep -q .; then PORT=$candidate; break; fi
  done
  [ -n "$PORT" ] || die "No free port between 4820 and 4990."
  set_env PORT "$PORT"
fi
chmod 600 "$ENV_FILE"
echo "OK   site address https://$DOMAIN, real visitor IPs behind nginx, port $PORT"

# ---------------------------------------------------------------- 3. database
say "3/6 Database"
bash "$APP_DIR/scripts/server/mongo-local.sh"

# ---------------------------------------------------------------- 4. build + run
say "4/6 Building and starting (a few minutes)"
if ss -ltnH "sport = :$PORT" 2>/dev/null | grep -q . && ! pm2 describe "$APP" >/dev/null 2>&1; then
  die "Port $PORT is already used by another program."
fi
mkdir -p storage/uploads
bash scripts/deploy.sh
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || warn "Could not enable PM2 start-on-boot (run: pm2 startup)."
pm2 save >/dev/null

# ---------------------------------------------------------------- 5. nginx
say "5/6 nginx for $DOMAIN"
OWNER80=$(ss -ltnpH 'sport = :80' 2>/dev/null | grep -o '(("[^"]*"' | head -1 | tr -d '("' || true)
HTTPS_ONLY=0
if [ -n "$OWNER80" ] && [ "$OWNER80" != nginx ]; then
  HTTPS_ONLY=1
  echo "Port 80 belongs to $OWNER80 (left untouched); nginx serves $DOMAIN on port 443"
fi
if [ -x /www/server/nginx/sbin/nginx ]; then
  NGINX=/www/server/nginx/sbin/nginx; CONF_DIR=/www/server/panel/vhost/nginx; SYSTEM_NGINX=0
  echo "Using aaPanel's nginx"
else
  SYSTEM_NGINX=1; CONF_DIR=/etc/nginx/conf.d
  command -v nginx >/dev/null 2>&1 || die "nginx is not installed."
  NGINX=$(command -v nginx)
fi
mkdir -p "$CONF_DIR"

# Certificate for the Cloudflare -> server hop (Cloudflare SSL/TLS mode "Full").
CERT_DIR=/etc/ssl/$APP
if [ ! -s "$CERT_DIR/fullchain.pem" ]; then
  mkdir -p "$CERT_DIR"
  openssl req -x509 -nodes -newkey rsa:2048 -days 3650 \
    -subj "/CN=$DOMAIN" -addext "subjectAltName=DNS:$DOMAIN,DNS:www.$DOMAIN" \
    -keyout "$CERT_DIR/privkey.pem" -out "$CERT_DIR/fullchain.pem" >/dev/null 2>&1
  chmod 600 "$CERT_DIR/privkey.pem"
fi
if [ "$HTTPS_ONLY" = 1 ]; then LISTEN="listen 443 ssl;"; else LISTEN="listen 80;
    listen 443 ssl;"; fi

# The visitor's real IP: trust CF-Connecting-IP only from Cloudflare's own ranges (fetched fresh), so nobody can fake
# it by calling the server directly.
CF_REALIP=""
for list in ips-v4 ips-v6; do
  for range in $(curl -fsS --max-time 10 "https://www.cloudflare.com/$list" 2>/dev/null); do
    CF_REALIP="$CF_REALIP    set_real_ip_from $range;
"
  done
done
[ -n "$CF_REALIP" ] || warn "Could not fetch Cloudflare's IP ranges; visitor IPs will be Cloudflare's until you re-run this script."

PROXY="        proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr; # the real visitor IP (real_ip_header above), never client-supplied
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 300s;"

cat > "$CONF_DIR/$DOMAIN.conf" <<EOF
# $DOMAIN -> Flip Baz (Next.js + Socket.IO) on 127.0.0.1:$PORT (written by scripts/server/setup.sh)

# Per-IP limits before anything reaches the app (which also limits per IP itself, proxy.js). Generous on purpose:
# only floods reach them, and many phone users share one IP through their mobile carrier. Over the limit -> 429.
limit_req_zone \$binary_remote_addr zone=${APP}_req:10m rate=15r/s;
limit_conn_zone \$binary_remote_addr zone=${APP}_conn:10m;

server {
    $LISTEN
    server_name www.$DOMAIN;
    ssl_certificate     $CERT_DIR/fullchain.pem;
    ssl_certificate_key $CERT_DIR/privkey.pem;
    return 301 https://$DOMAIN\$request_uri;
}

server {
    $LISTEN
    server_name $DOMAIN;
    ssl_certificate     $CERT_DIR/fullchain.pem;
    ssl_certificate_key $CERT_DIR/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:${APP}_ssl:10m;
    ssl_session_timeout 1d;
    ssl_session_tickets off;
    server_tokens off;

$CF_REALIP    real_ip_header CF-Connecting-IP;

    limit_req_status 429;
    limit_conn_status 429;
    limit_conn ${APP}_conn 60;

    client_max_body_size 10m; # product photos and payment screenshots: up to 5 MB each (lib/storage.js)

    # Live chat and updates (Socket.IO, server.js): WebSocket upgrade.
    location /socket.io/ {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }

    # Build files and resized images: many per page, never limited.
    location ~ ^/_next/(static|image)/ {
$PROXY
    }

    # Quality-check videos (up to 50 MB, app/api/qc-video): streamed to the app, not buffered.
    location /api/qc-video/ {
        limit_req zone=${APP}_req burst=20 nodelay;
        client_max_body_size 55m;
        proxy_request_buffering off;
$PROXY
    }

    location / {
        limit_req zone=${APP}_req burst=120 nodelay;
$PROXY
    }
}
EOF
if ! "$NGINX" -t; then
  rm -f "$CONF_DIR/$DOMAIN.conf"
  die "nginx rejected the config, so it was removed again (other sites unaffected)."
fi
if [ "$SYSTEM_NGINX" = 1 ]; then
  systemctl reload nginx 2>/dev/null || systemctl restart nginx || die "nginx did not start. See: journalctl -u nginx -n 30"
else
  "$NGINX" -s reload 2>/dev/null || "$NGINX"
fi

# ---------------------------------------------------------------- 6. checks
say "6/6 Checking"
code=$(curl -sk -o /dev/null -w '%{http_code}' --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/" || true)
if [ "$code" = 200 ]; then
  echo "OK   $DOMAIN answers through nginx on port 443"
  echo
  echo "$DOMAIN is running. In Cloudflare: SSL/TLS mode \"Full\", A record @ -> this server (orange cloud), CNAME www -> $DOMAIN."
else
  warn "https://$DOMAIN returned $code through nginx. See: pm2 logs $APP"
fi
echo "Future updates:  bash $APP_DIR/scripts/deploy.sh"
echo "Logs:            pm2 logs $APP"
}

main "$@"
