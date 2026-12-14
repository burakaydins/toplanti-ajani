#!/bin/sh
# Panoya kopyalanan Gemini anahtarını .env dosyasına yazar. Anahtar ekrana basılmaz.
cd "$(dirname "$0")" || exit 1
key="$(pbpaste)"
case "$key" in
  *[!A-Za-z0-9._-]*) echo "Panodaki metin anahtara benzemiyor. Önce anahtarı kopyala."; exit 1 ;;
  AQ.* | AIza*) ;;
  *) echo "Panoda Gemini anahtarı yok. Önce anahtarı kopyala."; exit 1 ;;
esac
sed -i '' "s|^GEMINI_API_KEY=.*|GEMINI_API_KEY=$key|" .env && docker compose up -d && echo "Anahtar eklendi"
