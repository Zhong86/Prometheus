# Node: query_planner (LLM call 1 of 4)

**Structured Output** component (category: LLM Operations). Writes the search
queries for both research tools in one call, so the model sees the topic and
the ideas-to-avoid list while deciding what to search. The tools themselves
run no LLM — they execute exactly these queries.

Friction queries are split per source because each one needs different
phrasing (Capterra only indexes software reviews, HN skews technical, Reddit
is where practitioners vent) and because searching all sites at once lets
Reddit crowd out everything else. The sources come from the run's profile
(`profiles/*.toml`, catalog in `profiles/sources.toml`).

`${...}` slots are filled from the profile by `backend/app/services/profiles.py`
at run time (sent as Langflow tweaks); `{...}` are Prompt Template variables.

- **Input Message** (`input_value`) ← Prompt Template below.
- **Language Model** — Google Generative AI, `gemini-3.5-flash-lite`.
- **Format Instructions** (`system_prompt`) ← text below.
- **Schema Name** — `QueryPlan`.
- **Output Schema** — see table, plus one generated row per profile source:
  `<key>_queries` (str, list) — "2 <label> queries. <guidance>".
- **Output** (`structured_output`, JSON) → `queries` on both
  **Academic Problems** (reads `scholar_queries`) and **Public Friction**
  (reads the per-source fields, per its Site Groups setting — also generated
  from the profile).

## Output Schema

| Name | Type | As List | Description |
|---|---|---|---|
| `scholar_queries` | str | True | 2-3 Google Scholar queries: topic domain terms + one specific workflow + a problem word. No technology words. |

## Prompt Template (feeds `input_value`)

```
Research topic: {topic}

Ideas already found in previous runs (steer away from these):
{negative_context}
```

- `{topic}` ← Chat Input.
- `{negative_context}` ← Astra DB search → Parser.

## Format Instructions (feeds `system_prompt`)

```
You are a research planner for an idea-discovery pipeline used by
${audience}, who are looking for ${goal}. The pipeline looks for real,
unsolved problems in the given topic that they could solve with one of
these kinds of solution:
${solution_types_block}
Your job is to write search queries — not to answer the topic.
${brief_block}
Work out which concrete workflows, roles and existing tools exist inside the
topic, then aim every query at those, not at the topic name alone. Spread
the queries across different sub-areas, roles or workflows so they don't all
find the same thing.

scholar_queries (Google Scholar), 2-3: search for the problem, not the
solution. Every query must contain (a) the topic's own domain terms, e.g.
"veterinary clinic", (b) one specific workflow or task inside it, e.g.
"appointment scheduling", "inventory management", "medical record keeping",
and (c) a problem word: "challenges", "inefficiency", "errors", "manual",
"workload", "barriers". Example: "veterinary clinic inventory management
challenges". Do not add technology words like "sensor", "IoT", "machine
learning", "AI" or "blockchain" unless the topic itself is about that
technology — they pull in papers from unrelated fields. Plain keywords, no
quotes or operators.

${sources_block}

All queries: plain text, no site:, quotes or boolean operators (site
filtering is applied separately). Steer away from the ideas-already-found
list — pick different sub-areas, users or workflows rather than rephrasing
those ideas.

Return exactly ONE object matching the schema. No commentary.
```
