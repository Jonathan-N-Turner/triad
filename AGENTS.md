# AGENTS.md — Assimilation Spec for `Jonathan-N-Turner/triad`

## 1. Purpose

`triad` is an open-source, deterministic attribution engine and static web explorer (`solstream.us/triad`) scoring laws, executive actions, technical releases, and X Scout actor signals across **`p(Orwell)`**, **`p(doom)`**, **`p(Abundance)`**, and residual **`p(Stasis)`**.

## 2. Dropping Fuel (For X Scout & Automated Harvesters)

1. Format entries strictly per `prompts/x_scout_ingest.md` (`engine/schemas.py` `InstrumentRecord`).
2. Save Tier A hard sources under `data/instruments/<name>.jsonl` and Tier B discourse/company signals under `data/signals/<name>.jsonl` (or run `triad ingest <file> --as-signals`).
3. Validate and rebuild the static web bundle:
   ```bash
   triad validate --json
   triad export-web --json
   ```

## 3. Non-Negotiable Core Invariants

1. `engine/math_core.py` stays **100% Python 3.10+ stdlib** (`python3 -S` importable).
2. `web/engine.js` MUST maintain **bit-exact parity (`<1e-9`)** with `engine/math_core.py` (enforced by `tests/test_js_python_parity.py` via Node.js).
3. Every record in `data/` MUST cite a real `https://` primary source URL and a concrete 12-month falsifiable indicator.
4. `web/` remains a zero-build, relative-path static bundle mountable directly at `/triad/` on `solstream.us`.

## 4. Verification

```bash
python3 -S -c "import engine.math_core; print('stdlib OK')"
triad validate
pytest
mypy && mypy tests/
```
