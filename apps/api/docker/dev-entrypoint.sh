#!/bin/sh
# Local development entrypoint (used by compose.yaml only; the production image keeps the Dockerfile CMD).
# Idempotent: safe to run on every container start.
set -e
cd /srv/app

# Symfony's Dotenv needs a .env file; seed it from the commit-safe example. Real values come from
# the container environment (compose) or a gitignored .env.local, which both override .env.
[ -f .env ] || cp .env.example .env

if [ ! -f vendor/autoload_runtime.php ]; then
  echo "[entrypoint] composer install"
  composer install --no-interaction --prefer-dist --no-progress
fi

# JWT keypair (gitignored: config/jwt/*.pem). Generated once with the JWT_PASSPHRASE from the environment.
if [ ! -f config/jwt/private.pem ]; then
  echo "[entrypoint] generating JWT keypair"
  php bin/console lexik:jwt:generate-keypair --skip-if-exists --no-interaction
fi

echo "[entrypoint] running migrations"
php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration

# Files created here live on the bind mount: hand them back to the host user, and let Apache
# (www-data) write the cache/logs.
mkdir -p var/cache var/log
HOST_UID=$(stat -c %u composer.json); HOST_GID=$(stat -c %g composer.json)
chown -R "$HOST_UID:$HOST_GID" var vendor config/jwt .env 2>/dev/null || true
chmod -R a+rwX var
chmod 0644 config/jwt/*.pem 2>/dev/null || true

exec apache2-foreground
