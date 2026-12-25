"""CLI for triad: validate X Scout fuel, score trajectories, and build web/data.json."""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import asdict
from pathlib import Path

from engine.ledger import (
    compute_dataset_digest,
    compute_updated_at,
    export_web_bundle,
    is_default_active,
    lens_to_config,
    load_all_records,
    load_jsonl_file,
    load_lenses,
    record_to_input,
)
from engine.math_core import project_portfolio


def _cmd_validate(args: argparse.Namespace) -> int:
    data_dir = Path(args.data_dir)
    lenses = load_lenses(data_dir / "lenses.json")
    records = load_all_records(data_dir)
    digest = compute_dataset_digest(records)

    hard_count = sum(1 for r in records if r.tier.value != "actor_signal")
    signal_count = sum(1 for r in records if r.tier.value == "actor_signal")

    payload = {
        "valid": True,
        "lenses": len(lenses),
        "total_records": len(records),
        "hard_instruments": hard_count,
        "actor_signals": signal_count,
        "x_status_ids": sum(1 for r in records if r.x_status_id is not None),
        "missing_date_read": sum(1 for r in records if r.date_read is None),
        "missing_source_channel": sum(1 for r in records if r.source_channel is None),
        "updated_at": compute_updated_at(records),
        "dataset_sha256": digest,
    }
    if args.json:
        print(json.dumps(payload, indent=2))
    else:
        print(
            f"VALID: {len(records)} records ({hard_count} hard instruments, "
            f"{signal_count} actor signals), {len(lenses)} lenses, sha256={digest[:16]}..."
        )
    return 0


def _cmd_ingest(args: argparse.Namespace) -> int:
    source = Path(args.file)
    dest_dir = Path(args.data_dir) / ("signals" if args.as_signals else "instruments")
    dest_dir.mkdir(parents=True, exist_ok=True)

    incoming = load_jsonl_file(source)
    if not incoming:
        print(f"No records found in {source}.", file=sys.stderr)
        return 2

    existing_ids = {r.id for r in load_all_records(args.data_dir)}
    added: list[str] = []
    skipped: list[str] = []
    target_file = dest_dir / (args.name or source.name)

    with target_file.open("a", encoding="utf-8") as handle:
        for rec in incoming:
            if rec.id in existing_ids:
                skipped.append(rec.id)
                continue
            handle.write(rec.model_dump_json() + "\n")
            existing_ids.add(rec.id)
            added.append(rec.id)

    payload = {
        "target_file": str(target_file),
        "added": len(added),
        "skipped_duplicates": len(skipped),
        "added_ids": added,
    }
    if args.json:
        print(json.dumps(payload, indent=2))
    else:
        print(
            f"Ingested {len(added)} records into {target_file} "
            f"(skipped {len(skipped)} duplicate IDs)."
        )
    return 0


def _cmd_score(args: argparse.Namespace) -> int:
    data_dir = Path(args.data_dir)
    lenses = {lens.id: lens for lens in load_lenses(data_dir / "lenses.json")}
    if args.lens not in lenses:
        print(
            f"Unknown lens '{args.lens}'. Available: {', '.join(sorted(lenses))}",
            file=sys.stderr,
        )
        return 2

    records = load_all_records(data_dir)
    if not args.include_inactive:
        records = [r for r in records if is_default_active(r)]
    if not args.include_signals:
        records = [r for r in records if r.tier.value != "actor_signal"]

    lens_cfg = lens_to_config(lenses[args.lens])
    portfolio = project_portfolio(
        [record_to_input(r) for r in records],
        lens=lens_cfg,
        assume_enacted=args.assume_enacted,
        enable_coupling=not args.no_coupling,
        ratchet_enabled=True if args.ratchet else None,
    )

    if args.json:
        print(json.dumps(asdict(portfolio), indent=2))
    else:
        f = portfolio.final
        print(f"Lens: {lens_cfg.name} ({len(records)} active records)")
        print(
            f"  p(Orwell)    = {f.p_orwell * 100:5.1f}%  (cum w_O = {f.cumulative_w_o:+.3f})"
        )
        print(
            f"  p(doom)      = {f.p_doom * 100:5.1f}%  (cum w_D = {f.cumulative_w_d:+.3f})"
        )
        print(
            f"  p(Abundance) = {f.p_abundance * 100:5.1f}%  (cum w_A = {f.cumulative_w_a:+.3f})"
        )
        print(f"  p(Stasis)    = {f.p_stasis * 100:5.1f}%  | Dominant: {f.dominant_pole}")
        z = portfolio.ratchet
        print(
            f"  Capacity C   = {z.capacity_c:.3f} (c_bar {z.c_bar:.2f})  | Zoo-Cliff Ratchet: "
            f"{'on' if z.enabled else 'off'}, cliff {'active' if z.cliff_active else 'inactive'}"
        )
    return 0


def _cmd_export_web(args: argparse.Namespace) -> int:
    bundle = export_web_bundle(args.data_dir, args.out)
    if args.json:
        print(
            json.dumps(
                {
                    "output": args.out,
                    "record_count": bundle["record_count"],
                    "active_default_count": bundle["active_default_count"],
                    "profile_count": bundle["profile_count"],
                    "dataset_sha256": bundle["dataset_sha256"],
                },
                indent=2,
            )
        )
    else:
        print(
            f"Exported {bundle['record_count']} records ({bundle['active_default_count']} active) "
            f"+ {bundle['profile_count']} profiles via {args.out} "
            f"(sha256={str(bundle['dataset_sha256'])[:16]}...)."
        )
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="triad",
        description="Triad: p(Orwell) / p(doom) / p(Abundance) attribution engine CLI.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_val = sub.add_parser("validate", help="Validate all JSONL fuel files and lenses.")
    p_val.add_argument("--data-dir", default="data")
    p_val.add_argument("--json", action="store_true")
    p_val.set_defaults(func=_cmd_validate)

    p_ing = sub.add_parser("ingest", help="Validate and ingest an X Scout or bill JSONL drop.")
    p_ing.add_argument("file", help="Path to incoming JSONL file.")
    p_ing.add_argument("--data-dir", default="data")
    p_ing.add_argument(
        "--as-signals",
        action="store_true",
        help="Store under data/signals/ instead of data/instruments/.",
    )
    p_ing.add_argument("--name", default=None, help="Optional target filename.")
    p_ing.add_argument("--json", action="store_true")
    p_ing.set_defaults(func=_cmd_ingest)

    p_score = sub.add_parser("score", help="Compute portfolio O/D/A probabilities under a lens.")
    p_score.add_argument("--data-dir", default="data")
    p_score.add_argument("--lens", default="balanced")
    p_score.add_argument("--include-signals", action="store_true")
    p_score.add_argument("--include-inactive", action="store_true")
    p_score.add_argument("--assume-enacted", action="store_true")
    p_score.add_argument("--no-coupling", action="store_true")
    p_score.add_argument(
        "--ratchet", action="store_true", help="Enable the Stage 4.5 Zoo-Cliff Ratchet."
    )
    p_score.add_argument("--json", action="store_true")
    p_score.set_defaults(func=_cmd_score)

    p_exp = sub.add_parser("export-web", help="Compile data/ into static web/data.json.")
    p_exp.add_argument("--data-dir", default="data")
    p_exp.add_argument("--out", default="web/data.json")
    p_exp.add_argument("--json", action="store_true")
    p_exp.set_defaults(func=_cmd_export_web)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        func = args.func
        return int(func(args))
    except (ValueError, KeyError, FileNotFoundError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
