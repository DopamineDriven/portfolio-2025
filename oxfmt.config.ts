import { builtinModules } from "node:module";
import type { OxfmtConfig } from "oxfmt";
import { defineConfig } from "oxfmt";

const nodeBuiltins = [
  ...builtinModules.flatMap(name =>
    name.startsWith("node:") ? [name] : [name, `node:${name}`]
  ),
  "node:test"
];
console.log(nodeBuiltins);

const config = {
  arrowParens: "always",
  embeddedLanguageFormatting: "off",
  trailingComma: "none",
  printWidth: 80,
  sortImports: {
    newlinesBetween: false,
    sortSideEffects: false,
    internalPattern: ["@/"],
    customGroups: [
      {
        groupName: "node-builtins",
        modifiers: ["value"],
        elementNamePattern: nodeBuiltins
      },
      {
        groupName: "portfolio-types",
        selector: "type",
        elementNamePattern: ["@portfolio*", "@portfolio*/**"]
      },
      {
        groupName: "late-types",
        selector: "type",
        elementNamePattern: ["[.@|]*", "[.@|]*/**"]
      },
      { groupName: "remaining-types", selector: "type" },
      { groupName: "aic", elementNamePattern: ["@portfolio/**"] },
      { groupName: "react", elementNamePattern: ["react", "react/**"] },
      { groupName: "next", elementNamePattern: ["next", "next/**"] },
      { groupName: "at-alias", elementNamePattern: ["@/**"] },
      { groupName: "tilde-alias", elementNamePattern: ["~/**"] },
      { groupName: "dot-or-slash", elementNamePattern: [".*", ".*/**", "/**"] }
    ],
    groups: [
      "node-builtins",
      "remaining-types",
      "portfolio-types",
      "aic",
      "react",
      "next",
      "unknown",
      "late-types",
      "at-alias",
      "tilde-alias",
      "dot-or-slash"
    ]
  }
} satisfies OxfmtConfig;

export default defineConfig(config);
