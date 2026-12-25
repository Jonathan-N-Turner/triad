"""Tests for data/ ledger validation, X Scout JSONL ingestion, and CLI commands."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest

from engine.cli import main as cli_main
from engine.ledger import (
    compute_dataset_digest,
    export_web_bundle,
    is_default_active,
    lens_to_config,
    load_all_records,
    load_lenses,
    load_profiles,
    record_to_input,
)
from engine.math_core import project_portfolio
from engine.schemas import InstrumentRecord, x_status_id_from_url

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


V2_READ_DATE = "2026-12-24"


def test_global_vs_us_fed_capacity_cliff_separation() -> None:
    """With calibrated Stage 4.5, Global stays safely above c_bar while US-FED crosses the cliff."""
    records = [r for r in load_all_records(DATA_DIR) if is_default_active(r)]
    lens = lens_to_config(load_lenses(DATA_DIR / "lenses.json")[0])
    global_off = project_portfolio([record_to_input(r) for r in records], lens, ratchet_enabled=False)
    assert global_off.ratchet.capacity_c > global_off.ratchet.c_bar + 0.2
    assert global_off.ratchet.cliff_active is False

    us_fed = [record_to_input(r) for r in records if r.jurisdiction == "US-FED"]
    us_off = project_portfolio(us_fed, lens, ratchet_enabled=False)
    us_on = project_portfolio(us_fed, lens, ratchet_enabled=True)
    assert us_off.ratchet.capacity_c < us_off.ratchet.c_bar
    assert us_on.ratchet.cliff_active is True
    assert us_on.final.p_doom > us_off.final.p_doom + 0.05
    assert us_on.final.p_abundance <= us_off.final.p_abundance


def test_v2_ingest_counts_and_data_hygiene() -> None:
    records = load_all_records(DATA_DIR)
    new = [r for r in records if r.date_read == V2_READ_DATE]
    posts = [r for r in new if r.id.startswith("x_")]
    pzoo = {
        "kulveit_icml2025_gradual_disempowerment",
        "anthropic_econ_policy_compute_token_tax",
        "policy_myopia_capacity_cascade_2026",
        "openai_public_wealth_fund_robot_tax_2026",
        "amodei_ai_tax_ubi_2026",
        "us_hr10180_self_improving_ai_monitoring",
        "mccoy_openai_resignation_pzoo",
    }
    bills = [r for r in new if r.tier.value == "proposed_bill" and r.id not in pzoo]
    assert (len(records), len(new)) == (137, 41)
    assert pzoo <= {r.id for r in new}
    assert (len(posts), len(bills)) == (26, 8)
    assert all(r.tier.value == "actor_signal" and r.x_status_id for r in posts)

    assert len({r.id for r in records}) == len(records)
    status_ids = [r.x_status_id for r in records if r.x_status_id]
    assert len(set(status_ids)) == len(status_ids)
    all_ids = {r.id for r in records}
    for rec in records:
        assert rec.source_url.startswith("https://"), rec.id
        assert rec.section_or_quote.strip(), rec.id
        assert rec.date_read and rec.source_channel, rec.id
        assert rec.date <= rec.date_read, rec.id
        if rec.superseded_by is not None:
            assert rec.superseded_by in all_ids, f"{rec.id} superseded_by unknown id {rec.superseded_by}"

    # An X-sourced row with no status id must be one of two older rows sharing another row's post.
    shared = {r.id for r in records if x_status_id_from_url(r.source_url) and not r.x_status_id}
    assert shared == {"x_domingos_porwell_2026_12_11", "x_open_weights_tradeoff_2026_12_11"}

    # CA EO N-16-26 was already in the ledger and must stay a single row.
    eo = [r.id for r in records if "N-16-26" in f"{r.title} {r.source_url} {r.section_or_quote}"]
    assert eo == ["ca_eo_n_16_26_rsi_shutdown_preparation"]


def test_v2_profiles_are_sourced_and_unique() -> None:
    raw = json.loads(
        (DATA_DIR / "profiles" / "profiles-congress-2026-12-24.json").read_text(encoding="utf-8")
    )
    profiles, _ = load_profiles(DATA_DIR)
    by_id = {p["id"]: p for p in profiles}
    assert len(raw["profiles"]) == 26
    assert len(profiles) == len(by_id) == 76
    # The 27th lawmaker already had a profile, which was updated in place.
    updated = [*(p["id"] for p in raw["profiles"]), "scott_wiener"]
    for pid in updated:
        fresh = [q for q in by_id[pid]["quotes"] if q.get("date_read") == V2_READ_DATE]
        assert fresh, pid
    assert "Congressman-elect" in by_id["scott_wiener"]["name"]
    for profile in profiles:
        assert profile["quotes"], profile["id"]
        for quote in profile["quotes"]:
            assert quote["text"].strip() and quote["url"].startswith("https://"), profile["id"]


def test_committed_web_bundle_is_current_and_deterministic(tmp_path: Path) -> None:
    records = load_all_records(DATA_DIR)
    first = export_web_bundle(DATA_DIR, tmp_path / "a" / "data.json")
    export_web_bundle(DATA_DIR, tmp_path / "b" / "data.json")
    for name in ("data.json", "profiles.json"):
        built = (tmp_path / "a" / name).read_bytes()
        assert built == (tmp_path / "b" / name).read_bytes()
        assert built == (REPO_ROOT / "web" / name).read_bytes(), f"Run triad export-web ({name})"
    assert first["dataset_sha256"] == compute_dataset_digest(records)
    assert first["updated_at"] == V2_READ_DATE
    assert first["record_count"] == 137


def test_x_status_id_rules(tmp_path: Path) -> None:
    base = {
        "id": "post_one",
        "date": "2026-12-20",
        "title": "Test post",
        "tier": "actor_signal",
        "jurisdiction": "US-FED",
        "actors": ["Someone"],
        "source_url": "https://x.com/someone/status/123",
        "section_or_quote": "A short quote.",
        "mechanisms": ["safety_eval_transparency"],
        "falsifiable_12m_indicator": "Something measurable happens.",
        "source_channel": "x_post",
        "date_read": "2026-12-24",
        "x_status_id": "123",
    }
    InstrumentRecord.model_validate(base)
    with pytest.raises(ValueError, match="must match"):
        InstrumentRecord.model_validate({**base, "x_status_id": "999"})
    with pytest.raises(ValueError, match="source_channel"):
        InstrumentRecord.model_validate({**base, "source_channel": "paper"})

    signals = tmp_path / "signals"
    signals.mkdir()
    rows = [base, {**base, "id": "post_two"}]
    (signals / "drop.jsonl").write_text("\n".join(json.dumps(r) for r in rows), encoding="utf-8")
    with pytest.raises(ValueError, match="Duplicate x_status_id"):
        load_all_records(tmp_path)


def test_cli_score_ratchet_flag(capsys: pytest.CaptureFixture[str]) -> None:
    args = ["score", "--data-dir", str(DATA_DIR), "--include-signals", "--json"]
    assert cli_main(args) == 0
    off = json.loads(capsys.readouterr().out)
    assert cli_main([*args, "--ratchet"]) == 0
    on = json.loads(capsys.readouterr().out)
    assert off["ratchet"]["enabled"] is False
    assert on["ratchet"]["enabled"] is True
    assert on["ratchet"]["capacity_c"] == off["ratchet"]["capacity_c"]
