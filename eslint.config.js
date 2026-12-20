import js from "@eslint/js"
import globals from "globals"
import reactHooks from "eslint-plugin-react-hooks"
import tseslint from "typescript-eslint"
import { defineConfig, globalIgnores } from "eslint/config"

const workspacePackageInternalPatterns = [
  {
    group: [
      "**/packages/*",
      "@themattic/theme/src/*",
      "@themattic/core/src/*",
      "@themattic/core/gen/*",
    ],
    message:
      "Import workspace packages only through their declared public package.json exports.",
  },
]

const noDirectCuloriPatterns = [
  {
    group: ["culori", "culori/*"],
    message:
      "Import color helpers from @themattic/theme instead of importing culori directly outside packages/theme.",
  },
]

function studioInternalPatterns(modules) {
  return modules.flatMap((name) => [
    `@/${name}`,
    `@/${name}.*`,
    `../${name}`,
    `../${name}.*`,
    `../../${name}`,
    `../../${name}.*`,
    `../../../${name}`,
    `../../../${name}.*`,
    `../../../../${name}`,
    `../../../../${name}.*`,
  ])
}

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
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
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
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/*",
                "@themattic/core",
                "@themattic/core/*",
                "../../*",
                "react",
                "react/*",
                "react-dom",
                "react-dom/*",
                "node:*",
              ],
              message:
                "@themattic/theme must remain pure and platform-agnostic (zero Studio, @themattic/core, React, or Node imports).",
            },
          ],
        },
      ],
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
      "eslint.config.js",
      "vite.config.ts",
      "cloudflare.config.ts",
      "playwright.config.ts",
      "tests/unit/*.test.ts",
      "packages/theme/tests/*.test.ts",
      "scripts/**/*.mjs",
      "packages/core/src/**/*.mjs",
      "packages/core/gen/**/*.mjs",
      "packages/core/tests/**/*.mjs",
    ],
    ignores: ["scripts/test-pack.mjs", "packages/core/tests/**/*.spec.mjs"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: [
      "scripts/test-pack.mjs",
      "packages/core/tests/**/*.spec.mjs",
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
    files: ["packages/core/src/**/*.mjs", "packages/core/gen/**/*.mjs"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../../src/*",
                "../../../src/*",
                "../../../../src/*",
                "@/*",
                "@themattic/theme/src/*",
                "../../theme/*",
                "../../../theme/*",
              ],
              message:
                "@themattic/core must never import Studio modules or internal @themattic/theme paths (one-way workspace DAG).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}", "vite.config.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...workspacePackageInternalPatterns,
            ...noDirectCuloriPatterns,
          ],
        },
      ],
    },
  },
  {
    files: ["tests/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: noDirectCuloriPatterns,
        },
      ],
    },
  },
  {
    files: ["src/demos/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "..",
              message:
                "Demo screens must stay decoupled from Studio shell and inspector internals.",
            },
          ],
          patterns: [
            ...workspacePackageInternalPatterns,
            ...noDirectCuloriPatterns,
            {
              group: [
                "@/shell/*",
                "**/shell/*",
                "@/inspector/*",
                "**/inspector/*",
                ...studioInternalPatterns([
                  "index",
                  "StudioControls",
                  "Segments",
                  "storage",
                  "importCss",
                ]),
              ],
              message:
                "Demo screens must stay decoupled from Studio shell and inspector internals.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/media.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            ":not(CallExpression[callee.name='mediaUrl']) > Literal[value=/^\\/screens\\//]",
          message:
            'Route all "/screens/" media URLs through mediaUrl() from "@/lib/media" (ADR 0002 R2 offload invariant).',
        },
        {
          selector:
            ":not(CallExpression[callee.name='mediaUrl']) > TemplateLiteral[quasis.0.value.cooked=/^\\/screens\\//]",
          message:
            'Route all "/screens/" media URLs through mediaUrl() from "@/lib/media" (ADR 0002 R2 offload invariant).',
        },
      ],
    },
  },
])
