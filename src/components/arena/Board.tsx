import { COLS, ROWS, cellAt, dropRow, isLegal, type Board as BoardType } from "@/lib/connect4";
import { cn } from "@/lib/utils";

type Props = {
  board: BoardType;
  lastMoveIndex?: number | null;
  winningCells?: number[];
  onColumnClick?: (col: number) => void;
  interactiveFor?: 1 | 2 | null;
  size?: "sm" | "md" | "lg";
};

const SIZES = {
  sm: "gap-1 p-2",
  md: "gap-1.5 p-3",
  lg: "gap-2 p-4 sm:gap-2.5 sm:p-5",
} as const;

export function Board({
  board,
  lastMoveIndex = null,
  winningCells = [],
  onColumnClick,
  interactiveFor = null,
  size = "lg",
}: Props) {
  const clickable = Boolean(onColumnClick && interactiveFor);

  return (
    <div
      className={cn(
        "relative grid rounded-xl border border-border bg-surface-raised",
        SIZES[size],
      )}
      style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
      role="grid"
      aria-label="Connect 4 board"
    >
      {Array.from({ length: ROWS * COLS }, (_, index) => {
        const row = Math.floor(index / COLS);
        const col = index % COLS;
        const cell = cellAt(board, row, col);
        const isTarget = clickable && dropRow(board, col) === row && isLegal(board, col);
        const isWinning = winningCells.includes(index);
        return (
          <button
            key={index}
            type="button"
            disabled={!clickable || !isLegal(board, col)}
            onClick={() => onColumnClick?.(col)}
            aria-label={`Row ${row + 1} column ${col + 1}`}
            className={cn(
              "group relative aspect-square rounded-full border border-border/70 bg-background/60 transition-colors",
              clickable && isLegal(board, col) && "cursor-pointer hover:border-primary/60",
              !clickable && "cursor-default",
            )}
          >
            {cell !== "." && (
              <span
                className={cn(
                  "absolute inset-[7%] rounded-full shadow-[var(--shadow-disc)]",
                  cell === "1" ? "bg-p1" : "bg-p2",
                  index === lastMoveIndex && "animate-[var(--animate-drop)]",
                  isWinning && "ring-2 ring-offset-2 ring-offset-surface-raised ring-foreground/80",
                )}
              />
            )}
            {cell === "." && isTarget && (
              <span
                className={cn(
                  "absolute inset-[14%] rounded-full opacity-0 transition-opacity group-hover:opacity-100",
                  interactiveFor === 1 ? "bg-p1-soft" : "bg-p2-soft",
                )}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
