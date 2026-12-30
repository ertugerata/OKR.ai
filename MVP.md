# OKR.ai — Stratejik Karar, Hizalama ve Otomatik Kanıt Doğrulama Platformu (MVP)

## 1. Proje Vizyonu ve Konumlandırma
**OKR.ai**, klasik OKR araçlarının aksine yalnızca "hedef yazdırma ve elle yüzde takip etme" odaklı bir İK yazılımı değil; kurum içi stratejik kararları hizalayan, ekipler arası kaynak çatışmalarını erkenden yakalayan, **dış programlardan veya klasörlere bırakılan belgelerden KR tamamlanmasını otomatik doğrulayan** ve görsel tuval (canvas) üzerinde canlı etki analizi sunan **2. Nesil AI Destekli Stratejik Karar Simülatörüdür**.

### Temel Farklılaştırıcı Değer Önerileri (USP)
1. **Otomatik Kanıt Doğrulama & İlerleme İşaretleme (Evidence Watcher):** Kullanıcıların haftalık elle yüzde girmesi yerine; belirlenen klasörlere düşen belgeler (`.pdf`, `.docx`, görsel), güncellenen Excel/CSV tabloları veya dış programlardan (Paperless-ngx, Git, ERP, Webhook, MCP) gelen sinyallerle Anahtar Sonuçların (KR) otomatik olarak tamamlandı işaretlenmesi ve yüzdesinin güncellenmesi.
2. **Tam Veri Gizliliği & Self-Hosted Mimari:** Kurumların en mahrem ticari hedeflerini 3. parti bulutlara mahkum etmeden, tek komutla (`docker compose up`) kendi sunucularında (veya yerel LLM'lerle) barındırma özgürlüğü.
3. **Yatay Çakışma & Kanibalizasyon Radarı:** Dikey hiyerarşinin ötesinde, yatayda birbirini baltalayan veya aynı ekip/bütçe kapasitesini tüketen KR'leri tespit edip AI destekli **"Uzlaşma / Denkleştirme Önerileri"** sunma.
4. **Canlı "What-If" Etki Simülasyonu:** React Flow tuvali üzerinde bir KR'nin ilerleme veya ağırlık değeri değiştirildiğinde, bunun üst hedeflere ve bağlı ekiplere etkisini anlık görsel simülasyonla gösterme.
5. **Proaktif AI Denetçi (Scope Creep & Tutarsızlık Dedektörü):** Haftalık check-in notları ile verilen güven skoru arasındaki çelişkileri ("iyimserlik yanlılığı") ve çeyrek ortasında sessizce küçültülen hedefleri otomatik raporlama.
6. **AI Anahtar/Hedef Sohbet Çekmecesi (`AiKeyChatDrawer`):** Mevcut hedefler ve KR'ler üzerinde bağlam duyarlı sohbet ederek hızlı analiz, revizyon ve aksiyon önerileri alma.

---

## 2. Teknoloji Yığını (Tech Stack)
* **Backend & Veritabanı:** PocketBase (Tek binary, gömülü SQLite, Realtime abonelikler, REST API, Auth ve JS Hook desteği).
* **Otomasyon / Kanıt Gözlemci Katmanı (Evidence Watcher):** İzole Docker servisi (`Python` / `uv` + `watchdog`), salt okunur (`:ro`) bağlanan belge klasörlerini ve dış API/dosya kaynaklarını izleyip `POST /api/webhooks/progress` ucunu tetikler.
* **Frontend:** React 19, TypeScript (Strict Mode), Vite, Tailwind CSS.
* **Görsel Haritalama & Simülasyon:** React Flow (`@xyflow/react`).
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
* `verification_rule`: JSON *(Yeni — Planlanan)* — KR'nin hangi klasör, dosya, Excel hücresi, dış API veya webhook kuralıyla otomatik doğrulanacağını tanımlar.
* `ai_audit_flag`: Bool (AI check-in tutarsızlık uyarısı varsa `true`)
* `pos_x`, `pos_y`: Number (React Flow tuval koordinatları)
* `owner`: Relation -> `users`
* `verification_rule`: Relation -> `verification_rules` (optional, kural değişikliklerini izle)
* `ai_audit_flag`: Boolean (True/False, AI tarafından otomatik ayarlanır)

### 3.2. `okr_edges` (Hiyerarşi, Bağımlılık ve Çakışma İlişkileri)
* `id`: Record ID
* `source_node`, `target_node`: Relation -> `okr_nodes`
* `edge_type`: Select (`HIERARCHY`, `BLOCKS`, `SUPPORTS`, `CONFLICTS`)
* `ai_reason`: Text (Çakışma/darboğaz gerekçesi)
* `mitigation_suggestion`: Text (AI tarafından önerilen uzlaşma/denkleştirme aksiyonu)
* `severity_score`: Number (0-100 arası risk skoru)

### 3.3. `okr_checkins` (Haftalık Check-in ve Otomatik Kanıt Kayıtları)
* `id`: Record ID
* `node`: Relation -> `okr_nodes`
* `previous_value`, `new_value`: Number
* `confidence_score`: Number (1-10)
* `note`: Text (Manuel not veya *"Kanıt dosyası tespit edildi: Q1_onay_belgesi.pdf"* gibi otomatik kayıt)
* `ai_discrepancy_flag`: Bool
* `ai_discrepancy_reason`: Text
* `author`: Relation -> `users`

### 3.4. `okr_audit_logs` (Scope Creep ve Versiyon Geçmişi)
* `id`: Record ID
* `node`: Relation -> `okr_nodes`
* `field_changed`: Text (`target_value`, `start_value`, `weight`, `title`)
* `old_value`, `new_value`: Text

---

## 4. MVP Özellik Seti ve Fonksiyonel Akışlar

### 4.1. Otomatik Kanıt Doğrulama & İlerleme İşaretleme (Evidence Watcher)
Veri girişi yorgunluğunu ortadan kaldırmak için her KR'ye bir doğrulama kuralı bağlanabilir. Kurallar artık statik `rules.yaml` yerine **UI tabanlı dinamik olarak `okr_nodes.verification_rule` (JSON)** alanına kaydedilir ve Watcher servisi PocketBase API'sinden (her 15 sn'de bir) dinamik olarak çeker.

**Hibrit Otomasyon Mimarisi:**
1. **Yerel Çekirdek (`watcher/`):** Klasör/dosya (`file_exists`, `file_count`) ve tablo (`excel_sum`, `csv_or_excel`) takibi için hafif, salt okunur (`:ro`) volume ile çalışan Python servisi. PocketBase API'sinden kuralları poll eder, `watchdog` ile dosya sistemini izler ve `POST /api/webhooks/progress` ile KR'leri günceller.
2. **Dış Dünya / Opsiyonel n8n:** E-posta, Telegram, Google Drive, Paperless-ngx vb. çok adımlı dış olayların `POST /api/webhooks/progress` (`X-OKR-Secret`) ucunu beslemesi. `integrations/n8n/` altındaki hazır JSON şablonlarıyla opsiyonel kurulum.

**Desteklenen Kural Tipleri:**
1. **Dosya Varlığı (`file_exists`):** Belirtilen klasörde eşleşen bir belge (örn: `2026-Q1/rapor_*.pdf`) oluştuğunda KR'yi otomatik %100 (`COMPLETED`) olarak işaretler.
2. **Sayısal Dosya Sayımı (`file_count`):** Hedef klasördeki dosya sayısını okuyup `current_value` olarak webhook'a iletir (örn: 10 sözleşme hedefinde 4 dosya varsa %40).
3. **Excel / CSV Okuma (`csv_or_excel`):** Belirli bir tablodaki hücre, satır sayısı veya sütun toplamını okuyarak ilerlemeyi günceller.
4. **Excel Toplamı (`excel_sum`):** Belirli bir sütunun (örn. C sütunu) toplamını okuyarak ilerlemeyi günceller.
5. **Dış Program / API / Webhook (`http_json` / `webhook`):** Paperless-ngx, Git, ERP veya AI ajanlarının (MCP) ürettiği olayları `POST /api/webhooks/progress` ucuna (`X-OKR-Secret` başlığıyla) gönderir.
6. **AI / OCR Kanıt Doğrulama:** Klasöre bırakılan PDF veya görsel belgelerin gerçekten ilgili KR'nin kanıtı olup olmadığını yapay zeka ile doğrulayıp `okr_checkins` tablosuna kanıt notuyla işler.

**Frontend "Kanıt Kuralları" Paneli:**
* Seçili dönemdeki tüm `KEY_RESULT` düğümlerini listeler.
* Her KR için `verification_rule` JSON alanını form tabanlı düzenler (`enabled`, `type`, `watch_path`, `pattern`, `target_value`, vb.).
* **Webhook / n8n Entegrasyon Kutusu:** Her KR için hazır `POST {VITE_POCKETBASE_URL}/api/webhooks/progress` uç noktasını, `node_id` bilgisini ve tek tıkla kopyalanabilir `curl` + JSON gövde örneğini gösterir.

### 4.2. Etkileşimli Strateji Tuvali & "What-If" Simülasyon Modu
* **Canlı Tuval:** Düğümler arası dikey (`HIERARCHY`) ve yatay (`CONFLICTS`, `BLOCKS`) ilişkiler React Flow üzerinde görselleştirilir; sürüklenen konumlar PocketBase'e kaydedilir.
* **What-If Simülasyonu:** Veritabanına yazmadan geçici bir sandbox katmanında herhangi bir KR'nin ilerleme veya ağırlık kaydırıcısı oynatıldığında, üst hedeflerin tahmini skoru ve bağlı düğümlerin risk renkleri anlık hesaplanır.

### 4.3. AI Alt Dallanma, Çakışma Radarı ve Akıllı Klonlama
* **SMART KR Üretimi:** Yeni bir `OBJECTIVE` girildiğinde AI, ölçülebilir 3-5 adet `KEY_RESULT` önerir.
* **Çakışma & Uzlaşma Analizi:** Yeni eklenen KR, aynı dönemdeki diğer aktif KR'lerle kıyaslanır; çakışma varsa gerekçe (`ai_reason`) ve somut uzlaşma önerisi (`mitigation_suggestion`) üretir.
* **Akıllı Dönem Klonlama (Smart Cloning):** Önceki döneme ait hedef ağacı seçilerek yeni döneme kopyalanır; AI geçmiş gerçekleşme oranlarına bakarak yeni hedefleri kalibre eder.

### 4.4. Proaktif AI Check-in Denetçisi & Scope Creep Koruması
* İlerleme sabit kalmış veya düşmüşken yüksek güven skoru girilirse AI bunu tutarsızlık olarak işaretler.
* Dönem ortasında `target_value` veya `start_value` değiştirilirse `okr_audit_logs` tablosuna otomatik kaydedilir.

---

### 5. Geliştirme Yol Haritası (Roadmap)
* **Faz 1 (Tamamlandı):** Docker izolasyonu, PocketBase şema migration'ları, roll-up ve scope creep hook'ları, 4 modlu AI uç noktası ve `/api/webhooks/progress` ucu.
* **Faz 2 (Tamamlandı):** Yeni Hedef Sihirbazı (`NewObjectiveModal`), Çakışma Uyarı Paneli (`ConflictWarningPanel`), canlı `OkrCanvas` ve `AiKeyChatDrawer`.
* **Faz 3 (Tamamlandı):** `okr_nodes` için `verification_rule` migration'ı, Docker içi Python **Evidence Watcher** servisi (dinamik PocketBase kural çekimi + klasör/dosya/CSV/AI doğrulama) ve frontend **Kanıt Kuralları** paneli.
* **Faz 4 (Tamamlandı):** What-If Simülasyon Modu, haftalık Check-in Modalı (AI tutarsızlık analiziyle) ve modülerleştirme tamamlandı.