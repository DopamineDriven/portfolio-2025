"use client";

import type { ChessColor } from "@/utils/chess-types";
import type { PositionEvaluation } from "@/utils/stockfish-analysis";
import { toChessGroundColorHelper } from "@/lib/color-helper";
import { cn } from "@/lib/utils";
import { CustomCursor } from "@/ui/atoms/cursor";
import { scoreToPercent } from "@/utils/score-to-percent";

export function EvalBar({
  playerColor,
  evaluation,
  isMobile
}: {
  playerColor: ChessColor;
  evaluation?: PositionEvaluation;
  isMobile: boolean;
}) {
  const chessGroundColor = toChessGroundColorHelper(playerColor);
  const toPercent = scoreToPercent(evaluation?.advantage ?? 0);
  const label = evaluation?.label ?? "Analyzing position…";

  return (
    <CustomCursor tooltipContent={<p>{label}</p>}>
      <div
        className={cn(
          "mb-1 h-2! w-[min(80dvh,100dvw)]! sm:mr-1 sm:mb-0 sm:h-[min(80dvh,95dvw)]! sm:w-10!",
          !isMobile && chessGroundColor === "black"
            ? "rotate-180"
            : isMobile && chessGroundColor === "white"
              ? "rotate-180"
              : ""
        )}>
        <div
          role="img"
          aria-label={`Position evaluation ${label}`}
          className={cn(
            "relative h-2 w-full overflow-hidden bg-black sm:h-full sm:w-10"
          )}>
          <div
            className={cn(
              "motion-ease-in-out-quad absolute bottom-0 left-0 h-2 w-full overflow-hidden bg-white transition-transform duration-500 sm:h-full sm:w-10"
            )}
            style={{
              transform: isMobile
                ? `translate3d(${toPercent}%,0,0)`
                : `translate3d(0,${toPercent}%,0)`
            }}
          />
        </div>
      </div>
    </CustomCursor>
  );
}
// function evalBarTooltipFormatter(text: string) {
//   return text.split(/:/g)?.map(t =>
//     t
//       .replace(/\[([-+]?\d+(\.\d+)?)\]/, "")
//       .replace(/\./g, "\n")
//       .replace(/\b((Depth) \d+)\b/g, "")
//       .trim()
//   ) as [string, string];
// }
// <div className="space-y-2 rounded-lg font-basis-grotesque-pro-regular">
// <h3 className="font-bold">
//   {evaluation ? evalBarTooltipFormatter(evaluation.text)["0"] : ""}
// </h3>
// <p>
//   {evaluation ? evalBarTooltipFormatter(evaluation.text)["1"] : ""}
// </p>
// <ul className="list-inside list-disc">
//   <li>{`position evaluation: ${evalScore} (centipawns)`}</li>
// </ul>
// </div>

/* <span
          className={cn(
            "absolute inset-0 top-[95%] h-4 w-full sm:h-full sm:w-10",
            !isMobile && chessGroundColor === "black"
              ? "rotate-180"
              : isMobile && chessGroundColor === "white"
                ? "rotate-180"
                : "",
            chessGroundColor === "white"
              ? toPercent > 95
                ? "sm:text-white"
                : "sm:text-black"
              : chessGroundColor === "black" && toPercent > 95
                ? "sm:text-black"
                : "sm:text-white"
          )}>
          {evalScore}
        </span> */
