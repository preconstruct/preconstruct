import path from "path";

/**
 * Loads ESM-only packages from our CommonJS output through Node's `require(esm)`.
 *
 * The builtin is read from `process` because Jest replaces `require("module")`
 * with a version that can't load ES modules.
 */
export function createNativeRequire(directory: string): NodeRequire {
  const nodeModule: typeof import("module") = (process as any).getBuiltinModule(
    "module"
  );
  return nodeModule.createRequire(path.join(directory, "noop.js"));
}

const nativeRequire = createNativeRequire(__dirname);

export const loadRolldown = (): typeof import("rolldown") =>
  nativeRequire("rolldown");

export const loadRolldownUtils = (): typeof import("rolldown/utils") =>
  nativeRequire("rolldown/utils");
