"""Build idempotent seed SQL for the triad_v2 Postgres schema from the canonical data/ ledger.

    python -m engine.neon_seed                  # dry run: validate and print row counts
    python -m engine.neon_seed --sql            # print the seed SQL
    python -m engine.neon_seed --out seed.sql   # write the seed SQL to a file
    python -m engine.neon_seed --apply          # run it against DATABASE_URL (needs psycopg)

Output depends only on data/, so the same ledger always gives the same SQL. Apply
migrations/001_triad_v2_neon.sql first. --apply refuses a neon.tech host unless
--allow-live-neon is also passed.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib
import json
import os
import re
import sys
import uuid
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from engine.ledger import (
    SCHEMA_VERSION,
    compute_dataset_digest,
    compute_updated_at,
    is_default_active,
    lens_to_config,
    load_all_records,
    load_lenses,
    record_to_input,
)
from engine.math_core import (
    MECHANISM_BASE_WEIGHTS,
    MECHANISM_CAPACITY_ROLES,
    local_field_metrics,
    project_portfolio,
)

SCHEMA = "triad_v2"
SEED_ACTOR = "engine.neon_seed"
_UUID_NAMESPACE = uuid.uuid5(uuid.NAMESPACE_URL, "https://github.com/Jonathan-N-Turner/triad")
_V2_MECHANISMS = frozenset({"fiscal_tax_base_untethering", "human_review_erosion_rsi"})

# code -> (label, description). Labels match MECHANISM_LABELS in web/engine.js.
MECHANISM_TEXT: dict[str, tuple[str, str]] = {
    "mandatory_id_kyc": ("Mandatory ID / KYC", "Users must prove identity or age to get access."),
    "central_licensing_gate": (
        "Central Licensing Gate",
        "A central authority must approve, or can halt, an AI model or service.",
    ),
    "open_weight_restriction": (
        "Open-Weight Restriction",
        "Limits on publishing or using downloadable model weights.",
    ),
    "open_weight_release": ("Open-Weight Release", "Model weights are published for download."),
    "compute_reporting_threshold": (
        "Compute Reporting",
        "Reporting duties triggered by training compute or cluster size.",
    ),
    "state_patchwork_preemption": (
        "Federal Preemption",
        "National rules displace differing state AI laws.",
    ),
    "energy_permitting_expansion": (
        "Energy & Grid Permitting",
        "Faster or larger build-out of power and data centers.",
    ),
    "conditional_benefit_gating": (
        "Conditional Benefit Gating",
        "Benefits depend on meeting conditions set by a central provider.",
    ),
    "safety_eval_transparency": (
        "Safety Eval Transparency",
        "Safety testing, disclosure, or incident reporting duties.",
    ),
    "local_hardware_capability": (
        "Local Hardware Capability",
        "Capable models can run on hardware the user owns.",
    ),
    "export_compute_control": ("Compute Export Control", "Limits on exporting advanced compute."),
    "liability_safe_harbor": (
        "Liability Safe Harbor",
        "Reduced legal exposure or rules for AI developers.",
    ),
    "anti_surveillance_sovereignty": (
        "Anti-Surveillance & Sovereignty",
        "Protections for privacy, encryption, or freedom from surveillance.",
    ),
    "autonomous_frontier_capability": (
        "Autonomous Frontier Capability",
        "Evidence of more autonomous or dangerous frontier capability.",
    ),
    "frontier_compute_monoculture": (
        "Frontier Compute Monoculture",
        "Dependence on a few providers of frontier AI, compute, or infrastructure.",
    ),
    "fiscal_tax_base_untethering": (
        "Fiscal Tax-Base Untethering",
        "Public revenue or household income shifts from human labor and ownership to "
        "centralized AI-profit or compute taxes that fund dependent transfers.",
    ),
    "human_review_erosion_rsi": (
        "Human Review Erosion (RSI)",
        "Human review is reduced or removed inside frontier AI R&D or recursive "
        "self-improvement loops.",
    ),
}

_ENTITY_TYPES = {
    "person": "person",
    "company": "company",
    "lawmaker": "government",
    "official": "government",
    "coalition": "coalition",
    "advocacy": "institution",
}


class Raw(str):
    """SQL text emitted as-is instead of as a quoted literal."""


def _canonical(value: Any) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _text(value: str) -> str:
    if "\x00" in value:
        raise ValueError("NUL characters cannot be stored in Postgres text")
    return "'" + value.replace("'", "''") + "'"


def sql_literal(value: Any) -> str:
    """Render a Python value as a Postgres literal (standard_conforming_strings = on)."""
    if value is None:
        return "NULL"
    if isinstance(value, Raw):
        return str(value)
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, (int, float)):
        return repr(value)
    if isinstance(value, str):
        return _text(value)
    if isinstance(value, list):
        return "ARRAY[" + ", ".join(_text(str(v)) for v in value) + "]::text[]"
    if isinstance(value, dict):
        return _text(_canonical(value)) + "::jsonb"
    raise TypeError(f"Unsupported SQL value type: {type(value).__name__}")


def _upsert(
    table: str, row: dict[str, Any], key: str, *, update: bool = True, touch: bool = False
) -> str:
    cols = list(row)
    head = (
        f"INSERT INTO {SCHEMA}.{table} ({', '.join(cols)})\n"
        f"VALUES ({', '.join(sql_literal(row[c]) for c in cols)})\n"
        f"ON CONFLICT ({key}) DO "
    )
    if not update:
        return head + "NOTHING;"
    rest = [c for c in cols if c != key]
    sets = [f"{c} = EXCLUDED.{c}" for c in rest]
    if touch:
        sets.append("updated_at = now()")
    current = ", ".join(f"{table}.{c}" for c in rest)
    incoming = ", ".join(f"EXCLUDED.{c}" for c in rest)
    return head + (
        f"UPDATE SET {', '.join(sets)}\nWHERE ROW({current}) IS DISTINCT FROM ROW({incoming});"
    )


def _audit(action: str, table: str, target_id: str, payload: Any) -> str:
    # Logs only when the payload differs from the last one logged for this row.
    digest = _sha256(_canonical(payload))
    return (
        f"INSERT INTO {SCHEMA}.ingest_audit_log "
        "(actor, action, target_table, target_id, payload_sha256, diff_json)\n"
        f"SELECT {_text(SEED_ACTOR)}, {_text(action)}, {_text(table)}, {_text(target_id)}, "
        f"{_text(digest)}, {sql_literal({'after': payload})}\n"
        f"WHERE (SELECT payload_sha256 FROM {SCHEMA}.ingest_audit_log\n"
        f"       WHERE target_table = {_text(table)} AND target_id = {_text(target_id)}\n"
        f"       ORDER BY seq DESC LIMIT 1) IS DISTINCT FROM {_text(digest)};"
    )


def _editorial_lean(lean_estimate: str | None) -> str | None:
    match = re.match(r"(Orwell|Doom|Abundance|Mixed)\b", lean_estimate or "")
    if match is None:
        return None
    return "Balanced" if match.group(1) == "Mixed" else match.group(1)


def _load_profile_rows(data_dir: Path) -> list[tuple[dict[str, Any], str | None]]:
    """Return (profile, file created date), keeping the first copy of an id like the exporter."""
    seen: set[str] = set()
    out: list[tuple[dict[str, Any], str | None]] = []
    for path in sorted((data_dir / "profiles").glob("*.json")):
        raw = json.loads(path.read_text(encoding="utf-8"))
        items = raw.get("profiles", []) if isinstance(raw, dict) else raw
        created = raw.get("created") if isinstance(raw, dict) else None
        for item in items:
            if item["id"] not in seen:
                seen.add(item["id"])
                out.append((item, created))
    return out


def build_seed(
    data_dir: str | Path, *, js_parity_verified: bool = False
) -> tuple[str, dict[str, Any]]:
    """Validate the ledger and return (seed SQL, summary)."""
    root = Path(data_dir)
    lenses = load_lenses(root / "lenses.json")
    records = load_all_records(root)
    if not records:
        raise ValueError(f"No records found in {root}")

    unsourced = [r.id for r in records if r.date_read is None or r.source_channel is None]
    if unsourced:
        raise ValueError(f"Records missing date_read or source_channel: {', '.join(unsourced)}")
    missing_text = set(MECHANISM_BASE_WEIGHTS) ^ set(MECHANISM_TEXT)
    if missing_text:
        raise ValueError(f"MECHANISM_TEXT is out of sync for: {', '.join(sorted(missing_text))}")

    digest = compute_dataset_digest(records)
    active = [r for r in records if is_default_active(r)]
    statements: list[str] = []
    counts = dict.fromkeys(
        (
            "mechanisms",
            "lenses",
            "instruments",
            "instrument_mechanisms",
            "player_profiles",
            "player_quotes",
            "ledger_snapshots",
            "attribution_runs",
        ),
        0,
    )

    def add(table: str, sql: str) -> None:
        statements.append(sql)
        counts[table] += 1

    for code, (w_o, w_d, w_a) in MECHANISM_BASE_WEIGHTS.items():
        label, description = MECHANISM_TEXT[code]
        row: dict[str, Any] = {
            "code": code,
            "label": label,
            "base_w_o": w_o,
            "base_w_d": w_d,
            "base_w_a": w_a,
            "capacity_role": MECHANISM_CAPACITY_ROLES.get(code, "neutral"),
            "description": description,
            "added_in_version": "0.4.0" if code in _V2_MECHANISMS else "0.3.0",
        }
        add("mechanisms", _upsert("mechanisms", row, "code"))
        statements.append(_audit("calibrate", "mechanisms", code, row))

    for lens in lenses:
        dumped = lens.model_dump(mode="json")
        row = {k: v for k, v in dumped.items() if not k.startswith("coupling_")}
        row["coupling_matrix"] = {
            k.removeprefix("coupling_"): v for k, v in dumped.items() if k.startswith("coupling_")
        }
        add("lenses", _upsert("lenses", row, "id"))
        statements.append(_audit("calibrate", "lenses", lens.id, row))

    for rec in records:
        payload = rec.model_dump(mode="json")
        row = {k: v for k, v in payload.items() if k not in ("date", "mechanisms")}
        row["event_date"] = rec.date
        add("instruments", _upsert("instruments", row, "id", touch=True))
        codes = list(dict.fromkeys(m.value for m in rec.mechanisms))
        statements.append(
            f"DELETE FROM {SCHEMA}.instrument_mechanisms WHERE instrument_id = {_text(rec.id)}\n"
            f"  AND mechanism_code <> ALL ({sql_literal(codes)});"
        )
        for code in codes:
            add(
                "instrument_mechanisms",
                _upsert(
                    "instrument_mechanisms",
                    {"instrument_id": rec.id, "mechanism_code": code},
                    "instrument_id, mechanism_code",
                    update=False,
                ),
            )
        statements.append(_audit("ingest", "instruments", rec.id, payload))

    by_status = {r.x_status_id: r.id for r in records if r.x_status_id is not None}
    for profile, created in _load_profile_rows(root):
        links = profile.get("links") or {}
        handle = re.match(r"https://x\.com/([A-Za-z0-9_]+)/?$", links.get("x", ""))
        lean = profile.get("lean_estimate")
        row = {
            "id": profile["id"],
            "display_name": profile["name"],
            "entity_type": _ENTITY_TYPES[profile["type"]],
            "handle_x": handle.group(1) if handle else None,
            "summary": profile.get("summary"),
            "profile_type": profile["type"],
            "profile_group": profile["group"],
            "jurisdiction": profile.get("jurisdiction"),
            "role": profile.get("role"),
            "role_source": profile.get("role_source"),
            "lean_estimate": lean,
            "links": links,
            "notes": profile.get("notes"),
        }
        add("player_profiles", _upsert("player_profiles", row, "id"))
        for quote in profile["quotes"]:
            date_read = quote.get("date_read") or created
            if not date_read:
                raise ValueError(f"Profile '{profile['id']}' has a quote with no date_read")
            status = re.search(r"/status/(\d+)", quote["url"])
            key = _canonical([profile["id"], quote["url"], quote["text"]])
            quote_row = {
                "id": str(uuid.uuid5(_UUID_NAMESPACE, key)),
                "player_id": profile["id"],
                "quote_date": (
                    quote["date"] if re.fullmatch(r"\d{4}-\d{2}-\d{2}", quote["date"]) else None
                ),
                "quote_date_text": quote["date"],
                "verbatim_quote": quote["text"],
                "source_url": quote["url"],
                "evidence_label": quote["label"],
                "is_excerpt": bool(quote.get("excerpt", False)),
                "editorial_lean": _editorial_lean(lean),
                "linked_instrument_id": by_status.get(status.group(1)) if status else None,
                "date_read": date_read,
            }
            add("player_quotes", _upsert("player_quotes", quote_row, "id"))
        statements.append(_audit("ingest", "player_profiles", profile["id"], profile))

    add(
        "ledger_snapshots",
        _upsert(
            "ledger_snapshots",
            {
                "dataset_sha256": digest,
                "data_updated_at": compute_updated_at(records),
                "active_count": len(active),
                "total_count": len(records),
                "canonical_json": {"records": [r.model_dump(mode="json") for r in records]},
                "python_engine_version": SCHEMA_VERSION,
                "js_parity_verified": js_parity_verified,
            },
            "dataset_sha256",
            update=False,
        ),
    )

    inputs = [record_to_input(r) for r in active]
    for lens in lenses:
        config = lens_to_config(lens)
        for ratchet_on in (False, True):
            result = project_portfolio(inputs, config, ratchet_enabled=ratchet_on)
            final = result.final
            values = {
                "snapshot_sha256": digest,
                "lens_id": lens.id,
                "ratchet_enabled": ratchet_on,
                "capacity_index_c": result.ratchet.capacity_c,
                "phi_zoo": result.ratchet.phi_zoo,
                "p_orwell": final.p_orwell,
                "p_doom": final.p_doom,
                "p_abundance": final.p_abundance,
                "p_stasis": final.p_stasis,
                "regime_z": local_field_metrics(final, config).elevation,
            }
            run_key = _canonical([digest, lens.model_dump(mode="json"), ratchet_on, SCHEMA_VERSION])
            row = {"id": str(uuid.uuid5(_UUID_NAMESPACE, run_key)), **values}
            add("attribution_runs", _upsert("attribution_runs", row, "id", update=False))

    header = [
        f"-- Generated by engine.neon_seed from ledger sha256 {digest}. Do not edit by hand.",
        "BEGIN;",
        "SET LOCAL standard_conforming_strings = on;",
    ]
    sql = "\n".join([*header, *statements, "COMMIT;"]) + "\n"
    summary: dict[str, Any] = {
        "dataset_sha256": digest,
        "updated_at": compute_updated_at(records),
        "rows": counts,
        "seed_sql_sha256": _sha256(sql),
    }
    return sql, summary


def check_web_bundle(web_dir: str | Path, summary: dict[str, Any]) -> None:
    """Raise if web/data.json or web/profiles.json was not rebuilt from the same ledger."""
    data = json.loads((Path(web_dir) / "data.json").read_text(encoding="utf-8"))
    profiles = json.loads((Path(web_dir) / "profiles.json").read_text(encoding="utf-8"))
    if (
        data["dataset_sha256"] != summary["dataset_sha256"]
        or profiles["profile_count"] != summary["rows"]["player_profiles"]
    ):
        raise ValueError(f"{web_dir} does not match the ledger. Run: triad export-web")


def apply_sql(sql: str, *, allow_live_neon: bool) -> None:
    """Execute the seed against DATABASE_URL. The URL is never printed."""
    url = os.environ.get("DATABASE_URL", "")
    if not url:
        raise ValueError("DATABASE_URL is not set")
    if "neon.tech" in url.lower() and not allow_live_neon:
        raise ValueError("DATABASE_URL points at Neon. Pass --allow-live-neon to write to it.")
    try:
        psycopg: Any = importlib.import_module("psycopg")
    except ImportError as exc:
        raise ValueError("--apply needs psycopg: pip install 'psycopg[binary]'") from exc
    with psycopg.connect(url, autocommit=True) as conn:
        conn.execute(sql)


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m engine.neon_seed",
        description="Build or apply the triad_v2 seed. With no mode flag this is a dry run.",
    )
    parser.add_argument("--data-dir", default="data")
    parser.add_argument("--web-dir", default="web", help="Bundle to check against the ledger.")
    parser.add_argument(
        "--parity-verified",
        action="store_true",
        help="Record that the JS/Python parity test passed for this ledger.",
    )
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="Validate and print counts (default).")
    mode.add_argument("--sql", action="store_true", help="Print the seed SQL.")
    mode.add_argument("--out", help="Write the seed SQL to this file.")
    mode.add_argument("--apply", action="store_true", help="Execute against DATABASE_URL.")
    parser.add_argument("--allow-live-neon", action="store_true")
    args = parser.parse_args(argv)

    try:
        sql, summary = build_seed(args.data_dir, js_parity_verified=args.parity_verified)
        check_web_bundle(args.web_dir, summary)
        if args.sql:
            sys.stdout.write(sql)
            return 0
        if args.out:
            Path(args.out).write_text(sql, encoding="utf-8")
        if args.apply:
            apply_sql(sql, allow_live_neon=args.allow_live_neon)
    except (ValueError, KeyError, FileNotFoundError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2
    print(json.dumps({"applied": bool(args.apply), **summary}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
