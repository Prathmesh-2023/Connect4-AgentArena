import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { gameQuery } from "@/lib/arena.queries";
import { Board } from "@/components/arena/Board";
import { DemoTag } from "@/components/arena/primitives";
import { EMPTY_BOARD, applyMove, dropRow, status as gameStatus, type Player } from "@/lib/connect4";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/replays/$gameId")({
  head: () => ({
    meta: [
      { title: "Game Replay — Connect4 Agentic Arena" },
      {
        name: "description",
        content: "Replay a recorded agent game move by move with confidence, latency and move quality.",
      },
      { property: "og:title", content: "Game Replay — Connect4 Agentic Arena" },
      {
        property: "og:description",
        content: "Inspect each agent decision against the minimax reference move.",
      },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(gameQuery(params.gameId)),
  component: ReplayPage,
});

function ReplayPage() {
  const { gameId } = Route.useParams();
  const { data } = useSuspenseQuery(gameQuery(gameId));
  const [ply, setPly] = useState(data.moves.length);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setPly(data.moves.length);
    setPlaying(false);
  }, [gameId, data.moves.length]);

  useEffect(() => {
    if (!playing) return;
    if (ply >= data.moves.length) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setPly((p) => p + 1), 550);
    return () => clearTimeout(timer);
  }, [playing, ply, data.moves.length]);

  const boards = useMemo(() => {
    const list = [EMPTY_BOARD];
    let current = EMPTY_BOARD;
    data.moves.forEach((m, i) => {
      current = applyMove(current, m.col, ((i % 2) + 1) as Player);
      list.push(current);
    });
    return list;
  }, [data.moves]);

  const board = boards[Math.min(ply, boards.length - 1)] ?? EMPTY_BOARD;
  const current = ply > 0 ? data.moves[ply - 1] : null;
  const state = gameStatus(board);
  const lastIndex = current ? dropRow(current.boardBefore, current.col) * 7 + current.col : null;

  return (
    <div className="space-y-5">
      <div className="panel flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium">
            {data.match?.agentA} <span className="text-muted-foreground">vs</span> {data.match?.agentB}
            {data.game.isDemo && <DemoTag />}
          </div>
          <p className="num mt-1 text-xs text-muted-foreground">
            {data.game.movesCount} moves ·{" "}
            {data.game.result === "draw"
              ? "Draw"
              : `${data.game.result === "a" ? data.match?.agentA : data.match?.agentB} won`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPly(0)}
            className="rounded-md border border-input px-3 py-1.5 text-sm transition-colors hover:bg-accent"
          >
            Start
          </button>
          <button
            onClick={() => setPly((p) => Math.max(0, p - 1))}
            className="rounded-md border border-input px-3 py-1.5 text-sm transition-colors hover:bg-accent"
          >
            Prev
          </button>
          <button
            onClick={() => setPlaying((p) => !p)}
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {playing ? "Pause" : "Play"}
          </button>
          <button
            onClick={() => setPly((p) => Math.min(data.moves.length, p + 1))}
            className="rounded-md border border-input px-3 py-1.5 text-sm transition-colors hover:bg-accent"
          >
            Next
          </button>
          <button
            onClick={() => setPly(data.moves.length)}
            className="rounded-md border border-input px-3 py-1.5 text-sm transition-colors hover:bg-accent"
          >
            End
          </button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="panel p-5">
          <Board
            board={board}
            lastMoveIndex={lastIndex}
            winningCells={state.state === "won" ? state.cells : []}
          />
          <input
            type="range"
            min={0}
            max={data.moves.length}
            value={ply}
            onChange={(e) => setPly(Number(e.target.value))}
            className="mt-5 w-full accent-[var(--primary)]"
          />
          <p className="num mt-2 text-center text-xs text-muted-foreground">
            Ply {ply} / {data.moves.length}
          </p>
        </div>

        <div className="panel px-5 py-4">
          <p className="label-caps">Move evaluation</p>
          {current ? (
            <div className="mt-3 space-y-3 text-sm">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-2.5 w-2.5 rounded-full",
                    (ply - 1) % 2 === 0 ? "bg-p1" : "bg-p2",
                  )}
                />
                <span className="font-medium">{current.agentName}</span>
                <span className="num text-muted-foreground">played column {current.col}</span>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <Metric
                  label="Confidence"
                  value={current.legal ? current.confidence.toFixed(2) : "n/a"}
                />
                <Metric label="Latency" value={`${current.latencyMs} ms`} />
                <Metric label="Tokens" value={current.inputTokens + current.outputTokens} />
                <Metric label="Move score" value={current.moveScore.toFixed(2)} />
                <Metric label="Best move" value={`col ${current.bestMove}`} />
                <Metric
                  label="Verdict"
                  value={
                    current.decisionFactors.includes("fallback move applied")
                      ? "Fallback"
                      : !current.legal
                        ? "Repaired"
                        : current.blunder
                          ? "Blunder"
                          : current.col === current.bestMove
                            ? "Optimal"
                            : "Sound"
                  }
                  tone={
                    current.legal && current.blunder
                      ? "bad"
                      : current.legal && current.col === current.bestMove
                        ? "good"
                        : "default"
                  }
                />
              </dl>
              {!current.legal && (
                <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
                  {current.decisionFactors.includes("fallback move applied")
                    ? "The Groq request failed. A heuristic fallback selected this legal move."
                    : "The model proposed an illegal column; the arena repaired it to a legal move."}
                </p>
              )}
              {current.decisionFactors.length > 0 && (
                <div>
                  <p className="label-caps">Decision factors</p>
                  <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                    {current.decisionFactors.map((f, i) => (
                      <li key={i}>· {f}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Step forward to inspect each decision.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string | number;
  tone?: "default" | "good" | "bad";
}) {
  return (
    <div>
      <dt className="label-caps">{label}</dt>
      <dd
        className={cn(
          "num",
          tone === "good" && "text-success",
          tone === "bad" && "text-destructive",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
