#!/usr/bin/env python3

import json
import re
import unicodedata
import zipfile
from decimal import Decimal
from pathlib import Path
from xml.etree import ElementTree


PROJECT_ROOT = Path(__file__).resolve().parents[2]
REFERENCE_SOURCE = PROJECT_ROOT / "docs" / "03_REFERENCE_FUEL_CONSUMPTION.md"
WORKBOOK_SOURCE = PROJECT_ROOT / "docs" / "01_FUEL_RATIO_CALCULATION.xlsx"
OUTPUT_DIRECTORY = PROJECT_ROOT / "server" / "src" / "database" / "seeds" / "data"

MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PACKAGE_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"


def normalize_name(value: str) -> str:
    normalized = unicodedata.normalize("NFKC", value).strip().upper()
    normalized = re.sub(r"\s+", " ", normalized)
    return re.sub(r"[\s\-_.\/]", "", normalized)


def decimal_string(value: str) -> str:
    result = format(Decimal(value.strip()), "f")
    if "." in result:
        result = result.rstrip("0").rstrip(".")
    return result


def unwrap_code(value: str) -> str:
    if not (value.startswith("`") and value.endswith("`")):
        raise ValueError(f"Expected a backtick-wrapped source code, received {value!r}")
    return value[1:-1]


def reference_rows() -> list[dict[str, object]]:
    rows: list[dict[str, object]] = []
    for line in REFERENCE_SOURCE.read_text(encoding="utf-8").splitlines():
        if re.match(r"^\|\s*\d+\s*\|", line) is None:
            continue
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if len(cells) != 10:
            raise ValueError(f"Expected 10 reference columns, received {len(cells)}: {line}")

        source_row_number = int(cells[0])
        source_code = unwrap_code(cells[1])
        other_mid = []
        if cells[8] != "—":
            if not cells[8].startswith("⚠️"):
                raise ValueError(f"Unexpected Other Avg value at row {source_row_number}: {cells[8]}")
            values = cells[8].removeprefix("⚠️").strip()
            other_mid = [decimal_string(value) for value in values.split(",")]

        rows.append(
            {
                "sourceRowNumber": source_row_number,
                "sourceCode": source_code,
                "normalizedName": normalize_name(source_code),
                "brands": cells[2],
                "activityHint": None if cells[3] == "—" else cells[3],
                "midLitersPerHour": decimal_string(cells[4]),
                "lowLitersPerHour": decimal_string(cells[5]),
                "highLitersPerHour": decimal_string(cells[7]),
                "otherMidLitersPerHour": other_mid,
                "sourceOccurrenceCount": int(cells[9]),
            }
        )

    expected_numbers = list(range(1, 525))
    actual_numbers = [int(row["sourceRowNumber"]) for row in rows]
    if actual_numbers != expected_numbers:
        raise ValueError("Fuel-reference rows must be exactly and sequentially numbered 1 through 524")
    if sum(bool(row["otherMidLitersPerHour"]) for row in rows) != 131:
        raise ValueError("Fuel-reference source must contain exactly 131 conflicted entries")
    return rows


def xml_root(archive: zipfile.ZipFile, name: str) -> ElementTree.Element:
    return ElementTree.fromstring(archive.read(name))


def shared_strings(archive: zipfile.ZipFile) -> list[str]:
    if "xl/sharedStrings.xml" not in archive.namelist():
        return []
    root = xml_root(archive, "xl/sharedStrings.xml")
    return ["".join(node.text or "" for node in item.iter(f"{{{MAIN_NS}}}t")) for item in root]


def worksheet_path(archive: zipfile.ZipFile, sheet_name: str) -> str:
    workbook = xml_root(archive, "xl/workbook.xml")
    relationship_id = None
    for sheet in workbook.iter(f"{{{MAIN_NS}}}sheet"):
        if sheet.attrib.get("name") == sheet_name:
            relationship_id = sheet.attrib[f"{{{REL_NS}}}id"]
            break
    if relationship_id is None:
        raise ValueError(f"Workbook sheet not found: {sheet_name}")

    relationships = xml_root(archive, "xl/_rels/workbook.xml.rels")
    for relationship in relationships.iter(f"{{{PACKAGE_REL_NS}}}Relationship"):
        if relationship.attrib.get("Id") == relationship_id:
            target = relationship.attrib["Target"].lstrip("/")
            return target if target.startswith("xl/") else f"xl/{target}"
    raise ValueError(f"Workbook relationship not found for sheet: {sheet_name}")


def cell_value(cell: ElementTree.Element, strings: list[str]) -> str | None:
    cell_type = cell.attrib.get("t")
    if cell_type == "inlineStr":
        return "".join(node.text or "" for node in cell.iter(f"{{{MAIN_NS}}}t"))
    value = cell.find(f"{{{MAIN_NS}}}v")
    if value is None or value.text is None:
        return None
    if cell_type == "s":
        return strings[int(value.text)]
    return value.text


def workbook_rows() -> list[dict[str, object]]:
    with zipfile.ZipFile(WORKBOOK_SOURCE) as archive:
        strings = shared_strings(archive)
        worksheet = xml_root(archive, worksheet_path(archive, "Equipment Summary"))

    source_rows: list[dict[str, object]] = []
    activity_values = {
        "Loading": "loading",
        "Hauling": "hauling",
        "Supporting": "supporting",
        "Dewatering": "dewatering",
    }
    for row in worksheet.iter(f"{{{MAIN_NS}}}row"):
        row_number = int(row.attrib["r"])
        if row_number < 4:
            continue
        values: dict[str, str | None] = {}
        for cell in row.findall(f"{{{MAIN_NS}}}c"):
            reference = cell.attrib["r"]
            column = re.match(r"[A-Z]+", reference)
            if column is None:
                raise ValueError(f"Invalid cell reference: {reference}")
            values[column.group(0)] = cell_value(cell, strings)
        if values.get("A") is None:
            continue

        raw_activity = values.get("C")
        if raw_activity not in activity_values:
            raise ValueError(f"Unexpected equipment activity at row {row_number}: {raw_activity!r}")
        productivity = values.get("E")
        note = values.get("F")
        source_rows.append(
            {
                "sourceRowNumber": row_number,
                "code": values["A"],
                "normalizedName": normalize_name(values["A"] or ""),
                "itemClass": values.get("B"),
                "activity": activity_values[raw_activity],
                "quantity": int(Decimal(values["D"] or "0")),
                "productivityBcmPerHour": (
                    decimal_string(productivity) if productivity not in {None, ""} else None
                ),
                "note": note if note not in {None, ""} else None,
            }
        )

    if len(source_rows) != 51:
        raise ValueError(f"Equipment Summary must contain exactly 51 source rows, got {len(source_rows)}")
    if len({str(row["normalizedName"]) for row in source_rows}) != 47:
        raise ValueError("Equipment Summary must contain exactly 47 names after basic normalization")
    return source_rows


def write_json(name: str, source: str, rows: list[dict[str, object]]) -> None:
    payload = {"source": source, "rows": rows}
    target = OUTPUT_DIRECTORY / name
    target.parent.mkdir(parents=True, exist_ok=True)
    rendered = json.dumps(payload, ensure_ascii=False, indent=2)

    def compact_other_mid(match: re.Match[str]) -> str:
        values = [line.strip().rstrip(",") for line in match.group("values").splitlines()]
        return f'{match.group("prefix")}[{", ".join(values)}]'

    rendered = re.sub(
        r'(?P<prefix>"otherMidLitersPerHour": )\[\n(?P<values>(?:\s+"[^"]+",?\n)+)\s+\]',
        compact_other_mid,
        rendered,
    )
    target.write_text(rendered + "\n", encoding="utf-8")


def main() -> None:
    write_json(
        "reference-fuel.seed.json",
        "docs/03_REFERENCE_FUEL_CONSUMPTION.md",
        reference_rows(),
    )
    write_json(
        "equipment-summary.seed.json",
        "docs/01_FUEL_RATIO_CALCULATION.xlsx#Equipment Summary",
        workbook_rows(),
    )
    print("Generated 524 fuel-reference rows and 51 equipment-source rows")


if __name__ == "__main__":
    main()
