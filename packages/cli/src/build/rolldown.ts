import chalk from "chalk";
import path from "path";
import fs from "fs";
import builtInModules from "builtin-modules";
import resolveFrom from "resolve-from";
import semver from "semver";
import type { InputOptions, Plugin } from "rolldown";
import { Package } from "../package";
import { Entrypoint } from "../entrypoint";
import { FatalError, BatchError } from "../errors";
import rewriteBabelRuntimeHelpers from "../rollup-plugins/rewrite-babel-runtime-helpers";
import nodeDevProdEntry from "../rollup-plugins/prod-dev-entry";
import typescriptDeclarations from "../rollup-plugins/typescript-declarations";
import mjsProxy from "../rollup-plugins/mjs-proxy";
import json from "../rollup-plugins/json";
import babel from "../rollup-plugins/babel";
import topLevelThis from "../rollup-plugins/top-level-this";
import { getBaseDistName } from "../utils";
import { EXTENSIONS } from "../constants";
import { serverComponentsPlugin } from "../rollup-plugins/server-components";
import { resolveErrorsPlugin } from "../rollup-plugins/resolve";
import { Project } from "../project";
import flow from "../rollup-plugins/flow";
import { getOxcConfig } from "../transpiler";

type ExternalPredicate = (source: string) => boolean;

export const isSchemeImport = (source: string) =>
  !path.win32.isAbsolute(source) && /^[a-z][a-z\d+.-]*:/i.test(source);

// this makes sure nested imports of external packages are external
const makeExternalPredicate = (externalArr: string[]): ExternalPredicate => {
  if (externalArr.length === 0) {
    return () => false;
  }
  const pattern = new RegExp(`^(${externalArr.join("|")})($|/)`);
  return (id: string) => pattern.test(id);
};

const oxcHelperPattern = /^@oxc-project\/runtime\/helpers\/(\w+)$/;

/** Helpers are only imported when the package can rely on them being there. */
const makeOxcHelperPredicate = (pkg: Package): ExternalPredicate => {
  const range = pkg.json.dependencies?.["@oxc-project/runtime"];
  if (range === undefined) {
    return () => false;
  }
  const manifestPath = resolveFrom.silent(
    pkg.directory,
    "@oxc-project/runtime/package.json"
  );
  if (manifestPath === undefined) {
    return () => false;
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  // The runtime doesn't say when each helper was added,
  // so what we know about the installed version only applies to the range that covers it.
  if (semver.validRange(range) && !semver.satisfies(manifest.version, range)) {
    return () => false;
  }
  return (id) =>
    manifest.exports[`./helpers/${oxcHelperPattern.exec(id)![1]}`] !==
    undefined;
};

type BasicConfigType = "umd" | "browser" | "worker" | "node-dev" | "node-prod";

export let getRolldownConfig = (
  pkg: Package,
  entrypoints: Array<Entrypoint>,
  options:
    | { kind: BasicConfigType }
    | {
        kind: "conditions";
        /** This should not include import, module or require, only the custom conditions specified in imports */
        conditions: string[];
      },
  reportTransformedFile: (filename: string) => void
): InputOptions => {
  let external = [];
  if (pkg.json.peerDependencies) {
    external.push(...Object.keys(pkg.json.peerDependencies));
  }
  if (pkg.json.dependencies && options.kind !== "umd") {
    external.push(...Object.keys(pkg.json.dependencies));
  }
  external.push(pkg.name);

  let wrapExternalPredicate = (inner: ExternalPredicate): ExternalPredicate =>
    inner;

  if (
    options.kind === "node-dev" ||
    options.kind === "node-prod" ||
    options.kind === "conditions"
  ) {
    external.push(...builtInModules);
    wrapExternalPredicate = (inner) => (source) =>
      isSchemeImport(source) || inner(source);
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

  const isUmd = options.kind === "umd";

  const define: Record<string, string> = {};
  if (isUmd || options.kind === "node-prod") {
    define["process.env.NODE_ENV"] = JSON.stringify("production");
  }
  if (isUmd || options.kind === "browser" || options.kind === "worker") {
    const type = JSON.stringify(
      options.kind === "worker" ? "undefined" : "object"
    );
    // the keys are split up so that this file isn't affected by the replacement when it's built
    define["typeof " + "document"] = type;
    define["typeof " + "window"] = type;
  }

  const isBabel = pkg.project.transpiler === "babel";
  const isExternalOxcHelper = makeOxcHelperPredicate(pkg);
  const isExternal = wrapExternalPredicate(makeExternalPredicate(external));

  const transpilation: Pick<InputOptions, "transform" | "tsconfig"> = (() => {
    if (isBabel) {
      // the syntax that ends up in the bundles is up to the Babel config
      return { tsconfig: false, transform: { target: "esnext", define } };
    }
    const { tsconfig, options: oxcOptions } = getOxcConfig(pkg);
    return {
      tsconfig,
      transform: { ...oxcOptions, define: { ...oxcOptions.define, ...define } },
    };
  })();

  const config: InputOptions = {
    input,
    external: (id) =>
      !isBabel && oxcHelperPattern.test(id)
        ? !isUmd && isExternalOxcHelper(id)
        : isExternal(id),
    cwd: pkg.project.directory,
    platform: isUmd ? "browser" : "neutral",
    resolve: {
      extensions: [...EXTENSIONS],
      modules: isUmd ? ["node_modules"] : [],
      ...(options.kind === "conditions" && {
        conditionNames: [...options.conditions, "default", "module", "import"],
      }),
    },
    // JSX has always been allowed in .js files
    moduleTypes: { ".js": "jsx" },
    ...transpilation,
    checks: {
      circularDependency: false,
      eval: false,
      bundlerTimings: false,
      pluginTimings: false,
      ineffectiveDynamicImport: false,
      largeBarrelModules: false,
      preferBuiltinFeature: false,
      ineffectiveChunkOptimization: false,
      commonJsVariableInEsm: false,
      // the "preconstruct.oxc" options are meant to override tsconfig.json
      configurationFieldConflict: false,
    },
    onLog: (level, log) => {
      if (level !== "warn") return;
      warnings.add(
        `An unhandled Rolldown warning occurred: ${chalk.red(log.message)}`
      );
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
      resolveErrorsPlugin(pkg, warnings, isUmd),
      (options.kind === "node-prod" || isDefaultConditionsBuild) &&
        typescriptDeclarations(pkg),
      (options.kind === "node-prod" || options.kind === "conditions") &&
        pkg.exportsFieldConfig()?.importConditionDefaultExport === "default" &&
        mjsProxy(pkg),
      serverComponentsPlugin({
        cwd: pkg.directory,
        sourceMap: isUmd,
        inputs: new Set(Object.values(input)),
      }),
      ...(isBabel
        ? [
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
            rewriteBabelRuntimeHelpers(),
          ]
        : [reportTransformedFiles(reportTransformedFile)]),
      !isUmd && topLevelThis(pkg, warnings),
      json(),
      isUmd && entrypointAliases(pkg.project),
    ].filter((x): x is Plugin => !!x),
  };

  return config;
};

// umd bundles include the source of the other packages in the project
function entrypointAliases(project: Project): Plugin {
  const sources = new Map(
    project.packages.flatMap((pkg) =>
      pkg.entrypoints.map((entrypoint) => [entrypoint.name, entrypoint.source])
    )
  );
  return {
    name: "entrypoint-aliases",
    resolveId: (source) => sources.get(source) ?? null,
  };
}

function reportTransformedFiles(report: (filename: string) => void): Plugin {
  return {
    name: "report-transformed-files",
    transform(_, id) {
      if (/\.[tj]sx?$/.test(id) && !id.includes("node_modules")) {
        report(id);
      }
      return null;
    },
  };
}
