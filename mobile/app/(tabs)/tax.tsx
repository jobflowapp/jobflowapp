import { router } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button, Card, Field, Header, MoneyText, Pill, Row, Screen } from "../../components/primitives";
import { money, parseNumber, toDateInput } from "../../lib/format";
import { EXPENSE_CATEGORIES, FILING_LABELS, categoryMeta } from "../../lib/models";
import { usePrelix } from "../../lib/store";
import { MILEAGE_RATE_2026_H1, MILEAGE_RATE_2026_H2, TAX_DISCLAIMER } from "../../lib/tax";
import { theme } from "../../lib/theme";

const QUARTERS = [
  { label: "Apr 15", hint: "Q1" },
  { label: "Jun 15", hint: "Q2" },
  { label: "Sep 15", hint: "Q3" },
  { label: "Jan 15", hint: "Q4" },
];

export default function TaxScreen() {
  const { books, snapshot, addTaxPayment } = usePrelix();
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState(toDateInput(new Date()));
  const nextLabel = snapshot.quarter.label;

  return (
    <Screen>
      <Header
        kicker="1099 tax center"
        title="Set-aside"
        subtitle={`${FILING_LABELS[snapshot.filingStatus]} · 2026 brackets · not a filed return`}
      />

      <Card tone="hero">
        <Text style={styles.kicker}>Estimated federal tax</Text>
        <MoneyText value={snapshot.totalTax} size="xl" tone="warn" />
        <Text style={styles.body}>
          {money(snapshot.seTax)} self-employment tax (15.3% of {money(snapshot.seBase)}, which is 92.35% of net profit) + {money(snapshot.federalIncomeTax)} estimated income tax.
        </Text>
        <Row label="Net profit" value={money(snapshot.netProfitYtd)} hint="Gross minus the deduction Prelix is using" />
        <Row label="Standard deduction" value={money(snapshot.standardDeduction)} />
        <Row label="Simplified QBI deduction" value={money(snapshot.qbiDeduction)} hint="20%, capped. No W-2 or phaseout math." />
        <Row label="Taxable income used" value={money(snapshot.taxableIncome)} />
        <Row label="Tax savings found" value={money(snapshot.taxSavings)} hint="Versus the same gross with zero write-offs" strong />
      </Card>

      <Card>
        <Text style={styles.section}>Quarterly estimates</Text>
        <Text style={styles.body}>IRS dates: April 15, June 15, September 15, and January 15. Next up is {nextLabel}.</Text>
        <View style={styles.quarters}>
          {QUARTERS.map((quarter) => {
            const active = nextLabel.startsWith(quarter.label.slice(0, 3));
            return (
              <View key={quarter.hint} style={[styles.quarter, active && styles.quarterOn]}>
                <Text style={styles.meta}>{quarter.hint}</Text>
                <Text style={styles.quarterDate}>{quarter.label}</Text>
                <Text style={styles.meta}>{active ? money(snapshot.quarter.installment) : " "}</Text>
              </View>
            );
          })}
        </View>
        <Row label="Each quarter, if split evenly" value={money(snapshot.quarter.installment)} />
        <Row label="Estimates logged" value={money(snapshot.quarter.paid)} />
        <Row label="Still to set aside" value={money(snapshot.quarter.remaining)} strong />
        <Field label="Payment amount" value={amount} onChangeText={setAmount} keyboard="decimal-pad" placeholder="2800" />
        <Field label="Paid on" value={paidOn} onChangeText={setPaidOn} placeholder="2026-04-15" />
        <Button
          label="Log estimated payment"
          onPress={() => {
            const value = parseNumber(amount);
            if (value <= 0) return;
            addTaxPayment(value, `${paidOn}T12:00:00`, "Estimated tax");
            setAmount("");
          }}
        />
        {books.taxPayments.map((payment) => (
          <Text key={payment.id} style={styles.meta}>
            {money(payment.amount)} · {payment.note} · {payment.paidOn.slice(0, 10)}
          </Text>
        ))}
      </Card>

      <Card>
        <Text style={styles.section}>Mileage vs. the truck</Text>
        <Text style={styles.body}>
          IRS business rate is {Math.round(MILEAGE_RATE_2026_H1 * 1000) / 10}¢ per mile through June 30, 2026 and {Math.round(MILEAGE_RATE_2026_H2 * 1000) / 10}¢ from July 1. You can't deduct both methods.
        </Text>
        <Row label="Standard mileage" value={money(snapshot.mileageDeductionYtd)} hint={`${snapshot.mileageMilesYtd.toLocaleString("en-US")} miles`} />
        <Row label="Fuel & truck receipts" value={money(snapshot.actualVehicleYtd)} />
        <Pill label={snapshot.vehicleMethod === "mileage" ? "Using mileage — it saves more" : "Using actual costs — they save more"} tone="good" />
        <Button label="Log mileage" tone="ghost" onPress={() => router.push("/mileage/new")} />
      </Card>

      <Card>
        <View style={styles.row}>
          <Text style={styles.section}>Write-offs</Text>
          <Text style={styles.meta}>{money(snapshot.deductibleYtd)} deductible</Text>
        </View>
        {EXPENSE_CATEGORIES.map((category) => {
          const spent = snapshot.byCategory[category.id] || 0;
          return (
            <PressRow
              key={category.id}
              label={category.label}
              value={spent}
              hint={category.meals ? "50% counts" : category.vehicle ? "Compared with mileage" : category.hint}
              onPress={() => router.push({ pathname: "/expense/new", params: { category: category.id } })}
            />
          );
        })}
        <Button label="Add expense" onPress={() => router.push("/expense/new")} />
      </Card>

      {books.expenses.slice(0, 8).map((expense) => (
        <Card key={expense.id} onPress={() => router.push({ pathname: "/expense/[id]", params: { id: expense.id } })}>
          <View style={styles.row}>
            <Text style={styles.item}>{expense.merchant || categoryMeta(expense.category).label}</Text>
            <Text style={styles.item}>{money(expense.amount)}</Text>
          </View>
          <Text style={styles.meta}>{categoryMeta(expense.category).label} · {expense.date.slice(0, 10)}</Text>
        </Card>
      ))}

      <Text style={styles.disclaimer}>{TAX_DISCLAIMER} State tax, credits, and a spouse's W-2 wages are not included.</Text>
    </Screen>
  );
}

function PressRow({ label, value, hint, onPress }: { label: string; value: number; hint: string; onPress: () => void }) {
  return (
    <Card onPress={onPress} style={styles.nested}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.item}>{label}</Text>
          <Text style={styles.meta}>{hint}</Text>
        </View>
        <Text style={styles.item}>{value > 0 ? money(value) : "Add"}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  kicker: { color: theme.amber, fontSize: 12, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase" },
  section: { color: theme.text, fontSize: 18, fontWeight: "800" },
  body: { color: theme.secondary, fontSize: 15, lineHeight: 21 },
  meta: { color: theme.muted, fontSize: 12, lineHeight: 18 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  quarters: { flexDirection: "row", gap: 8 },
  quarter: { flex: 1, backgroundColor: theme.bgElevated, borderRadius: 14, padding: 8, borderWidth: 1, borderColor: theme.line },
  quarterOn: { borderColor: theme.amber, backgroundColor: theme.amberSoft },
  quarterDate: { color: theme.text, fontWeight: "800", fontSize: 13 },
  item: { color: theme.text, fontWeight: "800", fontSize: 15 },
  nested: { padding: 12, backgroundColor: theme.bgElevated },
  disclaimer: { color: theme.amber, fontSize: 13, lineHeight: 19, fontWeight: "700" },
});
