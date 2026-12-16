import { queryOptions } from "@tanstack/react-query";
import {
  getDashboard,
  getGame,
  getLeaderboard,
  listAgents,
  listExperiments,
  listMatches,
} from "@/lib/arena.functions";

export const dashboardQuery = queryOptions({
  queryKey: ["dashboard"],
  queryFn: () => getDashboard(),
});

export const agentsQuery = queryOptions({
  queryKey: ["agents"],
  queryFn: () => listAgents(),
});

export const leaderboardQuery = queryOptions({
  queryKey: ["leaderboard"],
  queryFn: () => getLeaderboard(),
});

export const matchesQuery = queryOptions({
  queryKey: ["matches"],
  queryFn: () => listMatches(),
});

export const experimentsQuery = queryOptions({
  queryKey: ["experiments"],
  queryFn: () => listExperiments(),
});

export const gameQuery = (gameId: string) =>
  queryOptions({
    queryKey: ["game", gameId],
    queryFn: () => getGame({ data: { gameId } }),
  });
