import { deriveWorkspacePaneState } from "@/screens/workspace/workspace-pane-state";
import { collectAllTabs, type useWorkspaceLayoutStore } from "@/stores/workspace-layout-store";
import { buildWorkspaceTabPersistenceKey } from "@/workspace-tabs/model";
import {
  parseHostAgentRouteFromPathname,
  parseHostWorkspaceRouteFromPathname,
} from "./host-routes";

export interface BrowserTabScope {
  serverId: string;
  workspaceId?: string;
  agentId?: string;
}

type LayoutState = Pick<
  ReturnType<typeof useWorkspaceLayoutStore.getState>,
  "layoutByWorkspace" | "focusRestorationByWorkspace"
>;

export function resolveBrowserTabScope(
  pathname: string,
  state: LayoutState,
): BrowserTabScope | null {
  const workspace = parseHostWorkspaceRouteFromPathname(pathname);
  if (!workspace) {
    return parseHostAgentRouteFromPathname(pathname);
  }

  const key = buildWorkspaceTabPersistenceKey(workspace);
  const layout = key ? state.layoutByWorkspace[key] : undefined;
  if (!key || !layout) {
    return workspace;
  }

  const target = deriveWorkspacePaneState({
    layout,
    paneId: layout.focusedPaneId ?? state.focusRestorationByWorkspace[key]?.restorePaneId,
    tabs: collectAllTabs(layout.root),
  }).activeTab?.descriptor.target;
  return target?.kind === "agent" ? { ...workspace, agentId: target.agentId } : workspace;
}

export function formatBrowserTabTitle(
  agentTitle: string | null | undefined,
  workspaceName: string | null | undefined,
): string {
  const agent = agentTitle?.trim();
  const workspace = workspaceName?.trim();
  if (agent && workspace && agent !== workspace) {
    return `${agent} · ${workspace}`;
  }
  return agent || workspace || "Paseo";
}
