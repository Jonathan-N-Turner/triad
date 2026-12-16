# `triad`

[![CI](https://github.com/Jonathan-N-Turner/triad/actions/workflows/ci.yml/badge.svg)](https://github.com/Jonathan-N-Turner/triad/actions/workflows/ci.yml)
![Python 3.10+](https://img.shields.io/badge/python-3.10%20%7C%203.11%20%7C%203.12-blue)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**An interactive, fact-first attribution engine for `p(Orwell)` / `p(doom)` / `p(Abundance)`.**

Designed to run standalone or mount directly at **`solstream.us/triad`**. Every law, executive action, technical release, or verified X Scout actor signal is decomposed into cited mechanisms and scored through four transparent, inspectable mathematical stages—with zero LLM calls at scoring time.

---

## Core Thesis & Equations

Most AI policy debates stall in 1D (*"does this lower `p(doom)`?"*) or 2D (*"`p(doom)` vs. `p(Orwell)`"*). **`triad`** adds **`p(Abundance)`** (defined jointly as **material/cognitive/energy surplus × distributed individual sovereignty**) plus residual **`p(Stasis)`**, and enforces two real-world realities:

1. **Asymmetric Temporal Horizon Discounting:** Control and registration mandates take effect on Day 1 ($t = 0$). Promised future abundance arriving in $T$ years with execution reliability $r \in (0, 1]$ decays as:
   $$w_A^{\text{timed}} = w_A^{\text{raw}} \cdot r \cdot 2^{-T / H}$$
2. **Gated-Abundance Transfer (Conditionality / Social-Credit Penalty):** If promised surplus requires incremental registration, digital ID, or behavioral compliance above baseline ($g \in [0, 1]$), effective Abundance collapses **and** that leverage transfers straight into `p(Orwell)`:
   $$w_A^{\text{eff}} = w_A^{\text{timed}} \cdot (1 - g), \qquad w_O^{\text{eff}} = \operatorname{clamp}_{[-1,1]}\!\left(w_O^{\text{raw}} + \beta \cdot \max(0, w_A^{\text{timed}}) \cdot g\right)$$
3. **Toggleable Coupling Matrix ($C$) & Worldview Lenses:** Compare the exact same cited statutes across **Balanced**, **Sovereignty / Open-Weights**, and **Catastrophic-Risk** lenses—or toggle individual laws, clauses, and X Scout signals ON/OFF live.
4. **4-Pole Simplex Projection:** Log-odds softmax projects cumulative net vectors $(\sum \Delta w_O, \sum \Delta w_D, \sum \Delta w_A)$ onto $(p_{\text{Orwell}}, p_{\text{doom}}, p_{\text{Abundance}}, p_{\text{Stasis}})$ with bit-exact parity (`<1e-9`) between Python (`engine/math_core.py`) and browser JS (`web/engine.js`).

---

## 30-Second Quickstart

```bash
pip install -e ".[dev]"

# Validate all instruments, X Scout signals, and lenses:
triad validate

# Score the current ledger under any worldview lens:
triad score --lens balanced --include-signals
triad score --lens sovereignty --include-signals

# Rebuild static web/data.json and preview locally:
triad export-web
python3 -m http.server 8080 --directory web
```

### Ingesting Fuel from Grok **X Scout**

Use the canonical schema prompt in [`prompts/x_scout_ingest.md`](prompts/x_scout_ingest.md), drop the resulting `.jsonl` file into `data/signals/` (or run `triad ingest`), and rebuild:

```bash
triad ingest path/to/x_scout_drop.jsonl --as-signals
triad validate
triad export-web
```

Or paste X Scout JSONL directly into the live **"+ Paste X Scout JSONL"** sandbox inside the web UI to preview shifts immediately in your browser.

---

## Mounting at `solstream.us/triad`

`web/` is a **zero-build, relative-path static bundle** (`index.html`, `maths.html`, `styles.css`, `engine.js`, `app.js`, `maths.js`, `data.json`, `profiles.json`, `favicon.svg`). Copy or serve the contents of `web/` at `/triad/` — no Node build step or backend server required.

---

## Repository Structure

```text
triad/
├── AGENTS.md / llms.txt             # Single-shot AI agent assimilation specs
├── engine/
│   ├── math_core.py                 # 100% pure-stdlib attribution math (Python ↔ JS parity tested)
│   ├── schemas.py                   # Pydantic v2 contracts (15 mechanisms, 5 evidence tiers, effect_scale, RecordStatus)
│   ├── ledger.py                    # Multi-file JSONL discovery, validation & split data.json / profiles.json exporter
│   └── cli.py                       # `triad validate | ingest | score | export-web`
├── data/
│   ├── lenses.json                  # Balanced, Sovereignty, Catastrophic-Risk worldview lenses
│   ├── instruments/                 # Tier A: Enacted laws, bills, EOs, court injunctions, technical releases
│   ├── signals/                     # Tier B: X Scout actor/company signals (toggleable ON/OFF)
│   └── profiles/                    # Verbatim primary-source player & organization quote profiles
├── prompts/
│   └── x_scout_ingest.md            # Canonical v0.3 prompt for Grok X Scout JSONL drops
├── web/                             # Static interactive explorer + Maths Lab for solstream.us/triad
└── tests/                           # Math invariants, CLI/ingest tests, Python↔JS Node parity test
```

## License & Authors

Licensed under the [MIT License](LICENSE). Co-authored by **Jonathan-N-Turner** and **Antigravity**.
