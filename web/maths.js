(function () {
  "use strict";

  const Engine = window.TriadEngine;
  const {
    TIER_LABELS,
    MECHANISM_LABELS,
    escapeHtml,
    safeUrl,
    fmtSigned,
    fmtPct,
    isDefaultActiveRecord,
  } = Engine;

  function fmtDeltaPct(after, before) {
    const d = (after - before) * 100;
    return `${d >= 0 ? "+" : ""}${d.toFixed(2)}%`;
  }

  const MECHANISM_DESCRIPTIONS = {
    mandatory_id_kyc: "Compulsory identity verification, biometric ID, or KYC for model/compute access.",
    central_licensing_gate: "Pre-release government licensing, kill-switch authority, or centralized approval gate.",
    open_weight_restriction: "Statutory ban, liability trap, or criminal/civil barrier on releasing open model weights.",
    open_weight_release: "Permissive, downloadable frontier or reasoning weights enabling independent self-hosting.",
    compute_reporting_threshold: "Mandatory reporting of training runs, FLOP thresholds, or cluster telemetry to state bodies.",
    state_patchwork_preemption: "Federal preemption overriding conflicting sub-national AI compliance regimes.",
    energy_permitting_expansion: "Expedited power generation, nuclear/grid interconnect, or datacenter permitting expansion.",
    conditional_benefit_gating: "Tying funding, compute access, or public benefits to policy compliance or behavioral conditions.",
    safety_eval_transparency: "Published frontier safety frameworks, red-team evals, incident reporting, or whistleblower protection.",
    local_hardware_capability: "Consumer or edge hardware breakthroughs shrinking the gap between local and cloud inference.",
    export_compute_control: "Cross-border semiconductor export caps, country tiers, or remote cloud-compute licensing.",
    liability_safe_harbor: "Explicit statutory protection shielding developers/deployers from strict or open-ended liability.",
    anti_surveillance_sovereignty: "Explicit pushback against state surveillance, encryption backdoors, or centralized capability capture.",
    autonomous_frontier_capability: "Shipped frontier autonomous execution, CBRN/cyber threshold crossings, or recursive automated AI R&D.",
    frontier_compute_monoculture: "Single-point-of-failure compute/cloud/software monoculture raising correlated systemic tail risk.",
    fiscal_tax_base_untethering: "Public revenue or household income shifts from human labor and ownership to centralized AI-profit or compute taxes funding dependent transfers.",
    human_review_erosion_rsi: "Human review is reduced or removed inside frontier AI R&D or recursive self-improvement loops.",
  };

  const TIER_DESCRIPTIONS = {
    enacted_law: "Binding legislation signed into force across a jurisdiction.",
    executive_action: "Presidential executive orders, BIS interim rules, court injunctions, or agency directives.",
    technical_release: "Shipped open weights, frontier systems, hardware, or deployed power/compute infrastructure.",
    proposed_bill: "Introduced legislation or discussion drafts not yet enacted.",
    actor_signal: "Verified public policy posture or discourse signal from key players (Tier B).",
  };

  const MATRIX_EXPLANATIONS = {
    coupling_oo: "Direct self-feedback of Orwellian control onto itself (set to 0 to avoid double-counting).",
    coupling_od: "How elevated Doom pressure spills into Orwellian control — e.g. catastrophic fear justifying centralized oversight.",
    coupling_oa: "How distributed Abundance feeds back into Orwellian control (negative under Sovereignty lens: broad capability resists capture).",
    coupling_do: "How centralized Orwellian control affects Doom risk: positive under Sovereignty (single point of failure), negative under Safety-First (oversight lowers tail risk).",
    coupling_dd: "Direct self-feedback of Doom onto itself (set to 0 to avoid double-counting).",
    coupling_da: "How rapid Abundance shifts Doom risk: slightly positive under Safety-First (faster capability proliferation), slightly negative under Sovereignty (defensive resilience).",
    coupling_ao: "Centralization drag on Abundance: how Orwellian licensing, KYC, and surveillance choke broad material and cognitive surplus.",
    coupling_ad: "Catastrophic-risk drag on Abundance: how heightened existential instability undermines long-term compounding surplus.",
    coupling_aa: "Direct self-feedback of Abundance onto itself (set to 0 to avoid double-counting).",
  };

  const PRESET_IDS = [
    { id: "eu_ai_act_2024", label: "EU AI Act" },
    { id: "eu_reg_2026_1744_digital_omnibus_ai", label: "EU Delay (\u22120.45\u00d7)" },
    { id: "deepseek_r1_open_weights_2025", label: "DeepSeek-R1" },
    { id: "hypothetical_gated_ubi_compute_2026", label: "Digital-ID Gated Dividend" },
  ];

  const COMPOSER_ARCHETYPES = [
    {
      id: "open_nuclear_open_weights",
      title: "Open Nuclear + Open Weights Push",
      mechanisms: ["energy_permitting_expansion", "open_weight_release"],
      tier: "enacted_law",
      T: 2.0,
      g: 0.0,
      r: 0.85,
      s: 1.0,
      spec: "Enacted Law \u00b7 T=2.0y \u00b7 g=0.00 \u00b7 r=0.85 \u00b7 s=+1.0\u00d7",
    },
    {
      id: "gated_compute_dividend",
      title: "Digital-ID Gated Compute Dividend",
      mechanisms: ["energy_permitting_expansion", "conditional_benefit_gating", "mandatory_id_kyc"],
      tier: "proposed_bill",
      T: 6.0,
      g: 0.80,
      r: 0.55,
      s: 1.0,
      spec: "Proposed Bill \u00b7 T=6.0y \u00b7 g=0.80 \u00b7 r=0.55 \u00b7 s=+1.0\u00d7",
    },
    {
      id: "doom_panic_licensing",
      title: "Doom-Panic Frontier Licensing Act",
      mechanisms: ["central_licensing_gate", "open_weight_restriction", "safety_eval_transparency"],
      tier: "enacted_law",
      T: 0.0,
      g: 0.0,
      r: 0.90,
      s: 1.0,
      spec: "Enacted Law \u00b7 Day-1 Force \u00b7 r=0.90 \u00b7 s=+1.0\u00d7",
    },
    {
      id: "kyc_court_injunction",
      title: "Court Injunction Blocking Mandatory KYC",
      mechanisms: ["mandatory_id_kyc"],
      tier: "enacted_law",
      T: 0.0,
      g: 0.0,
      r: 0.95,
      s: -1.0,
      spec: "Enacted Law \u00b7 Day-1 Force \u00b7 r=0.95 \u00b7 s=\u22121.0\u00d7",
    },
  ];

  const state = {
    bundle: null,
    lenses: [],
    records: [],
    realRecords: [],
    pipeRecordId: "eu_ai_act_2024",
    pipeLensId: "balanced",
    matrixLensId: "balanced",
    selectedMatrixKey: "coupling_od",
    mechFilter: "all",
    composerMechs: new Set(["energy_permitting_expansion", "conditional_benefit_gating", "mandatory_id_kyc"]),
    composerTier: "proposed_bill",
    composerLensId: "balanced",
    latestCustomJson: null,
  };

  function getLens(id) {
    return state.lenses.find((l) => l.id === id) || state.lenses[0];
  }

  /* ── Chapter Rail Scroll-Spy (IntersectionObserver + Edge Sync) ── */

  function initChapterRail() {
    const rail = document.getElementById("chapterRail");
    if (!rail) return;
    const links = Array.from(rail.querySelectorAll("[data-chapter]"));
    const sections = links
      .map((link) => document.getElementById(link.getAttribute("data-chapter")))
      .filter(Boolean);
    if (!sections.length) return;

    let currentId = sections[0].id;
    const visibleSet = new Set();

    function applyActive(id) {
      if (!id || id === currentId && links.some((l) => l.classList.contains("active") && l.getAttribute("data-chapter") === id)) {
        return;
      }
      currentId = id;
      for (const link of links) {
        const isMatch = link.getAttribute("data-chapter") === id;
        link.classList.toggle("active", isMatch);
        if (isMatch) {
          link.setAttribute("aria-current", "true");
          if (window.innerWidth < 1180 && rail.scrollWidth > rail.clientWidth) {
            const targetLeft = link.offsetLeft - rail.clientWidth / 2 + link.offsetWidth / 2;
            rail.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
          }
        } else {
          link.removeAttribute("aria-current");
        }
      }
    }

    function pickBestSection() {
      const docEl = document.documentElement;
      if (window.scrollY < 90) {
        applyActive(sections[0].id);
        return;
      }
      if (window.innerHeight + window.scrollY >= docEl.scrollHeight - 40) {
        applyActive(sections[sections.length - 1].id);
        return;
      }

      const anchorY = window.innerHeight * 0.24;
      let chosen = null;

      for (const sec of sections) {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= anchorY && rect.bottom > 80) {
          chosen = sec.id;
        }
      }
      if (!chosen && visibleSet.size) {
        for (const sec of sections) {
          if (visibleSet.has(sec.id)) {
            chosen = sec.id;
            break;
          }
        }
      }
      if (chosen) applyActive(chosen);
    }

    if ("IntersectionObserver" in window) {
      const observer = new window.IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) visibleSet.add(entry.target.id);
            else visibleSet.delete(entry.target.id);
          }
          pickBestSection();
        },
        {
          rootMargin: "-15% 0px -60% 0px",
          threshold: [0, 0.15, 0.5],
        }
      );
      sections.forEach((sec) => observer.observe(sec));
    }

    let ticking = false;
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(() => {
            pickBestSection();
            ticking = false;
          });
        }
      },
      { passive: true }
    );

    links.forEach((link) => {
      link.addEventListener("click", () => {
        const id = link.getAttribute("data-chapter");
        if (id) applyActive(id);
      });
    });
  }

  /* ── SVG Direct Pointer Scrubbing Helper ───────────────────────── */

  function bindSvgHorizontalScrub(svgEl, padL, padR, viewW, onRatio) {
    if (!svgEl) return;
    let dragging = false;

    function updateFromEvent(ev) {
      const rect = svgEl.getBoundingClientRect();
      if (!rect.width) return;
      const svgX = ((ev.clientX - rect.left) / rect.width) * viewW;
      const usable = viewW - padL - padR;
      const ratio = Math.max(0, Math.min(1, (svgX - padL) / usable));
      onRatio(ratio);
    }

    svgEl.addEventListener("pointerdown", (ev) => {
      dragging = true;
      if (svgEl.setPointerCapture) {
        try {
          svgEl.setPointerCapture(ev.pointerId);
        } catch (_e) {
          // Ignore pointer capture errors on synthetic events.
        }
      }
      updateFromEvent(ev);
    });

    svgEl.addEventListener("pointermove", (ev) => {
      if (!dragging) return;
      updateFromEvent(ev);
    });

    function stopDrag(ev) {
      if (!dragging) return;
      dragging = false;
      if (svgEl.releasePointerCapture && ev && ev.pointerId !== undefined) {
        try {
          svgEl.releasePointerCapture(ev.pointerId);
        } catch (_e) {
          // Ignore release errors.
        }
      }
    }

    svgEl.addEventListener("pointerup", stopDrag);
    svgEl.addEventListener("pointercancel", stopDrag);
  }

  /* ── 01: 4-Stage Pipeline Walkthrough ──────────────────────────── */

  function miniPoleRow(label, val, color, cls) {
    const pct = Math.min(50, Math.abs(val) * 50);
    const left = val >= 0 ? 50 : 50 - pct;
    return `
      <div class="pipe-pole-row">
        <span class="pipe-pole-key">${label}</span>
        <div class="pipe-mini-track">
          <div class="pipe-mini-mid"></div>
          <div class="pipe-mini-fill" style="left:${left.toFixed(1)}%; width:${pct.toFixed(1)}%; background:${color};"></div>
        </div>
        <span class="pipe-pole-val ${cls}">${fmtSigned(val, 2)}</span>
      </div>
    `;
  }

  function renderPipeline() {
    const rec = state.records.find((r) => r.id === state.pipeRecordId) || state.records[0];
    const lens = getLens(state.pipeLensId);
    if (!rec || !lens) return;

    const attr = Engine.scoreInstrument(rec, lens, { assumeEnacted: false, enableCoupling: true });

    document.querySelectorAll("[data-preset]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-preset") === rec.id);
    });

    const pipeMeta = document.getElementById("pipeMeta");
    const mechNames = rec.mechanisms.map((m) => MECHANISM_LABELS[m] || m).join(", ");
    const srcHref = safeUrl(rec.source_url);
    const srcLinkHtml =
      srcHref !== "#"
        ? `<a href="${escapeHtml(srcHref)}" target="_blank" rel="noopener" style="font-family:var(--mono); font-size:0.72rem;">Primary Source &nearr;</a>`
        : "";

    pipeMeta.innerHTML = `
      <div style="display:flex; justify-content:space-between; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:6px;">
        <div style="display:flex; align-items:baseline; gap:10px; flex-wrap:wrap;">
          <strong style="color:var(--text); font-size:0.95rem;">${escapeHtml(rec.title)}</strong>
          ${srcLinkHtml}
        </div>
        <span class="lean-pill lean-${escapeHtml(attr.dominant_lean)}">Net Lean: ${escapeHtml(attr.dominant_lean)}</span>
      </div>
      <div class="inst-meta">
        <span>${escapeHtml(rec.date)}</span>
        <span class="tier-chip">${escapeHtml(TIER_LABELS[rec.tier] || rec.tier)} (&tau;=${attr.tier_multiplier.toFixed(2)}, s=${fmtSigned(attr.effect_scale, 2)})</span>
        <span>Horizon T=${Number(rec.horizon_years).toFixed(1)}yr</span>
        <span>Gating g=${Number(rec.gating_index).toFixed(2)}</span>
        <span>Reliability r=${Number(rec.delivery_reliability).toFixed(2)}</span>
        <span>Clauses: ${escapeHtml(mechNames)}</span>
      </div>
    `;

    const stages = [
      {
        num: "Stage 01",
        arrow: "\u2192",
        name: "Signed Clause Sum",
        formula: `tanh(\u03c4=${attr.tier_multiplier.toFixed(2)} \u00b7 s=${fmtSigned(attr.effect_scale, 2)} \u00b7 \u03a3b)`,
        o: attr.raw_o,
        d: attr.raw_d,
        a: attr.raw_a,
      },
      {
        num: "Stage 02",
        arrow: "\u2192",
        name: "Temporal Discount",
        formula:
          attr.raw_a_pos > 1e-6
            ? `d = r\u00b72^(\u2212T/H) = ${attr.temporal_discount_factor.toFixed(3)}`
            : "Day-1 effect (w_A,+ = 0)",
        o: attr.timed_o,
        d: attr.timed_d,
        a: attr.timed_a,
      },
      {
        num: "Stage 03",
        arrow: "\u2192",
        name: "Gated Transfer",
        formula: `g=${Number(rec.gating_index).toFixed(2)} \u2192 +${attr.gated_transfer_to_o.toFixed(3)} to O`,
        o: attr.eff_o,
        d: attr.eff_d,
        a: attr.eff_a,
      },
      {
        num: "Stage 04",
        arrow: "\u0394p",
        name: "Coupled Net Shift",
        formula: `w_eff + C\u00b7w_eff (${lens.id})`,
        o: attr.net_o,
        d: attr.net_d,
        a: attr.net_a,
      },
    ];

    document.getElementById("pipelineCards").innerHTML = stages
      .map(
        (st) => `
        <div class="pipe-stage-col">
          <div>
            <div class="pipe-stage-idx">
              <span>${escapeHtml(st.num)}</span>
              <span style="color:var(--muted);">${escapeHtml(st.arrow)}</span>
            </div>
            <div class="pipe-stage-title">${escapeHtml(st.name)}</div>
            <div class="pipe-stage-eq">${escapeHtml(st.formula)}</div>
          </div>
          <div class="pipe-pole-rows">
            ${miniPoleRow("w_O", st.o, "var(--orwell)", "pole-o")}
            ${miniPoleRow("w_D", st.d, "var(--doom)", "pole-d")}
            ${miniPoleRow("w_A", st.a, "var(--abundance)", "pole-a")}
          </div>
        </div>
      `
      )
      .join("");
  }

  /* ── 02: Temporal Asymmetry SVG Lab ────────────────────────────── */

  const TEMPORAL_SVG_GEOM = { W: 520, H: 275, padL: 52, padR: 22, padT: 28, padB: 40, maxT: 15 };

  function renderTemporalLab() {
    const T = Number(document.getElementById("labTSlider").value);
    const H = Number(document.getElementById("labHSlider").value);
    const r = Number(document.getElementById("labRSlider").value);

    document.getElementById("labTVal").textContent = `${T.toFixed(1)} yr`;
    document.getElementById("labHVal").textContent = `${H.toFixed(1)} yr`;
    document.getElementById("labRVal").textContent = r.toFixed(2);

    const dNow = Engine.temporalDiscount(T, H, r);
    document.getElementById("labRetained").textContent = fmtPct(dNow);

    const gapPct = ((1 - dNow) * 100).toFixed(1);
    document.getElementById("labTemporalNote").textContent =
      T === 0
        ? `Delivered on Day 1 (T = 0) at execution reliability r = ${r.toFixed(2)}, promised Abundance retains ${fmtPct(dNow)} of its raw clause weight.`
        : `At T = ${T.toFixed(1)} yr (half-life H = ${H.toFixed(1)} yr, reliability r = ${r.toFixed(2)}), promised Abundance loses ${gapPct}% of its credit while immediate control remains at 100%.`;

    const { W, H: Hsvg, padL, padR, padT, padB, maxT } = TEMPORAL_SVG_GEOM;
    const iw = W - padL - padR;
    const ih = Hsvg - padT - padB;

    const xOf = (t) => padL + (t / maxT) * iw;
    const yOf = (val) => padT + (1 - val) * ih;

    const parts = [];
    for (const v of [0, 0.25, 0.5, 0.75, 1.0]) {
      const y = yOf(v);
      parts.push(`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#1c2538" stroke-width="1" />`);
      parts.push(`<text x="${padL - 9}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#8a9bb5" font-size="11.5" font-family="JetBrains Mono, monospace">${Math.round(v * 100)}%</text>`);
    }
    for (const t of [0, 3, 6, 9, 12, 15]) {
      const x = xOf(t);
      parts.push(`<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${Hsvg - padB}" stroke="#151d2e" stroke-width="1" />`);
      parts.push(`<text x="${x.toFixed(1)}" y="${Hsvg - 14}" text-anchor="middle" fill="#8a9bb5" font-size="11.5" font-family="JetBrains Mono, monospace">${t}y</text>`);
    }

    // 100% Day-1 Orwell reference line
    parts.push(`<line x1="${padL}" y1="${yOf(1.0).toFixed(1)}" x2="${W - padR}" y2="${yOf(1.0).toFixed(1)}" stroke="#f43f5e" stroke-width="2" stroke-dasharray="6 4" />`);
    parts.push(`<text x="${W - padR - 4}" y="${(yOf(1.0) - 8).toFixed(1)}" text-anchor="end" fill="#fda4af" font-size="11.5" font-family="JetBrains Mono, monospace">Orwell Control (100% Day 1)</text>`);

    // Half-life marker when H <= maxT
    if (H <= maxT) {
      const hx = xOf(H);
      const hy = yOf(r * 0.5);
      parts.push(`<line x1="${hx.toFixed(1)}" y1="${hy.toFixed(1)}" x2="${hx.toFixed(1)}" y2="${(Hsvg - padB).toFixed(1)}" stroke="#324260" stroke-width="1.2" stroke-dasharray="3 3" />`);
      parts.push(`<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="3.2" fill="#38bdf8" />`);
      if (Math.abs(T - H) > 1.4) {
        const hAnchor = H > 12.5 ? "end" : "start";
        const hDx = H > 12.5 ? -6 : 6;
        parts.push(`<text x="${(hx + hDx).toFixed(1)}" y="${(Hsvg - padB - 6).toFixed(1)}" text-anchor="${hAnchor}" fill="#7dd3fc" font-size="11" font-family="JetBrains Mono, monospace">H=${H.toFixed(1)}y</text>`);
      }
    }

    // Exponential decay curve & shaded area
    const pts = [];
    for (let i = 0; i <= 75; i++) {
      const t = (i / 75) * maxT;
      const d = Engine.temporalDiscount(t, H, r);
      pts.push([xOf(t), yOf(d)]);
    }
    const lineStr = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const areaStr = `${padL},${yOf(0).toFixed(1)} ${lineStr} ${xOf(maxT).toFixed(1)},${yOf(0).toFixed(1)}`;
    parts.push(`<polygon points="${areaStr}" fill="rgba(16,185,129,0.13)" />`);
    parts.push(`<polyline points="${lineStr}" fill="none" stroke="#10b981" stroke-width="2.6" />`);

    // Active T scrubber & asymmetry loss line
    const cx = xOf(T);
    const cy = yOf(dNow);
    parts.push(`<line x1="${cx.toFixed(1)}" y1="${yOf(1.0).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="rgba(244,63,94,0.52)" stroke-width="1.6" stroke-dasharray="3 3" />`);
    parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="11" fill="rgba(16,185,129,0.22)" />`);
    parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.2" fill="#10b981" stroke="#eef3fb" stroke-width="1.8" />`);

    const labelOnLeft = T > 10.0;
    const labelX = labelOnLeft ? cx - 12 : cx + 12;
    const anchor = labelOnLeft ? "end" : "start";
    const labelY = Math.max(padT + 18, Math.min(Hsvg - padB - 10, cy - 10));
    parts.push(`<text x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="${anchor}" fill="#6ee7b7" font-size="12" font-weight="700" font-family="JetBrains Mono, monospace">d(${T.toFixed(1)}y) = ${fmtPct(dNow)}</text>`);

    document.getElementById("temporalSvg").innerHTML = parts.join("");
  }

  /* ── 03: Gated-Abundance Crossover SVG Lab ─────────────────────── */

  const GATING_SVG_GEOM = { W: 520, H: 275, padL: 52, padR: 22, padT: 28, padB: 40 };

  function renderGatingLab() {
    const g = Number(document.getElementById("labGSlider").value);
    const beta = Number(document.getElementById("labBetaSlider").value);
    const wa = Number(document.getElementById("labWaSlider").value);

    document.getElementById("labGVal").textContent = g.toFixed(2);
    document.getElementById("labBetaVal").textContent = beta.toFixed(2);
    document.getElementById("labWaVal").textContent = wa.toFixed(2);

    const effA = wa * (1 - g);
    const effO = Math.min(1, beta * wa * g);
    const gStar = 1 / (1 + beta);

    document.getElementById("labEffA").textContent = fmtSigned(effA, 3);
    document.getElementById("labEffO").textContent = fmtSigned(effO, 3);

    const verdictEl = document.getElementById("labGatingVerdict");
    if (effO > effA + 0.02) {
      verdictEl.innerHTML = `<span class="lean-pill lean-Orwell" style="margin-right:6px;">Flips Net-Orwell</span> Conditionality <code>g=${g.toFixed(2)}</code> exceeds crossover <code>g*=${gStar.toFixed(2)}</code> &mdash; promised surplus converts into centralized leverage.`;
    } else if (effA > effO + 0.02) {
      verdictEl.innerHTML = `<span class="lean-pill lean-Abundance" style="margin-right:6px;">Remains Net-Abundance</span> Conditionality <code>g=${g.toFixed(2)}</code> stays below crossover <code>g*=${gStar.toFixed(2)}</code>.`;
    } else {
      verdictEl.innerHTML = `<span class="lean-pill lean-Balanced" style="margin-right:6px;">At Crossover</span> Right on tipping point <code>g*=${gStar.toFixed(2)}</code> where Orwell transfer equals remaining Abundance.`;
    }

    const { W, H: Hsvg, padL, padR, padT, padB } = GATING_SVG_GEOM;
    const iw = W - padL - padR;
    const ih = Hsvg - padT - padB;
    const maxY = 1.0;

    const xOf = (val) => padL + val * iw;
    const yOf = (val) => padT + (1 - val / maxY) * ih;

    const parts = [];
    for (const v of [0, 0.25, 0.5, 0.75, 1.0]) {
      const y = yOf(v);
      parts.push(`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#1c2538" stroke-width="1" />`);
      parts.push(`<text x="${padL - 9}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#8a9bb5" font-size="11.5" font-family="JetBrains Mono, monospace">${v.toFixed(2)}</text>`);
    }
    for (const gv of [0, 0.25, 0.5, 0.75, 1.0]) {
      const x = xOf(gv);
      parts.push(`<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${Hsvg - padB}" stroke="#151d2e" stroke-width="1" />`);
      parts.push(`<text x="${x.toFixed(1)}" y="${Hsvg - 14}" text-anchor="middle" fill="#8a9bb5" font-size="11.5" font-family="JetBrains Mono, monospace">g=${gv.toFixed(2)}</text>`);
    }

    if (gStar < 1.0) {
      const xs = xOf(gStar);
      parts.push(`<rect x="${xs.toFixed(1)}" y="${padT}" width="${(W - padR - xs).toFixed(1)}" height="${ih}" fill="rgba(244,63,94,0.07)" />`);
      parts.push(`<line x1="${xs.toFixed(1)}" y1="${padT}" x2="${xs.toFixed(1)}" y2="${Hsvg - padB}" stroke="#94a3b8" stroke-width="1.3" stroke-dasharray="4 4" />`);
      const flipAnchor = gStar > 0.7 ? "end" : "start";
      const flipX = gStar > 0.7 ? xs - 7 : xs + 7;
      parts.push(`<text x="${flipX.toFixed(1)}" y="${padT + 34}" text-anchor="${flipAnchor}" fill="#e2e8f0" font-size="11.5" font-weight="600" font-family="JetBrains Mono, monospace">flip g*=${gStar.toFixed(2)}</text>`);
    }

    // Remaining Abundance line
    parts.push(`<line x1="${xOf(0).toFixed(1)}" y1="${yOf(wa).toFixed(1)}" x2="${xOf(1).toFixed(1)}" y2="${yOf(0).toFixed(1)}" stroke="#10b981" stroke-width="2.6" />`);

    // Transferred Orwell polyline
    const oPts = [];
    for (let i = 0; i <= 50; i++) {
      const gv = i / 50;
      oPts.push(`${xOf(gv).toFixed(1)},${yOf(Math.min(1, beta * wa * gv)).toFixed(1)}`);
    }
    parts.push(`<polyline points="${oPts.join(" ")}" fill="none" stroke="#f43f5e" stroke-width="2.6" />`);

    // Active g cursor
    const gx = xOf(g);
    parts.push(`<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${Hsvg - padB}" stroke="rgba(56,189,248,0.55)" stroke-width="1.5" />`);
    parts.push(`<circle cx="${gx.toFixed(1)}" cy="${yOf(effA).toFixed(1)}" r="5.2" fill="#10b981" stroke="#eef3fb" stroke-width="1.7" />`);
    parts.push(`<circle cx="${gx.toFixed(1)}" cy="${yOf(effO).toFixed(1)}" r="5.2" fill="#f43f5e" stroke="#eef3fb" stroke-width="1.7" />`);

    // Legend (>= 11.5px)
    parts.push(`<text x="${padL + 8}" y="${padT + 15}" fill="#6ee7b7" font-size="11.5" font-weight="600" font-family="JetBrains Mono, monospace">\u2014 w_A eff</text>`);
    parts.push(`<text x="${padL + 96}" y="${padT + 15}" fill="#fda4af" font-size="11.5" font-weight="600" font-family="JetBrains Mono, monospace">\u2014 w_O transfer</text>`);

    document.getElementById("gatingSvg").innerHTML = parts.join("");
  }

  /* ── 04: Coupling Matrix & 3-Lens Comparison ───────────────────── */

  function cellBg(val) {
    if (val > 0.001) {
      const alpha = Math.min(0.32, 0.08 + Math.abs(val) * 0.65);
      return `rgba(244, 63, 94, ${alpha.toFixed(2)})`;
    }
    if (val < -0.001) {
      const alpha = Math.min(0.32, 0.08 + Math.abs(val) * 0.65);
      return `rgba(16, 185, 129, ${alpha.toFixed(2)})`;
    }
    return "var(--bg-subtle)";
  }

  function renderCouplingSection() {
    const lens = getLens(state.matrixLensId);
    if (!lens) return;

    document.querySelectorAll("[data-mlens]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-mlens") === lens.id);
    });
    document.getElementById("matrixLensDesc").textContent = lens.description || "";

    const priorsStrip = document.getElementById("matrixPriorsStrip");
    if (priorsStrip) {
      const pSum = lens.prior_orwell + lens.prior_doom + lens.prior_abundance + lens.prior_stasis;
      const pO = ((lens.prior_orwell / pSum) * 100).toFixed(0);
      const pD = ((lens.prior_doom / pSum) * 100).toFixed(0);
      const pA = ((lens.prior_abundance / pSum) * 100).toFixed(0);
      const pS = ((lens.prior_stasis / pSum) * 100).toFixed(0);
      priorsStrip.innerHTML = `p<sub>0</sub> = [<span class="pole-o">O ${pO}%</span>, <span class="pole-d">D ${pD}%</span>, <span class="pole-a">A ${pA}%</span>, <span class="pole-s">S ${pS}%</span>] &middot; H = ${Number(lens.half_life_years).toFixed(1)}yr &middot; &beta; = ${Number(lens.gated_transfer_beta).toFixed(2)} &middot; &gamma; = ${Number(lens.log_odds_gain).toFixed(2)}`;
    }

    const rows = [
      { label: "To O", keys: ["coupling_oo", "coupling_od", "coupling_oa"] },
      { label: "To D", keys: ["coupling_do", "coupling_dd", "coupling_da"] },
      { label: "To A", keys: ["coupling_ao", "coupling_ad", "coupling_aa"] },
    ];

    const cells = [
      `<div></div>`,
      `<div class="matrix-hdr pole-o">From O</div>`,
      `<div class="matrix-hdr pole-d">From D</div>`,
      `<div class="matrix-hdr pole-a">From A</div>`,
    ];

    for (const row of rows) {
      cells.push(`<div class="matrix-row-hdr">${escapeHtml(row.label)}</div>`);
      for (const k of row.keys) {
        const val = Number(lens[k] || 0);
        const sel = state.selectedMatrixKey === k ? "selected" : "";
        const shortKey = k.replace("coupling_", "C_").toUpperCase();
        cells.push(`
          <button type="button" class="matrix-cell ${sel}" data-mcell="${escapeHtml(k)}" style="background:${cellBg(val)}; color:var(--text);">
            <span class="m-val">${fmtSigned(val, 2)}</span>
            <span class="m-key">${escapeHtml(shortKey)}</span>
          </button>
        `);
      }
    }

    const grid = document.getElementById("couplingMatrixGrid");
    grid.innerHTML = cells.join("");
    grid.querySelectorAll("[data-mcell]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedMatrixKey = btn.getAttribute("data-mcell");
        renderCouplingSection();
      });
    });

    const curVal = Number(lens[state.selectedMatrixKey] || 0);
    const labelCode = state.selectedMatrixKey.replace("coupling_", "C[").toUpperCase() + "]";
    document.getElementById("matrixCellExplain").innerHTML = `
      <strong style="color:var(--text); font-family:var(--mono);">${escapeHtml(labelCode)} = ${fmtSigned(curVal, 2)}</strong>
      <span style="color:var(--muted);"> (${escapeHtml(lens.name)})</span><br />
      ${escapeHtml(MATRIX_EXPLANATIONS[state.selectedMatrixKey] || "")}
    `;

    const enableCoupling = document.getElementById("cmpCoupling").checked;
    const includeStress = document.getElementById("cmpStress").checked;
    const active = includeStress ? state.records : state.realRecords;
    document.getElementById("lensCompareCount").textContent = includeStress
      ? `${active.length} total records`
      : `${active.length} active records`;

    const barsHtml = state.lenses
      .map((l) => {
        const port = Engine.projectPortfolio(active, l, { assumeEnacted: false, enableCoupling });
        const f = port.final;
        const pO = f.p_orwell * 100;
        const pD = f.p_doom * 100;
        const pA = f.p_abundance * 100;
        const pS = f.p_stasis * 100;
        return `
          <div class="lens-bar-row">
            <div class="lens-bar-meta">
              <strong>${escapeHtml(l.name)}</strong>
              <span class="inst-meta">
                <span class="pole-o">O ${pO.toFixed(1)}%</span>
                <span class="pole-d">D ${pD.toFixed(1)}%</span>
                <span class="pole-a">A ${pA.toFixed(1)}%</span>
                <span class="pole-s">S ${pS.toFixed(1)}%</span>
              </span>
            </div>
            <div class="stacked-bar" aria-label="${escapeHtml(l.name)} probability breakdown">
              <div class="stacked-seg seg-o" style="width:${pO.toFixed(2)}%">${pO >= 9 ? `${pO.toFixed(0)}%` : ""}</div>
              <div class="stacked-seg seg-d" style="width:${pD.toFixed(2)}%">${pD >= 9 ? `${pD.toFixed(0)}%` : ""}</div>
              <div class="stacked-seg seg-a" style="width:${pA.toFixed(2)}%">${pA >= 9 ? `${pA.toFixed(0)}%` : ""}</div>
              <div class="stacked-seg seg-s" style="width:${pS.toFixed(2)}%">${pS >= 9 ? `${pS.toFixed(0)}%` : ""}</div>
            </div>
          </div>
        `;
      })
      .join("");

    document.getElementById("lensComparisonBars").innerHTML = barsHtml;
  }

  /* ── 05: 15 Mechanism Weights & Evidence Tiers ─────────────────── */

  function divergingBar(val, color) {
    const pct = Math.min(50, Math.abs(val) * 100);
    const left = val >= 0 ? 50 : 50 - pct;
    return `
      <div class="bar-cell">
        <span>${fmtSigned(val, 2)}</span>
        <div class="div-bar-track">
          <div class="div-bar-mid"></div>
          <div class="div-bar-fill" style="left:${left.toFixed(1)}%; width:${pct.toFixed(1)}%; background:${color};"></div>
        </div>
      </div>
    `;
  }

  function matchesMechFilter(wo, wd, wa) {
    if (state.mechFilter === "orwell") return wo > 0;
    if (state.mechFilter === "doom") return Math.abs(wd) >= 0.05;
    if (state.mechFilter === "abundance") return wa > 0;
    return true;
  }

  function renderWeightsTable() {
    document.querySelectorAll("[data-mfilter]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-mfilter") === state.mechFilter);
    });

    const entries = Object.entries(Engine.MECHANISM_BASE_WEIGHTS).filter(([, [wo, wd, wa]]) =>
      matchesMechFilter(wo, wd, wa)
    );

    const tbody = document.getElementById("mechTableBody") || document.getElementById("mechWeightRows");
    if (tbody) {
      const capRoles = Engine.MECHANISM_CAPACITY_ROLES || {};
      tbody.innerHTML = entries
        .map(([code, [wo, wd, wa]]) => {
          const role = capRoles[code];
          const roleBadge =
            role === "sovereignty_plus"
              ? '<span class="cap-role-badge sov" title="Feeds Stage 4.5 Sovereignty Capacity S+">S+</span>'
              : role === "erosion_minus"
                ? '<span class="cap-role-badge ero" title="Feeds Stage 4.5 Erosion Pressure E-">E&minus;</span>'
                : "";
          return `
          <tr>
            <td>
              <div style="font-weight:600; color:var(--text); margin-bottom:2px;">${escapeHtml(MECHANISM_LABELS[code] || code)}</div>
              <code>${escapeHtml(code)}</code>${roleBadge}
            </td>
            <td style="color:var(--text-soft); line-height:1.45;">${escapeHtml(MECHANISM_DESCRIPTIONS[code] || "")}</td>
            <td>${divergingBar(wo, "var(--orwell)")}</td>
            <td>${divergingBar(wd, "var(--doom)")}</td>
            <td>${divergingBar(wa, "var(--abundance)")}</td>
          </tr>
        `;
        })
        .join("");
    }

    const tiers = Object.entries(Engine.TIER_MULTIPLIERS);
    const tierStrip = document.getElementById("tierStrip");
    if (tierStrip) {
      tierStrip.innerHTML = tiers
        .map(
          ([tier, mult]) => `
          <div class="tier-col">
            <div class="tier-mult">&tau; = ${Number(mult).toFixed(2)}</div>
            <div class="tier-title">${escapeHtml(TIER_LABELS[tier] || tier)}</div>
            <div><code>${escapeHtml(tier)}</code></div>
            <div class="tier-desc">${escapeHtml(TIER_DESCRIPTIONS[tier] || "")}</div>
          </div>
        `
        )
        .join("");
    }
  }

  /* ── 06: Scenario Composer (4 Archetypes + Zero Dead Sliders) ──── */

  function findMatchingArchetype(selectedMechs, tier, T, g, r, s, hasPosA, hasRelSens) {
    const mechSet = new Set(selectedMechs);
    for (const arch of COMPOSER_ARCHETYPES) {
      if (arch.tier !== tier) continue;
      if (arch.mechanisms.length !== mechSet.size) continue;
      if (!arch.mechanisms.every((m) => mechSet.has(m))) continue;
      if (Math.abs(arch.s - s) > 1e-4) continue;
      if (hasPosA && (Math.abs(arch.T - T) > 1e-4 || Math.abs(arch.g - g) > 1e-4)) continue;
      if (hasRelSens && Math.abs(arch.r - r) > 1e-4) continue;
      return arch;
    }
    return null;
  }

  function renderArchetypeButtons() {
    const container = document.getElementById("composerArchetypes");
    if (!container) return;
    const lens = getLens(state.composerLensId);

    container.innerHTML = COMPOSER_ARCHETYPES.map((arch) => {
      const previewAttr = Engine.scoreInstrument(
        {
          id: arch.id,
          date: "2026-12-16",
          tier: arch.tier,
          mechanisms: arch.mechanisms,
          horizon_years: arch.T,
          gating_index: arch.g,
          delivery_reliability: arch.r,
          effect_scale: arch.s,
        },
        lens,
        { assumeEnacted: false, enableCoupling: true }
      );
      return `
        <button type="button" class="archetype-btn" data-archetype="${escapeHtml(arch.id)}">
          <div class="archetype-head">
            <span class="archetype-name">${escapeHtml(arch.title)}</span>
            <span class="lean-pill lean-${escapeHtml(previewAttr.dominant_lean)}">${escapeHtml(previewAttr.dominant_lean)}</span>
          </div>
          <span class="archetype-spec">${escapeHtml(arch.spec)}</span>
        </button>
      `;
    }).join("");

    container.querySelectorAll("[data-archetype]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-archetype");
        const arch = COMPOSER_ARCHETYPES.find((a) => a.id === id);
        if (!arch) return;
        state.composerMechs = new Set(arch.mechanisms);
        state.composerTier = arch.tier;
        document.getElementById("compTier").value = arch.tier;
        document.getElementById("compTSlider").value = String(arch.T);
        document.getElementById("compGSlider").value = String(arch.g);
        document.getElementById("compRSlider").value = String(arch.r);
        document.getElementById("compSSlider").value = String(arch.s);
        renderComposer();
      });
    });
  }

  function renderMiniSimplexSvg(baseState, nextState) {
    const svg = document.getElementById("compSimplexSvg");
    if (!svg) return;
    if (!baseState || !nextState) {
      svg.innerHTML = "";
      return;
    }

    const vA = { x: 93, y: 21 };
    const vO = { x: 24, y: 134 };
    const vD = { x: 162, y: 134 };

    function toXY(s) {
      return {
        x: s.ternary_a * vA.x + s.ternary_o * vO.x + s.ternary_d * vD.x,
        y: s.ternary_a * vA.y + s.ternary_o * vO.y + s.ternary_d * vD.y,
      };
    }

    const bPt = toXY(baseState);
    const nPt = toXY(nextState);
    const midAO = { x: (vA.x + vO.x) / 2, y: (vA.y + vO.y) / 2 };
    const midAD = { x: (vA.x + vD.x) / 2, y: (vA.y + vD.y) / 2 };
    const midOD = { x: (vO.x + vD.x) / 2, y: (vO.y + vD.y) / 2 };
    const centroid = { x: (vA.x + vO.x + vD.x) / 3, y: (vA.y + vO.y + vD.y) / 3 };

    const parts = [
      `<polygon points="${vA.x},${vA.y} ${vO.x},${vO.y} ${vD.x},${vD.y}" fill="rgba(16,22,35,0.75)" stroke="#324260" stroke-width="1.3" />`,
      `<line x1="${centroid.x.toFixed(1)}" y1="${centroid.y.toFixed(1)}" x2="${midAO.x.toFixed(1)}" y2="${midAO.y.toFixed(1)}" stroke="#1c2538" stroke-width="1" stroke-dasharray="2 2" />`,
      `<line x1="${centroid.x.toFixed(1)}" y1="${centroid.y.toFixed(1)}" x2="${midAD.x.toFixed(1)}" y2="${midAD.y.toFixed(1)}" stroke="#1c2538" stroke-width="1" stroke-dasharray="2 2" />`,
      `<line x1="${centroid.x.toFixed(1)}" y1="${centroid.y.toFixed(1)}" x2="${midOD.x.toFixed(1)}" y2="${midOD.y.toFixed(1)}" stroke="#1c2538" stroke-width="1" stroke-dasharray="2 2" />`,
      `<text x="${vA.x}" y="13" text-anchor="middle" fill="#6ee7b7" font-size="11.5" font-weight="700" font-family="JetBrains Mono, monospace">Abundance</text>`,
      `<text x="6" y="151" text-anchor="start" fill="#fda4af" font-size="11.5" font-weight="700" font-family="JetBrains Mono, monospace">Orwell</text>`,
      `<text x="180" y="151" text-anchor="end" fill="#fcd34d" font-size="11.5" font-weight="700" font-family="JetBrains Mono, monospace">Doom</text>`,
      `<line x1="${bPt.x.toFixed(1)}" y1="${bPt.y.toFixed(1)}" x2="${nPt.x.toFixed(1)}" y2="${nPt.y.toFixed(1)}" stroke="#38bdf8" stroke-width="2" />`,
      `<circle cx="${bPt.x.toFixed(1)}" cy="${bPt.y.toFixed(1)}" r="3.6" fill="#080b12" stroke="#94a3b8" stroke-width="1.6" />`,
      `<circle cx="${nPt.x.toFixed(1)}" cy="${nPt.y.toFixed(1)}" r="8" fill="rgba(56,189,248,0.22)" />`,
      `<circle cx="${nPt.x.toFixed(1)}" cy="${nPt.y.toFixed(1)}" r="4.2" fill="#38bdf8" stroke="#eef3fb" stroke-width="1.4" />`,
    ];

    svg.innerHTML = parts.join("");
  }

  function renderComposer() {
    const lens = getLens(state.composerLensId);
    if (!lens) return;

    const T = Number(document.getElementById("compTSlider").value);
    const g = Number(document.getElementById("compGSlider").value);
    const r = Number(document.getElementById("compRSlider").value);
    const s = Number(document.getElementById("compSSlider").value);

    document.getElementById("compTVal").textContent = `${T.toFixed(1)} yr`;
    document.getElementById("compGVal").textContent = g.toFixed(2);
    document.getElementById("compRVal").textContent = r.toFixed(2);
    document.getElementById("compSVal").textContent = `${fmtSigned(s, 2)}\u00d7`;

    document.querySelectorAll("[data-spreset]").forEach((btn) => {
      const pv = Number(btn.getAttribute("data-spreset"));
      btn.classList.toggle("active", Math.abs(s - pv) < 0.01);
    });

    document.querySelectorAll("[data-cmech]").forEach((btn) => {
      const code = btn.getAttribute("data-cmech");
      btn.classList.toggle("selected", state.composerMechs.has(code));
    });

    const selectedMechs = Array.from(state.composerMechs);
    const leanEl = document.getElementById("compLean");
    const titleEl = document.getElementById("compScenarioTitle");
    const tbody = document.getElementById("compTableBody");
    const deltaEl = document.getElementById("compSimplexDelta");
    const openBtn = document.getElementById("openInExplorerBtn");
    const condGrid = document.getElementById("compConditionalGrid");
    const tBox = document.getElementById("compTBox");
    const gBox = document.getElementById("compGBox");
    const rBox = document.getElementById("compRBox");
    const noticeEl = document.getElementById("compSensitivityNotice");
    const dynamicsEl = document.getElementById("compActiveDynamicsNote");

    if (!selectedMechs.length) {
      leanEl.className = "lean-pill lean-Balanced";
      leanEl.textContent = "Select \u2265 1 clause";
      if (titleEl) titleEl.textContent = "No Mechanisms Selected";
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--muted); padding:14px 8px;">Select at least one mechanism pill or pick an archetype above.</td></tr>`;
      deltaEl.innerHTML = "";
      renderMiniSimplexSvg(null, null);
      if (condGrid) condGrid.hidden = true;
      if (tBox) tBox.hidden = true;
      if (gBox) gBox.hidden = true;
      if (rBox) rBox.hidden = true;
      if (noticeEl) noticeEl.hidden = true;
      if (dynamicsEl) dynamicsEl.textContent = "";
      document.querySelectorAll("[data-archetype]").forEach((b) => b.classList.remove("active"));
      state.latestCustomJson = null;
      if (openBtn) openBtn.setAttribute("href", "./");
      return;
    }

    // Stage-1 probe to determine exact mathematical parameter sensitivity.
    const probeAttr = Engine.scoreInstrument(
      {
        id: "probe",
        date: "2026-12-16",
        tier: state.composerTier,
        mechanisms: selectedMechs,
        horizon_years: T,
        gating_index: g,
        delivery_reliability: r,
        effect_scale: s,
      },
      lens,
      { assumeEnacted: false, enableCoupling: true }
    );

    const hasPositiveAbundance = probeAttr.raw_a_pos > 1e-6;
    const hasDoomReduction = probeAttr.raw_d < -1e-6;
    const hasReliabilitySensitivity = hasPositiveAbundance || hasDoomReduction;

    // Strict Mathematical Sensitivity Gating: hide/collapse any slider whose partial derivative is 0.
    tBox.hidden = !hasPositiveAbundance;
    gBox.hidden = !hasPositiveAbundance;
    document.getElementById("compTSlider").disabled = !hasPositiveAbundance;
    document.getElementById("compGSlider").disabled = !hasPositiveAbundance;

    rBox.hidden = !hasReliabilitySensitivity;
    document.getElementById("compRSlider").disabled = !hasReliabilitySensitivity;
    condGrid.hidden = !hasPositiveAbundance && !hasReliabilitySensitivity;

    const rHintLeft = document.getElementById("compRHintLeft");
    const rHintRight = document.getElementById("compRHintRight");
    if (rHintLeft && rHintRight) {
      if (!hasPositiveAbundance && hasDoomReduction) {
        rHintLeft.textContent = "0.05 (Paper promise)";
        rHintRight.textContent = "1.00 (Verified safety)";
      } else {
        rHintLeft.textContent = "0.05 (Low)";
        rHintRight.textContent = "1.00 (Proven)";
      }
    }

    if (!hasPositiveAbundance) {
      noticeEl.hidden = false;
      const rBypassMsg = !hasReliabilitySensitivity
        ? " Execution Reliability (r) is also bypassed because direct Orwellian control and upward Doom risk take effect at 100% reality."
        : "";
      noticeEl.innerHTML = `<strong>\u23f1 Immediate Day-1 Effect</strong> &mdash; Horizon (T) and ID Gating (g) activate automatically when your scenario includes a positive Abundance clause or repeals an Abundance drag.${escapeHtml(rBypassMsg)}`;
    } else {
      noticeEl.hidden = true;
    }

    const matchedArch = findMatchingArchetype(
      selectedMechs,
      state.composerTier,
      T,
      g,
      r,
      s,
      hasPositiveAbundance,
      hasReliabilitySensitivity
    );

    document.querySelectorAll("[data-archetype]").forEach((btn) => {
      btn.classList.toggle("active", Boolean(matchedArch && btn.getAttribute("data-archetype") === matchedArch.id));
    });

    const scenarioTitle = matchedArch
      ? matchedArch.title
      : s < 0
      ? "Custom Repeal / Injunction Scenario"
      : "Custom Policy Scenario (Maths Lab)";
    if (titleEl) titleEl.textContent = scenarioTitle;

    const customInst = {
      id: matchedArch ? `custom_${matchedArch.id}` : "custom_maths_lab_scenario",
      date: "2026-12-16",
      title: `${scenarioTitle} (Maths Lab)`,
      tier: state.composerTier,
      jurisdiction: "GLOBAL",
      actors: ["Maths Lab Composer"],
      source_url: "https://solstream.us/triad/maths.html#composer",
      section_or_quote: "User-composed policy scenario testing clause combinations and polarity.",
      mechanisms: selectedMechs,
      horizon_years: hasPositiveAbundance ? T : 0.0,
      gating_index: hasPositiveAbundance ? g : 0.0,
      delivery_reliability: hasReliabilitySensitivity ? r : 1.0,
      effect_scale: s,
      status: "active",
      falsifiable_12m_indicator: "Live sandbox verification.",
    };
    state.latestCustomJson = JSON.stringify(customInst);

    if (openBtn) {
      const params = new URLSearchParams();
      if (state.composerLensId !== "balanced") params.set("lens", state.composerLensId);
      params.set("custom", state.latestCustomJson);
      openBtn.setAttribute("href", `./?${params.toString()}`);
    }

    const attr = Engine.scoreInstrument(customInst, lens, { assumeEnacted: false, enableCoupling: true });
    leanEl.className = `lean-pill lean-${attr.dominant_lean}`;
    leanEl.textContent = attr.dominant_lean;

    if (dynamicsEl) {
      if (hasPositiveAbundance) {
        dynamicsEl.textContent = `Promised surplus w_A,+ = ${fmtSigned(attr.raw_a_pos, 3)} retains ${fmtPct(attr.temporal_discount_factor)} over T=${T.toFixed(1)}yr and transfers +${attr.gated_transfer_to_o.toFixed(3)} into Orwell at g=${g.toFixed(2)}.`;
      } else if (hasDoomReduction) {
        dynamicsEl.textContent = `Zero positive Abundance promise (Day-1 control); claimed Doom reduction (${fmtSigned(attr.raw_d, 3)}) scales by reliability r=${r.toFixed(2)}.`;
      } else {
        dynamicsEl.textContent = `100% immediate Day-1 force across active clauses; no future Abundance promise or claimed risk-reduction discount applies.`;
      }
    }

    const impHeading = document.getElementById("compImpactHeading");
    if (impHeading) {
      impHeading.textContent = `Global Impact on Active Simplex (${state.realRecords.length} \u2192 ${state.realRecords.length + 1} active records)`;
    }

    const timedRowLabel = hasPositiveAbundance
      ? `2. Timed (d=${attr.temporal_discount_factor.toFixed(2)})`
      : hasDoomReduction
      ? `2. Timed (r=${r.toFixed(2)} on w_D)`
      : `2. Timed (Day-1 100%)`;

    const gatedRowLabel = hasPositiveAbundance
      ? `3. Gated (+${attr.gated_transfer_to_o.toFixed(2)}\u2192O)`
      : `3. Gated (no +w_A gate)`;

    tbody.innerHTML = `
      <tr><td>1. Raw (&tau;=${attr.tier_multiplier.toFixed(2)}, s=${fmtSigned(attr.effect_scale, 2)})</td><td class="pole-o">${fmtSigned(attr.raw_o)}</td><td class="pole-d">${fmtSigned(attr.raw_d)}</td><td class="pole-a">${fmtSigned(attr.raw_a)}</td></tr>
      <tr><td>${escapeHtml(timedRowLabel)}</td><td class="pole-o">${fmtSigned(attr.timed_o)}</td><td class="pole-d">${fmtSigned(attr.timed_d)}</td><td class="pole-a">${fmtSigned(attr.timed_a)}</td></tr>
      <tr><td>${escapeHtml(gatedRowLabel)}</td><td class="pole-o">${fmtSigned(attr.eff_o)}</td><td class="pole-d">${fmtSigned(attr.eff_d)}</td><td class="pole-a">${fmtSigned(attr.eff_a)}</td></tr>
      <tr><td>4. Coupling (${escapeHtml(lens.id)})</td><td class="pole-o">${fmtSigned(attr.coupling_o)}</td><td class="pole-d">${fmtSigned(attr.coupling_d)}</td><td class="pole-a">${fmtSigned(attr.coupling_a)}</td></tr>
      <tr style="font-weight:700; color:var(--text);"><td>Net &Delta;p Vector</td><td class="pole-o">${fmtSigned(attr.net_o)}</td><td class="pole-d">${fmtSigned(attr.net_d)}</td><td class="pole-a">${fmtSigned(attr.net_a)}</td></tr>
    `;

    const basePort = Engine.projectPortfolio(state.realRecords, lens, { enableCoupling: true });
    const nextPort = Engine.projectPortfolio([...state.realRecords, customInst], lens, { enableCoupling: true });
    const b = basePort.final;
    const n = nextPort.final;

    renderMiniSimplexSvg(b, n);

    const boxes = [
      { label: "p(Orwell)", now: n.p_orwell, base: b.p_orwell, cls: "pole-o" },
      { label: "p(doom)", now: n.p_doom, base: b.p_doom, cls: "pole-d" },
      { label: "p(Abundance)", now: n.p_abundance, base: b.p_abundance, cls: "pole-a" },
      { label: "p(Stasis)", now: n.p_stasis, base: b.p_stasis, cls: "pole-s" },
    ];

    deltaEl.innerHTML = boxes
      .map(
        (item) => `
        <div class="comp-delta-cell">
          <div class="comp-delta-label">${item.label}</div>
          <div class="comp-delta-vals">
            <span class="comp-delta-now ${item.cls}">${fmtPct(item.now)}</span>
            <span class="comp-delta-diff">${fmtDeltaPct(item.now, item.base)}</span>
          </div>
        </div>
      `
      )
      .join("");
  }

  /* ── Initialization ────────────────────────────────────────────── */

  async function init() {
    initChapterRail();

    const res = await fetch("./data.json");
    if (!res.ok) throw new Error(`Failed to load ./data.json (${res.status})`);
    const bundle = await res.json();

    state.bundle = bundle;
    state.lenses = bundle.lenses;
    state.records = bundle.records;
    state.realRecords = bundle.records.filter(isDefaultActiveRecord);

    document.getElementById("mathsDigest").textContent = `sha256: ${bundle.dataset_sha256.slice(0, 12)}`;
    document.getElementById("navProfileCount").textContent = String(bundle.profile_count || 50);
    document.getElementById("statRecords").textContent = `${state.realRecords.length} active / ${bundle.record_count} total`;
    document.getElementById("statMechanisms").textContent = `${Object.keys(Engine.MECHANISM_BASE_WEIGHTS).length} mechanisms`;

    const proseRecEl = document.getElementById("proseRecordCount");
    if (proseRecEl) {
      proseRecEl.textContent = `${state.realRecords.length} active records`;
    }

    // Chapter 01 controls
    const pipeSelect = document.getElementById("pipeSelect");
    pipeSelect.innerHTML = state.records
      .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.date)} &middot; ${escapeHtml(r.title)}</option>`)
      .join("");
    if (state.records.some((r) => r.id === state.pipeRecordId)) {
      pipeSelect.value = state.pipeRecordId;
    } else if (state.records.length) {
      state.pipeRecordId = state.records[0].id;
    }
    pipeSelect.addEventListener("change", () => {
      state.pipeRecordId = pipeSelect.value;
      renderPipeline();
    });

    const lensOptionsHtml = state.lenses
      .map((l) => `<option value="${escapeHtml(l.id)}">Lens: ${escapeHtml(l.name)}</option>`)
      .join("");
    const pipeLensSelect = document.getElementById("pipeLensSelect");
    pipeLensSelect.innerHTML = lensOptionsHtml;
    pipeLensSelect.addEventListener("change", () => {
      state.pipeLensId = pipeLensSelect.value;
      renderPipeline();
    });

    const presetsEl = document.getElementById("pipePresets");
    presetsEl.innerHTML = PRESET_IDS.filter((p) => state.records.some((r) => r.id === p.id))
      .map((p) => `<button type="button" class="chip-btn" data-preset="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`)
      .join("");
    presetsEl.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.pipeRecordId = btn.getAttribute("data-preset");
        pipeSelect.value = state.pipeRecordId;
        renderPipeline();
      });
    });

    // Chapter 02 controls + direct SVG scrubbing
    ["labTSlider", "labHSlider", "labRSlider"].forEach((id) => {
      document.getElementById(id).addEventListener("input", renderTemporalLab);
    });
    bindSvgHorizontalScrub(
      document.getElementById("temporalSvg"),
      TEMPORAL_SVG_GEOM.padL,
      TEMPORAL_SVG_GEOM.padR,
      TEMPORAL_SVG_GEOM.W,
      (ratio) => {
        const snapped = Math.round(ratio * TEMPORAL_SVG_GEOM.maxT * 2) / 2;
        document.getElementById("labTSlider").value = String(snapped);
        renderTemporalLab();
      }
    );

    // Chapter 03 controls + direct SVG scrubbing
    ["labGSlider", "labBetaSlider", "labWaSlider"].forEach((id) => {
      document.getElementById(id).addEventListener("input", renderGatingLab);
    });
    bindSvgHorizontalScrub(
      document.getElementById("gatingSvg"),
      GATING_SVG_GEOM.padL,
      GATING_SVG_GEOM.padR,
      GATING_SVG_GEOM.W,
      (ratio) => {
        const snapped = Math.round(ratio * 50) / 50;
        document.getElementById("labGSlider").value = String(snapped);
        renderGatingLab();
      }
    );

    // Chapter 04 controls
    const mlb = document.getElementById("matrixLensButtons");
    mlb.innerHTML = state.lenses
      .map((l) => `<button type="button" class="chip-btn" data-mlens="${escapeHtml(l.id)}">${escapeHtml(l.name)}</button>`)
      .join("");
    mlb.querySelectorAll("[data-mlens]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.matrixLensId = btn.getAttribute("data-mlens");
        renderCouplingSection();
      });
    });
    document.getElementById("cmpCoupling").addEventListener("change", renderCouplingSection);
    document.getElementById("cmpStress").addEventListener("change", renderCouplingSection);

    // Chapter 05 filter controls
    document.querySelectorAll("[data-mfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mechFilter = btn.getAttribute("data-mfilter") || "all";
        renderWeightsTable();
      });
    });

    // Chapter 06 controls
    renderArchetypeButtons();

    const compMechsEl = document.getElementById("composerMechs");
    compMechsEl.innerHTML = Object.keys(Engine.MECHANISM_BASE_WEIGHTS)
      .map(
        (code) =>
          `<button type="button" class="mech-pill" data-cmech="${escapeHtml(code)}" title="Schema code: ${escapeHtml(code)}">${escapeHtml(MECHANISM_LABELS[code] || code)}</button>`
      )
      .join("");
    compMechsEl.querySelectorAll("[data-cmech]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const code = btn.getAttribute("data-cmech");
        if (state.composerMechs.has(code)) state.composerMechs.delete(code);
        else state.composerMechs.add(code);
        renderComposer();
      });
    });

    const compTier = document.getElementById("compTier");
    compTier.value = state.composerTier;
    compTier.addEventListener("change", () => {
      state.composerTier = compTier.value;
      renderComposer();
    });

    const compLens = document.getElementById("compLens");
    compLens.innerHTML = lensOptionsHtml;
    compLens.addEventListener("change", () => {
      state.composerLensId = compLens.value;
      renderArchetypeButtons();
      renderComposer();
    });

    document.querySelectorAll("[data-spreset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("compSSlider").value = btn.getAttribute("data-spreset");
        renderComposer();
      });
    });

    ["compTSlider", "compGSlider", "compRSlider", "compSSlider"].forEach((id) => {
      document.getElementById(id).addEventListener("input", renderComposer);
    });

    const copyBtn = document.getElementById("copyComposerJsonlBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        if (!state.latestCustomJson) return;
        try {
          await navigator.clipboard.writeText(state.latestCustomJson);
          copyBtn.textContent = "Copied JSONL \u2713";
        } catch (_e) {
          copyBtn.textContent = "Ready in URL \u2713";
        }
        setTimeout(() => {
          copyBtn.textContent = "Copy JSONL";
        }, 1800);
      });
    }

    // Chapter 07: Potential Surface, Doom Gravity Well & Analytic Jacobian
    let potLensId = "balanced";
    let mathsWellCtrl = null;
    const potBtns = document.getElementById("potLensButtons");
    const potCanvas = document.getElementById("mathsWellCanvas");
    const potReset = document.getElementById("potResetCamBtn");
    const jacBody = document.getElementById("jacobianLensBody");
    const potDetail = document.getElementById("potMetricsDetail");
    const titleById = new Map(state.records.map((r) => [r.id, r.title]));

    function renderPotentialChapter() {
      if (potBtns) {
        potBtns.querySelectorAll("[data-plens]").forEach((btn) => {
          btn.classList.toggle("active", btn.getAttribute("data-plens") === potLensId);
        });
      }
      const activeLens = state.lenses.find((l) => l.id === potLensId) || state.lenses[0];
      const port = Engine.projectPortfolio(state.realRecords, activeLens, { enableCoupling: true });

      if (window.TriadLandscape && potCanvas) {
        if (!mathsWellCtrl) {
          mathsWellCtrl = window.TriadLandscape.create3DController(potCanvas, {});
        }
        mathsWellCtrl.render({
          portfolio: port,
          baselinePortfolio: null,
          lens: activeLens,
          enableCoupling: true,
          selectedId: null,
          hoveredTimelineId: null,
          titleById,
        });
      }

      if (jacBody && Engine.localFieldMetrics) {
        jacBody.innerHTML = state.lenses
          .map((l) => {
            const p = Engine.projectPortfolio(state.realRecords, l, { enableCoupling: true });
            const fm = Engine.localFieldMetrics(p.final, l, { enableCoupling: true });
            const zSign = fm.elevation >= 0 ? "+" : "";
            const rowHighlight = l.id === potLensId ? ' style="background: rgba(56, 189, 248, 0.08);"' : "";
            return `
              <tr${rowHighlight}>
                <td style="font-weight: 600; color: var(--text);">${escapeHtml(l.name.split(" ")[0])}</td>
                <td class="${fm.elevation >= 0 ? "pole-a" : "pole-o"}">${zSign}${fm.elevation.toFixed(2)}</td>
                <td>\u00b1${fm.leverage_pts.toFixed(1)} pts</td>
                <td class="${fm.doom_well_pull >= 0.25 ? "pole-d" : ""}">${(fm.doom_well_pull * 100).toFixed(0)}%</td>
                <td class="pole-o">+${(fm.coupling_shear_to_orwell * 100).toFixed(1)}%</td>
              </tr>
            `;
          })
          .join("");
      }

      if (potDetail && Engine.localFieldMetrics) {
        const fm = Engine.localFieldMetrics(port.final, activeLens, { enableCoupling: true });
        potDetail.innerHTML = `
          <strong style="color: var(--text);">${escapeHtml(activeLens.name)}:</strong> ${escapeHtml(fm.regime_label)}<br />
          Marginal shift per +0.25 push:
          <span class="pole-o">O +${fm.marginal_o_pts.toFixed(1)} pts</span> &middot;
          <span class="pole-d">D +${fm.marginal_d_pts.toFixed(1)} pts</span> &middot;
          <span class="pole-a">A +${fm.marginal_a_pts.toFixed(1)} pts</span>
        `;
      }
    }

    if (potBtns) {
      potBtns.innerHTML = state.lenses
        .map((l) => `<button type="button" class="chip-btn" data-plens="${escapeHtml(l.id)}">${escapeHtml(l.name)}</button>`)
        .join("");
      potBtns.querySelectorAll("[data-plens]").forEach((btn) => {
        btn.addEventListener("click", () => {
          potLensId = btn.getAttribute("data-plens");
          renderPotentialChapter();
        });
      });
    }
    if (potReset) {
      potReset.addEventListener("click", () => {
        if (mathsWellCtrl) mathsWellCtrl.resetCamera();
      });
    }
    window.addEventListener("resize", () => {
      if (mathsWellCtrl) renderPotentialChapter();
    });

    // Chapter 08: Stage 4.5 Zoo-Cliff Ratchet Lab
    const RATCHET_SVG_GEOM = { W: 520, H: 275, padL: 52, padR: 22, padT: 28, padB: 40 };

    function computeSliceRatchetSummary(kappaOverride) {
      const baseLens = state.lenses.find((l) => l.id === "balanced") || state.lenses[0];
      const testLens =
        typeof kappaOverride === "number" ? { ...baseLens, ratchet_kappa: kappaOverride } : baseLens;
      const slices = [
        { label: "All Global", filter: () => true },
        { label: "US Federal", filter: (r) => Engine.classifyJurisdictionGroup(r.jurisdiction) === "US-FED" },
        { label: "US States", filter: (r) => Engine.classifyJurisdictionGroup(r.jurisdiction) === "US-STATES" },
        { label: "EU", filter: (r) => Engine.classifyJurisdictionGroup(r.jurisdiction) === "EU" },
        { label: "Tech & Science", filter: (r) => Engine.classifyJurisdictionGroup(r.jurisdiction) === "GLOBAL" },
      ];
      return slices.map((s) => {
        const sub = state.realRecords.filter(s.filter);
        const off = Engine.projectPortfolio(sub, testLens, { enableCoupling: true, ratchetEnabled: false });
        const on = Engine.projectPortfolio(sub, testLens, { enableCoupling: true, ratchetEnabled: true });
        return { label: s.label, count: sub.length, off, on };
      });
    }

    function renderRatchetChapter() {
      const sSlider = document.getElementById("labRatchetS");
      const eSlider = document.getElementById("labRatchetE");
      const kSlider = document.getElementById("labRatchetKappa");
      const svg = document.getElementById("ratchetSvg");
      if (!sSlider || !eSlider || !kSlider || !svg) return;

      const sPlus = Number(sSlider.value);
      const eMinus = Number(eSlider.value);
      const kappa = Number(kSlider.value);
      document.getElementById("labRatchetSVal").textContent = sPlus.toFixed(2);
      document.getElementById("labRatchetEVal").textContent = eMinus.toFixed(2);
      document.getElementById("labRatchetKappaVal").textContent = kappa.toFixed(2);

      const baseLens = state.lenses.find((l) => l.id === "balanced") || state.lenses[0];
      const lens = { ...baseLens, ratchet_kappa: kappa };
      const rState = Engine.computeRatchet(2.4, 0.2, 0.4, sPlus, eMinus, lens, { ratchetEnabled: true });
      const cNow = rState.capacity_c;
      const phiNow = rState.phi_zoo;
      const cBar = rState.c_bar;
      const tau = lens.ratchet_tau || 0.08;

      const cEl = document.getElementById("labRatchetC");
      if (cEl) {
        cEl.textContent = cNow.toFixed(3);
        cEl.className = `readout-number ${cNow < cBar ? "pole-d" : "pole-a"}`;
      }
      const phiEl = document.getElementById("labRatchetPhi");
      if (phiEl) phiEl.textContent = fmtPct(phiNow);

      const verdictEl = document.getElementById("labRatchetVerdict");
      if (verdictEl) {
        if (rState.cliff_active) {
          const spill = rState.applied_w_d - rState.raw_w_d;
          verdictEl.innerHTML = `<span class="lean-pill lean-Doom" style="margin-right:6px;">Zoo Cliff Active</span> Capacity <code>C=${cNow.toFixed(3)} &lt; ${cBar.toFixed(2)}</code> engages <code>&phi;=${fmtPct(phiNow)}</code> &mdash; spilling <code>+${spill.toFixed(2)}</code> from Orwell into Doom and locking Abundance behind hysteresis.`;
        } else {
          verdictEl.innerHTML = `<span class="lean-pill lean-Abundance" style="margin-right:6px;">Safe Margin</span> Capacity <code>C=${cNow.toFixed(3)} &ge; ${cBar.toFixed(2)}</code> holds above the irreversibility cliff (<code>&phi;=${fmtPct(phiNow)}</code>).`;
        }
      }

      const sliceRows = computeSliceRatchetSummary(kappa);
      const globalPin = sliceRows.find((r) => r.label === "All Global");
      const usPin = sliceRows.find((r) => r.label === "US Federal");

      const { W, H: Hsvg, padL, padR, padT, padB } = RATCHET_SVG_GEOM;
      const iw = W - padL - padR;
      const ih = Hsvg - padT - padB;
      const xOf = (c) => padL + c * iw;
      const yOf = (p) => padT + (1 - p) * ih;
      const logistic = (x) => (x >= 0 ? 1 / (1 + Math.exp(-x)) : Math.exp(x) / (1 + Math.exp(x)));

      const parts = [];
      for (const v of [0, 0.25, 0.5, 0.75, 1.0]) {
        const y = yOf(v);
        parts.push(`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#1c2538" stroke-width="1" />`);
        parts.push(`<text x="${padL - 9}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#8a9bb5" font-size="11.5" font-family="JetBrains Mono, monospace">${Math.round(v * 100)}%</text>`);
      }
      for (const cv of [0, 0.25, 0.5, 0.75, 1.0]) {
        const x = xOf(cv);
        parts.push(`<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${Hsvg - padB}" stroke="#151d2e" stroke-width="1" />`);
        parts.push(`<text x="${x.toFixed(1)}" y="${Hsvg - 14}" text-anchor="middle" fill="#8a9bb5" font-size="11.5" font-family="JetBrains Mono, monospace">C=${cv.toFixed(2)}</text>`);
      }

      // Shaded Zoo-Cliff region (C < c_bar)
      const xBar = xOf(cBar);
      parts.push(`<rect x="${padL}" y="${padT}" width="${(xBar - padL).toFixed(1)}" height="${ih}" fill="rgba(245,158,11,0.10)" />`);
      parts.push(`<line x1="${xBar.toFixed(1)}" y1="${padT}" x2="${xBar.toFixed(1)}" y2="${Hsvg - padB}" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="4 4" />`);
      parts.push(`<text x="${(xBar + 6).toFixed(1)}" y="${padT + 15}" text-anchor="start" fill="#fcd34d" font-size="11.5" font-weight="700" font-family="JetBrains Mono, monospace">cliff c\u0304=${cBar.toFixed(2)}</text>`);

      // Smooth logistic cliff gate phi_zoo(C)
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const c = i / 80;
        const p = logistic((cBar - c) / tau);
        pts.push(`${xOf(c).toFixed(1)},${yOf(p).toFixed(1)}`);
      }
      const areaStr = `${padL},${yOf(0).toFixed(1)} ${pts.join(" ")} ${xOf(1).toFixed(1)},${yOf(0).toFixed(1)}`;
      parts.push(`<polygon points="${areaStr}" fill="rgba(245,158,11,0.12)" />`);
      parts.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="#f59e0b" stroke-width="2.6" />`);

      // Live ledger pins for US Federal & All Global
      const drawPin = (pin, tag, color, dy) => {
        if (!pin) return;
        const pc = pin.on.ratchet.capacity_c;
        const pp = pin.on.ratchet.phi_zoo;
        const px = xOf(pc);
        const py = yOf(pp);
        parts.push(`<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${px.toFixed(1)}" y2="${(Hsvg - padB).toFixed(1)}" stroke="${color}" stroke-width="1.2" stroke-dasharray="2 3" opacity="0.7" />`);
        parts.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.2" fill="${color}" stroke="#080b12" stroke-width="1.4" />`);
        const anchor = pc > 0.72 ? "end" : "start";
        const lx = pc > 0.72 ? px - 8 : px + 8;
        parts.push(`<text x="${lx.toFixed(1)}" y="${(py + dy).toFixed(1)}" text-anchor="${anchor}" fill="${color}" font-size="10.5" font-weight="700" font-family="JetBrains Mono, monospace">${tag} (${pc.toFixed(2)})</text>`);
      };
      drawPin(usPin, "US-FED", "#fda4af", 18);
      drawPin(globalPin, "Global", "#6ee7b7", -10);

      // Active scrubber cursor
      const cx = xOf(cNow);
      const cy = yOf(phiNow);
      parts.push(`<line x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${Hsvg - padB}" stroke="rgba(56,189,248,0.55)" stroke-width="1.4" />`);
      parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="rgba(56,189,248,0.22)" />`);
      parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="#38bdf8" stroke="#eef3fb" stroke-width="1.7" />`);

      svg.innerHTML = parts.join("");

      const tblBody = document.getElementById("ratchetSliceTableBody");
      if (tblBody) {
        tblBody.innerHTML = sliceRows
          .map((row) => {
            const c = row.on.ratchet.capacity_c;
            const cliff = row.on.ratchet.cliff_active;
            const off = row.off.final;
            const on = row.on.final;
            const dDoom = (on.p_doom - off.p_doom) * 100;
            const dTag = dDoom > 0.5 ? ` <strong class="pole-d">(+${dDoom.toFixed(1)} D)</strong>` : "";
            return `
              <tr${cliff ? ' style="background: rgba(245, 158, 11, 0.08);"' : ""}>
                <td style="font-weight:600; color:var(--text);">${escapeHtml(row.label)} <span style="color:var(--muted); font-weight:400;">(${row.count})</span></td>
                <td class="${cliff ? "pole-d" : "pole-a"}" style="font-weight:700;">${c.toFixed(3)}</td>
                <td>${cliff ? '<span class="lean-pill lean-Doom">ACTIVE</span>' : '<span class="lean-pill lean-Abundance">Safe</span>'}</td>
                <td><span class="pole-o">${fmtPct(off.p_orwell)}</span> / <span class="pole-d">${fmtPct(off.p_doom)}</span> / <span class="pole-a">${fmtPct(off.p_abundance)}</span></td>
                <td><span class="pole-o">${fmtPct(on.p_orwell)}</span> / <span class="pole-d">${fmtPct(on.p_doom)}</span> / <span class="pole-a">${fmtPct(on.p_abundance)}</span>${dTag}</td>
              </tr>
            `;
          })
          .join("");
      }
    }

    ["labRatchetS", "labRatchetE", "labRatchetKappa"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", renderRatchetChapter);
    });
    bindSvgHorizontalScrub(
      document.getElementById("ratchetSvg"),
      RATCHET_SVG_GEOM.padL,
      RATCHET_SVG_GEOM.padR,
      RATCHET_SVG_GEOM.W,
      (ratio) => {
        const cTarget = Math.max(0.02, Math.min(0.98, ratio));
        const baseLens = state.lenses.find((l) => l.id === "balanced") || state.lenses[0];
        const k = baseLens.capacity_k || 1.25;
        const m0 = baseLens.capacity_m0 || 0.35;
        const sNow = Number(document.getElementById("labRatchetS").value);
        // Solve C = logistic(-k * (E - S - m0)) for E: E = S + m0 - ln(C / (1 - C)) / k
        const eSolved = Math.max(0, Math.min(6, sNow + m0 - Math.log(cTarget / (1 - cTarget)) / k));
        document.getElementById("labRatchetE").value = (Math.round(eSolved * 20) / 20).toFixed(2);
        renderRatchetChapter();
      }
    );

    renderPipeline();
    renderTemporalLab();
    renderGatingLab();
    renderCouplingSection();
    renderWeightsTable();
    renderComposer();
    renderPotentialChapter();
    renderRatchetChapter();
  }

  init().catch((err) => {
    const el = document.getElementById("pipeMeta");
    if (el) el.innerHTML = `<div class="error-msg">Initialization error: ${escapeHtml(err.message)}</div>`;
  });
})();
