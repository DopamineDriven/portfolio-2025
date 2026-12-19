import type {
  Color,
  Described,
  Role,
  Square
} from "@d0paminedriven/chessdown-wasm/threadless";

export const opposite = (color: Color) =>
  color === "white" ? "black" : "white";
const files = "abcdefgh";
export const squares = Array.from(
  { length: 64 },
  (_, i) => (files.charAt(i % 8) + (8 - Math.floor(i / 8))) as Square
);
export const flippedSquares = [...squares].reverse();

export interface Piece {
  role: Role;
  color: Color;
}

const roles: Record<string, Role> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king"
};
const value = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };

// ChessDown owns legality. Only read the placement field for rendering.
export function readBoard(fen: string) {
  const pieces = new Map<Square, Piece>();
  let index = 0;
  let balance = 0;
  for (const c of fen) {
    if (c === " ") break;
    if (c === "/") continue;
    const role = roles[c.toLowerCase()];
    if (role) {
      const square = squares[index++];
      const color = c === c.toUpperCase() ? "white" : "black";
      if (square) pieces.set(square, { color, role });
      balance += value[role] * (color === "white" ? 1 : -1);
    } else index += Number(c);
  }
  return { pieces, balance };
}

export function moveTarget(move: Described) {
  return move.kind.type === "castle" ? move.kind.rookFrom : move.to;
}

export function hintSquares(move: Described) {
  const { from, kind } = move;
  const to = moveTarget(move);
  const path = new Map<Square, string>([
    [from, "from"],
    [to, "to"]
  ]);
  if (kind.type === "castle") {
    for (const square of [kind.kingTo, kind.rookTo]) {
      if (!path.has(square)) path.set(square, "path");
    }
  } else if (kind.type === "enPassant") {
    path.set(kind.pawn, "path");
  } else if (move.piece !== "knight") {
    const dx = to.charCodeAt(0) - from.charCodeAt(0);
    const dy = Number(to[1]) - Number(from[1]);
    for (let step = 1; step < Math.max(Math.abs(dx), Math.abs(dy)); step++) {
      const file = String.fromCharCode(
        from.charCodeAt(0) + step * Math.sign(dx)
      );
      path.set(
        (file + (Number(from[1]) + step * Math.sign(dy))) as Square,
        "path"
      );
    }
  }
  return path;
}

export function isLastMove(square: Square, move: Described | null) {
  if (!move) return false;
  const { kind, from, to } = move;
  return kind.type === "castle"
    ? (from !== kind.kingTo && (square === from || square === kind.kingTo)) ||
        (kind.rookFrom !== kind.rookTo &&
          (square === kind.rookFrom || square === kind.rookTo))
    : square === from || square === to;
}

export function randomStart(previous?: number | null) {
  // Sample uniformly without repeating the current preview.
  if (previous == null) return Math.floor(Math.random() * 960);
  const id = Math.floor(Math.random() * 959);
  return id >= previous ? id + 1 : id;
}
