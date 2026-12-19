"use client";

import "./chess.css";
import { GameProvider, useGame } from "@/contexts/game-context";
import { StockfishAnalysisProvider } from "@/contexts/stockfish-analysis-context";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger
} from "@/ui/atoms/dialog";
import { PieceIcon } from "@/ui/chessboard";
import ChessboardBot from "@/ui/chessboard-bot";
import BoardStage from "@/ui/chessboard-user";
import GameSettings from "@/ui/game-settings";
import { CircleHelp, Repeat2, Volume2, VolumeX } from "lucide-react";

export default function Home({ country = "US" }: { country?: string }) {
  return (
    <GameProvider>
      <GameScreen country={country} />
    </GameProvider>
  );
}

function GameScreen({ country }: { country: string }) {
  const { player, snapshot, error, retry, sound, setSound, flip } = useGame();
  return (
    <div className="cd-app">
      <header className="cd-top">
        <div>
          <div className="cd-brand">
            <span>
              <PieceIcon color="black" role="knight" />
            </span>
            ChessDown
          </div>
          <div className="cd-tools">
            <button
              className="cd-icon"
              onClick={() => setSound(!sound)}
              aria-label={sound ? "Mute sound" : "Enable sound"}
              title={sound ? "Mute sound" : "Enable sound"}>
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button
              className="cd-icon"
              onClick={flip}
              aria-label="Flip board"
              title="Flip board">
              <Repeat2 />
            </button>
            <Dialog>
              <DialogTrigger className="cd-help" aria-label="How to play">
                <CircleHelp />
                <span>How to play</span>
              </DialogTrigger>
              <DialogContent>
                <DialogTitle>How to play Chess960</DialogTitle>
                <p>
                  Both back ranks use the same arrangement. The bishops start on
                  opposite colors and the king starts between the rooks. Pick a
                  number from 0 to 959 to repeat a setup. Position 518 is the
                  familiar chess opening.
                </p>
                <p>
                  <strong>Moving</strong> works by dragging a piece or selecting
                  it and its destination. With a keyboard, use the arrow keys
                  and Enter. Escape cancels a selection.
                </p>
                <p>
                  <strong>To castle, move the king onto its rook.</strong> For
                  O-O the king finishes on the g-file and the rook on f. For
                  O-O-O they finish on c and d. Sometimes just one piece moves.
                </p>
                <p>
                  <strong>Evaluation</strong> is shown in pawns. Positive favors
                  White and negative favors Black, even when you flip the board.
                </p>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>
      {error ? (
        <div role="alert" className="cd-error">
          ChessDown couldn’t load the game.{" "}
          <button onClick={retry}>Retry</button>
        </div>
      ) : (
        <div className="cd-workspace">
          {player && snapshot ? (
            <StockfishAnalysisProvider key={snapshot.gameId}>
              <ChessboardBot country={country} />
            </StockfishAnalysisProvider>
          ) : (
            <>
              <BoardStage country={country} />
              <GameSettings />
            </>
          )}
        </div>
      )}
    </div>
  );
}
