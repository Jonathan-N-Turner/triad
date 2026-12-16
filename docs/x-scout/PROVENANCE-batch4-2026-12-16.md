# Batch 4 provenance — 2026-12-16

Compiled by X Scout with Core Nerd (dockets and state laws) and VSP GovCon (procurement). Quotes below were checked against a fresh fetch on 2026-12-16 and are verbatim. Horizon, gating, delivery, and effect figures on the Core Nerd rows are Core Nerd estimates. The same four figures on the procurement rows are GovCon estimates. Signal scores are X Scout estimates, explained in each row's notes. No fact in a candidate row was changed to pass a test.

Fetched text is in `docs/x-scout/batch4-sources/`, one file per kept row. A match allows only whitespace to collapse (line breaks and non-breaking spaces). Characters were not normalized. Where a bill PDF prints line numbers in the gutter, those numbers were set aside and the statutory words were compared.

## Kept rows

### Dockets and state laws (15) — `data/instruments/ledger_entries_batch4_dockets_2026-12-16.jsonl`

| id | URL |
|---|---|
| doe_sec403_large_load_interconnection_anopr_rm26_4_2025 | https://www.energy.gov/sites/default/files/2025-10/403%20Large%20Loads%20Letter.pdf |
| ferc_spp_hill_large_load_order_er26_247 | https://spp.org/Documents/75725/20260114_Order%20-%20Revisions%20to%20Add%20the%20High%20Impact%20Large%20Load%20Processes%20and%20Generation%20Assessment_ER26-247-000.pdf |
| ferc_large_load_show_cause_orders_2026 | https://www.ferc.gov/news-events/news/chairman-swetts-remarks-large-load-show-cause-orders-e-7-e-12-june-18-2026-open |
| ferc_pjm_colocation_rehearing_compliance_el25_49_002 | https://www.ferc.gov/sites/default/files/2026-06/EL25-49-002_0.pdf |
| nrc_advance_act_updated_mission_statement_2025 | https://www.nrc.gov/cdn/doc-collection-news/2025/25-005.pdf |
| nrc_part53_final_rule_2026 | https://www.federalregister.gov/documents/2026/03/30/2026-06048/risk-informed-technology-inclusive-regulatory-framework-for-advanced-reactors |
| nrc_streamlining_contested_adjudications_rule_2026 | https://www.federalregister.gov/documents/2026/11/03/2026-22443/streamlining-contested-adjudications-in-licensing-proceedings |
| us_scotus_fsc_v_paxton_age_verification_upheld_2025 | https://www.law.cornell.edu/supremecourt/text/23-1122 |
| us_scotus_netchoice_v_fitch_ms_age_verification_stay_2025 | https://www.law.cornell.edu/supremecourt/text/25A97 |
| tx_sb2420_preliminary_injunction_2025 | https://www.supremecourt.gov/DocketPDF/25/25A1389/413069/20260610222507044_Appendix%20to%20SEAT%20v.%20Paxton%20SCOTUS%20Application.pdf |
| ut_sb142_app_store_accountability_act_2025 | https://le.utah.gov/~2025/bills/sbillenr/SB0142.pdf |
| la_act_185_app_store_age_verification_reenacted_2026 | https://www.legis.la.gov/legis/ViewDocument.aspx?d=1475238 |
| ca_ab1043_digital_age_assurance_act_2025 | https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260AB1043 |
| co_sb25b_004_ai_act_delay_2025 | https://leg.colorado.gov/bills/SB25B-004 |
| co_sb26_189_admt_repeal_reenact_2026 | https://leg.colorado.gov/bills/sb26-189 |

Fetch notes that are not a plain HTTP 200:

- `ferc_large_load_show_cause_orders_2026`: curl received a Cloudflare HTTP 403. A browser load of the same URL returned Chairman Swett's 18 June 2026 remarks. The quote is an exact substring of that page.
- `ca_ab1043_digital_age_assurance_act_2025`: curl and Playwright received a Cloudflare HTTP 403. A page fetch of the same URL returned Chapter 675, including section 1798.501(a)(1). The quote matches, including U+2019 in "user's". The saved file is that fetched bill text.
- `ut_sb142_app_store_accountability_act_2025`: the enrolled PDF prints line numbers in the left gutter and wraps the sentence. After those numbers are removed, Core Nerd's quote is the statutory sentence.

### Actor signals (13) — `data/signals/ledger_entries_batch4_signals_2026-12-16.jsonl`

None of these ids, URLs, or quotes appear in the 63 records already on main. Scores are in the notes.

| id | URL |
|---|---|
| eff_buckley_age_verification_mandates_2025 | https://www.eff.org/press/releases/eff-launches-age-verification-hub-resource-against-misguided-laws |
| hf_delangue_open_models_azure_2025 | https://huggingface.co/blog/azure-ai-foundry |
| osi_open_weights_partial_freedom_2026 | https://opensource.org/blog/open-weights-are-good-open-source-is-better |
| ainow_kak_unga_concentration_2025 | https://ainowinstitute.org/news/announcement/ai-now-co-ed-amba-kak-gives-remarks-before-the-un-general-assembly-on-ai-governance |
| uk_narayan_open_source_talent_2026 | https://www.gov.uk/government/speeches/minister-narayan-ai-speech-at-founders-forum |
| uk_narayan_open_source_builders_2026 | https://www.gov.uk/government/news/new-backing-for-open-source-ai-builders-data-centre-design-challenge-and-robotics-partnership |
| eu_virkkunen_safeguards_not_softened_2025 | https://ec.europa.eu/commission/presscorner/api/files/document/print/en/speech_25_2732/SPEECH_25_2732_EN.pdf |
| eu_virkkunen_ai_act_scope_2025 | https://ec.europa.eu/commission/presscorner/api/files/document/print/en/speech_25_1022/SPEECH_25_1022_EN.pdf |
| google_porat_pjm_ai_energy_2025 | https://blog.google/company-news/outreach-and-initiatives/public-policy/pennsylvania-energy-innovation-summit/ |
| google_kairos_tva_hermes2_2025 | https://blog.google/company-news/outreach-and-initiatives/sustainability/google-first-advanced-nuclear-reactor-project-with-kairos-power-and-tennessee-valley-authority/ |
| cais_af_chip_export_controls_2025 | https://action.safe.ai/news/cais-af-submits-recommendations-in-response-to-administrations-ai-action-plan-rfi |
| cais_newsletter_weights_like_classified_2025 | https://newsletter.safe.ai/p/ai-safety-newsletter-49-superintelligence |
| amd_lisa_su_open_standards_2025 | https://newsroom.amd.com/news/amd-unveils-vision-for-an-open-ai-ecosystem-detai/ |

`osi_open_weights_partial_freedom_2026` and `ainow_kak_unga_concentration_2025`: curl received HTTP 403. A page fetch returned the article, and the quote was taken from that text. `amd_lisa_su_open_standards_2025`: the amd.com press URL returned HTTP 404. The newsroom URL above returned the 12 June 2025 release. The path ends in `detai`.

## Dropped

No candidate row was dropped.

Core Nerd had already dropped earlier candidates (existing ledger rows, an unread FERC docket page, unread show-cause orders, Louisiana Act 481, and Colorado SB 24-205). Those were not re-added. OMB M-25-21 and M-25-22 were out of scope at the start of this batch and are in the procurement file below, not in the docket file.

Pages that were blocked and then read another way are listed above. They were not dropped.

## Format changes

No score, mechanism, date, title, quote, or status was edited.

On every Core Nerd docket row, the notes end with `Scores are Core Nerd estimates.`

On every GovCon procurement row, the notes end with `Scores are GovCon estimates.` Tags and numbers are GovCon's.

## Procurement rows: for Neon

File: `data/instruments/ledger_entries_batch4_procurement_2026-12-16.jsonl` (5 rows). Neon can drop this file whole without affecting the docket file or the signal file.

From VSP GovCon's note:

- No procurement mechanism exists in `MechanismCode`. Each row uses the closest of the 15 codes; every tag, `effect_scale`, and score is a GovCon judgment call.
- Adding a code means editing `engine/schemas.py`, its weights in `math_core.py`, and `engine.js` (parity test).
- Two rows are proposed regulations; there is no `proposed_rule` tier, so they use `proposed_bill`.
- All 5 were checked again against `InstrumentRecord` and against a fresh fetch. Each quote is a substring of the fetched text (whitespace collapse only).

| id | URL | status | public comment channel |
|---|---|---|---|
| us_omb_m_25_21_federal_ai_use_2025 | https://www.whitehouse.gov/wp-content/uploads/2025/02/M-25-21-Accelerating-Federal-Use-of-AI-through-Innovation-Governance-and-Public-Trust.pdf | in force | No public comment docket found for OMB memos; contact not verified |
| us_omb_m_25_22_ai_acquisition_2025 | https://www.whitehouse.gov/wp-content/uploads/2025/02/M-25-22-Driving-Efficient-Acquisition-of-Artificial-Intelligence-in-Government.pdf | in force | Same as above. No channel found for the OMB memos |
| us_eo_14319_unbiased_ai_procurement_2025 | https://www.federalregister.gov/documents/2025/07/28/2025-14217/preventing-woke-ai-in-the-federal-government | in force; OMB guidance under Sec. 4 was not read by GovCon | None (executive order) |
| us_far_case_2023_008_semiconductor_prohibition_proposed_2026 | https://www.federalregister.gov/documents/2026/02/17/2026-03065/federal-acquisition-regulation-prohibition-on-certain-semiconductor-products-and-services | proposed; ban effective Dec 23, 2027 | regulations.gov, "FAR Case 2023-008" (comments closed Apr 20, 2026) |
| us_gsa_gsar_llm_data_safeguarding_clause_draft_2026 | https://www.federalregister.gov/documents/2026/06/17/2026-12205/general-services-acquisition-regulation-acquisition-of-information-and-communication-technology | draft clause | regulations.gov, Notice-MVAC-2026-01 (comments closed Aug 3, 2026) |

Both comment windows are closed. No schema field was added for contacts.

The two OMB PDFs are scans (Paper Capture). In M-25-21 the rescission sentence's text layer reads `0MB` (digit zero) and `ofArtificial`. GovCon's quote is a different sentence, "agencies must adopt a forward-leaning and pro-innovation approach…", and that sentence matches. The OCR errors were not rewritten into the quote. In M-25-22 the text layer attaches a footnote marker `4` to `interoperability`. GovCon's quote stops before that marker and matches.

## Open questions for the repo owner

1. Domingos URL. In the seed signals, `x_domingos_porwell_2026_12_11` and `x_open_weights_tradeoff_2026_12_11` both use https://x.com/DavidSacks/status/2131036907215990871, the same URL as `david_sacks_p_orwell_vs_p_doom`. The post is by David Sacks (@DavidSacks), created 2026-12-10T14:42:46Z. Its text is: "People in tech love debating their p(doom). They hardly ever discuss p(Orwell). Hysteria about the former makes the latter much more likely." That contains the Sacks row's quote and does not contain the Domingos quote or the open-weights quote. Pedro Domingos (@pmddomingos) posted "P(Orwell) >> p(doom)" on 2026-12-10 at https://x.com/pmddomingos/status/2131155181886984398. The seed Domingos quote adds an editorial clause after an em dash that is not in that post, and the seed date is 2026-12-11. The Domingos row cites the wrong post. A search did not find the open-weights sentence on a post. Seed rows were not edited.

2. `tx_sb2420_app_store_age_verification` (Wave 2) has `gating_index` 0, and its status does not say a district court blocked it on 2025-12-23, the Fifth Circuit stayed that block on 2026-06-04, and the Supreme Court denied vacating the stay on 2026-07-06 (25A1389). The sources conflict on the Fifth Circuit case number (26-50001 vs 25-50001). Both numbers are kept in the new injunction row's notes and `superseded_by`. Neither number was picked.

3. Should age-verification laws carry `gating_index` above 0? Wave 2's Texas SB 2420 row uses 0. Core Nerd used 0.15 to 0.5 on the age-check rows in this batch. Those numbers were left as written.

4. The NRC Part 53 rule traces to NEIMA (2019), not the ADVANCE Act. It is kept as `energy_permitting_expansion`. The repo owner should decide whether to keep it.

5. Colorado SB 24-205's status on 30 June 2026 is an open conflict between secondary sources. No base row for SB 24-205 was added. The two Colorado rows in this batch are the delay (SB25B-004) and the repeal-and-reenact (SB26-189).

6. Should contact points go in a new schema field, or in a separate contacts file keyed by `record_id`? This batch does not add a contact field. The channels above are only in this note and in GovCon's existing notes.

## Not in this batch

Existing rows in the seed files and in Waves 1 to 3 were not edited.
