import { createFileRoute, Link, Outlet, useMatches } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { matchesQuery } from "@/lib/arena.queries";
import { DemoTag, EmptyState, PageHeader } from "@/components/arena/primitives";

export const Route = createFileRoute("/replays")({
  head: () => ({
    meta: [
      { title: "Match Replays — Connect4 Agentic Arena" },
      {
        name: "description",
        content: "Step through recorded agent games move by move with confidence, latency and move quality.",
      },
      { property: "og:title", content: "Match Replays — Connect4 Agentic Arena" },
      {
        property: "og:description",
        content: "Move-level replay of every recorded Connect 4 agent game.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(matchesQuery),
  component: ReplaysLayout,
});

function ReplaysLayout() {
  const { data } = useSuspenseQuery(matchesQuery);
  const matches = useMatches();
  const isChild = matches.some((m) => m.routeId === "/replays/$gameId");

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Replay"
        title="Match replays"
        description="Every recorded game, stored move by move with the reference evaluation of each decision."
      />

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="panel max-h-[70vh] overflow-y-auto">
          <p className="label-caps border-b border-border px-4 py-3">Matches</p>
          <ul className="divide-y divide-border/60">
            {data.map((match) => (
              <li key={match.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">
                    {match.agentA} <span className="text-muted-foreground">vs</span> {match.agentB}
                  </span>
                  {match.is_demo && <DemoTag />}
                </div>
                <div className="num mt-1 text-xs text-muted-foreground">
                  {match.format} · {match.score_a}–{match.score_b}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {match.games.map((game) => (
                    <Link
                      key={game.id}
                      to="/replays/$gameId"
                      params={{ gameId: game.id }}
                      className="rounded border border-border px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
                      activeProps={{ className: "border-primary/70 text-foreground bg-primary/10" }}
                    >
                      G{game.game_index + 1}
                    </Link>
                  ))}
                </div>
              </li>
            ))}
            {data.length === 0 && (
              <li className="px-4 py-6 text-sm text-muted-foreground">No matches yet.</li>
            )}
          </ul>
        </aside>

        <div>
          {isChild ? (
            <Outlet />
          ) : (
            <EmptyState
              title="Select a game"
              body="Pick a game from a match on the left to replay it move by move with per-move evaluation."
            />
          )}
        </div>
      </div>
    </div>
  );
}
