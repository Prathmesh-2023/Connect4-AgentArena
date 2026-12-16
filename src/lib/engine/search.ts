// Reference search: heuristic evaluation + negamax with alpha-beta.
// Used by the Minimax/Heuristic agents AND as the ground truth for move-quality
// and blunder scoring of every agent (including LLMs).

import {
  COLS,
  ROWS,
  applyMove,
  cellAt,
  isFull,
  legalMoves,
  opponent,
  winningLine,
  type Board,
  type Player,
} from "@/lib/connect4";

export const WIN_SCORE = 100000;

const CENTER_WEIGHTS = [1, 2, 4, 7, 4, 2, 1];

function windowScore(cells: string[], me: Player): number {
  const mine = cells.filter((c) => Number(c) === me).length;
  const theirs = cells.filter((c) => c !== "." && Number(c) !== me).length;
  if (mine > 0 && theirs > 0) return 0;
  if (mine === 4) return 1000;
  if (theirs === 4) return -1000;
  if (mine === 3) return 40;
  if (mine === 2) return 8;
  if (theirs === 3) return -55;
  if (theirs === 2) return -8;
  return 0;
}

export function evaluate(board: Board, me: Player): number {
  let score = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = cellAt(board, r, c);
      if (cell !== ".") score += Number(cell) === me ? CENTER_WEIGHTS[c]! : -CENTER_WEIGHTS[c]!;
    }
  }
  const dirs: Array<[number, number]> = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      for (const [dr, dc] of dirs) {
        const er = r + dr * 3;
        const ec = c + dc * 3;
        if (er < 0 || er >= ROWS || ec < 0 || ec >= COLS) continue;
        const cells: string[] = [];
        for (let k = 0; k < 4; k++) cells.push(cellAt(board, r + dr * k, c + dc * k));
        score += windowScore(cells, me);
      }
    }
  }
  return score;
}

function orderedMoves(board: Board): number[] {
  return legalMoves(board).sort((a, b) => Math.abs(3 - a) - Math.abs(3 - b));
}

function negamax(
  board: Board,
  me: Player,
  depth: number,
  alpha: number,
  beta: number,
  toMove: Player,
): number {
  const win = winningLine(board);
  if (win) {
    const sign = win.player === me ? 1 : -1;
    return sign * (WIN_SCORE - (42 - countEmpty(board)));
  }
  if (isFull(board)) return 0;
  if (depth === 0) return evaluate(board, me);

  let best = -Infinity;
  for (const col of orderedMoves(board)) {
    const next = applyMove(board, col, toMove);
    const value = -negamax(next, opponent(me), depth - 1, -beta, -alpha, opponent(toMove));
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

function countEmpty(board: Board): number {
  let n = 0;
  for (const ch of board) if (ch === ".") n++;
  return n;
}

export type ScoredMove = { col: number; score: number };

/** Score every legal move for `player` at `depth`. Higher is better for player. */
export function scoreMoves(board: Board, player: Player, depth = 5): ScoredMove[] {
  return legalMoves(board).map((col) => {
    const next = applyMove(board, col, player);
    const win = winningLine(next);
    if (win && win.player === player) return { col, score: WIN_SCORE };
    if (isFull(next)) return { col, score: 0 };
    const score = -negamax(next, opponent(player), depth - 1, -Infinity, Infinity, opponent(player));
    return { col, score };
  });
}

export function bestMove(board: Board, player: Player, depth = 5): ScoredMove {
  const scored = scoreMoves(board, player, depth);
  let best = scored[0]!;
  for (const move of scored) {
    if (
      move.score > best.score ||
      (move.score === best.score && Math.abs(3 - move.col) < Math.abs(3 - best.col))
    ) {
      best = move;
    }
  }
  return best;
}

export type MoveQuality = {
  bestMove: number;
  bestScore: number;
  chosenScore: number;
  /** 0..1, 1 = matches the reference best move. */
  quality: number;
  blunder: boolean;
};

/** Evaluate a played move against the reference search. */
export function assessMove(board: Board, player: Player, col: number, depth = 5): MoveQuality {
  const scored = scoreMoves(board, player, depth);
  const best = scored.reduce((a, b) => (b.score > a.score ? b : a), scored[0]!);
  const chosen = scored.find((m) => m.col === col);
  const chosenScore = chosen ? chosen.score : -WIN_SCORE;
  const loss = best.score - chosenScore;
  const quality = Math.max(0, Math.min(1, 1 - loss / 600));
  // A blunder throws away a forced win or hands the opponent one.
  const blunder = loss >= WIN_SCORE / 2 || (best.score > -WIN_SCORE / 2 && chosenScore <= -WIN_SCORE / 2);
  return {
    bestMove: best.col,
    bestScore: best.score,
    chosenScore,
    quality: Number(quality.toFixed(3)),
    blunder,
  };
}

/** Immediate tactical facts used for prompting and heuristic agents. */
export function tacticalHints(board: Board, me: Player) {
  const winningNow: number[] = [];
  const mustBlock: number[] = [];
  for (const col of legalMoves(board)) {
    const mine = applyMove(board, col, me);
    if (winningLine(mine)?.player === me) winningNow.push(col);
    const theirs = applyMove(board, col, opponent(me));
    if (winningLine(theirs)?.player === opponent(me)) mustBlock.push(col);
  }
  return { winningNow, mustBlock };
}
