// Server-only data access + aggregation for the arena.

import type { Board, Player } from "@/lib/connect4";
import { decide } from "@/lib/agents/decide.server";
import {
  DEFAULT_GROQ_MODEL,
  isFallbackDecision,
  isSupportedGroqModel,
  type AgentConfig,
} from "@/lib/agents/types";
import {
  evaluateDecision,
  expectedScore,
  nextElo,
  playGame,
  supabaseServer,
  type MoveRecord,
} from "@/lib/arena.server";

export type AgentRow = {
  id: string;
  name: string;
  kind: string;
  model: string | null;
  strategy: string;
  temperature: number;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  is_demo: boolean;
  created_at: string;
};

export type AgentStats = AgentRow & {
  games: number;
  winRate: number;
  moves: number;
  blunders: number;
  blunderRate: number;
  avgLatency: number;
  avgConfidence: number;
  moveQuality: number;
  tokens: number;
  illegalMoves: number;
};

// This is a real persistent competitor, not a UI-only placeholder. It can be
// selected in the arena and included in recorded matches.
const MINIMAX_BASELINE = {
  id: "2cfcd11d-6c40-4b18-8c2f-000000000001",
  name: "Minimax",
  kind: "minimax",
  model: null,
  strategy: "deep_planner",
  temperature: 0,
  elo: 1400,
  wins: 0,
  losses: 0,
  draws: 0,
  is_demo: false,
} as const;

async function ensureMinimaxBaseline() {
  const supabase = supabaseServer();
  const { data, error } = await supabase.from("agents").select("id").eq("kind", "minimax").limit(1);
  if (error) throw new Error(error.message);
  if (data?.length) return;

  const { error: insertError } = await supabase.from("agents").insert(MINIMAX_BASELINE);
  // Concurrent page loads can try to seed the same fixed UUID. In that case,
  // the other request already created the baseline we need.
  if (insertError && !/duplicate key/i.test(insertError.message))
    throw new Error(insertError.message);
}

function normalizeAgentRow(row: AgentRow): AgentRow {
  // Migrate the retired Qwen ID to its supported successor.
  const modelMigrations: Record<string, string> = {
    "qwen/qwen3.6-27b": DEFAULT_GROQ_MODEL,
  };

  let normalizedModel = row.model;

  if (row.kind === "llm") {
    normalizedModel = normalizedModel
      ? (modelMigrations[normalizedModel] ?? normalizedModel)
      : DEFAULT_GROQ_MODEL;
  }

  const migratedQwen = row.kind === "llm" && row.model === "qwen/qwen3.6-27b";

  const sanitizedName = migratedQwen && row.name === "Qwen 3.6 27B" ? "Qwen 3.8 27B" : row.name;

  return {
    ...row,
    model: normalizedModel,
    name: sanitizedName ?? row.name,
  };
}

function shouldIncludeAgent(row: AgentRow): boolean {
  if (row.kind === "llm" && row.model && !isSupportedGroqModel(row.model)) return false;
  if (row.kind === "llm" && !row.model) return false;
  return true;
}

function toConfig(row: AgentRow): AgentConfig {
  const normalized = normalizeAgentRow(row);
  return {
    id: normalized.id,
    name: normalized.name,
    kind: normalized.kind as AgentConfig["kind"],
    model: normalized.model,
    strategy: normalized.strategy,
    temperature: Number(normalized.temperature),
  };
}

export async function fetchAgents(): Promise<AgentRow[]> {
  await ensureMinimaxBaseline();

  const supabase = supabaseServer();

  const { data, error } = await supabase
    .from("agents")
    .select("*")
    .order("elo", { ascending: false });

  if (error) throw new Error(error.message);

  return (data ?? []).map(normalizeAgentRow).filter(shouldIncludeAgent) as AgentRow[];
}

export async function insertAgent(input: {
  name: string;
  kind: string;
  model: string | null;
  strategy: string;
  temperature: number;
}): Promise<AgentRow> {
  const supabase = supabaseServer();
  const normalizedModel =
    input.kind === "llm"
      ? isSupportedGroqModel(input.model)
        ? input.model
        : DEFAULT_GROQ_MODEL
      : null;
  const { data, error } = await supabase
    .from("agents")
    .insert({ ...input, model: normalizedModel })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as AgentRow;
}

export async function removeAgent(id: string) {
  const supabase = supabaseServer();
  const { error } = await supabase.from("agents").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return { ok: true };
}

async function getAgent(id: string): Promise<AgentRow> {
  const supabase = supabaseServer();
  const { data, error } = await supabase.from("agents").select("*").eq("id", id).single();
  if (error) throw new Error(error.message);
  return normalizeAgentRow(data as AgentRow);
}

export async function agentMove(agentId: string, board: Board, player: Player) {
  const agent = await getAgent(agentId);
  const decision = await decide(toConfig(agent), board, player);
  const record = evaluateDecision(board, player, agentId, decision, 0);
  return { ...record, agentName: agent.name };
}

type PersistInput = {
  agentAId: string;
  agentBId: string;
  format: string;
  games: Array<{
    firstAgentId: string;
    result: "a" | "b" | "draw";
    finalBoard: string;
    moves: Array<Omit<MoveRecord, "error">>;
  }>;
  experimentId?: string;
  isDemo?: boolean;
};

export async function persistMatch(input: PersistInput) {
  const supabase = supabaseServer();
  const [agentA, agentB] = await Promise.all([getAgent(input.agentAId), getAgent(input.agentBId)]);

  let scoreA = 0;
  let scoreB = 0;
  for (const g of input.games) {
    if (g.result === "a") scoreA++;
    else if (g.result === "b") scoreB++;
  }
  const winnerId = scoreA === scoreB ? null : scoreA > scoreB ? agentA.id : agentB.id;

  const { data: match, error: matchError } = await supabase
    .from("matches")
    .insert({
      agent_a_id: agentA.id,
      agent_b_id: agentB.id,
      experiment_id: input.experimentId ?? null,
      format: input.format,
      status: "complete",
      winner_agent_id: winnerId,
      score_a: scoreA,
      score_b: scoreB,
      is_demo: input.isDemo ?? false,
    })
    .select()
    .single();
  if (matchError) throw new Error(matchError.message);

  let eloA = Number(agentA.elo);
  let eloB = Number(agentB.elo);
  let winsA = agentA.wins;
  let winsB = agentB.wins;
  let lossesA = agentA.losses;
  let lossesB = agentB.losses;
  let drawsA = agentA.draws;
  let drawsB = agentB.draws;

  for (const [index, game] of input.games.entries()) {
    const { data: gameRow, error: gameError } = await supabase
      .from("games")
      .insert({
        match_id: match.id,
        game_index: index,
        first_agent_id: game.firstAgentId,
        result: game.result,
        winner_agent_id: game.result === "a" ? agentA.id : game.result === "b" ? agentB.id : null,
        moves_count: game.moves.length,
        final_board: game.finalBoard,
        is_demo: input.isDemo ?? false,
      })
      .select()
      .single();
    if (gameError) throw new Error(gameError.message);

    if (game.moves.length) {
      const { error: movesError } = await supabase.from("moves").insert(
        game.moves.map((m) => ({
          game_id: gameRow.id,
          agent_id: m.agentId,
          ply: m.ply,
          col: m.col,
          board_before: m.boardBefore,
          confidence: m.confidence,
          latency_ms: Math.round(m.latencyMs),
          input_tokens: m.inputTokens,
          output_tokens: m.outputTokens,
          legal: m.legal,
          decision_factors: m.decisionFactors,
          best_move: m.bestMove,
          move_score: m.moveScore,
          blunder: m.blunder,
          is_demo: input.isDemo ?? false,
        })),
      );
      if (movesError) throw new Error(movesError.message);
    }

    const actualA = game.result === "a" ? 1 : game.result === "draw" ? 0.5 : 0;
    const expA = expectedScore(eloA, eloB);
    const newA = nextElo(eloA, expA, actualA);
    const newB = nextElo(eloB, 1 - expA, 1 - actualA);
    eloA = newA;
    eloB = newB;
    if (game.result === "a") {
      winsA++;
      lossesB++;
    } else if (game.result === "b") {
      winsB++;
      lossesA++;
    } else {
      drawsA++;
      drawsB++;
    }
  }

  await supabase
    .from("agents")
    .update({ elo: eloA, wins: winsA, losses: lossesA, draws: drawsA })
    .eq("id", agentA.id);
  await supabase
    .from("agents")
    .update({ elo: eloB, wins: winsB, losses: lossesB, draws: drawsB })
    .eq("id", agentB.id);

  return { matchId: match.id as string, scoreA, scoreB, eloA, eloB };
}

export async function executeExperiment(input: {
  name: string;
  agentAId: string;
  agentBId: string;
  numGames: number;
  strategyA?: string | undefined;
  strategyB?: string | undefined;
  temperature?: number | undefined;
}) {
  const supabase = supabaseServer();
  const [rowA, rowB] = await Promise.all([getAgent(input.agentAId), getAgent(input.agentBId)]);
  const configA: AgentConfig = {
    ...toConfig(rowA),
    strategy: input.strategyA ?? rowA.strategy,
    temperature: input.temperature ?? Number(rowA.temperature),
  };
  const configB: AgentConfig = {
    ...toConfig(rowB),
    strategy: input.strategyB ?? rowB.strategy,
    temperature: input.temperature ?? Number(rowB.temperature),
  };

  const { data: experiment, error: expError } = await supabase
    .from("experiments")
    .insert({
      name: input.name,
      agent_a_id: rowA.id,
      agent_b_id: rowB.id,
      num_games: input.numGames,
      status: "running",
      config: {
        strategyA: configA.strategy,
        strategyB: configB.strategy,
        temperature: input.temperature ?? null,
      },
    })
    .select()
    .single();
  if (expError) throw new Error(expError.message);

  const games: PersistInput["games"] = [];
  for (let i = 0; i < input.numGames; i++) {
    // Alternate the first player between games.
    const first = i % 2 === 0 ? configA : configB;
    const second = i % 2 === 0 ? configB : configA;
    const outcome = await playGame(first, second, configA.id);
    games.push({
      firstAgentId: outcome.firstAgentId,
      result: outcome.result,
      finalBoard: outcome.finalBoard,
      moves: outcome.moves,
    });
  }

  const persisted = await persistMatch({
    agentAId: configA.id,
    agentBId: configB.id,
    format: `experiment-${input.numGames}`,
    games,
    experimentId: experiment.id,
  });

  const allMoves = games.flatMap((g) => g.moves);
  const movesFor = (id: string) => allMoves.filter((m) => m.agentId === id);
  const summarise = (id: string) => {
    const ms = movesFor(id);
    const measured = ms.filter((m) => !isFallbackDecision(m));
    const n = Math.max(1, ms.length);
    return {
      moves: ms.length,
      avgLatency: Math.round(
        measured.reduce((s, m) => s + m.latencyMs, 0) / Math.max(1, measured.length),
      ),
      avgConfidence: Number(
        (measured.reduce((s, m) => s + m.confidence, 0) / Math.max(1, measured.length)).toFixed(3),
      ),
      moveQuality: Number((ms.reduce((s, m) => s + m.moveScore, 0) / n).toFixed(3)),
      blunders: ms.filter((m) => m.blunder).length,
      tokens: measured.reduce((s, m) => s + m.inputTokens + m.outputTokens, 0),
      illegal: ms.filter((m) => !m.legal).length,
    };
  };

  const results = {
    scoreA: persisted.scoreA,
    scoreB: persisted.scoreB,
    draws: games.filter((g) => g.result === "draw").length,
    avgGameLength: Number((allMoves.length / games.length).toFixed(1)),
    perGame: games.map((g, i) => ({ game: i + 1, result: g.result, moves: g.moves.length })),
    agentA: summarise(configA.id),
    agentB: summarise(configB.id),
  };

  await supabase
    .from("experiments")
    .update({ status: "complete", results })
    .eq("id", experiment.id);

  return { experimentId: experiment.id as string, matchId: persisted.matchId, results };
}

type MoveRow = {
  agent_id: string;
  latency_ms: number | null;
  confidence: number | null;
  move_score: number | null;
  blunder: boolean;
  legal: boolean;
  input_tokens: number;
  output_tokens: number;
  decision_factors: unknown;
};

async function agentStats(agents: AgentRow[]): Promise<AgentStats[]> {
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("moves")
    .select(
      "agent_id, latency_ms, confidence, move_score, blunder, legal, input_tokens, output_tokens, decision_factors",
    );
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as MoveRow[];

  return agents.map((agent) => {
    const ms = rows.filter((r) => r.agent_id === agent.id);
    const measured = ms.filter((r) => {
      const decisionFactors = Array.isArray(r.decision_factors)
        ? r.decision_factors.filter((factor): factor is string => typeof factor === "string")
        : [];
      return !isFallbackDecision({ decisionFactors });
    });
    const n = Math.max(1, ms.length);
    const games = agent.wins + agent.losses + agent.draws;
    return {
      ...agent,
      elo: Number(agent.elo),
      games,
      winRate: games ? Number(((agent.wins / games) * 100).toFixed(1)) : 0,
      moves: ms.length,
      blunders: ms.filter((r) => r.blunder).length,
      blunderRate: ms.length
        ? Number(((ms.filter((r) => r.blunder).length / ms.length) * 100).toFixed(1))
        : 0,
      avgLatency: Math.round(
        measured.reduce((s, r) => s + (r.latency_ms ?? 0), 0) / Math.max(1, measured.length),
      ),
      avgConfidence: Number(
        (
          measured.reduce((s, r) => s + Number(r.confidence ?? 0), 0) / Math.max(1, measured.length)
        ).toFixed(2),
      ),
      moveQuality: Number((ms.reduce((s, r) => s + Number(r.move_score ?? 0), 0) / n).toFixed(3)),
      tokens: measured.reduce((s, r) => s + r.input_tokens + r.output_tokens, 0),
      illegalMoves: ms.filter((r) => !r.legal).length,
    };
  });
}

export async function leaderboard(): Promise<AgentStats[]> {
  const agents = await fetchAgents();
  const stats = await agentStats(agents);
  return stats.sort((a, b) => b.elo - a.elo);
}

export type MatchSummary = {
  id: string;
  created_at: string;
  format: string;
  score_a: number;
  score_b: number;
  is_demo: boolean;
  agentA: string | null;
  agentB: string | null;
  winner: string | null;
  games: Array<{ id: string; game_index: number; result: string; moves_count: number }>;
};

export async function matches(): Promise<MatchSummary[]> {
  const supabase = supabaseServer();
  const [{ data: matchRows, error }, agents] = await Promise.all([
    supabase.from("matches").select("*").order("created_at", { ascending: false }).limit(40),
    fetchAgents(),
  ]);
  if (error) throw new Error(error.message);
  const ids = (matchRows ?? []).map((m) => m.id as string);
  const { data: gameRows } = ids.length
    ? await supabase.from("games").select("*").in("match_id", ids).order("game_index")
    : { data: [] as Array<Record<string, unknown>> };

  const name = (id: string | null) => agents.find((a) => a.id === id)?.name ?? null;

  return (matchRows ?? []).map((m) => ({
    id: m.id as string,
    created_at: m.created_at as string,
    format: m.format as string,
    score_a: m.score_a as number,
    score_b: m.score_b as number,
    is_demo: m.is_demo as boolean,
    agentA: name(m.agent_a_id as string | null),
    agentB: name(m.agent_b_id as string | null),
    winner: name(m.winner_agent_id as string | null),
    games: (gameRows ?? [])
      .filter((g) => g["match_id"] === m.id)
      .map((g) => ({
        id: g["id"] as string,
        game_index: g["game_index"] as number,
        result: g["result"] as string,
        moves_count: g["moves_count"] as number,
      })),
  }));
}

export async function gameDetail(gameId: string) {
  const supabase = supabaseServer();
  const { data: game, error } = await supabase.from("games").select("*").eq("id", gameId).single();
  if (error) throw new Error(error.message);
  const { data: match } = await supabase
    .from("matches")
    .select("*")
    .eq("id", game.match_id as string)
    .single();
  const { data: moveRows, error: movesError } = await supabase
    .from("moves")
    .select("*")
    .eq("game_id", gameId)
    .order("ply");
  if (movesError) throw new Error(movesError.message);
  const agents = await fetchAgents();
  const name = (id: string | null) => agents.find((a) => a.id === id)?.name ?? "Unknown";

  return {
    game: {
      id: game.id as string,
      result: game.result as string,
      movesCount: game.moves_count as number,
      finalBoard: game.final_board as string,
      isDemo: game.is_demo as boolean,
      createdAt: game.created_at as string,
    },
    match: match
      ? {
          id: match.id as string,
          agentA: name(match.agent_a_id as string | null),
          agentB: name(match.agent_b_id as string | null),
          agentAId: match.agent_a_id as string,
          agentBId: match.agent_b_id as string,
          format: match.format as string,
          scoreA: match.score_a as number,
          scoreB: match.score_b as number,
        }
      : null,
    moves: (moveRows ?? []).map((m) => ({
      ply: m["ply"] as number,
      col: m["col"] as number,
      agentId: m["agent_id"] as string,
      agentName: name(m["agent_id"] as string | null),
      boardBefore: m["board_before"] as string,
      confidence: Number(m["confidence"] ?? 0),
      latencyMs: (m["latency_ms"] as number) ?? 0,
      inputTokens: m["input_tokens"] as number,
      outputTokens: m["output_tokens"] as number,
      legal: m["legal"] as boolean,
      decisionFactors: (m["decision_factors"] as string[]) ?? [],
      bestMove: m["best_move"] as number,
      moveScore: Number(m["move_score"] ?? 0),
      blunder: m["blunder"] as boolean,
    })),
  };
}

export async function dashboard() {
  const [board, recent] = await Promise.all([leaderboard(), matches()]);
  const allMoves = board.reduce((s, a) => s + a.moves, 0);
  const weightedLatency = board.reduce((s, a) => s + a.avgLatency * a.moves, 0);
  const totalGames = board.reduce((s, a) => s + a.games, 0) / 2;
  return {
    totalGames: Math.round(totalGames),
    activeAgents: board.length,
    topAgent: board[0] ?? null,
    avgLatency: allMoves ? Math.round(weightedLatency / allMoves) : 0,
    totalTokens: board.reduce((s, a) => s + a.tokens, 0),
    avgMoveQuality: board.length
      ? Number((board.reduce((s, a) => s + a.moveQuality, 0) / board.length).toFixed(3))
      : 0,
    demoOnly: recent.every((m) => m.is_demo),
    leaderboard: board,
    recentMatches: recent.slice(0, 8),
  };
}

export type AgentSummary = {
  moves: number;
  avgLatency: number;
  avgConfidence: number;
  moveQuality: number;
  blunders: number;
  tokens: number;
  illegal: number;
};

export type ExperimentResults = {
  scoreA?: number;
  scoreB?: number;
  draws?: number;
  avgGameLength?: number;
  perGame?: Array<{ game: number; result: string; moves: number }>;
  agentA?: AgentSummary;
  agentB?: AgentSummary;
};

export async function experiments() {
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from("experiments")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  const agents = await fetchAgents();
  const name = (id: string | null) => agents.find((a) => a.id === id)?.name ?? "Unknown";
  return (data ?? []).map((e) => ({
    id: e.id as string,
    name: e.name as string,
    agentA: name(e.agent_a_id as string | null),
    agentB: name(e.agent_b_id as string | null),
    numGames: e.num_games as number,
    status: e.status as string,
    isDemo: e.is_demo as boolean,
    createdAt: e.created_at as string,
    results: (e.results ?? {}) as ExperimentResults,
  }));
}
