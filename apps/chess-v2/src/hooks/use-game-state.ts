"use client";

import type { SoundKeys } from "@/lib/sound";
import type {
  PgnComment,
  ShortMove,
  StockfishDifficulty,
  StockfishMode
} from "@/types/chess";
import type { CapturedPiecesProps } from "@/types/values";
import type { ChessColor } from "@/utils/chess-types";
import type { Move, Square } from "chess.js";
import { useCallback, useMemo, useState } from "react";
import { playSound } from "@/lib/sound";
import { PIECE_VALUES } from "@/types/values";
import { toChessJSColor } from "@/utils/chess-types";
import { Chess } from "chess.js";

function computeMaterialScore(game: Chess) {
  const score = { white: 0, black: 0 };
  for (const row of game.board()) {
    for (const piece of row) {
      if (piece)
        score[piece.color === "w" ? "white" : "black"] +=
          PIECE_VALUES[piece.type];
    }
  }
  return score;
}

interface GameState {
  isPlayerTurn: boolean;
  lastMove?: [string, string];
  playerColor: ChessColor;
  moves: string[];
  gameOver: boolean;
  gameResult: string | null;
  difficulty: StockfishDifficulty;
  mode: StockfishMode;
  moveCounter: number;
  promotionSquare: { from: Square; to: Square } | null;
  capturedPieces: CapturedPiecesProps;
  currentMoveIndex: number;
  moveHistory: Move[];
  comments: PgnComment[];
  isNavigatingHistory: boolean;
  lastMessage: string | null;
}

export function useGameState({
  initialColor,
  initialDifficulty,
  initialMode,
  soundEnabled
}: {
  initialColor: ChessColor;
  initialDifficulty: StockfishDifficulty;
  initialMode: StockfishMode;
  soundEnabled: boolean;
}) {
  // chess instance & core state
  const [game, setGame] = useState(() => new Chess());
  const [state, setState] = useState<GameState>({
    isPlayerTurn: toChessJSColor(initialColor) === "w",
    playerColor: initialColor,
    moves: [],
    gameOver: false,
    gameResult: null,
    difficulty: initialDifficulty,
    mode: initialMode,
    moveCounter: 0,
    promotionSquare: null,
    capturedPieces: {
      white: { b: 0, k: 0, n: 0, p: 0, q: 0, r: 0 },
      black: { b: 0, k: 0, n: 0, p: 0, q: 0, r: 0 }
    },
    currentMoveIndex: -1,
    moveHistory: [],
    comments: [],
    isNavigatingHistory: false,
    lastMessage: null
  });

  const [isSoundEnabled, setIsSoundEnabled] = useState(soundEnabled);
  const materialScore = useMemo(() => computeMaterialScore(game), [game]);

  // sound effect cb
  const playSoundEffect = useCallback(
    (effect: SoundKeys) => {
      if (isSoundEnabled) {
        playSound(effect);
      }
    },
    [isSoundEnabled]
  );

  // handle promotion
  const handlePromotion = useCallback((from: Square, to: Square) => {
    setState(prev => ({
      ...prev,
      promotionSquare: { from, to }
    }));
  }, []);

  const makeMove = useCallback(
    (move: ShortMove | Move): void => {
      if (state.gameOver || state.isNavigatingHistory) return;

      // A FEN snapshot alone loses the repetition counts needed to adjudicate a draw.
      const newGame = new Chess();
      for (const previous of state.moveHistory) newGame.move(previous);
      let moveResult: Move;
      try {
        moveResult = newGame.move(move);
      } catch (error) {
        console.error("Invalid move", move, error);
        return;
      }
      const gameOver = newGame.isGameOver();
      const gameResult = !gameOver
        ? null
        : newGame.isCheckmate()
          ? state.isPlayerTurn
            ? "You win!"
            : "Stockfish wins!"
          : "It's a draw!";

      if (gameOver) {
        playSoundEffect("game-end");
      } else if (newGame.isCheck()) {
        playSoundEffect("move-check");
      } else if (moveResult.captured) {
        playSoundEffect("capture");
      } else if (
        moveResult.isKingsideCastle() ||
        moveResult.isQueensideCastle()
      ) {
        playSoundEffect("castle");
      } else if (moveResult.promotion) {
        playSoundEffect("promote");
      } else {
        playSoundEffect(state.isPlayerTurn ? "move-self" : "move-opponent");
      }

      setGame(newGame);
      setState(prevState => {
        const capturedPieces = { ...prevState.capturedPieces };
        const captured = moveResult.captured;
        if (captured) {
          const side = moveResult.color === "w" ? "black" : "white";
          capturedPieces[side] = {
            ...capturedPieces[side],
            [captured]: capturedPieces[side][captured] + 1
          };
        }

        const moveHistory = [...prevState.moveHistory, moveResult];
        return {
          ...prevState,
          isPlayerTurn:
            newGame.turn() === toChessJSColor(prevState.playerColor),
          lastMove: [moveResult.from, moveResult.to],
          promotionSquare: null,
          moves: [...prevState.moves, moveResult.san],
          moveCounter: moveHistory.length,
          gameOver,
          gameResult,
          capturedPieces,
          moveHistory,
          currentMoveIndex: moveHistory.length - 1,
          comments: newGame.getComments(),
          isNavigatingHistory: false
        };
      });
    },
    [
      state.gameOver,
      state.isNavigatingHistory,
      state.moveHistory,
      state.isPlayerTurn,
      playSoundEffect
    ]
  );

  // reset game
  const resetGame = useCallback(() => {
    const newGame = new Chess();
    setGame(newGame);
    setState(prevState => ({
      ...prevState,
      isPlayerTurn: toChessJSColor(prevState.playerColor) === "w",
      lastMove: undefined,
      moves: [],
      moveCounter: 0,
      gameOver: false,
      gameResult: null,
      promotionSquare: null,
      capturedPieces: {
        white: { b: 0, k: 0, n: 0, p: 0, q: 0, r: 0 },
        black: { b: 0, k: 0, n: 0, p: 0, q: 0, r: 0 }
      },
      currentMoveIndex: -1,
      moveHistory: [],
      comments: [],
      isNavigatingHistory: false
    }));
    playSoundEffect("game-start");
  }, [playSoundEffect]);

  // set player color
  const setPlayerColor = useCallback(
    (newColor: ChessColor) => {
      setState(prevState => ({
        ...prevState,
        playerColor: newColor,
        isPlayerTurn: toChessJSColor(newColor) === "w"
      }));
      resetGame();
    },
    [resetGame]
  );

  const setDifficulty = useCallback((difficulty: StockfishDifficulty) => {
    setState(prev => ({ ...prev, difficulty }));
  }, []);

  const setMode = useCallback((mode: StockfishMode) => {
    setState(prev => ({ ...prev, mode }));
  }, []);

  const goToMove = useCallback(
    (index: number) => {
      if (index >= -1 && index < state.moveHistory.length) {
        const newGame = new Chess();

        const newCapturedPieces = {
          white: { b: 0, k: 0, n: 0, p: 0, q: 0, r: 0 },
          black: { b: 0, k: 0, n: 0, p: 0, q: 0, r: 0 }
        } satisfies CapturedPiecesProps;
        for (let i = 0; i <= index; i++) {
          const move = state.moveHistory[i];
          if (move) {
            newGame.move(move);
            if (move.captured) {
              const capturer = move.color === "w" ? "white" : "black";
              const targetSide = capturer === "white" ? "black" : "white";
              newCapturedPieces[targetSide] = {
                ...newCapturedPieces[targetSide],
                [move.captured]:
                  (newCapturedPieces[targetSide][move.captured] ?? 0) + 1
              };
            }
          }
        }
        const last = state.moveHistory[index];
        const newComments = newGame.getComments();
        setGame(newGame);
        setState(prevState => ({
          ...prevState,
          currentMoveIndex: index,
          isPlayerTurn:
            newGame.turn() === toChessJSColor(prevState.playerColor),
          capturedPieces: newCapturedPieces,
          lastMove: last ? [last.from, last.to] : undefined,
          comments: newComments,
          isNavigatingHistory: index !== state.moveHistory.length - 1
        }));
      }
    },
    [state.moveHistory]
  );

  const goForward = useCallback(() => {
    if (state.currentMoveIndex < state.moveHistory.length - 1) {
      goToMove(state.currentMoveIndex + 1);
    }
  }, [state.currentMoveIndex, state.moveHistory.length, goToMove]);

  const goBackward = useCallback(() => {
    if (state.currentMoveIndex > -1) {
      goToMove(state.currentMoveIndex - 1);
    }
  }, [state.currentMoveIndex, goToMove]);

  const canGoForward = useMemo(
    () => state.currentMoveIndex < state.moveHistory.length - 1,
    [state.currentMoveIndex, state.moveHistory.length]
  );

  const canGoBackward = useMemo(
    () => state.currentMoveIndex > -1,
    [state.currentMoveIndex]
  );

  const undo = useCallback(() => {
    if (state.currentMoveIndex > -1) {
      goToMove(state.currentMoveIndex - 1);
    }
  }, [state.currentMoveIndex, goToMove]);

  const redo = useCallback(() => {
    if (state.currentMoveIndex < state.moveHistory.length - 1) {
      goToMove(state.currentMoveIndex + 1);
    }
  }, [state.currentMoveIndex, state.moveHistory.length, goToMove]);

  const canUndo = useMemo(
    () => state.currentMoveIndex > -1,
    [state.currentMoveIndex]
  );

  const canRedo = useMemo(
    () => state.currentMoveIndex < state.moveHistory.length - 1,
    [state.currentMoveIndex, state.moveHistory.length]
  );

  const getComment = useCallback(() => {
    return game.getComment();
  }, [game]);

  const getComments = useCallback(() => {
    return game.getComments();
  }, [game]);

  return {
    // Game state
    ...state,
    game,
    isSoundEnabled,
    materialScore,
    // Methods
    setIsSoundEnabled,
    setPlayerColor,
    setDifficulty,
    setMode,
    makeMove,
    resetGame,
    canRedo,
    canUndo,
    redo,
    undo,
    canGoBackward,
    canGoForward,
    handlePromotion,
    goToMove,
    goForward,
    goBackward,
    getComment,
    getComments,
    playSoundEffect
  };
}
