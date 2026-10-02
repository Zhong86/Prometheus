"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchPresets, runResearch } from "@/lib/api";
import type { Idea, PresetCatalog, Profile, ProfileOverrides, ResearchResult } from "@/lib/types";
import { Brand } from "./Logo";
import ProfileEditor, { profileProblem } from "./ProfileEditor";

const RESULT_KEY = "prometheus:last-result:v2";
const PRESET_KEY = "prometheus:preset";
const profileKey = (preset: string) => `prometheus:profile:${preset}`;

const scoreColor = (n: number) => (n >= 7 ? "var(--good)" : n >= 4 ? "var(--mid)" : "var(--low)");
const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const hostname = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
const formatElapsed = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function load<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function store(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

/** Only the fields that differ from the preset, so preset updates still reach unedited fields. */
function diff(base: Profile, edited: Profile): ProfileOverrides {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(base) as (keyof Profile)[]) {
    if (JSON.stringify(base[key]) !== JSON.stringify(edited[key])) out[key] = edited[key];
  }
  return out as ProfileOverrides;
}

export default function Dashboard() {
  const [catalog, setCatalog] = useState<PresetCatalog | null>(null);
  const [presetId, setPresetId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [topic, setTopic] = useState("");
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [active, setActive] = useState(0);
  const abort = useRef<AbortController | null>(null);

  const preset = catalog?.presets.find((p) => p.id === presetId) ?? null;
  const overrides = useMemo(() => (preset && profile ? diff(preset.profile, profile) : {}), [preset, profile]);
  const customized = Object.keys(overrides).length > 0;
  const problem = profile ? profileProblem(profile) : null;

  useEffect(() => {
    const saved = load<ResearchResult>(RESULT_KEY);
    if (saved?.ideas?.length) {
      setResult(saved);
      setTopic(saved.topic);
    }
    const ctrl = new AbortController();
    fetchPresets(ctrl.signal)
      .then((c) => {
        setCatalog(c);
        const wanted = load<string>(PRESET_KEY) ?? saved?.preset;
        setPresetId(c.presets.some((p) => p.id === wanted) ? wanted! : c.presets[0]?.id ?? null);
      })
      .catch((err) => {
        if (!(err instanceof DOMException && err.name === "AbortError")) setError(err.message);
      });
    return () => ctrl.abort();
  }, []);

  // Switching preset loads that preset's saved customizations, if any.
  useEffect(() => {
    if (!preset) return;
    const saved = load<Partial<Profile>>(profileKey(preset.id));
    const keys = Object.keys(preset.profile) as (keyof Profile)[];
    const restored = Object.fromEntries(keys.map((k) => [k, saved?.[k] ?? preset.profile[k]])) as unknown as Profile;
    setProfile(restored);
    store(PRESET_KEY, preset.id);
  }, [preset]);

  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    setElapsed(0);
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => () => abort.current?.abort(), []);

  function updateProfile(next: Profile) {
    if (!preset) return;
    setProfile(next);
    const changed = diff(preset.profile, next);
    store(profileKey(preset.id), Object.keys(changed).length ? changed : null);
  }

  async function run() {
    const t = topic.trim();
    if (t.length < 2 || running || !preset || problem) return;
    abort.current = new AbortController();
    setRunning(true);
    setError(null);
    try {
      const data = await runResearch(t, preset.id, overrides, abort.current.signal);
      setResult(data);
      setActive(0);
      store(RESULT_KEY, data);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setRunning(false);
    }
  }

  const idea = result?.ideas[active];
  const sourceLabels = Object.fromEntries([["paper", "Paper"], ...(catalog?.sources ?? []).map((s) => [s.key, s.label])]);

  return (
    <main className="wrap">
      <nav className="dnav">
        <Link href="/" style={{ textDecoration: "none" }}>
          <Brand />
        </Link>
      </nav>

      {catalog && (
        <div className="presetrow">
          <div className="seg" role="radiogroup" aria-label="Preset">
            {catalog.presets.map((p) => (
              <button
                key={p.id}
                role="radio"
                aria-checked={p.id === presetId}
                className={p.id === presetId ? "on" : ""}
                onClick={() => setPresetId(p.id)}
                disabled={running}
                title={p.description}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button className="linkbtn" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
            {editing ? "Hide customization" : "Customize"}
            {customized && <i className="dot" aria-label="customized" />}
          </button>
        </div>
      )}

      {editing && preset && profile && (
        <ProfileEditor
          profile={profile}
          sources={catalog?.sources ?? []}
          disabled={running}
          customized={customized}
          onChange={updateProfile}
          onReset={() => updateProfile(preset.profile)}
        />
      )}

      <div className="bar">
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && run()}
          placeholder={preset?.placeholder ?? "What topic should Prometheus research?"}
          maxLength={300}
          disabled={running}
          aria-label="Research topic"
        />
        <button className="btn" onClick={run} disabled={running || topic.trim().length < 2 || !preset || !!problem}>
          {running ? "Researching…" : "Run research"}
        </button>
      </div>
      {problem && <p className="warn">{problem}</p>}

      {running && (
        <div className="progress" role="status">
          <div className="indeterminate" />
          <p>
            <b>Researching “{topic.trim()}”</b> · {preset?.label}
            {customized ? " (customized)" : ""} · {formatElapsed(elapsed)}
          </p>
          <p>
            Reading papers, forums and reviews, then checking competitors and scoring each idea. This usually
            takes a few minutes.
          </p>
        </div>
      )}

      {error && !running && (
        <div className="errbox" role="alert">
          <b>{catalog ? "The run failed." : "Couldn’t load presets."}</b> {error}
        </div>
      )}

      {!running && !idea && !error && (
        <div className="empty">Enter a topic above. Three ideas will appear here when the run finishes.</div>
      )}

      {!running && result && idea && (
        <>
          <div className="tabs" role="tablist">
            {result.ideas.map((x, i) => (
              <button
                key={x.idea_id}
                role="tab"
                aria-selected={i === active}
                className={`tab${i === active ? " on" : ""}`}
                onClick={() => setActive(i)}
              >
                <small>
                  IDEA {i + 1} · {x.feasibility_score}/10
                </small>
                <b>{x.niche}</b>
                <div className="meter">
                  <i style={{ width: `${x.feasibility_score * 10}%`, background: scoreColor(x.feasibility_score) }} />
                </div>
              </button>
            ))}
          </div>
          <IdeaReader idea={idea} result={result} sourceLabels={sourceLabels} />
        </>
      )}
    </main>
  );
}

function IdeaReader({
  idea,
  result,
  sourceLabels,
}: {
  idea: Idea;
  result: ResearchResult;
  sourceLabels: Record<string, string>;
}) {
  const { labels } = result;
  const competitors = idea.competitors ?? [];
  const evidence = idea.evidence ?? [];
  const type = result.profile.solution_types.find((t) => t.id === idea.solution_type);
  return (
    <div className="reader">
      <article className="doc">
        <h2>{idea.niche}</h2>
        <p className="dom">
          {idea.domain} · for {idea.target_user?.toLowerCase()}
        </p>
        <h4>{labels.problem}</h4>
        <p>{idea.problem_statement}</p>
        <h4>{labels.solution}</h4>
        <p>{idea.solution_approach}</p>
        <div className="gap">
          <h4>{labels.gap}</h4>
          <p>{idea.market_gap_summary}</p>
        </div>
        <h4>{labels.reasoning}</h4>
        <p>{idea.reasoning}</p>
      </article>

      <aside className="side">
        <div className="box">
          <h5>{labels.score}</h5>
          <div className="big" style={{ color: scoreColor(idea.feasibility_score) }}>
            {idea.feasibility_score}
            <small>/10</small>
          </div>
          <div className="kv first">
            <span>{labels.complexity}</span>
            <b>{capitalize(idea.complexity)}</b>
          </div>
          <div className="kv">
            <span>{labels.type}</span>
            <b>{type?.label ?? idea.solution_type}</b>
          </div>
          <div className="kv">
            <span>{labels.resources}</span>
            <b>{idea.required_resources?.join(", ") || "None"}</b>
          </div>
        </div>

        <div className="box">
          <h5>{labels.competitors}</h5>
          {competitors.length === 0 && <p className="muted">None found.</p>}
          {competitors.map((c) => (
            <div className="c" key={c.name}>
              <b>
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noopener noreferrer">
                    {c.name}
                  </a>
                ) : (
                  c.name
                )}
                <em>{c.pricing}</em>
              </b>
              {c.gaps?.[0] && <p>{c.gaps[0]}</p>}
            </div>
          ))}
        </div>

        <div className="box">
          <h5>Evidence</h5>
          {evidence.length === 0 && <p className="muted">None recorded.</p>}
          <ul className="ev">
            {evidence.map((e, i) => (
              <li key={i}>
                <em>{sourceLabels[e.source] ?? e.source}</em>
                {e.finding}{" "}
                <a href={e.url} target="_blank" rel="noopener noreferrer">
                  {hostname(e.url)} ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
