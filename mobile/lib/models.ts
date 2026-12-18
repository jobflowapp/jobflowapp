import { newId, round2 } from "./format";

export type JobStatus = "scheduled" | "in_progress" | "completed" | "paid";
export type PayType = "flat" | "daily" | "hourly";
export type FilingStatus = "single" | "married_joint" | "married_separate" | "head";
export type LineKind = "labor" | "materials" | "travel";

export type ExpenseCategory =
  | "tools"
  | "materials"
  | "fuel"
  | "meals"
  | "vehicle"
  | "phone"
  | "insurance"
  | "subcontractors"
  | "home_office"
  | "other";

export type Job = {
  id: string;
  title: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  siteAddress: string;
  status: JobStatus;
  payType: PayType;
  rate: number;
  hours: number;
  days: number;
  scheduledAt: string;
  completedAt: string | null;
  paidAt: string | null;
  miles: number;
  notes: string;
  sample: boolean;
  remoteId: number | null;
  createdAt: string;
  updatedAt: string;
};

export type InvoiceLine = {
  id: string;
  kind: LineKind;
  description: string;
  quantity: number;
  unitPrice: number;
};

export type Invoice = {
  id: string;
  number: string;
  jobId: string | null;
  clientName: string;
  clientEmail: string;
  clientAddress: string;
  lines: InvoiceLine[];
  dueDate: string;
  status: "unpaid" | "paid";
  notes: string;
  paidAt: string | null;
  sample: boolean;
  remoteId: number | null;
  createdAt: string;
  updatedAt: string;
};

export type Expense = {
  id: string;
  category: ExpenseCategory;
  amount: number;
  merchant: string;
  note: string;
  date: string;
  jobId: string | null;
  sample: boolean;
  remoteId: number | null;
  createdAt: string;
};

export type MileageLog = {
  id: string;
  jobId: string | null;
  date: string;
  miles: number;
  purpose: string;
  sample: boolean;
  remoteId: number | null;
  createdAt: string;
};

export type TaxPayment = {
  id: string;
  amount: number;
  paidOn: string;
  note: string;
  sample: boolean;
};

export type Profile = {
  ownerName: string;
  businessName: string;
  email: string;
  phone: string;
  address: string;
  filingStatus: FilingStatus;
  householdBillsMonthly: number;
  showSampleBanner: boolean;
};

export type SubscriptionState = {
  isPro: boolean;
  productId: string | null;
  updatedAt: string | null;
};

export type Books = {
  version: 1;
  profile: Profile;
  jobs: Job[];
  invoices: Invoice[];
  expenses: Expense[];
  mileage: MileageLog[];
  taxPayments: TaxPayment[];
  subscription: SubscriptionState;
};

export const FILING_LABELS: Record<FilingStatus, string> = {
  single: "Single",
  married_joint: "Married filing jointly",
  married_separate: "Married filing separately",
  head: "Head of household",
};

export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  scheduled: "Scheduled",
  in_progress: "In progress",
  completed: "Completed",
  paid: "Paid",
};

export const PAY_LABEL: Record<PayType, string> = {
  flat: "Flat",
  daily: "Daily",
  hourly: "Hourly",
};

export type CategoryMeta = {
  id: ExpenseCategory;
  label: string;
  hint: string;
  vehicle?: boolean;
  meals?: boolean;
};

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  { id: "tools", label: "Tools & Equipment", hint: "Drills, meters, blades, work gear" },
  { id: "materials", label: "Materials", hint: "Parts and supplies billed or absorbed" },
  { id: "fuel", label: "Fuel & Mileage", hint: "Gas receipts, compared with IRS mileage", vehicle: true },
  { id: "meals", label: "Meals (50%)", hint: "Only half is deductible", meals: true },
  { id: "vehicle", label: "Vehicle / Truck", hint: "Tires, repairs, truck insurance", vehicle: true },
  { id: "phone", label: "Phone & Internet", hint: "The business share of the bill" },
  { id: "insurance", label: "Insurance", hint: "Liability, tools, workers comp" },
  { id: "subcontractors", label: "Subcontractors", hint: "Helpers you pay and 1099" },
  { id: "home_office", label: "Home Office", hint: "Space used regularly for the business" },
  { id: "other", label: "Other", hint: "Other ordinary and necessary costs" },
];

export function categoryMeta(id: ExpenseCategory): CategoryMeta {
  return EXPENSE_CATEGORIES.find((c) => c.id === id) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

export function isVehicleCategory(id: ExpenseCategory): boolean {
  return id === "fuel" || id === "vehicle";
}

export function jobPay(job: Pick<Job, "payType" | "rate" | "hours" | "days">): number {
  if (job.payType === "hourly") return round2((job.rate || 0) * (job.hours || 0));
  if (job.payType === "daily") return round2((job.rate || 0) * (job.days || 0));
  return round2(job.rate || 0);
}

export function lineAmount(line: Pick<InvoiceLine, "quantity" | "unitPrice">): number {
  return round2((line.quantity || 0) * (line.unitPrice || 0));
}

export function invoiceTotal(invoice: Pick<Invoice, "lines">): number {
  return round2(invoice.lines.reduce((sum, line) => sum + lineAmount(line), 0));
}

export function nextInvoiceNumber(invoices: Invoice[]): string {
  const nums = invoices
    .map((invoice) => Number(invoice.number.replace(/\D/g, "")))
    .filter((n) => Number.isFinite(n));
  const next = (nums.length ? Math.max(...nums) : 2400) + 1;
  return `INV-${next}`;
}

export function blankLine(kind: LineKind = "labor"): InvoiceLine {
  const labels: Record<LineKind, string> = {
    labor: "Labor",
    materials: "Materials",
    travel: "Travel",
  };
  return { id: newId("ln"), kind, description: labels[kind], quantity: 1, unitPrice: 0 };
}

export const EMPTY_PROFILE: Profile = {
  ownerName: "",
  businessName: "My Contracting Business",
  email: "",
  phone: "",
  address: "",
  filingStatus: "single",
  householdBillsMonthly: 0,
  showSampleBanner: false,
};

export const EMPTY_SUBSCRIPTION: SubscriptionState = {
  isPro: false,
  productId: null,
  updatedAt: null,
};

export function emptyBooks(): Books {
  return {
    version: 1,
    profile: { ...EMPTY_PROFILE },
    jobs: [],
    invoices: [],
    expenses: [],
    mileage: [],
    taxPayments: [],
    subscription: { ...EMPTY_SUBSCRIPTION },
  };
}
