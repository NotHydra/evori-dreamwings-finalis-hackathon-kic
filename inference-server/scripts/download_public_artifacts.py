from __future__ import annotations

import html
import json
import os
from pathlib import Path
import re
import shutil
import tempfile
from urllib.parse import urlencode
from urllib.request import Request, urlopen


FOLDER_PATTERN = re.compile(
    r'data-id="(?P<id>[^"]+)"[^>]*data-tooltip="(?P<tooltip>[^"]+)"'
)
DOWNLOAD_URL = "https://drive.google.com/uc?export=download&id={file_id}"


def required(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"{name} is required")
    return value


def fetch(url: str) -> tuple[bytes, str]:
    request = Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(request, timeout=120) as response:
        return response.read(), response.headers.get_content_type()


def folder_entries(folder_id: str) -> list[tuple[str, str, bool]]:
    payload, _ = fetch(f"https://drive.google.com/drive/folders/{folder_id}?usp=sharing")
    source = payload.decode("utf-8", errors="replace")
    entries: list[tuple[str, str, bool]] = []
    seen: set[str] = set()
    for match in FOLDER_PATTERN.finditer(source):
        file_id = match.group("id")
        tooltip = html.unescape(match.group("tooltip"))
        if file_id in seen:
            continue
        seen.add(file_id)
        is_folder = tooltip.endswith(" Shared folder")
        name = tooltip.removesuffix(" Shared folder")
        if not is_folder:
            name = name.rsplit(" ", 1)[0] if " " in name else name
        entries.append((file_id, name, is_folder))
    return entries


def download_file(file_id: str) -> bytes:
    payload, content_type = fetch(DOWNLOAD_URL.format(file_id=file_id))
    if content_type != "text/html":
        return payload
    source = payload.decode("utf-8", errors="replace")
    action = re.search(r'<form[^>]+action="([^"]+)"', source)
    hidden_inputs = dict(re.findall(r'<input[^>]+name="([^"]+)"[^>]+value="([^"]*)"', source))
    if action is None:
        raise RuntimeError(f"Drive file {file_id} returned an HTML page instead of a download")
    hidden_inputs.setdefault("id", file_id)
    query = urlencode(hidden_inputs)
    payload, content_type = fetch(f"{action.group(1)}?{query}")
    if content_type == "text/html":
        raise RuntimeError(f"Drive file {file_id} download confirmation failed")
    return payload


def write_file(destination: Path, content: bytes) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(content)


def copy_folder(folder_id: str, destination: Path) -> None:
    for entry_id, name, is_folder in folder_entries(folder_id):
        if is_folder:
            copy_folder(entry_id, destination / name)
        else:
            write_file(destination / name, download_file(entry_id))


def make_metadata(path: Path, model_version: str, model_path: str | None = None) -> None:
    metadata_path = path / "metadata.json"
    if metadata_path.is_file():
        return
    metadata: dict[str, object] = {
        "model_version": model_version,
        "source": "google_drive_public",
        "training_source": "google_drive_public",
    }
    if model_path is not None:
        metadata["model_path"] = model_path
    metadata_path.write_text(json.dumps(metadata, indent=2) + "\n")


def materialize(kind: str, folder_id: str, root: Path) -> None:
    temporary = Path(tempfile.mkdtemp(prefix=f"{kind}-", dir=root))
    target = root / kind
    try:
        copy_folder(folder_id, temporary)
        entries = list(temporary.iterdir())
        if len(entries) == 1 and entries[0].is_dir():
            source = entries[0]
        else:
            source = temporary
        if kind == "alias":
            encoder = source / "encoder"
            if not encoder.is_dir():
                raise RuntimeError("Alias artifact does not contain encoder/")
            for path in encoder.iterdir():
                destination = temporary / path.name
                if destination.exists():
                    shutil.rmtree(destination) if destination.is_dir() else destination.unlink()
                path.rename(destination)
            shutil.rmtree(source) if source != temporary else encoder.rmdir()
            make_metadata(temporary, f"drive-{folder_id}", ".")
        else:
            metadata = temporary / "forecast_metadata.json"
            if metadata.is_file() and not (temporary / "metadata.json").exists():
                metadata.rename(temporary / "metadata.json")
            model_files = list(temporary.glob("*.joblib"))
            if not model_files:
                raise RuntimeError("Forecast artifact does not contain a .joblib file")
            make_metadata(temporary, f"drive-{folder_id}", model_files[0].name)
        (temporary / ".complete").write_text("ok\n")
        root.mkdir(parents=True, exist_ok=True)
        if target.exists():
            shutil.rmtree(target)
        temporary.rename(target)
    finally:
        if temporary.exists():
            shutil.rmtree(temporary)


def main() -> None:
    root = Path(os.getenv("MODEL_CACHE_DIR", "/models"))
    root.mkdir(parents=True, exist_ok=True)
    materialize("alias", required("ALIAS_ARTIFACT_DRIVE_FOLDER_ID"), root)
    materialize("forecast", required("FORECAST_ARTIFACT_DRIVE_FOLDER_ID"), root)
    print(f"Downloaded public inference artifacts to {root}")


if __name__ == "__main__":
    main()
