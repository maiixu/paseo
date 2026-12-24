import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { i18n } from "@/i18n/i18next";
import { formatResetTime } from "./format";
import { ModelResetProvider, useModelResetLabel } from "./model-reset-label";
import type { UsageReportEntry } from "./types";

const { readReports } = vi.hoisted(() => ({ readReports: vi.fn() }));
vi.mock("./queries", () => ({ useUsageHostReports: readReports }));

function PickerRows() {
  const opus = useModelResetLabel({ provider: "antigravity", modelId: "claude-opus-5-5" });
  const direct = useModelResetLabel({ provider: "claude", modelId: "claude-opus-5-5" });
  const neon = useModelResetLabel({ provider: "antigravity", modelId: "gemini-4-neon" });
  return (
    <>
      {opus}
      {direct}
      {neon}
    </>
  );
}

it("only labels the constrained provider and updates when the picker changes hosts", async () => {
  vi.stubGlobal("React", React);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const now = Date.now();
  const weekly = new Date(now + 3 * 86400000).toISOString();
  const native: UsageReportEntry = {
    id: "antigravity-cli:default",
    sourceId: "antigravity-cli",
    sourceLabel: "Antigravity",
    account: {},
    fetchedAt: new Date(now).toISOString(),
    report: {
      status: "available",
      windows: [
        {
          id: "3p-5h",
          label: "5h",
          remainingPct: 0,
          resetsAt: new Date(now + 3600000).toISOString(),
        },
        { id: "3p-weekly", label: "Weekly", remainingPct: 0.008, resetsAt: weekly },
        { id: "gemini-weekly", label: "Weekly", remainingPct: 79, resetsAt: weekly },
      ],
    },
  };
  readReports.mockImplementation(({ serverId }) => ({
    reports: serverId === "first" ? [native] : [],
  }));
  try {
    await i18n.changeLanguage("en");
    act(() =>
      root.render(
        <ModelResetProvider serverId="first">
          <PickerRows />
        </ModelResetProvider>,
      ),
    );
    expect(container.textContent).toBe("Resets " + formatResetTime(weekly, now));
    await act(async () => {
      await i18n.changeLanguage("zh-CN");
    });
    expect(container.textContent).toBe(formatResetTime(weekly, now) + " 重置");
    act(() =>
      root.render(
        <ModelResetProvider serverId="second">
          <PickerRows />
        </ModelResetProvider>,
      ),
    );
    expect(container.textContent).toBe("");
  } finally {
    act(() => root.unmount());
    container.remove();
    await i18n.changeLanguage("en");
    vi.unstubAllGlobals();
  }
});
