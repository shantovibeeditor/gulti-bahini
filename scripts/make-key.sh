#!/bin/sh
# Makes the Android signing key once, outside the project. Updates only install over the old app if this same key signs them, so keep it.
set -e; D="$HOME/.gulti-bahini"; [ -f "$D/key.p12" ] && { echo "key already exists in $D"; exit 0; }
umask 077; mkdir -p "$D"; openssl rand -hex 16 > "$D/pass"
openssl req -x509 -newkey rsa:2048 -nodes -days 10000 -subj "/CN=Gulti Bahini" -keyout "$D/k.pem" -out "$D/c.pem" 2>/dev/null
openssl pkcs12 -export -name gulti -inkey "$D/k.pem" -in "$D/c.pem" -out "$D/key.p12" -passout "file:$D/pass"; rm "$D/k.pem" "$D/c.pem"; echo "key saved in $D"
