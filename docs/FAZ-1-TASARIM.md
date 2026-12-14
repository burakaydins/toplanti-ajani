# Faz 1 tasarımı

Temel belge `docs/SPEC.md`. Burada yalnızca kararlar ve ondan ayrıldığımız yerler var.
Çelişki olursa bu belge geçerli.

## Amaç
Kişisel kullanım için, kendi bilgisayarında ücretsiz çalışan bir toplantı ajanı:
kayıttan not, geri bildirim ve görev çıkarır; görevleri yalnızca onayla yürütür.

## Hedefler
Kayıt yükle → transkript → analiz → panelde ve e-postada sonuç → görevi onayla/düzenle/reddet
→ `email_draft` ve `document` yürütülür. Bütçe koruması, saklama süresi, günlük yedek.

## Kapsam dışı
- Şirket kullanımı (SPEC Faz 4): roller ekranları, admin paneli, alan adı kısıtı, KVKK metinleri,
  devir yol haritası. `user_id` ilişkisi ve filtreleme korunur.
- Attendee botu (SPEC adım 10): Faz 1'in geri kalanı çalıştıktan sonra ayrı bir deneme.
- Ollama ve yerel Whisper (adım 13): arayüz hazır kalır, uygulaması sonraya.
- Faz 2 ve 3.

## Kısıtlar
- Makine: Apple Silicon, 8 GB RAM, yaklaşık 18 GB boş disk. Docker, Node, ffmpeg henüz kurulu değil.
- Repoda gizli bilgi ve gerçek toplantı verisi olmaz.

## Yaklaşımlar
- **A. Önce kayıt yükleme, bot sonra (seçilen):** değer erken gelir, bot denemesi işi bekletmez.
- B. Baştan botla: en riskli parça en başta. Attendee yalnızca amd64 destekliyor.
- C. Botsuz: en hafif, ama canlı modun yolunu kapatır.

## Teknik kararlar
SPEC Bölüm 3, 4, 6–11 aynen: Next.js, Postgres, Drizzle, Auth.js, pg-boss, Gemini (yedek Groq),
Groq Whisper, Nodemailer, Tailwind + shadcn/ui, Zod. Ücretli sağlayıcı Faz 2'de.

Uygulayanın verdiği kararlar (itiraz edilebilir):
- Compose'da üç servis: `app`, `worker`, `postgres`.
- Yüklenen videodan ses çıkarılınca video silinir (disk dar).
- Konuşmacı bilgisi yoksa konuşma dağılımı gösterilmez, `requested_by` boş kalır.
  Groq Whisper konuşmacı ayırmadığı için yükleme yolunda bu olağan durumdur.
- Lisans MIT, CI'da gitleaks kalır.
- Dokümanlar: README, KURULUM, KULLANIM. CONTRIBUTING ve YOL_HARITASI yazılmaz.
- Testler sahte sağlayıcılarla koşar; gerçek API anahtarı yalnızca elle denemede gerekir.

## Sıra
SPEC adım 1–9, 11, 12, 14. Her adım sonunda çalışır durum ve commit. Sonra bot denemesi (adım 10).
