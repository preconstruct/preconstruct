# Errors

Preconstruct includes many errors to help make sure your project will build correctly. If you find an error that's missing from this page or you think an error message could be improved, please open an issue!

## \* field is invalid {#-field-is-invalid}

This is Preconstruct saying that a field is not the value that it requires. Preconstruct requires that packages use certain values for the `main`, `module` and etc. fields to ensure that consumers will be able to consume them. It's important to note that all \* field is invalid errors can be auto-fixed by the `fix` command so please run `preconstruct fix` if you see this error.

## An unhandled Rolldown warning occurred: \* {#an-unhandled-rolldown-warning-occurred-}

This is an unhandled warning from Rolldown (the bundler Preconstruct uses), which could mean any number of things depending on the content. If you see this error, please [open an issue](https://github.com/preconstruct/preconstruct/issues/new) with the error so that we can provide a more useful error message.

## a Babel config was found at {path} but Preconstruct compiles with Oxc by default {#a-babel-config-was-found}

Your project has a Babel config but doesn't specify whether Preconstruct should use it. Run `preconstruct fix` to choose between Babel and Oxc or set [the `transpiler` option](/configuration#transpiler) yourself.

## the target is "{target}" but the lowest supported target is "es2015" {#the-lowest-supported-target-is-es2015}

Preconstruct can't output ES5 or ES3. If the error mentions a `tsconfig.json`, change `target` in its `compilerOptions` or set a different target for Preconstruct with [the `oxc` option](/configuration#oxc-target).

## typescript 7.1 is the minimum supported version {#typescript-minimum-version}

Preconstruct generates declarations with an API that doesn't exist in older versions of TypeScript. Upgrade `typescript`, or `tsrs` if you use it with [the `typescript` option](/configuration#typescript).

## "{import}" is imported by "{path}" but the package is not specified in dependencies or peerDependencies {#import-is-imported-by-path-but-the-package-is-not-specified-in-dependencies-or-peerdependencies}

Preconstruct requires that all packages that are imported by a package be specified in dependencies or peerDependencies. This is to avoid the mistake of publishing a package that imports a package that isn't specified in its dependencies causing a consumer to be unable to use the package.

## all relative imports in a package should only import modules inside of their package directory but "{path}" is importing "{import}" {#all-relative-imports-in-a-package-should-only-import-modules-inside-of-their-package-directory-but-path-is-importing-import}

Preconstruct requires that all imports in a package must either packages that are specified as `dependencies` or `peerDependencies` or modules inside of a package's directory. This is so that Preconstruct can know that all source files are in the package directory which is necessary to know for the way Preconstruct does TypeScript declaration generation and because when you do this, it is generally a mistake.

## {entrypoint-name-a} has a {field-name} build but {entrypoint-name-b} does not have a {field-name} build. Entrypoints in a package must either all have a particular build type or all not have a particular build type. {#entrypoint-name-a-has-a-field-name-build-but-entrypoint-name-b-does-not-have-a-field-name-build-entrypoints-in-a-package-must-either-all-have-a-particular-build-type-or-all-not-have-a-particular-build-type}

Preconstruct requires that all entrypoints in a package have the same fields so that it can guarantee that common modules between entrypoints will never be instantiated twice within an environment.

## "{export}" is not exported by "{module}" {#export-is-not-exported-by-module}

If you are building a TypeScript package, chances are you're importing or re-exporting a type without marking it as a type. Oxc and Babel compile each file on its own, so they can't always know that something is a type. To fix it, you should use [type-only imports and exports](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-8.html#type-only-imports-and-export). See [Building TypeScript packages](/guides/building-typescript-packages) for more information.

## EPERM: operation not permitted, symlink {file.ts} -> {file.js} {#operation-not-permitted-symlink}

If you're on Windows, you need to [enable Developer Mode](/guides/using-preconstruct-dev-in-a-monorepo#windows-developer-mode) for `preconstruct dev` to work on Windows.
