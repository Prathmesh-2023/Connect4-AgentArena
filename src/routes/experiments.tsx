import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { agentsQuery, experimentsQuery } from "@/lib/arena.queries";
import { runExperiment } from "@/lib/arena.functions";
import { DemoTag, EmptyState, Field, PageHeader } from "@/components/arena/primitives";
import { STRATEGIES } from "@/lib/agents/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/experiments")({
  head: () => ({
    meta: [
      { title: "Experiments — Connect4 Agentic Arena" },
      {
        name: "description",
        content:
          "Run batch experiments between two agents and compare aggregate win rate, move quality, blunders and token cost.",
      },
      { property: "og:title", content: "Experiments — Connect4 Agentic Arena" },
      {
        property: "og:description",
        content: "Configure strategy and temperature, run a series of games, and read the aggregate report.",
      },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(agentsQuery),
      context.queryClient.ensureQueryData(experimentsQuery),
    ]),
  component: ExperimentsPage,
});

function ExperimentsPage() {
  const { data: agents } = useSuspenseQuery(agentsQuery);
  const { data: runs } = useSuspenseQuery(experimentsQuery);
  const queryClient = useQueryClient();
  const run = useServerFn(runExperiment);

  const [name, setName] = useState("New experiment");
  const [aId, setAId] = useState(() => agents[0]?.id ?? "");
  const [bId, setBId] = useState(() => agents[1]?.id ?? agents[0]?.id ?? "");
  const [numGames, setNumGames] = useState(3);
  const [strategyA, setStrategyA] = useState("balanced");
  const [strategyB, setStrategyB] = useState("tactical");
  const [temperature, setTemperature] = useState(0.4);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await run({
        data: { name, agentAId: aId, agentBId: bId, numGames, strategyA, strategyB, temperature },
      });
      await queryClient.invalidateQueries();
      toast.success("Experiment complete", { description: `${numGames} games recorded.` });
    } catch (err) {
      toast.error("Experiment failed", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Batch evaluation"
        title="Experiments"
        description="Run a series of games between two agents with overridden strategy and temperature, then read the aggregate report: score, move quality, blunders, latency and token cost per side."
      />

      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="panel space-y-4 px-5 py-5">
          <Field label="Experiment name">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </Field>
          <Field label="Agent A">
            <select
              value={aId}
              onChange={(e) => setAId(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Strategy A">
            <select
              value={strategyA}
              onChange={(e) => setStrategyA(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {STRATEGIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} — {s.blurb}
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
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Strategy B">
            <select
              value={strategyB}
              onChange={(e) => setStrategyB(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {STRATEGIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} — {s.blurb}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label={`Games (${numGames})`}>
              <input
                type="range"
                min={1}
                max={9}
                step={2}
                value={numGames}
                onChange={(e) => setNumGames(Number(e.target.value))}
                className="w-full accent-[var(--primary)]"
              />
            </Field>
            <Field label={`Temperature (${temperature.toFixed(1)})`}>
              <input
                type="range"
                min={0}
                max={1.2}
                step={0.1}
                value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
                className="w-full accent-[var(--primary)]"
              />
            </Field>
          </div>
          <button
            onClick={submit}
            disabled={busy || !aId || !bId}
            className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {busy ? "Running games…" : "Run experiment"}
          </button>
          <p className="text-xs text-muted-foreground">
            LLM experiments call Groq once per move, so a longer series takes a while and consumes tokens.
          </p>
        </div>

        <div className="space-y-4">
          {runs.length === 0 && (
            <EmptyState title="No experiments yet" body="Configure a matchup on the left and run it." />
          )}
          {runs.map((exp) => (
            <article key={exp.id} className="panel px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">{exp.name}</h2>
                  <p className="text-xs text-muted-foreground">
                    {exp.agentA} vs {exp.agentB} · {exp.numGames} games
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {exp.isDemo && <DemoTag />}
                  <span className="num text-lg">
                    {exp.results.scoreA ?? 0}–{exp.results.scoreB ?? 0}
                  </span>
                </div>
              </div>

              {exp.results.agentA && exp.results.agentB && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {(
                    [
                      { label: exp.agentA, s: exp.results.agentA, tone: "p1" as const },
                      { label: exp.agentB, s: exp.results.agentB, tone: "p2" as const },
                    ]
                  ).map(({ label, s, tone }) => (
                    <div key={tone} className="rounded-md border border-border px-4 py-3">
                      <p className="flex items-center gap-2 text-sm font-medium">
                        <span className={cn("h-2 w-2 rounded-full", tone === "p1" ? "bg-p1" : "bg-p2")} />
                        {label}
                      </p>
                      <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
                        <div>
                          <dt className="label-caps">Quality</dt>
                          <dd className="num">{s.moveQuality.toFixed(2)}</dd>
                        </div>
                        <div>
                          <dt className="label-caps">Blunders</dt>
                          <dd className="num">{s.blunders}</dd>
                        </div>
                        <div>
                          <dt className="label-caps">Conf.</dt>
                          <dd className="num">{s.avgConfidence.toFixed(2)}</dd>
                        </div>
                        <div>
                          <dt className="label-caps">Latency</dt>
                          <dd className="num">{s.avgLatency} ms</dd>
                        </div>
                        <div>
                          <dt className="label-caps">Tokens</dt>
                          <dd className="num">{s.tokens.toLocaleString()}</dd>
                        </div>
                        <div>
                          <dt className="label-caps">Illegal</dt>
                          <dd className="num">{s.illegal}</dd>
                        </div>
                      </dl>
                    </div>
                  ))}
                </div>
              )}

              {exp.results.perGame && exp.results.perGame.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {exp.results.perGame.map((g) => (
                    <span
                      key={g.game}
                      className={cn(
                        "num rounded border px-2 py-0.5 text-xs",
                        g.result === "a"
                          ? "border-p1/50 text-p1"
                          : g.result === "b"
                            ? "border-p2/50 text-p2"
                            : "border-border text-muted-foreground",
                      )}
                    >
                      G{g.game}: {g.result === "draw" ? "draw" : g.result === "a" ? "A" : "B"} · {g.moves} moves
                    </span>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
