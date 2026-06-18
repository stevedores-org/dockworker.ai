# Dockworker.ai Backend API

FastAPI backend service for AI agent orchestration and container packaging.

## Prerequisites

- **Python 3.11+**
- **[uv](https://github.com/astral-sh/uv)** - Fast Python package installer and resolver

## Installation

1. **Install uv** (if not already installed):

   ```bash
   curl -LsSf https://astral.sh/uv/install.sh | sh
   ```

2. **Install Python** (if needed):

   ```bash
   uv python install
   ```

3. **Install dependencies**:
   ```bash
   uv sync
   ```

## Run Locally

1. **Set environment variables** (create a `.env` file in the backend directory):

   ```bash
   # Example .env file
   GEMINI_API_KEY=your_api_key_here
   PORT=8080  # Optional, defaults to 8000
   ```

2. **Run the FastAPI server**:

   ```bash
   # Using uv
   uv run uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080} --reload

   # Or directly with Python (after activating venv)
   source .venv/bin/activate
   uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080} --reload
   ```

3. **Access the API**:
   - API: http://localhost:8080
   - Health check: http://localhost:8080/healthz
   - API docs: http://localhost:8080/docs

## Development

### Code Quality

- **Linting**: `uvx ruff check .`
- **Formatting**: `uvx ruff format .`
- **Type checking**: `uv run mypy .`

### Testing

```bash
uv run pytest tests/
```

## API Endpoints

- `GET /` - Welcome message
- `GET /healthz` - Kubernetes liveness probe endpoint
- `GET /docs` - Interactive API documentation (Swagger UI)
- `GET /redoc` - Alternative API documentation (ReDoc)

## Project Structure

```
backend/
├── main.py           # FastAPI application entry point
├── pyproject.toml    # Project configuration and dependencies
└── README.md         # This file
```

## Deployment

The backend is designed to run on:

- **Cloud Run** (serverless)
- **Kubernetes** (via Knative)
- **Local development** (Docker/Podman)

See the main project README for deployment instructions.
