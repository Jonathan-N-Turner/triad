(function () {
  "use strict";

  const Engine = window.TriadEngine;
  const {
    TIER_LABELS,
    MECHANISM_LABELS,
    escapeHtml,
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
    { id: "eu_reg_2026_1744_digital_omnibus_ai", label: "EU Delay (-0.45×)" },
    { id: "deepseek_r1_open_weights_2025", label: "DeepSeek-R1" },
    { id: "hypothetical_gated_ubi_compute_2026", label: "Digital-ID Gated Dividend" },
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
    composerMechs: new Set(["energy_permitting_expansion", "mandatory_id_kyc"]),
    composerTier: "proposed_bill",
    composerLensId: "balanced",
    latestCustomJson: null,
  };

  function getLens(id) {
    return state.lenses.find((l) => l.id === id) || state.lenses[0];
  }

  /* ── 01: 4-Stage Pipeline Walkthrough ─────────────────────────── */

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
    pipeMeta.innerHTML = `
      <div style="display:flex; justify-content:space-between; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:4px;">
        <strong style="color:var(--text);">${escapeHtml(rec.title)}</strong>
        <span class="lean-pill lean-${escapeHtml(attr.dominant_lean)}">Net Lean: ${escapeHtml(attr.dominant_lean)}</span>
      </div>
      <div class="inst-meta">
        <span>${escapeHtml(rec.date)}</span>
        <span class="tier-chip">${escapeHtml(TIER_LABELS[rec.tier] || rec.tier)} (&tau;=${attr.tier_multiplier.toFixed(2)}, s=${fmtSigned(attr.effect_scale, 2)})</span>
        <span>Horizon T=${Number(rec.horizon_years).toFixed(1)}yr</span>
        <span>Gating g=${Number(rec.gating_index).toFixed(2)}</span>
        <span>Reliability r=${Number(rec.delivery_reliability).toFixed(2)}</span>
        <span>Mechanisms: ${escapeHtml(mechNames)}</span>
      </div>
    `;

    const stages = [
      {
        num: "Stage 1",
        name: "Signed Clause Sum",
        formula: `tanh(\u03c4=${attr.tier_multiplier.toFixed(2)} \u00b7 s=${fmtSigned(attr.effect_scale, 2)} \u00b7 \u03a3b)`,
        o: attr.raw_o,
        d: attr.raw_d,
        a: attr.raw_a,
      },
      {
        num: "Stage 2",
        name: "Temporal Discount",
        formula: `d = r\u00b72^(-T/H) = ${attr.temporal_discount_factor.toFixed(3)}`,
        o: attr.timed_o,
        d: attr.timed_d,
        a: attr.timed_a,
      },
      {
        num: "Stage 3",
        name: "Gated Transfer",
        formula: `g=${Number(rec.gating_index).toFixed(2)} \u2192 +${attr.gated_transfer_to_o.toFixed(3)} to O`,
        o: attr.eff_o,
        d: attr.eff_d,
        a: attr.eff_a,
      },
      {
        num: "Stage 4",
        name: "Coupled Net \u0394p",
        formula: `w_eff + C\u00b7w_eff (${lens.id})`,
        o: attr.net_o,
        d: attr.net_d,
        a: attr.net_a,
      },
    ];

    document.getElementById("pipelineCards").innerHTML = stages
      .map(
        (st) => `
        <div class="stage-card">
          <div>
            <div class="stage-head">${escapeHtml(st.num)}</div>
            <div class="stage-name">${escapeHtml(st.name)}</div>
            <div class="stage-formula">${escapeHtml(st.formula)}</div>
          </div>
          <div class="stage-vals">
            <div class="stage-val-box"><span>w_O</span><strong class="pole-o">${fmtSigned(st.o, 2)}</strong></div>
            <div class="stage-val-box"><span>w_D</span><strong class="pole-d">${fmtSigned(st.d, 2)}</strong></div>
            <div class="stage-val-box"><span>w_A</span><strong class="pole-a">${fmtSigned(st.a, 2)}</strong></div>
          </div>
        </div>
      `
      )
      .join("");
  }

  /* ── 02: Temporal Asymmetry SVG Lab ───────────────────────────── */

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
        ? `Delivered today (T=0) at reliability r=${r.toFixed(2)}, Abundance retains ${fmtPct(dNow)} of its raw clause weight.`
        : `At T=${T.toFixed(1)} years (half-life H=${H.toFixed(1)} yr, reliability r=${r.toFixed(2)}), promised Abundance loses ${gapPct}% of its credit while immediate control remains at 100%.`;

    const W = 560;
    const Hsvg = 265;
    const padL = 48;
    const padR = 20;
    const padT = 22;
    const padB = 38;
    const iw = W - padL - padR;
    const ih = Hsvg - padT - padB;
    const maxT = 15;

    const xOf = (t) => padL + (t / maxT) * iw;
    const yOf = (val) => padT + (1 - val) * ih;

    const parts = [];
    for (const v of [0, 0.25, 0.5, 0.75, 1.0]) {
      const y = yOf(v);
      parts.push(`<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1c2538" stroke-width="1" />`);
      parts.push(`<text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#7c8da8" font-size="10.5" font-family="JetBrains Mono, monospace">${Math.round(v * 100)}%</text>`);
    }
    for (const t of [0, 3, 6, 9, 12, 15]) {
      const x = xOf(t);
      parts.push(`<line x1="${x}" y1="${padT}" x2="${x}" y2="${Hsvg - padB}" stroke="#151d2e" stroke-width="1" />`);
      parts.push(`<text x="${x}" y="${Hsvg - 14}" text-anchor="middle" fill="#7c8da8" font-size="10.5" font-family="JetBrains Mono, monospace">${t}y</text>`);
    }

    parts.push(`<line x1="${padL}" y1="${yOf(1.0)}" x2="${W - padR}" y2="${yOf(1.0)}" stroke="#f43f5e" stroke-width="2" stroke-dasharray="6 4" />`);
    parts.push(`<text x="${W - padR - 4}" y="${yOf(1.0) - 6}" text-anchor="end" fill="#fda4af" font-size="10.5" font-family="JetBrains Mono, monospace">Orwell Control (100% Day 1)</text>`);

    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const t = (i / 60) * maxT;
      const d = Engine.temporalDiscount(t, H, r);
      pts.push([xOf(t), yOf(d)]);
    }
    const lineStr = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const areaStr = `${padL},${yOf(0)} ${lineStr} ${xOf(maxT).toFixed(1)},${yOf(0)}`;
    parts.push(`<polygon points="${areaStr}" fill="rgba(16,185,129,0.12)" />`);
    parts.push(`<polyline points="${lineStr}" fill="none" stroke="#10b981" stroke-width="2.6" />`);

    const cx = xOf(T);
    const cy = yOf(dNow);
    parts.push(`<line x1="${cx.toFixed(1)}" y1="${yOf(1.0)}" x2="${cx.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="rgba(244,63,94,0.45)" stroke-width="1.5" stroke-dasharray="3 3" />`);
    parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="rgba(16,185,129,0.22)" />`);
    parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="#10b981" stroke="#eef3fb" stroke-width="1.8" />`);
    const labelX = T > 11 ? cx - 10 : cx + 10;
    const anchor = T > 11 ? "end" : "start";
    parts.push(`<text x="${labelX.toFixed(1)}" y="${Math.max(padT + 14, cy - 10).toFixed(1)}" text-anchor="${anchor}" fill="#6ee7b7" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">d(${T.toFixed(1)}y) = ${fmtPct(dNow)}</text>`);

    document.getElementById("temporalSvg").innerHTML = parts.join("");
  }

  /* ── 03: Gated-Abundance Crossover SVG Lab ────────────────────── */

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
      verdictEl.innerHTML = `<span class="lean-pill lean-Orwell" style="margin-right:6px;">Flips Net-Orwell</span> Conditionality <code>g=${g.toFixed(2)}</code> exceeds crossover <code>g*=${gStar.toFixed(2)}</code> — promised surplus becomes centralized leverage.`;
    } else if (effA > effO + 0.02) {
      verdictEl.innerHTML = `<span class="lean-pill lean-Abundance" style="margin-right:6px;">Remains Net-Abundance</span> Conditionality <code>g=${g.toFixed(2)}</code> stays below crossover <code>g*=${gStar.toFixed(2)}</code>.`;
    } else {
      verdictEl.innerHTML = `<span class="lean-pill lean-Balanced" style="margin-right:6px;">At Crossover</span> Right on the tipping point <code>g*=${gStar.toFixed(2)}</code> where Orwell transfer equals remaining Abundance.`;
    }

    const W = 560;
    const Hsvg = 265;
    const padL = 48;
    const padR = 20;
    const padT = 22;
    const padB = 38;
    const iw = W - padL - padR;
    const ih = Hsvg - padT - padB;
    const maxY = 1.0;

    const xOf = (val) => padL + val * iw;
    const yOf = (val) => padT + (1 - val / maxY) * ih;

    const parts = [];
    for (const v of [0, 0.25, 0.5, 0.75, 1.0]) {
      const y = yOf(v);
      parts.push(`<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1c2538" stroke-width="1" />`);
      parts.push(`<text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#7c8da8" font-size="10.5" font-family="JetBrains Mono, monospace">${v.toFixed(2)}</text>`);
    }
    for (const gv of [0, 0.25, 0.5, 0.75, 1.0]) {
      const x = xOf(gv);
      parts.push(`<line x1="${x}" y1="${padT}" x2="${x}" y2="${Hsvg - padB}" stroke="#151d2e" stroke-width="1" />`);
      parts.push(`<text x="${x}" y="${Hsvg - 14}" text-anchor="middle" fill="#7c8da8" font-size="10.5" font-family="JetBrains Mono, monospace">g=${gv.toFixed(2)}</text>`);
    }

    if (gStar <= 1) {
      const xs = xOf(gStar);
      parts.push(`<rect x="${xs.toFixed(1)}" y="${padT}" width="${(W - padR - xs).toFixed(1)}" height="${ih}" fill="rgba(244,63,94,0.06)" />`);
      parts.push(`<line x1="${xs.toFixed(1)}" y1="${padT}" x2="${xs.toFixed(1)}" y2="${Hsvg - padB}" stroke="#64748b" stroke-width="1.3" stroke-dasharray="4 4" />`);
      parts.push(`<text x="${Math.min(W - padR - 4, xs + 6).toFixed(1)}" y="${padT + 13}" fill="#cbd5e1" font-size="10" font-family="JetBrains Mono, monospace">flip g*=${gStar.toFixed(2)}</text>`);
    }

    parts.push(`<line x1="${xOf(0)}" y1="${yOf(wa).toFixed(1)}" x2="${xOf(1)}" y2="${yOf(0).toFixed(1)}" stroke="#10b981" stroke-width="2.6" />`);
    const oPts = [];
    for (let i = 0; i <= 40; i++) {
      const gv = i / 40;
      oPts.push(`${xOf(gv).toFixed(1)},${yOf(Math.min(1, beta * wa * gv)).toFixed(1)}`);
    }
    parts.push(`<polyline points="${oPts.join(" ")}" fill="none" stroke="#f43f5e" stroke-width="2.6" />`);

    const gx = xOf(g);
    parts.push(`<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${Hsvg - padB}" stroke="rgba(56,189,248,0.45)" stroke-width="1.4" />`);
    parts.push(`<circle cx="${gx.toFixed(1)}" cy="${yOf(effA).toFixed(1)}" r="5" fill="#10b981" stroke="#eef3fb" stroke-width="1.6" />`);
    parts.push(`<circle cx="${gx.toFixed(1)}" cy="${yOf(effO).toFixed(1)}" r="5" fill="#f43f5e" stroke="#eef3fb" stroke-width="1.6" />`);

    parts.push(`<text x="${padL + 8}" y="${padT + 14}" fill="#6ee7b7" font-size="10.5" font-family="JetBrains Mono, monospace">&mdash; w_A eff</text>`);
    parts.push(`<text x="${padL + 92}" y="${padT + 14}" fill="#fda4af" font-size="10.5" font-family="JetBrains Mono, monospace">&mdash; w_O transfer</text>`);

    document.getElementById("gatingSvg").innerHTML = parts.join("");
  }

  /* ── 04: Coupling Matrix & 3-Lens Comparison ──────────────────── */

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
      <strong style="color:var(--text);">${escapeHtml(labelCode)} = ${fmtSigned(curVal, 2)}</strong>
      <span style="color:var(--muted);"> (${escapeHtml(lens.name)})</span><br />
      ${escapeHtml(MATRIX_EXPLANATIONS[state.selectedMatrixKey] || "")}
    `;

    const enableCoupling = document.getElementById("cmpCoupling").checked;
    const includeStress = document.getElementById("cmpStress").checked;
    const active = includeStress ? state.records : state.realRecords;
    document.getElementById("lensCompareCount").textContent = `${active.length} records`;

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

  /* ── 05: Complete Mechanism Weights & Evidence Tiers ──────────── */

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

  function renderWeightsTable() {
    const entries = Object.entries(Engine.MECHANISM_BASE_WEIGHTS);
    document.getElementById("mechWeightRows").innerHTML = entries
      .map(
        ([code, [wo, wd, wa]]) => `
        <tr>
          <td>
            <div style="font-weight:600; color:var(--text); margin-bottom:2px;">${escapeHtml(MECHANISM_LABELS[code] || code)}</div>
            <code>${escapeHtml(code)}</code>
          </td>
          <td style="color:var(--text-soft);">${escapeHtml(MECHANISM_DESCRIPTIONS[code] || "")}</td>
          <td>${divergingBar(wo, "var(--orwell)")}</td>
          <td>${divergingBar(wd, "var(--doom)")}</td>
          <td>${divergingBar(wa, "var(--abundance)")}</td>
        </tr>
      `
      )
      .join("");

    const tiers = Object.entries(Engine.TIER_MULTIPLIERS);
    document.getElementById("tierStrip").innerHTML = tiers
      .map(
        ([tier, mult]) => `
        <div class="tier-card">
          <div class="t-mult">&tau; = ${Number(mult).toFixed(2)}</div>
          <div class="t-name">${escapeHtml(TIER_LABELS[tier] || tier)}</div>
          <div style="margin-bottom:4px;"><code>${escapeHtml(tier)}</code></div>
          <div class="t-desc">${escapeHtml(TIER_DESCRIPTIONS[tier] || "")}</div>
        </div>
      `
      )
      .join("");
  }

  /* ── 06: Live Bill / Action Composer ──────────────────────────── */

  function renderComposer() {
    const lens = getLens(state.composerLensId);
    const T = Number(document.getElementById("compTSlider").value);
    const g = Number(document.getElementById("compGSlider").value);
    const r = Number(document.getElementById("compRSlider").value);
    const s = Number(document.getElementById("compSSlider").value);

    document.getElementById("compTVal").textContent = `${T.toFixed(1)} yr`;
    document.getElementById("compGVal").textContent = g.toFixed(2);
    document.getElementById("compRVal").textContent = r.toFixed(2);
    document.getElementById("compSVal").textContent = `${fmtSigned(s, 2)}×`;

    document.querySelectorAll("[data-cmech]").forEach((btn) => {
      const code = btn.getAttribute("data-cmech");
      btn.classList.toggle("selected", state.composerMechs.has(code));
    });

    const selectedMechs = Array.from(state.composerMechs);
    const leanEl = document.getElementById("compLean");
    const tbody = document.getElementById("compTableBody");
    const deltaEl = document.getElementById("compSimplexDelta");
    const openBtn = document.getElementById("openInExplorerBtn");

    if (!selectedMechs.length) {
      leanEl.className = "lean-pill lean-Balanced";
      leanEl.textContent = "Select >= 1 mechanism";
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--muted);">Toggle at least one mechanism above.</td></tr>`;
      deltaEl.innerHTML = "";
      state.latestCustomJson = null;
      if (openBtn) openBtn.setAttribute("href", "./");
      return;
    }

    const customInst = {
      id: "custom_maths_lab_scenario",
      date: "2026-12-16",
      title: "Custom Scenario (Composed in Maths Lab)",
      tier: state.composerTier,
      jurisdiction: "GLOBAL",
      actors: ["Maths Lab Composer"],
      source_url: "https://solstream.us/triad/maths.html#composer",
      section_or_quote: "User-composed policy scenario testing clause combinations and polarity.",
      mechanisms: selectedMechs,
      horizon_years: T,
      gating_index: g,
      delivery_reliability: r,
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

    const noteEl = document.getElementById("compSliderNote");
    if (noteEl) {
      noteEl.textContent =
        attr.raw_a_pos <= 0
          ? "No positive promised Abundance share at current polarity — Horizon (T) and ID Gating (g) apply when a positive surplus share exists."
          : `Positive Abundance share (${fmtSigned(attr.raw_a_pos, 2)}) decays with T and transfers ${(g * 100).toFixed(0)}% into Orwell.`;
    }
    const impHeading = document.getElementById("compImpactHeading");
    if (impHeading) {
      impHeading.textContent = `Global Impact on Active Simplex (${state.realRecords.length} → ${state.realRecords.length + 1} active records)`;
    }

    tbody.innerHTML = `
      <tr><td>1. Raw (&tau;=${attr.tier_multiplier.toFixed(2)}, s=${fmtSigned(attr.effect_scale, 2)})</td><td class="pole-o">${fmtSigned(attr.raw_o)}</td><td class="pole-d">${fmtSigned(attr.raw_d)}</td><td class="pole-a">${fmtSigned(attr.raw_a)}</td></tr>
      <tr><td>2. Timed (d=${attr.temporal_discount_factor.toFixed(2)})</td><td class="pole-o">${fmtSigned(attr.timed_o)}</td><td class="pole-d">${fmtSigned(attr.timed_d)}</td><td class="pole-a">${fmtSigned(attr.timed_a)}</td></tr>
      <tr><td>3. Gated (+${attr.gated_transfer_to_o.toFixed(2)}&rarr;O)</td><td class="pole-o">${fmtSigned(attr.eff_o)}</td><td class="pole-d">${fmtSigned(attr.eff_d)}</td><td class="pole-a">${fmtSigned(attr.eff_a)}</td></tr>
      <tr><td>4. Coupling</td><td class="pole-o">${fmtSigned(attr.coupling_o)}</td><td class="pole-d">${fmtSigned(attr.coupling_d)}</td><td class="pole-a">${fmtSigned(attr.coupling_a)}</td></tr>
      <tr style="font-weight:700; color:var(--text);"><td>Net &Delta;p</td><td class="pole-o">${fmtSigned(attr.net_o)}</td><td class="pole-d">${fmtSigned(attr.net_d)}</td><td class="pole-a">${fmtSigned(attr.net_a)}</td></tr>
    `;

    const basePort = Engine.projectPortfolio(state.realRecords, lens, { enableCoupling: true });
    const nextPort = Engine.projectPortfolio([...state.realRecords, customInst], lens, { enableCoupling: true });
    const b = basePort.final;
    const n = nextPort.final;

    const boxes = [
      { label: "p(Orwell)", now: n.p_orwell, base: b.p_orwell, cls: "pole-o" },
      { label: "p(doom)", now: n.p_doom, base: b.p_doom, cls: "pole-d" },
      { label: "p(Abundance)", now: n.p_abundance, base: b.p_abundance, cls: "pole-a" },
      { label: "p(Stasis)", now: n.p_stasis, base: b.p_stasis, cls: "pole-s" },
    ];

    deltaEl.innerHTML = boxes
      .map(
        (item) => `
        <div class="delta-box">
          <div class="d-label">${item.label}</div>
          <div class="d-now ${item.cls}">${fmtPct(item.now)}</div>
          <div class="d-diff" style="color:var(--muted);">${fmtDeltaPct(item.now, item.base)}</div>
        </div>
      `
      )
      .join("");
  }

  async function init() {
    const res = await fetch("./data.json");
    if (!res.ok) throw new Error(`Failed to load ./data.json (${res.status})`);
    const bundle = await res.json();

    state.bundle = bundle;
    state.lenses = bundle.lenses;
    state.records = bundle.records;
    state.realRecords = bundle.records.filter(isDefaultActiveRecord);

    document.getElementById("mathsDigest").textContent = `sha256: ${bundle.dataset_sha256.slice(0, 12)}`;
    document.getElementById("navProfileCount").textContent = String(bundle.profile_count || 0);
    document.getElementById("statRecords").textContent = `${bundle.record_count} records`;
    document.getElementById("statMechanisms").textContent = `${Object.keys(Engine.MECHANISM_BASE_WEIGHTS).length} mechanisms`;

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
      .map((p) => `<button type="button" class="btn" data-preset="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`)
      .join("");
    presetsEl.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.pipeRecordId = btn.getAttribute("data-preset");
        pipeSelect.value = state.pipeRecordId;
        renderPipeline();
      });
    });

    ["labTSlider", "labHSlider", "labRSlider"].forEach((id) => {
      document.getElementById(id).addEventListener("input", renderTemporalLab);
    });

    ["labGSlider", "labBetaSlider", "labWaSlider"].forEach((id) => {
      document.getElementById(id).addEventListener("input", renderGatingLab);
    });

    const mlb = document.getElementById("matrixLensButtons");
    mlb.innerHTML = state.lenses
      .map((l) => `<button type="button" class="btn" data-mlens="${escapeHtml(l.id)}">${escapeHtml(l.name)}</button>`)
      .join("");
    mlb.querySelectorAll("[data-mlens]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.matrixLensId = btn.getAttribute("data-mlens");
        renderCouplingSection();
      });
    });
    document.getElementById("cmpCoupling").addEventListener("change", renderCouplingSection);
    document.getElementById("cmpStress").addEventListener("change", renderCouplingSection);

    const compMechsEl = document.getElementById("composerMechs");
    compMechsEl.innerHTML = Object.keys(Engine.MECHANISM_BASE_WEIGHTS)
      .map((code) => `<button type="button" class="mech-pill" data-cmech="${escapeHtml(code)}" title="Schema code: ${escapeHtml(code)}">${escapeHtml(MECHANISM_LABELS[code] || code)}</button>`)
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
      renderComposer();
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

    renderPipeline();
    renderTemporalLab();
    renderGatingLab();
    renderCouplingSection();
    renderWeightsTable();
    renderComposer();
  }

  init().catch((err) => {
    const el = document.getElementById("pipeMeta");
    if (el) el.innerHTML = `<div class="error-msg">Initialization error: ${escapeHtml(err.message)}</div>`;
  });
})();
