import { Package } from "../package";
import { Project } from "../project";
import path from "path";
import * as logger from "../logger";
import * as fs from "fs-extra";
import {
  FatalError,
  UnexpectedBuildError,
  ScopelessError,
  BatchError,
} from "../errors";
import { getRolldownConfigs } from "./config";
import { createWorker, destroyWorker } from "../worker-client";
import { validateProject } from "../validate";
import { cleanProjectBeforeBuild, isPromise, unwrapBuildError } from "./utils";
import { closeTypeScript } from "../rollup-plugins/typescript-declarations";
import { loadRolldown } from "../native-require";

async function buildPackage(pkg: Package) {
  const outputs = await Promise.all(
    getRolldownConfigs(pkg).map(async ({ config, outputs }) => {
      const bundle = await loadRolldown().rolldown(config);
      try {
        return await Promise.all(
          outputs.map((outputOptions) => bundle.generate(outputOptions))
        );
      } finally {
        await bundle.close();
      }
    })
  );
  // nothing is written until all of the bundles are successfully built
  await Promise.all(
    outputs
      .flat()
      .flatMap(({ output }) =>
        output.map((file) =>
          fs.outputFile(
            path.join(pkg.directory, file.fileName),
            file.type === "asset" ? file.source : file.code
          )
        )
      )
  );
}

async function retryableBuild(pkg: Package) {
  try {
    await buildPackage(pkg);
  } catch (error) {
    const err = unwrapBuildError(error, pkg.name);
    if (isPromise(err)) {
      await err;
      await retryableBuild(pkg);
      return;
    }
    if (
      err instanceof FatalError ||
      err instanceof BatchError ||
      err instanceof ScopelessError
    ) {
      throw err;
    }
    if (err.pluginCode === "BABEL_PARSE_ERROR") {
      throw new ScopelessError(err.message);
    }
    throw new UnexpectedBuildError(err, pkg.name);
  }
}

export default async function build(directory: string) {
  // do more stuff with checking which workspace tool the repo is using
  let project: Project | undefined;
  try {
    createWorker();
    project = await Project.create(directory);

    validateProject(project);

    logger.info("building bundles!");

    await cleanProjectBeforeBuild(project);

    let errors: FatalError[] = [];

    await Promise.all(
      project.packages.map(async (pkg) => {
        try {
          await retryableBuild(pkg);
        } catch (err) {
          if (err instanceof BatchError) {
            errors.push(...err.errors);
          } else {
            errors.push(err);
          }
        }
      })
    );

    if (errors.length) {
      throw new BatchError(
        errors.sort((a, b) =>
          (a.scope + a.message).localeCompare(b.scope + b.message)
        )
      );
    }

    logger.success("built bundles!");
  } finally {
    destroyWorker();
    if (project) {
      await closeTypeScript(project);
    }
  }
}
