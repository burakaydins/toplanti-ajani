#!/bin/sh
# Gmail uygulama şifresini sorar ve .env dosyasına yazar. Şifre ekrana basılmaz.
cd "$(dirname "$0")" || exit 1
printf 'Uygulama sifresini yapistir ve Enter a bas: '
stty -echo; IFS= read -r pass; stty echo; echo
pass="$(printf '%s' "$pass" | tr -d '[:space:]')"
case "$pass" in
  *[!a-z]* | "") echo "Bu bir uygulama sifresine benzemiyor (16 kucuk harf olmali)."; exit 1 ;;
esac
[ ${#pass} -eq 16 ] || { echo "Sifre 16 harf olmali, ${#pass} harf geldi."; exit 1; }
sed -i '' "s|^SMTP_PASS=.*|SMTP_PASS=$pass|" .env && docker compose up -d && echo "Sifre eklendi"
