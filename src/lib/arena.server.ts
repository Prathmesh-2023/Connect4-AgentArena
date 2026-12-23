// Server-only arena orchestration: persistence, ELO and full-game simulation.

import { createClient } from "@supabase/supabase-js";
import { EMPTY_BOARD, applyMove, moveCount, status, type Board, type Player } from "@/lib/connect4";
import { assessMove } from "@/lib/engine/search";
import { decide } from "@/lib/agents/decide.server";
import type { AgentConfig, AgentDecision } from "@/lib/agents/types";

export type MoveRecord = {
  ply: number;
  agentId: string;
  col: number;
  boardBefore: Board;
  confidence: number;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  legal: boolean;
  decisionFactors: string[];
  bestMove: number;
  moveScore: number;
  blunder: boolean;
  fallback?: boolean;
  searchDepth?: number;
};

export function supabaseServer() {
  const url = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"]!;
  // console.log("[SUPABASE URL]", url);
  const key =
    process.env["SUPABASE_PUBLISHABLE_KEY"] ??
    process.env["SUPABASE_ANON_KEY"] ??
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export function expectedScore(a: number, b: number): number {
  return 1 / (1 + Math.pow(10, (b - a) / 400));
}

export function nextElo(rating: number, expected: number, actual: number, k = 24): number {
  return Math.round((rating + k * (actual - expected)) * 10) / 10;
}

export type PlayedMove = MoveRecord;

export type GameOutcome = {
  moves: PlayedMove[];
  finalBoard: Board;
  /** "a" | "b" | "draw" */
  result: "a" | "b" | "draw";
  firstAgentId: string;
};

/** Convert a raw agent decision into a fully evaluated move record. */
export function evaluateDecision(
  board: Board,
  player: Player,
  agentId: string,
  decision: AgentDecision,
  ply: number,
): MoveRecord {
  const quality = assessMove(board, player, decision.col, 4);
  return {
    ply,
    agentId,
    col: decision.col,
    boardBefore: board,
    confidence: decision.confidence,
    latencyMs: decision.latencyMs,
    inputTokens: decision.inputTokens,
    outputTokens: decision.outputTokens,
    legal: decision.legal,
    decisionFactors: decision.decisionFactors,
    bestMove: quality.bestMove,
    moveScore: quality.quality,
    blunder: quality.blunder,
    ...(decision.fallback ? { fallback: true } : {}),
    ...(decision.searchDepth ? { searchDepth: decision.searchDepth } : {}),
  };
}

/** Play one complete game between two agents. `first` moves as player 1. */
export async function playGame(
  first: AgentConfig,
  second: AgentConfig,
  agentAId: string,
): Promise<GameOutcome> {
  let board: Board = EMPTY_BOARD;
  const moves: PlayedMove[] = [];

  for (;;) {
    const state = status(board);
    if (state.state !== "playing") break;
    const player: Player = (moveCount(board) % 2 === 0 ? 1 : 2) as Player;
    const agent = player === 1 ? first : second;
    const decision = await decide(agent, board, player);
    moves.push(evaluateDecision(board, player, agent.id, decision, moves.length));
    board = applyMove(board, decision.col, player);
  }

  const final = status(board);
  let result: "a" | "b" | "draw" = "draw";
  if (final.state === "won") {
    const winner = final.player === 1 ? first : second;
    result = winner.id === agentAId ? "a" : "b";
  }
  return { moves, finalBoard: board, result, firstAgentId: first.id };
}
