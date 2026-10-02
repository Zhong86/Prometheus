import type { PresetCatalog, ProfileOverrides, ResearchResult } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new Error(`Could not reach the Prometheus backend at ${API_URL}.`);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const detail = typeof body?.detail === "string" ? body.detail : JSON.stringify(body?.detail ?? "");
    throw new Error(detail || `Backend returned ${res.status}.`);
  }
  return res.json();
}

/** Presets with their editable profiles, plus the catalog of searchable sources. */
export function fetchPresets(signal?: AbortSignal): Promise<PresetCatalog> {
  return request("/api/presets", { signal });
}

/** Runs the Prometheus pipeline for a topic. Takes minutes, so callers should show progress. */
export function runResearch(
  topic: string,
  preset: string,
  overrides: ProfileOverrides,
  signal?: AbortSignal,
): Promise<ResearchResult> {
  return request("/api/research", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic, preset, overrides }),
    signal,
  });
}
