import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { Button, Card, Field, Header, Screen, tap } from "./primitives";
import { combineDateTime, formatDay, money, parseNumber, toDateInput, toTimeInput } from "../lib/format";
import { shareInvoice } from "../lib/invoicePdf";
import {
  EXPENSE_CATEGORIES,
  JOB_STATUS_LABEL,
  PAY_LABEL,
  blankLine,
  categoryMeta,
  invoiceTotal,
  jobPay,
  lineAmount,
  type ExpenseCategory,
  type InvoiceLine,
  type JobStatus,
  type LineKind,
  type PayType,
} from "../lib/models";
import { usePrelix } from "../lib/store";
import { businessMileageRate, driveMinutes, isOverdue } from "../lib/tax";
import { theme } from "../lib/theme";
import { openAppleMaps } from "../lib/travel";

const STATUSES: JobStatus[] = ["scheduled", "in_progress", "completed", "paid"];
const PAYS: PayType[] = ["flat", "daily", "hourly"];
const KINDS: LineKind[] = ["labor", "materials", "travel"];

export function JobEditor({ jobId }: { jobId?: string }) {
  const { books, saveJob, deleteJob, saveMileage } = usePrelix();
  const existing = books.jobs.find((job) => job.id === jobId);
  const initial = existing ? new Date(existing.scheduledAt) : new Date();
  const [title, setTitle] = useState(existing?.title ?? "");
  const [clientName, setClientName] = useState(existing?.clientName ?? "");
  const [clientPhone, setClientPhone] = useState(existing?.clientPhone ?? "");
  const [clientEmail, setClientEmail] = useState(existing?.clientEmail ?? "");
  const [siteAddress, setSiteAddress] = useState(existing?.siteAddress ?? "");
  const [status, setStatus] = useState<JobStatus>(existing?.status ?? "scheduled");
  const [payType, setPayType] = useState<PayType>(existing?.payType ?? "flat");
  const [rate, setRate] = useState(existing ? String(existing.rate) : "");
  const [hours, setHours] = useState(existing ? String(existing.hours || "") : "");
  const [days, setDays] = useState(existing ? String(existing.days || "") : "1");
  const [date, setDate] = useState(toDateInput(initial));
  const [time, setTime] = useState(toTimeInput(initial));
  const [miles, setMiles] = useState(existing ? String(existing.miles || "") : "");
  const [notes, setNotes] = useState(existing?.notes ?? "");

  const preview = jobPay({ payType, rate: parseNumber(rate), hours: parseNumber(hours), days: parseNumber(days) || 1 });
  const mileValue = parseNumber(miles);
  const deduction = mileValue * businessMileageRate(`${date}T12:00:00`);

  function save() {
    if (!title.trim()) {
      Alert.alert("Add a job name");
      return;
    }
    const id = saveJob(
      {
        title,
        clientName,
        clientPhone,
        clientEmail,
        siteAddress,
        status,
        payType,
        rate: parseNumber(rate),
        hours: parseNumber(hours),
        days: parseNumber(days) || 1,
        scheduledAt: combineDateTime(date, time, initial).toISOString(),
        miles: mileValue,
        notes,
      },
      existing?.id,
    );
    tap("success");
    router.replace({ pathname: "/job/[id]", params: { id } });
  }

  return (
    <Screen>
      <Header kicker={existing ? "Job" : "New job"} title={existing?.title || "Log job / pay"} subtitle={`${money(preview)} on this job`} />
      <Field label="Job" value={title} onChangeText={setTitle} placeholder="Panel upgrade" />
      <Field label="Client" value={clientName} onChangeText={setClientName} placeholder="Dana Whitfield" />
      <Field label="Phone" value={clientPhone} onChangeText={setClientPhone} keyboard="phone-pad" />
      <Field label="Email" value={clientEmail} onChangeText={setClientEmail} keyboard="email-address" />
      <Field label="Site address" value={siteAddress} onChangeText={setSiteAddress} placeholder="1842 Oak Ridge Dr, Austin, TX" />
      <Text style={styles.label}>Status</Text>
      <Chips options={STATUSES.map((id) => ({ id, label: JOB_STATUS_LABEL[id] }))} value={status} onChange={setStatus} />
      <Text style={styles.label}>Pay</Text>
      <Chips options={PAYS.map((id) => ({ id, label: PAY_LABEL[id] }))} value={payType} onChange={setPayType} />
      <Field label={payType === "hourly" ? "Hourly rate" : payType === "daily" ? "Day rate" : "Flat amount"} value={rate} onChangeText={setRate} keyboard="decimal-pad" />
      {payType === "hourly" ? <Field label="Hours" value={hours} onChangeText={setHours} keyboard="decimal-pad" /> : null}
      {payType === "daily" ? <Field label="Days" value={days} onChangeText={setDays} keyboard="decimal-pad" /> : null}
      <Field label="Date" value={date} onChangeText={setDate} placeholder="2026-12-19" />
      <Field label="Time" value={time} onChangeText={setTime} placeholder="08:00" />
      <Field label="Travel miles" value={miles} onChangeText={setMiles} keyboard="decimal-pad" placeholder="14.2" />
      <Card>
        <Text style={styles.body}>
          {mileValue > 0
            ? `${mileValue} miles × the IRS rate is a ${money(deduction)} deduction. About ${driveMinutes(mileValue)} min at a 32 mph job-site pace.`
            : "Enter miles, or estimate them from the home screen with location."}
        </Text>
        {siteAddress ? <Button label="Open in Apple Maps" tone="ghost" onPress={() => openAppleMaps(siteAddress)} /> : null}
        {existing ? (
          <Button
            label="Log these miles"
            tone="ghost"
            onPress={() => {
              if (mileValue <= 0) {
                Alert.alert("Add miles first");
                return;
              }
              saveMileage({
                miles: mileValue,
                purpose: title || existing.title,
                date: combineDateTime(date, time, initial).toISOString(),
                jobId: existing.id,
              });
              tap("success");
              Alert.alert("Mileage saved", `${money(deduction)} at the IRS rate for this date.`);
            }}
          />
        ) : null}
      </Card>
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
      <Button label={existing ? "Save job" : "Save job"} onPress={save} />
      {existing ? (
        <Button
          label="Delete job"
          tone="danger"
          onPress={() =>
            Alert.alert("Delete job?", existing.title, [
              { text: "Cancel", style: "cancel" },
              {
                text: "Delete",
                style: "destructive",
                onPress: () => {
                  deleteJob(existing.id);
                  router.back();
                },
              },
            ])
          }
        />
      ) : null}
    </Screen>
  );
}

export function InvoiceEditor({ invoiceId }: { invoiceId?: string }) {
  const { books, saveInvoice, deleteInvoice, markInvoicePaid } = usePrelix();
  const existing = books.invoices.find((invoice) => invoice.id === invoiceId);
  const [clientName, setClientName] = useState(existing?.clientName ?? "");
  const [clientEmail, setClientEmail] = useState(existing?.clientEmail ?? "");
  const [clientAddress, setClientAddress] = useState(existing?.clientAddress ?? "");
  const [dueDate, setDueDate] = useState(existing?.dueDate ?? toDateInput(new Date(Date.now() + 7 * 86400000)));
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [lines, setLines] = useState<InvoiceLine[]>(existing?.lines?.length ? existing.lines : [blankLine("labor")]);
  const total = invoiceTotal({ lines });
  const overdue = existing ? isOverdue({ ...existing, dueDate, status: existing.status }, new Date()) : false;

  function updateLine(id: string, patch: Partial<InvoiceLine>) {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  }

  function save(status: "unpaid" | "paid" = existing?.status ?? "unpaid") {
    if (!clientName.trim()) {
      Alert.alert("Add a client");
      return;
    }
    const id = saveInvoice(
      { jobId: existing?.jobId ?? null, clientName, clientEmail, clientAddress, lines, dueDate, status, notes },
      existing?.id,
    );
    tap("success");
    if (!existing) router.replace({ pathname: "/invoice/[id]", params: { id } });
  }

  return (
    <Screen>
      <Header kicker={existing?.number || "New invoice"} title={clientName || "Invoice"} subtitle={overdue ? "Overdue" : existing?.status === "paid" ? "Paid" : "Unpaid"} />
      <Card>
        <Text style={styles.total}>{money(total)}</Text>
        <Text style={styles.body}>Labor, materials, and travel on one contractor invoice.</Text>
      </Card>
      <Field label="Client" value={clientName} onChangeText={setClientName} />
      <Field label="Email" value={clientEmail} onChangeText={setClientEmail} keyboard="email-address" />
      <Field label="Address" value={clientAddress} onChangeText={setClientAddress} />
      <Field label="Due date" value={dueDate} onChangeText={setDueDate} placeholder="2026-12-23" />
      {lines.map((line) => (
        <Card key={line.id}>
          <Chips options={KINDS.map((id) => ({ id, label: id }))} value={line.kind} onChange={(kind) => updateLine(line.id, { kind })} />
          <Field label="Description" value={line.description} onChangeText={(description) => updateLine(line.id, { description })} />
          <Field label="Qty" value={String(line.quantity)} onChangeText={(value) => updateLine(line.id, { quantity: parseNumber(value) })} keyboard="decimal-pad" />
          <Field label="Price" value={String(line.unitPrice)} onChangeText={(value) => updateLine(line.id, { unitPrice: parseNumber(value) })} keyboard="decimal-pad" />
          <Text style={styles.body}>{money(lineAmount(line))}</Text>
          {lines.length > 1 ? (
            <Button label="Remove line" tone="ghost" compact onPress={() => setLines((current) => current.filter((item) => item.id !== line.id))} />
          ) : null}
        </Card>
      ))}
      <Button label="Add line" tone="ghost" onPress={() => setLines((current) => [...current, blankLine("materials")])} />
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
      <Button label="Save invoice" onPress={() => save()} />
      {existing && existing.status !== "paid" ? (
        <Button
          label="Mark paid"
          onPress={() => {
            save("unpaid");
            markInvoicePaid(existing.id);
            Alert.alert("Paid", "This invoice is now in your earnings.");
          }}
        />
      ) : null}
      {existing ? (
        <Button
          label="Share PDF"
          tone="ghost"
          onPress={async () => {
            try {
              await shareInvoice({ ...existing, clientName, clientEmail, clientAddress, lines, dueDate, notes }, books.profile);
            } catch (error) {
              Alert.alert("Couldn't share", error instanceof Error ? error.message : "Try again.");
            }
          }}
        />
      ) : null}
      {existing ? (
        <Button
          label="Delete invoice"
          tone="danger"
          onPress={() =>
            Alert.alert("Delete invoice?", existing.number, [
              { text: "Cancel", style: "cancel" },
              {
                text: "Delete",
                style: "destructive",
                onPress: () => {
                  deleteInvoice(existing.id);
                  router.back();
                },
              },
            ])
          }
        />
      ) : null}
    </Screen>
  );
}

export function ExpenseEditor({ expenseId, preset }: { expenseId?: string; preset?: ExpenseCategory }) {
  const { books, saveExpense, deleteExpense } = usePrelix();
  const existing = books.expenses.find((expense) => expense.id === expenseId);
  const [category, setCategory] = useState<ExpenseCategory>(existing?.category ?? preset ?? "tools");
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [merchant, setMerchant] = useState(existing?.merchant ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [date, setDate] = useState(existing ? existing.date.slice(0, 10) : toDateInput(new Date()));
  const meta = categoryMeta(category);

  return (
    <Screen>
      <Header kicker="Write-off" title={meta.label} subtitle={meta.meals ? "Half of this meal counts toward the deduction." : meta.hint} />
      <Chips options={EXPENSE_CATEGORIES.map((item) => ({ id: item.id, label: item.label }))} value={category} onChange={setCategory} />
      <Field label="Amount" value={amount} onChangeText={setAmount} keyboard="decimal-pad" placeholder="0.00" />
      <Field label="Merchant" value={merchant} onChangeText={setMerchant} placeholder="Supply house" />
      <Field label="Date" value={date} onChangeText={setDate} placeholder="2026-12-18" />
      <Field label="Note" value={note} onChangeText={setNote} multiline />
      <Button
        label="Save expense"
        onPress={() => {
          const value = parseNumber(amount);
          if (value <= 0) {
            Alert.alert("Enter an amount");
            return;
          }
          saveExpense(
            { category, amount: value, merchant, note, date: `${date}T12:00:00`, jobId: existing?.jobId ?? null },
            existing?.id,
          );
          tap("success");
          router.back();
        }}
      />
      {existing ? (
        <Button
          label="Delete expense"
          tone="danger"
          onPress={() => {
            deleteExpense(existing.id);
            router.back();
          }}
        />
      ) : null}
    </Screen>
  );
}

export function MileageEditor({ mileageId, jobId }: { mileageId?: string; jobId?: string }) {
  const { books, saveMileage, deleteMileage } = usePrelix();
  const existing = books.mileage.find((log) => log.id === mileageId);
  const linked = books.jobs.find((job) => job.id === (existing?.jobId || jobId));
  const [miles, setMiles] = useState(existing ? String(existing.miles) : linked ? String(linked.miles || "") : "");
  const [purpose, setPurpose] = useState(existing?.purpose ?? linked?.title ?? "");
  const [date, setDate] = useState(existing ? existing.date.slice(0, 10) : toDateInput(new Date()));
  const deduction = parseNumber(miles) * businessMileageRate(`${date}T12:00:00`);

  const recent = useMemo(() => books.mileage.slice(0, 6), [books.mileage]);

  return (
    <Screen>
      <Header kicker="Mileage" title="Log the drive" subtitle={`${money(deduction)} IRS deduction on this trip`} />
      <Field label="Miles" value={miles} onChangeText={setMiles} keyboard="decimal-pad" />
      <Field label="Purpose" value={purpose} onChangeText={setPurpose} placeholder="Panel upgrade — Oak Ridge" />
      <Field label="Date" value={date} onChangeText={setDate} />
      {linked ? <Text style={styles.body}>Linked to {linked.clientName} · {linked.title}</Text> : null}
      <Button
        label="Save miles"
        onPress={() => {
          const value = parseNumber(miles);
          if (value <= 0) {
            Alert.alert("Enter miles");
            return;
          }
          saveMileage({ miles: value, purpose, date: `${date}T12:00:00`, jobId: existing?.jobId ?? jobId ?? null }, existing?.id);
          tap("success");
          router.back();
        }}
      />
      {existing ? (
        <Button
          label="Delete log"
          tone="danger"
          onPress={() => {
            deleteMileage(existing.id);
            router.back();
          }}
        />
      ) : null}
      {recent.map((log) => (
        <Card key={log.id} onPress={() => router.push({ pathname: "/mileage/[id]", params: { id: log.id } })}>
          <Text style={styles.body}>
            {log.miles} mi · {money(log.miles * businessMileageRate(log.date))} · {formatDay(log.date)}
          </Text>
          <Text style={styles.meta}>{log.purpose}</Text>
        </Card>
      ))}
    </Screen>
  );
}

function Chips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.chips}>
      {options.map((option) => {
        const on = option.id === value;
        return (
          <Pressable
            key={option.id}
            onPress={() => {
              tap("select");
              onChange(option.id);
            }}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Text style={[styles.chipText, on && { color: theme.emerald }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: theme.secondary, fontWeight: "700" },
  body: { color: theme.secondary, fontSize: 15, lineHeight: 21 },
  meta: { color: theme.muted, fontSize: 13 },
  total: { color: theme.text, fontSize: 36, fontWeight: "800" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: theme.line, backgroundColor: theme.card },
  chipOn: { borderColor: theme.emerald, backgroundColor: theme.emeraldSoft },
  chipText: { color: theme.secondary, fontWeight: "700", textTransform: "capitalize" },
});
