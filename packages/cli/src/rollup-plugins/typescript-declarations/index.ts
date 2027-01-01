import path from "path";
import { FatalError } from "../../errors";
import type { Plugin } from "rolldown";
import fs from "fs-extra";
import { Package } from "../../package";
import {
  dmtsTemplate,
  dtsTemplate,
  getDtsDefaultForMtsFilepath,
  dtsDefaultForDmtsTemplate,
} from "../../utils";
import normalizePath from "normalize-path";
import {
  EmittedDeclarationOutput,
  overwriteDeclarationMapSourceRoot,
  withProgram,
} from "./common";
import { getDeclarationsWithImportedModuleSpecifiersReplacing } from "./get-declarations-with-imported-module-specifiers-replacing";
import { invalidateTypeScript, withTypeScriptSession } from "./load-typescript";

export { closeTypeScript } from "./load-typescript";

export let isTsPath = (source: string) => /\.tsx?/.test(source);

function getDeclarations(
  pkg: Package
): Promise<{
  declarations: EmittedDeclarationOutput[];
  entrypointSourceToTypeScriptSource: ReadonlyMap<string, string>;
}> {
  return withTypeScriptSession(pkg, (session) =>
    withProgram(session, pkg, async (loadedProgram) => {
      const normalizedDirname = normalizePath(pkg.directory);
      const moduleResolver = await session.api.createModuleResolver(
        loadedProgram.options
      );
      try {
        // the program can't be asked about resolved modules because it doesn't know about
        // the imports that only exist in the emitted declarations
        const resolveModule = async (
          moduleName: string,
          containingDirectory: string
        ) =>
          (
            await moduleResolver.resolveModuleName(
              moduleName,
              containingDirectory
            )
          ).resolvedModule;

        const entrypointSourceToTypeScriptSource = new Map(
          await Promise.all(
            pkg.entrypoints.map(
              async ({ source }): Promise<[string, string]> => {
                const resolvedModule = await resolveModule(
                  normalizePath(
                    path.join(
                      path.dirname(source),
                      path.basename(source, path.extname(source))
                    )
                  ),
                  normalizedDirname
                );
                if (!resolvedModule) {
                  throw new Error(
                    "This is an internal error, please open an issue if you see this: ts could not resolve module"
                  );
                }
                return [normalizePath(source), resolvedModule.resolvedFileName];
              }
            )
          )
        );

        const declarations = await getDeclarationsWithImportedModuleSpecifiersReplacing(
          session,
          loadedProgram,
          normalizedDirname,
          pkg,
          resolveModule,
          [...entrypointSourceToTypeScriptSource.values()]
        );
        return { declarations, entrypointSourceToTypeScriptSource };
      } finally {
        await moduleResolver.dispose();
      }
    })
  );
}

export default function typescriptDeclarations(pkg: Package): Plugin {
  return {
    name: "typescript-declarations",
    async watchChange() {
      await invalidateTypeScript(pkg.project);
    },
    async generateBundle(opts, bundle) {
      if (opts.format !== "cjs" && !pkg.isTypeModule()) return;
      // we want do a naive check first and go into
      // so that we can avoid some extra fs operations if there is say some .ts entrypoints
      // and some .js entrypoints with a .d.ts
      if (!pkg.entrypoints.some(({ source }) => isTsPath(source))) {
        const hasSomeDtsEntrypoints = (
          await Promise.all(
            pkg.entrypoints.map(async ({ source }) => {
              try {
                await fs.stat(source.replace(/\.jsx?/, ".d.ts"));
              } catch (err) {
                if (err.code === "ENOENT") {
                  return false;
                }
                throw err;
              }
              return true;
            })
          )
        ).some((hasDtsForEntrypoint) => hasDtsForEntrypoint);
        if (!hasSomeDtsEntrypoints) {
          return;
        }
      }

      const {
        declarations,
        entrypointSourceToTypeScriptSource,
      } = await getDeclarations(pkg);

      let srcFilenameToDtsFilenameMap = new Map<string, string>();

      await Promise.all(
        [...declarations].map(async (output) => {
          srcFilenameToDtsFilenameMap.set(
            normalizePath(output.filename),
            output.types.name
          );
          this.emitFile({
            type: "asset",
            fileName: path.relative(opts.dir!, output.types.name),
            source: output.types.content,
          });

          if (output.map) {
            const sourceRoot = normalizePath(
              path.dirname(
                path.relative(path.dirname(output.map.name), output.filename)
              )
            );
            const source = overwriteDeclarationMapSourceRoot(
              output.map.content,
              sourceRoot
            );
            this.emitFile({
              type: "asset",
              fileName: path.relative(opts.dir!, output.map.name),
              source,
            });
          }
        })
      );

      for (const n in bundle) {
        const file = bundle[n];
        if (
          file.type === "asset" ||
          !file.isEntry ||
          file.facadeModuleId == null
        ) {
          continue;
        }
        const facadeModuleId = file.facadeModuleId;

        const typeScriptSource = entrypointSourceToTypeScriptSource.get(
          normalizePath(facadeModuleId)
        );

        if (!typeScriptSource) {
          // will happen when only some entrypoints are TypeScript
          continue;
        }

        let dtsFilename = srcFilenameToDtsFilenameMap.get(
          normalizePath(typeScriptSource)
        );

        if (!dtsFilename) {
          // a user should never be able to cause this to happen
          throw new FatalError(
            `no .d.ts file was found for the source at ${typeScriptSource}`,
            pkg.name
          );
        }

        let mainFieldPath = file.fileName.replace(/(?:\.prod)?\.js$/, "");
        let relativeToSource = normalizePath(
          path.relative(
            path.dirname(path.join(opts.dir!, file.fileName)),
            dtsFilename.replace(/\.d\.ts$/, "")
          )
        );
        if (!relativeToSource.startsWith(".")) {
          relativeToSource = `./${relativeToSource}`;
        }
        const dtsFileName = `${mainFieldPath}.d.ts`;
        const baseDtsFilename = path.basename(dtsFileName);
        // TODO: technically this is wrong because you could have a default type-only export
        // (though i doubt that is very common)
        const hasDefaultExport = file.exports.includes("default");
        const sourceWithExtension = `${relativeToSource}.js`;

        const dtsFileSource = dtsTemplate(
          baseDtsFilename,
          hasDefaultExport,
          sourceWithExtension,
          `${relativeToSource}.d.ts`
        );
        this.emitFile({
          type: "asset",
          fileName: dtsFileName,
          source: dtsFileSource,
        });

        if (
          pkg.exportsFieldConfig()?.importConditionDefaultExport ===
            "default" &&
          !pkg.isTypeModule()
        ) {
          const dmtsFilename = dtsFileName.replace(/\.d\.ts$/, ".d.mts");
          const basedmtsFilename = baseDtsFilename.replace(
            /\.d\.ts$/,
            ".d.mts"
          );

          this.emitFile({
            type: "asset",
            fileName: dmtsFilename,
            source: dmtsTemplate(
              basedmtsFilename,
              hasDefaultExport,
              sourceWithExtension,
              `${relativeToSource}.d.ts`
            ),
          });
          if (hasDefaultExport) {
            this.emitFile({
              type: "asset",
              fileName: getDtsDefaultForMtsFilepath(dmtsFilename),
              source: dtsDefaultForDmtsTemplate(sourceWithExtension),
            });
          }
        }
      }
    },
  };
}
