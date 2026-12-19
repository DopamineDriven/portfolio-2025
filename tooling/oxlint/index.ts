import type { OxlintConfig } from "oxlint";
import { Fs } from "@d0paminedriven/fs";

const fs = new Fs(process.cwd());

function getReactVersion(fs: InstanceType<typeof Fs>) {
  const v = fs
    .executeCommand({ command: "pnpm get catalogs.react.react" })
    .toString("utf-8")
    .trim();
  return v.startsWith("^") ? v.slice(1) : v;
}

export const base = {
  ignorePatterns: ["**/public/*.js", "**/public/**/*.js"],
  env: { es2026: true, node: true },
  jsPlugins: [{ name: "turbo", specifier: "eslint-plugin-turbo" }],
  rules: {
    "@typescript-eslint/no-unused-vars": [
      "warn",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }
    ],
    "no-unused-vars": [
      "warn",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }
    ],
    "@typescript-eslint/no-misused-promises": [
      "off",
      { checksVoidReturn: { attributes: false } }
    ],
    "typescript/consistent-type-imports": [
      "warn",
      {
        prefer: "type-imports",
        fixStyle: "separate-type-imports"
      }
    ],
    "typescript/no-floating-promises": "off",
    "no-unused-expressions": "off",
    "import/no-namespace": "off",
    "prefer-const": "warn",
    "typescript/prefer-for-of": "off",
    "no-regex-spaces": "off",
    "no-ternary": "off",
    "jsx-a11y/html-has-lang": "off",
    "no-nested-ternary": "off",
    "no-unneeded-ternary": "off",
    "typescript/no-namespace": "off",
    "typescript/no-empty-interface": "off",
    "no-console": "off",
    "prefer-regex-literals": "off",
    "no-unsafe-finally": "off",
    "import/consistent-type-specifier-style": ["warn", "prefer-top-level"],
    "turbo/no-undeclared-env-vars": [
      "warn",
      {
        allowList: ["^ENV_[A-Z]+$"]
      }
    ]
  },
  plugins: ["import", "typescript", "node", "jsx-a11y", "oxc"]
} satisfies OxlintConfig;

export const react = {
  ...base,
  env: { browser: true, es2026: true },
  plugins: [
    "import",
    "typescript",
    "node",
    "react",
    "react-perf",
    "jsx-a11y",
    "oxc"
  ],
  settings: {
    react: {
      version: getReactVersion(fs)
    }
  }
} satisfies OxlintConfig;

export const next = <
  const T extends "apps/web/" | "apps/chess-v2/" | "apps/pong/" = "apps/web/"
>(
  rootDir: T
) =>
  ({
    ...base,
    plugins: [
      "import",
      "typescript",
      "node",
      "react",
      "react-perf",
      "nextjs",
      "jsx-a11y",
      "oxc"
    ],
    env: { "shared-node-browser": true, es2026: true },
    settings: {
      next: { rootDir },
      react: {
        version: getReactVersion(fs)
      }
    }
  }) satisfies OxlintConfig;
