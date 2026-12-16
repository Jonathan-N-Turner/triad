# X Scout provenance — Wave 2, compiled 2026-12-15

Researcher: **X Scout**. Compiled: **2026-12-15**.

Quoted text is copied verbatim from the saved source named for that row. It was not rewritten. `horizon_years`, `gating_index`, and `delivery_reliability` are X Scout estimates, measured from 2026-12-15, not sourced facts. `horizon_years` is 0 when the instrument or release was already in effect on that date. It is greater than 0 when a stated duty or promised delivery was still in the future.

## Schema

`engine/schemas.py` accepts the same 13 mechanisms JT listed, including `anti_surveillance_sovereignty`. There is no difference to note. No other mechanism was used.

## Where the files went

| File | Count | Why |
| --- | --- | --- |
| `data/instruments/ledger_entries_wave2_2026-12-15.jsonl` | 18 | Laws, orders, regulator instruments, and technical releases. |
| `data/signals/ledger_entries_wave2_2026-12-15.jsonl` | not created | No actor statement was verified for this drop. |
| `docs/x-scout/wave2-sources/` | fetched pages | Plain text, HTML, markdown, or PDF saved so each quote can be checked. |

HTML pages were saved as fetched and also converted to `.txt` (tags removed, entities decoded). PDFs were saved and converted with `pdftotext -layout`. Ofcom, the Llama 4 blog, and EUR-Lex were saved from the fetch tool as markdown because a direct download returned 403 or an empty 202. Each `section_or_quote` is a substring of the saved text file named below, 240 characters or less.

## Counts by domain

| Domain | Records |
| --- | --- |
| Digital ID, age assurance, KYC, or identity wallets | 5 |
| Energy, nuclear, and grid or datacenter power | 3 |
| Local AI hardware | 3 |
| Open-weight releases | 4 |
| Non-US AI control or sovereignty | 3 |
| **Total** | **18** |

## Records

| id | date | tier | domain | source |
| --- | --- | --- | --- | --- |
| `uk_ofcom_highly_effective_age_assurance_2025` | 2025-01-16 | executive_action | age assurance | https://www.ofcom.org.uk/online-safety/protecting-children/age-checks-to-protect-children-online |
| `au_social_media_minimum_age_commencement_2025` | 2025-07-29 | enacted_law | age assurance | https://www.legislation.gov.au/F2025N00628/asmade/2025-07-30/text/original/pdf |
| `tx_sb2420_app_store_age_verification` | 2025-05-27 | enacted_law | age assurance | https://capitol.texas.gov/tlodocs/89R/billtext/html/SB02420F.HTM |
| `eu_age_verification_blueprint_2025` | 2025-07-14 | executive_action | age assurance | https://digital-strategy.ec.europa.eu/en/news/commission-makes-available-age-verification-blueprint |
| `eu_impl_reg_2025_1569_digital_identity_wallet` | 2025-07-29 | enacted_law | identity wallet | https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32025R1569 |
| `us_eo_14302_nuclear_industrial_base` | 2025-05-23 | executive_action | nuclear | https://www.whitehouse.gov/presidential-actions/2025/05/reinvigorating-the-nuclear-industrial-base/ |
| `ferc_pjm_colocation_order_el25_49` | 2025-12-18 | executive_action | grid | https://www.ferc.gov/sites/default/files/2025-12/E-1%20EL25-49-000.pdf |
| `doe_ai_datacenter_federal_site_selection_2025` | 2025-07-24 | executive_action | datacenter power | https://www.energy.gov/articles/doe-announces-site-selection-ai-data-center-and-energy-infrastructure-development-federal |
| `nvidia_dgx_spark_shipping_2025` | 2025-10-13 | technical_release | local hardware | https://nvidianews.nvidia.com/news/nvidia-dgx-spark-arrives-for-worlds-ai-developers |
| `amd_ryzen_ai_max_unified_memory_2025` | 2025-01-06 | technical_release | local hardware | https://www.amd.com/en/newsroom/press-releases/2025-1-6-amd-announces-expanded-consumer-and-commercial-ai-.html |
| `apple_mac_studio_m3_ultra_2025` | 2025-03-05 | technical_release | local hardware | https://www.apple.com/newsroom/2025/03/apple-unveils-new-mac-studio-the-most-powerful-mac-ever/ |
| `meta_llama4_scout_maverick_open_weights` | 2025-04-05 | technical_release | open weights | https://ai.meta.com/blog/llama-4-multimodal-intelligence/ |
| `qwen3_open_weights_2025` | 2025-04-29 | technical_release | open weights | https://qwenlm.github.io/blog/qwen3/ |
| `gemma3_open_models_2025` | 2025-03-12 | technical_release | open weights | https://blog.google/innovation-and-ai/technology/developers-tools/gemma-3/ |
| `mistral_small3_apache_2025` | 2025-01-30 | technical_release | open weights | https://mistral.ai/news/mistral-small-3/ |
| `cn_cac_ai_generated_content_labeling_2025` | 2025-03-14 | enacted_law | China labeling | https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm |
| `eu_gpai_code_of_practice_2025` | 2025-07-10 | executive_action | EU GPAI | https://digital-strategy.ec.europa.eu/en/news/general-purpose-ai-code-practice-now-available |
| `eu_guidelines_prohibited_remote_biometric_id_2025` | 2025-07-29 | executive_action | anti-surveillance | https://ai-act-service-desk.ec.europa.eu/sites/default/files/2026-01/guide-prohibited_en.pdf |

Quote check files:

| id | saved text |
| --- | --- |
| `uk_ofcom_highly_effective_age_assurance_2025` | `docs/x-scout/wave2-sources/uk_ofcom_age_checks.md` |
| `au_social_media_minimum_age_commencement_2025` | `docs/x-scout/wave2-sources/au_smma_instrument_pdf.txt` |
| `tx_sb2420_app_store_age_verification` | `docs/x-scout/wave2-sources/tx_sb2420_enrolled.txt` |
| `eu_age_verification_blueprint_2025` | `docs/x-scout/wave2-sources/eu_age_verification_blueprint.txt` |
| `eu_impl_reg_2025_1569_digital_identity_wallet` | `docs/x-scout/wave2-sources/eu_impl_reg_2025_1569.md` |
| `us_eo_14302_nuclear_industrial_base` | `docs/x-scout/wave2-sources/us_eo_14302.txt` |
| `ferc_pjm_colocation_order_el25_49` | `docs/x-scout/wave2-sources/ferc_el25_49.txt` |
| `doe_ai_datacenter_federal_site_selection_2025` | `docs/x-scout/wave2-sources/doe_ai_sites.txt` |
| `nvidia_dgx_spark_shipping_2025` | `docs/x-scout/wave2-sources/nvidia_dgx_spark.txt` |
| `amd_ryzen_ai_max_unified_memory_2025` | `docs/x-scout/wave2-sources/amd_ryzen_ai_max.txt` |
| `apple_mac_studio_m3_ultra_2025` | `docs/x-scout/wave2-sources/apple_mac_studio.txt` |
| `meta_llama4_scout_maverick_open_weights` | `docs/x-scout/wave2-sources/meta_llama4_blog.md` |
| `qwen3_open_weights_2025` | `docs/x-scout/wave2-sources/qwen3.txt` |
| `gemma3_open_models_2025` | `docs/x-scout/wave2-sources/gemma3.txt` |
| `mistral_small3_apache_2025` | `docs/x-scout/wave2-sources/mistral_small3.txt` |
| `cn_cac_ai_generated_content_labeling_2025` | `docs/x-scout/wave2-sources/cn_cac_labeling.txt` |
| `eu_gpai_code_of_practice_2025` | `docs/x-scout/wave2-sources/eu_gpai_code_press.txt` |
| `eu_guidelines_prohibited_remote_biometric_id_2025` | `docs/x-scout/wave2-sources/eu_prohibited_practices.txt` |

The Texas signature date (05/27/2025) and effective date (1/1/26) are on `docs/x-scout/wave2-sources/tx_sb2420_history.txt`, not in the enrolled HTML. The quote is from the enrolled text. The nuclear order page is dated May 23, 2025 and is Executive Order 14302. The FERC PDF is dated "Issued December 18, 2025". The DOE page date line is July 24, 2025. A July 23, 2025 line on that page is the previous press release, not this one. The CAC notice page is dated 2025-03-14 and the instrument itself is signed 2025-03-07. The row uses the publication date. Article 14 of the same page says the measures take effect on 2025-09-01. The Commission guidelines PDF is headed "Brussels, 29.7.2025" and "C(2025) 5052 final".

## Score estimates

- **Ofcom.** Horizon 0: the July 2025 deadline had passed. Gating 0.75: highly effective age assurance is required to reach pornography, and self-declaration does not qualify. The page also says privacy rights are to be protected, so this is not a universal identity gate. Reliability 0.85: the guidance and an enforcement programme were published; compliance is still an enforcement question.
- **Australia.** Horizon 0: the instrument sets 10 December 2025, which had passed. Gating 0.8: it brings the social media minimum-age duty into effect. The instrument does not state the age number. Reliability 0.9: it is a registered notifiable instrument.
- **Texas SB 2420.** Horizon 0: the history page says effective 1/1/26, which had passed. Gating 0.7: app stores must verify an age category when an account is created. Reliability 0.9: signed law.
- **EU age-verification blueprint.** Horizon 0: the blueprint was released on 14 July 2025. Gating 0.55: it is a privacy-preserving over-18 proof for a pilot, not a mandate that every service adopt it. Reliability 0.65: first version, for Member States and platforms to take up.
- **Regulation (EU) 2025/1569.** Horizon 0: the saved text says Articles 6 to 9 apply from 19 August 2026, which had passed by the compilation date. Gating 0.5: wallet users can obtain and present electronic attestations of attributes. Reliability 0.85: adopted implementing regulation. The fetch of the HTML inserted a period inside one earlier word ("attrib.utes"). The quote is from a later sentence that does not contain that artifact. A PDF download from EUR-Lex returned an empty body.
- **EO 14302.** Horizon 3.0: Section 4 of the same page sets a 2030 target for uprates and new large reactors under construction. Three years is the estimate from 2026-12-15 to the start of 2030. Gating 0.1: the order pushes production and licensing; it does not add a user identity gate. Reliability 0.55: the order is in force, and the construction target is a direction to DOE.
- **FERC EL25-49.** Horizon 0: the order was issued 18 December 2025 and directed a compliance filing within 60 days. Gating 0.15: it sets transmission-service terms for co-located load, not an identity gate. Reliability 0.75: the finding is issued; the tariff rewrite depends on PJM's filing and a later Commission action.
- **DOE sites.** Horizon 0: the selection was announced 24 July 2025. Gating 0.15: access to the sites is a federal lease competition, not a public identity gate. Reliability 0.65: the page says solicitations were expected and partners could be selected. It does not announce a signed lease.
- **DGX Spark.** Horizon 0. Gating 0: a purchased local machine. Reliability 0.95: the 13 October 2025 page says NVIDIA will start shipping and that orders open on 15 October. A later fulfillment page was not fetched.
- **Ryzen AI Max.** Horizon 0. Gating 0. Reliability 0.9: the page says systems were expected starting in Q1 2025. A later "on sale" page was not fetched.
- **Mac Studio.** Horizon 0. Gating 0. Reliability 0.95: the page says pre-order that day and availability beginning 12 March 2025.
- **Llama 4.** Horizon 0. Gating 0.05: the page says the weights are open and downloadable. It does not quote the license, so a fully permissionless license was not assumed. Reliability 1.0: the page says Scout and Maverick are available for download. Behemoth is described as still training and is not a separate row.
- **Qwen3.** Horizon 0. Gating 0: the page says the dense models are open-weighted under Apache 2.0. Reliability 1.0: the page says the models are available. Actor is the Qwen Team, which is the byline on the page.
- **Gemma 3.** Horizon 0. Gating 0.05: the page calls them open models designed to run on devices and does not quote a license. Reliability 1.0: published model release.
- **Mistral Small 3.** Horizon 0. Gating 0: Apache 2.0. Reliability 1.0: the page says the checkpoints are being released.
- **China labeling rules.** Horizon 0: Article 14 takes effect 1 September 2025, which had passed. Gating 0.45: providers must label generated content. That is a platform duty, not a user identity check, so `mandatory_id_kyc` was not used. `safety_eval_transparency` is the listed mechanism that fits a labeling duty. Reliability 0.85: the notice was issued by the four named agencies. The quote is Chinese because that is the text of the page.
- **GPAI Code of Practice.** Horizon 0.63: the page says the rules become enforceable by the AI Office one year later for new models (2 August 2026, already past) and two years later for existing models (2 August 2027, about 230 days after 15 December 2026). Gating 0.35: the code is a voluntary way to demonstrate compliance, not a user identity gate. Reliability 0.7: the Commission had received the code; signing is voluntary. Mechanism is `safety_eval_transparency`.
- **Remote biometric identification guidelines.** Horizon 0: guidelines dated 29 July 2025 explaining a prohibition already in Regulation (EU) 2024/1689. Gating 0.25: the prohibition limits a law-enforcement practice and lists narrow exceptions. Reliability 0.8: Commission guidance, not a new statute. Mechanism is `anti_surveillance_sovereignty`. This is not a second copy of the 2024 AI Act row. That row uses different mechanisms and a 2024 date.

## Omitted, and why

- **Commerce IaaS customer-identification proposal (RIN 0694-AJ35).** The 29 January 2024 NPRM is outside the date window. The Federal Register publication of the 2026 Unified Agenda (14 August 2026) lists the action as withdrawn on 16 December 2025 and gives no Federal Register citation for a withdrawal notice. A row tagged `mandatory_id_kyc` would be scored as if the identification duty had been imposed. No listed mechanism means "proposed KYC duty withdrawn." Left out.
- **UK Artificial Intelligence (Regulation) Bill [HL] (HL Bill 76).** Parliament pages fetched for this drop say the bill was introduced on 4 March 2025 and that the 2024-26 session has prorogued and the bill will make no further progress. The long title is "A bill to make provision for the regulation of artificial intelligence; and for connected purposes." The publications page did not yield the bill PDF, and a direct download returned 403. The long title does not establish a specific mechanism. Saved as `uk_ai_bill.md` and `uk_ai_bill_news.md`. Left out.
- **xAI / SpaceX Super Intelligence open weights.** No in-window open-weight release was verified. The xAI blog index still shows the open release of Grok-1 on 17 March 2024, which is outside the window. The Grok 4 model card (20 August 2025) and the Grok 4.20 system card (7 April 2026) describe app and API deployment, not a weight release. A 11 December 2026 training-data summary for Grok 1.6T names SpaceX Super Intelligence LLC and does not say the weights were released. Left out.
- **Montana continuous facial-surveillance ban (MCA 44-15-104).** The legislature page says it was enacted as Section 4, Chapter 781, Laws of 2023. Outside the date window.
- **Further May 2025 nuclear orders, the ADVANCE Act, and the June 2026 FERC large-load show-cause orders.** Not added. EO 14302, the 18 December 2025 PJM order, and the 24 July 2025 DOE site selection were the energy records fetched in full. The ADVANCE Act was signed in 2024.
- **DGX Station as its own row.** The 13 October 2025 page used here is the DGX Spark shipping announcement. A separate Station ship date was not fetched.
- **Llama 4 Behemoth.** The Llama 4 page says it is still training and is not being released.
- **IaaS, state app-store bills other than Texas SB 2420, and other open-weight drops** were not added when a primary page in the date window was not saved.

## Open questions

1. The Australian instrument specifies the day section 63D takes effect and does not state the age. The under-16 figure lives in the 2024 amending Act, which is outside this window. Should a later row quote section 63D from the consolidated Act?
2. EO 14302 says "by 2030." Horizon 3.0 counts to the start of 2030. If that phrase means 31 December 2030, the horizon is about 4 years.
3. EUR-Lex did not return a PDF. The wallet quote is from the HTML fetch. One earlier sentence in that fetch shows a stray period inside "attributes." Worth a re-check against the Official Journal PDF.
4. Texas SB 2420's signature date is taken from the legislature history page. The enrolled HTML does not print the signature date.
5. Llama 4 and Gemma 3 are gated at 0.05 because their pages do not quote the license. If the license text should force a different gating value, that needs the license page.
6. The GPAI row uses the 10 July 2025 press release. A later Commission opinion, C(2025) 5361 of 1 August 2025, assesses the code as adequate. It was not given a second row.
7. Profiles and seed duplicates called out in the Wave 1 provenance were not touched.
