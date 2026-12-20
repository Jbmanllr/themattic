import { parse } from "@babel/parser"

function literalInfo(node, text, jsxAttribute = false) {
  if (!node) return null
  if (node.type === "StringLiteral") {
    return {
      value: node.value,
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

function propertyKey(prop) {
  if (prop.type !== "ObjectProperty") return null
  const { key } = prop
  if (key.type === "Identifier" && !prop.computed) return key.name
  if (key.type === "StringLiteral") return key.value
  if (key.type === "NumericLiteral") return String(key.value)
  return null
}

function objectProps(node) {
  if (!node || node.type !== "ObjectExpression") return []
  return node.properties.filter((prop) => prop.type === "ObjectProperty")
}

// Match literal class-list defaults only. Ignore dynamic expressions, late cn
// arguments after the first non-literal, and caller props.
export function sites(filename, text) {
  let ast
  try {
    ast = parse(text, {
      sourceType: "module",
      plugins: ["typescript", "jsx"],
      errorRecovery: false,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`${filename} is not valid TSX: ${message}`, {
      cause: error,
    })
  }

  const result = []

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

  visit(ast.program)
  return result
}

const JSX_UNSAFE_ATTR_RE =
  /[\r\n\u2028\u2029]|&(?:#\d+|#[xX][\da-fA-F]+|[a-zA-Z]\w*);/

export function escapeLiteralContent(value, quote) {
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
