# X Scout provenance — compiled 2026-12-15

Researcher: **X Scout**. Compiled: **2026-12-15**.

Quoted text in both datasets is copied verbatim from the cited sources. It was not rewritten, shortened, or corrected in this repository.

`horizon_years`, `gating_index`, and `delivery_reliability` on ledger rows are estimates by X Scout, not sourced facts. `lean_estimate` on profiles is an editorial estimate, not a sourced fact. Those labels are stored as delivered, including values that do not match the engine's `LeanLabel` (`Orwell`, `Doom`, `Abundance`, `Balanced`).

## Where the files went

| Source | In this repo | Why |
| --- | --- | --- |
| Ledger rows whose `tier` is `enacted_law`, `executive_action`, `technical_release`, or `proposed_bill` (14) | `data/instruments/ledger_entries_2026-12-15.jsonl` | Tier A fuel. `engine/ledger.py` loads `data/instruments/*.jsonl`. |
| Ledger rows whose `tier` is `actor_signal` (4) | `data/signals/ledger_entries_2026-12-15.jsonl` | Tier B fuel. `engine/ledger.py` loads `data/signals/*.jsonl`. |
| Verification notes, score reasoning, dropped candidates | `docs/x-scout/ledger-notes-2026-12-15.md` | Documentation. Not scored. |
| 44 profiles (JSON) | `data/profiles/profiles-2026-12-15.json` | Not an `InstrumentRecord`. The loader does not read this directory. |
| 44 profiles (readable copy) | `docs/x-scout/profiles-2026-12-15.md` | Same profiles, for review. Not scored. |

Each ledger line is the original JSONL line. Key order, quotes, URLs, dates, ids, and numeric formatting are unchanged. The only change is which file a line lives in, split by `tier` to match `prompts/x_scout_ingest.md`.

## Field mapping

No ledger field was renamed. The delivered keys are already `InstrumentRecord` in `engine/schemas.py`: `id`, `date`, `title`, `tier`, `jurisdiction`, `actors`, `source_url`, `section_or_quote`, `mechanisms`, `horizon_years`, `gating_index`, `delivery_reliability`, `falsifiable_12m_indicator`.

`InstrumentRecord.notes` is optional and was left unset. The source lines have no `notes` value, and none was added.

Profiles were not mapped onto `InstrumentRecord`. A profile has `id`, `name`, `type`, `group`, `role`, `role_source`, `summary`, `quotes`, `links`, and `lean_estimate`. It has no `mechanisms`, `horizon_years`, `gating_index`, `delivery_reliability`, or `falsifiable_12m_indicator`. Those required ledger fields were not invented. `InstrumentRecord` also forbids extra keys, so the profile objects cannot be appended to the fuel JSONL as they stand.

## Counts

- Ledger: 18 rows (5 `executive_action`, 5 `enacted_law`, 3 `technical_release`, 1 `proposed_bill`, 4 `actor_signal`).
- Profiles: 44 (10 companies, 10 leaders, 6 open-weight and advocacy, 18 lawmakers and officials).
