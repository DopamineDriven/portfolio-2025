"use client";

import type { Chess, Square } from "chess.js";
import type { CSSProperties, FC } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useGame } from "@/contexts/game-context";
import { useStockfishAnalysis } from "@/contexts/stockfish-analysis-context";
import { cn } from "@/lib/utils";
import { AnalyzeAdvantage } from "@/ui/analyze-advantage";
import { Button } from "@/ui/atoms/button";
import ChatWidget from "@/ui/chat-widget";
import Chessboard from "@/ui/chessboard";
import ChessboardUser from "@/ui/chessboard-user";
import { EvalBar } from "@/ui/eval-bar";
import { EvalBarMobile } from "@/ui/eval-bar-mobile";
import MoveHistory from "@/ui/move-history";
import MoveHistoryBar from "@/ui/move-history-bar";
import PositionAnalysis from "@/ui/position-analysis";
import { hintSquares } from "@/utils/stockfish-analysis";
import {
  Brain,
  ChevronLeft,
  ChevronRight,
  History,
  Info,
  Lightbulb,
  RotateCcw
} from "lucide-react";

interface ChessboardBotProps {
  onRestart: () => void;
  country: string;
}

const ChessboardBot: FC<ChessboardBotProps> = ({ onRestart, country }) => {
  const {
    gameOver,
    gameResult,
    capturedPieces,
    materialScore,
    playerColor,
    canGoForward,
    canGoBackward,
    goForward,
    goBackward,
    game
  } = useGame();

  const { evaluation, failed, retry, skill, computerTurn, loading } =
    useStockfishAnalysis();

  const [isReviewMode, setIsReviewMode] = useState(false);

  const showGameModal = gameOver && !isReviewMode;
  const [rightClickedSquares, setRightClickedSquares] = useState<
    Record<string, CSSProperties>
  >({});

  const [isMobile, setIsMobile] = useState(false);

  const [messages, setMessages] = useState<
    { username: string; content: string }[]
  >([]);

  const [hintPosition, setHintPosition] = useState<Chess | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(true);
  const hint = hintPosition === game ? evaluation?.move : null;
  const showHint = !!hint;
  const highlights = useMemo(
    () => (hint ? hintSquares(hint) : undefined),
    [hint]
  );
  const clearHighlights = useCallback(() => setHintPosition(null), []);

  const handleSendMessage = (message: string) => {
    if (message.trim() !== "") {
      setMessages(prevMessages => [
        ...prevMessages,
        { username: "User", content: message }
      ]);
    }
  };
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 640);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const onSquareRightClick = useCallback((square: Square) => {
    setRightClickedSquares(previous => {
      const next = { ...previous };
      if (next[square]) delete next[square];
      else next[square] = { backgroundColor: "rgba(255, 0, 0, 0.5)" };
      return next;
    });
  }, []);

  return (
    <div className="mx-auto h-auto w-[min(90dvh,100dvw)]! sm:w-[min(90dvh,95dvw)]! sm:px-2 lg:px-4">
      <div className="flex w-full flex-col lg:flex-row">
        <div className="mx-auto w-full">
          {isMobile ? (
            <div className="w-full sm:hidden">
              <MoveHistoryBar />
            </div>
          ) : (
            <MoveHistory />
          )}
          <ChessboardUser
            target="Stockfish"
            capturedPieces={capturedPieces}
            materialScore={materialScore}
            playerColor={playerColor}
            playerCountry={country}>
            <span className="text-sm text-gray-300">
              {loading && !failed && (
                <span role="status">Loading engine… · </span>
              )}
              Level {skill}
            </span>
          </ChessboardUser>
          {failed && (
            <p role="alert" className="mb-2 text-sm text-red-200">
              Stockfish could not load or finish the search.{" "}
              <button className="underline" onClick={retry}>
                Retry
              </button>
            </p>
          )}
          {!isMobile && computerTurn && !failed && (
            <div className="absolute top-4 left-12 inline-flex items-center justify-center">
              <h3 className="font-sans text-xl font-bold text-gray-100">
                <Brain className="motion-preset-spin motion-loop-infinite stroke-gray-100" />
              </h3>
            </div>
          )}
          <div className="relative w-full">
            {isMobile && (
              <EvalBarMobile
                playerColor={playerColor}
                evaluation={evaluation}
                isMobile={isMobile}
              />
            )}
            <Chessboard
              onSquareRightClickAction={onSquareRightClick}
              customSquareStyles={rightClickedSquares}
              customHighlights={highlights}
              clearHighlightsAction={clearHighlights}>
              {!isMobile && (
                <EvalBar
                  playerColor={playerColor}
                  evaluation={evaluation}
                  isMobile={isMobile}
                />
              )}
            </Chessboard>
          </div>
          <ChessboardUser
            capturedPieces={capturedPieces}
            materialScore={materialScore}
            playerColor={playerColor}
            target="Player"
            playerCountry={country}>
            <div className="flex w-full flex-row justify-end space-x-2 text-right">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setHintPosition(showHint ? null : game)}
                disabled={computerTurn || !evaluation?.move}
                aria-pressed={showHint}
                title={
                  evaluation
                    ? undefined
                    : failed
                      ? "Analysis unavailable"
                      : "Analyzing position…"
                }
                aria-label={
                  showHint ? "Hide move suggestion" : "Show move suggestion"
                }>
                <Lightbulb
                  className={cn(
                    showHint ? "stroke-purple-700" : "stroke-primary",
                    `h-6 w-6`
                  )}
                />
              </Button>
              {isMobile && (
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setShowAnalysis(!showAnalysis)}
                  aria-label={
                    showAnalysis
                      ? "Hide position analysis"
                      : "Show position analysis"
                  }>
                  <Info
                    className={cn(
                      showAnalysis ? "stroke-purple-700" : "stroke-primary",
                      `h-6 w-6`
                    )}
                  />
                </Button>
              )}
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous position"
                onClick={goBackward}
                disabled={!canGoBackward}>
                <ChevronLeft className="stroke-primary h-6 w-6" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className=""
                aria-label="Next position"
                onClick={goForward}
                disabled={!canGoForward}>
                <ChevronRight className="stroke-primary h-6 w-6" />
              </Button>
            </div>
          </ChessboardUser>
        </div>
      </div>
      {!isMobile && <AnalyzeAdvantage />}
      <div className="fixed right-6 bottom-20 z-50 hidden sm:block">
        <ChatWidget
          messages={messages}
          onSendMessageAction={handleSendMessage}
        />
      </div>
      <div className="fixed right-6 bottom-6 z-50 hidden sm:block">
        <Button
          variant="default"
          size="icon"
          className="h-12 w-12 rounded-full"
          aria-label="Restart game"
          onClick={onRestart}>
          <RotateCcw className="h-6 w-6" />
        </Button>
      </div>
      {showGameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="motion-preset-confetti motion-duration-[5000ms] rounded-lg bg-white p-6">
            <h2 className="mb-4 text-2xl font-bold text-gray-900">
              {gameResult}
            </h2>
            <div className="flex flex-col gap-3">
              <Button variant="default" onClick={onRestart} className="w-full">
                New Game
              </Button>
              <Button
                variant="outline"
                onClick={() => setIsReviewMode(true)}
                className="text-primary w-full">
                <History className="text-primary mr-2 h-4 w-4" />
                Review Game
              </Button>
              <Button
                variant="outline"
                onClick={onRestart}
                className="text-primary w-full">
                Change Settings
              </Button>
            </div>
          </div>
        </div>
      )}
      {isReviewMode && gameOver && (
        <div className="fixed right-4 bottom-4 z-50 rounded-lg bg-white p-4 shadow-lg">
          <Button variant="default" onClick={onRestart}>
            Start New Game
          </Button>
        </div>
      )}
      {isReviewMode && !isMobile && (
        <div
          className={cn(
            "z-20 flex flex-row bg-gray-800/95 p-2 text-white transition-all duration-300 ease-in-out",
            "max-h-[12.5dvh] overflow-y-auto sm:w-[min(90dvh,95dvw)]!"
          )}>
          <PositionAnalysis isMobile={isMobile} />
        </div>
      )}
      {isMobile && showAnalysis && (
        <div
          className={cn(
            "fixed right-0 left-0 z-20 bg-gray-800/95 p-2 text-white transition-all duration-300 ease-in-out",
            "bottom-0 max-h-[12.5dvh] overflow-y-auto"
          )}>
          <PositionAnalysis isMobile={isMobile} />
        </div>
      )}
    </div>
  );
};

export default ChessboardBot;
