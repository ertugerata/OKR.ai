# 🎯 OKR.ai — Stratejik Karar, Hizalama ve Darboğaz Simülatörü

**OKR.ai**, kurum içi Hedefler ve Anahtar Sonuçlar (OKR) yönetimini görsel bir strateji tuvaline taşıyan, yapay zeka desteğiyle alt kırılımları oluşturan, ekipler arası kaynak/hedef çakışmalarını erkenden yakalayan ve **tamamen kendi sunucunuzda (Self-Hosted / Docker)** çalışan açık mimarili bir OKR platformudur.

## ✨ Neden OKR.ai?

* **🔒 Tam Veri Gizliliği (Self-Hosted):** Kurumunuzun stratejik hedefleri 3. parti SaaS bulutlarına gönderilmez. Tek komutla kendi sunucunuzda ayağa kalkar; OpenRouter veya yerel LLM (Ollama) modelleriyle çalışabilir.

* **🕸️ Görsel Bağımlılık & Çakışma Tuvali:** React Flow tabanlı etkileşimli tuval üzerinde yalnızca dikey hiyerarşiyi değil, yatayda birbirini engelleyen (`CONFLICTS` / `BLOCKS`) hedefleri de canlı olarak görün.

* **🤖 2. Nesil Proaktif AI Denetçi:**

  * **SMART Alt Dallanma:** Hedefinizi yazın, AI ölçülebilir KR'leri ve aksiyon adımlarını JSON şemasıyla önersin.

  * **Çakışma & Uzlaşma Radarı:** Yeni bir KR eklendiğinde diğer ekiplerin hedefleriyle bütçe, zaman veya kapasite çakışması olup olmadığını analiz edip çözüm önerisi sunsun.

  * **Scope Creep & Tutarsızlık Koruması:** Çeyrek ortasında küçültülen hedefleri otomatik loglar; haftalık check-in notlarıyla güven skorları arasındaki çelişkileri yakalar.

* **⚡ Otomatik Roll-up Hesaplama:** Alt düğümlerdeki ilerlemeler ağırlık (`weight`) çarpanlarıyla üst hedeflere anlık yansır.

## 🏗️ Teknoloji Yığını

* **Backend & Veritabanı:** [PocketBase](https://pocketbase.io/) (SQLite, Realtime API, Auth, JS Hooks)

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS

* **Görselleştirme:** React Flow (`@xyflow/react`)

* **Altyapı:** Docker & Docker Compose (Host sisteme sıfır kurulum)

## 🚀 Hızlı Başlangıç (Docker ile İzole Kurulum)

Host işletim sisteminize Node.js, Go veya veritabanı kurmanıza **gerek yoktur**. Tüm ortam Docker konteynerleri içinde izole olarak çalışır.

### 1. Ortam Değişkenlerini Hazırlayın

Proje kök dizinindeki örnek ortam dosyasını kopyalayın ve AI API anahtarınızı ekleyin:

```
cp .env.example .env

```

`.env` dosyası içeriği:

```
OPENROUTER_API_KEY=sk-or-v1-xxxxxxxxxxxxxxxxxxxx
OPENROUTER_MODEL=google/gemini-2.5-flash

```

### 2. Konteynerleri Başlatın

```
docker compose up --build

```

Servisler ayağa kalktığında:

* **Web Uygulaması (OKR Canvas):** `http://localhost:5173`

* **PocketBase Yönetim Paneli:** `http://localhost:8090/_/` (İlk açılışta yönetici hesabı oluşturabilirsiniz; tüm veritabanı tabloları migration dosyalarıyla otomatik oluşturulur.)

## 📂 Proje Dizin Yapısı

```
.
├── docker-compose.yml              # Backend ve Frontend orkestrasyonu
├── .env.example                    # API anahtarı ve model ayarları şablonu
├── MVP.md                          # Ürün kapsamı, veri modeli ve yol haritası
├── AGENTS.md                       # AI kodlama ajanları için mimari kurallar
├── backend/
│   ├── Dockerfile                  # Alpine tabanlı PocketBase imajı
│   ├── pb_migrations/              # Otomatik veritabanı şema dosyaları
│   └── pb_hooks/                   # Roll-up hesaplama, Scope Creep ve AI API uçları
└── frontend/
    ├── Dockerfile                  # İzole Node 22 geliştirme konteyneri
    └── src/
        ├── components/             # OkrCanvas, NewObjectiveModal, ConflictWarningPanel
        ├── services/               # PocketBase ve AI servis katmanı
        ├── lib/                    # PocketBase istemci yapılandırması
        └── types/                  # Strict TypeScript arayüzleri

```

## 🛠️ Geliştirme Kuralları

Bu projeye katkıda bulunurken veya yapay zeka kodlama ajanlarıyla geliştirme yaparken `AGENTS.md` dosyasındaki kurallara uyulmalıdır:

1. Host sisteme doğrudan paket kurulmaz; tüm işlemler Docker konteynerleri içinde yürütülür.

2. Veritabanı şema değişiklikleri `backend/pb_migrations/` altına kodlanabilir migration olarak eklenir.

3. Tüm AI yanıtları katı JSON şemasıyla doğrulanır.

## 📄 Lisans

MIT Lisansı altında açık kaynak olarak sunulmaktadır.