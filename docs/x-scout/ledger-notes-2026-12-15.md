# Ledger notes: AI policy and trajectory entries, 2026-12-15

- title: Ledger notes for ledger-entries-2026-12-15.jsonl
- purpose: Record how each entry was verified, the reasoning behind the three estimated scores, dropped candidates, and caveats. Side project for JT (with Gemini "Neon"); not Vespa work.
- owner: X Scout
- layer: 5 (scores and reasoning are estimates; quoted text is copied from the saved sources)
- status: draft
- created: 2026-12-15
- updated: 2026-12-15
- sources: saved copies in /workspace/jt-side/ledger/src/ (fetched 2026-12-15, about 9:09–9:15 PM ET)
- related: ledger-entries-2026-12-15.jsonl, validate.py, build_entries.json
- next: JT / Neon review. Nothing here is cleared for outside use.

## Method

- Every source was opened on 2026-12-15 and saved under src/. X posts were re-read by ID with the X read tools (read only) and saved to src/x_posts.json with author, created_at (UTC) and full text.
- Each section_or_quote was checked by script (validate.py) to be an exact substring of the saved source file. All 18 passed. Quotes copied from PDF or HTML text keep the source's line breaks where the sentence wraps (BIS rule, California EO, Texas HB 149).
- The JSONL was validated line by line: json.loads, exact key set and order, tier and mechanism enums, 1–4 mechanisms, quote length of 240 or less, date format, and numeric ranges. Result: 18 lines parsed, all checks passed, no markdown fences.
- X post dates use ET. Conversions: Jensen Huang 2026-07-24 13:18 UTC = 9:18 AM ET Jul 24. Anthropic 2026-07-27 22:10 UTC = 6:10 PM ET Jul 27. Sacks 2026-12-10 14:42 UTC = 9:42 AM ET Dec 10.

## Scoring conventions (estimates, not sourced facts)

- horizon_years: measured from today (2026-12-15) to when the mechanism takes effect. 0.0 if already in effect or if the item is a statement or release with immediate effect.
- gating_index: 0.0 = permissionless/open; 1.0 = access needs new registration, ID or compliance standing. Scored on the access burden the item adds above the current baseline.
- delivery_reliability: 0.1–1.0 confidence that the stated mechanism ships on time. For actor statements it is the confidence that the statement is the actor's public position, not that any policy follows.
- falsifiable_12m_indicator: measured to 2027-12-15.

## Entries

### 1. us_eo_14318_data_center_permitting (executive_action, US-FED)
- Verified: whitehouse.gov page loaded (HTTP 200); header shows "July 23, 2025", "Executive Order 14318". Quote is from Section 1.
- Scores: horizon 0.0, the order directs action now. gating 0.2, it eases permitting and adds no access gate for users. reliability 0.7, executive direction is in force, but actual permitting speed depends on agencies.

### 2. us_eo_14365_national_ai_policy_framework (executive_action, US-FED)
- Verified: whitehouse.gov page loaded (HTTP 200); "December 11, 2025", "Executive Order 14365". Quote is Section 2 Policy.
- Scores: horizon 0.0. gating 0.2, it targets state rules rather than user access; Section 5 lets BEAD funds be conditioned on state AI laws, a mild conditional gate. reliability 0.6, the legislative framework needs Congress, and the order only sets up challenges and evaluations.

### 3. us_eo_14409_voluntary_frontier_model_framework (executive_action, US-FED)
- Verified: whitehouse.gov page loaded (HTTP 200); "June 2, 2026", "Executive Order 14409". Quote is Section 3(c).
- Scores: horizon 0.0. gating 0.2, the framework is voluntary and Section 3(c) rules out mandatory licensing. reliability 0.7, voluntary participation is uncertain.

### 4. bis_ifr_remote_access_advanced_semiconductors (executive_action, US-FED)
- Verified: Federal Register API record and public-inspection PDF downloaded. Title "Addressing Remote Access to Advanced Semiconductors", document 2026-23529, published and effective 2026-11-19, 91 FR 74970. An agency rule is not one of the schema tiers exactly; executive_action is the closest fit.
- Scores: horizon 0.0, effective on publication. gating 0.8, new license requirements and customer due diligence for covered exports and remote compute. reliability 0.8, it is in effect as an interim final rule, though comments or later changes are possible.

### 5. ca_sb53_transparency_frontier_ai_act (enacted_law, US-CA)
- Verified: leginfo bill text read through WebFetch (curl got 403). Shows "CHAPTER 138", "Approved by Governor September 29, 2025." Quote is from Business and Professions Code 22757.12(a). Frontier model threshold in the text: trained using more than 10^26 operations.
- Scores: horizon 0.0. gating 0.4, disclosure and reporting duties on large frontier developers, no user ID gate. reliability 0.9, enacted and in force.

### 6. ca_eo_n_16_26_rsi_shutdown_preparation (executive_action, US-CA)
- Verified: signed order PDF linked from the governor's Dec 11, 2026 release; downloaded, text layer present, dated "11th day of December 2026". The order is preparatory: RSI caps and shutdown authority depend on legislation.
- Scores: horizon 0.0 for the preparatory work. gating 0.5, it prepares for caps and disclosure duties but imposes none itself. reliability 0.5, the caps and shutdown powers need bills to pass.

### 7. tx_hb149_responsible_ai_governance_act (enacted_law, US-TX)
- Verified: capitol.texas.gov history shows "Signed by the Governor" 06/22/2025 and "Effective on 1/1/26". Enrolled text downloaded. Quote is Section on prohibited discriminatory intent (text wraps across lines).
- Scores: horizon 0.0, in effect since Jan 1, 2026. gating 0.3, conduct prohibitions, plus a regulatory sandbox program (Chapter 553). reliability 0.9.
- Mechanism caveat: liability_safe_harbor is the closest listed mechanism because of the sandbox program; it is an approximation.

### 8. ny_raise_act_signed (enacted_law, US-NY)
- Verified: governor.ny.gov release dated "December 19, 2025" (read through WebFetch; saved as src/ny_hochul_raise.md). Used only this release, as instructed. Quote is from the release.
- Effective date UNCONFIRMED. Secondary sources mention later chapter amendments and a January 1, 2027 effective date; the NY Senate bill page and a later governor page returned 403, so neither was checked. horizon_years is set to 0.0 and should be revisited once the effective date is confirmed from an official source.

### 9. il_sb315_ai_safety_measures_act (enacted_law, US-IL)
- Verified: Illinois General Assembly bill status page (WebFetch). Actions: "6/26/2026 Senate Sent to the Governor", "7/06/2026 Senate Governor Approved", "Public Act 104-0538", "Effective Date January 1, 2027". Quote is from the bill synopsis on that page, not the statute text.
- Scores: horizon 0.05, about 17 days until Jan 1, 2027. gating 0.5, frameworks, audits, disclosure statements and fees for large frontier developers. reliability 0.85.

### 10. eu_reg_2026_1744_digital_omnibus_ai (enacted_law, EU)
- Verified: EUR-Lex text read through WebFetch (PDF download returned an empty 202 response). "Regulation (EU) 2026/1744 ... of 8 July 2026", OJ 24.7.2026. Quote is from recital (40).
- Scores: horizon 1.0, Annex III high-risk obligations apply from 2 December 2027 (about 1 year away); Annex I high-risk from 2 August 2028. gating 0.6, high-risk conformity obligations. reliability 0.8, adopted law, but further delay is possible.

### 11. us_safe_ai_act_discussion_draft (proposed_bill, US-FED)
- Verified: draft PDF from sarajacobs.house.gov (108 pages, created Dec 1, 2026). Rep. Beyer's release of December 2, 2026 says the members "released the discussion draft text". It is a discussion draft, not confirmed as formally introduced, so tier is proposed_bill. Quote is from SEC. 703.
- Scores: horizon 1.0, placeholder for uncertain future action. gating 0.7, federal safety requirements, pre-deployment notice and limits on weight releases pending remediation. reliability 0.3, draft stage.

### 12. openai_gpt_oss_open_weight_release (technical_release, GLOBAL)
- Verified: openai.com page loaded (HTTP 200), dated "August 5, 2025".
- Scores: horizon 0.0. gating 0.0, Apache 2.0 open weights. reliability 1.0, released.

### 13. deepseek_v4_preview_open_weights (technical_release, GLOBAL)
- Verified: DeepSeek API docs page loaded, "DeepSeek-V4 Preview Release 2026/04/24"; links open weights on Hugging Face.
- Scores: horizon 0.0. gating 0.0. reliability 1.0, released.

### 14. nvidia_nemotron_3_5_decision_open_model (technical_release, GLOBAL)
- Verified: NVIDIA technical blog loaded, dated "Dec 15, 2026"; download links on Hugging Face.
- Scores: horizon 0.0. gating 0.0. reliability 1.0, released.
- Cutoff: dated on the cutoff day.

### 15. jensen_huang_open_weights_letter_post (actor_signal, GLOBAL)
- Verified: X post 2080643682408321103 by @JensenHuang, created 2026-07-24 13:18 UTC (9:18 AM ET). The letter itself is attached as images and was not transcribed; the quote is from the post text.
- Scores: horizon 0.0. gating 0.0, argues against restrictions. reliability 0.9 as a statement of position.

### 16. anthropic_position_open_weights_models (actor_signal, GLOBAL)
- Verified: anthropic.com page "Our position on open-weights models", "Published Jul 27, 2026". The matching @AnthropicAI post 2081864750296658008 (2026-07-27 22:10 UTC = 6:10 PM ET) links to it and was confirmed by ID.
- Scores: horizon 0.0. gating 0.3, the post opposes bans but supports chip export limits and mandatory safety testing of capable models. reliability 0.9 as a statement.

### 17. david_sacks_p_orwell_vs_p_doom (actor_signal, US-FED)
- Verified: X post 2131036907215990871 by @DavidSacks, created 2026-12-10 14:42 UTC (9:42 AM ET).
- Scores: horizon 0.0. gating 0.0, a statement, not a rule. reliability 0.9 as a statement.
- Mechanism caveat: safety_eval_transparency is a loose fit; no listed mechanism matches a stance on surveillance risk.

### 18. uk_plan_for_britain_trusted_ai (actor_signal, UK)
- Verified: gov.uk release loaded, "Published: 15 December 2026", from No 10 and "The Rt Hon Andy Burnham MP". It announces a plan, not a law, so tier is actor_signal.
- Scores: horizon 0.0. gating 0.3, guardrails proposed for public-sector AI. reliability 0.6, plan not yet published in detail or legislated.
- Cutoff: dated on the cutoff day.

## Dropped candidates

- Pedro Domingos: dropped. No new search was run in this finishing pass; earlier review of his recent posts (since 2026-06-01) found commentary and replies but no clear, citable policy stance that fit the ledger.
- NSPM-19 (Dec 11, 2026): verified, but it is about federal cybersecurity and critical infrastructure, lower signal for the open vs. closed and AI governance questions.
- EO 14434 "Inaugurating the Era of Super Intelligence" (Sep 29, 2026): verified, but it only changes federal terminology from AI to SI.
- EO 14320 export of the American AI stack, EO 14363 Genesis Mission, Jan 2026 semiconductor tariff proclamation, Ratepayer Protection Pledge (Mar 2026): fetched, left out to keep the count within 18 and the mix balanced.
- Doral Declaration (Dec 15, 2026): G20 statement, mentions SI only in passing.
- S. 5417 AI Emergency Button Act (introduced Sep 16, 2026): verified, left out for space; the SAFE AI draft covers shutdown and emergency powers.
- Warner July 2026 draft "Safeguarding Against Fabricated Exploitation Through Artificial Intelligence Act": a different bill with a similar short name; not used to avoid confusion with the House SAFE AI Act.
- CREATE AI Act (H.R. 2385): Beyer's release says it passed the House Dec 14, 2026 and awaits the Senate; not enacted, left out for space.
- Sacks posts of Dec 11 ET (open source as software freedom, 03:54 UTC Dec 12) and Dec 15 (liability shutting out open models): verified, left out to avoid overweighting one actor.
- EU AI Act GPAI code of practice and UK 2025 items: not checked to primary text.

## Caveats

- Cutoff-day items: nvidia_nemotron_3_5_decision_open_model and uk_plan_for_britain_trusted_ai are dated Dec 15, 2026.
- NY RAISE Act effective date is unconfirmed (see entry 8).
- The BIS rule is classed as executive_action because the schema has no "agency rule" tier.
- The Illinois quote comes from the bill synopsis on the status page.
- Mechanism tags for Texas HB 149 and the Sacks post are approximations (see entries 7 and 17).
- Scores are estimates by X Scout, not sourced facts.
- A separate request to create profiles of major players and politicians (pt82u) was not part of this finishing pass and was not done.
