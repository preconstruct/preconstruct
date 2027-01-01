import { Project } from "../project";
import { Package } from "../package";
import chalk from "chalk";
import ms from "ms";
import { getRolldownConfigs } from "./config";
import { success, info } from "../logger";
import { successes } from "../messages";
import { createWorker } from "../worker-client";
import { validateProject } from "../validate";
import { cleanProjectBeforeBuild, isPromise, unwrapBuildError } from "./utils";
import { loadRolldown } from "../native-require";

async function watchPackage(pkg: Package) {
  const _configs = getRolldownConfigs(pkg);

  let configs = _configs.map((config) => {
    return { ...config.config, output: config.outputs };
  });
  const watcher = loadRolldown().watch(configs);
  let reject: (reason?: unknown) => void;
  let errPromise = new Promise((resolve, _reject) => {
    reject = _reject;
  });
  let startResolve: (value?: unknown) => void;
  let startPromise = new Promise((resolve) => {
    startResolve = resolve;
  });
  let startTime = Date.now();
  watcher.on("event", (event) => {
    switch (event.code) {
      case "ERROR": {
        event.result.close();
        watcher.close();
        reject(event.error);
        break;
      }

      case "START":
        startTime = Date.now();
        info("building bundles...", pkg.name);
        startResolve();
        break;

      case "BUNDLE_END": {
        event.result.close();
        break;
      }

      case "END": {
        info(
          chalk.green(
            `built bundles in ${chalk.bold(ms(Date.now() - startTime))}`
          ),
          pkg.name
        );
        info("waiting for changes...", pkg.name);
      }
    }
  });
  return { error: errPromise, start: startPromise };
}

async function retryableWatch(
  pkg: Package,
  getPromises: (arg: { start: Promise<unknown> }) => unknown,
  depth: number
) {
  try {
    let { error, start } = await watchPackage(pkg);
    if (depth === 0) {
      getPromises({ start });
    }
    await error;
  } catch (error) {
    const err = unwrapBuildError(error, pkg.name);
    if (isPromise(err)) {
      await err;
      await retryableWatch(pkg, getPromises, depth + 1);
      return;
    }
    throw err;
  }
}

export default async function build(directory: string) {
  createWorker();
  let project = await Project.create(directory);
  validateProject(project);
  await cleanProjectBeforeBuild(project);
  let startCount = 0;
  await Promise.all(
    project.packages.map((pkg) =>
      retryableWatch(
        pkg,
        async ({ start }) => {
          await start;
          startCount++;
          if (startCount === project.packages.length) {
            success(successes.startedWatching);
          }
        },
        0
      )
    )
  );
}
