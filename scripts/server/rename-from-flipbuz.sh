#!/usr/bin/env bash
# One-time fix: Flip Baz was first set up on this server under the misspelt name "flipbuz". This moves everything to
# "flipbaz" (run as root). Safe to re-run: every step checks whether it is already done.
#
#   cd /www/wwwroot/flipbuz && git pull && bash scripts/server/rename-from-flipbuz.sh
#
# 1. Database login: adds the login 'flipbaz' (same database, same rights), password in /root/.mongodb-flipbaz.
# 2. Stops PM2 app 'flipbuz' and moves /www/wwwroot/flipbuz to /www/wwwroot/flipbaz.
# 3. Points .env.local at the new login and folder.
# 4. Runs scripts/server/setup.sh from the new folder: builds, starts PM2 app 'flipbaz', rewrites the nginx config for
#    flipbaz.com (limits named flipbaz_*, certificate in /etc/ssl/flipbaz).
# 5. Removes what is left of the old name: the 'flipbuz' login, /etc/ssl/flipbuz, the old PM2 logs.
# The data itself is not touched: it stays in the same database (FlipBaz).
set -euo pipefail

main() {

OLD=flipbuz
NEW=flipbaz
OLD_DIR=/www/wwwroot/$OLD
NEW_DIR=/www/wwwroot/$NEW
OLD_CREDS=/root/.mongodb-$OLD
NEW_CREDS=/root/.mongodb-$NEW
SERVER_CREDS=/root/.mongodb-sellpify # admin login of this server's MongoDB
export DOMAIN=${DOMAIN:-flipbaz.com}

say()  { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
warn() { printf '\n\033[1;33m!!  %s\033[0m\n' "$*"; }
die()  { printf '\n\033[1;31mXX  %s\033[0m\n' "$*"; exit 1; }

[ "$(id -u)" = 0 ] || die "Please run this as root."
if [ -d "$OLD_DIR" ] && [ -d "$NEW_DIR" ]; then
  die "Both $OLD_DIR and $NEW_DIR exist. Keep the one with .env.local in it and move the other away, then run this again."
fi
APP_DIR=$NEW_DIR
[ -d "$OLD_DIR" ] && APP_DIR=$OLD_DIR
ENV_FILE="$APP_DIR/.env.local"
[ -f "$ENV_FILE" ] || die "$ENV_FILE not found."
[ -f "$APP_DIR/scripts/server/setup.sh" ] && grep -q "^APP=$NEW\$" "$APP_DIR/scripts/server/setup.sh" ||
  die "The code in $APP_DIR is old. Run first:  cd $APP_DIR && git pull"
[ -f "$SERVER_CREDS" ] || die "$SERVER_CREDS not found."

umask 077
URI=$(grep -m1 '^MONGODB_URI=' "$ENV_FILE" | cut -d= -f2- | tr -d '\r' | sed -E "s/^[[:space:]]*[\"']?//; s/[\"']?[[:space:]]*$//")
case "$URI" in mongodb://*@127.0.0.1:27017/*) ;; *) die "MONGODB_URI in .env.local isn't this server's MongoDB. Run scripts/server/setup.sh first." ;; esac
DB=$(printf '%s' "$URI" | sed -E 's#^mongodb://[^/]+/([^?]*).*#\1#')
[ -n "$DB" ] || die "MONGODB_URI has no database name."

# ------------------------------------------------------------ 1. login
say "1/5 Database login '$NEW'"
if [ ! -f "$NEW_CREDS" ]; then
  [ -f "$OLD_CREDS" ] || die "Neither $OLD_CREDS nor $NEW_CREDS found."
  sed "s/$OLD/$NEW/g" "$OLD_CREDS" > "$NEW_CREDS"
  chmod 600 "$NEW_CREDS"
fi
. "$NEW_CREDS"
. "$SERVER_CREDS"
ADMIN_URI="mongodb://admin:$ADMIN_PW@127.0.0.1:27017/?authSource=admin&directConnection=true"
APP_PW="$APP_PW" DB="$DB" U="$NEW" mongosh --quiet "$ADMIN_URI" --eval '
  const d = db.getSiblingDB(process.env.DB);
  const roles = [{ role: "readWrite", db: process.env.DB }, { role: "dbAdmin", db: process.env.DB }];
  if (d.getUser(process.env.U)) d.updateUser(process.env.U, { pwd: process.env.APP_PW, roles });
  else d.createUser({ user: process.env.U, pwd: process.env.APP_PW, roles });' >/dev/null ||
  die "Could not create the login '$NEW'. Nothing else was changed."
NEW_URI="mongodb://$NEW:$APP_PW@127.0.0.1:27017/$DB?authSource=$DB&directConnection=true"
mongosh --quiet "$NEW_URI" --eval 'db.runCommand({ ping: 1 }).ok' 2>/dev/null | grep -q 1 ||
  die "The new login '$NEW' does not work. Nothing else was changed."
echo "OK   login '$NEW' can read and write database '$DB'"

# ------------------------------------------------------------ 2. folder
say "2/5 Folder $NEW_DIR"
if pm2 describe "$OLD" >/dev/null 2>&1; then
  pm2 delete "$OLD" >/dev/null
  pm2 save >/dev/null
  echo "OK   PM2 app '$OLD' stopped (the site is down until step 4 finishes)"
fi
if [ "$APP_DIR" = "$OLD_DIR" ]; then
  mv -T "$OLD_DIR" "$NEW_DIR"
  APP_DIR=$NEW_DIR
  ENV_FILE="$APP_DIR/.env.local"
fi
echo "OK   code in $APP_DIR"

# ------------------------------------------------------------ 3. settings
say "3/5 Settings (.env.local)"
TMP=$(mktemp)
trap 'rm -f "$TMP"' EXIT
awk -v u="$NEW_URI" '/^MONGODB_URI=/ && !done { print "MONGODB_URI=\"" u "\""; done = 1; next } { print }' "$ENV_FILE" |
  sed "s#$OLD_DIR#$NEW_DIR#g" > "$TMP"
cat "$TMP" > "$ENV_FILE"
chmod 600 "$ENV_FILE"
echo "OK   .env.local uses login '$NEW'"

# ------------------------------------------------------------ 4. build, start, nginx
say "4/5 Building and starting '$NEW' (a few minutes)"
bash "$APP_DIR/scripts/server/setup.sh"
pm2 describe "$NEW" >/dev/null 2>&1 || die "PM2 app '$NEW' is not running. See the output above."

# ------------------------------------------------------------ 5. clean up the old name
say "5/5 Removing the old name"
mongosh --quiet "$ADMIN_URI" --eval "const d = db.getSiblingDB('$DB'); if (d.getUser('$OLD')) d.dropUser('$OLD');" >/dev/null &&
  echo "OK   login '$OLD' removed" || warn "Could not remove the login '$OLD' (harmless)."
rm -f "$OLD_CREDS"
if grep -rqs "/etc/ssl/$OLD" /etc/nginx /www/server/panel/vhost/nginx 2>/dev/null; then
  warn "An nginx config still uses /etc/ssl/$OLD, so it was kept: $(grep -rls "/etc/ssl/$OLD" /etc/nginx /www/server/panel/vhost/nginx 2>/dev/null | tr '\n' ' ')"
else
  rm -rf "/etc/ssl/$OLD"
fi
rm -f /root/.pm2/logs/$OLD-*.log
for d in /root/mongo-backup/$OLD-atlas-*; do
  if [ -e "$d" ]; then mv -T "$d" "${d/$OLD-atlas-/$NEW-atlas-}"; fi
done
if crontab -l 2>/dev/null | grep -q "$OLD"; then warn "Your crontab still mentions '$OLD' (crontab -e to fix)."; fi
if grep -rqs "$OLD" /etc/nginx/conf.d /www/server/panel/vhost/nginx 2>/dev/null; then
  warn "These nginx configs still mention '$OLD': $(grep -rls "$OLD" /etc/nginx/conf.d /www/server/panel/vhost/nginx 2>/dev/null | tr '\n' ' ')"
fi
pm2 save >/dev/null

say "Done"
echo "Flip Baz now runs as PM2 app '$NEW' from $NEW_DIR (database '$DB', login '$NEW')."
echo "  Updates:  bash $NEW_DIR/scripts/deploy.sh"
echo "  Logs:     pm2 logs $NEW"
echo "Your terminal may still be in the old folder: cd $NEW_DIR"
}

main "$@"
