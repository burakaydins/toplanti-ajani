#!/bin/sh
# İlk kurulum: birkaç soru sorar, .env dosyasını yazar ve uygulamayı başlatır.
cd "$(dirname "$0")" || exit 1

if [ -e .env ]; then
  echo ".env dosyası zaten var, dokunmadım. Başlatmak için: docker compose up -d --build"
  exit 0
fi

start=${KUR_BASLATMA:-1}
if [ "$start" = 1 ] && ! docker compose version >/dev/null 2>&1; then
  echo "Docker bulunamadı. Önce Docker Desktop'ı (ya da Colima ve docker compose) kur."
  exit 1
fi
if [ "$start" = 1 ] && ! docker info >/dev/null 2>&1; then
  echo "Docker çalışmıyor. Docker Desktop'ı aç (ya da: colima start), sonra yeniden dene."
  exit 1
fi

# ask DEĞİŞKEN "soru" [gizli]
ask() {
  printf '%s: ' "$2"
  if [ "$3" = gizli ] && [ -t 0 ]; then
    stty -echo
    IFS= read -r reply || { stty echo; exit 1; }
    stty echo
    echo
  else
    IFS= read -r reply || exit 1
  fi
  case "$reply" in
    *"'"*) echo "Tek tırnak (') kullanma."; reply= ;;
  esac
  eval "$1=\$reply"
}

trap 'stty echo 2>/dev/null; exit 1' INT TERM

email=
while [ -z "$email" ]; do ask email "Giriş için e-posta adresin"; done

password=
while [ ${#password} -lt 8 ]; do ask password "Uygulama şifren (en az 8 karakter)" gizli; done

echo
echo "Gemini anahtarı: https://aistudio.google.com/apikey (faturalandırması açık bir projeden al)."
key=
while [ -z "$key" ]; do ask key "Gemini API anahtarın" gizli; done

echo
echo "Model adı ve fiyatı: https://ai.google.dev/gemini-api/docs/pricing"
model=
while [ -z "$model" ]; do ask model "Model adı (hızlı ve ucuz bir 'flash' modeli)"; done

# price DEĞİŞKEN "soru"
price() {
  while :; do
    ask value "$2"
    value=$(printf '%s' "$value" | tr ',' '.')
    case "$value" in
      '' | *[!0-9.]* | *.*.* | .) echo "Yalnız sayı yaz, ör. 0.5" ;;
      *) eval "$1=\$value"; return ;;
    esac
  done
}
price input "1 milyon giriş tokeni kaç dolar"
price output "1 milyon çıkış tokeni kaç dolar"

random() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }

# Portta bir program varsa sıradakine geç. curl 7 = bağlantı reddedildi, yani boş.
free_port() {
  p=$1
  if command -v curl >/dev/null 2>&1; then
    while :; do
      curl -s -o /dev/null -m 2 "http://localhost:$p"
      [ $? = 7 ] && break
      p=$((p + 1))
    done
  fi
  echo "$p"
}
port=$(free_port 3000)
db_port=$(free_port 5432)

# Veritabanı daha önce kurulduysa şifresi değişmez; yeni kurulumda rastgele olur.
db=toplanti
if ! docker volume inspect "${COMPOSE_PROJECT_NAME:-toplanti-ajani}_pgdata" >/dev/null 2>&1; then db=$(random 16); fi

umask 077
K_APP_PORT=$port \
K_DB_PORT=$db_port \
K_APP_BASE_URL="http://localhost:$port" \
K_AUTH_SECRET=$(random 32) \
K_POSTGRES_PASSWORD=$db \
K_DATABASE_URL="postgres://app:$db@localhost:$db_port/toplanti" \
K_ADMIN_EMAIL="'$email'" \
K_ADMIN_PASSWORD="'$password'" \
K_LLM_MODE=gemini \
K_FALLBACK_MODE=gemini \
K_TRANSCRIPTION_MODE=gemini \
K_GEMINI_API_KEY="'$key'" \
K_GEMINI_MODEL="'$model'" \
K_GEMINI_PRICE_INPUT_PER_1M=$input \
K_GEMINI_PRICE_OUTPUT_PER_1M=$output \
  awk '{
    at = index($0, "=")
    name = "K_" substr($0, 1, at - 1)
    if (at > 1 && name in ENVIRON) print substr($0, 1, at) ENVIRON[name]
    else print
  }' .env.example > .env || exit 1

echo
echo ".env hazır."
[ "$start" = 1 ] || exit 0

echo "Uygulama kuruluyor; ilk seferde internet hızına göre uzun sürebilir."
docker compose up -d --build || exit 1
echo
echo "Hazır: http://localhost:$port  (e-postan ve şifrenle gir)"
