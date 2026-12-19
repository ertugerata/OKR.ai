# OKR.ai n8n Entegrasyon Şablonu

Bu klasör, OKR.ai sisteminin **opsiyonel n8n entegrasyonu** için hazırlanmış bir workflow şablonu içerir.

## 📋 Ne İşe Yarar?

Bu n8n workflow şablonu, **dış sistemlerden (Paperless-ngx, e-posta, Telegram, Google Drive, GitHub, vb.)** gelen olayları alıp, OKR.ai'nin `POST /api/webhooks/progress` endpoint'ine güvenli bir şekilde iletmenizi sağlar.

### Temel Kullanım Senaryoları:
- **Paperless-ngx** → Belge eklendiğinde → İlgili KR'ı otomatik %100 yap
- **E-posta** → Belirli bir e-posta alındığında → İlgili KR'ı güncelle
- **GitHub/GitLab** → PR merge edildiğinde → İlgili KR ilerlemesini artır
- **Telegram Bot** → Kullanıcı mesaj gönderdiğinde → KR'ı güncelle
- **Google Drive** → Dosya yüklendiğinde → İlgili KR'ı işaretle

## 🚀 Kurulum

### 1. n8n'de Workflow'u İçe Aktar
1. n8n arayüzünde **Workflows** → **Import** seçeneğine gidin
2. `okr_webhook_template.json` dosyasını seçin
3. Workflow **"OKR.ai Webhook Template"** adıyla içe aktarılacaktır

### 2. Credentials (Kimlik Bilgileri) Ayarlama
1. n8n'de **Credentials** → **New Credential** → **HTTP Header Auth** seçin
2. Name: `okrWebhookSecret`
3. Header Name: `X-OKR-Secret`
4. Header Value: `.env` dosyanızdaki `OKR_WEBHOOK_SECRET` değerini girin
5. **Save** edin

### 3. Webhook URL'ini Alın
1. Workflow'u **Active** yapın
2. Webhook URL'si: `https://sizin-n8n-domaininiz.com/webhook/okr-webhook`
3. Bu URL'yi dış sistemlerinize (Paperless-ngx, Zapier, vb.) webhook hedefi olarak verin

### 4. Paperless-ngx Örnek Ayarı
Paperless-ngx yönetim panelinde:
1. **Settings** → **Webhooks** → **Add Webhook**
2. **URL**: `https://sizin-n8n-domaininiz.com/webhook/okr-webhook`
3. **Method**: `POST`
4. **Headers**: `Content-Type: application/json`
5. **Body Template (JSON)**:
```json
{
  "node_id": "{{ document.id }}",
  "current_value": 1,
  "evidence_source": "paperless-ngx:doc-{{ document.id }}",
  "note": "Paperless-ngx: {{ document.title }} belgesi eklendi"
}
```
6. **Trigger**: `Document created` ve/veya `Document updated`

## 🔧 Workflow Akışı

```
[Webhook Trigger] → [Transform Data] → [HTTP Request: PocketBase] → [Format Response]
                                                      ↓
                                              [Error Handler]
```

### Düğüm Açıklamaları:

| Düğüm | Açıklama |
|-------|----------|
| **OKR Webhook** | Gelen HTTP POST isteklerini dinler (`/webhook/okr-webhook`) |
| **Transform Data** | Gelen veriyi PocketBase formatına dönüştürür (`node_id`, `current_value`, `evidence_source`, `note`) |
| **Send to PocketBase** | `POST http://pocketbase:8090/api/webhooks/progress` çağrısı yapar, `X-OKR-Secret` header'ı eklenir |
| **Format Response** | Başarılı yanıtı formatlar |
| **Error Handler** | Hata durumunda loglar ve hata mesajı döner |

## 🔐 Güvenlik

- **X-OKR-Secret**: Tüm istekler `X-OKR-Secret` header'ı ile doğrulanır
- **Credentials**: n8n credentials sistemi ile güvenli saklanır
- **Network**: PocketBase'e `http://pocketbase:8090` (Docker internal network) üzerinden erişim

## 🧪 Test Etme

### Manuel Test (cURL):
```bash
curl -X POST "https://sizin-n8n.com/webhook/okr-webhook" \
  -H "Content-Type: application/json" \
  -d '{
    "node_id": "KR_RECORD_ID_BURAYA",
    "current_value": 1,
    "evidence_source": "test",
    "note": "Manuel test"
  }'
```

### Beklenen Yanıt:
```json
{
  "ok": true,
  "progress": 100,
  "status": "COMPLETED"
}
```

## 📝 Özelleştirme

### Farklı Paperless-ngx Alanları Kullanma:
`Transform Data` düğümünü düzenleyerek Paperless-ngx'in farklı alanlarını kullanabilirsiniz:
```javascript
const document = items[0].json;
return [{
  json: {
    node_id: document.tags?.find(t => t.name.startsWith('KR-'))?.name.replace('KR-', '') || 'DEFAULT_KR_ID',
    current_value: 1,
    evidence_source: `paperless-ngx:doc-${document.id}`,
    note: `Paperless-ngx: ${document.title} (${document.correspondent?.name || 'Bilinmeyen'})`
  }];
}
```

### Çoklu KR Desteği:
Bir belge birden fazla KR'ı etkiliyorsa, `Transform Data` düğümünde dizi döndürün:
```javascript
const krIds = ['KR_ID_1', 'KR_ID_2']; // Belge etiketlerinden veya metadatadan çekilebilir
return krIds.map(krId => ({
  json: {
    node_id: krId,
    current_value: 1,
    evidence_source: `paperless-ngx:doc-${items[0].json.id}`,
    note: `Otomatik güncelleme: ${items[0].json.title}`
  };
});
```

## 🐛 Sorun Giderme

| Sorun | Çözüm |
|-------|-------|
| 401 Unauthorized | `OKR_WEBHOOK_SECRET` değerinin `.env` ve n8n credentials'da aynı olduğunu kontrol edin |
| 404 Not Found | PocketBase URL'sinin doğru olduğundan (`http://pocketbase:8090` Docker internal) emin olun |
| 500 Internal Server | PocketBase loglarını kontrol edin (`docker compose logs pocketbase`) |
| Webhook tetiklenmiyor | n8n'de workflow **Active** mi kontrol edin, webhook URL'sinin doğru olduğundan emin olun |

## 📚 Ek Kaynaklar

- [n8n Webhook Dokümantasyonu](https://docs.n8n.io/integrations/builtin/trigger-nodes/n8n-nodes-base.webhook/)
- [PocketBase Webhook API](https://pocketbase.io/docs/apirecords/#update-record)
- [Paperless-ngx Webhooks](https://docs.paperless-ngx.com/configuration/#webhooks)