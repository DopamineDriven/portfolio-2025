import { mimedownWorker } from "@/scripts/mimedown-worker";
import { stockfishWorker } from "@/scripts/stockfish-worker";

if (process.argv[3] === "exe") {
  await Promise.all([mimedownWorker(), stockfishWorker("single")]);
}
