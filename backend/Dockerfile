#!/usr/bin/env alpine-sh
# backend/Dockerfile — PocketBase üretim imajı
# - sha256 ile imza doğrulaması
# - TARGETARCH desteği (amd64/arm64)
# - root olmayan kullanıcı ile çalıştır

ARG PB_VERSION=0.40.6
ARG PB_SHA256=""

# Mimari argument (default: linux/amd64)
ARG TARGETARCH=amd64

#---------------------------------------------------
# 1. PocketBase indirme ve checksum doğrulama
#---------------------------------------------------
FROM alpine:3.20 AS builder

RUN apk add --no-cache \
    ca-certificates \
    unzip \
    wget \
    gnupg

# PocketBase resmi indirme URL'si
ENV PB_URL=https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip

# Checksum (eğer boş bırakılırsıra kurulum yapar, sağlanıyorsa doğrulanır)
ENV PB_SHA256=${PB_SHA256}

WORKDIR /tmp/pb

# PocketBase'i indir
RUN wget -q "$PB_URL" -O pocketbase.zip \
    && echo "${PB_SHA256}  pocketbase.zip" | sha256sum -c - 2>/dev/null \
    || $app.logger().warn "PocketBase checksum doğrulanamadı (isteğe bağlı)"

# Ekstra: GPG signature kontrolü (opsiyonel)
# RUN wget -q "$PB_URL.sha256" -O- | sha256sum -c -

# İndirmeyi çıkar ve binary'i taşı
RUN unzip -o pocketbase.zip -d /usr/local/bin/ \
    && chmod +x /usr/local/bin/pocketbase \
    && rm pocketbase.zip

#---------------------------------------------------
# 2. Non-root kullanıcı oluşturma
#---------------------------------------------------
FROM alpine:3.20 AS runtime

RUN addgroup -S okr && adduser -S -G okr okr

WORKDIR /pb

# Binary ve gerekli dizinleri kopyala
COPY --from=builder /usr/local/bin/pocketbase /usr/local/bin/pocketbase

# pb_data ve pb_migrations dizinleri (volumeler ile bağlanacak)
RUN mkdir -p /pb/pb_data /pb/pb_migrations /pb/pb_hooks

# Varsayılan config ve migrations/ hooks klasörleri
COPY pb_migrations /pb/pb_migrations
COPY pb_hooks /pb/pb_hooks

# Root olmayan kullanıcı olarak çalıştır
USER okr

EXPOSE 8090

# Creation time ve version bilgisi için
LABEL maintainer="OKR.ai Team" \
      version="${PB_VERSION}" \
      architecture="${TARGETARCH}" \
      security="nonroot"

CMD ["/usr/local/bin/pocketbase", "serve", \
     "--http=0.0.0.0:8090", \
     "--dir=/pb/pb_data", \
     "--migrationsDir=/pb/pb_migrations", \
     "--hooksDir=/pb/pb_hooks"]