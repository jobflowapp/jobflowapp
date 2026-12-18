import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { money } from "../lib/format";
import { radius, space, theme } from "../lib/theme";

export function tap(kind: "light" | "success" | "select" = "light") {
  const run =
    kind === "success"
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : kind === "select"
        ? Haptics.selectionAsync()
        : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  run.catch(() => undefined);
}

export function Screen({
  children,
  footer,
  scroll = true,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={styles.fill}>{children}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}

export function Header({
  kicker,
  title,
  subtitle,
  right,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function Card({
  children,
  onPress,
  style,
  tone = "default",
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  tone?: "default" | "hero" | "paper";
}) {
  const body = (
    <View style={[styles.card, tone === "hero" && styles.hero, tone === "paper" && styles.paper, style]}>{children}</View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [pressed && { opacity: 0.92, transform: [{ scale: 0.985 }] }]}
    >
      {body}
    </Pressable>
  );
}

export function MoneyText({
  value,
  size = "md",
  tone = "default",
}: {
  value: number;
  size?: "xl" | "lg" | "md" | "sm";
  tone?: "default" | "good" | "warn" | "bad" | "ink";
}) {
  const color =
    tone === "good" ? theme.emerald : tone === "warn" ? theme.amber : tone === "bad" ? theme.coral : tone === "ink" ? theme.ink : theme.text;
  const fontSize = size === "xl" ? 44 : size === "lg" ? 28 : size === "md" ? 20 : 16;
  return (
    <Text style={{ color, fontSize, fontWeight: "800", letterSpacing: size === "xl" ? -1.2 : -0.4, fontVariant: ["tabular-nums"] }}>
      {money(value)}
    </Text>
  );
}

export function Button({
  label,
  onPress,
  tone = "primary",
  icon,
  disabled,
  compact,
}: {
  label: string;
  onPress: () => void;
  tone?: "primary" | "ghost" | "danger" | "ink";
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  compact?: boolean;
}) {
  const background =
    tone === "primary" ? theme.emerald : tone === "danger" ? theme.coral : tone === "ink" ? theme.ink : "transparent";
  const color = tone === "primary" || tone === "ink" ? theme.ink : tone === "danger" ? theme.white : theme.text;
  const borderColor = tone === "ghost" ? theme.lineStrong : "transparent";
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        tap(tone === "primary" ? "success" : "light");
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        { backgroundColor: background, borderColor, opacity: disabled ? 0.45 : pressed ? 0.88 : 1 },
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={color === theme.ink ? "#062116" : color} /> : null}
      <Text style={[styles.buttonText, { color: tone === "primary" ? "#062116" : color }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboard = "default",
  multiline,
  secure,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboard?: "default" | "decimal-pad" | "email-address" | "phone-pad" | "number-pad";
  multiline?: boolean;
  secure?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        keyboardType={keyboard}
        multiline={multiline}
        secureTextEntry={secure}
        autoCapitalize={keyboard === "email-address" || secure ? "none" : "sentences"}
        style={[styles.input, multiline && { minHeight: 88, textAlignVertical: "top" }]}
      />
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segments}>
      {options.map((option) => {
        const active = option.id === value;
        return (
          <Pressable
            key={option.id}
            onPress={() => {
              tap("select");
              onChange(option.id);
            }}
            style={[styles.segment, active && styles.segmentOn]}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Pill({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "good" | "warn" | "bad" | "info" }) {
  const background =
    tone === "good" ? theme.emeraldSoft : tone === "warn" ? theme.amberSoft : tone === "bad" ? theme.coralSoft : tone === "info" ? theme.blueSoft : "rgba(255,255,255,0.06)";
  const color = tone === "good" ? theme.emerald : tone === "warn" ? theme.amber : tone === "bad" ? theme.coral : tone === "info" ? theme.blue : theme.secondary;
  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

export function Row({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, strong && { color: theme.text, fontWeight: "800" }]}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <Text style={[styles.rowValue, strong && { color: theme.emerald, fontSize: 18 }]}>{value}</Text>
    </View>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <Card>
      <Ionicons name="sparkles-outline" size={22} color={theme.amber} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.subtitle}>{body}</Text>
      {action ? <View style={{ marginTop: space.md }}>{action}</View> : null}
    </Card>
  );
}

export function LoadingBlock({ label }: { label?: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={theme.emerald} />
      <Text style={styles.subtitle}>{label ?? "Opening your books…"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  fill: { flex: 1 },
  content: { padding: space.lg, paddingBottom: 42, gap: space.md },
  header: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: space.md, marginBottom: space.xs },
  kicker: { color: theme.emerald, fontSize: 12, fontWeight: "800", letterSpacing: 1.3, textTransform: "uppercase" },
  title: { color: theme.text, fontSize: 32, fontWeight: "800", letterSpacing: -0.8, marginTop: 2 },
  subtitle: { color: theme.secondary, fontSize: 15, lineHeight: 21, marginTop: 4 },
  card: {
    backgroundColor: theme.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: theme.line,
    padding: space.lg,
    gap: space.sm,
  },
  hero: {
    backgroundColor: "#122033",
    borderColor: "rgba(31,219,134,0.35)",
    shadowColor: theme.emerald,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  paper: { backgroundColor: theme.paper, borderColor: theme.paper },
  button: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
  },
  buttonCompact: { minHeight: 44, paddingHorizontal: 12 },
  buttonText: { fontSize: 16, fontWeight: "800", textAlign: "center" },
  field: { gap: 6 },
  fieldLabel: { color: theme.secondary, fontSize: 13, fontWeight: "700" },
  input: {
    backgroundColor: theme.bgElevated,
    color: theme.text,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: theme.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  segments: { gap: 8, paddingVertical: 2 },
  segment: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: theme.cardAlt,
    borderWidth: 1,
    borderColor: theme.line,
  },
  segmentOn: { backgroundColor: theme.emeraldSoft, borderColor: theme.emerald },
  segmentText: { color: theme.secondary, fontWeight: "700", fontSize: 14 },
  segmentTextOn: { color: theme.emerald },
  pill: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 12, fontWeight: "800" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingVertical: 6 },
  rowLabel: { color: theme.secondary, fontSize: 15, fontWeight: "600" },
  rowValue: { color: theme.text, fontSize: 16, fontWeight: "800", fontVariant: ["tabular-nums"] },
  hint: { color: theme.muted, fontSize: 12, marginTop: 2 },
  emptyTitle: { color: theme.text, fontSize: 20, fontWeight: "800", marginTop: 8 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: theme.bg },
});
