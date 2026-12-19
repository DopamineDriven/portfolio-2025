"use client";

import { useState } from "react";
import { useGame } from "@/contexts/game-context";
import { useStockfishAnalysis } from "@/contexts/stockfish-analysis-context";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger
} from "@/ui/atoms/dialog";
import BoardStage from "@/ui/chessboard-user";
import MoveHistory from "@/ui/move-history";
import PositionAnalysis from "@/ui/position-analysis";
import { Grid2X2, Plus, RotateCcw } from "lucide-react";

function GameActions() {
  const { snapshot, setup, gameOver, busy } = useGame();
  const id = snapshot?.startId;
  if (id == null) return null;
  const options = (
    <>
      <button
        className="cd-secondary"
        disabled={busy}
        onClick={() => void setup(id, true)}>
        <RotateCcw size={16} />
        Replay #{id}
      </button>
      <button
        className="cd-primary"
        disabled={busy}
        onClick={() => void setup()}>
        <Plus size={18} />
        New game
      </button>
    </>
  );
  return (
    <div className="cd-actions">
      {gameOver ? (
        options
      ) : (
        <Dialog>
          <DialogTrigger className="cd-secondary" aria-label="Restart game">
            <RotateCcw size={16} />
            Restart game
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>Leave this game?</DialogTitle>
            <p>
              Replay the same position and side, or choose a new setup. Your
              current moves will be cleared.
            </p>
            <div className="cd-actions">{options}</div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

const reasons = {
  stalemate: "Stalemate",
  insufficientMaterial: "Insufficient material",
  fivefoldRepetition: "Fivefold repetition",
  seventyFiveMoves: "75-move rule"
};

export default function ChessboardBot({ country }: { country: string }) {
  const {
    position,
    review,
    player,
    settings,
    snapshot,
    status,
    gameOver,
    claimed,
    computerTurn,
    claim,
    canClaim
  } = useGame();
  const { enabled, suggestion, failed, loading, retry } =
    useStockfishAnalysis();
  const [choice, setChoice] = useState<{
    position: typeof position;
    show: boolean;
  } | null>(null);
  if (!snapshot || !position) return null;
  const show =
    choice?.position === position
      ? choice.show
      : settings.mode === "assisted" && !review;
  const hint = !computerTurn && show ? suggestion : undefined;
  const result =
    status.type === "checkmate"
      ? status.winner === player
        ? "You won"
        : "Stockfish won"
      : "Draw";
  const reason = claimed
    ? "Draw claimed"
    : status.type === "draw"
      ? reasons[status.reason]
      : "Checkmate";
  const title = review
    ? "Reviewing moves"
    : gameOver
      ? result
      : computerTurn
        ? failed
          ? "Stockfish paused"
          : loading
            ? "Loading Stockfish"
            : "Stockfish thinking"
        : "Your turn";
  return (
    <>
      <BoardStage country={country} hint={hint} />
      <aside className="cd-panel cd-game" aria-label="Game controls">
        <div>
          <div className="cd-row">
            <span className="cd-badge">
              <Grid2X2 size={15} />
              Chess960 · #{snapshot.startId}
            </span>
            <span className="cd-mode">{settings.mode}</span>
          </div>
          <h1 role="status">
            {title}
            {computerTurn && !failed && <span className="cd-thinking" />}
          </h1>
          <p className="cd-status">
            {gameOver && !review
              ? reason
              : `${position.turn === "white" ? "White" : "Black"} to move${position.check ? " · Check" : ""}`}
          </p>
          {canClaim && (
            <button className="cd-secondary" onClick={claim}>
              Claim draw
            </button>
          )}
          {failed && (
            <p className="cd-error" role="alert">
              Stockfish is unavailable. <button onClick={retry}>Retry</button>
            </p>
          )}
        </div>
        {enabled && (
          <PositionAnalysis
            hint={hint}
            toggle={() => setChoice({ position, show: !hint })}
          />
        )}
        <MoveHistory />
        <GameActions />
      </aside>
    </>
  );
}
