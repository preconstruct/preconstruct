import path from "path";
import build from "../";
import {
  getDist,
  getFiles,
  js,
  repoNodeModules,
  stripHashes,
  testdir,
  ts,
  typescriptFixture,
} from "../../../test-utils";

test("package built by preconstruct", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "monorepo",
      preconstruct: {
        packages: ["packages/*"],
      },
    }),
    "packages/pkg/package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      devDependencies: {
        internal: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["internal"],
      },
    }),
    "packages/pkg/src/index.js": js`
      export { value } from "internal";
      export { other } from "internal/other";
    `,
    "node_modules/internal": {
      kind: "symlink",
      path: "packages/internal",
    },
    "packages/internal/package.json": JSON.stringify({
      name: "internal",
      main: "dist/internal.cjs.js",
      preconstruct: {
        entrypoints: ["index.js", "other.js"],
      },
    }),
    "packages/internal/other/package.json": JSON.stringify({
      main: "dist/internal-other.cjs.js",
    }),
    "packages/internal/src/index.js": js`
      export const value = "value";
    `,
    "packages/internal/src/other.js": js`
      export const other = "other";
    `,
  });
  await build(dir);
  expect(await getDist(path.join(dir, "packages/pkg"))).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const value = "value";

    const other = "other";

    exports.other = other;
    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const value = "value";

    const other = "other";

    export { other, value };

  `);
});

test("commonjs package", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      devDependencies: {
        lib: "1.0.0",
        "other-lib": "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib", "other-lib"],
      },
    }),
    "src/index.js": js`
      export { value } from "lib";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
    }),
    "node_modules/lib/index.js": js`
      if (process.env.NODE_ENV === "production") {
        module.exports = require("./prod");
      } else {
        module.exports = require("./dev");
      }
    `,
    "node_modules/lib/prod.js": js`
      exports.value = "prod";
    `,
    "node_modules/lib/dev.js": js`
      exports.value = [
        "dev",
        require("path").sep,
        require("other-lib").value,
        require("./data.json").value,
      ];
    `,
    "node_modules/lib/data.json": JSON.stringify({ value: "json" }),
    "node_modules/other-lib/package.json": JSON.stringify({
      name: "other-lib",
    }),
    "node_modules/other-lib/index.js": js`
      exports.value = "other";
    `,
  });
  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    var require$$0 = require('path');

    function _interopDefault (e) { return e && e.__esModule ? e : { 'default': e }; }

    var require$$0__default = /*#__PURE__*/_interopDefault(require$$0);

    function createCommonjsModule(fn, basedir, module) {
    	return module = {
    		path: basedir,
    		exports: {},
    		require: function (path, base) {
    			return commonjsRequire(path, (base === undefined || base === null) ? module.path : base);
    		}
    	}, fn(module, module.exports), module.exports;
    }

    function commonjsRequire () {
    	throw new Error('Dynamic requires are not currently supported by @rollup/plugin-commonjs');
    }

    var value$2 = "prod";

    var prod = {
    	value: value$2
    };

    var value$1 = "other";

    var otherLib = {
    	value: value$1
    };

    var require$$2 = {
    	value: "json"
    };

    var value = [
      "dev",
      require$$0__default["default"].sep,
      otherLib.value,
      require$$2.value,
    ];

    var dev = {
    	value: value
    };

    var lib = createCommonjsModule(function (module) {
    if (process.env.NODE_ENV === "production") {
      module.exports = prod;
    } else {
      module.exports = dev;
    }
    });

    exports.value = lib.value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    var require$$0 = require('path');

    function _interopDefault (e) { return e && e.__esModule ? e : { 'default': e }; }

    var require$$0__default = /*#__PURE__*/_interopDefault(require$$0);

    function createCommonjsModule(fn, basedir, module) {
    	return module = {
    		path: basedir,
    		exports: {},
    		require: function (path, base) {
    			return commonjsRequire(path, (base === undefined || base === null) ? module.path : base);
    		}
    	}, fn(module, module.exports), module.exports;
    }

    function commonjsRequire () {
    	throw new Error('Dynamic requires are not currently supported by @rollup/plugin-commonjs');
    }

    var value$1 = "prod";

    var prod = {
    	value: value$1
    };

    var value = "other";

    var otherLib = {
    	value: value
    };

    var require$$2 = {
    	value: "json"
    };

    [
      "dev",
      require$$0__default["default"].sep,
      otherLib.value,
      require$$2.value,
    ];

    var lib = createCommonjsModule(function (module) {
    {
      module.exports = prod;
    }
    });

    exports.value = lib.value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import require$$0 from 'path';

    function createCommonjsModule(fn, basedir, module) {
    	return module = {
    		path: basedir,
    		exports: {},
    		require: function (path, base) {
    			return commonjsRequire(path, (base === undefined || base === null) ? module.path : base);
    		}
    	}, fn(module, module.exports), module.exports;
    }

    function commonjsRequire () {
    	throw new Error('Dynamic requires are not currently supported by @rollup/plugin-commonjs');
    }

    var value$2 = "prod";

    var prod = {
    	value: value$2
    };

    var value$1 = "other";

    var otherLib = {
    	value: value$1
    };

    var require$$2 = {
    	value: "json"
    };

    var value = [
      "dev",
      require$$0.sep,
      otherLib.value,
      require$$2.value,
    ];

    var dev = {
    	value: value
    };

    var lib = createCommonjsModule(function (module) {
    if (process.env.NODE_ENV === "production") {
      module.exports = prod;
    } else {
      module.exports = dev;
    }
    });

    var value$3 = lib.value;
    export { value$3 as value };

  `);
});

test("package with exports and imports", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { value } from "lib";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
      exports: {
        import: "./index.mjs",
        require: "./this-does-not-exist.js",
      },
      imports: {
        "#value": "./value.mjs",
      },
    }),
    "node_modules/lib/index.mjs": js`
      export * from "#value";
    `,
    "node_modules/lib/value.mjs": js`
      export const value = 1;
    `,
  });
  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const value = 1;

    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const value = 1;

    export { value };

  `);
});

test("package containing top-level this in ESM", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { value } from "lib";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
      module: "index.js",
    }),
    "node_modules/lib/index.js": js`
      var __assign = (this && this.__assign) || Object.assign;
      export const value = __assign({ a: 1 }, { b: 2 });
    `,
  });
  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    var __assign = (undefined && undefined.__assign) || Object.assign;
    const value = __assign({ a: 1 }, { b: 2 });

    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    var __assign = (undefined && undefined.__assign) || Object.assign;
    const value = __assign({ a: 1 }, { b: 2 });

    export { value };

  `);
});

test("package with a browser field", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      browser: {
        "./dist/pkg.cjs.js": "./dist/pkg.browser.cjs.js",
        "./dist/pkg.esm.js": "./dist/pkg.browser.esm.js",
      },
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { platform } from "lib";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
      browser: {
        fs: false,
        "./node.js": "./browser.js",
      },
    }),
    "node_modules/lib/index.js": js`
      import fs from "fs";
      import { name } from "./node.js";
      export const platform = [name, fs];
    `,
    "node_modules/lib/node.js": js`
      export const name = "node";
    `,
    "node_modules/lib/browser.js": js`
      export const name = "browser";
    `,
  });
  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.browser.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    var fs = {};

    const name = "browser";

    const platform = [name, fs];

    exports.platform = platform;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.browser.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    var fs = {};

    const name = "browser";

    const platform = [name, fs];

    export { platform };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    var fs = require('fs');

    function _interopDefault (e) { return e && e.__esModule ? e : { 'default': e }; }

    var fs__default = /*#__PURE__*/_interopDefault(fs);

    const name = "node";

    const platform = [name, fs__default["default"]];

    exports.platform = platform;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import fs from 'fs';

    const name = "node";

    const platform = [name, fs];

    export { platform };

  `);
});

test("package with a browser field and imports conditions", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      exports: {
        ".": {
          types: "./dist/pkg.cjs.js",
          browser: {
            module: "./dist/pkg.browser.esm.js",
            default: "./dist/pkg.browser.cjs.js",
          },
          module: "./dist/pkg.esm.js",
          default: "./dist/pkg.cjs.js",
        },
        "./package.json": "./package.json",
      },
      imports: {
        "#own": {
          browser: "./src/browser.js",
          default: "./src/default.js",
        },
      },
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        exports: true,
        inlinedDependencies: ["lib"],
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          importsConditions: true,
        },
      },
    }),
    "src/index.js": js`
      export { own } from "#own";
      export { name } from "lib";
    `,
    "src/browser.js": js`
      export const own = "browser";
    `,
    "src/default.js": js`
      export const own = "default";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
      browser: {
        "./node.js": "./browser.js",
      },
    }),
    "node_modules/lib/index.js": js`
      export { name } from "./node.js";
    `,
    "node_modules/lib/node.js": js`
      export const name = "lib node";
    `,
    "node_modules/lib/browser.js": js`
      export const name = "lib browser";
    `,
  });
  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.browser.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const own = "browser";

    const name = "lib browser";

    exports.name = name;
    exports.own = own;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.browser.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const own = "browser";

    const name = "lib browser";

    export { name, own };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const own = "default";

    const name = "lib node";

    exports.name = name;
    exports.own = own;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const own = "default";

    const name = "lib node";

    export { name, own };

  `);
});

test("package using conditions in exports that the importing package builds for", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      exports: {
        ".": {
          types: "./dist/pkg.cjs.js",
          worker: {
            module: "./dist/pkg.worker.esm.js",
            default: "./dist/pkg.worker.cjs.js",
          },
          module: "./dist/pkg.esm.js",
          default: "./dist/pkg.cjs.js",
        },
        "./package.json": "./package.json",
      },
      imports: {
        "#own": {
          worker: "./src/worker.js",
          default: "./src/default.js",
        },
      },
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        exports: true,
        inlinedDependencies: ["lib"],
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          importsConditions: true,
        },
      },
    }),
    "src/index.js": js`
      export { own } from "#own";
      export { value } from "lib";
    `,
    "src/worker.js": js`
      export const own = "worker";
    `,
    "src/default.js": js`
      export const own = "default";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
      exports: {
        worker: "./worker.js",
        default: "./index.js",
      },
    }),
    "node_modules/lib/worker.js": js`
      export const value = "lib worker";
    `,
    "node_modules/lib/index.js": js`
      export const value = "lib default";
    `,
  });
  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const own = "default";

    const value = "lib default";

    exports.own = own;
    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const own = "default";

    const value = "lib default";

    export { own, value };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.worker.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const own = "worker";

    const value = "lib worker";

    exports.own = own;
    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.worker.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const own = "worker";

    const value = "lib worker";

    export { own, value };

  `);
});

test("imports conditions of a package built by preconstruct", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "monorepo",
      preconstruct: {
        packages: ["packages/*"],
        exports: true,
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          importsConditions: true,
        },
      },
    }),
    "packages/pkg/package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      exports: {
        ".": {
          types: "./dist/pkg.cjs.js",
          browser: {
            worker: {
              module: "./dist/pkg.browser.worker.esm.js",
              default: "./dist/pkg.browser.worker.cjs.js",
            },
            module: "./dist/pkg.browser.esm.js",
            default: "./dist/pkg.browser.cjs.js",
          },
          worker: {
            module: "./dist/pkg.worker.esm.js",
            default: "./dist/pkg.worker.cjs.js",
          },
          module: "./dist/pkg.esm.js",
          default: "./dist/pkg.cjs.js",
        },
        "./package.json": "./package.json",
      },
      imports: {
        // the other package uses the same specifier for something unrelated
        "#env": {
          browser: "./src/browser.js",
          default: "./src/default.js",
        },
      },
      devDependencies: {
        internal: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["internal"],
      },
    }),
    "packages/pkg/src/index.js": js`
      export { own } from "#env";
      export { value } from "internal";
    `,
    "packages/pkg/src/browser.js": js`
      export const own = "browser";
    `,
    "packages/pkg/src/default.js": js`
      export const own = "default";
    `,
    "node_modules/internal": {
      kind: "symlink",
      path: "packages/internal",
    },
    "packages/internal/package.json": JSON.stringify({
      name: "internal",
      private: true,
      main: "dist/internal.cjs.js",
      module: "dist/internal.esm.js",
      exports: {
        ".": {
          types: "./dist/internal.cjs.js",
          worker: {
            module: "./dist/internal.worker.esm.js",
            default: "./dist/internal.worker.cjs.js",
          },
          module: "./dist/internal.esm.js",
          default: "./dist/internal.cjs.js",
        },
        "./package.json": "./package.json",
      },
      imports: {
        "#env": {
          worker: "./src/worker.js",
          default: "./src/default.js",
        },
      },
    }),
    "packages/internal/src/index.js": js`
      export { value } from "#env";
    `,
    "packages/internal/src/worker.js": js`
      export const value = "internal worker";
    `,
    "packages/internal/src/default.js": js`
      export const value = "internal default";
    `,
  });
  await build(dir);
  expect(await getDist(path.join(dir, "packages/pkg"))).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.browser.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const own = "browser";

    const value = "internal default";

    exports.own = own;
    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.browser.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const own = "browser";

    const value = "internal default";

    export { own, value };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.browser.worker.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const own = "browser";

    const value = "internal worker";

    exports.own = own;
    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.browser.worker.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const own = "browser";

    const value = "internal worker";

    export { own, value };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const own = "default";

    const value = "internal default";

    exports.own = own;
    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const own = "default";

    const value = "internal default";

    export { own, value };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.worker.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const own = "default";

    const value = "internal worker";

    exports.own = own;
    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.worker.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const own = "default";

    const value = "internal worker";

    export { own, value };

  `);
});

test("imports conditions of a package that isn't built by preconstruct don't affect the build", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      exports: {
        ".": {
          types: "./dist/pkg.cjs.js",
          module: "./dist/pkg.esm.js",
          default: "./dist/pkg.cjs.js",
        },
        "./package.json": "./package.json",
      },
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        exports: true,
        inlinedDependencies: ["lib"],
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          importsConditions: true,
        },
      },
    }),
    "src/index.js": js`
      export { value } from "lib";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
      imports: {
        "#env": {
          worker: "./worker.js",
          default: "./default.js",
        },
      },
    }),
    "node_modules/lib/index.js": js`
      export { value } from "#env";
    `,
    "node_modules/lib/worker.js": js`
      export const value = "worker";
    `,
    "node_modules/lib/default.js": js`
      export const value = "default";
    `,
  });
  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const value = "default";

    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const value = "default";

    export { value };

  `);
});

test("package with use client", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { A } from "lib";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
    }),
    "node_modules/lib/index.js": js`
      export { A } from "./client";
    `,
    "node_modules/lib/client.js": js`
      "use client";
      export const A = "something";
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

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-58cd7e7ea387bdad7ade6e69ad459a33.cjs.dev.js, dist/client-this-is-not-the-real-hash-58cd7e7ea387bdad7ade6e69ad459a33.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use client';
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const A = "something";

    exports.A = A;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-b139dd137c1582a38e35a32f7605ab74.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use client';
    const A = "something";

    export { A };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    var client = require('./client-some-hash.cjs.dev.js');



    Object.defineProperty(exports, 'A', {
    	enumerable: true,
    	get: function () { return client.A; }
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    var client = require('./client-some-hash.cjs.prod.js');



    Object.defineProperty(exports, 'A', {
    	enumerable: true,
    	get: function () { return client.A; }
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { A } from './client-some-hash.esm.js';

  `);
});

test("along with a umd build", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      "umd:main": "dist/pkg.umd.min.js",
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        umdName: "pkg",
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { value } from "lib";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
    }),
    "node_modules/lib/index.js": js`
      export const value = 1;
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**/*.js"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const value = 1;

    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.umd.min.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    !function(e,o){"object"==typeof exports&&"undefined"!=typeof module?o(exports):"function"==typeof define&&define.amd?define(["exports"],o):o((e="undefined"!=typeof globalThis?globalThis:e||self).pkg={})}(this,(function(e){"use strict";e.value=1,Object.defineProperty(e,"__esModule",{value:!0})}));
    //# sourceMappingURL=pkg.umd.min.js.map

  `);
});

// inlining has to be an explicit choice for every package, even when a dependency of an inlined package could be resolved
// otherwise a new dependency of an inlined package could end up in the published code without anyone noticing
test("dependency of an inlined package that is not listed", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      devDependencies: {
        lib: "1.0.0",
        transitive: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { value } from "lib";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
      dependencies: {
        transitive: "1.0.0",
      },
    }),
    "node_modules/lib/index.js": js`
      export { value } from "transitive";
    `,
    "node_modules/transitive/package.json": JSON.stringify({
      name: "transitive",
    }),
    "node_modules/transitive/index.js": js`
      export const value = 1;
    `,
  });
  await expect(build(dir)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg "transitive" is imported by "node_modules/lib/index.js" but the package is not specified in dependencies or peerDependencies]`
  );
});

test("dependency of an inlined package that is listed", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      devDependencies: {
        lib: "1.0.0",
        transitive: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib", "transitive"],
      },
    }),
    "src/index.js": js`
      export { value } from "lib";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
      dependencies: {
        transitive: "1.0.0",
      },
    }),
    "node_modules/lib/index.js": js`
      export { value } from "transitive";
    `,
    "node_modules/transitive/package.json": JSON.stringify({
      name: "transitive",
    }),
    "node_modules/transitive/index.js": js`
      export const value = 1;
    `,
  });
  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const value = 1;

    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const value = 1;

    export { value };

  `);
});

test("dependency of an inlined package that is in dependencies", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      dependencies: {
        transitive: "1.0.0",
      },
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { value } from "lib";
      export { other } from "lib/other";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
      dependencies: {
        transitive: "1.0.0",
      },
    }),
    "node_modules/lib/index.js": js`
      export { value } from "transitive/something";
    `,
    "node_modules/lib/other.js": js`
      export const other = 1;
    `,
    "node_modules/transitive/package.json": JSON.stringify({
      name: "transitive",
    }),
    "node_modules/transitive/something.js": js`
      export const value = 1;
    `,
  });
  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    var something = require('transitive/something');

    const other = 1;

    Object.defineProperty(exports, 'value', {
    	enumerable: true,
    	get: function () { return something.value; }
    });
    exports.other = other;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { value } from 'transitive/something';

    const other = 1;

    export { other };

  `);
});

test("required dependency of an inlined package that is not listed", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { value } from "lib";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
    }),
    "node_modules/lib/index.js": js`
      exports.value = require("transitive").value;
    `,
    "node_modules/transitive/package.json": JSON.stringify({
      name: "transitive",
    }),
    "node_modules/transitive/index.js": js`
      exports.value = 1;
    `,
  });
  await expect(build(dir)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg "transitive" is imported by "node_modules/lib/index.js" but the package is not specified in dependencies or peerDependencies]`
  );
});

test("package imported by source files that is not listed", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      devDependencies: {
        lib: "1.0.0",
        "other-lib": "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { value } from "lib";
      export { other } from "other-lib";
    `,
    "node_modules/lib/package.json": JSON.stringify({
      name: "lib",
    }),
    "node_modules/lib/index.js": js`
      export const value = 1;
    `,
    "node_modules/other-lib/package.json": JSON.stringify({
      name: "other-lib",
    }),
    "node_modules/other-lib/index.js": js`
      export const other = 1;
    `,
  });
  await expect(build(dir)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg "other-lib" is imported by "src/index.js" but the package is not specified in dependencies or peerDependencies]`
  );
});

test("package inside of the directory of the importing package that is not listed", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      devDependencies: {
        internal: "1.0.0",
        lib: "1.0.0",
      },
      preconstruct: {
        packages: [".", "packages/*"],
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { value } from "internal";
    `,
    "packages/internal/package.json": JSON.stringify({
      name: "internal",
      main: "dist/internal.cjs.js",
    }),
    "packages/internal/src/index.js": js`
      export const value = 1;
    `,
  });
  await expect(build(dir)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg "internal" is imported by "src/index.js" but the package is not specified in dependencies or peerDependencies]`
  );
});

test("relative import of a node_modules directory in source files", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { value } from "./node_modules/vendored/index.js";
    `,
    "src/node_modules/vendored/index.js": js`
      export const value = 1;
    `,
  });
  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const value = 1;

    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    const value = 1;

    export { value };

  `);
});

test("package that is not installed", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export { value } from "lib/something";
    `,
  });
  await expect(build(dir)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg "lib/something" is imported by "src/index.js" but it could not be resolved, make sure that "lib" is installed and that "lib/something" is one of its entrypoints]`
  );
});

test("relative import of an inlined package", async () => {
  const dir = await testdir({
    "package.json": JSON.stringify({
      name: "monorepo",
      preconstruct: {
        packages: ["packages/*"],
      },
    }),
    "packages/pkg/package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      devDependencies: {
        internal: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["internal"],
      },
    }),
    "packages/pkg/src/index.js": js`
      export { value } from "../../internal/src/index";
    `,
    "node_modules/internal": {
      kind: "symlink",
      path: "packages/internal",
    },
    "packages/internal/package.json": JSON.stringify({
      name: "internal",
      private: true,
      main: "dist/internal.cjs.js",
    }),
    "packages/internal/src/index.js": js`
      export const value = 1;
    `,
  });
  await expect(build(dir)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg all relative imports in a package should only import modules inside of their package directory but "src/index.js" is importing "../../internal/src/index"]`
  );
});

const typescriptMonorepo = {
  "package.json": JSON.stringify({
    name: "monorepo",
    preconstruct: {
      packages: ["packages/*"],
    },
  }),
  "babel.config.json": JSON.stringify({
    presets: [require.resolve("@babel/preset-typescript")],
  }),
  "tsconfig.json": typescriptFixture["tsconfig.json"],
  "node_modules/typescript": {
    kind: "symlink",
    path: path.join(repoNodeModules, "typescript"),
  },
  "packages/pkg/package.json": JSON.stringify({
    name: "pkg",
    main: "dist/pkg.cjs.js",
    devDependencies: {
      internal: "1.0.0",
    },
    preconstruct: {
      inlinedDependencies: ["internal"],
    },
  }),
  // the directory starts with the path of the other package to check that it isn't treated as a part of it
  "node_modules/internal": {
    kind: "symlink",
    path: "packages/pkg-internal",
  },
  "packages/pkg-internal/package.json": JSON.stringify({
    name: "internal",
    private: true,
    main: "dist/internal.cjs.js",
    types: "src/index.ts",
  }),
  "packages/pkg-internal/src/index.ts": ts`
    import type { Transitive } from "transitive";
    export interface Value {
      value: number;
    }
    export const getValue = (): Value => ({ value: 1 });
    export const getTransitive = (): Transitive => ({ transitive: 1 });
  `,
  "node_modules/transitive/package.json": JSON.stringify({
    name: "transitive",
    types: "index.d.ts",
  }),
  "node_modules/transitive/index.d.ts": ts`
    export interface Transitive {
      transitive: number;
    }
  `,
} as const;

test("typescript without exposing types of an inlined package", async () => {
  const dir = await testdir({
    ...typescriptMonorepo,
    "packages/pkg/src/index.ts": ts`
      import { getValue } from "internal";
      export const value: number = getValue().value;
    `,
  });
  await build(dir);
  expect(await getDist(path.join(dir, "packages/pkg"))).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const value: number;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLmNqcy5kLnRzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi9kZWNsYXJhdGlvbnMvc3JjL2luZGV4LmQudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEifQ==

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.dev.js, dist/pkg.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    const getValue = () => ({
      value: 1
    });

    const value = getValue().value;

    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg.cjs.prod.js");
    } else {
      module.exports = require("./pkg.cjs.dev.js");
    }

  `);
});

test("typescript re-exporting an inlined package", async () => {
  const dir = await testdir({
    ...typescriptMonorepo,
    "packages/pkg/src/index.ts": ts`
      export { getValue } from "internal";
    `,
  });
  await expect(build(dir)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg the declarations for "src/index.ts" reference "internal" but types from packages in preconstruct.inlinedDependencies aren't inlined so they can't be used in the public types of a package]`
  );
});

test("typescript with an inferred type from an inlined package", async () => {
  const dir = await testdir({
    ...typescriptMonorepo,
    "packages/pkg/src/index.ts": ts`
      import { getValue } from "internal";
      export const get = () => getValue();
    `,
  });
  await expect(build(dir)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg the declarations for "src/index.ts" reference "internal" but types from packages in preconstruct.inlinedDependencies aren't inlined so they can't be used in the public types of a package]`
  );
});

test("typescript with an inferred type from a dependency of an inlined package", async () => {
  const dir = await testdir({
    ...typescriptMonorepo,
    "packages/pkg/src/index.ts": ts`
      import { getTransitive } from "internal";
      export const get = () => getTransitive();
    `,
  });
  await expect(build(dir)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg the declarations for "src/index.ts" reference "transitive" but the package is not specified in dependencies or peerDependencies so it won't be installed by consumers]`
  );
});

test("typescript with an augmentation of an inlined package", async () => {
  const dir = await testdir({
    ...typescriptMonorepo,
    "packages/pkg/src/index.ts": ts`
      declare module "internal" {
        interface Value {
          other: string;
        }
      }
      export const value = 1;
    `,
  });
  await expect(build(dir)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg the declarations for "src/index.ts" reference "internal" but types from packages in preconstruct.inlinedDependencies aren't inlined so they can't be used in the public types of a package]`
  );
});
