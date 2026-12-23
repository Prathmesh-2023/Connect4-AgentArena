// Deterministic reference agents. Pure functions, no network.

import { legalMoves, type Board, type Player } from "@/lib/connect4";
import { bestMove, scoreMoves, tacticalHints } from "@/lib/engine/search";
import type { AgentDecision, StrategyId } from "./types";

export function depthForStrategy(strategy: string): number {
  switch (strategy as StrategyId) {
    case "deep_planner":
      return 6;
    case "tactical":
      return 5;
    case "defensive":
      return 5;
    case "aggressive":
      return 4;
    default:
      return 4;
  }
}

export function minimaxDecision(board: Board, player: Player, depth: number): AgentDecision {
  const started = Date.now();
  const scored = scoreMoves(board, player, depth);
  const best = bestMove(board, player, depth);
  const hints = tacticalHints(board, player);
  const spread = Math.max(...scored.map((s) => s.score)) - Math.min(...scored.map((s) => s.score));
  const factors: string[] = [];
  if (hints.winningNow.includes(best.col)) factors.push("completes a winning line");
  if (hints.mustBlock.includes(best.col)) factors.push("blocks opponent threat");
  if (best.col === 3) factors.push("controls center");
  factors.push(`search depth ${depth}`);
  return {
    col: best.col,
    confidence: Number(Math.min(0.99, 0.55 + Math.min(spread, 800) / 1800).toFixed(2)),
    decisionFactors: factors.slice(0, 3),
    latencyMs: Date.now() - started,
    inputTokens: 0,
    outputTokens: 0,
    legal: true,
    searchDepth: depth,
  };
}

export function heuristicDecision(board: Board, player: Player): AgentDecision {
  const started = Date.now();
  const hints = tacticalHints(board, player);
  const factors: string[] = [];
  let col: number;
  if (hints.winningNow.length) {
    col = hints.winningNow[0]!;
    factors.push("completes a winning line");
  } else if (hints.mustBlock.length) {
    col = hints.mustBlock[0]!;
    factors.push("blocks opponent threat");
  } else {
    const scored = scoreMoves(board, player, 1);
    col = scored.reduce((a, b) => (b.score > a.score ? b : a), scored[0]!).col;
    factors.push("maximises one-ply heuristic");
    if (col === 3) factors.push("controls center");
  }
  return {
    col,
    confidence: hints.winningNow.length ? 0.95 : hints.mustBlock.length ? 0.85 : 0.6,
    decisionFactors: factors,
    latencyMs: Date.now() - started,
    inputTokens: 0,
    outputTokens: 0,
    legal: true,
  };
}

export function randomDecision(board: Board): AgentDecision {
  const started = Date.now();
  const moves = legalMoves(board);
  const col = moves[Math.floor(Math.random() * moves.length)]!;
  return {
    col,
    confidence: Number((1 / moves.length).toFixed(2)),
    decisionFactors: ["uniform random baseline"],
    latencyMs: Date.now() - started,
    inputTokens: 0,
    outputTokens: 0,
    legal: true,
  };
}
