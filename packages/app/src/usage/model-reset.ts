import type { UsageReportEntry, UsageWindow } from "./types";

const EFFORT_SUFFIX = /-(minimal|low|medium|high|xhigh)$/;

function snapshotMatchesModel(windowId: string, modelId: string): boolean {
  if (!windowId.startsWith("models:")) return false;
  const modelBase = modelId.replace(EFFORT_SUFFIX, "");
  return windowId
    .slice("models:".length)
    .split(",")
    .some((id) => id === modelId || id === modelBase || id.replace(EFFORT_SUFFIX, "") === modelId);
}

function validPercent(value: number | null | undefined): value is number {
  return value != null && Number.isFinite(value) && value >= 0 && value <= 100;
}

function currentWindows(entry: UsageReportEntry | undefined): readonly UsageWindow[] {
  if (entry?.report.status !== "available" || entry.forecastStale) return [];
  return entry.report.windows;
}

// A current window with quota left still makes its source authoritative. Undefined means
// the source has no usable observation for this model.
function blockingReset(windows: readonly UsageWindow[], now: number): number | null | undefined {
  let latestReset: number | null | undefined;
  for (const window of windows) {
    const reset = Date.parse(window.resetsAt ?? "");
    if (!Number.isFinite(reset) || reset <= now) continue;

    const { remainingPct, usedPct } = window;
    let remaining: number;
    if (validPercent(remainingPct)) remaining = remainingPct;
    else if (validPercent(usedPct)) remaining = 100 - usedPct;
    else continue;

    latestReset ??= null;
    if (remaining < 1 && (latestReset === null || reset > latestReset)) latestReset = reset;
  }
  return latestReset;
}

export function modelResetAt(
  reports: readonly UsageReportEntry[],
  provider: string,
  modelId: string,
  now: number,
): string | null {
  if (provider !== "antigravity" || !modelId || !Number.isFinite(now)) return null;
  const enabled = reports.filter((entry) => entry.defaultEnabled !== false);
  const native = enabled.filter((entry) => entry.sourceId === "antigravity-cli");
  const snapshots = enabled.filter((entry) => entry.sourceId === "antigravity");
  let nativeReset: number | null = null;
  const family = /^(gemini|claude|gpt)-/.exec(modelId)?.[1];
  if (family) {
    // A failed or unrefreshed account can still be the account the picker will run under.
    if (native.length > 1) return null;
    const bucket = family === "gemini" ? "gemini" : "3p";
    const windows = currentWindows(native[0]).filter(
      ({ id }) => id === `${bucket}-5h` || id === `${bucket}-weekly`,
    );
    const reset = blockingReset(windows, now);
    if (reset !== undefined) {
      // CLI refresh is manual. Once the reading ages out, keep its active
      // blocks but allow a newer automatic snapshot to reveal a later one.
      const sampled = Date.parse(native[0].successfulAt ?? native[0].fetchedAt);
      const snapshot = snapshots.length === 1 ? snapshots[0] : undefined;
      const newer = snapshot && Date.parse(snapshot.successfulAt ?? snapshot.fetchedAt) > sampled;
      if (!newer || now - sampled <= 5 * 60_000) {
        return reset === null ? null : new Date(reset).toISOString();
      }
      nativeReset = reset;
    }
  }

  if (snapshots.length !== 1) return null;
  const windows = currentWindows(snapshots[0]).filter(({ id }) =>
    snapshotMatchesModel(id, modelId),
  );
  const latest = Math.max(nativeReset ?? 0, blockingReset(windows, now) ?? 0);
  return latest > now ? new Date(latest).toISOString() : null;
}
