import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { dashboardQuery } from "@/lib/arena.queries";
import { DemoTag, PageHeader, Stat } from "@/components/arena/primitives";
import { modelLabel, strategyLabel } from "@/lib/agents/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Connect4 Agentic Arena" },
      {
        name: "description",
        content:
          "Evaluation dashboard for LLM Connect 4 agents: ELO leaderboard, win rates, blunder rates, latency and token usage.",
      },
      { property: "og:title", content: "Connect4 Agentic Arena — Evaluation Dashboard" },
      {
        property: "og:description",
        content:
          "Compare how LLM models and agent strategies decide in a deterministic competitive environment.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(dashboardQuery),
  component: Dashboard,
});

function Dashboard() {
  const { data } = useSuspenseQuery(dashboardQuery);

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="LLM agent evaluation"
        title="Connect4 Agentic Arena"
        description="An arena for evaluating how different LLM models and agent strategies make decisions in a deterministic competitive environment. Every move is scored against a minimax reference for quality, blunders, latency, tokens and confidence."
        actions={
          <Link
            to="/arena"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Open Live Arena
          </Link>
        }
      />

      {data.demoOnly && data.recentMatches.length > 0 && (
        <p className="panel border-warning/30 bg-warning/5 px-4 py-3 text-sm text-muted-foreground">
          <DemoTag className="mr-2" /> All results below are simulated demo data, shown so the
          evaluation surface is populated before you run live Groq matches. Live results are tagged
          separately everywhere they appear.
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total games" value={data.totalGames} hint="Completed games across all matches" />
        <Stat label="Active agents" value={data.activeAgents} hint="Configured competitors" />
        <Stat
          label="Top agent"
          value={data.topAgent ? data.topAgent.name : "—"}
          hint={data.topAgent ? `${data.topAgent.elo} ELO` : "No agents yet"}
          tone="primary"
        />
        <Stat
          label="Average latency"
          value={`${data.avgLatency} ms`}
          hint={`${data.totalTokens.toLocaleString()} tokens used`}
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-5">
        <div className="panel lg:col-span-3">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold">Leaderboard</h2>
            <Link to="/leaderboard" className="text-xs text-primary hover:underline">
              Full rankings
            </Link>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="label-caps border-b border-border">
                <th className="px-5 py-2 text-left font-normal">Agent</th>
                <th className="px-3 py-2 text-right font-normal">ELO</th>
                <th className="px-3 py-2 text-right font-normal">Win %</th>
                <th className="px-5 py-2 text-right font-normal">Blunder %</th>
              </tr>
            </thead>
            <tbody>
              {data.leaderboard.slice(0, 6).map((agent) => (
                <tr key={agent.id} className="border-b border-border/60 last:border-0">
                  <td className="px-5 py-2.5">
                    <div className="font-medium">{agent.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {modelLabel(agent.model)} · {strategyLabel(agent.strategy)}
                    </div>
                  </td>
                  <td className="num px-3 py-2.5 text-right">{agent.elo}</td>
                  <td className="num px-3 py-2.5 text-right">{agent.winRate}%</td>
                  <td className="num px-5 py-2.5 text-right">{agent.blunderRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="panel lg:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold">Recent matches</h2>
            <Link to="/replays" className="text-xs text-primary hover:underline">
              Replays
            </Link>
          </div>
          <ul className="divide-y divide-border/60">
            {data.recentMatches.map((match) => (
              <li key={match.id} className="px-5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm">
                    {match.agentA} <span className="text-muted-foreground">vs</span> {match.agentB}
                  </span>
                  <span className="num text-sm">
                    {match.score_a}–{match.score_b}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{match.format}</span>
                  {match.is_demo && <DemoTag />}
                  {match.winner && <span>· {match.winner} won</span>}
                </div>
              </li>
            ))}
            {data.recentMatches.length === 0 && (
              <li className="px-5 py-6 text-sm text-muted-foreground">No matches recorded yet.</li>
            )}
          </ul>
        </div>
      </section>
    </div>
  );
}
