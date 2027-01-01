import * as fs from "fs-extra";
import path from "path";
import semver from "semver";
import { FatalError } from "../../errors";
import { createNativeRequire } from "../../native-require";
import { Package } from "../../package";
import { Project } from "../../project";

type TypeScript = {
  /** This identifies the installation, packages in a project can use different ones. */
  directory: string;
  api: typeof import("typescript/async");
  is: typeof import("typescript/ast/is");
};

const MINIMUM_VERSION = "7.1";

function loadTypeScript(pkg: Package): TypeScript {
  const name = pkg.project.typescriptPackage;
  const { nativeRequire, packageJsonPath } = resolveTypeScript(pkg, name);

  const { version } = fs.readJsonSync(packageJsonPath);
  // the prerelease tag is ignored so that nightly versions of the minimum version are allowed
  if (semver.lt(semver.coerce(version) ?? "0.0.0", `${MINIMUM_VERSION}.0`)) {
    throw new FatalError(
      `an entrypoint source file ends with the .ts or .tsx extension but the installed version of ${name} is ${version}, ${name} ${MINIMUM_VERSION} is the minimum supported version, please upgrade it.`,
      pkg.name
    );
  }

  return {
    directory: path.dirname(packageJsonPath),
    api: nativeRequire(`${name}/async`),
    is: nativeRequire(`${name}/ast/is`),
  };
}

function resolveTypeScript(pkg: Package, name: string) {
  // if people have typescript installed at the their project and they're using Yarn PnP,
  // typescript won't be resolvable at the package level but it will be resolvable at the project level
  // (note this will only happen with PnP)
  for (const directory of [pkg.directory, pkg.project.directory]) {
    const nativeRequire = createNativeRequire(directory);
    try {
      return {
        nativeRequire,
        packageJsonPath: nativeRequire.resolve(`${name}/package.json`),
      };
    } catch (err) {
      if (err.code !== "MODULE_NOT_FOUND") {
        throw err;
      }
    }
  }
  throw new FatalError(
    `an entrypoint source file ends with the .ts or .tsx extension but the ${name} module could not be resolved from the project directory, please install it.`,
    pkg.name
  );
}

export type LoadedProgram = {
  program: import("typescript/async").Program;
  options: import("typescript/async").CompilerOptions;
};

/**
 * Every API instance owns a compiler process that keeps Node.js alive until it's closed.
 */
export type TypeScriptSession = {
  typescript: TypeScript;
  api: import("typescript/async").API;
  sharedPrograms: Map<string, Promise<LoadedProgram>>;
  users: number;
  /** A released session is closed as soon as nothing uses it. */
  released: boolean;
};

const sessionsByProject = new WeakMap<
  Project,
  Map<string, TypeScriptSession>
>();
const closedProjects = new WeakSet<Project>();

export async function withTypeScriptSession<Result>(
  pkg: Package,
  callback: (session: TypeScriptSession) => Promise<Result>
): Promise<Result> {
  const typescript = loadTypeScript(pkg);
  const session = getSession(pkg.project, typescript);
  session.users++;
  try {
    return await callback(session);
  } finally {
    session.users--;
    await closeIfUnused(session);
  }
}

function getSession(
  project: Project,
  typescript: TypeScript
): TypeScriptSession {
  let sessions = sessionsByProject.get(project);
  if (!sessions) {
    sessions = new Map();
    sessionsByProject.set(project, sessions);
  }
  let session = sessions.get(typescript.directory);
  if (!session) {
    // when one bundle of a package fails, the build can end while other bundles are still being generated.
    // nothing would close a session that's opened after that so it can't outlive its first user
    const released = closedProjects.has(project);
    session = {
      typescript,
      api: new typescript.api.API({ cwd: project.directory }),
      sharedPrograms: new Map(),
      users: 0,
      released,
    };
    if (!released) {
      sessions.set(typescript.directory, session);
    }
  }
  return session;
}

async function closeIfUnused(session: TypeScriptSession) {
  if (session.released && session.users === 0) {
    await session.api.close();
  }
}

/**
 * Makes the next declarations use programs that are created from the current state of the file system.
 */
export async function invalidateTypeScript(project: Project) {
  const sessions = [...(sessionsByProject.get(project)?.values() ?? [])];
  sessionsByProject.delete(project);
  await Promise.all(
    sessions.map((session) => {
      session.released = true;
      return closeIfUnused(session);
    })
  );
}

/**
 * This has to be called at the end of a build, the process can't exit otherwise.
 */
export async function closeTypeScript(project: Project) {
  closedProjects.add(project);
  await invalidateTypeScript(project);
}
