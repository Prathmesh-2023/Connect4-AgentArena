// Secure server-only Groq access. GROQ_API_KEY never leaves the server.

import { isLegal, legalMoves, renderBoardForPrompt, type Board, type Player } from "@/lib/connect4";
import { tacticalHints } from "@/lib/engine/search";
import {
  DEFAULT_GROQ_MODEL,
  GROQ_MODELS,
  isSupportedGroqModel,
  type AgentConfig,
  type AgentDecision,
} from "./types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MAX_RATE_LIMIT_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 500;
const MAX_RETRY_DELAY_MS = 4_000;
const REQUEST_TIMEOUT_MS = 20_000;

export class GroqError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly kind:
      | "missing_key"
      | "rate_limit"
      | "unavailable_model"
      | "unauthorized"
      | "forbidden"
      | "not_found"
      | "invalid_request"
      | "invalid_json"
      | "network"
      | "unknown" = "unknown",
    readonly latencyMs = 0,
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
  choices?: Array<{ message?: { content?: string | null } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  error?: { message?: string; code?: string; type?: string };
  message?: string;
};

function extractJson(text: string, latencyMs: number): Record<string, unknown> {
  const fenced = text.replace(/```json/gi, "```").split("```");
  const candidates = [text, ...fenced];
  for (const candidate of candidates) {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start === -1 || end <= start) continue;
    try {
      const value: unknown = JSON.parse(candidate.slice(start, end + 1));
      if (value && typeof value === "object" && !Array.isArray(value)) {
        return value as Record<string, unknown>;
      }
    } catch {
      continue;
    }
  }
  throw new GroqError("Model did not return parseable JSON", undefined, "invalid_json", latencyMs);
}

type GroqChatRequest = {
  model: string;
  temperature: number;
  max_completion_tokens: number;
  response_format: { type: "json_object" };
  reasoning_effort?: "none" | "medium";
  reasoning_format?: "hidden";
  messages: Array<{ role: "system" | "user"; content: string }>;
};

/** Build only model parameters supported by the selected Groq model. */
export function buildGroqChatRequest(
  model: string,
  temperature: number,
  system: string,
  user: string,
): GroqChatRequest {
  const shared = {
    model,
    temperature,
    max_completion_tokens: 300,
    response_format: { type: "json_object" as const },
    messages: [
      { role: "system" as const, content: system },
      { role: "user" as const, content: user },
    ],
  };

  if (model === "qwen/qwen3.8-27b") {
    return { ...shared, reasoning_effort: "none", reasoning_format: "hidden" };
  }

  if (model.startsWith("openai/gpt-oss")) {
    return { ...shared, reasoning_effort: "medium", reasoning_format: "hidden" };
  }

  return shared;
}

function classifyHttpError(status: number): GroqError["kind"] {
  switch (status) {
    case 400:
      return "invalid_request";
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 429:
      return "rate_limit";
    default:
      return "unknown";
  }
}

function parseGroqResponse(rawBody: string): GroqResponse | undefined {
  try {
    const value: unknown = JSON.parse(rawBody);
    return value && typeof value === "object" ? (value as GroqResponse) : undefined;
  } catch {
    return undefined;
  }
}

function retryDelayMs(response: Response, retryNumber: number): number {
  const retryAfter = response.headers.get("retry-after");
  const retryAfterSeconds = retryAfter ? Number(retryAfter) : Number.NaN;
  const exponentialDelay = RETRY_BASE_DELAY_MS * 2 ** retryNumber;
  const requestedDelay = Number.isFinite(retryAfterSeconds)
    ? retryAfterSeconds * 1_000
    : exponentialDelay;
  return Math.min(MAX_RETRY_DELAY_MS, Math.max(exponentialDelay, requestedDelay));
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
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

  const { system, user } = buildPrompt(board, player, agent.strategy);
  const started = Date.now();

  const requestBody = JSON.stringify(buildGroqChatRequest(model, agent.temperature, system, user));
  let payload: GroqResponse | undefined;
  let response: Response | undefined;

  for (let retryNumber = 0; retryNumber <= MAX_RATE_LIMIT_RETRIES; retryNumber++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      response = await fetch(GROQ_URL, {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
        body: requestBody,
      }).finally(() => clearTimeout(timeout));
    } catch (cause) {
      const latencyMs = Date.now() - started;
      if (cause instanceof Error && cause.name === "AbortError") {
        throw new GroqError(
          `Groq request timed out after ${REQUEST_TIMEOUT_MS / 1_000}s.`,
          undefined,
          "network",
          latencyMs,
        );
      }
      throw new GroqError(
        `Network error contacting Groq: ${String(cause)}`,
        undefined,
        "network",
        latencyMs,
      );
    }

    const rawBody = await response.text();
    payload = parseGroqResponse(rawBody);

    if (response.ok) break;

    const kind = classifyHttpError(response.status);
    const message =
      payload?.error?.message ??
      payload?.message ??
      (rawBody.trim() || `Groq request failed (${response.status})`);

    console.error("[Groq API Error]", {
      model,
      status: response.status,
      kind,
      attempt: retryNumber + 1,
      code: payload?.error?.code,
      type: payload?.error?.type,
      message,
      retryAfter: response.headers.get("retry-after"),
    });

    if (response.status !== 429 || retryNumber === MAX_RATE_LIMIT_RETRIES) {
      throw new GroqError(message, response.status, kind, Date.now() - started);
    }

    const delay = retryDelayMs(response, retryNumber);
    console.warn("[Groq rate limit] retrying", { model, delayMs: delay });
    await sleep(delay);
  }

  if (!response || !response.ok) {
    throw new GroqError(
      "Groq request failed after retries.",
      response?.status,
      "unknown",
      Date.now() - started,
    );
  }

  const latencyMs = Date.now() - started;

  const content = payload?.choices?.[0]?.message?.content ?? "";
  const parsed = extractJson(content, latencyMs);
  const rawMove =
    typeof parsed["move"] === "number"
      ? parsed["move"]
      : typeof parsed["move"] === "string" && /^\d+$/.test(parsed["move"])
        ? Number(parsed["move"])
        : Number.NaN;
  const col = Number.isInteger(rawMove) ? rawMove : -1;
  if (!Number.isInteger(rawMove)) {
    throw new GroqError(
      "Model JSON did not contain an integer move",
      undefined,
      "invalid_json",
      latencyMs,
    );
  }

  const confidence =
    typeof parsed["confidence"] === "number"
      ? parsed["confidence"]
      : typeof parsed["confidence"] === "string" && parsed["confidence"].trim() !== ""
        ? Number(parsed["confidence"])
        : Number.NaN;
  const rawFactors = parsed["decision_factors"];
  const factorValues = Array.isArray(rawFactors)
    ? rawFactors
    : typeof rawFactors === "string"
      ? rawFactors.split(/[,;\n]/)
      : [];
  const factors = factorValues
    .filter((factor): factor is string => typeof factor === "string")
    .map((factor) => factor.trim())
    .filter(Boolean)
    .slice(0, 3);

  return {
    col,
    confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0.5,
    decisionFactors: factors.map((f) => f.slice(0, 60)),
    latencyMs,
    inputTokens: payload?.usage?.prompt_tokens ?? 0,
    outputTokens: payload?.usage?.completion_tokens ?? 0,
    legal: isLegal(board, col),
  };
}
