FROM python:3.12-slim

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

# pip'i güncelle ve bağımlılıkları kur
RUN pip install --no-cache-dir --upgrade pip setuptools wheel

# Bağımlılıkları requirements.txt'den kur (proje paketlemeden)
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Proje dosyalarını kopyala (pyproject.toml olmadan)
COPY run.py ./
COPY ai_verifier.py ./
COPY rules.yaml.example ./rules.yaml.example

# PYTHONPATH ayarla
ENV PYTHONPATH=/app
ENV PYTHONUNBUFFERED=1

CMD ["python", "run.py"]
