// Authoritative Connect 4 engine. Pure, deterministic, browser-safe.

export const COLS = 7;
export const ROWS = 6;

export type Cell = "." | "1" | "2";
export type Player = 1 | 2;

/** Board is a 42-char string, row-major, index = row * 7 + col, row 0 = top. */
export type Board = string;

export const EMPTY_BOARD: Board = ".".repeat(ROWS * COLS);

export function cellAt(board: Board, row: number, col: number): Cell {
  return board[row * COLS + col] as Cell;
}

export function legalMoves(board: Board): number[] {
  const moves: number[] = [];
  for (let c = 0; c < COLS; c++) if (cellAt(board, 0, c) === ".") moves.push(c);
  return moves;
}

export function isLegal(board: Board, col: number): boolean {
  return Number.isInteger(col) && col >= 0 && col < COLS && cellAt(board, 0, col) === ".";
}

export function dropRow(board: Board, col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) if (cellAt(board, r, col) === ".") return r;
  return -1;
}

export function applyMove(board: Board, col: number, player: Player): Board {
  const row = dropRow(board, col);
  if (row < 0) throw new Error(`Illegal move: column ${col} is full`);
  const idx = row * COLS + col;
  return board.slice(0, idx) + String(player) + board.slice(idx + 1);
}

const DIRECTIONS: Array<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function winningLine(board: Board): { player: Player; cells: number[] } | null {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = cellAt(board, r, c);
      if (cell === ".") continue;
      for (const [dr, dc] of DIRECTIONS) {
        const cells = [r * COLS + c];
        let ok = true;
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || cellAt(board, nr, nc) !== cell) {
            ok = false;
            break;
          }
          cells.push(nr * COLS + nc);
        }
        if (ok) return { player: Number(cell) as Player, cells };
      }
    }
  }
  return null;
}

export function isFull(board: Board): boolean {
  return !board.includes(".");
}

export type GameStatus =
  | { state: "playing" }
  | { state: "draw" }
  | { state: "won"; player: Player; cells: number[] };

export function status(board: Board): GameStatus {
  const win = winningLine(board);
  if (win) return { state: "won", player: win.player, cells: win.cells };
  if (isFull(board)) return { state: "draw" };
  return { state: "playing" };
}

export function opponent(player: Player): Player {
  return player === 1 ? 2 : 1;
}

export function playerToMove(board: Board): Player {
  let ones = 0;
  let twos = 0;
  for (const ch of board) {
    if (ch === "1") ones++;
    else if (ch === "2") twos++;
  }
  return ones <= twos ? 1 : 2;
}

export function moveCount(board: Board): number {
  let n = 0;
  for (const ch of board) if (ch !== ".") n++;
  return n;
}

/** Human-friendly grid rendering used inside LLM prompts. */
export function renderBoardForPrompt(board: Board, me: Player): string {
  const rows: string[] = ["  0 1 2 3 4 5 6"];
  for (let r = 0; r < ROWS; r++) {
    const cells: string[] = [];
    for (let c = 0; c < COLS; c++) {
      const cell = cellAt(board, r, c);
      cells.push(cell === "." ? "." : Number(cell) === me ? "Y" : "O");
    }
    rows.push(`${r} ${cells.join(" ")}`);
  }
  return rows.join("\n");
}
