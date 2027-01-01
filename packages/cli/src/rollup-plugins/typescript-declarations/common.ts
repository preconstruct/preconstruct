import { EOL } from "os";
import { FatalError } from "../../errors";
import * as fs from "fs-extra";
import path from "path";
import normalizePath from "normalize-path";
import type { SourceFile, StringLiteral } from "typescript/ast";
import type { Diagnostic, Program } from "typescript/async";
import { getModuleSpecifier } from "./get-module-specifier";
import MagicString from "magic-string";
import { CONFIGURATION_DEFAULT_TSCONFIG } from "../../constants";
import { Package } from "../../package";
import { applyEditsToMappings, LineEdit } from "./declaration-map";
import { LoadedProgram, TypeScriptSession } from "./load-typescript";

type DeclarationFile = {
  name: string;
  content: string;
};

export type EmittedDeclarationOutput = {
  /** The emitted d.ts types file. */
  types: DeclarationFile;
  /** The emitted d.ts.map declaration map file. */
  map?: DeclarationFile;
  /** The input TypeScript file */
  filename: string;
};

async function createProgram(
  { api, typescript }: TypeScriptSession,
  configFileName: string
): Promise<LoadedProgram> {
  const config = await api.parseConfigFile(configFileName);
  if (config.errors.length > 0) {
    throw new Error(
      `Error while retrieving TypeScript program: \n ${config.errors
        .map((error) => typescript.api.flattenDiagnosticMessage(error, "\n"))
        .join("\n")}`
    );
  }

  const options = {
    ...config.options,
    outDir: undefined,
    declarationDir: undefined,
    declaration: true,
    emitDeclarationOnly: true,
    noEmit: false,
    // the old compiler API never put the BOM into the text, and it would shift the positions of specifiers
    emitBOM: false,
  };

  const program = await api.createProgram(config.fileNames, options);
  return { options, program };
}

async function isFile(filename: string) {
  try {
    return (await fs.stat(filename)).isFile();
  } catch {
    return false;
  }
}

async function findConfigFile(dirname: string, configName: string) {
  let directory = path.resolve(dirname);
  while (true) {
    const configFileName = path.join(directory, configName);
    if (await isFile(configFileName)) {
      return configFileName;
    }
    const parent = path.dirname(directory);
    if (parent === directory) {
      return undefined;
    }
    directory = parent;
  }
}

async function retrieveConfigFilenameOrThrow(pkg: Package): Promise<string> {
  const configName = pkg.configTsconfig;
  if (configName !== CONFIGURATION_DEFAULT_TSCONFIG) {
    const customConfigFilename = path.resolve(pkg.directory, configName);
    if (!(await isFile(customConfigFilename))) {
      throw new FatalError(
        `the custom TypeScript config file ${configName} does not exist.`,
        pkg.name
      );
    }
    return customConfigFilename;
  }

  const configFileName = await findConfigFile(pkg.directory, configName);
  if (configFileName === undefined) {
    throw new FatalError(
      "an entrypoint source file ends with the .ts or tsx extension but no TypeScript config exists, please create one.",
      pkg.name
    );
  }
  return configFileName;
}

export async function withProgram<Result>(
  session: TypeScriptSession,
  pkg: Package,
  callback: (loadedProgram: LoadedProgram) => Promise<Result>
): Promise<Result> {
  const configFileName = await retrieveConfigFilenameOrThrow(pkg);
  // if the tsconfig is inside the package directory, let's not share the program
  // since it'll only ever be used once
  // and if we keep it, we could run out of memory for large projects
  // if the tsconfig _isn't_ in the package directory though, it's probably fine to share it
  // since it should just be a root level tsconfig
  if (
    normalizePath(configFileName) ===
    normalizePath(path.join(pkg.directory, pkg.configTsconfig))
  ) {
    const loadedProgram = await createProgram(session, configFileName);
    try {
      return await callback(loadedProgram);
    } finally {
      await loadedProgram.program.dispose();
    }
  }

  let sharedProgram = session.sharedPrograms.get(configFileName);
  if (!sharedProgram) {
    sharedProgram = createProgram(session, configFileName);
    session.sharedPrograms.set(configFileName, sharedProgram);
  }
  return callback(await sharedProgram);
}

const dtsFileRegex = /\.d\.[cm]?ts$/;

async function replaceModuleSpecifiers(
  sourceFile: SourceFile,
  is: typeof import("typescript/ast/is"),
  replaceSpecifiers: (
    moduleSpecifiers: string[]
  ) => Promise<ReadonlyMap<string, string>>
): Promise<{ content: string; edits: LineEdit[] }> {
  const literals: StringLiteral[] = [];
  const visitor = (node: import("typescript/ast").Node): void => {
    const literal = getModuleSpecifier(node, is);
    if (literal) {
      literals.push(literal);
    }
    node.forEachChild(visitor);
  };
  sourceFile.forEachChild(visitor);

  const replacements = await replaceSpecifiers([
    ...new Set(literals.map((literal) => literal.text)),
  ]);
  const magicString = new MagicString(sourceFile.text);
  const edits: LineEdit[] = [];
  for (const literal of literals) {
    const replaced = replacements.get(literal.text);
    if (replaced === undefined || replaced === literal.text) continue;
    const start = literal.getStart(sourceFile, false);
    const end = literal.getEnd();
    const replacement = JSON.stringify(replaced);
    magicString.update(start, end, replacement);
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(start);
    edits.push({
      line,
      startColumn: character,
      endColumn: character + (end - start),
      newLength: replacement.length,
    });
  }
  return { content: magicString.toString(), edits };
}

/** `getDeclarationEmit` ignores `noEmitOnError` so the errors it's about have to be requested separately. */
async function getNoEmitOnErrorDiagnostics(
  program: Program,
  filename: string
): Promise<readonly Diagnostic[]> {
  const diagnostics = await Promise.all([
    program.getProgramDiagnostics(),
    program.getSyntacticDiagnostics(filename),
    program.getGlobalDiagnostics(),
    program.getSemanticDiagnostics(filename),
  ]);
  return diagnostics.flat();
}

export async function getDeclarationsForFile(
  filename: string,
  { api, typescript }: TypeScriptSession,
  { program, options }: LoadedProgram,
  normalizedPkgDir: string,
  projectDir: string,
  /** This will only be called once per file with unique module specifiers */
  replaceSpecifiers: (
    moduleSpecifiers: string[]
  ) => Promise<ReadonlyMap<string, string>>
): Promise<EmittedDeclarationOutput> {
  const getOutputName = (name: string) =>
    name.replace(
      normalizedPkgDir,
      normalizePath(path.join(normalizedPkgDir, "dist", "declarations"))
    );
  const throwMissingSourceFile = (): never => {
    throw new Error(
      `Could not find source file at ${filename} in TypeScript declaration generation, this is likely a bug in Preconstruct`
    );
  };

  if (dtsFileRegex.test(filename) || filename.endsWith(".json")) {
    const sourceFile =
      (await program.getSourceFile(filename)) ?? throwMissingSourceFile();
    return {
      types: {
        name: getOutputName(filename),
        content: filename.endsWith(".json")
          ? sourceFile.text
          : (
              await replaceModuleSpecifiers(
                sourceFile,
                typescript.is,
                replaceSpecifiers
              )
            ).content,
      },
      filename,
    };
  }

  if (!(await program.getSourceFileMetadata(filename))) {
    throwMissingSourceFile();
  }

  let diagnostics: readonly Diagnostic[] = options.noEmitOnError
    ? await getNoEmitOnErrorDiagnostics(program, filename)
    : [];
  let types: DeclarationFile | undefined;
  let map: DeclarationFile | undefined;
  const otherEmitted: { name: string; text: string }[] = [];

  if (!diagnostics.length) {
    const output = await program.getDeclarationEmit([filename]);
    diagnostics = output.diagnostics;
    for (const [name, { text }] of output.outputFiles) {
      if (name.endsWith(".d.ts")) {
        types = { name, content: text };
      } else if (name.endsWith(".d.ts.map")) {
        map = { name, content: text };
      } else {
        otherEmitted.push({ name, text });
      }
    }
  }

  if (!types || diagnostics.length) {
    throw new FatalError(
      `Generating TypeScript declarations for ${normalizePath(
        path.relative(projectDir, filename)
      )} failed:\n${typescript.api.formatDiagnosticsWithColorAndContext(
        diagnostics,
        {
          getCanonicalFileName: (x) => program.getCanonicalFileName(x),
          getCurrentDirectory: () => projectDir,
          getNewLine: () => EOL,
        }
      )}${
        otherEmitted.length
          ? `\n\nTypeScript emitted other files when attempting to emit .d.ts files:\n${otherEmitted
              .map((x) => `${x.name}\n\n${x.text}`)
              .join("\n\n")}`
          : ""
      }`,
      ""
    );
  }

  const emittedSourceFile = await api.createSourceFile(
    types.name,
    types.content
  );
  try {
    const { content, edits } = await replaceModuleSpecifiers(
      emittedSourceFile.sourceFile,
      typescript.is,
      replaceSpecifiers
    );
    return {
      types: { name: getOutputName(types.name), content },
      map: map && {
        name: getOutputName(map.name),
        content: moveMappings(map.content, edits),
      },
      filename,
    };
  } finally {
    await emittedSourceFile.dispose();
  }
}

function moveMappings(content: string, edits: LineEdit[]): string {
  const map = JSON.parse(content);
  map.mappings = applyEditsToMappings(map.mappings, edits);
  return JSON.stringify(map);
}

export function overwriteDeclarationMapSourceRoot(
  content: string,
  actualSourceRoot: string
): string {
  const { version, file, sourceRoot, ...rest } = JSON.parse(content);
  // TypeScript omits an empty sourceRoot so it has to be put in its usual place
  return JSON.stringify({
    version,
    file,
    sourceRoot: actualSourceRoot,
    ...rest,
  });
}
