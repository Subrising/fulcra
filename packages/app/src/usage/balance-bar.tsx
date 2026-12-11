import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { formatProviderUsageLabel, formatResetLabel, formatResetTime } from "./format";
import { UsageMeter } from "./meter";
import { resolveBalance } from "./model";
import { UsagePinGlyph, UsagePinRow, type UsagePinProps } from "./pin-row";
import { UsageDatapointLine } from "./datapoint-line";
import type { UsageBalance } from "./types";
import { useRelativeTimeTick } from "./use-relative-time-tick";

<<<<<<< HEAD
interface ResolvedBalance {
  amountText: string;
  usedPct: number | null;
}

function resolveBalance({
  balance,
  t,
  locale,
}: {
  balance: UsageBalance;
  t: TFunction;
  locale?: string;
}): ResolvedBalance {
  const { used, remaining, limit, unit } = balance;
  const format = (value: number) => formatAmount(value, unit, locale);
  if (limit != null && limit > 0) {
    const usedAmount = used ?? (remaining != null ? limit - remaining : null);
    const usedPct = usedAmount != null ? (usedAmount / limit) * 100 : null;
    const usedText = usedAmount != null ? format(usedAmount) : "—";
    return { amountText: `${usedText} ${unit === "usd" ? "of" : "/"} ${format(limit)}`, usedPct };
  }
  if (remaining != null) {
    return {
      amountText: t("providerUsage.values.remaining", { amount: format(remaining) }),
      usedPct: null,
    };
  }
  if (used != null) {
    return { amountText: format(used), usedPct: null };
  }
  return { amountText: "—", usedPct: null };
}

=======
>>>>>>> refs/remotes/upstream/tags/v0.21.1
export function UsageBalanceBar({
  balance,
  retained = false,
  ...pin
}: UsagePinProps & {
  balance: UsageBalance;
  retained?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const now = useRelativeTimeTick({ enabled: balance.resetsAt != null });
  const { amountText, usedPct } = resolveBalance(balance, t, i18n.resolvedLanguage);
  const tone = balance.tone ?? "default";
  const resetLabel = formatResetLabel(balance.resetsAt, retained, now, t);
  const resetTime = formatResetTime(balance.resetsAt, now, t);

  const datapoints = [resetLabel, resetTime];
  return (
    <UsagePinRow pin={pin} value={amountText} trailing={datapoints.filter(Boolean).join(" · ")}>
      <View style={styles.labelRow}>
        <Text style={styles.label} numberOfLines={1}>
          {formatProviderUsageLabel(balance.id, balance.label, t)}
        </Text>
        <Text
          style={styles.amount}
          numberOfLines={1}
          ellipsizeMode="tail"
          testID={`provider-usage-balance-${balance.id}-value`}
        >
          {amountText}
        </Text>
        {pin.pinnable ? <UsagePinGlyph pinned={pin.pinned} /> : null}
      </View>
      {usedPct != null ? <UsageMeter percent={usedPct} tone={tone} /> : null}
      <UsageDatapointLine
        datapoints={datapoints}
        testID={`provider-usage-balance-${balance.id}-reset`}
      />
    </UsagePinRow>
  );
}

const styles = StyleSheet.create((theme) => ({
  // Lines up with a window row's label line, so amounts and pins share the card's right rail.
  labelRow: {
    flexDirection: "row",
<<<<<<< HEAD
    flexWrap: "wrap",
    justifyContent: "space-between",
=======
>>>>>>> refs/remotes/upstream/tags/v0.21.1
    alignItems: "center",
    gap: theme.spacing[2],
  },
  label: {
    flex: 1,
    color: theme.colors.foreground,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
  },
  amount: {
    flexShrink: 1,
    color: theme.colors.foreground,
    fontSize: theme.fontSize.sm,
  },
}));
