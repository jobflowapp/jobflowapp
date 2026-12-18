import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button, Card, Header, MoneyText, Pill, Row, Screen, tap } from "../../components/primitives";
import { formatWeekday, formatWhen, money } from "../../lib/format";
import { JOB_STATUS_LABEL, jobPay, type Job } from "../../lib/models";
import { usePrelix } from "../../lib/store";
import { driveMinutes } from "../../lib/tax";
import { theme } from "../../lib/theme";
import { estimateDrive, openAppleMaps } from "../../lib/travel";

function pickNextJob(jobs: Job[], now: Date): Job | null {
  const active = jobs.filter((job) => job.status === "scheduled" || job.status === "in_progress");
  const byTime = (a: Job, b: Job) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
  const inProgress = active.filter((job) => job.status === "in_progress").sort(byTime);
  if (inProgress[0]) return inProgress[0];
  const upcoming = active.filter((job) => new Date(job.scheduledAt).getTime() >= now.getTime()).sort(byTime);
  return upcoming[0] || active.sort(byTime)[0] || null;
}

export default function HomeScreen() {
  const { ready, books, snapshot, cloud, syncMessage, setJobMiles, completeAndInvoice, saveMileage, clearSample, updateProfile } = usePrelix();
  const now = new Date(snapshot.generatedAt);
  const next = pickNextJob(books.jobs, now);
  const [driveNote, setDriveNote] = useState("");
  const [driveMiles, setDriveMiles] = useState<number | null>(null);
  const [driveMins, setDriveMins] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!next?.siteAddress) return;
    setDriveNote("");
    setDriveMiles(null);
    estimateDrive(next.siteAddress).then((result) => {
      if (cancelled) return;
      if ("error" in result) {
        setDriveNote(result.error);
        return;
      }
      setDriveMiles(result.miles);
      setDriveMins(result.minutes);
      setDriveNote("Estimated from your location. Roads add about 25% to the straight-line distance.");
    });
    return () => {
      cancelled = true;
    };
  }, [next?.id, next?.siteAddress]);

  if (!ready) return <Screen><Text style={styles.quiet}>Opening Prelix…</Text></Screen>;

  const hero = books.profile.householdBillsMonthly > 0 ? snapshot.leftAfterBills : snapshot.trueTakeHome;
  const heroLabel = books.profile.householdBillsMonthly > 0 ? "What's left after taxes & bills" : "True take-home";
  const shownMiles = driveMiles ?? next?.miles ?? 0;
  const shownMinutes = driveMins ?? driveMinutes(next?.miles || 0);

  return (
    <Screen>
      <Header
        kicker="Prelix AI for Contractors"
        title={formatWeekday(now)}
        subtitle={cloud === "offline" ? "On this iPhone · cloud unreachable" : cloud === "online" ? "On this iPhone · cloud reachable" : "Checking cloud…"}
        right={
          <Pressable
            onPress={() => {
              tap();
              router.push("/settings");
            }}
            style={styles.iconBtn}
            hitSlop={10}
          >
            <Ionicons name="settings-outline" size={22} color={theme.text} />
          </Pressable>
        }
      />

      {books.profile.showSampleBanner ? (
        <Card>
          <Text style={styles.bannerTitle}>Sample week is on this phone</Text>
          <Text style={styles.quiet}>
            A full 1099 year is loaded so every screen works during review, even if the server is cold. Clear it when you log your own jobs.
          </Text>
          <View style={styles.inline}>
            <Button label="Clear sample" tone="ghost" compact onPress={clearSample} />
            <Button label="Keep it" tone="ghost" compact onPress={() => updateProfile({ showSampleBanner: false })} />
          </View>
        </Card>
      ) : null}

      <Card tone="hero">
        <Text style={styles.kicker}>{heroLabel}</Text>
        <MoneyText value={hero} size="xl" tone={hero >= 0 ? "good" : "bad"} />
        <Text style={styles.quiet}>Year to date · {books.profile.filingStatus === "married_joint" ? "family filing" : "your filing"} · readable in one glance</Text>
        <View style={styles.divider} />
        <Row label="Gross earned" value={money(snapshot.gross.ytd)} />
        <Row label="Deductible expenses" value={`− ${money(snapshot.deductibleYtd)}`} hint={snapshot.vehicleMethod === "mileage" ? "Includes IRS mileage. Meals at 50%." : "Actual truck costs beat mileage. Meals at 50%."} />
        <Row label="1099 tax set-aside" value={`− ${money(snapshot.totalTax)}`} hint="Self-employment tax plus estimated federal income tax" />
        <Row label="True take-home" value={money(snapshot.trueTakeHome)} strong />
        {books.profile.householdBillsMonthly > 0 ? (
          <>
            <Row label="Household bills so far" value={`− ${money(snapshot.householdYtd)}`} hint={`${money(books.profile.householdBillsMonthly)} / month target`} />
            <Row label="Left for the family" value={money(snapshot.leftAfterBills)} strong />
          </>
        ) : (
          <Text style={styles.quiet}>Add a monthly household-bills target in Settings to see what's left after the family is covered.</Text>
        )}
      </Card>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        <Stat label="Today" value={snapshot.gross.today} />
        <Stat label="This week" value={snapshot.gross.week} />
        <Stat label="This month" value={snapshot.gross.month} />
        <Stat label="Year to date" value={snapshot.gross.ytd} />
        <Stat label="What's due" value={snapshot.unpaidTotal} hint={snapshot.overdueTotal > 0 ? `${money(snapshot.overdueTotal)} overdue` : "Unpaid invoices"} tone="warn" />
        <Stat label="Next tax" value={snapshot.quarter.installment} hint={snapshot.quarter.label} tone="warn" />
        <Stat label="Tax savings" value={snapshot.taxSavings} hint="From write-offs & mileage" tone="good" />
      </ScrollView>

      {next ? (
        <Card>
          <View style={styles.spaceBetween}>
            <Text style={styles.kicker}>{next.status === "in_progress" ? "On the job" : "Next job"}</Text>
            <Pill label={JOB_STATUS_LABEL[next.status]} tone={next.status === "in_progress" ? "warn" : "info"} />
          </View>
          <Text style={styles.jobTitle}>{next.title}</Text>
          <Text style={styles.client}>{next.clientName}</Text>
          <Text style={styles.payLine}>{money(jobPay(next))} · {formatWhen(next.scheduledAt)}</Text>
          <Text style={styles.quiet}>{next.siteAddress || "No address yet"}</Text>
          <View style={styles.travelRow}>
            <TravelStat label="Miles" value={shownMiles ? shownMiles.toFixed(1) : "—"} />
            <TravelStat label="Drive" value={shownMinutes ? `${shownMinutes} min` : "—"} />
            <TravelStat label="IRS miles" value={next.miles ? `${next.miles} saved` : "Not logged"} />
          </View>
          {driveNote ? <Text style={styles.quiet}>{driveNote}</Text> : null}
          <View style={styles.inline}>
            <Button
              label="Apple Maps"
              icon="navigate"
              compact
              onPress={() => next.siteAddress && openAppleMaps(next.siteAddress)}
              disabled={!next.siteAddress}
            />
            <Button
              label="Log mileage"
              tone="ghost"
              compact
              onPress={() => {
                const miles = driveMiles && driveMiles > 0 ? driveMiles : next.miles;
                if (miles <= 0) {
                  router.push({ pathname: "/mileage/new", params: { jobId: next.id } });
                  return;
                }
                if (books.mileage.some((log) => log.jobId === next.id)) {
                  Alert.alert("Already logged", "This job already has a mileage entry.");
                  return;
                }
                setJobMiles(next.id, miles);
                saveMileage({ miles, purpose: next.title, date: new Date().toISOString(), jobId: next.id });
              }}
            />
          </View>
          <Button
            label="Mark complete & create invoice"
            tone="ink"
            onPress={() => {
              const invoiceId = completeAndInvoice(next.id);
              if (invoiceId) router.push({ pathname: "/invoice/[id]", params: { id: invoiceId } });
            }}
          />
        </Card>
      ) : (
        <Card>
          <Text style={styles.jobTitle}>No job on the books</Text>
          <Text style={styles.quiet}>Schedule the next site and Prelix will keep the drive, the pay, and the invoice one tap away.</Text>
          <Button label="Log a job" onPress={() => router.push("/job/new")} />
        </Card>
      )}

      <Text style={styles.section}>Quick actions</Text>
      <View style={styles.grid}>
        <Action icon="briefcase" label="Log job / pay" onPress={() => router.push("/job/new")} />
        <Action icon="receipt" label="Add expense" onPress={() => router.push("/expense/new")} />
        <Action icon="speedometer" label="Log mileage" onPress={() => router.push("/mileage/new")} />
        <Action icon="document-text" label="New invoice" onPress={() => router.push("/invoice/new")} />
        <Action icon="sparkles" label="Ask Tax AI" wide onPress={() => router.push("/(tabs)/advisor")} />
      </View>

      <Card onPress={() => router.push("/paywall")}>
        <Text style={styles.kicker}>Prelix Pro · optional</Text>
        <Text style={styles.jobTitle}>7-day free trial, then $14.99/month or $99.99/year</Text>
        <Text style={styles.quiet}>Tracking stays open without a subscription. Review the full auto-renew terms before you subscribe.</Text>
      </Card>
      <Text style={styles.fine}>{syncMessage}</Text>
    </Screen>
  );
}

function Stat({ label, value, hint, tone = "default" }: { label: string; value: number; hint?: string; tone?: "default" | "good" | "warn" }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, tone === "good" && { color: theme.emerald }, tone === "warn" && { color: theme.amber }]}>{money(value)}</Text>
      {hint ? <Text style={styles.statHint}>{hint}</Text> : null}
    </View>
  );
}

function TravelStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.travelStat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.travelValue}>{value}</Text>
    </View>
  );
}

function Action({ icon, label, onPress, wide }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; wide?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={[styles.action, wide && styles.actionWide]}
    >
      <Ionicons name={icon} size={20} color={theme.emerald} />
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kicker: { color: theme.emerald, fontSize: 12, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase" },
  quiet: { color: theme.secondary, fontSize: 14, lineHeight: 20 },
  fine: { color: theme.muted, fontSize: 12, lineHeight: 18 },
  bannerTitle: { color: theme.text, fontSize: 16, fontWeight: "800" },
  divider: { height: 1, backgroundColor: theme.line, marginVertical: 4 },
  strip: { gap: 10, paddingRight: 8 },
  stat: {
    width: 148,
    backgroundColor: theme.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 14,
    gap: 4,
  },
  statLabel: { color: theme.muted, fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.6 },
  statValue: { color: theme.text, fontSize: 20, fontWeight: "800", fontVariant: ["tabular-nums"] },
  statHint: { color: theme.secondary, fontSize: 12 },
  spaceBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  jobTitle: { color: theme.text, fontSize: 22, fontWeight: "800", letterSpacing: -0.4 },
  client: { color: theme.secondary, fontSize: 16, fontWeight: "700" },
  payLine: { color: theme.amber, fontSize: 16, fontWeight: "800" },
  travelRow: { flexDirection: "row", gap: 8 },
  travelStat: { flex: 1, backgroundColor: theme.bgElevated, borderRadius: 14, padding: 10 },
  travelValue: { color: theme.text, fontWeight: "800", marginTop: 2 },
  inline: { flexDirection: "row", gap: 8 },
  section: { color: theme.text, fontSize: 18, fontWeight: "800", marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  action: {
    flexGrow: 1,
    flexBasis: "46%",
    minHeight: 74,
    backgroundColor: theme.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 14,
    justifyContent: "space-between",
  },
  actionWide: { flexBasis: "100%" },
  actionLabel: { color: theme.text, fontWeight: "800", fontSize: 15 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
  },
});
