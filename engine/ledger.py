"""Data ledger loader, X Scout JSONL validator, and split web bundle exporter."""

from __future__ import annotations

import hashlib
import json
from dataclasses import asdict
from pathlib import Path
from typing import Any

from engine.math_core import (
    MECHANISM_BASE_WEIGHTS,
    SIMPLEX_DAMPENING_CAP,
    TIER_MULTIPLIERS,
    InstrumentInput,
    LensConfig,
    project_portfolio,
)
from engine.schemas import InstrumentRecord, RecordStatus, WorldviewLensModel

SCHEMA_VERSION = "0.4.0"


def is_default_active(record: InstrumentRecord) -> bool:
    """Return True if a record belongs in the default live real-world portfolio."""
    return record.status == RecordStatus.ACTIVE and record.notes != "opt_in_benchmark"


def load_lenses(path: str | Path) -> list[WorldviewLensModel]:
    """Load and validate worldview lens definitions from JSON."""
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(raw, list) or not raw:
        raise ValueError(f"Expected non-empty JSON list of lenses in {path}")
    return [WorldviewLensModel.model_validate(item) for item in raw]


def lens_to_config(model: WorldviewLensModel) -> LensConfig:
    """Convert a validated Pydantic WorldviewLensModel to pure-stdlib LensConfig."""
    return LensConfig(
        id=model.id,
        name=model.name,
        prior_orwell=model.prior_orwell,
        prior_doom=model.prior_doom,
        prior_abundance=model.prior_abundance,
        prior_stasis=model.prior_stasis,
        half_life_years=model.half_life_years,
        gated_transfer_beta=model.gated_transfer_beta,
        scale_orwell=model.scale_orwell,
        scale_doom=model.scale_doom,
        scale_abundance=model.scale_abundance,
        coupling_oo=model.coupling_oo,
        coupling_od=model.coupling_od,
        coupling_oa=model.coupling_oa,
        coupling_do=model.coupling_do,
        coupling_dd=model.coupling_dd,
        coupling_da=model.coupling_da,
        coupling_ao=model.coupling_ao,
        coupling_ad=model.coupling_ad,
        coupling_aa=model.coupling_aa,
        log_odds_gain=model.log_odds_gain,
        ratchet_enabled=model.ratchet_enabled,
        c_bar=model.c_bar,
        ratchet_kappa=model.ratchet_kappa,
        ratchet_eta=model.ratchet_eta,
        ratchet_tau=model.ratchet_tau,
        capacity_k=model.capacity_k,
        capacity_m0=model.capacity_m0,
    )


def record_to_input(record: InstrumentRecord) -> InstrumentInput:
    """Convert a validated Pydantic InstrumentRecord to pure-stdlib InstrumentInput."""
    return InstrumentInput(
        id=record.id,
        date=record.date,
        tier=record.tier.value,
        mechanisms=tuple(m.value for m in record.mechanisms),
        horizon_years=record.horizon_years,
        gating_index=record.gating_index,
        delivery_reliability=record.delivery_reliability,
        effect_scale=record.effect_scale,
    )


def load_jsonl_file(path: str | Path) -> list[InstrumentRecord]:
    """Parse and strictly validate every JSONL line in ``path``."""
    target = Path(path)
    if not target.exists():
        return []
    records: list[InstrumentRecord] = []
    with target.open("r", encoding="utf-8") as handle:
        for line_no, raw_line in enumerate(handle, start=1):
            stripped = raw_line.strip()
            if not stripped or stripped.startswith("#"):
                continue
            try:
                records.append(InstrumentRecord.model_validate_json(stripped))
            except Exception as exc:
                raise ValueError(f"{target}:{line_no}: invalid InstrumentRecord: {exc}") from exc
    return records


def discover_jsonl_files(data_dir: str | Path) -> list[Path]:
    """Discover all fuel JSONL files across data/instruments and data/signals."""
    root = Path(data_dir)
    files: list[Path] = []
    for candidate in (root / "instruments.jsonl", root / "signals.jsonl"):
        if candidate.exists():
            files.append(candidate)
    for subdir_name in ("instruments", "signals"):
        subdir = root / subdir_name
        if subdir.is_dir():
            files.extend(sorted(subdir.glob("*.jsonl")))
    return files


def load_all_records(data_dir: str | Path) -> list[InstrumentRecord]:
    """Load, validate, and deduplicate all fuel records from ``data_dir``."""
    seen: dict[str, Path] = {}
    seen_status: dict[str, str] = {}
    records: list[InstrumentRecord] = []
    for file_path in discover_jsonl_files(data_dir):
        for rec in load_jsonl_file(file_path):
            if rec.id in seen:
                raise ValueError(
                    f"Duplicate instrument id '{rec.id}' in {file_path} "
                    f"(already defined in {seen[rec.id]})."
                )
            if rec.x_status_id is not None:
                if rec.x_status_id in seen_status:
                    raise ValueError(
                        f"Duplicate x_status_id '{rec.x_status_id}' on '{rec.id}' in {file_path} "
                        f"(already used by '{seen_status[rec.x_status_id]}')."
                    )
                seen_status[rec.x_status_id] = rec.id
            seen[rec.id] = file_path
            records.append(rec)
    records.sort(key=lambda r: (r.date, r.id))
    return records


def compute_dataset_digest(records: list[InstrumentRecord]) -> str:
    """Compute a deterministic SHA-256 content digest across all loaded records."""
    canonical = "\n".join(
        json.dumps(r.model_dump(mode="json"), sort_keys=True, separators=(",", ":"))
        for r in records
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def compute_updated_at(records: list[InstrumentRecord]) -> str | None:
    """Return the latest source read date in the ledger (deterministic; never the wall clock)."""
    return max((r.date_read for r in records if r.date_read is not None), default=None)


def load_profiles(data_dir: str | Path) -> tuple[list[dict[str, Any]], str]:
    """Load and deduplicate actor/company profile JSON files from ``data/profiles/``."""
    profiles_dir = Path(data_dir) / "profiles"
    if not profiles_dir.is_dir():
        return [], ""

    seen: set[str] = set()
    profiles: list[dict[str, Any]] = []
    notes: list[str] = []

    for file_path in sorted(profiles_dir.glob("*.json")):
        raw = json.loads(file_path.read_text(encoding="utf-8"))
        if isinstance(raw, dict):
            file_note = raw.get("note")
            if isinstance(file_note, str) and file_note.strip() and file_note.strip() not in notes:
                notes.append(file_note.strip())
            items = raw.get("profiles", [])
        elif isinstance(raw, list):
            items = raw
        else:
            raise ValueError(f"{file_path}: expected JSON object with 'profiles' list or JSON array")

        if not isinstance(items, list):
            raise ValueError(f"{file_path}: 'profiles' must be a JSON array")

        for item in items:
            if not isinstance(item, dict) or not isinstance(item.get("id"), str):
                raise ValueError(f"{file_path}: each profile entry must be an object with string 'id'")
            pid = item["id"]
            if pid in seen:
                continue
            seen.add(pid)
            profiles.append(item)

    return profiles, " ".join(notes)


def export_web_bundle(
    data_dir: str | Path,
    output_path: str | Path,
    profiles_output_path: str | Path | None = None,
) -> dict[str, Any]:
    """Compile lean core web/data.json plus split web/profiles.json for fast page loads."""
    root = Path(data_dir)
    lenses = load_lenses(root / "lenses.json")
    records = load_all_records(root)
    profiles, profiles_note = load_profiles(root)
    digest = compute_dataset_digest(records)
    updated_at = compute_updated_at(records)

    default_inputs = [record_to_input(r) for r in records if is_default_active(r)]
    default_lens = lens_to_config(lenses[0])
    default_portfolio = project_portfolio(default_inputs, default_lens)

    bundle: dict[str, Any] = {
        "schema_version": SCHEMA_VERSION,
        "dataset_sha256": digest,
        "updated_at": updated_at,
        "record_count": len(records),
        "active_default_count": len(default_inputs),
        "profile_count": len(profiles),
        "profiles_note": profiles_note,
        "simplex_dampening_cap": SIMPLEX_DAMPENING_CAP,
        "mechanism_weights": {
            code: {"o": w[0], "d": w[1], "a": w[2]}
            for code, w in MECHANISM_BASE_WEIGHTS.items()
        },
        "tier_multipliers": dict(TIER_MULTIPLIERS),
        "lenses": [lens.model_dump(mode="json") for lens in lenses],
        "records": [rec.model_dump(mode="json") for rec in records],
        "reference_balanced_final": asdict(default_portfolio.final),
    }

    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(bundle, indent=2) + "\n", encoding="utf-8")

    prof_out = Path(profiles_output_path) if profiles_output_path else (out.parent / "profiles.json")
    prof_out.parent.mkdir(parents=True, exist_ok=True)
    prof_payload = {
        "schema_version": SCHEMA_VERSION,
        "updated_at": updated_at,
        "profile_count": len(profiles),
        "profiles_note": profiles_note,
        "profiles": profiles,
    }
    prof_out.write_text(json.dumps(prof_payload, indent=2) + "\n", encoding="utf-8")
    return bundle
