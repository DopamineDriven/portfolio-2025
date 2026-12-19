export interface SearchResult {
  uci: string;
  info: string;
}

export type SearchLimit = `depth ${number}` | `movetime ${number}`;

interface Search {
  position: string;
  limit: SearchLimit;
  skill: number;
  complete: (result: SearchResult) => void;
}

/** One UCI session. A stopped search still sends a final bestmove. */
export class Engine {
  private readonly worker: Worker;
  private readonly startupTimeout: ReturnType<typeof setTimeout>;
  private ready = false;
  private searching = false;
  private pending: Search | null = null;
  private active: Search | null = null;
  private info = "";

  constructor(url: string, onError: () => void) {
    this.worker = new Worker(url);
    this.startupTimeout = setTimeout(onError, 20000);
    this.worker.onerror = onError;
    this.worker.onmessageerror = onError;
    this.worker.onmessage = ({ data }: MessageEvent<string>) => {
      if (data === "uciok") {
        this.worker.postMessage("setoption name UCI_LimitStrength value false");
        this.worker.postMessage("setoption name UCI_Chess960 value true");
        this.worker.postMessage("ucinewgame");
        this.worker.postMessage("isready");
      } else if (data === "readyok") {
        clearTimeout(this.startupTimeout);
        this.ready = true;
        this.startPending();
      } else if (data.startsWith("info depth ") && data.includes(" pv ")) {
        if (
          data.includes(" score ") &&
          !/\b(?:lower|upper)bound\b/.test(data)
        ) {
          this.info = data;
        }
      } else if (data.startsWith("bestmove ")) {
        const search = this.active;
        this.active = null;
        this.searching = false;
        if (search) {
          try {
            const [, uci] = data.split(" ");
            if (!uci || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))
              throw new Error("Invalid Stockfish move");
            search.complete({ uci, info: this.info });
          } catch (error) {
            console.error("Invalid Stockfish result", error);
            onError();
          }
        }
        this.startPending();
      }
    };
    this.worker.postMessage("uci");
  }

  private startPending() {
    if (!this.ready || this.searching || !this.pending) return;
    this.active = this.pending;
    this.pending = null;
    this.searching = true;
    this.info = "";
    const { skill, position, limit } = this.active;
    this.worker.postMessage(`setoption name Skill Level value ${skill}`);
    this.worker.postMessage(`position fen ${position}`);
    this.worker.postMessage(`go ${limit}`);
  }

  search(request: Search) {
    this.pending = request;
    this.startPending();
    return () => {
      if (this.pending === request) this.pending = null;
      if (this.active === request) {
        // Wait for this search's bestmove before sending the next position.
        this.active = null;
        this.worker.postMessage("stop");
      }
    };
  }

  terminate() {
    clearTimeout(this.startupTimeout);
    this.pending = null;
    this.active = null;
    this.worker.onmessage = null;
    this.worker.onerror = null;
    this.worker.onmessageerror = null;
    this.worker.terminate();
  }
}
