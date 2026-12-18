import { createExpense, createInvoice, createJob, createMileage, getExpenses, getInvoices, getJobs, getMileage } from "./api";
import { API_BASE_URL } from "./config";
import { newId } from "./format";
import { getToken } from "./token";
import type { Books, Expense, Invoice, Job, JobStatus, MileageLog } from "./models";
import { invoiceTotal } from "./models";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("The Prelix cloud took too long to answer.")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function pingBackend(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${API_BASE_URL}/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function mapStatus(value: string | null | undefined): JobStatus {
  const status = (value || "").toLowerCase();
  if (status === "paid") return "paid";
  if (status === "completed" || status === "complete" || status === "done") return "completed";
  if (status === "in_progress" || status === "active" || status === "progress") return "in_progress";
  if (status === "scheduled" || status === "open") return "scheduled";
  return "scheduled";
}

export async function syncBooks(books: Books): Promise<{ books: Books; message: string; online: boolean }> {
  const online = await pingBackend();
  if (!online) {
    return {
      books,
      online: false,
      message: "Saved on this iPhone. The cloud is unreachable, so nothing was changed.",
    };
  }
  const token = await getToken();
  if (!token) {
    return {
      books,
      online: true,
      message: "Cloud is up. Sign in from Settings if you want a backup. This phone already has your records.",
    };
  }

  const next: Books = {
    ...books,
    jobs: books.jobs.map((job) => ({ ...job })),
    invoices: books.invoices.map((invoice) => ({ ...invoice, lines: invoice.lines.map((line) => ({ ...line })) })),
    expenses: books.expenses.map((expense) => ({ ...expense })),
    mileage: books.mileage.map((log) => ({ ...log })),
  };

  try {
    for (const job of next.jobs) {
      if (job.sample || job.remoteId) continue;
      const created = await withTimeout(
        createJob({
          title: job.title,
          client_name: job.clientName,
          status: job.status,
          start_date: job.scheduledAt.slice(0, 10),
          end_date: job.completedAt ? job.completedAt.slice(0, 10) : null,
        }),
        8000,
      );
      job.remoteId = created.id;
    }

    const remoteIdFor = (jobId: string | null) => {
      if (!jobId) return null;
      return next.jobs.find((job) => job.id === jobId)?.remoteId ?? null;
    };

    for (const invoice of next.invoices) {
      if (invoice.sample || invoice.remoteId) continue;
      const created = await withTimeout(
        createInvoice({
          job_id: remoteIdFor(invoice.jobId),
          amount: invoiceTotal(invoice),
          status: invoice.status,
          note: invoice.notes || null,
        }),
        8000,
      );
      invoice.remoteId = created.id;
    }

    for (const expense of next.expenses) {
      if (expense.sample || expense.remoteId) continue;
      const created = await withTimeout(
        createExpense({
          job_id: remoteIdFor(expense.jobId),
          amount: expense.amount,
          category: expense.category,
          note: expense.note || expense.merchant || null,
        }),
        8000,
      );
      expense.remoteId = created.id;
    }

    for (const log of next.mileage) {
      if (log.sample || log.remoteId) continue;
      const created = await withTimeout(
        createMileage({
          job_id: remoteIdFor(log.jobId),
          miles: log.miles,
          note: log.purpose || null,
        }),
        8000,
      );
      log.remoteId = created.id;
    }

    const [remoteJobs, remoteInvoices, remoteExpenses, remoteMileage] = await withTimeout(
      Promise.all([getJobs(), getInvoices(null), getExpenses(null), getMileage(null)]),
      8000,
    );

    const knownJobs = new Set(next.jobs.map((job) => job.remoteId).filter((id): id is number => id != null));
    for (const remote of remoteJobs) {
      if (knownJobs.has(remote.id)) continue;
      const now = new Date().toISOString();
      const mapped: Job = {
        id: newId("job"),
        title: remote.title || "Job",
        clientName: (remote as { client_name?: string | null }).client_name || remote.customer || "Client",
        clientEmail: "",
        clientPhone: "",
        siteAddress: remote.address || "",
        status: mapStatus((remote as { status?: string | null }).status),
        payType: "flat",
        rate: 0,
        hours: 0,
        days: 0,
        scheduledAt: remote.start_date || now,
        completedAt: null,
        paidAt: null,
        miles: 0,
        notes: "",
        sample: false,
        remoteId: remote.id,
        createdAt: now,
        updatedAt: now,
      };
      next.jobs.push(mapped);
    }

    const knownInvoices = new Set(next.invoices.map((invoice) => invoice.remoteId).filter((id): id is number => id != null));
    for (const remote of remoteInvoices) {
      if (knownInvoices.has(remote.id)) continue;
      const localJob = next.jobs.find((job) => job.remoteId === remote.job_id);
      const now = remote.created_at || new Date().toISOString();
      const mapped: Invoice = {
        id: newId("inv"),
        number: `INV-${remote.id}`,
        jobId: localJob?.id ?? null,
        clientName: localJob?.clientName || "Client",
        clientEmail: "",
        clientAddress: localJob?.siteAddress || "",
        lines: [
          {
            id: newId("ln"),
            kind: "labor",
            description: remote.note || "Labor",
            quantity: 1,
            unitPrice: Number(remote.amount) || 0,
          },
        ],
        dueDate: (now || "").slice(0, 10),
        status: String(remote.status || "").toLowerCase() === "paid" ? "paid" : "unpaid",
        notes: remote.note || "",
        paidAt: String(remote.status || "").toLowerCase() === "paid" ? now : null,
        sample: false,
        remoteId: remote.id,
        createdAt: now,
        updatedAt: now,
      };
      next.invoices.push(mapped);
    }

    const knownExpenses = new Set(next.expenses.map((expense) => expense.remoteId).filter((id): id is number => id != null));
    for (const remote of remoteExpenses) {
      if (knownExpenses.has(remote.id)) continue;
      const now = remote.created_at || new Date().toISOString();
      const mapped: Expense = {
        id: newId("ex"),
        category: "other",
        amount: Number(remote.amount) || 0,
        merchant: remote.category || "Expense",
        note: remote.note || "",
        date: now,
        jobId: next.jobs.find((job) => job.remoteId === remote.job_id)?.id ?? null,
        sample: false,
        remoteId: remote.id,
        createdAt: now,
      };
      next.expenses.push(mapped);
    }

    const knownMiles = new Set(next.mileage.map((log) => log.remoteId).filter((id): id is number => id != null));
    for (const remote of remoteMileage) {
      if (knownMiles.has(remote.id)) continue;
      const now = remote.created_at || new Date().toISOString();
      const mapped: MileageLog = {
        id: newId("mi"),
        jobId: next.jobs.find((job) => job.remoteId === remote.job_id)?.id ?? null,
        date: now,
        miles: Number(remote.miles) || 0,
        purpose: remote.note || "Mileage",
        sample: false,
        remoteId: remote.id,
        createdAt: now,
      };
      next.mileage.push(mapped);
    }

    return { books: next, online: true, message: "Synced. Your phone still keeps a full copy if the cloud goes cold." };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync didn't finish.";
    return {
      books: next,
      online: true,
      message: `${message} Entries already on this iPhone were kept.`,
    };
  }
}
