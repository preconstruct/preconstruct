#!/usr/bin/env node
"use strict";
const { enableCompileCache } = require("module");
// this isn't available in all of the supported versions of Node.js
if (enableCompileCache) {
  enableCompileCache();
}
require("./cli");
