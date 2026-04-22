#!/usr/bin/env bash
set -e

npm run build

rm /var/home/terry/.var/app/me.amankhanna.opendeck/data/opendeck/logs/opendeck.log

exec /usr/bin/flatpak run \
    --branch=stable \
    --arch=x86_64 \
    --command=opendeck \
    me.amankhanna.opendeck