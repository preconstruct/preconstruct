import assert from "node:assert/strict";
import build from "../";
import {
  testdir,
  js,
  getDist,
  basicPkgJson,
  ts,
  repoNodeModules,
  typescriptFixture,
  getFiles,
  stripHashes,
  setPromptInput,
} from "../../../test-utils";

jest.setTimeout(30000);

test("browser", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "browser",
      main: "dist/browser.cjs.js",
      module: "dist/browser.esm.js",
      browser: {
        "./dist/browser.cjs.js": "./dist/browser.browser.cjs.js",
        "./dist/browser.esm.js": "./dist/browser.browser.esm.js",
      },
    }),
    "src/index.js": js`
      let thing = "wow";

      if (typeof window !== "undefined") {
        thing = "something";
      }

      if (typeof document !== undefined) {
        thing += "other";
      }

      export default thing;
    `,
  });

  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/browser.browser.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    let thing = "wow";
    thing = "something";
    thing += "other";
    var src_default = thing;
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/browser.browser.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.js
    let thing = "wow";
    thing = "something";
    thing += "other";
    var src_default = thing;
    export { src_default as default };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/browser.cjs.dev.js, dist/browser.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    let thing = "wow";
    if (typeof window !== "undefined") thing = "something";
    thing += "other";
    var src_default = thing;
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/browser.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./browser.cjs.prod.js");
    } else {
      module.exports = require("./browser.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/browser.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.js
    let thing = "wow";
    if (typeof window !== "undefined") thing = "something";
    thing += "other";
    var src_default = thing;
    export { src_default as default };

  `);
});

test("browser no module", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "browser-no-module",
      main: "dist/browser-no-module.cjs.js",

      browser: {
        "./dist/browser-no-module.cjs.js":
          "./dist/browser-no-module.browser.cjs.js",
      },
    }),

    "src/index.js": js`
      let thing = "wow";

      if (typeof window !== "undefined") {
        thing = "something";
      }

      if (typeof document !== undefined) {
        thing += "other";
      }

      export default thing;
    `,
  });

  await build(tmpPath);
  expect(
    await getFiles(tmpPath, ["**/*", "!node_modules/**", "!pnpm-lock.yaml"])
  ).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/browser-no-module.browser.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    let thing = "wow";
    thing = "something";
    thing += "other";
    var src_default = thing;
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/browser-no-module.cjs.dev.js, dist/browser-no-module.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    let thing = "wow";
    if (typeof window !== "undefined") thing = "something";
    thing += "other";
    var src_default = thing;
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/browser-no-module.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./browser-no-module.cjs.prod.js");
    } else {
      module.exports = require("./browser-no-module.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ package.json ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    {"name":"browser-no-module","main":"dist/browser-no-module.cjs.js","browser":{"./dist/browser-no-module.cjs.js":"./dist/browser-no-module.browser.cjs.js"}}
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ src/index.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    let thing = "wow";

    if (typeof window !== "undefined") {
      thing = "something";
    }

    if (typeof document !== undefined) {
      thing += "other";
    }

    export default thing;
  `);
});

test("typescript", async () => {
  let dir = await testdir(typescriptFixture);

  await build(dir);

  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/another-thing.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export type SomeType = string;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { SomeType } from "./another-thing.js";
    export * from "./one-more-thing.js";
    import * as path from "path";
    export { path };
    declare let thing: SomeType;
    export default thing;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/one-more-thing.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    declare var obj: object;

    export { obj };
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    export { default } from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidHlwZXNjcmlwdC5janMuZC50cyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4vZGVjbGFyYXRpb25zL3NyYy9pbmRleC5kLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiJBQUFBIn0=

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript.cjs.dev.js, dist/typescript.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // \\0rolldown/runtime.js
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __copyProps = (to, from, except, desc) => {
    	if (from && typeof from === "object" || typeof from === "function") {
    		for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
    			desc = __getOwnPropDesc(from, key);
    			__defProp(to, key, {
    				get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
    				enumerable: !desc || desc.enumerable
    			});
    		}
    	}
    	return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
    	value: mod,
    	enumerable: true
    }) : target, mod));
    let path = require("path");
    path = __toESM(path);
    // src/one-more-thing.js
    let obj = {};
    // src/index.ts
    let thing = "something";
    exports.default = thing;
    exports.obj = obj;
    Object.defineProperty(exports, "path", {
    	enumerable: true,
    	get: function() {
    		return path;
    	}
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./typescript.cjs.prod.js");
    } else {
      module.exports = require("./typescript.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import * as path from "path";
    // src/one-more-thing.js
    let obj = {};
    // src/index.ts
    let thing = "something";
    export { thing as default, obj, path };

  `);
});

test("typescript with forced dts emit", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "typescript-force-dts-emit",
      main: "dist/typescript-force-dts-emit.cjs.js",
      module: "dist/typescript-force-dts-emit.esm.js",

      dependencies: {
        "@babel/runtime": "^7.8.7",
        "@reduxjs/toolkit": "^1.3.5",
      },

      devDependencies: {
        "@types/node": "^12.7.1",
        "@types/webpack-env": "^1.15.1",
        typescript: "^3.8.3",
      },
      preconstruct: { transpiler: "babel" },
    }),
    ".babelrc": JSON.stringify({
      presets: [
        require.resolve("@babel/preset-env"),
        require.resolve("@babel/preset-typescript"),
      ],
    }),
    node_modules: {
      kind: "symlink",
      path: repoNodeModules,
    },
    "tsconfig.json": `{
  "compilerOptions": {
    /* Basic Options */
    "target": "esnext" /* Specify ECMAScript target version: 'ES3' (default), 'ES5', 'ES2015', 'ES2016', 'ES2017', 'ES2018', 'ES2019' or 'ESNEXT'. */,
    "module": "commonjs" /* Specify module code generation: 'none', 'commonjs', 'amd', 'system', 'umd', 'es2015', or 'ESNext'. */,
    // "lib": [],                             /* Specify library files to be included in the compilation. */
    // "allowJs": true,                       /* Allow javascript files to be compiled. */
    // "checkJs": true,                       /* Report errors in .js files. */
    // "jsx": "preserve",                     /* Specify JSX code generation: 'preserve', 'react-native', or 'react'. */
    // "declaration": true,                   /* Generates corresponding '.d.ts' file. */
    // "declarationMap": true,                /* Generates a sourcemap for each corresponding '.d.ts' file. */
    // "sourceMap": true,                     /* Generates corresponding '.map' file. */
    // "outFile": "./",                       /* Concatenate and emit output to single file. */
    // "outDir": "./",                        /* Redirect output structure to the directory. */
    // "rootDir": "./",                       /* Specify the root directory of input files. Use to control the output directory structure with --outDir. */
    // "composite": true,                     /* Enable project compilation */
    // "incremental": true,                   /* Enable incremental compilation */
    // "tsBuildInfoFile": "./",               /* Specify file to store incremental compilation information */
    // "removeComments": true,                /* Do not emit comments to output. */
    // "noEmit": true,                        /* Do not emit outputs. */
    // "importHelpers": true,                 /* Import emit helpers from 'tslib'. */
    // "downlevelIteration": true,            /* Provide full support for iterables in 'for-of', spread, and destructuring when targeting 'ES5' or 'ES3'. */
    "isolatedModules": true,               /* Transpile each file as a separate module (similar to 'ts.transpileModule'). */

    /* Strict Type-Checking Options */
    "strict": true /* Enable all strict type-checking options. */,
    // "noImplicitAny": true,                 /* Raise error on expressions and declarations with an implied 'any' type. */
    // "strictNullChecks": true,              /* Enable strict null checks. */
    // "strictFunctionTypes": true,           /* Enable strict checking of function types. */
    // "strictBindCallApply": true,           /* Enable strict 'bind', 'call', and 'apply' methods on functions. */
    // "strictPropertyInitialization": true,  /* Enable strict checking of property initialization in classes. */
    // "noImplicitThis": true,                /* Raise error on 'this' expressions with an implied 'any' type. */
    // "alwaysStrict": true,                  /* Parse in strict mode and emit "use strict" for each source file. */

    /* Additional Checks */
    // "noUnusedLocals": true,                /* Report errors on unused locals. */
    // "noUnusedParameters": true,            /* Report errors on unused parameters. */
    // "noImplicitReturns": true,             /* Report error when not all code paths in function return a value. */
    // "noFallthroughCasesInSwitch": true,    /* Report errors for fallthrough cases in switch statement. */

    /* Module Resolution Options */
    // "moduleResolution": "node",            /* Specify module resolution strategy: 'node' (Node.js) or 'classic' (TypeScript pre-1.6). */
    // "baseUrl": "./",                       /* Base directory to resolve non-absolute module names. */
    // "paths": {},                           /* A series of entries which re-map imports to lookup locations relative to the 'baseUrl'. */
    // "rootDirs": [],                        /* List of root folders whose combined content represents the structure of the project at runtime. */
    // "typeRoots": [],                       /* List of folders to include type definitions from. */
    // "types": [],                           /* Type declaration files to be included in compilation. */
    // "allowSyntheticDefaultImports": true,  /* Allow default imports from modules with no default export. This does not affect code emit, just typechecking. */
    "esModuleInterop": true /* Enables emit interoperability between CommonJS and ES Modules via creation of namespace objects for all imports. Implies 'allowSyntheticDefaultImports'. */,
    // "preserveSymlinks": true,              /* Do not resolve the real path of symlinks. */

    /* Source Map Options */
    // "sourceRoot": "",                      /* Specify the location where debugger should locate TypeScript files instead of source locations. */
    // "mapRoot": "",                         /* Specify the location where debugger should locate map files instead of generated locations. */
    // "inlineSourceMap": true,               /* Emit a single file with source maps instead of having a separate file. */
    // "inlineSources": true,                 /* Emit the source alongside the sourcemaps within a single file; requires '--inlineSourceMap' or '--sourceMap' to be set. */

    /* Experimental Options */
    // "experimentalDecorators": true,        /* Enables experimental support for ES7 decorators. */
    // "emitDecoratorMetadata": true,         /* Enables experimental support for emitting type metadata for decorators. */
    "noEmit": true
  }
}
`,

    "src/create-store.ts": ts`
      // @ts-ignore (installed during test)
      import { configureStore, Action } from "@reduxjs/toolkit";
      import { ThunkAction } from "redux-thunk";
      import { rootReducer, RootState } from "./root-reducer";

      export type AppThunk = ThunkAction<void, RootState, unknown, Action<string>>;

      export function createStore() {
        return configureStore<RootState>({
          reducer: rootReducer,
        });
      }
    `,

    "src/index.ts": ts`
      export { createStore } from "./create-store";
      export type { AppThunk } from "./create-store";
      export type { RootState } from "./root-reducer";
    `,

    "src/root-reducer.ts": ts`
      // @ts-ignore (installed during test)
      import { combineReducers } from "@reduxjs/toolkit";

      export const rootReducer = combineReducers({
        /* blah blah blah */
      });

      export type RootState = ReturnType<typeof rootReducer>;
    `,
  });

  await build(tmpPath);

  expect(await getFiles(tmpPath, ["dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/create-store.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { Action } from "@reduxjs/toolkit";
    import { ThunkAction } from "redux-thunk";
    import { RootState } from "./root-reducer.js";
    export type AppThunk = ThunkAction<void, RootState, unknown, Action<string>>;
    export declare function createStore(): any;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { createStore } from "./create-store.js";
    export type { AppThunk } from "./create-store.js";
    export type { RootState } from "./root-reducer.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/root-reducer.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const rootReducer: any;
    export type RootState = ReturnType<typeof rootReducer>;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript-force-dts-emit.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidHlwZXNjcmlwdC1mb3JjZS1kdHMtZW1pdC5janMuZC50cyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4vZGVjbGFyYXRpb25zL3NyYy9pbmRleC5kLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiJBQUFBIn0=

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript-force-dts-emit.cjs.dev.js, dist/typescript-force-dts-emit.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let _reduxjs_toolkit = require("@reduxjs/toolkit");
    // src/root-reducer.ts
    var rootReducer = (0, _reduxjs_toolkit.combineReducers)({});
    // src/create-store.ts
    function createStore() {
    	return (0, _reduxjs_toolkit.configureStore)({ reducer: rootReducer });
    }
    exports.createStore = createStore;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript-force-dts-emit.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./typescript-force-dts-emit.cjs.prod.js");
    } else {
      module.exports = require("./typescript-force-dts-emit.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript-force-dts-emit.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { combineReducers, configureStore } from "@reduxjs/toolkit";
    // src/root-reducer.ts
    var rootReducer = combineReducers({});
    // src/create-store.ts
    function createStore() {
    	return configureStore({ reducer: rootReducer });
    }
    export { createStore };

  `);
});

test("package resolvable but not in deps", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "package-resolvable-but-not-in-deps",
      main: "dist/package-resolvable-but-not-in-deps.cjs.js",

      devDependencies: {
        react: "16.8.6",
      },
    }),

    "src/index.js": js`
      import React from "react";

      export default React.createContext("something");
    `,
  });
  try {
    await build(tmpPath);
  } catch (err) {
    expect(err.message).toMatchInlineSnapshot(
      `"🎁 package-resolvable-but-not-in-deps "react" is imported by "src/index.js" but the package is not specified in dependencies or peerDependencies"`
    );
    return;
  }
  assert.strictEqual(true, false);
});

test("package with exports resolvable", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "package-exports-resolvable-but-not-in-deps",
      main: "dist/package-exports-resolvable-but-not-in-deps.cjs.js",
      "umd:main": "dist/package-exports-resolvable-but-not-in-deps.umd.min.js",
      dependencies: {
        "@atomico/hooks": "0.0.0",
      },
      preconstruct: {
        umdName: "packageExportsResolvableButNotInDeps",
      },
    }),
    "node_modules/@atomico/hooks/package.json": JSON.stringify({
      name: "@atomico/hooks/use-slot",
      exports: {
        "./use-slot": "./something/use-slot.js",
      },
    }),
    "node_modules/@atomico/hooks/something/use-slot.js": js`
      export function useSlot(ref) {
        console.log(ref);
      }
    `,
    "src/index.js": js`
      import { useSlot } from "@atomico/hooks/use-slot";

      export default function useChildren(ref) {
        return useSlot(ref);
      }
    `,
  });

  await build(tmpPath);

  expect(
    await getFiles(tmpPath, [
      "dist/package-exports-resolvable-but-not-in-deps.umd.min.js",
    ])
  ).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/package-exports-resolvable-but-not-in-deps.umd.min.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";(function(e,t){typeof exports==\`object\`&&typeof module<\`u\`?module.exports=t():typeof define==\`function\`&&define.amd?define([],t):(e=typeof globalThis<\`u\`?globalThis:e||self,e.packageExportsResolvableButNotInDeps=t())})(this,function(){return function(e){return function(e){console.log(e)}(e)}});
    //# sourceMappingURL=package-exports-resolvable-but-not-in-deps.umd.min.js.map
  `);
});

test("entrypoint outside package directory", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "entrypoint-outside-pkg-dir",

      preconstruct: {
        packages: ["pkg-a"],
      },
    }),

    "some-file.js": js`
      export let something = true;
    `,

    "pkg-a/package.json": JSON.stringify({
      name: "@entrypoint-outside-pkg-dir/pkg-a",
      main: "dist/pkg-a.cjs.js",

      preconstruct: {
        entrypoints: ["../../some-file.js"],
      },
    }),
  });
  try {
    await build(tmpPath);
  } catch (err) {
    expect(err.message).toMatchInlineSnapshot(
      `"entrypoint source files must be inside of the src directory of a package but ../some-file.js is not"`
    );
    return;
  }
  assert.strictEqual(true, false);
});

test("module imported outside package directory", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "imports-outside-pkg-dir",

      preconstruct: {
        packages: ["pkg-a"],
      },
    }),

    "some-file.js": js`
      export let something = true;
    `,

    "pkg-a/package.json": JSON.stringify({
      name: "@imports-outside-pkg-dir/pkg-a",
      main: "dist/imports-outside-pkg-dir-pkg-a.cjs.js",
    }),

    "pkg-a/src/index.js": js`
      export { something } from "../../some-file";
    `,
  });
  try {
    await build(tmpPath);
  } catch (err) {
    expect(err.message).toMatchInlineSnapshot(
      `"🎁 @imports-outside-pkg-dir/pkg-a all relative imports in a package should only import modules inside of their package directory but "src/index.js" is importing "../../some-file""`
    );
    return;
  }
  assert.strictEqual(true, false);
});

test("using external @babel/runtime helpers", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "external-babel-runtime",
      main: "dist/external-babel-runtime.cjs.js",
      module: "dist/external-babel-runtime.esm.js",

      dependencies: {
        "@babel/runtime": "^7.0.0",
      },
      preconstruct: { transpiler: "babel" },
    }),
    ".babelrc": JSON.stringify({
      presets: [require.resolve("@babel/preset-env")],
      plugins: [require.resolve("@babel/plugin-transform-runtime")],
    }),
    "src/index.js": js`
      export default class Foo {}
    `,
  });

  await build(tmpPath);

  expect(
    await getFiles(tmpPath, ["**/*", "!node_modules/**", "!pnpm-lock.yaml"])
  ).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/external-babel-runtime.cjs.dev.js, dist/external-babel-runtime.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // \\0rolldown/runtime.js
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __copyProps = (to, from, except, desc) => {
    	if (from && typeof from === "object" || typeof from === "function") {
    		for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
    			desc = __getOwnPropDesc(from, key);
    			__defProp(to, key, {
    				get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
    				enumerable: !desc || desc.enumerable
    			});
    		}
    	}
    	return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
    	value: mod,
    	enumerable: true
    }) : target, mod));
    let _babel_runtime_helpers_createClass = require("@babel/runtime/helpers/createClass");
    let _babel_runtime_helpers_classCallCheck = require("@babel/runtime/helpers/classCallCheck");
    _babel_runtime_helpers_createClass = __toESM(_babel_runtime_helpers_createClass);
    _babel_runtime_helpers_classCallCheck = __toESM(_babel_runtime_helpers_classCallCheck);
    // src/index.js
    var Foo = /*#__PURE__*/ (0, _babel_runtime_helpers_createClass.default)(function Foo() {
    	(0, _babel_runtime_helpers_classCallCheck.default)(this, Foo);
    });
    exports.default = Foo;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/external-babel-runtime.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./external-babel-runtime.cjs.prod.js");
    } else {
      module.exports = require("./external-babel-runtime.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/external-babel-runtime.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import _createClass from "@babel/runtime/helpers/esm/createClass";
    import _classCallCheck from "@babel/runtime/helpers/esm/classCallCheck";
    // src/index.js
    var Foo = /*#__PURE__*/ _createClass(function Foo() {
    	_classCallCheck(this, Foo);
    });
    export { Foo as default };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ package.json ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    {"name":"external-babel-runtime","main":"dist/external-babel-runtime.cjs.js","module":"dist/external-babel-runtime.esm.js","dependencies":{"@babel/runtime":"^7.0.0"},"preconstruct":{"transpiler":"babel"}}
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ src/index.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export default class Foo {}
  `);
});

test("should lazily get globals", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "umd-unused-peer-dep",
      main: "dist/umd-unused-peer-dep.cjs.js",
      "umd:main": "dist/umd-unused-peer-dep.umd.min.js",

      preconstruct: {
        umdName: "validPackage",
      },

      peerDependencies: {
        react: "^16.11.0",
      },
    }),

    "src/index.js": js`
      export default "something";
    `,
  });

  setPromptInput((question, { name }, thing) => {
    console.log("called");
    throw new Error(
      `this should never be called: ${JSON.stringify({
        question,
        name,
        thing,
      })}`
    );
  });

  await build(tmpPath);

  expect(
    await getFiles(tmpPath, ["**/*.js", "!node_modules/**", "!pnpm-lock.yaml"])
  ).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/umd-unused-peer-dep.cjs.dev.js, dist/umd-unused-peer-dep.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    var src_default = "something";
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/umd-unused-peer-dep.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./umd-unused-peer-dep.cjs.prod.js");
    } else {
      module.exports = require("./umd-unused-peer-dep.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/umd-unused-peer-dep.umd.min.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";(function(e,t){typeof exports==\`object\`&&typeof module<\`u\`?module.exports=t():typeof define==\`function\`&&define.amd?define([],t):(e=typeof globalThis<\`u\`?globalThis:e||self,e.validPackage=t())})(this,function(){return\`something\`});
    //# sourceMappingURL=umd-unused-peer-dep.umd.min.js.map
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ src/index.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export default "something";
  `);
});

test("batches build errors", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "errors",
      main: "index.js",

      preconstruct: {
        packages: ["packages/*"],
      },

      workspaces: ["packages/*"],
    }),

    "packages/package-one/package.json": JSON.stringify({
      name: "@errors/package-one",
      main: "dist/errors-package-one.cjs.js",
      license: "MIT",
      private: true,
    }),

    "packages/package-two/package.json": JSON.stringify({
      name: "@errors/package-two",
      main: "dist/errors-package-two.cjs.js",
      license: "MIT",
      private: true,
    }),

    "packages/package-one/src/index.js": js`
      import "something";
      import "something-2";
    `,

    "packages/package-two/src/index.js": js`
      import "something";
      import "something-2";
    `,
  });
  let error;
  try {
    await build(tmpPath);
    throw new Error("should never happen");
  } catch (err) {
    error = err;
  }
  expect(error).toMatchInlineSnapshot(`
    [Error: 🎁 @errors/package-one "something-2" is imported by "src/index.js" but the package is not specified in dependencies or peerDependencies
    🎁 @errors/package-one "something" is imported by "src/index.js" but the package is not specified in dependencies or peerDependencies
    🎁 @errors/package-two "something-2" is imported by "src/index.js" but the package is not specified in dependencies or peerDependencies
    🎁 @errors/package-two "something" is imported by "src/index.js" but the package is not specified in dependencies or peerDependencies]
  `);
});

test("builds package using eval", async () => {
  let dir = await testdir({
    "package.json": basicPkgJson(),
    "src/index.js": js`
      export default function compute(arg) {
        return eval(arg);
      }
    `,
  });

  await build(dir);

  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    function compute(arg) {
    	return eval(arg);
    }
    Object.defineProperty(exports, "default", {
    	enumerable: true,
    	get: function() {
    		return compute;
    	}
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

  `);
});

test("builds umd with a dependency containing top-level this in ESM", async () => {
  let dir = await testdir({
    "package.json": basicPkgJson({
      umdName: "pkg",
      dependencies: {
        "with-top-level-this-in-esm": "*",
      },
    }),
    "src/index.js": js`
      export { default } from "with-top-level-this-in-esm";
    `,
    "node_modules/with-top-level-this-in-esm/package.json": JSON.stringify({
      name: "with-top-level-this-in-esm",
    }),
    "node_modules/with-top-level-this-in-esm/index.js": js`
      // output transpiled by TS with inlined tslib helper
      var __assign =
        (this && this.__assign) ||
        function () {
          __assign =
            Object.assign ||
            function (t) {
              for (var s, i = 1, n = arguments.length; i < n; i++) {
                s = arguments[i];
                for (var p in s)
                  if (Object.prototype.hasOwnProperty.call(s, p)) t[p] = s[p];
              }
              return t;
            };
          return __assign.apply(this, arguments);
        };
      var foo = { bar: 42 };
      export default __assign({}, foo);
    `,
  });

  await build(dir);

  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // \\0rolldown/runtime.js
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __copyProps = (to, from, except, desc) => {
    	if (from && typeof from === "object" || typeof from === "function") {
    		for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
    			desc = __getOwnPropDesc(from, key);
    			__defProp(to, key, {
    				get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
    				enumerable: !desc || desc.enumerable
    			});
    		}
    	}
    	return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
    	value: mod,
    	enumerable: true
    }) : target, mod));
    let with_top_level_this_in_esm = require("with-top-level-this-in-esm");
    with_top_level_this_in_esm = __toESM(with_top_level_this_in_esm);
    Object.defineProperty(exports, "default", {
    	enumerable: true,
    	get: function() {
    		return with_top_level_this_in_esm.default;
    	}
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.umd.min.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";(function(e,t){typeof exports==\`object\`&&typeof module<\`u\`?module.exports=t():typeof define==\`function\`&&define.amd?define([],t):(e=typeof globalThis<\`u\`?globalThis:e||self,e.pkg=t())})(this,function(){var e=function(){return(e=Object.assign||function(e){for(var t,n=1,r=arguments.length;n<r;n++)for(var i in t=arguments[n])Object.prototype.hasOwnProperty.call(t,i)&&(e[i]=t[i]);return e}).apply(this,arguments)};return e({},{bar:42})});
    //# sourceMappingURL=pkg.umd.min.js.map
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.umd.min.js.map ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    {"version":3,"file":"pkg.umd.min.js","names":["__assign","t","s","i","n","p"],"sources":["../node_modules/with-top-level-this-in-esm/index.js"],"sourcesContent":["// output transpiled by TS with inlined tslib helper\\nvar __assign =\\n  (this && this.__assign) ||\\n  function () {\\n    __assign =\\n      Object.assign ||\\n      function (t) {\\n        for (var s, i = 1, n = arguments.length; i < n; i++) {\\n          s = arguments[i];\\n          for (var p in s)\\n            if (Object.prototype.hasOwnProperty.call(s, p)) t[p] = s[p];\\n        }\\n        return t;\\n      };\\n    return __assign.apply(this, arguments);\\n  };\\nvar foo = { bar: 42 };\\nexport default __assign({}, foo);"],"ignoreList":[0],"mappings":"A,uNACA,IAAIA,EAEF,UAAY,CAWV,OAVAA,EACE,OAAO,QACP,SAAUC,EAAG,CACX,IAAK,IAAIC,EAAGC,EAAI,EAAGC,EAAI,UAAU,OAAQD,EAAIC,EAAGD,IAE9C,IAAK,IAAIE,IADTH,GAAI,UAAUC,GAER,OAAO,UAAU,eAAe,KAAKD,EAAGG,CAAC,IAAGJ,EAAEI,GAAKH,EAAEG,IAE7D,OAAOJ,CACT,EAAA,CACc,MAAM,KAAM,SAAS,CACvC,E,OAEaD,EAAS,CAAC,EAAG,CADhB,IAAK,EACW,C"}
  `);
});

test("fails for source files containing top-level this", async () => {
  let dir = await testdir({
    "package.json": basicPkgJson(),
    "src/index.js": js`
      export default this;
    `,
  });

  try {
    await build(dir);
  } catch (err) {
    expect(err.message).toMatchInlineSnapshot(`
      "🎁 pkg "src/index.js" used \`this\` keyword at the top level of an ES module. Fix this issue that has happened here:
      🎁 pkg
      🎁 pkg > 1 | export default this;
      🎁 pkg     |                ^
      🎁 pkg"
    `);
    return;
  }
  assert.strictEqual(true, false);
});

test(".d.ts", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
    }),
    "src/index.js": js`
      export const x = "hello";
    `,
    "src/index.d.ts": ts`
      export const x: string;
    `,
    node_modules: { kind: "symlink", path: repoNodeModules },
    "tsconfig.json": typescriptFixture["tsconfig.json"],
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export const x: string;
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLmNqcy5kLnRzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi9kZWNsYXJhdGlvbnMvc3JjL2luZGV4LmQudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEifQ==

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    const x = "hello";
    exports.x = x;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.js
    const x = "hello";
    export { x };

  `);
});

test("simple use client", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
    }),
    "src/index.js": js`
      export { A } from "./client";
    `,
    "src/client.js": js`
      "use client";
      export const A = "something";
      console.log("client");
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**"], stripHashes("client")))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-1c898ec32fa3518286bdf8b01d526c54.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    // src/client.js
    const A = "something";
    console.log("client");
    export { A };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-309cc5e233da5126cc473e58b428ae77.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./client-some-hash.cjs.prod.js");
    } else {
      module.exports = require("./client-some-hash.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-912f4459bb98f93f52f2c62e9d17df64.cjs.dev.js, dist/client-this-is-not-the-real-hash-912f4459bb98f93f52f2c62e9d17df64.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/client.js
    const A = "something";
    console.log("client");
    exports.A = A;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client = require("./client-some-hash.cjs.dev.js");
    Object.defineProperty(exports, "A", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client.A;
    	}
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client = require("./client-some-hash.cjs.prod.js");
    Object.defineProperty(exports, "A", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client.A;
    	}
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { A } from "./client-some-hash.esm.js";

  `);
});
test("use client", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
    }),
    "src/index.js": js`
      export { A } from "./client";
      export { C } from "./c";
      export { B } from "./b";
    `,
    "src/client.js": js`
      "use client";
      export const A = "something";
    `,
    "src/b.js": js`
      export const B = "b";
    `,
    "src/c.js": js`
      import { D } from "./d";
      export function C() {
        return D;
      }
    `,
    "src/d.js": js`
      "use client";
      export const D = "d";
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**"], stripHashes("client", "d")))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-223730c0e1ce2959f3e1ca6648a60aa4.cjs.dev.js, dist/client-this-is-not-the-real-hash-223730c0e1ce2959f3e1ca6648a60aa4.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/client.js
    const A = "something";
    exports.A = A;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-309cc5e233da5126cc473e58b428ae77.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./client-some-hash.cjs.prod.js");
    } else {
      module.exports = require("./client-some-hash.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-4f68b9ba768e42d442f2590d9aef2726.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    // src/client.js
    const A = "something";
    export { A };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/d-this-is-not-the-real-hash-276fffb118c51266ce12cf1e9d20f2d7.cjs.dev.js, dist/d-this-is-not-the-real-hash-276fffb118c51266ce12cf1e9d20f2d7.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/d.js
    const D = "d";
    exports.D = D;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/d-this-is-not-the-real-hash-a460f2ab5382ee37026b805be6840136.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    // src/d.js
    const D = "d";
    export { D };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/d-this-is-not-the-real-hash-fe4bc2a46f636c80b94c4fc4d054f67e.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./d-some-hash.cjs.prod.js");
    } else {
      module.exports = require("./d-some-hash.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client = require("./client-some-hash.cjs.dev.js");
    let __USE_CLIENT_IMPORT__1a1662e0__USE_CLIENT_IMPORT___d = require("./d-some-hash.cjs.dev.js");
    // src/c.js
    function C() {
    	return __USE_CLIENT_IMPORT__1a1662e0__USE_CLIENT_IMPORT___d.D;
    }
    // src/b.js
    const B = "b";
    Object.defineProperty(exports, "A", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client.A;
    	}
    });
    exports.B = B;
    exports.C = C;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client = require("./client-some-hash.cjs.prod.js");
    let __USE_CLIENT_IMPORT__1a1662e0__USE_CLIENT_IMPORT___d = require("./d-some-hash.cjs.prod.js");
    // src/c.js
    function C() {
    	return __USE_CLIENT_IMPORT__1a1662e0__USE_CLIENT_IMPORT___d.D;
    }
    // src/b.js
    const B = "b";
    Object.defineProperty(exports, "A", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client.A;
    	}
    });
    exports.B = B;
    exports.C = C;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { A } from "./client-some-hash.esm.js";
    import { D } from "./d-some-hash.esm.js";
    // src/c.js
    function C() {
    	return D;
    }
    // src/b.js
    const B = "b";
    export { A, B, C };

  `);
});

test("use client as entrypoint", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
    }),
    "src/index.js": js`
      "use client";
      export const a = true;
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    const a = true;
    exports.a = a;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    // src/index.js
    const a = true;
    export { a };

  `);
});

test("use client with typescript", async () => {
  const dir = await testdir({
    ...typescriptFixture,
    "src/index.ts": ts`
      export { A } from "./a";
      export { B } from "./b";
    `,
    "src/a.ts": ts`
      "use client";
      export const A = 1;
    `,
    "src/b.ts": ts`
      export const B = 2;
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**"], stripHashes("a")))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/a-this-is-not-the-real-hash-31df1da61df583d4d0394e050f45c88f.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./a-some-hash.cjs.prod.js");
    } else {
      module.exports = require("./a-some-hash.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/a-this-is-not-the-real-hash-a1cc737aeda4a268c8f842dfd3490326.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    // src/a.ts
    const A = 1;
    export { A };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/a-this-is-not-the-real-hash-d307489e610eda7142b8ecb9c3c3e4eb.cjs.dev.js, dist/a-this-is-not-the-real-hash-d307489e610eda7142b8ecb9c3c3e4eb.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/a.ts
    const A = 1;
    exports.A = A;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/a.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const A = 1;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/b.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const B = 2;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { A } from "./a.js";
    export { B } from "./b.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidHlwZXNjcmlwdC5janMuZC50cyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4vZGVjbGFyYXRpb25zL3NyYy9pbmRleC5kLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiJBQUFBIn0=

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__985ec87c__USE_CLIENT_IMPORT___a = require("./a-some-hash.cjs.dev.js");
    // src/b.ts
    const B = 2;
    Object.defineProperty(exports, "A", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__985ec87c__USE_CLIENT_IMPORT___a.A;
    	}
    });
    exports.B = B;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./typescript.cjs.prod.js");
    } else {
      module.exports = require("./typescript.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__985ec87c__USE_CLIENT_IMPORT___a = require("./a-some-hash.cjs.prod.js");
    // src/b.ts
    const B = 2;
    Object.defineProperty(exports, "A", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__985ec87c__USE_CLIENT_IMPORT___a.A;
    	}
    });
    exports.B = B;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { A } from "./a-some-hash.esm.js";
    // src/b.ts
    const B = 2;
    export { A, B };

  `);
});
test("use client as entrypoint with typescript", async () => {
  const dir = await testdir({
    node_modules: { kind: "symlink", path: repoNodeModules },
    "package.json": JSON.stringify({
      name: "typescript",
      main: "dist/typescript.cjs.js",
      module: "dist/typescript.esm.js",
      dependencies: {
        typescript: "^3.4.5",
      },
      preconstruct: {
        transpiler: "babel",
        entrypoints: ["index.ts", "another.ts"],
      },
    }),
    "another/package.json": JSON.stringify({
      main: "dist/typescript-another.cjs.js",
      module: "dist/typescript-another.esm.js",
    }),
    "tsconfig.json": JSON.stringify({
      compilerOptions: {
        target: "esnext",
        module: "commonjs",
        strict: true,
        esModuleInterop: true,
        noEmit: true,
      },
    }),
    ".babelrc": JSON.stringify({
      presets: [require.resolve("@babel/preset-typescript")],
    }),
    "src/index.ts": ts`
      "use client";
      export const A = 1;
    `,
    "src/another.ts": ts`
      import { A } from "./index";
      export function something() {
        console.log(A);
      }
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["{another/dist,dist}/**/*.{esm.js,d.ts}"]))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ another/dist/typescript-another.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "../../dist/declarations/src/another.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidHlwZXNjcmlwdC1hbm90aGVyLmNqcy5kLnRzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi4vLi4vZGlzdC9kZWNsYXJhdGlvbnMvc3JjL2Fub3RoZXIuZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ another/dist/typescript-another.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { A } from "../../dist/typescript.esm.js";
    // src/another.ts
    function something() {
    	console.log(A);
    }
    export { something };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/another.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare function something(): void;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const A = 1;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoidHlwZXNjcmlwdC5janMuZC50cyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4vZGVjbGFyYXRpb25zL3NyYy9pbmRleC5kLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiJBQUFBIn0=

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/typescript.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    // src/index.ts
    const A = 1;
    export { A };

  `);
});

test("no hoisting client only imports", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      dependencies: {
        "client-only": "latest",
      },
    }),
    "src/index.js": js`
      export * as x from "./client";
    `,
    "src/client.js": js`
      "use client";
      import "client-only";
      export const a = 1;
      export const b = 1;
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**.esm.js"], stripHashes("client")))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-563fe582f0544e8a8e839401ace73a09.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    import "client-only";
    // src/client.js
    const a = 1;
    const b = 1;
    export { a, b };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { a, b } from "./client-some-hash.esm.js";
    // \\0rolldown/runtime.js
    var __defProp = Object.defineProperty;
    var __exportAll = (all, flags) => {
    	let target = Object.setPrototypeOf({}, null);
    	for (var name in all) __defProp(target, name, {
    		get: all[name],
    		enumerable: true
    	});
    	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
    	return flags & 2 ? target : Object.preventExtensions(target);
    };
    // \\0boundary:src/client.js
    var client_exports = /* @__PURE__ */ __exportAll({
    	a: () => a,
    	b: () => b
    });
    export { client_exports as x };

  `);
});
test("cycle with use client", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      dependencies: {
        "client-only": "latest",
      },
    }),
    "src/index.js": js`
      import { client } from "./ui";
      import { another } from "./other";

      export async function thing() {
        return a;
      }

      export function other() {
        console.log(another, client);
      }
    `,
    "src/other.js": js`
      import "./index";

      export function another() {
        return c;
      }
    `,
    "src/ui.js": js`
      "use client";
      import "client-only";

      export function client() {
        console.log("a");
      }
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**.esm.js"], stripHashes("ui")))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { client } from "./ui-some-hash.esm.js";
    // src/other.js
    function another() {
    	return c;
    }
    // src/index.js
    async function thing() {
    	return a;
    }
    function other() {
    	console.log(another, client);
    }
    export { other, thing };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/ui-this-is-not-the-real-hash-ea623b779429b7b70ff3544a90acaab6.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    import "client-only";
    // src/ui.js
    function client() {
    	console.log("a");
    }
    export { client };

  `);
});
test("import use client self", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      dependencies: {
        "client-only": "latest",
      },
    }),
    "src/index.js": js`
      export { client } from "./ui";
    `,
    "src/ui.js": js`
      "use client";
      import "client-only";
      import * as self from "./ui";

      export function client() {
        console.log("a", self);
      }
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**.esm.js"], stripHashes("ui")))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { client } from "./ui-some-hash.esm.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/ui-this-is-not-the-real-hash-7d9199bce75e115fe3023c27c94009e9.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    import "client-only";
    // \\0rolldown/runtime.js
    var __defProp = Object.defineProperty;
    var __exportAll = (all, flags) => {
    	let target = Object.setPrototypeOf({}, null);
    	for (var name in all) __defProp(target, name, {
    		get: all[name],
    		enumerable: true
    	});
    	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
    	return flags & 2 ? target : Object.preventExtensions(target);
    };
    // src/ui.js
    var ui_exports = /* @__PURE__ */ __exportAll({ client: () => client });
    function client() {
    	console.log("a", ui_exports);
    }
    export { client };

  `);
});
test("import use client self as entrypoint", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      dependencies: {
        "client-only": "latest",
      },
    }),
    "src/index.js": js`
      "use client";
      import "client-only";
      import * as self from "./index";

      export function client() {
        console.log("a", self);
      }
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**.esm.js"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    import "client-only";
    // \\0rolldown/runtime.js
    var __defProp = Object.defineProperty;
    var __exportAll = (all, flags) => {
    	let target = Object.setPrototypeOf({}, null);
    	for (var name in all) __defProp(target, name, {
    		get: all[name],
    		enumerable: true
    	});
    	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
    	return flags & 2 ? target : Object.preventExtensions(target);
    };
    // src/index.js
    var src_exports = /* @__PURE__ */ __exportAll({ client: () => client });
    function client() {
    	console.log("a", src_exports);
    }
    export { client };

  `);
});

test("simple use client with comment above directive", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
    }),
    "src/index.js": js`
      export { A } from "./client";
    `,
    "src/client.js": js`
      /** blah */
      "use client";
      export const A = "something";
      console.log("client");
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**"], stripHashes("client")))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-309cc5e233da5126cc473e58b428ae77.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./client-some-hash.cjs.prod.js");
    } else {
      module.exports = require("./client-some-hash.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-5724433c64e6071ee23f7ac185c11ff3.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    // src/client.js
    /** blah */
    const A = "something";
    console.log("client");
    export { A };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-7e927d7f56f52d4a07b097ca295640cb.cjs.dev.js, dist/client-this-is-not-the-real-hash-7e927d7f56f52d4a07b097ca295640cb.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/client.js
    /** blah */
    const A = "something";
    console.log("client");
    exports.A = A;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client = require("./client-some-hash.cjs.dev.js");
    Object.defineProperty(exports, "A", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client.A;
    	}
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client = require("./client-some-hash.cjs.prod.js");
    Object.defineProperty(exports, "A", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client.A;
    	}
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { A } from "./client-some-hash.esm.js";

  `);
});

test("use server", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
    }),
    "src/index.js": js`
      export { doSomething } from "./server";
    `,
    "src/server.js": js`
      "use server";
      export function doSomething() {}
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**"], stripHashes("server")))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__5f11ad13__USE_CLIENT_IMPORT___server = require("./server-some-hash.cjs.dev.js");
    Object.defineProperty(exports, "doSomething", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__5f11ad13__USE_CLIENT_IMPORT___server.doSomething;
    	}
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__5f11ad13__USE_CLIENT_IMPORT___server = require("./server-some-hash.cjs.prod.js");
    Object.defineProperty(exports, "doSomething", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__5f11ad13__USE_CLIENT_IMPORT___server.doSomething;
    	}
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { doSomething } from "./server-some-hash.esm.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/server-this-is-not-the-real-hash-1b98c8c66bf78e18558709bddb49f6ef.cjs.dev.js, dist/server-this-is-not-the-real-hash-1b98c8c66bf78e18558709bddb49f6ef.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use server";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/server.js
    function doSomething() {}
    exports.doSomething = doSomething;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/server-this-is-not-the-real-hash-34e324ce28e64264c91eb4dde5fcf0c3.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use server";
    // src/server.js
    function doSomething() {}
    export { doSomething };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/server-this-is-not-the-real-hash-4c6b8ec0a8b072aff1b26a3ac24de144.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./server-some-hash.cjs.prod.js");
    } else {
      module.exports = require("./server-some-hash.cjs.dev.js");
    }

  `);
});
