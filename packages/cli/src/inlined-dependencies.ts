import fs from "fs";
import path from "path";
import normalizePath from "normalize-path";
import { Package } from "./package";

type InlinedDependency = {
  name: string;
  /** The normalized real path to the package */
  directory: string;
};

/**
 * Returns the package name from a bare import specifier and undefined for anything else,
 * e.g. relative and absolute paths, `#imports`, virtual modules and `scheme:` imports.
 */
export function getPackageNameFromSpecifier(
  specifier: string
): string | undefined {
  return /^(@[^/\\:]+\/)?[^./\\#@:\0][^/\\:\0]*(?=\/|$)/.exec(specifier)?.[0];
}

export function isInNodeModules(filename: string) {
  return normalizePath(filename).includes("/node_modules/");
}

function findPackageDirectory(
  name: string,
  fromDirectory: string
): string | undefined {
  let current = fromDirectory;
  while (true) {
    const candidate = path.join(current, "node_modules", name);
    if (fs.existsSync(path.join(candidate, "package.json"))) {
      return normalizePath(fs.realpathSync.native(candidate));
    }
    const parent = path.dirname(current);
    if (parent === current) return;
    current = parent;
  }
}

/** Finds a dependency listed in `preconstruct.inlinedDependencies` the way Node would. */
function findInlinedDependency(
  pkg: Package,
  name: string,
  fromDirectory: string
): InlinedDependency | undefined {
  const directory =
    findPackageDirectory(name, fromDirectory) ??
    // there are no node_modules to look at with Yarn PnP but we know where the packages of this project are
    pkg.project.packages.find((x) => x.name === name)?.directory;
  return directory === undefined
    ? undefined
    : { name, directory: normalizePath(directory) };
}

/**
 * Inlined workspace packages that aren't built by Preconstruct have no dist,
 * so nothing but the package that inlines them would compile them.
 */
export function getInlinedSourceDirectories(pkg: Package): string[] {
  const projectPackages = new Set(
    pkg.project.packages.map((x) => normalizePath(x.directory))
  );
  return pkg.inlinedDependencies.flatMap((name) => {
    const directory = findInlinedDependency(pkg, name, pkg.directory)
      ?.directory;
    return directory === undefined ||
      isInNodeModules(directory) ||
      projectPackages.has(directory)
      ? []
      : [directory];
  });
}

/** Tracks which modules in a build come from which inlined dependency. */
export class InlinedModules {
  private names: ReadonlySet<string>;
  private dependencies = new Map<string, InlinedDependency>();
  constructor(private pkg: Package) {
    this.names = new Set(pkg.inlinedDependencies);
  }

  isListed(specifier: string) {
    const name = getPackageNameFromSpecifier(specifier);
    return name !== undefined && this.names.has(name);
  }

  find(name: string, importer: string): InlinedDependency | undefined {
    const importerDependency = this.getDependency(importer);
    const found =
      importerDependency?.name === name
        ? importerDependency
        : findInlinedDependency(this.pkg, name, path.dirname(importer));
    if (found === undefined) return;
    const existing = this.dependencies.get(found.directory);
    if (existing) return existing;
    this.dependencies.set(found.directory, found);
    return found;
  }

  /** Returns undefined when the module isn't from an inlined dependency */
  getDependency(id: string | undefined): InlinedDependency | undefined {
    if (id === undefined) return;
    // @rollup/plugin-commonjs wraps modules in virtual modules like \0/path/to/module.js?commonjs-proxy
    const filename = normalizePath(id.replace(/^\0(.+)\?commonjs-\w+$/, "$1"));
    let closest: InlinedDependency | undefined;
    for (const dependency of this.dependencies.values()) {
      if (
        filename.startsWith(`${dependency.directory}/`) &&
        !filename
          .slice(dependency.directory.length)
          .includes("/node_modules/") &&
        (closest === undefined ||
          dependency.directory.length > closest.directory.length)
      ) {
        closest = dependency;
      }
    }
    return closest;
  }
}
