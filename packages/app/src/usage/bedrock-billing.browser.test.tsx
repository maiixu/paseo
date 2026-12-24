import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { i18n } from "@/i18n/i18next";
import { AgentUsage } from "./agent-usage";

const state = vi.hoisted(() => ({ enabled: true, provider: "aws-bedrock" }));
vi.mock("@/stores/session-store", () => ({
  useSessionStore: (select: (value: unknown) => unknown) =>
    select({ sessions: { host: { agents: new Map([["agent", { provider: state.provider }]]) } } }),
}));
vi.mock("./queries", () => ({
  useAgentUsage: () => ({ kind: "none" }),
  useHostReportsUsage: () => state.enabled,
}));
vi.mock("./display", () => ({ useUsageDisplay: vi.fn() }));
vi.mock("./card", () => ({ UsageCard: vi.fn() }));
vi.mock("@/provider-usage/use-provider-usage", () => ({ useProviderUsage: vi.fn() }));
vi.mock("@/provider-usage/tooltip-section", () => ({ ProviderUsageTooltipSection: vi.fn() }));

it("identifies metered Bedrock only on its own OpenCode route when usage is enabled", async () => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const div = document.createElement("div");
  document.body.appendChild(div);
  const root = createRoot(div);
  const render = () =>
    act(() =>
      root.render(
        <AgentUsage
          key={state.provider + String(state.enabled)}
          agentId="agent"
          serverId="host"
          refreshable
        />,
      ),
    );
  try {
    await i18n.changeLanguage("en");
    render();
    expect(div.textContent).toContain("OpenCode");
    expect(div.textContent).toContain("AWS Bedrock · Pay as you go");
    expect(div.textContent).not.toContain("%");
    expect(div.querySelector("button")).toBeNull();
    await act(async () => {
      await i18n.changeLanguage("zh-CN");
    });
    expect(div.textContent).toContain("AWS Bedrock · 按量计费");
    state.enabled = false;
    render();
    expect(div.textContent).toBe("");
    state.enabled = true;
    state.provider = "opencode";
    render();
    expect(div.textContent).toBe("");
  } finally {
    act(() => root.unmount());
    div.remove();
    await i18n.changeLanguage("en");
    vi.unstubAllGlobals();
  }
});
