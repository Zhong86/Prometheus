from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, ValidationError

from app.models.profile import Profile, ProfileOverrides
from app.services import profiles
from app.services.langflow import LangflowError, run_research

router = APIRouter(prefix="/api")


class ResearchRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=300)
    preset: str = profiles.DEFAULT_PRESET
    overrides: ProfileOverrides | None = None


class ResearchResponse(BaseModel):
    topic: str
    preset: str
    profile: Profile
    labels: dict[str, str]
    ideas: list[dict[str, Any]]


@router.get("/presets")
async def presets() -> dict[str, Any]:
    """Presets (their editable profile + UI labels) and the source catalog, for the dashboard."""
    return {
        "presets": [
            {k: p.get(k) for k in ("id", "label", "description", "placeholder", "profile", "labels")}
            for p in profiles.list_presets()
        ],
        "sources": [
            {"key": s["key"], "label": s["label"], "domains": s["domains"]} for s in profiles.load_sources().values()
        ],
    }


@router.post("/research", response_model=ResearchResponse)
async def research(req: ResearchRequest) -> ResearchResponse:
    topic = req.topic.strip()
    overrides = req.overrides.model_dump(exclude_none=True) if req.overrides else {}
    try:
        preset = profiles.load_preset(req.preset)
        profile = Profile.model_validate(profiles.merge(preset, overrides))
    except profiles.ProfileError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ValidationError as exc:
        detail = "; ".join(f"{'.'.join(map(str, e['loc'])) or 'profile'}: {e['msg']}" for e in exc.errors())
        raise HTTPException(status_code=422, detail=detail) from exc

    tweaks = profiles.render_tweaks(preset, profile.model_dump())
    try:
        ideas = await run_research(topic, tweaks)
    except LangflowError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return ResearchResponse(topic=topic, preset=preset["id"], profile=profile, labels=preset["labels"], ideas=ideas)
