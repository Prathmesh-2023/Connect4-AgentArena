import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const AgentInput = z.object({
  name: z.string().min(1).max(60),
  kind: z.enum(["llm", "minimax", "heuristic", "random"]),
  model: z.string().nullable().default(null),
  strategy: z.string().default("balanced"),
  temperature: z.number().min(0).max(2).default(0.4),
});

const MoveRequest = z.object({
  agentId: z.string().uuid(),
  board: z.string().length(42),
  player: z.union([z.literal(1), z.literal(2)]),
});

const GameInput = z.object({
  firstAgentId: z.string().uuid(),
  result: z.enum(["a", "b", "draw"]),
  finalBoard: z.string().length(42),
  moves: z.array(
    z.object({
      ply: z.number(),
      agentId: z.string().uuid(),
      col: z.number(),
      boardBefore: z.string(),
      confidence: z.number(),
      latencyMs: z.number(),
      inputTokens: z.number(),
      outputTokens: z.number(),
      legal: z.boolean(),
      decisionFactors: z.array(z.string()),
      bestMove: z.number(),
      moveScore: z.number(),
      blunder: z.boolean(),
    }),
  ),
});

const RecordMatchInput = z.object({
  agentAId: z.string().uuid(),
  agentBId: z.string().uuid(),
  format: z.string().default("single"),
  games: z.array(GameInput).min(1),
});

const ExperimentInput = z.object({
  name: z.string().min(1).max(80),
  agentAId: z.string().uuid(),
  agentBId: z.string().uuid(),
  numGames: z.number().int().min(1).max(9),
  strategyA: z.string().optional(),
  strategyB: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
});

export const listAgents = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchAgents } = await import("@/lib/arena.queries.server");
  return fetchAgents();
});

export const createAgent = createServerFn({ method: "POST" })
  .validator((input: unknown) => AgentInput.parse(input))
  .handler(async ({ data }) => {
    const { insertAgent } = await import("@/lib/arena.queries.server");
    return insertAgent(data);
  });

export const deleteAgent = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { removeAgent } = await import("@/lib/arena.queries.server");
    return removeAgent(data.id);
  });

export const requestMove = createServerFn({ method: "POST" })
  .validator((input: unknown) => MoveRequest.parse(input))
  .handler(async ({ data }) => {
    const { agentMove } = await import("@/lib/arena.queries.server");
    return agentMove(data.agentId, data.board, data.player);
  });

export const recordMatch = createServerFn({ method: "POST" })
  .validator((input: unknown) => RecordMatchInput.parse(input))
  .handler(async ({ data }) => {
    const { persistMatch } = await import("@/lib/arena.queries.server");
    return persistMatch(data);
  });

export const runExperiment = createServerFn({ method: "POST" })
  .validator((input: unknown) => ExperimentInput.parse(input))
  .handler(async ({ data }) => {
    const { executeExperiment } = await import("@/lib/arena.queries.server");
    return executeExperiment(data);
  });

export const getDashboard = createServerFn({ method: "GET" }).handler(async () => {
  const { dashboard } = await import("@/lib/arena.queries.server");
  return dashboard();
});

export const getLeaderboard = createServerFn({ method: "GET" }).handler(async () => {
  const { leaderboard } = await import("@/lib/arena.queries.server");
  return leaderboard();
});

export const listMatches = createServerFn({ method: "GET" }).handler(async () => {
  const { matches } = await import("@/lib/arena.queries.server");
  return matches();
});

export const getGame = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ gameId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { gameDetail } = await import("@/lib/arena.queries.server");
    return gameDetail(data.gameId);
  });

export const listExperiments = createServerFn({ method: "GET" }).handler(async () => {
  const { experiments } = await import("@/lib/arena.queries.server");
  return experiments();
});
