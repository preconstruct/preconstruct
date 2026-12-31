import normalizePath from "normalize-path";
import path from "path";
import builtInModules from "builtin-modules";
import {
  EmittedDeclarationOutput,
  getDeclarationsForFile,
  getDiagnosticsHost,
  TS,
} from "./common";
import { Program, ResolvedModuleFull } from "typescript";
import { FatalError } from "../../errors";
import { Package } from "../../package";
import { getInlinedDependencyName } from "../../inlined-dependencies";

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
  filename: () => string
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
      )} used by types for ${filename()} is not declared in dependencies or peerDependencies`,
      pkg.name
    );
  }
}

/**
 * Inlined code brings types that can't be imported by consumers,
 * unlike the code itself those types aren't inlined so they can't be used in declarations.
 */
function checkTypeImportWithInlinedDependencies(
  imported: string,
  isResolved: boolean,
  pkg: Package,
  filename: string
) {
  const fail = (reason: string) => {
    throw new FatalError(
      `the declarations for "${normalizePath(
        path.relative(pkg.directory, filename)
      )}" reference "${imported}" but ${reason}`,
      pkg.name
    );
  };
  if (getInlinedDependencyName(pkg, imported) !== undefined) {
    fail(
      "types from packages in preconstruct.inlinedDependencies aren't inlined so they can't be used in the public types of a package"
    );
  }
  // unresolved imports are most likely ambient modules
  if (
    !isResolved ||
    imported.startsWith("#") ||
    builtInModules.includes(imported)
  ) {
    return;
  }
  if (imported.startsWith(".")) {
    fail("it is outside of the package directory so it won't be published");
  }
  const name = imported
    .split("/")
    .slice(0, imported.startsWith("@") ? 2 : 1)
    .join("/");
  const typesName = `@types/${name.replace("@", "").replace("/", "__")}`;
  const installed = {
    ...pkg.json.dependencies,
    ...pkg.json.peerDependencies,
    [pkg.name]: "",
  };
  if (!(name in installed) && !(typesName in installed)) {
    fail(
      "the package is not specified in dependencies or peerDependencies so it won't be installed by consumers"
    );
  }
}

export function getDeclarationsWithImportedModuleSpecifiersReplacing(
  typescript: TS,
  program: Program,
  normalizedPkgDir: string,
  pkg: Package,
  resolveModuleName: (
    moduleName: string,
    containingFile: string
  ) => ResolvedModuleFull | undefined,
  resolvedEntrypointSources: string[]
): EmittedDeclarationOutput[] {
  const projectDir = pkg.project.directory;
  const depQueue = new Set(resolvedEntrypointSources);
  const diagnosticsHost = getDiagnosticsHost(typescript, projectDir);
  const normalizedPkgDirNodeModules = normalizePath(
    path.join(normalizedPkgDir, "node_modules")
  );
  const emitted: EmittedDeclarationOutput[] = [];
  const { checkTypeDependencies } = pkg.project.experimentalFlags;
  const hasInlinedDependencies = pkg.inlinedDependencies.length > 0;

  for (const filename of depQueue) {
    const handleImport = (imported: string): string => {
      const resolvedModule = resolveModuleName(imported, filename);
      if (
        !resolvedModule ||
        !resolvedModule.resolvedFileName.startsWith(`${normalizedPkgDir}/`) ||
        resolvedModule.resolvedFileName.startsWith(normalizedPkgDirNodeModules)
      ) {
        if (resolvedModule && checkTypeDependencies) {
          checkTypeImportDeclaredInDeps(
            resolvedModule.resolvedFileName,
            pkg,
            () => {
              const sourceFile = program.getSourceFile(
                typescript.sys.useCaseSensitiveFileNames
                  ? filename
                  : filename.toLowerCase()
              );
              return normalizePath(
                path.relative(
                  pkg.directory,
                  sourceFile ? sourceFile.fileName : filename
                )
              );
            }
          );
        }

        if (hasInlinedDependencies) {
          checkTypeImportWithInlinedDependencies(
            imported,
            !!resolvedModule,
            pkg,
            filename
          );
        }

        return imported;
      }

      depQueue.add(resolvedModule.resolvedFileName);

      let forImport = replaceExt(
        normalizePath(
          path.relative(path.dirname(filename), resolvedModule.resolvedFileName)
        )
      );
      if (!forImport.startsWith("../")) {
        forImport = `./${forImport}`;
      }
      return forImport;
    };
    const output = getDeclarationsForFile(
      filename,
      typescript,
      program,
      normalizedPkgDir,
      projectDir,
      diagnosticsHost,
      handleImport
    );

    if (hasInlinedDependencies) {
      // these aren't imports so they're not visited when module specifiers are replaced
      const {
        typeReferenceDirectives,
        importedFiles,
      } = typescript.preProcessFile(output.types.content, true, false);
      for (const reference of [...typeReferenceDirectives, ...importedFiles]) {
        checkTypeImportWithInlinedDependencies(
          reference.fileName,
          false,
          pkg,
          filename
        );
      }
    }

    emitted.push(output);
  }
  return emitted;
}
