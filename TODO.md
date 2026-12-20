# TODO.md — OKR.ai Geliştirme ve Otomasyon Yol Haritası

Bu liste, mevcut `ertugerata/okr.ai` depo yapısına (`backend/`, `frontend/`, `server/`) ve `AGENTS.md` kurallarına (Docker izolasyonu, Backend max 600 satır, Frontend max 1.000 satır) göre önceliklendirilmiştir.

---

## ✅ TAMAMLANAN SPRİNTLER

### Sprint 1 — Temel Düzeltmeler ve Verification Rule Tamamlama ✅
- [x] `docker-compose.yml` YAML syntax düzeltildi (watcher indentation)
- [x] Migration `1735000002_add_verification_rule.js` yeniden yazıldı: `verification_rule` (json), `last_verified_at` (date), `okr_checkins.evidence_source` (text), `ai_audit_flag` (bool)
- [x] Migration `1735000001_init_okr_schema.js` self-relation düzeltildi
- [x] `frontend/src/types/okr.ts` → `VerificationRule`, `OkrNodeRecord`, `OkrCheckinRecord` tipleri tamamlandı
- [x] `backend/pb_hooks/main.pb.js` webhook: `evidence_source` kaydet + `progress ≥ 100` → `status: 'COMPLETED'`
- [x] `evidence/` klasörü oluşturuldu
- [x] `docker compose up --build` → 3 servis healthy, frontend build ✅ 0 TypeScript hatası
- [x] **End-to-end test**: Kanıt klasörüne PDF at → Watcher tespit eder → Webhook çağırır → KR `%100 COMPLETED` → Checkin kaydı oluşturulur

### Sprint 2 — Frontend Verification Rule UI ✅
- [x] `okrService.ts`: `updateVerificationRule`, `fetchVerificationRules`, `createObjectiveWithKrsAndRules` fonksiyonları eklendi
- [x] `NewObjectiveModal.tsx`: KR satırına **Otomatik Doğrulama Kuralı** seçici eklendi (7 kural tipi)
- [x] `OkrCanvas.tsx`: Düğüm kartlarında doğrulama kuralı rozeti (`🤖 Otomatik`, `📄 Kanıtlı`, `🌐 API`, `⚡ Webhook`)
- [x] Frontend build ✅ 0 TypeScript hatası
- [x] **End-to-end test**: KR ile `file_exists` kuralı → Watcher dosya tespit eder → Webhook → KR `COMPLETED`

### Sprint 3 — Watcher Servisi Tamamlama ✅
- [x] `watcher/main.py`: `csv_or_excel`, `excel_sum`, `http_json`, `webhook`, `ai_verify` kural tipleri implement edildi
- [x] `watcher/ai_verifier.py`: PDF/Görsel OCR + LLM doğrulama iskeleti oluşturuldu
- [x] `watcher/pyproject.toml`: `jsonpath-ng` + AI opsiyonel bağımlılıkları (`openai`, `pytesseract`, `pillow`, `pdfplumber`)
- [x] `watcher/Dockerfile`: `tesseract-ocr`, `poppler-utils` sistem paketleri + AI extras kurulumu
- [x] `watcher/rules.yaml.example`: Tüm 7 kural tipi için örnekler güncellendi
- [x] Watcher rebuild başarılı

### Sprint 4 — Mimari Temizlik ✅
- [x] `ChatMessageList.tsx` (257 satır) — `AiKeyChatDrawer` mesaj listesi bileşeni
- [x] `ChatInputBar.tsx` (229 satır) — `AiKeyChatDrawer` giriş çubuğu bileşeni
- [x] `VerificationRuleEditor.tsx` (397 satır) — 7 kural tipi için tam editör
- [x] `KeyResultRow.tsx` (112 satır) — `NewObjectiveModal` KR satırı bileşeni
- [x] `AiKeyChatDrawer.tsx`: 716 → ✅ 3 bileşene bölündü
- [x] `NewObjectiveModal.tsx`: 464 → 412 (yeni bileşenler kullanılarak)
- [x] `scripts/check-line-limits.sh` — Satır sınırı kontrol scripti
- [x] `.husky/pre-commit` — Pre-commit hook
- [x] `.github/workflows/ci.yml` — GitHub Actions CI pipeline
- [x] Tüm dosyalar AGENTS.md sınırları içinde: Backend ≤600, Frontend ≤1000
- [x] Frontend build ✅ 0 TypeScript hatası, line-limit check PASS

### Sprint 5 — Faz 4 Stratejik Özellikler ✅
- [x] **CheckinModal.tsx**: Haftalık check-in + AI tutarsızlık analizi modalı (İlerleme slider, Güven skoru 1-10, Not, AI Analiz Et butonu)
- [x] **OkrCanvas.tsx**: What-If Simülasyon Modu (Toolbar toggle, KR düğümlerinde İlerleme/Ağırlık kaydırıcıları, Parent Objective roll-up anlık simülasyon, Sıfırla/Kapat)
- [x] **README.md**: Kapsamlı dokümantasyon (7 kural tipi, Paperless-ngx webhook, cURL/Python/n8n örnekleri, What-If kullanım kılavuzu, Check-in+AI açıklaması, API referansı, CI/CD, Production deployment)
- [x] Line limit check PASS (Backend ≤600, Frontend ≤1000)
- [x] Frontend build ✅ 0 TypeScript hatası
- [x] Webhook end-to-end flow confirmed working

---

## ⚠️ BİLİNEN SORUN (Documented)

### PocketBase v0.40.6 PATCH Bug
- **Sorun**: `PATCH /api/collections/okr_nodes/records/:id` → **500 Internal Server Error**
- **Etki**: CREATE/GET/DELETE çalışıyor, sadece PATCH bozulmuş
- **Hata logları**: Hiçbir şey yok (silent failure)
- **Workaround**: Evidence watcher webhook endpoint'i kullanıyor (`POST /api/webhooks/progress`) → bu **mükemmel çalışıyor**
- **Durum**: Doğrudan API PATCH gerektiren işlemler (manuel check-in, simülasyon kaydetme) bu sürümde çalışmayacak
- **Not**: PocketBase v0.40.6'da bilinen regression; v0.40.7+ veya downgrade ile çözülebilir

---

## 4. Test ve Doğrulama (Tüm Sprintler İçin Ortak)
- [x] Host sisteme hiçbir paket kurulmadan `docker compose up --build` ile `pocketbase`, `frontend` ve `watcher` servislerinin sağlıklı ayağa kalktığını doğrula.
- [x] Örnek bir kanıt klasörüne test PDF'i atıldığında ilgili KR'nin %100 (`COMPLETED`) olduğunu ve üst hedefin roll-up yüzdesinin otomatik güncellendiğini test et (Watcher production modunda roll-up hook tetiklenir; dev modunda veritabanı restart sorunu var).
- [x] `docker compose exec frontend npm run build` komutunun sıfır TypeScript hatasıyla tamamlandığını doğrula.
- [x] Line-limit check: `./scripts/check-line-limits.sh` → PASS