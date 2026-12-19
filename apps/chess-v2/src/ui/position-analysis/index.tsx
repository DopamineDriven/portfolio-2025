"use client";

import type { Described } from "@d0paminedriven/chessdown-wasm/threadless";
import { useEffect, useState } from "react";
import { useGame } from "@/contexts/game-context";
import { useStockfishAnalysis } from "@/contexts/stockfish-analysis-context";
import { scoreToPercent } from "@/utils/score-to-percent";
import { ChartNoAxesCombined, Lightbulb } from "lucide-react";

function Continuation({ fen, moves }: { fen: string; moves: string[] }) {
  const { describeLine } = useGame();
  const [line, setLine] = useState<string[]>([]);
  useEffect(() => {
    let disposed = false;
    void describeLine(fen, moves.slice(0, 7))
      .then(san => {
        if (!disposed) setLine(san.slice(1));
      })
      .catch(() => {
        if (!disposed) setLine(moves.slice(1, 7));
      });
    return () => {
      disposed = true;
    };
  }, [describeLine, fen, moves]);
  return line.length ? (
    <span aria-label="Suggested continuation">{line.join("  ")}</span>
  ) : null;
}

export default function PositionAnalysis({
  hint,
  toggle
}: {
  hint?: Described;
  toggle: () => void;
}) {
  const { position, snapshot, computerTurn } = useGame();
  const { evaluation, history, suggestion } = useStockfishAnalysis();
  const total = snapshot?.moves.length ?? 0;
  const x = (ply: number) => 2 + (296 * ply) / Math.max(total, 1);
  const y = (value: number) => 2 + 0.36 * scoreToPercent(value);
  const points = history.map(p => `${x(p.ply)},${y(p.advantage)}`).join(" ");
  const mark = history.find(p => p.ply === position?.ply);
  return (
    <section className="cd-analysis">
      <div className="cd-row">
        <span className="cd-label">
          <ChartNoAxesCombined size={17} />
          Evaluation
        </span>
        <span className="cd-score">{evaluation?.label ?? "Analyzing…"} </span>
      </div>
      <div
        role="img"
        aria-label={`Position evaluation ${evaluation?.label ?? "pending"}`}
        className="cd-meter">
        <div
          style={{
            width: `${100 - scoreToPercent(evaluation?.advantage ?? 0)}%`
          }}
        />
      </div>
      {total > 0 && (
        <svg
          className="cd-chart"
          viewBox="0 0 300 40"
          preserveAspectRatio="none"
          role="img"
          aria-label="White advantage by move">
          <path d="M0 20H300" stroke="currentColor" strokeDasharray="3 3" />
          <polyline
            points={points}
            fill="none"
            stroke="var(--lime)"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {history.map(point => (
            <circle
              key={point.ply}
              cx={x(point.ply)}
              cy={y(point.advantage)}
              r="6"
              fill="transparent">
              <title>
                {point.ply === 0
                  ? "Start"
                  : snapshot?.moves[point.ply - 1]?.san}{" "}
                · {point.label}
              </title>
            </circle>
          ))}
          {mark && (
            <circle
              pointerEvents="none"
              fill="var(--lime)"
              cx={x(mark.ply)}
              cy={y(mark.advantage)}
              r="2.5"
            />
          )}
        </svg>
      )}
      <div className="cd-row cd-hint">
        <button
          className="cd-secondary"
          aria-label={hint ? "Hide move suggestion" : "Show move suggestion"}
          aria-pressed={!!hint}
          disabled={!suggestion || computerTurn}
          onClick={toggle}>
          <Lightbulb size={17} />
          {hint ? `Hint · ${hint.san}` : "Hint"}
        </button>
        {evaluation?.depth ? <small>Depth {evaluation.depth}</small> : null}
      </div>
      {position && hint && evaluation && (
        <p className="cd-line">
          {hint.kind.type === "castle" && (
            <span>King to rook on {hint.kind.rookFrom}. </span>
          )}
          <Continuation
            key={position.fen}
            moves={evaluation.continuation}
            fen={position.fen}
          />
        </p>
      )}
    </section>
  );
}
