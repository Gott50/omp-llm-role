import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import type { KeyAvailability } from "../src/availability.ts";
import type { Model, OpenRouterEndpointRecord, RankData, RoleDef } from "../src/engine.ts";
import { startExplorer, type ExplorerBootOpts } from "../src/explorer/boot.ts";
import { readScopeConfig, readScopeRoles, resolveScopes, scopeDir, unionRoles, type Scope } from "../src/explorer/scopes.ts";
import { isRecord } from "../src/guards.ts";
import { PROJECT_REGISTRY_FILE } from "../src/project-registry.ts";
import { DEFAULT_ROLES } from "../src/settings.ts";
import { USAGE_LEDGER_FILE } from "../src/usage-ledger.ts";
import { makeCatalog, makeModel, runInTempDir } from "./helpers.ts";

const MODELS = [makeModel("premium", 90, 20, 50), makeModel("budget", 60, 0.5, 200)];
const RANK: RankData = { models: MODELS, fetchedAt: "2026-10-06T00:00:00.000Z", source: "test", orMatched: 2, orPriced: 2 };
const NO_AVAILABILITY: KeyAvailability = {
  active: false,
  reason: "unavailable",
  allowed: new Set(),
  blocked: new Set(),
  publicCount: 0,
  keyedCount: 0,
  fetchedAt: "2026-10-06T00:00:00.000Z",
};

const USER_ROLE: RoleDef = { description: "user role", weights: { general: 0.5, price: 0.5 }, required: ["general", "price"] };
// A project-only role weighting a declared external benchmark: the union resolver
// must carry `bench:foo` into the loader's role set, or a scope switch would rank
// on a dataset missing that metric.
const PROJECT_ROLE: RoleDef = { description: "project role", weights: { general: 0.5, "bench:foo": 0.3, price: 0.2 }, required: ["general", "price"] };

function tempDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

function writeLock(path: string, roles: Record<string, RoleDef>): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify({ plugins: { "omp-llm-role": { enabled: true } }, settings: { "omp-llm-role": { roles } } }, null, 2));
}

function writeProjectLock(root: string, roles: Record<string, RoleDef>): string {
  const lock = join(root, ".omp", "plugins", "omp-plugins.lock.json");
  writeLock(lock, roles);
  return lock;
}

function writeRegistry(dir: string, roots: string[]): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, PROJECT_REGISTRY_FILE), JSON.stringify({ projects: roots.map((root) => ({ root, lastUsed: "2026-10-06T00:00:00.000Z" })) }, null, 2));
}

/** Boot the explorer over temp lock files and a temp registry. `extra`
 * overrides any boot opt (the as-written pool's inputs, the profile). */
async function boot(
  opts: { userLock: string; cwd: string; registryDir: string },
  extra: Partial<ExplorerBootOpts> = {},
): Promise<{ url: string; close: () => Promise<void> }> {
  const handle = await startExplorer({
    webDir: join(process.cwd(), "web"),
    lockPath: opts.userLock,
    cwd: opts.cwd,
    registryDir: opts.registryDir,
    rank: RANK,
    catalog: [],
    availability: NO_AVAILABILITY,
    // Hermetic: the agent dir and the ledger dir both default to `agentDir()`,
    // so a booted explorer would otherwise read the developer's real state,
    // config.yml and ledger. Point both at the temp dir.
    agentDir: opts.registryDir,
    usageDir: opts.registryDir,
    reload: async () => RANK,
    port: 0,
    open: false,
    onLog: () => {},
    ...extra,
  });
  return { url: handle.url, close: () => handle.close() };
}

async function bootstrap(url: string): Promise<Record<string, unknown>> {
  const body: unknown = await (await fetch(`${url}/api/bootstrap`)).json();
  if (!isRecord(body)) throw new Error("bootstrap payload is not an object");
  return body;
}

async function switchScope(url: string, scope: string): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(`${url}/api/scope`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ scope }),
  });
  const body: unknown = await res.json();
  if (!isRecord(body)) throw new Error("scope payload is not an object");
  return { status: res.status, body };
}

test("bootstrap lists the user-level scope and every registered project scope", async () => {
  const root = tempDir("explorer-scopes-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const projectA = join(root, "a");
  const projectB = join(root, "b");
  writeProjectLock(projectA, { projrole: PROJECT_ROLE });
  writeProjectLock(projectB, {});
  const registryDir = join(root, "agent");
  writeRegistry(registryDir, [projectA, projectB]);

  const handle = await boot({ userLock, cwd: join(root, "elsewhere"), registryDir });
  try {
    const body = await bootstrap(handle.url);
    const scopes = body.scopes as Array<{ id: string; kind: string; present: boolean }>;
    assert.deepEqual(scopes.map((s) => s.id), ["user", `project:${projectA}`, `project:${projectB}`]);
    assert.equal(scopes[0].kind, "user");
    assert.equal(scopes[0].present, true);
    assert.equal(scopes[1].present, true);
    assert.equal(scopes[2].present, true);
    // No project role config in the cwd: the default is the user-level scope.
    assert.equal(body.activeScope, "user");
    assert.equal(body.lockPath, userLock);
  } finally {
    await handle.close();
  }
});

test("the default active scope is the cwd project when it has a project role config", async () => {
  const root = tempDir("explorer-scopes-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const project = join(root, "proj");
  const projectLock = writeProjectLock(project, { projrole: PROJECT_ROLE });
  const registryDir = join(root, "agent");

  const handle = await boot({ userLock, cwd: project, registryDir });
  try {
    const body = await bootstrap(handle.url);
    // The session project is listed immediately, before the registry records it.
    const scopes = body.scopes as Array<{ id: string }>;
    assert.deepEqual(scopes.map((s) => s.id), ["user", `project:${project}`]);
    assert.equal(body.activeScope, `project:${project}`);
    assert.equal(body.lockPath, projectLock);
  } finally {
    await handle.close();
  }
});

test("switching to a project resolves project-over-user-level roles and the shipped universe", async () => {
  const root = tempDir("explorer-scopes-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const project = join(root, "proj");
  const projectLock = writeProjectLock(project, { projrole: PROJECT_ROLE });
  const registryDir = join(root, "agent");
  writeRegistry(registryDir, [project]);

  const handle = await boot({ userLock, cwd: join(root, "elsewhere"), registryDir });
  try {
    const { status, body } = await switchScope(handle.url, `project:${project}`);
    assert.equal(status, 200);
    assert.equal(body.activeScope, `project:${project}`);
    assert.equal(body.lockPath, projectLock);

    const roles = body.roles as Record<string, unknown>;
    assert.ok("projrole" in roles, "the project role is resolved");
    assert.ok("userrole" in roles, "the user-level lock is merged under the project lock");
    assert.ok("slow" in roles, "shipped roles are present");

    const universe = body.universe as Record<string, { kind: string }>;
    assert.ok("designer" in universe, "the shipped opt-in role is in the universe");
    assert.equal(universe.designer.kind, "plugin");
    assert.equal(universe.projrole.kind, "user");
  } finally {
    await handle.close();
  }
});

test("Export in a project scope writes the project lock and leaves the user lock untouched", async () => {
  const root = tempDir("explorer-scopes-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const project = join(root, "proj");
  const projectLock = writeProjectLock(project, { projrole: PROJECT_ROLE });
  const registryDir = join(root, "agent");
  writeRegistry(registryDir, [project]);
  const userBefore = readFileSync(userLock, "utf8");

  const handle = await boot({ userLock, cwd: join(root, "elsewhere"), registryDir });
  try {
    await switchScope(handle.url, `project:${project}`);
    const edited: RoleDef = { ...PROJECT_ROLE, weights: { general: 0.6, "bench:foo": 0.2, price: 0.2 } };
    const res = await fetch(`${handle.url}/api/export`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ roles: { projrole: edited } }),
    });
    const body: unknown = await res.json();
    if (!isRecord(body)) throw new Error("export payload is not an object");
    assert.equal(body.ok, true);
    assert.equal(body.lockPath, projectLock);

    const written = JSON.parse(readFileSync(projectLock, "utf8")) as { settings: { "omp-llm-role": Record<string, unknown> } };
    assert.equal(written.settings["omp-llm-role"]["roles.projrole.weights.general"], 0.6);
    assert.equal(written.settings["omp-llm-role"]["roles.projrole.weights.bench:foo"], 0.2);
    const backups = readdirSync(dirname(projectLock)).filter((f) => f.includes(".bak-"));
    assert.equal(backups.length, 1);

    // The user-level lock is byte-identical: switching scopes can never cross-write.
    assert.equal(readFileSync(userLock, "utf8"), userBefore);
  } finally {
    await handle.close();
  }
});

test("Export in the user-level scope leaves the project lock untouched", async () => {
  const root = tempDir("explorer-scopes-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const project = join(root, "proj");
  const projectLock = writeProjectLock(project, { projrole: PROJECT_ROLE });
  const registryDir = join(root, "agent");
  writeRegistry(registryDir, [project]);
  const projectBefore = readFileSync(projectLock, "utf8");

  const handle = await boot({ userLock, cwd: join(root, "elsewhere"), registryDir });
  try {
    const edited: RoleDef = { ...USER_ROLE, weights: { general: 0.6, price: 0.4 } };
    const res = await fetch(`${handle.url}/api/export`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ roles: { userrole: edited } }),
    });
    const body: unknown = await res.json();
    if (!isRecord(body)) throw new Error("export payload is not an object");
    assert.equal(body.ok, true);
    assert.equal(body.lockPath, userLock);
    assert.equal(readFileSync(projectLock, "utf8"), projectBefore);
  } finally {
    await handle.close();
  }
});

test("a registry entry whose lock file is gone is not present and cannot be selected", async () => {
  const root = tempDir("explorer-scopes-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const gone = join(root, "gone");
  const registryDir = join(root, "agent");
  writeRegistry(registryDir, [gone]);

  const handle = await boot({ userLock, cwd: join(root, "elsewhere"), registryDir });
  try {
    const body = await bootstrap(handle.url);
    const scopes = body.scopes as Array<{ id: string; present: boolean }>;
    const entry = scopes.find((s) => s.id === `project:${gone}`);
    if (entry === undefined) throw new Error("the gone project is not listed");
    assert.equal(entry.present, false);

    const { status } = await switchScope(handle.url, `project:${gone}`);
    assert.equal(status, 409);
  } finally {
    await handle.close();
  }
});

test("a missing or unparseable registry still boots with the session's project only", async () => {
  const root = tempDir("explorer-scopes-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const project = join(root, "proj");
  writeProjectLock(project, { projrole: PROJECT_ROLE });
  const registryDir = join(root, "agent");
  mkdirSync(registryDir, { recursive: true });

  for (const contents of [null, "{ not json"]) {
    if (contents === null) {
      // no registry file at all
    } else {
      writeFileSync(join(registryDir, PROJECT_REGISTRY_FILE), contents);
    }
    const handle = await boot({ userLock, cwd: project, registryDir });
    try {
      const body = await bootstrap(handle.url);
      const scopes = body.scopes as Array<{ id: string }>;
      assert.deepEqual(scopes.map((s) => s.id), ["user", `project:${project}`]);
      assert.equal(body.activeScope, `project:${project}`);
    } finally {
      await handle.close();
    }
  }
});

test("the scope union resolver carries a project-only metric into the loader's role set", () => {
  const root = tempDir("explorer-scopes-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const project = join(root, "proj");
  writeProjectLock(project, { projrole: PROJECT_ROLE });
  const registryDir = join(root, "agent");
  writeRegistry(registryDir, [project]);

  const scopes = resolveScopes({ userLockPath: userLock, cwd: join(root, "elsewhere"), registryDir });
  const roles = unionRoles(scopes, userLock);
  assert.ok("userrole" in roles);
  assert.ok("projrole" in roles);
  assert.ok("bench:foo" in roles.projrole.weights, "the project-only metric is in the union");

  // The user-level scope alone would not carry it — the union is what keeps a
  // scope switch from ranking on an unfetched metric.
  const userOnly = unionRoles(scopes.filter((s) => s.kind === "user"), userLock);
  assert.equal("projrole" in userOnly, false);
});

// ---------------------------------------------------------------------------
// The pool toggle at the boot layer (spec #81): session state that survives a
// scope switch and a refresh, with the whitelist re-derived on refresh.
// ---------------------------------------------------------------------------

async function setPool(url: string, mode: string): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(`${url}/api/pool`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mode }),
  });
  const body: unknown = await res.json();
  if (!isRecord(body)) throw new Error("pool payload is not an object");
  return { status: res.status, body };
}

async function refresh(url: string): Promise<Record<string, unknown>> {
  const body: unknown = await (await fetch(`${url}/api/refresh`, { method: "POST" })).json();
  if (!isRecord(body)) throw new Error("refresh payload is not an object");
  return body;
}

/** One standard-tier route on `providerSlug`, billed at `price`. */
function route(id: string, providerSlug: string, price: number): OpenRouterEndpointRecord {
  return { id, providerSlug, serviceTier: null, status: 0, free: false, variant: "standard", price, weightPrice: price, cacheReadPrice: price, tput: 100, latency: null, contextLength: 200000, maxCompletionTokens: 100000, supportsTools: true };
}

/** One ledger row per `{role, input, output}` in `dir`, in the plugin's usage
 * ledger format (the file the explorer reads per scope). */
function writeLedger(dir: string, rows: Array<{ role: string; input: number; output: number }>): void {
  mkdirSync(dir, { recursive: true });
  const lines = rows.map((r, i) =>
    JSON.stringify({ ts: `2026-10-18T0${i}:00:00.000Z`, role: r.role, model: "org/alpha", provider: "openrouter", input: r.input, output: r.output, cacheRead: 0, cacheWrite: 0, cost: 0 }),
  );
  writeFileSync(join(dir, USAGE_LEDGER_FILE), `${lines.join("\n")}\n`);
}

test("a project scope's per-task price reads the project's ledger, not the user-level one", async () => {
  const root = tempDir("explorer-ledger-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const project = join(root, "proj");
  writeProjectLock(project, { projrole: PROJECT_ROLE });
  const registryDir = join(root, "agent");
  writeRegistry(registryDir, [project]);

  // The two ledgers hold the same role names with different counts, so either
  // scope reading the wrong file shows up as the wrong per-task price.
  writeLedger(join(project, ".omp"), [
    { role: "projrole", input: 1000, output: 500 },
    { role: "userrole", input: 2000, output: 2000 },
  ]);
  writeLedger(registryDir, [
    { role: "projrole", input: 4000, output: 1000 },
    { role: "userrole", input: 6000, output: 6000 },
  ]);

  // One route billed at $1/M in and out, so per-task = (input + output)/1e6.
  const models: Model[] = [{ ...makeModel("alpha", 80, 1, 100), routes: [route("alpha-r", "cheapco/fp8", 1)] }];
  const rank: RankData = { models, fetchedAt: "2026-10-09T00:00:00.000Z", source: "test", orMatched: 1, orPriced: 1 };
  // `usageDir` is the user-level default (a temp dir); a project scope must win.
  const handle = await boot({ userLock, cwd: project, registryDir }, { rank, catalog: makeCatalog(["alpha"]), usageDir: registryDir });
  const def = { description: "", weights: { general: 0.5, price: 0.5 }, required: ["general", "price"], preferOwnProvider: true };
  const perTaskOf = async (role: string): Promise<unknown> => {
    const res = await fetch(`${handle.url}/api/rank`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role, def }),
    });
    const body: unknown = await res.json();
    if (!isRecord(body) || !Array.isArray(body.rows) || !isRecord(body.rows[0])) throw new Error("malformed rank response");
    return body.rows[0].perTask;
  };
  try {
    // cwd = the project, so the session scope is the project: its ledger wins.
    assert.equal((await bootstrap(handle.url)).activeScope, `project:${project}`);
    assert.equal(await perTaskOf("projrole"), (1000 + 500) / 1e6);
    assert.equal(await perTaskOf("userrole"), (2000 + 2000) / 1e6);

    // The user-level scope reads the user-level ledger for the same role names.
    await switchScope(handle.url, "user");
    assert.equal(await perTaskOf("projrole"), (4000 + 1000) / 1e6);
    assert.equal(await perTaskOf("userrole"), (6000 + 6000) / 1e6);
  } finally {
    await handle.close();
  }
});

test("the pool toggle survives a scope switch and a refresh", async () => {
  const root = tempDir("explorer-pool-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const project = join(root, "proj");
  writeProjectLock(project, { projrole: PROJECT_ROLE });
  const registryDir = join(root, "agent");
  writeRegistry(registryDir, [project]);

  // Only `premium` is tier-eligible, so the as-written pool holds one model.
  const handle = await boot({ userLock, cwd: join(root, "elsewhere"), registryDir }, { catalog: makeCatalog(["premium"]), tier: "billed" });
  try {
    assert.equal((await bootstrap(handle.url)).poolMode, "raw");
    const switched = await setPool(handle.url, "as-written");
    assert.equal(switched.status, 200);
    assert.equal(switched.body.poolMode, "as-written");
    assert.equal(switched.body.modelCount, 1);

    // A scope switch keeps the pool: it is session state, not scope state.
    const scope = await switchScope(handle.url, `project:${project}`);
    assert.equal(scope.body.poolMode, "as-written");
    assert.equal(scope.body.modelCount, 1);

    // … and so does a refresh.
    const refreshed = await refresh(handle.url);
    assert.equal(refreshed.poolMode, "as-written");
    assert.equal(refreshed.modelCount, 1);
  } finally {
    await handle.close();
  }
});

test("a refresh re-derives the allowed-providers whitelist for the as-written pool", async () => {
  const root = tempDir("explorer-pool-refresh-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const registryDir = join(root, "agent");

  // `alpha` has a cheap route the account cannot use and a pricey one it can:
  // before the refresh the cheap route prices it, after it the pricey one does.
  const models: Model[] = [
    { ...makeModel("alpha", 80, 5, 100), routes: [route("alpha-cheap", "cheapco/fp8", 1), route("alpha-pricey", "priceyco/fp8", 9)] },
  ];
  const rank: RankData = { models, fetchedAt: "2026-10-09T00:00:00.000Z", source: "test", orMatched: 1, orPriced: 1 };
  const def = { ...USER_ROLE, preferOwnProvider: true };
  const handle = await boot({ userLock, cwd: join(root, "elsewhere"), registryDir }, {
    rank,
    catalog: makeCatalog(["alpha"]),
    tier: "billed",
    // The boot-time harvest failed; the refresh succeeds.
    allowedProviders: null,
    reloadAllowedProviders: async () => new Set(["priceyco/fp8"]),
    reload: async () => rank,
  });
  const priceEff = async (): Promise<unknown> => {
    const res = await fetch(`${handle.url}/api/rank`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: "userrole", def }),
    });
    const body: unknown = await res.json();
    if (!isRecord(body) || !Array.isArray(body.rows) || !isRecord(body.rows[0])) throw new Error("malformed rank response");
    return body.rows[0].priceEff;
  };
  try {
    await setPool(handle.url, "as-written");
    assert.equal(await priceEff(), 1);
    await refresh(handle.url);
    assert.equal(await priceEff(), 9);
  } finally {
    await handle.close();
  }
});

// ---------------------------------------------------------------------------
// The scope's global selection rule (issue #107): the resolved `selection` mode
// and its `qualityFloor`, which the explorer's payloads carry and a per-role
// `selection`/`qualityFloor` overrides.
// ---------------------------------------------------------------------------

test("readScopeRoles returns the scope's resolved selection", () => {
  const root = tempDir("explorer-selection-");
  const lockPath = join(root, "omp-plugins.lock.json");
  writeFileSync(
    lockPath,
    JSON.stringify({ plugins: { "omp-llm-role": { enabled: true } }, settings: { "omp-llm-role": { selection: "cheapest", qualityFloor: 0.75 } } }, null, 2),
  );
  const scope: Scope = { id: "user", label: "user-level", kind: "user", lockPath, present: true };
  const { selection, errors } = readScopeRoles(scope, lockPath);
  assert.deepEqual(errors, []);
  assert.deepEqual(selection, { mode: "cheapest", qualityFloor: 0.75 });
});

test("readScopeRoles defaults the selection to the shipped value mode", () => {
  const root = tempDir("explorer-selection-default-");
  const lockPath = join(root, "omp-plugins.lock.json");
  writeFileSync(lockPath, JSON.stringify({ plugins: { "omp-llm-role": { enabled: true } }, settings: {} }, null, 2));
  const scope: Scope = { id: "user", label: "user-level", kind: "user", lockPath, present: true };
  const { selection } = readScopeRoles(scope, lockPath);
  assert.deepEqual(selection, { mode: "value", qualityFloor: 0.9 });
});

// ---------------------------------------------------------------------------
// The scope payload (spec #109, issue #112): the scope's global settings in
// three shapes, its merged raw map, the agent dir its config/state/history live
// in, and its own `config.yml` current selectors.
// ---------------------------------------------------------------------------

/** A lock file carrying both global keys and roles, in the flat dotted-key
 * convention the plugin writes. */
function writeLockWithGlobals(path: string, globals: Record<string, unknown>, roles: Record<string, RoleDef>): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify({ plugins: { "omp-llm-role": { enabled: true } }, settings: { "omp-llm-role": { ...globals, roles } } }, null, 2));
}

test("scopeDir resolves a project scope to <root>/.omp and the user scope to the agent dir", () => {
  const user: Scope = { id: "user", label: "user-level", kind: "user", lockPath: "/tmp/x/lock.json", present: true };
  const project: Scope = { id: "project:/tmp/proj", label: "/tmp/proj", kind: "project", lockPath: "/tmp/proj/.omp/plugins/omp-plugins.lock.json", present: true, root: "/tmp/proj" };
  assert.equal(scopeDir(user, "/home/u/.omp/agent"), "/home/u/.omp/agent");
  assert.equal(scopeDir(project, "/home/u/.omp/agent"), join("/tmp/proj", ".omp"));
});

test("readScopeConfig reads the scope's own config.yml modelRoles", () => {
  const root = tempDir("explorer-scope-config-");
  const agentDir = join(root, "agent");
  const project = join(root, "proj");
  mkdirSync(agentDir, { recursive: true });
  writeFileSync(join(agentDir, "config.yml"), "modelRoles:\n  userrole: budget\n");
  mkdirSync(join(project, ".omp"), { recursive: true });
  writeFileSync(join(project, ".omp", "config.yml"), "modelRoles:\n  projrole: premium\n");

  const user: Scope = { id: "user", label: "user-level", kind: "user", lockPath: join(root, "lock.json"), present: true };
  const projectScope: Scope = { id: `project:${project}`, label: project, kind: "project", lockPath: join(project, ".omp", "plugins", "omp-plugins.lock.json"), present: true, root: project };

  assert.deepEqual(readScopeConfig(user, agentDir), { modelRoles: { userrole: "budget" } });
  assert.deepEqual(readScopeConfig(projectScope, agentDir), { modelRoles: { projrole: "premium" } });
});

test("readScopeConfig yields an empty map for a missing or unparseable config", () => {
  const root = tempDir("explorer-scope-config-bad-");
  const agentDir = join(root, "agent");
  mkdirSync(agentDir, { recursive: true });
  const user: Scope = { id: "user", label: "user-level", kind: "user", lockPath: join(root, "lock.json"), present: true };

  // Missing file: no throw, every role reads `no-current`.
  assert.deepEqual(readScopeConfig(user, agentDir), { modelRoles: {} });

  // A structural surprise `parseConfig` rejects (an inline flow-style block).
  writeFileSync(join(agentDir, "config.yml"), "modelRoles: {}\n");
  assert.deepEqual(readScopeConfig(user, agentDir), { modelRoles: {} });
});

test("readScopeRoles returns the scope's authored, resolved and default global settings", () => {
  const root = tempDir("explorer-scope-settings-");
  const lockPath = join(root, "omp-plugins.lock.json");
  writeLockWithGlobals(
    lockPath,
    { switchMargin: 0.05, "tokenProfile.inputTokens": 1000, "tokenProfile.outputTokens": 200, "features.costCap": true },
    { userrole: USER_ROLE },
  );
  const scope: Scope = { id: "user", label: "user-level", kind: "user", lockPath, present: true };
  const { settings, raw, roles, errors } = readScopeRoles(scope, lockPath);

  assert.deepEqual(errors, []);
  // `authored` is the raw map's global keys verbatim: the flat dotted keys stay
  // flat, and `roles` is not a global setting.
  assert.deepEqual(settings.authored, {
    switchMargin: 0.05,
    "tokenProfile.inputTokens": 1000,
    "tokenProfile.outputTokens": 200,
    "features.costCap": true,
  });
  // `resolved` is the effective value (shipped defaults + authored).
  assert.equal(settings.resolved.switchMargin, 0.05);
  assert.deepEqual(settings.resolved.tokenProfile, { inputTokens: 1000, outputTokens: 200 });
  assert.equal(settings.resolved.features.costCap, true);
  // `defaults` is the shipped set, independent of the lock file.
  assert.deepEqual(settings.defaults, {
    switchMargin: 0.02,
    priceSwitchFraction: 0.5,
    writeFallbackChains: true,
    fallbackChainDepth: 2,
    fallbackQualityFloor: 0.9,
    selection: "value",
    qualityFloor: 0.9,
    providerPriority: [],
    providerBonus: 0.05,
    providerDiscounts: {},
    activateDefaultOnEmptySession: true,
    errorReporting: "off",
    tokenProfile: null,
    features: {},
  });
  // `raw` is the merged map the updater reads, roles included.
  assert.equal(raw.switchMargin, 0.05);
  // A role that omits `thinking` resolves to the `medium` default.
  assert.deepEqual(raw.roles, { userrole: { ...USER_ROLE, thinking: "medium", providerPriority: [], providerBonus: 0.05 } });
  // The existing fields are unchanged: `roles` is the RESOLVED map (the shipped
  // roles that are enabled by default, plus the authored role), and the authored
  // def survives verbatim.
  const enabledShipped = Object.keys(DEFAULT_ROLES).filter((name) => DEFAULT_ROLES[name].enabled !== false);
  assert.deepEqual(Object.keys(roles), [...enabledShipped, "userrole"]);
  assert.equal(roles.userrole.description, USER_ROLE.description);
});

test("readScopeRoles reports no authored global settings when the lock file has only roles", () => {
  const root = tempDir("explorer-scope-settings-empty-");
  const lockPath = join(root, "omp-plugins.lock.json");
  writeLock(lockPath, { userrole: USER_ROLE });
  const scope: Scope = { id: "user", label: "user-level", kind: "user", lockPath, present: true };
  const { settings } = readScopeRoles(scope, lockPath);

  assert.deepEqual(settings.authored, {});
  // Nothing authored: the resolved values are the shipped defaults.
  assert.equal(settings.resolved.switchMargin, 0.02);
  assert.equal(settings.resolved.selection, "value");
  assert.equal(settings.resolved.tokenProfile, null);
});

test("a project scope's raw settings are the project lock merged over the user-level lock", () => {
  const root = tempDir("explorer-scope-merge-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLockWithGlobals(userLock, { switchMargin: 0.05, "features.costCap": true }, { userrole: USER_ROLE });
  const project = join(root, "proj");
  const projectLock = join(project, ".omp", "plugins", "omp-plugins.lock.json");
  // The project authors its own `switchMargin` (which must win) and a role.
  writeLockWithGlobals(projectLock, { switchMargin: 0.1 }, { projrole: PROJECT_ROLE });

  const scope: Scope = { id: `project:${project}`, label: project, kind: "project", lockPath: projectLock, present: true, root: project };
  const { settings, raw } = readScopeRoles(scope, userLock);

  // The project's own key wins; the user-level key survives the merge.
  assert.equal(raw.switchMargin, 0.1);
  assert.equal(raw["features.costCap"], true);
  assert.deepEqual(Object.keys(raw.roles as Record<string, unknown>).sort(), ["projrole", "userrole"]);
  // `authored` reflects the merge, not the project lock alone.
  assert.equal(settings.authored.switchMargin, 0.1);
  assert.equal(settings.authored["features.costCap"], true);
  assert.equal(settings.resolved.switchMargin, 0.1);
});

// ---------------------------------------------------------------------------
// Spec #109 / ticket #113: the preview's scope-side inputs. A project scope
// must read its OWN config.yml, state and agents dir — never the user-level
// ones — or the preview would decide against another scope's incumbent.
// ---------------------------------------------------------------------------

test("the user scope's preview harvests the session project's agent pins", async () => {
  const root = tempDir("explorer-scope-user-pins-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  // The session cwd has a project agents dir but no project role config, so the
  // active scope stays user-level — while the run's `discoverAgentPins()` (no
  // args) still scans `<cwd>/.omp/agents`. The preview must harvest the same
  // pins, or its `task.disabledAgents` sync would differ from the run's.
  const cwd = join(root, "session");
  mkdirSync(join(cwd, ".omp", "agents"), { recursive: true });
  writeFileSync(join(cwd, ".omp", "agents", "helper.md"), '---\nname: helper\ndescription: "h"\nmodel: "@designer"\n---\n\nbody\n');

  await runInTempDir(root, async () => {
    const handle = await boot({ userLock, cwd, registryDir: root });
    try {
      const res = await fetch(`${handle.url}/api/preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ settings: {}, roles: {} }),
      });
      const body: unknown = await res.json();
      assert.ok(isRecord(body));
      const preview = body.preview;
      assert.ok(isRecord(preview));
      // `designer` ships disabled, so the agent pinning it must be disabled too.
      assert.ok((preview.agentDisableAdds as string[]).includes("helper"));
    } finally {
      await handle.close();
    }
  });
});

test("the user scope's config and state come from the agent dir, not the ledger dir", async () => {
  const root = tempDir("explorer-scope-agentdir-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  // Two distinct dirs: the agent dir holds the user scope's config.yml and state,
  // the ledger dir holds only usage. They coincide by default, so a boot that
  // conflates them would read the wrong one.
  const agentDir = join(root, "agent");
  const ledgerDir = join(root, "ledger");
  mkdirSync(agentDir, { recursive: true });
  mkdirSync(ledgerDir, { recursive: true });
  writeFileSync(join(agentDir, "llm-role-state.json"), JSON.stringify({ managedRoles: ["userrole", "gone"] }, null, 2));
  writeFileSync(join(ledgerDir, "llm-role-state.json"), JSON.stringify({ managedRoles: ["ledgerrole"] }, null, 2));
  writeFileSync(join(agentDir, "config.yml"), "modelRoles:\n  userrole: openrouter/org/premium\n");
  writeFileSync(join(ledgerDir, "config.yml"), "modelRoles:\n  userrole: openrouter/org/budget\n");

  await runInTempDir(root, async () => {
    const handle = await boot({ userLock, cwd: join(root, "elsewhere"), registryDir: root }, { agentDir, usageDir: ledgerDir, catalog: makeCatalog(["premium", "budget"]) });
    try {
      const res = await fetch(`${handle.url}/api/preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ settings: {}, roles: { userrole: USER_ROLE } }),
      });
      const body: unknown = await res.json();
      assert.ok(isRecord(body));
      const preview = body.preview;
      assert.ok(isRecord(preview));
      // The agent dir's state, not the ledger dir's.
      assert.deepEqual(preview.roleRemovals, ["gone"]);
      // The agent dir's config.yml supplied the incumbent.
      const decisions = preview.decisions as Array<Record<string, unknown>>;
      const decision = decisions.find((d) => d.role === "userrole");
      assert.ok(decision, "the preview must decide the user role");
      assert.equal(decision.from, "openrouter/org/premium");
    } finally {
      await handle.close();
    }
  });
});

test("a project scope's preview reads the project's state, config.yml and agents dir", async () => {
  const root = tempDir("explorer-scope-preview-");
  const userLock = join(root, "user", "omp-plugins.lock.json");
  writeLock(userLock, { userrole: USER_ROLE });
  const project = join(root, "proj");
  writeProjectLock(project, { projrole: PROJECT_ROLE });
  // The project's own state: `gone` was managed by a previous run and is no
  // longer a role, so the preview must report it as a removal.
  mkdirSync(join(project, ".omp"), { recursive: true });
  writeFileSync(join(project, ".omp", "llm-role-state.json"), JSON.stringify({ managedRoles: ["projrole", "gone"] }, null, 2));
  // The user-level state must NOT be read for a project scope.
  writeFileSync(join(root, "llm-role-state.json"), JSON.stringify({ managedRoles: ["userrole"] }, null, 2));
  // The project's own config.yml carries the hysteresis incumbent.
  writeFileSync(join(project, ".omp", "config.yml"), "modelRoles:\n  projrole: openrouter/org/premium\n");
  // A project agent pinning an enabled role: only the project agents dir has it.
  mkdirSync(join(project, ".omp", "agents"), { recursive: true });
  writeFileSync(join(project, ".omp", "agents", "helper.md"), '---\nname: helper\ndescription: "h"\nmodel: "@projrole"\n---\n\nbody\n');

  // Hermetic: `discoverAgentPins`'s userDir default is the live agent dir, so
  // point it at the temp root for the duration of the boot.
  await runInTempDir(root, async () => {
    const handle = await boot({ userLock, cwd: project, registryDir: root }, { catalog: makeCatalog(["premium", "budget"]) });
    try {
      const res = await fetch(`${handle.url}/api/preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ settings: {}, roles: { projrole: PROJECT_ROLE, userrole: USER_ROLE } }),
      });
      const body: unknown = await res.json();
      assert.ok(isRecord(body));
      const preview = body.preview;
      assert.ok(isRecord(preview));
      // The project's state, not the user-level one.
      assert.deepEqual(preview.roleRemovals, ["gone"]);
      // The project's config.yml supplied the incumbent.
      const decisions = preview.decisions as Array<Record<string, unknown>>;
      const decision = decisions.find((d) => d.role === "projrole");
      assert.ok(decision, "the preview must decide the project role");
      assert.equal(decision.from, "openrouter/org/premium");
      // The project agents dir was scanned: `helper` pins an enabled role.
      assert.ok((preview.agentDisableRemoves as string[]).includes("helper"));
    } finally {
      await handle.close();
    }
  });
});

// --- provider priority (spec #116, ticket #124) ------------------------------

test("readScopeRoles resolves the authored provider priority and bonus into the roles", () => {
  const root = tempDir("explorer-scope-provider-");
  const lockPath = join(root, "omp-plugins.lock.json");
  writeLockWithGlobals(lockPath, { providerPriority: "flocta,openrouter", providerBonus: 0.1 }, { userrole: USER_ROLE });
  const scope: Scope = { id: "user", label: "user-level", kind: "user", lockPath, present: true };
  const { settings, roles } = readScopeRoles(scope, lockPath);
  // The Settings panel reads the resolved global keys.
  assert.deepEqual(settings.resolved.providerPriority, ["flocta", "openrouter"]);
  assert.equal(settings.resolved.providerBonus, 0.1);
  // A role that does not set them inherits the global (authored-wins fill).
  assert.deepEqual(roles.userrole.providerPriority, ["flocta", "openrouter"]);
  assert.equal(roles.userrole.providerBonus, 0.1);
});

test("readScopeRoles fills the role editor's provider defaults on the authored defs", () => {
  const root = tempDir("explorer-scope-universe-provider-");
  const lockPath = join(root, "omp-plugins.lock.json");
  writeLock(lockPath, { userrole: USER_ROLE });
  const scope: Scope = { id: "user", label: "user-level", kind: "user", lockPath, present: true };
  const { universe } = readScopeRoles(scope, lockPath);
  // The authored def lacks the provider keys; the editor payload fills the
  // shipped defaults so the inputs always have a value to render.
  assert.deepEqual(universe.userrole.def.providerPriority, []);
  assert.equal(universe.userrole.def.providerBonus, 0.05);
  // A shipped role's def is filled too, and the shared DEFAULT_ROLES object is
  // never mutated by the fill.
  assert.deepEqual(universe.default.def.providerPriority, []);
  assert.equal(universe.default.def.providerBonus, 0.05);
  assert.equal(DEFAULT_ROLES.default.providerPriority, undefined);
});
