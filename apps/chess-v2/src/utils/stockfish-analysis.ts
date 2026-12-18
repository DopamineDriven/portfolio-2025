import type { SearchResult } from "@/utils/engine";
import type { Move, Square } from "chess.js";
import { Chess } from "chess.js";

export interface PositionEvaluation {
  move: Move | null;
  depth: number;
  /** White-relative pawn units. Forced wins saturate the chart at ±10. */
  advantage: number;
  label: string;
  continuation: string[];
}

export function evaluateSearch({
  move,
  info
}: SearchResult): PositionEvaluation {
  const score = /\bscore (cp|mate) (-?\d+)/.exec(info);
  const depth = /\bdepth (\d+)/.exec(info);
  if (!score || !depth) throw new Error("Missing Stockfish evaluation");

  // UCI scores are relative to the side to move, independent of board orientation.
  const whiteScore = Number(score[2]) * (move.color === "w" ? 1 : -1);
  const mate = score[1] === "mate";
  const advantage = mate ? Math.sign(whiteScore) * 10 : whiteScore / 100 || 0;
  const favoredSide = whiteScore > 0 ? "White" : "Black";
  const label = mate
    ? `${favoredSide} mates in ${Math.abs(whiteScore)}`
    : advantage === 0
      ? "0.00"
      : `${advantage > 0 ? "+" : ""}${advantage.toFixed(2)} (${favoredSide})`;

  const [first, ...rest] = info.split(" pv ")[1]?.split(" ") ?? [];
  const continuation: string[] = [];
  if (first === move.lan) {
    const line = new Chess(move.after);
    for (const uci of rest) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) break;
      continuation.push(line.move(uci).san);
    }
  }
  return { move, depth: Number(depth[1]), advantage, label, continuation };
}

export function terminalEvaluation(game: Chess): PositionEvaluation {
  const checkmate = game.isCheckmate();
  const whiteWins = game.turn() === "b";
  return {
    move: null,
    depth: 0,
    advantage: checkmate ? (whiteWins ? 10 : -10) : 0,
    label: checkmate
      ? `${whiteWins ? "White" : "Black"} wins by checkmate`
      : "Draw",
    continuation: []
  };
}

export function hintSquares(move: Move) {
  const { from, to } = move;
  const squares = new Map<Square, string>([
    [from, "hint-from"],
    [to, "hint-to"]
  ]);
  if (move.isEnPassant()) {
    squares.set(`${to[0]}${from[1]}` as Square, "hint-path");
  } else if (move.piece !== "n") {
    // Legal non-knight moves follow a rank, file or diagonal, including castling.
    const file = from.charCodeAt(0);
    const rank = Number(from[1]);
    const dx = to.charCodeAt(0) - file;
    const dy = Number(to[1]) - rank;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let i = 1; i < steps; i++) {
      const square =
        String.fromCharCode(file + i * Math.sign(dx)) +
        (rank + i * Math.sign(dy));
      squares.set(square as Square, "hint-path");
    }
  }
  return squares;
}
