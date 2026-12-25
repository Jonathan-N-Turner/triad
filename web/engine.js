/**
 * Pure JavaScript mirror of engine/math_core.py + shared UI vocabulary/helpers.
 * Verified for floating-point parity (<1e-9) against Python in CI via tests/test_js_python_parity.py.
 * Works in both browser (window.TriadEngine) and Node.js (module.exports).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TriadEngine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const MECHANISM_BASE_WEIGHTS = Object.freeze({
    mandatory_id_kyc: [0.44, -0.03, -0.16],
    central_licensing_gate: [0.46, -0.08, -0.24],
    open_weight_restriction: [0.34, -0.06, -0.32],
    open_weight_release: [-0.12, 0.06, 0.24],
    compute_reporting_threshold: [0.18, -0.05, -0.06],
    state_patchwork_preemption: [0.08, 0.02, 0.16],
    energy_permitting_expansion: [-0.04, 0.0, 0.34],
    conditional_benefit_gating: [0.4, 0.0, -0.25],
    safety_eval_transparency: [0.04, -0.08, 0.0],
    local_hardware_capability: [-0.12, 0.03, 0.26],
    export_compute_control: [0.22, -0.06, -0.16],
    liability_safe_harbor: [-0.18, 0.04, 0.26],
    anti_surveillance_sovereignty: [-0.32, 0.02, 0.18],
    autonomous_frontier_capability: [-0.04, 0.3, 0.2],
    frontier_compute_monoculture: [0.28, 0.24, -0.14],
    fiscal_tax_base_untethering: [0.32, 0.06, -0.18],
    human_review_erosion_rsi: [0.1, 0.36, -0.12],
  });

  // Mechanisms feeding the Stage 4.5 Capacity Index. Anything absent here is "neutral".
  const MECHANISM_CAPACITY_ROLES = Object.freeze({
    open_weight_release: "sovereignty_plus",
    local_hardware_capability: "sovereignty_plus",
    anti_surveillance_sovereignty: "sovereignty_plus",
    safety_eval_transparency: "sovereignty_plus",
    conditional_benefit_gating: "erosion_minus",
    fiscal_tax_base_untethering: "erosion_minus",
    frontier_compute_monoculture: "erosion_minus",
    central_licensing_gate: "erosion_minus",
    human_review_erosion_rsi: "erosion_minus",
  });

  // Used for any ratchet field a lens leaves out. Same defaults as LensConfig in math_core.py.
  const RATCHET_DEFAULTS = Object.freeze({
    ratchet_enabled: false,
    c_bar: 0.35,
    ratchet_kappa: 0.45,
    ratchet_eta: 0.65,
    ratchet_tau: 0.08,
    capacity_k: 1.25,
    capacity_m0: 0.35,
  });

  const SIMPLEX_DAMPENING_CAP = 2.6;

  const TIER_MULTIPLIERS = Object.freeze({
    enacted_law: 1.0,
    executive_action: 0.75,
    technical_release: 0.55,
    proposed_bill: 0.45,
    actor_signal: 0.14,
  });

  const TIER_LABELS = Object.freeze({
    enacted_law: "Enacted Law",
    executive_action: "Executive Action",
    technical_release: "Tech Release",
    proposed_bill: "Proposed Bill",
    actor_signal: "Public Signal",
  });

  const STATUS_LABELS = Object.freeze({
    active: "Active",
    superseded: "Superseded",
    vetoed: "Vetoed",
    benchmark: "Stress Benchmark",
  });

  const MECHANISM_LABELS = Object.freeze({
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
    autonomous_frontier_capability: "Autonomous Frontier Capability",
    frontier_compute_monoculture: "Frontier Compute Monoculture",
    fiscal_tax_base_untethering: "Fiscal Tax-Base Untethering",
    human_review_erosion_rsi: "Human Review Erosion (RSI)",
  });

  function clamp(value, lo, hi) {
    return Math.max(lo, Math.min(hi, Number(value)));
  }

  // Code-unit order, matching Python's default str sort.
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

  function fmtPct(v) {
    return `${(Number(v) * 100).toFixed(1)}%`;
  }

  function fmtSigned(v, digits = 3) {
    return `${Number(v) >= 0 ? "+" : ""}${Number(v).toFixed(digits)}`;
  }

  function isDefaultActiveRecord(rec) {
    const status = rec.status || "active";
    return status === "active" && rec.notes !== "opt_in_benchmark";
  }

  function classifyJurisdictionGroup(jur) {
    const j = String(jur || "").toUpperCase();
    if (j === "US-FED") return "US-FED";
    if (j.startsWith("US-")) return "US-STATES";
    if (j === "EU") return "EU";
    if (j === "GLOBAL") return "GLOBAL";
    return "INTL";
  }

  function temporalDiscount(horizonYears, halfLifeYears, reliability) {
    if (halfLifeYears <= 0) throw new Error("half_life_years must be > 0");
    if (reliability <= 0 || reliability > 1) throw new Error("reliability must be in (0, 1]");
    const t = Math.max(0.0, Number(horizonYears));
    return Number(reliability) * Math.pow(2.0, -t / Number(halfLifeYears));
  }

  function classifyLean(wO, wD, wA, margin = 0.04) {
    const pairs = [
      ["Orwell", wO],
      ["Doom", wD],
      ["Abundance", wA],
    ];
    pairs.sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : cmpOrdinal(a[0], b[0])));
    if (pairs[0][1] <= margin || pairs[0][1] - pairs[1][1] < margin) {
      return "Balanced";
    }
    return pairs[0][0];
  }

  function scoreInstrument(instrument, lens, options = {}) {
    const assumeEnacted = Boolean(options.assumeEnacted);
    const enableCoupling = options.enableCoupling !== false;

    if (!(instrument.tier in TIER_MULTIPLIERS)) {
      throw new Error(`Unknown evidence tier '${instrument.tier}'`);
    }
    const g = Number(instrument.gating_index);
    if (Number.isNaN(g) || g < 0.0 || g > 1.0) {
      throw new Error("gating_index must be in [0.0, 1.0]");
    }
    const reliability = Number(instrument.delivery_reliability);
    if (Number.isNaN(reliability) || reliability <= 0.0 || reliability > 1.0) {
      throw new Error("delivery_reliability must be in (0.0, 1.0]");
    }
    const effScale =
      instrument.effect_scale === undefined || instrument.effect_scale === null
        ? 1.0
        : Number(instrument.effect_scale);
    if (Number.isNaN(effScale) || effScale < -1.0 || effScale > 1.0) {
      throw new Error("effect_scale must be in [-1.0, 1.0]");
    }

    const tierMult =
      assumeEnacted && instrument.tier === "proposed_bill"
        ? 1.0
        : TIER_MULTIPLIERS[instrument.tier];

    let sumO = 0.0;
    let sumD = 0.0;
    let sumAPos = 0.0;
    let sumANeg = 0.0;
    for (const code of instrument.mechanisms) {
      const weights = MECHANISM_BASE_WEIGHTS[code];
      if (!weights) throw new Error(`Unknown mechanism code '${code}'`);
      const eso = effScale * weights[0];
      const esd = effScale * weights[1];
      const esa = effScale * weights[2];
      sumO += eso;
      sumD += esd;
      if (esa >= 0.0) {
        sumAPos += esa;
      } else {
        sumANeg += esa;
      }
    }

    // Step 1: Raw saturated clause attribution (decompose promised Abundance vs immediate drag).
    const rawO = Math.tanh(tierMult * lens.scale_orwell * sumO);
    const rawD = Math.tanh(tierMult * lens.scale_doom * sumD);
    const rawAPos = Math.tanh(tierMult * lens.scale_abundance * sumAPos);
    const rawANeg = Math.tanh(tierMult * lens.scale_abundance * sumANeg);
    const rawA = clamp(rawAPos + rawANeg, -1.0, 1.0);

    // Step 2: Asymmetric temporal discounting (promised surplus decays; control/drag hits Day 1).
    const dTime = temporalDiscount(
      instrument.horizon_years,
      lens.half_life_years,
      reliability
    );
    const timedO = rawO;
    const timedD = rawD < 0.0 ? rawD * reliability : rawD;
    const timedAPos = rawAPos * dTime;
    const timedA = clamp(timedAPos + rawANeg, -1.0, 1.0);

    // Step 3: Gated-Abundance transfer (conditionality / social-credit penalty on promised surplus).
    let gatedTransfer = 0.0;
    let effO = timedO;
    let effA = timedA;
    if (timedAPos > 0.0 && g > 0.0) {
      gatedTransfer = timedAPos * g;
      effA = clamp(timedAPos * (1.0 - g) + rawANeg, -1.0, 1.0);
      effO = clamp(timedO + lens.gated_transfer_beta * gatedTransfer, -1.0, 1.0);
    }
    const effD = timedD;

    // Step 4: Second-order coupling matrix C (optional toggle).
    let coupO = 0.0;
    let coupD = 0.0;
    let coupA = 0.0;
    if (enableCoupling) {
      coupO = lens.coupling_oo * effO + lens.coupling_od * effD + lens.coupling_oa * effA;
      coupD = lens.coupling_do * effO + lens.coupling_dd * effD + lens.coupling_da * effA;
      coupA = lens.coupling_ao * effO + lens.coupling_ad * effD + lens.coupling_aa * effA;
    }

    const netO = clamp(effO + coupO, -1.0, 1.0);
    const netD = clamp(effD + coupD, -1.0, 1.0);
    const netA = clamp(effA + coupA, -1.0, 1.0);

    return {
      id: instrument.id,
      date: instrument.date,
      tier: instrument.tier,
      tier_multiplier: tierMult,
      effect_scale: effScale,
      raw_o: rawO,
      raw_d: rawD,
      raw_a: rawA,
      raw_a_pos: rawAPos,
      temporal_discount_factor: dTime,
      timed_o: timedO,
      timed_d: timedD,
      timed_a: timedA,
      gated_transfer_to_o: lens.gated_transfer_beta * gatedTransfer,
      eff_o: effO,
      eff_d: effD,
      eff_a: effA,
      coupling_o: coupO,
      coupling_d: coupD,
      coupling_a: coupA,
      net_o: netO,
      net_d: netD,
      net_a: netA,
      dominant_lean: classifyLean(netO, netD, netA),
    };
  }

  function computeSimplex(cumO, cumD, cumA, lens) {
    const pSum =
      lens.prior_orwell + lens.prior_doom + lens.prior_abundance + lens.prior_stasis;
    const p0O = lens.prior_orwell / pSum;
    const p0D = lens.prior_doom / pSum;
    const p0A = lens.prior_abundance / pSum;
    const p0S = lens.prior_stasis / pSum;

    // Direction-preserving radial vector dampening keeps probabilities well-calibrated at any ledger size.
    const r = Math.sqrt(cumO * cumO + cumD * cumD + cumA * cumA);
    const scale = r > 1e-12 ? (SIMPLEX_DAMPENING_CAP * Math.tanh(r / SIMPLEX_DAMPENING_CAP)) / r : 1.0;

    const gain = lens.log_odds_gain;
    const zO = Math.log(p0O) + gain * cumO * scale;
    const zD = Math.log(p0D) + gain * cumD * scale;
    const zA = Math.log(p0A) + gain * cumA * scale;
    const zS = Math.log(p0S);

    const m = Math.max(zO, zD, zA, zS);
    const eO = Math.exp(zO - m);
    const eD = Math.exp(zD - m);
    const eA = Math.exp(zA - m);
    const eS = Math.exp(zS - m);
    const denom = eO + eD + eA + eS;

    const pO = eO / denom;
    const pD = eD / denom;
    const pA = eA / denom;
    const pS = eS / denom;

    const triDenom = Math.max(1e-12, pO + pD + pA);
    const tO = pO / triDenom;
    const tD = pD / triDenom;
    const tA = pA / triDenom;

    const poles = [
      ["Orwell", pO],
      ["Doom", pD],
      ["Abundance", pA],
    ];
    poles.sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : cmpOrdinal(a[0], b[0])));
    const dominant = poles[0][1] - poles[1][1] < 0.02 ? "Balanced" : poles[0][0];

    return {
      p_orwell: pO,
      p_doom: pD,
      p_abundance: pA,
      p_stasis: pS,
      ternary_o: tO,
      ternary_d: tD,
      ternary_a: tA,
      cumulative_w_o: cumO,
      cumulative_w_d: cumD,
      cumulative_w_a: cumA,
      dominant_pole: dominant,
    };
  }

  // Overflow-safe 1 / (1 + exp(-x)); mirrors _logistic in math_core.py.
  function logistic(x) {
    if (x >= 0.0) return 1.0 / (1.0 + Math.exp(-x));
    const e = Math.exp(x);
    return e / (1.0 + e);
  }

  function ratchetParams(lens) {
    const out = {};
    for (const key of Object.keys(RATCHET_DEFAULTS)) {
      const value = lens[key];
      out[key] = value === undefined || value === null ? RATCHET_DEFAULTS[key] : value;
    }
    if (!(out.c_bar >= 0.05 && out.c_bar <= 0.95)) throw new Error("c_bar must be in [0.05, 0.95]");
    if (!(out.ratchet_kappa >= 0.0 && out.ratchet_kappa <= 2.0)) {
      throw new Error("ratchet_kappa must be in [0.0, 2.0]");
    }
    if (!(out.ratchet_eta >= 0.0 && out.ratchet_eta <= 1.0)) {
      throw new Error("ratchet_eta must be in [0.0, 1.0]");
    }
    if (!(out.ratchet_tau > 0.0)) throw new Error("ratchet_tau must be > 0.0");
    if (!(out.capacity_k > 0.0)) throw new Error("capacity_k must be > 0.0");
    return out;
  }

  // One instrument's non-negative Capacity Index contributions. See capacity_contribution in math_core.py.
  function capacityContribution(instrument, lens, options = {}) {
    const tierMult =
      Boolean(options.assumeEnacted) && instrument.tier === "proposed_bill"
        ? 1.0
        : TIER_MULTIPLIERS[instrument.tier];
    const effScale =
      instrument.effect_scale === undefined || instrument.effect_scale === null
        ? 1.0
        : Number(instrument.effect_scale);
    const dTime = temporalDiscount(
      instrument.horizon_years,
      lens.half_life_years,
      Number(instrument.delivery_reliability)
    );
    let sPlus = 0.0;
    let eMinus = 0.0;
    for (const code of instrument.mechanisms) {
      const role = MECHANISM_CAPACITY_ROLES[code];
      if (!role) continue;
      const weights = MECHANISM_BASE_WEIGHTS[code];
      if (role === "sovereignty_plus") {
        if (effScale > 0.0) {
          const gain =
            tierMult *
            effScale *
            (lens.scale_orwell * Math.max(0.0, -weights[0]) +
              lens.scale_doom * Math.max(0.0, -weights[1]) +
              0.5 * lens.scale_abundance * Math.max(0.0, weights[2]));
          sPlus += gain * dTime;
        }
      } else {
        const pressure =
          tierMult * effScale * (lens.scale_orwell * weights[0] + lens.scale_doom * weights[1]);
        eMinus += Math.max(0.0, pressure);
      }
    }
    return { s_plus: sPlus, e_minus: eMinus };
  }

  // Stage 4.5: capacity index, smooth cliff gate, hysteresis damping, and Orwell->Doom spillover.
  function computeRatchet(cumO, cumD, cumA, sPlus, eMinus, lens, options = {}) {
    const p = ratchetParams(lens);
    const enabled =
      options.ratchetEnabled === undefined || options.ratchetEnabled === null
        ? Boolean(p.ratchet_enabled)
        : Boolean(options.ratchetEnabled);
    const capacity = logistic(-p.capacity_k * (eMinus - sPlus - p.capacity_m0));
    const phi = logistic((p.c_bar - capacity) / p.ratchet_tau);
    const spill = enabled ? p.ratchet_kappa * Math.max(0.0, cumO) * phi : 0.0;
    const appliedO = enabled ? cumO - 0.35 * spill : cumO;
    const appliedD = enabled ? cumD + spill : cumD;
    const appliedA = enabled
      ? cumA - p.ratchet_eta * phi * (Math.max(0.0, cumA) + 0.35 * Math.max(0.0, cumO))
      : cumA;
    return {
      enabled,
      sovereignty_plus: sPlus,
      erosion_minus: eMinus,
      capacity_c: capacity,
      c_bar: p.c_bar,
      phi_zoo: phi,
      cliff_active: enabled && capacity < p.c_bar,
      raw_w_o: cumO,
      raw_w_d: cumD,
      raw_w_a: cumA,
      applied_w_o: appliedO,
      applied_w_d: appliedD,
      applied_w_a: appliedA,
    };
  }

  /**
   * Score a ledger. options: { assumeEnacted, enableCoupling, ratchetEnabled }.
   * ratchetEnabled overrides lens.ratchet_enabled when set. log_odds_sum holds the applied weights
   * behind probs; log_odds_sum_raw holds them before the ratchet (identical when it is off).
   */
  function projectPortfolio(instruments, lens, options = {}) {
    const ordered = [...instruments].sort((a, b) =>
      a.date !== b.date ? cmpOrdinal(a.date, b.date) : cmpOrdinal(a.id, b.id)
    );
    const prior = computeSimplex(0.0, 0.0, 0.0, lens);
    const attributions = [];
    const trajectory = [];
    let cumO = 0.0;
    let cumD = 0.0;
    let cumA = 0.0;
    let sPlus = 0.0;
    let eMinus = 0.0;
    let ratchet = computeRatchet(0.0, 0.0, 0.0, 0.0, 0.0, lens, options);

    for (const inst of ordered) {
      const attr = scoreInstrument(inst, lens, options);
      attributions.push(attr);
      cumO += attr.net_o;
      cumD += attr.net_d;
      cumA += attr.net_a;
      const cap = capacityContribution(inst, lens, options);
      sPlus += cap.s_plus;
      eMinus += cap.e_minus;
      ratchet = computeRatchet(cumO, cumD, cumA, sPlus, eMinus, lens, options);
      const state = computeSimplex(
        ratchet.applied_w_o,
        ratchet.applied_w_d,
        ratchet.applied_w_a,
        lens
      );
      trajectory.push({
        date: inst.date,
        instrument_id: inst.id,
        state,
        capacity_c: ratchet.capacity_c,
        cliff_active: ratchet.cliff_active,
      });
    }

    const final = trajectory.length ? trajectory[trajectory.length - 1].state : prior;
    return {
      lens_id: lens.id,
      prior,
      final,
      attributions,
      trajectory,
      ratchet,
      probs: {
        orwell: final.p_orwell,
        doom: final.p_doom,
        abundance: final.p_abundance,
        stasis: final.p_stasis,
      },
      capacity_C: ratchet.capacity_c,
      cliff_active: ratchet.cliff_active,
      log_odds_sum: { o: ratchet.applied_w_o, d: ratchet.applied_w_d, a: ratchet.applied_w_a },
      log_odds_sum_raw: { o: ratchet.raw_w_o, d: ratchet.raw_w_d, a: ratchet.raw_w_a },
      delta_pts: {
        orwell: 100.0 * (final.p_orwell - prior.p_orwell),
        doom: 100.0 * (final.p_doom - prior.p_doom),
        abundance: 100.0 * (final.p_abundance - prior.p_abundance),
        stasis: 100.0 * (final.p_stasis - prior.p_stasis),
      },
    };
  }

  const SQRT3_HALF = Math.sqrt(3.0) * 0.5;
  const WELL_A_AMP = 0.78;
  const WELL_A_VAR = 0.72;
  const WELL_O_AMP = 0.58;
  const WELL_O_VAR = 0.88;
  const WELL_D_AMP = 1.65;
  const WELL_D_RAD = 0.44;
  const WELL_D_POW = 2.2;

  function ternaryToUV(tO, tD, tA) {
    return {
      u: SQRT3_HALF * (tD - tO),
      v: tA - 0.5 * (tO + tD),
    };
  }

  function potentialElevation(tO, tD, tA) {
    const { u, v } = ternaryToUV(tO, tD, tA);
    const dA2 = u * u + (v - 1.0) * (v - 1.0);
    const dO2 = (u + SQRT3_HALF) * (u + SQRT3_HALF) + (v + 0.5) * (v + 0.5);
    const dD2 = (u - SQRT3_HALF) * (u - SQRT3_HALF) + (v + 0.5) * (v + 0.5);
    const dD = Math.sqrt(dD2);

    const zA = WELL_A_AMP * Math.exp(-dA2 / WELL_A_VAR);
    const zO = -WELL_O_AMP * Math.exp(-dO2 / WELL_O_VAR);
    const zD = -WELL_D_AMP / (1.0 + Math.pow(dD / WELL_D_RAD, WELL_D_POW));
    return zA + zO + zD;
  }

  function potentialGradientUV(tO, tD, tA) {
    const { u, v } = ternaryToUV(tO, tD, tA);
    const duA = u;
    const dvA = v - 1.0;
    const zA = WELL_A_AMP * Math.exp(-(duA * duA + dvA * dvA) / WELL_A_VAR);
    const coeffA = (-2.0 / WELL_A_VAR) * zA;

    const duO = u + SQRT3_HALF;
    const dvO = v + 0.5;
    const zO = -WELL_O_AMP * Math.exp(-(duO * duO + dvO * dvO) / WELL_O_VAR);
    const coeffO = (-2.0 / WELL_O_VAR) * zO;

    const duD = u - SQRT3_HALF;
    const dvD = v + 0.5;
    const dD = Math.sqrt(duD * duD + dvD * dvD);
    let coeffD = 0.0;
    if (dD > 1e-12) {
      const q = dD / WELL_D_RAD;
      const qp = Math.pow(q, WELL_D_POW);
      const dzDd =
        (WELL_D_AMP * WELL_D_POW * Math.pow(q, WELL_D_POW - 1.0)) /
        (WELL_D_RAD * (1.0 + qp) * (1.0 + qp));
      coeffD = dzDd / dD;
    }

    return {
      gu: coeffA * duA + coeffO * duO + coeffD * duD,
      gv: coeffA * dvA + coeffO * dvO + coeffD * dvD,
    };
  }

  function localFieldMetrics(state, lens, options = {}) {
    const enableCoupling = options.enableCoupling !== undefined ? Boolean(options.enableCoupling) : true;
    const w = [state.cumulative_w_o, state.cumulative_w_d, state.cumulative_w_a];
    const r2 = w[0] * w[0] + w[1] * w[1] + w[2] * w[2];
    const r = Math.sqrt(r2);
    const gain = lens.log_odds_gain;

    let alpha = 1.0;
    let gamma = 0.0;
    if (r > 1e-12) {
      const uCap = r / SIMPLEX_DAMPENING_CAP;
      const th = Math.tanh(uCap);
      alpha = (SIMPLEX_DAMPENING_CAP * th) / r;
      const sech2 = 1.0 - th * th;
      gamma = (sech2 - alpha) / r2;
    }

    const dMat = [0, 1, 2].map((k) =>
      [0, 1, 2].map((j) => gain * ((k === j ? alpha : 0.0) + gamma * w[k] * w[j]))
    );
    const probs = [state.p_orwell, state.p_doom, state.p_abundance];
    const sMat = [0, 1, 2].map((i) =>
      [0, 1, 2].map((k) => probs[i] * ((i === k ? 1.0 : 0.0) - probs[k]))
    );
    const jMat = [0, 1, 2].map((i) =>
      [0, 1, 2].map((j) => sMat[i][0] * dMat[0][j] + sMat[i][1] * dMat[1][j] + sMat[i][2] * dMat[2][j])
    );

    let frob2 = 0.0;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        frob2 += jMat[i][j] * jMat[i][j];
      }
    }

    const stepScale = 100.0 * 0.25;
    const leveragePts = stepScale * Math.sqrt(frob2 / 3.0);
    const marginalOPts = stepScale * jMat[0][0];
    const marginalDPts = stepScale * jMat[1][1];
    const marginalAPts = stepScale * jMat[2][2];

    const elev = potentialElevation(state.ternary_o, state.ternary_d, state.ternary_a);
    const { u, v } = ternaryToUV(state.ternary_o, state.ternary_d, state.ternary_a);
    const dD = Math.sqrt((u - SQRT3_HALF) * (u - SQRT3_HALF) + (v + 0.5) * (v + 0.5));
    const q = dD / WELL_D_RAD;
    const qp = Math.pow(q, WELL_D_POW);
    const doomPull = 1.0 / (1.0 + qp);
    const doomRimSlope =
      dD > 1e-12
        ? (WELL_D_AMP * WELL_D_POW * Math.pow(q, WELL_D_POW - 1.0)) /
          (WELL_D_RAD * (1.0 + qp) * (1.0 + qp))
        : 0.0;

    const couplingShear = enableCoupling ? lens.coupling_od * state.p_doom : 0.0;

    let regime = "Contested Saddle";
    if (state.p_doom >= 0.32) regime = "Doom Rim — Steep Gravity Pull";
    else if (state.p_doom >= 0.16) regime = "Elevated Doom Rim Tension";
    else if (state.p_orwell >= 0.40) regime = "Technocratic Trough (Orwell)";
    else if (state.p_abundance >= 0.55) regime = "Abundance Ridge — Within Grasp";
    else if (state.p_abundance >= 0.38 && state.p_abundance > state.p_orwell + 0.05) {
      regime = "Climbing Toward Abundance";
    }

    return {
      elevation: elev,
      doom_well_pull: doomPull,
      doom_rim_slope: doomRimSlope,
      leverage_pts: leveragePts,
      marginal_o_pts: marginalOPts,
      marginal_d_pts: marginalDPts,
      marginal_a_pts: marginalAPts,
      coupling_shear_to_orwell: couplingShear,
      regime_label: regime,
    };
  }

  return {
    MECHANISM_BASE_WEIGHTS,
    MECHANISM_CAPACITY_ROLES,
    RATCHET_DEFAULTS,
    SIMPLEX_DAMPENING_CAP,
    TIER_MULTIPLIERS,
    TIER_LABELS,
    STATUS_LABELS,
    MECHANISM_LABELS,
    cmpOrdinal,
    escapeHtml,
    safeUrl,
    fmtPct,
    fmtSigned,
    isDefaultActiveRecord,
    classifyJurisdictionGroup,
    temporalDiscount,
    scoreInstrument,
    computeSimplex,
    capacityContribution,
    computeRatchet,
    projectPortfolio,
    ternaryToUV,
    potentialElevation,
    potentialGradientUV,
    localFieldMetrics,
  };
});
