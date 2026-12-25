#!/usr/bin/env python3
"""Confirm X Scout side files parse and point at ids this checkout already has.

The scorer does not read these files. This check does not re-fetch sources and
does not compare quotes to the saved source texts (those files are not in git).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
JSONL_FILES = (
    REPO / "docs/x-scout/attributions/attributions-2026-12-16.jsonl",
    REPO / "docs/x-scout/pending-laws/DATA-triad-pending-laws-appeals-2026-12-16.jsonl",
    REPO / "docs/x-scout/comment-periods/DATA-triad-open-comment-periods-2026-12-16.jsonl",
)
ATTRIBUTIONS = JSONL_FILES[0]


def load_jsonl(path: Path) -> list[dict[str, object]]:
    rows: list[dict[str, object]] = []
    text = path.read_text(encoding="utf-8")
    for line_no, raw in enumerate(text.splitlines(), start=1):
        if not raw.strip():
            continue
        try:
            item = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise SystemExit(f"{path}:{line_no}: JSON parse error: {exc}") from exc
        if not isinstance(item, dict):
            raise SystemExit(f"{path}:{line_no}: expected a JSON object")
        rows.append(item)
    return rows


def record_ids(repo: Path) -> set[str]:
    found: set[str] = set()
    for subdir in ("instruments", "signals"):
        directory = repo / "data" / subdir
        for path in sorted(directory.glob("*.jsonl")):
            for row in load_jsonl(path):
                record_id = row.get("id")
                if isinstance(record_id, str) and record_id:
                    found.add(record_id)
    return found


def profile_ids(repo: Path) -> set[str]:
    found: set[str] = set()
    for path in sorted((repo / "data" / "profiles").glob("*.json")):
        raw = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(raw, dict):
            items = raw.get("profiles", [])
        elif isinstance(raw, list):
            items = raw
        else:
            raise SystemExit(f"{path}: expected a profiles object or a JSON array")
        if not isinstance(items, list):
            raise SystemExit(f"{path}: 'profiles' must be a JSON array")
        for item in items:
            if isinstance(item, dict) and isinstance(item.get("id"), str):
                found.add(item["id"])
    return found


def main() -> int:
    errors: list[str] = []
    parsed: dict[str, int] = {}
    for path in JSONL_FILES:
        if not path.is_file():
            errors.append(f"missing {path.relative_to(REPO)}")
            continue
        rows = load_jsonl(path)
        parsed[str(path.relative_to(REPO))] = len(rows)

    attributions = load_jsonl(ATTRIBUTIONS) if ATTRIBUTIONS.is_file() else []
    known_records = record_ids(REPO)
    known_profiles = profile_ids(REPO)

    linked = 0
    new_events = 0
    actors: set[str] = set()
    for index, row in enumerate(attributions, start=1):
        actor_id = row.get("actor_id")
        if not isinstance(actor_id, str) or not actor_id:
            errors.append(f"attributions line {index}: missing actor_id")
        elif actor_id not in known_profiles:
            errors.append(f"attributions line {index}: unknown profile {actor_id}")
        else:
            actors.add(actor_id)

        record_id = row.get("record_id")
        if record_id is None:
            new_events += 1
            continue
        if not isinstance(record_id, str) or not record_id:
            errors.append(f"attributions line {index}: record_id is not a string or null")
            continue
        linked += 1
        if record_id not in known_records:
            errors.append(
                f"attributions line {index}: record_id {record_id} "
                "not in data/instruments or data/signals"
            )

    missing_profiles = sorted(known_profiles - actors)
    print(f"jsonl files parsed: {len(parsed)}")
    for name, count in parsed.items():
        print(f"  {count:3d}  {name}")
    print(f"repo record ids: {len(known_records)}")
    print(f"profile ids: {len(known_profiles)}")
    print(f"attributions: {len(attributions)}")
    print(f"profiles with at least one attribution: {len(actors)}")
    print(f"profiles with none: {', '.join(missing_profiles) if missing_profiles else '(none)'}")
    print(f"linked to existing records: {linked}")
    print(f"new events (null record_id): {new_events}")
    if errors:
        print(f"FAILED: {len(errors)} error(s)")
        for error in errors:
            print(f"  {error}")
        return 1
    print("PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
