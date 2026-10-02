export interface Competitor {
  name: string;
  url?: string;
  pricing?: string;
  gaps?: string[];
}

export interface Evidence {
  source: string;
  finding: string;
  url: string;
}

export interface SolutionType {
  id: string;
  label: string;
  description: string;
}

export interface CustomSource {
  domain: string;
  hint?: string;
}

/** The user-editable part of a preset (mirrors backend app.models.profile.Profile). */
export interface Profile {
  audience: string;
  goal: string;
  constraints: string;
  feasibility_lens: string;
  score_anchors: string;
  solution_types: SolutionType[];
  sources: string[];
  custom_sources: CustomSource[];
  brief: string;
}

export type ProfileOverrides = Partial<Profile>;

export interface Labels {
  problem: string;
  solution: string;
  gap: string;
  reasoning: string;
  competitors: string;
  score: string;
  complexity: string;
  type: string;
  resources: string;
}

export interface Preset {
  id: string;
  label: string;
  description: string;
  placeholder: string;
  profile: Profile;
  labels: Labels;
}

export interface SourceInfo {
  key: string;
  label: string;
  domains: string[];
}

export interface PresetCatalog {
  presets: Preset[];
  sources: SourceInfo[];
}

export interface Idea {
  idea_id: number;
  preset: string;
  niche: string;
  domain: string;
  target_user: string;
  problem_statement: string;
  solution_type: string;
  solution_approach: string;
  market_gap_summary: string;
  reasoning: string;
  feasibility_score: number;
  complexity: string;
  required_resources?: string[];
  competitors?: Competitor[];
  evidence?: Evidence[];
}

export interface ResearchResult {
  topic: string;
  preset: string;
  profile: Profile;
  labels: Labels;
  ideas: Idea[];
}
