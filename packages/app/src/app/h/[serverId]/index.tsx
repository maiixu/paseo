import { Redirect } from "expo-router";
import { useState } from "react";
import { DEFAULT_LAUNCH_SERVER_ID } from "@/create-agent-preferences/launch-defaults";
import { generateDraftId } from "@/stores/draft-keys";
import { useHostRouteServerId } from "@/navigation/host-route-context";
import {
  resolveHostIndexRoute,
  resolveWorkspaceSelectionStatus,
} from "@/navigation/host-runtime-bootstrap";
import { StartupSplashScreen } from "@/screens/startup-splash-screen";
import { useHasHydratedWorkspaces, useWorkspaceExists } from "@/stores/session-store-hooks";
import {
  useIsLastWorkspaceSelectionHydrated,
  useLastWorkspaceSelection,
} from "@/stores/navigation-active-workspace-store";

export default function HostIndexRoute() {
  const serverId = useHostRouteServerId();
  const [defaultDraftId] = useState(generateDraftId);
  const workspaceSelection = useLastWorkspaceSelection();
  const isWorkspaceSelectionLoaded = useIsLastWorkspaceSelectionHydrated();
  const workspaceSelectionWorkspaceId =
    workspaceSelection?.serverId === serverId ? workspaceSelection.workspaceId : null;
  const hasHydratedWorkspaces = useHasHydratedWorkspaces(serverId);
  const workspaceSelectionExists = useWorkspaceExists(serverId, workspaceSelectionWorkspaceId);

  if (!serverId || !isWorkspaceSelectionLoaded) {
    return <StartupSplashScreen />;
  }

  // The loading screen stays up until the target route paints; a redirect alone renders nothing.
  return (
    <>
      <StartupSplashScreen />
      <Redirect
        href={resolveHostIndexRoute({
          serverId,
          newWorkspaceDraftId: serverId === DEFAULT_LAUNCH_SERVER_ID ? defaultDraftId : undefined,
          workspaceSelection,
          workspaceSelectionStatus: resolveWorkspaceSelectionStatus({
            hasHydratedWorkspaces,
            workspaceExists: workspaceSelectionExists,
          }),
        })}
      />
    </>
  );
}
