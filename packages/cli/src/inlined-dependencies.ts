import normalizePath from "normalize-path";
import { Package } from "./package";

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

/** Finds the listed package that an import refers to, including imports like `package/something` */
export function getInlinedDependencyName(pkg: Package, specifier: string) {
  return pkg.inlinedDependencies.find(
    (name) => specifier === name || specifier.startsWith(`${name}/`)
  );
}
