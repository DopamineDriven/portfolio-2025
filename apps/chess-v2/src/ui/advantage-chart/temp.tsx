"use client";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent
} from "@/ui/atoms/chart";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis
} from "recharts";

export function AdvantageChartTwo({
  data
}: {
  data: {
    moveNumber: number;
    advantage: number;
    label: string;
  }[];
}) {
  const chartData = data.map(({ moveNumber, advantage, label }) => ({
    moveNumber:
      moveNumber === 0
        ? "Start"
        : `Move ${Math.ceil(moveNumber / 2)} · ${moveNumber % 2 ? "White" : "Black"}`,
    advantage: Math.max(-10, Math.min(10, advantage)),
    label
  }));

  return (
    <ChartContainer
      config={{ advantage: { label: "Advantage", color: "#f5f5f5" } }}
      className="h-48 w-full">
      <AreaChart
        data={chartData}
        margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="none" fill="#000" />
        <XAxis dataKey="moveNumber" hide />
        <YAxis domain={[-10, 10]} hide />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(_value, _key, item) =>
                (item.payload as { label: string }).label
              }
            />
          }
        />
        <Area
          type="linear"
          isAnimationActive={false}
          dataKey="advantage"
          stroke="#999"
          fill="#f5f5f5"
          fillOpacity={1}
          baseValue={-10}
        />
        <ReferenceLine y={0} stroke="#808080" strokeDasharray="4 4" />
      </AreaChart>
    </ChartContainer>
  );
}
