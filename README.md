# Toplantı Ajanı

Toplantı kaydından not, geri bildirim ve görev çıkaran, görevleri **yalnızca senin onayınla**
yürüten kişisel bir araç. Uygulama ve veritabanı kendi bilgisayarında çalışır; yazıya dökme ve analiz
için **ses ve transkript Google (Gemini) sunucularına gönderilir.**

## Ne yapar
- Kayıt (mp4, m4a, mp3, wav) üç yolla gelir: elle yüklersin, Zoom'un kayıt klasöründen kendiliğinden
  alınır ya da Mac'te [`kayit.sh`](kayit.sh) ile toplantı sesini kaydedersin.
- Özet, başlıklar, kararlar, aksiyon maddeleri, açık sorular ve toplantı geri bildirimi çıkar.
- Notları Markdown olarak indirir, kopyalar ya da e-postayla gönderirsin; transkript, alıntılar, geri bildirim ve görevler
  bu metne girmez.
- "Asistan, bunu e-posta olarak hazırla" gibi istekleri görev olarak listeler.
- Onayladığın görevi yürütür: e-posta gönderir (SMTP ayarı gerekir), Markdown doküman ya da takvime
  eklenecek `.ics` dosyası verir, uygulamadaki yapılacaklar listesine ekler ya da web'de araştırıp
  kaynaklı not çıkarır (Gemini gerekir).
- Aylık harcama sınırı dolunca durur ve bekler; sürpriz fatura çıkmaz.

Henüz yok: toplantıya giren bot, canlı mod, yerel model (Ollama / Whisper), dış görev ve takvim
entegrasyonları (Notion, Google Takvim vb.). Sırası [yol haritasında](docs/YOL_HARITASI.md).

## Kurulum (Mac ve Linux)
Herkes kendi bilgisayarında, kendi anahtarıyla çalıştırır. Gerekenler:
- Git ve çalışır durumda Docker (macOS'ta Docker Desktop ya da Colima)
- Faturalandırması açık bir [Gemini API anahtarı](https://aistudio.google.com/apikey)
- Gemini'nin [fiyat sayfasından](https://ai.google.dev/gemini-api/docs/pricing) bir model adı ve iki fiyat
  (harcama sınırı bunlarla hesaplanır)

```bash
git clone https://github.com/burakaydins/toplanti-ajani.git
```
```bash
cd toplanti-ajani && ./kur.sh
```
Betik e-postanı, şifreni ve anahtarını sorar, `.env` dosyasını yazar, uygulamayı başlatır ve adresini söyler.

Mac'te toplantı sesini `kayit.sh` ile kaydetmek istersen ayrıca macOS 15+, Xcode komut satırı araçları
ve ffmpeg gerekir.

Belgeler: [Kurulum](docs/KURULUM.md) · [Kullanım](docs/KULLANIM.md) · [Spesifikasyon](docs/SPEC.md) ·
[Yol haritası](docs/YOL_HARITASI.md) · [Katkı](CONTRIBUTING.md)

## Lisans
Bu proje MIT lisanslıdır. Bağımlılıklar kendi lisanslarıyla gelir (Next.js, Auth.js, pg-boss,
Nodemailer, Zod: MIT/ISC; Drizzle, Google Gen AI SDK: Apache-2.0; PostgreSQL: PostgreSQL lisansı;
ffmpeg: LGPL/GPL, ayrı program olarak çalıştırılır). İleride eklenmesi planlanan Attendee botu
Elastic License 2.0 ile dağıtılır; açık kaynak sayılmaz ve kodu bu depoya kopyalanmaz.

## English
A personal meeting assistant that turns recordings into notes, feedback and tasks. The app and its
database run on your own machine; audio and transcripts are sent to Google (Gemini) or Groq for
processing. Tasks such as sending email or searching the web run only after you approve them. The
interface and docs are in Turkish. MIT licensed.
