#!/bin/sh
set -eu
: "${APP_KEY:?Set a persistent APP_KEY}"
: "${APP_URL:?Set the public APP_URL}"
: "${DB_URL:?Set the dedicated Neon connection URL}"
php artisan migrate --force
php artisan config:cache
php artisan view:cache
exec /usr/bin/supervisord -c /etc/supervisor/supervisord.conf
