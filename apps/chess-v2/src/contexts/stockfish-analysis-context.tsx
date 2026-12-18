"use client";

import type { PositionEvaluation } from "@/utils/stockfish-analysis";
import { createContext, useContext, useState } from "react";
import { useGame } from "@/contexts/game-context";
import { useStockfish, useStockfishSource } from "@/hooks/use-stockfish";
import { getStockfishDifficulty } from "@/types/chess";
import { evaluateSearch, terminalEvaluation } from "@/utils/stockfish-analysis";
import { Chess, DEFAULT_POSITION } from "chess.js";

function usePositionAnalysis() {
  const {
    game,
    moveHistory,
    makeMove,
    difficulty,
    isPlayerTurn,
    gameOver,
    isNavigatingHistory
  } = useGame();
  const source = useStockfishSource();
  const [cache, setCache] = useState(
    () => new Map<string, PositionEvaluation>()
  );
  const fen = game.fen();
  const positions = [DEFAULT_POSITION, ...moveHistory.map(move => move.after)];
  const finalFen = gameOver ? positions.at(-1) : undefined;
  const finalScore = finalFen
    ? terminalEvaluation(new Chess(finalFen))
    : undefined;
  const scoreFor = (position: string) =>
    position === finalFen ? finalScore : cache.get(position);
  const evaluation = scoreFor(fen);

  // Always finish the displayed position first. A fast reply can interrupt
  // analysis, so use idle time to fill any gaps left in the chart.
  const target = evaluation
    ? positions.find(position => !scoreFor(position))
    : fen;
  const analysis = useStockfish(
    source.url,
    target ?? null,
    20,
    "depth 12",
    result => {
      const value = evaluateSearch(result);
      setCache(previous => new Map(previous).set(result.move.before, value));
    }
  );

  const skill = getStockfishDifficulty(difficulty);
  const computerTurn = !isPlayerTurn && !gameOver && !isNavigatingHistory;
  const opponent = useStockfish(
    source.url,
    computerTurn ? fen : null,
    skill,
    `movetime ${Math.max(250, skill * 62.5)}`,
    ({ move }) => makeMove(move)
  );

  // Rebuild in game order, even when a position finishes during history review.
  const history = positions.flatMap((position, moveNumber) => {
    const point = scoreFor(position);
    return point
      ? [{ moveNumber, advantage: point.advantage, label: point.label }]
      : [];
  });

  const failed = source.failed || analysis.failed || opponent.failed;
  const retry = () => {
    source.retry();
    analysis.retry();
    opponent.retry();
  };
  return {
    evaluation,
    history,
    failed,
    retry,
    skill,
    computerTurn,
    loading: !source.url
  };
}

const AnalysisContext = createContext<ReturnType<
  typeof usePositionAnalysis
> | null>(null);

export function StockfishAnalysisProvider({
  children
}: {
  children: React.ReactNode;
}) {
  const value = usePositionAnalysis();
  return (
    <AnalysisContext.Provider value={value}>
      {children}
    </AnalysisContext.Provider>
  );
}

export function useStockfishAnalysis() {
  const analysis = useContext(AnalysisContext);
  if (!analysis) throw new Error("Missing StockfishAnalysisProvider");
  return analysis;
}
