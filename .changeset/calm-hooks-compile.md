---
"@preconstruct/hook": major
---

Added a require hook that compiles with Oxc at `@preconstruct/hook/oxc`. `preconstruct dev` uses it unless `preconstruct.transpiler` is `"babel"`. The existing hook still compiles with Babel.

The supported versions of Node.js are now `^20.19.0 || >=22.12.0`.
