"use client";

import { useEffect, useState } from "react";
import { useGame } from "@/contexts/game-context";
import { stockfishDifficulty } from "@/types/chess";
import { PieceIcon } from "@/ui/chessboard";
import { CircleDashed, Dices, Grid2X2, Play, Shuffle } from "lucide-react";

const title = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

const modes = {
  friendly: "Ask for hints and take back moves.",
  assisted: "See the best move on every turn.",
  challenge: "Play without hints, evaluation or takebacks."
};

export default function GameSettings() {
  const { snapshot, settings, setSettings, busy, begin, setup } = useGame();
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? snapshot?.startId?.toString() ?? "";
  const valid = /^\d{1,3}$/.test(value) && Number(value) < 960;
  const pending = Number(value) !== snapshot?.startId;
  useEffect(() => {
    if (!snapshot || busy || !pending || !valid) return;
    const timer = setTimeout(() => void setup(Number(value)), 250);
    return () => clearTimeout(timer);
  }, [busy, pending, setup, snapshot, valid, value]);

  return (
    <aside className="cd-panel cd-setup" aria-label="Game settings">
      <div className="cd-row">
        <h1>New game</h1>
        <span className="cd-badge">
          <Grid2X2 size={15} />
          Chess960
        </span>
      </div>
      <div className="cd-setting">
        <label htmlFor="start">
          Starting position <span>0–959</span>
        </label>
        <div className="cd-start">
          <div>
            <span>#</span>
            <input
              id="start"
              disabled={!snapshot}
              aria-label="Starting position"
              aria-invalid={draft !== null && !valid}
              inputMode="numeric"
              maxLength={3}
              value={value}
              onFocus={event => event.target.select()}
              onChange={event => setDraft(event.target.value)}
            />
          </div>
          <button
            className="cd-secondary"
            onClick={() => {
              setDraft(null);
              void setup();
            }}
            disabled={!snapshot || busy}>
            <Shuffle size={17} />
            Shuffle
          </button>
        </div>
      </div>
      <fieldset className="cd-setting">
        <legend>Play as</legend>
        <div className="cd-choices">
          {(["white", "random", "black"] as const).map(color => (
            <button
              key={color}
              aria-label={`Play as ${color}`}
              aria-pressed={settings.color === color}
              onClick={() => setSettings({ ...settings, color })}>
              {color === "random" ? (
                <Dices size={19} />
              ) : (
                <PieceIcon color={color} role="king" />
              )}
              {color}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="cd-setting">
        <legend>Difficulty</legend>
        <div className="cd-choices cd-difficulty">
          {(["beginner", "intermediate", "expert"] as const).map(
            (difficulty, index) => (
              <button
                key={difficulty}
                aria-pressed={settings.difficulty === difficulty}
                onClick={() => setSettings({ ...settings, difficulty })}>
                <span className="cd-signal" aria-hidden>
                  {[0, 1, 2].map(bar => (
                    <i key={bar} data-lit={bar <= index} />
                  ))}
                </span>
                {title(difficulty)}
                <small>Level {stockfishDifficulty[difficulty]}</small>
              </button>
            )
          )}
        </div>
      </fieldset>
      <fieldset className="cd-setting">
        <legend>Game mode</legend>
        <div className="cd-choices cd-modes">
          {(["friendly", "assisted", "challenge"] as const).map(mode => (
            <button
              key={mode}
              aria-pressed={settings.mode === mode}
              onClick={() => setSettings({ ...settings, mode })}>
              {title(mode)}
            </button>
          ))}
        </div>
        <p aria-live="polite">{modes[settings.mode]}</p>
      </fieldset>
      <button
        className="cd-primary cd-play"
        aria-label="Play"
        disabled={!snapshot || pending || busy || !valid}
        onClick={begin}>
        {busy || !snapshot ? (
          <CircleDashed className="cd-spin" />
        ) : (
          <Play size={19} fill="currentColor" />
        )}
        Play
      </button>
    </aside>
  );
}
