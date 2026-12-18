# TODO.md — OKR.ai Geliştirme ve Otomasyon Yol Haritası

Bu liste, mevcut `ertugerata/okr.ai` depo yapısına (`backend/`, `frontend/`, `server/`) ve `AGENTS.md` kurallarına (Docker izolasyonu, Backend max 600 satır, Frontend max 1.000 satır) göre önceliklendirilmiştir.

---

## 1. Öncelik: Otomatik Kanıt Doğrulama (Evidence Watcher)

### Backend & Veritabanı
- [ ] `backend/pb_migrations/1735000002_add_verification_rule.js` dosyasını oluştur:
  - `okr_nodes` koleksiyonuna `verification_rule` (JSON) ve `last_verified_at` (Date) alanlarını ekle.
  - `okr_checkins` koleksiyonuna `evidence_source` (Text — dosya adı veya dış URL) alanını ekle.
- [ ] `backend/pb_hooks/main.pb.js` dosyasındaki `POST /api/webhooks/progress` ucunu genişlet:
  - İstek içinde `evidence_source` gelirse `okr_checkins` kaydına ekle.
  - `progress >= 100` olduğunda `status` alanını otomatik `COMPLETED` olarak güncelle.
  - 600 satır sınırına yaklaşmamak için webhook mantığını `backend/pb_hooks/handlers/webhooks.js` modülüne ayır.

### Evidence Watcher (Docker Servisi)
- [ ] `watcher/` klasörünü oluştur:
  - `watcher/Dockerfile` (`uv` tabanlı hafif Python imajı)
  - `watcher/rules.yaml.example` (`file_exists`, `file_count`, `csv_or_excel`, `http_json` kural örnekleri)
  - `watcher/main.py` (`watchdog` ile klasör izleme + webhook tetikleme)
  - `watcher/ai_verifier.py` (Opsiyonel: PDF/görsel belge içeriğinin ilgili KR'ye uyup uymadığını LLM/OCR ile doğrulama)
- [ ] `docker-compose.yml` dosyasına `watcher` servisini ekle:
  - Kanıt klasörünü `:ro` (salt okunur) volume olarak bağla.
  - `OKR_WEBHOOK_SECRET` ve `POCKETBASE_INTERNAL_URL=http://pocketbase:8090` ortam değişkenlerini tanımla.

### Frontend
- [ ] `frontend/src/types/okr.ts` dosyasına `VerificationRule` ve `EvidenceSource` tiplerini ekle.
- [ ] `NewObjectiveModal.tsx` veya yeni bir `VerificationRuleEditor.tsx` bileşeninde her KR için otomatik doğrulama kuralı (klasör yolu, dosya deseni, hedef sayı) seçme alanı ekle.
- [ ] `OkrCanvas.tsx` düğüm kartlarında otomatik doğrulanan KR'ler için küçük bir kanıt/otomasyon rozeti (`🤖 Otomatik` / `📄 Kanıtlı`) göster.

---

## 2. Öncelik: Mimari Temizlik ve Modülerlik (`AGENTS.md` Uyumu)

- [ ] Kök dizindeki `server.ts`, `server/geminiChat.ts`, `server/okrStore.ts` yapısının PocketBase (`backend/`) ile olan görev çakışmasını netleştir:
  - Ya tüm backend mantığını PocketBase + `watcher` altında topla ya da `server/` klasörünü hangi amaçla tutulacağına göre `README.md`'ye belgele.
- [ ] Satır sınırı denetimi yap:
  - `backend/` altındaki her dosya `< 600` satır olmalı (`main.pb.js` büyürse `handlers/` altına böl).
  - `frontend/src/` altındaki her dosya `< 1.000` satır olmalı (`AiKeyChatDrawer.tsx` ve `NewObjectiveModal.tsx` dosyalarını gerektiğinde alt bileşenlere ayır).
- [ ] `pre-commit` veya CI kontrolü olarak dosya satır sınırı kontrol betiği ekle.

---

## 3. Öncelik: Stratejik Özellikler (Faz 4)

- [ ] **What-If Simülasyon Modu:**
  - `OkrCanvas.tsx` üst barına *"Simülasyon Modu"* anahtarı ekle.
  - Veritabanına yazmadan yerel state üzerinde ağırlık/ilerleme kaydırıcısıyla üst hedef etkisini canlı hesapla.
- [ ] **Haftalık Check-in & AI Tutarsızlık Modalı:**
  - Düğüm kartına tıklandığında açılan `CheckinModal.tsx` bileşenini yaz.
  - Kayıt öncesi `/api/ai/analyze-okr` (`mode: 'audit_checkin'`) ucunu çağırıp güven skoru ile not arasındaki tutarsızlıkları kullanıcıya göster.
- [ ] **Dış Program Entegrasyon Örnekleri:**
  - Paperless-ngx webhook veya etiket bazlı belge doğrulama rehberini `README.md` dosyasına ekle.
  - `curl` ve Python ile örnek webhook test komutlarını dokümante et.

---

## 4. Test ve Doğrulama
- [ ] Host sisteme hiçbir paket kurulmadan `docker compose up --build` ile `pocketbase`, `frontend` ve `watcher` servislerinin sağlıklı ayağa kalktığını doğrula.
- [ ] Örnek bir kanıt klasörüne test PDF'i atıldığında ilgili KR'nin %100 (`COMPLETED`) olduğunu ve üst hedefin roll-up yüzdesinin otomatik güncellendiğini test et.
- [ ] `docker compose exec frontend npm run build` komutunun sıfır TypeScript hatasıyla tamamlandığını doğrula.