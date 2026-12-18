export type StockfishBuild =
  "full" | "single" | "lite" | "lite-single" | "single-lite" | "asm";

export async function stockfishWorker<const T extends StockfishBuild>(
  variant: T
) {
  const [{ copyFile, mkdir }, { createRequire }, { basename }] =
    await Promise.all([
      import("node:fs/promises"),
      import("node:module"),
      import("node:path")
    ]);

  const require = createRequire(import.meta.url);

  const { findEngine } = require("stockfish") as {
    findEngine: (type?: T) => string;
  };

  const worker = findEngine(variant);

  const wasm = worker.replace(/\.js$/, ".wasm");

  const target = new URL("../../public/workers/stockfish/", import.meta.url);

  await mkdir(target, { recursive: true });

  await Promise.all(
    [worker, wasm].map(file => copyFile(file, new URL(basename(file), target)))
  );
}
