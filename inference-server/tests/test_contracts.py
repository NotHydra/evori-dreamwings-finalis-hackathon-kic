import pytest
from pydantic import ValidationError

from app.config import Settings
from app.models import ModelRegistry
from app.schemas import AliasRankRequest, ForecastRequest, ForecastResponse


def history(size: int) -> list[dict[str, object]]:
    return [{"date": f"2026-01-{index + 1:02d}", "value": index + 1.0} for index in range(size)]


def test_declared_activity_filters_alias_candidates() -> None:
    request = AliasRankRequest(
        raw_name="HD7857OTD",
        declared_activity="hauling",
        candidates=[
            {"id": "haul", "code": "HD785-7", "activity": "hauling", "normalized_name": "HD7857"},
            {"id": "pump", "code": "MF420", "activity": "dewatering", "normalized_name": "MF420"},
        ],
    )
    assert [candidate.id for candidate in request.candidates] == ["haul"]


def test_forecast_history_and_intervals_are_validated() -> None:
    with pytest.raises(ValidationError):
        ForecastRequest(series=history(13), horizon_days=2)

    result = ForecastResponse(
        fit_from="2026-01-01",
        fit_to="2026-01-14",
        lower=[1.0, 2.0],
        method="random_forest",
        model_version="v1",
        params={},
        provenance={},
        quality={"mape": 0.0, "rmse": 1.0},
        status="ready",
        t=["2026-01-15", "2026-01-16"],
        upper=[3.0, 4.0],
        yhat=[2.0, 3.0],
    )
    assert len(result.t) == 2


def test_missing_artifacts_make_registry_unready() -> None:
    registry = ModelRegistry(
        Settings(
            alias_artifact_drive_file_id=None,
            forecast_artifact_drive_file_id=None,
            google_application_credentials=None,
            inference_api_token="token",
            model_cache_dir="/tmp/kideco-inference-test-missing",
            model_download_on_start=False,
        )
    )
    registry.load()
    assert registry.error is not None
    with pytest.raises(RuntimeError):
        registry.require_ready()
