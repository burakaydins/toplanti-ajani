#!/bin/sh
# Uygulamaya giriş şifresini değiştirir. Yazılan şifre ekranda görünmez.
cd "$(dirname "$0")" || exit 1
trap 'stty echo' EXIT INT TERM
stty -echo
printf 'Yeni sifre: '; IFS= read -r one; echo
printf 'Tekrar: '; IFS= read -r two; echo
stty echo
[ "$one" = "$two" ] || { echo "Iki sifre ayni degil."; exit 1; }
printf '%s' "$one" | docker compose exec -T worker npx tsx src/worker/set-password.ts
