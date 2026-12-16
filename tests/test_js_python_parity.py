"""Bit-exact parity test verifying web/engine.js matches engine/math_core.py across all lenses."""

from __future__ import annotations

import json
import math
import shutil
import subprocess
from pathlib import Path

import pytest

from engine.ledger import lens_to_config, load_all_records, load_lenses, record_to_input
from engine.math_core import local_field_metrics, project_portfolio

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
