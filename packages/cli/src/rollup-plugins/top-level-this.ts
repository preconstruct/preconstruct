import path from "path";
import normalizePath from "normalize-path";
import { codeFrameColumns } from "@babel/code-frame";
import type { Plugin } from "rolldown";
import { Package } from "../package";
import { loadRolldownUtils } from "../native-require";

type Node = { type: string; start: number; [key: string]: unknown };

const isNode = (value: unknown): value is Node =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as any).type === "string";

const functionTypes = new Set(["FunctionDeclaration", "FunctionExpression"]);
const classFieldTypes = new Set(["PropertyDefinition", "AccessorProperty"]);

function findTopLevelThis(node: Node): Node | undefined {
  if (node.type === "ThisExpression") {
    return node;
  }
  if (functionTypes.has(node.type) || node.type === "StaticBlock") {
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    // the values of class fields refer to the instance but computed keys don't
    if (key === "value" && classFieldTypes.has(node.type)) {
      continue;
    }
    for (const child of Array.isArray(value) ? value : [value]) {
      const found = isNode(child) && findTopLevelThis(child);
      if (found) {
        return found;
      }
    }
  }
}

function getLocation(code: string, index: number) {
  const lines = code.slice(0, index).split(/\r\n|\n/);
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

// Rolldown silently replaces `this` at the top level of modules with undefined
export default function topLevelThis(
  pkg: Package,
  warnings: Set<string>
): Plugin {
  return {
    name: "top-level-this",
    transform(code, id) {
      const extension = /\.([tj]sx?)$/.exec(id)?.[1];
      if (
        extension === undefined ||
        id.startsWith("\0") ||
        !/\bthis\b/.test(code)
      ) {
        return null;
      }
      const { program, errors } = loadRolldownUtils().parseSync(id, code, {
        lang: extension === "js" ? "jsx" : (extension as "jsx" | "ts" | "tsx"),
        sourceType: "module",
      });
      // Rolldown will report the syntax errors
      if (errors.length) {
        return null;
      }
      const found = findTopLevelThis((program as unknown) as Node);
      if (found) {
        warnings.add(
          `"${normalizePath(
            path.relative(pkg.directory, id)
          )}" used \`this\` keyword at the top level of an ES module. Fix this issue that has happened here:\n\n${codeFrameColumns(
            code,
            { start: getLocation(code, found.start) }
          )}\n`
        );
      }
      return null;
    },
  };
}
