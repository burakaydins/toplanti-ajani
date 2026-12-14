# Kullanım

## Kayıt almak
Zoom'da "Bilgisayara kaydet" ile kayıt al (toplantıyı başkası açtıysa izin istemen gerekir).
Katılımcılara kaydettiğini söyle.

## Yüklemek
Toplantılar sayfasında istersen önce başlık yaz, sonra **Kayıt yükle** alanına dosyayı bırak ya da tıklayıp seç;
yükleme hemen başlar. Videodan yalnız ses saklanır;
asıl dosya sunucudan silinir, Zoom'daki kaydın sende kalır.

## Notlar
Durum "Hazır" olunca özet, başlıklar, kararlar, aksiyonlar, açık sorular ve öneriler görünür.
Konuşma dağılımı yalnız konuşmacı bilgisi varsa gösterilir; Groq Whisper konuşmacı ayırmaz.

"Kota bekleniyor" görürsen iş kaybolmaz, yazılan saatten sonra kendiliğinden devam eder.

## Paylaşmak
Toplantı sayfasında **Notları indir** bir Markdown dosyası verir, **Kopyala** aynı metni panoya alır. İçinde
başlık, tarih, özet, kararlar, aksiyonlar, açık sorular ve başlıklar bulunur. SMTP ayarlıysa aynı metni
**Gönder** ile e-posta olarak yollayabilirsiniz; alıcıları yazıp düğmeye basmadan hiçbir şey gitmez. Transkript, alıntılar, geri
bildirim, konuşma dağılımı ve görevler dahil edilmez. Göndermeden önce metne bir göz at.

## Görevler
- Toplantıda "asistan", "yapay zeka", "AI" ya da botun adını söyleyip iş ver.
- "Öneri" etiketli görevler açıkça istenmemiş, bağlamdan çıkarılmıştır.
- Taslağı düzenle. E-postada alıcıları kontrol et. "Onayla ve gönder" demeden hiçbir şey gitmez.
- Doküman görevleri onaydan sonra Markdown olarak indirilir.
- Görev kaydı onaylanınca **Yapılacaklar** sayfasına eklenir. Toplantı silinince (saklama süresi dolunca) o
  toplantının kayıtları da silinir.
- Takvim görevinde başlangıç saatini kontrol edip onaylayın, sonra **Takvime ekle (.ics)** ile indirdiğiniz dosyayı
  açın. Davetlileri takvim uygulamanızda eklersiniz.

## Ayarlar
Bot adı, saklama süresi (varsayılan 90 gün, sonra toplantı ve dosyaları silinir), analiz
sağlayıcısı, bu ayki harcama ve bağlantı testi.

## Araştırma görevleri

Toplantıdan çıkan araştırma görevinde aranacak soruyu düzeltip **Onayla ve araştır**'a basın. Google'a yalnızca bu soru
gider. Sonuç, kaynaklarıyla görev kartında görünür; toplantıyla birlikte (en geç iki yılda) silinir. Gemini gerekir.
`.env` dosyasına `GEMINI_SEARCH_PRICE_PER_1000` ve `GEMINI_SEARCH_FREE_PER_MONTH` değerlerini Gemini fiyat sayfasından yazın.

Başarısız olan bir toplantıyı detay sayfasındaki **Tekrar dene** düğmesiyle yeniden işleyebilirsiniz.

Art arda 10 yanlış şifre denemesinden sonra giriş 15 dakika kapanır.

## Kayıtları kendiliğinden alma

`.env` dosyasında `ZOOM_DIR` Zoom'un kayıt klasörünü gösterirse, izleme başladıktan sonra oluşan yeni kayıtlar birkaç
dakika içinde uygulamaya alınır. Eski kayıtlar alınmaz. Zoom'da kaydı başlatmak size kalır.

## Mac'te ses kaydı

Toplantıyı başkası açtıysa ve Zoom kayıt izniniz yoksa, **katılımcılardan onay aldıktan sonra**:

```bash
./kayit.sh
```

Bitirmek için Enter'a basın (Ctrl+C kaydı bozar). Ses `ZOOM_DIR` altındaki `Mac kayitlari` klasörüne yazılır ve
kendiliğinden alınır. Aynı anda oluşan Zoom kaydı atlanır. macOS 15 ya da üstü, Xcode komut satırı araçları ve ffmpeg
gerekir; ilk çalıştırmada ekran ve ses kaydı ile mikrofon izni istenir.
