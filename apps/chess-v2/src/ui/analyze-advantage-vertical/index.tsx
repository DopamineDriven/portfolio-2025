"use client";

import { useStockfishAnalysis } from "@/contexts/stockfish-analysis-context";
import { AdvantageChartVertical } from "@/ui/advantage-chart-vertical";

export function AnalyzeAdvantageVertical() {
  const { evaluation } = useStockfishAnalysis();
  return <AdvantageChartVertical advantage={evaluation?.advantage ?? 0} />;
}
