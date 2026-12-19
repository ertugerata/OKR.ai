# OKR.ai — Düzeltme Görevi (Kodlama Ajanı Promptu)

Sen `ertugerata/OKR.ai` deposunda çalışan bir kodlama ajanısın. Aşağıdaki görevleri **sırayla** uygula. Her faz sonunda doğrulama adımlarını çalıştır ve sonucu raporla.

## 0. Değişmez kurallar (AGENTS.md)

- Host'a hiçbir paket kurma. Tüm build/tsc/lint/test işlemleri `docker compose run --rm <servis> ...` veya `docker compose exec` ile yapılır.
- Backend (`backend/**`) dosyaları en fazla **600**, frontend (`frontend/src/**`) dosyaları en fazla **1000** satır olmalı. Sınıra yaklaşan dosyayı önce böl.
- TypeScript `strict`; **`any` kullanma** (mevcut olanları da kaldır).
- Mevcut migration dosyalarını değiştirme; şema değişikliği için yeni zaman damgalı migration ekle.
- `.env` asla commit edilmez; yalnızca `.env.example` güncellenir.
- Bir görevi bitirmeden sonrakine geçme. Emin olmadığın yerde varsayım yapma, `// TODO(soru):` bırakıp raporda belirt.
- Her faz sonunda: `./scripts/check-line-limits.sh` PASS, `docker compose run --rm frontend npm run build` hatasız.

---

## FAZ 1 — Derleme ve CI'yi yeşile döndür

**1.1** `frontend/src/components/RulesPanel.tsx` içindeki 25 TypeScript hatasını düzelt:
- Kullanılmayan importları ve değişkenleri kaldır (`Plus`, `ExternalLink`, `AlertTriangle`, `fetchVerificationRules`, `fetchObjectivesByPeriod`, `url`, `nodeId`, `FieldRowComp` vb.).
- Satır ~129: `verification_rule: VerificationRule | null` ile `OkrNodeRecord.verification_rule?: VerificationRule` tip uyuşmazlığını gider (tipi `VerificationRule | null` yap veya `undefined` kullan; tek tutarlı seçim).
- Satır ~253 alt bileşeninin prop tipi `rule` alanını içermiyor (satır 523-549 hataları). Prop arayüzünü gerçek kullanıma göre tanımla; destructure edilip kullanılmayan proplar için kullan ya da kaldır.
- `value: any` parametrelerini (satır 137, 243) ayrıştırılmış bir union tipiyle değiştir. `OkrCanvas.tsx` satır 399 ve 431'deki `as any`'leri de tipli node data arayüzüyle değiştir.

**1.2** `frontend/package.json`'a `eslint` ve gerekli eklentileri ekle, `frontend/eslint.config.js` oluştur; `npm run lint` hatasız çalışsın. `.husky/pre-commit` ve `package.json`'daki `prepare: husky install` kullanımını güncel Husky (v9) biçimine getir (`husky.sh` sourcing'i kaldır).

**1.3** `scripts/check-line-limits.sh`: `((violations++))` ve `((warnings++))` yerine `violations=$((violations+1))` kullan (set -e altında sayaç 0 iken script ölüyor). Bir uyarı ve bir ihlal senaryosunu geçici dosyalarla test et.

**1.4** `.github/workflows/ci.yml`: backend job'undaki `|| true` ifadelerini kaldır. Node sürümünü `frontend/Dockerfile` ile eşitle (22).

**Doğrulama:** `npm run build`, `npm run lint`, `check-line-limits.sh` hepsi başarılı.

---

## FAZ 2 — Backend hook'ları ve PATCH hatası

**Hipotez (doğrulanmadı):** TODO'daki "PocketBase v0.40.6 PATCH 500" sorunu, `backend/pb_hooks/main.pb.js` içindeki `onRecordAfterUpdateSuccess` hook'larında `e.next()` çağrılmamasından kaynaklanıyor olabilir. Önce bunu test et, sonra sonucu raporla.

**2.1** Tüm hook'larda (erken `return` yolları dahil) `e.next()` çağır. Hook 1b'nin kendi içinde `$app.save(record)` ile kendini yeniden tetiklemesini engelle (progress hesaplamasını `onRecordUpdate` / before-save aşamasına taşı veya yeniden-giriş bayrağı kullan). Temiz başlangıçla (`docker compose down -v && docker compose up -d`) `PATCH /api/collections/okr_nodes/records/:id` çağrısını test et; sonucu TODO.md "Bilinen Sorun" bölümüne yaz (çözüldüyse bölümü kaldır).

**2.2** Roll-up: `findRecordsByFilter(..., 100, ...)` sabit limitini kaldır (sayfalama veya tüm çocukları al). Durum (`status`) hesabını tek yerde yap: ilerleme %100'ün altına düşerse `COMPLETED` durumu geri alınsın.

**2.3** `/api/test-hook` route'unu ve gürültülü `info` loglarını (kayıt ID'leri vb.) kaldır; yalnızca hata ve önemli olayları logla.

**2.4** `main.pb.js` dosyasını `AGENTS.md` yapısına böl: `backend/pb_hooks/handlers/rollup.js`, `ai.js`, `webhooks.js`, `audit.js`; ana dosya sadece `require()` ile bağlasın. (PocketBase JSVM'de `require` yolunun `__hooks` ile çözümlendiğine dikkat et: `require(\`${__hooks}/handlers/ai.js\`)`.)

**2.5** Scope creep hook'u: MVP.md 3.4 ile hizala — `weight` alanını da izle. Audit kaydına değişikliği yapan kullanıcıyı eklemek için yeni migration ile `okr_audit_logs.author` (relation → users) alanı ekle ve doldur.

**Doğrulama:** Temiz DB ile migration'lar uygulanıyor; webhook, PATCH, roll-up ve audit log akışları curl ile test edildi; sonuçlar raporda.

---

## FAZ 3 — Frontend ↔ Backend uyuşmazlıkları ve kimlik doğrulama

**3.1 Giriş akışı.** Uygulamada login ekranı yok ve tüm koleksiyon kuralları `auth.id != ''` istiyor. `frontend/src/components/LoginForm.tsx` ekle (e-posta/şifre, `pb.collection('users').authWithPassword`), `App.tsx`'te `pb.authStore.isValid` kontrolü, çıkış butonu ve `authStore.onChange` ile durum takibi yap. Canvas'taki sessiz `demo-*` fallback'ini kaldır; API hatasında kullanıcıya görünür hata göster (demo veri yalnızca açık "Demo modu" anahtarıyla).

**3.2 Tutarlı API katmanı.** Ham `fetch('/api/...')` çağrılarının hepsini `pb.send(...)` ile değiştir (`CheckinModal.tsx` satır ~65, `okrService.sendAiKeyChat`). Bu, doğru base URL'yi ve `Authorization` başlığını otomatik ekler. Ayrıca `vite.config.ts`'ye `/api` için PocketBase proxy'si ekle (`VITE_POCKETBASE_URL` ile uyumlu).

**3.3 AI KR önerisi.** Backend `{ key_results: [...] }` döndürüyor, `suggestKeyResults` `suggested_krs` okuyor. Tek bir isim seç (`key_results`) ve `types/okr.ts` + servis + backend system prompt'u tutarlı yap.

**3.4 AI sohbet (`/api/ai/chat-krs`).** Backend'de bu route yok. `backend/pb_hooks/handlers/chat.js` içinde auth zorunlu, giriş boyutu sınırlı (mesaj sayısı, ek dosya boyutu/MIME allowlist) bir route yaz; istemcideki `SendAiKeyChatParams` sözleşmesine ve `AiKeyChatResponse` tipine uy. Web arama seçeneği için backend'de gerçek bir uygulama yoksa UI'dan kaldır. Yazmadan önce `AiKeyChatDrawer.tsx`'in beklediği yanıt şeklini oku.

**3.5 Ölü kod ve bölme.** `AiKeyChatDrawer.tsx` (716 satır) `ChatMessageList` ve `ChatInputBar`'ı kullanmıyor. Drawer'ı bu bileşenleri kullanacak şekilde yeniden yaz (hedef <400 satır) ve çoğaltılan mantığı sil. TODO/README'deki "3 bileşene bölündü" ifadesi böylece doğru olur.

**3.6 Check-in ve What-If hesapları.**
- `CheckinModal`: alanı net ayır — kullanıcı **güncel değer** (`current_value`, KR biriminde) girer; `progress` yüzdesi `(current - start) / (target - start)` ile hesaplanır. Slider aralığı `start_value..target_value` olsun. `%{${...}}` not şablonu hatasını düzelt. AI analizi sonucuna göre `okr_nodes.ai_audit_flag` yaz. Check-in kaydına `author` (aktif kullanıcı) ekle.
- `OkrCanvas` What-If: `handleSimulationChange` içindeki eski-state'li `recalculateSimulationRollup()` çağrısını kaldır, sonucu `useMemo` ile türet. Simülasyon girdisi güncel değer ya da yüzde olmak üzere **tek** anlam taşısın ve `startValue/targetValue` ile tutarlı hesaplansın. Roll-up'ı ağaç boyunca çok seviyeli yap, kullanılmayan `getParentId`'yi sil.

**3.7 Filtre güvenliği.** `okrService.ts` içindeki `` `period = "${period}"` `` gibi birleştirmeleri `pb.filter('period = {:p}', { p: period })` ile değiştir (tüm `filter:` kullanımları).

**Doğrulama:** Temiz kurulumda giriş yap → hedef oluştur → AI KR önerisi gelir → check-in analizi çalışır → sohbet yanıt verir → what-if doğru hesaplar. Her adımı kısa bir test notuyla raporla.

---

## FAZ 4 — Watcher düzeltmeleri

**4.1 Başlangıç çökmesi.** `docker-compose.yml`'deki `./watcher/rules.yaml:/app/rules.yaml:ro` bağlaması, dosya yoksa Docker'ın dizin oluşturmasına yol açıyor ve `load_fallback_config` `IsADirectoryError` ile çöküyor. Çözüm: mount'u kaldır (kurallar PocketBase'den gelir) veya `RULES_FILE` yalnızca dosya olarak mevcutsa okunsun; `load_fallback_config`'te `is_file()` kontrolü ve hata yakalama ekle. README'deki sıralamayı buna göre düzelt.

**4.2 `logger` NameError.** `run.py` satır 16-27'deki `try/except ImportError` blokları `logger` tanımından (satır 33) önce. `logging.basicConfig` ve `logger` tanımını import bloklarının üstüne taşı.

**4.3 Dosya yapısı.** `watcher/` içini tek tutarlı hale getir: `run.py` ile `requirements.txt` kalsın, `pyproject.toml.bak`'ı sil; README/TODO'daki `main.py` ve `pyproject.toml` atıflarını gerçeğe çevir. `run.py` büyüyorsa (457 satır) kural tiplerini `watcher/rules/` altına modüllere böl.

**4.4 Kimlik doğrulama.** `PB_WATCHER_EMAIL/PASSWORD` yoksa watcher'ın 0 kural alması sessiz olmasın: başlangıçta net hata logla ve çık. Token süresi dolunca yeniden doğrulama (401'de `authenticate()` tekrar) ekle. `.env.example`'da bu değişkenleri yorumdan çıkar ve README'de watcher kullanıcısının oluşturulmasını anlat.

**4.5 Kural semantiği.** `file_exists`, `rule.target_value` (varsayılan 1) değerini `current_value` olarak gönderiyor; KR hedefi farklıysa ilerleme yanlış çıkıyor. Tamamlanma durumunda `current_value`'yu KR'nin kendi `target_value`'su olarak gönder (kural hedefi ayrı bir alan olarak kalacaksa belgele). `ai_verify` için de aynı mantığı uygula.

**4.5b** `send_progress` `evidence_source` göndermiyor: `file:<ad>`, `ai_verify:<ad>`, `http:<url-host>` gibi bir değer ekle. Kullanılmayan `verify_and_send_progress`'i sil veya gerçekten kullan.

**4.6 Ayrıştırma hataları.** CSV hücre değeri için `val.replace(".", "", 1).isdigit()` yerine `float()` + hata yakalama kullan; Türkçe ondalık virgülü (`1.234,5`) ve negatif sayıları destekle. `last_state`'i ve `ai_verify` sonuçlarını dosya `mtime`+boyutuna göre önbelleğe al ki her olayda ve her poll'da LLM çağrılmasın. Dosya olay işleyicisi yalnızca ilgili kuralı değerlendirsin.

**4.7 MVP ile hizalama.** MVP `csv_or_excel` için "satır sayısı ve sütun toplamı" diyor; ya bu modları (`mode: cell|row_count|sum`) uygula ya da MVP.md'yi gerçeğe çevir. `.docx` desteği için `python-docx` ile metin çıkarmayı ekle veya MVP'den çıkar.

**Doğrulama:** `docker compose up` temiz klonda watcher'ı çökertmeden başlatıyor; `file_exists`, `file_count`, `excel_sum`, `csv_or_excel` için birer örnek test dosyasıyla KR ilerlemesinin doğru güncellendiğini göster.

---

## FAZ 5 — Güvenlik sıkılaştırma

**5.1 Watcher girdi doğrulaması (SSRF / keyfi dosya okuma).**
- `watch_path`: `os.path.realpath` ile çöz ve `EVIDENCE_ROOT` (`/data/evidence`) altında olduğunu doğrula; aksi halde kuralı reddet ve logla. `..` ve symlink kaçışlarını engelle.
- `http_json.url`: yalnızca `http/https`; çözümlenen IP'nin loopback, link-local (169.254.0.0/16), özel ağ ve Docker servis adlarına gitmesini engelle; izin verilen host listesini `WATCHER_ALLOWED_HOSTS` env'inden al. Yönlendirmeleri (`follow_redirects`) kapat veya her atlamada doğrula. Yanıt boyutuna sınır koy.
- `ai_verify`: dosya boyutu ve sayfa sayısı sınırı; LLM'e giden metni kırp (zaten 8000 karakter).

**5.2 Kural gizlileri.** `verification_rule.headers` içindeki token'lar PocketBase'te düz metin ve her kullanıcı tarafından okunabilir. Çözüm: header değerlerini `verification_rule`'a koyma; yalnızca watcher'ın env'inden çözülen **referans adı** sakla (`"Authorization": "${SECRET:KPI_API_TOKEN}"`) ve watcher bu adı env'den çözsün. UI'da gizli değer girişini kaldır.

**5.2b** Yeni migration ile `okr_nodes.verification_rule` alanını yalnızca watcher/yönetici rolünün okuyup yazabileceği şekilde kısıtla ya da kural düzenlemeyi `owner`/yönetici ile sınırla.

**5.3 Yetkilendirme.** Yeni migration ile koleksiyon kurallarını güncelle:
- `okr_nodes`: `update/delete` yalnızca `owner = @request.auth.id` veya yönetici rolü; `list/view` ekip/çalışma alanı kapsamıyla sınırlı (en azından `owner` ve açıkça paylaşılanlar).
- `okr_edges`: yalnızca ilgili düğümlerin sahibi oluşturup silebilir.
- `users`'a `role` (member/admin) alanı ekle ve kurallarda kullan.
Mevcut verileri bozmayacak geriye dönük uyumlu migration yaz ve geri alma (down) fonksiyonunu doldur.

**5.4 Webhook.**
- Gizli karşılaştırmasını sabit-zamanlı yap (`$security.equal(a, b)` benzeri PocketBase JSVM yardımcısı; yoksa eşit uzunlukta XOR karşılaştırması).
- `node_id` ile bulunan düğümün `node_type`'ı yalnızca `KEY_RESULT`/`INITIATIVE` olsun; `current_value` sonlu sayı ve makul aralıkta olsun (NaN/Infinity reddet).
- IP/anahtar başına basit oran sınırı (bellekte sayaç) ekle.
- `OKR_WEBHOOK_SECRET` en az 32 karakter olmalı; daha kısaysa başlangıçta uyar/reddet. README'deki örnek gizliyi rastgele üretim komutuyla (`openssl rand -hex 32`) değiştir.
- Hata cevabında iç ayrıntı verme; `catch` bloğu her hatayı "404 düğüm bulunamadı" yapıyor — 404/500 ayrımı yap.

**5.4b** Webhook hata türlerini ve reddedilen denemeleri `okr_audit_logs` veya ayrı bir log koleksiyonuna yaz (gizli değeri asla loglama).

**5.5 AI uç noktası (`/api/ai/analyze-okr`).**
- `mode` değerini allowlist ile doğrula (`suggest_krs|detect_conflicts|smart_clone|audit_checkin`); bilinmeyen modda 400 dön.
- Girdi boyutu sınırları (`title` ≤ 300, `nodes` ≤ 100 öğe, toplam gövde boyutu).
- Kullanıcı başına dakika/gün bazlı oran sınırı.
- Upstream hata gövdesini (`res.raw`, `details`) istemciye döndürme; sunucuda logla, istemciye genel mesaj ver.
- Kullanıcı metnini prompt'ta açık sınırlayıcılarla (`<user_input>...</user_input>`) ver ve system prompt'ta bu bloktaki talimatları yok say de. LLM çıktısını bir şema ile doğrula (alan tipleri, `severity_score` 0-100, `weight` > 0) ve doğrulanamayanı reddet.

**5.6 Docker ve dağıtım.**
- `backend/Dockerfile`: PocketBase indirmesini `sha256` ile doğrula, `TARGETARCH` kullanarak amd64/arm64 destekle, root olmayan kullanıcıyla çalıştır.
- Frontend için üretim imajı ekle (çok aşamalı: `npm run build` → nginx/caddy ile statik servis); dev sunucusu yalnızca `docker-compose.override.yml`'de kalsın. `vite.config.ts`'de `allowedHosts: true` kaldır.
- `docker-compose.yml`: servis başına yalnızca gereken env'i ver (`env_file` yerine `environment`: PocketBase → `OKR_WEBHOOK_SECRET`, AI değişkenleri; watcher → webhook secret + PB watcher kimliği + AI anahtarı).
- PocketBase admin paneli (`/_/`) ve 8090 portunu üretimde yalnızca ters vekil üzerinden, TLS ile aç. README'deki nginx/Caddy örneğini TLS'li (Caddy otomatik HTTPS) hale getir ve `X-Forwarded-*` başlıklarını ekle.
- `.env.example`: kullanılmayan `GEMINI_API_KEY`, `PB_ENCRYPTION_KEY` değişkenlerini kaldır veya kullan (`PB_ENCRYPTION_KEY` ile `pocketbase serve --encryptionEnv`).

**Doğrulama:** Güvenlik testlerini `scripts/security-smoke.sh` olarak yaz ve CI'ya ekle: (a) `watch_path: ../../etc` reddedilir, (b) `http_json` `http://pocketbase:8090` ve `169.254.169.254` reddedilir, (c) başka kullanıcının düğümünü silme/güncelleme 403/404 döner, (d) yanlış webhook gizlisi 401, geçersiz `node_id` 4xx, (e) bilinmeyen AI `mode` 400, (f) oran sınırı aşılınca 429.

---

## FAZ 6 — Doküman hizalama

- **README.md:** dizin yapısını gerçeğe çevir (`run.py`, `requirements.txt`, yeni handler dosyaları, `LoginForm`), kurulum adımlarına "ilk kullanıcıyı ve watcher kullanıcısını oluştur" ekle, "tam veri gizliliği" ifadesine OpenRouter kullanıldığında verinin harici servise gittiğini ve yalnızca yerel LLM ile tam gizlilik sağlandığını yaz. Webhook gizli örneklerini rastgele değerle değiştir.
- **MVP.md:** Faz 4'ü "Tamamlandı" yap, `server/` atfını kaldır, audit log alanlarını, desteklenen kural/dosya türlerini ve `csv_or_excel` kapsamını gerçeğe uydur.
- **TODO.md / GUNCEL_IS_PLANI.md:** "0 TypeScript hatası", "3 bileşene bölündü" gibi doğrulanmamış tikleri gerçek durumla güncelle; bu görevin faz listesini yeni sprint olarak ekle. PATCH "bilinen sorun" bölümünü Faz 2 sonucuna göre güncelle.

---

## Teslim formatı

Her faz için şunu raporla:
1. Değişen/eklenen dosyalar (satır sayılarıyla; sınırları aşmadığını göster).
2. Çalıştırdığın doğrulama komutları ve çıktılarının özeti.
3. Yapılamayan/yarım kalan maddeler ve nedenleri (`TODO(soru)` listesi).

Fazları tek PR'da birleştirme; **faz başına ayrı commit/PR** aç (ör. `fix/phase-1-build`, `fix/phase-2-hooks`).
