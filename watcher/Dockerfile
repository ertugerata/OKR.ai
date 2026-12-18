FROM python:3.12-slim

# uv paket yöneticisini resmi imajdan al
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

WORKDIR /app

# Bağımlılıkları kopyala ve izole .venv ortamına kur
COPY pyproject.toml ./
RUN uv sync --no-dev --no-install-project

COPY main.py ./
COPY rules.yaml.example ./rules.yaml.example

ENV PYTHONUNBUFFERED=1

CMD ["uv", "run", "python", "main.py"]
