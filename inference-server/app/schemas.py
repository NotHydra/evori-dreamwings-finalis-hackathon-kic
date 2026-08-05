from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class AliasCandidate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1)
    code: str = Field(min_length=1)
    activity: str = Field(min_length=1)
    normalized_name: str = Field(min_length=1)


class AliasRankRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    raw_name: str = Field(min_length=1)
    declared_activity: str | None = Field(default=None, min_length=1)
    candidates: list[AliasCandidate] = Field(min_length=1, max_length=5000)

    @field_validator("raw_name")
    @classmethod
    def raw_name_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("raw_name must not be blank")
        return value

    @model_validator(mode="after")
    def activity_matches_candidates(self) -> "AliasRankRequest":
        if self.declared_activity is not None:
            self.candidates = [
                candidate
                for candidate in self.candidates
                if candidate.activity == self.declared_activity
            ]
            if not self.candidates:
                raise ValueError("declared_activity has no compatible candidates")
        return self


class AliasRankedCandidate(BaseModel):
    id: str
    code: str
    activity: str
    normalized_name: str
    rank: int = Field(ge=1)
    score: float = Field(ge=0, le=1)


class AliasRankResponse(BaseModel):
    status: Literal["ready"]
    model_version: str
    candidates: list[AliasRankedCandidate]
    provenance: dict[str, object]


class DailySeriesPoint(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date: date
    value: float

    @field_validator("value")
    @classmethod
    def finite_value(cls, value: float) -> float:
        if value != value or value in {float("inf"), float("-inf")}:
            raise ValueError("value must be finite")
        return value


class ForecastRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    series: list[DailySeriesPoint] = Field(min_length=14, max_length=10000)
    horizon_days: int = Field(ge=1, le=180)

    @model_validator(mode="after")
    def dates_are_ordered(self) -> "ForecastRequest":
        dates = [point.date for point in self.series]
        if dates != sorted(set(dates)):
            raise ValueError("series dates must be unique and ordered")
        return self


class ForecastResponse(BaseModel):
    status: Literal["ready"]
    model_version: str
    t: list[date]
    yhat: list[float]
    lower: list[float]
    upper: list[float]
    method: str
    params: dict[str, object]
    fit_from: date
    fit_to: date
    quality: dict[str, float]
    provenance: dict[str, object]

    @model_validator(mode="after")
    def points_are_consistent(self) -> "ForecastResponse":
        lengths = {len(self.t), len(self.yhat), len(self.lower), len(self.upper)}
        if len(lengths) != 1:
            raise ValueError("forecast point arrays must have equal length")
        if any(low > prediction or prediction > high for low, prediction, high in zip(self.lower, self.yhat, self.upper)):
            raise ValueError("forecast intervals must contain yhat")
        return self


class ModelIdentity(BaseModel):
    model_version: str
    artifact_hash: str


class ReadyResponse(BaseModel):
    status: Literal["ready"]
    models: dict[str, ModelIdentity]
