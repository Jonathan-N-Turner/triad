"""Bit-exact parity test verifying web/engine.js matches engine/math_core.py across all lenses."""

from __future__ import annotations

import json
import math
import shutil
import subprocess
from collections.abc import Iterator
from dataclasses import asdict
from pathlib import Path
from typing import Any

import pytest

from engine.ledger import lens_to_config, load_all_records, load_lenses, record_to_input
from engine.math_core import (
    DEFAULT_LENS,
    MECHANISM_BASE_WEIGHTS,
    MECHANISM_CAPACITY_ROLES,
    LensConfig,
    compute_ratchet,
    local_field_metrics,
    project_portfolio,
)
from engine.neon_seed import MECHANISM_TEXT

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
JS_ENGINE = REPO_ROOT / "web" / "engine.js"


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js not installed")
def test_js_and_python_engines_match_to_1e_9_across_all_lenses() -> None:
    lenses = load_lenses(DATA_DIR / "lenses.json")
    records = load_all_records(DATA_DIR)
    inputs = [record_to_input(r) for r in records]

    payload = {
        "lenses": [lens.model_dump(mode="json") for lens in lenses],
        "records": [rec.model_dump(mode="json") for rec in records],
    }

    node_script = (
        f"const E = require({json.dumps(str(JS_ENGINE))});"
        "let raw = '';"
        "process.stdin.on('data', c => raw += c);"
        "process.stdin.on('end', () => {"
        "  const d = JSON.parse(raw);"
        "  const out = {};"
        "  for (const lens of d.lenses) {"
        "    const port = E.projectPortfolio(d.records, lens, {assumeEnacted: false, enableCoupling: true});"
        "    port.field = E.localFieldMetrics(port.final, lens, {enableCoupling: true});"
        "    out[lens.id] = port;"
        "  }"
        "  process.stdout.write(JSON.stringify(out));"
        "});"
    )
    proc = subprocess.run(
        ["node", "-e", node_script],
        input=json.dumps(payload),
        capture_output=True,
        text=True,
        check=True,
    )
    js_results = json.loads(proc.stdout)

    for lens_model in lenses:
        lens_cfg = lens_to_config(lens_model)
        py_port = project_portfolio(inputs, lens_cfg)
        js_port = js_results[lens_model.id]

        for field in (
            "p_orwell",
            "p_doom",
            "p_abundance",
            "p_stasis",
            "ternary_o",
            "ternary_d",
            "ternary_a",
            "cumulative_w_o",
            "cumulative_w_d",
            "cumulative_w_a",
        ):
            py_val = getattr(py_port.final, field)
            js_val = float(js_port["final"][field])
            assert math.isclose(py_val, js_val, abs_tol=1e-9), (
                f"Parity mismatch for lens={lens_model.id} field={field}: py={py_val} js={js_val}"
            )
        assert py_port.final.dominant_pole == js_port["final"]["dominant_pole"]

        py_field = local_field_metrics(py_port.final, lens_cfg, enable_coupling=True)
        js_field = js_port["field"]
        for k in (
            "elevation",
            "doom_well_pull",
            "doom_rim_slope",
            "leverage_pts",
            "marginal_o_pts",
            "marginal_d_pts",
            "marginal_a_pts",
            "coupling_shear_to_orwell",
        ):
            assert math.isclose(getattr(py_field, k), float(js_field[k]), abs_tol=1e-9), (
                f"Field parity mismatch for lens={lens_model.id} key={k}"
            )
        assert py_field.regime_label == js_field["regime_label"]

        assert len(py_port.attributions) == len(js_port["attributions"])
        for py_a, js_a in zip(py_port.attributions, js_port["attributions"]):
            assert py_a.id == js_a["id"]
            assert py_a.dominant_lean == js_a["dominant_lean"]
            for k in ("effect_scale", "raw_o", "raw_a", "raw_a_pos", "timed_a", "gated_transfer_to_o", "eff_o", "net_o", "net_d", "net_a"):
                assert math.isclose(getattr(py_a, k), float(js_a[k]), abs_tol=1e-9)


def _run_node(body: str, payload: object) -> Any:
    script = (
        f"const E = require({json.dumps(str(JS_ENGINE))});"
        "let raw = '';"
        "process.stdin.on('data', c => raw += c);"
        "process.stdin.on('end', () => {"
        "  const d = JSON.parse(raw);"
        f"  {body}"
        "  process.stdout.write(JSON.stringify(out));"
        "});"
    )
    proc = subprocess.run(
        ["node", "-e", script],
        input=json.dumps(payload),
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(proc.stdout)


def _numeric_deltas(py: Any, js: Any, path: str = "") -> Iterator[tuple[str, float]]:
    """Walk two results together, checking non-numbers exactly and yielding numeric gaps."""
    if isinstance(py, dict):
        for key, value in py.items():
            yield from _numeric_deltas(value, js[key], f"{path}.{key}")
    elif isinstance(py, (list, tuple)):
        assert len(py) == len(js), path
        for i, value in enumerate(py):
            yield from _numeric_deltas(value, js[i], f"{path}[{i}]")
    elif isinstance(py, (int, float)) and not isinstance(py, bool):
        yield path, abs(py - js)
    else:
        assert py == js, path


_ALL_FIELDS_BODY = (
    "const out = {};"
    "for (const lens of d.lenses) for (const on of [false, true]) for (const enacted of [false, true]) {"
    "  out[[lens.id, on, enacted].join('|')] ="
    "    E.projectPortfolio(d.records, lens, {assumeEnacted: enacted, ratchetEnabled: on});"
    "}"
)


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js not installed")
def test_every_portfolio_field_matches_with_ratchet_off_and_on() -> None:
    lenses = load_lenses(DATA_DIR / "lenses.json")
    records = load_all_records(DATA_DIR)
    inputs = [record_to_input(r) for r in records]
    js = _run_node(
        _ALL_FIELDS_BODY,
        {
            "lenses": [lens.model_dump(mode="json") for lens in lenses],
            "records": [rec.model_dump(mode="json") for rec in records],
        },
    )
    worst = 0.0
    for lens in lenses:
        for on in (False, True):
            for enacted in (False, True):
                port = project_portfolio(
                    inputs, lens_to_config(lens), assume_enacted=enacted, ratchet_enabled=on
                )
                got = js[f"{lens.id}|{str(on).lower()}|{str(enacted).lower()}"]
                for path, delta in _numeric_deltas(asdict(port), got):
                    assert delta < 1e-9, f"{lens.id} ratchet={on} enacted={enacted} {path}: {delta}"
                    worst = max(worst, delta)

                # The summary block the UI reads agrees with the detailed result.
                final, prior = port.final, port.prior
                assert math.isclose(sum(got["probs"].values()), 1.0, abs_tol=1e-12)
                for pole in ("orwell", "doom", "abundance", "stasis"):
                    p_now = getattr(final, f"p_{pole}")
                    p_was = getattr(prior, f"p_{pole}")
                    assert math.isclose(got["probs"][pole], p_now, abs_tol=1e-9)
                    assert math.isclose(
                        got["delta_pts"][pole], 100.0 * (p_now - p_was), abs_tol=1e-9
                    )
                assert math.isclose(got["capacity_C"], port.ratchet.capacity_c, abs_tol=1e-9)
                assert got["cliff_active"] is port.ratchet.cliff_active
                for axis in ("o", "d", "a"):
                    applied = getattr(port.ratchet, f"applied_w_{axis}")
                    raw = getattr(port.ratchet, f"raw_w_{axis}")
                    assert math.isclose(got["log_odds_sum"][axis], applied, abs_tol=1e-9)
                    assert math.isclose(got["log_odds_sum_raw"][axis], raw, abs_tol=1e-9)
                    if not on:
                        assert got["log_odds_sum"][axis] == got["log_odds_sum_raw"][axis]
    print(f"max JS/Python delta: {worst:.3e}")


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js not installed")
def test_ratchet_parity_over_grid_and_custom_parameters() -> None:
    lens = LensConfig(
        ratchet_enabled=True, c_bar=0.42, ratchet_kappa=0.8, ratchet_eta=0.3, ratchet_tau=0.02
    )
    cases = [
        (w_o, 0.4, w_a, s, e)
        for w_o in (-1.5, 0.0, 2.5)
        for w_a in (-1.0, 0.0, 3.0)
        for s in (0.0, 1.0, 40.0)
        for e in (0.0, 0.8, 1.6, 900.0)
    ]
    js = _run_node(
        "const out = d.cases.map((c) => E.computeRatchet(...c, d.lens));",
        {"lens": asdict(lens), "cases": cases},
    )
    seen = set()
    for case, got in zip(cases, js):
        expected = compute_ratchet(*case, lens)
        seen.add(expected.cliff_active)
        for path, delta in _numeric_deltas(asdict(expected), got):
            assert delta < 1e-9, f"{case} {path}: {delta}"
    assert seen == {True, False}


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js not installed")
def test_js_constants_match_python_and_lenses_without_ratchet_fields_still_work() -> None:
    old_lens = {
        k: v
        for k, v in asdict(DEFAULT_LENS).items()
        if not k.startswith(("ratchet_", "capacity_")) and k != "c_bar"
    }
    out = _run_node(
        "const p = E.projectPortfolio(d.records, d.lens);"
        "const out = {weights: E.MECHANISM_BASE_WEIGHTS, roles: E.MECHANISM_CAPACITY_ROLES,"
        " labels: E.MECHANISM_LABELS, defaults: E.RATCHET_DEFAULTS, port: p};",
        {
            "lens": old_lens,
            "records": [r.model_dump(mode="json") for r in load_all_records(DATA_DIR)],
        },
    )
    assert {k: tuple(v) for k, v in out["weights"].items()} == MECHANISM_BASE_WEIGHTS
    assert out["roles"] == MECHANISM_CAPACITY_ROLES
    assert out["labels"] == {code: text[0] for code, text in MECHANISM_TEXT.items()}
    assert out["defaults"] == {k: getattr(DEFAULT_LENS, k) for k in out["defaults"]}
    assert out["port"]["ratchet"]["enabled"] is False
    assert out["port"]["cliff_active"] is False
