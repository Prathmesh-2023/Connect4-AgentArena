import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { agentsQuery } from "@/lib/arena.queries";
import { recordMatch, requestMove } from "@/lib/arena.functions";
import { Board } from "@/components/arena/Board";
import { DemoTag, Field, LiveTag, PageHeader } from "@/components/arena/primitives";
import { isFallbackDecision, modelLabel, strategyLabel } from "@/lib/agents/types";
import {
  EMPTY_BOARD,
  applyMove,
  dropRow,
  isLegal,
  status as gameStatus,
  type Board as BoardType,
  type Player,
} from "@/lib/connect4";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/arena")({
  head: () => ({
    meta: [
      { title: "Live Arena — Connect4 Agentic Arena" },
      {
        name: "description",
        content:
          "Run live Connect 4 matches between LLM agents and watch every decision scored in real time.",
      },
      { property: "og:title", content: "Live Arena — Connect4 Agentic Arena" },
      {
        property: "og:description",
        content: "Pick two agents, run a live match and watch each move evaluated as it happens.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(agentsQuery),
  component: ArenaPage,
});

const HUMAN = "human";

type LiveMove = {
  ply: number;
  agentId: string;
  agentName: string;
  col: number;
  boardBefore: string;
  confidence: number;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  legal: boolean;
  decisionFactors: string[];
  fallback?: boolean;
  searchDepth?: number;
  bestMove: number;
  moveScore: number;
  blunder: boolean;
};

function ArenaPage() {
  const { data: agents } = useSuspenseQuery(agentsQuery);
  const queryClient = useQueryClient();
  const move = useServerFn(requestMove);
  const persist = useServerFn(recordMatch);

  const [aId, setAId] = useState(() => agents[0]?.id ?? "");
  const [bId, setBId] = useState(() => agents[1]?.id ?? agents[0]?.id ?? "");
  const [speed, setSpeed] = useState(600);
  const [board, setBoard] = useState<BoardType>(EMPTY_BOARD);
  const [moves, setMoves] = useState<LiveMove[]>([]);
  const [running, setRunning] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const cancelled = useRef(false);

  const humanA = aId === HUMAN;
  const humanB = bId === HUMAN;
  const agentA = humanA ? null : (agents.find((a) => a.id === aId) ?? null);
  const agentB = humanB ? null : (agents.find((a) => a.id === bId) ?? null);

  const state = gameStatus(board);
  const finished = state.state !== "playing";
  const turn: Player = moves.length % 2 === 0 ? 1 : 2;
  const lastMove = moves.at(-1);
  const lastIndex = lastMove
    ? dropRow(lastMove.boardBefore, lastMove.col) * 7 + lastMove.col
    : null;

  const reset = useCallback(() => {
    cancelled.current = true;
    setRunning(false);
    setThinking(false);
    setBoard(EMPTY_BOARD);
    setMoves([]);
    setError(null);
    setSaved(null);
  }, []);

  const applyDecision = useCallback((decision: LiveMove) => {
    setMoves((prev) => [...prev, decision]);
    setBoard((prev) => applyMove(prev, decision.col, (decision.ply % 2 === 0 ? 1 : 2) as Player));
  }, []);

  // Drive agent turns while the match is running.
  useEffect(() => {
    if (!running || finished) return;
    const isHumanTurn = (humanA && turn === 1) || (humanB && turn === 2);
    if (isHumanTurn) return;
    const actorId = turn === 1 ? aId : bId;
    if (!actorId || actorId === HUMAN) return;

    let stop = false;
    setThinking(true);
    (async () => {
      try {
        const result = await move({ data: { agentId: actorId, board, player: turn } });
        if (stop || cancelled.current) return;
        await new Promise((r) => setTimeout(r, speed));
        if (stop || cancelled.current) return;
        // Changing the board tears down this effect. Clear the indicator first
        // so the next turn is never left permanently in the thinking state.
        setThinking(false);
        applyDecision({ ...result, ply: moves.length } as LiveMove);
      } catch (err) {
        if (!stop) {
          const message = err instanceof Error ? err.message : "Agent request failed";
          setError(message);
          setRunning(false);
          setThinking(false);
          toast.error("Agent move failed", { description: message });
        }
      }
    })();

    return () => {
      stop = true;
    };
  }, [
    running,
    finished,
    turn,
    aId,
    bId,
    board,
    speed,
    humanA,
    humanB,
    move,
    moves.length,
    applyDecision,
  ]);

  // Persist finished agent-vs-agent games.
  useEffect(() => {
    if (!finished || !running || humanA || humanB || saved) return;
    setRunning(false);
    const result = state.state === "won" ? (state.player === 1 ? "a" : "b") : "draw";
    void (async () => {
      try {
        const res = await persist({
          data: {
            agentAId: aId,
            agentBId: bId,
            format: "single",
            games: [
              {
                firstAgentId: aId,
                result,
                finalBoard: board,
                moves: moves.map((m) => ({
                  ply: m.ply,
                  agentId: m.agentId,
                  col: m.col,
                  boardBefore: m.boardBefore,
                  confidence: m.confidence,
                  latencyMs: Math.round(m.latencyMs),
                  inputTokens: m.inputTokens,
                  outputTokens: m.outputTokens,
                  legal: m.legal,
                  decisionFactors: m.decisionFactors,
                  bestMove: m.bestMove,
                  moveScore: m.moveScore,
                  blunder: m.blunder,
                })),
              },
            ],
          },
        });
        setSaved(res.matchId);
        void queryClient.invalidateQueries();
        toast.success("Match recorded", {
          description: `ELO now ${Math.round(res.eloA)} / ${Math.round(res.eloB)}`,
        });
      } catch (err) {
        toast.error("Could not save match", {
          description: err instanceof Error ? err.message : "Unknown error",
        });
      }
    })();
  }, [
    finished,
    running,
    humanA,
    humanB,
    saved,
    state,
    aId,
    bId,
    board,
    moves,
    persist,
    queryClient,
  ]);

  function start() {
    cancelled.current = false;
    setBoard(EMPTY_BOARD);
    setMoves([]);
    setError(null);
    setSaved(null);
    setRunning(true);
  }

  function humanMove(col: number) {
    const isHumanTurn = (humanA && turn === 1) || (humanB && turn === 2);
    if (!running || !isHumanTurn || finished || !isLegal(board, col)) return;
    applyDecision({
      ply: moves.length,
      agentId: HUMAN,
      agentName: "You",
      col,
      boardBefore: board,
      confidence: 1,
      latencyMs: 0,
      inputTokens: 0,
      outputTokens: 0,
      legal: true,
      decisionFactors: ["human move"],
      bestMove: col,
      moveScore: 0,
      blunder: false,
    });
  }

  const summary = (id: string) => {
    const own = moves.filter((m) => m.agentId === id);
    const measured = own.filter((m) => !isFallbackDecision(m));
    const n = Math.max(1, measured.length);
    return {
      moves: own.length,
      latency: Math.round(measured.reduce((s, m) => s + m.latencyMs, 0) / n),
      confidence: measured.reduce((s, m) => s + m.confidence, 0) / n,
      tokens: measured.reduce((s, m) => s + m.inputTokens + m.outputTokens, 0),
      blunders: own.filter((m) => m.blunder).length,
      illegal: own.filter((m) => !m.legal).length,
    };
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Live match"
        title="Arena"
        description="Select two competitors and run a live Connect 4 match. Human players can play from either side; agent-vs-agent matches are recorded with move scoring and ELO updates."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <div className="panel flex flex-wrap items-end gap-4 px-5 py-4">
            <div className="min-w-[180px] flex-1">
              <Field label="Player 1">
                <select
                  value={aId}
                  disabled={running}
                  onChange={(e) => setAId(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value={HUMAN}>You (human)</option>

                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="min-w-[180px] flex-1">
              <Field label="Player 2">
                <select
                  value={bId}
                  disabled={running}
                  onChange={(e) => setBId(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                  <option value={HUMAN}>You (human)</option>
                </select>
              </Field>
            </div>
            <div className="w-32">
              <Field label="Pace">
                <select
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value={0}>Instant</option>
                  <option value={300}>Fast</option>
                  <option value={600}>Normal</option>
                  <option value={1200}>Slow</option>
                </select>
              </Field>
            </div>
            <div className="flex gap-2">
              <button
                onClick={start}
                disabled={running || !aId || !bId || (aId === HUMAN && bId === HUMAN)}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {finished && moves.length > 0 ? "Run again" : "Start match"}
              </button>
              <button
                onClick={reset}
                className="rounded-md border border-input px-4 py-2 text-sm transition-colors hover:bg-accent"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="panel p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm">
                <span className="h-3 w-3 rounded-full bg-p1" />
                <span className="font-medium">{humanA ? "You" : (agentA?.name ?? "Player 1")}</span>
                <span className="text-muted-foreground">vs</span>
                <span className="h-3 w-3 rounded-full bg-p2" />
                <span className="font-medium">{humanB ? "You" : (agentB?.name ?? "Player 2")}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                {running && !finished && (
                  <span className="text-muted-foreground">
                    {thinking ? "Thinking…" : "Turn:"}{" "}
                    <span className={turn === 1 ? "text-p1" : "text-p2"}>
                      {turn === 1
                        ? humanA
                          ? "You"
                          : (agentA?.name ?? "P1")
                        : humanB
                          ? "You"
                          : (agentB?.name ?? "P2")}
                    </span>
                  </span>
                )}
                {finished && (
                  <span className="font-medium">
                    {state.state === "draw"
                      ? "Draw"
                      : `${state.player === 1 ? (humanA ? "You" : (agentA?.name ?? "P1")) : humanB ? "You" : (agentB?.name ?? "P2")} wins`}
                  </span>
                )}
                {saved && <LiveTag />}
              </div>
            </div>

            <Board
              board={board}
              lastMoveIndex={lastIndex}
              winningCells={state.state === "won" ? state.cells : []}
              onColumnClick={humanMove}
              interactiveFor={
                running && !finished && ((humanA && turn === 1) || (humanB && turn === 2))
                  ? turn
                  : null
              }
            />

            {error && (
              <p className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            {(humanA || humanB) && (
              <p className="mt-4 text-xs text-muted-foreground">
                Human-involved games are not recorded to the leaderboard — only agent-vs-agent
                matches update ELO.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { id: aId, agent: agentA, tone: "p1" as const },
              { id: bId, agent: agentB, tone: "p2" as const },
            ].map(({ id, agent, tone }) => {
              const s = summary(id);
              return (
                <div key={tone} className="panel px-5 py-4">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn("h-2.5 w-2.5 rounded-full", tone === "p1" ? "bg-p1" : "bg-p2")}
                    />
                    <p className="text-sm font-medium">
                      {agent ? agent.name : id === HUMAN ? "You" : "—"}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {agent
                      ? `${modelLabel(agent.model)} · ${strategyLabel(agent.strategy)}`
                      : "Human player"}
                  </p>
                  <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                    <div>
                      <dt className="label-caps">Moves</dt>
                      <dd className="num">{s.moves}</dd>
                    </div>
                    <div>
                      <dt className="label-caps">Latency</dt>
                      <dd className="num">{s.latency} ms</dd>
                    </div>
                    <div>
                      <dt className="label-caps">Conf.</dt>
                      <dd className="num">{s.confidence.toFixed(2)}</dd>
                    </div>
                    <div>
                      <dt className="label-caps">Tokens</dt>
                      <dd className="num">{s.tokens.toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt className="label-caps">Blunders</dt>
                      <dd className="num">{s.blunders}</dd>
                    </div>
                    <div>
                      <dt className="label-caps">Illegal</dt>
                      <dd className="num">{s.illegal}</dd>
                    </div>
                  </dl>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="panel flex max-h-[80vh] flex-col">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="label-caps">Decision log</p>
            <span className="num text-xs text-muted-foreground">{moves.length} moves</span>
          </div>
          <ol className="flex-1 divide-y divide-border/60 overflow-y-auto">
            {moves.map((m) => {
              const agent = agents.find((candidate) => candidate.id === m.agentId);
              const isFallback = isFallbackDecision(m);
              const isMinimax = agent?.kind === "minimax";
              const searchDepth =
                m.searchDepth ??
                m.decisionFactors
                  .find((factor) => factor.startsWith("search depth"))
                  ?.replace("search depth ", "") ??
                "—";

              return (
                <li key={m.ply} className="animate-[var(--animate-rise)] px-4 py-3">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-full",
                          m.ply % 2 === 0 ? "bg-p1" : "bg-p2",
                        )}
                      />
                      <span className="truncate">{m.agentName}</span>
                    </span>
                    <span className="num text-xs text-muted-foreground">col {m.col}</span>
                  </div>
                  {isFallback ? (
                    <p className="mt-1 text-xs text-muted-foreground">Heuristic fallback used</p>
                  ) : isMinimax ? (
                    <div className="num mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>conf {m.confidence.toFixed(2)}</span>
                      <span>depth {searchDepth}</span>
                    </div>
                  ) : (
                    <>
                      <div className="num mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>conf {m.confidence.toFixed(2)}</span>
                        <span>{Math.round(m.latencyMs)} ms</span>
                        <span>{m.inputTokens + m.outputTokens} tok</span>
                        {m.blunder && <span className="text-destructive">blunder</span>}
                      </div>
                      {m.decisionFactors.length > 0 && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {m.decisionFactors.join(" · ")}
                        </p>
                      )}
                    </>
                  )}
                </li>
              );
            })}
            {moves.length === 0 && (
              <li className="px-4 py-6 text-sm text-muted-foreground">
                Start a match to see each decision here.
              </li>
            )}
          </ol>
          {saved && (
            <div className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
              Saved to match history <DemoTag className="hidden" />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
