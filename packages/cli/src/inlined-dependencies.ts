import fs from "fs";
import path from "path";
import normalizePath from "normalize-path";
import { Package } from "./package";

/**
 * Returns the real path of an installed package.
 * require.resolve can't be used for this because of packages with an exports field without ./package.json
 */
export function findPackageDirectory(
  name: string,
  fromDirectory: string
): string | undefined {
  const candidate = path.join(fromDirectory, "node_modules", name);
  if (fs.existsSync(path.join(candidate, "package.json"))) {
    return normalizePath(fs.realpathSync.native(candidate));
  }
  const parent = path.dirname(fromDirectory);
  return parent === fromDirectory
    ? undefined
    : findPackageDirectory(name, parent);
}

export function isInNodeModules(filename: string) {
  return normalizePath(filename).includes("/node_modules/");
}

/** Finds the listed package that an import refers to, including imports like `package/something` */
export function getInlinedDependencyName(pkg: Package, specifier: string) {
  return pkg.inlinedDependencies.find(
    (name) => specifier === name || specifier.startsWith(`${name}/`)
  );
}
