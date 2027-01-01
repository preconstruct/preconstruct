import type { Node, StringLiteral } from "typescript/ast";

export function getModuleSpecifier(
  node: Node,
  is: typeof import("typescript/ast/is")
): StringLiteral | undefined {
  // import/export { x } from "x"
  if (
    (is.isImportDeclaration(node) || is.isExportDeclaration(node)) &&
    node.moduleSpecifier !== undefined &&
    is.isStringLiteral(node.moduleSpecifier)
  ) {
    return node.moduleSpecifier;
  }
  // type x = import('a').Blah
  if (
    is.isImportTypeNode(node) &&
    is.isLiteralTypeNode(node.argument) &&
    is.isStringLiteral(node.argument.literal)
  ) {
    return node.argument.literal;
  }
  // import x = require("x")
  if (
    is.isExternalModuleReference(node) &&
    is.isStringLiteral(node.expression)
  ) {
    return node.expression;
  }
}
