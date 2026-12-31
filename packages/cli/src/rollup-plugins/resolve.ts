import { Package } from "../package";
import { FatalError } from "../errors";
import { Plugin } from "rollup";
import normalizePath from "normalize-path";
import path from "path";
import { InlinedModules } from "../inlined-dependencies";

const allowedExtensionRegex = /\.([tj]sx?|json)$/;

export function resolveErrorsPlugin(
  pkg: Package,
  warnings: Set<string>,
  isUmd: boolean,
  inlinedModules: InlinedModules | undefined
): Plugin {
  return {
    name: "resolve-errors",
    async resolveId(source, importer) {
      let resolved = await this.resolve(source, importer, {
        skipSelf: true,
      });
      const importerDependency = inlinedModules?.getDependency(importer);
      if (
        inlinedModules &&
        !source.startsWith(".") &&
        !source.startsWith("\0") &&
        (resolved === null || (importerDependency && resolved.external))
      ) {
        const relativeImporter =
          importer && normalizePath(path.relative(pkg.directory, importer));
        if (inlinedModules.isListed(source)) {
          warnings.add(
            `"${source}" is imported by "${relativeImporter}" and the package is specified in preconstruct.inlinedDependencies but it could not be resolved, make sure that it is installed and that it exports "${source}"`
          );
          return false;
        }
        if (importerDependency) {
          warnings.add(
            `"${source}" is imported by "${relativeImporter}" in the inlined package "${importerDependency.name}" but the package is not specified in dependencies, peerDependencies or preconstruct.inlinedDependencies`
          );
          return false;
        }
      }
      if (resolved === null) {
        if (!source.startsWith(".")) {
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
      const resolvedDependency = inlinedModules?.getDependency(resolved.id);
      if (
        resolvedDependency &&
        // there is no importer when the module is the root of a chunk
        (importer === undefined ||
          resolvedDependency === importerDependency ||
          inlinedModules?.isListed(source))
      ) {
        return resolved;
      }
      if (
        !resolvedDependency &&
        !importerDependency &&
        resolved.id.startsWith(pkg.directory)
      ) {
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
