import { describe, expect, it } from "vitest";
import type { Agent, WorkspaceDescriptor } from "@/stores/session-store";
import { createWorkspaceLayoutStore } from "@/stores/workspace-layout-store";
import { resolveBrowserTabScope } from "./browser-tab-metadata";
import { createFaviconStatusSelector } from "./favicon-status";

function agent(input: Partial<Agent> & { id: string }): Agent {
  return {
    status: "idle",
    background: false,
    archivedAt: null,
    requiresAttention: false,
    pendingPermissions: [],
    ...input,
  } as Agent;
}

const permissions = [{}] as Agent["pendingPermissions"];

function stateWith(...agents: Agent[]) {
  return stateWithWorkspaces([], ...agents);
}

function stateWithWorkspaces(
  workspaces: Array<Pick<WorkspaceDescriptor, "id" | "background">>,
  ...agents: Agent[]
) {
  return {
    sessions: {
      srv: {
        agents: new Map(agents.map((entry) => [entry.id, entry])),
        workspaces: new Map(workspaces.map((entry) => [entry.id, entry])),
      },
    },
  };
}

describe("conversation favicon", () => {
  it.each([
    [{ status: "running", pendingPermissions: permissions }, "approval"],
    [{ status: "error", requiresAttention: true }, "approval"],
    [{ status: "running", requiresAttention: true }, "running"],
    [{ requiresAttention: true }, "attention"],
    [{ status: "idle" }, "none"],
  ] as const)("shows %j as %s", (fields, expected) => {
    const select = createFaviconStatusSelector({ serverId: "srv", agentId: "focused" });
    expect(select(stateWith(agent({ id: "focused", ...fields })))).toBe(expected);
  });

  it("scopes the favicon to the active workspace tab, including after switching and reading", () => {
    const layout = createWorkspaceLayoutStore();
    const open = layout.getState().openTab;
    const workspaceKey = "srv:7";
    const pathname = "/h/srv/workspace/7";
    const running = { kind: "agent", agentId: "running" } as const;
    const focused = { kind: "agent", agentId: "focused" } as const;
    const runningAgent = agent({ id: "running", workspaceId: "7", status: "running" });
    const focusedAgent = agent({ id: "focused", workspaceId: "7" });
    const otherWorkspace = agent({ id: "other", workspaceId: "8", requiresAttention: true });
    const state = {
      sessions: {
        ...stateWith(runningAgent, focusedAgent, otherWorkspace).sessions,
        otherHost: stateWith(agent({ id: "focused", status: "error" })).sessions.srv,
      },
    };
    const selectCurrent = () =>
      createFaviconStatusSelector(resolveBrowserTabScope(pathname, layout.getState()));

    open({ workspaceKey, target: running, intent: "reveal" });
    open({ workspaceKey, target: focused, intent: "reveal" });
    expect(selectCurrent()(state)).toBe("none");

    const selectFocused = selectCurrent();
    expect(
      selectFocused(stateWith(runningAgent, { ...focusedAgent, requiresAttention: true })),
    ).toBe("attention");
    expect(selectFocused(state)).toBe("none");

    open({ workspaceKey, target: running, intent: "reveal" });
    expect(selectCurrent()(state)).toBe("running");

    open({ workspaceKey, target: { kind: "terminal", terminalId: "term" }, intent: "reveal" });
    expect(selectCurrent()(state)).toBe("none");
    expect(
      createFaviconStatusSelector(
        resolveBrowserTabScope("/h/srv/agent/running", layout.getState()),
      )(state),
    ).toBe("running");
    expect(
      createFaviconStatusSelector(resolveBrowserTabScope("/h/srv/workspace/8", layout.getState()))(
        state,
      ),
    ).toBe("none");
    expect(createFaviconStatusSelector(resolveBrowserTabScope("/", layout.getState()))(state)).toBe(
      "approval",
    );
    expect(
      createFaviconStatusSelector(resolveBrowserTabScope("/settings", layout.getState()))(state),
    ).toBe("approval");
  });
});

describe("global favicon", () => {
  it("uses approval, running, attention, then none across visible conversations", () => {
    const select = createFaviconStatusSelector();
    const unread = agent({ id: "unread", requiresAttention: true });
    const running = agent({ id: "running", status: "running" });
    const waiting = agent({ id: "waiting", status: "running", pendingPermissions: permissions });
    expect(select(stateWith(unread, running, waiting))).toBe("approval");
    expect(select(stateWith(unread, running))).toBe("running");
    expect(select(stateWith(unread))).toBe("attention");
    expect(select(stateWith())).toBe("none");
  });

  it("ignores background and archived agents including agents in background workspaces", () => {
    expect(
      createFaviconStatusSelector()(
        stateWithWorkspaces(
          [{ id: "hidden", background: true }],
          agent({ id: "a", status: "running", background: true }),
          agent({ id: "b", requiresAttention: true, archivedAt: new Date() }),
          agent({ id: "c", workspaceId: "hidden", status: "error" }),
        ),
      ),
    ).toBe("none");
  });

  it("counts agents in background workspaces while Show background puts them in the sidebar", () => {
    const state = stateWithWorkspaces(
      [{ id: "hidden", background: true }],
      agent({ id: "a", workspaceId: "hidden", requiresAttention: true }),
      agent({ id: "helper", workspaceId: "hidden", background: true, status: "error" }),
    );
    expect(createFaviconStatusSelector()(state)).toBe("none");
    expect(createFaviconStatusSelector(null, { showBackground: true })(state)).toBe("attention");
  });

  it("reuses its result while the agent maps are unchanged", () => {
    const select = createFaviconStatusSelector();
    const state = stateWith(agent({ id: "a", status: "running" }));
    expect(select(state)).toBe("running");

    // State updates must replace the agent map to invalidate the aggregate.
    state.sessions.srv.agents.set("a", agent({ id: "a" }));
    expect(select({ sessions: { ...state.sessions } })).toBe("running");
  });

  it("rescans when a workspace map is replaced", () => {
    const select = createFaviconStatusSelector();
    const state = stateWith(agent({ id: "a", workspaceId: "hidden", requiresAttention: true }));
    expect(select(state)).toBe("attention");
    const workspaces = new Map([["hidden", { id: "hidden", background: true }]]);
    expect(select({ sessions: { srv: { ...state.sessions.srv, workspaces } } })).toBe("none");
  });
});

it("stays quiet for an idle agent that only has background work", () => {
  const select = createFaviconStatusSelector();
  expect(
    select(
      stateWith(
        agent({
          id: "a",
          status: "idle",
          backgroundWork: { count: 1, runningCount: 1 },
        } as Partial<Agent> & { id: string }),
      ),
    ),
  ).toBe("none");
});
