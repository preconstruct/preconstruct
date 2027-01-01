import normalizePath from "normalize-path";
import { Package } from "./package";

export function isInNodeModules(filename: string) {
  return normalizePath(filename).includes("/node_modules/");
}

/** Finds the listed package that an import refers to, including imports like `package/something` */
export function getInlinedDependencyName(pkg: Package, specifier: string) {
  return pkg.inlinedDependencies.find(
    (name) => specifier === name || specifier.startsWith(`${name}/`)
  );
}
