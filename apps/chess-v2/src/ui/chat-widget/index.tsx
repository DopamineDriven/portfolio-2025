"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger
} from "@/ui/atoms/dialog";
import { NotebookPen, Send } from "lucide-react";

export default function GameNotes() {
  const [notes, setNotes] = useState<string[]>([]);
  return (
    <Dialog>
      <DialogTrigger
        className="cd-icon"
        title="Game notes"
        aria-label="Game notes">
        <NotebookPen />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Game notes</DialogTitle>
        <p>Notes stay in this tab until you leave the game.</p>
        {notes.length > 0 && (
          <ol className="cd-notes">
            {notes.map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ol>
        )}
        <form
          className="cd-note-entry"
          onSubmit={event => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get("note");
            if (typeof value === "string" && value.trim()) {
              setNotes(current => [...current, value.trim()]);
              event.currentTarget.reset();
            }
          }}>
          <input
            name="note"
            aria-label="Note"
            placeholder="Add a note…"
            autoComplete="off"
          />
          <button className="cd-primary" aria-label="Add note">
            <Send size={16} />
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
