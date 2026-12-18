import { parse } from "@babel/parser"

function literalInfo(node, text) {
  if (!node) return null
  if (node.type === "StringLiteral") {
    return {
      value: node.value,
      start: node.start + 1,
      end: node.end - 1,
      quote: text[node.start],
    }
  }
  if (
    node.type === "TemplateLiteral" &&
    node.expressions.length === 0 &&
    node.quasis.length === 1
  ) {
    return {
      value: node.quasis[0].value.cooked ?? node.quasis[0].value.raw,
      start: node.start + 1,
      end: node.end - 1,
      quote: "`",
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

  function capture(node, owner, kind) {
    const info = literalInfo(node, text)
    if (!info) return false
    result.push({
      key: `${owner}/${kind}`,
      value: info.value,
      start: info.start,
      end: info.end,
      quote: info.quote,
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
      const target =
        node.value?.type === "JSXExpressionContainer"
          ? node.value.expression
          : node.value
      capture(target, nextOwner, "className")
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

export function escapeLiteralContent(value, quote) {
  if (quote === "`") {
    return value
      .replace(/\\/g, "\\\\")
      .replace(/`/g, "\\`")
      .replace(/\$\{/g, "\\${")
  }
  const escaped = value.replace(/\\/g, "\\\\")
  return quote === "'"
    ? escaped.replace(/'/g, "\\'")
    : escaped.replace(/"/g, '\\"')
}
