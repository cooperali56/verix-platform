FROM docker.io/library/python:3.12.16-slim-trixie@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016 AS build
WORKDIR /app
RUN python -m pip install --no-cache-dir uv==0.13.10
COPY .python-version pyproject.toml uv.lock ./
COPY apps/backend/pyproject.toml apps/backend/pyproject.toml
ENV UV_LINK_MODE=copy
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --package verix --no-dev --no-install-workspace --no-python-downloads
COPY apps/backend/src apps/backend/src
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --package verix --no-dev --no-editable --no-python-downloads

FROM build AS development
RUN uv pip install --python /app/.venv/bin/python 'watchfiles==1.1.1'
COPY apps/backend/alembic.ini apps/backend/alembic.ini
COPY apps/backend/migrations apps/backend/migrations
ENV PATH="/app/.venv/bin:${PATH}" PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
USER 10001:10001

FROM docker.io/library/python:3.12.16-slim-trixie@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016
# Apply the Debian security revision while retaining the locked Python base.
RUN sed -i 's|http://deb.debian.org|https://deb.debian.org|g' /etc/apt/sources.list.d/debian.sources \
    && apt-get -o Acquire::Retries=2 -o Acquire::https::Timeout=30 update \
    && apt-get install -y --no-install-recommends 'libzstd1=1.5.7+dfsg-1+deb13u1' \
    && apt-get clean \
    && find /var/lib/apt/lists -mindepth 1 -delete
WORKDIR /app
COPY --from=build /app/.venv /app/.venv
COPY apps/backend/alembic.ini apps/backend/alembic.ini
COPY apps/backend/migrations apps/backend/migrations
ENV PATH="/app/.venv/bin:${PATH}" PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
USER 10001:10001
CMD ["python", "-m", "verix"]
