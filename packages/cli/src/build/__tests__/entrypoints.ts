import assert from "node:assert/strict";
import build from "../";
import path from "path";
import { stripHashes, testdir, js, getFiles } from "../../../test-utils";
import spawn from "spawndamnit";

jest.setTimeout(10000);

test("multiple entrypoints", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "multiple-entrypoints",
      main: "dist/multiple-entrypoints.cjs.js",
      module: "dist/multiple-entrypoints.esm.js",
      preconstruct: {
        entrypoints: ["index.js", "multiply.js"],
      },
    }),
    "multiply/package.json": JSON.stringify({
      main: "dist/multiple-entrypoints-multiply.cjs.js",
      module: "dist/multiple-entrypoints-multiply.esm.js",
    }),
    "src/index.js": js`
      export let sum = (a, b) => a + b;
    `,
    "src/multiply.js": js`
      export let multiply = (a, b) => a * b;
    `,
  });

  await build(dir);

  expect(await getFiles(dir, ["**/dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints.cjs.dev.js, dist/multiple-entrypoints.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    let sum = (a, b) => a + b;
    exports.sum = sum;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./multiple-entrypoints.cjs.prod.js");
    } else {
      module.exports = require("./multiple-entrypoints.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.js
    let sum = (a, b) => a + b;
    export { sum };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ multiply/dist/multiple-entrypoints-multiply.cjs.dev.js, multiply/dist/multiple-entrypoints-multiply.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/multiply.js
    let multiply = (a, b) => a * b;
    exports.multiply = multiply;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ multiply/dist/multiple-entrypoints-multiply.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./multiple-entrypoints-multiply.cjs.prod.js");
    } else {
      module.exports = require("./multiple-entrypoints-multiply.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ multiply/dist/multiple-entrypoints-multiply.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/multiply.js
    let multiply = (a, b) => a * b;
    export { multiply };

  `);
});

test("two entrypoints, one module, one not", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "two-entrypoints-one-module-one-not",
      main: "dist/two-entrypoints-one-module-one-not.cjs.js",
      preconstruct: {
        entrypoints: ["index.js", "multiply.js"],
      },
    }),
    "multiply/package.json": JSON.stringify({
      main: "dist/two-entrypoints-one-module-one-not-multiply.cjs.js",
      module: "dist/two-entrypoints-one-module-one-not-multiply.esm.js",
    }),
    "src/index.js": js`
      export let sum = (a, b) => a + b;
    `,
    "src/multiply.js": js`
      export let multiply = (a, b) => a * b;
    `,
  });

  await expect(build(dir)).rejects.toMatchInlineSnapshot(
    `[Error: two-entrypoints-one-module-one-not/multiply has a module build but two-entrypoints-one-module-one-not does not have a module build. Entrypoints in a package must either all have a particular build type or all not have a particular build type.]`
  );
});

test("two entrypoints with a common dependency", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "common-dependency-two-entrypoints",
      main: "dist/common-dependency-two-entrypoints.cjs.js",
      module: "dist/common-dependency-two-entrypoints.esm.js",

      preconstruct: {
        entrypoints: ["index.js", "multiply.js"],
      },
    }),

    "multiply/package.json": JSON.stringify({
      main: "dist/common-dependency-two-entrypoints-multiply.cjs.js",
      module: "dist/common-dependency-two-entrypoints-multiply.esm.js",
    }),

    "src/identity.js": js`
      export let identity = (x) => x;
    `,

    "src/multiply.js": js`
      import { identity } from "./identity";

      export let multiply = (a, b) => identity(a * b);

      export { identity };
    `,

    "src/index.js": js`
      import { identity } from "./identity";

      export let sum = (a, b) => identity(a + b);

      export { identity };
    `,
  });

  await build(tmpPath);

  expect(
    await getFiles(
      tmpPath,
      ["**/*.js", "!node_modules/**", "!pnpm-lock.yaml"],
      await stripHashes("identity")
    )
  ).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/common-dependency-two-entrypoints.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    const require_identity = require("./identity-some-hash.cjs.dev.js");
    // src/index.js
    let sum = (a, b) => require_identity.identity(a + b);
    exports.identity = require_identity.identity;
    exports.sum = sum;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/common-dependency-two-entrypoints.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./common-dependency-two-entrypoints.cjs.prod.js");
    } else {
      module.exports = require("./common-dependency-two-entrypoints.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/common-dependency-two-entrypoints.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    const require_identity = require("./identity-some-hash.cjs.prod.js");
    // src/index.js
    let sum = (a, b) => require_identity.identity(a + b);
    exports.identity = require_identity.identity;
    exports.sum = sum;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/common-dependency-two-entrypoints.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { t as identity } from "./identity-some-hash.esm.js";
    // src/index.js
    let sum = (a, b) => identity(a + b);
    export { identity, sum };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/identity-this-is-not-the-real-hash-1b23ca5b80cb62f578424a02dea1ad17.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/identity.js
    let identity = (x) => x;
    export { identity as t };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/identity-this-is-not-the-real-hash-a48c2445fa4ce9df684339573e3d16bb.cjs.dev.js, dist/identity-this-is-not-the-real-hash-a48c2445fa4ce9df684339573e3d16bb.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    // src/identity.js
    let identity = (x) => x;
    Object.defineProperty(exports, "identity", {
    	enumerable: true,
    	get: function() {
    		return identity;
    	}
    });

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ multiply/dist/common-dependency-two-entrypoints-multiply.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    const require_identity = require("../../dist/identity-some-hash.cjs.dev.js");
    // src/multiply.js
    let multiply = (a, b) => require_identity.identity(a * b);
    exports.identity = require_identity.identity;
    exports.multiply = multiply;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ multiply/dist/common-dependency-two-entrypoints-multiply.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./common-dependency-two-entrypoints-multiply.cjs.prod.js");
    } else {
      module.exports = require("./common-dependency-two-entrypoints-multiply.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ multiply/dist/common-dependency-two-entrypoints-multiply.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    const require_identity = require("../../dist/identity-some-hash.cjs.prod.js");
    // src/multiply.js
    let multiply = (a, b) => require_identity.identity(a * b);
    exports.identity = require_identity.identity;
    exports.multiply = multiply;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ multiply/dist/common-dependency-two-entrypoints-multiply.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { t as identity } from "../../dist/identity-some-hash.esm.js";
    // src/multiply.js
    let multiply = (a, b) => identity(a * b);
    export { identity, multiply };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ src/identity.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export let identity = (x) => x;
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ src/index.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { identity } from "./identity";

    export let sum = (a, b) => identity(a + b);

    export { identity };
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ src/multiply.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { identity } from "./identity";

    export let multiply = (a, b) => identity(a * b);

    export { identity };
  `);
  let root = require(tmpPath);
  let other = require(path.join(tmpPath, "multiply"));
  assert.strictEqual(typeof root.identity, "function");
  assert.strictEqual(root.identity, other.identity);
});

test("two entrypoints where one requires the other entrypoint", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "importing-another-entrypoint",
      main: "dist/importing-another-entrypoint.cjs.js",

      preconstruct: {
        entrypoints: ["index.js", "multiply.js"],
      },
    }),

    "multiply/package.json": JSON.stringify({
      main: "dist/importing-another-entrypoint-multiply.cjs.js",
    }),

    "src/index.js": js`
      export let identity = (x) => x;
    `,

    "src/multiply.js": js`
      import { identity } from "./index";

      export let multiply = (a, b) => identity(a * b);
    `,
  });

  await build(tmpPath);

  expect(
    await getFiles(tmpPath, ["**/*.js", "!node_modules/**", "!pnpm-lock.yaml"])
  ).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/importing-another-entrypoint.cjs.dev.js, dist/importing-another-entrypoint.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    let identity = (x) => x;
    exports.identity = identity;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/importing-another-entrypoint.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./importing-another-entrypoint.cjs.prod.js");
    } else {
      module.exports = require("./importing-another-entrypoint.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ multiply/dist/importing-another-entrypoint-multiply.cjs.dev.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    const require_dist_importing_another_entrypoint = require("../../dist/importing-another-entrypoint.cjs.dev.js");
    // src/multiply.js
    let multiply = (a, b) => require_dist_importing_another_entrypoint.identity(a * b);
    exports.multiply = multiply;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ multiply/dist/importing-another-entrypoint-multiply.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./importing-another-entrypoint-multiply.cjs.prod.js");
    } else {
      module.exports = require("./importing-another-entrypoint-multiply.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ multiply/dist/importing-another-entrypoint-multiply.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    const require_dist_importing_another_entrypoint = require("../../dist/importing-another-entrypoint.cjs.prod.js");
    // src/multiply.js
    let multiply = (a, b) => require_dist_importing_another_entrypoint.identity(a * b);
    exports.multiply = multiply;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ src/index.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export let identity = (x) => x;
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ src/multiply.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    import { identity } from "./index";

    export let multiply = (a, b) => identity(a * b);
  `);

  let { identity } = require(tmpPath);
  assert.strictEqual(identity(20), 20);

  let { multiply } = require(path.join(tmpPath, "multiply"));

  assert.strictEqual(multiply(2, 3), 6);
});

test("multiple entrypoints", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify({
      name: "multiple-entrypoints",
      main: "dist/multiple-entrypoints.cjs.js",
      module: "dist/multiple-entrypoints.esm.js",
      exports: {
        ".": {
          types: "./dist/multiple-entrypoints.cjs.js",
          module: "./dist/multiple-entrypoints.esm.js",
          default: "./dist/multiple-entrypoints.cjs.js",
        },
        "./multiply": {
          types: "./dist/multiple-entrypoints-multiply.cjs.js",
          module: "./dist/multiple-entrypoints-multiply.esm.js",
          default: "./dist/multiple-entrypoints-multiply.cjs.js",
        },
        "./package.json": "./package.json",
      },
      preconstruct: {
        exports: true,
        entrypoints: ["index.js", "multiply.js"],
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          importsConditions: true,
          distInRoot: true,
        },
      },
    }),
    "multiply/package.json": JSON.stringify({
      main: "../dist/multiple-entrypoints-multiply.cjs.js",
      module: "../dist/multiple-entrypoints-multiply.esm.js",
    }),
    "src/index.js": js`
      export let sum = (a, b) => a + b;
    `,
    "src/multiply.js": js`
      export let multiply = (a, b) => a * b;
    `,
    "runtime-blah.js": js`
      const { multiply } = require("multiple-entrypoints/multiply");
      console.log(multiply(2, 2) + "");
    `,
  });

  await build(dir);

  expect(await getFiles(dir, ["**/dist/**"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints-multiply.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/multiply.js
    let multiply = (a, b) => a * b;
    exports.multiply = multiply;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints-multiply.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/multiply.js
    let multiply = (a, b) => a * b;
    export { multiply };

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    // src/index.js
    let sum = (a, b) => a + b;
    exports.sum = sum;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/multiple-entrypoints.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    // src/index.js
    let sum = (a, b) => a + b;
    export { sum };

  `);
  let node = await spawn("node", ["runtime-blah.js"], { cwd: dir });

  expect(node.stdout.toString("utf8")).toMatchInlineSnapshot(`
    "4
    "
  `);
  expect(node.stderr.toString("utf8")).toMatchInlineSnapshot(`""`);
  assert.strictEqual(node.code, 0);
});
