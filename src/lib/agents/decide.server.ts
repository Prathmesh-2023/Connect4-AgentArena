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
      console.error("[Agent decision fallback]", {
        agentId: agent.id,
        model: agent.model,
        kind: error.kind,
        status: error.status,
        message: error.message,
        latencyMs: error.latencyMs,
      });
      const fallback = heuristicDecision(board, player);
      if (!isLegal(board, fallback.col)) {
        const legal = legalMoves(board);
        throw new Error(
          `Heuristic fallback produced no legal move; available columns: ${legal.join(", ")}`,
        );
      }
      return {
        ...fallback,
        confidence: 0,
        latencyMs: 0,
        inputTokens: 0,
        outputTokens: 0,
        legal: true,
        fallback: true,
        decisionFactors: ["fallback move applied"],
      };
    }
    throw error;
  }

  if (!isLegal(board, decision.col)) {
    console.error("[Agent decision fallback]", {
      agentId: agent.id,
      model: agent.model,
      kind: "illegal_move",
      proposedColumn: decision.col,
      legalColumns: legalMoves(board),
    });
    const repaired = heuristicDecision(board, player);
    if (!isLegal(board, repaired.col)) {
      throw new Error(
        `Heuristic fallback produced no legal move; available columns: ${legalMoves(board).join(", ")}`,
      );
    }
    return {
      ...decision,
      col: repaired.col,
      confidence: 0,
      latencyMs: 0,
      inputTokens: 0,
      outputTokens: 0,
      legal: true,
      fallback: true,
      decisionFactors: ["fallback move applied"],
    };
  }

  return decision;
}
