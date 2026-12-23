// Secure server-only Groq access. GROQ_API_KEY never leaves the server.

import { legalMoves, renderBoardForPrompt, type Board, type Player } from "@/lib/connect4";
import { tacticalHints } from "@/lib/engine/search";
import {
  DEFAULT_GROQ_MODEL,
  GROQ_MODELS,
  isSupportedGroqModel,
  type AgentConfig,
  type AgentDecision,
} from "./types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export class GroqError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly kind:
      | "missing_key"
      | "rate_limit"
      | "unavailable_model"
      | "invalid_request"
      | "invalid_json"
      | "auth"
      | "network"
      | "unknown" = "unknown",
  ) {
    super(message);
    this.name = "GroqError";
  }
}

const STRATEGY_PROMPTS: Record<string, string> = {
  balanced:
    "Weigh attack and defence evenly. Prefer central control and moves that keep several plans alive.",
  tactical:
    "Play the sharpest tactical move. Prioritise immediate wins, forced blocks, double threats and forks.",
  aggressive:
    "Build your own threats as fast as possible. Accept some risk to create double-threat positions.",
  defensive:
    "Neutralise the opponent's plans first. Never allow an immediate or one-move-forced loss.",
  deep_planner:
    "Think several plies ahead about the resulting structure, odd/even threat parity and long-term traps.",
};

export function buildPrompt(board: Board, player: Player, strategy: string) {
  const hints = tacticalHints(board, player);
  const legal = legalMoves(board);
  const system = [
    "You are a Connect 4 engine competing in an evaluation arena.",
    `Playing style: ${STRATEGY_PROMPTS[strategy] ?? STRATEGY_PROMPTS["balanced"]}`,
    "You are 'Y', the opponent is 'O'. Row 0 is the top row; pieces fall to the lowest empty row.",
    "Reply with JSON ONLY, no prose, no explanation of your reasoning process:",
    '{"move": 3, "confidence": 0.9, "decision_factors": ["controls center"]}',
    "decision_factors must be at most 3 short public-facing phrases (max 6 words each). Never include private reasoning.",
  ].join("\n");

  const user = [
    renderBoardForPrompt(board, player),
    "",
    `Legal columns: ${legal.join(", ")}`,
    hints.winningNow.length ? `You win immediately by playing: ${hints.winningNow.join(", ")}` : "",
    hints.mustBlock.length
      ? `Opponent wins next move unless you play: ${hints.mustBlock.join(", ")}`
      : "",
    "Choose your move.",
  ]
    .filter(Boolean)
    .join("\n");

  return { system, user };
}

type GroqResponse = {
  choices?: Array<{ message?: { content?: string } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  error?: { message?: string; code?: string };
};

function extractJson(text: string): {
  move: unknown;
  confidence?: unknown;
  decision_factors?: unknown;
} {
  const fenced = text.replace(/```json/gi, "```").split("```");
  const candidates = [text, ...fenced];
  for (const candidate of candidates) {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start === -1 || end <= start) continue;
    try {
      return JSON.parse(candidate.slice(start, end + 1));
    } catch {
      continue;
    }
  }
  throw new GroqError("Model did not return parseable JSON", undefined, "invalid_json");
}

export async function callGroqAgent(
  agent: AgentConfig,
  board: Board,
  player: Player,
): Promise<AgentDecision> {
  const apiKey = process.env["GROQ_API_KEY"];
  if (!apiKey) {
    throw new GroqError(
      "GROQ_API_KEY is not configured. Add it to run live LLM agents.",
      undefined,
      "missing_key",
    );
  }

  const model = isSupportedGroqModel(agent.model) ? agent.model! : DEFAULT_GROQ_MODEL;
  if (agent.model && !isSupportedGroqModel(agent.model)) {
    throw new GroqError(
      `Unsupported Groq model: ${agent.model}. Allowed models are ${GROQ_MODELS.map((m) => m.id).join(", ")}.`,
      undefined,
      "unavailable_model",
    );
  }
    
  const usesQwenThinkingControls = model === "qwen/qwen3.8-27b";
  const usesGptOss = model.startsWith("openai/gpt-oss");
  const { system, user } = buildPrompt(board, player, agent.strategy);
  const started = Date.now();

  let response: Response;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    response = await fetch(GROQ_URL, {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
      model,
      temperature: agent.temperature,
      max_tokens: 300,
      response_format: { type: "json_object" },

      ...(usesQwenThinkingControls
        ? {
            reasoning_effort: "none",
            reasoning_format: "hidden",
          }
        : usesGptOss
          ? {
              reasoning_effort: "medium",
              include_reasoning: false,
            }
          : {}),

      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    }).finally(() => clearTimeout(timeout));
  } catch (cause) {
    if (cause instanceof Error && cause.name === "AbortError") {
      throw new GroqError(
        "Groq request timed out after 20s. Try a smaller model or retry.",
        undefined,
        "network",
      );
    }
    throw new GroqError(`Network error contacting Groq: ${String(cause)}`, undefined, "network");
  }

  const latencyMs = Date.now() - started;
  const payload = (await response.json().catch(() => ({}))) as GroqResponse;

  if (!response.ok) {
    const message =
    payload.error?.message ??
    `Groq request failed (${response.status})`;

  console.error("[Groq API Error]", {
    model,
    status: response.status,
    message,
  });

    if (response.status === 429) throw new GroqError(message, 429, "rate_limit");
    if (response.status === 401 || response.status === 403)
      throw new GroqError(message, response.status, "auth");
    if (response.status === 404)
      throw new GroqError(message, 404, "unavailable_model");
    if (response.status === 400)
      throw new GroqError(message, 400, "invalid_request");
    throw new GroqError(message, response.status, "unknown");
  }

  const content = payload.choices?.[0]?.message?.content ?? "";
  const parsed = extractJson(content);
  const rawMove = Number(parsed.move);
  const confidence = Number(parsed.confidence);
  const factors = Array.isArray(parsed.decision_factors)
    ? parsed.decision_factors.filter((f): f is string => typeof f === "string").slice(0, 3)
    : [];

  return {
    col: Number.isFinite(rawMove) ? Math.trunc(rawMove) : -1,
    confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0.5,
    decisionFactors: factors.map((f) => f.slice(0, 60)),
    latencyMs,
    inputTokens: payload.usage?.prompt_tokens ?? 0,
    outputTokens: payload.usage?.completion_tokens ?? 0,
    legal: true,
  };
}
