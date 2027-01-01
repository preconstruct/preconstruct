import { Project } from "../project";
import { isTsPath } from "../rollup-plugins/typescript-declarations";
import {
  entrypointHasDefaultExport,
  hasDtsFile,
  writeDevTSFiles,
} from "../dev";
import { BatchError, FatalError, ScopelessError } from "../errors";
import * as fs from "fs-extra";
import path from "path";

export function getDevPath(cjsPath: string) {
  return cjsPath.replace(/\.js$/, ".dev.js");
}

export function getProdPath(cjsPath: string) {
  return cjsPath.replace(/\.js$/, ".prod.js");
}

export async function cleanProjectBeforeBuild(project: Project) {
  await Promise.all(
    project.packages.map(async (pkg) => {
      await Promise.all([
        fs.remove(path.join(pkg.directory, "dist")),
        ...pkg.entrypoints
          .filter((entrypoint) => entrypoint.name !== pkg.name)
          .map((entrypoint) => {
            return fs.remove(path.join(entrypoint.directory, "dist"));
          }),
      ]);
      const isTypeModule = pkg.isTypeModule();

      await Promise.all(
        pkg.entrypoints.map(async (entrypoint) => {
          if (isTsPath(entrypoint.source) || (await hasDtsFile(entrypoint))) {
            if (!isTypeModule) {
              await fs.mkdir(path.join(entrypoint.directory, "dist"));
            }
            await writeDevTSFiles(
              entrypoint,
              await entrypointHasDefaultExport(
                entrypoint,
                await fs.readFile(entrypoint.source, "utf8")
              )
            );
          }
        })
      );
    })
  );
}

// Promises that are thrown inside Rolldown aren't necessarily
// from the same realm so instanceof can't be used
export const isPromise = (value: any): value is Promise<unknown> =>
  typeof value?.then === "function";

const isKnownError = (error: unknown) =>
  error instanceof FatalError || error instanceof ScopelessError;

// Rolldown also copies the errors that aren't from the same realm
const restoreFatalError = (error: any) =>
  !isKnownError(error) && typeof error?.scope === "string"
    ? new FatalError(error.message, error.scope)
    : error;

function flattenErrors(error: any): any[] {
  return !isKnownError(error) && Array.isArray(error?.errors)
    ? error.errors.flatMap(flattenErrors)
    : [restoreFatalError(error)];
}

// These are about the source files so a stack trace isn't useful
const isSourceDiagnostic = (error: any) =>
  typeof error?.kind === "string" && error.plugin === undefined;

/** Rolldown wraps everything that is thrown in plugins and output options in another error. */
export function unwrapBuildError(error: any, pkgName: string): any {
  const errors = flattenErrors(error);
  const promise = errors.find(isPromise);
  if (promise) {
    return promise;
  }
  let known = errors.filter(isKnownError);
  // Rolldown's own errors can be a consequence of something that we have a better error for
  if (known.length === 0 && errors.every(isSourceDiagnostic)) {
    known = errors.map((x) => new FatalError(x.message.trim(), pkgName));
  }
  if (known.length > 1) {
    return new BatchError(known as FatalError[]);
  }
  return known[0] ?? (errors.length === 1 ? errors[0] : error);
}
