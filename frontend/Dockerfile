FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

RUN npm run build

FROM caddy:alpine AS production

WORKDIR /etc/caddy

# Caddyfile: ::80 (IPv6 all interfaces) + static file serving
RUN printf ':80 {\n\troot * /usr/share/caddy\n\tencode gzip\n\tfile_server\n}\n' > /etc/Caddyfile

# Build'dan build çıktısını kopyala
COPY --from=builder /app/dist /usr/share/caddy

EXPOSE 80
EXPOSE 443

CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--resume-tls"]