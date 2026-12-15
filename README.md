# Toplantı Ajanı

Toplantı kaydını yükle; özetini, kararlarını ve yapılacaklarını çıkarsın. Toplantıda **"Asistan, bunu
e-posta olarak hazırla"** dediğin işleri de taslak olarak getirsin. Hiçbiri **sen onaylamadan** yapılmaz.

![Toplantı sayfası: özet ve onay bekleyen e-posta görevi (uydurma veri)](docs/ekran/onay.png)

Uygulama kendi bilgisayarında çalışır ve kayıtların orada durur. Yazıya dökme ve analiz için **ses ve
metin Google Gemini'ye gönderilir.**

## Kurulum (dört adım, Mac ve Linux)

### 1. Docker ve Git'i kur
- **Mac:** [Docker Desktop](https://www.docker.com/products/docker-desktop/)'ı indirip aç. Git yoksa
  Terminal'e `xcode-select --install` yaz.
- **Linux:** [Docker Engine](https://docs.docker.com/engine/install/) ve `git` paketi.

Docker açık ve çalışır durumda olmalı. En az 5 GB boş disk gerekir.

### 2. Gemini anahtarını al
1. [Google AI Studio](https://aistudio.google.com/apikey)'da bir API anahtarı oluştur.
   Faturalandırması **açık** bir projeden al: ücretsiz katmanda gönderdiğin içerik Google tarafından
   ürün geliştirmede kullanılabilir.
2. [Fiyat sayfasını](https://ai.google.dev/gemini-api/docs/pricing) aç, hızlı ve ucuz bir **flash**
   modeli seç. Kurulum sana üç şey soracak:
   - modelin kod adı (`gemini-` ile başlar)
   - 1 milyon **giriş** tokeni fiyatı (dolar)
   - 1 milyon **çıkış** tokeni fiyatı (dolar)

Fiyatlar harcama sınırı için gerekli: aylık sınır (varsayılan 9 $) dolunca uygulama durup bekler.

### 3. İndir ve kur
Terminal'e sırayla yapıştır:
```bash
git clone https://github.com/burakaydins/toplanti-ajani.git
```
```bash
cd toplanti-ajani && ./kur.sh
```
Betik e-postanı, belirleyeceğin şifreyi ve yukarıdaki bilgileri sorar (yazdığın şifre ve anahtar
ekranda görünmez), sonra uygulamayı kurar. İlk kurulum internet hızına göre 5-15 dakika sürebilir.

### 4. Aç ve kullan
Betiğin sonunda yazan adresi (genelde http://localhost:3000) tarayıcıda aç, giriş yap ve
**Kayıt yükle** alanına bir ses ya da video dosyası bırak (mp4, m4a, mp3, wav).

## Nasıl kullanılır
1. Kaydı yükle. Kısa bir kayıt bir dakika kadar sürer.
2. Özet, kararlar, aksiyonlar ve açık soruları oku.
3. Görevleri kontrol et, gerekirse düzelt ve **onayla**:

| Toplantıda dersen | Onayladığında |
|---|---|
| "Asistan, bunu e-posta olarak hazırla" | E-posta gönderilir (e-posta ayarı gerekir) |
| "Asistan, bunun dokümanını hazırla" | İndirilebilir doküman çıkar |
| "Asistan, bunu araştır" | Web'de araştırıp kaynaklı not verir |
| "Asistan, yapılacaklara ekle" | Yapılacaklar listene eklenir |
| "Asistan, takvime koy" | Takvime eklenecek `.ics` dosyası verir |

Notları indirebilir, kopyalayabilir ya da e-postayla paylaşabilirsin. Kayıt almadan önce
katılımcılardan izin iste.

## Günlük işler
Hepsi proje klasöründe çalıştırılır.

**Bilgisayarı yeniden açınca:** Docker'ı aç (Colima kullanıyorsan `colima start`); uygulama kendiliğinden başlar.

**Durdurmak:**
```bash
docker compose stop
```
**Yeniden başlatmak:**
```bash
docker compose up -d
```
**Yeni sürüme geçmek:**
```bash
git pull && docker compose up -d --build
```
**Giriş şifresini değiştirmek:**
```bash
./sifre-degistir.sh
```
**Yedekleri almak** (her gün otomatik alınır, son 7 tanesi tutulur):
```bash
docker compose cp worker:/data/backups ./yedekler
```
> `docker compose down -v` komutundaki `-v` bütün toplantılarını siler.

## İsteğe bağlı
`.env` dosyasını düzenle, sonra `docker compose up -d` çalıştır.
- **E-posta göndermek:** `SMTP_` satırları. Gmail için [uygulama şifresi](https://myaccount.google.com/apppasswords) gerekir.
- **Zoom kayıtlarını kendiliğinden almak:** `ZOOM_DIR` satırına Zoom kayıt klasörünün tam yolu.
- **Mac'te toplantı sesini kaydetmek:** `ZOOM_DIR` ayarlıyken `./kayit.sh` (macOS 15+, Xcode komut satırı
  araçları ve ffmpeg gerekir).

Ayrıntılar: [Kurulum belgesi](docs/KURULUM.md)

## Sorun olursa
| Belirti | Çözüm |
|---|---|
| "Docker çalışmıyor" | Docker Desktop'ı aç, açılmasını bekle, `./kur.sh`'i yeniden çalıştır |
| ".env dosyası zaten var" | Kurulum yapılmış; `docker compose up -d --build` yeter |
| "Yapay zeka kapalı" | Ayarlar → **Bağlantıyı test et**; anahtarı, model adını ve fiyatları `.env`'de kontrol et |
| Sayfa açılmıyor | `docker compose ps` üç servisi göstermeli; hata için `docker compose logs app worker` |

## Nasıl çalışır
```
kayıt → yazıya dökme → analiz (notlar + görev taslakları) → bildirim
                                        görev → senin onayın → çalıştırma
```
- **Uygulama** (Next.js) sayfaları ve onayları yönetir.
- **İşçi** (ayrı süreç, pg-boss kuyruğu) uzun işleri yapar; yarıda kalan iş yeniden denenir.
- **PostgreSQL** her şeyi saklar; eski toplantılar süresi dolunca silinir, her gün yedek alınır.
- Bütün yapay zeka çağrıları tek yerden geçer: harcama sınırı ve kayıt orada tutulur.
- Toplantıda geçen bir talimat yetki sayılmaz; dışarı etkisi olan her iş onay bekler.

Next.js 16, TypeScript, Drizzle, PostgreSQL, Docker, Vitest.

## Projenin durumu
İlk sürüm tamamlandı; aktif yeni özellik çalışması yok. Kurulum macOS'ta denendi; Linux'ta henüz
denenmedi.

## Sınırlar
- Tek kullanıcılıktır: herkes kendi kurulumunu yapar.
- Yalnız kurduğun bilgisayardan açılır.
- Henüz yok: toplantıya giren bot, canlı mod, yerel model, Notion ve Google Takvim bağlantıları.
  Sırası [yol haritasında](docs/YOL_HARITASI.md).

Diğer belgeler: [Kullanım](docs/KULLANIM.md) · [Spesifikasyon](docs/SPEC.md) · [Katkı](CONTRIBUTING.md)

## Lisans
MIT. Bağımlılıklar kendi lisanslarıyla gelir (Next.js, Auth.js, pg-boss, Nodemailer, Zod: MIT/ISC;
Drizzle, Google Gen AI SDK: Apache-2.0; PostgreSQL: PostgreSQL lisansı; ffmpeg: LGPL/GPL, ayrı program
olarak çalıştırılır). İleride eklenmesi planlanan Attendee botu Elastic License 2.0 ile dağıtılır; açık
kaynak sayılmaz ve kodu bu depoya kopyalanmaz.

## English
A personal meeting assistant: upload a recording, get notes, decisions and tasks. Tasks such as sending
email or searching the web run only after you approve them. It runs on your own machine; audio and
transcripts are sent to Google Gemini. Set up with `./kur.sh` (Docker required). The interface and docs
are in Turkish. MIT licensed.
