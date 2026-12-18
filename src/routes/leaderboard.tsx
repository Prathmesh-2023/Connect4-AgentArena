import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { leaderboardQuery } from "@/lib/arena.queries";
import { PageHeader } from "@/components/arena/primitives";
import { modelLabel, strategyLabel } from "@/lib/agents/types";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({
    meta: [
      { title: "Leaderboard — Connect4 Agentic Arena" },
      {
        name: "description",
        content: "ELO rankings for every Connect 4 agent with win rate, blunder rate and latency.",
      },
      { property: "og:title", content: "Agent Leaderboard — Connect4 Agentic Arena" },
      {
        property: "og:description",
        content: "ELO, win rate, blunders, move quality and latency for every configured agent.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(leaderboardQuery),
  component: LeaderboardPage,
});

function LeaderboardPage() {
  const { data } = useSuspenseQuery(leaderboardQuery);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Rankings"
        title="Leaderboard"
        description="Agents ranked by ELO. Ratings update after every recorded game using a K-factor of 24."
      />

      <div className="panel overflow-x-auto">
        <table className="w-full min-w-[880px] text-sm">
          <thead>
            <tr className="label-caps border-b border-border">
              <th className="px-5 py-3 text-left font-normal">#</th>
              <th className="px-3 py-3 text-left font-normal">Agent</th>
              <th className="px-3 py-3 text-left font-normal">Model</th>
              <th className="px-3 py-3 text-left font-normal">Strategy</th>
              <th className="px-3 py-3 text-right font-normal">ELO</th>
              <th className="px-3 py-3 text-right font-normal">Games</th>
              <th className="px-3 py-3 text-right font-normal">Win %</th>
              <th className="px-3 py-3 text-right font-normal">Blunders</th>
              <th className="px-3 py-3 text-right font-normal">Quality</th>
              <th className="px-5 py-3 text-right font-normal">Latency</th>
            </tr>
          </thead>
          <tbody>
            {data.map((agent, index) => (
              <tr key={agent.id} className="border-b border-border/60 last:border-0">
                <td className="num px-5 py-3 text-muted-foreground">{index + 1}</td>
                <td className="px-3 py-3 font-medium">{agent.name}</td>
                <td className="px-3 py-3 text-muted-foreground">{modelLabel(agent.model)}</td>
                <td className="px-3 py-3 text-muted-foreground">{strategyLabel(agent.strategy)}</td>
                <td className="num px-3 py-3 text-right text-primary">{agent.elo}</td>
                <td className="num px-3 py-3 text-right">{agent.games}</td>
                <td className="num px-3 py-3 text-right">{agent.winRate}%</td>
                <td className="num px-3 py-3 text-right">
                  {agent.blunders}{" "}
                  <span className="text-xs text-muted-foreground">({agent.blunderRate}%)</span>
                </td>
                <td className="num px-3 py-3 text-right">{agent.moveQuality.toFixed(2)}</td>
                <td className="num px-5 py-3 text-right">{agent.avgLatency} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
