import assert from "node:assert/strict";
import { test } from "node:test";
import { registerRefreshRoles } from "../src/extension.ts";
import {
  createProgressRenderer,
  PROGRESS_WIDGET_KEY,
  progressLines,
  type RefreshProgress,
} from "../src/progress.ts";

/** One recorded `setWidget` call. */
type Frame = {
  key: string;
  content: readonly string[] | undefined;
  options: { placement?: "aboveEditor" | "belowEditor" } | undefined;
};

/** A recording `setWidget` plus the frames it saw. */
function recordingWidget(): { frames: Frame[]; setWidget: (key: string, content: readonly string[] | undefined, options?: Frame["options"]) => void } {
  const frames: Frame[] = [];
  return {
    frames,
    setWidget: (key, content, options) => frames.push({ key, content, options }),
  };
}

// --- progressLines: the pure formatter -------------------------------------

test("progressLines names the phase", () => {
  assert.deepEqual(progressLines({ phase: "rankings" }), ["omp-llm-role: fetching rankings"]);
});

test("progressLines renders the bar and counter for a determinate event", () => {
  assert.deepEqual(progressLines({ phase: "roles", done: 5, total: 12 }), [
    "omp-llm-role: selecting roles",
    "[████░░░░░░] 5/12 roles",
  ]);
});

test("progressLines renders the current role and its sub-step", () => {
  assert.deepEqual(progressLines({ phase: "roles", done: 5, total: 12, role: "plan", detail: "probing candidates" }), [
    "omp-llm-role: selecting roles",
    "[████░░░░░░] 5/12 roles",
    "plan — probing candidates",
  ]);
});

test("progressLines renders the terminal states", () => {
  assert.deepEqual(progressLines({ phase: "done" }), ["omp-llm-role: done"]);
  assert.deepEqual(progressLines({ phase: "aborted" }), ["omp-llm-role: aborted"]);
});

test("progressLines omits the bar line for a phase without a counter", () => {
  assert.deepEqual(progressLines({ phase: "key", detail: "checking" }), ["omp-llm-role: checking key — checking"]);
});

// --- createProgressRenderer: the host adapter ------------------------------

test("createProgressRenderer sets the widget above the editor", () => {
  const { frames, setWidget } = recordingWidget();
  createProgressRenderer(setWidget)({ phase: "rankings" });
  assert.deepEqual(frames, [
    { key: PROGRESS_WIDGET_KEY, content: ["omp-llm-role: fetching rankings"], options: { placement: "aboveEditor" } },
  ]);
});

test("createProgressRenderer clears the widget on done and aborted", () => {
  const { frames, setWidget } = recordingWidget();
  const render = createProgressRenderer(setWidget);
  render({ phase: "done" });
  render({ phase: "aborted" });
  assert.deepEqual(frames, [
    { key: PROGRESS_WIDGET_KEY, content: undefined, options: undefined },
    { key: PROGRESS_WIDGET_KEY, content: undefined, options: undefined },
  ]);
});

test("createProgressRenderer is a no-op without a setter", () => {
  assert.doesNotThrow(() => createProgressRenderer()({ phase: "rankings" }));
});

test("createProgressRenderer swallows a throwing setter", () => {
  const render = createProgressRenderer(() => {
    throw new Error("host exploded");
  });
  assert.doesNotThrow(() => render({ phase: "roles", done: 1, total: 2 }));
});

// --- registerRefreshRoles: the widget lifecycle around a run ---------------

type Handler = (args: unknown, ctx: unknown) => Promise<void>;
type CommandOptions = { handler: Handler };

/** A minimal `ExtensionAPI` mock that records the registered commands. */
function mockPi(): { registered: Record<string, CommandOptions>; pi: unknown } {
  const registered: Record<string, CommandOptions> = {};
  const pi = {
    on: () => {},
    registerCommand: (name: string, options: CommandOptions) => {
      registered[name] = options;
    },
  };
  return { registered, pi };
}

/** A fake ctx whose `ui.setWidget` records frames and whose notify is silent. */
function mockCtx(frames: Frame[]): unknown {
  return {
    hasUI: true,
    ui: {
      notify: () => {},
      setWidget: (key: string, content: readonly string[] | undefined, options?: Frame["options"]) =>
        frames.push({ key, content, options }),
    },
  };
}

/** Register `/refresh-roles` with a stub runner and return its handler. */
function registerWithRunner(run: (trigger: unknown, deps: { progress?: (event: RefreshProgress) => void }) => Promise<unknown>): Handler {
  const { registered, pi } = mockPi();
  registerRefreshRoles(pi as never, run as never);
  const handler = registered["refresh-roles"]?.handler;
  assert.ok(handler, "refresh-roles was not registered");
  return handler;
}

test("registerRefreshRoles paints the widget during the run and clears it afterwards", async () => {
  const frames: Frame[] = [];
  const handler = registerWithRunner(async (_trigger, deps) => {
    deps.progress?.({ phase: "roles", done: 1, total: 2, role: "plan" });
    return { decisions: [], wrote: false };
  });

  await handler("", mockCtx(frames));

  assert.ok(
    frames.some((frame) => frame.content !== undefined),
    "the widget was never set during the run",
  );
  assert.deepEqual(frames.at(-1), { key: PROGRESS_WIDGET_KEY, content: undefined, options: undefined });
});

test("registerRefreshRoles clears the widget when the runner throws", async () => {
  const frames: Frame[] = [];
  const handler = registerWithRunner(async (_trigger, deps) => {
    deps.progress?.({ phase: "rankings" });
    throw new Error("runner exploded");
  });

  await handler("", mockCtx(frames));

  assert.ok(
    frames.some((frame) => frame.content !== undefined),
    "the widget was never set during the run",
  );
  assert.deepEqual(frames.at(-1), { key: PROGRESS_WIDGET_KEY, content: undefined, options: undefined });
});
