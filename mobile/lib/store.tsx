import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { addDays, newId, round2, toDateInput } from "./format";
import {
  EMPTY_PROFILE,
  EMPTY_SUBSCRIPTION,
  blankLine,
  emptyBooks,
  invoiceTotal,
  jobPay,
  nextInvoiceNumber,
  type Books,
  type Expense,
  type ExpenseCategory,
  type Invoice,
  type InvoiceLine,
  type Job,
  type JobStatus,
  type MileageLog,
  type PayType,
  type Profile,
  type TaxPayment,
} from "./models";
import { createSeedBooks } from "./seed";
import { pingBackend, syncBooks } from "./sync";
import { buildSnapshot, businessMileageRate, type BooksSnapshot } from "./tax";

const STORAGE_KEY = "prelix.books.v1";

type CloudState = "checking" | "online" | "offline";

type JobInput = {
  title: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  siteAddress?: string;
  status: JobStatus;
  payType: PayType;
  rate: number;
  hours?: number;
  days?: number;
  scheduledAt: string;
  miles?: number;
  notes?: string;
};

type InvoiceInput = {
  jobId?: string | null;
  clientName: string;
  clientEmail?: string;
  clientAddress?: string;
  lines: InvoiceLine[];
  dueDate: string;
  status: "unpaid" | "paid";
  notes?: string;
};

type ExpenseInput = {
  category: ExpenseCategory;
  amount: number;
  merchant?: string;
  note?: string;
  date: string;
  jobId?: string | null;
};

type MileageInput = {
  jobId?: string | null;
  date: string;
  miles: number;
  purpose?: string;
};

type PrelixContextValue = {
  ready: boolean;
  books: Books;
  snapshot: BooksSnapshot;
  cloud: CloudState;
  syncMessage: string;
  saveJob: (input: JobInput, id?: string) => string;
  deleteJob: (id: string) => void;
  setJobStatus: (id: string, status: JobStatus) => void;
  setJobMiles: (id: string, miles: number) => void;
  completeAndInvoice: (id: string) => string | null;
  logJobMileage: (id: string) => "logged" | "exists" | "missing";
  saveInvoice: (input: InvoiceInput, id?: string) => string;
  deleteInvoice: (id: string) => void;
  markInvoicePaid: (id: string) => void;
  saveExpense: (input: ExpenseInput, id?: string) => string;
  deleteExpense: (id: string) => void;
  saveMileage: (input: MileageInput, id?: string) => string;
  deleteMileage: (id: string) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  addTaxPayment: (amount: number, paidOn: string, note?: string) => void;
  deleteTaxPayment: (id: string) => void;
  setSubscription: (productId: string | null) => void;
  clearSample: () => void;
  resetDemo: () => void;
  syncNow: () => Promise<string>;
};

const PrelixContext = createContext<PrelixContextValue | null>(null);

function asBooks(value: unknown): Books {
  const seed = emptyBooks();
  if (!value || typeof value !== "object") return seed;
  const raw = value as Partial<Books>;
  return {
    version: 1,
    profile: { ...EMPTY_PROFILE, ...(raw.profile ?? {}) },
    jobs: Array.isArray(raw.jobs) ? raw.jobs : [],
    invoices: Array.isArray(raw.invoices) ? raw.invoices : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    mileage: Array.isArray(raw.mileage) ? raw.mileage : [],
    taxPayments: Array.isArray(raw.taxPayments) ? raw.taxPayments : [],
    subscription: { ...EMPTY_SUBSCRIPTION, ...(raw.subscription ?? {}) },
  };
}

export function PrelixProvider({ children }: { children: React.ReactNode }) {
  const [books, setBooks] = useState<Books>(emptyBooks);
  const [ready, setReady] = useState(false);
  const [cloud, setCloud] = useState<CloudState>("checking");
  const [syncMessage, setSyncMessage] = useState("Saved on this iPhone.");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (cancelled) return;
        if (raw) setBooks(asBooks(JSON.parse(raw)));
        else {
          const seeded = createSeedBooks();
          setBooks(seeded);
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        }
      } catch {
        if (!cancelled) setBooks(createSeedBooks());
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(books)).catch(() => undefined);
    }, 150);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [books, ready]);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    pingBackend().then((online) => {
      if (cancelled) return;
      setCloud(online ? "online" : "offline");
      setSyncMessage(online ? "Cloud reachable. This phone is the copy that always loads." : "Offline. Every screen is using this iPhone.");
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);

  const update = useCallback((fn: (current: Books) => Books) => {
    setBooks((current) => fn(current));
  }, []);

  const saveJob = useCallback(
    (input: JobInput, id?: string) => {
      const now = new Date().toISOString();
      const jobId = id ?? newId("job");
      update((current) => {
        const existing = current.jobs.find((job) => job.id === jobId);
        const next: Job = {
          id: jobId,
          title: input.title.trim() || "Untitled job",
          clientName: input.clientName.trim() || "Client",
          clientEmail: input.clientEmail?.trim() || "",
          clientPhone: input.clientPhone?.trim() || "",
          siteAddress: input.siteAddress?.trim() || "",
          status: input.status,
          payType: input.payType,
          rate: round2(input.rate),
          hours: round2(input.hours || 0),
          days: round2(input.days || 0),
          scheduledAt: input.scheduledAt,
          completedAt:
            input.status === "completed" || input.status === "paid"
              ? existing?.completedAt || now
              : null,
          paidAt: input.status === "paid" ? existing?.paidAt || now : null,
          miles: round2(input.miles || 0),
          notes: input.notes?.trim() || "",
          sample: existing?.sample ?? false,
          remoteId: existing?.remoteId ?? null,
          createdAt: existing?.createdAt || now,
          updatedAt: now,
        };
        const jobs = existing ? current.jobs.map((job) => (job.id === jobId ? next : job)) : [next, ...current.jobs];
        return { ...current, jobs };
      });
      return jobId;
    },
    [update],
  );

  const deleteJob = useCallback(
    (id: string) => {
      update((current) => ({
        ...current,
        jobs: current.jobs.filter((job) => job.id !== id),
        invoices: current.invoices.map((invoice) => (invoice.jobId === id ? { ...invoice, jobId: null } : invoice)),
        mileage: current.mileage.map((log) => (log.jobId === id ? { ...log, jobId: null } : log)),
      }));
    },
    [update],
  );

  const setJobStatus = useCallback(
    (id: string, status: JobStatus) => {
      const now = new Date().toISOString();
      update((current) => ({
        ...current,
        jobs: current.jobs.map((job) => {
          if (job.id !== id) return job;
          return {
            ...job,
            status,
            completedAt: status === "completed" || status === "paid" ? job.completedAt || now : job.completedAt,
            paidAt: status === "paid" ? job.paidAt || now : status === "completed" ? job.paidAt : null,
            updatedAt: now,
            sample: false,
          };
        }),
      }));
    },
    [update],
  );

  const setJobMiles = useCallback(
    (id: string, miles: number) => {
      update((current) => ({
        ...current,
        jobs: current.jobs.map((job) =>
          job.id === id ? { ...job, miles: round2(Math.max(0, miles)), updatedAt: new Date().toISOString() } : job,
        ),
      }));
    },
    [update],
  );

  const saveInvoice = useCallback(
    (input: InvoiceInput, id?: string) => {
      const now = new Date().toISOString();
      const invoiceId = id ?? newId("inv");
      update((current) => {
        const existing = current.invoices.find((invoice) => invoice.id === invoiceId);
        const next: Invoice = {
          id: invoiceId,
          number: existing?.number || nextInvoiceNumber(current.invoices),
          jobId: input.jobId ?? null,
          clientName: input.clientName.trim() || "Client",
          clientEmail: input.clientEmail?.trim() || "",
          clientAddress: input.clientAddress?.trim() || "",
          lines: input.lines.length ? input.lines : [blankLine()],
          dueDate: input.dueDate,
          status: input.status,
          notes: input.notes?.trim() || "",
          paidAt: input.status === "paid" ? existing?.paidAt || now : null,
          sample: false,
          remoteId: existing?.remoteId ?? null,
          createdAt: existing?.createdAt || now,
          updatedAt: now,
        };
        const invoices = existing
          ? current.invoices.map((invoice) => (invoice.id === invoiceId ? next : invoice))
          : [next, ...current.invoices];
        return { ...current, invoices };
      });
      return invoiceId;
    },
    [update],
  );

  const markInvoicePaid = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      update((current) => {
        const invoice = current.invoices.find((item) => item.id === id);
        if (!invoice) return current;
        return {
          ...current,
          invoices: current.invoices.map((item) =>
            item.id === id ? { ...item, status: "paid", paidAt: item.paidAt || now, updatedAt: now, sample: false } : item,
          ),
          jobs: current.jobs.map((job) =>
            invoice.jobId && job.id === invoice.jobId
              ? {
                  ...job,
                  status: "paid",
                  completedAt: job.completedAt || now,
                  paidAt: job.paidAt || now,
                  updatedAt: now,
                  sample: false,
                }
              : job,
          ),
        };
      });
    },
    [update],
  );

  const completeAndInvoice = useCallback(
    (id: string) => {
      const current = books;
      const job = current.jobs.find((item) => item.id === id);
      if (!job) return null;
      const now = new Date();
      const existing = current.invoices.find((invoice) => invoice.jobId === id);
      setJobStatus(id, job.status === "paid" ? "paid" : "completed");
      if (existing) return existing.id;
      const lines: InvoiceLine[] = [
        { ...blankLine("labor"), description: job.title || "Labor", unitPrice: jobPay(job) },
      ];
      if (job.miles > 0) {
        lines.push({
          ...blankLine("travel"),
          description: `Travel · ${job.miles} mi`,
          unitPrice: round2(job.miles * businessMileageRate(job.scheduledAt)),
        });
      }
      return saveInvoice({
        jobId: job.id,
        clientName: job.clientName,
        clientEmail: job.clientEmail,
        clientAddress: job.siteAddress,
        lines,
        dueDate: toDateInput(addDays(now, 7)),
        status: "unpaid",
        notes: job.notes,
      });
    },
    [books, saveInvoice, setJobStatus],
  );

  const logJobMileage = useCallback(
    (id: string) => {
      const job = books.jobs.find((item) => item.id === id);
      if (!job) return "missing";
      if (books.mileage.some((log) => log.jobId === id)) return "exists";
      if (job.miles <= 0) return "missing";
      const now = new Date().toISOString();
      const log: MileageLog = {
        id: newId("mi"),
        jobId: id,
        date: now,
        miles: job.miles,
        purpose: job.title,
        sample: false,
        remoteId: null,
        createdAt: now,
      };
      update((current) => ({ ...current, mileage: [log, ...current.mileage] }));
      return "logged";
    },
    [books.jobs, books.mileage, update],
  );

  const deleteInvoice = useCallback(
    (id: string) => update((current) => ({ ...current, invoices: current.invoices.filter((invoice) => invoice.id !== id) })),
    [update],
  );

  const saveExpense = useCallback(
    (input: ExpenseInput, id?: string) => {
      const now = new Date().toISOString();
      const expenseId = id ?? newId("ex");
      update((current) => {
        const existing = current.expenses.find((expense) => expense.id === expenseId);
        const next: Expense = {
          id: expenseId,
          category: input.category,
          amount: round2(input.amount),
          merchant: input.merchant?.trim() || "",
          note: input.note?.trim() || "",
          date: input.date,
          jobId: input.jobId ?? null,
          sample: false,
          remoteId: existing?.remoteId ?? null,
          createdAt: existing?.createdAt || now,
        };
        const expenses = existing
          ? current.expenses.map((expense) => (expense.id === expenseId ? next : expense))
          : [next, ...current.expenses];
        return { ...current, expenses };
      });
      return expenseId;
    },
    [update],
  );

  const deleteExpense = useCallback(
    (id: string) => update((current) => ({ ...current, expenses: current.expenses.filter((expense) => expense.id !== id) })),
    [update],
  );

  const saveMileage = useCallback(
    (input: MileageInput, id?: string) => {
      const now = new Date().toISOString();
      const mileageId = id ?? newId("mi");
      update((current) => {
        const existing = current.mileage.find((log) => log.id === mileageId);
        const next: MileageLog = {
          id: mileageId,
          jobId: input.jobId ?? null,
          date: input.date,
          miles: round2(Math.max(0, input.miles)),
          purpose: input.purpose?.trim() || "Business miles",
          sample: false,
          remoteId: existing?.remoteId ?? null,
          createdAt: existing?.createdAt || now,
        };
        const mileage = existing
          ? current.mileage.map((log) => (log.id === mileageId ? next : log))
          : [next, ...current.mileage];
        return { ...current, mileage };
      });
      return mileageId;
    },
    [update],
  );

  const deleteMileage = useCallback(
    (id: string) => update((current) => ({ ...current, mileage: current.mileage.filter((log) => log.id !== id) })),
    [update],
  );

  const updateProfile = useCallback(
    (patch: Partial<Profile>) => {
      update((current) => ({ ...current, profile: { ...current.profile, ...patch } }));
    },
    [update],
  );

  const addTaxPayment = useCallback(
    (amount: number, paidOn: string, note?: string) => {
      const payment: TaxPayment = {
        id: newId("tax"),
        amount: round2(amount),
        paidOn,
        note: note?.trim() || "Estimated tax",
        sample: false,
      };
      update((current) => ({ ...current, taxPayments: [payment, ...current.taxPayments] }));
    },
    [update],
  );

  const deleteTaxPayment = useCallback(
    (id: string) => update((current) => ({ ...current, taxPayments: current.taxPayments.filter((payment) => payment.id !== id) })),
    [update],
  );

  const setSubscription = useCallback(
    (productId: string | null) => {
      update((current) => ({
        ...current,
        subscription: {
          isPro: !!productId,
          productId,
          updatedAt: new Date().toISOString(),
        },
      }));
    },
    [update],
  );

  const clearSample = useCallback(() => {
    update((current) => ({
      ...current,
      jobs: current.jobs.filter((job) => !job.sample),
      invoices: current.invoices.filter((invoice) => !invoice.sample),
      expenses: current.expenses.filter((expense) => !expense.sample),
      mileage: current.mileage.filter((log) => !log.sample),
      taxPayments: current.taxPayments.filter((payment) => !payment.sample),
      profile: { ...current.profile, showSampleBanner: false },
    }));
  }, [update]);

  const resetDemo = useCallback(() => {
    setBooks(createSeedBooks());
  }, []);

  const syncNow = useCallback(async () => {
    setCloud("checking");
    const result = await syncBooks(books);
    setBooks(result.books);
    setCloud(result.online ? "online" : "offline");
    setSyncMessage(result.message);
    return result.message;
  }, [books]);

  const snapshot = useMemo(() => buildSnapshot(books, new Date()), [books]);

  const value = useMemo<PrelixContextValue>(
    () => ({
      ready,
      books,
      snapshot,
      cloud,
      syncMessage,
      saveJob,
      deleteJob,
      setJobStatus,
      setJobMiles,
      completeAndInvoice,
      logJobMileage,
      saveInvoice,
      deleteInvoice,
      markInvoicePaid,
      saveExpense,
      deleteExpense,
      saveMileage,
      deleteMileage,
      updateProfile,
      addTaxPayment,
      deleteTaxPayment,
      setSubscription,
      clearSample,
      resetDemo,
      syncNow,
    }),
    [
      ready,
      books,
      snapshot,
      cloud,
      syncMessage,
      saveJob,
      deleteJob,
      setJobStatus,
      setJobMiles,
      completeAndInvoice,
      logJobMileage,
      saveInvoice,
      deleteInvoice,
      markInvoicePaid,
      saveExpense,
      deleteExpense,
      saveMileage,
      deleteMileage,
      updateProfile,
      addTaxPayment,
      deleteTaxPayment,
      setSubscription,
      clearSample,
      resetDemo,
      syncNow,
    ],
  );

  return <PrelixContext.Provider value={value}>{children}</PrelixContext.Provider>;
}

export function usePrelix(): PrelixContextValue {
  const ctx = useContext(PrelixContext);
  if (!ctx) throw new Error("usePrelix must be used inside PrelixProvider");
  return ctx;
}

export function invoiceDisplayTotal(invoice: Invoice): number {
  return invoiceTotal(invoice);
}
