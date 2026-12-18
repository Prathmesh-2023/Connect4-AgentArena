import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";

import { leaderboardQuery } from "@/lib/arena.queries";
import { Field, PageHeader } from "@/components/arena/primitives";
import { modelLabel, strategyLabel } from "@/lib/agents/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/compare")({
  head: () => ({
    meta: [
      { title: "Compare Agents — Connect4 Agentic Arena" },
      {
        name: "description",
        content:
          "Side-by-side comparison of two agents across ELO, win rate, move quality, blunders, latency and tokens.",
      },
      { property: "og:title", content: "Compare Agents — Connect4 Agentic Arena" },
      {
        property: "og:description",
        content: "Which model reasons better under pressure? Compare two agents metric by metric.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(leaderboardQuery),
  component: ComparePage,
});

type Row = {
  key: string;
  label: string;
  a: number;
  b: number;
  format: (n: number) => string;
  higherIsBetter: boolean;
};

function ComparePage() {
  const { data: agents } = useSuspenseQuery(leaderboardQuery);
  const [aId, setAId] = useState(() => agents[0]?.id ?? "");
  const [bId, setBId] = useState(() => agents[1]?.id ?? agents[0]?.id ?? "");

  const a = agents.find((x) => x.id === aId);
  const b = agents.find((x) => x.id === bId);

  const rows: Row[] =
    a && b
      ? [
          { key: "elo", label: "ELO", a: a.elo, b: b.elo, format: (n) => String(Math.round(n)), higherIsBetter: true },
          { key: "win", label: "Win rate", a: a.winRate, b: b.winRate, format: (n) => `${n}%`, higherIsBetter: true },
          { key: "games", label: "Games", a: a.games, b: b.games, format: String, higherIsBetter: true },
          {
            key: "quality",
            label: "Move quality",
            a: a.moveQuality,
            b: b.moveQuality,
            format: (n) => n.toFixed(2),
            higherIsBetter: true,
          },
          {
            key: "blunder",
            label: "Blunder rate",
            a: a.blunderRate,
            b: b.blunderRate,
            format: (n) => `${n}%`,
            higherIsBetter: false,
          },
          {
            key: "conf",
            label: "Avg confidence",
            a: a.avgConfidence,
            b: b.avgConfidence,
            format: (n) => n.toFixed(2),
            higherIsBetter: true,
          },
          {
            key: "latency",
            label: "Avg latency",
            a: a.avgLatency,
            b: b.avgLatency,
            format: (n) => `${Math.round(n)} ms`,
            higherIsBetter: false,
          },
          {
            key: "tokens",
            label: "Tokens used",
            a: a.tokens,
            b: b.tokens,
            format: (n) => n.toLocaleString(),
            higherIsBetter: false,
          },
          {
            key: "illegal",
            label: "Illegal moves",
            a: a.illegalMoves,
            b: b.illegalMoves,
            format: String,
            higherIsBetter: false,
          },
        ]
      : [];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Head to head"
        title="Compare agents"
        description="Put two competitors side by side across every evaluated dimension: rating, accuracy, reliability and cost."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Agent A">
          <select
            value={aId}
            onChange={(e) => setAId(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Agent B">
          <select
            value={bId}
            onChange={(e) => setBId(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {a && b && (
        <div className="panel divide-y divide-border/60">
          <div className="grid grid-cols-3 gap-4 px-5 py-4">
            <div>
              <p className="text-sm font-medium">{a.name}</p>
              <p className="text-xs text-muted-foreground">
                {modelLabel(a.model)} · {strategyLabel(a.strategy)}
              </p>
            </div>
            <p className="label-caps self-center text-center">metric</p>
            <div className="text-right">
              <p className="text-sm font-medium">{b.name}</p>
              <p className="text-xs text-muted-foreground">
                {modelLabel(b.model)} · {strategyLabel(b.strategy)}
              </p>
            </div>
          </div>

          {rows.map((row) => {
            const aWins = row.higherIsBetter ? row.a > row.b : row.a < row.b;
            const bWins = row.higherIsBetter ? row.b > row.a : row.b < row.a;
            const total = Math.max(Math.abs(row.a) + Math.abs(row.b), 0.0001);
            return (
              <div key={row.key} className="grid grid-cols-3 items-center gap-4 px-5 py-3">
                <div className="space-y-1.5">
                  <p className={cn("num text-sm", aWins && "text-primary")}>{row.format(row.a)}</p>
                  <div className="h-1 rounded-full bg-muted">
                    <div
                      className="h-1 rounded-full bg-p1"
                      style={{ width: `${(Math.abs(row.a) / total) * 100}%`, marginLeft: "auto" }}
                    />
                  </div>
                </div>
                <p className="text-center text-xs text-muted-foreground">{row.label}</p>
                <div className="space-y-1.5 text-right">
                  <p className={cn("num text-sm", bWins && "text-primary")}>{row.format(row.b)}</p>
                  <div className="h-1 rounded-full bg-muted">
                    <div
                      className="h-1 rounded-full bg-p2"
                      style={{ width: `${(Math.abs(row.b) / total) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
