import { defineConfig } from "oxlint";
import { base } from "@portfolio/oxlint";

export default defineConfig({
  ...base,
  options: {
    typeAware: true,
    typeCheck: true,
    reportUnusedDisableDirectives: "warn",
    respectEslintDisableDirectives: true
  }
});
