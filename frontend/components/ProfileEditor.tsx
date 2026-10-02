"use client";

import type { Profile, SolutionType, SourceInfo } from "@/lib/types";

export const MAX_SOURCES = 5;
const MAX_TYPES = 6;
const MAX_CUSTOM = 2;

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/** First problem that would make the backend reject this profile, or null. */
export function profileProblem(p: Profile): string | null {
  const total = p.sources.length + p.custom_sources.length;
  if (total < 2 || total > MAX_SOURCES) return `Pick 2-${MAX_SOURCES} sources (${total} selected).`;
  if (p.custom_sources.some((c) => !c.domain.trim())) return "Fill in or remove the empty custom site.";
  if (p.solution_types.length < 2) return "Keep at least 2 solution types.";
  if (p.solution_types.some((t) => !t.id || !t.description.trim())) return "Every solution type needs a name and a description.";
  if (new Set(p.solution_types.map((t) => t.id)).size !== p.solution_types.length) return "Solution type names must be different.";
  if (p.audience.trim().length < 3 || p.goal.trim().length < 3) return "Audience and goal can't be empty.";
  if (p.feasibility_lens.trim().length < 3 || p.score_anchors.trim().length < 3) return "Feasibility fields can't be empty.";
  return null;
}

interface Props {
  profile: Profile;
  sources: SourceInfo[];
  disabled: boolean;
  customized: boolean;
  onChange: (p: Profile) => void;
  onReset: () => void;
}

export default function ProfileEditor({ profile, sources, disabled, customized, onChange, onReset }: Props) {
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => onChange({ ...profile, [key]: value });
  const total = profile.sources.length + profile.custom_sources.length;

  const setType = (i: number, patch: Partial<SolutionType>) => {
    const types = profile.solution_types.map((t, j) => {
      if (j !== i) return t;
      const next = { ...t, ...patch };
      if (patch.label !== undefined) next.id = slug(patch.label);
      return next;
    });
    set("solution_types", types);
  };

  const toggleSource = (key: string) =>
    set(
      "sources",
      profile.sources.includes(key) ? profile.sources.filter((s) => s !== key) : [...profile.sources, key],
    );

  return (
    <fieldset className="editor" disabled={disabled}>
      <label className="field wide">
        <span>Brief</span>
        <textarea
          rows={3}
          maxLength={2000}
          value={profile.brief}
          onChange={(e) => set("brief", e.target.value)}
          placeholder="Optional. Paste a competition brief: theme, judging criteria, time limit, required tracks…"
        />
      </label>

      <label className="field">
        <span>Who is looking</span>
        <input maxLength={300} value={profile.audience} onChange={(e) => set("audience", e.target.value)} />
      </label>
      <label className="field">
        <span>Looking for</span>
        <input maxLength={300} value={profile.goal} onChange={(e) => set("goal", e.target.value)} />
      </label>

      <div className="field wide">
        <span>Solution types</span>
        {profile.solution_types.map((t, i) => (
          <div className="row" key={i}>
            <input
              className="narrow"
              maxLength={40}
              value={t.label}
              onChange={(e) => setType(i, { label: e.target.value })}
              placeholder="Name"
              aria-label={`Solution type ${i + 1} name`}
            />
            <input
              maxLength={300}
              value={t.description}
              onChange={(e) => setType(i, { description: e.target.value })}
              placeholder="What counts as this type"
              aria-label={`Solution type ${i + 1} description`}
            />
            <button
              type="button"
              className="x"
              onClick={() => set("solution_types", profile.solution_types.filter((_, j) => j !== i))}
              disabled={profile.solution_types.length <= 2}
              aria-label={`Remove solution type ${t.label || i + 1}`}
            >
              ×
            </button>
          </div>
        ))}
        {profile.solution_types.length < MAX_TYPES && (
          <button
            type="button"
            className="linkbtn"
            onClick={() => set("solution_types", [...profile.solution_types, { id: "", label: "", description: "" }])}
          >
            + Add type
          </button>
        )}
      </div>

      <div className="field wide">
        <span>
          Sources · {total} of {MAX_SOURCES}
        </span>
        <div className="chips">
          {sources.map((s) => {
            const on = profile.sources.includes(s.key);
            return (
              <button
                type="button"
                key={s.key}
                className={`chip${on ? " on" : ""}`}
                aria-pressed={on}
                disabled={!on && total >= MAX_SOURCES}
                onClick={() => toggleSource(s.key)}
              >
                {s.label}
              </button>
            );
          })}
        </div>
        {profile.custom_sources.map((c, i) => (
          <div className="row" key={i}>
            <input
              className="narrow"
              value={c.domain}
              onChange={(e) =>
                set(
                  "custom_sources",
                  profile.custom_sources.map((x, j) => (j === i ? { ...x, domain: e.target.value } : x)),
                )
              }
              placeholder="example.com"
              aria-label={`Custom site ${i + 1}`}
            />
            <input
              maxLength={300}
              value={c.hint ?? ""}
              onChange={(e) =>
                set(
                  "custom_sources",
                  profile.custom_sources.map((x, j) => (j === i ? { ...x, hint: e.target.value } : x)),
                )
              }
              placeholder="Optional: how people talk about problems there"
              aria-label={`Custom site ${i + 1} hint`}
            />
            <button
              type="button"
              className="x"
              onClick={() => set("custom_sources", profile.custom_sources.filter((_, j) => j !== i))}
              aria-label={`Remove custom site ${c.domain || i + 1}`}
            >
              ×
            </button>
          </div>
        ))}
        {profile.custom_sources.length < MAX_CUSTOM && total < MAX_SOURCES && (
          <button
            type="button"
            className="linkbtn"
            onClick={() => set("custom_sources", [...profile.custom_sources, { domain: "", hint: "" }])}
          >
            + Add a site
          </button>
        )}
      </div>

      <label className="field wide">
        <span>Out of scope</span>
        <textarea rows={3} maxLength={1000} value={profile.constraints} onChange={(e) => set("constraints", e.target.value)} />
      </label>
      <label className="field wide">
        <span>How to judge feasibility</span>
        <textarea
          rows={5}
          maxLength={1500}
          value={profile.feasibility_lens}
          onChange={(e) => set("feasibility_lens", e.target.value)}
        />
      </label>
      <label className="field wide">
        <span>Score scale</span>
        <input maxLength={300} value={profile.score_anchors} onChange={(e) => set("score_anchors", e.target.value)} />
      </label>

      <div className="wide foot">
        <button type="button" className="linkbtn" onClick={onReset} disabled={!customized}>
          Reset to preset
        </button>
      </div>
    </fieldset>
  );
}
