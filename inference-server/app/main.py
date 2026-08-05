from contextlib import asynccontextmanager
import secrets
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.responses import JSONResponse

from .config import Settings
from .models import ArtifactError, ModelRegistry
from .schemas import AliasRankRequest, AliasRankResponse, AliasRankedCandidate, ForecastRequest, ForecastResponse, ReadyResponse


settings = Settings.from_env()
registry = ModelRegistry(settings)


@asynccontextmanager
async def lifespan(_: FastAPI):
    registry.load()
    yield


app = FastAPI(title="Kideco Inference Server", version="1.0.0", lifespan=lifespan)


@app.exception_handler(ArtifactError)
async def artifact_error_handler(_, error: ArtifactError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "code": "INFERENCE_MODEL_ERROR",
            "message": "Inference model could not produce a result",
            "details": {"cause": str(error)},
        },
    )


def require_bearer(authorization: Annotated[str | None, Header()] = None) -> None:
    if not settings.inference_api_token or authorization is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid inference token")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not secrets.compare_digest(token, settings.inference_api_token):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid inference token")


def require_models() -> None:
    try:
        registry.require_ready()
    except RuntimeError as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(error)) from error


@app.get("/health/live")
def live() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/health/ready", response_model=ReadyResponse)
def ready() -> ReadyResponse:
    try:
        return ReadyResponse(status="ready", models=registry.identities())
    except RuntimeError as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(error)) from error


@app.post("/v1/alias/rank", response_model=AliasRankResponse, dependencies=[Depends(require_bearer), Depends(require_models)])
def rank_alias(request: AliasRankRequest) -> AliasRankResponse:
    assert registry.alias_model is not None
    candidates = [candidate.model_dump() for candidate in request.candidates]
    ranked = registry.alias_model.rank(request.raw_name, candidates)
    return AliasRankResponse(
        candidates=[AliasRankedCandidate(**candidate) for candidate in ranked],
        model_version=registry.alias_info.model_version if registry.alias_info else "unknown",
        provenance=registry.alias_info.provenance() if registry.alias_info else {},
        status="ready",
    )


@app.post("/v1/forecast", response_model=ForecastResponse, dependencies=[Depends(require_bearer), Depends(require_models)])
def forecast(request: ForecastRequest) -> ForecastResponse:
    assert registry.forecast_model is not None
    assert registry.forecast_info is not None
    history = [point.value for point in request.series]
    last_date = request.series[-1].date
    predictions = registry.forecast_model.predict(history, request.horizon_days, last_date)
    validation_count = min(max(1, len(history) // 5), len(history) - 1)
    residuals = []
    if validation_count > 0:
        training = history[:-validation_count]
        try:
            validation_predictions = registry.forecast_model.predict(
                training,
                validation_count,
                request.series[-validation_count - 1].date,
            )
            residuals = [actual - predicted for actual, predicted in zip(history[-validation_count:], validation_predictions)]
        except Exception:
            residuals = []
    mean_residual = sum(residuals) / len(residuals) if residuals else 0.0
    sigma = (
        sum((residual - mean_residual) ** 2 for residual in residuals) / len(residuals)
    ) ** 0.5 if residuals else 0.0
    rmse = (sum(residual**2 for residual in residuals) / len(residuals)) ** 0.5 if residuals else 0.0
    mape = (
        sum(abs(residual / actual) * 100 for residual, actual in zip(residuals, history[-validation_count:]) if actual != 0)
        / sum(1 for actual in history[-validation_count:] if actual != 0)
        if residuals and any(actual != 0 for actual in history[-validation_count:])
        else 0.0
    )
    interval = 1.96 * sigma
    dates = [last_date.fromordinal(last_date.toordinal() + index + 1) for index in range(request.horizon_days)]
    lower = [max(0.0, prediction - interval) for prediction in predictions]
    upper = [prediction + interval for prediction in predictions]
    return ForecastResponse(
        fit_from=request.series[0].date,
        fit_to=last_date,
        lower=lower,
        method="random_forest",
        model_version=registry.forecast_info.model_version,
        params=(
            registry.forecast_model.metadata.get("params", {})
            if isinstance(registry.forecast_model.metadata.get("params", {}), dict)
            else {"feature_columns": registry.forecast_model.metadata.get("feature_columns", [])}
        ),
        provenance=registry.forecast_info.provenance(),
        quality={"mape": mape, "rmse": rmse},
        status="ready",
        t=dates,
        upper=upper,
        yhat=predictions,
    )
