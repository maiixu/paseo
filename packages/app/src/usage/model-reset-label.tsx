import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { formatResetTime } from "./format";
import { modelResetAt } from "./model-reset";
import { useUsageHostReports } from "./queries";
import type { UsageReportEntry } from "./types";
import { useRelativeTimeTick } from "./use-relative-time-tick";

const ResetContext = createContext<{ reports: UsageReportEntry[]; now: number } | null>(null);

// One subscription per open picker. Reuse the host cache without starting a poll
// or triggering Antigravity's manual CLI refresh.
export function ModelResetProvider({
  serverId,
  children,
}: {
  serverId: string | null;
  children: ReactNode;
}) {
  const { reports } = useUsageHostReports({ serverId });
  const now = useRelativeTimeTick({ enabled: reports.length > 0 });
  const value = useMemo(() => ({ reports, now }), [reports, now]);
  return <ResetContext.Provider value={value}>{children}</ResetContext.Provider>;
}

export function useModelResetLabel(model: { provider: string; modelId: string } | null) {
  const usage = useContext(ResetContext);
  const { t } = useTranslation();
  if (!usage || !model || model.provider !== "antigravity") return null;
  const reset = modelResetAt(usage.reports, model.provider, model.modelId, usage.now);
  const time = formatResetTime(reset, usage.now, t);
  return time ? (
    <Text numberOfLines={1} style={styles.reset}>
      {t("providerUsage.timing.quotaReset", { time })}
    </Text>
  ) : null;
}

const styles = StyleSheet.create((theme) => ({
  reset: { color: theme.colors.statusWarning, fontSize: theme.fontSize.sm },
}));
