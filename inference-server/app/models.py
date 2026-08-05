from dataclasses import dataclass
import hashlib
import io
import json
from pathlib import Path
import shutil
import tempfile
from typing import Any
from zipfile import BadZipFile, ZipFile


class ArtifactError(RuntimeError):
    """Raised when an artifact cannot be downloaded, verified, or loaded."""


@dataclass(frozen=True)
class ArtifactInfo:
    kind: str
    path: Path
    artifact_hash: str
    model_version: str
    training_source: str
    findings: list[str]

    def provenance(self) -> dict[str, object]:
        return {
            "artifact_hash": self.artifact_hash,
            "artifact_kind": self.kind,
            "findings": self.findings,
            "model_version": self.model_version,
            "training_source": self.training_source,
        }


def _json_metadata(path: Path) -> dict[str, Any]:
    for name in ("metadata.json", "model.json", "artifact.json"):
        candidate = path / name
        if candidate.is_file():
            try:
                value = json.loads(candidate.read_text())
            except (OSError, json.JSONDecodeError) as error:
                raise ArtifactError(f"Invalid artifact metadata: {candidate}") from error
            if isinstance(value, dict):
                return value
    return {}


def _directory_hash(path: Path) -> str:
    digest = hashlib.sha256()
    for file_path in sorted(item for item in path.rglob("*") if item.is_file() and item.name != ".complete"):
        digest.update(file_path.relative_to(path).as_posix().encode())
        digest.update(file_path.read_bytes())
    return digest.hexdigest()


def _safe_extract(archive: ZipFile, destination: Path) -> None:
    root = destination.resolve()
    for member in archive.infolist():
        target = (destination / member.filename).resolve()
        if target != root and root not in target.parents:
            raise ArtifactError("Artifact contains an unsafe path")
        if member.is_dir():
            target.mkdir(parents=True, exist_ok=True)
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        with archive.open(member) as source, target.open("wb") as sink:
            shutil.copyfileobj(source, sink)


class ArtifactStore:
    def __init__(self, cache_dir: str, credentials_path: str | None, download_on_start: bool) -> None:
        self.cache_dir = Path(cache_dir)
        self.credentials_path = credentials_path
        self.download_on_start = download_on_start

    def ensure(self, kind: str, drive_file_id: str | None) -> ArtifactInfo:
        target = self.cache_dir / kind
        if (target / ".complete").is_file():
            return self._info(kind, target)
        if not self.download_on_start:
            raise ArtifactError(f"{kind} artifact is not present in cache")
        if drive_file_id is None:
            raise ArtifactError(f"{kind} artifact Drive file ID is not configured")
        archive_bytes = self._download(drive_file_id)
        temporary = Path(tempfile.mkdtemp(prefix=f"{kind}-", dir=self.cache_dir.parent))
        try:
            try:
                with ZipFile(io.BytesIO(archive_bytes)) as archive:
                    _safe_extract(archive, temporary)
            except (BadZipFile, OSError) as error:
                raise ArtifactError(f"{kind} artifact is not a valid ZIP") from error
            extracted = self._unwrap_single_directory(temporary)
            (extracted / ".complete").write_text("ok\n")
            self.cache_dir.mkdir(parents=True, exist_ok=True)
            if target.exists():
                shutil.rmtree(target)
            extracted.rename(target)
            return self._info(kind, target)
        finally:
            if temporary.exists():
                shutil.rmtree(temporary)

    def _unwrap_single_directory(self, path: Path) -> Path:
        entries = list(path.iterdir())
        directories = [entry for entry in entries if entry.is_dir()]
        files = [entry for entry in entries if entry.is_file()]
        if len(directories) == 1 and not files:
            return directories[0]
        return path

    def _info(self, kind: str, path: Path) -> ArtifactInfo:
        metadata = _json_metadata(path)
        source = str(metadata.get("training_source", metadata.get("source", "unknown")))
        findings = ["SYNTHETIC_DEMO_ARTIFACT"] if source == "synthetic_demo" else []
        version = str(metadata.get("model_version", metadata.get("version", "unknown")))
        return ArtifactInfo(kind, path, _directory_hash(path), version, source, findings)

    def _download(self, file_id: str) -> bytes:
        if self.credentials_path is None:
            raise ArtifactError("GOOGLE_APPLICATION_CREDENTIALS is not configured")
        try:
            from google.oauth2.service_account import Credentials
            from googleapiclient.discovery import build
            from googleapiclient.http import MediaIoBaseDownload
            credentials = Credentials.from_service_account_file(
                self.credentials_path,
                scopes=["https://www.googleapis.com/auth/drive.readonly"],
            )
            request = build("drive", "v3", credentials=credentials, cache_discovery=False).files().get_media(
                fileId=file_id
            )
            output = io.BytesIO()
            downloader = MediaIoBaseDownload(output, request)
            done = False
            while not done:
                _, done = downloader.next_chunk()
            return output.getvalue()
        except ArtifactError:
            raise
        except Exception as error:
            raise ArtifactError("Google Drive artifact download failed") from error


class AliasModel:
    def __init__(self, info: ArtifactInfo) -> None:
        try:
            from sentence_transformers import SentenceTransformer
        except ImportError as error:
            raise ArtifactError("sentence-transformers is not installed") from error
        metadata = _json_metadata(info.path)
        model_path = info.path / str(metadata.get("model_path", "."))
        try:
            self.model = SentenceTransformer(str(model_path))
        except Exception as error:
            raise ArtifactError("Alias Sentence-Transformer artifact could not be loaded") from error
        self.info = info

    def rank(self, raw_name: str, candidates: list[dict[str, str]]) -> list[dict[str, object]]:
        import numpy as np

        texts = [raw_name, *[candidate["normalized_name"] for candidate in candidates]]
        embeddings = self.model.encode(texts, normalize_embeddings=True)
        query = np.asarray(embeddings[0])
        scored = []
        for index, candidate in enumerate(candidates, start=1):
            score = float(np.dot(query, np.asarray(embeddings[index])))
            scored.append({**candidate, "score": max(0.0, min(1.0, (score + 1.0) / 2.0))})
        scored.sort(key=lambda item: (-float(item["score"]), str(item["code"])))
        return [{**candidate, "rank": rank} for rank, candidate in enumerate(scored, start=1)]


class ForecastModel:
    def __init__(self, info: ArtifactInfo) -> None:
        try:
            import joblib
        except ImportError as error:
            raise ArtifactError("joblib is not installed") from error
        metadata = _json_metadata(info.path)
        candidates = sorted(info.path.rglob("*.joblib")) + sorted(info.path.rglob("*.pkl"))
        configured = metadata.get("model_path")
        model_path = info.path / str(configured) if isinstance(configured, str) else (candidates[0] if candidates else None)
        if model_path is None or not model_path.is_file():
            raise ArtifactError("Forecast artifact does not contain a joblib model")
        try:
            self.model = joblib.load(model_path)
        except Exception as error:
            raise ArtifactError("Forecast joblib artifact could not be loaded") from error
        self.metadata = metadata
        self.info = info

    def predict(self, history: list[float], horizon: int) -> list[float]:
        if hasattr(self.model, "forecast"):
            values = self.model.forecast(history, horizon)
            predictions = [max(0.0, float(value)) for value in values]
            if len(predictions) != horizon:
                raise ArtifactError("Forecast model returned an unexpected horizon")
            return predictions
        lags = self.metadata.get("lags", 7)
        if not isinstance(lags, int) or lags < 1:
            lags = 7
        predictions: list[float] = []
        rolling = list(history)
        for _ in range(horizon):
            features = np_array([rolling[-lag] if len(rolling) >= lag else rolling[0] for lag in range(1, lags + 1)])
            try:
                prediction = self.model.predict(features.reshape(1, -1))[0]
            except Exception:
                try:
                    prediction = self.model.predict(np_array(rolling[-lags:]).reshape(1, -1))[0]
                except Exception as second_error:
                    raise ArtifactError("Forecast model input shape is unsupported") from second_error
            value = max(0.0, float(prediction))
            predictions.append(value)
            rolling.append(value)
        return predictions


def np_array(values: list[float]):
    import numpy as np

    return np.asarray(values, dtype=float)


class ModelRegistry:
    def __init__(self, settings: Any) -> None:
        self.settings = settings
        self.alias_info: ArtifactInfo | None = None
        self.forecast_info: ArtifactInfo | None = None
        self.alias_model: AliasModel | None = None
        self.forecast_model: ForecastModel | None = None
        self.error: str | None = None

    def load(self) -> None:
        try:
            cache = Path(self.settings.model_cache_dir)
            cache.mkdir(parents=True, exist_ok=True)
            store = ArtifactStore(
                str(cache),
                self.settings.google_application_credentials,
                self.settings.model_download_on_start,
            )
            self.alias_info = store.ensure("alias", self.settings.alias_artifact_drive_file_id)
            self.forecast_info = store.ensure("forecast", self.settings.forecast_artifact_drive_file_id)
            self.alias_model = AliasModel(self.alias_info)
            self.forecast_model = ForecastModel(self.forecast_info)
            self.error = None
        except Exception as error:
            self.error = str(error)

    def require_ready(self) -> None:
        if self.error is not None or self.alias_model is None or self.forecast_model is None:
            raise RuntimeError(self.error or "Inference models are not ready")

    def identities(self) -> dict[str, dict[str, str]]:
        self.require_ready()
        assert self.alias_info is not None
        assert self.forecast_info is not None
        return {
            "alias": {
                "artifact_hash": self.alias_info.artifact_hash,
                "model_version": self.alias_info.model_version,
            },
            "forecast": {
                "artifact_hash": self.forecast_info.artifact_hash,
                "model_version": self.forecast_info.model_version,
            },
        }
