"""Pure-stdlib deterministic math core for Triad: p(Orwell) / p(doom) / p(Abundance).

Pipeline per instrument (all steps exposed transparently in AttributionOutput):
  1. Signed clause attribution from closed 17-mechanism vocabulary (scaled by effect_scale
     for repeals/postponements, decomposed into promised Abundance vs immediate drag,
     and saturated via tanh).
  2. Asymmetric temporal horizon discounting (immediate control bears full weight;
     promised future surplus decays as r * 2^(-T / H)).
  3. Gated-Abundance transfer (citizen/end-user conditionality above baseline
     reduces effective Abundance by (1 - g) and transfers beta * g * w_A_pos into Orwell).
  4. Toggleable second-order coupling matrix C over [O, D, A].
  4.5 Toggleable Zoo-Cliff Ratchet (portfolio level, OFF by default): a Capacity Index C is
     accumulated from verifiable sovereignty and erosion mechanisms; as C falls through c_bar the
     gate phi_zoo damps cumulative Abundance (eta) and spills cumulative Orwell into Doom (kappa).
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
    "fiscal_tax_base_untethering": (0.32, 0.06, -0.18),
    "human_review_erosion_rsi": (0.10, 0.36, -0.12),
}

CapacityRole = Literal["sovereignty_plus", "erosion_minus", "neutral"]

# Mechanisms feeding the Stage 4.5 Capacity Index. Anything absent here is "neutral".
MECHANISM_CAPACITY_ROLES: dict[str, CapacityRole] = {
    "open_weight_release": "sovereignty_plus",
    "local_hardware_capability": "sovereignty_plus",
    "anti_surveillance_sovereignty": "sovereignty_plus",
    "safety_eval_transparency": "sovereignty_plus",
    "conditional_benefit_gating": "erosion_minus",
    "fiscal_tax_base_untethering": "erosion_minus",
    "frontier_compute_monoculture": "erosion_minus",
    "central_licensing_gate": "erosion_minus",
    "human_review_erosion_rsi": "erosion_minus",
}

# Direction-preserving radial log-odds cap preventing probability collapse as ledgers grow.
SIMPLEX_DAMPENING_CAP: float = 2.6

TIER_MULTIPLIERS: dict[str, float] = {
    "enacted_law": 1.00,
    "executive_action": 0.75,
    "technical_release": 0.55,
    "proposed_bill": 0.45,
    "actor_signal": 0.14,
}


def _clamp(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, float(value)))


def _logistic(x: float) -> float:
    # Overflow-safe 1 / (1 + exp(-x)); mirrored branch-for-branch in web/engine.js.
    if x >= 0.0:
        return 1.0 / (1.0 + math.exp(-x))
    e = math.exp(x)
    return e / (1.0 + e)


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
    # Stage 4.5 Zoo-Cliff Ratchet (OFF by default for exact legacy parity).
    ratchet_enabled: bool = False
    c_bar: float = 0.35
    ratchet_kappa: float = 0.45
    ratchet_eta: float = 0.65
    ratchet_tau: float = 0.08
    capacity_k: float = 1.25
    capacity_m0: float = 0.35

    def __post_init__(self) -> None:
        if self.half_life_years <= 0.0:
            raise ValueError("half_life_years must be > 0.0")
        if self.gated_transfer_beta < 0.0:
            raise ValueError("gated_transfer_beta must be >= 0.0")
        if self.log_odds_gain <= 0.0:
            raise ValueError("log_odds_gain must be > 0.0")
        if not 0.05 <= self.c_bar <= 0.95:
            raise ValueError("c_bar must be in [0.05, 0.95]")
        if not 0.0 <= self.ratchet_kappa <= 2.0:
            raise ValueError("ratchet_kappa must be in [0.0, 2.0]")
        if not 0.0 <= self.ratchet_eta <= 1.0:
            raise ValueError("ratchet_eta must be in [0.0, 1.0]")
        if not self.ratchet_tau > 0.0:
            raise ValueError("ratchet_tau must be > 0.0")
        if not self.capacity_k > 0.0:
            raise ValueError("capacity_k must be > 0.0")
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
    capacity_c: float
    cliff_active: bool


@dataclass(frozen=True)
class RatchetState:
    """Stage 4.5 Capacity Index, cliff gate, and pre/post-ratchet cumulative weights."""

    enabled: bool
    sovereignty_plus: float
    erosion_minus: float
    capacity_c: float
    c_bar: float
    # Smooth gate in (0, 1). Reported even when disabled, but only applied when enabled.
    phi_zoo: float
    # True only when the ratchet is enabled AND capacity_c < c_bar.
    cliff_active: bool
    raw_w_o: float
    raw_w_d: float
    raw_w_a: float
    applied_w_o: float
    applied_w_d: float
    applied_w_a: float


@dataclass(frozen=True)
class PortfolioOutput:
    """Complete scored output for a set of active instruments under a worldview lens."""

    lens_id: str
    prior: SimplexState
    final: SimplexState
    attributions: tuple[AttributionOutput, ...]
    trajectory: tuple[TrajectoryPoint, ...]
    ratchet: RatchetState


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


def capacity_contribution(
    instrument: InstrumentInput,
    lens: LensConfig = DEFAULT_LENS,
    *,
    assume_enacted: bool = False,
) -> tuple[float, float]:
    """Return one instrument's non-negative (S_plus, E_minus) Capacity Index contributions.

    Erosion mechanisms add max(0, tier * effect_scale * (s_O*w_O + s_D*w_D)) on day one.
    Sovereignty mechanisms credit distributed agency and independent oversight — relieving Orwell/Doom
    pressure plus half-weighted distributed Abundance — discounted by r * 2^(-T / H) like Stage 2.
    """
    tier_mult = (
        1.0
        if (assume_enacted and instrument.tier == "proposed_bill")
        else TIER_MULTIPLIERS[instrument.tier]
    )
    eff_scale = float(instrument.effect_scale)
    d_time = temporal_discount(
        instrument.horizon_years, lens.half_life_years, instrument.delivery_reliability
    )
    s_plus = 0.0
    e_minus = 0.0
    for code in instrument.mechanisms:
        role = MECHANISM_CAPACITY_ROLES.get(code)
        if role is None:
            continue
        bo, bd, ba = MECHANISM_BASE_WEIGHTS[code]
        if role == "sovereignty_plus":
            if eff_scale > 0.0:
                gain = (
                    tier_mult
                    * eff_scale
                    * (
                        lens.scale_orwell * max(0.0, -bo)
                        + lens.scale_doom * max(0.0, -bd)
                        + 0.5 * lens.scale_abundance * max(0.0, ba)
                    )
                )
                s_plus += gain * d_time
        else:
            pressure = (
                tier_mult
                * eff_scale
                * (lens.scale_orwell * bo + lens.scale_doom * bd)
            )
            e_minus += max(0.0, pressure)
    return s_plus, e_minus


def compute_ratchet(
    cum_o: float,
    cum_d: float,
    cum_a: float,
    s_plus: float,
    e_minus: float,
    lens: LensConfig = DEFAULT_LENS,
    *,
    ratchet_enabled: bool | None = None,
) -> RatchetState:
    """Stage 4.5: capacity index, smooth cliff gate, hysteresis damping, and Orwell->Doom spillover."""
    enabled = lens.ratchet_enabled if ratchet_enabled is None else ratchet_enabled
    capacity = _logistic(-lens.capacity_k * (e_minus - s_plus - lens.capacity_m0))
    phi = _logistic((lens.c_bar - capacity) / lens.ratchet_tau)
    if enabled:
        spill = lens.ratchet_kappa * max(0.0, cum_o) * phi
        applied_o = cum_o - 0.35 * spill
        applied_d = cum_d + spill
        applied_a = cum_a - lens.ratchet_eta * phi * (max(0.0, cum_a) + 0.35 * max(0.0, cum_o))
    else:
        applied_o = cum_o
        applied_d = cum_d
        applied_a = cum_a
    return RatchetState(
        enabled=enabled,
        sovereignty_plus=s_plus,
        erosion_minus=e_minus,
        capacity_c=capacity,
        c_bar=lens.c_bar,
        phi_zoo=phi,
        cliff_active=enabled and capacity < lens.c_bar,
        raw_w_o=cum_o,
        raw_w_d=cum_d,
        raw_w_a=cum_a,
        applied_w_o=applied_o,
        applied_w_d=applied_d,
        applied_w_a=applied_a,
    )


def project_portfolio(
    instruments: Sequence[InstrumentInput],
    lens: LensConfig = DEFAULT_LENS,
    *,
    assume_enacted: bool = False,
    enable_coupling: bool = True,
    ratchet_enabled: bool | None = None,
) -> PortfolioOutput:
    """Score all active instruments chronologically and compute cumulative simplex trajectory.

    ``ratchet_enabled`` overrides ``lens.ratchet_enabled`` when not None. With the ratchet on,
    ``cumulative_w_*`` in each state are the applied (post-ratchet) weights that produced the
    probabilities; the untouched sums stay available as ``ratchet.raw_w_*``.
    """
    ordered = sorted(instruments, key=lambda item: (item.date, item.id))
    prior = compute_simplex(0.0, 0.0, 0.0, lens)

    attributions: list[AttributionOutput] = []
    trajectory: list[TrajectoryPoint] = []
    cum_o = 0.0
    cum_d = 0.0
    cum_a = 0.0
    s_plus = 0.0
    e_minus = 0.0
    ratchet = compute_ratchet(0.0, 0.0, 0.0, 0.0, 0.0, lens, ratchet_enabled=ratchet_enabled)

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
        s_i, e_i = capacity_contribution(inst, lens, assume_enacted=assume_enacted)
        s_plus += s_i
        e_minus += e_i
        ratchet = compute_ratchet(
            cum_o, cum_d, cum_a, s_plus, e_minus, lens, ratchet_enabled=ratchet_enabled
        )
        state = compute_simplex(
            ratchet.applied_w_o, ratchet.applied_w_d, ratchet.applied_w_a, lens
        )
        trajectory.append(
            TrajectoryPoint(
                date=inst.date,
                instrument_id=inst.id,
                state=state,
                capacity_c=ratchet.capacity_c,
                cliff_active=ratchet.cliff_active,
            )
        )

    final_state = trajectory[-1].state if trajectory else prior
    return PortfolioOutput(
        lens_id=lens.id,
        prior=prior,
        final=final_state,
        attributions=tuple(attributions),
        trajectory=tuple(trajectory),
        ratchet=ratchet,
    )


# ---------------------------------------------------------------------------
# Potential Surface (Abundance Ridge / Orwell Trough / Doom Gravity Well)
# & Exact Analytic Softmax + Radial-Dampening Jacobian
# ---------------------------------------------------------------------------

_SQRT3_HALF = math.sqrt(3.0) * 0.5
_WELL_A_AMP = 0.78
_WELL_A_VAR = 0.72
_WELL_O_AMP = 0.58
_WELL_O_VAR = 0.88
_WELL_D_AMP = 1.65
_WELL_D_RAD = 0.44
_WELL_D_POW = 2.2


@dataclass(frozen=True)
class FieldMetrics:
    """Exact local Jacobian leverage and potential-surface metrics at a simplex state."""

    elevation: float
    doom_well_pull: float
    doom_rim_slope: float
    leverage_pts: float
    marginal_o_pts: float
    marginal_d_pts: float
    marginal_a_pts: float
    coupling_shear_to_orwell: float
    regime_label: str


def ternary_to_uv(t_o: float, t_d: float, t_a: float) -> tuple[float, float]:
    """Map ternary barycentric coordinates onto canonical unit-circumradius triangle (u, v)."""
    u = _SQRT3_HALF * (t_d - t_o)
    v = t_a - 0.5 * (t_o + t_d)
    return u, v


def potential_elevation(t_o: float, t_d: float, t_a: float) -> float:
    """Asymmetric potential terrain height Z(t_O, t_D, t_A).

    Abundance rises into an elevated plateau (+0.78), Orwell dips into a wide sticky valley (-0.58),
    and Doom plunges into a steep absorbing gravity well (-1.65).
    """
    u, v = ternary_to_uv(t_o, t_d, t_a)
    d_a2 = u * u + (v - 1.0) * (v - 1.0)
    d_o2 = (u + _SQRT3_HALF) * (u + _SQRT3_HALF) + (v + 0.5) * (v + 0.5)
    d_d2 = (u - _SQRT3_HALF) * (u - _SQRT3_HALF) + (v + 0.5) * (v + 0.5)
    d_d = math.sqrt(d_d2)

    z_a = _WELL_A_AMP * math.exp(-d_a2 / _WELL_A_VAR)
    z_o = -_WELL_O_AMP * math.exp(-d_o2 / _WELL_O_VAR)
    z_d = -_WELL_D_AMP / (1.0 + ((d_d / _WELL_D_RAD) ** _WELL_D_POW))
    return float(z_a + z_o + z_d)


def potential_gradient_uv(t_o: float, t_d: float, t_a: float) -> tuple[float, float]:
    """Exact analytic gradient (dZ/du, dZ/dv) of the potential surface in canonical (u, v) space."""
    u, v = ternary_to_uv(t_o, t_d, t_a)
    du_a = u
    dv_a = v - 1.0
    d_a2 = du_a * du_a + dv_a * dv_a
    z_a = _WELL_A_AMP * math.exp(-d_a2 / _WELL_A_VAR)
    coeff_a = (-2.0 / _WELL_A_VAR) * z_a

    du_o = u + _SQRT3_HALF
    dv_o = v + 0.5
    d_o2 = du_o * du_o + dv_o * dv_o
    z_o = -_WELL_O_AMP * math.exp(-d_o2 / _WELL_O_VAR)
    coeff_o = (-2.0 / _WELL_O_VAR) * z_o

    du_d = u - _SQRT3_HALF
    dv_d = v + 0.5
    d_d2 = du_d * du_d + dv_d * dv_d
    d_d = math.sqrt(d_d2)
    if d_d > 1e-12:
        q = d_d / _WELL_D_RAD
        qp = q ** _WELL_D_POW
        dz_dd = (_WELL_D_AMP * _WELL_D_POW * (q ** (_WELL_D_POW - 1.0))) / (
            _WELL_D_RAD * (1.0 + qp) * (1.0 + qp)
        )
        coeff_d = dz_dd / d_d
    else:
        coeff_d = 0.0

    gz_u = coeff_a * du_a + coeff_o * du_o + coeff_d * du_d
    gz_v = coeff_a * dv_a + coeff_o * dv_o + coeff_d * dv_d
    return float(gz_u), float(gz_v)


def local_field_metrics(
    state: SimplexState,
    lens: LensConfig = DEFAULT_LENS,
    *,
    enable_coupling: bool = True,
) -> FieldMetrics:
    """Compute exact closed-form softmax + radial-dampening Jacobian leverage & Doom well pull."""
    w = (state.cumulative_w_o, state.cumulative_w_d, state.cumulative_w_a)
    r2 = w[0] * w[0] + w[1] * w[1] + w[2] * w[2]
    r = math.sqrt(r2)
    gain = lens.log_odds_gain

    if r > 1e-12:
        u_cap = r / SIMPLEX_DAMPENING_CAP
        th = math.tanh(u_cap)
        alpha = (SIMPLEX_DAMPENING_CAP * th) / r
        sech2 = 1.0 - th * th
        gamma = (sech2 - alpha) / r2
    else:
        alpha = 1.0
        gamma = 0.0

    # D[k][j] = d(gain * W_tilde_k) / d(W_j)
    d_mat = [
        [gain * ((alpha if k == j else 0.0) + gamma * w[k] * w[j]) for j in range(3)]
        for k in range(3)
    ]

    # S[i][k] = d(p_i) / d(z_k) = p_i * (delta_ik - p_k)
    probs = (state.p_orwell, state.p_doom, state.p_abundance)
    s_mat = [
        [probs[i] * ((1.0 if i == k else 0.0) - probs[k]) for k in range(3)]
        for i in range(3)
    ]

    # Exact 3x3 Jacobian J = S * D
    j_mat = [
        [sum(s_mat[i][k] * d_mat[k][j] for k in range(3)) for j in range(3)]
        for i in range(3)
    ]

    frob2 = sum(j_mat[i][j] * j_mat[i][j] for i in range(3) for j in range(3))
    step_scale = 100.0 * 0.25  # percentage-point shift for a standard +0.25 policy shock
    leverage_pts = step_scale * math.sqrt(frob2 / 3.0)
    marginal_o_pts = step_scale * j_mat[0][0]
    marginal_d_pts = step_scale * j_mat[1][1]
    marginal_a_pts = step_scale * j_mat[2][2]

    elev = potential_elevation(state.ternary_o, state.ternary_d, state.ternary_a)
    u, v = ternary_to_uv(state.ternary_o, state.ternary_d, state.ternary_a)
    d_d = math.sqrt((u - _SQRT3_HALF) ** 2 + (v + 0.5) ** 2)
    q = d_d / _WELL_D_RAD
    qp = q ** _WELL_D_POW
    doom_pull = 1.0 / (1.0 + qp)
    doom_rim_slope = (
        (_WELL_D_AMP * _WELL_D_POW * (q ** (_WELL_D_POW - 1.0))) / (_WELL_D_RAD * (1.0 + qp) * (1.0 + qp))
        if d_d > 1e-12
        else 0.0
    )

    coupling_shear = lens.coupling_od * state.p_doom if enable_coupling else 0.0

    if state.p_doom >= 0.32:
        regime = "Doom Rim — Steep Gravity Pull"
    elif state.p_doom >= 0.16:
        regime = "Elevated Doom Rim Tension"
    elif state.p_orwell >= 0.40:
        regime = "Technocratic Trough (Orwell)"
    elif state.p_abundance >= 0.55:
        regime = "Abundance Ridge — Within Grasp"
    elif state.p_abundance >= 0.38 and state.p_abundance > state.p_orwell + 0.05:
        regime = "Climbing Toward Abundance"
    else:
        regime = "Contested Saddle"

    return FieldMetrics(
        elevation=elev,
        doom_well_pull=doom_pull,
        doom_rim_slope=doom_rim_slope,
        leverage_pts=leverage_pts,
        marginal_o_pts=marginal_o_pts,
        marginal_d_pts=marginal_d_pts,
        marginal_a_pts=marginal_a_pts,
        coupling_shear_to_orwell=coupling_shear,
        regime_label=regime,
    )

