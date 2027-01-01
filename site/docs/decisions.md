# Architecture and Design Decisions

## Principles {#principles}

- There are other problems that libraries need to solve when they add a build tool and an integrated tool can solve them well
- Solutions for monorepos scale down to single-package repos but the inverse is not true. Problems should therefore be solved with an emphasis on monorepos
- Use cases generally considered complex can be supported easily if some constraints are applied
- Making lots of inconsequential decisions has a large cost so arbitrary decisions should be made and enforced by a tool

## Random design questions you might have {#random-design-questions-you-might-have}

### How does Preconstruct know what to bundle in CJS and ESM bundles and what to make external? {#how-does-preconstruct-know-what-to-bundle-in-cjs-and-esm-bundles-and-what-to-make-external}

Anything that is imported with a relative path is not marked as external and is be bundled.

Preconstruct reads a given package's package.json and looks for the `dependencies` and `peerDependencies` fields and anything imports from packages in either `dependencies` or `peerDependencies` is marked as external. For imports to a package which isn't specified in `dependencies` or `peerDependencies`, an error is thrown prompting the user to add that package.

The exception to this is packages that are listed in [`preconstruct.inlinedDependencies`](/configuration#inlined-dependencies), they're bundled like the modules inside of the package.

### Why aren't all `devDependencies` bundled in CJS and ESM bundles? {#why-arent-all-devdependencies-bundled-in-cjs-and-esm-bundles}

It's easy to start importing a package that was only used in tests and to forget to move it from `devDependencies` to `dependencies`. Bundling it silently would hide that mistake so inlining a dependency has to be an explicit choice. The same applies to dependencies of inlined dependencies, they're never inlined unless they're listed too.

### Why isn't the proposed top-level `inlinedDependencies` field used to choose what to inline? {#why-isnt-the-proposed-top-level-inlineddependencies-field-used-to-choose-what-to-inline}

There is [a proposal](https://github.com/e18e/ecosystem-issues/issues/237) for a top-level `inlinedDependencies` field and some tools already generate it. Its details are still being discussed but its goal is to describe what was included in a published package, not to configure a build. Private packages might not be useful there even though they're the most common thing to inline. If the field ends up including exact versions, it would also have to be updated along with every inlined dependency, which makes it a better fit for something that's generated than for something that's written by hand.

### How does Preconstruct know what to bundle in UMD bundles and what to make external? {#how-does-preconstruct-know-what-to-bundle-in-umd-bundles-and-what-to-make-external}

UMD bundles operate slightly differently to CJS and ESM bundles. Rather than marking `dependencies` and `peerDependencies` as external, only `peerDependencies` is marked as external. This difference exists so that changes to `dependencies` are not breaking changes for UMD users.

### Why are entrypoints and packages separate things? Couldn't they be the same thing and people could have more packages when they would have more entrypoints? {#why-are-entrypoints-and-packages-separate-things-couldnt-they-be-the-same-thing-and-people-could-have-more-packages-when-they-would-have-more-entrypoints}

In two words, common dependencies.

Let's say we have module A, B and C. Module A and B are entrypoints and they both depend on C. You don't want module C to be duplicated in both A and B. Module C should be in it's own bundle which should be imported by modules A and B. Because of this, we need both packages and entrypoints so that Preconstruct can know where package boundaries are and thus where to bundle.

> Note: This guarantee about modules not getting duplicated between entrypoints is not guaranteed for UMD builds.

### Why are the filenames of the dist files so strictly enforced? {#why-are-the-filenames-of-the-dist-files-so-strictly-enforced}

Strictly enforcing the filenames allows Preconstruct to automatically validate and fix any filenames to ensure that consumer bundlers will be able to consume the package.

### Why do all entrypoints in a package have to have the same build types? {#why-do-all-entrypoints-in-a-package-have-to-have-the-same-build-types}

This is necessary to guarantee that common dependencies between entrypoints in a package are not duplicated between entrypoints.
