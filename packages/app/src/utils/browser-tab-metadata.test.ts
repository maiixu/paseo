import { describe, expect, it } from "vitest";
import { formatBrowserTabTitle } from "./browser-tab-metadata";

describe("browser tab title", () => {
  it.each([
    ["Fix flaky test", "Paseo Web", "Fix flaky test · Paseo Web"],
    [" Paseo Web", "Paseo Web ", "Paseo Web"],
    ["Fix flaky test", null, "Fix flaky test"],
    [null, "Paseo Web", "Paseo Web"],
    ["  ", "Paseo Web", "Paseo Web"],
    [null, null, "Paseo"],
  ])("formats %j in workspace %j as %j", (agentTitle, workspaceName, expected) => {
    expect(formatBrowserTabTitle(agentTitle, workspaceName)).toBe(expected);
  });
});
