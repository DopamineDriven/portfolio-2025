// @vitest-environment node
import { ChessDown } from "@d0paminedriven/chessdown-wasm/threadless";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hintSquares, isLastMove, moveTarget, readBoard } from "./board";
import { Engine } from "./engine";
import { scoreToPercent } from "./score-to-percent";
import { evaluateSearch, terminalEvaluation } from "./stockfish-analysis";

const initial = ChessDown.start(518).snapshot().startFen;

describe("Stockfish analysis", () => {
  it("keeps scores White-relative across turns and describes the PV in SAN", () => {
    const game = ChessDown.start(518);
    const white = evaluateSearch(
      { uci: "e2e4", info: "info depth 12 score cp 25 pv e2e4 e7e5 g1f3" },
      game.snapshot().live.turn
    );
    expect(white).toMatchObject({
      depth: 12,
      advantage: 0.25,
      label: "+0.25 (White)"
    });
    expect(game.line(white.continuation).moves.map(m => m.san)).toEqual([
      "e4",
      "e5",
      "Nf3"
    ]);
    game.play("e2e4");
    const black = (score: number) =>
      evaluateSearch(
        { uci: "e7e5", info: `info depth 12 score cp ${score} pv e7e5 g1f3` },
        game.snapshot().live.turn
      );
    expect(black(-25)).toMatchObject({
      advantage: 0.25,
      label: "+0.25 (White)"
    });
    expect(black(120)).toMatchObject({
      advantage: -1.2,
      label: "-1.20 (Black)"
    });
    expect(black(0)).toMatchObject({ advantage: 0, label: "0.00" });
    expect([-15, -1, 0, 1, 15].map(scoreToPercent)).toEqual([
      100, 55, 50, 45, 0
    ]);
  });

  it("distinguishes mate, checkmate and draw from ordinary pawn scores", () => {
    const game = ChessDown.start(518);
    game.play("f2f3");
    game.play("e7e5");
    const value = evaluateSearch(
      { uci: "g2g4", info: "info depth 12 score mate -1 pv g2g4 d8h4" },
      "white"
    );
    expect(value).toMatchObject({ advantage: -10, label: "Black mates in 1" });
    expect(game.line(value.continuation).moves.at(-1)?.san).toBe("Qh4#");
    game.play("g2g4");
    expect(
      evaluateSearch(
        { uci: "d8h4", info: "info depth 12 score mate 1 pv d8h4" },
        "black"
      )
    ).toMatchObject({ advantage: -10, label: "Black mates in 1" });
    game.play("d8h4");
    expect(terminalEvaluation(game.snapshot().status)).toMatchObject({
      uci: null,
      advantage: -10,
      label: "Black wins by checkmate"
    });
    const draw = ChessDown.fromFen("7k/8/8/8/8/8/8/K7 w - - 0 1");
    expect(terminalEvaluation(draw.snapshot().status)).toMatchObject({
      uci: null,
      advantage: 0,
      label: "Draw"
    });
  });
});

describe("Chess960 board", () => {
  it("renders every numbered start and maps all opening moves to visible targets", () => {
    const unique = new Set<string>();
    for (let i = 0; i < 960; i++) {
      const { live } = ChessDown.start(i).snapshot();
      const { pieces, balance } = readBoard(live.fen);
      expect(pieces.size).toBe(32);
      expect(balance).toBe(0);
      unique.add(live.fen.split("/")[0] ?? "");
      for (const move of live.legalMoves) {
        if (
          pieces.get(move.from)?.role !== move.piece ||
          move.from + moveTarget(move) !== move.uci
        )
          throw new Error(`Invalid target for #${i} ${move.uci}`);
      }
    }
    expect(unique.size).toBe(960);
  });

  it("marks double pawn pushes, knight moves and the pawn taken en passant", () => {
    const { moves } = ChessDown.start(518).line([
      "e2e4",
      "g8f6",
      "e4e5",
      "d7d5",
      "e5d6"
    ]);
    expect(
      moves.map(move => Object.fromEntries(hintSquares(move)))
    ).toMatchObject([
      { e2: "from", e3: "path", e4: "to" },
      { g8: "from", f6: "to" },
      { e4: "from", e5: "to" },
      { d7: "from", d6: "path", d5: "to" },
      { e5: "from", d5: "path", d6: "to" }
    ]);
  });

  it.each([
    ["6KR", "H", "g1h1", "5RK1", ["f1", "h1"]],
    ["4KR2", "F", "e1f1", "5RK1", ["e1", "g1"]],
    ["2RK4", "C", "d1c1", "2KR4", ["c1", "d1"]],
    ["R3K3", "A", "e1a1", "2KR4", ["a1", "c1", "d1", "e1"]]
  ] as const)(
    "uses the rook for %s castling, even if a piece stays put",
    (rank, rights, uci, after, changed) => {
      const game = ChessDown.fromFen(
        `4k3/8/8/8/8/8/8/${rank} w ${rights} - 0 1`
      );
      const move = game.line([uci]).moves[0];
      if (!move) throw new Error("Missing castle");
      expect(move.kind.type).toBe("castle");
      expect(moveTarget(move)).toBe(uci.slice(2));
      expect(hintSquares(move).get(moveTarget(move))).toBe("to");
      expect(move.fen).toContain("/" + after + " ");
      expect(
        (["a1", "b1", "c1", "d1", "e1", "f1", "g1", "h1"] as const).filter(
          square => isLastMove(square, move)
        )
      ).toEqual(changed);
    }
  );

  it("updates material for captures and all promotion options", () => {
    const { live } = ChessDown.fromFen(
      "1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1"
    ).snapshot();
    expect(readBoard(live.fen).balance).toBe(-4);
    const options = live.legalMoves.filter(move => move.to === "b8");
    expect(options.map(move => readBoard(move.fen).balance).sort()).toEqual([
      3, 3, 5, 9
    ]);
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
        position: initial,
        skill: 12,
        limit: "movetime 750",
        complete: stale
      });
      expect(commands).toEqual(["uci"]);
      send("uciok");
      expect(commands).toContain(
        "setoption name UCI_LimitStrength value false"
      );
      expect(commands).toContain("setoption name UCI_Chess960 value true");
      expect(commands.at(-1)).toBe("isready");
      send("readyok");
      expect(commands.slice(-3)).toEqual([
        "setoption name Skill Level value 12",
        "position fen " + initial,
        "go movetime 750"
      ]);
      cancel();
      const position = initial + " moves d2d4";
      engine.search({ position, skill: 1, limit: "movetime 250", complete });
      expect(commands.at(-1)).toBe("stop");
      send("bestmove e2e4");
      expect(stale).not.toHaveBeenCalled();
      expect(commands.slice(-3)).toEqual([
        "setoption name Skill Level value 1",
        "position fen " + position,
        "go movetime 250"
      ]);
      const info = "info depth 10 score cp -23 pv d7d5";
      send(info);
      send("info depth 11 score cp 40 lowerbound pv g8f6");
      send("bestmove d7d5 ponder c2c4");
      expect(complete.mock.calls).toMatchObject([[{ uci: "d7d5", info }]]);
      expect(failed).not.toHaveBeenCalled();
    } finally {
      engine.terminate();
    }
  });
});
