import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button, Card, Header, Pill, Screen, tap } from "../../components/primitives";
import { formatWhen, money } from "../../lib/format";
import { JOB_STATUS_LABEL, jobPay, type JobStatus } from "../../lib/models";
import { usePrelix } from "../../lib/store";
import { businessMileageRate } from "../../lib/tax";
import { theme } from "../../lib/theme";

type Filter = "all" | JobStatus;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "scheduled", label: "Scheduled" },
  { id: "in_progress", label: "Active" },
  { id: "completed", label: "Completed" },
  { id: "paid", label: "Paid" },
];

export default function JobsScreen() {
  const { books, snapshot } = usePrelix();
  const [filter, setFilter] = useState<Filter>("all");
  const jobs = useMemo(() => {
    const list = books.jobs.filter((job) => filter === "all" || job.status === filter);
    return [...list].sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());
  }, [books.jobs, filter]);
  const miles = snapshot.mileageMilesYtd;

  return (
    <Screen>
      <Header kicker="Jobs, pay & travel" title="Work" subtitle={`${money(snapshot.gross.ytd)} earned this year · ${miles.toLocaleString("en-US")} miles logged`} />
      <View style={styles.filters}>
        {FILTERS.map((item) => {
          const on = item.id === filter;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                tap("select");
                setFilter(item.id);
              }}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Button label="Log job / pay" icon="add" onPress={() => router.push("/job/new")} />
      {jobs.length === 0 ? (
        <Card>
          <Text style={styles.title}>Nothing in this lane</Text>
          <Text style={styles.body}>Log a flat, daily, or hourly job. Mileage on the job becomes an IRS deduction when you save the trip.</Text>
        </Card>
      ) : (
        jobs.map((job) => {
          const deduction = job.miles * businessMileageRate(job.scheduledAt);
          return (
            <Card key={job.id} onPress={() => router.push({ pathname: "/job/[id]", params: { id: job.id } })}>
              <View style={styles.row}>
                <Text style={styles.title}>{job.title}</Text>
                <Pill
                  label={JOB_STATUS_LABEL[job.status]}
                  tone={job.status === "paid" ? "good" : job.status === "in_progress" ? "warn" : job.status === "completed" ? "info" : "neutral"}
                />
              </View>
              <Text style={styles.body}>{job.clientName}</Text>
              <Text style={styles.money}>{money(jobPay(job))}</Text>
              <Text style={styles.meta}>
                {formatWhen(job.scheduledAt)}
                {job.miles ? ` · ${job.miles} mi · ${money(deduction)} mileage deduction` : ""}
              </Text>
              {job.siteAddress ? <Text style={styles.meta}>{job.siteAddress}</Text> : null}
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.line },
  chipOn: { backgroundColor: theme.emeraldSoft, borderColor: theme.emerald },
  chipText: { color: theme.secondary, fontWeight: "700" },
  chipTextOn: { color: theme.emerald },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 8, alignItems: "flex-start" },
  title: { color: theme.text, fontSize: 18, fontWeight: "800", flex: 1 },
  body: { color: theme.secondary, fontSize: 15, lineHeight: 21 },
  money: { color: theme.emerald, fontSize: 20, fontWeight: "800" },
  meta: { color: theme.muted, fontSize: 13, lineHeight: 18 },
});
