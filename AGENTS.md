# AGENTS.md — OKR.ai Otonom Kodlama Ajanı Kuralları ve Mimari Sınırlar

Bu dosya; bu depo üzerinde çalışan tüm yapay zeka kodlama ajanlarının (`gemini-cli`, `omp`, `hermes-agent`, Cursor, Claude vb.) uyması gereken **izolasyon**, **modülerlik (satır sınırı)**, **bağlam yönetimi (`context-mode`)** ve **mimari bütünlük** kurallarını tanımlar.

---

## 1. Katı Modülerlik ve Dosya Satır Sınırları (ZORUNLU)

Kod tabanının okunabilirliğini korumak, yapay zeka bağlam penceresi tüketimini düşürmek ve bakım maliyetini en aza indirmek için aşağıdaki satır sınırları **kesin ve tavizsizdir**:

* **Backend Dosyaları (`backend/**` — `.js`, `.pb.js`, migration ve hook dosyaları):**
  * Tek bir dosya **en fazla 600 satır** olabilir.
  * `pb_hooks/main.pb.js` veya migration dosyaları 600 satıra yaklaştığında; iş mantığı mutlaka alt modüllere (`backend/pb_hooks/handlers/ai.js`, `backend/pb_hooks/handlers/rollup.js`, `backend/pb_hooks/handlers/webhooks.js` vb.) bölünmeli ve ana dosyadan `require()` ile çağrılmalıdır.
* **Frontend Dosyaları (`frontend/src/**` — `.ts`, `.tsx`, `.css`):**
  * Tek bir bileşen, servis, hook veya tip dosyası **en fazla 1.000 satır** olabilir.
  * Herhangi bir `.tsx` bileşeni veya `.ts` servisi 1.000 satır sınırını aşacak duruma geldiğinde; alt bileşenlere (`components/`), özel React kancalarına (`hooks/`) veya yardımcı servis modüllerine (`services/`, `utils/`) bölünmesi **zorunludur**.
* **Bölme ve Refactoring Kuralı:**
  * Hiçbir ajan *"geçici olarak tek dosyada tutalım"* gerekçesiyle 600 (backend) veya 1.000 (frontend) satır sınırını aşan bir dosya üretemez veya mevcut bir dosyayı bu sınırların üzerine çıkaramaz.
  * Yeni bir özellik eklenirken hedef dosyanın bu sınırları aşacağı öngörülüyorsa, **önce modüler bölme (refactoring) yapılmalı**, ardından yeni özellik ilgili alt modüle yazılmalıdır.

---

## 2. Sıfır Host Kirliliği ve Docker İzolasyon Kuralı

* **Host Sisteme Kurulum Yasağı:** Geliştirici makinesinin (host) işletim sistemine global olarak `node`, `npm`, `pnpm`, `yarn`, `pocketbase`, `go` veya herhangi bir sistem paketi **kurulmayacaktır**.
* **Container İçi Yürütme:** Tüm derleme (`build`), tip kontrolü (`tsc`), lint, test ve bağımlılık kurulum işlemleri yalnızca Docker konteynerleri üzerinden çalıştırılmalıdır:
  * Frontend komutları: `docker compose exec frontend npm run build` veya `docker compose run --rm frontend <komut>`
  * Backend log/durum kontrolü: `docker compose logs -f pocketbase`
* `.env` dosyası asla Git'e eklenmez; yalnızca `.env.example` şablonu güncellenir.

---

## 3. Context-Mode Bağlam Koruma Protokolü

Ajanın bağlam penceresinin (context window) büyük dosya çıktıları, derleme logları veya uzun dokümanlarla dolmasını önlemek için **Context-Mode (`context-mode` MCP)** kuralları zorunludur:

* **Doğrudan Ham Çıktı Yasağı:** 50 satırdan uzun logları, `npm install` / `docker build` çıktılarını veya büyük JSON yanıtlarını doğrudan sohbet bağlamına basmayın.
* **`ctx_execute` ve `ctx_batch_execute` Kullanımı:** Komut çalıştırma, log filtreleme, satır sayısı denetimi ve birden fazla bağımsız analiz adımını tek seferde yürütmek için `ctx_execute` / `ctx_batch_execute` araçlarını tercih edin; yalnızca özetlenmiş veya hatalı satırları döndürün.
* **`ctx_index` ve `ctx_search` Kullanımı:** `MVP.md`, `README.md`, veritabanı şemaları veya uzun hata dökümlerini tekrar tekrar okumak yerine `ctx_index` ile indeksleyin ve yalnızca ilgili bölümleri `ctx_search` ile sorgulayın.
* **Oturum Sürekliliği (`ctx_resume`):** Görev kesintiye uğradığında veya yeni oturuma geçildiğinde önceki bağlamı yeniden inşa etmek için `ctx_resume` kullanın.

---

## 4. OKR.ai Mimari ve Veri Bütünlüğü Kuralları

* **Veritabanı Şeması (`backend/pb_migrations/`):**
  * Tüm OKR varlıkları (`OBJECTIVE`, `KEY_RESULT`, `INITIATIVE`) özyinelemeli olarak `okr_nodes` koleksiyonunda `parent_id` ve Materialized Path (`path`) yapısıyla tutulur.
  * Düğümler arası ilişkiler (`HIERARCHY`, `BLOCKS`, `SUPPORTS`, `CONFLICTS`) `okr_edges` koleksiyonunda saklanır. Çakışma kayıtlarında `ai_reason`, `mitigation_suggestion` ve `severity_score` alanları korunmalıdır.
  * Şema değişiklikleri mevcut migration dosyasını bozmadan yeni zaman damgalı migration dosyası (`1735000002_...js`) olarak eklenmelidir.
* **Sunucu Taraflı İş Kuralları (`backend/pb_hooks/`):**
  * Alt düğüm ilerlemesi (`progress`) güncellendiğinde üst hedefin ağırlıklı ortalama ilerlemesi (*Roll-up Progress*) sunucu tarafında otomatik hesaplanmalıdır.
  * `target_value`, `start_value`, `title` veya `period` değişiklikleri *Scope Creep* denetimi için `okr_audit_logs` tablosuna yazılmalıdır.
  * Yapay zeka uç noktası (`/api/ai/analyze-okr`) OpenRouter veya yerel OpenAI uyumlu uç noktalarla (`OPENAI_COMPAT_BASE_URL`) uyumlu kalmalı ve her zaman katı JSON şeması (`response_format: { type: "json_object" }`) dönmelidir.
* **Frontend & React Flow Kuralları (`frontend/src/`):**
  * TypeScript `strict: true` kuralına tam uyulmalı, `any` tipi kullanılmamalıdır.
  * Tuval üzerinde sürüklenen düğümlerin koordinatları (`pos_x`, `pos_y`) PocketBase ile senkronize edilmelidir.

---

## 5. Teslimat Öncesi Zorunlu Kontrol Listesi

Her kod değişikliğinden sonra ajan şu kontrolleri doğrulamalıdır:
1. Backend altında 600 satırı aşan dosya **yok**.
2. Frontend altında 1.000 satırı aşan dosya **yok**.
3. `docker compose exec frontend npm run build` hatasız tamamlanıyor.
4. Host sisteme hiçbir paket veya geçici dosya bırakılmadı.