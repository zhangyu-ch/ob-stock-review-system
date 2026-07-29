FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    OBSR_HOST=0.0.0.0 \
    OBSR_PORT=8765 \
    OBSR_REPOSITORY_ROOT=/app

WORKDIR /app
COPY services/stock-review-service/pyproject.toml services/stock-review-service/README.md /app/services/stock-review-service/
COPY services/stock-review-service/src /app/services/stock-review-service/src
COPY skills /app/skills
COPY contracts /app/contracts
RUN pip install --no-cache-dir /app/services/stock-review-service

EXPOSE 8765
CMD ["stock-review", "serve", "--host", "0.0.0.0", "--port", "8765"]
