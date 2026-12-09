# OKR.ai — Stratejik Karar, Hizalama ve Darboğaz Simülatörü (MVP)

## 1. Proje Vizyonu ve Konumlandırma
**OKR.ai**, klasik OKR araçlarının aksine yalnızca "hedef yazdırma ve yüzde takip etme" odaklı bir İK yazılımı değil; kurum içi stratejik kararları hizalayan, ekipler arası kaynak çatışmalarını erkenden yakalayan ve görsel tuval (canvas) üzerinde canlı etki analizi sunan **2. Nesil AI Destekli Stratejik Karar Simülatörüdür**.

### Temel Farklılaştırıcı Değer Önerileri (USP)
1. **Tam Veri Gizliliği & Self-Hosted Mimari:** Kurumların en mahrem ticari hedeflerini 3. parti bulutlara mahkum etmeden, tek komutla (`docker compose up`) kendi sunucularında (veya yerel LLM'lerle) barındırma özgürlüğü.
2. **Yatay Çakışma & Kanibalizasyon Radarı:** Dikey hiyerarşinin ötesinde, yatayda birbirini baltalayan veya aynı ekip/bütçe kapasitesini tüketen KR'leri tespit edip AI destekli **"Uzlaşma / Denkleştirme Önerileri"** sunma.
3. **Canlı "What-If" Etki Simülasyonu:** React Flow tuvali üzerinde bir KR'nin ilerleme veya ağırlık değeri değiştirildiğinde, bunun üst hedeflere ve bağlı ekiplere etkisini anlık görsel simülasyonla gösterme.
4. **Proaktif AI Denetçi (Scope Creep & Tutarsızlık Dedektörü):** Haftalık check-in notları ile verilen güven skoru arasındaki çelişkileri ("iyimserlik yanlılığı") ve çeyrek ortasında sessizce küçültülen hedefleri otomatik raporlama.
5. **Veri Girişi Yorgunluğuna Son (MCP & Webhook):** Harici araçlardan (GitHub, Jira, AI ajanları) gelen olaylarla KR ilerlemelerini otomatik besleme.

---

## 2. Teknoloji Yığını (Tech Stack)
* **Backend & Veritabanı:** PocketBase (Tek binary, gömülü SQLite, Realtime abonelikler, REST API, Auth ve JS Hook desteği).
* **Frontend:** React 19, TypeScript (Strict Mode), Vite, Tailwind CSS.
* **Görsel Haritalama & Simülasyon:** React Flow (`@xyflow/react`), otomatik hiyerarşi yerleşimi için `dagre`.
* **Yapay Zeka Katmanı:** OpenAI-uyumlu REST API (OpenRouter veya yerel Ollama/llamafile) + Katı JSON Şema Doğrulaması (Structured Outputs).
* **Dağıtım & İzolasyon:** Docker & Docker Compose (Host sisteme sıfır bağımlılık).

---

## 3. Veri Modeli (PocketBase Koleksiyonları)

### 3.1. `okr_nodes` (Özyinelemeli Ağaç Düğümleri)
Tüm stratejik hiyerarşi tek bir özyinelemeli koleksiyonda tutulur (`OBJECTIVE` -> `KEY_RESULT` -> `INITIATIVE`).
* `id`: Record ID
* `title`, `description`: Text
* `node_type`: Select (`OBJECTIVE`, `KEY_RESULT`, `INITIATIVE`)
* `parent_id`: Self-Relation -> `okr_nodes`
* `path`: Text (Materialized Path, örn: `/rootId/parentId/` - Alt ağacı tek sorguda çekmek için)
* `period`: Text (Örn: `2026-Q1`)
* `start_value`, `target_value`, `current_value`: Number
* `unit`: Text (`%`, `₺`, `Adet`, `Saat`)
* `weight`: Number (Varsayılan: `1.0` - Üst düğüm roll-up ağırlığı)
* `progress`: Number (0-100 arası otomatik hesaplanan değer)
* `confidence_score`: Number (1-10 arası güven skoru)
* `status`: Select (`ON_TRACK`, `AT_RISK`, `BEHIND`, `COMPLETED`)
* `ai_audit_flag`: Bool (AI check-in tutarsızlık uyarısı varsa `true`)
* `pos_x`, `pos_y`: Number (React Flow tuval koordinatları)
* `owner`: Relation -> `users`

### 3.2. `okr_edges` (Hiyerarşi, Bağımlılık ve Çakışma İlişkileri)
* `id`: Record ID
* `source_node`, `target_node`: Relation -> `okr_nodes`
* `edge_type`: Select (`HIERARCHY`, `BLOCKS`, `SUPPORTS`, `CONFLICTS`)
* `ai_reason`: Text (Çakışma/darboğaz gerekçesi)
* `ai_resolution`: Text (AI tarafından önerilen uzlaşma/denkleştirme aksiyonu)
* `severity_score`: Number (0-100 arası risk skoru)

### 3.3. `okr_checkins` (Haftalık Check-in ve AI Denetim Kayıtları)
* `id`: Record ID
* `node`: Relation -> `okr_nodes`
* `previous_value`, `new_value`: Number
* `confidence_score`: Number (1-10)
* `note`: Text
* `ai_sentiment_warning`: Text (Not ile güven skoru çelişiyorsa AI uyarısı)
* `author`: Relation -> `users`

### 3.4. `okr_audit_logs` (Scope Creep ve Versiyon Geçmişi)
* `id`: Record ID
* `node`: Relation -> `okr_nodes`
* `field_changed`: Text (`target_value`, `start_value`, `weight`, `title`)
* `old_value`, `new_value`: Text

---

## 4. MVP Özellik Seti ve Fonksiyonel Akışlar

### 4.1. Etkileşimli Strateji Tuvali & "What-If" Simülasyon Modu
* **Canlı Tuval:** Düğümler arası dikey (`HIERARCHY`) ve yatay (`CONFLICTS`, `BLOCKS`) ilişkiler React Flow üzerinde görselleştirilir.
* **What-If Simülasyonu:** Kullanıcı üst bardan *"Simülasyon Modu"*nu açtığında veritabanına yazmadan geçici bir sandbox katmanı oluşur. Herhangi bir KR'nin ilerleme veya ağırlık kaydırıcısı (slider) oynatıldığında, tüm üst hedeflerin tahmini skoru ve bağlı düğümlerin risk renkleri anlık hesaplanır.

### 4.2. AI Alt Dallanma ve Çakışma / Uzlaşma Radarı
* **SMART KR Üretimi:** Yeni bir `OBJECTIVE` girildiğinde AI, ölçülebilir 3-5 adet `KEY_RESULT` ve alt aksiyon (`INITIATIVE`) önerir.
* **Çakışma & Uzlaşma Analizi:** Yeni eklenen KR, aynı dönemdeki diğer aktif KR'lerle kıyaslanır. Kaynak/bütçe/zaman çakışması varsa yalnızca uyarı vermekle kalmaz, **somut bir uzlaşma önerisi** (`ai_resolution`) üretir.

### 4.3. Proaktif AI Check-in Denetçisi & Scope Creep Koruması
* Haftalık check-in kaydedildiğinde PocketBase hook'u tetiklenir:
  * İlerleme yüzdesi sabit kalmış veya düşmüşken kullanıcı hala `8-10` arası yüksek güven skoru giriyorsa AI bunu **"İyimserlik Yanlılığı / Gizli Risk"** olarak işaretler (`ai_audit_flag = true`).
  * Dönem ortasında `target_value` düşürülürse `okr_audit_logs` tablosuna işlenir ve düğüm kartında *"Hedef Revize Edildi"* rozeti gösterilir.

### 4.4. Akıllı Dönem Klonlama (Smart Cloning)
* Önceki döneme ait bir hedef ağacı seçilerek yeni döneme kopyalanabilir. AI, geçmiş dönem gerçekleşme oranlarına (`progress`) bakarak yeni dönem hedeflerini otomatik kalibre eder (örn. %100 tamamlanan hedefin hedefini %15 artırma önerisi).

### 4.5. Dış Sistem Entegrasyonu (Webhook / MCP Ucu)
* `/api/webhooks/kr-progress` ucu üzerinden harici otomasyon araçları veya AI ajanları (MCP) API token ile ilgili KR'nin `current_value` değerini doğrudan güncelleyebilir.

---

## 5. Geliştirme Yol Haritası (Roadmap)
* **Faz 1 (Tamamlandı):** Docker izolasyonu, PocketBase şema migration'ları, roll-up ve scope creep hook'ları, AI KR & Çakışma analiz endpoint'i.
* **Faz 2 (Tamamlandı):** Yeni Hedef Sihirbazı (`NewObjectiveModal`) ve AI Çakışma Uyarı Paneli (`ConflictWarningPanel`).
* **Faz 3 (Sıradaki):** Canlı PocketBase verisiyle beslenen özel React Flow düğüm kartları, **What-If Simülasyon Modu** ve Check-in Tutarsızlık Denetçisi.
* **Faz 4:** Akıllı Dönem Klonlama sihirbazı ve MCP / Webhook entegrasyon ucu.