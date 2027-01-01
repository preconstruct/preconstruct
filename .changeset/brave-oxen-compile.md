---
"@preconstruct/cli": major
---

Preconstruct now compiles your code with [Oxc](https://oxc.rs) by default instead of Babel. TypeScript and JSX work without any configuration.

If your project has a Babel config, you now have to choose a transpiler. `build`, `watch`, `dev` and `validate` fail until you do. Run `preconstruct fix` to be asked which one to use and to save your choice, or set it in the `package.json` at the root of your project.

```diff
 {
   "preconstruct": {
+    "transpiler": "babel"
   }
 }
```

- Choose `"babel"` to keep compiling with your Babel config.
- Choose `"oxc"` to ignore your Babel config. Oxc uses `target` and the options for JSX, decorators and class fields from your `tsconfig.json`. You can override them with the new `preconstruct.oxc` option in the project or in a package. Newer syntax isn't compiled if neither of them has a `target`. If a package has `@babel/runtime` in its `dependencies` for helpers, replace it with `@oxc-project/runtime` or remove it to include the helpers in the bundles.

Run `preconstruct dev` again after upgrading or changing the transpiler, because the files that it creates depend on it.
