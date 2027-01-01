import parseJson from "parse-json";
import type { Plugin } from "rolldown";

// Rolldown also creates named exports for the keys of JSON files
// but only the default export is supported by the JSON modules in other tools.
export default function json(): Plugin {
  return {
    name: "json",
    transform(code, id) {
      if (!id.endsWith(".json")) {
        return null;
      }
      return {
        code: `export default ${JSON.stringify(
          parseJson(code, id),
          null,
          2
        )};\n`,
        moduleType: "js",
        map: { mappings: "" },
      };
    },
  };
}
