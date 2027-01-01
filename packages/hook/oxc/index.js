const { addHook } = require("pirates");
const path = require("path");

let EXTENSIONS = [".js", ".jsx", ".ts", ".tsx"];

const runtimePrefix = "@oxc-project/runtime/";

// the package being compiled usually doesn't depend on the runtime
// so the helpers have to be resolved from here
const resolveRuntimeHelpers = () => ({
  visitor: {
    ImportDeclaration({ node }) {
      if (node.source.value.startsWith(runtimePrefix)) {
        node.source.value = require.resolve(node.source.value);
      }
    },
  },
});

exports.___internalHook = (
  distDir,
  relativeToRoot,
  relativeToPkgDir,
  relativeToTsconfig,
  options
) => {
  const cwd = path.resolve(distDir, relativeToRoot);
  const pkgDir = path.resolve(distDir, relativeToPkgDir) + path.sep;
  const tsconfig =
    relativeToTsconfig !== false && path.resolve(distDir, relativeToTsconfig);
  let compiling = false;
  let sourceMaps = {};
  let compile;

  // we do this lazily because jest has its own require implementation
  // which means preconstruct's require hook won't be run
  // jest can't require rolldown because it's an ES module
  // and installing source map support would mess up jest's source map support
  function createCompile() {
    const { transformSync, TsconfigCache } = require("rolldown/utils");
    const babel = require("@babel/core");
    const tsconfigCache = tsconfig ? new TsconfigCache(tsconfig) : undefined;
    const babelPlugins = [
      resolveRuntimeHelpers,
      require.resolve("@babel/plugin-transform-modules-commonjs"),
    ];

    require("source-map-support").install({
      environment: "node",
      retrieveSourceMap(source) {
        let map = sourceMaps[source];
        return map === undefined ? null : { url: source, map };
      },
    });

    const transformToCommonJS = ({ code, map }, filename) => {
      try {
        return babel.transformSync(code, {
          plugins: babelPlugins,
          babelrc: false,
          configFile: false,
          filename,
          inputSourceMap: map,
          sourceMaps: "both",
          cwd,
        });
      } catch (err) {
        // Babel would suggest changing a Babel config which isn't used here
        if (Array.isArray(err.missingPlugin)) {
          throw new SyntaxError(
            `${filename}: Oxc is configured to preserve syntax that Node.js can't run (${err.missingPlugin[0]}), change how it's compiled in your tsconfig.json or with the preconstruct.oxc field`
          );
        }
        throw err;
      }
    };

    return (code, filename) => {
      const transformed = transformSync(
        filename,
        code,
        {
          ...options,
          cwd,
          tsconfig,
          sourceType: "module",
          sourcemap: true,
          // JSX is allowed in .js files just like in builds
          ...(filename.endsWith(".js") && { lang: "jsx" }),
        },
        tsconfigCache
      );
      if (transformed.errors.length) {
        throw new SyntaxError(
          `${filename}: ${transformed.errors.map((x) => x.message).join("\n")}`
        );
      }
      const output = transformToCommonJS(transformed, filename);
      sourceMaps[filename] = output.map;
      return output.code;
    };
  }

  function compileHook(code, filename) {
    if (compiling) return code;
    try {
      compiling = true;
      if (compile === undefined) {
        compile = createCompile();
      }
      return compile(code, filename);
    } finally {
      compiling = false;
    }
  }

  return addHook(compileHook, {
    exts: EXTENSIONS,
    matcher: (filepath) => filepath.startsWith(pkgDir),
  });
};
