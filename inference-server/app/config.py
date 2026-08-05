from dataclasses import dataclass
import os


def _bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None or value == "":
        return default
    if value.lower() in {"1", "true", "yes"}:
        return True
    if value.lower() in {"0", "false", "no"}:
        return False
    raise ValueError(f"{name} must be true or false")


@dataclass(frozen=True)
class Settings:
    google_application_credentials: str | None
    alias_artifact_drive_file_id: str | None
    forecast_artifact_drive_file_id: str | None
    model_cache_dir: str
    model_download_on_start: bool
    inference_api_token: str

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            google_application_credentials=os.getenv("GOOGLE_APPLICATION_CREDENTIALS") or None,
            alias_artifact_drive_file_id=os.getenv("ALIAS_ARTIFACT_DRIVE_FILE_ID") or None,
            forecast_artifact_drive_file_id=os.getenv("FORECAST_ARTIFACT_DRIVE_FILE_ID") or None,
            model_cache_dir=os.getenv("MODEL_CACHE_DIR", "/models").strip() or "/models",
            model_download_on_start=_bool("MODEL_DOWNLOAD_ON_START", True),
            inference_api_token=os.getenv("INFERENCE_API_TOKEN", ""),
        )
