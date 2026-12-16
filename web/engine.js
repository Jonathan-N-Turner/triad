/**
 * Pure JavaScript mirror of engine/math_core.py.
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
    mandatory_id_kyc: [0.38, -0.04, -0.18],
    central_licensing_gate: [0.42, -0.08, -0.24],
    open_weight_restriction: [0.34, -0.06, -0.32],
    open_weight_release: [-0.28, 0.06, 0.36],
    compute_reporting_threshold: [0.18, -0.05, -0.06],
    state_patchwork_preemption: [0.08, 0.02, 0.16],
    energy_permitting_expansion: [-0.04, 0.0, 0.34],
    conditional_benefit_gating: [0.4, 0.0, -0.25],
    safety_eval_transparency: [0.04, -0.08, 0.0],
    local_hardware_capability: [-0.3, 0.04, 0.38],
    export_compute_control: [0.22, -0.06, -0.16],
    liability_safe_harbor: [-0.18, 0.04, 0.26],
    anti_surveillance_sovereignty: [-0.32, 0.02, 0.18],
  });

  const SIMPLEX_DAMPENING_CAP = 3.2;

  const TIER_MULTIPLIERS = Object.freeze({
    enacted_law: 1.0,
    executive_action: 0.75,
    technical_release: 0.65,
    proposed_bill: 0.45,
    actor_signal: 0.25,
  });

  function clamp(value, lo, hi) {
    return Math.max(lo, Math.min(hi, Number(value)));
  }

  // Code-unit order, matching Python's default str sort. localeCompare follows
  // locale collation and disagrees when ids mix digits and underscores.
  function cmpOrdinal(left, right) {
    if (left < right) return -1;
    if (left > right) return 1;
    return 0;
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
      sumO += weights[0];
      sumD += weights[1];
      if (weights[2] >= 0.0) {
        sumAPos += weights[2];
      } else {
        sumANeg += weights[2];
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

    for (const inst of ordered) {
      const attr = scoreInstrument(inst, lens, options);
      attributions.push(attr);
      cumO += attr.net_o;
      cumD += attr.net_d;
      cumA += attr.net_a;
      const state = computeSimplex(cumO, cumD, cumA, lens);
      trajectory.push({ date: inst.date, instrument_id: inst.id, state });
    }

    return {
      lens_id: lens.id,
      prior,
      final: trajectory.length ? trajectory[trajectory.length - 1].state : prior,
      attributions,
      trajectory,
    };
  }

  return {
    MECHANISM_BASE_WEIGHTS,
    SIMPLEX_DAMPENING_CAP,
    TIER_MULTIPLIERS,
    temporalDiscount,
    scoreInstrument,
    computeSimplex,
    projectPortfolio,
  };
});
