#!/usr/bin/env bash
# Moves flipbuz.com's database from MongoDB Atlas to the MongoDB already running on this server (installed for
# sellpify.com by its scripts/server/mongo-local.sh: 127.0.0.1 only, logins required, replica set rs0). Run as root.
# Safe to re-run. scripts/server/setup.sh runs it for you on the first setup.
#
#   bash /www/wwwroot/flipbuz/scripts/server/mongo-local.sh
#
# 1. Gives Flip Baz its own database login (password in /root/.mongodb-flipbuz, root only). Its data stays in its own
#    database (the name in MONGODB_URI, e.g. FlipBaz), never mixed with Sellpify's.
# 2. Copies the database from the Atlas address in .env.local (copy kept in /root/mongo-backup/) and checks every
#    collection has the same number of documents. Nothing is switched if they differ.
# 3. Points .env.local at the local database (the Atlas version is kept as .env.local.atlas). If the site is already
#    running it is restarted and checked, and switched back to Atlas by itself if it does not come up.
# The nightly backup (/root/mongo-backup.sh, 02:30) dumps every database on this server, Flip Baz's included.
#
# Back to Atlas by hand:  cp .env.local.atlas .env.local && pm2 restart flipbuz --update-env
set -euo pipefail

main() {

APP=flipbuz
PORT=${PORT:-$(grep -m1 '^PORT=' "$(cd "$(dirname "$0")/../.." && pwd)/.env.local" 2>/dev/null | grep -o '[0-9]\+' || echo 4820)}
APP_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
ENV_FILE="$APP_DIR/.env.local"
SERVER_CREDS=/root/.mongodb-sellpify # admin login of this server's MongoDB
CREDS=/root/.mongodb-flipbuz
BACKUP_ROOT=/root/mongo-backup

say()  { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
warn() { printf '\n\033[1;33m!!  %s\033[0m\n' "$*"; }
die()  { printf '\n\033[1;31mXX  %s\033[0m\n' "$*"; exit 1; }

[ "$(id -u)" = 0 ] || die "Please run this as root."
[ -f "$ENV_FILE" ] || die "$ENV_FILE not found. Put Flip Baz's settings there first (see scripts/server/setup.sh)."
[ -f "$SERVER_CREDS" ] || die "$SERVER_CREDS not found: this server's MongoDB wasn't set up by Sellpify's mongo-local.sh."
command -v mongosh >/dev/null 2>&1 && command -v mongodump >/dev/null 2>&1 || die "mongosh / mongodump are missing."

umask 077
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# .env.local values may be quoted (MONGODB_URI="mongodb+srv://…"), possibly with spaces around or only an opening
# quote after a paste: strip all of that, whatever the mix.
CUR_URI=$(grep -m1 '^MONGODB_URI=' "$ENV_FILE" | cut -d= -f2- | tr -d '\r' |
  sed -E "s/^[[:space:]]*[\"']?//; s/[\"']?[[:space:]]*$//")
[ -n "$CUR_URI" ] || die "MONGODB_URI is missing in $ENV_FILE."
case "$CUR_URI" in mongodb://* | mongodb+srv://*) ;; *) die "MONGODB_URI in $ENV_FILE doesn't start with mongodb:// or mongodb+srv://." ;; esac
case "$CUR_URI" in *@127.0.0.1:27017/*)
  say "Already done"
  echo "Flip Baz already uses this server's MongoDB."
  return 0 ;;
esac
DB=$(printf '%s' "$CUR_URI" | sed -E 's#^mongodb(\+srv)?://[^/]+/?([^?]*).*#\2#')
[ -n "$DB" ] || die "MONGODB_URI has no database name (…mongodb.net/<name>?…). Add it and run this again."

. "$SERVER_CREDS"
ADMIN_URI="mongodb://admin:$ADMIN_PW@127.0.0.1:27017/?authSource=admin&directConnection=true"
mongosh --quiet "$ADMIN_URI" --eval 'db.runCommand({ ping: 1 }).ok' 2>/dev/null | grep -q 1 ||
  die "Can't log in to this server's MongoDB with $SERVER_CREDS. Is mongod running? (systemctl status mongod)"
# Never write over another site's database: Sellpify's has `transactions` and `payouts`, Flip Baz has neither.
taken=0
U="$ADMIN_URI" D="$DB" mongosh --quiet --nodb --eval '
  const names = connect(process.env.U).getSiblingDB(process.env.D).getCollectionNames();
  if (names.includes("transactions") && names.includes("payouts")) quit(3);' >/dev/null 2>&1 || taken=$?
[ "$taken" = 3 ] && die "Database '$DB' on this server looks like Sellpify's. Give Flip Baz its own name in MONGODB_URI."

# --------------------------------------------------------------- 1. login
say "1/3 Login for Flip Baz"
if [ ! -f "$CREDS" ]; then
  printf '# Flip Baz MongoDB login (written by flipbuz scripts/server/mongo-local.sh)\nAPP_PW=%s\n' "$(openssl rand -hex 24)" > "$CREDS"
fi
. "$CREDS"
ADMIN_PW="$ADMIN_PW" APP_PW="$APP_PW" DB="$DB" APP="$APP" mongosh --quiet "$ADMIN_URI" --eval '
  const d = db.getSiblingDB(process.env.DB);
  const roles = [{ role: "readWrite", db: process.env.DB }, { role: "dbAdmin", db: process.env.DB }];
  if (d.getUser(process.env.APP)) d.updateUser(process.env.APP, { pwd: process.env.APP_PW, roles });
  else d.createUser({ user: process.env.APP, pwd: process.env.APP_PW, roles });' >/dev/null
LOCAL_URI="mongodb://$APP:$APP_PW@127.0.0.1:27017/$DB?authSource=$DB&directConnection=true"
echo "OK   login '$APP' can read and write database '$DB' (only that one)"

# --------------------------------------------------------------- 2. copy
say "2/3 Copying '$DB' from Atlas"
OUT="$BACKUP_ROOT/flipbuz-atlas-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$OUT"
printf "uri: '%s'\n" "$CUR_URI" > "$TMP/src.yaml"
printf "uri: '%s'\n" "$ADMIN_URI" > "$TMP/dst.yaml"
mongodump --config="$TMP/src.yaml" --db="$DB" --out="$OUT" --quiet ||
  die "Could not read from Atlas. In Atlas > Network Access allow this server's IP ($(curl -s --max-time 5 https://api.ipify.org || echo 'this server')), then run this again. Nothing was changed."
mongorestore --config="$TMP/dst.yaml" --dir="$OUT" --nsInclude="$DB.*" --drop --quiet || die "Could not write the copy. Nothing was switched."

COUNT_JS='const d = connect(process.env.U).getSiblingDB(process.env.D);
  print(d.getCollectionNames().filter((c) => !c.startsWith("system.")).sort()
    .map((c) => c + "=" + d.getCollection(c).countDocuments()).join("\n"));'
U="$CUR_URI" D="$DB" mongosh --quiet --nodb --eval "$COUNT_JS" > "$TMP/atlas.txt"
U="$LOCAL_URI" D="$DB" mongosh --quiet --nodb --eval "$COUNT_JS" > "$TMP/local.txt"
if ! diff -q "$TMP/atlas.txt" "$TMP/local.txt" >/dev/null; then
  diff "$TMP/atlas.txt" "$TMP/local.txt" || true
  die "The copy does not match Atlas (above: Atlas < > local). Nothing was switched. Run this again."
fi
sed 's/^/     /' "$TMP/local.txt"
echo "OK   all $(grep -c . "$TMP/local.txt") collections copied, same document counts as Atlas"

# --------------------------------------------------------------- 3. switch
say "3/3 Switching Flip Baz to this server's database"
cp -p "$ENV_FILE" "$ENV_FILE.atlas"
awk -v u="$LOCAL_URI" '/^MONGODB_URI=/ && !done { print "MONGODB_URI=\"" u "\""; done = 1; next } { print }' "$ENV_FILE" > "$TMP/env"
cat "$TMP/env" > "$ENV_FILE"

if pm2 describe "$APP" >/dev/null 2>&1; then
  cd "$APP_DIR"
  pm2 restart "$APP" --update-env >/dev/null
  ok=0
  for i in $(seq 1 18); do
    sleep 5
    if [ "$(curl -s -o /dev/null -m 15 -w '%{http_code}' "http://127.0.0.1:$PORT/")" = 200 ]; then ok=1; break; fi
  done
  if [ "$ok" != 1 ]; then
    cat "$ENV_FILE.atlas" > "$ENV_FILE"
    pm2 restart "$APP" --update-env >/dev/null
    pm2 logs "$APP" --err --lines 15 --nostream 2>/dev/null | tail -15 || true
    die "Flip Baz did not come up on the local database, so it was switched back to Atlas (still running)."
  fi
  echo "OK   site answers on the local database"
else
  echo "OK   .env.local points at the local database (the site starts on it)"
fi

say "Done"
echo "Flip Baz uses MongoDB on this server (database '$DB', login '$APP')."
echo "  Atlas copy taken just now:  $OUT"
echo "  Nightly backups:            /root/mongo-backup/nightly-*.gz (all databases, 02:30, 14 days)"
echo "  Password:                   $CREDS"
echo "  Back to Atlas:              cp $ENV_FILE.atlas $ENV_FILE && pm2 restart $APP --update-env"
echo "Keep the Atlas database for a few days before deleting it."
}

main "$@"
