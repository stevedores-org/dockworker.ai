from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(
    title="Dockworker.ai API", description="Orchestration Engine for AI Containers", version="0.1.0"
)


class HealthCheck(BaseModel):
    status: str = "ok"


@app.get("/healthz", response_model=HealthCheck)
async def healthz() -> HealthCheck:
    """K8s Liveness Probe endpoint"""
    return HealthCheck(status="ok")


@app.get("/")
async def root() -> dict[str, str]:
    return {"message": "Welcome to Dockworker.ai API"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
