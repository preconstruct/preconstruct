"use strict";
// The published version of Preconstruct that builds this repository needs the
// compiler API that TypeScript 7 no longer exposes, so it gets its own TypeScript.
// This can go away once the repository is built with a version that supports TypeScript 7.
const Module = require("module");

const typescriptPath = require.resolve("typescript");
const originalResolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, ...args) {
  return request === "typescript"
    ? typescriptPath
    : originalResolveFilename.call(this, request, ...args);
};

require("./node_modules/@preconstruct/cli/bin.js");
