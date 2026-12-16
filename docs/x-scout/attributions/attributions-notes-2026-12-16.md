# Actor attributions for triad profiles, 2026-12-16

- title: Actor attributions for the 50 triad profiles (44 from profiles-2026-12-15 plus 6 wave-3)
- purpose: Tie each profiled actor to repo records and to new, sourced events (2025-01-01 to 2026-12-16). Side file for Neon to wire in if he wants.
- owner: X Scout (market)
- layer: 4 (each row cites a saved source; role choices are judgment calls, noted below)
- status: draft
- created: 2026-12-16
- updated: 2026-12-16
- sources: /workspace/jt-side/triad/attrib-sources/ (fetched 2026-12-16); repo main at 48b44d5
- related: attributions-2026-12-16.jsonl, validate_attributions.py, validation-result-2026-12-16.json
- next: JT / Neon review. Not scored. Nothing here is cleared for outside use.

**This file was compiled by X Scout. The triad engine does not read or score it.** It is a side file. Nothing was pushed to GitHub and no PR was opened.

## Method

- Read `engine/schemas.py`, all 63 JSONL records in `data/instruments/` and `data/signals/`, `data/profiles/profiles-2026-12-15.json` (44 profiles) and `data/profiles/profiles-wave3-2026-12-16.json` (6 profiles: apple, amd, huggingface, eff, signal, yoshua_bengio). JT decided to include the wave-3 profiles, so there are 50 in total.
- Every URL was fetched on 2026-12-16 and saved in `attrib-sources/`. Each row names its saved file in `source_file`.
- X posts: the saved source is the JSON response from the `x` connector's `get_posts_by_ids` (read-only public X read), saved as `xapi_<post id>.json`. Long posts are read from `note_tweet.text`. Earlier copies pulled through third-party mirrors (fxtwitter, the syndication endpoint) were moved to `dropped-mirror-x/` and are not used by any row.
- Pages that curl could not load (governor.ny.gov 403, leginfo SB 53 403, ILGA and ai.meta.com failures) were read with the web fetch tool. Their saved text keeps a header saying so.
- Quotes are exact substrings of the saved source text, with no normalization. Where a PDF text layer breaks a sentence across lines, the quote stops before the line break (Signal Germany letter).
- X post dates are ET. Two posts fall on a different ET day than their UTC stamp: LeCun 2025-01-25 00:07 UTC = Jan 24, 2025 ET; Sacks 2026-12-12 03:54 UTC = Dec 11, 2026 ET.
- Existing repo records dated before 2025-01-01 are included only as ties to records already in the repo (Grok-1, Google–Kairos, Microsoft–Constellation, EU AI Act). New events (`record_id` null) are all inside 2025-01-01 to 2026-12-16.
- Budget: 1 to 3 attributions per profile. No profile has more than 3.
- Roles are my reading of the source. "supported" is used for signing the "Open Weights and American AI Leadership" letter and for advocacy backing of a bill. "sponsor" covers bill authors and the members who released the SAFE AI Act discussion draft.

## Counts per profile (94 attributions total; 44 tied to repo records, 50 new events)

| profile | count | profile | count |
|---|---|---|---|
| openai | 3 | ai_alliance | 1 |
| anthropic | 3 | osaia | 2 |
| spacexsi | 3 | cais | 1 |
| meta | 3 | fli | 3 |
| google_deepmind | 3 | encode | 1 |
| nvidia | 3 | pauseai | 1 |
| microsoft | 3 | eff | 2 |
| mistral | 3 | signal | 2 |
| deepseek | 2 | white_house | 3 |
| qwen | 1 | ted_cruz | 2 |
| apple | 2 | don_beyer | 1 |
| amd | 3 | sara_jacobs | 1 |
| huggingface | 2 | celeste_maloy | 1 |
| sam_altman | 2 | gavin_newsom | 2 |
| dario_amodei | 2 | scott_wiener | 1 |
| elon_musk | 2 | kathy_hochul | 1 |
| mark_zuckerberg | 2 | alex_bores | 2 |
| demis_hassabis | 0 | andrew_gounardes | 2 |
| jensen_huang | 2 | greg_abbott | 2 |
| david_sacks | 3 | giovanni_capriglione | 1 |
| pedro_domingos | 1 | jb_pritzker | 1 |
| yann_lecun | 1 | eu_ai_office | 2 |
| arthur_mensch | 2 | henna_virkkunen | 1 |
| yoshua_bengio | 2 | andy_burnham | 1 |
| | | kanishka_narayan | 2 |
| | | aisi | 2 |

## Profiles with none found

- **demis_hassabis (0).** No repo record lists him. The only policy statement in the profile is an Axios report (July 14, 2026), which is press, not a primary source. The saved pages that name him do so in a citation or a signatory list for the 2023 Statement on AI Risk, which is outside the window. Listed as none found after the budget of one or two fetches.

## Dropped or not used

- **Mirror copies of X posts** (fxtwitter / syndication) are not used, per JT's decision. All 21 X posts checked came back from the `x` connector, so no X attribution was dropped for that reason.
- **Axios items** (Hassabis July 2026; Wiener Dec 3, 2026 "We also need a real regulator") are press reports, not primary sources. Not used.
- **technology.org report on Qwen4** (Dec 7, 2026) is secondary. Not used.
- **Reuters report on DeepSeek limits** could not be verified earlier (HTTP 401). Not used.
- **DeepSeek-R1 date:** the saved GitHub README shows no release date. The row uses the repo record date (2025-01-20) and says so in notes.
- **PauseAI:** the protests page lists dated protests but the row's role "statement" is loose. It records a public action, not a statement. Kept as the only verifiable dated PauseAI item.
- **Texas governor rows:** the Texas actions pages say "Signed by the Governor" without printing Abbott's name. The link rests on the office, not a printed name.

## Conflicts (both kept, none picked)

1. **Apple ADP UK withdrawal date.** Repo record `uk_apple_adp_e2ee_withdrawal_2025` is dated 2025-02-21. The saved Apple support page says "Published Date: September 23, 2025". The row uses the repo date and flags the conflict in notes.
2. **Gounardes / Gournardes.** The governor.ny.gov RAISE Act release spells it "State Senator Andrew Gournardes". His own site and the repo spell it "Gounardes". Both kept.
3. **Hassabis title.** Axios (July 2026) and the CAIS statement signatory list call him "CEO, Google DeepMind". The profile notes say the Google blog post and his X bio say Chair and Chief Scientist, Alphabet, while deepmind.google/about still says Co-founder and CEO. Both kept. (He has no attribution row.)
4. **Capriglione status.** The profile notes say MultiState's district page calls him "Outgoing officeholder" for the Nov 3, 2026 election, while Ballotpedia and his X bio still list him as the representative. Both kept.

## For Neon: Domingos seed issue

- Seed signal `x_domingos_porwell_2026_12_11` lists "Pedro Domingos" as its actor, but its `source_url` is David Sacks's post (https://x.com/DavidSacks/status/2131036907215990871), and its `section_or_quote` ("P(Orwell) >> p(doom) — reply thread highlighting institutional centralization risk exceeding near-term existential risk.") is a paraphrase, not Domingos's words.
- The verifiable Domingos statement is his own post of Dec 10, 2026: "Open weight models are free speech" (https://x.com/pmddomingos/status/2131156850905370932). It is in this file as a new event (`record_id` null).
- Seed signal `x_open_weights_tradeoff_2026_12_11` also cites the same Sacks post. Flagged for the same reason; not changed.

## Date caveats

- **Dario Amodei, "We Must Pace the Frontier":** the essay is dated only "September 2026". The row's date 2026-09-01 stands for the month, not a sourced day.
- **EU AI Office / AI Act row:** the AI Office page is undated. The date is the repo record date (2024-07-12).

## New events (record_id null) that could become ledger rows

Strongest candidates, with a primary source:
- "Open Weights and American AI Leadership" letter, July 24, 2026, microsoft.com. Signatories include OpenAI, Meta, NVIDIA, Microsoft, Mistral, AMD, Hugging Face, Google and SpaceX.
- Sen. Cruz AI policy framework and SANDBOX Act, Sep 10, 2025, Senate Commerce Committee.
- Gemma 4 open models, Apr 2, 2026, Google blog.
- Grok Build open-sourced, Jul 15, 2026, grok.com.
- Mistral Large 4 public preview (open weights), Oct 6, 2026.
- Microsoft MAI Licensed Weights, Nov 17, 2026.
- Dario Amodei, "We Must Pace the Frontier", Sep 2026.
- Yoshua Bengio UN Security Council speech calling for frontier AI licensing, Sep 23, 2026.
- AISI publishes draft voluntary technical best practices, Dec 10, 2026, gov.uk.
- Gounardes announces RAISE 2.0, Oct 29, 2026 (X post).
- FLI Statement on Superintelligence, Sep 22, 2025, and Pro-Human AI Declaration, Mar 24, 2026.
- CAIS joins the "MisAnthropic Statement", Nov 18, 2026.
- Open Secure AI Alliance joins the Linux Foundation, Sep 14, 2026; passes 300 members, Dec 15, 2026.
- AI Alliance Open Innovation Principles, Apr 23, 2025.
- Signal letter to Germany on Chat Control, Oct 3, 2025; Signal on OS AI agents and privacy, Nov 20, 2026.
- EFF on state age verification, Jan 1, 2026; EFF on the SCREEN Act, Jul 31, 2026.
- Virkkunen annual progress report on digital simplification, Nov 4, 2026.
- Individual X statements (Altman, Musk, Zuckerberg, Sacks, Mensch, LeCun, Domingos, Narayan, Cruz, Bores, FLI) are actor signals at most; weaker as ledger rows.

## Validation

`python3 validate_attributions.py` checks: every line parses; required fields present; role in the allowed set; date format; quote 360 characters or less; accessed = 2026-12-16; actor_id is one of the 50 profile ids; quote is an exact substring of its saved source; every non-null record_id exists among the 63 repo records; X rows point to an `xapi_` JSON from the `x` connector with no mirror text; new-event dates fall in the window.

Result: 94 lines, 94 parsed, 0 errors, passed = true. Saved in validation-result-2026-12-16.json.

## Decisions needed

- Whether Neon wires this side file into triad, and whether any new event above becomes a ledger row.
- Which date to use for the Apple ADP record (repo 2025-02-21 vs page "Published Date: September 23, 2025").
- Whether to fix the Domingos seed signal's source and quote.
