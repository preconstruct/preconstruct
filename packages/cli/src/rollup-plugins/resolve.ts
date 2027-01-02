import { Package } from "../package";
import { FatalError } from "../errors";
import { Plugin } from "rollup";
import normalizePath from "normalize-path";
import path from "path";
import { getInlinedDependencyName } from "../utils";

const allowedExtensionRegex = /\.([tj]sx?|json)$/;

/**
 * Checks if a file is a part of the package rather than a part of some dependency.
 * Dependencies can be installed in the node_modules directory of the package
 * but any other node_modules directory inside of the package is just a directory with its own files
 */
export function isOwnModule(pkg: Package, filename: string) {
  const directory = normalizePath(pkg.directory);
  const normalized = normalizePath(filename);
  return (
    normalized.startsWith(`${directory}/`) &&
    !normalized.startsWith(`${directory}/node_modules/`)
  );
}

export function resolveErrorsPlugin(
  pkg: Package,
  warnings: Set<string>,
  isUmd: boolean
): Plugin {
  return {
    name: "resolve-errors",
    async resolveId(source, importer) {
      let resolved = await this.resolve(source, importer, {
        skipSelf: true,
      });
      if (
        !isUmd &&
        pkg.inlinedDependencies.length > 0 &&
        !resolved?.external &&
        !source.startsWith("\0") &&
        !resolved?.id.startsWith("\0")
      ) {
        const isPackageImport =
          !/^[.#]/.test(source) && !path.isAbsolute(source);
        const inlinedDependency = isPackageImport
          ? getInlinedDependencyName(pkg, source)
          : undefined;
        if (resolved === null && inlinedDependency !== undefined) {
          warnings.add(
            `"${source}" is imported by "${normalizePath(
              path.relative(pkg.directory, importer!)
            )}" but it could not be resolved, make sure that "${inlinedDependency}" is installed and that "${source}" is one of its entrypoints`
          );
          return false;
        }
        if (
          resolved !== null &&
          (inlinedDependency !== undefined ||
            // packages in the project are aliased to the absolute paths of their source
            path.isAbsolute(source) ||
            (!isPackageImport && importer && !isOwnModule(pkg, importer)))
        ) {
          return resolved;
        }
        // the package could be resolved but it must not be inlined without being listed
        if (isPackageImport) resolved = null;
      }
      if (resolved === null) {
        if (!source.startsWith(".")) {
          // this repeats an import that was already reported for the module with the require call
          if (!isUmd && importer?.endsWith("?commonjs-external")) return false;
          warnings.add(
            `"${source}" is imported ${
              importer
                ? `by "${normalizePath(
                    path.relative(pkg.directory, importer!)
                  )}"`
                : ""
            } but the package is not specified in dependencies or peerDependencies`
          );
          return false;
        }
        throw new FatalError(
          `Could not resolve ${source} ` +
            (importer ? `from ${path.relative(pkg.directory, importer)}` : ""),
          pkg.name
        );
      }

      if (source.startsWith("\0") || resolved.id.startsWith("\0")) {
        return resolved;
      }
      if (resolved.id.startsWith(pkg.directory)) {
        if (!resolved.external && !allowedExtensionRegex.test(resolved.id)) {
          warnings.add(
            `only .ts, .tsx, .js, .jsx, and .json files can be imported but "${source}" is imported in ${
              importer
                ? `"${normalizePath(path.relative(pkg.directory, importer))}"`
                : "a module"
            }`
          );
          return false;
        }

        return resolved;
      }
      if (isUmd || resolved.id?.startsWith("__USE_CLIENT_IMPORT__")) {
        return resolved;
      }
      warnings.add(
        `all relative imports in a package should only import modules inside of their package directory but ${
          importer
            ? `"${normalizePath(path.relative(pkg.directory, importer))}"`
            : "a module"
        } is importing "${source}"`
      );

      return false;
    },
  };
}
