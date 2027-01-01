import assert from "node:assert/strict";
import path from "path";
import fix from "../fix";
import validate from "../validate";
import {
  logMock,
  modifyPkg,
  getPkg,
  testdir,
  js,
  repoNodeModules,
  getFiles,
  fixtures,
  setConfirm,
  stub,
} from "../../test-utils";
import { JSONValue } from "../utils";

test("reports correct result on valid package", async () => {
  let tmpPath = await testdir(fixtures.validPackage);

  await validate(tmpPath);
  expect(logMock.log.calls).toMatchInlineSnapshot(`
    [
      [
        "🎁 info valid-package a valid entry point exists.",
      ],
      [
        "🎁 info valid-package main field is valid",
      ],
      [
        "🎁 info valid-package module field is valid",
      ],
      [
        "🎁 info valid-package umd:main field is valid",
      ],
      [
        "🎁 success project is valid!",
      ],
    ]
  `);
});

test("no main field", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "no-main-field",
      license: "MIT",
      private: true,
    }),

    "src/index.js": js`
      // @flow

      export default "something";
    `,
  });

  try {
    await validate(tmpPath);
  } catch (e) {
    expect(e).toMatchInlineSnapshot(
      `[Error: main field was not found, expected \`"dist/no-main-field.cjs.js"\`]`
    );
    return;
  }

  assert.strictEqual(true, false);
});

test("no module", async () => {
  let tmpPath = await testdir(fixtures.noModule);

  await validate(tmpPath);
  expect(logMock.log.calls).toMatchInlineSnapshot(`
    [
      [
        "🎁 info no-module a valid entry point exists.",
      ],
      [
        "🎁 info no-module main field is valid",
      ],
      [
        "🎁 success project is valid!",
      ],
    ]
  `);
});

test("invalid browser", async () => {
  let tmpPath = await testdir(fixtures.noModule);

  await modifyPkg(tmpPath, (pkg) => {
    pkg.browser = "invalid.js";
  });
  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: browser field is invalid, found \`"invalid.js"\`, expected \`{"./dist/no-module.cjs.js":"./dist/no-module.browser.cjs.js"}\`]`
  );
});

test("valid browser", async () => {
  let tmpPath = await testdir(fixtures.validPackage);

  await modifyPkg(tmpPath, (pkg) => {
    pkg.browser = {
      ["./dist/valid-package.cjs.js"]: "./dist/valid-package.browser.cjs.js",
      ["./dist/valid-package.esm.js"]: "./dist/valid-package.browser.esm.js",
    };
  });

  await validate(tmpPath);
  expect(logMock.log.calls).toMatchInlineSnapshot(`
    [
      [
        "🎁 info valid-package a valid entry point exists.",
      ],
      [
        "🎁 info valid-package main field is valid",
      ],
      [
        "🎁 info valid-package module field is valid",
      ],
      [
        "🎁 info valid-package umd:main field is valid",
      ],
      [
        "🎁 info valid-package browser field is valid",
      ],
      [
        "🎁 success project is valid!",
      ],
    ]
  `);
});

test("monorepo single package", async () => {
  let tmpPath = await testdir(fixtures.monorepoSinglePackage);

  await validate(tmpPath);
  expect(logMock.log.calls).toMatchInlineSnapshot(`
    [
      [
        "🎁 info @some-scope/package-two-single-package a valid entry point exists.",
      ],
      [
        "🎁 info @some-scope/package-two-single-package main field is valid",
      ],
      [
        "🎁 success project is valid!",
      ],
    ]
  `);
});

test("one-entrypoint-with-browser-field-one-without", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "one-entrypoint-with-browser-field-one-without",
      main: "dist/one-entrypoint-with-browser-field-one-without.cjs.js",
      module: "dist/one-entrypoint-with-browser-field-one-without.esm.js",

      preconstruct: {
        entrypoints: ["index.js", "multiply.js"],
      },
    }),

    "multiply/package.json": JSON.stringify({
      main:
        "dist/one-entrypoint-with-browser-field-one-without-multiply.cjs.js",
      module:
        "dist/one-entrypoint-with-browser-field-one-without-multiply.esm.js",
      browser: {
        "./dist/one-entrypoint-with-browser-field-one-without-multiply.cjs.js":
          "./dist/one-entrypoint-with-browser-field-one-without-multiply.browser.cjs.js",
        "./dist/one-entrypoint-with-browser-field-one-without-multiply.esm.js":
          "./dist/one-entrypoint-with-browser-field-one-without-multiply.browser.esm.js",
      },
    }),

    "src/identity.js": js`
      export let identity = (x) => x;
    `,

    "src/multiply.js": js`
      import { identity } from "./identity";

      export let multiply = (a, b) => identity(a * b);
    `,

    "src/index.js": js`
      import { identity } from "./identity";

      export let sum = (a, b) => identity(a + b);
    `,
  });
  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: one-entrypoint-with-browser-field-one-without/multiply has a browser build but one-entrypoint-with-browser-field-one-without does not have a browser build. Entrypoints in a package must either all have a particular build type or all not have a particular build type.]`
  );
});

test("create package.json for an entrypoint", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "entrypoint-pkg-json-missing",
      main: "dist/entrypoint-pkg-json-missing.cjs.js",
      module: "dist/entrypoint-pkg-json-missing.esm.js",

      preconstruct: {
        entrypoints: ["index.js", "other.js"],
      },
    }),

    "src/index.js": js`
      export default "something";
    `,

    "src/other.js": js`
      export default "something";
    `,
  });
  let createEntrypointPkgJson = stub(async () => true);
  setConfirm("createEntrypointPkgJson", createEntrypointPkgJson.handler);

  await validate(tmpPath);

  assert.strictEqual(createEntrypointPkgJson.calls.length, 1);

  expect(await getPkg(path.join(tmpPath, "other"))).toMatchInlineSnapshot(`
    {
      "main": "dist/entrypoint-pkg-json-missing-other.cjs.js",
      "module": "dist/entrypoint-pkg-json-missing-other.esm.js",
    }
  `);
});

test("monorepo umd with dep on other module incorrect peerDeps", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "monorepo-umd-with-dep-incorrect-peerdeps",
      main: "index.js",
      workspaces: ["packages/*"],

      preconstruct: {
        packages: ["packages/*"],

        globals: {
          react: "React",
        },
      },
    }),
    "node_modules/@some-scope-incorrect-peerdeps/package-one-umd-with-dep": {
      kind: "symlink",
      path: "packages/package-one",
    },
    "node_modules/react": {
      kind: "symlink",
      path: path.join(repoNodeModules, "..", "site", "node_modules", "react"),
    },
    "packages/package-four/package.json": JSON.stringify({
      name: "@some-scope-incorrect-peerdeps/package-four-umd-with-dep",
      main:
        "dist/some-scope-incorrect-peerdeps-package-four-umd-with-dep.cjs.js",
      "umd:main":
        "dist/some-scope-incorrect-peerdeps-package-four-umd-with-dep.umd.min.js",

      preconstruct: {
        umdName: "packageFour",
      },

      dependencies: {
        "@some-scope-incorrect-peerdeps/package-one-umd-with-dep": "1.0.0",
      },
    }),

    "packages/package-one/package.json": JSON.stringify({
      name: "@some-scope-incorrect-peerdeps/package-one-umd-with-dep",
      main:
        "dist/some-scope-incorrect-peerdeps-package-one-umd-with-dep.cjs.js",
      "umd:main":
        "dist/some-scope-incorrect-peerdeps-package-one-umd-with-dep.umd.min.js",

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
      name: "@some-scope-incorrect-peerdeps/package-three-umd-with-dep",
      main:
        "dist/some-scope-incorrect-peerdeps-package-three-umd-with-dep.cjs.js",
      "umd:main":
        "dist/some-scope-incorrect-peerdeps-package-three-umd-with-dep.umd.min.js",

      preconstruct: {
        umdName: "packageThree",
      },

      peerDependencies: {
        "@some-scope-incorrect-peerdeps/package-one-umd-with-dep": "1.0.0",
      },

      devDependencies: {
        "@some-scope-incorrect-peerdeps/package-one-umd-with-dep": "1.0.0",
      },
    }),

    "packages/package-two/package.json": JSON.stringify({
      name: "@some-scope-incorrect-peerdeps/package-two-umd-with-dep",
      main:
        "dist/some-scope-incorrect-peerdeps-package-two-umd-with-dep.cjs.js",
      "umd:main":
        "dist/some-scope-incorrect-peerdeps-package-two-umd-with-dep.umd.min.js",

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

  try {
    await validate(tmpPath);
  } catch (err) {
    expect(err).toMatchInlineSnapshot(
      `[Error: the package @some-scope-incorrect-peerdeps/package-four-umd-with-dep depends on @some-scope-incorrect-peerdeps/package-one-umd-with-dep which has a peerDependency on react but react is not specified in the dependencies or peerDependencies of @some-scope-incorrect-peerdeps/package-four-umd-with-dep. please add react to the dependencies or peerDependencies of @some-scope-incorrect-peerdeps/package-four-umd-with-dep]`
    );
    return;
  }
  assert.strictEqual(true, false);
});

test("dist not included in package", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "dist-not-included-in-pkg",
      main: "dist/dist-not-included-in-pkg.cjs.js",
      module: "dist/dist-not-included-in-pkg.esm.js",
      files: ["src"],
    }),

    "src/index.js": js`
      export default "something";
    `,
  });

  try {
    await validate(tmpPath);
  } catch (err) {
    expect(err).toMatchInlineSnapshot(
      `[Error: the dist directory isn't included in the published files for this package, please add it to the files field in the package's package.json]`
    );
    return;
  }
  assert.strictEqual(true, false);
});

test("entrypoint not included in package", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "entrypoint-not-included-in-pkg",
      main: "dist/entrypoint-not-included-in-pkg.cjs.js",
      module: "dist/entrypoint-not-included-in-pkg.esm.js",

      preconstruct: {
        entrypoints: ["index.js", "multiply.js"],
      },

      files: ["dist"],
    }),

    "multiply/package.json": JSON.stringify({
      main: "dist/entrypoint-not-included-in-pkg.cjs.js",
      module: "dist/entrypoint-not-included-in-pkg.esm.js",
    }),

    "src/multiply.js": js`
      export let multiply = (a, b) => a * b;
    `,

    "src/index.js": js`
      export let sum = (a, b) => a + b;
    `,
  });

  try {
    await validate(tmpPath);
  } catch (err) {
    expect(err).toMatchInlineSnapshot(
      `[Error: the entrypoint multiply isn't included in the published files for this package, please add it to the files field in the package's package.json]`
    );
    return;
  }
  assert.strictEqual(true, false);
});

test("root dist directory not included in package without entrypoint at root", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      files: ["other"],
      preconstruct: {
        entrypoints: ["other.js"],
      },
    }),
    "other/package.json": JSON.stringify({
      main: "dist/pkg-a.cjs.js",
    }),
    "src/other.js": js`
      export let x = true;
    `,
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(`
          [Error: the dist directory in the root of the package isn't included in the published files for this package, please add it to the files field in the package's package.json.
          though this package does not have an entrypoint at the root of the package, preconstruct will write common chunks to the root dist directory so it must be included.]
        `);
});

test("new entrypoints with old config", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg",
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",
      preconstruct: {
        source: "src/sum",
        entrypoints: [".", "multiply"],
      },
    }),

    "multiply/package.json": JSON.stringify({
      main: "dist/pkg.cjs.js",
      module: "dist/pkg.esm.js",

      preconstruct: {
        source: "../src/multiply.js",
      },
    }),

    "src/multiply.js": js`
      export let multiply = (a, b) => a * b;
    `,

    "src/sum.js": js`
      export let sum = (a, b) => a + b;
    `,
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: this package has no entrypoints but it does have some using v1's entrypoints config, please see the the changelog for how to upgrade]`
  );
});

test("multiple source files for same entrypoint", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      preconstruct: {
        entrypoints: ["other.js", "other/index.js"],
      },
    }),
    "other/package.json": JSON.stringify({
      main: "dist/pkg-a.cjs.js",
    }),
    "src/other.js": js`
      export let x = true;
    `,
    "src/other/index.js": js`
      export let x = true;
    `,
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: this package has multiple source files for the same entrypoint of pkg-a/other at src/other.js and src/other/index.js]`
  );
});

test("unexpected source option", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      preconstruct: {
        source: "src/index.js",
      },
    }),
    "src/index.js": js`
      export let x = true;
    `,
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: The source option on entrypoints no longer exists, see the changelog for how to upgrade to the new entrypoints config]`
  );
});

test("unexpected experimental flag", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      preconstruct: {
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          thisDoesNotExist: true,
        },
      },
    }),
    "src/index.js": js`
      export let x = true;
    `,
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: The experimental flag "thisDoesNotExist" in your config does not exist]`
  );
});

test("unexpected former experimental flag", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      preconstruct: {
        ___experimentalFlags_WILL_CHANGE_IN_PATCH: {
          newEntrypoints: true,
        },
      },
    }),
    "src/index.js": js`
      export let x = true;
    `,
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: The behaviour from the experimental flag "newEntrypoints" is the current behaviour now, the flag should be removed]`
  );
});

test("non-existant entrypoint", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      preconstruct: {
        entrypoints: ["index.js"],
      },
    }),
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg-a specifies a entrypoint "index.js" but the file does not exist, please create it or fix the config]`
  );
});

test("negated entrypoint", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      preconstruct: {
        entrypoints: ["index.js", "!index.js"],
      },
    }),
    "src/index.js": "",
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: 🎁 pkg-a specifies a entrypoint "index.js" but it is negated in the same config so it should be removed or the config should be fixed]`
  );
});

test("old dist filenames", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "@something/pkg-a",
      main: "dist/pkg-a.cjs.js",
    }),
    "src/index.js": "",
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: main field is invalid, found \`"dist/pkg-a.cjs.js"\`, expected \`"dist/something-pkg-a.cjs.js"\`]`
  );
  expect(logMock.log.calls).toMatchInlineSnapshot(`
    [
      [
        "🎁 info @something/pkg-a a valid entry point exists.",
      ],
      [
        "🎁 info it looks like you're using the dist filenames of Preconstruct v1, the default dist filename strategy has changed in v2",
      ],
      [
        "🎁 info you can run preconstruct fix to use the new dist filenames",
      ],
      [
        "🎁 info if you want to keep the dist filename strategy of v1, add \`"distFilenameStrategy": "unscoped-package-name"\` to the Preconstruct config in your root package.json",
      ],
    ]
  `);
});

test("just wrong dist filenames doesn't report about the changed dist filename strategy", async () => {
  let tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "@something/pkg-a",
      main: "dist/pkg-a-blah.cjs.js",
    }),
    "src/index.js": "",
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: main field is invalid, found \`"dist/pkg-a-blah.cjs.js"\`, expected \`"dist/something-pkg-a.cjs.js"\`]`
  );
  expect(logMock.log.calls).toMatchInlineSnapshot(`
    [
      [
        "🎁 info @something/pkg-a a valid entry point exists.",
      ],
    ]
  `);
});

describe("exports field config", () => {
  const exportsFieldConfigTestDir = (config: JSONValue) => {
    return testdir({
      "package.json": JSON.stringify({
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
        preconstruct: {
          exports: config,
        },
      }),
      "src/index.js": "",
    });
  };
  describe("invalid", () => {
    test("null", async () => {
      const tmpPath = await exportsFieldConfigTestDir(null);
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports" field must be a boolean or an object]`
      );
    });
    test("some string", async () => {
      const tmpPath = await exportsFieldConfigTestDir("blah");
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports" field must be a boolean or an object]`
      );
    });
    test("extra not object", async () => {
      const tmpPath = await exportsFieldConfigTestDir({ extra: "blah" });
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports.extra" field must be an object if it is present]`
      );
    });
    test("envConditions not array", async () => {
      const tmpPath = await exportsFieldConfigTestDir({ envConditions: {} });
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports.envConditions" field must be an array containing zero or more of "worker" and "browser" if it is present]`
      );
    });
    test("envConditions duplicates", async () => {
      const tmpPath = await exportsFieldConfigTestDir({
        envConditions: ["worker", "worker"],
      });
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports.envConditions" field must not have duplicates]`
      );
    });
    test("envConditions invalid condition", async () => {
      const tmpPath = await exportsFieldConfigTestDir({
        envConditions: ["worker", "asfdasfd"],
      });
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports.envConditions" field must be an array containing zero or more of "worker" and "browser" if it is present]`
      );
    });
    test("unknown key", async () => {
      const tmpPath = await exportsFieldConfigTestDir({
        something: true,
      });
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports" field contains an unknown key "something"]`
      );
    });
    test("invalid importConditionDefaultExport", async () => {
      const tmpPath = await exportsFieldConfigTestDir({
        importConditionDefaultExport: "something",
      });
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports.importConditionDefaultExport" field must be set to "default" or "namespace" if it is present]`
      );
    });
  });

  describe("true", () => {
    const configsEquivalentToTrue = [
      {},
      { envConditions: [] },
      { envConditions: [], extra: {} },
      { extra: {} },
      { envConditions: [], importConditionDefaultExport: "namespace" },
      {
        envConditions: [],
        extra: {},
        importConditionDefaultExport: "namespace",
      },
      { extra: {}, importConditionDefaultExport: "namespace" },
      { importConditionDefaultExport: "namespace" },
      true,
    ];
    for (const config of configsEquivalentToTrue) {
      test(`${JSON.stringify(config)}`, async () => {
        const tmpPath = await exportsFieldConfigTestDir(config);
        await validate(tmpPath);
      });
    }
  });
  describe("false", () => {
    const configsEquivalentToFalse = [false, undefined];
    for (const config of configsEquivalentToFalse) {
      test(`${JSON.stringify(config)}`, async () => {
        const tmpPath = await testdir({
          "package.json": JSON.stringify({
            name: "pkg-a",
            main: "dist/pkg-a.cjs.js",
            module: "dist/pkg-a.esm.js",
            preconstruct: {
              exports: config,
            },
          }),
          "src/index.js": "",
        });
        await validate(tmpPath);
      });
    }
  });
  test('{ "importConditionDefaultExport": "default" }', async () => {
    const tmpPath = await testdir({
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
          exports: {
            importConditionDefaultExport: "default",
          },
        },
      }),
      "src/index.js": "",
    });
    await validate(tmpPath);
  });
});

describe("project level exports field config", () => {
  const exportsFieldConfigTestDir = (config: JSONValue) => {
    return testdir({
      "package.json": JSON.stringify({
        name: "repo",
        preconstruct: {
          exports: config,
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
            default: "./dist/pkg-a.cjs.js",
          },
          "./package.json": "./package.json",
        },
      }),
      "packages/pkg-a/src/index.js": "",
    });
  };

  describe("invalid", () => {
    test("null", async () => {
      const tmpPath = await exportsFieldConfigTestDir(null);
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports" field must be a boolean or an object]`
      );
    });
    test("some string", async () => {
      const tmpPath = await exportsFieldConfigTestDir("blah");
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports" field must be a boolean or an object]`
      );
    });
    test("extra", async () => {
      const tmpPath = await exportsFieldConfigTestDir({
        extra: {
          "./blah": "./blah.js",
        },
      });
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports.extra" field can only be configured at the package level]`
      );
    });
    test("envConditions", async () => {
      const tmpPath = await exportsFieldConfigTestDir({
        envConditions: ["browser"],
      });
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports.envConditions" field can only be configured at the package level]`
      );
    });
    test("unknown key", async () => {
      const tmpPath = await exportsFieldConfigTestDir({
        something: true,
      });
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports" field contains an unknown key "something"]`
      );
    });
    test("invalid importConditionDefaultExport", async () => {
      const tmpPath = await exportsFieldConfigTestDir({
        importConditionDefaultExport: "something",
      });
      await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
        `[Error: the "preconstruct.exports.importConditionDefaultExport" field must be set to "default" or "namespace" if it is present]`
      );
    });
  });
  describe("true", () => {
    const configsEquivalentToTrue = [
      {},
      { importConditionDefaultExport: "namespace" },
      true,
    ];
    for (const config of configsEquivalentToTrue) {
      test(`${JSON.stringify(config)}`, async () => {
        const tmpPath = await exportsFieldConfigTestDir(config);
        await validate(tmpPath);
      });
    }
  });
  test('{ "importConditionDefaultExport": "default" }', async () => {
    const tmpPath = await testdir({
      "package.json": JSON.stringify({
        name: "repo",
        preconstruct: {
          exports: {
            importConditionDefaultExport: "default",
          },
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
      }),
      "packages/pkg-a/src/index.js": "",
    });
    await validate(tmpPath);
  });
});

test("no module field with exports field", async () => {
  const tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      preconstruct: {
        exports: true,
      },
    }),
    "src/index.js": "",
  });
  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: when using the exports field, the module field must also be specified]`
  );
});

test("has browser field but no browser condition", async () => {
  const tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      browser: {
        "./dist/pkg-a.cjs.js": "./dist/pkg-a.browser.cjs.js",
        "./dist/pkg-a.esm.js": "./dist/pkg-a.browser.esm.js",
      },
      preconstruct: {
        exports: true,
      },
    }),
    "src/index.js": "",
  });
  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(`
          [Error: 🎁 pkg-a the exports field is configured and the browser field exists in this package but it is not specified in the preconstruct.exports.envConditions field
          🎁 pkg-a browser field is invalid, found \`{"./dist/pkg-a.cjs.js":"./dist/pkg-a.browser.cjs.js","./dist/pkg-a.esm.js":"./dist/pkg-a.browser.esm.js"}\`, expected \`{"./dist/pkg-a.esm.js":"./dist/pkg-a.browser.esm.js"}\`]
        `);
});

test("has browser condition but no browser field", async () => {
  const tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      preconstruct: {
        exports: {
          envConditions: ["browser"],
        },
      },
    }),
    "src/index.js": "",
  });
  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: the exports field is configured and the browser condition is set in preconstruct.exports.envConditions but the field is not present at the top-level]`
  );
});

test("preconstruct.exports: true no exports field", async () => {
  const tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      module: "dist/pkg-a.esm.js",
      preconstruct: {
        exports: true,
      },
    }),
    "src/index.js": "",
  });
  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: exports field was not found, expected \`{".":{"module":"./dist/pkg-a.esm.js","default":"./dist/pkg-a.cjs.js"},"./package.json":"./package.json"}\`]`
  );
});

test("experimental exports flag is removed", async () => {
  const tmpPath = await testdir({
    "package.json": JSON.stringify(
      {
        name: "repo",
        preconstruct: {
          packages: ["packages/*"],
          exports: true,
          ___experimentalFlags_WILL_CHANGE_IN_PATCH: { exports: true },
        },
      },
      null,
      2
    ),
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
    "packages/pkg-a/src/index.js": "",
  });
  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: The behaviour from the experimental flag "exports" is the current behaviour now, the flag should be removed]`
  );
});

test("type: module removes package.json", async () => {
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
    "multiply/package.json": JSON.stringify({
      name: "multiple-entrypoints/multiply",
      main: "dist/multiple-entrypoints-multiply.cjs.js",
      module: "dist/multiple-entrypoints-multiply.esm.js",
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
  });

  setConfirm("deleteEntrypointPkgJson", async () => true);

  await validate(dir);

  expect(await getFiles(dir, ["**/package.json"])).toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ package.json ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    {"name":"multiple-entrypoints","type":"module","exports":{".":"./dist/multiple-entrypoints.js","./multiply":"./dist/multiple-entrypoints-multiply.js","./package.json":"./package.json"},"preconstruct":{"exports":true,"entrypoints":["index.ts","multiply.ts"],"___experimentalFlags_WILL_CHANGE_IN_PATCH":{"importsConditions":true,"distInRoot":true,"typeModule":true}}}
  `);
});

test("type: module errors on main/module/browser/umd:main fields in package.json", async () => {
  let dir = await testdir({
    "package.json": JSON.stringify(
      {
        name: "multiple-entrypoints",
        type: "module",
        main: "dist/multiple-entrypoints.cjs.js",
        module: "dist/multiple-entrypoints.esm.js",
        browser: "dist/multiple-entrypoints.browser.js",
        "umd:main": "dist/multiple-entrypoints.umd.js",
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
      },
      null,
      2
    ),
    "multiply/package.json": JSON.stringify({
      name: "multiple-entrypoints/multiply",
      main: "dist/multiple-entrypoints-multiply.cjs.js",
      module: "dist/multiple-entrypoints-multiply.esm.js",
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
  });

  setConfirm("deleteEntrypointPkgJson", async () => true);

  await expect(validate(dir)).rejects.toMatchInlineSnapshot(
    `[Error: "type": "module" packages should not use the "module" field.]`
  );
});

test("inlined dependency not in devDependencies", async () => {
  const tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export let x = true;
    `,
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: "lib" is specified in preconstruct.inlinedDependencies but it is not specified in devDependencies]`
  );
});

test("inlined dependency in dependencies", async () => {
  const tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      dependencies: {
        lib: "1.0.0",
      },
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export let x = true;
    `,
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: "lib" is specified in preconstruct.inlinedDependencies so it must not be specified in dependencies, inlined dependencies should only be in devDependencies]`
  );
});

test("inlined dependency in peerDependencies", async () => {
  const tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      peerDependencies: {
        lib: "1.0.0",
      },
      devDependencies: {
        lib: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["lib"],
      },
    }),
    "src/index.js": js`
      export let x = true;
    `,
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: "lib" is specified in preconstruct.inlinedDependencies so it must not be specified in peerDependencies, inlined dependencies should only be in devDependencies]`
  );
});

test("inlinedDependencies not an array", async () => {
  const tmpPath = await testdir({
    "package.json": JSON.stringify({
      name: "pkg-a",
      main: "dist/pkg-a.cjs.js",
      preconstruct: {
        inlinedDependencies: "lib",
      },
    }),
    "src/index.js": js`
      export let x = true;
    `,
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: the "preconstruct.inlinedDependencies" field must be an array of package names if it is present]`
  );
});

test("imports condition added to an inlined package", async () => {
  const tmpPath = await testdir({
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
    "packages/pkg-a/package.json": JSON.stringify({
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
      devDependencies: {
        internal: "1.0.0",
      },
      preconstruct: {
        inlinedDependencies: ["internal"],
      },
    }),
    "packages/pkg-a/src/index.js": js`
      export { value } from "internal";
    `,
    "node_modules/internal": {
      kind: "symlink",
      path: "internal",
    },
    "internal/package.json": JSON.stringify({
      name: "internal",
      private: true,
      main: "src/index.js",
      imports: {
        "#env": "./src/default.js",
      },
    }),
    "internal/src/index.js": js`
      export { value } from "#env";
    `,
    "internal/src/worker.js": js`
      export const value = "worker";
    `,
    "internal/src/default.js": js`
      export const value = "default";
    `,
  });

  await validate(tmpPath);

  await modifyPkg(path.join(tmpPath, "internal"), (pkg) => {
    pkg.imports = {
      "#env": {
        worker: "./src/worker.js",
        default: "./src/default.js",
      },
    };
  });

  await expect(validate(tmpPath)).rejects.toMatchInlineSnapshot(
    `[Error: exports field is invalid, found \`{".":{"types":"./dist/pkg-a.cjs.js","module":"./dist/pkg-a.esm.js","default":"./dist/pkg-a.cjs.js"},"./package.json":"./package.json"}\`, expected \`{".":{"types":"./dist/pkg-a.cjs.js","worker":{"module":"./dist/pkg-a.worker.esm.js","default":"./dist/pkg-a.worker.cjs.js"},"module":"./dist/pkg-a.esm.js","default":"./dist/pkg-a.cjs.js"},"./package.json":"./package.json"}\`]`
  );

  await fix(tmpPath);
  await validate(tmpPath);

  expect(await getFiles(path.join(tmpPath, "packages/pkg-a"), ["package.json"]))
    .toMatchInlineSnapshot(`
    ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ package.json ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯
    {
      "name": "pkg-a",
      "main": "dist/pkg-a.cjs.js",
      "module": "dist/pkg-a.esm.js",
      "exports": {
        ".": {
          "types": "./dist/pkg-a.cjs.js",
          "worker": {
            "module": "./dist/pkg-a.worker.esm.js",
            "default": "./dist/pkg-a.worker.cjs.js"
          },
          "module": "./dist/pkg-a.esm.js",
          "default": "./dist/pkg-a.cjs.js"
        },
        "./package.json": "./package.json"
      },
      "devDependencies": {
        "internal": "1.0.0"
      },
      "preconstruct": {
        "inlinedDependencies": [
          "internal"
        ]
      }
    }

  `);
});
