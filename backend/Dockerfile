FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /srv
# Dependencies come from uv.lock (pyproject.toml is the one list), so the image matches local runs and tests.
COPY pyproject.toml uv.lock ./
RUN pip install uv && uv export --frozen --no-dev --no-emit-project -o requirements.txt && pip install -r requirements.txt && pip uninstall -y uv
COPY app ./app
# Cloud Run sets $PORT.
CMD exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8080} --proxy-headers --forwarded-allow-ips='*'
