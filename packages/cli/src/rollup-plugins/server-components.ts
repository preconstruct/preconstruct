import type { Plugin } from "rolldown";
import crypto from "crypto";
import MagicString from "magic-string";
import normalizePath from "normalize-path";
import path from "path";
import { getModuleDirectives } from "./directives";

const boundaryPrefix = "\0boundary:";
const importPrefix = "__USE_CLIENT_IMPORT__";
const importPattern = new RegExp(
  `${importPrefix}(\\w+?)${importPrefix}/\\w+`,
  "g"
);

export function serverComponentsPlugin({
  cwd,
  sourceMap,
  inputs,
}: {
  cwd: string;
  sourceMap: boolean;
  inputs: ReadonlySet<string>;
}): Plugin {
  const directives = new Map<string, string>();
  // the keys are relative paths because the ids of modules end up in comments in the output
  const boundaries = new Map<string, string>();
  const imports = new Map<string, { id: string; referenceId?: string }>();
  return {
    name: "server-components",
    async resolveId(source, importer, opts) {
      if (source.startsWith(importPrefix)) {
        return { id: source, external: true };
      }
      const resolved = await this.resolve(source, importer, {
        ...opts,
        skipSelf: true,
      });
      if (
        resolved === null ||
        resolved.external ||
        importer === undefined ||
        importer === resolved.id
      ) {
        return resolved;
      }
      // the directives of a module are known after it's transformed
      await this.load(resolved);
      if (!directives.has(resolved.id)) {
        return resolved;
      }
      const boundaryId =
        boundaryPrefix + normalizePath(path.relative(cwd, resolved.id));
      boundaries.set(boundaryId, resolved.id);
      return boundaryId;
    },
    async load(id) {
      const innerId = boundaries.get(id);
      if (innerId === undefined) {
        return null;
      }
      // this ends up in the names of variables
      const key = crypto.createHash("md5").update(id).digest("hex").slice(0, 8);
      imports.set(key, {
        id: innerId,
        // emitting a chunk for an entrypoint would duplicate it
        referenceId: inputs.has(normalizePath(innerId))
          ? undefined
          : this.emitFile({
              type: "chunk",
              id: innerId,
              preserveSignature: "strict",
            }),
      });

      // this name is appended for Rolldown naming chunks/variables in the output
      const name = path
        .basename(innerId)
        .replace(/\.[tj]sx?$/, "")
        .replace(/[^\w]/g, "_");
      const importPath = JSON.stringify(
        `${importPrefix}${key}${importPrefix}/${name}`
      );
      const { exports } = await this.load({ id: innerId });
      const names = exports.filter((x) => !x.startsWith("*"));
      return {
        code: [
          `export { ${names
            .map((x) => (/^[\w$]+$/.test(x) ? x : JSON.stringify(x)))
            .join(", ")} } from ${importPath};`,
          // the names can't be known without resolving everything that's re-exported
          names.length !== exports.length && `export * from ${importPath};`,
        ]
          .filter(Boolean)
          .join("\n"),
        moduleType: "js",
      };
    },
    transform(code, id) {
      if (id.startsWith("\0")) return null;
      const directive = getModuleDirectives(code).find(
        (d) => d.value === "use client" || d.value === "use server"
      );
      if (!directive) {
        directives.delete(id);
        return null;
      }
      directives.set(id, directive.value);
      const magicString = new MagicString(code);
      magicString.remove(directive.start, directive.end);
      return {
        code: magicString.toString(),
        map: sourceMap ? magicString.generateMap({ hires: true }) : undefined,
      };
    },
    renderChunk(code, chunk, { format }, { chunks }) {
      const magicString = new MagicString(code);
      const directive =
        chunk.facadeModuleId && directives.get(chunk.facadeModuleId);
      if (directive) {
        // Rolldown only adds this to the inputs but the other chunks are also imported as external modules
        if (
          format === "cjs" &&
          !inputs.has(normalizePath(chunk.facadeModuleId!))
        ) {
          magicString.prepend(
            'Object.defineProperty(exports, "__esModule", { value: true });\n'
          );
        }
        magicString.prepend(`"${directive}";\n`);
      }

      magicString.replace(importPattern, (_, key) => {
        const { id, referenceId } = imports.get(key)!;
        const fileName =
          referenceId === undefined
            ? Object.values(chunks).find(
                (x) => x.isEntry && x.facadeModuleId === id
              )!.fileName
            : this.getFileName(referenceId);
        const relative = normalizePath(
          path.relative(path.dirname(chunk.fileName), fileName)
        );
        return relative.startsWith("../") ? relative : `./${relative}`;
      });
      if (!magicString.hasChanged()) {
        return null;
      }
      return {
        code: magicString.toString(),
        map: sourceMap ? magicString.generateMap({ hires: true }) : undefined,
      };
    },
  };
}
