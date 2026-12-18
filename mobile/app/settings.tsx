import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { Button, Card, Field, Header, Screen, tap } from "../components/primitives";
import { clearAuth } from "../lib/auth";
import { parseNumber } from "../lib/format";
import { PRIVACY_URL, TERMS_URL, restorePurchases } from "../lib/iap";
import { FILING_LABELS, type FilingStatus } from "../lib/models";
import { usePrelix } from "../lib/store";
import { theme } from "../lib/theme";

const FILING: FilingStatus[] = ["single", "married_joint", "married_separate", "head"];

export default function SettingsScreen() {
  const { books, cloud, syncMessage, updateProfile, syncNow, clearSample, resetDemo, setSubscription } = usePrelix();
  const profile = books.profile;
  const [bills, setBills] = useState(String(profile.householdBillsMonthly || ""));
  const [busy, setBusy] = useState(false);

  return (
    <Screen>
      <Header kicker="Prelix AI for Contractors" title="Settings" subtitle="Version 1.0.0 · build 22" />
      <Card>
        <Text style={styles.section}>Business</Text>
        <Field label="Your name" value={profile.ownerName} onChangeText={(ownerName) => updateProfile({ ownerName })} />
        <Field label="Business name" value={profile.businessName} onChangeText={(businessName) => updateProfile({ businessName })} />
        <Field label="Email" value={profile.email} onChangeText={(email) => updateProfile({ email })} keyboard="email-address" />
        <Field label="Phone" value={profile.phone} onChangeText={(phone) => updateProfile({ phone })} keyboard="phone-pad" />
        <Field label="Address" value={profile.address} onChangeText={(address) => updateProfile({ address })} />
      </Card>

      <Card>
        <Text style={styles.section}>Family & filing</Text>
        <Text style={styles.body}>Household bills are a monthly target. Prelix subtracts the year-to-date share from take-home.</Text>
        <Field
          label="Monthly household bills"
          value={bills}
          keyboard="decimal-pad"
          onChangeText={(value) => {
            setBills(value);
            updateProfile({ householdBillsMonthly: parseNumber(value) });
          }}
        />
        <Text style={styles.label}>Filing status for the estimate</Text>
        <View style={styles.wrap}>
          {FILING.map((status) => {
            const on = profile.filingStatus === status;
            return (
              <Pressable
                key={status}
                onPress={() => {
                  tap("select");
                  updateProfile({ filingStatus: status });
                }}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipText, on && { color: theme.emerald }]}>{FILING_LABELS[status]}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text style={styles.section}>Prelix Pro</Text>
        <Text style={styles.body}>
          {books.subscription.isPro
            ? `Active (${books.subscription.productId}).`
            : "Not subscribed. Monthly is $14.99/month and Yearly is $99.99/year. Both include a 7-day free trial, then the price is billed automatically."}
        </Text>
        <Button label="View subscription terms" onPress={() => router.push("/paywall")} />
        <Button
          label="Restore Purchases"
          tone="ghost"
          onPress={async () => {
            const result = await restorePurchases();
            if (result.ok && result.productId) setSubscription(result.productId);
            Alert.alert("Restore purchases", result.message);
          }}
        />
        <Text style={styles.link} onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)}>
          Terms of Use (Apple Standard EULA)
        </Text>
        <Text style={styles.link} onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}>
          Privacy Policy
        </Text>
      </Card>

      <Card>
        <Text style={styles.section}>Cloud backup</Text>
        <Text style={styles.body}>
          {cloud === "online" ? "Backend reachable." : cloud === "offline" ? "Backend unreachable. Your books stay on this iPhone." : "Checking…"} {syncMessage}
        </Text>
        <Button label="Sign in to sync" tone="ghost" onPress={() => router.push("/(auth)/login")} />
        <Button
          label={busy ? "Syncing…" : "Sync now"}
          onPress={async () => {
            setBusy(true);
            const message = await syncNow();
            setBusy(false);
            Alert.alert("Sync", message);
          }}
          disabled={busy}
        />
        <Button
          label="Log out of cloud"
          tone="ghost"
          onPress={async () => {
            await clearAuth();
            Alert.alert("Signed out", "Local jobs, invoices, and expenses are still on this iPhone.");
          }}
        />
      </Card>

      <Card>
        <Text style={styles.section}>On this iPhone</Text>
        <Button label="Clear sample data" tone="ghost" onPress={clearSample} />
        <Button
          label="Reload the sample year"
          tone="ghost"
          onPress={() => {
            Alert.alert("Reload sample year?", "This replaces what is stored on this phone.", [
              { text: "Cancel", style: "cancel" },
              { text: "Reload", style: "destructive", onPress: resetDemo },
            ]);
          }}
        />
        <Text style={styles.meta}>IRS mileage is applied automatically: 72.5¢ through June 30, 2026 and 76¢ after.</Text>
      </Card>
      <Button label="Done" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { color: theme.text, fontSize: 18, fontWeight: "800" },
  body: { color: theme.secondary, fontSize: 15, lineHeight: 21 },
  label: { color: theme.secondary, fontWeight: "700", marginTop: 6 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: theme.line, backgroundColor: theme.bgElevated },
  chipOn: { borderColor: theme.emerald, backgroundColor: theme.emeraldSoft },
  chipText: { color: theme.secondary, fontWeight: "700" },
  link: { color: theme.blue, fontWeight: "800", fontSize: 16, textDecorationLine: "underline" },
  meta: { color: theme.muted, fontSize: 13, lineHeight: 18 },
});
