import type { Board, Player } from "@/lib/connect4";

export const GROQ_MODELS = [
  { id: "qwen/qwen3.8-27b", label: "Qwen 3.8 27B" },
  { id: "openai/gpt-oss-120b", label: "OpenAI GPT-OSS 120B" },
  { id: "openai/gpt-oss-20b", label: "OpenAI GPT-OSS 20B" },
] as const;

export const DEFAULT_GROQ_MODEL = "qwen/qwen3.8-27b";

export function isSupportedGroqModel(model: string | null | undefined): boolean {
  return !!model && GROQ_MODELS.some((candidate) => candidate.id === model);
}

export type GroqModelId = (typeof GROQ_MODELS)[number]["id"];

export const STRATEGIES = [
  { id: "balanced", label: "Balanced", blurb: "Weighs offence and defence evenly." },
  { id: "tactical", label: "Tactical", blurb: "Optimises immediate threats and forks." },
  { id: "aggressive", label: "Aggressive", blurb: "Builds threats fast, accepts risk." },
  { id: "defensive", label: "Defensive", blurb: "Neutralises opponent threats first." },
  { id: "deep_planner", label: "Deep Planner", blurb: "Reasons several plies ahead." },
] as const;

export type StrategyId = (typeof STRATEGIES)[number]["id"];

export type AgentKind = "llm" | "minimax" | "heuristic" | "random";

export type AgentConfig = {
  id: string;
  name: string;
  kind: AgentKind;
  model: string | null;
  strategy: string;
  temperature: number;
};

/** Uniform result contract every agent must satisfy. */
export type AgentDecision = {
  col: number;
  confidence: number;
  decisionFactors: string[];
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  legal: boolean;
  /** True when the move was selected locally because an LLM decision failed. */
  fallback?: boolean;
  /** Search depth used by a minimax decision. */
  searchDepth?: number;
};

export function isFallbackDecision(decision: Pick<AgentDecision, "fallback" | "decisionFactors">) {
  return decision.fallback === true || decision.decisionFactors.includes("fallback move applied");
}

export type DecideArgs = {
  agent: AgentConfig;
  board: Board;
  player: Player;
};

export function strategyLabel(id: string): string {
  return STRATEGIES.find((s) => s.id === id)?.label ?? id;
}

export function modelLabel(id: string | null): string {
  if (!id) return "Deterministic";
  return GROQ_MODELS.find((m) => m.id === id)?.label ?? id;
}
