FROM node:24-bookworm-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:24-bookworm-slim

# Install Python 3 runtime and venv for OR-Tools CP-SAT worker
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-venv python3-pip ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend

# Install Python OR-Tools in isolated virtual environment
COPY backend/worker/requirements.txt ./worker/requirements.txt
RUN python3 -m venv /app/backend/.venv \
    && /app/backend/.venv/bin/pip install --no-cache-dir --upgrade pip \
    && /app/backend/.venv/bin/pip install --no-cache-dir -r ./worker/requirements.txt \
    && /app/backend/.venv/bin/python -c "from ortools.sat.python import cp_model; print(cp_model.CpModel.__name__)"

# Install Node.js production dependencies
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

# Copy backend source and Python solver worker
COPY --from=frontend-build /app/frontend/dist /app/frontend/dist
COPY backend/src ./src
COPY backend/worker ./worker

ENV NODE_ENV=production
ENV PORT=3000
ENV PYTHON_BIN=/app/backend/.venv/bin/python
ENV SOLVER_TIME_LIMIT_SEC=180
ENV SOLVER_NUM_WORKERS=1

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "start"]
