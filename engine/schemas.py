"""Pydantic v2 data contracts for the Triad O/D/A attribution engine and X Scout fuel."""

from __future__ import annotations

from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class EvidenceTier(str, Enum):
    """Evidentiary class separating enacted statutes from proposed bills and live signals."""

    ENACTED_LAW = "enacted_law"
    EXECUTIVE_ACTION = "executive_action"
    TECHNICAL_RELEASE = "technical_release"
    PROPOSED_BILL = "proposed_bill"
    ACTOR_SIGNAL = "actor_signal"


class MechanismCode(str, Enum):
    """Closed vocabulary of verifiable statutory or technical mechanisms."""

    MANDATORY_ID_KYC = "mandatory_id_kyc"
    CENTRAL_LICENSING_GATE = "central_licensing_gate"
    OPEN_WEIGHT_RESTRICTION = "open_weight_restriction"
    OPEN_WEIGHT_RELEASE = "open_weight_release"
    COMPUTE_REPORTING_THRESHOLD = "compute_reporting_threshold"
    STATE_PATCHWORK_PREEMPTION = "state_patchwork_preemption"
    ENERGY_PERMITTING_EXPANSION = "energy_permitting_expansion"
    CONDITIONAL_BENEFIT_GATING = "conditional_benefit_gating"
    SAFETY_EVAL_TRANSPARENCY = "safety_eval_transparency"
    LOCAL_HARDWARE_CAPABILITY = "local_hardware_capability"
    EXPORT_COMPUTE_CONTROL = "export_compute_control"
    LIABILITY_SAFE_HARBOR = "liability_safe_harbor"
    ANTI_SURVEILLANCE_SOVEREIGNTY = "anti_surveillance_sovereignty"


class InstrumentRecord(BaseModel):
    """A single fact-anchored law, executive action, technical release, or X Scout signal."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    id: str = Field(..., min_length=2, pattern=r"^[a-z0-9][a-z0-9_\-]*$")
    date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    title: str = Field(..., min_length=3, max_length=200)
    tier: EvidenceTier
    jurisdiction: str = Field(..., min_length=2, max_length=40)
    actors: list[str] = Field(..., min_length=1)
    source_url: str = Field(..., pattern=r"^https?://.+")
    section_or_quote: str = Field(..., min_length=5, max_length=360)
    mechanisms: list[MechanismCode] = Field(..., min_length=1)
    horizon_years: float = Field(default=0.0, ge=0.0, le=50.0)
    gating_index: float = Field(
        default=0.0,
        ge=0.0,
        le=1.0,
        description=(
            "Incremental conditionality above current baseline required to access "
            "promised benefits (0.0 = permissionless, 1.0 = full registration/social-credit gate)."
        ),
    )
    delivery_reliability: float = Field(default=0.85, gt=0.0, le=1.0)
    falsifiable_12m_indicator: str = Field(..., min_length=10, max_length=400)
    notes: str | None = Field(default=None, max_length=500)


class WorldviewLensModel(BaseModel):
    """Transparent, toggleable worldview prior, temporal horizon, and coupling matrix."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    id: str = Field(..., min_length=2)
    name: str = Field(..., min_length=2)
    description: str = Field(..., min_length=5)
    prior_orwell: float = Field(..., gt=0.0, lt=1.0)
    prior_doom: float = Field(..., gt=0.0, lt=1.0)
    prior_abundance: float = Field(..., gt=0.0, lt=1.0)
    prior_stasis: float = Field(..., gt=0.0, lt=1.0)
    half_life_years: float = Field(..., gt=0.0)
    gated_transfer_beta: float = Field(..., ge=0.0, le=2.0)
    scale_orwell: float = Field(default=1.0, gt=0.0, le=3.0)
    scale_doom: float = Field(default=1.0, gt=0.0, le=3.0)
    scale_abundance: float = Field(default=1.0, gt=0.0, le=3.0)
    # 3x3 coupling matrix C over [O, D, A]: net = eff + C @ eff
    coupling_oo: float = 0.0
    coupling_od: float = 0.0
    coupling_oa: float = 0.0
    coupling_do: float = 0.0
    coupling_dd: float = 0.0
    coupling_da: float = 0.0
    coupling_ao: float = 0.0
    coupling_ad: float = 0.0
    coupling_aa: float = 0.0
    log_odds_gain: float = Field(default=1.15, gt=0.0, le=5.0)


LeanLabel = Literal["Orwell", "Doom", "Abundance", "Balanced"]
