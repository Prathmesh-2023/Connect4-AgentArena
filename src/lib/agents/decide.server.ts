// Single entry point every agent kind goes through, so agents are interchangeable.

import { isLegal, legalMoves, type Board, type Player } from "@/lib/connect4";
import { depthForStrategy, heuristicDecision, minimaxDecision, randomDecision } from "./local";
import { callGroqAgent, GroqError } from "./groq.server";
import type { AgentConfig, AgentDecision } from "./types";

export async function decide(
  agent: AgentConfig,
  board: Board,
  player: Player,
): Promise<AgentDecision> {
  if (agent.kind === "minimax")
    return minimaxDecision(board, player, depthForStrategy(agent.strategy));
  if (agent.kind === "heuristic") return heuristicDecision(board, player);
  if (agent.kind === "random") return randomDecision(board);

  let decision: AgentDecision;
  try {
    decision = await callGroqAgent(agent, board, player);
  } catch (error) {
    if (error instanceof GroqError) {
      // A provider outage, unavailable model, or malformed response must not
      // freeze a live game. Record the failure and keep the game authoritative.
      const fallback = heuristicDecision(board, player);
      return {
        ...fallback,
        confidence: 0,
        latencyMs: error.latencyMs,
        legal: false,
        decisionFactors: [
          `Groq error: ${error.kind}${error.status ? ` (HTTP ${error.status})` : ""}`,
          "fallback move applied",
        ],
        error: error.message,
      };
    }
    throw error;
  }

  if (!isLegal(board, decision.col)) {
    const repaired = heuristicDecision(board, player);
    return {
      ...decision,
      col: repaired.col,
      legal: false,
      decisionFactors: ["illegal column proposed", "legal fallback applied"],
      error: `Model proposed illegal column ${decision.col}; legal columns are ${legalMoves(board).join(", ")}`,
    };
  }

  return decision;
}
