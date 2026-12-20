# ---------- Build aşaması ----------
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .

RUN npm run build

# ---------- Production aşaması ----------
FROM caddy:alpine AS production

# Caddyfile ile HTTPS (otomatik Let's Encrypt) + statik dosya sunma
# Caddyfile: {root} proto http:// {header} ...

WORKDIR /etc/caddy

# Caddy TLS/HTTP config (prod içinde init tarafından overridden)
CATTYFILE_INIT="""{
    log {
        level INFO
    }
}"""

# Statik dosya klasörünü mount argümanından al
ARG STATIC_DIR=/usr/share/caddy

# Caddyfile oluştur: localhost:5173 üzerinden erişim, HTTPS otomatik (eğer TLS varsa)
# Not: productionda Caddyfile genelde init script tarafından oluşturulur.
# Burada basit bir konfigürasyon:
cat > /etc/Caddyfile << 'EOF'
:80 {
    root * ${STATIC_DIR}
    encode gzip
    file_server
}

# 5173 portu için dev proxy (gerektiğinde)
# :5173 {
#    reverse_proxy http://host.docker.internal:5173
# }
EOF

# Build'dan build çıktısını kopyala
COPY --from=builder /app/dist /usr/share/caddy

# Bağlantı noktalarını aç
EXPOSE 80
EXPOSE 443

# Caddy başlat (TLS ile otomatik HTTPS - varsa Caddyfile, yoksa HTTP)
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--resume-tls"]