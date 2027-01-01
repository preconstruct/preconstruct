---
"@preconstruct/cli": major
---

Preconstruct now bundles with [Rolldown](https://rolldown.rs) instead of Rollup and minifies UMD bundles with it instead of Terser. The generated code looks different, so check your bundles before publishing them.

The supported versions of Node.js are now `^20.19.0 || >=22.12.0`.

ES5 output is no longer supported. The lowest target is ES2015 when compiling with Oxc. When compiling with Babel, your Babel config still decides how your code is compiled, but the code that Rolldown adds and the minifier for UMD bundles can use ES2015 syntax. If you need ES5, compile the published bundles in the application that uses them or stay on the previous major version.
