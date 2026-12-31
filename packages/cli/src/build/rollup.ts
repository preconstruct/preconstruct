import resolve from "@rollup/plugin-node-resolve";
// @ts-ignore
import alias from "@rollup/plugin-alias";
import cjs from "@rollup/plugin-commonjs";
import replace from "@rollup/plugin-replace";
import chalk from "chalk";
import path from "path";
import builtInModules from "builtin-modules";
import { Package } from "../package";
import { Entrypoint } from "../entrypoint";
import { RollupOptions, Plugin } from "rollup";
import { FatalError, BatchError } from "../errors";
import rewriteBabelRuntimeHelpers from "../rollup-plugins/rewrite-babel-runtime-helpers";
import nodeDevProdEntry from "../rollup-plugins/prod-dev-entry";
import typescriptDeclarations from "../rollup-plugins/typescript-declarations";
import mjsProxy from "../rollup-plugins/mjs-proxy";
import json from "@rollup/plugin-json";
import babel from "../rollup-plugins/babel";
import terser from "../rollup-plugins/terser";
import { getBaseDistName } from "../utils";
import { EXTENSIONS } from "../constants";
import { inlineProcessEnvNodeEnv } from "../rollup-plugins/inline-process-env-node-env";
import normalizePath from "normalize-path";
import { serverComponentsPlugin } from "../rollup-plugins/server-components";
import { resolveErrorsPlugin } from "../rollup-plugins/resolve";
import {
  inlinedCommonjs,
  resolveInlinedDependencies,
} from "../rollup-plugins/inlined-dependencies";
import {
  getInlinedDependencyName,
  isInNodeModules,
} from "../inlined-dependencies";
import { Project } from "../project";
import flow from "../rollup-plugins/flow";

type ExternalPredicate = (source: string) => boolean;

export const isSchemeImport = (source: string) =>
  !path.win32.isAbsolute(source) && /^[a-z][a-z\d+.-]*:/i.test(source);

// this makes sure nested imports of external packages are external
const makeExternalPredicate = (externalArr: string[]): ExternalPredicate => {
  if (externalArr.length === 0) {
    return () => false;
  }
  const pattern = new RegExp(
    `^(${externalArr.map(escapeForRegex).join("|")})($|/)`
  );
  return (id: string) => pattern.test(id);
};

type BasicRollupConfigType =
  | "umd"
  | "browser"
  | "worker"
  | "node-dev"
  | "node-prod";

export let getRollupConfig = (
  pkg: Package,
  entrypoints: Array<Entrypoint>,
  options:
    | { kind: BasicRollupConfigType }
    | {
        kind: "conditions";
        /** This should not include import, module or require, only the custom conditions specified in imports */
        conditions: string[];
      },
  reportTransformedFile: (filename: string) => void
): RollupOptions => {
  let external = [];
  if (pkg.json.peerDependencies) {
    external.push(...Object.keys(pkg.json.peerDependencies));
  }
  if (pkg.json.dependencies && options.kind !== "umd") {
    external.push(...Object.keys(pkg.json.dependencies));
  }
  external.push(pkg.name);
  const isExternalPackage = makeExternalPredicate(external);
  // UMD builds inline everything besides peerDependencies already
  const hasInlinedDependencies =
    options.kind !== "umd" && pkg.inlinedDependencies.length > 0;

  let wrapExternalPredicate = (inner: ExternalPredicate): ExternalPredicate =>
    inner;

  if (
    options.kind === "node-dev" ||
    options.kind === "node-prod" ||
    options.kind === "conditions"
  ) {
    // some packages share their name with a builtin, e.g. events
    const isBuiltin = makeExternalPredicate(
      builtInModules.filter((name) => !getInlinedDependencyName(pkg, name))
    );
    wrapExternalPredicate = (inner) => (source) =>
      isSchemeImport(source) ||
      inner(source) ||
      (isBuiltin(source) &&
        // the trailing slash is how packages import the package instead of the builtin
        !(hasInlinedDependencies && source.endsWith("/")));
  }

  let input: Record<string, string> = {};
  const { distInRoot } = pkg.project.experimentalFlags;
  for (const entrypoint of entrypoints) {
    if (distInRoot) {
      input[`dist/${getBaseDistName(entrypoint)}`] = entrypoint.source;
      continue;
    }
    input[
      path.relative(
        pkg.directory,
        path.join(entrypoint.directory, "dist", getBaseDistName(entrypoint))
      )
    ] = entrypoint.source;
  }

  let warnings = new Set<string>();
  const isDefaultConditionsBuild =
    options.kind === "conditions" && options.conditions.length === 0;

  const config: RollupOptions = {
    input,
    external: wrapExternalPredicate(isExternalPackage),
    onwarn: (warning) => {
      if (typeof warning === "string") {
        warnings.add(
          `An unhandled Rollup error occurred: ${chalk.red(
            // @ts-ignore
            warning.toString()
          )}`
        );
        return;
      }
      switch (warning.code) {
        case "CIRCULAR_DEPENDENCY":
        case "EMPTY_BUNDLE":
        case "EVAL":
        case "UNUSED_EXTERNAL_IMPORT": {
          break;
        }
        case "THIS_IS_UNDEFINED": {
          // compiled packages often have helpers like (this && this.__assign)
          if (options.kind === "umd" || isInNodeModules(warning.loc!.file!)) {
            return;
          }
          warnings.add(
            `"${normalizePath(
              path.relative(pkg.directory, warning.loc!.file!)
            )}" used \`this\` keyword at the top level of an ES module. You can read more about this at ${warning.url!} and fix this issue that has happened here:\n\n${warning.frame!}\n`
          );
          return;
        }
        default: {
          warnings.add(
            `An unhandled Rollup error occurred: ${chalk.red(
              warning.toString()
            )}`
          );
        }
      }
    },
    plugins: [
      {
        name: "throw-warnings",
        buildEnd() {
          if (warnings.size) {
            throw new BatchError(
              [...warnings].map((x) => new FatalError(x, pkg.name))
            );
          }
        },
      } as Plugin,
      options.kind === "node-prod" && nodeDevProdEntry(),
      (options.kind === "node-prod" || isDefaultConditionsBuild) && flow(),
      resolveErrorsPlugin(pkg, warnings, options.kind === "umd"),
      (options.kind === "node-prod" || isDefaultConditionsBuild) &&
        typescriptDeclarations(pkg),
      (options.kind === "node-prod" || options.kind === "conditions") &&
        pkg.exportsFieldConfig()?.importConditionDefaultExport === "default" &&
        mjsProxy(pkg),
      serverComponentsPlugin({ sourceMap: options.kind === "umd" }),
      babel({
        cwd: pkg.project.directory,
        reportTransformedFile,
        babelRuntime: (() => {
          for (const dep of [
            "@babel/runtime",
            "@babel/runtime-corejs2",
            "@babel/runtime-corejs3",
          ]) {
            const range = pkg.json.dependencies?.[dep];
            if (range !== undefined) {
              return { range, name: dep };
            }
          }
        })(),
      }),
      options.kind === "umd" &&
        cjs({
          include: ["**/node_modules/**", "node_modules/**"],
        }),
      hasInlinedDependencies && inlinedCommonjs(pkg, isExternalPackage),

      rewriteBabelRuntimeHelpers(),
      json({
        namedExports: false,
      }),
      options.kind === "umd" &&
        alias({
          entries: getAliases(pkg.project),
        }),
      hasInlinedDependencies &&
        resolveInlinedDependencies(
          pkg,
          warnings,
          options.kind === "conditions"
            ? options.conditions
            : options.kind === "browser" || options.kind === "worker"
            ? [options.kind]
            : []
        ),
      resolve({
        extensions: EXTENSIONS,
        exportConditions:
          options.kind === "conditions" ? options.conditions : undefined,
        // only umd builds will actually load dependencies which is where this browser flag actually makes a difference
        browser: options.kind === "umd",
        moduleDirectories: options.kind === "umd" ? ["node_modules"] : [],
      }),
      options.kind === "umd" && inlineProcessEnvNodeEnv({ sourceMap: true }),
      options.kind === "umd" &&
        terser({
          sourceMap: true,
          compress: true,
        }),
      options.kind === "node-prod" &&
        inlineProcessEnvNodeEnv({ sourceMap: false }),
      (options.kind === "browser" || options.kind === "umd") &&
        replace({
          values: {
            ["typeof " + "document"]: JSON.stringify("object"),
            ["typeof " + "window"]: JSON.stringify("object"),
          },
          preventAssignment: true,
        }),
      options.kind === "worker" &&
        replace({
          values: {
            ["typeof " + "document"]: JSON.stringify("undefined"),
            ["typeof " + "window"]: JSON.stringify("undefined"),
          },
          preventAssignment: true,
        }),
      pkg.project.experimentalFlags
        .keepDynamicImportAsDynamicImportInCommonJS && cjsDynamicImportPlugin,
    ].filter((x): x is Plugin => !!x),
  };

  return config;
};

function getAliases(
  project: Project
): Array<{ find: RegExp; replacement: string }> {
  let aliases: Array<{ find: RegExp; replacement: string }> = [];
  project.packages.forEach((pkg) => {
    // pkg.entrypoints are already expanded from the configured entrypoint globs
    // and sorted in Package.create() for deterministic package.json#exports
    // emission, so we preserve that same stable order here.
    pkg.entrypoints.forEach((entrypoint) => {
      aliases.push({
        find: new RegExp(`^${escapeForRegex(entrypoint.name)}$`),
        replacement: entrypoint.source,
      });
    });
  });
  return aliases;
}

function escapeForRegex(value: string) {
  return value.replace(/[|\\{}()[\]^$+*?.-]/g, "\\$&");
}

const cjsDynamicImportPlugin: Plugin = {
  name: "cjs render dynamic import",
  renderDynamicImport({ format }) {
    if (format !== "cjs") return;
    return {
      left: "import(",
      right: ")",
    };
  },
};
