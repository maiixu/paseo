import { describe, expect, it } from "vitest";
import { modelResetAt } from "./model-reset";
import type { UsageReportEntry, UsageWindow } from "./types";

const now = Date.parse("2026-12-24T20:00:00Z");
const sessionReset = "2026-12-25T00:00:00.000Z";
const weeklyReset = "2026-12-28T00:00:00.000Z";

function report(sourceId: string, ...windows: UsageWindow[]): UsageReportEntry {
  return {
    id: `${sourceId}:default`,
    sourceId,
    sourceLabel: sourceId,
    account: {},
    fetchedAt: "2026-12-24T19:59:00Z",
    report: { status: "available", windows },
  };
}

function window(id: string, values: Partial<UsageWindow> = {}): UsageWindow {
  return { id, label: id, remainingPct: 0, resetsAt: sessionReset, ...values };
}

describe("modelResetAt", () => {
  it("returns the latest blocking native reset for each model's quota family", () => {
    const native = report(
      "antigravity-cli",
      window("3p-5h"),
      window("3p-weekly", { remainingPct: 0.5, resetsAt: "2026-12-27T16:00:00-08:00" }),
      window("gemini-5h"),
      window("gemini-weekly", { remainingPct: 1, resetsAt: weeklyReset }),
      window("gemini-monthly", { resetsAt: weeklyReset }),
    );

    expect(modelResetAt([native], "antigravity", "gemini-4-neon", now)).toBe(sessionReset);
    expect(modelResetAt([native], "antigravity", "claude-opus-5-5", now)).toBe(weeklyReset);
    expect(modelResetAt([native], "antigravity", "gpt-5.5", now)).toBe(weeklyReset);
  });

  it.each([
    ["gemini-4-neon-high", "gemini-4-neon-high"],
    ["gemini-4-neon", "gemini-4-neon-high"],
    ["claude-opus-5-5-medium", "claude-opus-5-5"],
  ])("matches model %s to snapshot ID %s", (modelId, snapshotId) => {
    const snapshot = report("antigravity", window(`models:gemini-other,${snapshotId}`));

    expect(modelResetAt([snapshot], "antigravity", modelId, now)).toBe(sessionReset);
  });

  it("matches whole model IDs without treating sibling effort variants as the same model", () => {
    const snapshot = report("antigravity", window("models:gemini-4-neon-high,gemini-4-neon-plus"));

    expect(modelResetAt([snapshot], "antigravity", "gemini-4-neon-low", now)).toBeNull();
    expect(modelResetAt([snapshot], "antigravity", "gemini-4-neo", now)).toBeNull();
  });

  it("uses remaining percentage first and falls back to usable used percentage", () => {
    const native = report(
      "antigravity-cli",
      window("gemini-5h", { remainingPct: null, usedPct: 99.5 }),
      window("gemini-weekly", { remainingPct: 1, usedPct: 100, resetsAt: weeklyReset }),
    );
    const snapshot = report(
      "antigravity",
      window("models:gemini-4-neon", { remainingPct: NaN, usedPct: 100 }),
    );

    expect(modelResetAt([native], "antigravity", "gemini-4-neon", now)).toBe(sessionReset);
    expect(modelResetAt([snapshot], "antigravity", "gemini-4-neon", now)).toBe(sessionReset);
  });

  it("ignores unrelated providers and sources", () => {
    const native = report("antigravity-cli", window("3p-5h"));
    const other = report("claude", window("3p-5h"), window("models:claude-opus-5-5"));

    expect(modelResetAt([native, other], "claude", "claude-opus-5-5", now)).toBeNull();
    expect(modelResetAt([other], "antigravity", "claude-opus-5-5", now)).toBeNull();
  });

  it("ignores invalid, absent, and non-future reset data", () => {
    const modelWindow = "models:gemini-4-neon";
    const snapshot = report(
      "antigravity",
      window(modelWindow, { resetsAt: "invalid" }),
      window(modelWindow, { resetsAt: null }),
      window(modelWindow, { resetsAt: "2026-12-23T20:00:00Z" }),
      window(modelWindow, { resetsAt: new Date(now).toISOString() }),
      window(modelWindow, { remainingPct: -Infinity, usedPct: Infinity }),
      window(modelWindow, { remainingPct: null, usedPct: null }),
    );
    const native = report("antigravity-cli", window("gemini-5h"));

    expect(modelResetAt([snapshot], "antigravity", "gemini-4-neon", now)).toBeNull();
    expect(modelResetAt([native], "antigravity", "gemini-4-neon", NaN)).toBeNull();
  });

  it("uses the still-current native window when another window has expired", () => {
    const native = report(
      "antigravity-cli",
      window("gemini-5h", { resetsAt: new Date(now).toISOString() }),
      window("gemini-weekly", { resetsAt: weeklyReset }),
    );
    const snapshot = report("antigravity", window("models:gemini-4-neon"));

    expect(modelResetAt([snapshot, native], "antigravity", "gemini-4-neon", now)).toBe(weeklyReset);
  });

  it("prefers usable native quota and uses the snapshot when native data is stale or expired", () => {
    const native = report("antigravity-cli", window("gemini-5h", { remainingPct: 1 }));
    const expiredNative = report(
      "antigravity-cli",
      window("gemini-5h", { resetsAt: new Date(now).toISOString() }),
    );
    const snapshot = report(
      "antigravity",
      window("models:gemini-4-neon"),
      window("models:gemini-4-neon", { resetsAt: weeklyReset }),
    );

    expect(modelResetAt([native, snapshot], "antigravity", "gemini-4-neon", now)).toBeNull();
    expect(modelResetAt([expiredNative, snapshot], "antigravity", "gemini-4-neon", now)).toBe(
      weeklyReset,
    );
    expect(
      modelResetAt(
        [{ ...native, forecastStale: true }, snapshot],
        "antigravity",
        "gemini-4-neon",
        now,
      ),
    ).toBe(weeklyReset);
  });

  it("does not let an old CLI reading hide a newer weekly block or lose a later native block", () => {
    const native = report("antigravity-cli", window("gemini-5h", { remainingPct: 90 }));
    native.fetchedAt = new Date(now - 3600000).toISOString();
    const snapshot = report(
      "antigravity",
      window("models:gemini-4-neon", { resetsAt: weeklyReset }),
    );
    expect(modelResetAt([native, snapshot], "antigravity", "gemini-4-neon", now)).toBe(weeklyReset);
    const blocked = report("antigravity-cli", window("gemini-weekly", { resetsAt: weeklyReset }));
    blocked.fetchedAt = native.fetchedAt;
    const short = report("antigravity", window("models:gemini-4-neon"));
    expect(modelResetAt([blocked, short], "antigravity", "gemini-4-neon", now)).toBe(weeklyReset);
  });

  it("ignores disabled readings, stale snapshots, and retained data after an expired login", () => {
    const native = report("antigravity-cli", window("gemini-5h"));
    const snapshot = report("antigravity", window("models:gemini-4-neon"));
    const expired: UsageReportEntry = {
      ...snapshot,
      report: {
        status: "unavailable",
        problem: { kind: "expired", expiresAt: new Date(now).toISOString() },
      },
      lastSuccessful: {
        fetchedAt: snapshot.fetchedAt,
        report: { status: "available", windows: [window("models:gemini-4-neon")] },
      },
    };
    const reports: UsageReportEntry[] = [
      { ...native, defaultEnabled: false },
      { ...snapshot, forecastStale: true },
      expired,
    ];

    for (const entry of reports) {
      expect(modelResetAt([entry], "antigravity", "gemini-4-neon", now)).toBeNull();
    }
  });

  it("does not infer a reset when the source has multiple candidate accounts", () => {
    const native = report("antigravity-cli", window("gemini-5h"));
    const unreadNative: UsageReportEntry = {
      ...native,
      id: "antigravity-cli:other",
      report: { status: "not_fetched" },
    };
    const snapshot = report("antigravity", window("models:gemini-4-neon"));
    const otherSnapshot = { ...snapshot, id: "antigravity:other" };

    expect(
      modelResetAt([native, unreadNative, snapshot], "antigravity", "gemini-4-neon", now),
    ).toBeNull();
    expect(modelResetAt([snapshot, otherSnapshot], "antigravity", "gemini-4-neon", now)).toBeNull();
  });
});
