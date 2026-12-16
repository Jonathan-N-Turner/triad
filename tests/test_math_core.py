"""Mathematical invariant tests for engine/math_core.py."""

from __future__ import annotations

import math
import pytest

from engine.math_core import (
    DEFAULT_LENS,
    InstrumentInput,
    LensConfig,
    compute_simplex,
    project_portfolio,
    score_instrument,
    temporal_discount,
)


def test_temporal_discount_penalizes_delayed_promises_while_immediate_control_stays_full() -> None:
    immediate = InstrumentInput(
        id="fast_energy",
        date="2026-01-01",
        tier="enacted_law",
        mechanisms=("energy_permitting_expansion",),
        horizon_years=0.0,
        gating_index=0.0,
        delivery_reliability=1.0,
    )
    delayed = InstrumentInput(
        id="slow_energy",
        date="2026-01-01",
        tier="enacted_law",
        mechanisms=("energy_permitting_expansion",),
        horizon_years=10.0,
        gating_index=0.0,
        delivery_reliability=0.5,
    )
    r_fast = score_instrument(immediate, DEFAULT_LENS, enable_coupling=False)
    r_slow = score_instrument(delayed, DEFAULT_LENS, enable_coupling=False)

    assert math.isclose(temporal_discount(0.0, 5.0, 1.0), 1.0)
    assert math.isclose(temporal_discount(10.0, 5.0, 0.5), 0.125)
    assert r_fast.timed_a > r_slow.timed_a * 7.5

    # Immediate Orwell control is NOT discounted by distant horizon.
    ctrl = InstrumentInput(
        id="ctrl_immediate",
        date="2026-01-01",
        tier="enacted_law",
        mechanisms=("mandatory_id_kyc", "central_licensing_gate"),
        horizon_years=10.0,
        gating_index=0.0,
        delivery_reliability=0.5,
    )
    r_ctrl = score_instrument(ctrl, DEFAULT_LENS, enable_coupling=False)
    assert math.isclose(r_ctrl.timed_o, r_ctrl.raw_o)


def test_gated_abundance_transfer_turns_social_credit_surplus_into_orwell() -> None:
    """Promising abundance behind high conditionality (g=0.85) collapses w_A and increases w_O."""
    open_surplus = InstrumentInput(
        id="open_surplus",
        date="2026-01-01",
        tier="enacted_law",
        mechanisms=("energy_permitting_expansion",),
        horizon_years=0.0,
        gating_index=0.0,
        delivery_reliability=1.0,
    )
    gated_surplus = InstrumentInput(
        id="gated_surplus",
        date="2026-01-01",
        tier="enacted_law",
        mechanisms=("energy_permitting_expansion",),
        horizon_years=0.0,
        gating_index=0.85,
        delivery_reliability=1.0,
    )
    r_open = score_instrument(open_surplus, DEFAULT_LENS, enable_coupling=False)
    r_gated = score_instrument(gated_surplus, DEFAULT_LENS, enable_coupling=False)

    assert r_open.dominant_lean == "Abundance"
    assert r_gated.eff_a < r_open.eff_a * 0.2
    assert r_gated.gated_transfer_to_o > 0.20
    assert r_gated.eff_o > r_open.eff_o + 0.20
    assert r_gated.dominant_lean == "Orwell"


def test_simplex_is_valid_probability_distribution_and_order_invariant() -> None:
    s0 = compute_simplex(0.0, 0.0, 0.0, DEFAULT_LENS)
    assert math.isclose(s0.p_orwell + s0.p_doom + s0.p_abundance + s0.p_stasis, 1.0, abs_tol=1e-12)
    assert math.isclose(s0.ternary_o + s0.ternary_d + s0.ternary_a, 1.0, abs_tol=1e-12)

    a = InstrumentInput("a", "2026-01-01", "enacted_law", ("central_licensing_gate",))
    b = InstrumentInput("b", "2026-02-01", "technical_release", ("open_weight_release",))
    p_fwd = project_portfolio([a, b], DEFAULT_LENS)
    p_rev = project_portfolio([b, a], DEFAULT_LENS)

    assert p_fwd.final == p_rev.final
    assert math.isclose(
        p_fwd.final.p_orwell + p_fwd.final.p_doom + p_fwd.final.p_abundance + p_fwd.final.p_stasis,
        1.0,
        abs_tol=1e-12,
    )


def test_worldview_lenses_and_validation_errors() -> None:
    with pytest.raises(ValueError):
        LensConfig(half_life_years=0.0)
    with pytest.raises(ValueError):
        score_instrument(InstrumentInput("bad", "2026-01-01", "unknown_tier", ("open_weight_release",)))
    with pytest.raises(ValueError):
        score_instrument(InstrumentInput("bad", "2026-01-01", "enacted_law", ("unknown_mech",)))


def test_anti_surveillance_sovereignty_reduces_orwell_and_lifts_abundance() -> None:
    sig = InstrumentInput(
        id="anti_surv_signal",
        date="2026-12-10",
        tier="actor_signal",
        mechanisms=("anti_surveillance_sovereignty",),
        horizon_years=0.0,
        gating_index=0.0,
        delivery_reliability=0.9,
    )
    out = score_instrument(sig, DEFAULT_LENS, enable_coupling=False)
    assert out.raw_o < -0.05
    assert out.raw_a > 0.02
    assert out.net_o < 0.0


def test_mixed_bill_does_not_cancel_out_temporal_decay_or_gating_transfer() -> None:
    """A bill pairing promised Abundance with ID/gating clauses must still respond to T and g."""
    fast_ungated = InstrumentInput(
        id="mixed_fast_open",
        date="2026-06-01",
        tier="proposed_bill",
        mechanisms=("energy_permitting_expansion", "conditional_benefit_gating", "mandatory_id_kyc"),
        horizon_years=0.0,
        gating_index=0.0,
        delivery_reliability=0.9,
    )
    fast_gated = InstrumentInput(
        id="mixed_fast_gated",
        date="2026-06-01",
        tier="proposed_bill",
        mechanisms=("energy_permitting_expansion", "conditional_benefit_gating", "mandatory_id_kyc"),
        horizon_years=0.0,
        gating_index=0.85,
        delivery_reliability=0.9,
    )
    slow_gated = InstrumentInput(
        id="mixed_slow_gated",
        date="2026-06-01",
        tier="proposed_bill",
        mechanisms=("energy_permitting_expansion", "conditional_benefit_gating", "mandatory_id_kyc"),
        horizon_years=8.0,
        gating_index=0.85,
        delivery_reliability=0.45,
    )
    r0 = score_instrument(fast_ungated, DEFAULT_LENS, enable_coupling=False)
    r1 = score_instrument(fast_gated, DEFAULT_LENS, enable_coupling=False)
    r2 = score_instrument(slow_gated, DEFAULT_LENS, enable_coupling=False)

    assert r0.raw_a_pos > 0.10
    assert r1.gated_transfer_to_o > 0.08
    assert r1.eff_o > r0.eff_o + 0.08
    assert r1.eff_a < r0.eff_a - 0.08
    assert r2.timed_a < r1.timed_a
    assert r2.gated_transfer_to_o > 0.0


def test_safety_eval_transparency_does_not_classify_compliance_law_as_abundance() -> None:
    audit_law = InstrumentInput(
        id="state_audit_mandate",
        date="2026-07-06",
        tier="enacted_law",
        mechanisms=("safety_eval_transparency",),
        horizon_years=0.0,
        gating_index=0.4,
        delivery_reliability=0.85,
    )
    out = score_instrument(audit_law, DEFAULT_LENS, enable_coupling=True)
    assert out.dominant_lean != "Abundance"
    assert out.net_d < -0.04


def test_radial_dampening_preserves_monotonicity_and_prevents_collapse_on_large_ledgers() -> None:
    s1 = compute_simplex(1.5, -0.4, 0.7, DEFAULT_LENS)
    s3 = compute_simplex(4.5, -1.2, 2.1, DEFAULT_LENS)
    s10 = compute_simplex(15.0, -4.0, 7.0, DEFAULT_LENS)

    # Monotonic increase in dominant Orwell pole as Orwell-leaning evidence scales up.
    assert s1.p_orwell < s3.p_orwell <= s10.p_orwell
    # Residual poles never collapse to exact 0.0 even at 10x ledger scale.
    assert s10.p_stasis > 0.01
    assert s10.p_doom > 0.001
    assert math.isclose(s10.p_orwell + s10.p_doom + s10.p_abundance + s10.p_stasis, 1.0, abs_tol=1e-12)


def test_effect_scale_polarity_scores_repeals_and_postponements_properly() -> None:
    """Negative effect_scale reverses mechanism direction for injunctions (-1.0) and postponements (-0.45)."""
    enacted_kyc = InstrumentInput(
        id="kyc_enacted",
        date="2025-03-31",
        tier="enacted_law",
        mechanisms=("mandatory_id_kyc",),
        effect_scale=1.0,
    )
    enjoined_kyc = InstrumentInput(
        id="kyc_enjoined",
        date="2025-03-31",
        tier="enacted_law",
        mechanisms=("mandatory_id_kyc",),
        effect_scale=-1.0,
    )
    omnibus_delay = InstrumentInput(
        id="omnibus_delay",
        date="2026-06-18",
        tier="enacted_law",
        mechanisms=("central_licensing_gate",),
        effect_scale=-0.45,
    )
    r_on = score_instrument(enacted_kyc, DEFAULT_LENS, enable_coupling=False)
    r_off = score_instrument(enjoined_kyc, DEFAULT_LENS, enable_coupling=False)
    r_delay = score_instrument(omnibus_delay, DEFAULT_LENS, enable_coupling=False)

    assert r_on.net_o > 0.35
    assert r_off.net_o < -0.35
    assert r_off.net_a > 0.10
    assert r_delay.net_o < -0.15
    assert r_delay.net_a > 0.05

    with pytest.raises(ValueError):
        score_instrument(
            InstrumentInput("bad_scale", "2026-01-01", "enacted_law", ("mandatory_id_kyc",), effect_scale=1.5)
        )


def test_positive_doom_mechanisms_make_p_doom_genuinely_two_sided() -> None:
    """Autonomous frontier capability leaps and compute monoculture push p(doom) upward."""
    frontier_leap = InstrumentInput(
        id="frontier_leap",
        date="2025-05-22",
        tier="technical_release",
        mechanisms=("autonomous_frontier_capability", "frontier_compute_monoculture"),
        horizon_years=0.0,
        gating_index=0.0,
        delivery_reliability=0.95,
    )
    out = score_instrument(frontier_leap, DEFAULT_LENS, enable_coupling=True)
    assert out.raw_d > 0.25
    assert out.net_d > 0.20
    assert out.dominant_lean == "Doom"


def test_potential_surface_asymmetry_and_analytic_jacobian_match_finite_differences() -> None:
    """Abundance rises, Orwell forms a trough, Doom is the deepest gravity well, and Jacobian is exact."""
    from engine.math_core import local_field_metrics, potential_elevation, potential_gradient_uv

    z_a = potential_elevation(0.0, 0.0, 1.0)
    z_o = potential_elevation(1.0, 0.0, 0.0)
    z_d = potential_elevation(0.0, 1.0, 0.0)
    z_mid = potential_elevation(1 / 3, 1 / 3, 1 / 3)

    assert z_a > z_mid > z_o > z_d
    assert z_a > 0.5
    assert z_d < -1.4

    # Verify analytic Jacobian marginal shifts match central finite differences to <1e-6.
    eps = 1e-6
    w0 = (1.1, 0.4, 1.7)
    st = compute_simplex(*w0, DEFAULT_LENS)
    fm = local_field_metrics(st, DEFAULT_LENS, enable_coupling=True)

    dp_o = (compute_simplex(w0[0] + eps, w0[1], w0[2], DEFAULT_LENS).p_orwell - compute_simplex(w0[0] - eps, w0[1], w0[2], DEFAULT_LENS).p_orwell) / (2 * eps)
    dp_d = (compute_simplex(w0[0], w0[1] + eps, w0[2], DEFAULT_LENS).p_doom - compute_simplex(w0[0], w0[1] - eps, w0[2], DEFAULT_LENS).p_doom) / (2 * eps)
    dp_a = (compute_simplex(w0[0], w0[1], w0[2] + eps, DEFAULT_LENS).p_abundance - compute_simplex(w0[0], w0[1], w0[2] - eps, DEFAULT_LENS).p_abundance) / (2 * eps)

    assert math.isclose(fm.marginal_o_pts, 25.0 * dp_o, abs_tol=1e-5)
    assert math.isclose(fm.marginal_d_pts, 25.0 * dp_d, abs_tol=1e-5)
    assert math.isclose(fm.marginal_a_pts, 25.0 * dp_a, abs_tol=1e-5)

    # Verify gradient points away from Doom well (uphill from pit toward Abundance).
    gu, gv = potential_gradient_uv(0.2, 0.55, 0.25)
    assert gu < 0.0  # uphill is away from +u (Doom)
    assert gv > 0.0  # uphill is toward +v (Abundance)

    # Turning coupling off zeroes Orwell coupling shear.
    fm_no_c = local_field_metrics(st, DEFAULT_LENS, enable_coupling=False)
    assert fm.coupling_shear_to_orwell > 0.0
    assert fm_no_c.coupling_shear_to_orwell == 0.0




