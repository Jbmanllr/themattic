import ts from "typescript";

// Match literal defaults only. Ignore expressions, late cn arguments and caller props.
export function sites(filename, text) {
  const file = ts.createSourceFile(
    filename,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  if (file.parseDiagnostics.length) throw Error(filename + " is not valid TSX");
  const result = [];
  function visit(n, owner = "module") {
    if ((ts.isFunctionDeclaration(n) || ts.isVariableDeclaration(n)) && n.name)
      owner = n.name.getText(file);
    function capture(lit, kind) {
      if (!lit || !ts.isStringLiteral(lit)) return;
      result.push({
        key: owner + "/" + kind,
        value: lit.text,
        start: lit.getStart(file) + 1,
        end: lit.end - 1,
      });
    }
    if (ts.isJsxAttribute(n) && n.name.getText(file) === "className")
      capture(n.initializer, "className");
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const [first, options] = n.arguments;
      if (n.expression.text === "cn") {
        capture(first, "cn");
        // This pinned shadcn recipe keeps the active colors in a separate
        // literal. Only its exact registry value can match the sync plan.
        if (filename === "tabs.tsx" && owner === "TabsTrigger")
          capture(n.arguments[2], "cn/active");
      }
      if (n.expression.text === "cva") {
        capture(first, "base");
        const props = (obj) =>
          obj && ts.isObjectLiteralExpression(obj)
            ? obj.properties.filter(ts.isPropertyAssignment)
            : [];
        const variants = props(options).find((x) => x.name.text === "variants");
        for (const variant of props(variants?.initializer))
          for (const item of props(variant.initializer))
            capture(item.initializer, variant.name.text + "/" + item.name.text);
      }
    }
    ts.forEachChild(n, (child) => visit(child, owner));
  }
  visit(file);
  return result;
}
