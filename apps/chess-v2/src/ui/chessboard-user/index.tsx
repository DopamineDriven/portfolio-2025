import type {
  Color,
  Described,
  Square
} from "@d0paminedriven/chessdown-wasm/threadless";
import { useLayoutEffect, useRef } from "react";
import { useGame } from "@/contexts/game-context";
import { stockfishDifficulty } from "@/types/chess";
import Chessboard, { PieceIcon } from "@/ui/chessboard";
import { opposite, readBoard } from "@/utils/board";
import { Bot, UserRound } from "lucide-react";

export default function BoardStage({
  country,
  hint
}: {
  country: string;
  hint?: Described;
}) {
  const { position, snapshot, orientation, player, review } = useGame();
  const stage = useRef<HTMLElement>(null);
  const last = useRef(snapshot);

  // Give the player a moment to follow a reply. A castle can move either
  // piece, both, or swap them. Never animate browsing, undoing or flipping.
  useLayoutEffect(() => {
    const previous = last.current;
    last.current = snapshot;
    if (
      !snapshot ||
      review ||
      player !== snapshot.live.turn ||
      previous?.gameId !== snapshot.gameId ||
      previous.moves.length + 1 !== snapshot.moves.length ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const move = snapshot.live.lastMove;
    if (!move) return;
    function slide(from: Square, to: Square) {
      if (from === to) return;
      const start = stage.current
        ?.querySelector(`[data-square="${from}"]`)
        ?.getBoundingClientRect();
      const end = stage.current?.querySelector(`[data-square="${to}"]`);
      if (!start || !end) return;
      const { x, y } = end.getBoundingClientRect();
      end.querySelector(".cd-piece-wrap")?.animate(
        [
          {
            transform: `translate(${start.x - x}px,${start.y - y}px)`,
            zIndex: 5
          },
          { transform: "translate(0,0)", zIndex: 5 }
        ],
        { duration: 175, easing: "ease-out" }
      );
    }
    if (move.kind.type === "castle") {
      slide(move.from, move.kind.kingTo);
      slide(move.kind.rookFrom, move.kind.rookTo);
    } else slide(move.from, move.to);
  }, [snapshot, player, review]);
  if (!position || !snapshot)
    return (
      <div className="cd-stage">
        <div className="cd-placeholder" role="status">
          Loading ChessDown…
        </div>
      </div>
    );
  const { pieces, balance } = readBoard(position.fen);
  return (
    <section ref={stage} className="cd-stage" aria-label="Players and board">
      <Player
        color={opposite(orientation)}
        balance={balance}
        country={country}
      />
      <Chessboard
        key={`${snapshot.gameId}-${snapshot.revision}-${position.ply}-${orientation}`}
        position={position}
        pieces={pieces}
        hint={hint}
      />
      <Player color={orientation} balance={balance} country={country} />
    </section>
  );
}

function Player({
  color,
  balance,
  country
}: {
  color: Color;
  balance: number;
  country: string;
}) {
  const { side, settings, snapshot, position, player, gameOver } = useGame();
  const human = side === color;
  const material = color === "white" ? balance : -balance;
  const active = !!player && position?.turn === color && !gameOver;
  const captures = snapshot?.moves
    .slice(0, position?.ply)
    .filter((m, i) => m.captured && (i % 2 === 0) === (color === "white"));
  return (
    <div className="cd-player">
      <span className="cd-avatar" data-active={active}>
        {human ? <UserRound size={19} /> : <Bot size={21} />}
      </span>
      <strong>{human ? "You" : "Stockfish"}</strong>
      {human ? (
        <span
          role="img"
          className="cd-flag"
          aria-label={country}
          style={{
            backgroundImage: `url(/flags/${country.toLowerCase()}.svg)`
          }}
        />
      ) : (
        <span className="cd-level">
          Level {stockfishDifficulty[settings.difficulty]}
        </span>
      )}
      <span className="cd-captures">
        {captures?.map(
          m =>
            m.captured && (
              <PieceIcon
                key={m.fen}
                color={opposite(color)}
                role={m.captured}
              />
            )
        )}
      </span>
      {material > 0 && <span className="cd-material">+{material}</span>}
      <span className="cd-player-side">
        <i data-color={color} />
        {color}
      </span>
    </div>
  );
}
