(function () {
  "use strict";

  const Engine = window.TriadEngine;
  const {
    TIER_LABELS,
    MECHANISM_LABELS,
    cmpOrdinal,
    escapeHtml,
    safeUrl,
    fmtPct,
    fmtSigned,
    isDefaultActiveRecord,
    classifyJurisdictionGroup,
  } = Engine;

  function tierLabel(code) {
    return TIER_LABELS[code] || code;
  }

  function mechLabel(code) {
    return MECHANISM_LABELS[code] || code;
  }

  function defaultEnabledIds(records) {
    return new Set(records.filter(isDefaultActiveRecord).map((r) => r.id));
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

  function fmtDeltaPts(now, prior) {
    const d = (now - prior) * 100;
    return `${d >= 0 ? "+" : ""}${d.toFixed(1)} pts`;
  }

  function parseDayMs(dateStr) {
    const t = Date.parse(`${dateStr}T00:00:00Z`);
    return Number.isNaN(t) ? 0 : t;
  }

  const state = {
    bundle: null,
    lenses: [],
    activeLensId: "balanced",
    jurisdictionSlice: "ALL",
    sortMode: "newest",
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
    hoveredTimelineId: null,
    renderedInspectorId: null,
    overrides: new Map(),
    profiles: [],
    profileGroup: "All",
    profileQuery: "",
    selectedProfileId: null,
  };

  const els = {
    datasetDigest: document.getElementById("datasetDigest"),
    topProfileCount: document.getElementById("topProfileCount"),
    shareViewBtn: document.getElementById("shareViewBtn"),
    jurButtons: document.getElementById("jurButtons"),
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
    timelineReadout: document.getElementById("timelineReadout"),
    toggleSignals: document.getElementById("toggleSignals"),
    toggleCoupling: document.getElementById("toggleCoupling"),
    toggleAssumeEnacted: document.getElementById("toggleAssumeEnacted"),
    halfLifeSlider: document.getElementById("halfLifeSlider"),
    halfLifeVal: document.getElementById("halfLifeVal"),
    betaSlider: document.getElementById("betaSlider"),
    betaVal: document.getElementById("betaVal"),
    searchInput: document.getElementById("searchInput"),
    sortSelect: document.getElementById("sortSelect"),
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

  function matchesJurisdictionSlice(rec) {
    if (state.jurisdictionSlice === "ALL") return true;
    return classifyJurisdictionGroup(rec.jurisdiction) === state.jurisdictionSlice;
  }

  function activeRecords() {
    return state.records
      .filter((r) => state.enabledIds.has(r.id))
      .filter((r) => state.includeSignals || r.tier !== "actor_signal")
      .filter(matchesJurisdictionSlice)
      .map(effectiveRecord);
  }

  function syncUrlParams() {
    const params = new URLSearchParams();
    if (state.activeLensId !== "balanced") params.set("lens", state.activeLensId);
    if (state.jurisdictionSlice !== "ALL") params.set("jur", state.jurisdictionSlice);
    if (state.sortMode !== "newest") params.set("sort", state.sortMode);
    if (state.filterMode !== "all") params.set("filter", state.filterMode);
    if (state.searchQuery.trim()) params.set("q", state.searchQuery.trim());
    if (!state.includeSignals) params.set("signals", "0");
    if (!state.enableCoupling) params.set("coupling", "0");
    if (state.assumeEnacted) params.set("enacted", "1");
    if (state.selectedId) params.set("inst", state.selectedId);
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", nextUrl);
  }

  function applyUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const lens = params.get("lens");
    if (lens && state.lenses.some((l) => l.id === lens)) state.activeLensId = lens;

    const jur = params.get("jur");
    if (jur && ["ALL", "US-FED", "US-STATES", "EU", "INTL", "GLOBAL"].includes(jur)) {
      state.jurisdictionSlice = jur;
    }

    const sort = params.get("sort");
    if (sort && ["newest", "impact", "orwell", "doom", "abundance", "oldest"].includes(sort)) {
      state.sortMode = sort;
      if (els.sortSelect) els.sortSelect.value = sort;
    }

    const filter = params.get("filter");
    if (filter && ["all", "hard", "signals", "inactive"].includes(filter)) {
      state.filterMode = filter;
    }

    const q = params.get("q");
    if (q) {
      state.searchQuery = q;
      if (els.searchInput) els.searchInput.value = q;
    }

    if (params.get("signals") === "0") {
      state.includeSignals = false;
      els.toggleSignals.checked = false;
    }
    if (params.get("coupling") === "0") {
      state.enableCoupling = false;
      els.toggleCoupling.checked = false;
    }
    if (params.get("enacted") === "1") {
      state.assumeEnacted = true;
      els.toggleAssumeEnacted.checked = true;
    }

    const inst = params.get("inst");
    if (inst && state.records.some((r) => r.id === inst)) {
      state.selectedId = inst;
    }

    // Bridge from Maths Bill Composer (?custom=<encoded JSON>)
    const customRaw = params.get("custom");
    if (customRaw) {
      try {
        const obj = JSON.parse(customRaw);
        if (obj && obj.id && Array.isArray(obj.mechanisms) && obj.mechanisms.length) {
          const customRec = {
            id: String(obj.id).replace(/[^a-z0-9_-]/gi, "_").toLowerCase(),
            date: String(obj.date || "2026-12-16"),
            title: String(obj.title || "Custom Policy Scenario (From Maths Lab)"),
            tier: String(obj.tier || "proposed_bill"),
            jurisdiction: String(obj.jurisdiction || "GLOBAL"),
            actors: ["Maths Lab Composer"],
            source_url: "https://solstream.us/triad/maths.html#composer",
            section_or_quote: "Hypothetical policy composed in TRIAD Maths Lab.",
            mechanisms: obj.mechanisms,
            horizon_years: Number(obj.horizon_years || 0),
            gating_index: Number(obj.gating_index || 0),
            delivery_reliability: Number(obj.delivery_reliability || 0.85),
            effect_scale: obj.effect_scale !== undefined ? Number(obj.effect_scale) : 1.0,
            status: "active",
            falsifiable_12m_indicator: "Live user-composed scenario.",
          };
          Engine.scoreInstrument(customRec, currentLens());
          if (!state.records.some((r) => r.id === customRec.id)) {
            state.records.push(customRec);
            state.records.sort((a, b) =>
              a.date !== b.date ? cmpOrdinal(a.date, b.date) : cmpOrdinal(a.id, b.id)
            );
          }
          state.enabledIds.add(customRec.id);
          state.selectedId = customRec.id;
        }
      } catch (_err) {
        // Ignore malformed query param cleanly.
      }
    }
  }

  function renderSimplex(portfolio) {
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

    parts.push(
      `<circle cx="${pts[0].x.toFixed(1)}" cy="${pts[0].y.toFixed(1)}" r="5" fill="#090c12" stroke="#94a3b8" stroke-width="2"><title>Starting prior state</title></circle>`
    );
    parts.push(
      `<text x="${(pts[0].x + 9).toFixed(1)}" y="${(pts[0].y + 4).toFixed(1)}" fill="#94a3b8" font-size="10" font-family="JetBrains Mono, monospace">Start</text>`
    );

    const highlightId = state.hoveredTimelineId || state.selectedId;
    portfolio.trajectory.forEach((step, idx) => {
      const p = pts[idx + 1];
      const isHighlighted = step.instrument_id === highlightId;
      const isFinal = idx === portfolio.trajectory.length - 1;
      if (isFinal) return;
      const tipTitle = titleById.get(step.instrument_id) || step.instrument_id;
      parts.push(
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isHighlighted ? 6.5 : 3.6}" fill="${isHighlighted ? "#38bdf8" : "#cbd5e1"}" stroke="${isHighlighted ? "#ffffff" : "none"}" stroke-width="1.4" opacity="0.92" style="cursor:pointer" data-inst="${escapeHtml(step.instrument_id)}"><title>${escapeHtml(step.date)}: ${escapeHtml(tipTitle)}</title></circle>`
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
    const padR = 16;
    const padT = 14;
    const padB = 26;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const titleById = new Map(state.records.map((r) => [r.id, r.title]));
    const traj = portfolio.trajectory;

    // True calendar-time X positioning (with gentle 5% lead-in from Prior to first event).
    let minMs = 0;
    let maxMs = 1;
    if (traj.length > 0) {
      minMs = parseDayMs(traj[0].date);
      maxMs = parseDayMs(traj[traj.length - 1].date);
      if (maxMs <= minMs) maxMs = minMs + 86400000;
    }

    const states = [
      { x: padL, label: "Prior", date: "Prior", id: null, state: portfolio.prior },
      ...traj.map((t) => {
        const frac = (parseDayMs(t.date) - minMs) / (maxMs - minMs);
        const x = padL + innerW * (0.06 + 0.94 * frac);
        return {
          x,
          label: t.date.slice(0, 7),
          date: t.date,
          id: t.instrument_id,
          title: titleById.get(t.instrument_id) || t.instrument_id,
          state: t.state,
        };
      }),
    ];

    const parts = [];
    for (const pct of [0, 0.25, 0.5, 0.75, 1.0]) {
      const y = padT + innerH * (1 - pct);
      parts.push(`<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1c2538" stroke-width="1" />`);
      parts.push(`<text x="${padL - 6}" y="${y + 3}" text-anchor="end" fill="#64748b" font-size="10" font-family="JetBrains Mono, monospace">${Math.round(pct * 100)}%</text>`);
    }

    const series = [
      { key: "p_orwell", color: "#f43f5e" },
      { key: "p_doom", color: "#f59e0b" },
      { key: "p_abundance", color: "#10b981" },
      { key: "p_stasis", color: "#64748b" },
    ];

    for (const s of series) {
      const coords = states
        .map((pt) => {
          const y = padT + innerH * (1 - pt.state[s.key]);
          return `${pt.x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ");
      parts.push(`<polyline points="${coords}" fill="none" stroke="${s.color}" stroke-width="2.2" />`);
    }

    // Calendar year ticks + Prior/Latest markers
    if (traj.length > 0) {
      const startYear = Number(traj[0].date.slice(0, 4));
      const endYear = Number(traj[traj.length - 1].date.slice(0, 4));
      parts.push(`<text x="${padL}" y="${H - 6}" text-anchor="start" fill="#8b9bb4" font-size="10" font-family="JetBrains Mono, monospace">Prior</text>`);
      for (let yr = startYear; yr <= endYear; yr++) {
        const ms = parseDayMs(`${yr}-01-01`);
        if (ms >= minMs && ms <= maxMs) {
          const x = padL + innerW * (0.06 + 0.94 * ((ms - minMs) / (maxMs - minMs)));
          parts.push(`<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${H - padB}" stroke="#172033" stroke-width="1" stroke-dasharray="3 3" />`);
          parts.push(`<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="#8b9bb4" font-size="10" font-family="JetBrains Mono, monospace">${yr}</text>`);
        }
      }
      parts.push(`<text x="${W - padR}" y="${H - 6}" text-anchor="end" fill="#8b9bb4" font-size="10" font-family="JetBrains Mono, monospace">${escapeHtml(traj[traj.length - 1].date.slice(0, 7))}</text>`);
    }

    // Highlight crosshair for selected or hovered event
    const focusId = state.hoveredTimelineId || state.selectedId;
    const focusPt = states.find((pt) => pt.id && pt.id === focusId);
    if (focusPt) {
      parts.push(`<line x1="${focusPt.x.toFixed(1)}" y1="${padT}" x2="${focusPt.x.toFixed(1)}" y2="${H - padB}" stroke="rgba(56,189,248,0.6)" stroke-width="1.4" stroke-dasharray="3 2" />`);
      for (const s of series.slice(0, 3)) {
        const y = padT + innerH * (1 - focusPt.state[s.key]);
        parts.push(`<circle cx="${focusPt.x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.8" fill="${s.color}" stroke="#eef3fb" stroke-width="1.2" />`);
      }
    }

    // Transparent hover/click scrub targets
    parts.push(`<rect id="timelineHitBox" x="${padL}" y="${padT}" width="${innerW}" height="${innerH}" fill="transparent" style="cursor:crosshair" />`);

    els.timelineSvg.innerHTML = parts.join("");

    if (els.timelineReadout) {
      if (focusPt) {
        const st = focusPt.state;
        els.timelineReadout.innerHTML = `
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:65%;"><strong>${escapeHtml(focusPt.date)}</strong> &middot; ${escapeHtml(focusPt.title)}</span>
          <span><span class="pole-o">O ${fmtPct(st.p_orwell)}</span> &middot; <span class="pole-d">D ${fmtPct(st.p_doom)}</span> &middot; <span class="pole-a">A ${fmtPct(st.p_abundance)}</span></span>
        `;
      } else {
        els.timelineReadout.innerHTML = `<span>Hover or click along the timeline to inspect how individual events moved the probabilities.</span>`;
      }
    }

    const hitBox = document.getElementById("timelineHitBox");
    if (hitBox && states.length > 1) {
      const nearestEvent = (clientX) => {
        const rect = els.timelineSvg.getBoundingClientRect();
        if (!rect.width) return null;
        const svgX = ((clientX - rect.left) / rect.width) * W;
        let best = null;
        let bestDist = Infinity;
        for (let i = 1; i < states.length; i++) {
          const d = Math.abs(states[i].x - svgX);
          if (d < bestDist) {
            bestDist = d;
            best = states[i];
          }
        }
        return best;
      };

      hitBox.addEventListener("mousemove", (ev) => {
        const pt = nearestEvent(ev.clientX);
        if (pt && pt.id !== state.hoveredTimelineId) {
          state.hoveredTimelineId = pt.id;
          renderSimplex(portfolio);
          renderTimeline(portfolio);
        }
      });
      hitBox.addEventListener("mouseleave", () => {
        if (state.hoveredTimelineId !== null) {
          state.hoveredTimelineId = null;
          renderSimplex(portfolio);
          renderTimeline(portfolio);
        }
      });
      hitBox.addEventListener("click", (ev) => {
        const pt = nearestEvent(ev.clientX);
        if (pt && pt.id) {
          state.selectedId = pt.id;
          state.hoveredTimelineId = null;
          render();
        }
      });
    }
  }

  function statusBadgeHtml(rec) {
    const st = rec.status || (rec.notes === "opt_in_benchmark" ? "benchmark" : "active");
    if (st === "superseded") return '<span class="status-tag status-superseded">Superseded</span>';
    if (st === "vetoed") return '<span class="status-tag status-vetoed">Vetoed</span>';
    if (st === "benchmark") return '<span class="status-tag status-benchmark">Stress Case</span>';
    return "";
  }

  function polarityBadgeHtml(rec) {
    const s = rec.effect_scale === undefined || rec.effect_scale === null ? 1.0 : Number(rec.effect_scale);
    if (s <= -0.85) return `<span class="polarity-tag">Repeal / Block (${s.toFixed(2)}&times;)</span>`;
    if (s < 0) return `<span class="polarity-tag">Delay / Relief (${s.toFixed(2)}&times;)</span>`;
    return "";
  }

  function renderLedger(lens, options, attrById) {
    const query = state.searchQuery.trim().toLowerCase();
    const visible = state.records.filter((r) => {
      if (!matchesJurisdictionSlice(r)) return false;
      const isInactiveKind = !isDefaultActiveRecord(r);
      if (state.filterMode === "hard" && r.tier === "actor_signal") return false;
      if (state.filterMode === "signals" && r.tier !== "actor_signal") return false;
      if (state.filterMode === "inactive" && !isInactiveKind) return false;
      if (!query) return true;
      const mechWords = r.mechanisms.map(mechLabel).join(" ");
      const hay = `${r.title} ${r.id} ${r.jurisdiction} ${tierLabel(r.tier)} ${r.actors.join(" ")} ${r.mechanisms.join(" ")} ${mechWords} ${r.section_or_quote}`.toLowerCase();
      return hay.includes(query);
    });

    const getAttr = (rec) => {
      const cached = attrById.get(rec.id);
      if (cached) return cached;
      const a = Engine.scoreInstrument(effectiveRecord(rec), lens, options);
      attrById.set(rec.id, a);
      return a;
    };

    visible.sort((a, b) => {
      if (state.sortMode === "oldest") {
        return a.date !== b.date ? cmpOrdinal(a.date, b.date) : cmpOrdinal(a.id, b.id);
      }
      if (state.sortMode === "newest") {
        return a.date !== b.date ? cmpOrdinal(b.date, a.date) : cmpOrdinal(a.id, b.id);
      }
      const aa = getAttr(a);
      const ab = getAttr(b);
      if (state.sortMode === "orwell") return ab.net_o - aa.net_o || cmpOrdinal(b.date, a.date);
      if (state.sortMode === "doom") return ab.net_d - aa.net_d || cmpOrdinal(b.date, a.date);
      if (state.sortMode === "abundance") return ab.net_a - aa.net_a || cmpOrdinal(b.date, a.date);
      // impact: Euclidean norm of net attribution vector
      const na = Math.hypot(aa.net_o, aa.net_d, aa.net_a);
      const nb = Math.hypot(ab.net_o, ab.net_d, ab.net_a);
      return nb - na || cmpOrdinal(b.date, a.date);
    });

    if (els.activeFilterBar && els.activeFilterText) {
      if (query || state.jurisdictionSlice !== "ALL") {
        els.activeFilterBar.classList.add("visible");
        const parts = [];
        if (state.jurisdictionSlice !== "ALL") parts.push(`slice: ${state.jurisdictionSlice}`);
        if (query) parts.push(`query: "${state.searchQuery.trim()}"`);
        els.activeFilterText.textContent = `Showing ${visible.length} match(es) (${parts.join(" · ")})`;
      } else {
        els.activeFilterBar.classList.remove("visible");
      }
    }

    const sliceTotal = state.records.filter(matchesJurisdictionSlice).length;
    const activeTotal = activeRecords().length;
    els.ledgerStats.textContent = `${activeTotal} active / ${sliceTotal} in slice`;

    els.ledgerList.innerHTML = visible.length
      ? visible
          .map((rec) => {
            const eff = effectiveRecord(rec);
            const attr = getAttr(rec);
            const checked =
              state.enabledIds.has(rec.id) &&
              (state.includeSignals || rec.tier !== "actor_signal") &&
              matchesJurisdictionSlice(rec);
            const selected = rec.id === state.selectedId;
            return `
              <div class="inst-row ${selected ? "selected" : ""} ${checked ? "" : "inactive"}" data-row="${escapeHtml(rec.id)}">
                <input type="checkbox" data-check="${escapeHtml(rec.id)}" ${state.enabledIds.has(rec.id) ? "checked" : ""} aria-label="Toggle ${escapeHtml(rec.title)}" />
                <div>
                  <div class="inst-title">${escapeHtml(rec.title)}${statusBadgeHtml(rec)}${polarityBadgeHtml(eff)}</div>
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
      : `<div style="color:var(--muted); font-size:0.84rem; padding:14px;">No ledger entries match that filter. Click <strong>Clear</strong> above to reset filters.</div>`;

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

  function renderInspector(lens, options, attrById) {
    const baseRec = state.records.find((r) => r.id === state.selectedId);
    if (!baseRec) {
      els.inspectorTier.textContent = "Select an entry";
      state.renderedInspectorId = null;
      return;
    }

    const eff = effectiveRecord(baseRec);
    const attr = attrById.get(baseRec.id) || Engine.scoreInstrument(eff, lens, options);
    els.inspectorTier.textContent = `${tierLabel(baseRec.tier)} · ${baseRec.jurisdiction}`;

    if (state.renderedInspectorId !== baseRec.id || !document.getElementById("instHorizon")) {
      const mechButtons = baseRec.mechanisms
        .map(
          (code) =>
            `<button type="button" class="mech-pill" data-mech="${escapeHtml(code)}" title="Schema code: ${escapeHtml(code)}">${escapeHtml(mechLabel(code))}</button>`
        )
        .join("");

      const supersededNote = baseRec.superseded_by
        ? `<div style="font-size:0.76rem; color:#fcd34d; margin-top:4px;">Superseded by <code>${escapeHtml(baseRec.superseded_by)}</code> (unchecked by default; toggle ON to test counterfactual).</div>`
        : "";

      const curScale = eff.effect_scale === undefined || eff.effect_scale === null ? 1.0 : Number(eff.effect_scale);

      els.inspectorBody.innerHTML = `
        <div style="display:flex; justify-content:space-between; gap:8px; align-items:start;">
          <strong style="color:var(--text); font-size:0.95rem;">${escapeHtml(baseRec.title)}${statusBadgeHtml(baseRec)}</strong>
          <span class="lean-pill" id="instLeanPill"></span>
        </div>
        <div class="inst-meta" style="margin-top:5px;">
          <span>${escapeHtml(baseRec.date)}</span>
          <span>Actors: ${escapeHtml(baseRec.actors.join(", "))}</span>
          <a href="${escapeHtml(safeUrl(baseRec.source_url))}" target="_blank" rel="noopener">Primary Source &nearr;</a>
        </div>
        ${supersededNote}
        <div class="quote-box">&ldquo;${escapeHtml(baseRec.section_or_quote)}&rdquo;</div>
        <div style="font-size:0.79rem; color:var(--text-soft); margin-bottom:4px;">
          <strong>12-month falsifiable check:</strong> ${escapeHtml(baseRec.falsifiable_12m_indicator)}
        </div>
        <div style="font-size:0.76rem; color:var(--muted); margin-top:11px;">
          Toggle individual mechanisms or adjust what-if sliders below:
        </div>
        <div class="mech-pills" id="instMechPills">${mechButtons}</div>
        <div class="sliders" style="border-top:none; padding-top:4px; margin-bottom:6px; grid-template-columns: repeat(3, 1fr);">
          <div class="slider-box">
            <label><span>Horizon (T)</span><span id="instHorizonVal"></span></label>
            <input type="range" id="instHorizon" min="0" max="15" step="0.5" value="${eff.horizon_years}" />
            <div class="slider-hint"><span>Day 1</span><span>15 yrs</span></div>
          </div>
          <div class="slider-box">
            <label><span>ID Gating (g)</span><span id="instGatingVal"></span></label>
            <input type="range" id="instGating" min="0" max="1" step="0.05" value="${eff.gating_index}" />
            <div class="slider-hint"><span>Open</span><span>ID Gate</span></div>
          </div>
          <div class="slider-box">
            <label><span>Polarity (s)</span><span id="instScaleVal"></span></label>
            <input type="range" id="instScale" min="-1" max="1" step="0.05" value="${curScale}" />
            <div class="slider-hint"><span>-1 Repeal</span><span>+1 Impose</span></div>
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
      const sSlider = document.getElementById("instScale");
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
      sSlider.addEventListener("input", () => {
        const cur = effectiveRecord(baseRec);
        state.overrides.set(baseRec.id, { ...cur, effect_scale: Number(sSlider.value) });
        render();
      });

      state.renderedInspectorId = baseRec.id;
    }

    const leanPill = document.getElementById("instLeanPill");
    leanPill.className = `lean-pill lean-${attr.dominant_lean}`;
    leanPill.textContent = attr.dominant_lean;

    els.inspectorBody.querySelectorAll("[data-mech]").forEach((btn) => {
      const code = btn.getAttribute("data-mech");
      btn.classList.toggle("off", !eff.mechanisms.includes(code));
    });

    const effScaleVal = eff.effect_scale === undefined || eff.effect_scale === null ? 1.0 : Number(eff.effect_scale);
    const hSlider = document.getElementById("instHorizon");
    const gSlider = document.getElementById("instGating");
    const sSlider = document.getElementById("instScale");
    if (document.activeElement !== hSlider) hSlider.value = String(eff.horizon_years);
    if (document.activeElement !== gSlider) gSlider.value = String(eff.gating_index);
    if (document.activeElement !== sSlider) sSlider.value = String(effScaleVal);
    document.getElementById("instHorizonVal").textContent = `${eff.horizon_years.toFixed(1)} yr`;
    document.getElementById("instGatingVal").textContent = eff.gating_index.toFixed(2);
    document.getElementById("instScaleVal").textContent = `${fmtSigned(effScaleVal, 2)}×`;

    const sliderNote = document.getElementById("instSliderNote");
    if (!eff.mechanisms.length || effScaleVal === 0) {
      sliderNote.textContent = "Zero active weight — toggle a mechanism ON or move Polarity (s) away from 0.";
    } else if (attr.raw_a_pos <= 0) {
      sliderNote.textContent =
        "No positive promised Abundance share at current polarity — Horizon (T) and ID Gating (g) apply only to promised surplus.";
    } else {
      sliderNote.textContent = `Positive Abundance share (${fmtSigned(attr.raw_a_pos, 2)}) decays with T and transfers ${fmtPct(eff.gating_index)} into Orwell via β.`;
    }

    document.getElementById("instMathTbody").innerHTML = `
      <tr><td>1. Clause Weight (&tau;=${attr.tier_multiplier.toFixed(2)}, s=${fmtSigned(attr.effect_scale, 2)})</td><td class="pole-o">${fmtSigned(attr.raw_o)}</td><td class="pole-d">${fmtSigned(attr.raw_d)}</td><td class="pole-a">${fmtSigned(attr.raw_a)}</td></tr>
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
        state.jurisdictionSlice = "ALL";
        state.filterMode = "all";
        els.searchInput.value = token;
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
    // O(1) attribution cache — avoids re-scoring every active record in renderLedger/renderInspector
    const attrById = new Map(portfolio.attributions.map((a) => [a.id, a]));

    const f = portfolio.final;
    const p0 = portfolio.prior;

    els.valO.textContent = fmtPct(f.p_orwell);
    els.valD.textContent = fmtPct(f.p_doom);
    els.valA.textContent = fmtPct(f.p_abundance);
    els.valS.textContent = fmtPct(f.p_stasis);
    els.deltaO.textContent = fmtDeltaPts(f.p_orwell, p0.p_orwell);
    els.deltaD.textContent = fmtDeltaPts(f.p_doom, p0.p_doom);
    els.deltaA.textContent = fmtDeltaPts(f.p_abundance, p0.p_abundance);
    els.cumO.textContent = `Net shift ${fmtSigned(f.cumulative_w_o)} · prior ${fmtPct(p0.p_orwell)}`;
    els.cumD.textContent = `Net shift ${fmtSigned(f.cumulative_w_d)} · prior ${fmtPct(p0.p_doom)}`;
    els.cumA.textContent = `Net shift ${fmtSigned(f.cumulative_w_a)} · prior ${fmtPct(p0.p_abundance)}`;
    els.dominantBadge.textContent = `Leaning ${f.dominant_pole}`;
    els.activeCount.textContent = `${active.length} active · prior ${fmtPct(p0.p_stasis)}`;
    els.lensLabel.textContent = `Lens: ${lens.name}${state.jurisdictionSlice !== "ALL" ? ` · ${state.jurisdictionSlice}` : ""}`;
    els.lensDesc.textContent = lens.description || "";
    els.halfLifeVal.textContent = `${lens.half_life_years.toFixed(1)} yr`;
    els.betaVal.textContent = lens.gated_transfer_beta.toFixed(2);
    els.halfLifeSlider.value = String(lens.half_life_years);
    els.betaSlider.value = String(lens.gated_transfer_beta);

    els.lensButtons.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-lens") === state.activeLensId);
    });
    if (els.jurButtons) {
      els.jurButtons.querySelectorAll("[data-jur]").forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-jur") === state.jurisdictionSlice);
      });
    }
    document.querySelectorAll("[data-filter]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-filter") === state.filterMode);
    });

    syncUrlParams();
    renderSimplex(portfolio);
    renderTimeline(portfolio);
    renderLedger(lens, options, attrById);
    renderInspector(lens, options, attrById);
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
    if (els.sortSelect) {
      els.sortSelect.addEventListener("change", () => {
        state.sortMode = els.sortSelect.value;
        render();
      });
    }
    if (els.jurButtons) {
      els.jurButtons.querySelectorAll("[data-jur]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.jurisdictionSlice = btn.getAttribute("data-jur");
          render();
        });
      });
    }
    if (els.shareViewBtn) {
      els.shareViewBtn.addEventListener("click", async () => {
        syncUrlParams();
        try {
          await navigator.clipboard.writeText(window.location.href);
          els.shareViewBtn.textContent = "Copied Link \u2713";
        } catch (_e) {
          els.shareViewBtn.textContent = "URL Updated \u2713";
        }
        setTimeout(() => {
          els.shareViewBtn.textContent = "Share View";
        }, 1800);
      });
    }
    if (els.clearFilterBtn) {
      els.clearFilterBtn.addEventListener("click", () => {
        state.searchQuery = "";
        state.jurisdictionSlice = "ALL";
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
        render();
      });
    });
    els.resetAllBtn.addEventListener("click", () => {
      state.activeLensId = "balanced";
      state.jurisdictionSlice = "ALL";
      state.sortMode = "newest";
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
      if (els.sortSelect) els.sortSelect.value = "newest";
      els.toggleSignals.checked = true;
      els.toggleCoupling.checked = true;
      els.toggleAssumeEnacted.checked = false;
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
          const effScale = obj.effect_scale !== undefined ? Number(obj.effect_scale) : 1.0;
          Engine.scoreInstrument(
            {
              id: obj.id,
              date: obj.date || "2026-12-15",
              tier: obj.tier,
              mechanisms: obj.mechanisms,
              horizon_years: Number(obj.horizon_years || 0),
              gating_index: Number(obj.gating_index || 0),
              delivery_reliability: Number(obj.delivery_reliability || 0.8),
              effect_scale: effScale,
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
            effect_scale: effScale,
            status: obj.status ? String(obj.status) : "active",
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
    const [dataRes, profRes] = await Promise.all([
      fetch("./data.json"),
      fetch("./profiles.json").catch(() => null),
    ]);
    if (!dataRes.ok) throw new Error(`Failed to load ./data.json (${dataRes.status})`);
    const bundle = await dataRes.json();
    let profData = null;
    if (profRes && profRes.ok) {
      profData = await profRes.json();
    }

    state.bundle = bundle;
    state.lenses = bundle.lenses;
    state.records = bundle.records;
    state.profiles =
      (profData && Array.isArray(profData.profiles) ? profData.profiles : null) ||
      (Array.isArray(bundle.profiles) ? bundle.profiles : []);
    state.enabledIds = defaultEnabledIds(bundle.records);
    state.selectedId = bundle.records.length ? bundle.records[bundle.records.length - 1].id : null;
    state.selectedProfileId = state.profiles.length ? state.profiles[0].id : null;

    els.datasetDigest.textContent = `sha256: ${bundle.dataset_sha256.slice(0, 12)}`;
    if (els.topProfileCount) els.topProfileCount.textContent = String(state.profiles.length);
    if (els.profileCountBadge) els.profileCountBadge.textContent = String(state.profiles.length);
    if (els.profilesNote) {
      els.profilesNote.textContent =
        (profData && profData.profiles_note) || bundle.profiles_note || "";
    }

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

    applyUrlParams();
    render();
  }

  init().catch((err) => {
    els.inspectorBody.innerHTML = `<div class="error-msg">Initialization error: ${escapeHtml(err.message)}</div>`;
  });
})();
