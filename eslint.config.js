import js from "@eslint/js"
import globals from "globals"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import tseslint from "typescript-eslint"
import { defineConfig, globalIgnores } from "eslint/config"

export default defineConfig([
  globalIgnores([
    "dist",
    ".cloudflare",
    "fixture",
    ".tmp",
    "test-results",
    "playwright-report",
    "src/components/ui/**",
    "src/generated/**",
    "packages/core/stock/**",
    "packages/core/reference/**",
    "packages/core/themes/**",
  ]),
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      "react-refresh/only-export-components": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { varsIgnorePattern: "^_", argsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["packages/theme/src/**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: globals.es2023,
    },
  },
  {
    files: ["worker/**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: globals.serviceworker,
    },
  },
  {
    files: [
      "vite.config.ts",
      "cloudflare.config.ts",
      "playwright.config.ts",
      "tests/unit/*.test.ts",
      "packages/theme/tests/*.test.ts",
      "scripts/**/*.mjs",
      "packages/core/src/**/*.mjs",
      "packages/core/gen/**/*.mjs",
      "packages/core/tests/*.test.mjs",
    ],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: [
      "scripts/test-pack.mjs",
      "packages/core/tests/*.spec.mjs",
      "tests/helpers/**/*.ts",
      "tests/e2e/**/*.spec.ts",
      "tests/audit/**/*.spec.ts",
    ],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },
  {
    files: ["src/hooks/use-mobile.ts"],
    rules: { "react-hooks/set-state-in-effect": "off" },
  },
])
