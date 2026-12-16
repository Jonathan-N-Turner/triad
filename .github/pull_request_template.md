## Summary

<!-- Describe the new fuel records, lens adjustments, UI improvement, or engine change -->

## Verification Checklist

- [ ] `triad validate` passes (all URLs verified, valid schema, unique IDs)
- [ ] `triad export-web` run so `web/data.json` matches `data/`
- [ ] `pytest` passes (including Python ↔ JS parity test)
- [ ] `mypy && mypy tests/` passes with 0 errors
