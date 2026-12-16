(function () {
  "use strict";

  const Engine = window.TriadEngine;

  const TIER_LABELS = {
    enacted_law: "Enacted Law",
    executive_action: "Executive Action",
    technical_release: "Tech Release",
    proposed_bill: "Proposed Bill",
    actor_signal: "Public Signal",
  };

  const MECHANISM_LABELS = {
    mandatory_id_kyc: "Mandatory ID / KYC",
    central_licensing_gate: "Central Licensing Gate",
    open_weight_restriction: "Open-Weight Restriction",
    open_weight_release: "Open-Weight Release",
    compute_reporting_threshold: "Compute Reporting",
    state_patchwork_preemption: "Federal Preemption",
    energy_permitting_expansion: "Energy & Grid Permitting",
    conditional_benefit_gating: "Conditional Benefit Gating",
    safety_eval_transparency: "Safety Eval Transparency",
    local_hardware_capability: "Local Hardware Capability",
    export_compute_control: "Compute Export Control",
    liability_safe_harbor: "Liability Safe Harbor",
    anti_surveillance_sovereignty: "Anti-Surveillance & Sovereignty",
  };

  function tierLabel(code) {
    return TIER_LABELS[code] || code;
  }

  function mechLabel(code) {
    return MECHANISM_LABELS[code] || code;
  }

  // Same code-unit order as engine/math_core.py and web/engine.js.
  function cmpOrdinal(left, right) {
    if (left < right) return -1;
    if (left > right) return 1;
    return 0;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(value) {
    const raw = String(value || "").trim();
    if (/^https?:\/\//i.test(raw)) return raw;
    return "#";
  }

  function defaultEnabledIds(records) {
    return new Set(
      records.filter((r) => r.notes !== "opt_in_benchmark").map((r) => r.id)
    );
  }

  function actorSearchToken(profile) {
    const raw = String(profile.name || "").replace(/\s*\([^)]*\)/g, "").trim();
    return raw || String(profile.name || "");
  }

  function countLedgerMatches(records, token) {
    const q = token.trim().toLowerCase();
    if (!q) return 0;
    return records.filter((r) => {
      const hay = `${r.title} ${r.actors.join(" ")} ${r.section_or_quote}`.toLowerCase();
      return hay.includes(q);
    }).length;
  }

  function leanClassFromEstimate(estimate) {
    const text = String(estimate || "").toLowerCase();
    if (text.startsWith("orwell")) return "Orwell";
    if (text.startsWith("doom")) return "Doom";
    if (text.startsWith("abundance")) return "Abundance";
    return "Balanced";
  }

  const state = {
    bundle: null,
    lenses: [],
    activeLensId: "balanced",
    halfLifeOverride: null,
    betaOverride: null,
    includeSignals: true,
    enableCoupling: true,
    assumeEnacted: false,
    filterMode: "all",
    searchQuery: "",
    records: [],
    enabledIds: new Set(),
    selectedId: null,
    renderedInspectorId: null,
    // Per-instrument live what-if overrides (mechanisms, horizon_years, gating_index)
    overrides: new Map(),
    // Players & Companies directory state
    profiles: [],
    profileGroup: "All",
    profileQuery: "",
    selectedProfileId: null,
  };

  const els = {
    datasetDigest: document.getElementById("datasetDigest"),
    topProfileCount: document.getElementById("topProfileCount"),
    valO: document.getElementById("valO"),
    valD: document.getElementById("valD"),
    valA: document.getElementById("valA"),
    valS: document.getElementById("valS"),
    deltaO: document.getElementById("deltaO"),
    deltaD: document.getElementById("deltaD"),
    deltaA: document.getElementById("deltaA"),
    cumO: document.getElementById("cumO"),
    cumD: document.getElementById("cumD"),
    cumA: document.getElementById("cumA"),
    dominantBadge: document.getElementById("dominantBadge"),
    activeCount: document.getElementById("activeCount"),
    lensLabel: document.getElementById("lensLabel"),
    lensDesc: document.getElementById("lensDesc"),
    lensButtons: document.getElementById("lensButtons"),
    simplexSvg: document.getElementById("simplexSvg"),
    timelineSvg: document.getElementById("timelineSvg"),
    toggleSignals: document.getElementById("toggleSignals"),
    toggleCoupling: document.getElementById("toggleCoupling"),
    toggleAssumeEnacted: document.getElementById("toggleAssumeEnacted"),
    halfLifeSlider: document.getElementById("halfLifeSlider"),
    halfLifeVal: document.getElementById("halfLifeVal"),
    betaSlider: document.getElementById("betaSlider"),
    betaVal: document.getElementById("betaVal"),
    searchInput: document.getElementById("searchInput"),
    activeFilterBar: document.getElementById("activeFilterBar"),
    activeFilterText: document.getElementById("activeFilterText"),
    clearFilterBtn: document.getElementById("clearFilterBtn"),
    ledgerSection: document.getElementById("ledgerSection"),
    ledgerList: document.getElementById("ledgerList"),
    ledgerStats: document.getElementById("ledgerStats"),
    inspectorTier: document.getElementById("inspectorTier"),
    inspectorBody: document.getElementById("inspectorBody"),
    profileCountBadge: document.getElementById("profileCountBadge"),
    profilesNote: document.getElementById("profilesNote"),
    profileSearchInput: document.getElementById("profileSearchInput"),
    profileGroupButtons: document.getElementById("profileGroupButtons"),
    playersList: document.getElementById("playersList"),
    playerDetail: document.getElementById("playerDetail"),
    resetAllBtn: document.getElementById("resetAllBtn"),
    openScoutBtn: document.getElementById("openScoutBtn"),
    closeScoutBtn: document.getElementById("closeScoutBtn"),
    scoutModal: document.getElementById("scoutModal"),
    scoutTextarea: document.getElementById("scoutTextarea"),
    ingestScoutBtn: document.getElementById("ingestScoutBtn"),
    scoutStatus: document.getElementById("scoutStatus"),
  };

  function fmtPct(v) {
    return `${(v * 100).toFixed(1)}%`;
  }

  function fmtSigned(v, digits = 3) {
    return `${v >= 0 ? "+" : ""}${v.toFixed(digits)}`;
  }

  function fmtDeltaPct(now, prior) {
    const d = (now - prior) * 100;
    return `${d >= 0 ? "+" : ""}${d.toFixed(1)} pts`;
  }

  function currentLens() {
    const base = state.lenses.find((l) => l.id === state.activeLensId) || state.lenses[0];
    return {
      ...base,
      half_life_years:
        state.halfLifeOverride !== null ? state.halfLifeOverride : base.half_life_years,
      gated_transfer_beta:
        state.betaOverride !== null ? state.betaOverride : base.gated_transfer_beta,
    };
  }

  function effectiveRecord(rec) {
    const ov = state.overrides.get(rec.id);
    return ov ? { ...rec, ...ov } : rec;
  }

  function activeRecords() {
    return state.records
      .filter((r) => state.enabledIds.has(r.id))
      .filter((r) => state.includeSignals || r.tier !== "actor_signal")
      .map(effectiveRecord);
  }

  function renderSimplex(portfolio) {
    // Triangle vertices: Abundance (top), Orwell (bottom-left), Doom (bottom-right)
    const vA = { x: 230, y: 38 };
    const vO = { x: 58, y: 334 };
    const vD = { x: 402, y: 334 };

    function toXY(s) {
      return {
        x: s.ternary_a * vA.x + s.ternary_o * vO.x + s.ternary_d * vD.x,
        y: s.ternary_a * vA.y + s.ternary_o * vO.y + s.ternary_d * vD.y,
      };
    }

    const titleById = new Map(state.records.map((r) => [r.id, r.title]));

    const parts = [];
    for (const frac of [0.25, 0.5, 0.75]) {
      const p1 = { x: vO.x + frac * (vA.x - vO.x), y: vO.y + frac * (vA.y - vO.y) };
      const p2 = { x: vD.x + frac * (vA.x - vD.x), y: vD.y + frac * (vA.y - vD.y) };
      parts.push(`<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="#1c2538" stroke-width="1" />`);
    }

    parts.push(
      `<polygon points="${vA.x},${vA.y} ${vO.x},${vO.y} ${vD.x},${vD.y}" fill="rgba(16,22,35,0.72)" stroke="#334155" stroke-width="1.6" />`
    );

    parts.push(`<text x="${vA.x}" y="22" text-anchor="middle" fill="#10b981" font-size="12.5" font-weight="700" font-family="JetBrains Mono, monospace">p(ABUNDANCE)</text>`);
    parts.push(`<text x="${vO.x - 4}" y="358" text-anchor="start" fill="#f43f5e" font-size="12.5" font-weight="700" font-family="JetBrains Mono, monospace">p(ORWELL)</text>`);
    parts.push(`<text x="${vD.x + 4}" y="358" text-anchor="end" fill="#f59e0b" font-size="12.5" font-weight="700" font-family="JetBrains Mono, monospace">p(DOOM)</text>`);

    const pts = [toXY(portfolio.prior), ...portfolio.trajectory.map((t) => toXY(t.state))];
    const polyStr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    parts.push(`<polyline points="${polyStr}" fill="none" stroke="#38bdf8" stroke-width="2" stroke-opacity="0.78" />`);

    // Prior marker + subtle label
    parts.push(
      `<circle cx="${pts[0].x.toFixed(1)}" cy="${pts[0].y.toFixed(1)}" r="5" fill="#090c12" stroke="#94a3b8" stroke-width="2"><title>Starting prior state</title></circle>`
    );
    parts.push(
      `<text x="${(pts[0].x + 9).toFixed(1)}" y="${(pts[0].y + 4).toFixed(1)}" fill="#94a3b8" font-size="10" font-family="JetBrains Mono, monospace">Start</text>`
    );

    portfolio.trajectory.forEach((step, idx) => {
      const p = pts[idx + 1];
      const isSelected = step.instrument_id === state.selectedId;
      const isFinal = idx === portfolio.trajectory.length - 1;
      if (isFinal) return;
      const tipTitle = titleById.get(step.instrument_id) || step.instrument_id;
      parts.push(
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isSelected ? 6 : 3.6}" fill="${isSelected ? "#38bdf8" : "#cbd5e1"}" opacity="0.9" style="cursor:pointer" data-inst="${escapeHtml(step.instrument_id)}"><title>${escapeHtml(step.date)}: ${escapeHtml(tipTitle)}</title></circle>`
      );
    });

    const last = pts[pts.length - 1];
    const lastStep = portfolio.trajectory.length ? portfolio.trajectory[portfolio.trajectory.length - 1] : null;
    const lastAttr = lastStep ? ` style="cursor:pointer" data-inst="${escapeHtml(lastStep.instrument_id)}"` : "";
    const lastTip = lastStep
      ? `${escapeHtml(lastStep.date)}: ${escapeHtml(titleById.get(lastStep.instrument_id) || lastStep.instrument_id)} (Current)`
      : "Current portfolio state";
    parts.push(`<circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="12" fill="rgba(56,189,248,0.2)" />`);
    parts.push(`<circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="6" fill="#38bdf8" stroke="#ffffff" stroke-width="1.8"${lastAttr}><title>${lastTip}</title></circle>`);
    parts.push(
      `<text x="${(last.x + 12).toFixed(1)}" y="${(last.y + 4).toFixed(1)}" fill="#e0f2fe" font-size="10.5" font-weight="700" font-family="JetBrains Mono, monospace">Now</text>`
    );

    els.simplexSvg.innerHTML = parts.join("");
    els.simplexSvg.querySelectorAll("[data-inst]").forEach((node) => {
      node.addEventListener("click", () => {
        state.selectedId = node.getAttribute("data-inst");
        render();
      });
    });
  }

  function renderTimeline(portfolio) {
    const W = 600;
    const H = 190;
    const padL = 38;
    const padR = 14;
    const padT = 14;
    const padB = 26;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const states = [
      { label: "Prior", state: portfolio.prior },
      ...portfolio.trajectory.map((t) => ({ label: t.date.slice(0, 7), state: t.state })),
    ];

    const parts = [];
    for (const pct of [0, 0.25, 0.5, 0.75, 1.0]) {
      const y = padT + innerH * (1 - pct);
      parts.push(`<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1c2538" stroke-width="1" />`);
      parts.push(`<text x="${padL - 6}" y="${y + 3}" text-anchor="end" fill="#64748b" font-size="10" font-family="JetBrains Mono, monospace">${Math.round(pct * 100)}%</text>`);
    }

    const denom = Math.max(1, states.length - 1);
    const series = [
      { key: "p_orwell", color: "#f43f5e" },
      { key: "p_doom", color: "#f59e0b" },
      { key: "p_abundance", color: "#10b981" },
      { key: "p_stasis", color: "#64748b" },
    ];

    for (const s of series) {
      const coords = states
        .map((pt, i) => {
          const x = padL + (innerW * i) / denom;
          const y = padT + innerH * (1 - pt.state[s.key]);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ");
      parts.push(`<polyline points="${coords}" fill="none" stroke="${s.color}" stroke-width="2.2" />`);
    }

    const idxs = Array.from(new Set([0, Math.floor(denom / 2), denom]));
    for (const i of idxs) {
      const x = padL + (innerW * i) / denom;
      parts.push(`<text x="${x}" y="${H - 6}" text-anchor="middle" fill="#8b9bb4" font-size="10" font-family="JetBrains Mono, monospace">${escapeHtml(states[i].label)}</text>`);
    }

    els.timelineSvg.innerHTML = parts.join("");
  }

  function renderLedger(lens, options) {
    const query = state.searchQuery.trim().toLowerCase();
    const visible = state.records.filter((r) => {
      if (state.filterMode === "hard" && r.tier === "actor_signal") return false;
      if (state.filterMode === "signals" && r.tier !== "actor_signal") return false;
      if (!query) return true;
      const mechWords = r.mechanisms.map(mechLabel).join(" ");
      const hay = `${r.title} ${r.id} ${r.jurisdiction} ${tierLabel(r.tier)} ${r.actors.join(" ")} ${r.mechanisms.join(" ")} ${mechWords} ${r.section_or_quote}`.toLowerCase();
      return hay.includes(query);
    });

    if (els.activeFilterBar && els.activeFilterText) {
      if (query) {
        els.activeFilterBar.classList.add("visible");
        els.activeFilterText.textContent = `Showing ${visible.length} match(es) for "${state.searchQuery.trim()}"`;
      } else {
        els.activeFilterBar.classList.remove("visible");
      }
    }

    const activeTotal = activeRecords().length;
    els.ledgerStats.textContent = `${activeTotal} active / ${state.records.length} total`;

    els.ledgerList.innerHTML = visible.length
      ? visible
          .map((rec) => {
            const eff = effectiveRecord(rec);
            const attr = Engine.scoreInstrument(eff, lens, options);
            const checked = state.enabledIds.has(rec.id) && (state.includeSignals || rec.tier !== "actor_signal");
            const selected = rec.id === state.selectedId;
            const optInBadge =
              rec.notes === "opt_in_benchmark"
                ? '<span class="optin-tag">OPT-IN STRESS CASE</span>'
                : "";
            return `
              <div class="inst-row ${selected ? "selected" : ""} ${checked ? "" : "inactive"}" data-row="${escapeHtml(rec.id)}">
                <input type="checkbox" data-check="${escapeHtml(rec.id)}" ${state.enabledIds.has(rec.id) ? "checked" : ""} aria-label="Toggle ${escapeHtml(rec.title)}" />
                <div>
                  <div class="inst-title">${escapeHtml(rec.title)}${optInBadge}</div>
                  <div class="inst-meta">
                    <span>${escapeHtml(rec.date)}</span>
                    <span>${escapeHtml(rec.jurisdiction)}</span>
                    <span class="tier-chip">${escapeHtml(tierLabel(rec.tier))}</span>
                    <span><span class="pole-o">O ${fmtSigned(attr.net_o, 2)}</span> &middot; <span class="pole-d">D ${fmtSigned(attr.net_d, 2)}</span> &middot; <span class="pole-a">A ${fmtSigned(attr.net_a, 2)}</span></span>
                  </div>
                </div>
                <span class="lean-pill lean-${escapeHtml(attr.dominant_lean)}">${escapeHtml(attr.dominant_lean)}</span>
              </div>
            `;
          })
          .join("")
      : `<div style="color:var(--muted); font-size:0.84rem; padding:14px;">No ledger entries match that filter. Click <strong>Clear</strong> above to see all records.</div>`;

    els.ledgerList.querySelectorAll("[data-check]").forEach((cb) => {
      cb.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const id = cb.getAttribute("data-check");
        if (cb.checked) state.enabledIds.add(id);
        else state.enabledIds.delete(id);
        render();
      });
    });

    els.ledgerList.querySelectorAll("[data-row]").forEach((row) => {
      row.addEventListener("click", () => {
        state.selectedId = row.getAttribute("data-row");
        render();
      });
    });
  }

  function renderInspector(lens, options) {
    const baseRec = state.records.find((r) => r.id === state.selectedId);
    if (!baseRec) {
      els.inspectorTier.textContent = "Select an entry";
      state.renderedInspectorId = null;
      return;
    }

    const eff = effectiveRecord(baseRec);
    const attr = Engine.scoreInstrument(eff, lens, options);
    els.inspectorTier.textContent = `${tierLabel(baseRec.tier)} · ${baseRec.jurisdiction}`;

    // Rebuild skeleton only when switching selected record (keeps range sliders alive mid-drag!).
    if (state.renderedInspectorId !== baseRec.id || !document.getElementById("instHorizon")) {
      const mechButtons = baseRec.mechanisms
        .map(
          (code) =>
            `<button type="button" class="mech-pill" data-mech="${escapeHtml(code)}" title="Schema code: ${escapeHtml(code)}">${escapeHtml(mechLabel(code))}</button>`
        )
        .join("");

      els.inspectorBody.innerHTML = `
        <div style="display:flex; justify-content:space-between; gap:8px; align-items:start;">
          <strong style="color:var(--text); font-size:0.95rem;">${escapeHtml(baseRec.title)}</strong>
          <span class="lean-pill" id="instLeanPill"></span>
        </div>
        <div class="inst-meta" style="margin-top:5px;">
          <span>${escapeHtml(baseRec.date)}</span>
          <span>Actors: ${escapeHtml(baseRec.actors.join(", "))}</span>
          <a href="${escapeHtml(safeUrl(baseRec.source_url))}" target="_blank" rel="noopener">Primary Source &nearr;</a>
        </div>
        <div class="quote-box">&ldquo;${escapeHtml(baseRec.section_or_quote)}&rdquo;</div>
        <div style="font-size:0.79rem; color:var(--text-soft); margin-bottom:4px;">
          <strong>12-month falsifiable check:</strong> ${escapeHtml(baseRec.falsifiable_12m_indicator)}
        </div>
        <div style="font-size:0.76rem; color:var(--muted); margin-top:11px;">
          Toggle individual mechanisms below to test what-if scenarios:
        </div>
        <div class="mech-pills" id="instMechPills">${mechButtons}</div>
        <div class="sliders" style="border-top:none; padding-top:4px; margin-bottom:6px;">
          <div class="slider-box">
            <label><span>Delivery Horizon (T)</span><span id="instHorizonVal"></span></label>
            <input type="range" id="instHorizon" min="0" max="15" step="0.5" value="${eff.horizon_years}" />
            <div class="slider-hint"><span>Day 1</span><span>15 yrs away</span></div>
          </div>
          <div class="slider-box">
            <label><span>ID / Compliance Gating (g)</span><span id="instGatingVal"></span></label>
            <input type="range" id="instGating" min="0" max="1" step="0.05" value="${eff.gating_index}" />
            <div class="slider-hint"><span>Permissionless</span><span>ID / Social Credit</span></div>
          </div>
        </div>
        <div id="instSliderNote" style="font-size:0.74rem; color:var(--muted); margin-bottom:6px;"></div>
        <table class="math-table">
          <thead>
            <tr><th>Calculation Stage</th><th>Orwell</th><th>Doom</th><th>Abundance</th></tr>
          </thead>
          <tbody id="instMathTbody"></tbody>
        </table>
      `;

      els.inspectorBody.querySelectorAll("[data-mech]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const code = btn.getAttribute("data-mech");
          const cur = effectiveRecord(baseRec);
          const nextMechs = cur.mechanisms.includes(code)
            ? cur.mechanisms.filter((m) => m !== code)
            : [...cur.mechanisms, code];
          state.overrides.set(baseRec.id, { ...cur, mechanisms: nextMechs });
          render();
        });
      });

      const hSlider = document.getElementById("instHorizon");
      const gSlider = document.getElementById("instGating");
      hSlider.addEventListener("input", () => {
        const cur = effectiveRecord(baseRec);
        state.overrides.set(baseRec.id, { ...cur, horizon_years: Number(hSlider.value) });
        render();
      });
      gSlider.addEventListener("input", () => {
        const cur = effectiveRecord(baseRec);
        state.overrides.set(baseRec.id, { ...cur, gating_index: Number(gSlider.value) });
        render();
      });

      state.renderedInspectorId = baseRec.id;
    }

    // In-place live updates (never disrupts slider drag focus/pointer capture).
    const leanPill = document.getElementById("instLeanPill");
    leanPill.className = `lean-pill lean-${attr.dominant_lean}`;
    leanPill.textContent = attr.dominant_lean;

    els.inspectorBody.querySelectorAll("[data-mech]").forEach((btn) => {
      const code = btn.getAttribute("data-mech");
      btn.classList.toggle("off", !eff.mechanisms.includes(code));
    });

    const hSlider = document.getElementById("instHorizon");
    const gSlider = document.getElementById("instGating");
    if (document.activeElement !== hSlider) hSlider.value = String(eff.horizon_years);
    if (document.activeElement !== gSlider) gSlider.value = String(eff.gating_index);
    document.getElementById("instHorizonVal").textContent = `${eff.horizon_years.toFixed(1)} yr`;
    document.getElementById("instGatingVal").textContent = eff.gating_index.toFixed(2);

    const sliderNote = document.getElementById("instSliderNote");
    if (!eff.mechanisms.length) {
      sliderNote.textContent = "All mechanisms toggled off — this entry currently contributes zero shift.";
    } else if (attr.raw_a_pos <= 0) {
      sliderNote.textContent =
        "No promised Abundance clause in this record — Horizon (T) and Gating (g) apply only to promised positive surplus.";
    } else {
      sliderNote.textContent = `Promised Abundance share (${fmtSigned(attr.raw_a_pos, 2)}) decays with T and transfers ${fmtPct(eff.gating_index)} into Orwell via β.`;
    }

    document.getElementById("instMathTbody").innerHTML = `
      <tr><td>1. Clause Weight (&tau;=${attr.tier_multiplier.toFixed(2)})</td><td class="pole-o">${fmtSigned(attr.raw_o)}</td><td class="pole-d">${fmtSigned(attr.raw_d)}</td><td class="pole-a">${fmtSigned(attr.raw_a)}</td></tr>
      <tr><td>2. Time Decay (d=${attr.temporal_discount_factor.toFixed(2)})</td><td class="pole-o">${fmtSigned(attr.timed_o)}</td><td class="pole-d">${fmtSigned(attr.timed_d)}</td><td class="pole-a">${fmtSigned(attr.timed_a)}</td></tr>
      <tr><td>3. Gating Transfer (+${attr.gated_transfer_to_o.toFixed(3)}&rarr;O)</td><td class="pole-o">${fmtSigned(attr.eff_o)}</td><td class="pole-d">${fmtSigned(attr.eff_d)}</td><td class="pole-a">${fmtSigned(attr.eff_a)}</td></tr>
      <tr><td>4. Cross-Effects (C)</td><td class="pole-o">${fmtSigned(attr.coupling_o)}</td><td class="pole-d">${fmtSigned(attr.coupling_d)}</td><td class="pole-a">${fmtSigned(attr.coupling_a)}</td></tr>
      <tr style="font-weight:700; color:var(--text);"><td>Net Shift (&Delta;p)</td><td class="pole-o">${fmtSigned(attr.net_o)}</td><td class="pole-d">${fmtSigned(attr.net_d)}</td><td class="pole-a">${fmtSigned(attr.net_a)}</td></tr>
    `;
  }

  function renderPlayers() {
    if (!els.playersList || !els.playerDetail) return;

    const query = state.profileQuery.trim().toLowerCase();
    const visible = state.profiles.filter((p) => {
      if (state.profileGroup !== "All" && p.group !== state.profileGroup) return false;
      if (!query) return true;
      const quotesText = (p.quotes || []).map((q) => q.text || "").join(" ");
      const hay = `${p.name} ${p.role || ""} ${p.group || ""} ${p.type || ""} ${p.summary || ""} ${quotesText}`.toLowerCase();
      return hay.includes(query);
    });

    if (els.profileGroupButtons) {
      els.profileGroupButtons.querySelectorAll("[data-pgroup]").forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute("data-pgroup") === state.profileGroup);
      });
    }

    els.playersList.innerHTML = visible.length
      ? visible
          .map((p) => {
            const selected = p.id === state.selectedProfileId;
            const leanCls = leanClassFromEstimate(p.lean_estimate);
            return `
              <div class="player-row ${selected ? "selected" : ""}" data-profile="${escapeHtml(p.id)}">
                <div>
                  <div class="player-name">${escapeHtml(p.name)}</div>
                  <div class="player-sub">${escapeHtml(p.group)} · ${escapeHtml(p.role || "")}</div>
                </div>
                <span class="lean-pill lean-${escapeHtml(leanCls)}">${escapeHtml(leanCls)}</span>
              </div>
            `;
          })
          .join("")
      : `<div style="color:var(--muted); font-size:0.84rem; padding:12px;">No matching profiles.</div>`;

    els.playersList.querySelectorAll("[data-profile]").forEach((row) => {
      row.addEventListener("click", () => {
        state.selectedProfileId = row.getAttribute("data-profile");
        renderPlayers();
      });
    });

    const activeProfile =
      state.profiles.find((p) => p.id === state.selectedProfileId) || visible[0] || null;
    if (!activeProfile) {
      els.playerDetail.innerHTML =
        '<span style="color:var(--muted); font-size:0.85rem;">Select a player or company to inspect verified verbatim quotes and primary links.</span>';
      return;
    }

    const token = actorSearchToken(activeProfile);
    const matchCount = countLedgerMatches(state.records, token);
    const linksObj = activeProfile.links || {};
    const linkBtns = Object.entries(linksObj)
      .filter(([, url]) => typeof url === "string" && /^https?:\/\//i.test(url))
      .map(
        ([label, url]) =>
          `<a class="btn" href="${escapeHtml(safeUrl(url))}" target="_blank" rel="noopener">${escapeHtml(label.toUpperCase())} &nearr;</a>`
      )
      .join("");

    const roleSourceLink =
      activeProfile.role_source && /^https?:\/\//i.test(activeProfile.role_source)
        ? ` (<a href="${escapeHtml(safeUrl(activeProfile.role_source))}" target="_blank" rel="noopener">source &nearr;</a>)`
        : "";

    const quotesHtml = (activeProfile.quotes || [])
      .map((q) => {
        const label = q.label === "REPORT" ? "REPORT" : "FACT";
        const srcLink =
          q.url && /^https?:\/\//i.test(q.url)
            ? `<a href="${escapeHtml(safeUrl(q.url))}" target="_blank" rel="noopener">Primary Link &nearr;</a>`
            : "";
        return `
          <div class="quote-box">
            <div style="margin-bottom:4px;">
              <span class="fact-pill fact-${label}">${label}</span>
              <span style="font-family:var(--mono); font-size:0.72rem; color:var(--muted);">${escapeHtml(q.date || "")}</span>
              ${srcLink ? ` · ${srcLink}` : ""}
            </div>
            <div>&ldquo;${escapeHtml(q.text)}&rdquo;</div>
          </div>
        `;
      })
      .join("");

    const notesHtml = activeProfile.notes
      ? `<div style="font-size:0.76rem; color:var(--muted); margin-top:8px;"><strong>Provenance note:</strong> ${escapeHtml(activeProfile.notes)}</div>`
      : "";

    const filterBtnHtml =
      matchCount > 0
        ? `<button type="button" class="btn primary" id="filterByActorBtn">Filter Ledger by ${escapeHtml(token)} (${matchCount})</button>`
        : `<button type="button" class="btn" id="filterByActorBtn">Search Ledger for ${escapeHtml(token)} (0 current matches)</button>`;

    els.playerDetail.innerHTML = `
      <div class="player-header">
        <div>
          <strong style="color:var(--text); font-size:1.02rem;">${escapeHtml(activeProfile.name)}</strong>
          <div class="player-sub">${escapeHtml(activeProfile.role || "")}${roleSourceLink}</div>
        </div>
        <span class="badge">${escapeHtml(activeProfile.group)} · ${escapeHtml(activeProfile.type)}</span>
      </div>
      <p style="margin:10px 0 6px; font-size:0.85rem; color:var(--text);">${escapeHtml(activeProfile.summary || "")}</p>
      <div class="player-links">
        ${filterBtnHtml}
        ${linkBtns}
      </div>
      <div class="editorial-box">
        <strong>Editorial Lean (not scored in ledger):</strong> ${escapeHtml(activeProfile.lean_estimate || "Unspecified")}
      </div>
      <div style="font-size:0.76rem; color:var(--muted); text-transform:uppercase; letter-spacing:0.06em; margin-top:10px;">
        Verified Verbatim Quotes
      </div>
      ${quotesHtml || '<div style="color:var(--muted); font-size:0.82rem; margin-top:6px;">No verbatim quotes recorded.</div>'}
      ${notesHtml}
    `;

    const filterBtn = document.getElementById("filterByActorBtn");
    if (filterBtn) {
      filterBtn.addEventListener("click", () => {
        state.searchQuery = token;
        state.filterMode = "all";
        els.searchInput.value = token;
        document.querySelectorAll("[data-filter]").forEach((b) =>
          b.classList.toggle("active", b.getAttribute("data-filter") === "all")
        );
        render();
        if (els.ledgerSection) {
          els.ledgerSection.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    }
  }

  function render() {
    if (!state.bundle) return;
    const lens = currentLens();
    const options = {
      assumeEnacted: state.assumeEnacted,
      enableCoupling: state.enableCoupling,
    };
    const active = activeRecords();
    const portfolio = Engine.projectPortfolio(active, lens, options);
    const f = portfolio.final;
    const p0 = portfolio.prior;

    els.valO.textContent = fmtPct(f.p_orwell);
    els.valD.textContent = fmtPct(f.p_doom);
    els.valA.textContent = fmtPct(f.p_abundance);
    els.valS.textContent = fmtPct(f.p_stasis);
    els.deltaO.textContent = fmtDeltaPct(f.p_orwell, p0.p_orwell);
    els.deltaD.textContent = fmtDeltaPct(f.p_doom, p0.p_doom);
    els.deltaA.textContent = fmtDeltaPct(f.p_abundance, p0.p_abundance);
    els.cumO.textContent = `Net shift ${fmtSigned(f.cumulative_w_o)} · prior ${fmtPct(p0.p_orwell)}`;
    els.cumD.textContent = `Net shift ${fmtSigned(f.cumulative_w_d)} · prior ${fmtPct(p0.p_doom)}`;
    els.cumA.textContent = `Net shift ${fmtSigned(f.cumulative_w_a)} · prior ${fmtPct(p0.p_abundance)}`;
    els.dominantBadge.textContent = `Leaning ${f.dominant_pole}`;
    els.activeCount.textContent = `${active.length} active · prior ${fmtPct(p0.p_stasis)}`;
    els.lensLabel.textContent = `Lens: ${lens.name}`;
    els.lensDesc.textContent = lens.description || "";
    els.halfLifeVal.textContent = `${lens.half_life_years.toFixed(1)} yr`;
    els.betaVal.textContent = lens.gated_transfer_beta.toFixed(2);
    els.halfLifeSlider.value = String(lens.half_life_years);
    els.betaSlider.value = String(lens.gated_transfer_beta);

    els.lensButtons.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-lens") === state.activeLensId);
    });

    renderSimplex(portfolio);
    renderTimeline(portfolio);
    renderLedger(lens, options);
    renderInspector(lens, options);
    renderPlayers();
  }

  function wireControls() {
    els.toggleSignals.addEventListener("change", () => {
      state.includeSignals = els.toggleSignals.checked;
      render();
    });
    els.toggleCoupling.addEventListener("change", () => {
      state.enableCoupling = els.toggleCoupling.checked;
      render();
    });
    els.toggleAssumeEnacted.addEventListener("change", () => {
      state.assumeEnacted = els.toggleAssumeEnacted.checked;
      render();
    });
    els.halfLifeSlider.addEventListener("input", () => {
      state.halfLifeOverride = Number(els.halfLifeSlider.value);
      render();
    });
    els.betaSlider.addEventListener("input", () => {
      state.betaOverride = Number(els.betaSlider.value);
      render();
    });
    els.searchInput.addEventListener("input", () => {
      state.searchQuery = els.searchInput.value;
      render();
    });
    if (els.clearFilterBtn) {
      els.clearFilterBtn.addEventListener("click", () => {
        state.searchQuery = "";
        els.searchInput.value = "";
        render();
      });
    }
    if (els.profileSearchInput) {
      els.profileSearchInput.addEventListener("input", () => {
        state.profileQuery = els.profileSearchInput.value;
        renderPlayers();
      });
    }
    document.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filterMode = btn.getAttribute("data-filter");
        document.querySelectorAll("[data-filter]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
        render();
      });
    });
    els.resetAllBtn.addEventListener("click", () => {
      state.activeLensId = "balanced";
      state.halfLifeOverride = null;
      state.betaOverride = null;
      state.includeSignals = true;
      state.enableCoupling = true;
      state.assumeEnacted = false;
      state.filterMode = "all";
      state.searchQuery = "";
      state.overrides.clear();
      state.renderedInspectorId = null;
      state.enabledIds = defaultEnabledIds(state.records);
      els.searchInput.value = "";
      els.toggleSignals.checked = true;
      els.toggleCoupling.checked = true;
      els.toggleAssumeEnacted.checked = false;
      document.querySelectorAll("[data-filter]").forEach((b) =>
        b.classList.toggle("active", b.getAttribute("data-filter") === "all")
      );
      render();
    });

    // X Scout JSONL modal
    els.openScoutBtn.addEventListener("click", () => {
      els.scoutModal.classList.add("open");
      els.scoutStatus.textContent = "";
    });
    els.closeScoutBtn.addEventListener("click", () => {
      els.scoutModal.classList.remove("open");
    });
    els.scoutModal.addEventListener("click", (ev) => {
      if (ev.target === els.scoutModal) els.scoutModal.classList.remove("open");
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && els.scoutModal.classList.contains("open")) {
        els.scoutModal.classList.remove("open");
      }
    });
    els.ingestScoutBtn.addEventListener("click", () => {
      const lines = els.scoutTextarea.value
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("#"));
      if (!lines.length) {
        els.scoutStatus.className = "error-msg";
        els.scoutStatus.textContent = "Paste at least one JSONL line.";
        return;
      }
      const parsed = [];
      for (let i = 0; i < lines.length; i++) {
        try {
          const obj = JSON.parse(lines[i]);
          if (!obj.id || !obj.title || !obj.tier || !Array.isArray(obj.mechanisms) || !obj.mechanisms.length) {
            throw new Error("Missing required fields (id, title, tier, mechanisms).");
          }
          Engine.scoreInstrument(
            {
              id: obj.id,
              date: obj.date || "2026-12-15",
              tier: obj.tier,
              mechanisms: obj.mechanisms,
              horizon_years: Number(obj.horizon_years || 0),
              gating_index: Number(obj.gating_index || 0),
              delivery_reliability: Number(obj.delivery_reliability || 0.8),
            },
            currentLens()
          );
          parsed.push({
            id: String(obj.id),
            date: String(obj.date || "2026-12-15"),
            title: String(obj.title),
            tier: String(obj.tier),
            jurisdiction: String(obj.jurisdiction || "GLOBAL"),
            actors: Array.isArray(obj.actors) ? obj.actors.map(String) : ["X Scout"],
            source_url: String(obj.source_url || "https://x.com"),
            section_or_quote: String(obj.section_or_quote || ""),
            mechanisms: obj.mechanisms,
            horizon_years: Number(obj.horizon_years || 0),
            gating_index: Number(obj.gating_index || 0),
            delivery_reliability: Number(obj.delivery_reliability || 0.8),
            falsifiable_12m_indicator: String(obj.falsifiable_12m_indicator || "Pending checkpoint"),
            notes: obj.notes ? String(obj.notes) : null,
          });
        } catch (err) {
          els.scoutStatus.className = "error-msg";
          els.scoutStatus.textContent = `Line ${i + 1}: ${err.message}`;
          return;
        }
      }

      let added = 0;
      for (const rec of parsed) {
        if (!state.records.some((r) => r.id === rec.id)) {
          state.records.push(rec);
          state.enabledIds.add(rec.id);
          state.selectedId = rec.id;
          added++;
        }
      }
      state.records.sort((a, b) =>
        a.date !== b.date ? cmpOrdinal(a.date, b.date) : cmpOrdinal(a.id, b.id)
      );
      els.scoutStatus.className = "ok-msg";
      els.scoutStatus.textContent = `Injected ${added} new record(s) into live simplex.`;
      render();
    });
  }

  async function init() {
    wireControls();
    const res = await fetch("./data.json");
    if (!res.ok) throw new Error(`Failed to load ./data.json (${res.status})`);
    const bundle = await res.json();
    state.bundle = bundle;
    state.lenses = bundle.lenses;
    state.records = bundle.records;
    state.profiles = Array.isArray(bundle.profiles) ? bundle.profiles : [];
    state.enabledIds = defaultEnabledIds(bundle.records);
    state.selectedId = bundle.records.length ? bundle.records[bundle.records.length - 1].id : null;
    state.selectedProfileId = state.profiles.length ? state.profiles[0].id : null;

    els.datasetDigest.textContent = `sha256: ${bundle.dataset_sha256.slice(0, 12)}`;
    if (els.topProfileCount) els.topProfileCount.textContent = String(state.profiles.length);
    if (els.profileCountBadge) els.profileCountBadge.textContent = String(state.profiles.length);
    if (els.profilesNote) els.profilesNote.textContent = bundle.profiles_note || "";

    els.lensButtons.innerHTML = state.lenses
      .map((l) => `<button type="button" class="btn" data-lens="${escapeHtml(l.id)}">${escapeHtml(l.name)}</button>`)
      .join("");
    els.lensButtons.querySelectorAll("[data-lens]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeLensId = btn.getAttribute("data-lens");
        state.halfLifeOverride = null;
        state.betaOverride = null;
        render();
      });
    });

    if (els.profileGroupButtons) {
      const groupOrder = ["All"];
      for (const p of state.profiles) {
        if (p.group && !groupOrder.includes(p.group)) groupOrder.push(p.group);
      }
      els.profileGroupButtons.innerHTML = groupOrder
        .map((g) => {
          const count = g === "All" ? state.profiles.length : state.profiles.filter((p) => p.group === g).length;
          return `<button type="button" class="btn ${g === "All" ? "active" : ""}" data-pgroup="${escapeHtml(g)}">${escapeHtml(g)} (${count})</button>`;
        })
        .join("");
      els.profileGroupButtons.querySelectorAll("[data-pgroup]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.profileGroup = btn.getAttribute("data-pgroup");
          renderPlayers();
        });
      });
    }

    render();
  }

  init().catch((err) => {
    els.inspectorBody.innerHTML = `<div class="error-msg">Initialization error: ${escapeHtml(err.message)}</div>`;
  });
})();
