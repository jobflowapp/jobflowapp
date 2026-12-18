import { router } from "expo-router";
import React, { useMemo } from "react";
import { StyleSheet, Text } from "react-native";

import { Card, Header, Screen } from "../components/primitives";
import { money } from "../lib/format";
import { jobPay } from "../lib/models";
import { usePrelix } from "../lib/store";
import { theme } from "../lib/theme";

export default function ClientsScreen() {
  const { books } = usePrelix();
  const clients = useMemo(() => {
    const map = new Map<string, { name: string; jobs: number; earned: number; phone: string }>();
    for (const job of books.jobs) {
      const key = job.clientName.trim() || "Client";
      const current = map.get(key) ?? { name: key, jobs: 0, earned: 0, phone: job.clientPhone };
      current.jobs += 1;
      if (job.status === "completed" || job.status === "paid") current.earned += jobPay(job);
      if (!current.phone && job.clientPhone) current.phone = job.clientPhone;
      map.set(key, current);
    }
    return [...map.values()].sort((a, b) => b.earned - a.earned);
  }, [books.jobs]);

  return (
    <Screen>
      <Header kicker="People" title="Clients" subtitle="Built from the jobs on this iPhone." />
      {clients.length === 0 ? (
        <Card>
          <Text style={styles.body}>Log a job and the client shows up here.</Text>
        </Card>
      ) : (
        clients.map((client) => (
          <Card key={client.name}>
            <Text style={styles.name}>{client.name}</Text>
            <Text style={styles.body}>
              {client.jobs} jobs · {money(client.earned)} earned
            </Text>
            {client.phone ? <Text style={styles.meta}>{client.phone}</Text> : null}
          </Card>
        ))
      )}
      <Text style={styles.link} onPress={() => router.back()}>
        Back
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { color: theme.text, fontSize: 18, fontWeight: "800" },
  body: { color: theme.secondary, fontSize: 15 },
  meta: { color: theme.muted, fontSize: 13 },
  link: { color: theme.blue, fontWeight: "800", fontSize: 16 },
});