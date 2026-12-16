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

