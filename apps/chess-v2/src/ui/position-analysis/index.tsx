"use client";

import { useStockfishAnalysis } from "@/contexts/stockfish-analysis-context";
import { cn } from "@/lib/utils";

export default function PositionAnalysis({
  isMobile = false
}: {
  isMobile?: boolean;
}) {
  const { evaluation, failed } = useStockfishAnalysis();

  if (!evaluation) {
    return (
      <p role="status">
        {failed ? "Analysis unavailable" : "Analyzing position…"}
      </p>
    );
  }

  const { move, label, depth, continuation } = evaluation;
  return (
    <div
      className={cn(
        "space-y-1 sm:space-y-2",
        isMobile && "pb-safe max-h-[10dvh] overflow-y-auto"
      )}>
      {move ? (
        <p className="text-pretty">
          {move.from} → {move.to} ({move.san}) · {label} · Depth {depth}
        </p>
      ) : (
        <p>{label}</p>
      )}
      {continuation.length > 0 && (
        <p className="text-sm">
          <span className="font-semibold">Suggested continuation </span>
          {continuation.join(" ")}
        </p>
      )}
    </div>
  );
}
