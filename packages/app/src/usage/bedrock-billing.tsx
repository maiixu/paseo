import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { StyleSheet, withUnistyles } from "react-native-unistyles";
import { AwsIcon } from "@/components/icons/aws-icon";
import type { Theme } from "@/styles/theme";

const ThemedAws = withUnistyles(AwsIcon);
const iconColor = (theme: Theme) => ({ color: theme.colors.foreground });

// Billing attribution only. It has no balance to refresh, pin or count as quota.
export function BedrockBilling({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  return (
    <View testID="bedrock-billing" style={compact ? styles.compact : styles.padded}>
      <ThemedAws size={20} uniProps={iconColor} />
      <View style={styles.text}>
        <Text style={styles.title}>OpenCode</Text>
        <Text style={styles.detail}>AWS Bedrock · {t("providerUsage.metered")}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  compact: { flexDirection: "row", alignItems: "center", gap: theme.spacing[2] },
  padded: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
    padding: theme.spacing[4],
  },
  text: { flex: 1, gap: theme.spacing[1] },
  title: { fontSize: theme.fontSize.base, color: theme.colors.foreground },
  detail: { fontSize: theme.fontSize.sm, color: theme.colors.foregroundMuted },
}));
