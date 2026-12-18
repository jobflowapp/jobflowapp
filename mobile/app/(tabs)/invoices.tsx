import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button, Card, Header, MoneyText, Pill, Screen, tap } from "../../components/primitives";
import { formatDay, money } from "../../lib/format";
import { invoiceTotal } from "../../lib/models";
import { usePrelix } from "../../lib/store";
import { isOverdue } from "../../lib/tax";
import { theme } from "../../lib/theme";

type Filter = "all" | "unpaid" | "overdue" | "paid";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unpaid", label: "Unpaid" },
  { id: "overdue", label: "Overdue" },
  { id: "paid", label: "Paid" },
];

export default function InvoicesScreen() {
  const { books, snapshot, markInvoicePaid } = usePrelix();
  const [filter, setFilter] = useState<Filter>("all");
  const now = new Date(snapshot.generatedAt);
  const rows = useMemo(() => {
    return [...books.invoices]
      .filter((invoice) => {
        const overdue = isOverdue(invoice, now);
        if (filter === "paid") return invoice.status === "paid";
        if (filter === "overdue") return overdue;
        if (filter === "unpaid") return invoice.status !== "paid";
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [books.invoices, filter, now]);

  return (
    <Screen>
      <Header kicker="What's due" title={money(snapshot.unpaidTotal)} subtitle={snapshot.overdueTotal > 0 ? `${money(snapshot.overdueTotal)} is overdue` : "Nothing overdue"} />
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
              <Text style={[styles.chipText, on && { color: theme.emerald }]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Button label="New invoice" icon="add" onPress={() => router.push("/invoice/new")} />
      {rows.length === 0 ? (
        <Card>
          <Text style={styles.title}>No invoices here</Text>
          <Text style={styles.body}>Create one with labor, materials, and travel. Mark it paid and it lands in earnings.</Text>
        </Card>
      ) : (
        rows.map((invoice) => {
          const overdue = isOverdue(invoice, now);
          const total = invoiceTotal(invoice);
          return (
            <Card key={invoice.id}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{invoice.clientName}</Text>
                  <Text style={styles.meta}>{invoice.number} · Due {formatDay(`${invoice.dueDate}T12:00:00`)}</Text>
                </View>
                <Pill label={overdue ? "Overdue" : invoice.status === "paid" ? "Paid" : "Unpaid"} tone={overdue ? "bad" : invoice.status === "paid" ? "good" : "warn"} />
              </View>
              <MoneyText value={total} size="lg" tone={overdue ? "bad" : "default"} />
              <View style={styles.actions}>
                <Button label="Open" tone="ghost" compact onPress={() => router.push({ pathname: "/invoice/[id]", params: { id: invoice.id } })} />
                {invoice.status !== "paid" ? (
                  <Button label="Mark paid" compact onPress={() => markInvoicePaid(invoice.id)} />
                ) : (
                  <Text style={styles.meta}>Collected. Included in gross earned.</Text>
                )}
              </View>
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.line },
  chipOn: { borderColor: theme.emerald, backgroundColor: theme.emeraldSoft },
  chipText: { color: theme.secondary, fontWeight: "700" },
  row: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  title: { color: theme.text, fontSize: 18, fontWeight: "800" },
  body: { color: theme.secondary, fontSize: 15, lineHeight: 21 },
  meta: { color: theme.muted, fontSize: 13, marginTop: 2 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
});
