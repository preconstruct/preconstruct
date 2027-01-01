# Building TypeScript packages

Preconstruct compiles TypeScript with [Oxc](/configuration#oxc) by default, so there's nothing to configure.

If you [use Babel](/guides/configuring-babel) instead, add [`@babel/preset-typescript`](https://babeljs.io/docs/en/babel-preset-typescript) to your Babel config.

```json
{
  "presets": ["@babel/preset-typescript"]
}
```

## Generating TypeScript declarations {#generating-typescript-declarations}

Preconstruct automatically generates TypeScript declarations for all entrypoints in a package. There's no work required to configure this other than having your entrypoint source file be a `.ts` or `.tsx` file and having a `tsconfig.json`.

TypeScript 7.1 or newer has to be installed in your project.

```bash
yarn add --dev typescript
```

You can use `tsrs` instead of `typescript` with [the `typescript` option](/configuration#typescript).

## Configuring TypeScript {#configuring-typescript}

Oxc and Babel both compile each file on its own without type information, so it is recommended to set the `isolatedModules` compiler option to ensure your TypeScript source can be compiled that way.

In your `tsconfig.json`:

```json
{
  "compilerOptions": {
    "isolatedModules": true
  }
}
```

See the [TypeScript documentation on the `isolatedModules` option](https://www.typescriptlang.org/tsconfig#isolatedModules) for more information. If you use Babel, also see the [Babel documentation on TypeScript compiler options](https://babeljs.io/docs/en/babel-plugin-transform-typescript#typescript-compiler-options).

Oxc also uses compiler options such as `target`, `jsx` and `experimentalDecorators` from your `tsconfig.json`. See [the `oxc` option](/configuration#oxc-tsconfig) for how they are used and how to override them. Babel doesn't read your `tsconfig.json`.
