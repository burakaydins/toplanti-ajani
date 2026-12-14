#!/bin/sh
# Toplantının sesini (karşı taraf + mikrofonun) kaydeder; uygulama dosyayı kendiliğinden alır.
cd "$(dirname "$0")" || exit 1
root="$(sed -n 's/^ZOOM_DIR=//p' .env)"
[ -n "$root" ] && [ -d "$root" ] || { echo ".env dosyasinda ZOOM_DIR gecerli bir klasor olmali."; exit 1; }
command -v ffmpeg >/dev/null || PATH="$PATH:/opt/homebrew/bin"

if [ ! -x .bin/kaydet ] || [ kayit-araci/Kaydet.swift -nt .bin/kaydet ]; then
  echo "Kayit araci hazirlaniyor (ilk seferde bir dakika surebilir)..."
  mkdir -p .bin && swiftc -O -parse-as-library kayit-araci/Kaydet.swift -o .bin/kaydet || exit 1
fi

echo "Katilimcilara kayit aldigini soyleyip onaylarini aldin mi? (e/h)"
read -r answer
[ "$answer" = "e" ] || { echo "Kayit baslatilmadi."; exit 0; }

dir="$root/Mac kayitlari/$(date '+%Y-%m-%d %H.%M.%S')"
mkdir -p "$dir" || exit 1
: > "$dir/.kaydediliyor"
start="$(date +%s)"
# Ctrl+C kaydı bozar; bitirmek için Enter.
trap 'echo; echo "Bitirmek icin Enter a bas."' INT

if ! .bin/kaydet "$dir/ham.mp4"; then
  rm -rf "$dir"
  exit 1
fi

echo "Ses dosyasi hazirlaniyor..."
tracks="$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$dir/ham.mp4" | wc -l | tr -d ' ')"
if [ "$tracks" -ge 2 ]; then
  ffmpeg -v error -i "$dir/ham.mp4" -filter_complex '[0:a:0][0:a:1]amix=inputs=2:duration=longest:normalize=0[a]' \
    -map '[a]' -ac 1 -b:a 96k "$dir/ses.tmp.m4a"
else
  echo "Uyari: yalniz bir ses kanali kaydedildi (mikrofon ya da sistem sesi eksik olabilir)."
  ffmpeg -v error -i "$dir/ham.mp4" -vn -ac 1 -b:a 96k "$dir/ses.tmp.m4a"
fi || { echo "Donusturulemedi. Ham kayit duruyor: $dir/ham.mp4"; exit 1; }

printf '{"start":%s,"end":%s}\n' "$start" "$(date +%s)" > "$dir/aralik.json"
mv "$dir/ses.tmp.m4a" "$dir/ses.m4a"
rm "$dir/ham.mp4" "$dir/.kaydediliyor"
echo "Kayit tamam. Birkac dakika icinde uygulamada gorunecek."
