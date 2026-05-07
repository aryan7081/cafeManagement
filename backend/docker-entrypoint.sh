#!/bin/sh
set -e

if [ -n "$DATABASE_URL" ]; then
  python manage.py migrate --noinput
fi

exec gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3
