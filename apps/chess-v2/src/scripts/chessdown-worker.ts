export async function chessdownWorker() {
  const [{ copyFile, mkdir }, { createRequire }, { dirname, join }] =
    await Promise.all([
      import("node:fs/promises"),
      import("node:module"),
      import("node:path")
    ]);
  const require = createRequire(import.meta.url);
  const dist = dirname(require.resolve("@d0paminedriven/chessdown-wasm/worker"));
  const target = new URL("../../public/workers/chessdown/", import.meta.url);
  await mkdir(target, { recursive: true });
  await Promise.all(
    ["worker.js", "worker.wasm"].map(name =>
      copyFile(join(dist, name), new URL(name, target))
    )
  );
}
