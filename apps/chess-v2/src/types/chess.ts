import type { Color } from "@d0paminedriven/chessdown-wasm/threadless";

export const stockfishDifficulty = {
  beginner: 1,
  intermediate: 6,
  expert: 12
} as const;

export type StockfishDifficulty = keyof typeof stockfishDifficulty;
export type StockfishMode = "challenge" | "friendly" | "assisted";
export interface Settings {
  difficulty: StockfishDifficulty;
  mode: StockfishMode;
  color: Color | "random";
}
