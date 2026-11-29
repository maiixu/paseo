import type { Agent, WorkspaceDescriptor } from "@/stores/session-store";
import type { BrowserTabScope } from "./browser-tab-metadata";
import { memoizeOnSessionMaps } from "./memoize-on-session-maps";

export type FaviconStatus = "none" | "running" | "attention" | "approval";

interface FaviconAgentSession {
  agents: ReadonlyMap<string, Agent>;
  agentDetails?: ReadonlyMap<string, Agent>;
  workspaces: ReadonlyMap<string, Pick<WorkspaceDescriptor, "background">>;
}

interface FaviconAgentSource {
  sessions: Record<string, FaviconAgentSession | undefined>;
}

function getAgentFaviconStatus(agent: Agent | undefined): FaviconStatus {
  if (!agent) return "none";
  if (agent.pendingPermissions.length > 0 || agent.status === "error") return "approval";
  if (agent.status === "running") return "running";
  return agent.requiresAttention ? "attention" : "none";
}

function deriveGlobalFaviconStatus(
  state: FaviconAgentSource,
  showBackground: boolean,
): FaviconStatus {
  let status: FaviconStatus = "none";
  for (const session of Object.values(state.sessions)) {
    if (!session) continue;
    for (const agent of session.agents.values()) {
      if (agent.background || agent.archivedAt) continue;
      if (
        !showBackground &&
        agent.workspaceId &&
        session.workspaces.get(agent.workspaceId)?.background
      )
        continue;
      const agentStatus = getAgentFaviconStatus(agent);
      if (agentStatus === "approval") return "approval";
      if (agentStatus === "running" || (agentStatus === "attention" && status === "none")) {
        status = agentStatus;
      }
    }
  }
  return status;
}

export function createFaviconStatusSelector(
  scope: BrowserTabScope | null = null,
  { showBackground = false }: { showBackground?: boolean } = {},
): (state: FaviconAgentSource) => FaviconStatus {
  if (scope) {
    const { serverId, agentId } = scope;
    return (state) => {
      if (!agentId) return "none";
      const session = state.sessions[serverId];
      return getAgentFaviconStatus(
        session?.agents.get(agentId) ?? session?.agentDetails?.get(agentId),
      );
    };
  }

  // Only rescan the directory when an agent or workspace map changes.
  return memoizeOnSessionMaps<FaviconAgentSession, FaviconAgentSource, FaviconStatus>(
    (session) => [session.agents, session.workspaces],
    (state) => deriveGlobalFaviconStatus(state, showBackground),
  );
}
