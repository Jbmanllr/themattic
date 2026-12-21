import { parse } from "@babel/parser"
import { errorMessage } from "./validate.mjs"

/**
 * @typedef {"jsx-string" | "js-string" | "template"} SiteKind
 * @typedef {{ key: string, value: string, start: number, end: number, quote: string, kind: SiteKind }} SiteLocation
 * @typedef {{ value: string, start: number, end: number, quote: string, kind: SiteKind }} LiteralInfo
 * @typedef {Record<string, any>} AstNode
 */

/**
 * @param {AstNode | null | undefined} node
 * @param {string} text
 * @param {boolean} [jsxAttribute]
 * @returns {LiteralInfo | null}
 */
function literalInfo(node, text, jsxAttribute = false) {
  if (!node || typeof node.start !== "number" || typeof node.end !== "number") {
    return null
  }
  if (node.type === "StringLiteral") {
    return {
      value: String(node.value),
      start: node.start,
      end: node.end,
      quote: text[node.start],
      kind: jsxAttribute ? "jsx-string" : "js-string",
    }
  }
  if (
    !jsxAttribute &&
    node.type === "TemplateLiteral" &&
    node.expressions.length === 0 &&
    node.quasis.length === 1
  ) {
    return {
      value: node.quasis[0].value.cooked ?? node.quasis[0].value.raw,
      start: node.start,
      end: node.end,
      quote: "`",
      kind: "template",
    }
  }
  return null
}

/**
 * @param {AstNode} prop
 * @returns {string | null}
 */
function propertyKey(prop) {
  if (prop.type !== "ObjectProperty") return null
  const { key } = prop
  if (key.type === "Identifier" && !prop.computed) return key.name
  if (key.type === "StringLiteral") return key.value
  if (key.type === "NumericLiteral") return String(key.value)
  return null
}

/**
 * @param {AstNode | null | undefined} node
 * @returns {AstNode[]}
 */
function objectProps(node) {
  if (!node || node.type !== "ObjectExpression") return []
  return node.properties.filter(
    /** @param {AstNode} prop */ (prop) => prop.type === "ObjectProperty"
  )
}

/**
 * Parse a TSX source file with `@babel/parser` in strict module mode.
 *
 * @param {string} filename
 * @param {string} text
 * @returns {AstNode}
 */
export function parseTsxSource(filename, text) {
  try {
    return parse(text, {
      sourceType: "module",
      plugins: ["typescript", "jsx"],
      errorRecovery: false,
    })
  } catch (error) {
    throw new Error(`${filename} is not valid TSX: ${errorMessage(error)}`, {
      cause: error,
    })
  }
}

/**
 * Walk a Babel TSX AST (or subtree), tracking the nearest enclosing
 * `FunctionDeclaration` or `VariableDeclarator` identifier owner.
 *
 * @param {AstNode | null | undefined} ast
 * @param {(node: AstNode, owner: string) => void} visitor
 */
export function walkTsxOwners(ast, visitor) {
  /**
   * @param {AstNode | null | undefined} node
   * @param {string} [owner]
   */
  function visit(node, owner = "module") {
    if (!node || typeof node !== "object") return

    let nextOwner = owner
    if (
      (node.type === "FunctionDeclaration" ||
        node.type === "VariableDeclarator") &&
      node.id?.type === "Identifier"
    ) {
      nextOwner = node.id.name
    }

    visitor(node, nextOwner)

    for (const [key, value] of Object.entries(node)) {
      if (
        key === "loc" ||
        key === "start" ||
        key === "end" ||
        key === "extra" ||
        key === "leadingComments" ||
        key === "trailingComments" ||
        key === "innerComments"
      ) {
        continue
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item && typeof item.type === "string") visit(item, nextOwner)
        }
      } else if (value && typeof value.type === "string") {
        visit(value, nextOwner)
      }
    }
  }

  visit(ast?.program ?? ast)
}

/**
 * Match literal class-list defaults from a pre-parsed TSX AST. Ignore dynamic
 * expressions, late `cn` arguments after the first non-literal, and caller props.
 *
 * @param {AstNode} ast
 * @param {string} text
 * @returns {SiteLocation[]}
 */
export function sitesFromAst(ast, text) {
  /** @type {SiteLocation[]} */
  const result = []

  /**
   * @param {AstNode | null | undefined} node
   * @param {string} owner
   * @param {string} kind
   * @param {boolean} [jsxAttribute]
   */
  function capture(node, owner, kind, jsxAttribute = false) {
    const info = literalInfo(node, text, jsxAttribute)
    if (!info) return false
    result.push({
      key: `${owner}/${kind}`,
      value: info.value,
      start: info.start,
      end: info.end,
      quote: info.quote,
      kind: info.kind,
    })
    return true
  }

  walkTsxOwners(ast, (node, nextOwner) => {
    if (
      node.type === "JSXAttribute" &&
      node.name?.type === "JSXIdentifier" &&
      node.name.name === "className"
    ) {
      if (node.value?.type === "JSXExpressionContainer") {
        capture(node.value.expression, nextOwner, "className", false)
      } else {
        capture(node.value, nextOwner, "className", true)
      }
    }

    if (node.type === "CallExpression" && node.callee?.type === "Identifier") {
      if (node.callee.name === "cn") {
        for (const arg of node.arguments) {
          if (!capture(arg, nextOwner, "cn")) break
        }
      } else if (node.callee.name === "cva") {
        const [first, options] = node.arguments
        capture(first, nextOwner, "base")
        const variantsProp = objectProps(options).find(
          (prop) => propertyKey(prop) === "variants"
        )
        for (const variant of objectProps(variantsProp?.value)) {
          const variantName = propertyKey(variant)
          if (variantName === null) continue
          for (const item of objectProps(variant.value)) {
            const itemName = propertyKey(item)
            if (itemName === null) continue
            capture(item.value, nextOwner, `${variantName}/${itemName}`)
          }
        }
      }
    }
  })

  return result
}

/**
 * Match literal class-list defaults only. Ignore dynamic expressions, late cn
 * arguments after the first non-literal, and caller props.
 *
 * @param {string} filename
 * @param {string} text
 * @returns {SiteLocation[]}
 */
export function sites(filename, text) {
  return sitesFromAst(parseTsxSource(filename, text), text)
}

const JSX_UNSAFE_ATTR_RE =
  /[\r\n\u2028\u2029]|&(?:#\d+|#[xX][\da-fA-F]+|[a-zA-Z]\w*);/

/**
 * @param {string} value
 * @param {string} quote
 * @returns {string}
 */
function escapeLiteralContent(value, quote) {
  if (quote === "`") {
    return value
      .replace(/\\/g, "\\\\")
      .replace(/`/g, "\\`")
      .replace(/\$\{/g, "\\${")
      .replace(/\r/g, "\\r")
  }
  const escaped = value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029")
  return quote === "'"
    ? escaped.replace(/'/g, "\\'")
    : escaped.replace(/"/g, '\\"')
}

/**
 * @param {Pick<SiteLocation, "kind" | "quote">} site
 * @param {string} value
 * @returns {string}
 */
export function formatSiteLiteral(site, value) {
  if (site.kind === "jsx-string") {
    if (!JSX_UNSAFE_ATTR_RE.test(value)) {
      if (!value.includes(site.quote)) {
        return `${site.quote}${value}${site.quote}`
      }
      const altQuote = site.quote === '"' ? "'" : '"'
      if (!value.includes(altQuote)) {
        return `${altQuote}${value}${altQuote}`
      }
    }
    return `{"${escapeLiteralContent(value, '"')}"}`
  }
  return `${site.quote}${escapeLiteralContent(value, site.quote)}${site.quote}`
}
