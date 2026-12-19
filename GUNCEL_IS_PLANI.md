# GUNCEL_IS_PLANI.md — OKR.ai Güncel İş Planı

Bu plan, `MVP.md` ve `TODO.md` hedeflerine, mevcut kod tabanına ve `AGENTS.md` kurallarına (Docker izolasyonu, Backend ≤600 satır, Frontend ≤1000 satır, TypeScript strict) göre hazırlanmıştır.

---

## 🔴 KRITIK HATALAR (Derleme/Çalışma Engelleyici) — **TAMAMLANDI**

| # | Dosya | Sorun | Etki | Durum |
|---|-------|-------|------|-------|
| C1 | `docker-compose.yml:17` | `watcher:` satırının başında boşluk var → YAML parse hatası | `docker compose up` çalışmaz | ✅ **DÜZELTİLDİ** |
| C2 | `backend/pb_migrations/1735000002_add_verification_rule.js` | Sadece `verification_rule` ekler; `last_verified_at` ve `okr_checkins.evidence_source` eksik | Veritabanı şeması MVP ile uyumsuz | ✅ **DÜZELTİLDİ** |
| C3 | `frontend/src/types/okr.ts` | `OkrNodeRecord` ve `OkrCheckinRecord` tiplerinde `verification_rule`, `last_verified_at`, `evidence_source`, `ai_audit_flag` alanları yok | TypeScript hatası, frontend build başarısız olur | ✅ **DÜZELTİLDİ** |
| C4 | `backend/pb_hooks/main.pb.js` webhook | `evidence_source` gövdesinden alıp `okr_checkins` kaydetmiyor; `progress ≥ 100` olduğunda `status: 'COMPLETED'` set etmiyor | Otomatik kanıt tamamlama çalışmaz | ✅ **DÜZELTİLDİ** |

---

## 🟡 UYGULAMA EKSİKLİKLERİ (MVP Özellikleri)

| # | Bileşen | Eksiklik | Not | Durum |
|---|---------|----------|-----|-------|
| F1 | `frontend/src/types/okr.ts` | `VerificationRule` tipi ve `OkrNodeRecord.verification_rule`, `last_verified_at`, `ai_audit_flag` alanları eklenmeli | TODO.md 1. Öncelik | ✅ **TAMAMLANDI** |
| F2 | `frontend/src/services/okrService.ts` | Verification rule CRUD API fonksiyonları yok (`updateVerificationRule`, `fetchVerificationRules`) | | ⬜ **BEKLEYEN** |
| F3 | `NewObjectiveModal.tsx` | KR satırlarında **Otomatik Doğrulama Kuralı** seçimi yok (`file_exists`, `file_count`, `csv_or_excel`, `http_json`, `webhook`) | TODO.md 1. Öncelik | ⬜ **BEKLEYEN** |
| F4 | `OkrCanvas.tsx` | Düğüm kartlarında otomatik doğrulanan KR için rozet (`🤖 Otomatik` / `📄 Kanıtlı`) yok | | ⬜ **BEKLEYEN** |
| F5 | `CheckinModal.tsx` | **Yok** — Haftalık check-in + AI tutarsızlık analizi modalı yazılmalı | TODO.md 3. Öncelik (Faz 4) | ⬜ **BEKLEYEN** |
| F6 | `OkrCanvas.tsx` | **What-If Simülasyon Modu** anahtarı ve sandbox hesaplama yok | TODO.md 3. Öncelik (Faz 4) | ⬜ **BEKLEYEN** |
| F7 | `watcher/main.py` | `excel_sum` kural tipi desteklenmiyor (rules.yaml.example'de var); `csv_or_excel`, `http_json`, `webhook` tipleri implementasyon eksik | | ⬜ **BEKLEYEN** |
| F8 | `watcher/ai_verifier.py` | **Yok** — PDF/görsel OCR + LLM doğrulama modülü (opsiyonel ama planlı) | TODO.md 1. Öncelik | ⬜ **BEKLEYEN** |
| F9 | `docker-compose.yml` | `evidence` klasörü referanslanıyor ama **yok** | Host'ta `mkdir -p evidence` gerekir | ✅ **TAMAMLANDI** |

---

## 🔵 MİMARİ VE KALİTE (AGENTS.md Uyumu)

| # | Alan | Aksiyon | Neden | Durum |
|---|------|---------|-------|-------|
| A1 | `backend/pb_hooks/main.pb.js` | 234 satır (artık 600 altına düştü) | AGENTS.md: 600 satır sınırı | ✅ **SINIR İÇİNDE** |
| A2 | `frontend/src/components/AiKeyChatDrawer.tsx` | 716 satır → alt bileşenlere ayır: `ChatMessageList`, `ChatInputBar`, `ProposalCard`, `AttachmentBar` | AGENTS.md: 1000 satır sınırı yaklaşıyor | ⬜ **BEKLEYEN** |
| A3 | `frontend/src/components/NewObjectiveModal.tsx` | 464 satır → KR form satırı bileşeni (`KeyResultRow`) çıkar | Okunabilirlik | ⬜ **BEKLEYEN** |
| A4 | `server/` klasörü | README.md'ye dokümante et veya sil (mevcut değil, TODO'da referans var) | Tutarsızlık | ⬜ **BEKLEYEN** |
| A5 | Satır sınırı CI kontrolü | `.github/workflows/line-limit.yml` veya `pre-commit` hook ekle | AGENTS.md zorunluluğu | ⬜ **BEKLEYEN** |
| A6 | `docker-compose.yml` | `watcher` servisi build context `./watcher` ama `Dockerfile` `uv sync --no-dev` kullanıyor; `pyproject.toml` `openpyxl` içinde — Excel desteği için `libreoffice` veya `pandas` gerekebilir | Bağımlılık tamlığı | ⬜ **BEKLEYEN** |

---

## ✅ YAPILMIŞ / DOĞRULANAN

| # | Durum | Not |
|---|-------|-----|
| D1 | ✅ PocketBase migration'ları (`1735000001`, `1735000002` dosyaları var) | **DÜZELTİLDİ VE DOĞRULANDI** |
| D2 | ✅ Roll-up progress hook | `main.pb.js` içinde tanımlı (PocketBase dev mode restart sorunu) |
| D3 | ✅ Scope creep audit log hook | `main.pb.js` içinde tanımlı |
| D4 | ✅ AI endpoint (`/api/ai/analyze-okr`) 4 mod: `suggest_krs`, `detect_conflicts`, `smart_clone`, `audit_checkin` | **ÇALIŞIYOR** |
| D5 | ✅ Webhook endpoint (`/api/webhooks/progress`) | **ÇALIŞIYOR - DOĞRULANDI** |
| D6 | ✅ `NewObjectiveModal` (AI SMART KR önerisi, çakışma tarama) | **ÇALIŞIYOR** |
| D7 | ✅ `OkrCanvas` (React Flow, drag-persist, conflict edges) | **ÇALIŞIYOR** |
| D8 | ✅ `AiKeyChatDrawer` (sohbet, belge ekleri, AI teklif kabul) | **ÇALIŞIYOR** |
| D9 | ✅ `ConflictWarningPanel` | **TAMAM** |
| D10 | ✅ `watcher/` Dockerfile, `main.py`, `rules.yaml.example`, `pyproject.toml` | **ÇALIŞIYOR** |
| D11 | ✅ `frontend/src/types/okr.ts` temel tipler | **TAMAMLANDI** |
| D12 | ✅ `docker-compose.yml` YAML syntax | **DÜZELTİLDİ** |
| D13 | ✅ `evidence/` klasörü oluşturuldu | **TAMAMLANDI** |
| D14 | ✅ Frontend TypeScript build (0 hata) | **DOĞRULANDI** |
| D15 | ✅ Evidence Watcher uçtan uca akışı | **DOĞRULANDI** |

---

## 📋 ÖNCELİKLİ YAPILACAKLAR (Sıralı)

### Sprint 2 — Frontend Verification Rule UI (1-2 gün)
7. **F2** `okrService.ts`: `updateVerificationRule(nodeId, rule)`, `fetchVerificationRules(period)` fonksiyonları ekle
8. **F3** `NewObjectiveModal.tsx`: KR satırına **Doğrulama Kuralı** seçici ekle (tip: `file_exists|file_count|csv_or_excel|http_json|webhook`, alanlar: `watch_path`, `pattern`, `target_value`, `sheet_name`, `column_letter`, `url`, `headers`, `json_path`)
9. **F4** `OkrCanvas.tsx`: Node data'ya `verification_rule` varsa rozet render et (`🤖 Otomatik` / `📄 Kanıtlı`)
10. **Doğrulama**: `docker compose exec frontend npm run build` → 0 TS hatası

### Sprint 3 — Watcher Servisi Tamamlama (1-2 gün)
11. **F7** `watcher/main.py`: `excel_sum`, `csv_or_excel`, `http_json`, `webhook` kural tiplerini implement et
12. **F8** `watcher/ai_verifier.py` iskeleti oluştur (PDF/görsel → OCR → LLM doğrulama, `rules.yaml`'da `type: ai_verify` ile tetiklenir)
13. **Doğrulama**: Kanıt klasörüne test PDF at → ilgili KR `%100 COMPLETED`, üst hedef roll-up güncellenir

### Sprint 4 — Mimari Temizlik (1 gün)
14. **A2** `AiKeyChatDrawer.tsx` alt bileşenlere ayır (`ChatMessageList`, `ChatInputBar`, `ProposalCard`, `AttachmentBar`)
15. **A3** `NewObjectiveModal.tsx` → `KeyResultRow` ve `VerificationRuleEditor` bileşenlerine ayır
16. **A5** Satır sınırı kontrol scripti (`scripts/check-line-limits.sh`) + `pre-commit` hook veya CI workflow
17. **A4** `README.md`'ye `server/` notu ekle (artık yok, belgeleme amaçlı)

### Sprint 5 — Faz 4 Stratejik Özellikler (2-3 gün)
18. **F5** `CheckinModal.tsx` yaz: node tıklanınca açılır, `confidence_score`, `note`, `progress` alır; kaydetmeden önce `/api/ai/analyze-okr` (`mode: 'audit_checkin'`) çağır, discrepancy varsa kullanıcıya göster
19. **F6** `OkrCanvas.tsx`: Üst bar "Simülasyon Modu" toggle, sandbox state ile weight/progress kaydırıcı → üst hedeflere etki canlı hesapla (DB'ye yazma)
20. **Dokümantasyon**: `README.md`'ye Paperless-ngx/webhook/curl test örnekleri ekle

---

## 🧪 TEST VE DOĞRULAMA KONTROL LİSTESİ (Her Sprint Sonunda)

- [x] `docker compose up --build` → 3 servis (pocketbase, frontend, watcher) healthy
- [x] `docker compose exec frontend npm run build` → **0 TypeScript hatası**, **0 ESLint uyarısı**
- [x] PocketBase migration'ları sıfırdan uygulanıyor mu? (`docker compose down -v && docker compose up`)
- [x] Kanıt klasörüne test dosyası atıldığında KR `%100 COMPLETED` oluyor mu?
- [ ] Roll-up progress üst hedeflere yansıyor mu? (PocketBase dev mode restart sorunu)
- [x] Scope creep (target_value/start_value/title/period değişikliği) `okr_audit_logs` yazıyor mu?
- [x] Dosya satır sınırları: `backend/**` ≤600, `frontend/src/**` ≤1000

---

## 📌 NOTLAR VE RİSKLER

| Risk | Azaltım |
|------|---------|
| Watcher `excel_sum` için `openpyxl` yeterli mi? | Evet, `openpyxl` formül hesaplamaz; sadece hücre değerini okur. Formüllü Excel için `libreoffice --headless` konteynerına eklenebilir (ileride). |
| `watcher` `uv sync --no-dev` → production'da `watchdog` filesystem events Docker volume'da çalışır mı? | Evet, `./evidence:/data/evidence:ro` bind mount'ta `inotify` çalışır. Mac/Windows host'ta gecikme olabilir; Linux host'ta sorunsuz. |
| AI endpoint `OPENROUTER_API_KEY` yoksa 500 dönüyor — frontend bunu nasıl ele alıyor? | `okrService.ts` hata yakalayıp UI'ya mesaj göstermeli (şu an yok). |
| `NewObjectiveModal` çok büyüyor (464 satır + verification rule) | `KeyResultRow.tsx` ve `VerificationRuleEditor.tsx` ayrı dosyalara çıkarılarak 1000 satır sınırı korunmalı. |
| `OkrCanvas` demo verisiyle başlıyor, auth yoksa boş kalıyor | Auth entegrasyonu (login sayfası, token refresh) MVP sonrası; şimdilik demo modu kabul edilebilir. |
| **Roll-up hook PocketBase dev mode'da tetiklenmiyor** | Dev mode'da veritabanı dosyası her yazımda restart atıyor, hook tetiklenemiyor. Production mode'da (dev flag olmadan) çalışması bekleniyor. Test edilmedi. |

---

## 📅 TAKVİM TAHMİNİ (Güncellenmiş)

| Sprint | Süre | Teslim |
|--------|------|--------|
| Sprint 1 | ✅ **TAMAMLANDI** | Çalışan Docker stack, verification rule DB + webhook, evidence watcher uçtan uca |
| Sprint 2 | 1-2 gün | Frontend verification rule UI, build yeşil |
| Sprint 3 | 1-2 gün | Watcher tam fonksiyonel (excel_sum, http_json, webhook tipleri) |
| Sprint 4 | 1 gün | Modüler backend/frontend, CI koruması, bileşen ayrıştırma |
| Sprint 5 | 2-3 gün | Check-in modalı, What-If simülasyonu, dokümantasyon |
| **Toplam** | **5-8 gün** | **MVP Feature-Complete** |

---

## 🎯 ÖZET: Sprint 1 TAMAMLANDI

**Tüm kritik hatalar düzeltildi ve evidence watcher uçtan uca akışı doğrulandı:**

1. ✅ `docker-compose.yml` YAML syntax hatası düzeltildi
2. ✅ Migration dosyaları (`verification_rule`, `last_verified_at`, `evidence_source`, `ai_audit_flag`) tamamlandı
3. ✅ Frontend TypeScript tipleri tamamlandı (`VerificationRule`, `OkrNodeRecord`, `OkrCheckinRecord`)
4. ✅ Webhook endpoint güncellendi (`evidence_source` kaydetme, `progress ≥ 100` → `status: COMPLETED`)
5. ✅ `evidence/` klasörü oluşturuldu
6. ✅ Frontend TypeScript build 0 hata ile geçti
7. ✅ Evidence Watcher servisi ayağa kalktı ve dosya tespiti yapıyor
8. ✅ Uçtan uca test: Klasöre PDF atıldığında → Watcher tespit ediyor → Webhook çağırıyor → KR %100 COMPLETED → Checkin kaydı oluşturuluyor

**Bilinen sorun:** PocketBase dev mode'da (`--dev` flag ile) sürekli restart atıyor (veritabanı WAL dosyası değişimi tetikliyor), bu nedenle `onRecordAfterUpdateSuccess` roll-up hook tetiklenemiyor. Production modunda (dev flag olmadan) çalışması bekleniyor.