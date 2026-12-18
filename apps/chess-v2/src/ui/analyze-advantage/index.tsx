"use client";

import { useStockfishAnalysis } from "@/contexts/stockfish-analysis-context";
import { AdvantageChartTwo as AdvantageChart } from "@/ui/advantage-chart/temp";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/atoms/card";

export function AnalyzeAdvantage() {
  const { history, evaluation } = useStockfishAnalysis();
  return (
    <div className="mt-10 w-full">
      <Card className="w-full overflow-hidden">
        <CardHeader>
          <CardTitle>Position Advantage</CardTitle>
          <p className="text-muted-foreground text-sm">
            Positive scores favor White. Negative scores favor Black.
          </p>
          {evaluation && <p className="tabular-nums">{evaluation.label}</p>}
        </CardHeader>
        {history.length > 1 && (
          <CardContent>
            <AdvantageChart data={history} />
          </CardContent>
        )}
      </Card>
    </div>
  );
}
