"use client";

import type { PositionEvaluation } from "@/utils/stockfish-analysis";
import { createContext, useContext, useState } from "react";
import { useGame } from "@/contexts/game-context";
import { useStockfish, useStockfishSource } from "@/hooks/use-stockfish";
import { stockfishDifficulty } from "@/types/chess";
import { evaluateSearch, terminalEvaluation } from "@/utils/stockfish-analysis";

function usePositionAnalysis() {
  const {
    snapshot,
    position,
    settings,
    gameOver,
    status,
    computerTurn,
    busy,
    play
  } = useGame();
  const source = useStockfishSource();
  const [cache, setCache] = useState(
    () => new Map<string, PositionEvaluation>()
  );
  const enabled = settings.mode !== "challenge" || gameOver;
  const moves = snapshot?.moves ?? [];
  // Replaying from the original Shredder-FEN preserves castling rights and
  // repetitions. Different branches after a takeback have different keys.
  const positions = [snapshot?.startFen ?? ""];
  for (const [index, move] of moves.entries()) {
    positions.push(`${positions[index]}${index ? " " : " moves "}${move.uci}`);
  }
  const live = positions[moves.length];
  const scoreFor = (key: string) =>
    gameOver && key === live ? terminalEvaluation(status) : cache.get(key);
  const current = positions[position?.ply ?? 0];
  const evaluation = current ? scoreFor(current) : undefined;
  // Search the displayed position first, then fill missed plies in the chart.
  const target = evaluation ? positions.find(key => !scoreFor(key)) : current;
  const analysis = useStockfish(
    enabled ? source.url : null,
    target ?? null,
    20,
    "depth 12",
    result => {
      if (!target) return;
      const turn = positions.indexOf(target) % 2 === 0 ? "white" : "black";
      const value = evaluateSearch(result, turn);
      setCache(previous => new Map(previous).set(target, value));
    }
  );

  const skill = stockfishDifficulty[settings.difficulty];
  const opponent = useStockfish(
    source.url,
    computerTurn && !busy && live ? live : null,
    skill,
    `movetime ${Math.max(250, skill * 62.5)}`,
    ({ uci }) => {
      if (snapshot) void play(uci, snapshot);
    },
    snapshot?.revision
  );
  const history = positions.flatMap((key, ply) => {
    const value = scoreFor(key);
    return value
      ? [{ ply, advantage: value.advantage, label: value.label }]
      : [];
  });
  const suggestion = position?.legalMoves.find(
    move => move.uci === evaluation?.uci
  );
  const failed = source.failed || analysis.failed || opponent.failed;
  const retry = () => {
    source.retry();
    analysis.retry();
    opponent.retry();
  };
  return {
    evaluation,
    suggestion,
    enabled,
    history,
    failed,
    retry,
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
