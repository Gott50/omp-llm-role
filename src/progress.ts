/**
 * The refresh progress channel (spec #160): the updater's event vocabulary and
 * the pure widget formatter. One home for the phase ids, their labels, the
 * counter units and the widget key, so a new phase is added once and rendered
 * everywhere.
 *
 * The updater emits `RefreshProgress` events through its injected `Deps.progress`
 * seam; the extension renders them with `createProgressRenderer`. Both are
 * best-effort: a broken renderer must never abort a refresh.
 */

/** The stable phase ids. The contract between the updater and the renderer. */
export type RefreshPhase =
  | "rankings"
  | "key"
  | "provider-catalog"
  | "availability"
  | "whitelist"
  | "roles"
  | "chains"
  | "write"
  | "done"
  | "aborted";

export type RefreshProgress = {
  phase: RefreshPhase;
  /** One-line detail, e.g. "openrouter endpoints 42/150" or "probing candidates". */
  detail?: string;
  /** Determinate counter within the phase, when known. */
  done?: number;
  total?: number;
  /** The role being processed (roles phase only). */
  role?: string;
};

/** Human labels for the phase ids, in one table. */
export const PHASE_LABELS: Record<RefreshPhase, string> = {
  rankings: "fetching rankings",
  key: "checking key",
  "provider-catalog": "refreshing provider catalogs",
  availability: "checking key availability",
  whitelist: "checking allowed providers",
  roles: "selecting roles",
  chains: "building fallback chains",
  write: "writing config",
  done: "done",
  aborted: "aborted",
};

/** The noun a phase's `done`/`total` counts, when it counts one. */
const PHASE_UNITS: Partial<Record<RefreshPhase, string>> = {
  rankings: "steps",
  "provider-catalog": "providers",
  roles: "roles",
};

/** The widget key: a second run replaces the first in place. */
export const PROGRESS_WIDGET_KEY = "omp-llm-role-refresh";

/** Cells in the determinate bar. */
export const PROGRESS_BAR_WIDTH = 10;

/** `[██████░░░░]` for `done`/`total`; clamped, and empty when `total` is not positive. */
export function progressBar(done: number, total: number): string {
  const ratio = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
  const filled = Math.round(ratio * PROGRESS_BAR_WIDTH);
  return `[${"█".repeat(filled)}${"░".repeat(PROGRESS_BAR_WIDTH - filled)}]`;
}

/**
 * The widget lines for one event: a header naming the phase, a determinate bar
 * plus counter when the event carries one, and the current role plus sub-step.
 * A phase without a counter omits the bar line and carries its detail in the
 * header instead.
 */
export function progressLines(event: RefreshProgress): string[] {
  const label = PHASE_LABELS[event.phase];
  const hasCounter = typeof event.done === "number" && typeof event.total === "number" && event.total > 0;
  const header = `omp-llm-role: ${label}${event.detail !== undefined && !hasCounter ? ` — ${event.detail}` : ""}`;
  const lines = [header];
  if (hasCounter) {
    const unit = PHASE_UNITS[event.phase];
    const counter = `${event.done}/${event.total}${unit === undefined ? "" : ` ${unit}`}`;
    const detail = event.detail !== undefined && event.role === undefined ? ` — ${event.detail}` : "";
    lines.push(`${progressBar(event.done as number, event.total as number)} ${counter}${detail}`);
  }
  if (event.role !== undefined) {
    lines.push(`${event.role}${event.detail !== undefined ? ` — ${event.detail}` : ""}`);
  }
  return lines;
}

/** The host's `ctx.ui.setWidget` slice: lines above the editor, `undefined` clears. */
export type WidgetSetter = (
  key: string,
  content: readonly string[] | undefined,
  options?: { placement?: "aboveEditor" | "belowEditor" },
) => void;

/**
 * A best-effort renderer for one run. A missing setter (print/headless, RPC
 * `--no-ui`, an older host) makes it a no-op; a throw from the host is
 * swallowed. Terminal events clear the widget.
 */
export function createProgressRenderer(setWidget?: WidgetSetter): (event: RefreshProgress) => void {
  return (event) => {
    if (setWidget === undefined) return;
    try {
      if (event.phase === "done" || event.phase === "aborted") {
        setWidget(PROGRESS_WIDGET_KEY, undefined);
      } else {
        setWidget(PROGRESS_WIDGET_KEY, progressLines(event), { placement: "aboveEditor" });
      }
    } catch {
      // best-effort: a rendering failure must never abort the refresh
    }
  };
}
