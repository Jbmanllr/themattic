import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { describe, it } from "node:test"
import ts from "typescript"
import {
  glassTokenKeys,
  paintTargetByKey,
  requirePaintTarget,
  sizes,
} from "@themattic/theme"
import {
  COMPONENT_FAMILIES,
  componentFamilyList,
  isComponentFamily,
  requireGlassScope,
} from "../../src/inspector/componentFamilies.ts"
import type { ComponentFamily } from "../../src/inspector/types.ts"

describe("componentFamilies registry invariants", () => {
  it("resolves every family paint target in @themattic/theme, shares frame ornament tokens, and guards family ids", () => {
    for (const spec of componentFamilyList) {
      assert.equal(isComponentFamily(spec.id), true)
      assert.ok(spec.paintSummaryKeys.length > 0)
      assert.ok(
        paintTargetByKey.has(spec.paint.defaultTarget),
        `${spec.id}: unknown default paint target ${spec.paint.defaultTarget}`
      )
      for (const paintKey of spec.paintSummaryKeys) {
        assert.ok(
          paintTargetByKey.has(paintKey),
          `${spec.id}: unknown paint key ${paintKey}`
        )
      }
    }

    // Both Cards and Menus render FrameStyleControls, so shared frame style
    // tokens must flip override indicators on both families.
    for (const frameToken of [
      "tm-frame-shape",
      "tm-frame-style",
      "tm-frame-color",
      "tm-frame-image",
    ]) {
      assert.ok(COMPONENT_FAMILIES.cards.allTokens.includes(frameToken))
      assert.ok(COMPONENT_FAMILIES.menus.allTokens.includes(frameToken))
    }

    assert.equal(isComponentFamily("unknown"), false)
    assert.equal(isComponentFamily("constructor"), false)
    assert.equal(isComponentFamily(undefined), false)
  })

  it("requireGlassScope succeeds on glass targets and throws fail-closed on non-glass targets", () => {
    const cardGlass = requireGlassScope(requirePaintTarget("tm-card-image"))
    assert.equal(cardGlass.prefix, "tm-card-")
    assert.equal(cardGlass.base, "tm-surface-")

    const secondaryGlass = requireGlassScope(
      requirePaintTarget("tm-button-secondary-image")
    )
    assert.equal(secondaryGlass.prefix, "tm-button-secondary-")
    assert.equal(secondaryGlass.base, "tm-control-")

    assert.throws(
      () => requireGlassScope(requirePaintTarget("tm-primary-image")),
      /does not define a glass scope/
    )
  })

  it("declares every token referenced in src/inspector/families/*.tsx inside COMPONENT_FAMILIES[id].allTokens", () => {
    const familiesDir = resolve(
      import.meta.dirname,
      "../../src/inspector/families"
    )
    const familyFileToId: Readonly<Record<string, ComponentFamily>> = {
      "ButtonsFamily.tsx": "buttons",
      "InputsFamily.tsx": "inputs",
      "CardsFamily.tsx": "cards",
      "MenusFamily.tsx": "menus",
      "SegmentedFamily.tsx": "segmented",
      "SwitchesFamily.tsx": "switches",
    }

    const actualFamilyFiles = readdirSync(familiesDir)
      .filter((name) => name.endsWith(".tsx") && name !== "shared.tsx")
      .sort()
    assert.deepEqual(
      actualFamilyFiles,
      Object.keys(familyFileToId).sort(),
      "Every family component file in src/inspector/families/ must be mapped in the AST parity test"
    )

    function parseTsx(filePath: string): ts.SourceFile {
      return ts.createSourceFile(
        filePath,
        readFileSync(filePath, "utf8"),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX
      )
    }

    // Known domain expansions for computed token expressions in family components.
    const dynamicExpansions: Readonly<
      Record<string, Readonly<Record<string, readonly string[]>>>
    > = {
      "ButtonsFamily.tsx": {
        btnUnit: sizes.map((s) => (s === "default" ? "" : `-${s}`)),
      },
      "InputsFamily.tsx": {
        fieldPart: ["input", "select"],
        fieldUnit: ["", "-sm"],
      },
      "SegmentedFamily.tsx": {
        segmentScope: ["", "button-", "toggle-", "tab-"],
      },
    }

    function expandExpr(
      expr: ts.Expression,
      locals: ReadonlyMap<string, readonly string[]>,
      fileName: string
    ): readonly string[] {
      if (
        ts.isStringLiteral(expr) ||
        ts.isNoSubstitutionTemplateLiteral(expr)
      ) {
        return [expr.text]
      }
      if (ts.isIdentifier(expr)) {
        const values = locals.get(expr.text)
        assert.ok(
          values,
          `${fileName}: unrecognized dynamic token identifier "${expr.text}"`
        )
        return values
      }
      if (
        ts.isBinaryExpression(expr) &&
        expr.operatorToken.kind === ts.SyntaxKind.PlusToken
      ) {
        const left = expandExpr(expr.left, locals, fileName)
        const right = expandExpr(expr.right, locals, fileName)
        // Input fields only exist at default size (no -sm suffix on tm-input-*).
        return left.flatMap((l) =>
          right
            .filter((r) => !(l.startsWith("tm-input-") && r === "-sm"))
            .map((r) => l + r)
        )
      }
      if (ts.isTemplateExpression(expr)) {
        let acc: string[] = [expr.head.text]
        for (const span of expr.templateSpans) {
          const vals = expandExpr(span.expression, locals, fileName)
          acc = acc.flatMap((prefix) =>
            vals.map((v) => prefix + v + span.literal.text)
          )
        }
        return acc
      }
      assert.fail(
        `${fileName}: unsupported dynamic token expression "${expr.getText()}"`
      )
    }

    function collectTokensFromSource(
      sf: ts.SourceFile,
      fileName: string
    ): {
      readonly tokens: Set<string>
      readonly usesFrameStyleControls: boolean
    } {
      const locals = new Map<string, readonly string[]>(
        Object.entries(dynamicExpansions[fileName] ?? {})
      )
      const tokens = new Set<string>()
      let usesFrameStyleControls = false

      function visit(node: ts.Node) {
        if (
          ts.isVariableDeclaration(node) &&
          ts.isIdentifier(node.name) &&
          node.initializer &&
          /^(?:btn|field|select)/.test(node.name.text) &&
          !locals.has(node.name.text)
        ) {
          const init = node.initializer
          if (
            ts.isBinaryExpression(init) &&
            init.operatorToken.kind === ts.SyntaxKind.PlusToken
          ) {
            locals.set(node.name.text, expandExpr(init, locals, fileName))
          }
        }

        if (ts.isJsxOpeningLikeElement(node)) {
          const tagName = node.tagName.getText(sf)
          if (tagName === "FrameStyleControls") {
            usesFrameStyleControls = true
          }
          for (const prop of node.attributes.properties) {
            if (!ts.isJsxAttribute(prop) || !prop.initializer) continue
            const attrName = prop.name.getText(sf)
            if (
              (tagName === "TokenField" || tagName === "ChoiceField") &&
              attrName === "token"
            ) {
              const expr = ts.isJsxExpression(prop.initializer)
                ? prop.initializer.expression
                : prop.initializer
              assert.ok(expr, `${fileName}: empty token attribute`)
              for (const tok of expandExpr(expr, locals, fileName)) {
                tokens.add(tok)
              }
            } else if (
              tagName === "InlinePaintDisclosure" &&
              attrName === "targetKey"
            ) {
              const expr = ts.isJsxExpression(prop.initializer)
                ? prop.initializer.expression
                : prop.initializer
              assert.ok(expr, `${fileName}: empty targetKey attribute`)
              for (const tok of expandExpr(expr, locals, fileName)) {
                tokens.add(tok)
              }
            } else if (
              tagName === "SharedGlassControls" &&
              attrName === "part" &&
              ts.isStringLiteral(prop.initializer)
            ) {
              for (const tok of glassTokenKeys(
                `tm-${prop.initializer.text}-`
              )) {
                tokens.add(tok)
              }
            }
          }
        }

        if (
          ts.isCallExpression(node) &&
          ts.isIdentifier(node.expression) &&
          node.expression.text === "requirePaintTarget" &&
          node.arguments.length === 1 &&
          ts.isStringLiteral(node.arguments[0])
        ) {
          tokens.add(node.arguments[0].text)
        }

        ts.forEachChild(node, visit)
      }

      visit(sf)
      return { tokens, usesFrameStyleControls }
    }

    const sharedTokens = collectTokensFromSource(
      parseTsx(join(familiesDir, "shared.tsx")),
      "shared.tsx"
    ).tokens

    for (const [fileName, familyId] of Object.entries(familyFileToId)) {
      const { tokens, usesFrameStyleControls } = collectTokensFromSource(
        parseTsx(join(familiesDir, fileName)),
        fileName
      )
      if (usesFrameStyleControls) {
        for (const tok of sharedTokens) tokens.add(tok)
      }
      assert.ok(
        tokens.size > 0,
        `${fileName}: expected at least one referenced token`
      )
      const declared = new Set(COMPONENT_FAMILIES[familyId].allTokens)
      const undeclared = [...tokens].filter((t) => !declared.has(t)).sort()
      assert.deepEqual(
        undeclared,
        [],
        `${fileName} references token(s) missing from COMPONENT_FAMILIES.${familyId}.allTokens: ${undeclared.join(", ")}`
      )
    }
  })
})
