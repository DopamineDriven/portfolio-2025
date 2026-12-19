"use client";

import type { Piece } from "@/utils/board";
import type {
  Color,
  Described,
  PositionView,
  Square
} from "@d0paminedriven/chessdown-wasm/threadless";
import type { PointerEvent } from "react";
import { useRef, useState } from "react";
import { useGame } from "@/contexts/game-context";
import { Dialog, DialogContent, DialogTitle } from "@/ui/atoms/dialog";
import {
  flippedSquares,
  hintSquares,
  isLastMove,
  moveTarget,
  squares
} from "@/utils/board";

export function PieceIcon({ color, role }: Piece) {
  return (
    <span
      aria-hidden
      className="cd-piece"
      style={{ backgroundImage: `url(/pieces/${color}-${role}.svg)` }}
    />
  );
}

interface Gesture {
  from: Square;
  x: number;
  y: number;
  id: number;
}

interface BoardProps {
  position: PositionView;
  pieces: Map<Square, Piece>;
  hint?: Described;
}

export default function Chessboard({ position, pieces, hint }: BoardProps) {
  const { orientation, snapshot, play, playerTurn, busy } = useGame();
  const [selected, select] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<Described[]>([]);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const dragged = useRef(false);
  const order = orientation === "white" ? squares : flippedSquares;
  const path = hint && hintSquares(hint);
  const enabled = playerTurn && !busy;
  const legal = position.legalMoves.filter(move => move.from === selected);
  const [focus, setFocus] = useState<Square>(
    orientation === "white" ? "e2" : "e7"
  );

  function submit(move: Described) {
    setPromotion([]);
    select(null);
    if (snapshot && enabled) void play(move.uci, snapshot);
  }

  function choose(to: Square, from = selected) {
    if (!enabled) return;
    // A castling target is a friendly rook. Resolve moves before reselection.
    const moves = position.legalMoves.filter(
      m => m.from === from && moveTarget(m) === to
    );
    if (moves.length > 1) setPromotion(moves);
    else if (moves[0]) submit(moves[0]);
    else
      select(
        pieces.get(to)?.color === position.turn && to !== from ? to : null
      );
  }

  function pointerDown(event: PointerEvent<HTMLButtonElement>, square: Square) {
    if (!event.isPrimary || event.button !== 0) return;
    dragged.current = false;
    if (!enabled || pieces.get(square)?.color !== position.turn) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      from: square,
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId
    };
  }

  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const start = gesture.current;
    if (start?.id !== event.pointerId) return;
    if (
      !dragged.current &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5
    )
      return;
    dragged.current = true;
    select(start.from);
    const rect = event.currentTarget.getBoundingClientRect();
    setDrag({
      x: event.clientX - rect.left - rect.width / 2,
      y: event.clientY - rect.top - rect.height / 2
    });
  }

  function stop() {
    gesture.current = null;
    setDrag(null);
  }

  function pointerUp(event: PointerEvent<HTMLButtonElement>) {
    const start = gesture.current;
    if (start?.id !== event.pointerId) return;
    stop();
    if (!dragged.current) return;
    const hit = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-square]");
    const to = hit?.dataset.square as Square | undefined;
    if (to) choose(to, start.from);
    else select(null);
  }

  return (
    <div
      className="cd-board"
      role="group"
      aria-label="Chess960 board"
      data-orientation={orientation}
      onContextMenu={event => {
        event.preventDefault();
        select(null);
      }}>
      {order.map((square, index) => {
        const piece = pieces.get(square);
        const own = enabled && piece?.color === position.turn;
        const target = legal.find(move => moveTarget(move) === square);
        const check =
          position.check &&
          piece?.role === "king" &&
          piece.color === position.turn;
        const rank = index % 8 === 0;
        const file = index >= 56;
        return (
          <button
            key={square}
            type="button"
            data-square={square}
            className="cd-square"
            data-dark={!!((index + Math.floor(index / 8)) % 2)}
            data-last={isLastMove(square, position.lastMove)}
            data-check={check}
            data-hint={path?.get(square)}
            data-own={own}
            data-target={target ? (piece ? "ring" : "dot") : undefined}
            tabIndex={focus === square ? 0 : -1}
            onFocus={() => setFocus(square)}
            aria-label={`${square}${piece ? " " + piece.color + " " + piece.role : ""}${target ? ", " + target.san : ""}${check ? ", check" : ""}`}
            aria-pressed={selected === square}
            onPointerDown={event => pointerDown(event, square)}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
            onPointerCancel={stop}
            onLostPointerCapture={stop}
            onClick={event => {
              if (!event.detail || !dragged.current) choose(square);
            }}
            onKeyDown={event => {
              if (event.key === "Escape") {
                stop();
                select(null);
                return;
              }
              const delta: Record<string, number> = {
                ArrowUp: -8,
                ArrowDown: 8,
                ArrowLeft: -1,
                ArrowRight: 1
              };
              const step = delta[event.key];
              if (!step) return;
              event.preventDefault();
              event.stopPropagation();
              if ((step === -1 && rank) || (step === 1 && index % 8 === 7))
                return;
              const next = order[index + step];
              if (next)
                event.currentTarget.parentElement
                  ?.querySelector<HTMLButtonElement>(`[data-square="${next}"]`)
                  ?.focus();
            }}>
            {rank && (
              <span aria-hidden className="cd-rank">
                {square[1]}
              </span>
            )}
            {file && (
              <span aria-hidden className="cd-file">
                {square[0]}
              </span>
            )}
            {piece && (
              <span
                className="cd-piece-wrap"
                style={
                  drag && selected === square
                    ? {
                        transform: `translate(${drag.x}px,${drag.y}px)`,
                        zIndex: 6
                      }
                    : undefined
                }>
                <PieceIcon {...piece} />
              </span>
            )}
          </button>
        );
      })}
      {hint && !selected && <HintArrow move={hint} orientation={orientation} />}
      <Dialog
        open={promotion.length > 0}
        onOpenChange={open => {
          if (!open) setPromotion([]);
        }}>
        <DialogContent>
          <DialogTitle>Promote pawn</DialogTitle>
          <div className="cd-promote">
            {promotion.map(
              move =>
                move.promotion && (
                  <button
                    key={move.uci}
                    aria-label={`Promote to ${move.promotion}`}
                    onClick={() => submit(move)}>
                    <PieceIcon color={position.turn} role={move.promotion} />
                  </button>
                )
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function HintArrow({
  move,
  orientation
}: {
  move: Described;
  orientation: Color;
}) {
  const order = orientation === "white" ? squares : flippedSquares;
  const from = order.indexOf(move.from);
  const to = order.indexOf(moveTarget(move));
  const x = (from % 8) + 0.5,
    y = Math.floor(from / 8) + 0.5;
  const dx = (to % 8) + 0.5 - x,
    dy = Math.floor(to / 8) + 0.5 - y;
  const length = Math.hypot(dx, dy);
  return (
    <svg className="cd-arrow" viewBox="0 0 8 8" aria-hidden>
      <g
        transform={`translate(${x} ${y}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`}>
        <path
          d={`M.24 -.06 H${length - 0.42} v-.13 L${length - 0.12} 0 l-.3 .19 v-.13 H.24 Z`}
        />
      </g>
    </svg>
  );
}
