# Configuring Babel

Preconstruct compiles your code with [Oxc](/configuration#oxc) by default. If you need Babel plugins or already have a Babel config that you want to keep using, set [the `transpiler` option](/configuration#transpiler) to `"babel"` in the `package.json` at the root of your project.

```json
{
  "preconstruct": {
    "transpiler": "babel"
  }
}
```

If you have a Babel config and haven't set `transpiler`, Preconstruct will show an error. `preconstruct fix` will ask whether you want to use Babel or Oxc and save your choice.

Preconstruct uses Babel's normal configuration resolving logic, so there isn't any Preconstruct-specific way of configuring Babel. Preconstruct doesn't include any Babel plugins that compile syntax, so you will generally want to add presets like `@babel/preset-env` for compiling newer syntax, `@babel/preset-react` for compiling JSX or `@babel/preset-typescript` for compiling TypeScript. You can [learn more about configuring Babel on the Babel site](https://babeljs.io/docs/en/configuration) and specifically about [configuring monorepos on the config files page](https://babeljs.io/docs/en/config-files#monorepos).

## Output syntax {#output-syntax}

Your Babel config decides which syntax your code is compiled to. Rolldown bundles the result and doesn't compile it any further.

Preconstruct doesn't support ES5 output, even if your Babel config targets ES5. The code that Rolldown adds to bundles and the minifier for UMD bundles can use ES2015 syntax.

## Helpers {#helpers}

Babel and Oxc both use helper functions for some of the syntax that they compile. Preconstruct imports helpers from a runtime package when your package depends on it and includes them in your bundles otherwise. The runtime package depends on the transpiler.

| `transpiler` | Runtime package |
| --- | --- |
| `"babel"` | `@babel/runtime`, `@babel/runtime-corejs2` or `@babel/runtime-corejs3` |
| `"oxc"` | `@oxc-project/runtime` |

The runtime package has to be in the `dependencies` of the package that is being built, and it has to provide the helper. If you switch from Babel to Oxc, replace `@babel/runtime` with `@oxc-project/runtime`, or remove it to include the helpers in your bundles. Keep `@babel/runtime` if your source files import from it.
