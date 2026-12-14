# Zoom Toplantı Ajanı: Proje Spesifikasyonu

> Bu dosya projenin sıfırdan kurulması için hazırlandı. Önce tamamını oku, sonra "Geliştirme Adımları" bölümündeki sırayı takip et. Her adımın sonunda çalışır bir durum bırak ve commit at.

---

## 1. Özet

Zoom toplantılarına katılımcı olarak giren bir yapay zeka ajanı. Ajan:

1. Toplantıya bot olarak katılır, kaydı ve transkripti alır.
2. Toplantı bitince **notlar** (özet, kararlar, aksiyon maddeleri) ve **geri bildirim** (toplantının verimliliği, konuşma dağılımı, açık kalan konular) üretir.
3. Toplantıda yapay zekaya verilen görevleri tespit eder (ör. "Asistan, bunu müşteriye mail olarak hazırla", "Yapay zeka bu konuyu araştırsın") ve **kullanıcı onayından sonra** kendisi yürütür.

**Hedef kullanıcı:**
- **Şimdi:** Geliştiricinin kendisi, kişisel kullanım (tek kullanıcı, kendi bilgisayarında).
- **İleride:** Proje açık kaynak olarak yayınlanacak, daha sonra başka bir geliştiriciye devredilecek. O kişi projeyi kendi şirketinde çok kullanıcılı bir iç araç olarak geliştirecek.

Satılacak bir ürün değil: ödeme ve Zoom Marketplace yayını yok.

**Üç ana kısıt:**
- **Ücretsiz altyapı:** Hiçbir bileşen için aylık ücret ödenmemeli. Ücretli servis yalnızca isteğe bağlı bir "yükseltme" olarak, tek bir ayarla açılabilmeli.
- **Açık kaynak:** Repoda hiçbir gizli bilgi, kişisel veri veya kişiye özel ayar bulunmamalı. Herkes kendi `.env` dosyasıyla kurabilmeli (bkz. Bölüm 12).
- **Genişletilebilirlik:** Şimdi tek kullanıcılı yazılsa da veri modeli ve kod, ileride çok kullanıcılı şirket kullanımına büyük bir yeniden yazım gerektirmeden geçilebilecek şekilde kurulmalı.

---

## 2. Temel Kararlar

| Konu | Karar | Neden |
|---|---|---|
| Barındırma | **Kendi bilgisayarında Docker Compose** | Ücretsiz. Veriler bilgisayardan çıkmaz. Toplantı botu sürekli çalışan bir sunucu süreci istediği için serverless barındırma (Vercel vb.) uygun değil. Şirkete devredildiğinde aynı compose dosyası şirket sunucusunda çalışır. |
| Toplantı botu | **Attendee (açık kaynak, kendi sunucunda)** | Recall.ai'nin açık kaynak karşılığı. Zoom, Google Meet ve Teams'e bot gönderir. Ücretsiz; sadece makinenin elektriği/gücü harcanır. |
| Bot yedeği | **Kayıt dosyası yükleme** | Zoom'un ücretsiz planında da yapılabilen yerel kaydı (mp4/m4a) panele yüklemek. Bot herhangi bir nedenle toplantıya giremezse sistem yine çalışır. |
| Transkripsiyon | **Groq Whisper large-v3 (ücretsiz katman)**, yedek: **yerel faster-whisper** | Groq ücretsiz katmanı kart istemiyor, verileri eğitimde kullanmıyor. Yerel Whisper tamamen çevrimdışı çalışır ama makineye yük bindirir. |
| LLM (analiz) | **Sağlayıcıdan bağımsız katman**: varsayılan Gemini API (Google AI Pro üyeliğinin aylık $10 Cloud kredisiyle); bütçe dolunca otomatik Groq ücretsiz katman; alternatif Ollama (yerel); isteğe bağlı ücretli LLM API'si | Bkz. Bölüm 3: "Token nereden geliyor?" |
| Çalışma zamanı | **Faz 1: toplantı sonrası**, **Faz 2: canlı** | Toplantı sonrası işlem daha basit ve hatalara dayanıklı. Ücretsiz katmanların dakika başı limitlerine de daha uygun. |
| Görev yürütme | **Her zaman insan onayıyla** | Mail gönderme, görev açma gibi dış etkisi olan işler onaysız yapılmaz. |
| Dil | Türkçe öncelikli | Arayüz, dokümantasyon ve çıktılar Türkçe. |

### Bilinen kısıt: Zoom botunun hangi toplantılara girebildiği

Zoom'un onaylamadığı (Marketplace incelemesinden geçmemiş) botlar **yalnızca botun sahibi olan Zoom hesabının düzenlediği toplantılara** girebilir. Bu şu anlama gelir:
- Kendi Zoom hesabından açtığın toplantılar (devirden sonra: şirketin Zoom hesabından açılanlar): bot girer.
- Müşterinin/dış kişinin açtığı toplantılar: bot giremeyebilir → bu durumda **kayıt dosyası yükleme** yolu kullanılır.
- Ayrıntılar kurulumda Attendee dokümantasyonundan doğrulanmalı (Zoom App kimlik bilgileri, harici katılımcı kaydı ayarları).

---

## 3. Token Nereden Geliyor? (LLM ve transkripsiyon maliyeti)

Zoom, bu uygulamaya yapay zeka kullanımı sağlamaz. Ajan bir toplantıyı analiz ederken **`.env` dosyasına yazılan API anahtarının sahibi olan hesabın** token kotasını kullanır. Kişisel sohbet abonelikleri bu uygulamayı çalıştırmak için kullanılamaz; uygulama her zaman kendi API anahtarıyla çalışır. Şimdilik bu anahtar senin hesabına ait; devirde devralan kişi kendi anahtarını kullanır.

### Bir toplantı ne kadar token harcar? (kaba tahmin)

- 1 saatlik konuşma ≈ 7.000–9.000 kelime. Türkçe metin İngilizceye göre daha fazla token'a bölünür → yaklaşık **12.000–20.000 token** transkript.
- Talimatlar + çıktılar dahil **toplantı başına ~20.000–30.000 token**.
- Görev yürütme (mail taslağı, doküman) görev başına birkaç bin token daha.

### Sağlayıcı seçenekleri

| Mod | Sağlayıcı | Ücret | Artı | Eksi |
|---|---|---|---|---|
| `gemini` (varsayılan) | Gemini API, Google AI Pro üyeliğiyle gelen **aylık $10 Google Cloud kredisiyle** | 0 (kredi içinde kaldıkça) | Türkçe kalitesi iyi, uzun bağlam penceresi sayesinde transkript genellikle tek istekte gönderilebilir; faturalandırma açık olduğu için içerik ücretli hizmet koşullarıyla işlenir (modelleri eğitmek için kullanılmaz) | Faturalandırma hesabı ve kart gerekir; kredi aşılırsa karttan ücret çekilir (aşağıdaki bütçe koruması bunu engeller) |
| `free` (yedek) | Groq ücretsiz katman (ör. `openai/gpt-oss-120b`) | 0 | Kart gerekmez, verileri eğitimde kullanmaz | Dakika ve gün başı limitler var |
| `local` | Ollama (açık modeller) | 0 | Veri bilgisayardan hiç çıkmaz, limit yok | Güçlü bilgisayar ister; Türkçe kalitesi daha düşük olabilir |
| `premium` (isteğe bağlı) | Ücretli bir LLM API'si | Toplantı başına birkaç sent | En iyi analiz kalitesi | Ücretli |

**Gemini ücretsiz katmanı (faturalandırma kapalı) kullanılmamalı:** Faturalandırma kapalıyken gönderilen içerik Google ürünlerini geliştirmek için kullanılabiliyor ve insan incelemesine açılabiliyor. Kurulum rehberi, API anahtarının faturalandırma açık (kredili) bir projeden alınmasını şart koşmalı.

### Gemini + aylık $10 kredi kurulumu (docs/KURULUM.md'ye yazılacak)

1. Pro üyeliğin olduğu Google hesabıyla Google AI Studio'ya gir.
2. Google Developer Program profilini oluştur, bir Google Cloud faturalandırma hesabı aç ve aylık krediyi bu hesaba etkinleştir.
3. Faturalandırma bağlı projeden bir Gemini API anahtarı oluştur, `.env`'ye `GEMINI_API_KEY` olarak yaz.
4. Google Cloud'da **$10'lık bütçe ve uyarı** tanımla (Billing → Budgets & alerts).
5. Uygulamadaki "Bağlantıyı test et" düğmesiyle küçük bir istek gönder ve kredinin kullanıldığını Cloud faturalandırma ekranından doğrula. (Bazı kullanıcılar krediyi bağladığı halde "prepayment credits are depleted" hatası aldığını bildirmiş; bu durumda faturalandırma ayarları kontrol edilmeli.)

### Bütçe koruması (zorunlu)

Kredi aşılıp karttan para çekilmemesi için uygulama kendi harcamasını takip eder:

- Her Gemini çağrısının giriş/çıkış token sayısı `llm_usage` tablosuna yazılır ve **`.env`'deki model fiyatlarıyla** dolar karşılığı hesaplanır (`GEMINI_PRICE_INPUT_PER_1M`, `GEMINI_PRICE_OUTPUT_PER_1M`; değerler kurulumda Gemini fiyat sayfasından girilir, koda gömülmez).
- Aylık limit `MONTHLY_BUDGET_USD` (varsayılan **9**; $10'ın altında bir güvenlik payı). Ay, krediyle aynı şekilde takvim ayına göre sıfırlanır.
- Bir işe başlamadan önce tahmini maliyeti hesaplanır; limit aşılacaksa iş **otomatik olarak `free` (Groq) moduna** düşer. Groq kotası da doluysa iş `waiting_quota` durumunda bekler.
- Harcama %80'e ulaşınca kullanıcıya uyarı e-postası gider.
- Ayarlar sayfasında: bu ayki harcama / bütçe, kalan tahmini toplantı sayısı, aktif sağlayıcı.
- Bu koruma uygulamanın kendi tahminidir; Google Cloud'daki bütçe uyarısı ikinci güvenlik katmanı olarak yine kurulmalıdır.

### Transkripsiyon

Krediyi analize saklamak için transkripsiyon varsayılan olarak **Groq Whisper (ücretsiz)** ile yapılır. Gemini ses dosyasını doğrudan da işleyebildiği için `TRANSCRIPTION_MODE=gemini` seçeneği de olmalı (Groq limiti dolduğunda veya Türkçe kalitesi karşılaştırıldığında kullanılır; maliyeti bütçe korumasına dahildir).

### Groq ücretsiz katman limitleri (yedek mod; güncel değerler Groq konsolundan kontrol edilmeli)

- `openai/gpt-oss-120b`: dakikada 30 istek, dakikada **8.000 token**, günde **200.000 token** → günde yaklaşık 6–8 saatlik toplantı.
- `whisper-large-v3`: dakikada 20 istek, saatte 7.200 saniye ses (2 saat), günde 28.800 saniye ses (8 saat).
- Groq'un dakika başı token limiti nedeniyle bu modda transkript ~5.000 token'lık parçalara bölünür (map-reduce) ve istekler hız sınırlayıcıyla dakikalara yayılır. Gemini modunda parçalama yalnızca çok uzun toplantılarda gerekir.
- Limit aşımında (HTTP 429) iş kuyruğa geri döner ve `Retry-After` süresi kadar bekler.

### Tasarım kuralı

Tüm LLM ve transkripsiyon çağrıları tek bir arayüzden geçer; sağlayıcı değiştirmek yalnızca ayar değişikliğidir. Sağlayıcı seçimi bir "yönlendirici" tarafından yapılır (bütçe → yedek sağlayıcı):

```ts
interface LLMProvider {
  name: "gemini" | "groq" | "ollama" | "premium";
  limits: { tokensPerMinute?: number; tokensPerDay?: number; maxContextTokens: number };
  estimateCostUsd(inputTokens: number, outputTokens: number): number; // ücretsiz sağlayıcılarda 0
  complete(req: { system: string; messages: Msg[]; schema?: ZodSchema }): Promise<LLMResult>;
}

interface TranscriptionProvider {
  name: "groq" | "gemini" | "local-whisper";
  transcribe(audioPath: string, lang: "tr"): Promise<Segment[]>;
}

// LLM_MODE ve FALLBACK_MODE'a göre, bütçe ve kota durumuna bakarak sağlayıcı seçer
function pickProvider(job: Job): LLMProvider;
```

Her çağrının token kullanımı `llm_usage` tablosuna yazılır (Bölüm 9).

---

## 4. Teknoloji (hepsi ücretsiz / açık kaynak)

- **Uygulama:** Next.js (App Router, TypeScript), Docker'da `next start` ile çalışır
- **Veritabanı:** PostgreSQL (Docker)
- **ORM:** Drizzle
- **Kimlik doğrulama:** Auth.js. Şimdilik tek kullanıcı: `.env`'deki e-posta + şifre (hash'li) ile giriş. Devirden sonra e-posta bağlantısıyla çok kullanıcılı girişe geçilebilecek şekilde kurulmalı.
- **İş kuyruğu:** pg-boss (Postgres üzerinde çalışır, ek servis gerektirmez)
- **Toplantı botu:** Attendee (self-hosted, Docker; kendi Postgres ve Redis'ini kullanır)
- **Transkripsiyon:** Groq Whisper (ücretsiz katman) veya yerel faster-whisper
- **LLM:** Gemini API (resmi Google Gen AI SDK, `@google/genai`) varsayılan; Groq / Ollama alternatif (Bölüm 3)
- **E-posta gönderme:** Nodemailer + SMTP (ör. kişisel Gmail hesabında uygulama şifresi; devirden sonra şirket e-postası)
- **Dosya depolama:** Yerel disk (Docker volume)
- **UI:** Tailwind + shadcn/ui
- **Doğrulama:** Zod (LLM çıktıları dahil tüm dış veriler şema ile doğrulanır)
- **Dışarıdan erişim (isteğe bağlı):** Panele telefondan veya başka yerden erişmek gerekirse Tailscale veya Cloudflare Tunnel. Sadece kendi bilgisayarında kullanılacaksa gerekmez.

**Tek komutla çalışma:** `docker compose up -d` tüm sistemi (uygulama, Postgres, Attendee, isteğe bağlı Ollama) ayağa kaldırmalı.

### Makine gereksinimi

- Toplantı sırasında ve analiz bitene kadar açık olan bir bilgisayar (Windows'ta Docker Desktop, Linux veya Mac). Kişisel kullanımda kendi bilgisayarın yeterli.
- Attendee her eşzamanlı toplantı için ayrı bir bot süreci çalıştırır; aynı anda kaç toplantıya katılınabileceği makinenin gücüne bağlı. Minimum donanım kurulumda Attendee dokümantasyonundan doğrulanmalı.
- `local` LLM modu veya yerel Whisper kullanılacaksa daha güçlü bir makine (tercihen GPU) gerekir.

---

## 5. Kullanıcı Akışı

```
1. Kullanıcı panele e-posta ve şifresiyle giriş yapar
2. İki yoldan biri:
   a) "Toplantıya Ajan Gönder" → Zoom linkini yapıştırır → Attendee botu toplantıya katılır
   b) "Kayıt Yükle" → Zoom'un yerel kayıt dosyasını (mp4/m4a) yükler
3. (a) Bot girince toplantı sohbetine bildirim yazar: "Bu toplantı yapay zeka asistanı tarafından kaydediliyor."
4. Toplantı biter / dosya yüklenir → transkripsiyon + analiz işi kuyruğa girer
5. Analiz tamamlanır (Gemini modunda genellikle 1-2 dakika, Groq yedek modunda birkaç dakika) → kullanıcı panelde ve e-postada görür:
     - Özet, kararlar, aksiyon maddeleri
     - Toplantı geri bildirimi
     - "Yapay zekaya verilen görevler" listesi (onay bekliyor)
6. Kullanıcı her görevi Onayla / Düzenle / Reddet
7. Onaylanan görevler yürütülür, sonuç panelde görünür
```

---

## 6. Ajanın Çıktıları

### 6.1 Toplantı Notları
- **Özet:** 5–10 cümle
- **Konuşulan başlıklar:** her başlık için kısa açıklama ve ilgili zaman damgası
- **Alınan kararlar:** liste
- **Aksiyon maddeleri:** kim, ne, ne zamana kadar (transkriptte geçmiyorsa boş bırakılır, uydurulmaz)
- **Açık sorular:** cevaplanmadan kalan konular

### 6.2 Geri Bildirim
- Konuşma süresi dağılımı (katılımcı başına %; konuşmacı ayrımlı transkriptten **kodla** hesaplanır, LLM'e hesaplattırılmaz, token harcamaz)
- Gündemden sapmalar
- Karara bağlanmadan kapanan konular
- Bir sonraki toplantı için 2–3 öneri

Not: Yüklenen dosyalarda konuşmacı ayrımı olmayabilir; bu durumda konuşma dağılımı gösterilmez.

### 6.3 Yapay Zekaya Verilen Görevler

İki yolla tespit edilir:

1. **Açık hitap:** "asistan", "yapay zeka", "AI", botun adı gibi tetikleyici ifadeler ve ardından gelen talep. Token tasarrufu için önce transkriptte bu ifadeler **kodla aranır**, yalnızca ilgili bölümler LLM'e gönderilir.
2. **Bağlamdan çıkarım:** "bunu birinin araştırması lazım" gibi belirsiz ifadeler. Bunlar ayrı bir "Öneri" etiketiyle gösterilir.

Her görev için:

```json
{
  "type": "email_draft | task_create | document | research | calendar_event",
  "title": "Kısa başlık",
  "instruction": "Toplantıda ne istendiği, kendi cümleleriyle",
  "source_quote": "Transkriptteki ilgili cümle",
  "timestamp_sec": 1234,
  "requested_by": "Konuşmacı adı",
  "confidence": "explicit | inferred",
  "params": { "recipients": [], "due_date": null }
}
```

---

## 7. Görev Türleri ve Yürütücüler

```ts
interface TaskExecutor {
  type: TaskType;
  prepare(task: AgentTask, meeting: Meeting): Promise<Draft>;      // onaydan önce önizleme
  execute(task: AgentTask, approvedDraft: Draft): Promise<Result>; // onaydan sonra çalışır
}
```

| Tür | Faz | Ne yapar |
|---|---|---|
| `email_draft` | 1 | Takip/özet e-postası taslağı hazırlar, onaylanınca SMTP ile gönderir |
| `document` | 1 | Rapor/teklif/not dokümanı üretir, Markdown (ve isteğe bağlı .docx) olarak indirilebilir |
| `research` | 2 | Web araştırması yapıp kaynaklı not üretir (ücretsiz bir arama yöntemiyle; kurulumda seçilecek) |
| `task_create` | 2 | Kullanılan görev aracına (Notion, Trello vb.) kayıt açar (adapter yapısıyla) |
| `calendar_event` | 3 | Takvimde takip toplantısı oluşturur |

---

## 8. Mimari

```
                 ┌────────────────────────── Bilgisayarın (Docker Compose) ───────────────────────────┐
                 │                                                                                    │
  Kullanıcı ───▶ │  ┌──────────────┐     ┌──────────────┐      ┌──────────────┐                      │
 (tarayıcı)      │  │ Next.js UI + │◀───▶│  PostgreSQL  │      │   Attendee   │◀──── Zoom toplantısı │
                 │  │  API routes  │     │ (+ pg-boss)  │      │ (bot + Redis)│                      │
                 │  └──┬────────▲──┘     └──────▲───────┘      └──┬────────▲──┘                      │
                 │     │        │ webhook       │                 │        │                         │
                 │     │        └───────────────┼─────────────────┘        │                         │
                 │     └────────── bot gönder ──┼──────────────────────────┘                         │
                 │                       ┌──────┴───────┐      ┌──────────────┐                      │
                 │                       │ Worker       │─────▶│ Ollama       │ (isteğe bağlı)       │
                 │                       │ (analiz +    │      └──────────────┘                      │
                 │                       │  executor)   │                                            │
                 └───────────────────────┴──────┬───────┴────────────────────────────────────────────┘
                                                │
                     Gemini API ($10 kredi) / Groq API (ücretsiz yedek) / ücretli sağlayıcı (isteğe bağlı) / SMTP
```

### API uçları

| Yöntem | Yol | Açıklama |
|---|---|---|
| POST | `/api/meetings` | Zoom linkiyle toplantı oluşturur, Attendee botunu gönderir |
| POST | `/api/meetings/upload` | Kayıt dosyası yükler, işleme kuyruğuna alır |
| GET | `/api/meetings` | Kullanıcının toplantıları |
| GET | `/api/meetings/[id]` | Notlar, geri bildirim, görevler |
| POST | `/api/webhooks/attendee` | Attendee olayları (imza doğrulamalı) |
| POST | `/api/tasks/[id]/approve` | Görevi (düzenlenmiş haliyle) onaylar, yürütmeyi başlatır |
| POST | `/api/tasks/[id]/reject` | Görevi reddeder |
| GET | `/api/admin/usage` | Günlük token / ses saniyesi kullanımı ve kalan kota |

---

## 9. Veri Modeli (PostgreSQL)

```sql
users (
  id uuid pk,
  email text unique,
  full_name text,
  role text default 'member'   -- admin | member
)

meetings (
  id uuid pk,
  user_id uuid fk -> users,
  source text,            -- bot | upload
  zoom_url text,
  title text,
  attendee_bot_id text unique,
  audio_path text,
  status text,            -- scheduled | joining | in_call | transcribing | analyzing | done | failed | waiting_quota
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz default now()
)

transcripts (
  id uuid pk,
  meeting_id uuid fk,
  segments jsonb,         -- [{speaker, start, end, text}]
  language text,
  provider text
)

meeting_notes (
  id uuid pk,
  meeting_id uuid fk unique,
  summary text,
  topics jsonb,
  decisions jsonb,
  action_items jsonb,
  open_questions jsonb,
  feedback jsonb,
  speaker_stats jsonb
)

agent_tasks (
  id uuid pk,
  meeting_id uuid fk,
  type text,
  title text,
  instruction text,
  source_quote text,
  timestamp_sec int,
  requested_by text,
  confidence text,        -- explicit | inferred
  params jsonb,
  draft jsonb,
  status text,            -- pending_approval | approved | running | done | rejected | failed
  result jsonb,
  error text,
  created_at timestamptz default now(),
  updated_at timestamptz
)

llm_usage (
  id uuid pk,
  meeting_id uuid fk null,
  provider text,
  model text,
  kind text,              -- transcription | analysis | task
  input_tokens int,
  output_tokens int,
  audio_seconds int,
  cost_usd numeric(10,6),  -- ücretsiz sağlayıcılarda 0
  created_at timestamptz default now()
)

settings (
  key text pk,            -- company_name, bot_name, retention_days, llm_mode ...
  value jsonb
)
```

Şimdilik tek kullanıcı vardır (ilk açılışta `.env`'deki bilgilerle `admin` olarak oluşturulur). Yine de tüm tablolar `user_id` ile ilişkilendirilir ve sorgular kullanıcıya göre filtrelenir; böylece devirden sonra çok kullanıcılı kullanıma (kullanıcı yalnızca kendi toplantılarını görür, `admin` hepsini görür, giriş şirket alan adıyla sınırlı) yalnızca yeni ekranlar eklenerek geçilebilir.

---

## 10. LLM Kullanımı

- Analiz **yapılandırılmış çıktı** (JSON şeması) ile yapılır; çıktı Zod ile doğrulanır, geçersizse bir kez yeniden denenir.
- Parçalama sağlayıcıya göre yapılır: Gemini modunda transkript genellikle tek istekte gider; Groq yedek modunda ~5.000 token'lık parçalara bölünür (önce parça özetleri, sonra birleştirme).
- Token tasarrufu: konuşma istatistikleri ve tetikleyici ifade araması kodla yapılır; LLM'e yalnızca gerekli metin gider.
- Prompt kuralları:
  - Transkriptte olmayan isim, tarih, rakam uydurma.
  - Her karar ve görev için kaynak cümle ve zaman damgası ver.
  - Çıktı dili toplantının diliyle aynı olsun.
- Prompt'lar `src/lib/prompts/` altında ayrı dosyalarda tutulur.
- Sağlayıcıya göre prompt ayarı gerekebilir (açık modeller JSON çıktısında daha hatalı olabilir); şema doğrulaması ve yeniden deneme bu yüzden zorunlu.

---

## 11. Gizlilik ve Güvenlik

- Bot katıldığında toplantı sohbetine kayıt bildirimi gönderilir.
- KVKK: kayıt ve transkriptler için saklama süresi (varsayılan 90 gün, sonra otomatik silme).
- Ses dosyaları ve veritabanı kendi bilgisayarında kalır. Gemini ve Groq modlarında ses ve transkript metni işlenmek üzere ilgili sağlayıcıya gönderilir; `local` modda hiçbir veri dışarı çıkmaz. Bu fark Ayarlar sayfasında açıkça yazılmalı.
- Webhook'larda imza doğrulaması zorunlu.
- API anahtarları yalnızca sunucu tarafında, `.env` dosyasında.
- Dışarı etkisi olan hiçbir görev onaysız çalışmaz. Transkriptte geçen bir talimat tek başına yetki sayılmaz.
- Otomatik günlük veritabanı yedeği (ör. `pg_dump` ile, yerel diske).

---

## 12. Açık Kaynak ve Devir Gereksinimleri

### Açık kaynak
- **Lisans:** MIT (geliştirici farklı bir lisans isterse değiştirilir). Kullanılan açık kaynak bileşenlerin (özellikle Attendee) lisansları kontrol edilmeli ve `README`'de belirtilmeli. Attendee ayrı bir servis olarak çalıştırılıyor, kodu projeye kopyalanmıyor.
- **Gizli bilgi yok:** `.env` `.gitignore`'da; repoda yalnızca `.env.example`. İlk commit'ten önce ve CI'da gizli anahtar taraması (ör. gitleaks).
- **Kişisel veri yok:** Test fixture'ları tamamen uydurma toplantılardan oluşmalı; gerçek kayıt veya transkript repoya girmemeli. `data/` ve yüklenen dosyalar `.gitignore`'da.
- **Kişiye özel ayar yok:** Bot adı, saklama süresi, LLM modu (`gemini` / `free` / `local` / `premium`), aylık bütçe gibi her şey `.env` veya Ayarlar sayfasından.
- **Repo dosyaları:** `README.md` (Türkçe + kısa İngilizce bölüm), `LICENSE`, `CONTRIBUTING.md`, `.env.example`, GitHub Actions ile lint + test.

### İleride devir
- **Hesaplar:** Gemini API (Google Cloud), Groq, Zoom geliştirici uygulaması ve SMTP hesabı her kurulumda o kurulumu yapan kişiye/şirkete ait olur. Devralan kişi kendi anahtarlarını alır; geliştiricinin anahtarları paylaşılmaz.
- **`docs/KURULUM.md`:** Teknik bilgisi az olan biri için: Docker kurulumu, Gemini anahtarı ve aylık kredinin etkinleştirilmesi (Bölüm 3), Groq anahtarı alma, Zoom uygulaması oluşturma, `.env` doldurma, `docker compose up -d`.
- **`docs/KULLANIM.md`:** Botu göndermek, kayıt yüklemek, notları okumak, görevleri onaylamak.
- **`docs/YOL_HARITASI.md`:** Şirket kullanımına geçiş için yapılacaklar: çok kullanıcılı giriş ve roller, admin paneli, şirket alan adı kısıtı, şirket sunucusunda kurulum, KVKK aydınlatma metni ve saklama politikası.
- **Bakım kolaylığı:** Az ve yaygın bağımlılık, açık klasör yapısı, otomatik testler.

---

## 13. Ortam Değişkenleri

```
# Uygulama
APP_BASE_URL=http://localhost:3000
AUTH_SECRET=
DATABASE_URL=postgres://...

# Kullanıcı ve ayarlar
ADMIN_EMAIL=
ADMIN_PASSWORD=             # ilk açılışta hash'lenip veritabanına yazılır
BOT_NAME=Toplantı Asistanı
RETENTION_DAYS=90
ALLOWED_EMAIL_DOMAIN=       # şimdilik boş; çok kullanıcılı modda kullanılacak

# Toplantı botu (Attendee)
ATTENDEE_API_URL=http://attendee:8000
ATTENDEE_API_KEY=
ATTENDEE_WEBHOOK_SECRET=
ZOOM_CLIENT_ID=
ZOOM_CLIENT_SECRET=

# Yapay zeka
LLM_MODE=gemini             # gemini | free | local | premium
FALLBACK_MODE=free          # bütçe dolunca kullanılacak mod
TRANSCRIPTION_MODE=groq     # groq | gemini | local
MONTHLY_BUDGET_USD=9        # Pro üyeliğin $10 kredisinin altında güvenlik payı

GEMINI_API_KEY=             # faturalandırma açık (kredili) projeden alınmalı
GEMINI_MODEL=               # kurulumda güncel model listesinden seçilecek (hızlı/ucuz "Flash" sınıfı önerilir)
GEMINI_PRICE_INPUT_PER_1M=  # USD, Gemini fiyat sayfasından
GEMINI_PRICE_OUTPUT_PER_1M= # USD, Gemini fiyat sayfasından

GROQ_API_KEY=
GROQ_LLM_MODEL=openai/gpt-oss-120b
OLLAMA_URL=http://ollama:11434
OLLAMA_MODEL=

# E-posta (SMTP)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

`.env.example` bu listeyle oluşturulmalı.

---

## 14. Geliştirme Adımları

Her adım bitince çalıştır, test et, commit at.

### Faz 1: Toplantı sonrası MVP

1. **İskelet:** Next.js + TypeScript + Tailwind + shadcn/ui, ESLint/Prettier, `.env.example`, `.gitignore`, `LICENSE` (MIT), `docker-compose.yml` (app, postgres), GitHub Actions (lint + test + gizli anahtar taraması)
2. **Veritabanı:** Drizzle şeması ve migration'lar (Bölüm 9)
3. **Giriş:** Auth.js, tek kullanıcı (`.env`'deki e-posta + şifre); tüm sorgular `user_id` ile filtreli
4. **Yapay zeka katmanı:** `LLMProvider` ve `TranscriptionProvider` arayüzleri; Gemini ve Groq uygulamaları; `pickProvider` yönlendiricisi; bütçe koruması (Bölüm 3); hız sınırlayıcı ve 429 yönetimi; `llm_usage` kaydı; Ayarlar'da "Bağlantıyı test et"
5. **Kayıt yükleme yolu:** `/api/meetings/upload`, ses çıkarma (ffmpeg), transkripsiyon (uzun sesler parçalanarak)
6. **İş kuyruğu:** pg-boss ile transkripsiyon → analiz → bildirim zinciri; kota dolunca `waiting_quota` durumu
7. **Analiz:** konuşmacı istatistikleri (kod), parçalı özet + birleştirme, görev tespiti (şemalı çıktı)
8. **Panel:** toplantı listesi, detay sayfası (notlar, geri bildirim, transkript, görevler)
9. **Onay akışı ve executor'lar:** `email_draft`, `document`
10. **Attendee entegrasyonu:** `docker-compose.yml`'a Attendee servisleri; bot gönderme, sohbete bildirim, webhook ile transkript/ses alma
11. **Ayarlar sayfası:** bot adı, saklama süresi, LLM modu, bu ayki harcama / bütçe, Groq günlük kota kullanımı
12. **Test:** uydurma transkript fixture'ları, sahte webhook payload'ları, sağlayıcılar için mock
13. **Ollama desteği:** `local` mod, compose'da isteğe bağlı profil
14. **Dokümantasyon:** `README.md`, `CONTRIBUTING.md`, `docs/KURULUM.md`, `docs/KULLANIM.md`, `docs/YOL_HARITASI.md`

Not: Kayıt yükleme yolu (adım 5) bottan önce yapılıyor; böylece analiz kısmı bot kurulumuyla uğraşmadan baştan sona test edilebilir.

### Faz 2: Canlı mod ve daha fazla entegrasyon

15. Attendee canlı transkript akışı; panelde canlı not görünümü
16. Toplantı içinde botun sohbete kısa yanıt yazması
17. `research` ve `task_create` executor'ları
18. Ücretli LLM (`premium` mod) sağlayıcısı

### Faz 3: Otomasyon

19. Takvim bağlantısı: Zoom linki olan toplantılara bot otomatik katılsın
20. `calendar_event` executor'ı
21. Toplantıları başkalarıyla paylaşma

### Faz 4: Şirket kullanımı (devirden sonra, devralan geliştirici tarafından)

22. Çok kullanıcılı giriş (e-posta bağlantısı), şirket alan adı kısıtı, admin/member rolleri
23. Admin paneli: kullanıcı davet etme, tüm toplantıları görme, şirket ayarları
24. Şirket sunucusunda kurulum, otomatik başlatma, yedekleme
25. KVKK: aydınlatma metni, saklama politikası, veri silme talepleri

---

## 15. Varsayımlar ve Açık Sorular

**Varsayımlar:**
- Şimdi kişisel kullanım (tek kullanıcı, kendi bilgisayarında); açık kaynak (MIT)
- İleride başka bir geliştiriciye devredilip şirket içi araç olarak geliştirilecek (Faz 4)
- Altyapı ücretsiz
- Faz 1 görev türleri: e-posta taslağı ve doküman

**Açık sorular:**
- Geliştirme bilgisayarının işletim sistemi ve donanımı (Ollama / yerel Whisper için yeterli mi?)
- Groq Whisper ve Gemini'nin Türkçe transkript kalitesi gerçek bir toplantı kaydıyla karşılaştırılmalı.
- Aylık $10 kredinin kaç toplantıya yettiği ilk ayın `llm_usage` verisiyle ölçülmeli.
- Attendee'nin Zoom bot kurulumu (Zoom uygulaması kimlik bilgileri) kendi Zoom hesabında denenmeli.

**Devirde sorulacaklar (Faz 4):**
- Toplantılar şirketin kendi Zoom hesabından mı açılıyor, yoksa müşteriler mi davet ediyor? (Bkz. Bölüm 2)
- Günde kaç saat toplantı var? (Ücretsiz kota yeterli mi?)
- Sistem hangi sunucuda çalışacak, çalışanlar dışarıdan erişecek mi?
- Görev aracı olarak ne kullanılıyor?

---

## 16. Maliyet Özeti

| Bileşen | Maliyet |
|---|---|
| Uygulama, veritabanı, kuyruk, bot (Attendee) | 0 (açık kaynak, kendi bilgisayarında) |
| Transkripsiyon (Groq ücretsiz / yerel Whisper) | 0 (günde ~8 saat ses limiti) |
| LLM analiz (Gemini, Pro üyeliğinin aylık $10 kredisi) | 0 (bütçe koruması krediyi aşmayı engeller) |
| LLM yedek (Groq ücretsiz / Ollama) | 0 (Groq'ta günde ~200 bin token) |
| E-posta (SMTP) | 0 |
| Elektrik ve bilgisayar | Mevcut bilgisayarın |
| İsteğe bağlı: ücretli LLM (`premium`) | Toplantı başına birkaç sent |
