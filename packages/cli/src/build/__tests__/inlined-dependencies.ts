import assert from "node:assert/strict";
import * as fs from "fs-extra";
import path from "path";
import spawn from "spawndamnit";
import { pathToFileURL } from "url";
import build from "../";
import dev from "../../dev";
import fix from "../../fix";
import validate from "../../validate";
import {
  getDist,
  js,
  repoNodeModules,
  testdir,
  ts,
  typescriptFixture,
} from "../../../test-utils";

jest.setTimeout(30000);

type Json = Record<string, any>;
type Files = Parameters<typeof testdir>[0];

const inlined = (...names: string[]) => ({
  devDependencies: Object.fromEntries(names.map((name) => [name, "*"])),
  preconstruct: { inlinedDependencies: names },
});

/** Creates a project with a package named consumer */
const createProject = (consumer: Json, files: Files, root: Json = {}) =>
  testdir({
    "package.json": JSON.stringify({
      name: "monorepo",
      ...root,
      preconstruct: { packages: ["packages/*"], ...root.preconstruct },
    }),
    "babel.config.js": js`
      module.exports = {
        presets: [
          [
            ${JSON.stringify(require.resolve("@babel/preset-env"))},
            { targets: { node: 14 } },
          ],
          ${JSON.stringify(require.resolve("@babel/preset-typescript"))},
        ],
      };
    `,
    "packages/consumer/package.json": JSON.stringify({
      name: "consumer",
      main: "dist/consumer.cjs.js",
      module: "dist/consumer.esm.js",
      ...consumer,
    }),
    "packages/consumer/src/index.js": js`
      export { value } from "lib";
    `,
    ...files,
  });

/** A private package in the repository that Preconstruct doesn't build */
const internalPackage = (files: Record<string, string>, json: Json = {}) => ({
  "node_modules/lib": { kind: "symlink" as const, path: "internal/lib" },
  "internal/lib/package.json": JSON.stringify({
    name: "lib",
    private: true,
    main: "src/index.js",
    ...json,
  }),
  ...Object.fromEntries(
    Object.entries(files).map(([name, content]) => [
      `internal/lib/${name}`,
      content,
    ])
  ),
});

const installedPackage = (
  name: string,
  files: Record<string, string>,
  json: Json = {}
) => ({
  [`node_modules/${name}/package.json`]: JSON.stringify({ name, ...json }),
  ...Object.fromEntries(
    Object.entries(files).map(([filename, content]) => [
      `node_modules/${name}/${filename}`,
      content,
    ])
  ),
});

/** Runs outside of Jest so that Jest's module system isn't involved */
async function run(dir: string, filename: string, env: string = "development") {
  let file = path.join(dir, "packages/consumer/dist", filename);
  if (filename.endsWith(".esm.js")) {
    await fs.copy(file, file.replace(/\.js$/, ".mjs"));
    file = file.replace(/\.js$/, ".mjs");
  }
  // this isn't using node -e because that has exports and require as globals
  const runner = path.join(dir, "run.mjs");
  await fs.writeFile(
    runner,
    js`
      import * as namespace from ${JSON.stringify(pathToFileURL(file).href)};
      console.log(
        JSON.stringify(${
          filename.endsWith(".esm.js") ? "namespace" : "namespace.default"
        })
      );
    `
  );
  const { code, stdout, stderr } = await spawn("node", [runner], {
    env: { ...process.env, NODE_ENV: env },
  });
  assert.equal(code, 0, stderr.toString());
  return JSON.parse(stdout.toString());
}

/** Inlined dependencies are removed so that the output can't depend on them */
async function buildAndUninstall(dir: string) {
  await build(dir);
  await fs.remove(path.join(dir, "node_modules"));
  await fs.remove(path.join(dir, "packages/consumer/node_modules"));
}

test("inlines a private package and keeps the dependencies of the consumer external", async () => {
  const dir = await createProject(
    { ...inlined("lib"), dependencies: { external: "*" } },
    {
      ...internalPackage({
        "src/index.js": js`
          export { external } from "external/something";
          export { value } from "./value";
        `,
        "src/value.ts": ts`
          export const value: number = 1;
        `,
        "other.js": js`
          export const other = 2;
        `,
      }),
      "packages/consumer/src/index.js": js`
        export * from "lib";
        export * from "lib/other";
      `,
    }
  );
  await build(dir);
  expect(await getDist(path.join(dir, "packages/consumer")))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/consumer.cjs.dev.js, dist/consumer.cjs.prod.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    Object.defineProperty(exports, '__esModule', { value: true });

    var something = require('external/something');

    const value = 1;

    const other = 2;

    Object.defineProperty(exports, 'external', {
    	enumerable: true,
    	get: function () { return something.external; }
    });
    exports.other = other;
    exports.value = value;

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/consumer.cjs.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    'use strict';

    if (process.env.NODE_ENV === "production") {
      module.exports = require("./consumer.cjs.prod.js");
    } else {
      module.exports = require("./consumer.cjs.dev.js");
    }

    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ dist/consumer.esm.js ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    export { external } from 'external/something';

    const value = 1;

    const other = 2;

    export { other, value };

  `);
});

test("inlines the source of a package that is built by Preconstruct", async () => {
  const lib = {
    "node_modules/lib": { kind: "symlink" as const, path: "packages/lib" },
    "packages/lib/package.json": JSON.stringify({
      name: "lib",
      main: "dist/lib.cjs.js",
      preconstruct: { entrypoints: ["index.js", "sub.js"] },
    }),
    "packages/lib/sub/package.json": JSON.stringify({
      main: "dist/lib-sub.cjs.js",
    }),
    "packages/lib/src/index.js": `export const value = "source";`,
    "packages/lib/src/sub.js": `export const sub = "source";`,
  };
  const dir = await createProject(inlined("lib"), {
    ...lib,
    "packages/consumer/src/index.js": js`
      export { value } from "lib";
      export { sub } from "lib/sub";
    `,
  });
  await build(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), {
    value: "source",
    sub: "source",
  });

  await fs.writeFile(
    path.join(dir, "packages/consumer/src/index.js"),
    `export { value } from "lib/dist/lib.cjs.js";`
  );
  await assert.rejects(build(dir), {
    message:
      '🎁 consumer "lib/dist/lib.cjs.js" is imported by "src/index.js" but it is not an entrypoint of "lib"',
  });
});

test("inlines CommonJS packages", async () => {
  const dir = await createProject(inlined("lib", "transitive"), {
    ...installedPackage("lib", {
      "index.js": js`
        if (process.env.NODE_ENV === "production") {
          module.exports = require("./prod");
        } else {
          module.exports = require("./dev");
        }
      `,
      "prod.js": `exports.value = "prod";`,
      "dev.js": js`
        exports.value = [
          "dev",
          require("path").posix.join("a", "b"),
          require("transitive").value,
          require("./data.json").value,
        ].join();
      `,
      "data.json": JSON.stringify({ value: "json" }),
    }),
    ...installedPackage("transitive", {
      "index.js": `exports.value = "transitive";`,
    }),
  });
  await buildAndUninstall(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), {
    value: "dev,a/b,transitive,json",
  });
  assert.deepEqual(await run(dir, "consumer.cjs.js", "production"), {
    value: "prod",
  });
});

test("inlines ES modules from the node_modules directory of the consumer", async () => {
  const dir = await createProject(inlined("lib"), {
    "packages/consumer/node_modules/lib/package.json": JSON.stringify({
      name: "lib",
      exports: { import: "./index.mjs", require: "./nope.js" },
    }),
    "packages/consumer/node_modules/lib/index.mjs": `export * from "./value.mjs";`,
    "packages/consumer/node_modules/lib/value.mjs": `export const value = 1;`,
  });
  await buildAndUninstall(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), { value: 1 });
});

test("CommonJS packages use the CommonJS files of the packages that they require", async () => {
  const dir = await createProject(inlined("lib", "dual"), {
    ...installedPackage("lib", {
      "index.js": `exports.value = require("dual")() + require("./local")();`,
      "local.js": `module.exports = () => "cjs";`,
      "local.mjs": `export default () => "esm";`,
    }),
    ...installedPackage(
      "dual",
      {
        "index.js": `module.exports = () => "cjs ";`,
        "index.mjs": `export default () => "esm ";`,
      },
      { exports: { import: "./index.mjs", require: "./index.js" } }
    ),
  });
  await buildAndUninstall(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), { value: "cjs cjs" });
});

test("inlines ES modules that use require and compiled helpers", async () => {
  const dir = await createProject(inlined("lib", "transitive"), {
    ...installedPackage(
      "lib",
      {
        "index.js": js`
          import { posix } from "path";
          var __assign = (this && this.__assign) || Object.assign;
          const { transitive } = require("transitive");
          export const value = __assign({ transitive }, { path: posix.join("a", "b") });
        `,
      },
      { module: "index.js" }
    ),
    ...installedPackage("transitive", {
      "index.js": `exports.transitive = 1;`,
    }),
  });
  await buildAndUninstall(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), {
    value: { transitive: 1, path: "a/b" },
  });
});

test("checks for CommonJS in ES modules are preserved", async () => {
  const dir = await createProject(
    inlined("lib"),
    installedPackage(
      "lib",
      {
        "index.js": js`
          const freeExports = typeof exports == "object" && exports;
          export const value = !!freeExports;
        `,
      },
      { module: "index.js" }
    )
  );
  await buildAndUninstall(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), { value: true });
  assert.deepEqual(await run(dir, "consumer.esm.js"), { value: false });
});

test("the browser field can replace a listed package", async () => {
  const dir = await createProject(
    {
      ...inlined("lib", "transitive"),
      browser: {
        "./dist/consumer.cjs.js": "./dist/consumer.browser.cjs.js",
        "./dist/consumer.esm.js": "./dist/consumer.browser.esm.js",
      },
    },
    {
      ...installedPackage(
        "lib",
        {
          "index.js": `exports.value = require("transitive");`,
          "browser.js": `module.exports = "browser";`,
        },
        { browser: { transitive: "./browser.js" } }
      ),
      ...installedPackage("transitive", {
        "index.js": `module.exports = "node";`,
      }),
    }
  );
  await buildAndUninstall(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), { value: "node" });
  assert.deepEqual(await run(dir, "consumer.browser.cjs.js"), {
    value: "browser",
  });
});

test("a listed package with the name of a builtin is inlined", async () => {
  const dir = await createProject(inlined("events"), {
    ...installedPackage("events", {
      "index.js": `export const value = "installed";`,
    }),
    "packages/consumer/src/index.js": `export { value } from "events";`,
  });
  await buildAndUninstall(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), { value: "installed" });
});

test("the browser build uses the browser field of an inlined dependency", async () => {
  const dir = await createProject(
    {
      ...inlined("lib"),
      browser: {
        "./dist/consumer.cjs.js": "./dist/consumer.browser.cjs.js",
        "./dist/consumer.esm.js": "./dist/consumer.browser.esm.js",
      },
    },
    installedPackage(
      "lib",
      {
        "index.js": js`
          import fs from "fs";
          import platform from "./node.js";
          export const value = platform + typeof fs.readFileSync;
        `,
        "node.js": `export default "node ";`,
        "browser.js": `export default "browser ";`,
      },
      { browser: { fs: false, "./node.js": "./browser.js" } }
    )
  );
  await buildAndUninstall(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), {
    value: "node function",
  });
  assert.deepEqual(await run(dir, "consumer.browser.cjs.js"), {
    value: "browser undefined",
  });
});

test("the conditions of a build are used to resolve inlined dependencies", async () => {
  const dir = await createProject(
    {
      ...inlined("lib"),
      imports: {
        "#own": { worker: "./src/worker.js", default: "./src/own.js" },
      },
    },
    {
      ...installedPackage(
        "lib",
        {
          "worker.js": `export const value = "worker";`,
          "index.js": `export const value = "default";`,
        },
        { exports: { worker: "./worker.js", default: "./index.js" } }
      ),
      "packages/consumer/src/index.js": js`
        export { value } from "lib";
        export { own } from "#own";
      `,
      "packages/consumer/src/worker.js": `export const own = "worker";`,
      "packages/consumer/src/own.js": `export const own = "default";`,
    },
    {
      preconstruct: {
        exports: true,
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: { importsConditions: true },
      },
    }
  );
  await fix(dir);
  await buildAndUninstall(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), {
    value: "default",
    own: "default",
  });
  assert.deepEqual(await run(dir, "consumer.worker.cjs.js"), {
    value: "worker",
    own: "worker",
  });
});

test("use client directives in inlined dependencies are preserved", async () => {
  const dir = await createProject(
    inlined("lib"),
    installedPackage("lib", {
      "index.js": `export { value } from "./client.js";`,
      "client.js": `"use client";\nexport const value = 1;`,
    })
  );
  await buildAndUninstall(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), { value: 1 });
  const dist = path.join(dir, "packages/consumer/dist");
  const clientChunk = (await fs.readdir(dist)).find((x) =>
    /^client-.+\.esm\.js$/.test(x)
  );
  assert(clientChunk);
  assert.match(
    await fs.readFile(path.join(dist, clientChunk), "utf8"),
    /^'use client';/
  );
});

test("inlined dependencies can be used along with UMD builds", async () => {
  const dir = await createProject(
    {
      "umd:main": "dist/consumer.umd.min.js",
      devDependencies: { lib: "*" },
      preconstruct: { inlinedDependencies: ["lib"], umdName: "consumer" },
    },
    installedPackage("lib", { "index.js": `export const value = 1;` })
  );
  await buildAndUninstall(dir);
  assert.deepEqual(await run(dir, "consumer.umd.min.js"), { value: 1 });
});

test("dev compiles inlined packages", async () => {
  const dir = await createProject(
    inlined("lib"),
    internalPackage({
      "src/index.js": `export { value } from "./value";`,
      "src/value.js": `export const value = 1;`,
    })
  );
  await dev(dir);
  assert.deepEqual(await run(dir, "consumer.cjs.js"), { value: 1 });
});

describe("resolution errors", () => {
  const importsOther = internalPackage({
    "src/index.js": `export { value } from "other";`,
  });
  const requiresOther = installedPackage("lib", {
    "index.js": `exports.value = require("other").value;`,
  });
  const other = installedPackage("other", {
    "index.js": `exports.value = 1;`,
  });
  const cases: Record<string, [consumer: Json, files: Files, error: string]> = {
    "unlisted import of an inlined package": [
      inlined("lib"),
      { ...importsOther, ...other },
      '"other" is imported by "../../internal/lib/src/index.js" in the inlined package "lib" but the package is not specified in dependencies, peerDependencies or preconstruct.inlinedDependencies',
    ],
    "unlisted require of an inlined package": [
      inlined("lib"),
      { ...requiresOther, ...other },
      '"other" is imported by "../../node_modules/lib/index.js" in the inlined package "lib" but the package is not specified in dependencies, peerDependencies or preconstruct.inlinedDependencies',
    ],
    "external require of an inlined package": [
      { ...inlined("lib"), dependencies: { other: "*" } },
      { ...requiresOther, ...other },
      '"other" is required by "../../node_modules/lib/index.js" but inlined modules can only require Node.js builtins and other inlined dependencies, not packages in dependencies or peerDependencies',
    ],
    "unlisted import of the package itself": [
      inlined("lib"),
      {
        ...internalPackage({ "src/index.js": "export const value = 1;" }),
        ...other,
        "packages/consumer/src/index.js": js`
          export { value } from "lib";
          import "other";
        `,
      },
      '"other" is imported by "src/index.js" but the package is not specified in dependencies or peerDependencies',
    ],
    "package that isn't installed": [
      inlined("lib"),
      {},
      '"lib" is imported by "src/index.js" but it could not be resolved, make sure that the package is installed and that it exports this',
    ],
    "unsupported file": [
      inlined("lib"),
      installedPackage("lib", { "index.css": "a {}" }, { main: "index.css" }),
      '"lib" is imported by "src/index.js" but it resolves to "../../node_modules/lib/index.css" and only .js, .mjs, .cjs and .json files can be inlined from there',
    ],
    "unlisted require in an ES module": [
      inlined("lib"),
      {
        ...installedPackage("lib", {
          "index.js": `export const value = require("other").value;`,
        }),
        ...other,
      },
      '"other" is imported by "../../node_modules/lib/index.js" in the inlined package "lib" but the package is not specified in dependencies, peerDependencies or preconstruct.inlinedDependencies',
    ],
    "CommonJS source that needs a Babel helper": [
      inlined("lib"),
      {
        ...internalPackage({
          "src/index.js": js`
            class Value {
              #value = 1;
              static has = (x) => #value in x;
            }
            exports.value = Value.has(new Value());
          `,
        }),
      },
      '"../../internal/lib/src/index.js" assigns to CommonJS exports but it is an ES module after being compiled with Babel so it can\'t be inlined, use ES module syntax instead',
    ],
    "circular CommonJS package": [
      inlined("lib"),
      installedPackage("lib", {
        "index.js": `exports.value = require("./other").other;`,
        "other.js": `exports.other = () => require("./index").value;`,
      }),
      '"../../node_modules/lib/index.js" is a CommonJS module that is part of a circular dependency so it can\'t be inlined',
    ],
    "unlisted package with the name of a builtin": [
      inlined("lib"),
      installedPackage("lib", {
        "index.js": `exports.value = require("string_decoder/");`,
      }),
      '"string_decoder/" is imported by "../../node_modules/lib/index.js" in the inlined package "lib" but the package is not specified in dependencies, peerDependencies or preconstruct.inlinedDependencies',
    ],
    "CommonJS package with a directive": [
      inlined("lib"),
      installedPackage("lib", {
        "index.js": `"use client";\nexports.value = 1;`,
      }),
      '"../../node_modules/lib/index.js" has a "use client" directive but CommonJS modules with directives can\'t be inlined',
    ],
    "relative import that leaves the inlined package": [
      inlined("lib"),
      {
        ...internalPackage({
          "src/index.js": `export { value } from "../../../packages/consumer/src/value";`,
        }),
        "packages/consumer/src/value.js": "export const value = 1;",
      },
      '"../../../packages/consumer/src/value" is imported by "../../internal/lib/src/index.js" in the inlined package "lib" but it could not be resolved to a module inside of that package',
    ],
    "relative import of an inlined package": [
      inlined("lib"),
      {
        ...internalPackage({ "src/index.js": "export const value = 1;" }),
        "packages/consumer/src/index.js": js`
          export { value } from "lib";
          export * from "../../../internal/lib/src/index";
        `,
      },
      'all relative imports in a package should only import modules inside of their package directory but "src/index.js" is importing "../../../internal/lib/src/index"',
    ],
    "export * from a CommonJS package": [
      inlined("lib"),
      {
        ...installedPackage("lib", { "index.js": "exports.value = 1;" }),
        "packages/consumer/src/index.js": `export * from "lib";`,
      },
      '"src/index.js" has `export * from "lib"` but that is an inlined CommonJS module so its exports can\'t be determined, export the names that you need explicitly instead',
    ],
  };
  test.each(Object.entries(cases))(
    "%s",
    async (_, [consumer, files, error]) => {
      const dir = await createProject(consumer, files);
      await assert.rejects(build(dir), { message: `🎁 consumer ${error}` });
    }
  );
});

describe("config errors", () => {
  const cases: Record<string, [consumer: Json, message: string]> = {
    "not in devDependencies": [
      { preconstruct: { inlinedDependencies: ["lib"] } },
      '"lib" is specified in preconstruct.inlinedDependencies but it is not specified in devDependencies',
    ],
    "in dependencies": [
      { ...inlined("lib"), dependencies: { lib: "*" } },
      '"lib" is specified in preconstruct.inlinedDependencies so it must not be specified in dependencies, inlined dependencies should only be in devDependencies',
    ],
    "in peerDependencies": [
      { ...inlined("lib"), peerDependencies: { lib: "*" } },
      '"lib" is specified in preconstruct.inlinedDependencies so it must not be specified in peerDependencies, inlined dependencies should only be in devDependencies',
    ],
    "not an array": [
      { preconstruct: { inlinedDependencies: "lib" } },
      'the "preconstruct.inlinedDependencies" field must be an array of package names if it is present',
    ],
  };
  test.each(Object.entries(cases))("%s", async (_, [consumer, message]) => {
    const dir = await createProject(consumer, {});
    await assert.rejects(validate(dir), { message });
  });
});

describe("declarations", () => {
  const libFiles = {
    "src/index.ts": ts`
      import type { Transitive } from "transitive";
      export interface Value {
        value: number;
      }
      export const getValue = (): Value => ({ value: 1 });
      export const getTransitive = (): Transitive => ({ transitive: 1 });
    `,
  };
  const createTsProject = (source: string) =>
    createProject(inlined("lib"), {
      ...internalPackage(libFiles, { main: "src/index.ts" }),
      ...installedPackage(
        "transitive",
        { "index.d.ts": "export interface Transitive { transitive: number }" },
        { types: "index.d.ts" }
      ),
      "node_modules/typescript": {
        kind: "symlink",
        path: path.join(repoNodeModules, "typescript"),
      },
      "tsconfig.json": typescriptFixture["tsconfig.json"],
      "packages/consumer/src/index.js": `export * from "./main";`,
      "packages/consumer/src/index.d.ts": `export * from "./main";`,
      "packages/consumer/src/main.ts": source,
    });

  test("inlined dependencies can be used when their types aren't exposed", async () => {
    const dir = await createTsProject(ts`
      import { getValue } from "lib";
      export const value: number = getValue().value;
    `);
    await buildAndUninstall(dir);
    assert.deepEqual(await run(dir, "consumer.cjs.js"), { value: 1 });
  });

  test("types of a package in a sibling directory with the same prefix aren't treated as own", async () => {
    const dir = await createProject(inlined("lib"), {
      "node_modules/lib": { kind: "symlink", path: "packages/consumer-lib" },
      "node_modules/typescript": {
        kind: "symlink",
        path: path.join(repoNodeModules, "typescript"),
      },
      "tsconfig.json": typescriptFixture["tsconfig.json"],
      "packages/consumer-lib/package.json": JSON.stringify({
        name: "lib",
        main: "dist/lib.cjs.js",
        types: "src/index.ts",
      }),
      "packages/consumer-lib/src/index.ts": "export const value: number = 1;",
      "packages/consumer/src/index.d.ts": `export { value } from "lib";`,
    });
    await assert.rejects(
      build(dir),
      /"src\/index\.d\.ts" reference "lib" but types from packages/
    );
  });

  test.each([
    [
      "re-export",
      `export { getValue } from "lib";`,
      /"src\/main\.ts" reference "lib" but types from packages in preconstruct\.inlinedDependencies aren't inlined/,
    ],
    [
      "inferred type",
      `import { getValue } from "lib"; export const get = () => getValue();`,
      /"src\/main\.ts" reference "(lib|\.\.\/\.\.\/\.\.\/internal\/lib\/src(\/index)?)" but/,
    ],
    [
      "inferred type of a transitive dependency",
      `import { getTransitive } from "lib"; export const get = () => getTransitive();`,
      /"src\/main\.ts" reference "transitive" but the package is not specified in dependencies or peerDependencies/,
    ],
    [
      "module augmentation",
      `declare module "lib" { interface Value { other: string } }\nexport const value = 1;`,
      /"src\/main\.ts" reference "lib" but types from packages in preconstruct\.inlinedDependencies aren't inlined/,
    ],
  ])("%s", async (_, source, error) => {
    const dir = await createTsProject(source);
    await assert.rejects(build(dir), error);
  });
});
