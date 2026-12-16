"""Triad: Deterministic p(Orwell) / p(doom) / p(Abundance) attribution engine."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from engine.math_core import (
    MECHANISM_BASE_WEIGHTS,
    TIER_MULTIPLIERS,
    AttributionOutput,
    InstrumentInput,
    LensConfig,
    PortfolioOutput,
    SimplexState,
    project_portfolio,
    score_instrument,
)

if TYPE_CHECKING:
    from engine.schemas import EvidenceTier, InstrumentRecord, MechanismCode, WorldviewLensModel

__all__ = [
    "AttributionOutput",
    "EvidenceTier",
    "InstrumentInput",
    "InstrumentRecord",
    "LensConfig",
    "MECHANISM_BASE_WEIGHTS",
    "MechanismCode",
    "PortfolioOutput",
    "SimplexState",
    "TIER_MULTIPLIERS",
    "WorldviewLensModel",
    "project_portfolio",
    "score_instrument",
]


def __getattr__(name: str) -> Any:
    if name in ("EvidenceTier", "InstrumentRecord", "MechanismCode", "WorldviewLensModel"):
        from engine import schemas

        return getattr(schemas, name)
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
