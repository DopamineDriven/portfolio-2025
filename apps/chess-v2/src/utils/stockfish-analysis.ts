import type { SearchResult } from "@/utils/engine";
import type { Color, Status } from "@d0paminedriven/chessdown-wasm/threadless";

export interface PositionEvaluation {
  uci: string | null;
  depth: number;
  /** White-relative pawn units. Forced wins saturate the chart at ±10. */
  advantage: number;
  label: string;
  continuation: string[];
}

export function evaluateSearch(
  { uci, info }: SearchResult,
  turn: Color
): PositionEvaluation {
  const score = /\bscore (cp|mate) (-?\d+)/.exec(info);
  const depth = /\bdepth (\d+)/.exec(info);
  if (!score || !depth) throw new Error("Missing Stockfish evaluation");

  // UCI scores are relative to the side to move, independent of board orientation.
  const whiteScore = Number(score[2]) * (turn === "white" ? 1 : -1);
  const mate = score[1] === "mate";
  const advantage = mate ? Math.sign(whiteScore) * 10 : whiteScore / 100 || 0;
  const favoredSide = whiteScore > 0 ? "White" : "Black";
  const label = mate
    ? `${favoredSide} mates in ${Math.abs(whiteScore)}`
    : advantage === 0
      ? "0.00"
      : `${advantage > 0 ? "+" : ""}${advantage.toFixed(2)} (${favoredSide})`;

  const pv = info.split(" pv ")[1]?.trim().split(" ") ?? [];
  return {
    uci,
    depth: Number(depth[1]),
    advantage,
    label,
    continuation: pv[0] === uci ? pv : [uci]
  };
}

export function terminalEvaluation(status: Status): PositionEvaluation {
  const winner = status.type === "checkmate" ? status.winner : null;
  return {
    uci: null,
    depth: 0,
    advantage: winner === "white" ? 10 : winner === "black" ? -10 : 0,
    label: winner
      ? `${winner === "white" ? "White" : "Black"} wins by checkmate`
      : "Draw",
    continuation: []
  };
}
