import normalizePath from "normalize-path";
import path from "path";
import type { Plugin, PluginContext } from "rolldown";
import { Package } from "../package";
import {
  getJsDefaultForMjsFilepath,
  jsDefaultForMjsTemplate,
  mjsTemplate,
} from "../utils";

/** Rolldown doesn't include `export * from "external"` in the exports of a chunk. */
async function reexportsAllFromExternal(
  context: PluginContext,
  id: string,
  seen = new Set<string>()
): Promise<boolean> {
  if (seen.has(id)) return false;
  seen.add(id);
  const info = context.getModuleInfo(id);
  if (!info?.exports.includes("*") || info.code === null) return false;
  const { body } = context.parse(info.code, {
    lang: /\.[cm]?ts$/.test(id) ? "ts" : "tsx",
  });
  for (const node of body) {
    if (
      node.type !== "ExportAllDeclaration" ||
      node.exported ||
      node.exportKind === "type"
    ) {
      continue;
    }
    const resolved = await context.resolve(node.source.value, id);
    if (
      resolved?.external ||
      (resolved && (await reexportsAllFromExternal(context, resolved.id, seen)))
    ) {
      return true;
    }
  }
  return false;
}

export default function mjsProxyPlugin(pkg: Package): Plugin {
  const entrypointSources = new Set(pkg.entrypoints.map((e) => e.source));
  return {
    name: "mjs-proxy",
    async generateBundle(opts, bundle) {
      if (opts.format !== "cjs") return;
      for (const n in bundle) {
        const file = bundle[n];
        if (
          file.type === "asset" ||
          !file.isEntry ||
          file.facadeModuleId == null ||
          !entrypointSources.has(normalizePath(file.facadeModuleId))
        ) {
          continue;
        }

        let mjsPath = file.fileName.replace(/(?:\.prod)?\.js$/, ".mjs");
        const cjsRelativePath = `./${path.basename(mjsPath, ".mjs")}.js`;
        const exports = (await reexportsAllFromExternal(
          this,
          file.facadeModuleId
        ))
          ? [...file.exports, "*"]
          : file.exports;
        this.emitFile({
          type: "asset",
          fileName: mjsPath,
          source: mjsTemplate(exports, cjsRelativePath, mjsPath),
        });
        if (file.exports.includes("default")) {
          this.emitFile({
            type: "asset",
            fileName: getJsDefaultForMjsFilepath(mjsPath),
            source: jsDefaultForMjsTemplate(cjsRelativePath),
          });
        }
      }
    },
  };
}
