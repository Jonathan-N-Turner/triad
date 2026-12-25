(function () {
  "use strict";

  const Engine = window.TriadEngine;
  const {
    MECHANISM_BASE_WEIGHTS,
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

  const DESKTOP_BREAKPOINT_PX = 1080;

  function tierLabel(code) {
    return TIER_LABELS[code] || code;
  }

  function mechLabel(code) {
    return MECHANISM_LABELS[code] || code;
  }

  function defaultEnabledIds(records) {
    return new Set(records.filter(isDefaultActiveRecord).map((r) => r.id));
  }

  function setHidden(el, shouldHide) {
    if (!el) return;
    if (shouldHide) {
      el.setAttribute("hidden", "");
      el.style.display = "none";
    } else {
      el.removeAttribute("hidden");
      el.style.display = "";
    }
  }

  function isCompactViewport() {
    return typeof window !== "undefined" && window.innerWidth < DESKTOP_BREAKPOINT_PX;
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

  const Landscape = window.TriadLandscape;
  let landscape3d = null;

  const state = {
    bundle: null,
    lenses: [],
    activeView: "explorer",
    visualMode: "3d",
    labMode: false,
    telemetryOpen: false,
    assumptionsOpen: false,
    inspectorDrawerOpen: false,
    activeLensId: "balanced",
    jurisdictionSlice: "ALL",
    sortMode: "newest",
    halfLifeOverride: null,
    betaOverride: null,
    includeSignals: true,
    enableCoupling: true,
    assumeEnacted: false,
    ratchetEnabled: false,
    filterMode: "all",
    searchQuery: "",
    records: [],
    visibleRecordIds: [],
    enabledIds: new Set(),
    selectedId: null,
    hoveredTimelineId: null,
    renderedInspectorId: null,
    overrides: new Map(),
    simulateDelayIds: new Set(),
    customParamRaw: null,
    profiles: [],
    profilesNoteText: "",
    profilesLoaded: false,
    profilesPromise: null,
    profileGroup: "All",
    profileQuery: "",
    selectedProfileId: null,
  };

  const els = {
    appShell: document.getElementById("appShell"),
    brandHomeLink: document.getElementById("brandHomeLink"),
    explorerWorkspace: document.getElementById("explorerWorkspace"),
    playersSection: document.getElementById("playersSection"),
    backToExplorerBtn: document.getElementById("backToExplorerBtn"),
    datasetDigest: document.getElementById("datasetDigest"),
    footerDigest: document.getElementById("footerDigest"),
    topProfileCount: document.getElementById("topProfileCount"),
    shareViewBtn: document.getElementById("shareViewBtn"),
    modePlainBtn: document.getElementById("modePlainBtn"),
    modeLabBtn: document.getElementById("modeLabBtn"),
    liveVerdict: document.getElementById("liveVerdict"),
    stageTitle: document.getElementById("stageTitle"),
    stageSub: document.getElementById("stageSub"),
    jurButtons: document.getElementById("jurButtons"),
    meterO: document.getElementById("meterO"),
    meterD: document.getElementById("meterD"),
    meterA: document.getElementById("meterA"),
    meterS: document.getElementById("meterS"),
    barO: document.getElementById("barO"),
    barD: document.getElementById("barD"),
    barA: document.getElementById("barA"),
    barS: document.getElementById("barS"),
    nameO: document.getElementById("nameO"),
    nameD: document.getElementById("nameD"),
    nameA: document.getElementById("nameA"),
    nameS: document.getElementById("nameS"),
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
    mastheadProof: document.getElementById("mastheadProof"),
    zooOverlayBtn: document.getElementById("zooOverlayBtn"),
    zooSwitchTitle: document.getElementById("zooSwitchTitle"),
    zooOverlayTag: document.getElementById("zooOverlayTag"),
    vizZooBtn: document.getElementById("vizZooBtn"),
    assumptionsToggleBtn: document.getElementById("assumptionsToggleBtn"),
    assumptionsModBadge: document.getElementById("assumptionsModBadge"),
    assumptionsCaret: document.getElementById("assumptionsCaret"),
    assumptionsDrawer: document.getElementById("assumptionsDrawer"),
    telemetryToggleBtn: document.getElementById("telemetryToggleBtn"),
    telemetryToggleLabel: document.getElementById("telemetryToggleLabel"),
    telemetryDrawer: document.getElementById("telemetryDrawer"),
    legendStartLabel: document.getElementById("legendStartLabel"),
    legendNowLabel: document.getElementById("legendNowLabel"),
    lensLabel: document.getElementById("lensLabel"),
    lensDesc: document.getElementById("lensDesc"),
    lensButtons: document.getElementById("lensButtons"),
    wellCanvasWrap: document.getElementById("wellCanvasWrap"),
    wellCanvas: document.getElementById("wellCanvas"),
    resetCamBtn: document.getElementById("resetCamBtn"),
    ftRegime: document.getElementById("ftRegime"),
    ftLeverage: document.getElementById("ftLeverage"),
    ftDoomPull: document.getElementById("ftDoomPull"),
    capacityStrip: document.getElementById("capacityStrip"),
    capTitle: document.getElementById("capTitle"),
    capVal: document.getElementById("capVal"),
    capBarRef: document.getElementById("capBarRef"),
    capRatchetQuickBtn: document.getElementById("capRatchetQuickBtn"),
    capCliffZone: document.getElementById("capCliffZone"),
    capFill: document.getElementById("capFill"),
    capThreshold: document.getElementById("capThreshold"),
    capMarker: document.getElementById("capMarker"),
    capMeta: document.getElementById("capMeta"),
    jumpUsCliffBtn: document.getElementById("jumpUsCliffBtn"),
    zooLegendItem: document.getElementById("zooLegendItem"),
    branchLegendItem: document.getElementById("branchLegendItem"),
    simplexSvg: document.getElementById("simplexSvg"),
    timelineSvg: document.getElementById("timelineSvg"),
    timelineReadout: document.getElementById("timelineReadout"),
    toggleSignals: document.getElementById("toggleSignals"),
    toggleCoupling: document.getElementById("toggleCoupling"),
    toggleAssumeEnacted: document.getElementById("toggleAssumeEnacted"),
    toggleRatchet: document.getElementById("toggleRatchet"),
    halfLifeBox: document.getElementById("halfLifeBox"),
    halfLifeSens: document.getElementById("halfLifeSens"),
    halfLifeHint: document.getElementById("halfLifeHint"),
    halfLifeSlider: document.getElementById("halfLifeSlider"),
    halfLifeVal: document.getElementById("halfLifeVal"),
    betaBox: document.getElementById("betaBox"),
    betaSens: document.getElementById("betaSens"),
    betaHint: document.getElementById("betaHint"),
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
    inspectorCard: document.getElementById("inspectorCard"),
    inspectorBackdrop: document.getElementById("inspectorBackdrop"),
    closeInspectorBtn: document.getElementById("closeInspectorBtn"),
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

  function hasRecordOverride(rec) {
    if (state.simulateDelayIds.has(rec.id)) return true;
    const ov = state.overrides.get(rec.id);
    if (!ov) return false;
    const baseScale = rec.effect_scale === undefined || rec.effect_scale === null ? 1.0 : Number(rec.effect_scale);
    const ovScale = ov.effect_scale === undefined || ov.effect_scale === null ? baseScale : Number(ov.effect_scale);
    if (Math.abs(Number(ov.horizon_years ?? rec.horizon_years) - Number(rec.horizon_years)) > 1e-6) return true;
    if (Math.abs(Number(ov.gating_index ?? rec.gating_index) - Number(rec.gating_index)) > 1e-6) return true;
    if (Math.abs(ovScale - baseScale) > 1e-6) return true;
    if (Array.isArray(ov.mechanisms)) {
      if (ov.mechanisms.length !== rec.mechanisms.length) return true;
      for (const m of rec.mechanisms) {
        if (!ov.mechanisms.includes(m)) return true;
      }
    }
    return false;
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

  function syncInspectorDrawerDom() {
    const open = Boolean(state.inspectorDrawerOpen && state.activeView === "explorer");
    if (els.inspectorCard) els.inspectorCard.classList.toggle("open", open);
    if (els.inspectorBackdrop) {
      els.inspectorBackdrop.classList.toggle("open", open);
      els.inspectorBackdrop.setAttribute("aria-hidden", open ? "false" : "true");
    }
    document.body.classList.toggle("drawer-lock", open && isCompactViewport());
  }

  function openInspectorDrawer() {
    state.inspectorDrawerOpen = true;
    syncInspectorDrawerDom();
  }

  function closeInspectorDrawer() {
    state.inspectorDrawerOpen = false;
    syncInspectorDrawerDom();
  }

  function syncWorkspaceDom() {
    const view = state.activeView === "players" ? "players" : "explorer";
    if (els.appShell) els.appShell.setAttribute("data-view", view);
    document.body.setAttribute("data-view", view);
    if (els.explorerWorkspace) {
      els.explorerWorkspace.classList.toggle("active", view === "explorer");
      setHidden(els.explorerWorkspace, view !== "explorer");
    }
    if (els.playersSection) {
      els.playersSection.classList.toggle("active", view === "players");
      setHidden(els.playersSection, view !== "players");
    }
    document.querySelectorAll("[data-view-tab]").forEach((btn) => {
      const active = btn.getAttribute("data-view-tab") === view;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (view !== "explorer") {
      closeInspectorDrawer();
    }
  }

  function setView(nextView) {
    state.activeView = nextView === "players" ? "players" : "explorer";
    syncWorkspaceDom();
    if (state.activeView === "players") {
      ensureProfilesLoaded().then(() => {
        renderPlayers();
      });
    }
    syncUrlParams();
  }

  function setAssumptionsOpen(nextOpen) {
    state.assumptionsOpen = Boolean(nextOpen);
    if (els.assumptionsDrawer) {
      els.assumptionsDrawer.classList.toggle("open", state.assumptionsOpen);
    }
    if (els.assumptionsToggleBtn) {
      els.assumptionsToggleBtn.setAttribute("aria-expanded", state.assumptionsOpen ? "true" : "false");
      els.assumptionsToggleBtn.classList.toggle("active", state.assumptionsOpen);
    }
  }

  function selectInstrument(id, opts = {}) {
    if (!id || !state.records.some((r) => r.id === id)) return;
    state.selectedId = id;
    if (opts.openDrawer && isCompactViewport()) {
      state.inspectorDrawerOpen = true;
    }
    render();
    if (opts.scrollRow && els.ledgerList) {
      const target = Array.from(els.ledgerList.querySelectorAll("[data-row]")).find(
        (node) => node.getAttribute("data-row") === id
      );
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
  }

  function syncUrlParams() {
    const params = new URLSearchParams();
    if (state.activeView === "players") params.set("view", "players");
    if (state.visualMode === "2d") params.set("viz", "2d");
    if (state.labMode) params.set("mode", "lab");
    if (state.activeLensId !== "balanced") params.set("lens", state.activeLensId);
    if (state.jurisdictionSlice !== "ALL") params.set("jur", state.jurisdictionSlice);
    if (state.sortMode !== "newest") params.set("sort", state.sortMode);
    if (state.filterMode !== "all") params.set("filter", state.filterMode);
    if (state.searchQuery.trim()) params.set("q", state.searchQuery.trim());
    if (!state.includeSignals) params.set("signals", "0");
    if (!state.enableCoupling) params.set("coupling", "0");
    if (state.assumeEnacted) params.set("enacted", "1");
    if (state.ratchetEnabled) params.set("ratchet", "1");
    if (state.selectedId) params.set("inst", state.selectedId);
    if (state.customParamRaw) params.set("custom", state.customParamRaw);
    const qs = params.toString();
    const keepHash =
      window.location.hash &&
      window.location.hash !== "#playersSection" &&
      window.location.hash !== "#players"
        ? window.location.hash
        : "";
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${keepHash}`;
    window.history.replaceState(null, "", nextUrl);
  }

  function applyUrlParams() {
    const params = new URLSearchParams(window.location.search);

    if (
      params.get("view") === "players" ||
      window.location.hash === "#playersSection" ||
      window.location.hash === "#players"
    ) {
      state.activeView = "players";
    }

    if (params.get("viz") === "2d") {
      state.visualMode = "2d";
    }

    if (params.get("mode") === "lab") {
      state.labMode = true;
      state.telemetryOpen = true;
    }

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
      if (els.toggleSignals) els.toggleSignals.checked = false;
    }
    if (params.get("coupling") === "0") {
      state.enableCoupling = false;
      if (els.toggleCoupling) els.toggleCoupling.checked = false;
    }
    if (params.get("enacted") === "1") {
      state.assumeEnacted = true;
      if (els.toggleAssumeEnacted) els.toggleAssumeEnacted.checked = true;
    }
    if (params.get("ratchet") === "1") {
      state.ratchetEnabled = true;
      if (els.toggleRatchet) els.toggleRatchet.checked = true;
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
          state.customParamRaw = customRaw;
          if (isCompactViewport()) {
            state.inspectorDrawerOpen = true;
          }
        }
      } catch (_err) {
        // Ignore malformed query param cleanly.
      }
    }
  }

  function renderHorizonMeter(finalState, priorState) {
    const poles = [
      {
        el: els.meterO,
        bar: els.barO,
        val: finalState.p_orwell,
        prior: priorState.p_orwell,
        full: "Orwell",
      },
      {
        el: els.meterD,
        bar: els.barD,
        val: finalState.p_doom,
        prior: priorState.p_doom,
        full: "Doom",
      },
      {
        el: els.meterA,
        bar: els.barA,
        val: finalState.p_abundance,
        prior: priorState.p_abundance,
        full: "Abundance",
      },
      {
        el: els.meterS,
        bar: els.barS,
        val: finalState.p_stasis,
        prior: priorState.p_stasis,
        full: "Stasis",
      },
    ];

    for (const p of poles) {
      const pctStr = `${(p.val * 100).toFixed(2)}%`;
      if (p.el) {
        p.el.style.width = pctStr;
        p.el.title = `p(${p.full}): ${fmtPct(p.val)} (${fmtDeltaPts(p.val, p.prior)} vs prior ${fmtPct(p.prior)})`;
      }
      if (p.bar) {
        p.bar.style.width = pctStr;
      }
    }
  }

  function renderGlobalSensitivity(active, attrById, lens) {
    let hAffectedCount = 0;
    let betaAffectedCount = 0;
    for (const eff of active) {
      const a = attrById.get(eff.id);
      if (!a) continue;
      if (a.raw_a_pos > 1e-6 && Number(eff.horizon_years) > 0) hAffectedCount++;
      if (a.raw_a_pos > 1e-6 && Number(eff.gating_index) > 0) betaAffectedCount++;
    }

    if (els.halfLifeSens) {
      els.halfLifeSens.textContent = `(affects ${hAffectedCount} active)`;
    }
    if (els.halfLifeBox && els.halfLifeSlider && els.halfLifeHint) {
      const hInert = hAffectedCount === 0;
      els.halfLifeBox.classList.toggle("slider-inert", hInert);
      els.halfLifeSlider.disabled = hInert;
      els.halfLifeHint.innerHTML = hInert
        ? '<span class="inert-reason">No delayed surplus promises in this slice</span>'
        : "<span>1 yr (skeptical of delays)</span><span>15 yr (patient)</span>";
    }

    if (els.betaSens) {
      els.betaSens.textContent = `(affects ${betaAffectedCount} active)`;
    }
    if (els.betaBox && els.betaSlider && els.betaHint) {
      const bInert = betaAffectedCount === 0;
      els.betaBox.classList.toggle("slider-inert", bInert);
      els.betaSlider.disabled = bInert;
      els.betaHint.innerHTML = bInert
        ? '<span class="inert-reason">No gated surplus programs in this slice</span>'
        : "<span>0.00 (no transfer)</span><span>1.50 (strict sovereignty)</span>";
    }

    if (els.halfLifeVal) els.halfLifeVal.textContent = `${lens.half_life_years.toFixed(1)} yr`;
    if (els.betaVal) els.betaVal.textContent = lens.gated_transfer_beta.toFixed(2);
    if (els.halfLifeSlider && document.activeElement !== els.halfLifeSlider) {
      els.halfLifeSlider.value = String(lens.half_life_years);
    }
    if (els.betaSlider && document.activeElement !== els.betaSlider) {
      els.betaSlider.value = String(lens.gated_transfer_beta);
    }

    const assumptionsModified =
      !state.includeSignals ||
      !state.enableCoupling ||
      state.assumeEnacted ||
      state.ratchetEnabled ||
      state.halfLifeOverride !== null ||
      state.betaOverride !== null;
    if (els.assumptionsToggleBtn) els.assumptionsToggleBtn.classList.toggle("modified", assumptionsModified);
  }

  function computeBaselinePortfolio() {
    const baseLens = state.lenses.find((l) => l.id === state.activeLensId) || state.lenses[0];
    const baseRecs = (state.bundle ? state.bundle.records : state.records)
      .filter(isDefaultActiveRecord)
      .filter(matchesJurisdictionSlice);
    return Engine.projectPortfolio(baseRecs, baseLens, {
      assumeEnacted: false,
      enableCoupling: true,
      ratchetEnabled: false,
    });
  }

  function hasAnyCounterfactualDelta() {
    if (
      state.overrides.size > 0 ||
      !state.includeSignals ||
      !state.enableCoupling ||
      state.assumeEnacted ||
      state.ratchetEnabled ||
      state.halfLifeOverride !== null ||
      state.betaOverride !== null ||
      state.customParamRaw !== null
    ) {
      return true;
    }
    const baseList = state.bundle ? state.bundle.records : state.records;
    if (state.records.length !== baseList.length) return true;
    for (const r of baseList) {
      if (state.enabledIds.has(r.id) !== isDefaultActiveRecord(r)) return true;
    }
    return false;
  }

  function renderCapacityStrip(portfolio) {
    if (!els.capacityStrip || !portfolio || !portfolio.ratchet) return;
    const r = portfolio.ratchet;
    const isLab = state.labMode;
    const capPct = Math.max(0, Math.min(100, r.capacity_c * 100));
    const barPct = Math.max(5, Math.min(95, r.c_bar * 100));
    const belowBar = r.capacity_c < r.c_bar;

    els.capacityStrip.classList.toggle("cliff-warn", belowBar && !r.enabled);
    els.capacityStrip.classList.toggle("cliff-active", r.cliff_active);
    els.capacityStrip.classList.toggle("zoo-standby", r.enabled && !belowBar);

    if (els.capTitle) {
      els.capTitle.textContent = isLab ? "Capacity Index C" : "Human Agency Buffer";
    }
    if (els.capVal) {
      els.capVal.textContent = isLab ? r.capacity_c.toFixed(3) : `${Math.round(capPct)}%`;
      els.capVal.classList.toggle("danger", belowBar);
    }
    if (els.capBarRef) {
      els.capBarRef.textContent = isLab
        ? `/ c\u0304 ${r.c_bar.toFixed(2)}`
        : belowBar
          ? `(below ${Math.round(barPct)}% cliff)`
          : `(cliff at ${Math.round(barPct)}%)`;
    }
    if (els.capCliffZone) els.capCliffZone.style.width = `${barPct.toFixed(1)}%`;
    if (els.capThreshold) els.capThreshold.style.left = `${barPct.toFixed(1)}%`;
    if (els.capFill) {
      els.capFill.style.width = `${capPct.toFixed(1)}%`;
      els.capFill.classList.toggle("danger", belowBar);
    }
    if (els.capMarker) {
      els.capMarker.style.left = `${capPct.toFixed(1)}%`;
      els.capMarker.classList.toggle("danger", belowBar);
    }

    if (els.zooOverlayBtn) {
      els.zooOverlayBtn.classList.toggle("active", r.enabled);
      els.zooOverlayBtn.classList.toggle("breach", r.cliff_active);
      els.zooOverlayBtn.classList.toggle("warn", belowBar && !r.enabled);
      els.zooOverlayBtn.setAttribute("aria-pressed", r.enabled ? "true" : "false");
    }
    if (els.zooSwitchTitle) {
      els.zooSwitchTitle.textContent = isLab ? "p(zoo) Ratchet" : "Simulate Zoo Cliff";
    }
    if (els.zooOverlayTag) {
      const phiPct = Math.round(r.phi_zoo * 100);
      if (isLab) {
        els.zooOverlayTag.textContent = r.cliff_active
          ? `BREACH \u03c6=${phiPct}%`
          : r.enabled
            ? "ON · SAFE"
            : belowBar
              ? "CLIFF!"
              : "OFF";
      } else {
        els.zooOverlayTag.textContent = r.cliff_active
          ? `ON · ${phiPct}% SPILLOVER`
          : r.enabled
            ? "ON · SAFE"
            : belowBar
              ? "OFF · CLIFF CROSSED"
              : "OFF";
      }
    }
    if (els.vizZooBtn) {
      els.vizZooBtn.classList.toggle("active", r.enabled);
      els.vizZooBtn.classList.toggle("breach", r.cliff_active);
      els.vizZooBtn.setAttribute("aria-pressed", r.enabled ? "true" : "false");
    }
    setHidden(els.zooLegendItem, !r.enabled);

    if (els.capMeta) {
      const spillD = r.applied_w_d - r.raw_w_d;
      if (isLab) {
        const tail = r.cliff_active
          ? ` · Spill +${spillD.toFixed(2)} \u2192 Doom`
          : belowBar
            ? " · Below c\u0304 (enable p(zoo) to simulate breach)"
            : " · Open weights & local silicon hold above c\u0304";
        els.capMeta.textContent = `S+ ${r.sovereignty_plus.toFixed(2)} dike · E\u2212 ${r.erosion_minus.toFixed(2)} erosion${tail}`;
      } else if (r.cliff_active) {
        const zooOff = Engine.computeSimplex(r.raw_w_o, r.raw_w_d, r.raw_w_a, currentLens());
        const dPts = ((portfolio.final.p_doom - zooOff.p_doom) * 100).toFixed(1);
        els.capMeta.textContent = `Cliff breached: agency is below ${Math.round(barPct)}%, spilling +${dPts} pts from Control straight into Doom.`;
      } else if (belowBar) {
        els.capMeta.textContent = `Human agency fell below ${Math.round(barPct)}% — toggle Simulate Zoo Cliff to see the spillover into Doom.`;
      } else {
        els.capMeta.textContent = `Open-weight releases & local hardware keep agency safely above the ${Math.round(barPct)}% Zoo Cliff.`;
      }
    }

    const showJump = !belowBar && state.jurisdictionSlice !== "US-FED";
    setHidden(els.jumpUsCliffBtn, !showJump);
  }

  function renderFieldTelemetry(portfolio, lens) {
    renderCapacityStrip(portfolio);
    if (!Engine.localFieldMetrics) return;
    const fm = Engine.localFieldMetrics(portfolio.final, lens, {
      enableCoupling: state.enableCoupling,
    });
    if (els.ftRegime) {
      const zSign = fm.elevation >= 0 ? "+" : "";
      const shortRegime =
        fm.regime_label.startsWith("Doom")
          ? "Doom Rim"
          : fm.regime_label.startsWith("Elevated")
            ? "Doom Tension"
            : fm.regime_label.startsWith("Technocratic")
              ? "Orwell Trough"
              : fm.regime_label.startsWith("Abundance")
                ? "Abundance"
                : fm.regime_label.startsWith("Climbing")
                  ? "Climbing A"
                  : "Saddle";
      els.ftRegime.textContent = `${shortRegime} (${zSign}${fm.elevation.toFixed(2)})`;
      els.ftRegime.className = `ft-val ${
        fm.elevation > 0.12 ? "pole-a" : fm.doom_well_pull > 0.25 ? "pole-d" : fm.elevation < -0.18 ? "pole-o" : ""
      }`;
      els.ftRegime.title = `${fm.regime_label} · Potential elevation Z = ${zSign}${fm.elevation.toFixed(3)}`;
    }
    if (els.ftLeverage) {
      els.ftLeverage.textContent = `\u00b1${fm.leverage_pts.toFixed(1)} pts`;
      els.ftLeverage.title = `Exact marginal shift for +0.25 push: O +${fm.marginal_o_pts.toFixed(1)} pts · D +${fm.marginal_d_pts.toFixed(1)} pts · A +${fm.marginal_a_pts.toFixed(1)} pts`;
    }
    if (els.ftDoomPull) {
      const pullPct = (fm.doom_well_pull * 100).toFixed(0);
      const shearTxt = state.enableCoupling
        ? `+${(fm.coupling_shear_to_orwell * 100).toFixed(1)}% O`
        : "C off";
      els.ftDoomPull.textContent = `${pullPct}% · ${shearTxt}`;
      els.ftDoomPull.className = `ft-val ${fm.doom_well_pull >= 0.3 ? "pole-d" : ""}`;
      els.ftDoomPull.title = `Doom gravity well pull ${pullPct}% · Tangential coupling shear into Orwell: ${shearTxt}`;
    }
  }

  let latestLandscapeContext = null;

  function renderSimplex(portfolio, lensArg) {
    const lens = lensArg || currentLens();
    const baselinePortfolio = hasAnyCounterfactualDelta() ? computeBaselinePortfolio() : null;
    const titleById = new Map(state.records.map((r) => [r.id, r.title]));
    const show3d = state.visualMode !== "2d" && Boolean(Landscape && els.wellCanvas);

    document.querySelectorAll("[data-viz-mode]").forEach((btn) => {
      const active = btn.getAttribute("data-viz-mode") === (show3d ? "3d" : "2d");
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    setHidden(els.wellCanvasWrap, !show3d);
    setHidden(els.simplexSvg, show3d);
    setHidden(els.resetCamBtn, !show3d);

    const diverges = Boolean(Landscape && baselinePortfolio && Landscape.portfoliosDiverge(portfolio, baselinePortfolio));
    setHidden(els.branchLegendItem, !diverges);

    renderFieldTelemetry(portfolio, lens);

    const ctxOpts = {
      portfolio,
      baselinePortfolio,
      lens,
      enableCoupling: state.enableCoupling,
      selectedId: state.selectedId,
      hoveredTimelineId: state.hoveredTimelineId,
      titleById,
      plainMode: !state.labMode,
      onSelect: (id) => selectInstrument(id, { openDrawer: true, scrollRow: true }),
    };
    latestLandscapeContext = ctxOpts;

    if (show3d) {
      if (!landscape3d) {
        landscape3d = Landscape.create3DController(els.wellCanvas, {
          onSelect: (id) => selectInstrument(id, { openDrawer: true, scrollRow: true }),
        });
      }
      landscape3d.render(ctxOpts);
    } else if (Landscape && els.simplexSvg) {
      Landscape.render2DFlow(els.simplexSvg, ctxOpts);
    }
  }

  function renderTimeline(portfolio) {
    if (!els.timelineSvg) return;
    const W = 1120;
    const H = 185;
    const padL = 44;
    const padR = 24;
    const padT = 14;
    const padB = 26;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const titleById = new Map(state.records.map((r) => [r.id, r.title]));
    const traj = portfolio.trajectory;

    let minMs = 0;
    let maxMs = 1;
    if (traj.length > 0) {
      minMs = parseDayMs(traj[0].date);
      maxMs = parseDayMs(traj[traj.length - 1].date);
      if (maxMs <= minMs) maxMs = minMs + 86400000;
    }

    const states = [
      { x: padL, label: "Start", date: "Start", id: null, state: portfolio.prior, capacity_c: null, cliff_active: false },
      ...traj.map((t) => {
        const frac = (parseDayMs(t.date) - minMs) / (maxMs - minMs);
        const x = padL + innerW * (0.04 + 0.96 * frac);
        return {
          x,
          label: t.date.slice(0, 7),
          date: t.date,
          id: t.instrument_id,
          title: titleById.get(t.instrument_id) || t.instrument_id,
          state: t.state,
          capacity_c: t.capacity_c,
          cliff_active: Boolean(t.cliff_active),
        };
      }),
    ];

    const parts = [];
    for (const pct of [0, 0.25, 0.5, 0.75, 1.0]) {
      const y = padT + innerH * (1 - pct);
      parts.push(`<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1c2538" stroke-width="1" />`);
      parts.push(`<text x="${padL - 8}" y="${y + 3.5}" text-anchor="end" fill="#64748b" font-size="11" font-family="JetBrains Mono, monospace">${Math.round(pct * 100)}%</text>`);
    }

    // Shade Stage 4.5 Zoo-Cliff active zone on timeline when crossed
    const firstCliff = states.find((pt) => pt.cliff_active);
    if (firstCliff) {
      const cx = firstCliff.x;
      const cw = Math.max(0, W - padR - cx);
      parts.push(`<rect x="${cx.toFixed(1)}" y="${padT}" width="${cw.toFixed(1)}" height="${innerH}" fill="rgba(245,158,11,0.10)" />`);
      parts.push(`<line x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${H - padB}" stroke="#f59e0b" stroke-width="1.4" stroke-dasharray="4 3" />`);
      const anchor = cx > W - padR - 140 ? "end" : "start";
      const tx = cx > W - padR - 140 ? cx - 6 : cx + 6;
      const cliffLbl = state.labMode ? "Cliff C<0.35" : "Zoo Cliff Crossed (<35%)";
      parts.push(`<text x="${tx.toFixed(1)}" y="${padT + 13}" text-anchor="${anchor}" fill="#fcd34d" font-size="10.5" font-weight="700" font-family="${state.labMode ? "JetBrains Mono, monospace" : "Inter, sans-serif"}">${cliffLbl}</text>`);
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
      parts.push(`<polyline points="${coords}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" />`);
    }

    if (traj.length > 0) {
      const startYear = Number(traj[0].date.slice(0, 4));
      const endYear = Number(traj[traj.length - 1].date.slice(0, 4));
      parts.push(`<text x="${padL}" y="${H - 6}" text-anchor="start" fill="#8b9bb4" font-size="11" font-family="JetBrains Mono, monospace">${state.labMode ? "Prior" : "Start"}</text>`);
      for (let yr = startYear; yr <= endYear; yr++) {
        const ms = parseDayMs(`${yr}-01-01`);
        if (ms >= minMs && ms <= maxMs) {
          const x = padL + innerW * (0.04 + 0.96 * ((ms - minMs) / (maxMs - minMs)));
          parts.push(`<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${H - padB}" stroke="#172033" stroke-width="1" stroke-dasharray="3 3" />`);
          parts.push(`<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="#8b9bb4" font-size="11" font-family="JetBrains Mono, monospace">${yr}</text>`);
        }
      }
      parts.push(`<text x="${W - padR}" y="${H - 6}" text-anchor="end" fill="#8b9bb4" font-size="11" font-family="JetBrains Mono, monospace">${escapeHtml(traj[traj.length - 1].date.slice(0, 7))}</text>`);
    }

    const focusId = state.hoveredTimelineId || state.selectedId;
    const focusPt = states.find((pt) => pt.id && pt.id === focusId);
    if (focusPt) {
      parts.push(`<line x1="${focusPt.x.toFixed(1)}" y1="${padT}" x2="${focusPt.x.toFixed(1)}" y2="${H - padB}" stroke="rgba(56,189,248,0.65)" stroke-width="1.5" stroke-dasharray="3 2" />`);
      for (const s of series.slice(0, 3)) {
        const y = padT + innerH * (1 - focusPt.state[s.key]);
        parts.push(`<circle cx="${focusPt.x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="${s.color}" stroke="#eef3fb" stroke-width="1.3" />`);
      }
    }

    parts.push(`<rect id="timelineHitBox" x="${padL}" y="${padT}" width="${innerW}" height="${innerH}" fill="transparent" style="cursor:crosshair" />`);

    els.timelineSvg.innerHTML = parts.join("");

    if (els.timelineReadout) {
      if (focusPt) {
        const st = focusPt.state;
        const cTxt =
          typeof focusPt.capacity_c === "number"
            ? state.labMode
              ? ` &middot; <span class="${focusPt.capacity_c < 0.35 ? "pole-d" : "pole-a"}">C ${focusPt.capacity_c.toFixed(2)}</span>`
              : ` &middot; <span class="${focusPt.capacity_c < 0.35 ? "pole-d" : "pole-a"}">Agency ${Math.round(focusPt.capacity_c * 100)}%</span>`
            : "";
        const metricsHtml = state.labMode
          ? `<span class="pole-o">O ${fmtPct(st.p_orwell)}</span> &middot; <span class="pole-d">D ${fmtPct(st.p_doom)}</span> &middot; <span class="pole-a">A ${fmtPct(st.p_abundance)}</span>${cTxt}`
          : `<span class="pole-o">Orwell ${fmtPct(st.p_orwell)}</span> &middot; <span class="pole-d">Doom ${fmtPct(st.p_doom)}</span> &middot; <span class="pole-a">Abundance ${fmtPct(st.p_abundance)}</span>${cTxt}`;
        els.timelineReadout.innerHTML = `
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:60%;"><strong>${escapeHtml(focusPt.date)}</strong> &middot; ${escapeHtml(focusPt.title)}</span>
          <span>${metricsHtml}</span>
        `;
      } else {
        els.timelineReadout.innerHTML = `<span>Hover or click along the timeline to see how individual events shifted the four outcomes.</span>`;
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
          state.hoveredTimelineId = null;
          selectInstrument(pt.id, { openDrawer: true, scrollRow: true });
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
    if (Math.abs(s) < 1e-6) return '<span class="polarity-tag">Muted (0.00&times;)</span>';
    if (s < 0.95) return `<span class="polarity-tag">Diluted (+${s.toFixed(2)}&times;)</span>`;
    return "";
  }

  function impactBar3Html(attr) {
    const tip = `Net shift: O ${fmtSigned(attr.net_o, 2)} · D ${fmtSigned(attr.net_d, 2)} · A ${fmtSigned(attr.net_a, 2)}`;
    const barRow = (val, cls) => {
      const pct = Math.min(50, Math.abs(val) * 50);
      const left = val >= 0 ? 50 : 50 - pct;
      return `<div class="impact-spark-row"><div class="impact-spark-fill ${cls}" style="left:${left.toFixed(1)}%; width:${pct.toFixed(1)}%"></div></div>`;
    };
    return `
      <div class="impact-spark" title="${escapeHtml(tip)}" aria-hidden="true">
        ${barRow(attr.net_o, "orwell")}
        ${barRow(attr.net_d, "doom")}
        ${barRow(attr.net_a, "abundance")}
      </div>
    `;
  }

  function renderLedger(lens, options, attrById) {
    if (!els.ledgerList) return;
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
      const na = Math.hypot(aa.net_o, aa.net_d, aa.net_a);
      const nb = Math.hypot(ab.net_o, ab.net_d, ab.net_a);
      return nb - na || cmpOrdinal(b.date, a.date);
    });

    state.visibleRecordIds = visible.map((r) => r.id);

    if (els.activeFilterBar && els.activeFilterText) {
      if (query || state.jurisdictionSlice !== "ALL" || state.filterMode !== "all") {
        els.activeFilterBar.classList.add("visible");
        const parts = [];
        if (state.jurisdictionSlice !== "ALL") parts.push(`slice: ${state.jurisdictionSlice}`);
        if (state.filterMode !== "all") parts.push(`tier: ${state.filterMode}`);
        if (query) parts.push(`query: "${state.searchQuery.trim()}"`);
        els.activeFilterText.textContent = `Showing ${visible.length} match(es) (${parts.join(" · ")})`;
      } else {
        els.activeFilterBar.classList.remove("visible");
      }
    }

    const sliceTotal = state.records.filter(matchesJurisdictionSlice).length;
    const activeTotal = activeRecords().length;
    if (els.ledgerStats) {
      els.ledgerStats.textContent = `${activeTotal} active / ${sliceTotal} in slice`;
    }

    const capRoles = Engine.MECHANISM_CAPACITY_ROLES || {};
    const recordZooChip = (recObj) => {
      let hasSov = false;
      let hasEro = false;
      const effScale = recObj.effect_scale === undefined || recObj.effect_scale === null ? 1.0 : Number(recObj.effect_scale);
      if (effScale > 0) {
        for (const m of recObj.mechanisms || []) {
          if (capRoles[m] === "sovereignty_plus") hasSov = true;
          else if (capRoles[m] === "erosion_minus") hasEro = true;
        }
      }
      if (hasEro && hasSov) {
        return `<span class="zoo-row-chip mixed" title="Both protects and erodes human agency (S+ / E-)">${state.labMode ? "S+/E&minus;" : "Mixed Agency"}</span>`;
      }
      if (hasEro) {
        return `<span class="zoo-row-chip ero" title="Erodes human agency toward the Zoo Cliff (E-)">${state.labMode ? "E&minus; p(zoo)" : "Erodes Agency"}</span>`;
      }
      if (hasSov) {
        return `<span class="zoo-row-chip sov" title="Protects independent human agency above the Zoo Cliff (S+)">${state.labMode ? "S+ Dike" : "Protects Agency"}</span>`;
      }
      return "";
    };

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
            const modified = hasRecordOverride(rec);
            const plainLean =
              attr.dominant_lean === "Orwell"
                ? "Control"
                : attr.dominant_lean === "Doom"
                  ? "Doom Risk"
                  : attr.dominant_lean === "Abundance"
                    ? "Abundance"
                    : "Balanced";
            const leanText = state.labMode ? attr.dominant_lean : plainLean;
            return `
              <div class="inst-row ${selected ? "selected" : ""} ${checked ? "" : "inactive"}" data-row="${escapeHtml(rec.id)}">
                <input type="checkbox" class="inst-check" data-check="${escapeHtml(rec.id)}" ${state.enabledIds.has(rec.id) ? "checked" : ""} aria-label="Toggle ${escapeHtml(rec.title)}" />
                <div class="inst-main">
                  <div class="inst-title">${escapeHtml(rec.title)}${statusBadgeHtml(rec)}${polarityBadgeHtml(eff)}${modified ? '<span class="whatif-tag">Edited</span>' : ""}</div>
                  <div class="inst-meta">
                    <span>${escapeHtml(rec.date)}</span>
                    <span class="jur-chip">${escapeHtml(rec.jurisdiction)}</span>
                    <span class="tier-chip">${escapeHtml(tierLabel(rec.tier))}</span>
                    ${recordZooChip(eff)}
                    <span class="inst-nums lab-only"><span class="pole-o">O ${fmtSigned(attr.net_o, 2)}</span> &middot; <span class="pole-d">D ${fmtSigned(attr.net_d, 2)}</span> &middot; <span class="pole-a">A ${fmtSigned(attr.net_a, 2)}</span></span>
                  </div>
                </div>
                <div class="inst-right">
                  <span class="lean-pill lean-${escapeHtml(attr.dominant_lean)}">${escapeHtml(leanText)}</span>
                  ${impactBar3Html(attr)}
                </div>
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
        const id = row.getAttribute("data-row");
        selectInstrument(id, { openDrawer: true, scrollRow: false });
      });
    });
  }

  function renderInspector(lens, options, attrById) {
    if (!els.inspectorBody || !els.inspectorTier) return;
    const baseRec = state.records.find((r) => r.id === state.selectedId);
    if (!baseRec) {
      els.inspectorTier.textContent = "Select an entry";
      state.renderedInspectorId = null;
      return;
    }

    const eff = effectiveRecord(baseRec);
    const attr = attrById.get(baseRec.id) || Engine.scoreInstrument(eff, lens, options);
    els.inspectorTier.textContent = `${tierLabel(baseRec.tier)} · ${baseRec.jurisdiction}`;

    if (state.renderedInspectorId !== baseRec.id || !document.getElementById("instScale")) {
      const mechButtons = baseRec.mechanisms
        .map((code) => {
          const w = MECHANISM_BASE_WEIGHTS[code];
          const wTip = w
            ? `${code} — Base weights: O ${fmtSigned(w[0], 2)}, D ${fmtSigned(w[1], 2)}, A ${fmtSigned(w[2], 2)}`
            : `Schema code: ${code}`;
          return `<button type="button" class="mech-pill" data-mech="${escapeHtml(code)}" title="${escapeHtml(wTip)}">${escapeHtml(mechLabel(code))}</button>`;
        })
        .join("");

      const supersededNote = baseRec.superseded_by
        ? `<div class="superseded-note">Superseded by <code>${escapeHtml(baseRec.superseded_by)}</code> (unchecked by default; include above to test counterfactual).</div>`
        : "";

      const curScale =
        eff.effect_scale === undefined || eff.effect_scale === null ? 1.0 : Number(eff.effect_scale);

      els.inspectorBody.innerHTML = `
        <div class="inst-detail-head">
          <strong class="inst-detail-title">${escapeHtml(baseRec.title)}${statusBadgeHtml(baseRec)}</strong>
          <span class="lean-pill" id="instLeanPill"></span>
        </div>

        <div class="inst-meta" style="margin-top:5px;">
          <span>${escapeHtml(baseRec.date)}</span>
          <span>Actors: ${escapeHtml(baseRec.actors.join(", "))}</span>
          <a href="${escapeHtml(safeUrl(baseRec.source_url))}" target="_blank" rel="noopener">Primary Source &nearr;</a>
        </div>

        <div class="inst-status-actions">
          <button type="button" class="portfolio-state-btn" id="instActiveToggle"></button>
          <button type="button" class="btn-inline-reset" id="instResetBtn" hidden>Reset Changes</button>
        </div>

        ${supersededNote}
        <div class="quote-box">&ldquo;${escapeHtml(baseRec.section_or_quote)}&rdquo;</div>
        <div class="falsifiable-line">
          <strong>12-month reality check:</strong> ${escapeHtml(baseRec.falsifiable_12m_indicator)}
        </div>

        <div class="whatif-section">
          <div class="whatif-heading">What if this changed?</div>
          <div class="whatif-label">1. Toggle clauses on or off</div>
          <div class="mech-pills" id="instMechPills">${mechButtons}</div>

          <div class="slider-box whatif-control" id="instScaleWrap">
            <label>
              <span>2. Enforcement strength</span>
              <span id="instScaleVal"></span>
            </label>
            <div class="polarity-presets" id="instScalePresets" role="group" aria-label="Enforcement strength presets">
              <button type="button" class="polarity-preset" data-scale-preset="-1" title="Simulate full repeal or court block (-1.00x)">Repealed</button>
              <button type="button" class="polarity-preset" data-scale-preset="-0.45" title="Simulate formal postponement (-0.45x)">Delayed</button>
              <button type="button" class="polarity-preset" data-scale-preset="0.5" title="Simulate watered-down enforcement (+0.50x)">Weakened</button>
              <button type="button" class="polarity-preset" data-scale-preset="1" title="Full enacted or published force (+1.00x)">As Written</button>
            </div>
            <input type="range" id="instScale" min="-1" max="1" step="0.05" value="${curScale}" />
            <div class="slider-hint">
              <span>Repealed (-1&times;)</span>
              <span>Neutral (0)</span>
              <span>As Written (+1&times;)</span>
            </div>
          </div>

          <div class="whatif-control" id="instHorizonWrap">
            <div class="slider-box" id="instHorizonSliderWrap">
              <label>
                <span>Delivery Delay</span>
                <span id="instHorizonVal"></span>
              </label>
              <input type="range" id="instHorizon" min="0" max="15" step="0.5" value="${eff.horizon_years}" />
              <div class="slider-hint">
                <span>Immediate</span>
                <span class="live-math-chip" id="instHorizonRetention"></span>
                <span>15 yrs</span>
              </div>
            </div>
            <div class="context-fact-pill" id="instHorizonFactPill">
              <span id="instHorizonFactText"></span>
              <button type="button" class="btn-inline-action" id="instSimDelayBtn" hidden>Simulate delay</button>
            </div>
          </div>

          <div class="slider-box whatif-control" id="instGatingWrap">
            <label>
              <span>ID / License Gate</span>
              <span id="instGatingVal"></span>
            </label>
            <input type="range" id="instGating" min="0" max="1" step="0.05" value="${eff.gating_index}" />
            <div class="slider-hint">
              <span>Open Access</span>
              <span class="live-math-chip pole-o" id="instGatingTransfer"></span>
              <span>Strict ID Gate</span>
            </div>
          </div>
        </div>

        <details class="math-breakdown-details" id="instMathDetails" ${state.labMode ? "open" : ""}>
          <summary>Step-by-step math breakdown</summary>
          <table class="math-table">
            <thead>
              <tr><th>Stage</th><th>Orwell</th><th>Doom</th><th>Abundance</th></tr>
            </thead>
            <tbody id="instMathTbody"></tbody>
          </table>
        </details>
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

      els.inspectorBody.querySelectorAll("[data-scale-preset]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextScale = Number(btn.getAttribute("data-scale-preset"));
          const cur = effectiveRecord(baseRec);
          state.overrides.set(baseRec.id, { ...cur, effect_scale: nextScale });
          render();
        });
      });

      const hSlider = document.getElementById("instHorizon");
      const gSlider = document.getElementById("instGating");
      const sSlider = document.getElementById("instScale");
      const simDelayBtn = document.getElementById("instSimDelayBtn");
      const resetBtn = document.getElementById("instResetBtn");
      const activeToggleBtn = document.getElementById("instActiveToggle");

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

      if (simDelayBtn) {
        simDelayBtn.addEventListener("click", () => {
          state.simulateDelayIds.add(baseRec.id);
          render();
          const hEl = document.getElementById("instHorizon");
          if (hEl) hEl.focus();
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          state.overrides.delete(baseRec.id);
          state.simulateDelayIds.delete(baseRec.id);
          render();
        });
      }

      if (activeToggleBtn) {
        activeToggleBtn.addEventListener("click", () => {
          const isEnabled = state.enabledIds.has(baseRec.id);
          const mutedBySignals = baseRec.tier === "actor_signal" && !state.includeSignals;
          const outsideSlice = !matchesJurisdictionSlice(baseRec);
          if (!isEnabled) {
            state.enabledIds.add(baseRec.id);
            if (mutedBySignals) {
              state.includeSignals = true;
              if (els.toggleSignals) els.toggleSignals.checked = true;
            }
          } else if (mutedBySignals) {
            state.includeSignals = true;
            if (els.toggleSignals) els.toggleSignals.checked = true;
          } else if (outsideSlice) {
            state.jurisdictionSlice = "ALL";
          } else {
            state.enabledIds.delete(baseRec.id);
          }
          render();
        });
      }

      state.renderedInspectorId = baseRec.id;
    }

    // ── In-place live updates (never destroys active <input type="range">) ──
    const leanPill = document.getElementById("instLeanPill");
    if (leanPill) {
      leanPill.className = `lean-pill lean-${attr.dominant_lean}`;
      leanPill.textContent = attr.dominant_lean;
    }

    const activeToggleBtn = document.getElementById("instActiveToggle");
    if (activeToggleBtn) {
      const isEnabled = state.enabledIds.has(baseRec.id);
      const mutedBySignals = baseRec.tier === "actor_signal" && !state.includeSignals;
      const outsideSlice = !matchesJurisdictionSlice(baseRec);
      if (isEnabled && !mutedBySignals && !outsideSlice) {
        activeToggleBtn.className = "portfolio-state-btn is-active";
        activeToggleBtn.textContent = "\u2713 Included in Live Simplex";
      } else if (!isEnabled) {
        activeToggleBtn.className = "portfolio-state-btn is-inactive";
        activeToggleBtn.textContent = "\u25cb Excluded — Click to Include in Simplex";
      } else if (mutedBySignals) {
        activeToggleBtn.className = "portfolio-state-btn is-inactive";
        activeToggleBtn.textContent = "\u25cb Signals Muted Globally — Click to Enable";
      } else {
        activeToggleBtn.className = "portfolio-state-btn is-inactive";
        activeToggleBtn.textContent = `\u25cb Outside ${state.jurisdictionSlice} Slice — Show All Global`;
      }
    }

    const resetBtn = document.getElementById("instResetBtn");
    setHidden(resetBtn, !hasRecordOverride(baseRec));

    els.inspectorBody.querySelectorAll("[data-mech]").forEach((btn) => {
      const code = btn.getAttribute("data-mech");
      const active = eff.mechanisms.includes(code);
      btn.classList.toggle("off", !active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    const effScaleVal =
      eff.effect_scale === undefined || eff.effect_scale === null ? 1.0 : Number(eff.effect_scale);
    const hSlider = document.getElementById("instHorizon");
    const gSlider = document.getElementById("instGating");
    const sSlider = document.getElementById("instScale");

    if (sSlider && document.activeElement !== sSlider) {
      sSlider.value = String(effScaleVal);
    }
    const sValEl = document.getElementById("instScaleVal");
    if (sValEl) sValEl.textContent = `${fmtSigned(effScaleVal, 2)}\u00d7`;

    els.inspectorBody.querySelectorAll("[data-scale-preset]").forEach((btn) => {
      const target = Number(btn.getAttribute("data-scale-preset"));
      btn.classList.toggle("active", Math.abs(target - effScaleVal) < 0.015);
    });

    // Context-aware visibility for Delivery Delay (T) and Access Conditionality / ID Gate (g)
    const hasPositiveSurplus = attr.raw_a_pos > 1e-6;
    const isMuted = !eff.mechanisms.length || Math.abs(effScaleVal) < 1e-6;
    const isTimeDependent =
      Number(baseRec.horizon_years) > 0 ||
      Number(eff.horizon_years) > 0 ||
      ["proposed_bill", "enacted_law", "executive_action"].includes(baseRec.tier) ||
      state.simulateDelayIds.has(baseRec.id);

    const hSliderWrap = document.getElementById("instHorizonSliderWrap");
    const hFactPill = document.getElementById("instHorizonFactPill");
    const hFactText = document.getElementById("instHorizonFactText");
    const simDelayBtn = document.getElementById("instSimDelayBtn");
    const gWrap = document.getElementById("instGatingWrap");

    if (!hasPositiveSurplus) {
      setHidden(hSliderWrap, true);
      setHidden(hFactPill, false);
      setHidden(simDelayBtn, true);
      if (hFactText) {
        hFactText.textContent = isMuted
          ? "\u23f8 Event Muted (0.00\u00d7) \u2014 toggle a clause ON or move Enforcement (s) away from 0"
          : "\u23f1 Immediate Day-1 Effect \u2014 control & safety obligations apply without future-surplus decay";
      }
    } else if (isTimeDependent) {
      setHidden(hSliderWrap, false);
      setHidden(hFactPill, true);
      setHidden(simDelayBtn, true);
      if (hSlider && document.activeElement !== hSlider) {
        hSlider.value = String(eff.horizon_years);
      }
      const hValEl = document.getElementById("instHorizonVal");
      if (hValEl) hValEl.textContent = `${Number(eff.horizon_years).toFixed(1)} yr`;
      const hRetEl = document.getElementById("instHorizonRetention");
      if (hRetEl) {
        hRetEl.textContent = `Retains ${fmtPct(attr.temporal_discount_factor)} of promised surplus`;
      }
    } else {
      setHidden(hSliderWrap, true);
      setHidden(hFactPill, false);
      if (hFactText) {
        hFactText.textContent = "\u2713 Live / Already Shipped (t = 0)";
      }
      setHidden(simDelayBtn, baseRec.tier !== "technical_release");
    }

    const showGating = hasPositiveSurplus && baseRec.tier !== "actor_signal";
    setHidden(gWrap, !showGating);
    if (showGating) {
      if (gSlider && document.activeElement !== gSlider) {
        gSlider.value = String(eff.gating_index);
      }
      const gValEl = document.getElementById("instGatingVal");
      if (gValEl) gValEl.textContent = Number(eff.gating_index).toFixed(2);
      const gTransEl = document.getElementById("instGatingTransfer");
      if (gTransEl) {
        gTransEl.textContent = `+${attr.gated_transfer_to_o.toFixed(2)} transferred to Orwell`;
      }
    }

    const mathTbody = document.getElementById("instMathTbody");
    if (mathTbody) {
      mathTbody.innerHTML = `
        <tr><td>1. Clause Weight (&tau;=${attr.tier_multiplier.toFixed(2)}, s=${fmtSigned(attr.effect_scale, 2)})</td><td class="pole-o">${fmtSigned(attr.raw_o)}</td><td class="pole-d">${fmtSigned(attr.raw_d)}</td><td class="pole-a">${fmtSigned(attr.raw_a)}</td></tr>
        <tr><td>2. Time Decay (d=${attr.temporal_discount_factor.toFixed(2)})</td><td class="pole-o">${fmtSigned(attr.timed_o)}</td><td class="pole-d">${fmtSigned(attr.timed_d)}</td><td class="pole-a">${fmtSigned(attr.timed_a)}</td></tr>
        <tr><td>3. Gating Transfer (+${attr.gated_transfer_to_o.toFixed(3)}&rarr;O)</td><td class="pole-o">${fmtSigned(attr.eff_o)}</td><td class="pole-d">${fmtSigned(attr.eff_d)}</td><td class="pole-a">${fmtSigned(attr.eff_a)}</td></tr>
        <tr><td>4. Cross-Effects (C)</td><td class="pole-o">${fmtSigned(attr.coupling_o)}</td><td class="pole-d">${fmtSigned(attr.coupling_d)}</td><td class="pole-a">${fmtSigned(attr.coupling_a)}</td></tr>
        <tr style="font-weight:700; color:var(--text);"><td>Net Shift (&Delta;p)</td><td class="pole-o">${fmtSigned(attr.net_o)}</td><td class="pole-d">${fmtSigned(attr.net_d)}</td><td class="pole-a">${fmtSigned(attr.net_a)}</td></tr>
      `;
    }
  }

  function populateProfileGroupButtons() {
    if (!els.profileGroupButtons || !state.profiles.length) return;
    const groupOrder = ["All"];
    for (const p of state.profiles) {
      if (p.group && !groupOrder.includes(p.group)) groupOrder.push(p.group);
    }
    els.profileGroupButtons.innerHTML = groupOrder
      .map((g) => {
        const count =
          g === "All" ? state.profiles.length : state.profiles.filter((p) => p.group === g).length;
        return `<button type="button" class="pill ${g === state.profileGroup ? "active" : ""}" data-pgroup="${escapeHtml(g)}">${escapeHtml(g)} (${count})</button>`;
      })
      .join("");
    els.profileGroupButtons.querySelectorAll("[data-pgroup]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.profileGroup = btn.getAttribute("data-pgroup");
        renderPlayers();
      });
    });
  }

  function ensureProfilesLoaded() {
    if (state.profilesLoaded) return Promise.resolve();
    if (state.profilesPromise) return state.profilesPromise;

    state.profilesPromise = fetch("./profiles.json")
      .then((res) => (res && res.ok ? res.json() : null))
      .catch(() => null)
      .then((profData) => {
        const list =
          (profData && Array.isArray(profData.profiles) ? profData.profiles : null) ||
          (state.bundle && Array.isArray(state.bundle.profiles) ? state.bundle.profiles : []);
        state.profiles = list;
        state.profilesLoaded = true;
        if (!state.selectedProfileId && list.length) {
          state.selectedProfileId = list[0].id;
        }
        const countStr = String(list.length || (state.bundle && state.bundle.profile_count) || 0);
        if (els.topProfileCount) els.topProfileCount.textContent = countStr;
        if (els.profileCountBadge) els.profileCountBadge.textContent = countStr;
        if (els.profilesNote) {
          els.profilesNote.textContent =
            (profData && profData.profiles_note) ||
            state.profilesNoteText ||
            "";
        }
        populateProfileGroupButtons();
      });

    return state.profilesPromise;
  }

  function renderPlayers() {
    if (!els.playersList || !els.playerDetail) return;
    if (!state.profilesLoaded) {
      els.playersList.innerHTML =
        '<div style="color:var(--muted); font-size:0.84rem; padding:12px;">Loading verified profiles...</div>';
      return;
    }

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
                  <div class="player-sub">${escapeHtml(p.group)} &middot; ${escapeHtml(p.role || "")}</div>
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
              ${srcLink ? ` &middot; ${srcLink}` : ""}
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
        ? `<button type="button" class="btn primary" id="filterByActorBtn">View ${matchCount} matching ${matchCount === 1 ? "law" : "laws"} in Explorer &rarr;</button>`
        : `<button type="button" class="btn" id="filterByActorBtn">Search ${escapeHtml(token)} in Explorer (0 matches) &rarr;</button>`;

    els.playerDetail.innerHTML = `
      <div class="player-header">
        <div>
          <strong style="color:var(--text); font-size:1.05rem;">${escapeHtml(activeProfile.name)}</strong>
          <div class="player-sub">${escapeHtml(activeProfile.role || "")}${roleSourceLink}</div>
        </div>
        <span class="badge">${escapeHtml(activeProfile.group)} &middot; ${escapeHtml(activeProfile.type)}</span>
      </div>
      <p style="margin:10px 0 6px; font-size:0.86rem; color:var(--text);">${escapeHtml(activeProfile.summary || "")}</p>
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
        if (els.searchInput) els.searchInput.value = token;
        const qLower = token.trim().toLowerCase();
        const firstMatch = state.records.find((r) =>
          `${r.title} ${r.actors.join(" ")} ${r.section_or_quote}`.toLowerCase().includes(qLower)
        );
        if (firstMatch) state.selectedId = firstMatch.id;
        setView("explorer");
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  }

  function buildLiveVerdict(portfolio, activeCount, lens, zooOffState) {
    const f = portfolio.final;
    const r = portfolio.ratchet;
    const sliceName =
      state.jurisdictionSlice === "ALL"
        ? "global policy and tech releases"
        : state.jurisdictionSlice === "US-FED"
          ? "US federal policy"
          : state.jurisdictionSlice === "US-STATES"
            ? "US state legislation"
            : state.jurisdictionSlice === "EU"
              ? "European Union regulation"
              : state.jurisdictionSlice === "INTL"
                ? "UK & international policy"
                : "open tech & silicon releases";

    const agencyPct = r ? Math.round(r.capacity_c * 100) : 100;
    const cBarPct = r ? Math.round(r.c_bar * 100) : 35;

    if (r && r.cliff_active && zooOffState) {
      const dJump = ((f.p_doom - zooOffState.p_doom) * 100).toFixed(1);
      return `In ${sliceName} (${activeCount} events), human agency falls to ${agencyPct}% (below the ${cBarPct}% Zoo Cliff), spilling +${dJump} pts from Control straight into Doom (${fmtPct(f.p_doom)}).`;
    }
    if (f.p_abundance >= f.p_orwell && f.p_abundance >= f.p_doom && f.p_abundance >= f.p_stasis) {
      return `Across ${activeCount} ${sliceName}, open weights and hardware lift Abundance to ${fmtPct(f.p_abundance)} while keeping human agency strong at ${agencyPct}%.`;
    }
    if (r && r.capacity_c < r.c_bar) {
      return `Across ${activeCount} ${sliceName}, policy leans ${fmtPct(f.p_orwell)} toward Control and human agency is only ${agencyPct}% — flip Simulate Zoo Cliff to watch the spillover.`;
    }
    return `Across ${activeCount} ${sliceName}, laws lean ${fmtPct(f.p_orwell)} toward Control — while global open-weight models still hold human agency safely at ${agencyPct}%.`;
  }

  function render() {
    if (!state.bundle) return;
    const lens = currentLens();
    const isLab = state.labMode;
    const options = {
      assumeEnacted: state.assumeEnacted,
      enableCoupling: state.enableCoupling,
      ratchetEnabled: state.ratchetEnabled,
    };
    const active = activeRecords();
    const portfolio = Engine.projectPortfolio(active, lens, options);
    const attrById = new Map(portfolio.attributions.map((a) => [a.id, a]));

    const f = portfolio.final;
    const p0 = portfolio.prior;
    const r = portfolio.ratchet;
    const zooOffState =
      r && r.cliff_active
        ? Engine.computeSimplex(r.raw_w_o, r.raw_w_d, r.raw_w_a, lens)
        : null;

    if (els.appShell) {
      els.appShell.setAttribute("data-mode", isLab ? "lab" : "plain");
      els.appShell.setAttribute("data-jur", state.jurisdictionSlice);
      els.appShell.setAttribute("data-lens", state.activeLensId);
      els.appShell.setAttribute("data-p-orwell", f.p_orwell.toFixed(6));
      els.appShell.setAttribute("data-p-doom", f.p_doom.toFixed(6));
      els.appShell.setAttribute("data-p-abundance", f.p_abundance.toFixed(6));
      els.appShell.setAttribute("data-p-stasis", f.p_stasis.toFixed(6));
      els.appShell.setAttribute("data-capacity-c", r ? r.capacity_c.toFixed(6) : "1.000000");
      els.appShell.setAttribute("data-zoo-enabled", r && r.enabled ? "true" : "false");
      els.appShell.setAttribute("data-zoo-breach", r && r.cliff_active ? "true" : "false");
      els.appShell.setAttribute("data-phi-zoo", r ? r.phi_zoo.toFixed(6) : "0.000000");
      els.appShell.setAttribute("data-active-count", String(active.length));
      els.appShell.setAttribute("data-bundle-sha256", state.bundle.dataset_sha256 || "");
    }

    // Machine-readable snapshot for automated agents inspecting live DOM state
    window.TRIAD_STATE = Object.freeze({
      dataset_sha256: state.bundle.dataset_sha256,
      mode: isLab ? "lab" : "plain",
      jurisdiction: state.jurisdictionSlice,
      lens: state.activeLensId,
      active_count: active.length,
      final: f,
      prior: p0,
      ratchet: r,
    });

    document.querySelectorAll("[data-mode-btn]").forEach((btn) => {
      const activeMode = btn.getAttribute("data-mode-btn") === (isLab ? "lab" : "plain");
      btn.classList.toggle("active", activeMode);
      btn.setAttribute("aria-pressed", activeMode ? "true" : "false");
    });

    const showTelemetry = isLab || state.telemetryOpen;
    setHidden(els.telemetryDrawer, !showTelemetry);
    if (els.telemetryToggleBtn) {
      els.telemetryToggleBtn.setAttribute("aria-expanded", showTelemetry ? "true" : "false");
    }
    if (els.telemetryToggleLabel) {
      els.telemetryToggleLabel.textContent = showTelemetry ? "Hide physics readout" : "Physics readout";
    }
    if (els.legendStartLabel) els.legendStartLabel.textContent = isLab ? "R\u2080 Prior" : "Start";
    if (els.legendNowLabel) els.legendNowLabel.textContent = isLab ? "Now" : "Today";
    if (els.stageTitle) {
      els.stageTitle.textContent = isLab ? "Potential Terrain & Direction" : "The Future Gravity Map";
    }
    if (els.stageSub) {
      els.stageSub.textContent = isLab
        ? "4-stage deterministic simplex projection · Drag to orbit · Click any node to inspect"
        : "Open tech climbs the green ridge toward Abundance; centralized restrictions pull down into Control & Doom.";
    }
    if (els.nameO) els.nameO.textContent = isLab ? "p(Orwell)" : "Orwell";
    if (els.nameD) els.nameD.textContent = isLab ? "p(doom)" : "Doom";
    if (els.nameA) els.nameA.textContent = isLab ? "p(Abundance)" : "Abundance";
    if (els.nameS) els.nameS.textContent = isLab ? "p(Stasis)" : "Stasis";

    if (els.liveVerdict) {
      els.liveVerdict.textContent = buildLiveVerdict(portfolio, active.length, lens, zooOffState);
    }

    renderHorizonMeter(f, p0);
    renderGlobalSensitivity(active, attrById, lens);

    if (els.valO) els.valO.textContent = fmtPct(f.p_orwell);
    if (els.valD) els.valD.textContent = fmtPct(f.p_doom);
    if (els.valA) els.valA.textContent = fmtPct(f.p_abundance);
    if (els.valS) els.valS.textContent = fmtPct(f.p_stasis);
    if (els.deltaO) els.deltaO.textContent = fmtDeltaPts(f.p_orwell, p0.p_orwell);
    if (els.deltaD) els.deltaD.textContent = fmtDeltaPts(f.p_doom, p0.p_doom);
    if (els.deltaA) els.deltaA.textContent = fmtDeltaPts(f.p_abundance, p0.p_abundance);

    if (els.cumO) {
      if (isLab) {
        els.cumO.textContent = zooOffState
          ? `${fmtDeltaPts(f.p_orwell, zooOffState.p_orwell)} p(zoo) · W ${fmtSigned(f.cumulative_w_o, 2)}`
          : `Net W ${fmtSigned(f.cumulative_w_o, 2)} · prior ${fmtPct(p0.p_orwell)}`;
      } else {
        els.cumO.textContent = zooOffState
          ? `${fmtDeltaPts(f.p_orwell, zooOffState.p_orwell)} redirected by Zoo Cliff into Doom`
          : "Surveillance, licensing gates & compliance leverage";
      }
    }
    if (els.cumD) {
      if (isLab) {
        els.cumD.textContent = zooOffState
          ? `${fmtDeltaPts(f.p_doom, zooOffState.p_doom)} p(zoo) · W ${fmtSigned(f.cumulative_w_d, 2)}`
          : `Net W ${fmtSigned(f.cumulative_w_d, 2)} · prior ${fmtPct(p0.p_doom)}`;
      } else {
        els.cumD.textContent = zooOffState
          ? `${fmtDeltaPts(f.p_doom, zooOffState.p_doom)} spilled over from Zoo Cliff breach`
          : "Irreversible loss of human control or systemic failure";
      }
    }
    if (els.cumA) {
      if (isLab) {
        els.cumA.textContent = zooOffState
          ? `${fmtDeltaPts(f.p_abundance, zooOffState.p_abundance)} p(zoo) · W ${fmtSigned(f.cumulative_w_a, 2)}`
          : `Net W ${fmtSigned(f.cumulative_w_a, 2)} · prior ${fmtPct(p0.p_abundance)}`;
      } else {
        els.cumA.textContent = zooOffState
          ? `${fmtDeltaPts(f.p_abundance, zooOffState.p_abundance)} held back by low human agency`
          : "Broad material & cognitive surplus with freedom intact";
      }
    }
    if (els.dominantBadge) {
      els.dominantBadge.textContent =
        r && r.cliff_active
          ? isLab
            ? "p(zoo) Breach"
            : "Zoo Cliff Active"
          : `Leaning ${f.dominant_pole}`;
    }
    if (els.activeCount) {
      els.activeCount.textContent = isLab
        ? `${active.length} active · prior ${fmtPct(p0.p_stasis)}`
        : `Based on ${active.length} active real-world events`;
    }

    document.querySelectorAll(".horizon-stat.doom, .outcome-row.doom").forEach((el) => {
      el.classList.toggle("zoo-breach-stat", Boolean(r && r.cliff_active));
    });

    if (els.lensLabel) {
      els.lensLabel.textContent = `${isLab ? "Lens" : "Perspective"}: ${lens.name}${state.jurisdictionSlice !== "ALL" ? ` · ${state.jurisdictionSlice}` : ""}`;
    }
    if (els.lensDesc) els.lensDesc.textContent = lens.description || "";

    if (els.lensButtons) {
      els.lensButtons.querySelectorAll("button").forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-lens") === state.activeLensId);
      });
    }
    if (els.jurButtons) {
      els.jurButtons.querySelectorAll("[data-jur]").forEach((b) => {
        b.classList.toggle("active", b.getAttribute("data-jur") === state.jurisdictionSlice);
      });
    }
    document.querySelectorAll("[data-spotlight]").forEach((b) => {
      const sp = b.getAttribute("data-spotlight");
      const match =
        (sp === "global" && state.jurisdictionSlice === "ALL" && !state.ratchetEnabled) ||
        (sp === "us-zoo" && state.jurisdictionSlice === "US-FED" && state.ratchetEnabled) ||
        (sp === "open-tech" && state.jurisdictionSlice === "GLOBAL");
      b.classList.toggle("active", match);
    });
    document.querySelectorAll("[data-filter]").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-filter") === state.filterMode);
    });

    syncWorkspaceDom();
    syncInspectorDrawerDom();
    syncUrlParams();
    renderSimplex(portfolio, lens);
    renderTimeline(portfolio);
    renderLedger(lens, options, attrById);
    renderInspector(lens, options, attrById);
    const mathDetails = document.getElementById("instMathDetails");
    if (mathDetails && isLab) mathDetails.open = true;
    if (state.activeView === "players") {
      renderPlayers();
    }
  }

  function isEditableTarget(target) {
    if (!target || !target.tagName) return false;
    const tag = target.tagName.toUpperCase();
    if (tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) return true;
    if (tag === "INPUT") {
      const type = String(target.type || "").toLowerCase();
      return type !== "checkbox" && type !== "button";
    }
    return false;
  }

  function wireControls() {
    window.addEventListener("resize", () => {
      syncInspectorDrawerDom();
      if (landscape3d && latestLandscapeContext && state.visualMode !== "2d") {
        landscape3d.render(latestLandscapeContext);
      }
    });
    document.querySelectorAll("[data-mode-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextLab = btn.getAttribute("data-mode-btn") === "lab";
        state.labMode = nextLab;
        state.telemetryOpen = nextLab;
        const mathDetails = document.getElementById("instMathDetails");
        if (mathDetails) mathDetails.open = nextLab;
        render();
      });
    });
    if (els.telemetryToggleBtn) {
      els.telemetryToggleBtn.addEventListener("click", () => {
        if (state.labMode) {
          state.labMode = false;
          state.telemetryOpen = false;
        } else {
          state.telemetryOpen = !state.telemetryOpen;
        }
        render();
      });
    }
    document.querySelectorAll("[data-viz-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.visualMode = btn.getAttribute("data-viz-mode") === "2d" ? "2d" : "3d";
        render();
      });
    });
    if (els.resetCamBtn) {
      els.resetCamBtn.addEventListener("click", () => {
        if (landscape3d) landscape3d.resetCamera();
      });
    }
    document.querySelectorAll("[data-view-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setView(btn.getAttribute("data-view-tab"));
      });
    });

    const setRatchet = (nextVal) => {
      state.ratchetEnabled = Boolean(nextVal);
      if (els.toggleRatchet) els.toggleRatchet.checked = state.ratchetEnabled;
      render();
    };

    document.querySelectorAll("[data-spotlight]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sp = btn.getAttribute("data-spotlight");
        state.activeLensId = "balanced";
        state.halfLifeOverride = null;
        state.betaOverride = null;
        state.includeSignals = true;
        state.enableCoupling = true;
        state.assumeEnacted = false;
        if (els.toggleSignals) els.toggleSignals.checked = true;
        if (els.toggleCoupling) els.toggleCoupling.checked = true;
        if (els.toggleAssumeEnacted) els.toggleAssumeEnacted.checked = false;
        if (sp === "us-zoo") {
          state.jurisdictionSlice = "US-FED";
          setRatchet(true);
        } else if (sp === "open-tech") {
          state.jurisdictionSlice = "GLOBAL";
          setRatchet(false);
        } else {
          state.jurisdictionSlice = "ALL";
          setRatchet(false);
        }
      });
    });

    if (els.brandHomeLink) {
      els.brandHomeLink.addEventListener("click", (ev) => {
        if (state.activeView !== "explorer") {
          ev.preventDefault();
          setView("explorer");
        }
      });
    }

    if (els.backToExplorerBtn) {
      els.backToExplorerBtn.addEventListener("click", () => {
        setView("explorer");
      });
    }

    if (els.assumptionsToggleBtn) {
      els.assumptionsToggleBtn.addEventListener("click", () => {
        setAssumptionsOpen(!state.assumptionsOpen);
      });
    }

    if (els.closeInspectorBtn) {
      els.closeInspectorBtn.addEventListener("click", () => {
        closeInspectorDrawer();
      });
    }
    if (els.inspectorBackdrop) {
      els.inspectorBackdrop.addEventListener("click", () => {
        closeInspectorDrawer();
      });
    }

    if (els.toggleSignals) {
      els.toggleSignals.addEventListener("change", () => {
        state.includeSignals = els.toggleSignals.checked;
        render();
      });
    }
    if (els.toggleCoupling) {
      els.toggleCoupling.addEventListener("change", () => {
        state.enableCoupling = els.toggleCoupling.checked;
        render();
      });
    }
    if (els.toggleAssumeEnacted) {
      els.toggleAssumeEnacted.addEventListener("change", () => {
        state.assumeEnacted = els.toggleAssumeEnacted.checked;
        render();
      });
    }
    if (els.toggleRatchet) {
      els.toggleRatchet.addEventListener("change", () => {
        setRatchet(els.toggleRatchet.checked);
      });
    }
    if (els.zooOverlayBtn) {
      els.zooOverlayBtn.addEventListener("click", () => {
        setRatchet(!state.ratchetEnabled);
      });
    }
    if (els.vizZooBtn) {
      els.vizZooBtn.addEventListener("click", () => {
        setRatchet(!state.ratchetEnabled);
      });
    }
    if (els.capRatchetQuickBtn) {
      els.capRatchetQuickBtn.addEventListener("click", () => {
        setRatchet(!state.ratchetEnabled);
      });
    }
    if (els.jumpUsCliffBtn) {
      els.jumpUsCliffBtn.addEventListener("click", () => {
        state.jurisdictionSlice = "US-FED";
        setRatchet(true);
      });
    }
    if (els.halfLifeSlider) {
      els.halfLifeSlider.addEventListener("input", () => {
        state.halfLifeOverride = Number(els.halfLifeSlider.value);
        render();
      });
    }
    if (els.betaSlider) {
      els.betaSlider.addEventListener("input", () => {
        state.betaOverride = Number(els.betaSlider.value);
        render();
      });
    }
    if (els.searchInput) {
      els.searchInput.addEventListener("input", () => {
        state.searchQuery = els.searchInput.value;
        render();
      });
    }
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
          els.shareViewBtn.textContent = "Copied \u2713";
        } catch (_e) {
          els.shareViewBtn.textContent = "URL Ready \u2713";
        }
        setTimeout(() => {
          els.shareViewBtn.textContent = "Share";
        }, 1800);
      });
    }
    if (els.clearFilterBtn) {
      els.clearFilterBtn.addEventListener("click", () => {
        state.searchQuery = "";
        state.jurisdictionSlice = "ALL";
        state.filterMode = "all";
        if (els.searchInput) els.searchInput.value = "";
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

    if (els.resetAllBtn) {
      els.resetAllBtn.addEventListener("click", () => {
        state.activeLensId = "balanced";
        state.jurisdictionSlice = "ALL";
        state.sortMode = "newest";
        state.halfLifeOverride = null;
        state.betaOverride = null;
        state.includeSignals = true;
        state.enableCoupling = true;
        state.assumeEnacted = false;
        state.ratchetEnabled = false;
        state.filterMode = "all";
        state.searchQuery = "";
        state.customParamRaw = null;
        state.overrides.clear();
        state.simulateDelayIds.clear();
        state.renderedInspectorId = null;
        state.enabledIds = defaultEnabledIds(state.records);
        if (els.searchInput) els.searchInput.value = "";
        if (els.sortSelect) els.sortSelect.value = "newest";
        if (els.toggleSignals) els.toggleSignals.checked = true;
        if (els.toggleCoupling) els.toggleCoupling.checked = true;
        if (els.toggleAssumeEnacted) els.toggleAssumeEnacted.checked = false;
        if (els.toggleRatchet) els.toggleRatchet.checked = false;
        render();
      });
    }

    // Add Signal JSONL modal
    if (els.openScoutBtn) {
      els.openScoutBtn.addEventListener("click", () => {
        els.scoutModal.classList.add("open");
        els.scoutStatus.textContent = "";
      });
    }
    if (els.closeScoutBtn) {
      els.closeScoutBtn.addEventListener("click", () => {
        els.scoutModal.classList.remove("open");
      });
    }
    if (els.scoutModal) {
      els.scoutModal.addEventListener("click", (ev) => {
        if (ev.target === els.scoutModal) els.scoutModal.classList.remove("open");
      });
    }

    // Keyboard ergonomics: Escape closes modal -> drawer -> assumptions; Up/Down steps stream
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        if (els.scoutModal && els.scoutModal.classList.contains("open")) {
          els.scoutModal.classList.remove("open");
          return;
        }
        if (state.inspectorDrawerOpen) {
          closeInspectorDrawer();
          return;
        }
        if (state.assumptionsOpen) {
          setAssumptionsOpen(false);
        }
        return;
      }

      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
        if (state.activeView !== "explorer") return;
        if (els.scoutModal && els.scoutModal.classList.contains("open")) return;
        if (isEditableTarget(document.activeElement)) return;
        const ids = state.visibleRecordIds;
        if (!ids.length) return;
        ev.preventDefault();
        const curIdx = ids.indexOf(state.selectedId);
        const delta = ev.key === "ArrowDown" ? 1 : -1;
        const nextIdx =
          curIdx === -1
            ? 0
            : Math.max(0, Math.min(ids.length - 1, curIdx + delta));
        selectInstrument(ids[nextIdx], { openDrawer: false, scrollRow: true });
      }
    });

    if (els.ingestScoutBtn) {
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
              actors: Array.isArray(obj.actors) ? obj.actors.map(String) : ["Unspecified"],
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
        if (state.activeView !== "explorer") {
          setView("explorer");
        }
        render();
      });
    }
  }

  async function init() {
    wireControls();
    setAssumptionsOpen(false);

    const dataRes = await fetch("./data.json");
    if (!dataRes.ok) throw new Error(`Failed to load ./data.json (${dataRes.status})`);
    const bundle = await dataRes.json();

    state.bundle = bundle;
    state.lenses = bundle.lenses;
    state.records = bundle.records;
    state.profilesNoteText = bundle.profiles_note || "";
    state.enabledIds = defaultEnabledIds(bundle.records);
    state.selectedId = bundle.records.length ? bundle.records[bundle.records.length - 1].id : null;

    const shortHash = `sha256: ${bundle.dataset_sha256.slice(0, 12)}`;
    if (els.datasetDigest) els.datasetDigest.textContent = shortHash;
    if (els.footerDigest) els.footerDigest.textContent = shortHash;
    if (els.mastheadProof) {
      els.mastheadProof.textContent = `${bundle.record_count} primary-sourced laws, dockets, open-weight releases & signals · Deterministic Python\u2194JS math · Zero LLM-as-judge`;
    }
    const initialProfCount = String(
      bundle.profile_count || (Array.isArray(bundle.profiles) ? bundle.profiles.length : 0)
    );
    if (els.topProfileCount) els.topProfileCount.textContent = initialProfCount;
    if (els.profileCountBadge) els.profileCountBadge.textContent = initialProfCount;
    if (els.profilesNote) els.profilesNote.textContent = state.profilesNoteText;

    if (els.lensButtons) {
      const shortLensLabel = (l) => {
        if (l.id === "balanced") return "Balanced";
        if (l.id === "sovereignty") return "Sovereignty";
        if (l.id === "catastrophic_risk" || l.id === "safety_first") return "Safety-First";
        return l.name;
      };
      els.lensButtons.innerHTML = state.lenses
        .map(
          (l) =>
            `<button type="button" class="pill" data-lens="${escapeHtml(l.id)}" title="${escapeHtml(l.name)}">${escapeHtml(shortLensLabel(l))}</button>`
        )
        .join("");
      els.lensButtons.querySelectorAll("[data-lens]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.activeLensId = btn.getAttribute("data-lens");
          state.halfLifeOverride = null;
          state.betaOverride = null;
          render();
        });
      });
    }

    applyUrlParams();
    render();

    // Lazy-load ./profiles.json immediately if starting in Players view, else during browser idle
    if (state.activeView === "players") {
      await ensureProfilesLoaded();
      renderPlayers();
    } else {
      const scheduleIdle =
        typeof window.requestIdleCallback === "function"
          ? window.requestIdleCallback
          : (cb) => setTimeout(cb, 120);
      scheduleIdle(() => {
        ensureProfilesLoaded();
      });
    }
  }

  init().catch((err) => {
    if (els.inspectorBody) {
      els.inspectorBody.innerHTML = `<div class="error-msg">Initialization error: ${escapeHtml(err.message)}</div>`;
    }
  });
})();
