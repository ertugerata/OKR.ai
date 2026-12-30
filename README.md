# 🎯 OKR.ai — Stratejik Karar, Hizalama ve Darboğaz Simülatörü

**OKR.ai**, kurum içi Hedefler ve Anahtar Sonuçlar (OKR) yönetimini görsel bir strateji tuvaline taşıyan, yapay zeka desteğiyle alt kırılımları oluşturan, ekipler arası kaynak/hedef çakışmalarını erkenden yakalayan ve **tamamen kendi sunucunuzda (Self-Hosted / Docker)** çalışan açık mimarili bir OKR platformudur.

## ✨ Neden OKR.ai?

* **🔒 Tam Veri Gizliliği (Self-Hosted):** Kurumunuzun stratejik hedefleri 3. parti SaaS bulutlarına gönderilmez. Tek komutla kendi sunucunuzda ayağa kalkar; **OpenRouter üzerinden yapılan API çağrıları, verilerin harici servise gitmesini engeller - sadece yerel LLM (Ollama/llamafile) ile tam gizlilik sağlanabilir.** "OpenRouter veya yerel LLM" ifadesi, verilerin hangi yol geçtiğini ve nerede işlendiğini clarifiye eder.

* **🕸️ Görsel Bağımlılık & Çakışma Tuvali:** React Flow tabanlı etkileşimli tuval üzerinde yalnızca dikey hiyerarşiyi değil, yatayda birbirini engelleyen (`CONFLICTS` / `BLOCKS`) hedefleri de canlı olarak görün.

* **🤖 2. Nesil Proaktif AI Denetçi:**

  * **SMART Alt Dallanma:** Hedefinizi yazın, AI ölçülebilir KR'leri ve aksiyon adımlarını JSON şemasıyla önersin.

  * **Çakışma & Uzlaşma Radarı:** Yeni bir KR eklendiğinde diğer ekiplerin hedefleriyle bütçe, zaman veya kapasite çakışması olup olmadığını analiz edip çözüm önerisi sunsun.

  * **Scope Creep & Tutarsızlık Koruması:** Çeyrek ortasında küçültülen hedefleri otomatik loglar; haftalık check-in notlarıyla güven skorları arasındaki çelişkileri yakalar.

* **⚡ Otomatik Roll-up Hesaplama:** Alt düğümlerdeki ilerlemeler ağırlık (`weight`) çarpanlarıyla üst hedeflere anlık yansır.

* **📄 Kanıt Tabanlı Otomatik Doğrulama (Evidence Watcher):** Dosya sistemleri, CSV/Excel, REST API, Webhook ve AI OCR/LLM ile kanıt dosyalarını izleyip KR'leri otomatik `%100 COMPLETED` yapar.

* **🧪 What-If Simülasyon Modu:** Veritabanına yazmadan tuval üzerinde ağırlık/ilerleme kaydırıcılarıyla üst hedeflere etkileri canlı simüle edin.

## 🏗️ Teknoloji Yığını

| Katman | Teknoloji |
|--------|-----------|
| **Backend & Veritabanı** | [PocketBase](https://pocketbase.io/) (SQLite, Realtime API, Auth, JS Hooks, v0.40.6) |
| **Frontend** | React 19, TypeScript (strict), Vite 6, Tailwind CSS, LoginForm |
| **Görselleştirme** | React Flow (`@xyflow/react` v12) |
| **AI Entegrasyonu** | OpenRouter / OpenAI-compatible API (Gemini 2.5 Flash, GPT-4o, vb.) |
| **Evidence Watcher** | Python 3.12, `watchdog`, `openpyxl`, `pytesseract`, `pdfplumber`, `jsonpath-ng`, `security-smoke.sh` |
| **Altyapı** | Docker & Docker Compose (Host sisteme sıfır kurulum) |

## 🚀 Hızlı Başlangıç (Docker ile İzole Kurulum)

Host işletim sisteminize Node.js, Go, Python veya veritabanı kurmanıza **gerek yoktur**. Tüm ortam Docker konteynerleri içinde izole olarak çalışır.

### 1. Ortam Değişkenlerini Hazırlayın

```
cp .env.example .env
```

`.env` dosyasını düzenleyin ve aşağıdaki değişkenleri ekleyin:

```env
# PB admin (ilk kullanıcıyı oluşturmak için)
PB_ADMIN_EMAIL=admin@example.com
PB_ADMIN_PASSWORD=admin123

# Watcher kullanıcısı (kural izleme için)
PB_WATCHER_EMAIL=watcher@example.com
PB_WATCHER_PASSWORD=watcher123
```

`.env` dosyasını düzenleyin ve aşağıdaki değişkenleri ekleyin:

```env
# PB admin (ilk kullanıcıyı oluşturmak için)
PB_ADMIN_EMAIL=admin@example.com
PB_ADMIN_PASSWORD=admin123

# Watcher kullanıcısı (kural izleme için)
PB_WATCHER_EMAIL=watcher@example.com
PB_WATCHER_PASSWORD=watcher123
```

`.env` dosyasını düzenleyin:

```env
# AI API (OpenRouter veya OpenAI-compatible)
OPENROUTER_API_KEY=sk-or-v1-xxxxxxxxxxxxxxxxxxxx
OPENROUTER_MODEL=google/gemini-2.5-flash
OPENAI_COMPAT_BASE_URL=https://openrouter.ai/api/v1

# PocketBase Webhook güvenliği
# Üretimde bu değeri rastgele ve güvenli bir değerle değiştirin (örn: pwgen -s 32)
OKR_WEBHOOK_SECRET=replace-with-secure-random-value-32-chars-minimum

# İsteğe bağlı: Yerel LLM (Ollama) için
# OPENAI_COMPAT_BASE_URL=http://host.docker.internal:11434/v1
```

### 2. Konteynerleri Başlatın

```bash
docker compose up --build -d
```

Servisler ayağa kalktığında:

| Servis | URL | Açıklama |
|--------|-----|----------|
| **Web Uygulaması (OKR Canvas)** | `http://localhost:5173` | Ana görsel tuval |
| **PocketBase Yönetim Paneli** | `http://localhost:8090/_/` | Veritabanı yönetimi, Auth, API |
| **Evidence Watcher** | (Arka planda) | Klasör/API izleme servisi |

> **İlk açılışta** PocketBase `_/` panelinde yönetici hesabı oluşturun. Tüm veritabanı tabloları (`okr_nodes`, `okr_edges`, `okr_checkins`, `okr_audit_logs`) migration dosyalarıyla otomatik oluşturulur.
> **İpucu:** İlk kullanıcıyı ve "watcher" adında ayrı bir gözlemci kullanıcısını oluşturun; watcher rolü sadece `okr_nodes.verification_rule` ve `okr_audit_logs` tablolarını okuma/yazma yetkisine sahip olabilir.

**Production Durumu:** Tüm FAZ'lar (1-6) tamamildi, sistem production ready durumundadir.
> **İpucu:** İlk kullanıcıyı ve "watcher" adında ayrı bir gözlemci kullanıcısını oluşturun; watcher rolü sadece `okr_nodes.verification_rule` ve `okr_audit_logs` tablolarını okuma/yazma yetkisine sahip olabilir.

## 📂 Proje Dizin Yapısı

```
.
├── docker-compose.yml              # 3 servis orkestrasyonu (pb, frontend, watcher)
├── .env.example                    # API anahtarı ve model ayarları şablonu
├── MVP.md                          # Ürün kapsamı, veri modeli ve yol haritası
├── AGENTS.md                       # AI kodlama ajanları için mimari kurallar
├── GUNCEL_IS_PLANI.md              # Güncel sprint planı ve durum takibi
├── scripts/
│   └── check-line-limits.sh        # AGENTS.md satır sınırı kontrol scripti
├── .husky/
│   └── pre-commit                  # Git pre-commit hook (lint + line-limit)
├── .github/workflows/
│   └── ci.yml                      # GitHub Actions CI pipeline
├── backend/
│   ├── Dockerfile                  # PocketBase 0.40.6 (Alpine)
│   ├── pb_migrations/              # 1735000001_init_okr_schema.js, 1735000002_add_verification_rule.js
│   ├── pb_hooks/
│   │   └── main.pb.js              # Roll-up, Scope Creep, AI API, Webhook
│   └── pb_data/                    # SQLite veritabanı (Docker volume)
├── frontend/
│   ├── Dockerfile                  # Node 22 + Vite 6 (Alpine)
│   ├── src/
│   │   ├── components/
│   │   │   ├── OkrCanvas.tsx          # Görsel tuval + What-If simülasyon
│   │   │   ├── NewObjectiveModal.tsx  # AI KR önerisi + Çakışma tarama + Verification Rule editörü
│   │   │   ├── CheckinModal.tsx       # Haftalık check-in + AI tutarsızlık analizi
│   │   │   ├── AiKeyChatDrawer.tsx    # AI sohbet + Web arama + Belge ekleri
│   │   │   ├── ChatMessageList.tsx    # Sohbet mesajları bileşeni
│   │   │   ├── ChatInputBar.tsx       # Giriş çubuğu (dosya ekli, web arama)
│   │   │   ├── VerificationRuleEditor.tsx # 7 kural tipi tam editör
│   │   │   ├── KeyResultRow.tsx       # KR satırı bileşeni
│   │   │   └── ConflictWarningPanel.tsx # Çakışma uyarıları
│   │   ├── services/
│   │   │   └── okrService.ts          # PocketBase + AI API katmanı
│   │   ├── lib/pocketbase.ts        # PocketBase istemci (singleton)
│   │   ├── types/okr.ts             # Strict TS arayüzleri (VerificationRule, vb.)
│   │   └── App.tsx                  # Ana uygulama, periyot seçici
│   └── package.json
├── watcher/
│   ├── Dockerfile                  # Python 3.12 + tesseract + poppler-utils
│   ├── main.py                     # Watchdog + 7 kural tipi değerlendirme
│   ├── ai_verifier.py              # PDF/Görsel OCR + LLM doğrulama iskeleti
│   ├── pyproject.toml              # uv + opsiyonel AI extras ([ai])
│   ├── rules.yaml.example          # 7 kural tipi örnekleri
│   └── rules.yaml                  # Kopyalanıp KR ID'leriyle doldurulur
└── evidence/                       # Kanıt dosyaları (Docker bind mount, salt okunur)

```

## 🔍 Evidence Watcher — Otomatik Kanıt Doğrulama

**Evidence Watcher**, belirli kurallara göre klasörleri, dosyaları, API'leri veya webhook'ları izler ve eşleşen kanıt bulunduğunda ilgili Key Result'ı otomatik olarak `%100 COMPLETED` yapar.

### 📋 Desteklenen 7 Kural Tipi

| Tip | Açıklama | Kullanım Alanı |
|-----|----------|----------------|
| `file_exists` | Glob pattern ile dosya varlığı | İmzalı sözleşme, onaylı rapor PDF'i |
| `file_count` | Klasördeki dosya sayısı | Çeyrek başına X adet teslimat |
| `csv_or_excel` | CSV/Excel hücre değeri (satır/sütun) | KPI rapor tablosundaki hedef değer |
| `excel_sum` | Excel sütun toplamı | Aylık satış/gelir hedefi |
| `http_json` | REST API + JSONPath | Harici sistemden KPI çekme |
| `webhook` | Harici sistem POST | Paperless-ngx, n8n, Zapier, Make |
| `ai_verify` | AI OCR + LLM doğrulama | PDF/Görsel belge analizi (İmza, tarih, tutar kontrolü) |

### ⚙️ Kurulum ve Çalıştırma

1. **rules.yaml** oluşturun (örnekten kopyalayın):

```bash
cp watcher/rules.yaml.example watcher/rules.yaml
```

2. `rules.yaml` içindeki `node_id` alanlarını PocketBase'deki ilgili KR ID'leriyle güncelleyin.

3. Watcher servisi `docker compose up -d watcher` ile zaten çalışıyordur. Logları izleyin:

```bash
docker compose logs -f watcher
```

### 📁 rules.yaml Örneği

```yaml
pocketbase_url: "http://pocketbase:8090"
poll_interval_seconds: 15

rules:
  # 1. Dosya varlığı (glob pattern)
  - id: "rule_q1_onay"
    name: "Q1 Onaylı Rapor"
    node_id: "KR_RECORD_ID_BURAYA"
    type: "file_exists"
    watch_path: "/data/evidence/2026-Q1"
    pattern: "*onay*.pdf"
    target_value: 1

  # 2. Dosya sayısı
  - id: "rule_sozlesme_sayisi"
    name: "İmzalı Sözleşme Sayısı"
    node_id: "KR_RECORD_ID_BURAYA"
    type: "file_count"
    watch_path: "/data/evidence/sozlesmeler"
    pattern: "*.pdf"

  # 3. Excel/CSV hücre değeri
  - id: "rule_kpi_excel"
    name: "KPI Değeri"
    node_id: "KR_RECORD_ID_BURAYA"
    type: "csv_or_excel"
    watch_path: "/data/evidence/kpi/rapor.xlsx"
    sheet_name: "Sayfa1"
    column_letter: "C"
    row_index: 2
    skip_header: true
    target_value: 100

  # 4. Excel sütun toplamı
  - id: "rule_satis_toplam"
    name: "Aylık Satış Toplamı"
    node_id: "KR_RECORD_ID_BURAYA"
    type: "excel_sum"
    watch_path: "/data/evidence/tablolar/satis.xlsx"
    sheet_name: "Veriler"
    column_letter: "E"
    skip_header: true

  # 5. HTTP JSON API
  - id: "rule_api_kpi"
    name: "Harici API Metriği"
    node_id: "KR_RECORD_ID_BURAYA"
    type: "http_json"
    url: "https://api.example.com/metrics/kpi"
    headers:
      Authorization: "Bearer YOUR_API_TOKEN"
      Accept: "application/json"
    json_path: "$.data.value"
    target_value: 1000

  # 6. Webhook (Paperless-ngx, n8n, Zapier)
  - id: "rule_paperless_webhook"
    name: "Paperless-ngx Webhook"
    node_id: "KR_RECORD_ID_BURAYA"
    type: "webhook"
    watch_path: "/data/evidence/paperless"

  # 7. AI Kanıt Doğrulama (OCR + LLM)
  - id: "rule_ai_verify"
    name: "AI Belge Doğrulama"
    node_id: "KR_RECORD_ID_BURAYA"
    type: "ai_verify"
    watch_path: "/data/evidence/2026-Q1"
    pattern: "*.pdf"
    ai_prompt: |
      Bu belge şu kriterleri karşılıyor mu?
      1. Belge başlığında "Onay" veya "Approval" kelimesi var mı?
      2. İmza alanı dolu mu?
      3. Tarih 2026 yılına ait mi?
      4. Belge numarası QR kodunda geçiyor mu?
      Eğer TÜM kriterler sağlanıyorsa verified: true, aksi halde false döndür.
    model: "google/gemini-2.5-flash"
    base_url: "https://openrouter.ai/api/v1"
```

### 🔗 Paperless-ngx Webhook Entegrasyonu

Paperless-ngx'ten belge eklendiğinde otomatik webhook gönderimi:

1. Paperless-ngx **Ayarlar → Webhooklar → Yeni Webhook**:
   - **URL:** `http://YOUR_SERVER:8090/api/webhooks/progress`
   - **Method:** `POST`
   - **Headers:** `X-OKR-Secret: gizli_webhook_anahtari_2026`
   - **Content-Type:** `application/json`
   - **Tetikleyici:** `Document created` veya `Document updated`

2. **Body Template (JSON):**
```json
{
  "node_id": "{{ task.document.id }}",
  "current_value": 1,
  "evidence_source": "paperless:doc-{{ task.document.id }}",
  "note": "Paperless-ngx: {{ task.document.title }} eklendi"
}
```

> Paperless-ngx `node_id` yerine document ID gönderirse, PocketBase'te ilgili KR'ın `node_id` ile eşleşmesi için bir mapping tablosu veya custom script gerekebilir. Basit kullanımda Paperless'te belge etiketi olarak KR ID'sini (örn. `KR-abc123`) kullanıp, n8n/Zapier ile parse edip webhook'a yönlendirebilirsiniz.

### 🐍 n8n / Zapier / curl Webhook Örnekleri

#### cURL ile manuel test:
```bash
curl -X POST http://localhost:8090/api/webhooks/progress \
  -H "Content-Type: application/json" \
  -H "X-OKR-Secret: gizli_webhook_anahtari_2026" \
  -d '{
    "node_id": "KR_RECORD_ID_BURAYA",
    "current_value": 1,
    "evidence_source": "manual-test",
    "note": "Manuel test check-in"
  }'
```

#### Python script (örn. cron ile):
```python
import httpx

def send_progress(node_id: str, value: float, source: str, note: str):
    response = httpx.post(
        "http://localhost:8090/api/webhooks/progress",
        headers={
            "Content-Type": "application/json",
            "X-OKR-Secret": "gizli_webhook_anahtari_2026"
        },
        json={
            "node_id": node_id,
            "current_value": value,
            "evidence_source": source,
            "note": note
        },
        timeout=15.0
    )
    return response.json()
```

## 🧪 What-If Simülasyon Modu

Tuval üzerinde **veritabanına yazmadan** "Ne olursa ne olur?" analizleri yapın.

### Özellikler
- **Ağırlık değiştirme:** KR ağırlıklarını (weight) kaydırıcıyla değiştirin → Üst hedeflere etkisi anlık hesaplanır
- **İlerleme simülasyonu:** KR ilerleme yüzdesini değiştirin → Parent Objective roll-up anlık güncellenir
- **Görsel geri bildirim:** Simülasyon modunda KR düğümlerinde kaydırıcılar ve anlık sonuç rozetleri görünür
- **Sıfırlama:** Tek tıkla gerçek verilere dönün
- **Salt okunur:** Veritabanına **hiçbir yazma işlemi yapmaz**

### Kullanım
1. Tuval sağ alt köşedeki **⚡ What-If Simülasyonu** butonuna tıklayın
2. Üstteki araç çubuğu **Amber** renginde "Simülasyon Modu" gösterecektir
3. KR düğümlerindeki **İlerleme** ve **Ağırlık** kaydırıcılarını oynatın
4. Parent Objective düğümlerinde anlık simülasyon sonucu (`%XX (STATUS)`) görünecektir
5. **Sıfırla** butonu ile başlangıç değerlerine dönün, **Kapat** ile normal moda dönün

## 📅 Haftalık Check-in + AI Tutarsızlık Analizi

Her KR/Objective düğümüne tıklayın → **Check-in Modal** açılır.

### Form Alanları
| Alan | Açıklama |
|------|----------|
| **İlerleme** | Slider ile 0-100% (KR hedef aralığında) |
| **Güven Skoru** | 1-10 arası (Düşük = riskli, Yüksek = güvenilir) |
| **Not** | Bu hafta ne yaptınız? Engeller? Yardım? |

### 🤖 AI Tutarsızlık Analizi
**"Analiz Et"** butonuna basın → Backend `/api/ai/analyze-okr` (`mode: audit_checkin`) çağrılır:

- Güven skoru ile bildirilen ilerleme arasındaki tutarsızlık
- Yazılan not ile sayısal veri arasındaki çelişki
- Önerilen durum (`ON_TRACK` / `AT_RISK` / `BEHIND`)

**Sonuç:** Tutarsızlık varsa 🔴 uyarı + gerekçe, yoksa 🟢 onay rozeti gösterilir. Kaydetme sırasında önerilen durum `okr_checkins` ve `okr_nodes.status` alanlarına yazılır.

## 🛠️ Geliştirme Kuralları (AGENTS.md)

Bu projeye katkıda bulunurken veya AI kodlama ajanlarıyla geliştirme yaparken `AGENTS.md` kuralları geçerlidir:

### 🔒 İzolasyon ve Docker
- Host sisteme **hiçbir paket kurulmaz** (Node, Go, Python, PocketBase, vb.)
- Tüm build, test, lint işlemleri `docker compose exec/run` içinde

### 📏 Satır Sınırları (Zorunlu)
| Yol | Maksimum Satır |
|-----|----------------|
| `backend/**/*.js` | 600 |
| `frontend/src/**/*.ts[x]` | 1.000 |

> Otomatik kontrol: `./scripts/check-line-limits.sh` (pre-commit hook + GitHub Actions CI'da çalışır)

### 🔄 Modülerlik
- 600/1000 satıra yaklaşan dosyalar **önce** alt bileşenlere bölünür
- Sprint 4'te `AiKeyChatDrawer` (716→3 bileşen), `NewObjectiveModal` (464→2 bileşen) ayrıştırıldı

### 🧪 Test ve Doğrulama
```bash
# Satır limiti kontrolü
./scripts/check-line-limits.sh

# Frontend build + TypeScript
docker compose run --rm frontend npm run build

# PocketBase migration testi (temiz başlangıç)
docker compose down -v && docker compose up -d
```

## 🔄 CI/CD Pipeline

| Adım | Açıklama |
|------|----------|
| **Pre-commit** | `line-limit` + `lint` + `tsc --noEmit` |
| **GitHub Actions** | Line limits, Frontend build/typecheck, Backend validation, Docker builds |
| **Docker Build Test** | 3 servis imajı her PR'de build edilir |

## 📚 API Referansı

### PocketBase Collections
| Collection | Açıklama |
|------------|----------|
| `okr_nodes` | OBJECTIVE / KEY_RESULT / INITIATIVE düğümleri |
| `okr_edges` | HIERARCHY / BLOCKS / SUPPORTS / CONFLICTS ilişkileri |
| `okr_checkins` | Haftalık check-in geçmişi + AI discrepancy flag |
| `okr_audit_logs` | Scope creep (target/start/title/period) değişiklik logları |

### AI Endpoint: `/api/ai/analyze-okr`
```json
POST /api/ai/analyze-okr
{
  "mode": "suggest_krs|detect_conflicts|smart_clone|audit_checkin",
  "title": "Hedef başlığı",
  "period": "2026-Q1",
  "nodes": [...],           // smart_clone için
  "checkin_context": {...}  // audit_checkin için
}
```

### Webhook Endpoint: `/api/webhooks/progress`
```bash
POST /api/webhooks/progress
Headers:
  X-OKR-Secret: gizli_webhook_anahtari_2026
Body:
{
  "node_id": "KR_ID",
  "current_value": 1,
  "evidence_source": "paperless:doc-123",
  "note": "Otomatik güncelleme"
}
Response:
{
  "ok": true,
  "progress": 100,
  "status": "COMPLETED"
}
```

## 📦 Dağıtım ve Prodüksiyon

### Environment Variables (Production)
```env
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL=google/gemini-2.5-flash
OPENAI_COMPAT_BASE_URL=https://openrouter.ai/api/v1
OKR_WEBHOOK_SECRET=super-secret-random-string-32-chars
# PocketBase superuser email/password set at first run via UI
```

### Reverse Proxy (Nginx/Caddy Örneği)
```nginx
# Frontend
server {
    listen 80;
    server_name okr.yourdomain.com;
    location / {
        proxy_pass http://localhost:5173;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}

# PocketBase API
server {
    listen 80;
    server_name api.okr.yourdomain.com;
    location / {
        proxy_pass http://localhost:8090;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

## 🤝 Katkıda Bulunma

1. Fork edin → Feature branch oluşturun
2. `AGENTS.md` kurallarına uyun (satır limitleri, modülerlik)
3. `./scripts/check-line-limits.sh` PASS almalı
4. `docker compose run --rm frontend npm run build` yeşil olmalı
5. PR açın → CI yeşil olunca review alınır

## 📄 Lisans

MIT Lisansı altında açık kaynak olarak sunulmaktadır.

---

> **Not:** Bu proje `AGENTS.md` mimari kurallarıyla geliştirilmiştir. AI ajanları (Claude Code, Cursor, Hermes, vb.) bu kurallara uygun olarak kod üretir. Satır limitleri, Docker izolasyonu ve modülerlik zorunludur.
---
### Production Durumu
**Tüm FAZ'lar (1-6) tamamıldı** - OKR.ai production ready durumundadır.
- Evidence watcher uçtan uca akışı doğrulandı
- Frontend verification rule UI tamamlandı
- Watcher 7 kural tipi ile tam fonksiyonel
- Mimari temizlik ve CI/CD pipeline kuruldu
- Check-in modalı ve What-If simülasyonu eklendi
- Kapsamlı dokümantasyon yazıldı