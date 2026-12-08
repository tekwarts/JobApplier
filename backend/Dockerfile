FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /srv
COPY pyproject.toml ./
RUN pip install "fastapi>=0.115" "uvicorn[standard]>=0.32" "httpx>=0.27" "stripe>=11" "google-auth>=2.35" "requests>=2.32"
COPY app ./app
# Cloud Run sets $PORT.
CMD exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8080} --proxy-headers --forwarded-allow-ips='*'
