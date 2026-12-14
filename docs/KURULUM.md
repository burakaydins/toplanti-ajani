# Kurulum

## 1. Docker
macOS'ta Docker Desktop ya da daha hafif olan Colima:
```bash
brew install colima docker docker-compose
```
```bash
colima start --cpu 4 --memory 4 --disk 15
```
`docker compose` bulunamazsa `~/.docker/config.json` dosyasına
`"cliPluginsExtraDirs": ["/opt/homebrew/lib/docker/cli-plugins"]` ekle.
Bilgisayar yeniden açılınca `colima start` çalıştır. En az 5 GB boş disk bırak.

## 2. .env
```bash
cp .env.example .env
```
- `AUTH_SECRET`: `openssl rand -base64 32` çıktısı.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`: ilk açılışta bu kullanıcı oluşturulur. Sonradan `.env`'i
  değiştirmek mevcut şifreyi değiştirmez.
- `APP_PORT` ve `APP_BASE_URL`: 3000 portu doluysa ikisini de başka bir porta al.
- Açıklamaları değerlerle aynı satıra yazma.

## 3. Gemini anahtarı ve aylık kredi
Faturalandırma **açık** bir projeden alınmış anahtar kullan. Ücretsiz katmanda gönderilen içerik
Google tarafından ürün geliştirmek için kullanılabiliyor.

1. Pro üyeliğinin olduğu Google hesabıyla Google AI Studio'ya gir.
2. Google Developer Program profilini oluştur, bir Google Cloud faturalandırma hesabı aç ve aylık
   krediyi bu hesaba etkinleştir.
3. Faturalandırma bağlı projeden bir API anahtarı oluştur: `GEMINI_API_KEY`.
4. Google Cloud'da 10 $'lık bütçe ve uyarı tanımla (Billing → Budgets & alerts).
5. Uygulamada Ayarlar → "Bağlantıyı test et", sonra kredinin kullanıldığını Cloud faturalandırma
   ekranından doğrula.

Ayrıca `GEMINI_MODEL` (güncel model listesinden hızlı/ucuz bir model) ile
`GEMINI_PRICE_INPUT_PER_1M` ve `GEMINI_PRICE_OUTPUT_PER_1M` (fiyat sayfasından, dolar) doldur.
Fiyatlar boşsa bütçe hesaplanamayacağı için Gemini kullanılmaz, Groq'a geçilir.

Araştırma görevleri için `GEMINI_SEARCH_PRICE_PER_1000` ve `GEMINI_SEARCH_FREE_PER_MONTH` değerlerini de
fiyat sayfasından yaz.

## 4. Groq anahtarı
console.groq.com üzerinden ücretsiz bir anahtar al: `GROQ_API_KEY`. Varsayılan ayarda yazıya dökme ve
yedek analiz bunu kullanır.

- Yalnız Gemini ile çalışmak için `TRANSCRIPTION_MODE=gemini`; bu durumda Groq anahtarı olmadan yedek
  mod çalışmaz.
- Gemini kurmadan yalnız Groq ile çalışmak için `LLM_MODE=free`.

## 5. E-posta (isteğe bağlı)
Gmail için uygulama şifresi oluştur: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`,
`SMTP_PASS`, `SMTP_FROM`. Boş bırakılırsa bildirim gitmez ve e-posta görevleri hata verir.

## 6. Kayıt klasörü (isteğe bağlı)
`ZOOM_DIR` değerine Zoom'un kayıt klasörünün tam yolunu yaz (Mac'te genelde `/Users/<ad>/Documents/Zoom`).
Yeni kayıtlar kendiliğinden alınır; `kayit.sh` de bu klasörü kullanır. Boş bırakılırsa kapalıdır.

## 7. Çalıştır
```bash
docker compose up -d --build
```
```bash
docker compose logs -f app worker
```

## Yedekler
Her gün `/data/backups` içine alınır, son 7 tanesi tutulur:
```bash
docker compose cp worker:/data/backups ./yedekler
```
