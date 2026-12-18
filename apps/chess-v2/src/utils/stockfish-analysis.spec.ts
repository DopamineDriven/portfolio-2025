// @vitest-environment node
import { Chess, DEFAULT_POSITION } from "chess.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Engine } from "./engine";
import { scoreToPercent } from "./score-to-percent";
import {
  evaluateSearch,
  hintSquares,
  terminalEvaluation
} from "./stockfish-analysis";

describe("Stockfish analysis", () => {
  it("keeps scores White-relative across turns and shows the continuation in SAN", () => {
    const game = new Chess();
    const white = evaluateSearch({
      move: game.move("e4"),
      info: "info depth 12 score cp 25 pv e2e4 e7e5 g1f3"
    });
    const move = game.move("e5");
    const black = evaluateSearch({
      move,
      info: "info depth 12 score cp -25 pv e7e5 g1f3"
    });
    expect(white).toMatchObject({
      depth: 12,
      advantage: 0.25,
      label: "+0.25 (White)",
      continuation: ["e5", "Nf3"]
    });
    expect(black).toMatchObject({
      advantage: 0.25,
      label: "+0.25 (White)",
      continuation: ["Nf3"]
    });
    expect(
      evaluateSearch({ move, info: "info depth 12 score cp 120 pv e7e5" })
    ).toMatchObject({ advantage: -1.2, label: "-1.20 (Black)" });
    expect(
      evaluateSearch({ move, info: "info depth 12 score cp 0 pv e7e5" })
    ).toMatchObject({ advantage: 0, label: "0.00" });
    expect([-15, -1, 0, 1, 15].map(scoreToPercent)).toEqual([
      100, 55, 50, 45, 0
    ]);
  });

  it("distinguishes mate, checkmate and draw from ordinary pawn scores", () => {
    const game = new Chess();
    game.move("f3");
    game.move("e5");
    const move = game.move("g4");
    expect(
      evaluateSearch({ move, info: "info depth 12 score mate -1 pv g2g4 d8h4" })
    ).toMatchObject({
      advantage: -10,
      label: "Black mates in 1",
      continuation: ["Qh4#"]
    });
    const mate = game.move("Qh4#");
    expect(
      evaluateSearch({ move: mate, info: "info depth 12 score mate 1 pv d8h4" })
    ).toMatchObject({
      advantage: -10,
      label: "Black mates in 1"
    });
    expect(terminalEvaluation(game)).toMatchObject({
      move: null,
      advantage: -10,
      label: "Black wins by checkmate"
    });
    const draw = new Chess("7k/8/8/8/8/8/8/K7 w - - 0 1");
    expect(terminalEvaluation(draw)).toMatchObject({
      move: null,
      advantage: 0,
      label: "Draw"
    });
  });

  it("highlights the path only for squares involved in the legal move", () => {
    const game = new Chess();
    expect(Object.fromEntries(hintSquares(game.move("e4")))).toEqual({
      e2: "hint-from",
      e3: "hint-path",
      e4: "hint-to"
    });
    expect(Object.fromEntries(hintSquares(game.move("Nf6")))).toEqual({
      g8: "hint-from",
      f6: "hint-to"
    });
    game.move("e5");
    game.move("d5");
    expect(Object.fromEntries(hintSquares(game.move("exd6")))).toEqual({
      e5: "hint-from",
      d5: "hint-path",
      d6: "hint-to"
    });
    const castle = new Chess("4k3/8/8/8/8/8/8/R3K3 w Q - 0 1");
    expect(Object.fromEntries(hintSquares(castle.move("O-O-O")))).toEqual({
      e1: "hint-from",
      d1: "hint-path",
      c1: "hint-to"
    });
  });
});

describe("Stockfish worker", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("waits for readiness and discards a stopped search before changing position and skill", () => {
    const commands: string[] = [];
    class TestWorker {
      onmessage?: (message: { data: string }) => void;
      postMessage(message: string) {
        commands.push(message);
      }
      terminate() {}
    }
    const worker = new TestWorker();
    vi.stubGlobal(
      "Worker",
      class {
        constructor() {
          return worker;
        }
      }
    );
    const send = (data: string) => worker.onmessage?.({ data });
    const failed = vi.fn();
    const engine = new Engine("stockfish.js", failed);
    const stale = vi.fn();
    const complete = vi.fn();
    try {
      const cancel = engine.search({
        fen: DEFAULT_POSITION,
        skill: 12,
        limit: "movetime 750",
        complete: stale
      });
      expect(commands).toEqual(["uci"]);
      send("uciok");
      expect(commands).toContain(
        "setoption name UCI_LimitStrength value false"
      );
      expect(commands.at(-1)).toBe("isready");
      send("readyok");
      expect(commands.slice(-3)).toEqual([
        "setoption name Skill Level value 12",
        "position fen " + DEFAULT_POSITION,
        "go movetime 750"
      ]);
      cancel();
      const fen = new Chess().move("d4").after;
      engine.search({ fen, skill: 1, limit: "movetime 250", complete });
      expect(commands.at(-1)).toBe("stop");
      send("bestmove e2e4");
      expect(stale).not.toHaveBeenCalled();
      expect(commands.slice(-3)).toEqual([
        "setoption name Skill Level value 1",
        "position fen " + fen,
        "go movetime 250"
      ]);
      const info = "info depth 10 score cp -23 pv d7d5";
      send(info);
      send("info depth 11 score cp 40 lowerbound pv g8f6");
      send("bestmove d7d5 ponder c2c4");
      expect(complete.mock.calls).toMatchObject([
        [{ move: { before: fen, san: "d5" }, info }]
      ]);
      expect(failed).not.toHaveBeenCalled();
    } finally {
      engine.terminate();
    }
  });
});
