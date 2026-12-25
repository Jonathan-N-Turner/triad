title: Triad pending laws and appeals list, with public points of contact
purpose: Separate list (the scorer does not read it) of bills still moving, laws not yet in force, and cases on appeal or pending, for Jonathan-N-Turner/triad. Each item gives its stage, next date, how it would move the needle (my read), and an official public point of contact. For X Scout to put in the batch PR; Neon decides what to wire in.
owner: Core Nerd (research/library)
layer: 4
status: draft
created: 2026-12-16
updated: 2026-12-16
sources: per item in DATA-triad-pending-laws-appeals-2026-12-16.jsonl (all accessed 2026-12-16)
related: DATA-triad-candidates-dockets-2026-12-16.jsonl; REF-triad-candidates-dockets-2026-12-16.md; DATA-triad-pending-laws-appeals-2026-12-16.jsonl
next: X Scout de-dups and adds to the batch PR as a separate file; Neon decides whether to wire it in; JT rules on a point-of-contact field

NOT CLEARED FOR OUTSIDE USE

## Scope and method
- My slice: bills still moving, and laws or cases on appeal or still pending. Federal comment periods and rulemakings are VSP GovCon's, except DOE Speed to Power (task exception) and the FTC AI accuracy statement (added on the parent's steering message).
- Carried over = reuses an id from our 15 candidate rows. A carried row is kept if it is pending, on appeal, or has a future date.
- Mechanism and direction are MY READ, layer 5, using the 15 MechanismCodes in engine/schemas.py (read from raw GitHub today).
- Contacts are official public channels only (bill pages, committee pages, clerk or court sites, agency pages). No personal emails, phones or addresses. Attorney contact details printed on court filings were not copied.
- The triad schema has no contact field. Contacts sit in the JSONL `poc` list for Neon.
- Every PDF fetched today extracted with poppler. None failed.

## Items (14: 8 carried over, 6 new)

| id | origin | jurisdiction | stage | next date | mechanism read (L5) | label |
| --- | --- | --- | --- | --- | --- | --- |
| tx_sb2420_preliminary_injunction_2025 | carried | US-TX | 5th Cir. appeal; argued Aug 4, 2026; no merits ruling found (docket entries to Dec 10) | none found | mandatory_id_kyc: up if Texas wins, down if challengers win | FACT |
| us_scotus_netchoice_v_fitch_ms_age_verification_stay_2025 | carried | US-MS | 5th Cir. vacated renewed PI and remanded Nov 19, 2026; mandate Dec 10 | none found | mandatory_id_kyc: up if state prevails on remand, down if NetChoice does | FACT |
| ut_sb142_app_store_accountability_act_2025 | carried | US-UT | amended by HB 498; CCIA suit dismissed Apr 21, 2026 | 2027-05-06 duties begin | mandatory_id_kyc: up when duties start, down if repealed or blocked | FACT |
| la_act_185_app_store_age_verification_reenacted_2026 | carried | US-LA | enacted May 15, 2026; no suit found | 2027-07-01 effective | mandatory_id_kyc: up on effective date | FACT |
| ca_ab1043_digital_age_assurance_act_2025 | carried | US-CA | chaptered; no suit against AB 1043 found | 2027-01-01 operative | mandatory_id_kyc: up, smaller (self-declared age) | FACT |
| co_sb26_189_admt_repeal_reenact_2026 | carried | US-CO | signed May 14, 2026; xAI v. Weiser enforcement stay in force; no PI motion seen through Nov 16 | 2027-01-01 effective | safety_eval_transparency: up if effective and stay lifts, down if enjoined | FACT |
| ferc_large_load_show_cause_orders_2026 | carried | US-FED | pending at FERC; PJM rehearing requests dismissed Sept 21, 2026 as not final | 2026-12-16 answers due (PJM, MISO) | energy_permitting_expansion: up if reforms accepted | FACT |
| ferc_pjm_colocation_rehearing_compliance_el25_49_002 | carried | US-FED | compliance pending; PJM sought 90-day extension July 28, 2026 | null (extension outcome not confirmed) | energy_permitting_expansion: up if compliance accepted | FACT |
| doe_speed_to_power_rfi_2025 | new (exception) | US-FED | RFI closed; 369 responses | closed 2025-11-21 | OPEN - pending read | FACT |
| ftc_ai_accuracy_policy_statement_ftc_2026_0859 | new (steering) | US-FED | proposed policy statement; comments closed; no final found | closed 2026-07-31 | state_patchwork_preemption: up if finalized (approximate) | FACT |
| netchoice_v_yost_ohio_social_media_parental_consent_cert_26a557 | new | US-OH | 6th Cir. decided June 18, 2026; cert time extended | 2027-01-02 cert deadline | mandatory_id_kyc: depends on outcome; 6th Cir. direction not read | FACT |
| us_hr7757_kids_act_2026 | new | US-FED | passed House June 29, 2026; Senate Commerce since July 13, 2026 | none found | mandatory_id_kyc, safety_eval_transparency: up if enacted | FACT |
| us_hr3149_app_store_accountability_act_2025 | new | US-FED | in House Energy and Commerce since Dec 11, 2025 | none found | mandatory_id_kyc: up if enacted | FACT |
| co_hb26_1263_conversational_ai_2026 | new | US-CO | signed May 29, 2026 | 2027-01-01 effective | safety_eval_transparency, mandatory_id_kyc: up if effective | FACT |

Carried rows not kept, with reasons:
- doe_sec403_large_load_interconnection_anopr_rm26_4_2025: superseded. Note: FERC OPP says RM26-4-000 "remains open for comments", which is VSP GovCon's lane.
- ferc_spp_hill_large_load_order_er26_247: in effect since Jan 15, 2026; no pending appeal found.
- nrc_advance_act_updated_mission_statement_2025: done; nothing pending.
- nrc_part53_final_rule_2026: effective Apr 29, 2026; no challenge found. NRC court papers that turned up concern Palisades restart, not Part 53. nrc.gov PDFs returned 403 to curl; one was read via WebFetch.
- nrc_streamlining_contested_adjudications_rule_2026: effective Dec 3, 2026; no challenge found.
- us_scotus_fsc_v_paxton_age_verification_upheld_2025: decided.
- co_sb25b_004_ai_act_delay_2025: superseded; folded into the Colorado SB26-189 item.

## Points of contact and named sponsors (for X Scout attribution)
Full lists with source links are in the JSONL. Summary:
- Texas SB 2420: author Sen. Paxton; House sponsors Fairly, Patterson, González (Mary), Button (capitol.texas.gov). Parties: SEAT, CCIA, AG Ken Paxton.
- Utah: HB 498 sponsors Rep. Dunnigan and Sen. Weiler. Dismissed suit: CCIA v. Brown and Hass.
- Louisiana Act 185: Rep. Beau Beaullieu.
- California AB 1043: Asm. Wicks; Sen. Umberg.
- Colorado SB26-189: Sen. Rodriguez, Sen. Coleman, Rep. Duran, Rep. Bacon. xAI v. Weiser parties: X. AI LLC, United States (intervenor), AG Weiser.
- Colorado HB26-1263: Rep. Camacho, Rep. Mabrey, Sen. Carson, Sen. Jodeh.
- Mississippi: NetChoice v. Fitch.
- Ohio: NetChoice v. Yost (26A557).
- FERC show cause: six RTO/ISOs EL26-67 to EL26-72; rehearing requesters listed in the JSONL.
- H.R. 7757: Rep. Guthrie. H.R. 3149: Rep. John James.

## Open conflicts (none closed)
1. Texas 5th Cir. case number: "25-51073 & 26-50001" on 5th Cir. filings vs "(25-50001)" on the SCOTUS 25A1390 docket. Both kept.
2. Colorado SB 24-205 status on June 30, 2026: availablelaw.com says operative June 30 with enforcement stayed; meilynx.com says replaced before its June 30 start. Both secondary. The xAI v. Weiser order (ECF 24, Apr 27, 2026) has now been read: it stays enforcement but does not say whether SB 24-205 became operative. SB26-189 Section 5 makes the act, including the repeal and reenact, effective Jan 1, 2027. That does not fit "replaced before June 30", but the conflict stays OPEN until the SB 24-205 / SB25B-004 text is re-read.
3. Colorado stay scope: the earlier proposed order (ECF 18-1) limited it to xAI; the entered ECF 24 order has no party limit.
4. Colorado xAI PI-motion deadline: Dec 17, 2026 is a secondary calculation (ppc.land) that depends on what "final adoption" of the rules means. UNVERIFIED.
5. Utah effective dates: 2025 SB 142 duties May 6, 2026 vs HB 498 "Beginning May 6, 2027". Chapter cite 13-75 (2025 text we quoted) vs 13-76 (HB 498). Not reconciled.
6. Louisiana effective date: Act 481 history 07/01/2026 vs Act 185 July 1, 2027 (by design).
7. FERC ER27 comment deadlines: secondary table only (Foley via JD Supra, Dec 3, 2026), several with pending extension motions. UNVERIFIED.

## Speed to Power result: ROW (not dropped)
- Official notice: Federal Register, Sept 18, 2025, FR Doc 2025-18058, 90 FR 45032, Grid Deployment Office. https://www.federalregister.gov/documents/2025/09/18/2025-18058
- Comment deadline: "Responses to the RFI must be received by 5:00 p.m. (ET) on November 21, 2025." Closed.
- Comment channel: email to the DOE program mailbox named in the notice, SpeedtoPowerRFI@hq.doe.gov (decoded from the FR page's protected address). DOE follow-up page: https://www.energy.gov/oe/speed-power-stakeholder-input-and-doe-actions ("DOE received 369 responses").
- Verified quote (134 characters, machine-checked against the FR text): "Large-scale electricity demand growth is occurring at a pace and scale that presents significant challenges to the U.S. electric grid."
- Mechanism: OPEN - pending read. The RFI asks for information and imposes nothing.

## FTC AI accuracy statement (steering item)
- Official: FR Doc 2026-13628, published July 7, 2026, 91 FR 41638. "Proposed policy statement; request for comments."
- Comment deadline: July 31, 2026. Closed. No final statement found in the Federal Register.
- POC: https://www.regulations.gov/docket/FTC-2026-0859 (403 to curl; link taken from the FR notice and the FR API, docket FTC-2026-0859). The FTC pages found in search returned 404.
- Verified quote (98 characters): "consumers have a reasonable expectation that AI systems aim to give truthful and accurate outputs."

## Could not verify
- Whether the Fifth Circuit has issued a merits decision on SB 2420 after the Aug 4, 2026 argument. Latest entries seen are Dec 9-10, 2026.
- Whether FERC granted PJM's EL25-49 extension, and whether PJM filed the remaining compliance.
- Mississippi next steps on remand (PACER not read).
- Direction of the Sixth Circuit ruling in NetChoice v. Yost.
- Colorado rules adoption date (Nov 19, 2026) from a primary source.
- H.R. 2347 permitting bill: congress.gov timed out or returned 403, so not added.
- Outcome of the NetChoice v. Bonta (AB 56) PI hearing set for Dec 14, 2026. Not an AB 1043 challenge, so not added.

## Export format

### Initial read
Most movement since our 15 rows is in the courts. The Fifth Circuit vacated NetChoice's renewed Mississippi injunction on Nov 19, 2026, and the SB 2420 appeal was argued Aug 4, 2026 with no ruling found. Utah pushed its app-store duties to May 6, 2027, and the CCIA suit there was dismissed. Colorado is the most tangled: the xAI stay, SB26-189's Jan 1, 2027 start, and the chatbot law all land together. On the grid side, the FERC show-cause dockets are live, with answers due today, Dec 16, 2026.

### Threads worth pulling
- Fifth Circuit SB 2420 merits opinion, and any cert petition after it.
- Mississippi remand schedule in S.D. Miss. 1:24-cv-170.
- xAI v. Weiser docket after Nov 16, 2026: whether xAI filed its PI motion.
- FERC orders on the ER27 large-load filings and on EL25-49 compliance.
- Ohio NetChoice v. Yost cert petition, due by Jan 2, 2027.
- Senate action on H.R. 7757.

### Which to dig and why
- SB 2420 merits: a ruling would settle the lead app-store case and likely shape Utah, Louisiana and the federal bill. Hunt the 5th Cir. opinions page and the CourtListener docket.
- Colorado: the open conflict affects whether SB 24-205 ever operated. Hunt the SB25B-004 and SB 24-205 text and the Department of Law rules notice.
- FERC: answers were due today, and later orders will decide whether the reforms land. Hunt FERC eLibrary entries for EL26-67 to EL26-72 and EL25-49 (ferc.gov returned 403 on some pages today).

## Decisions needed
- JT: whether triad gets a real point-of-contact field (schema edits), or contacts stay in this separate file.
- JT or Neon: whether closed items (Speed to Power RFI, FTC statement with comments closed) stay on the list for history.
- Team: whether the Colorado conflict can be closed after a re-read of SB 24-205 / SB25B-004.
