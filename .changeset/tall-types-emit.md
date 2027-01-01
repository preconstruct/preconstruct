---
"@preconstruct/cli": major
---

Generating TypeScript declarations now requires TypeScript 7.1 or newer. Upgrade `typescript` in your project if you have `.ts` or `.tsx` entrypoints.

You can also generate declarations with `tsrs` by installing it and setting the new `preconstruct.typescript` option to `"tsrs"` in the `package.json` at the root of your project.
