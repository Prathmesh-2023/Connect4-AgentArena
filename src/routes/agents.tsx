import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { agentsQuery } from "@/lib/arena.queries";
import { createAgent, deleteAgent } from "@/lib/arena.functions";
import { DemoTag, Field, PageHeader } from "@/components/arena/primitives";
import { DEFAULT_GROQ_MODEL, GROQ_MODELS, STRATEGIES, modelLabel, strategyLabel } from "@/lib/agents/types";

export const Route = createFileRoute("/agents")({
  head: () => ({
    meta: [
      { title: "Agents — Connect4 Agentic Arena" },
      {
        name: "description",
        content:
          "Configure the competitors: pick a Groq model, a strategy persona and a temperature, or use deterministic baselines.",
      },
      { property: "og:title", content: "Agents — Connect4 Agentic Arena" },
      {
        property: "og:description",
        content: "Create LLM agents and deterministic baselines for the evaluation arena.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(agentsQuery),
  component: AgentsPage,
});

const KINDS = [
  { id: "llm", label: "LLM (Groq)" },
  { id: "minimax", label: "Minimax baseline" },
  { id: "heuristic", label: "Heuristic baseline" },
  { id: "random", label: "Random baseline" },
] as const;

function AgentsPage() {
  const { data: agents } = useSuspenseQuery(agentsQuery);
  const queryClient = useQueryClient();
  const create = useServerFn(createAgent);
  const remove = useServerFn(deleteAgent);

  const [name, setName] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("llm");
  const [model, setModel] = useState<string>(DEFAULT_GROQ_MODEL);
  const [strategy, setStrategy] = useState<string>("balanced");
  const [temperature, setTemperature] = useState(0.4);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await create({
        data: { name: name.trim(), kind, model: kind === "llm" ? model : null, strategy, temperature },
      });
      setName("");
      await queryClient.invalidateQueries();
      toast.success("Agent created");
    } catch (err) {
      toast.error("Could not create agent", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function destroy(id: string) {
    try {
      await remove({ data: { id } });
      await queryClient.invalidateQueries();
      toast.success("Agent deleted");
    } catch (err) {
      toast.error("Could not delete agent", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Roster"
        title="Agents"
        description="Each agent pairs a model with a strategy persona and a temperature. Deterministic baselines (minimax, heuristic, random) give the LLMs something calibrated to play against."
      />

      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="panel space-y-4 px-5 py-5">
          <Field label="Name">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Atlas-120B Tactical"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </Field>
          <Field label="Kind">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
          </Field>
          {kind === "llm" && (
            <Field label="Groq model">
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {GROQ_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Strategy">
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {STRATEGIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} — {s.blurb}
                </option>
              ))}
            </select>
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
          <button
            onClick={submit}
            disabled={busy || !name.trim()}
            className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {busy ? "Creating…" : "Create agent"}
          </button>
        </div>

        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="label-caps border-b border-border">
                <th className="px-5 py-3 text-left font-normal">Agent</th>
                <th className="px-3 py-3 text-left font-normal">Model</th>
                <th className="px-3 py-3 text-left font-normal">Strategy</th>
                <th className="px-3 py-3 text-right font-normal">Temp</th>
                <th className="px-3 py-3 text-right font-normal">ELO</th>
                <th className="px-3 py-3 text-right font-normal">W/L/D</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {agents.map((agent) => (
                <tr key={agent.id} className="border-b border-border/60 last:border-0">
                  <td className="px-5 py-3">
                    <span className="font-medium">{agent.name}</span>
                    {agent.is_demo && <DemoTag className="ml-2" />}
                  </td>
                  <td className="px-3 py-3 text-muted-foreground">{modelLabel(agent.model)}</td>
                  <td className="px-3 py-3 text-muted-foreground">{strategyLabel(agent.strategy)}</td>
                  <td className="num px-3 py-3 text-right">{Number(agent.temperature).toFixed(1)}</td>
                  <td className="num px-3 py-3 text-right text-primary">{Math.round(agent.elo)}</td>
                  <td className="num px-3 py-3 text-right">
                    {agent.wins}/{agent.losses}/{agent.draws}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => destroy(agent.id)}
                      className="text-xs text-muted-foreground transition-colors hover:text-destructive"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
