---
"@preconstruct/cli": minor
---

Added the `preconstruct.inlinedDependencies` option to packages. It accepts an array of names of packages in `devDependencies` that should be inlined into the CommonJS and ESM builds, which makes it possible to share code between published packages without publishing the shared package.
