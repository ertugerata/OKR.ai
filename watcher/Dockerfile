FROM python:3.12-slim

# uv paket yöneticisini resmi imajdan al
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

WORKDIR /app

# Sistem bağımlılıkları (AI OCR için opsiyonel)
# tesseract-ocr: görsel OCR
# tesseract-ocr-tur: Türkçe dil paketi
# poppler-utils: pdfplumber için PDF işleme
# libglib2.0-0, libsm6, libxext6, libxrender1, libgl1: OpenCV/PIL için
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-tur \
    poppler-utils \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1 \
    libgl1 \
    && rm -rf /var/lib/apt/lists/*

# Bağımlılıkları kopyala ve izole .venv ortamına kur
COPY pyproject.toml ./
# AI opsiyonel bağımlılıkları da kur (openai, pytesseract, pillow, pdfplumber)
RUN uv sync --no-dev --no-install-project --extra ai

COPY main.py ./
COPY ai_verifier.py ./
COPY rules.yaml.example ./rules.yaml.example

ENV PYTHONUNBUFFERED=1

CMD ["uv", "run", "python", "main.py"]
