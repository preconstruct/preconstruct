import assert from "node:assert/strict";
import build from "../";
import path from "path";
import fs from "fs-extra";
import {
  initBasic,
  getPkg,
  testdir,
  js,
  getDist,
  repoNodeModules,
  basicPkgJson,
  getFiles,
  ts,
  stripHashes,
  fixtures,
  setPromptInput,
} from "../../../test-utils";
import spawn from "spawndamnit";

let unsafeRequire = require;

test("monorepo", async () => {
  let tmpPath = await testdir(fixtures.monorepo);
  await initBasic(tmpPath);
  await build(tmpPath);
  let packageOnePath = path.join(tmpPath, "packages", "package-one");
  expect(await getFiles(packageOnePath, ["dist/*"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-one.cjs.dev.js, dist/some-scope-package-one.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // packages/package-one/src/index.js
    var src_default = 1;
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-one.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./some-scope-package-one.cjs.prod.js");
    } else {
      module.exports = require("./some-scope-package-one.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-one.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // packages/package-one/src/index.js
    var src_default = 1;
    export { src_default as default };

  `);
  assert.strictEqual(unsafeRequire(packageOnePath).default, 1);

  let packageTwoPath = path.join(tmpPath, "packages", "package-two");
  expect(await getFiles(packageTwoPath, ["dist/*"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-two.cjs.dev.js, dist/some-scope-package-two.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // packages/package-two/src/index.js
    var src_default = 2;
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-two.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./some-scope-package-two.cjs.prod.js");
    } else {
      module.exports = require("./some-scope-package-two.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-two.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // packages/package-two/src/index.js
    var src_default = 2;
    export { src_default as default };

  `);
  assert.strictEqual(unsafeRequire(packageTwoPath).default, 2);
});

test("no module", async () => {
  let tmpPath = await testdir(fixtures.noModule);

  await build(tmpPath);

  expect(await getFiles(tmpPath, ["dist/*"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/no-module.cjs.dev.js, dist/no-module.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    var src_default = "this does not have a module build";
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/no-module.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./no-module.cjs.prod.js");
    } else {
      module.exports = require("./no-module.cjs.dev.js");
    }

  `);

  assert.strictEqual(
    unsafeRequire(tmpPath).default,
    "this does not have a module build"
  );
});

test("clears dist folder", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "already-has-things-in-dist",
      main: "dist/already-has-things-in-dist.cjs.js",
    }),
    "src/index.js": js`
      export default "something";
    `,
    "dist/something.js": js`
      throw new Error("why are you seeing this?");
    `,
  });

  await build(dir);

  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/already-has-things-in-dist.cjs.dev.js, dist/already-has-things-in-dist.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    var src_default = "something";
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/already-has-things-in-dist.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./already-has-things-in-dist.cjs.prod.js");
    } else {
      module.exports = require("./already-has-things-in-dist.cjs.dev.js");
    }

  `);
});

test("flow", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "flow",
      main: "dist/flow.cjs.js",
      module: "dist/flow.esm.js",
      preconstruct: { transpiler: "babel" },
    }),
    "babel.config.json": JSON.stringify({
      presets: [require.resolve("@babel/preset-flow")],
    }),

    "src/a.js": js`
      export default "wow";
    `,

    "src/index.js": js`
      // @flow

      export function doSomething(arg: string): string {
        return "something" + arg;
      }

      export { default as something } from "./a";
    `,
  });

  await build(tmpPath);

  expect(await getFiles(tmpPath, ["dist/*"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/flow.cjs.dev.js, dist/flow.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/a.js
    var a_default = "wow";
    // src/index.js
    function doSomething(arg) {
    	return "something" + arg;
    }
    exports.doSomething = doSomething;
    exports.something = a_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/flow.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./flow.cjs.prod.js");
    } else {
      module.exports = require("./flow.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/flow.cjs.js.flow ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // @flow
    export * from "../src/index.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/flow.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/a.js
    var a_default = "wow";
    // src/index.js
    function doSomething(arg) {
    	return "something" + arg;
    }
    export { doSomething, a_default as something };

  `);
});

test("flow", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "flow-export-default",
      main: "dist/flow-export-default.cjs.js",
      module: "dist/flow-export-default.esm.js",
      preconstruct: { transpiler: "babel" },
    }),
    "babel.config.json": JSON.stringify({
      presets: [require.resolve("@babel/preset-flow")],
    }),
    "src/index.js": js`
      // @flow

      export function doSomething(arg: string): string {
        return "something" + arg;
      }

      export default "wow";
    `,
  });

  await build(tmpPath);

  expect(await getFiles(tmpPath, ["dist/*"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/flow-export-default.cjs.dev.js, dist/flow-export-default.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    function doSomething(arg) {
    	return "something" + arg;
    }
    var src_default = "wow";
    exports.default = src_default;
    exports.doSomething = doSomething;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/flow-export-default.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./flow-export-default.cjs.prod.js");
    } else {
      module.exports = require("./flow-export-default.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/flow-export-default.cjs.js.flow ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // @flow
    export * from "../src/index.js";
    export { default } from "../src/index.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/flow-export-default.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.js
    function doSomething(arg) {
    	return "something" + arg;
    }
    var src_default = "wow";
    export { src_default as default, doSomething };

  `);
});

test("prod checks", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "prod-checks",
      main: "dist/prod-checks.cjs.js",
      license: "MIT",
      private: true,
    }),

    "src/index.js": js`
      export function thing() {
        if (process.env.NODE_ENV !== "production") {
          return "not prod";
        }
        return "prod";
      }
    `,
  });

  await build(tmpPath);

  expect(await getFiles(tmpPath, ["dist/*"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/prod-checks.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    function thing() {
    	if (process.env.NODE_ENV !== "production") return "not prod";
    	return "prod";
    }
    exports.thing = thing;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/prod-checks.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./prod-checks.cjs.prod.js");
    } else {
      module.exports = require("./prod-checks.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/prod-checks.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    function thing() {
    	return "prod";
    }
    exports.thing = thing;

  `);
});

// TODO: make it faster so this isn't required
jest.setTimeout(20000);

test("umd with dep on other module", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "umd-with-dep",
      main: "dist/umd-with-dep.cjs.js",
      "umd:main": "dist/umd-with-dep.umd.min.js",

      preconstruct: {
        umdName: "umdWithDep",
      },

      peerDependencies: {
        react: "^16.6.3",
      },

      devDependencies: {
        react: "^16.6.3",
      },
    }),
    node_modules: {
      kind: "symlink",
      path: repoNodeModules,
    },
    "src/index.js": js`
      import { createElement } from "react";

      createElement("div", null);
    `,
  });

  setPromptInput(async (question) => {
    if (question === `What should the umdName of react be?`) {
      return "React";
    }
    throw new Error("unexpected question: " + question);
  });

  await build(tmpPath);

  expect(await getFiles(tmpPath, ["dist/*"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/umd-with-dep.cjs.dev.js, dist/umd-with-dep.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    (0, require("react").createElement)("div", null);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/umd-with-dep.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./umd-with-dep.cjs.prod.js");
    } else {
      module.exports = require("./umd-with-dep.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/umd-with-dep.umd.min.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";(function(e,t){typeof exports==\`object\`&&typeof module<\`u\`?t(require("react")):typeof define==\`function\`&&define.amd?define([\`react\`],t):(e=typeof globalThis<\`u\`?globalThis:e||self,t(e.React))})(this,function(e){(0,e.createElement)(\`div\`,null)});
    //# sourceMappingURL=umd-with-dep.umd.min.js.map
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/umd-with-dep.umd.min.js.map ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    {"version":3,"file":"umd-with-dep.umd.min.js","names":["createElement"],"sources":["../src/index.js"],"sourcesContent":["import { createElement } from \\"react\\";\\n\\ncreateElement(\\"div\\", null);"],"mappings":"A,kOAEAA,EAAAA,EAAAA,cAAAA,CAAc,MAAO,IAAI,C"}
  `);
  expect(await getPkg(tmpPath)).toMatchInlineSnapshot(`
    {
      "devDependencies": {
        "react": "^16.6.3",
      },
      "main": "dist/umd-with-dep.cjs.js",
      "name": "umd-with-dep",
      "peerDependencies": {
        "react": "^16.6.3",
      },
      "preconstruct": {
        "globals": {
          "react": "React",
        },
        "umdName": "umdWithDep",
      },
      "umd:main": "dist/umd-with-dep.umd.min.js",
    }
  `);
});

test("monorepo umd with dep on other module", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "monorepo-umd-with-dep",
      main: "index.js",
      workspaces: ["packages/*"],

      preconstruct: {
        packages: ["packages/*"],

        globals: {
          react: "React",
        },
      },
    }),
    "node_modules/@some-scope/package-one-umd-with-dep": {
      kind: "symlink",
      path: "packages/package-one",
    },
    "packages/package-four/package.json": JSON.stringify({
      name: "@some-scope/package-four-umd-with-dep",
      main: "dist/some-scope-package-four-umd-with-dep.cjs.js",
      "umd:main": "dist/some-scope-package-four-umd-with-dep.umd.min.js",

      preconstruct: {
        umdName: "packageFour",
      },

      dependencies: {
        "@some-scope/package-one-umd-with-dep": "1.0.0",
      },

      peerDependencies: {
        react: "^16.6.3",
      },
    }),

    "packages/package-one/package.json": JSON.stringify({
      name: "@some-scope/package-one-umd-with-dep",
      main: "dist/some-scope-package-one-umd-with-dep.cjs.js",
      "umd:main": "dist/some-scope-package-one-umd-with-dep.umd.min.js",

      preconstruct: {
        umdName: "packageOne",
      },

      peerDependencies: {
        react: "^16.6.3",
      },

      devDependencies: {
        react: "^16.6.3",
      },
    }),

    "packages/package-three/package.json": JSON.stringify({
      name: "@some-scope/package-three-umd-with-dep",
      main: "dist/some-scope-package-three-umd-with-dep.cjs.js",
      "umd:main": "dist/some-scope-package-three-umd-with-dep.umd.min.js",

      preconstruct: {
        umdName: "packageThree",
      },

      peerDependencies: {
        "@some-scope/package-one-umd-with-dep": "1.0.0",
      },

      devDependencies: {
        "@some-scope/package-one-umd-with-dep": "1.0.0",
      },
    }),

    "packages/package-two/package.json": JSON.stringify({
      name: "@some-scope/package-two-umd-with-dep",
      main: "dist/some-scope-package-two-umd-with-dep.cjs.js",
      "umd:main": "dist/some-scope-package-two-umd-with-dep.umd.min.js",

      preconstruct: {
        umdName: "packageTwo",
      },

      peerDependencies: {
        react: "^16.6.3",
      },

      devDependencies: {
        react: "^16.6.3",
      },
    }),

    "packages/package-four/src/index.js": js`
      import "@some-scope/package-one-umd-with-dep";
    `,

    "packages/package-one/src/index.js": js`
      import { createElement } from "react";

      createElement("div", null);
    `,

    "packages/package-three/src/index.js": js`
      import "@some-scope/package-one-umd-with-dep";
    `,

    "packages/package-two/src/index.js": js`
      import { createElement } from "react";

      createElement("h1", null);
    `,
  });
  let asked = false;
  setPromptInput(async (question) => {
    if (asked) {
      throw new Error("only one prompt should happen: " + question);
    }
    if (question === `What should the umdName of react be?`) {
      asked = true;
      return "React";
    }
    throw new Error("unexpected question: " + question);
  });
  await build(tmpPath);

  expect(
    await getFiles(path.join(tmpPath, "packages", "package-one"), ["dist/*"])
  ).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-one-umd-with-dep.cjs.dev.js, dist/some-scope-package-one-umd-with-dep.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // packages/package-one/src/index.js
    (0, require("react").createElement)("div", null);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-one-umd-with-dep.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./some-scope-package-one-umd-with-dep.cjs.prod.js");
    } else {
      module.exports = require("./some-scope-package-one-umd-with-dep.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-one-umd-with-dep.umd.min.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";(function(e,t){typeof exports==\`object\`&&typeof module<\`u\`?t(require("react")):typeof define==\`function\`&&define.amd?define([\`react\`],t):(e=typeof globalThis<\`u\`?globalThis:e||self,t(e.React))})(this,function(e){(0,e.createElement)(\`div\`,null)});
    //# sourceMappingURL=some-scope-package-one-umd-with-dep.umd.min.js.map
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-one-umd-with-dep.umd.min.js.map ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    {"version":3,"file":"some-scope-package-one-umd-with-dep.umd.min.js","names":["createElement"],"sources":["../src/index.js"],"sourcesContent":["import { createElement } from \\"react\\";\\n\\ncreateElement(\\"div\\", null);"],"mappings":"A,kOAEAA,EAAAA,EAAAA,cAAAA,CAAc,MAAO,IAAI,C"}
  `);
  expect(
    await getFiles(path.join(tmpPath, "packages", "package-two"), ["dist/*"])
  ).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-two-umd-with-dep.cjs.dev.js, dist/some-scope-package-two-umd-with-dep.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // packages/package-two/src/index.js
    (0, require("react").createElement)("h1", null);

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-two-umd-with-dep.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./some-scope-package-two-umd-with-dep.cjs.prod.js");
    } else {
      module.exports = require("./some-scope-package-two-umd-with-dep.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-two-umd-with-dep.umd.min.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";(function(e,t){typeof exports==\`object\`&&typeof module<\`u\`?t(require("react")):typeof define==\`function\`&&define.amd?define([\`react\`],t):(e=typeof globalThis<\`u\`?globalThis:e||self,t(e.React))})(this,function(e){(0,e.createElement)(\`h1\`,null)});
    //# sourceMappingURL=some-scope-package-two-umd-with-dep.umd.min.js.map
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-two-umd-with-dep.umd.min.js.map ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    {"version":3,"file":"some-scope-package-two-umd-with-dep.umd.min.js","names":["createElement"],"sources":["../src/index.js"],"sourcesContent":["import { createElement } from \\"react\\";\\n\\ncreateElement(\\"h1\\", null);"],"mappings":"A,kOAEAA,EAAAA,EAAAA,cAAAA,CAAc,KAAM,IAAI,C"}
  `);
  expect(
    await getFiles(path.join(tmpPath, "packages", "package-three"), ["dist/*"])
  ).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-three-umd-with-dep.cjs.dev.js, dist/some-scope-package-three-umd-with-dep.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    require("@some-scope/package-one-umd-with-dep");

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-three-umd-with-dep.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./some-scope-package-three-umd-with-dep.cjs.prod.js");
    } else {
      module.exports = require("./some-scope-package-three-umd-with-dep.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-three-umd-with-dep.umd.min.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";(function(e,t){typeof exports==\`object\`&&typeof module<\`u\`?t(require("@some-scope/package-one-umd-with-dep")):typeof define==\`function\`&&define.amd?define([\`@some-scope/package-one-umd-with-dep\`],t):(e=typeof globalThis<\`u\`?globalThis:e||self,t(e.packageOne))})(this,function(e){});
  `);
  expect(
    await getFiles(path.join(tmpPath, "packages", "package-four"), ["dist/*"])
  ).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-four-umd-with-dep.cjs.dev.js, dist/some-scope-package-four-umd-with-dep.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    require("@some-scope/package-one-umd-with-dep");

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-four-umd-with-dep.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./some-scope-package-four-umd-with-dep.cjs.prod.js");
    } else {
      module.exports = require("./some-scope-package-four-umd-with-dep.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-four-umd-with-dep.umd.min.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";(function(e,t){typeof exports==\`object\`&&typeof module<\`u\`?t(require("react")):typeof define==\`function\`&&define.amd?define([\`react\`],t):(e=typeof globalThis<\`u\`?globalThis:e||self,t(e.React))})(this,function(e){(0,e.createElement)(\`div\`,null)});
    //# sourceMappingURL=some-scope-package-four-umd-with-dep.umd.min.js.map
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-four-umd-with-dep.umd.min.js.map ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    {"version":3,"file":"some-scope-package-four-umd-with-dep.umd.min.js","names":["createElement"],"sources":["../../package-one/src/index.js"],"sourcesContent":["import { createElement } from \\"react\\";\\n\\ncreateElement(\\"div\\", null);"],"mappings":"A,kOAEAA,EAAAA,EAAAA,cAAAA,CAAc,MAAO,IAAI,C"}
  `);

  expect(await getPkg(path.join(tmpPath, "packages", "package-one")))
    .toMatchInlineSnapshot(`
    {
      "devDependencies": {
        "react": "^16.6.3",
      },
      "main": "dist/some-scope-package-one-umd-with-dep.cjs.js",
      "name": "@some-scope/package-one-umd-with-dep",
      "peerDependencies": {
        "react": "^16.6.3",
      },
      "preconstruct": {
        "umdName": "packageOne",
      },
      "umd:main": "dist/some-scope-package-one-umd-with-dep.umd.min.js",
    }
  `);

  expect(await getPkg(path.join(tmpPath, "packages", "package-two")))
    .toMatchInlineSnapshot(`
    {
      "devDependencies": {
        "react": "^16.6.3",
      },
      "main": "dist/some-scope-package-two-umd-with-dep.cjs.js",
      "name": "@some-scope/package-two-umd-with-dep",
      "peerDependencies": {
        "react": "^16.6.3",
      },
      "preconstruct": {
        "umdName": "packageTwo",
      },
      "umd:main": "dist/some-scope-package-two-umd-with-dep.umd.min.js",
    }
  `);

  expect(await getPkg(tmpPath)).toMatchInlineSnapshot(`
    {
      "main": "index.js",
      "name": "monorepo-umd-with-dep",
      "preconstruct": {
        "globals": {
          "react": "React",
        },
        "packages": [
          "packages/*",
        ],
      },
      "workspaces": [
        "packages/*",
      ],
    }
  `);
});

test("monorepo umd with dep on multi-entrypoint module subpath", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "monorepo-umd-subpath-alias",
      main: "index.js",
      workspaces: ["packages/*"],

      preconstruct: {
        packages: ["packages/*"],
      },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      "umd:main": "dist/pkg-a.umd.min.js",

      preconstruct: {
        umdName: "pkgA",
      },

      dependencies: {
        "pkg-b": "1.0.0",
      },
    }),
    "packages/pkg-a/src/index.js": js`
      import thing from "pkg-b/stuff";

      export default thing;
    `,
    "packages/pkg-b/package.json": JSON.stringify({
      name: "pkg-b",
      main: "dist/pkg-b.cjs.js",
      module: "dist/pkg-b.esm.js",

      preconstruct: {
        entrypoints: ["index.js", "stuff.js"],
      },
    }),
    "packages/pkg-b/stuff/package.json": JSON.stringify({
      main: "dist/pkg-b-stuff.cjs.js",
      module: "dist/pkg-b-stuff.esm.js",
    }),
    "packages/pkg-b/src/index.js": js`
      export default "wrong entrypoint";
    `,
    "packages/pkg-b/src/stuff.js": js`
      export default "right entrypoint";
    `,
    "node_modules/pkg-b": {
      kind: "symlink",
      path: "packages/pkg-b",
    },
  });

  await build(tmpPath);

  expect(
    await getFiles(path.join(tmpPath, "packages", "pkg-a"), ["dist/*umd*"])
  ).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg-a.umd.min.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";(function(e,t){typeof exports==\`object\`&&typeof module<\`u\`?module.exports=t():typeof define==\`function\`&&define.amd?define([],t):(e=typeof globalThis<\`u\`?globalThis:e||self,e.pkgA=t())})(this,function(){return\`right entrypoint\`});
    //# sourceMappingURL=pkg-a.umd.min.js.map
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg-a.umd.min.js.map ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    {"version":3,"file":"pkg-a.umd.min.js","names":[],"sources":["../../pkg-b/src/stuff.js","../src/index.js"],"sourcesContent":["export default \\"right entrypoint\\";","import thing from \\"pkg-b/stuff\\";\\n\\nexport default thing;"],"mappings":""}
  `);
});

test("monorepo single package", async () => {
  let tmpPath = await testdir(fixtures.monorepoSinglePackage);
  await initBasic(tmpPath);

  await build(tmpPath);
  let pkgPath = path.join(tmpPath, "packages", "package-two");
  expect(await getFiles(pkgPath, ["dist/*"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-two-single-package.cjs.dev.js, dist/some-scope-package-two-single-package.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // packages/package-two/src/index.js
    var src_default = 2;
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-two-single-package.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./some-scope-package-two-single-package.cjs.prod.js");
    } else {
      module.exports = require("./some-scope-package-two-single-package.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/some-scope-package-two-single-package.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // packages/package-two/src/index.js
    var src_default = 2;
    export { src_default as default };

  `);

  assert.strictEqual(unsafeRequire(pkgPath).default, 2);
});

test("json", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "json-package",
      main: "dist/json-package.cjs.js",
      module: "dist/json-package.esm.js",
    }),

    "src/index.js": js`
      import changesetsSchema from "./schema.json";

      export let schema = changesetsSchema;
    `,

    "src/schema.json": JSON.stringify({
      $schema: "http://json-schema.org/draft-07/schema#",
      type: "object",
      properties: {},
      required: ["$schema"],
    }),
  });

  await build(tmpPath);

  expect(await getDist(tmpPath)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/json-package.cjs.dev.js, dist/json-package.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    let schema = {
    	"$schema": "http://json-schema.org/draft-07/schema#",
    	"type": "object",
    	"properties": {},
    	"required": ["$schema"]
    };
    exports.schema = schema;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/json-package.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./json-package.cjs.prod.js");
    } else {
      module.exports = require("./json-package.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/json-package.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.js
    let schema = {
    	"$schema": "http://json-schema.org/draft-07/schema#",
    	"type": "object",
    	"properties": {},
    	"required": ["$schema"]
    };
    export { schema };

  `);
});

test("respect browser alias field in dependencies when bundling UMD", async () => {
  let dir = await testdir({
    "package.json": basicPkgJson({
      umdName: "importingPkgWithBrowserAliasField",
      dependencies: {
        "with-browser-alias-field": "*",
      },
    }),
    "src/index.js": js`
      import target from "with-browser-alias-field";

      export default "And the target is: " + target;
    `,
    "node_modules/with-browser-alias-field/package.json": JSON.stringify({
      name: "with-browser-alias-field",
      browser: {
        "./lib/file.js": "./lib/browser-file.js",
      },
    }),
    "node_modules/with-browser-alias-field/index.js": js`
      export { default } from "./lib/file";
    `,
    "node_modules/with-browser-alias-field/lib/file.js": js`
      export default "node";
    `,
    "node_modules/with-browser-alias-field/lib/browser-file.js": js`
      export default "browser";
    `,
  });

  await build(dir);

  expect(await getFiles(dir, ["dist/*umd*"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.umd.min.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";(function(e,t){typeof exports==\`object\`&&typeof module<\`u\`?module.exports=t():typeof define==\`function\`&&define.amd?define([],t):(e=typeof globalThis<\`u\`?globalThis:e||self,e.importingPkgWithBrowserAliasField=t())})(this,function(){return\`And the target is: browser\`});
    //# sourceMappingURL=pkg.umd.min.js.map
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg.umd.min.js.map ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    {"version":3,"file":"pkg.umd.min.js","names":[],"sources":["../node_modules/with-browser-alias-field/lib/browser-file.js","../src/index.js"],"sourcesContent":["export default \\"browser\\";","import target from \\"with-browser-alias-field\\";\\n\\nexport default \\"And the target is: \\" + target;"],"ignoreList":[0],"mappings":""}
  `);
});

test("keepDynamicImportAsDynamicImportInCommonJS experimental flag", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "test",
      main: "dist/test.cjs.js",
      dependencies: {
        "some-dep": "*",
      },
      preconstruct: {
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          keepDynamicImportAsDynamicImportInCommonJS: true,
        },
      },
    }),
    "src/index.js": js`
      import "some-dep";

      import("some-dep");
    `,
  });

  await build(dir);

  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/test.cjs.dev.js, dist/test.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    require("some-dep");
    // src/index.js
    import("some-dep");

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/test.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./test.cjs.prod.js");
    } else {
      module.exports = require("./test.cjs.dev.js");
    }

  `);
});

test("using @babel/plugin-transform-runtime with useESModules: true", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "test",
      main: "dist/test.cjs.js",
      module: "dist/test.esm.js",
      dependencies: {
        "@babel/runtime": "*",
      },
      preconstruct: {
        transpiler: "babel",
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          keepDynamicImportAsDynamicImportInCommonJS: true,
        },
      },
    }),
    "babel.config.json": JSON.stringify({
      presets: [require.resolve("@babel/preset-env")],
      plugins: [
        [
          require.resolve("@babel/plugin-transform-runtime"),
          { useESModules: true },
        ],
      ],
    }),
    "src/index.js": js`
      export class Thing {}
    `,
  });

  await build(dir);

  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/test.cjs.dev.js, dist/test.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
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
    let _babel_runtime_helpers_esm_createClass = require("@babel/runtime/helpers/createClass");
    let _babel_runtime_helpers_esm_classCallCheck = require("@babel/runtime/helpers/classCallCheck");
    _babel_runtime_helpers_esm_createClass = __toESM(_babel_runtime_helpers_esm_createClass);
    _babel_runtime_helpers_esm_classCallCheck = __toESM(_babel_runtime_helpers_esm_classCallCheck);
    // src/index.js
    var Thing = /*#__PURE__*/ (0, _babel_runtime_helpers_esm_createClass.default)(function Thing() {
    	(0, _babel_runtime_helpers_esm_classCallCheck.default)(this, Thing);
    });
    exports.Thing = Thing;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/test.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./test.cjs.prod.js");
    } else {
      module.exports = require("./test.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/test.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import _createClass from "@babel/runtime/helpers/esm/createClass";
    import _classCallCheck from "@babel/runtime/helpers/esm/classCallCheck";
    // src/index.js
    var Thing = /*#__PURE__*/ _createClass(function Thing() {
    	_classCallCheck(this, Thing);
    });
    export { Thing };

  `);
});

test("worker and browser build", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "@exports/test",
      main: "dist/exports-test.cjs.js",
      module: "dist/exports-test.esm.js",
      browser: {
        "./dist/exports-test.esm.js": "./dist/exports-test.browser.esm.js",
      },
      exports: {
        ".": {
          module: {
            worker: "./dist/exports-test.worker.esm.js",
            browser: "./dist/exports-test.browser.esm.js",
            default: "./dist/exports-test.esm.js",
          },
          default: "./dist/exports-test.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        exports: {
          envConditions: ["browser", "worker"],
        },
      },
    }),
    node_modules: {
      kind: "symlink",
      path: repoNodeModules,
    },
    "src/index.js": js`
      export const thing = typeof window;
    `,
  });
  await build(dir);
  expect(await getDist(dir)).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/exports-test.browser.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.js
    const thing = "object";
    export { thing };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/exports-test.cjs.dev.js, dist/exports-test.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    const thing = typeof window;
    exports.thing = thing;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/exports-test.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./exports-test.cjs.prod.js");
    } else {
      module.exports = require("./exports-test.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/exports-test.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.js
    const thing = typeof window;
    export { thing };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/exports-test.worker.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.js
    const thing = "undefined";
    export { thing };

  `);
});

const tsSetupFiles = {
  "node_modules/typescript": {
    kind: "symlink",
    path: path.join(repoNodeModules, "typescript"),
  },
  "node_modules/@babel/preset-typescript": {
    kind: "symlink",
    path: path.join(repoNodeModules, "@babel/preset-typescript"),
  },
  "tsconfig.json": JSON.stringify({
    compilerOptions: {
      module: "NodeNext",
      moduleResolution: "nodenext",
      strict: true,
      declaration: true,
    },
  }),
} as const;

const tscBinPath = path.join(
  path.dirname(require.resolve("typescript/package.json")),
  "bin/tsc"
);

test("typescript with nodenext module resolution", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "@exports/repo",
      preconstruct: {
        packages: ["packages/pkg-a"],
      },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          default: "./dist/pkg-a.cjs.js",
        },
        "./something": {
          module: "./something/dist/pkg-a-something.esm.js",
          default: "./something/dist/pkg-a-something.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        entrypoints: ["index.ts", "something.ts"],
        exports: true,
      },
    }),
    "packages/pkg-a/something/package.json": JSON.stringify({
      main: "dist/pkg-a-something.cjs.js",
      module: "dist/pkg-a-something.esm.js",
    }),
    "packages/pkg-a/src/index.ts": ts`
      export const thing = "index";
    `,
    "packages/pkg-a/src/something.ts": ts`
      export const something = "something";
    `,
    "packages/pkg-a/not-exported.ts": ts`
      export const notExported = true;
    `,
    "blah.ts": ts`
      import { thing } from "pkg-a";
      import { something } from "pkg-a/something";
      import { notExported } from "pkg-a/not-exported"; // should error

      function acceptThing<T>(x: T) {}

      acceptThing<"index">(thing);
      acceptThing<"something">(something);

      // this is to check that TypeScript is actually checking things
      acceptThing<"other">(thing); // should error
      acceptThing<"other">(something); // should error
    `,
    ...tsSetupFiles,
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await build(dir);
  let { code, stdout, stderr } = await spawn(tscBinPath, [], { cwd: dir });
  assert.strictEqual(code, 2);
  expect(stdout.toString("utf8")).toMatchInlineSnapshot(`
    "blah.ts(3,29): error TS2307: Cannot find module 'pkg-a/not-exported' or its corresponding type declarations.
    blah.ts(11,22): error TS2345: Argument of type '"index"' is not assignable to parameter of type '"other"'.
    blah.ts(12,22): error TS2345: Argument of type '"something"' is not assignable to parameter of type '"other"'.
    "
  `);
  expect(stderr.toString("utf8")).toMatchInlineSnapshot(`""`);
});

test("self import", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "@my-test/package",
      main: "dist/my-test-package.cjs.js",
      module: "dist/my-test-package.esm.js",
      preconstruct: {
        entrypoints: ["index.js", "other.js"],
      },
    }),
    "other/package.json": JSON.stringify({
      main: "dist/my-test-package-other.cjs.js",
      module: "dist/my-test-package-other.esm.js",
    }),
    "src/index.js": js`
      export const a = 1;
    `,
    "src/other.js": js`
      export { a } from "@my-test/package";
      export const b = a;
    `,
  });
  await build(dir);
  expect(await getFiles(dir, ["dist/**", "other/dist/**"]))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/my-test-package.cjs.dev.js, dist/my-test-package.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    const a = 1;
    exports.a = a;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/my-test-package.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./my-test-package.cjs.prod.js");
    } else {
      module.exports = require("./my-test-package.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/my-test-package.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.js
    const a = 1;
    export { a };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ other/dist/my-test-package-other.cjs.dev.js, other/dist/my-test-package-other.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let _my_test_package = require("@my-test/package");
    // src/other.js
    const b = a;
    Object.defineProperty(exports, "a", {
    	enumerable: true,
    	get: function() {
    		return _my_test_package.a;
    	}
    });
    exports.b = b;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ other/dist/my-test-package-other.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./my-test-package-other.cjs.prod.js");
    } else {
      module.exports = require("./my-test-package-other.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ other/dist/my-test-package-other.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { a as a$1 } from "@my-test/package";
    // src/other.js
    const b = a;
    export { a$1 as a, b };

  `);
});

test("correct default export using mjs and dmts proxies", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "@mjs-proxy/repo",
      preconstruct: {
        packages: ["packages/pkg-a"],
      },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          import: "./dist/pkg-a.cjs.mjs",
          default: "./dist/pkg-a.cjs.js",
        },
        "./something": {
          module: "./something/dist/pkg-a-something.esm.js",
          import: "./something/dist/pkg-a-something.cjs.mjs",
          default: "./something/dist/pkg-a-something.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        entrypoints: ["index.ts", "something.ts"],
        exports: {
          importConditionDefaultExport: "default",
        },
      },
    }),
    "packages/pkg-a/something/package.json": JSON.stringify({
      main: "dist/pkg-a-something.cjs.js",
      module: "dist/pkg-a-something.esm.js",
    }),
    "packages/pkg-a/src/index.ts": ts`
      export const thing = "index";
      export default true;
    `,
    "packages/pkg-a/src/something.ts": ts`
      export const something = "something";
      export default 100;
    `,
    "packages/pkg-a/not-exported.ts": ts`
      export const notExported = true;
      export default "foo";
    `,
    "blah.mts": ts`
      function acceptThing<T>(x: T) {}

      import { thing } from "pkg-a";
      import { something } from "pkg-a/something";
      import { notExported } from "pkg-a/not-exported"; // should error

      acceptThing<"index">(thing);
      acceptThing<"something">(something);

      // this is to check that TypeScript is actually checking things
      acceptThing<"other">(thing); // should error
      acceptThing<"other">(something); // should error

      import indexDefault from "pkg-a";
      import somethingDefault from "pkg-a/something";
      import notExportedDefault from "pkg-a/not-exported"; // should error

      acceptThing<boolean>(indexDefault);
      acceptThing<number>(somethingDefault);

      // this is to check that TypeScript is actually checking things
      acceptThing<"other">(indexDefault); // should error
      acceptThing<"other">(somethingDefault); // should error

      import * as indexNs from "pkg-a";
      import * as somethingNs from "pkg-a/something";
      import * as notExportedNs from "pkg-a/not-exported"; // should error

      acceptThing<boolean>(indexNs.default);
      acceptThing<number>(somethingNs.default);

      // this is to check that TypeScript is actually checking things
      acceptThing<"other">(indexNs.default); // should error
      acceptThing<"other">(somethingNs.default); // should error
    `,
    "runtime-blah.mjs": ts`
      let counter = 0;
      function acceptThing(actual, expected) {
        console.log(++counter, "actual", actual, "expected", expected);
      }

      import { thing } from "pkg-a";
      import { something } from "pkg-a/something";

      acceptThing(thing, "index");
      acceptThing(something, "something");

      import indexDefault from "pkg-a";
      import somethingDefault from "pkg-a/something";

      acceptThing(indexDefault, true);
      acceptThing(somethingDefault, 100);

      import * as indexNs from "pkg-a";
      import * as somethingNs from "pkg-a/something";

      acceptThing(indexNs.default, true);
      acceptThing(somethingNs.default, 100);
    `,
    ...tsSetupFiles,
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await build(dir);

  expect(await getFiles(dir, ["packages/*/dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const thing = "index";
    declare const _default = true;
    export default _default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/declarations/src/something.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const something = "something";
    declare const _default = 100;
    export default _default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.mts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    export { _default as default } from "./pkg-a.cjs.default.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQubXRzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi9kZWNsYXJhdGlvbnMvc3JjL2luZGV4LmQudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEifQ==

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    export { default } from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQudHMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuL2RlY2xhcmF0aW9ucy9zcmMvaW5kZXguZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.default.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { default as _default } from "./declarations/src/index.js"

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.default.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    exports._default = require("./pkg-a.cjs.js").default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.dev.js, packages/pkg-a/dist/pkg-a.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // packages/pkg-a/src/index.ts
    const thing = "index";
    var src_default = true;
    exports.default = src_default;
    exports.thing = thing;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg-a.cjs.prod.js");
    } else {
      module.exports = require("./pkg-a.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.mjs ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export {
      thing
    } from "./pkg-a.cjs.js";
    export { _default as default } from "./pkg-a.cjs.default.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // packages/pkg-a/src/index.ts
    const thing = "index";
    var src_default = true;
    export { src_default as default, thing };

  `);

  let tsc = await spawn(
    path.join(
      path.dirname(require.resolve("typescript/package.json")),
      "bin/tsc"
    ),
    [],
    { cwd: dir }
  );
  assert.strictEqual(tsc.code, 2);
  expect(tsc.stdout.toString("utf8")).toMatchInlineSnapshot(`
    "blah.mts(5,29): error TS2307: Cannot find module 'pkg-a/not-exported' or its corresponding type declarations.
    blah.mts(11,22): error TS2345: Argument of type '"index"' is not assignable to parameter of type '"other"'.
    blah.mts(12,22): error TS2345: Argument of type '"something"' is not assignable to parameter of type '"other"'.
    blah.mts(16,32): error TS2307: Cannot find module 'pkg-a/not-exported' or its corresponding type declarations.
    blah.mts(22,22): error TS2345: Argument of type 'true' is not assignable to parameter of type '"other"'.
    blah.mts(23,22): error TS2345: Argument of type '100' is not assignable to parameter of type '"other"'.
    blah.mts(27,32): error TS2307: Cannot find module 'pkg-a/not-exported' or its corresponding type declarations.
    blah.mts(33,22): error TS2345: Argument of type 'true' is not assignable to parameter of type '"other"'.
    blah.mts(34,22): error TS2345: Argument of type '100' is not assignable to parameter of type '"other"'.
    "
  `);
  expect(tsc.stderr.toString("utf8")).toMatchInlineSnapshot(`""`);

  let node = await spawn("node", ["runtime-blah.mjs"], {
    cwd: dir,
    env: { ...process.env, FORCE_COLOR: undefined, NO_COLOR: "1" },
  });

  assert.strictEqual(node.code, 0);
  expect(node.stdout.toString("utf8")).toMatchInlineSnapshot(`
    "1 actual index expected index
    2 actual something expected something
    3 actual true expected true
    4 actual 100 expected 100
    5 actual true expected true
    6 actual 100 expected 100
    "
  `);
  expect(node.stderr.toString("utf8")).toMatchInlineSnapshot(`""`);
});

test("importing a package via dynamic import from another package provides the right types", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "@mjs-proxy/repo",
      preconstruct: {
        packages: ["packages/*"],
      },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          import: "./dist/pkg-a.cjs.mjs",
          default: "./dist/pkg-a.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        entrypoints: ["index.ts"],
        exports: {
          importConditionDefaultExport: "default",
        },
      },
    }),
    "packages/pkg-a/src/index.ts": ts`
      export const thing = "index";
      export default true;
    `,
    "packages/pkg-b/package.json": JSON.stringify({
      name: "pkg-b",
      main: "dist/pkg-b.cjs.js",
      module: "dist/pkg-b.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-b.esm.js",
          import: "./dist/pkg-b.cjs.mjs",
          default: "./dist/pkg-b.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        entrypoints: ["index.ts"],
        exports: {
          importConditionDefaultExport: "default",
        },
      },
      dependencies: {
        "pkg-a": "^1.0.0",
      },
    }),

    "packages/pkg-b/src/index.ts": ts`
      export const thing = import("pkg-a").then((x) => x.default);
    `,
    ...tsSetupFiles,
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-b"),
    path.join(dir, "node_modules/pkg-b")
  );
  await build(dir);

  expect(await getFiles(dir, ["packages/pkg-b/dist/**"]))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const thing: Promise<boolean>;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/pkg-b.cjs.d.mts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWIuY2pzLmQubXRzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi9kZWNsYXJhdGlvbnMvc3JjL2luZGV4LmQudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEifQ==

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/pkg-b.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWIuY2pzLmQudHMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuL2RlY2xhcmF0aW9ucy9zcmMvaW5kZXguZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/pkg-b.cjs.dev.js, packages/pkg-b/dist/pkg-b.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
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
    // packages/pkg-b/src/index.ts
    const thing = Promise.resolve().then(() => /* @__PURE__ */ __toESM(require("pkg-a"))).then((x) => x.default);
    exports.thing = thing;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/pkg-b.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg-b.cjs.prod.js");
    } else {
      module.exports = require("./pkg-b.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/pkg-b.cjs.mjs ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export {
      thing
    } from "./pkg-b.cjs.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/pkg-b.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // packages/pkg-b/src/index.ts
    const thing = import("pkg-a").then((x) => x.default);
    export { thing };

  `);
});

test("importing another package via dynamic import and exporting the namespace works", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "@mjs-proxy/repo",
      preconstruct: {
        packages: ["packages/*"],
      },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          import: "./dist/pkg-a.cjs.mjs",
          default: "./dist/pkg-a.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        entrypoints: ["index.ts"],
        exports: {
          importConditionDefaultExport: "default",
        },
      },
    }),
    "packages/pkg-a/src/index.ts": ts`
      export const thing = "index";
      export default true;
    `,
    "packages/pkg-b/package.json": JSON.stringify({
      name: "pkg-b",
      main: "dist/pkg-b.cjs.js",
      module: "dist/pkg-b.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-b.esm.js",
          import: "./dist/pkg-b.cjs.mjs",
          default: "./dist/pkg-b.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        entrypoints: ["index.ts"],
        exports: {
          importConditionDefaultExport: "default",
        },
      },
      dependencies: {
        "pkg-a": "^1.0.0",
      },
    }),
    "packages/pkg-b/src/index.ts": ts`
      export const thing = import("pkg-a");
    `,
    ...tsSetupFiles,
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-b"),
    path.join(dir, "node_modules/pkg-b")
  );
  await build(dir);
  expect(await getFiles(dir, ["packages/pkg-b/dist/declarations/**"]))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const thing: Promise<typeof import("pkg-a", { with: { "resolution-mode": "import" } })>;

  `);
});

test("importing another package via dynamic import and exporting something that requires importing a type from the other package works", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "@mjs-proxy/repo",
      preconstruct: {
        packages: ["packages/*"],
      },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          import: "./dist/pkg-a.cjs.mjs",
          default: "./dist/pkg-a.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        entrypoints: ["index.ts"],
        exports: {
          importConditionDefaultExport: "default",
        },
      },
    }),
    "packages/pkg-a/src/index.ts": ts`
      export type A = {
        a?: A;
      };
      export const thing: A = {};
      const _default: A = {};
      export default _default;
    `,
    "packages/pkg-b/package.json": JSON.stringify({
      name: "pkg-b",
      main: "dist/pkg-b.cjs.js",
      module: "dist/pkg-b.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-b.esm.js",
          import: "./dist/pkg-b.cjs.mjs",
          default: "./dist/pkg-b.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        entrypoints: ["index.ts"],
        exports: {
          importConditionDefaultExport: "default",
        },
      },
      dependencies: {
        "pkg-a": "^1.0.0",
      },
    }),

    "packages/pkg-b/src/index.ts": ts`
      export const pkgADefault = import("pkg-a").then((x) => x.default);
      export const pkgAThing = import("pkg-a").then((x) => x.thing);
    `,
    ...tsSetupFiles,
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-b"),
    path.join(dir, "node_modules/pkg-b")
  );
  await build(dir);

  expect(await getFiles(dir, ["packages/*/dist/**/*.d.{,m}ts"]))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export type A = {
        a?: A;
    };
    export declare const thing: A;
    declare const _default: A;
    export default _default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.mts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    export { _default as default } from "./pkg-a.cjs.default.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQubXRzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi9kZWNsYXJhdGlvbnMvc3JjL2luZGV4LmQudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEifQ==

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    export { default } from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQudHMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuL2RlY2xhcmF0aW9ucy9zcmMvaW5kZXguZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.default.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { default as _default } from "./declarations/src/index.js"

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const pkgADefault: Promise<import("pkg-a", { with: { "resolution-mode": "import" } }).A>;
    export declare const pkgAThing: Promise<import("pkg-a", { with: { "resolution-mode": "import" } }).A>;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/pkg-b.cjs.d.mts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWIuY2pzLmQubXRzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi9kZWNsYXJhdGlvbnMvc3JjL2luZGV4LmQudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEifQ==

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/pkg-b.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWIuY2pzLmQudHMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuL2RlY2xhcmF0aW9ucy9zcmMvaW5kZXguZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

  `);
});

test("no __esModule when reexporting namespace with mjs proxy", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "@mjs-proxy-no-__esmodule/repo",
      preconstruct: {
        packages: ["packages/pkg-a"],
      },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          import: "./dist/pkg-a.cjs.mjs",
          default: "./dist/pkg-a.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        entrypoints: ["index.js"],
        exports: {
          importConditionDefaultExport: "default",
        },
      },
    }),
    "packages/pkg-a/src/index.js": ts`
      export * as somethingNs from "./something";
    `,
    "packages/pkg-a/src/something.js": ts`
      export const something = "something";
      export default 100;
    `,

    "packages/pkg-a/node_modules": {
      kind: "symlink",
      path: repoNodeModules,
    },
    "runtime-blah.mjs": ts`
      let counter = 0;
      function acceptThing(actual, expected) {
        console.log(++counter, "actual", actual, "expected", expected);
      }

      import * as ns from "pkg-a";

      acceptThing(ns.somethingNs.something, "something");
      acceptThing(ns.somethingNs.default, 100);
      acceptThing(ns.__esModule, undefined);
    `,
    "tsconfig.json": JSON.stringify({
      compilerOptions: {
        module: "NodeNext",
        moduleResolution: "nodenext",
        strict: true,
        declaration: true,
      },
    }),
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await build(dir);

  expect(await getFiles(dir, ["packages/*/dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.dev.js, packages/pkg-a/dist/pkg-a.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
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
    // packages/pkg-a/src/something.js
    var something_exports = /* @__PURE__ */ __exportAll({
    	default: () => 100,
    	something: () => something
    }, 1);
    const something = "something";
    Object.defineProperty(exports, "somethingNs", {
    	enumerable: true,
    	get: function() {
    		return something_exports;
    	}
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg-a.cjs.prod.js");
    } else {
      module.exports = require("./pkg-a.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.mjs ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export {
      somethingNs
    } from "./pkg-a.cjs.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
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
    // packages/pkg-a/src/something.js
    var something_exports = /* @__PURE__ */ __exportAll({
    	default: () => 100,
    	something: () => something
    });
    const something = "something";
    export { something_exports as somethingNs };

  `);

  let node = await spawn("node", ["runtime-blah.mjs"], {
    cwd: dir,
    env: { ...process.env, FORCE_COLOR: undefined, NO_COLOR: "1" },
  });

  assert.strictEqual(node.code, 0);
  expect(node.stdout.toString("utf8")).toMatchInlineSnapshot(`
    "1 actual something expected something
    2 actual 100 expected 100
    3 actual undefined expected undefined
    "
  `);
  expect(node.stderr.toString("utf8")).toMatchInlineSnapshot(`""`);
});

test("export * from external", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "repo",
      preconstruct: { packages: ["packages/pkg-a"] },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          import: "./dist/pkg-a.cjs.mjs",
          default: "./dist/pkg-a.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        exports: {
          importConditionDefaultExport: "default",
        },
      },
      dependencies: {
        "external-pkg": "*",
      },
    }),
    "packages/pkg-a/something/package.json": JSON.stringify({
      main: "dist/pkg-a-something.cjs.js",
      module: "dist/pkg-a-something.esm.js",
    }),
    "packages/pkg-a/src/index.ts": ts`
      export * from "external-pkg";
      export const a = true;
      export default "default";
    `,
    "blah.mts": ts`
      function acceptThing<T>(x: T) {}
      import * as ns from "pkg-a";
      import def from "pkg-a";
      import { a, fromExternal } from "pkg-a";
      acceptThing<{ a: boolean; fromExternal: string; default: string }>(ns);
      acceptThing<string>(def);
      acceptThing<boolean>(a);
      acceptThing<string>(fromExternal);

      acceptThing<boolean>(fromExternal); // should fail
      import { __esModule } from "pkg-a"; // should fail
    `,
    "runtime-blah.mjs": js`
      let counter = 0;
      function acceptThing(actual, expected) {
        console.log(++counter, "actual", actual, "expected", expected);
      }

      import * as ns from "pkg-a";

      acceptThing(ns.default, "default");
      acceptThing(ns.a, true);
      acceptThing(ns.fromExternal, "from-external");
      acceptThing(ns.__esModule, true);
    `,
    "node_modules/external-pkg/index.js": js`
      exports.fromExternal = "from-external";
    `,
    "node_modules/external-pkg/index.d.ts": ts`
      export const fromExternal: string;
    `,
    ...tsSetupFiles,
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await build(dir);

  expect(await getFiles(dir, ["packages/*/dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "external-pkg";
    export declare const a = true;
    declare const _default = "default";
    export default _default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.mts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    export { _default as default } from "./pkg-a.cjs.default.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQubXRzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi9kZWNsYXJhdGlvbnMvc3JjL2luZGV4LmQudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEifQ==

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    export { default } from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQudHMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuL2RlY2xhcmF0aW9ucy9zcmMvaW5kZXguZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.default.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { default as _default } from "./declarations/src/index.js"

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.default.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    exports._default = require("./pkg-a.cjs.js").default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.dev.js, packages/pkg-a/dist/pkg-a.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // packages/pkg-a/src/index.ts
    const a = true;
    var src_default = "default";
    exports.a = a;
    exports.default = src_default;
    var external_pkg = require("external-pkg");
    Object.keys(external_pkg).forEach(function(k) {
    	if (k !== "default" && !Object.prototype.hasOwnProperty.call(exports, k)) Object.defineProperty(exports, k, {
    		enumerable: true,
    		get: function() {
    			return external_pkg[k];
    		}
    	});
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg-a.cjs.prod.js");
    } else {
      module.exports = require("./pkg-a.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.mjs ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./pkg-a.cjs.js";
    export { _default as default } from "./pkg-a.cjs.default.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "external-pkg";
    // packages/pkg-a/src/index.ts
    const a = true;
    var src_default = "default";
    export { a, src_default as default };

  `);

  let node = await spawn("node", ["runtime-blah.mjs"], {
    cwd: dir,
    env: { ...process.env, FORCE_COLOR: undefined, NO_COLOR: "1" },
  });

  assert.strictEqual(node.code, 0);
  expect(node.stdout.toString("utf8")).toMatchInlineSnapshot(`
    "1 actual default expected default
    2 actual true expected true
    3 actual from-external expected from-external
    4 actual true expected true
    "
  `);
  expect(node.stderr.toString("utf8")).toMatchInlineSnapshot(`""`);
  let { code, stdout, stderr } = await spawn(tscBinPath, [], { cwd: dir });
  assert.strictEqual(code, 2);
  expect(stdout.toString("utf8")).toMatchInlineSnapshot(`
    "blah.mts(10,22): error TS2345: Argument of type 'string' is not assignable to parameter of type 'boolean'.
    blah.mts(11,10): error TS2614: Module '"pkg-a"' has no exported member '__esModule'. Did you mean to use 'import __esModule from "pkg-a"' instead?
    "
  `);
  expect(stderr.toString("utf8")).toMatchInlineSnapshot(`""`);
});

test("type only export imported in .mts", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "repo",
      preconstruct: { packages: ["packages/pkg-a"] },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          import: "./dist/pkg-a.cjs.mjs",
          default: "./dist/pkg-a.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        exports: { importConditionDefaultExport: "default" },
      },
    }),
    "packages/pkg-a/src/index.ts": ts`
      export type SomeType = string;
    `,
    "blah.mts": ts`
      function acceptThing<T>(x: T) {}
      import { SomeType } from "pkg-a";
      acceptThing<SomeType>("");
      acceptThing<SomeType>(true); // should fail
    `,
    ...tsSetupFiles,
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await build(dir);

  expect(await getFiles(dir, ["packages/*/dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export type SomeType = string;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.mts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQubXRzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi9kZWNsYXJhdGlvbnMvc3JjL2luZGV4LmQudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEifQ==

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQudHMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuL2RlY2xhcmF0aW9ucy9zcmMvaW5kZXguZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.dev.js, packages/pkg-a/dist/pkg-a.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg-a.cjs.prod.js");
    } else {
      module.exports = require("./pkg-a.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.mjs ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import "./pkg-a.cjs.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯

  `);

  let { code, stdout, stderr } = await spawn(tscBinPath, [], { cwd: dir });
  assert.strictEqual(code, 2);
  expect(stdout.toString("utf8")).toMatchInlineSnapshot(`
    "blah.mts(4,23): error TS2345: Argument of type 'boolean' is not assignable to parameter of type 'string'.
    "
  `);
  expect(stderr.toString("utf8")).toMatchInlineSnapshot(`""`);
});

test("importConditionDefaultExport: default with use client", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          import: "./dist/pkg-a.cjs.mjs",
          default: "./dist/pkg-a.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        exports: { importConditionDefaultExport: "default" },
      },
    }),
    "src/index.js": js`
      export { Something } from "./client";
      export default "a";
    `,
    "src/client.js": js`
      "use client";
      export function Something() {}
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

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-33c276266968cdd2bc2208a61ad6f088.cjs.dev.js, dist/client-this-is-not-the-real-hash-33c276266968cdd2bc2208a61ad6f088.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/client.js
    function Something() {}
    exports.Something = Something;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-a263b598f511511cf251daf211fc3840.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    // src/client.js
    function Something() {}
    export { Something };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg-a.cjs.default.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    exports._default = require("./pkg-a.cjs.js").default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg-a.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client = require("./client-some-hash.cjs.dev.js");
    // src/index.js
    var src_default = "a";
    Object.defineProperty(exports, "Something", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client.Something;
    	}
    });
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg-a.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg-a.cjs.prod.js");
    } else {
      module.exports = require("./pkg-a.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg-a.cjs.mjs ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export {
      Something
    } from "./pkg-a.cjs.js";
    export { _default as default } from "./pkg-a.cjs.default.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg-a.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    let __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client = require("./client-some-hash.cjs.prod.js");
    // src/index.js
    var src_default = "a";
    Object.defineProperty(exports, "Something", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client.Something;
    	}
    });
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg-a.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { Something } from "./client-some-hash.esm.js";
    // src/index.js
    var src_default = "a";
    export { Something, src_default as default };

  `);
});

test("default from use client module", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          types: "./dist/pkg-a.cjs.js",
          module: "./dist/pkg-a.esm.js",
          default: "./dist/pkg-a.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        exports: true,
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          importsConditions: true,
        },
      },
    }),
    "src/index.js": js`
      export { default as Something } from "./client";
      export default "a";
    `,
    "src/client.js": js`
      "use client";
      export default function Something() {}
    `,
  });
  await build(dir);

  expect(await getFiles(dir, ["dist/**"], stripHashes("client")))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-209beeb3f1d50a0bb979b18c01674c95.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    // src/client.js
    function Something() {}
    export { Something as default };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/client-this-is-not-the-real-hash-c5e549787e5a9b613130fba483716927.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use client";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/client.js
    function Something() {}
    exports.default = Something;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg-a.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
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
    let __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client = require("./client-some-hash.cjs.js");
    __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client = __toESM(__USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client);
    // src/index.js
    var src_default = "a";
    Object.defineProperty(exports, "Something", {
    	enumerable: true,
    	get: function() {
    		return __USE_CLIENT_IMPORT__883457da__USE_CLIENT_IMPORT___client.default;
    	}
    });
    exports.default = src_default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/pkg-a.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import client_default from "./client-some-hash.esm.js";
    // src/index.js
    var src_default = "a";
    export { client_default as Something, src_default as default };

  `);
});

test("correct default export using mjs and dmts proxies with moduleResolution: bundler", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "@mjs-proxy/repo",
      preconstruct: {
        packages: ["packages/pkg-a"],
      },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          import: "./dist/pkg-a.cjs.mjs",
          default: "./dist/pkg-a.cjs.js",
        },
        "./something": {
          module: "./something/dist/pkg-a-something.esm.js",
          import: "./something/dist/pkg-a-something.cjs.mjs",
          default: "./something/dist/pkg-a-something.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        entrypoints: ["index.ts", "something.ts"],
        exports: {
          importConditionDefaultExport: "default",
        },
      },
    }),
    "packages/pkg-a/something/package.json": JSON.stringify({
      main: "dist/pkg-a-something.cjs.js",
      module: "dist/pkg-a-something.esm.js",
    }),
    "packages/pkg-a/src/index.ts": ts`
      export const thing = "index";
      export default true;
    `,
    "packages/pkg-a/src/something.ts": ts`
      export const something = "something";
      export default 100;
    `,
    "packages/pkg-a/not-exported.ts": ts`
      export const notExported = true;
      export default "foo";
    `,
    "blah.mts": ts`
      function acceptThing<T>(x: T) {}

      import { thing } from "pkg-a";
      import { something } from "pkg-a/something";
      import { notExported } from "pkg-a/not-exported"; // should error

      acceptThing<"index">(thing);
      acceptThing<"something">(something);

      // this is to check that TypeScript is actually checking things
      acceptThing<"other">(thing); // should error
      acceptThing<"other">(something); // should error

      import indexDefault from "pkg-a";
      import somethingDefault from "pkg-a/something";
      import notExportedDefault from "pkg-a/not-exported"; // should error

      acceptThing<boolean>(indexDefault);
      acceptThing<number>(somethingDefault);

      // this is to check that TypeScript is actually checking things
      acceptThing<"other">(indexDefault); // should error
      acceptThing<"other">(somethingDefault); // should error

      import * as indexNs from "pkg-a";
      import * as somethingNs from "pkg-a/something";
      import * as notExportedNs from "pkg-a/not-exported"; // should error

      acceptThing<boolean>(indexNs.default);
      acceptThing<number>(somethingNs.default);

      // this is to check that TypeScript is actually checking things
      acceptThing<"other">(indexNs.default); // should error
      acceptThing<"other">(somethingNs.default); // should error
    `,
    "runtime-blah.mjs": ts`
      let counter = 0;
      function acceptThing(actual, expected) {
        console.log(++counter, "actual", actual, "expected", expected);
      }

      import { thing } from "pkg-a";
      import { something } from "pkg-a/something";

      acceptThing(thing, "index");
      acceptThing(something, "something");

      import indexDefault from "pkg-a";
      import somethingDefault from "pkg-a/something";

      acceptThing(indexDefault, true);
      acceptThing(somethingDefault, 100);

      import * as indexNs from "pkg-a";
      import * as somethingNs from "pkg-a/something";

      acceptThing(indexNs.default, true);
      acceptThing(somethingNs.default, 100);
    `,
    ...tsSetupFiles,
    "tsconfig.json": JSON.stringify({
      compilerOptions: {
        module: "ESNext",
        moduleResolution: "bundler",
        strict: true,
        declaration: true,
      },
    }),
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await build(dir);

  expect(await getFiles(dir, ["packages/*/dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const thing = "index";
    declare const _default = true;
    export default _default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/declarations/src/something.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const something = "something";
    declare const _default = 100;
    export default _default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.mts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    export { _default as default } from "./pkg-a.cjs.default.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQubXRzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXMiOlsiLi9kZWNsYXJhdGlvbnMvc3JjL2luZGV4LmQudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEifQ==

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    export { default } from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQudHMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuL2RlY2xhcmF0aW9ucy9zcmMvaW5kZXguZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.default.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { default as _default } from "./declarations/src/index.js"

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.default.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    exports._default = require("./pkg-a.cjs.js").default;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.dev.js, packages/pkg-a/dist/pkg-a.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // packages/pkg-a/src/index.ts
    const thing = "index";
    var src_default = true;
    exports.default = src_default;
    exports.thing = thing;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./pkg-a.cjs.prod.js");
    } else {
      module.exports = require("./pkg-a.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.mjs ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export {
      thing
    } from "./pkg-a.cjs.js";
    export { _default as default } from "./pkg-a.cjs.default.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // packages/pkg-a/src/index.ts
    const thing = "index";
    var src_default = true;
    export { src_default as default, thing };

  `);

  let tsc = await spawn(
    path.join(
      path.dirname(require.resolve("typescript/package.json")),
      "bin/tsc"
    ),
    [],
    { cwd: dir }
  );
  assert.strictEqual(tsc.code, 2);
  expect(tsc.stdout.toString("utf8")).toMatchInlineSnapshot(`
    "blah.mts(5,29): error TS2307: Cannot find module 'pkg-a/not-exported' or its corresponding type declarations.
    blah.mts(11,22): error TS2345: Argument of type '"index"' is not assignable to parameter of type '"other"'.
    blah.mts(12,22): error TS2345: Argument of type '"something"' is not assignable to parameter of type '"other"'.
    blah.mts(16,32): error TS2307: Cannot find module 'pkg-a/not-exported' or its corresponding type declarations.
    blah.mts(22,22): error TS2345: Argument of type 'true' is not assignable to parameter of type '"other"'.
    blah.mts(23,22): error TS2345: Argument of type '100' is not assignable to parameter of type '"other"'.
    blah.mts(27,32): error TS2307: Cannot find module 'pkg-a/not-exported' or its corresponding type declarations.
    blah.mts(33,22): error TS2345: Argument of type 'true' is not assignable to parameter of type '"other"'.
    blah.mts(34,22): error TS2345: Argument of type '100' is not assignable to parameter of type '"other"'.
    "
  `);
  expect(tsc.stderr.toString("utf8")).toMatchInlineSnapshot(`""`);

  let node = await spawn("node", ["runtime-blah.mjs"], {
    cwd: dir,
    env: { ...process.env, FORCE_COLOR: undefined, NO_COLOR: "1" },
  });

  assert.strictEqual(node.code, 0);
  expect(node.stdout.toString("utf8")).toMatchInlineSnapshot(`
    "1 actual index expected index
    2 actual something expected something
    3 actual true expected true
    4 actual 100 expected 100
    5 actual true expected true
    6 actual 100 expected 100
    "
  `);
  expect(node.stderr.toString("utf8")).toMatchInlineSnapshot(`""`);
});

test("module with no runtime exports but with init-time side-effects with importConditionDefaultExport", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "repo",
      preconstruct: {
        packages: ["packages/pkg-a"],
        exports: {
          importConditionDefaultExport: "default",
        },
      },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          import: "./dist/pkg-a.cjs.mjs",
          default: "./dist/pkg-a.cjs.js",
        },
        "./package.json": "./package.json",
      },
    }),
    "packages/pkg-a/src/index.ts": ts`
      console.log("hey!");
    `,
    ...tsSetupFiles,
    "runtime-blah.mjs": js`
      import "pkg-a";
    `,
    "runtime-blah.cjs": js`
      require("pkg-a");
    `,
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await build(dir);

  let node = await spawn("node", ["runtime-blah.mjs"], { cwd: dir });

  assert.strictEqual(node.code, 0);
  expect(node.stdout.toString("utf8")).toMatchInlineSnapshot(`
    "hey!
    "
  `);
  expect(node.stderr.toString("utf8")).toMatchInlineSnapshot(`""`);

  node = await spawn("node", ["runtime-blah.cjs"], { cwd: dir });

  assert.strictEqual(node.code, 0);
  expect(node.stdout.toString("utf8")).toMatchInlineSnapshot(`
    "hey!
    "
  `);
  expect(node.stderr.toString("utf8")).toMatchInlineSnapshot(`""`);
});

test("type: module", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "multiple-entrypoints",
      type: "module",
      exports: {
        ".": "./dist/multiple-entrypoints.js",
        "./multiply": "./dist/multiple-entrypoints-multiply.js",
        "./package.json": "./package.json",
      },
      preconstruct: {
        exports: true,
        entrypoints: ["index.ts", "multiply.ts"],
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          importsConditions: true,
          distInRoot: true,
          typeModule: true,
        },
      },
    }),
    "src/index.ts": js`
      export let a = "a";
    `,
    "src/multiply.ts": js`
      export let b = "b";
    `,
    "runtime-blah.mjs": js`
      import { b } from "multiple-entrypoints/multiply";
      console.log(b);
    `,
    ...tsSetupFiles,
  });

  await build(dir);

  expect(await getFiles(dir, ["**/dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare let a: string;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/multiply.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare let b: string;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints-multiply.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/multiply.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoibXVsdGlwbGUtZW50cnlwb2ludHMtbXVsdGlwbHkuZC50cyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4vZGVjbGFyYXRpb25zL3NyYy9tdWx0aXBseS5kLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiJBQUFBIn0=

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints-multiply.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/multiply.ts
    let b = "b";
    export { b };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoibXVsdGlwbGUtZW50cnlwb2ludHMuZC50cyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4vZGVjbGFyYXRpb25zL3NyYy9pbmRleC5kLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiJBQUFBIn0=

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.ts
    let a = "a";
    export { a };

  `);
  let node = await spawn("node", ["runtime-blah.mjs"], { cwd: dir });

  expect(node.stdout.toString("utf8")).toMatchInlineSnapshot(`
    "b
    "
  `);
  expect(node.stderr.toString("utf8")).toMatchInlineSnapshot(`""`);
  assert.strictEqual(node.code, 0);
});

test("type: module with conditions", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "multiple-entrypoints",
      type: "module",
      exports: {
        ".": {
          types: "./dist/multiple-entrypoints.js",
          node: "./dist/multiple-entrypoints.node.js",
          default: "./dist/multiple-entrypoints.js",
        },
        "./multiply": {
          types: "./dist/multiple-entrypoints-multiply.js",
          node: "./dist/multiple-entrypoints-multiply.node.js",
          default: "./dist/multiple-entrypoints-multiply.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        exports: true,
        entrypoints: ["index.ts", "multiply.ts"],
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          importsConditions: true,
          distInRoot: true,
          typeModule: true,
        },
      },
      imports: {
        "#something": {
          node: "./src/node.ts",
          default: "./src/default.ts",
        },
      },
    }),
    "src/index.ts": js`
      export { env } from "#something";
    `,
    "src/multiply.ts": js`
      export let b = "b";
    `,
    "src/node.ts": js`
      export let env = "node";
    `,
    "src/default.ts": js`
      export let env = "default";
    `,
    ...tsSetupFiles,
  });

  await build(dir);

  expect(await getFiles(dir, ["**/dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { env } from "./node.js";

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/multiply.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare let b: string;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/declarations/src/node.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare let env: string;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints-multiply.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/multiply.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoibXVsdGlwbGUtZW50cnlwb2ludHMtbXVsdGlwbHkuZC50cyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4vZGVjbGFyYXRpb25zL3NyYy9tdWx0aXBseS5kLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiJBQUFBIn0=

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints-multiply.js, dist/multiple-entrypoints-multiply.node.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/multiply.ts
    let b = "b";
    export { b };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoibXVsdGlwbGUtZW50cnlwb2ludHMuZC50cyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4vZGVjbGFyYXRpb25zL3NyYy9pbmRleC5kLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiJBQUFBIn0=

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/default.ts
    let env = "default";
    export { env };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints.node.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/node.ts
    let env = "node";
    export { env };

  `);
});

test("using type from a package with .d.ts at entrypoint in another package", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "@test/repo",
      preconstruct: {
        packages: ["packages/*"],
        exports: true,
      },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          default: "./dist/pkg-a.cjs.js",
        },
        "./package.json": "./package.json",
      },
    }),
    "packages/pkg-a/src/index.js": ts`
      export {};
    `,
    "packages/pkg-a/src/index.d.ts": ts`
      export type Something = {
        a: string;
      };
    `,
    "packages/pkg-b/package.json": JSON.stringify({
      name: "pkg-b",
      main: "dist/pkg-b.cjs.js",
      module: "dist/pkg-b.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-b.esm.js",
          default: "./dist/pkg-b.cjs.js",
        },
        "./package.json": "./package.json",
      },
    }),
    "packages/pkg-b/src/index.ts": ts`
      import { createSomething } from "./b";
      export const something = createSomething();
    `,
    "packages/pkg-b/src/b.ts": ts`
      import { Something } from "pkg-a";

      export function createSomething(): Something {
        return { a: "a" };
      }
    `,
    ...tsSetupFiles,
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await build(dir);

  expect(await getFiles(dir, ["packages/*/dist/**/*.d.*"]))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export type Something = {
      a: string;
    };
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQudHMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuL2RlY2xhcmF0aW9ucy9zcmMvaW5kZXguZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const something: import("pkg-a").Something;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/pkg-b.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWIuY2pzLmQudHMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuL2RlY2xhcmF0aW9ucy9zcmMvaW5kZXguZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

  `);
});

test("using type from a package with .d.ts at entrypoint in another package with a re-export", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "@test/repo",
      preconstruct: {
        packages: ["packages/*"],
        exports: true,
      },
    }),
    "packages/pkg-a/package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-a.esm.js",
          default: "./dist/pkg-a.cjs.js",
        },
        "./package.json": "./package.json",
      },
    }),
    "packages/pkg-a/src/index.js": ts`
      export {};
    `,
    "packages/pkg-a/src/index.d.ts": ts`
      export type Something = {
        a: string;
      };
    `,
    "packages/pkg-b/package.json": JSON.stringify({
      name: "pkg-b",
      main: "dist/pkg-b.cjs.js",
      module: "dist/pkg-b.esm.js",
      exports: {
        ".": {
          module: "./dist/pkg-b.esm.js",
          default: "./dist/pkg-b.cjs.js",
        },
        "./package.json": "./package.json",
      },
      dependencies: {
        "pkg-a": "*",
      },
    }),
    "packages/pkg-b/src/index.ts": ts`
      import { createSomething } from "./b";
      export const something = createSomething();
    `,
    "packages/pkg-b/src/b.ts": ts`
      import { Something } from "pkg-a";

      export type { Something };

      export function createSomething(): Something {
        return { a: "a" };
      }
    `,
    ...tsSetupFiles,
  });
  await fs.ensureSymlink(
    path.join(dir, "packages/pkg-a"),
    path.join(dir, "node_modules/pkg-a")
  );
  await build(dir);

  expect(await getFiles(dir, ["packages/*/dist/**/*.d.*"]))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export type Something = {
      a: string;
    };
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-a/dist/pkg-a.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWEuY2pzLmQudHMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuL2RlY2xhcmF0aW9ucy9zcmMvaW5kZXguZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/declarations/src/b.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { Something } from "pkg-a";
    export type { Something };
    export declare function createSomething(): Something;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/declarations/src/index.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export declare const something: import("./b.js").Something;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ packages/pkg-b/dist/pkg-b.cjs.d.ts ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export * from "./declarations/src/index.js";
    //# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoicGtnLWIuY2pzLmQudHMiLCJzb3VyY2VSb290IjoiIiwic291cmNlcyI6WyIuL2RlY2xhcmF0aW9ucy9zcmMvaW5kZXguZC50cyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQSJ9

  `);
});
