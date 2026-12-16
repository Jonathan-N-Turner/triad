"""Tests for data/ ledger validation, X Scout JSONL ingestion, and CLI commands."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest

from engine.cli import main as cli_main
from engine.ledger import load_all_records, load_lenses, load_profiles

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"


def test_seed_dataset_and_lenses_validate_cleanly() -> None:
    lenses = load_lenses(DATA_DIR / "lenses.json")
    assert len(lenses) == 3
    records = load_all_records(DATA_DIR)
    assert len(records) >= 63
    ids = {r.id for r in records}
    assert "ca_sb_53_transparency_2025" not in ids
    assert "x_sacks_porwell_2026_12_10" not in ids
    assert "ca_sb53_transparency_frontier_ai_act" in ids
    assert "david_sacks_p_orwell_vs_p_doom" in ids
    assert any(r.tier.value == "actor_signal" for r in records)
    assert any(r.tier.value == "enacted_law" for r in records)
    assert any(r.status.value == "superseded" for r in records)

    profiles, note = load_profiles(DATA_DIR)
    assert len(profiles) >= 50
    assert "verbatim" in note.lower()


def test_cli_validate_score_ingest_and_export_web(
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    # Copy starter data into isolated temp dir.
    work_data = tmp_path / "data"
    shutil.copytree(DATA_DIR, work_data)

    assert cli_main(["validate", "--data-dir", str(work_data), "--json"]) == 0
    val_out = json.loads(capsys.readouterr().out)
    assert val_out["valid"] is True
    initial_total = val_out["total_records"]

    # Create a simulated Grok X Scout JSONL drop and ingest it.
    scout_drop = tmp_path / "x_scout_drop.jsonl"
    scout_drop.write_text(
        json.dumps(
            {
                "id": "x_scout_test_signal_2026",
                "date": "2026-12-15",
                "title": "X Scout Test Signal: Open Hardware Inference Milestone",
                "tier": "actor_signal",
                "jurisdiction": "GLOBAL",
                "actors": ["Hardware Coalition"],
                "source_url": "https://x.com/example/status/1234567890",
                "section_or_quote": "Consumer workstation runs 70B reasoning weights locally at 45 tok/s.",
                "mechanisms": ["local_hardware_capability", "open_weight_release"],
                "horizon_years": 0.0,
                "gating_index": 0.0,
                "delivery_reliability": 0.85,
                "falsifiable_12m_indicator": "Consumer GPUs running 70B weights under $1,500.",
            }
        )
        + "\n",
        encoding="utf-8",
    )

    assert (
        cli_main(
            [
                "ingest",
                str(scout_drop),
                "--data-dir",
                str(work_data),
                "--as-signals",
                "--json",
            ]
        )
        == 0
    )
    ing_out = json.loads(capsys.readouterr().out)
    assert ing_out["added"] == 1

    # Re-ingesting the same file skips duplicates cleanly.
    assert (
        cli_main(
            [
                "ingest",
                str(scout_drop),
                "--data-dir",
                str(work_data),
                "--as-signals",
                "--json",
            ]
        )
        == 0
    )
    ing_dup = json.loads(capsys.readouterr().out)
    assert ing_dup["added"] == 0
    assert ing_dup["skipped_duplicates"] == 1

    # Default score excludes superseded/vetoed/benchmark records unless --include-inactive is passed.
    assert (
        cli_main(
            [
                "score",
                "--data-dir",
                str(work_data),
                "--lens",
                "sovereignty",
                "--include-signals",
                "--json",
            ]
        )
        == 0
    )
    score_active = json.loads(capsys.readouterr().out)
    assert len(score_active["attributions"]) < initial_total + 1

    assert (
        cli_main(
            [
                "score",
                "--data-dir",
                str(work_data),
                "--lens",
                "sovereignty",
                "--include-signals",
                "--include-inactive",
                "--json",
            ]
        )
        == 0
    )
    score_all = json.loads(capsys.readouterr().out)
    assert len(score_all["attributions"]) == initial_total + 1

    web_out = tmp_path / "web" / "data.json"
    profiles_out = tmp_path / "web" / "profiles.json"
    assert (
        cli_main(
            [
                "export-web",
                "--data-dir",
                str(work_data),
                "--out",
                str(web_out),
                "--json",
            ]
        )
        == 0
    )
    exp_out = json.loads(capsys.readouterr().out)
    assert exp_out["record_count"] == initial_total + 1
    assert web_out.exists()
    assert profiles_out.exists()
    exported_bundle = json.loads(web_out.read_text(encoding="utf-8"))
    profiles_bundle = json.loads(profiles_out.read_text(encoding="utf-8"))
    assert "profiles" not in exported_bundle
    assert exported_bundle["profile_count"] >= 50
    assert len(profiles_bundle["profiles"]) == exported_bundle["profile_count"]
