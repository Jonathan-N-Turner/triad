"""Tests for the triad_v2 Postgres migration and its seed generator (no database needed)."""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

import pytest

from engine.neon_seed import build_seed, main, sql_literal

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
DDL = (REPO_ROOT / "migrations" / "001_triad_v2_neon.sql").read_text(encoding="utf-8")
TABLES = (
    "mechanisms",
    "lenses",
    "instruments",
    "instrument_mechanisms",
    "player_profiles",
    "player_quotes",
    "ledger_snapshots",
    "attribution_runs",
    "ingest_audit_log",
)


def _table(name: str) -> str:
    match = re.search(rf"CREATE TABLE IF NOT EXISTS triad_v2\.{name} \((.*?)\n\);", DDL, re.S)
    assert match is not None, name
    return match.group(1)


def test_migration_defines_the_nine_tables_idempotently() -> None:
    created = re.findall(r"CREATE TABLE IF NOT EXISTS triad_v2\.(\w+)", DDL)
    assert sorted(created) == sorted(TABLES)
    assert DDL.count("CREATE TABLE") == 9
    assert "CREATE SCHEMA IF NOT EXISTS triad_v2;" in DDL
    assert not re.search(r"CREATE INDEX (?!IF NOT EXISTS)", DDL)
    assert not re.search(r"\bDROP (TABLE|SCHEMA)\b", DDL)


def test_migration_enforces_provenance_constraints() -> None:
    instruments = _table("instruments")
    assert re.search(r"source_url\s+TEXT NOT NULL CHECK \(source_url ~ '\^https://", instruments)
    assert re.search(r"date_read\s+DATE NOT NULL", instruments)
    assert re.search(r"source_channel\s+TEXT NOT NULL CHECK", instruments)
    assert re.search(r"x_status_id\s+TEXT UNIQUE CHECK", instruments)
    assert "x_status_id                TEXT NOT NULL" not in instruments
    quotes = _table("player_quotes")
    assert re.search(r"source_url\s+TEXT NOT NULL CHECK", quotes)
    assert re.search(r"date_read\s+DATE NOT NULL", quotes)
    assert re.search(r"dataset_sha256\s+TEXT PRIMARY KEY CHECK", _table("ledger_snapshots"))
    for table in ("ingest_audit_log", "ledger_snapshots"):
        assert re.search(rf"BEFORE UPDATE OR DELETE OR TRUNCATE ON triad_v2\.{table}", DDL)


def test_seed_is_deterministic_and_covers_the_ledger() -> None:
    sql, summary = build_seed(DATA_DIR)
    assert (sql, summary) == build_seed(DATA_DIR)
    bundle = json.loads((REPO_ROOT / "web" / "data.json").read_text(encoding="utf-8"))
    rows = summary["rows"]
    assert summary["dataset_sha256"] == bundle["dataset_sha256"]
    assert rows["instruments"] == bundle["record_count"] == 104
    assert rows["player_profiles"] == bundle["profile_count"] == 76
    assert (rows["mechanisms"], rows["lenses"], rows["attribution_runs"]) == (17, 3, 6)
    for table in TABLES:
        assert f"INSERT INTO triad_v2.{table} " in sql
    assert sql.count("INSERT INTO") == sql.count("ON CONFLICT") + sql.count("INTO triad_v2.ingest_audit_log")
    assert "BEGIN;" in sql and sql.endswith("COMMIT;\n")


def test_sql_literals_are_escaped() -> None:
    assert sql_literal("it's") == "'it''s'"
    assert sql_literal(None) == "NULL"
    assert sql_literal(True) == "TRUE"
    assert sql_literal(["a", "b'c"]) == "ARRAY['a', 'b''c']::text[]"
    assert sql_literal({"k": "v'"}) == """'{"k":"v\'\'"}'::jsonb"""
    with pytest.raises(ValueError):
        sql_literal("a\x00b")


def test_seed_rejects_records_without_provenance(tmp_path: Path) -> None:
    data = tmp_path / "data"
    shutil.copytree(DATA_DIR, data)
    path = data / "signals" / "ledger_entries_congress_x_2026-12-24.jsonl"
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
    del rows[0]["date_read"]
    path.write_text("\n".join(json.dumps(r) for r in rows), encoding="utf-8")
    with pytest.raises(ValueError, match="missing date_read"):
        build_seed(data)


def test_dry_run_is_the_default_and_apply_is_guarded(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    where = ["--data-dir", str(DATA_DIR), "--web-dir", str(REPO_ROOT / "web")]
    monkeypatch.delenv("DATABASE_URL", raising=False)
    assert main(where) == 0
    assert json.loads(capsys.readouterr().out)["applied"] is False
    assert main([*where, "--apply"]) == 2
    assert "DATABASE_URL is not set" in capsys.readouterr().err
    monkeypatch.setenv("DATABASE_URL", "postgresql://u:hunter2@ep-test.neon.tech/db")
    assert main([*where, "--apply"]) == 2
    err = capsys.readouterr().err
    assert "--allow-live-neon" in err
    assert "hunter2" not in err
