"""Pure-stdlib deterministic math core for Triad: p(Orwell) / p(doom) / p(Abundance).

Pipeline per instrument (all steps exposed transparently in AttributionOutput):
  1. Signed clause attribution from closed 15-mechanism vocabulary (scaled by effect_scale
     for repeals/postponements, decomposed into promised Abundance vs immediate drag,
     and saturated via tanh).
  2. Asymmetric temporal horizon discounting (immediate control bears full weight;
     promised future surplus decays as r * 2^(-T / H)).
  3. Gated-Abundance transfer (citizen/end-user conditionality above baseline
     reduces effective Abundance by (1 - g) and transfers beta * g * w_A_pos into Orwell).
  4. Toggleable second-order coupling matrix C over [O, D, A].
  5. Radially damped log-odds softmax projection onto the 4-pole simplex
     (Orwell, Doom, Abundance, Stasis).

Zero third-party dependencies — guaranteed bit-exact parity with web/engine.js.
"""

from __future__ import annotations

import math
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal

LeanLiteral = Literal["Orwell", "Doom", "Abundance", "Balanced"]

# (w_O, w_D, w_A) base loadings per verifiable mechanism code.
MECHANISM_BASE_WEIGHTS: dict[str, tuple[float, float, float]] = {
    "mandatory_id_kyc": (0.44, -0.03, -0.16),
    "central_licensing_gate": (0.46, -0.08, -0.24),
    "open_weight_restriction": (0.34, -0.06, -0.32),
    "open_weight_release": (-0.12, 0.06, 0.24),
    "compute_reporting_threshold": (0.18, -0.05, -0.06),
    "state_patchwork_preemption": (0.08, 0.02, 0.16),
    "energy_permitting_expansion": (-0.04, 0.00, 0.34),
    "conditional_benefit_gating": (0.40, 0.00, -0.25),
    "safety_eval_transparency": (0.04, -0.08, 0.00),
    "local_hardware_capability": (-0.12, 0.03, 0.26),
    "export_compute_control": (0.22, -0.06, -0.16),
    "liability_safe_harbor": (-0.18, 0.04, 0.26),
    "anti_surveillance_sovereignty": (-0.32, 0.02, 0.18),
    "autonomous_frontier_capability": (-0.04, 0.30, 0.20),
    "frontier_compute_monoculture": (0.28, 0.24, -0.14),
}

# Direction-preserving radial log-odds cap preventing probability collapse as ledgers grow.
SIMPLEX_DAMPENING_CAP: float = 2.6

TIER_MULTIPLIERS: dict[str, float] = {
    "enacted_law": 1.00,
    "executive_action": 0.75,
    "technical_release": 0.55,
    "proposed_bill": 0.45,
    "actor_signal": 0.25,
}


def _clamp(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, float(value)))


@dataclass(frozen=True)
class LensConfig:
    """Transparent worldview prior, temporal horizon, and 3x3 coupling matrix."""

    id: str = "balanced"
    name: str = "Balanced"
    prior_orwell: float = 0.25
    prior_doom: float = 0.15
    prior_abundance: float = 0.30
    prior_stasis: float = 0.30
    half_life_years: float = 5.0
    gated_transfer_beta: float = 0.85
    scale_orwell: float = 1.0
    scale_doom: float = 1.0
    scale_abundance: float = 1.0
    # Coupling rows: [O_from_O, O_from_D, O_from_A], [D_from_O, ...], [A_from_O, ...]
    coupling_oo: float = 0.0
    coupling_od: float = 0.15
    coupling_oa: float = 0.0
    coupling_do: float = 0.08
    coupling_dd: float = 0.0
    coupling_da: float = 0.0
    coupling_ao: float = -0.25
    coupling_ad: float = -0.20
    coupling_aa: float = 0.0
    log_odds_gain: float = 1.15

    def __post_init__(self) -> None:
        if self.half_life_years <= 0.0:
            raise ValueError("half_life_years must be > 0.0")
        if self.gated_transfer_beta < 0.0:
            raise ValueError("gated_transfer_beta must be >= 0.0")
        if self.log_odds_gain <= 0.0:
            raise ValueError("log_odds_gain must be > 0.0")
        for label, p in (
            ("prior_orwell", self.prior_orwell),
            ("prior_doom", self.prior_doom),
            ("prior_abundance", self.prior_abundance),
            ("prior_stasis", self.prior_stasis),
        ):
            if not 0.0 < p < 1.0:
                raise ValueError(f"{label} must be in (0.0, 1.0)")


DEFAULT_LENS = LensConfig()


@dataclass(frozen=True)
class InstrumentInput:
    """Pure-stdlib input struct for scoring one instrument or actor signal."""

    id: str
    date: str
    tier: str
    mechanisms: tuple[str, ...]
    horizon_years: float = 0.0
    gating_index: float = 0.0
    delivery_reliability: float = 0.85
    effect_scale: float = 1.0


@dataclass(frozen=True)
class AttributionOutput:
    """Full step-by-step transparent math output for a single instrument."""

    id: str
    date: str
    tier: str
    tier_multiplier: float
    effect_scale: float
    # Step 1: raw saturated clause sum
    raw_o: float
    raw_d: float
    raw_a: float
    raw_a_pos: float
    # Step 2: after asymmetric temporal discounting
    temporal_discount_factor: float
    timed_o: float
    timed_d: float
    timed_a: float
    # Step 3: after Gated-Abundance transfer (conditionality / social-credit penalty)
    gated_transfer_to_o: float
    eff_o: float
    eff_d: float
    eff_a: float
    # Step 4: coupling delta + net attribution vector
    coupling_o: float
    coupling_d: float
    coupling_a: float
    net_o: float
    net_d: float
    net_a: float
    dominant_lean: LeanLiteral


@dataclass(frozen=True)
class SimplexState:
    """4-pole probability mass state plus 3-pole ternary barycentric coordinates."""

    p_orwell: float
    p_doom: float
    p_abundance: float
    p_stasis: float
    # Renormalized 3-pole shares over (p_orwell + p_doom + p_abundance)
    ternary_o: float
    ternary_d: float
    ternary_a: float
    cumulative_w_o: float
    cumulative_w_d: float
    cumulative_w_a: float
    dominant_pole: LeanLiteral


@dataclass(frozen=True)
class TrajectoryPoint:
    """Cumulative simplex state at a specific date after applying instruments up to that point."""

    date: str
    instrument_id: str
    state: SimplexState


@dataclass(frozen=True)
class PortfolioOutput:
    """Complete scored output for a set of active instruments under a worldview lens."""

    lens_id: str
    prior: SimplexState
    final: SimplexState
    attributions: tuple[AttributionOutput, ...]
    trajectory: tuple[TrajectoryPoint, ...]


def temporal_discount(horizon_years: float, half_life_years: float, reliability: float) -> float:
    """Compute asymmetric delivery discount factor ``r * 2^(-T / H)`` in ``(0, 1]``."""
    if half_life_years <= 0.0:
        raise ValueError("half_life_years must be > 0.0")
    if not 0.0 < reliability <= 1.0:
        raise ValueError("reliability must be in (0.0, 1.0]")
    t = max(0.0, float(horizon_years))
    return float(reliability * (2.0 ** (-t / half_life_years)))


def _classify_lean(w_o: float, w_d: float, w_a: float, *, margin: float = 0.04) -> LeanLiteral:
    # Classify which pole receives the strongest positive shift (tie-safe).
    pairs = [("Orwell", w_o), ("Doom", w_d), ("Abundance", w_a)]
    pairs.sort(key=lambda item: (-item[1], item[0]))
    top_name, top_val = pairs[0]
    second_val = pairs[1][1]
    if top_val <= margin or (top_val - second_val) < margin:
        return "Balanced"
    if top_name == "Orwell":
        return "Orwell"
    if top_name == "Doom":
        return "Doom"
    return "Abundance"


def score_instrument(
    instrument: InstrumentInput,
    lens: LensConfig = DEFAULT_LENS,
    *,
    assume_enacted: bool = False,
    enable_coupling: bool = True,
) -> AttributionOutput:
    """Deterministically compute the 4-stage attribution math for one instrument."""
    if instrument.tier not in TIER_MULTIPLIERS:
        raise ValueError(f"Unknown evidence tier '{instrument.tier}'")
    if not 0.0 <= instrument.gating_index <= 1.0:
        raise ValueError("gating_index must be in [0.0, 1.0]")
    if not 0.0 < instrument.delivery_reliability <= 1.0:
        raise ValueError("delivery_reliability must be in (0.0, 1.0]")
    if not -1.0 <= instrument.effect_scale <= 1.0:
        raise ValueError("effect_scale must be in [-1.0, 1.0]")

    tier_mult = (
        1.0
        if (assume_enacted and instrument.tier == "proposed_bill")
        else TIER_MULTIPLIERS[instrument.tier]
    )
    eff_scale = float(instrument.effect_scale)

    sum_o = 0.0
    sum_d = 0.0
    sum_a_pos = 0.0
    sum_a_neg = 0.0
    for code in instrument.mechanisms:
        if code not in MECHANISM_BASE_WEIGHTS:
            raise ValueError(f"Unknown mechanism code '{code}'")
        bo, bd, ba = MECHANISM_BASE_WEIGHTS[code]
        eso = eff_scale * bo
        esd = eff_scale * bd
        esa = eff_scale * ba
        sum_o += eso
        sum_d += esd
        if esa >= 0.0:
            sum_a_pos += esa
        else:
            sum_a_neg += esa

    # Step 1: Raw saturated clause attribution (decompose promised Abundance vs immediate drag).
    raw_o = math.tanh(tier_mult * lens.scale_orwell * sum_o)
    raw_d = math.tanh(tier_mult * lens.scale_doom * sum_d)
    raw_a_pos = math.tanh(tier_mult * lens.scale_abundance * sum_a_pos)
    raw_a_neg = math.tanh(tier_mult * lens.scale_abundance * sum_a_neg)
    raw_a = _clamp(raw_a_pos + raw_a_neg, -1.0, 1.0)

    # Step 2: Asymmetric temporal discounting.
    # Immediate control and Abundance restrictions take effect at t=0; promised future Abundance decays by T and r.
    d_time = temporal_discount(
        instrument.horizon_years,
        lens.half_life_years,
        instrument.delivery_reliability,
    )
    timed_o = raw_o
    timed_d = raw_d * instrument.delivery_reliability if raw_d < 0.0 else raw_d
    timed_a_pos = raw_a_pos * d_time
    timed_a = _clamp(timed_a_pos + raw_a_neg, -1.0, 1.0)

    # Step 3: Gated-Abundance transfer (conditionality / social-credit penalty on promised surplus).
    g = float(instrument.gating_index)
    if timed_a_pos > 0.0 and g > 0.0:
        gated_transfer = timed_a_pos * g
        eff_a = _clamp(timed_a_pos * (1.0 - g) + raw_a_neg, -1.0, 1.0)
        eff_o = _clamp(timed_o + lens.gated_transfer_beta * gated_transfer, -1.0, 1.0)
    else:
        gated_transfer = 0.0
        eff_a = timed_a
        eff_o = timed_o
    eff_d = timed_d

    # Step 4: Second-order coupling matrix C (optional toggle).
    if enable_coupling:
        coup_o = lens.coupling_oo * eff_o + lens.coupling_od * eff_d + lens.coupling_oa * eff_a
        coup_d = lens.coupling_do * eff_o + lens.coupling_dd * eff_d + lens.coupling_da * eff_a
        coup_a = lens.coupling_ao * eff_o + lens.coupling_ad * eff_d + lens.coupling_aa * eff_a
    else:
        coup_o = 0.0
        coup_d = 0.0
        coup_a = 0.0

    net_o = _clamp(eff_o + coup_o, -1.0, 1.0)
    net_d = _clamp(eff_d + coup_d, -1.0, 1.0)
    net_a = _clamp(eff_a + coup_a, -1.0, 1.0)

    return AttributionOutput(
        id=instrument.id,
        date=instrument.date,
        tier=instrument.tier,
        tier_multiplier=tier_mult,
        effect_scale=eff_scale,
        raw_o=raw_o,
        raw_d=raw_d,
        raw_a=raw_a,
        raw_a_pos=raw_a_pos,
        temporal_discount_factor=d_time,
        timed_o=timed_o,
        timed_d=timed_d,
        timed_a=timed_a,
        gated_transfer_to_o=lens.gated_transfer_beta * gated_transfer,
        eff_o=eff_o,
        eff_d=eff_d,
        eff_a=eff_a,
        coupling_o=coup_o,
        coupling_d=coup_d,
        coupling_a=coup_a,
        net_o=net_o,
        net_d=net_d,
        net_a=net_a,
        dominant_lean=_classify_lean(net_o, net_d, net_a),
    )


def compute_simplex(
    cum_o: float,
    cum_d: float,
    cum_a: float,
    lens: LensConfig = DEFAULT_LENS,
) -> SimplexState:
    """Project cumulative signed shifts onto the 4-pole simplex via damped log-odds softmax."""
    p_sum = lens.prior_orwell + lens.prior_doom + lens.prior_abundance + lens.prior_stasis
    p0_o = lens.prior_orwell / p_sum
    p0_d = lens.prior_doom / p_sum
    p0_a = lens.prior_abundance / p_sum
    p0_s = lens.prior_stasis / p_sum

    # Direction-preserving radial vector dampening keeps probabilities calibrated at any ledger size.
    r = math.sqrt(cum_o * cum_o + cum_d * cum_d + cum_a * cum_a)
    scale = (SIMPLEX_DAMPENING_CAP * math.tanh(r / SIMPLEX_DAMPENING_CAP) / r) if r > 1e-12 else 1.0

    gain = lens.log_odds_gain
    z_o = math.log(p0_o) + gain * cum_o * scale
    z_d = math.log(p0_d) + gain * cum_d * scale
    z_a = math.log(p0_a) + gain * cum_a * scale
    z_s = math.log(p0_s)

    m = max(z_o, z_d, z_a, z_s)
    e_o = math.exp(z_o - m)
    e_d = math.exp(z_d - m)
    e_a = math.exp(z_a - m)
    e_s = math.exp(z_s - m)
    denom = e_o + e_d + e_a + e_s

    p_o = e_o / denom
    p_d = e_d / denom
    p_a = e_a / denom
    p_s = e_s / denom

    tri_denom = max(1e-12, p_o + p_d + p_a)
    t_o = p_o / tri_denom
    t_d = p_d / tri_denom
    t_a = p_a / tri_denom

    # Dominant pole among the 3 primary poles.
    poles = [("Orwell", p_o), ("Doom", p_d), ("Abundance", p_a)]
    poles.sort(key=lambda item: (-item[1], item[0]))
    dom_name, dom_val = poles[0]
    sec_val = poles[1][1]
    dominant: LeanLiteral
    if (dom_val - sec_val) < 0.02:
        dominant = "Balanced"
    elif dom_name == "Orwell":
        dominant = "Orwell"
    elif dom_name == "Doom":
        dominant = "Doom"
    else:
        dominant = "Abundance"

    return SimplexState(
        p_orwell=p_o,
        p_doom=p_d,
        p_abundance=p_a,
        p_stasis=p_s,
        ternary_o=t_o,
        ternary_d=t_d,
        ternary_a=t_a,
        cumulative_w_o=cum_o,
        cumulative_w_d=cum_d,
        cumulative_w_a=cum_a,
        dominant_pole=dominant,
    )


def project_portfolio(
    instruments: Sequence[InstrumentInput],
    lens: LensConfig = DEFAULT_LENS,
    *,
    assume_enacted: bool = False,
    enable_coupling: bool = True,
) -> PortfolioOutput:
    """Score all active instruments chronologically and compute cumulative simplex trajectory."""
    ordered = sorted(instruments, key=lambda item: (item.date, item.id))
    prior = compute_simplex(0.0, 0.0, 0.0, lens)

    attributions: list[AttributionOutput] = []
    trajectory: list[TrajectoryPoint] = []
    cum_o = 0.0
    cum_d = 0.0
    cum_a = 0.0

    for inst in ordered:
        attr = score_instrument(
            inst,
            lens=lens,
            assume_enacted=assume_enacted,
            enable_coupling=enable_coupling,
        )
        attributions.append(attr)
        cum_o += attr.net_o
        cum_d += attr.net_d
        cum_a += attr.net_a
        state = compute_simplex(cum_o, cum_d, cum_a, lens)
        trajectory.append(TrajectoryPoint(date=inst.date, instrument_id=inst.id, state=state))

    final_state = trajectory[-1].state if trajectory else prior
    return PortfolioOutput(
        lens_id=lens.id,
        prior=prior,
        final=final_state,
        attributions=tuple(attributions),
        trajectory=tuple(trajectory),
    )
