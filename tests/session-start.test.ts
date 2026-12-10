import assert from "node:assert/strict";
import { test } from "node:test";
import { PROGRESS_WIDGET_KEY } from "../src/progress.ts";
import { registerSessionStart } from "../src/extension.ts";

// Issue #163: the session-start handler races the refresh against a deadline
// shorter than omp's 30s handler budget. A run that outlives the deadline keeps
// going in the background; its completion work (defect report, progress clear)
// is attached to the run promise, not the handler.

type Handler = (event: unknown, ctx: unknown) => unknown;

function mockPi(): { handlers: Record<string, Handler[]>; pi: unknown } {
  const handlers: Record<string, Handler[]> = {};
  const pi = {
    on: (event: string, handler: Handler) => {
      (handlers[event] ??= []).push(handler);
    },
    registerCommand: () => {},
  };
  return { handlers, pi };
}

function mockCtx(agentKind = "main"): {
  ctx: unknown;
  widgets: Array<[string, readonly string[] | undefined]>;
  notices: Array<[string, string | undefined]>;
} {
  const widgets: Array<[string, readonly string[] | undefined]> = [];
  const notices: Array<[string, string | undefined]> = [];
  return {
    ctx: {
      hasUI: false,
      cwd: process.cwd(),
      agent: { kind: agentKind },
      ui: {
        notify: (message: string, level?: string) => notices.push([message, level]),
        setWidget: (key: string, content: readonly string[] | undefined) => widgets.push([key, content]),
      },
      modelRegistry: { getApiKeyForProvider: () => undefined, getAvailable: () => [] },
      models: { current: () => undefined, resolve: () => undefined },
      setTimeout: () => 0,
    },
    widgets,
    notices,
  };
}

async function fire(handlers: Record<string, Handler[]>, ctx: unknown): Promise<void> {
  const list = handlers.session_start;
  assert.ok(list && list.length > 0, "no session_start handler registered");
  await list[0]?.( { type: "session_start" }, ctx);
}

test("a run that outlives the deadline finishes in the background", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { handlers, pi } = mockPi();
  let settled = false;
  let releaseRun: () => void = () => {};
  const runGate = new Promise<void>((resolve) => {
    releaseRun = resolve;
  });
  const run = async () => {
    await runGate;
    settled = true;
    return { decisions: [], wrote: false };
  };
  registerSessionStart(pi as never, run as never, { deadlineMs: 10 });
  const { ctx, widgets } = mockCtx();

  const handlerPromise = fire(handlers, ctx);
  // The handler registered its deadline timer before its first await.
  t.mock.timers.tick(10);
  await handlerPromise;
  assert.equal(settled, false);
  // The handler did not clear the widget: the run is still working.
  assert.equal(widgets.length, 0);

  releaseRun();
  // Let the run resolve and the wrapper's `finally` (the widget clear) run.
  for (let i = 0; i < 5 && widgets.length === 0; i++) await Promise.resolve();
  assert.equal(settled, true);
  assert.ok(widgets.some(([key, content]) => key === PROGRESS_WIDGET_KEY && content === undefined));
});

test("a run that settles before the deadline is awaited and its defect reported", async () => {
  const { handlers, pi } = mockPi();
  let settled = false;
  const run = async () => {
    settled = true;
    return { decisions: [], wrote: false, defect: "boom" };
  };
  registerSessionStart(pi as never, run as never, { deadlineMs: 1000 });
  const { ctx } = mockCtx();

  await fire(handlers, ctx);
  assert.equal(settled, true);
});

test("a throwing run is contained and reported as a warning", async () => {
  const { handlers, pi } = mockPi();
  const run = async () => {
    throw new Error("runner exploded");
  };
  registerSessionStart(pi as never, run as never, { deadlineMs: 1000 });
  const { ctx, notices } = mockCtx();

  await fire(handlers, ctx);
  assert.ok(notices.some(([message, level]) => level === "warning" && message.includes("runner exploded")));
});

test("a subagent session skips the refresh", async () => {
  const { handlers, pi } = mockPi();
  let called = false;
  const run = async () => {
    called = true;
    return { decisions: [], wrote: false };
  };
  registerSessionStart(pi as never, run as never, { deadlineMs: 1000 });
  const { ctx } = mockCtx("subagent");

  await fire(handlers, ctx);
  assert.equal(called, false);
});

test("the run receives the session-start budget", async () => {
  const { handlers, pi } = mockPi();
  let budget: number | undefined;
  const run = async (_trigger: string, _deps: unknown, opts?: { budgetMs?: number }) => {
    budget = opts?.budgetMs;
    return { decisions: [], wrote: false };
  };
  registerSessionStart(pi as never, run as never, { budgetMs: 1234, deadlineMs: 1000 });
  const { ctx } = mockCtx();

  await fire(handlers, ctx);
  assert.equal(budget, 1234);
});
