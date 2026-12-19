"use client";

import type { Settings } from "@/types/chess";
import type {
  Color,
  PositionView,
  Status
} from "@d0paminedriven/chessdown-wasm/threadless";
import type { Snapshot } from "@d0paminedriven/chessdown-wasm/worker";
import { useCallback, useEffect, useRef, useState } from "react";
import { playSound } from "@/lib/sound";
import { opposite, randomStart } from "@/utils/board";
import { ChessWorker } from "@d0paminedriven/chessdown-wasm/worker";

const workerUrl = "/workers/chessdown/worker.js";

function moveSound(snapshot: Snapshot, self: boolean) {
  const { live, status } = snapshot;
  const move = live.lastMove;
  if (status.type !== "ongoing") return "game-end";
  if (live.check) return "move-check";
  if (move?.promotion) return "promote";
  if (move?.captured) return "capture";
  if (move?.kind.type === "castle") return "castle";
  return self ? "move-self" : "move-opponent";
}

export function useGameState() {
  const client = useRef<ChessWorker | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [review, setReview] = useState<PositionView | null>(null);
  const [player, setPlayer] = useState<Color | null>(null);
  const [settings, setSettings] = useState<Settings>({
    color: "white",
    mode: "friendly",
    difficulty: "beginner"
  });
  const [flipped, setFlipped] = useState(false);
  const [sound, setSound] = useState(true);
  const [error, setError] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    let disposed = false;
    async function load() {
      try {
        const worker = new ChessWorker(workerUrl);
        client.current = worker;
        await worker.ready;
        if (disposed) return;
        const start = await worker.start(randomStart());
        if (!disposed) setSnapshot(start);
      } catch {
        if (!disposed) setError(true);
      }
    }
    const timer = setTimeout(() => void load(), 0);
    return () => {
      disposed = true;
      clearTimeout(timer);
      client.current?.terminate();
      client.current = null;
    };
  }, [attempt]);

  const position = review ?? snapshot?.live;
  const side = player ?? (settings.color === "black" ? "black" : "white");
  const orientation = flipped ? opposite(side) : side;
  const status: Status = snapshot?.status ?? { type: "ongoing" };
  const gameOver = claimed || status.type !== "ongoing";
  const live = !!player && !gameOver && !review && !error;
  const playerTurn = live && position?.turn === player;
  const computerTurn = live && position?.turn !== player;
  const canClaim =
    playerTurn &&
    position &&
    (position.repetitions >= 3 || position.halfmoveClock >= 100);
  const canTakeBack =
    !!player &&
    !!snapshot &&
    settings.mode !== "challenge" &&
    !review &&
    !gameOver;

  // Serialize changes including the two plies in a takeback. Never let a
  // double click enqueue two moves against the same position.
  async function transact(action: (worker: ChessWorker) => Promise<void>) {
    const worker = client.current;
    if (!worker || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await action(worker);
    } catch {
      if (client.current === worker) setError(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  // line() leaves the game untouched. Only historical positions need a
  // separate worker, since fromFen() would discard the live move stack.
  const describeLine = useCallback(
    async (fen: string, moves: string[]) => {
      const liveWorker = client.current;
      if (!liveWorker) return [];
      const historical = fen !== snapshot?.live.fen;
      const worker = historical ? new ChessWorker(workerUrl) : liveWorker;
      try {
        if (historical) {
          await worker.ready;
          await worker.fromFen(fen);
        }
        const line = await worker.line(moves);
        return line.moves.map(move => move.san);
      } finally {
        if (historical) worker.terminate();
      }
    },
    [snapshot?.live.fen]
  );

  function retry() {
    setError(false);
    setSnapshot(null);
    setReview(null);
    setPlayer(null);
    setClaimed(false);
    setAttempt(n => n + 1);
  }

  function setup(id = randomStart(snapshot?.startId), replay = false) {
    return transact(async worker => {
      const start = await worker.start(id);
      setSnapshot(start);
      setReview(null);
      setFlipped(false);
      setClaimed(false);
      if (!replay) setPlayer(null);
      else if (sound) playSound("game-start");
    });
  }

  function begin() {
    if (busy || !snapshot || error) return;
    window.scrollTo(0, 0);
    setPlayer(
      settings.color === "random"
        ? Math.random() < 0.5
          ? "white"
          : "black"
        : settings.color
    );
    setFlipped(false);
    if (sound) playSound("game-start");
  }

  function play(uci: string, expected: Snapshot) {
    if (!live) return;
    return transact(async worker => {
      const response = await worker.play(uci, expected);
      if (response.type === "rejected") {
        if (response.reason !== "stale") throw new Error(response.reason);
        return;
      }
      setSnapshot(response.snapshot);
      if (sound) playSound(moveSound(response.snapshot, playerTurn));
    });
  }

  function goTo(ply: number) {
    if (!snapshot || ply < 0 || ply > snapshot.moves.length) return;
    return transact(async worker => {
      setReview(
        ply === snapshot.moves.length ? null : await worker.inspect(ply)
      );
    });
  }

  function takeBack(direction: "undo" | "redo") {
    if (!canTakeBack) return;
    return transact(async worker => {
      let next = await worker[direction]();
      // Stop on the player's turn, even when the player chose Black.
      const more = direction === "undo" ? next.canUndo : next.canRedo;
      if (next.live.turn !== player && more) next = await worker[direction]();
      setSnapshot(next);
    });
  }

  async function exportGame() {
    const worker = client.current;
    if (!worker || !snapshot) return;
    const tags = [
      { name: "White", value: player === "white" ? "You" : "Stockfish" },
      { name: "Black", value: player === "black" ? "You" : "Stockfish" }
    ];
    if (claimed) tags.push({ name: "Result", value: "1/2-1/2" });
    const pgn = await worker.pgn(tags);
    const url = URL.createObjectURL(
      new Blob([pgn], { type: "application/x-chess-pgn" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `chess960-${snapshot.startId}.pgn`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return {
    snapshot,
    position,
    review,
    player,
    side,
    orientation,
    settings,
    setSettings,
    sound,
    setSound,
    play,
    begin,
    setup,
    goTo,
    exportGame,
    describeLine,
    busy,
    error,
    retry,
    flip: () => setFlipped(value => !value),
    status,
    playerTurn,
    computerTurn,
    gameOver,
    canClaim,
    claimed,
    claim: () => setClaimed(true),
    takeBack,
    canUndo:
      canTakeBack && snapshot.moves.length > (player === "black" ? 1 : 0),
    canRedo: canTakeBack && snapshot.canRedo
  };
}
