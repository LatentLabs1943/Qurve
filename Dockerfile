FROM node:22-bookworm-slim AS frontend
WORKDIR /frontend
ARG VITE_REVERB_APP_KEY
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM php:8.4-apache
RUN apt-get update && apt-get install -y --no-install-recommends \
    libfreetype6-dev libicu-dev libjpeg62-turbo-dev libonig-dev libpng-dev libpq-dev libzip-dev supervisor unzip \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install gd intl mbstring opcache pcntl pdo_pgsql zip \
    && a2enmod rewrite headers proxy proxy_http proxy_wstunnel \
    && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /var/www/html
COPY backend/ ./
COPY deploy/qurve-proxy.conf /etc/apache2/conf-available/qurve-proxy.conf
COPY deploy/supervisord.conf /etc/supervisor/conf.d/qurve.conf
COPY --from=frontend /frontend/dist/ ./public/
RUN composer install --no-dev --prefer-dist --no-interaction --optimize-autoloader \
    && chown -R www-data:www-data storage bootstrap/cache \
    && sed -ri 's!/var/www/html!/var/www/html/public!g' /etc/apache2/sites-available/*.conf \
    && printf '<Directory /var/www/html/public>\nAllowOverride All\nRequire all granted\n</Directory>\n' > /etc/apache2/conf-available/qurve.conf \
    && a2enconf qurve qurve-proxy \
    && printf 'Listen 10000\n' > /etc/apache2/ports.conf \
    && sed -ri 's!<VirtualHost \*:80>!<VirtualHost *:10000>!g' /etc/apache2/sites-available/*.conf \
    && chmod +x scripts/start.sh
ENV APP_ENV=production APP_DEBUG=false LOG_CHANNEL=stderr DB_CONNECTION=pgsql \
    SESSION_DRIVER=database CACHE_STORE=database QUEUE_CONNECTION=database BROADCAST_CONNECTION=log
EXPOSE 10000
CMD ["sh", "scripts/start.sh"]
