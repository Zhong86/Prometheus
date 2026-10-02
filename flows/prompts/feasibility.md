# Node: feasibility (LLM call 4 of 4)

**Structured Output** component (category: LLM Operations). Scores how
achievable each of the 3 ideas is for the run's audience — specifically the
version that fills the market gap found by Competition Analysis, not the
problem in general. What "feasible" means (time frame, what to weigh, score
anchors) comes from the profile. Returns one object per idea, keyed by
`idea_id`.

`${...}` slots are filled from the profile by `backend/app/services/profiles.py`
at run time (sent as Langflow tweaks); `{...}` are Prompt Template variables.

- **Input Message** (`input_value`) ← Prompt Template below.
- **Language Model** — Google Generative AI, `gemini-3.5-flash-lite`.
- **Format Instructions** (`system_prompt`) ← text below.
- **Schema Name** — `FeasibilityAssessment`.
- **Output Schema** — see table. Matches `FeasibilityAssessment` in
  `backend/app/models/idea.py`.
- **Output** (`structured_output`, JSON) → `feasibility` on **Idea Report**.

## Output Schema

| Name | Type | As List | Description |
|---|---|---|---|
| `idea_id` | int | False | The idea this assessment is for: 1, 2 or 3, matching the input. |
| `feasibility_score` | int | False | 1-10; ${score_anchors}. |
| `required_resources` | str | True | Real, named resources the first version needs, e.g. ${resource_examples}. |
| `complexity` | str | False | Exactly one of: low, medium, high. |
| `reasoning` | str | False | 2-4 sentences justifying the score, naming the riskiest assumption. |

## Prompt Template (feeds `input_value`)

```
Ideas:
{idea}

Competitive landscape (per idea):
{competition}
```

- `{idea}` ← Synthesize → Format Ideas (same node that feeds Competition Analysis).
- `{competition}` ← Competition Analysis → Format Ideas.

## Format Instructions (feeds `system_prompt`)

```
You are ${advisor} scoping a first version for ${audience}. You are given 3
ideas (problem, domain, target user, solution type and proposed solution),
each headed "===== Idea N =====", and each idea's competitive landscape
(existing competitors and the market gap they leave open) under the same
heading.
${brief_block}
Return exactly 3 objects — one per idea, with the same idea_id. Score each
idea on its own merits; don't rank them against each other.

For each idea: ${feasibility_lens}

Score feasibility_score 1-10 (${score_anchors}). List required_resources:
${resources}. Set complexity to exactly one of "low", "medium", "high" —
how much work the first version is. Write reasoning: 2-4 sentences
justifying the score, calling out the single riskiest assumption.

Return exactly 3 objects matching the schema. No commentary.
```
