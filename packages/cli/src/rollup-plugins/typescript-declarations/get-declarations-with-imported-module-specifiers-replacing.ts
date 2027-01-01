import normalizePath from "normalize-path";
import path from "path";
import type { ResolvedModule } from "typescript/async";
import { EmittedDeclarationOutput, getDeclarationsForFile } from "./common";
import { LoadedProgram, TypeScriptSession } from "./load-typescript";
import { FatalError } from "../../errors";
import { Package } from "../../package";

function replaceExt(filename: string) {
  return filename.replace(/(\.d)?\.([cm]?ts|tsx)$/, (match, p1, p2) => {
    if (p2 === ".cts") return ".cjs";
    if (p2 === ".mts") return ".mjs";
    return ".js";
  });
}

function checkTypeImportDeclaredInDeps(
  resolved: string,
  pkg: Package,
  filename: string
) {
  const split = normalizePath(resolved).split("/");
  const lastNodeModulesIndex = split.lastIndexOf("node_modules");
  if (lastNodeModulesIndex === -1) return;
  let pkgNameOrScope = split[lastNodeModulesIndex + 1];
  if (!pkgNameOrScope) return;
  if (pkgNameOrScope.startsWith("@")) {
    const scopedPkgName = split[lastNodeModulesIndex + 2];
    if (!scopedPkgName) return;
    pkgNameOrScope += "/" + scopedPkgName;
  }
  const dep =
    pkg.json.dependencies?.[pkgNameOrScope] ||
    pkg.json.peerDependencies?.[pkgNameOrScope];
  if (!dep) {
    throw new FatalError(
      `dependency ${JSON.stringify(
        pkgNameOrScope
      )} used by types for ${filename} is not declared in dependencies or peerDependencies`,
      pkg.name
    );
  }
}

export async function getDeclarationsWithImportedModuleSpecifiersReplacing(
  session: TypeScriptSession,
  loadedProgram: LoadedProgram,
  normalizedPkgDir: string,
  pkg: Package,
  resolveModuleName: (
    moduleName: string,
    containingDirectory: string
  ) => Promise<ResolvedModule | undefined>,
  resolvedEntrypointSources: string[]
): Promise<EmittedDeclarationOutput[]> {
  const projectDir = pkg.project.directory;
  const normalizedPkgDirNodeModules = normalizePath(
    path.join(normalizedPkgDir, "node_modules")
  );
  const { checkTypeDependencies } = pkg.project.experimentalFlags;

  const getDeclarations = async (filename: string) => {
    const dependencies: string[] = [];

    const replaceSpecifiers = async (moduleSpecifiers: string[]) => {
      const resolvedModules = await Promise.all(
        moduleSpecifiers.map((moduleSpecifier) =>
          resolveModuleName(moduleSpecifier, path.posix.dirname(filename))
        )
      );
      const replacements = new Map<string, string>();
      for (const [index, moduleSpecifier] of moduleSpecifiers.entries()) {
        const resolvedFileName = resolvedModules[index]?.resolvedFileName;
        if (resolvedFileName === undefined) continue;
        if (
          !resolvedFileName.startsWith(normalizedPkgDir) ||
          resolvedFileName.startsWith(normalizedPkgDirNodeModules)
        ) {
          if (checkTypeDependencies) {
            // on case-insensitive file systems, an import can use a different casing than the program
            const sourceFile = await loadedProgram.program.getSourceFile(
              filename
            );
            checkTypeImportDeclaredInDeps(
              resolvedFileName,
              pkg,
              normalizePath(
                path.relative(pkg.directory, sourceFile?.fileName ?? filename)
              )
            );
          }
          continue;
        }

        dependencies.push(resolvedFileName);

        let forImport = replaceExt(
          normalizePath(path.relative(path.dirname(filename), resolvedFileName))
        );
        if (!forImport.startsWith("../")) {
          forImport = `./${forImport}`;
        }
        replacements.set(moduleSpecifier, forImport);
      }
      return replacements;
    };

    const output = await getDeclarationsForFile(
      filename,
      session,
      loadedProgram,
      normalizedPkgDir,
      projectDir,
      replaceSpecifiers
    );
    return { output, dependencies };
  };

  const emitted: EmittedDeclarationOutput[] = [];
  const seen = new Set(resolvedEntrypointSources);
  let queue = [...seen];
  while (queue.length) {
    // every file has to settle before an error is thrown because the program can be disposed after that,
    // it also means that the first error doesn't depend on timing
    const results = await Promise.allSettled(queue.map(getDeclarations));
    queue = [];
    for (const result of results) {
      if (result.status === "rejected") {
        throw result.reason;
      }
      emitted.push(result.value.output);
      for (const dependency of result.value.dependencies) {
        if (!seen.has(dependency)) {
          seen.add(dependency);
          queue.push(dependency);
        }
      }
    }
  }
  return emitted;
}
