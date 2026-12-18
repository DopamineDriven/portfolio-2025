import { relative } from "node:path";
import type { UserConfig } from "tsdown";
import { defineConfig } from "tsdown";


export default defineConfig(
  options =>
    ({
      ...options,
      entry: [
        "src/index.ts",
        "src/utils.ts"
      ],
      cwd: process.cwd(),
      target: ["esnext"],
      fixedExtension: false,
      dts: true,
      format: ["esm"],
      sourcemap: false,
      tsconfig: relative(process.cwd(), "tsconfig.json"),
      clean: true,
      outDir: "dist",
      unbundle: true
    }) satisfies UserConfig
);
