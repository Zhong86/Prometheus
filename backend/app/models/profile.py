"""Request validation for idea profiles (see app.services.profiles).

`ProfileOverrides` is what a user may send for one run: only the whitelisted
fields, all optional, unknown keys rejected. `Profile` re-validates the merged
result, so a preset file and a user override face the same limits.
"""
from __future__ import annotations

import re

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

MAX_SOURCES = 5
DOMAIN_RE = re.compile(r"^(?!-)[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})+$")


class SolutionType(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=40)
    label: str = Field(min_length=1, max_length=40)
    description: str = Field(min_length=1, max_length=300)

    @field_validator("id")
    @classmethod
    def slugify(cls, value: str) -> str:
        slug = re.sub(r"[^a-z0-9]+", "_", value.lower()).strip("_")
        if not slug:
            raise ValueError("id needs at least one letter or digit")
        return slug


class CustomSource(BaseModel):
    model_config = ConfigDict(extra="forbid")

    domain: str = Field(max_length=253)
    hint: str = Field(default="", max_length=300)

    @field_validator("domain")
    @classmethod
    def bare_domain(cls, value: str) -> str:
        domain = re.sub(r"^https?://", "", value.strip().lower()).split("/")[0].removeprefix("www.")
        if not DOMAIN_RE.match(domain):
            raise ValueError(f"{value!r} is not a domain like example.com")
        return domain


class ProfileOverrides(BaseModel):
    model_config = ConfigDict(extra="forbid")

    audience: str | None = Field(default=None, min_length=3, max_length=300)
    goal: str | None = Field(default=None, min_length=3, max_length=300)
    constraints: str | None = Field(default=None, max_length=1000)
    feasibility_lens: str | None = Field(default=None, min_length=3, max_length=1500)
    score_anchors: str | None = Field(default=None, min_length=3, max_length=300)
    solution_types: list[SolutionType] | None = Field(default=None, min_length=2, max_length=6)
    sources: list[str] | None = Field(default=None, max_length=MAX_SOURCES)
    custom_sources: list[CustomSource] | None = Field(default=None, max_length=2)
    brief: str | None = Field(default=None, max_length=2000)


class Profile(ProfileOverrides):
    """A complete profile: every field required, plus cross-field limits."""

    audience: str = Field(min_length=3, max_length=300)
    goal: str = Field(min_length=3, max_length=300)
    constraints: str = Field(max_length=1000)
    feasibility_lens: str = Field(min_length=3, max_length=1500)
    score_anchors: str = Field(min_length=3, max_length=300)
    solution_types: list[SolutionType] = Field(min_length=2, max_length=6)
    sources: list[str] = Field(max_length=MAX_SOURCES)
    custom_sources: list[CustomSource] = Field(default_factory=list, max_length=2)
    brief: str = Field(default="", max_length=2000)

    @model_validator(mode="after")
    def check_totals(self) -> Profile:
        ids = [t.id for t in self.solution_types]
        if len(set(ids)) != len(ids):
            raise ValueError("solution type ids must be unique")
        total = len(set(self.sources)) + len(self.custom_sources)
        if not 2 <= total <= MAX_SOURCES:
            raise ValueError(f"pick 2-{MAX_SOURCES} sources in total (got {total})")
        return self
