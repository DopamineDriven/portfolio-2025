"use client";

import { useEffect, useRef } from "react";
import { useGame } from "@/contexts/game-context";
import GameNotes from "@/ui/chat-widget";
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  Redo2,
  Undo2
} from "lucide-react";

export default function MoveHistory() {
  const {
    snapshot,
    position,
    goTo,
    review,
    takeBack,
    canUndo,
    canRedo,
    settings,
    exportGame,
    busy
  } = useGame();
  const moves = snapshot?.moves ?? [];
  const ply = position?.ply ?? 0;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = list.current;
    const current = container?.querySelector<HTMLElement>(
      "[aria-current=true]"
    );
    if (!container) return;
    if (!current) container.scrollTop = 0;
    else
      container.scrollTop =
        current.offsetTop - (container.clientHeight - current.offsetHeight) / 2;
  }, [ply]);
  return (
    <section className="cd-history">
      <div className="cd-row">
        <span className="cd-label">
          <History size={17} />
          Moves
        </span>
        <div>
          <GameNotes />
          {settings.mode !== "challenge" && (
            <>
              <button
                className="cd-icon"
                title="Undo"
                aria-label="Undo"
                disabled={!canUndo || busy}
                onClick={() => void takeBack("undo")}>
                <Undo2 />
              </button>
              <button
                className="cd-icon"
                title="Redo"
                aria-label="Redo"
                disabled={!canRedo || busy}
                onClick={() => void takeBack("redo")}>
                <Redo2 />
              </button>
            </>
          )}
          <button
            className="cd-icon"
            title="Download PGN"
            aria-label="Download PGN"
            disabled={!moves.length || busy}
            onClick={() => void exportGame()}>
            <Download />
          </button>
        </div>
      </div>
      <div className="cd-moves" ref={list}>
        {moves.length === 0 && <p>Moves will appear here.</p>}
        {moves.map((move, i) => (
          <div key={move.fen}>
            {i % 2 === 0 && <span>{1 + i / 2}.</span>}
            <button
              aria-current={ply === i + 1}
              onClick={() => void goTo(i + 1)}>
              {move.san}
            </button>
          </div>
        ))}
      </div>
      <div className="cd-navigation">
        <button
          aria-label="First position"
          disabled={!ply || busy}
          onClick={() => void goTo(0)}>
          <ChevronFirst />
        </button>
        <button
          aria-label="Previous position"
          disabled={!ply || busy}
          onClick={() => void goTo(ply - 1)}>
          <ChevronLeft />
        </button>
        <button
          disabled={!review || busy}
          onClick={() => void goTo(moves.length)}>
          {review ? "Go live" : "Live"}
        </button>
        <button
          aria-label="Next position"
          disabled={!review || busy}
          onClick={() => void goTo(ply + 1)}>
          <ChevronRight />
        </button>
        <button
          aria-label="Latest position"
          disabled={!review || busy}
          onClick={() => void goTo(moves.length)}>
          <ChevronLast />
        </button>
      </div>
    </section>
  );
}
