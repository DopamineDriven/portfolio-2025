"use client";

import { createContext, useContext } from "react";
import { useGameState } from "@/hooks/use-game-state";

const GameContext = createContext<ReturnType<typeof useGameState> | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const value = useGameState();
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const game = useContext(GameContext);
  if (!game) throw new Error("Missing GameProvider");
  return game;
}
