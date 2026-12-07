#!/usr/bin/env bash
# Deploy flipbaz.com with (almost) no downtime, the same way as sellpify.com and the rankkw sites:
# the new build goes into .next-build while the live site keeps serving .next; only a complete build is swapped in,
# then the app restarts and a check runs. A build that does not come up is rolled back by itself.
#
# Usage (on the server, in /www/wwwroot/flipbaz):   bash scripts/deploy.sh
# Roll back to the previous build by hand:
#   mv .next .next-bad && mv .next-old .next && pm2 restart flipbaz
set -euo pipefail
cd "$(dirname "$0")/.."

APP=flipbaz
# The port setup.sh picked, kept in .env.local (PORT="…").
PORT=${PORT:-$(grep -m1 '^PORT=' .env.local 2>/dev/null | grep -o '[0-9]\+' || echo 4820)}
CHECK="http://127.0.0.1:${PORT}/"

echo "==> Pulling latest code"
git pull --ff-only

echo "==> Installing packages"
npm ci --no-audit --no-fund

echo "==> Building into .next-build (the live site keeps running meanwhile)"
rm -rf .next-build
# The build reads .env.local too (NEXT_PUBLIC_* values are built into the pages).
if ! NEXT_DIST_DIR=.next-build npm run build; then
  echo
  echo "!! Build failed. The live site was NOT touched and is still running the old version."
  rm -rf .next-build
  exit 1
fi

for f in BUILD_ID required-server-files.json routes-manifest.json prerender-manifest.json server; do
  if [ ! -e ".next-build/$f" ]; then
    echo "!! The new build is incomplete (.next-build/$f is missing). The live site was NOT touched."
    exit 1
  fi
done

# Put build folder $1 in place as .next. `mv -T` never nests a folder inside a
# .next that the running app just recreated; a non-empty .next is moved aside instead.
swap_in() {
  local src="$1" i
  for i in 1 2 3 4 5 6 7 8 9 10; do
    if mv -T "$src" .next 2>/dev/null; then return 0; fi
    rm -rf .next-stray
    mv -T .next .next-stray 2>/dev/null || true
  done
  return 1
}

echo "==> Swapping in the new build"
rm -rf .next-old .next-stray
if [ -d .next ]; then mv -T .next .next-old; fi
if ! swap_in .next-build || [ ! -f .next/BUILD_ID ]; then
  echo "!! Could not put the new build in place. Restoring the previous one."
  [ -d .next-old ] && swap_in .next-old || true
  pm2 restart "$APP" --update-env || true
  exit 1
fi
rm -rf .next-stray

# Data changes the new code expects (safe to repeat; see scripts/migrate-*.js).
echo "==> Database migration"
if ! npm run --silent migrate:buyers || ! npm run --silent migrate:marketplace; then
  echo "!! The migration failed. Restoring the previous build; the live site keeps running the old version."
  rm -rf .next-failed; mv -T .next .next-failed || true
  [ -d .next-old ] && swap_in .next-old || true
  exit 1
fi

# One-time price update: plans still on the old Rs 1,499/month crossed-out price
# move to Rs 2,499/month. Plans edited in Admin → Plans are left alone. Not fatal.
npm run --silent plans:regular-price -- --only-old || echo "!! Could not update plan prices (the site itself is fine). Run: npm run plans:regular-price"

echo "==> Restarting"
if pm2 describe "$APP" >/dev/null 2>&1; then
  pm2 restart "$APP" --update-env
else
  pm2 start ecosystem.config.cjs
fi
pm2 save >/dev/null

# The homepage reads from the database, so a 200 means the app and the database both work.
echo "==> Checking the site"
ok=0
for i in $(seq 1 18); do
  sleep 5
  if [ "$(curl -s -o /dev/null -m 15 -w '%{http_code}' "$CHECK")" = 200 ]; then ok=1; break; fi
done
if [ "$ok" = 1 ]; then
  echo "OK   flipbaz answers on $CHECK. Previous build kept in .next-old."
  # Make sure the permanent logins (scripts/seed-accounts.js) exist in THIS server's
  # database. Only creates/repairs those accounts; never clears anything.
  echo "==> Permanent accounts"
  npm run --silent seed:accounts || echo "!! Could not update the permanent accounts (the site itself is fine). Run: npm run seed:accounts"
else
  echo "!! The new build did not answer in 90 s. Rolling back to the previous build."
  pm2 logs "$APP" --err --lines 20 --nostream 2>/dev/null | tail -20 || true
  if [ -d .next-old ]; then
    rm -rf .next-failed; mv -T .next .next-failed || true; swap_in .next-old || true
    pm2 restart "$APP" --update-env || true
    echo "!! Rolled back. The failed build is kept in .next-failed for inspection."
  fi
  exit 1
fi
