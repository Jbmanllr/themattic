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

const demoInternalDirs = [
  "shell",
  "inspector",
  "collection",
  "workbench",
  "generated",
]

const demoInternalRootModules = [
  "index",
  "preview",
  "consumer",
  "previewProtocol",
  "themeFonts",
  "fontCatalog",
]

function demoOrPrimitiveImportsRule(srcPrefix) {
  const prefixes = srcPrefix ? ["@", srcPrefix] : ["@"]
  const options = {
    patterns: [
      ...workspacePackageInternalPatterns,
      ...noDirectCuloriPatterns,
      {
        group: [
          "virtual:*",
          "@themattic/theme/*",
          "@themattic/core",
          "@themattic/core/*",
          ...demoInternalDirs.flatMap((dir) =>
            prefixes.flatMap((prefix) => [
              `${prefix}/${dir}`,
              `${prefix}/${dir}/*`,
            ])
          ),
          ...demoInternalRootModules.flatMap((name) =>
            prefixes.flatMap((prefix) => [
              `${prefix}/${name}`,
              `${prefix}/${name}.*`,
            ])
          ),
        ],
        message:
          "Demo screens and primitives may only import from src/{components,lib,hooks,demos,primitives}, src/routeCodec.ts, or @themattic/theme.",
      },
    ],
  }
  if (srcPrefix) {
    options.paths = [
      {
        name: srcPrefix,
        message:
          "Demo screens and primitives must stay decoupled from Studio internals.",
      },
      {
        name: `${srcPrefix}/`,
        message:
          "Demo screens and primitives must stay decoupled from Studio internals.",
      },
    ]
  }
  return ["error", options]
}

const rawScreenLiteralSyntaxRules = [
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
]

const iframeDomAccessMessage =
  "Direct .contentDocument / .contentWindow access is restricted to src/shell/previewSession.ts and src/previewProtocol.ts (ADR 0004)."

const iframeDomAccessSyntaxRules = [
  "MemberExpression[computed=false][property.name=/^content(?:Document|Window)$/]",
  "MemberExpression[computed=true][property.type='Literal'][property.value=/^content(?:Document|Window)$/]",
  "MemberExpression[computed=true][property.type='TemplateLiteral'][property.expressions.length=0][property.quasis.0.value.cooked=/^content(?:Document|Window)$/]",
  "ObjectPattern > Property[computed=false][key.name=/^content(?:Document|Window)$/]",
  "ObjectPattern > Property[key.type='Literal'][key.value=/^content(?:Document|Window)$/]",
  "ObjectPattern > Property[computed=true][key.type='TemplateLiteral'][key.expressions.length=0][key.quasis.0.value.cooked=/^content(?:Document|Window)$/]",
  "CallExpression[callee.type='MemberExpression'][callee.object.name='Reflect'][callee.property.name='get'][arguments.1.type='Literal'][arguments.1.value=/^content(?:Document|Window)$/]",
  "CallExpression[callee.type='MemberExpression'][callee.object.name='Reflect'][callee.property.name='get'][arguments.1.type='TemplateLiteral'][arguments.1.expressions.length=0][arguments.1.quasis.0.value.cooked=/^content(?:Document|Window)$/]",
].map((selector) => ({ selector, message: iframeDomAccessMessage }))

const importMetaDirnameMessage =
  "Do not use import.meta.dirname in packages/core/src (forbidden under Node >=20.18.0 CLI contract; use fileURLToPath(import.meta.url))."

const importMetaDestructureParents = [
  "VariableDeclarator[init.type='MetaProperty'][init.meta.name='import'][init.property.name='meta'] > ObjectPattern.id",
  "AssignmentExpression[right.type='MetaProperty'][right.meta.name='import'][right.property.name='meta'] > ObjectPattern.left",
  "AssignmentPattern[right.type='MetaProperty'][right.meta.name='import'][right.property.name='meta'] > ObjectPattern.left",
]

const dirnameKeySelectors = [
  "Property[computed=false][key.name='dirname']",
  "Property[key.type='Literal'][key.value='dirname']",
  "Property[computed=true][key.type='TemplateLiteral'][key.expressions.length=0][key.quasis.0.value.cooked='dirname']",
]

const importMetaDirnameSyntaxRules = [
  "MemberExpression[computed=false][object.type='MetaProperty'][object.meta.name='import'][object.property.name='meta'][property.name='dirname']",
  "MemberExpression[computed=true][object.type='MetaProperty'][object.meta.name='import'][object.property.name='meta'][property.type='Literal'][property.value='dirname']",
  "MemberExpression[computed=true][object.type='MetaProperty'][object.meta.name='import'][object.property.name='meta'][property.type='TemplateLiteral'][property.expressions.length=0][property.quasis.0.value.cooked='dirname']",
  ...importMetaDestructureParents.flatMap((parent) =>
    dirnameKeySelectors.map((prop) => `${parent} > ${prop}`)
  ),
  "CallExpression[callee.type='MemberExpression'][callee.object.name='Reflect'][callee.property.name='get'][arguments.0.type='MetaProperty'][arguments.0.meta.name='import'][arguments.0.property.name='meta'][arguments.1.type='Literal'][arguments.1.value='dirname']",
  "CallExpression[callee.type='MemberExpression'][callee.object.name='Reflect'][callee.property.name='get'][arguments.0.type='MetaProperty'][arguments.0.meta.name='import'][arguments.0.property.name='meta'][arguments.1.type='TemplateLiteral'][arguments.1.expressions.length=0][arguments.1.quasis.0.value.cooked='dirname']",
].map((selector) => ({ selector, message: importMetaDirnameMessage }))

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
    files: ["packages/theme/src/index.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "ExportAllDeclaration",
          message:
            "Wildcard 'export *' is forbidden in packages/theme/src/index.ts; use explicit curated exports.",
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
    files: [
      "eslint.config.js",
      "vite.config.ts",
      "cloudflare.config.ts",
      "playwright.config.ts",
      "tests/unit/*.test.ts",
      "packages/theme/tests/*.test.ts",
      "scripts/**/*.ts",
      "packages/core/src/**/*.mjs",
      "packages/core/gen/**/*.mjs",
      "packages/core/tests/**/*.mjs",
    ],
    ignores: ["scripts/test-pack.ts", "packages/core/tests/**/*.spec.mjs"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: [
      "scripts/test-pack.ts",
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
            ...noDirectCuloriPatterns,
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
    files: ["packages/core/src/**/*.mjs"],
    rules: {
      "no-restricted-syntax": ["error", ...importMetaDirnameSyntaxRules],
    },
  },
  {
    files: ["scripts/**/*.ts"],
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
    files: [
      "tests/unit/*.test.ts",
      "tests/helpers/**/*.ts",
      "tests/e2e/**/*.spec.ts",
      "tests/audit/**/*.spec.ts",
    ],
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
    files: ["src/demos/**/*.{ts,tsx}", "src/primitives/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": demoOrPrimitiveImportsRule(null),
    },
  },
  {
    files: ["src/demos/*.{ts,tsx}", "src/primitives/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": demoOrPrimitiveImportsRule(".."),
    },
  },
  {
    files: ["src/demos/*/*.{ts,tsx}", "src/primitives/*/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": demoOrPrimitiveImportsRule("../.."),
    },
  },
  {
    files: ["src/demos/*/*/*.{ts,tsx}", "src/primitives/*/*/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": demoOrPrimitiveImportsRule("../../.."),
    },
  },
  {
    files: ["src/demos/*/*/*/*.{ts,tsx}", "src/primitives/*/*/*/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": demoOrPrimitiveImportsRule("../../../.."),
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/lib/media.ts",
      "src/shell/previewSession.ts",
      "src/previewProtocol.ts",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...rawScreenLiteralSyntaxRules,
        ...iframeDomAccessSyntaxRules,
      ],
    },
  },
  {
    files: ["src/lib/media.ts"],
    rules: {
      "no-restricted-syntax": ["error", ...iframeDomAccessSyntaxRules],
    },
  },
  {
    files: ["src/shell/previewSession.ts", "src/previewProtocol.ts"],
    rules: {
      "no-restricted-syntax": ["error", ...rawScreenLiteralSyntaxRules],
    },
  },
])
