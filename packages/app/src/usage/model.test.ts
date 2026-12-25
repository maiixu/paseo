import { afterEach, describe, expect, it } from "vitest";
import { i18n } from "@/i18n/i18next";
import {
  acknowledgeDeferredRefresh,
  applyPushedReport,
  nextUsagePollDelayMs,
  resolveUsageReport,
  markUsageRefreshFailure,
  displayPercent,
  resolveAgentUsageView,
  replaceReport,
  resolveUsageRefresh,
  isUsageHostPending,
  resolveUsageHostId,
  resolveUsageModalHostId,
  resolveUsageView,
  settleReports,
  upsertReport,
  usagePinRowLabel,
  usageCards,
  type UsageHost,
  type UsageQueryState,
} from "./model";
import type { UsageReportEntry, UsageWindow } from "./types";

function entry(input: {
  windows?: UsageWindow[];
  planLabel?: string;
  icon?: string;
  sourceId?: string;
}): UsageReportEntry {
  return {
    id: `${input.sourceId ?? "fixture"}:account-1`,
    account: {},
    fetchedAt: "2026-01-01T00:00:00.000Z",
    sourceId: input.sourceId ?? "fixture",
    sourceLabel: "Fixture source",
    ...(input.icon ? { icon: input.icon } : {}),
    report: {
      status: "available",
      ...(input.planLabel ? { planLabel: input.planLabel } : {}),
      windows: input.windows ?? [],
    },
  };
}

function ready(data: UsageReportEntry[]): UsageQueryState {
  return { data, error: null, isFetching: false };
}

describe("resolveUsageView", () => {
  it("asks for a host update when the host lacks usage sources", () => {
    expect(
      resolveUsageView({
        hostLabel: "Laptop",
        isConnected: true,
        supportsUsage: false,
        query: ready([entry({})]),
      }),
    ).toEqual({ kind: "unavailable", message: "Update Laptop to see usage" });
  });

  it("asks for a connection before anything else", () => {
    expect(
      resolveUsageView({
        hostLabel: "Laptop",
        isConnected: false,
        supportsUsage: false,
        query: undefined,
      }),
    ).toEqual({ kind: "unavailable", message: "Connect to Laptop to see usage" });
  });

  it("localizes unavailable host messages while retaining the host name", async () => {
    await i18n.changeLanguage("ko");
    expect(
      resolveUsageView({
        hostLabel: "Laptop",
        isConnected: false,
        supportsUsage: false,
        query: undefined,
      }),
    ).toEqual({ kind: "unavailable", message: "Laptop에 연결하여 제공업체 사용량을 확인하세요" });
  });

  it("moves from loading to ready to error", () => {
    const base = { hostLabel: "Laptop", isConnected: true, supportsUsage: true };
    expect(resolveUsageView({ ...base, query: undefined })).toEqual({ kind: "loading" });
    expect(
      resolveUsageView({ ...base, query: { data: [], error: null, isFetching: true } }),
    ).toEqual({ kind: "ready", reports: [], isRefreshing: true, refreshFailed: false });
    expect(
      resolveUsageView({
        ...base,
        query: { data: undefined, error: new Error("boom"), isFetching: false },
      }),
    ).toEqual({ kind: "error", message: "boom" });
  });

  it("shows a failed Refresh all alongside the reports still on screen", () => {
    const reports = [entry({})];
    expect(
      resolveUsageView({
        hostLabel: "Laptop",
        isConnected: true,
        supportsUsage: true,
        query: ready(reports),
        refreshState: "failed",
      }),
    ).toEqual({ kind: "ready", reports, isRefreshing: false, refreshFailed: true });
  });
});

afterEach(async () => {
  await i18n.changeLanguage("en");
});

const hosts: UsageHost[] = [
  {
    serverId: "offline",
    label: "Offline",
    isConnected: false,
    isConnecting: false,
    supportsUsage: true,
  },
  { serverId: "old", label: "Old", isConnected: true, isConnecting: false, supportsUsage: false },
  { serverId: "a", label: "Alpha", isConnected: true, isConnecting: false, supportsUsage: true },
  { serverId: "b", label: "Beta", isConnected: true, isConnecting: false, supportsUsage: true },
];

describe("isUsageHostPending", () => {
  const connecting: UsageHost = {
    serverId: "connecting",
    label: "Connecting",
    isConnected: false,
    isConnecting: true,
    supportsUsage: false,
  };

  it("waits while no host reports usage yet and one is still connecting", () => {
    expect(
      isUsageHostPending({
        pickedServerId: null,
        activeServerId: null,
        hosts: [hosts[0]!, connecting],
      }),
    ).toBe(true);
  });

  it("stops waiting once a host reports usage, or once no host is left connecting", () => {
    expect(
      isUsageHostPending({
        pickedServerId: null,
        activeServerId: null,
        hosts: [...hosts, connecting],
      }),
    ).toBe(false);
    expect(
      isUsageHostPending({ pickedServerId: null, activeServerId: null, hosts: hosts.slice(0, 2) }),
    ).toBe(false);
  });
});

describe("resolveUsageHostId", () => {
  const choose = (pickedServerId: string | null, activeServerId: string | null) =>
    resolveUsageHostId({ pickedServerId, activeServerId, hosts });

  it("reads the picked host over the active workspace's host", () => {
    expect(choose("a", "b")).toBe("a");
  });

  it("reads the active workspace's host when nothing usable is picked", () => {
    expect(choose(null, "b")).toBe("b");
    expect(choose("offline", "b")).toBe("b");
    expect(choose("old", "b")).toBe("b");
  });

  it("falls back to the first connected host that reports usage", () => {
    expect(choose(null, null)).toBe("a");
    expect(choose(null, "offline")).toBe("a");
    expect(choose(null, "old")).toBe("a");
  });

  it("has no host when none reports usage", () => {
    expect(
      resolveUsageHostId({
        pickedServerId: "old",
        activeServerId: "old",
        hosts: hosts.slice(0, 2),
      }),
    ).toBeNull();
  });
});

describe("resolveUsageModalHostId", () => {
  it("shows the picked host while it stays connected, even one that cannot report usage", () => {
    expect(resolveUsageModalHostId({ pickedServerId: "old", activeServerId: "b", hosts })).toBe(
      "old",
    );
    expect(resolveUsageModalHostId({ pickedServerId: "offline", activeServerId: "b", hosts })).toBe(
      "b",
    );
  });

  it("otherwise shows the host the sidebar row reads", () => {
    for (const pickedServerId of [null, "a", "offline"]) {
      for (const activeServerId of ["b", null, "old", "offline"]) {
        const choice = { pickedServerId, activeServerId, hosts };
        expect(resolveUsageModalHostId(choice)).toBe(resolveUsageHostId(choice));
      }
    }
  });

  it("shows the first connected host when none reports usage, so the modal says to update it", () => {
    expect(
      resolveUsageModalHostId({
        pickedServerId: null,
        activeServerId: null,
        hosts: hosts.slice(0, 2),
      }),
    ).toBe("old");
    expect(
      resolveUsageModalHostId({ pickedServerId: null, activeServerId: null, hosts: [] }),
    ).toBeNull();
  });
});

describe("usagePinRowLabel", () => {
  it("names the window, its percent and its reset after what pinning it pins", () => {
    expect(
      usagePinRowLabel({
        pinLabel: "Pin Claude Session",
        value: "31%",
        trailing: "resets in 2h",
      }),
    ).toBe("Pin Claude Session, 31% · resets in 2h");
    expect(usagePinRowLabel({ pinLabel: "Pin Codex Weekly", value: "—", trailing: null })).toBe(
      "Pin Codex Weekly, —",
    );
  });
});

describe("displayPercent", () => {
  const window = (input: Partial<UsageWindow>): UsageWindow => ({
    id: "weekly",
    label: "Weekly",
    ...input,
  });

  it("reads the share used or the share left", () => {
    expect(displayPercent(window({ usedPct: 31 }), "used")).toBe(31);
    expect(displayPercent(window({ usedPct: 31 }), "remaining")).toBe(69);
    expect(displayPercent(window({ remainingPct: 40 }), "used")).toBe(60);
    expect(displayPercent(window({ usedPct: 50, remainingPct: 45 }), "remaining")).toBe(45);
  });

  it("has no percent when the window reports none", () => {
    expect(displayPercent(window({}), "remaining")).toBeNull();
  });
});

describe("resolveUsageRefresh", () => {
  it("is pending while a refresh runs, even after an earlier failure", () => {
    expect(resolveUsageRefresh({ isPending: true, isError: true })).toBe("pending");
  });

  it("reports the request outcome independently of the reading", () => {
    expect(resolveUsageRefresh({ isPending: false, isError: true })).toBe("failed");
    expect(resolveUsageRefresh({ isPending: false, isError: false })).toBe("idle");
  });
});

describe("replaceReport", () => {
  const alpha = entry({ sourceId: "alpha", planLabel: "Old" });
  const beta = entry({ sourceId: "beta" });

  it("swaps only the refreshed report, in place", () => {
    const refreshed = entry({ sourceId: "alpha", planLabel: "New" });
    expect(replaceReport([alpha, beta], alpha.id, refreshed)).toEqual([refreshed, beta]);
  });

  it("drops a report the daemon no longer knows", () => {
    expect(replaceReport([alpha, beta], alpha.id, null)).toEqual([beta]);
  });
});

describe("applyPushedReport", () => {
  const pushed = {
    ...entry({ windows: [{ id: "five_hour", label: "Session", usedPct: 73 }] }),
    fetchedAt: "2026-01-01T00:05:00.000Z",
  };
  const other = { ...entry({}), id: "fixture:account-2" };

  it("moves the report of the pushed account in place", () => {
    expect(applyPushedReport([other, entry({})], pushed)).toEqual([other, pushed]);
  });

  it("leaves a list that does not show the account alone", () => {
    const reports = [other];
    expect(applyPushedReport(reports, pushed)).toBe(reports);
    expect(applyPushedReport(undefined, pushed)).toBeUndefined();
  });

  it("keeps a copy fetched after the push without replacing the list reference", () => {
    const newer = { ...entry({}), fetchedAt: "2026-01-01T00:06:00.000Z" };
    const reports = [newer];
    expect(applyPushedReport(reports, pushed)).toBe(reports);
  });

  it("keeps the listed copy's defaultEnabled hint", () => {
    const hidden = { ...entry({}), defaultEnabled: false };
    expect(applyPushedReport([hidden], pushed)).toEqual([{ ...pushed, defaultEnabled: false }]);
  });
});

describe("nextUsagePollDelayMs", () => {
  const schedule = {
    intervalMs: 300_000,
    errorIntervalMs: 60_000,
  };
  const failed: UsageReportEntry = {
    ...entry({}),
    report: { status: "error", error: "Claude usage API returned 500" },
  };

  it("counts from the last update, so showing the summary again keeps the schedule", () => {
    expect(
      nextUsagePollDelayMs({ ...schedule, reports: [entry({})], updatedAt: 1_000, now: 241_000 }),
    ).toBe(60_000);
  });

  it("polls soon when the last update is already older than the interval", () => {
    expect(
      nextUsagePollDelayMs({ ...schedule, reports: [entry({})], updatedAt: 1_000, now: 900_000 }),
    ).toBe(1_000);
  });

  it("polls a failed report again after a minute", () => {
    expect(
      nextUsagePollDelayMs({ ...schedule, reports: [entry({}), failed], updatedAt: 0, now: 5 }),
    ).toBe(60_000);
    expect(
      nextUsagePollDelayMs({ ...schedule, reports: [failed], updatedAt: 10_000, now: 40_000 }),
    ).toBe(30_000);
  });

  it("polls a failure that waits on its retry time at that time, not sooner", () => {
    const rateLimited: UsageReportEntry = {
      ...failed,
      report: {
        status: "error",
        error: "Rate limited by Claude.",
        retryAt: new Date(3_600_000).toISOString(),
      },
    };
    expect(
      nextUsagePollDelayMs({ ...schedule, reports: [rateLimited], updatedAt: 0, now: 5 }),
    ).toBe(300_000);
    expect(
      nextUsagePollDelayMs({
        ...schedule,
        reports: [rateLimited],
        updatedAt: 3_500_000,
        now: 3_500_000,
      }),
    ).toBe(100_000);
    expect(
      nextUsagePollDelayMs({
        ...schedule,
        reports: [rateLimited],
        updatedAt: 3_600_000,
        now: 3_600_000,
      }),
    ).toBe(60_000);
  });

  it("never polls sooner for a manual report's error, which waits for the user's Refresh", () => {
    const manualFailed: UsageReportEntry = { ...failed, refresh: "manual" };
    expect(
      nextUsagePollDelayMs({ ...schedule, reports: [manualFailed], updatedAt: 0, now: 5 }),
    ).toBe(300_000);
  });

  it("keeps transient deferred reports out of 60s error polling and waits for retryAt when sooner", () => {
    const deferred: UsageReportEntry = {
      ...entry({}),
      refreshDeferred: {
        reason: "Rate limited by Claude.",
        retryAt: new Date(3_600_000).toISOString(),
      },
    };
    // Far retryAt stays on normal 5m interval.
    expect(nextUsagePollDelayMs({ ...schedule, reports: [deferred], updatedAt: 0, now: 5 })).toBe(
      300_000,
    );
    // Sooner retryAt wakes up at retryAt, not before.
    expect(
      nextUsagePollDelayMs({
        ...schedule,
        reports: [deferred],
        updatedAt: 3_500_000,
        now: 3_500_000,
      }),
    ).toBe(100_000);
    // Past retryAt on an available deferred report still stays on normal 5m interval (not 60s error polling).
    expect(
      nextUsagePollDelayMs({
        ...schedule,
        reports: [deferred],
        updatedAt: 3_600_000,
        now: 3_600_000,
      }),
    ).toBe(300_000);
  });
});

describe("upsertReport", () => {
  const alpha = entry({ sourceId: "alpha", planLabel: "Old" });
  const beta = entry({ sourceId: "beta" });

  it("starts a list from the first streamed report", () => {
    expect(upsertReport(undefined, alpha)).toEqual([alpha]);
  });

  it("appends a report the list does not have yet", () => {
    expect(upsertReport([alpha], beta)).toEqual([alpha, beta]);
  });

  it("replaces a report the list already has, in place", () => {
    const streamed = entry({ sourceId: "alpha", planLabel: "New" });
    expect(upsertReport([alpha, beta], streamed)).toEqual([streamed, beta]);
  });

  it("keeps a copy fetched after the streamed one, such as a Refresh that landed first", () => {
    const refreshed = { ...alpha, planLabel: "Refreshed", fetchedAt: "2026-01-01T00:05:00.000Z" };
    expect(upsertReport([refreshed, beta], alpha)).toEqual([refreshed, beta]);
  });
});

describe("settleReports", () => {
  const alpha = entry({ sourceId: "alpha", planLabel: "Old" });
  const beta = entry({ sourceId: "beta" });

  it("takes the finished list, dropping reports the host no longer has", () => {
    const streamed = entry({ sourceId: "alpha", planLabel: "New" });
    expect(settleReports([alpha, beta], [streamed])).toEqual([streamed]);
  });

  it("keeps a report refreshed while the list streamed over its older copy in the list", () => {
    const refreshed = { ...alpha, planLabel: "Refreshed", fetchedAt: "2026-01-01T00:05:00.000Z" };
    expect(settleReports([refreshed, beta], [alpha, beta])).toEqual([refreshed, beta]);
  });

  it("keeps the displayed order when providers finish a refresh in reverse order", () => {
    const refreshed = entry({ sourceId: "alpha", planLabel: "New" });
    const streamed = upsertReport(upsertReport([alpha, beta], beta), refreshed);
    expect(settleReports(streamed, [beta, refreshed])).toEqual([refreshed, beta]);
  });

  it("drops missing reports and appends new ones without moving surviving reports", () => {
    const gamma = entry({ sourceId: "gamma" });
    const delta = entry({ sourceId: "delta" });
    expect(settleReports([alpha, beta, gamma], [delta, gamma, alpha])).toEqual([
      alpha,
      gamma,
      delta,
    ]);
  });

  it("takes the finished list as is when nothing was shown yet", () => {
    expect(settleReports(undefined, [alpha, beta])).toEqual([alpha, beta]);
  });
});

describe("resolveAgentUsageView", () => {
  const report = entry({ sourceId: "claude" });
  const idle: UsageQueryState = { data: undefined, error: null, isFetching: false };

  it("shows nothing on a host that cannot report usage", () => {
    expect(resolveAgentUsageView({ canReport: false, query: idle })).toEqual({ kind: "none" });
  });

  it("loads until the first report streams in", () => {
    expect(
      resolveAgentUsageView({ canReport: true, query: { ...idle, isFetching: true } }),
    ).toEqual({ kind: "loading" });
  });

  it("shows each report as it streams in, before the request finishes", () => {
    expect(
      resolveAgentUsageView({
        canReport: true,
        query: { data: [report], error: null, isFetching: true },
      }),
    ).toEqual({ kind: "ready", reports: [report] });
  });

  it("shows nothing for an agent with no account to report", () => {
    expect(resolveAgentUsageView({ canReport: true, query: { ...idle, data: [] } })).toEqual({
      kind: "none",
    });
  });

  it("says why a failed request has nothing to show", () => {
    expect(
      resolveAgentUsageView({
        canReport: true,
        query: { ...idle, error: new Error("Unknown agent") },
      }),
    ).toEqual({ kind: "error", message: "Unable to load usage: Unknown agent" });
  });

  it("says the request failed instead of showing the reports from before it", () => {
    expect(
      resolveAgentUsageView({
        canReport: true,
        query: { data: [report], error: new Error("Unknown agent"), isFetching: false },
      }),
    ).toEqual({ kind: "error", message: "Unable to load usage: Unknown agent" });
  });
});

it("resolves retained usage and successful time without inventing old-daemon history", () => {
  const success = entry({ windows: [{ id: "weekly", label: "Weekly", usedPct: 42 }] });
  const failure: UsageReportEntry = {
    ...success,
    fetchedAt: "2026-01-01T00:06:00.000Z",
    report: { status: "error", error: "Rate limited" },
    lastSuccessful: {
      fetchedAt: success.fetchedAt,
      report: success.report as Extract<UsageReportEntry["report"], { status: "available" }>,
    },
  };
  expect(resolveUsageReport(failure, i18n.t)).toEqual({
    windows: success.report.status === "available" ? success.report.windows : [],
    balances: [],
    details: [],
    planLabel: null,
    successfulAt: success.fetchedAt,
    forecastAt: null,
    retained: true,
    messages: ["Rate limited"],
    deferredRetryAt: null,
    notice: null,
  });
  expect(resolveUsageReport({ ...failure, lastSuccessful: undefined }, i18n.t)).toEqual({
    windows: [],
    balances: [],
    details: [],
    planLabel: null,
    successfulAt: null,
    forecastAt: null,
    retained: false,
    messages: ["Rate limited"],
    deferredRetryAt: null,
    notice: null,
  });
  expect(resolveUsageReport(success, i18n.t)).toEqual({
    windows: success.report.status === "available" ? success.report.windows : [],
    balances: [],
    details: [],
    planLabel: null,
    successfulAt: success.fetchedAt,
    forecastAt: success.fetchedAt,
    retained: false,
    messages: [],
    deferredRetryAt: null,
    notice: null,
  });
});

it("says when a failure that waits on its retry time is retried, until that time passes", () => {
  const waiting = {
    status: "error",
    error: "Rate limited by Claude.",
    retryAt: "2026-01-01T01:00:00.000Z",
  } as const;
  const rateLimited: UsageReportEntry = { ...entry({}), report: waiting };
  const at = (iso: string) => Date.parse(iso);
  expect(resolveUsageReport(rateLimited, i18n.t, at("2026-01-01T00:45:30.000Z")).messages).toEqual([
    "Rate limited by Claude. Retrying in 14m",
  ]);
  expect(resolveUsageReport(rateLimited, i18n.t, at("2026-01-01T01:00:00.000Z")).messages).toEqual([
    "Rate limited by Claude.",
  ]);
  expect(
    resolveUsageReport(
      {
        ...rateLimited,
        loginErrors: [
          { harness: "Claude Code", report: waiting },
          { harness: "Other", report: { status: "error", error: "Boom" } },
        ],
      },
      i18n.t,
      at("2026-01-01T00:00:00.000Z"),
    ).messages,
  ).toEqual(["Claude Code: Rate limited by Claude. Retrying in 1h", "Other: Boom"]);
});

it("asks for a Refresh, without an error, before a manual report's first fetch", () => {
  const notFetched: UsageReportEntry = {
    ...entry({}),
    sourceLabel: "Antigravity",
    refresh: "manual",
    report: { status: "not_fetched" },
  };
  expect(resolveUsageReport(notFetched, i18n.t)).toMatchObject({
    windows: [],
    successfulAt: null,
    messages: [],
    notice: "Not checked yet. Antigravity usage updates only when you refresh it.",
  });
});

it("uses the quota observation time for pace and keeps the reading after a failed request", () => {
  const success = entry({ windows: [{ id: "weekly", label: "Weekly", usedPct: 42 }] });
  if (success.report.status !== "available") throw new Error("fixture must be available");
  const observedAt = success.fetchedAt;
  const successfulAt = "2026-01-01T00:15:00.000Z";
  const report = { ...success, successfulAt, report: { ...success.report, observedAt } };
  expect(resolveUsageReport(report, i18n.t)).toMatchObject({
    successfulAt,
    forecastAt: observedAt,
  });
  expect(resolveUsageReport({ ...report, forecastStale: true }, i18n.t)).toMatchObject({
    windows: success.report.windows,
    successfulAt,
    forecastAt: null,
  });
});

it("keeps cached quota and hides its forecast when Refresh all fails before a new report arrives", () => {
  const before = entry({ windows: [{ id: "weekly", label: "Weekly", usedPct: 42 }] });
  const other = entry({ sourceId: "other" });
  const refreshedAt = "2026-01-01T00:06:00.000Z";
  const streamed = { ...other, fetchedAt: refreshedAt };
  const attempted = [before, other];
  const failed = markUsageRefreshFailure([before, streamed], attempted)!;

  expect(resolveUsageReport(failed[0]!, i18n.t)).toMatchObject({
    forecastAt: null,
    windows: before.report.status === "available" ? before.report.windows : [],
  });
  expect(resolveUsageReport(failed[1]!, i18n.t).forecastAt).toBe(refreshedAt);
  expect(resolveUsageReport(upsertReport(failed, before)[0]!, i18n.t).forecastAt).toBeNull();

  const retried = settleReports(failed, [{ ...before, fetchedAt: refreshedAt }, streamed]);
  expect(resolveUsageReport(retried[0]!, i18n.t).forecastAt).toBe(refreshedAt);
});

it("orders failed polls by attempt time even when successful data is older", () => {
  const success = entry({});
  if (success.report.status !== "available") throw new Error("fixture must be available");
  const failure: UsageReportEntry = {
    ...success,
    fetchedAt: "2026-01-01T00:06:00.000Z",
    report: { status: "error", error: "Rate limited" },
    lastSuccessful: { fetchedAt: success.fetchedAt, report: success.report },
  };
  expect(upsertReport([failure], success)).toEqual([failure]);
  expect(settleReports([failure], [success])).toEqual([failure]);
  expect(upsertReport([success], failure)).toEqual([failure]);
});

it("available and retained usage show the same successful completion time", () => {
  const success: UsageReportEntry = { ...entry({}), successfulAt: "2026-01-01T00:00:15.000Z" };
  if (success.report.status !== "available") throw new Error("fixture must be available");
  expect(resolveUsageReport(success, i18n.t).successfulAt).toBe("2026-01-01T00:00:15.000Z");
  const failure: UsageReportEntry = {
    ...success,
    successfulAt: undefined,
    fetchedAt: "2026-01-01T00:06:00.000Z",
    report: { status: "error", error: "Rate limited" },
    lastSuccessful: { fetchedAt: success.successfulAt!, report: success.report },
  };
  expect(resolveUsageReport(failure, i18n.t).successfulAt).toBe(
    resolveUsageReport(success, i18n.t).successfulAt,
  );
  expect(upsertReport([failure], success)).toEqual([failure]);
});

it("disabled host shows off even with cached reports", () => {
  expect(
    resolveUsageView({
      hostLabel: "Laptop",
      isConnected: true,
      supportsUsage: true,
      enabled: false,
      query: { data: [], error: null, isFetching: false },
    }),
  ).toMatchObject({ kind: "off" });
});

it("keeps transient deferred reports calm until explicitly refreshed, then shows a muted retry notice until cooldown clears", () => {
  const retryAt = "2026-01-01T00:22:00.000Z";
  const now = Date.parse("2026-01-01T00:12:00.000Z");
  const deferred: UsageReportEntry = {
    ...entry({ windows: [{ id: "weekly", label: "Weekly", usedPct: 34 }] }),
    fetchedAt: "2026-01-01T00:12:00.000Z",
    successfulAt: "2026-01-01T00:00:00.000Z",
    refreshDeferred: { reason: "Rate limited by Claude.", retryAt },
  };

  // Passive transient backoff: no error messages, no inline notice, honest successfulAt, retryAt available for tooltip.
  expect(resolveUsageReport(deferred, i18n.t, now)).toMatchObject({
    windows: [{ id: "weekly", label: "Weekly", usedPct: 34 }],
    successfulAt: "2026-01-01T00:00:00.000Z",
    retained: false,
    messages: [],
    notice: null,
    deferredRetryAt: retryAt,
  });

  // After explicit Refresh during cooldown: subtle muted inline notice with live countdown.
  const acknowledged = acknowledgeDeferredRefresh(deferred);
  expect(acknowledged.deferredRefreshAcknowledged).toBe(true);
  expect(acknowledgeDeferredRefresh(entry({})).deferredRefreshAcknowledged).toBeUndefined();
  expect(resolveUsageReport(acknowledged, i18n.t, now)).toMatchObject({
    messages: [],
    notice: "Rate limited · retrying in 10m",
    deferredRetryAt: retryAt,
  });
  // Once retryAt passes, notice clears.
  expect(resolveUsageReport(acknowledged, i18n.t, Date.parse(retryAt)).notice).toBeNull();

  // Live push during cooldown preserves acknowledgement; recovery clears it.
  const pushedDuringCooldown: UsageReportEntry = {
    ...deferred,
    fetchedAt: "2026-01-01T00:15:00.000Z",
    successfulAt: "2026-01-01T00:15:00.000Z",
  };
  const updated = applyPushedReport([acknowledged], pushedDuringCooldown);
  expect(updated?.[0]?.deferredRefreshAcknowledged).toBe(true);

  const recovered: UsageReportEntry = {
    ...entry({ windows: [{ id: "weekly", label: "Weekly", usedPct: 36 }] }),
    fetchedAt: "2026-01-01T00:23:00.000Z",
    successfulAt: "2026-01-01T00:23:00.000Z",
  };
  const settled = settleReports(updated, [recovered]);
  expect(settled[0]?.deferredRefreshAcknowledged).toBeUndefined();
  expect(
    resolveUsageReport(settled[0]!, i18n.t, Date.parse("2026-01-01T00:23:00.000Z")),
  ).toMatchObject({
    notice: null,
    deferredRetryAt: null,
  });
});

describe("Antigravity usage cards", () => {
  const reset = "2026-12-24T23:00:23Z";
  const native = entry({
    sourceId: "antigravity-cli",
    windows: [
      { id: "3p-5h", label: "Claude and GPT · 5h", remainingPct: 0, resetsAt: reset },
      {
        id: "gemini-weekly",
        label: "Gemini · Weekly",
        remainingPct: 0.007095000182744116,
        resetsAt: "2026-12-26T21:54:14Z",
      },
    ],
  });
  const acp = entry({
    sourceId: "antigravity",
    windows: [
      {
        id: "models:claude-opus",
        label: "Claude · 5h (claude-opus)",
        remainingPct: null,
        resetsAt: "2026-12-24T23:00:23.000Z",
      },
      {
        id: "models:gemini-4-neon",
        label: "Gemini · Weekly (gemini)",
        remainingPct: 0.007095,
        resetsAt: "2026-12-26T21:54:14.000Z",
      },
    ],
  });
  it("shows the native card once and preserves unrelated reports", () => {
    const other = entry({});
    expect(resolveAgentUsageView({ canReport: true, query: ready([acp, other, native]) })).toEqual({
      kind: "ready",
      reports: [other, native],
    });
  });
  it("collapses matching reset windows across normal async polling skew", () => {
    const nativeFresh: UsageReportEntry = {
      ...entry({
        sourceId: "antigravity-cli",
        windows: [
          {
            id: "gemini-5h",
            label: "Gemini · 5h",
            remainingPct: 98.16,
            resetsAt: "2026-12-25T04:00:29Z",
          },
          {
            id: "gemini-weekly",
            label: "Gemini · Weekly",
            remainingPct: 98.79,
            resetsAt: "2026-12-26T21:54:14Z",
          },
          {
            id: "3p-weekly",
            label: "Claude and GPT · Weekly",
            remainingPct: 0.008,
            resetsAt: "2026-12-29T04:04:26Z",
          },
        ],
      }),
      fetchedAt: "2026-12-24T23:35:06.000Z",
    };
    const acpEarlier: UsageReportEntry = {
      ...entry({
        sourceId: "antigravity",
        windows: [
          {
            id: "models:claude-opus-5-5-high",
            label: "Claude · Weekly",
            remainingPct: 0.008,
            resetsAt: "2026-12-29T04:04:26.000Z",
          },
          {
            id: "models:gemini-4-neon-high",
            label: "Gemini · 5h",
            remainingPct: 98.89,
            resetsAt: "2026-12-25T04:00:29.000Z",
          },
        ],
      }),
      fetchedAt: "2026-12-24T23:32:19.000Z",
    };
    expect(usageCards([nativeFresh, acpEarlier])).toEqual([nativeFresh]);

    // Even when a larger turn lands in the newer native snapshot, keep only native
    const nativeAfterBigTurn: UsageReportEntry = {
      ...nativeFresh,
      report: {
        status: "available",
        windows: [
          {
            id: "gemini-5h",
            label: "Gemini · 5h",
            remainingPct: 85,
            resetsAt: "2026-12-25T04:00:29Z",
          },
          {
            id: "3p-weekly",
            label: "Claude and GPT · Weekly",
            remainingPct: 0.008,
            resetsAt: "2026-12-29T04:04:26Z",
          },
        ],
      },
    };
    expect(usageCards([nativeAfterBigTurn, acpEarlier])).toEqual([nativeAfterBigTurn]);

    // When manual native is older than an auto-polled ACP snapshot in the same
    // reset window, fold the fresher ACP balance into the single native card.
    const olderNative: UsageReportEntry = {
      ...nativeFresh,
      fetchedAt: "2026-12-24T23:20:00.000Z",
    };
    const newerAcp: UsageReportEntry = {
      ...acpEarlier,
      fetchedAt: "2026-12-24T23:35:00.000Z",
      report: {
        status: "available",
        windows: [
          {
            id: "models:claude-opus-5-5-high",
            label: "Claude · Weekly",
            remainingPct: 0.008,
            resetsAt: "2026-12-29T04:04:26.000Z",
          },
          {
            id: "models:gemini-4-neon-high",
            label: "Gemini · 5h",
            remainingPct: 80,
            resetsAt: "2026-12-25T04:00:29.000Z",
          },
        ],
      },
    };
    const merged = usageCards([olderNative, newerAcp]);
    expect(merged.map((r) => r.sourceId)).toEqual(["antigravity-cli"]);
    expect(merged[0].report.status).toBe("available");
    if (merged[0].report.status === "available") {
      expect(merged[0].report.windows.find((w) => w.id === "gemini-5h")?.remainingPct).toBe(80);
      expect(merged[0].report.windows.find((w) => w.id === "gemini-weekly")?.remainingPct).toBe(
        98.79,
      );
    }

    // If ACP already crossed a reset boundary that manual native hasn't refreshed past, keep both
    const postResetAcp: UsageReportEntry = {
      ...newerAcp,
      report: {
        status: "available",
        windows: [
          {
            id: "models:claude-opus-5-5-high",
            label: "Claude · Weekly",
            remainingPct: 0.008,
            resetsAt: "2026-12-29T04:04:26.000Z",
          },
          {
            id: "models:gemini-4-neon-high",
            label: "Gemini · 5h",
            remainingPct: 99,
            resetsAt: "2026-12-25T09:00:29.000Z",
          },
        ],
      },
    };
    expect(usageCards([olderNative, postResetAcp]).map((r) => r.sourceId)).toEqual([
      "antigravity-cli",
      "antigravity",
    ]);
  });
  it("keeps fallback readings when coverage or identity is uncertain", () => {
    expect(usageCards([acp])).toEqual([acp]);
    for (const reports of [
      [
        entry({
          sourceId: "antigravity",
          windows: [
            { id: "models:claude-opus", label: "Claude", remainingPct: 67, resetsAt: reset },
          ],
        }),
        native,
      ],
      [acp, { ...native, forecastStale: true as const }],
      [acp, entry({ sourceId: "antigravity-cli" })],
      [acp, native, { ...native, id: "other" }],
      [acp, { ...native, report: { status: "not_fetched" as const } }],
    ]) {
      expect(usageCards(reports).map((r) => r.id)).toEqual(reports.map((r) => r.id));
      expect(usageCards(reports)[0].sourceLabel).toContain("ACP");
    }
  });
});
