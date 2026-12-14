# Toplantı Ajanı

Toplantı kaydından not, geri bildirim ve görev çıkaran, görevleri **yalnızca senin onayınla**
yürüten, kendi bilgisayarında çalışan bir araç.

## Ne yapar
- Kayıt dosyası (mp4, m4a, mp3, wav) yüklersin.
- Özet, kararlar, aksiyon maddeleri, açık sorular ve toplantı geri bildirimi çıkar.
- "Asistan, bunu e-posta olarak hazırla" gibi istekleri görev olarak listeler.
- Onayladığında e-posta gönderir, Markdown doküman verir ya da web'de araştırıp kaynaklı not çıkarır.

Henüz yok: toplantıya giren bot, canlı mod, yerel model (Ollama / Whisper), görev ve takvim
entegrasyonları. Sırası [yol haritasında](docs/YOL_HARITASI.md).

## Hızlı başlangıç
```bash
cp .env.example .env    # doldur: docs/KURULUM.md
docker compose up -d --build
```
Sonra `.env`'deki `APP_BASE_URL` adresini aç.

Belgeler: [Kurulum](docs/KURULUM.md) · [Kullanım](docs/KULLANIM.md) · [Spesifikasyon](docs/SPEC.md) ·
[Yol haritası](docs/YOL_HARITASI.md) · [Katkı](CONTRIBUTING.md)

## Lisans
Bu proje MIT lisanslıdır. Bağımlılıklar kendi lisanslarıyla gelir (Next.js, Auth.js, pg-boss,
Nodemailer, Zod: MIT/ISC; Drizzle, Google Gen AI SDK: Apache-2.0; PostgreSQL: PostgreSQL lisansı;
ffmpeg: LGPL/GPL, ayrı program olarak çalıştırılır). İleride eklenmesi planlanan Attendee botu
Elastic License 2.0 ile dağıtılır; açık kaynak sayılmaz ve kodu bu depoya kopyalanmaz.

## English
A self-hosted meeting assistant: upload a recording and get notes, feedback and tasks. Tasks with
outside effects (such as sending email) run only after you approve them. The interface and docs are
in Turkish. MIT licensed.
