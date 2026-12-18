import { round2, startOfDay } from "./format";
import {
  type Books,
  type Expense,
  type ExpenseCategory,
  type FilingStatus,
  type Invoice,
  type Job,
  type MileageLog,
  invoiceTotal,
  isVehicleCategory,
  jobPay,
} from "./models";

/** IRS business standard mileage: 72.5¢ through June 30, 2026, then 76¢. */
export const MILEAGE_RATE_2026_H1 = 0.725;
export const MILEAGE_RATE_2026_H2 = 0.76;

export const STANDARD_DEDUCTION_2026: Record<FilingStatus, number> = {
  single: 16100,
  married_joint: 32200,
  married_separate: 16100,
  head: 24150,
};

type Bracket = { upTo: number; rate: number };

const BRACKETS_2026: Record<FilingStatus, Bracket[]> = {
  single: [
    { upTo: 12400, rate: 0.1 },
    { upTo: 50400, rate: 0.12 },
    { upTo: 105700, rate: 0.22 },
    { upTo: 201775, rate: 0.24 },
    { upTo: 256225, rate: 0.32 },
    { upTo: 640600, rate: 0.35 },
    { upTo: Number.POSITIVE_INFINITY, rate: 0.37 },
  ],
  married_joint: [
    { upTo: 24800, rate: 0.1 },
    { upTo: 100800, rate: 0.12 },
    { upTo: 211400, rate: 0.22 },
    { upTo: 403550, rate: 0.24 },
    { upTo: 512450, rate: 0.32 },
    { upTo: 768700, rate: 0.35 },
    { upTo: Number.POSITIVE_INFINITY, rate: 0.37 },
  ],
  married_separate: [
    { upTo: 12400, rate: 0.1 },
    { upTo: 50400, rate: 0.12 },
    { upTo: 105700, rate: 0.22 },
    { upTo: 201775, rate: 0.24 },
    { upTo: 256225, rate: 0.32 },
    { upTo: 384350, rate: 0.35 },
    { upTo: Number.POSITIVE_INFINITY, rate: 0.37 },
  ],
  head: [
    { upTo: 17700, rate: 0.1 },
    { upTo: 67450, rate: 0.12 },
    { upTo: 105700, rate: 0.22 },
    { upTo: 201750, rate: 0.24 },
    { upTo: 256200, rate: 0.32 },
    { upTo: 640600, rate: 0.35 },
    { upTo: Number.POSITIVE_INFINITY, rate: 0.37 },
  ],
};

export type PeriodKey = "today" | "week" | "month" | "ytd";

export type QuarterInfo = {
  date: Date;
  label: string;
  installment: number;
  paid: number;
  remaining: number;
};

export type BooksSnapshot = {
  generatedAt: string;
  gross: Record<PeriodKey, number>;
  cashExpensesYtd: number;
  deductibleYtd: number;
  mealsCashYtd: number;
  mealsDeductionYtd: number;
  mileageMilesYtd: number;
  mileageDeductionYtd: number;
  actualVehicleYtd: number;
  vehicleMethod: "mileage" | "actual";
  byCategory: Record<ExpenseCategory, number>;
  netProfitYtd: number;
  seBase: number;
  seTax: number;
  federalIncomeTax: number;
  qbiDeduction: number;
  standardDeduction: number;
  taxableIncome: number;
  totalTax: number;
  taxWithoutDeductions: number;
  taxSavings: number;
  trueTakeHome: number;
  householdYtd: number;
  leftAfterBills: number;
  unpaidTotal: number;
  overdueTotal: number;
  quarter: QuarterInfo;
  effectiveTaxRate: number;
  filingStatus: FilingStatus;
};

export function businessMileageRate(iso: string): number {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return MILEAGE_RATE_2026_H2;
  const year = d.getFullYear();
  if (year < 2025) return 0.67;
  if (year === 2025) return 0.7;
  if (year === 2026) return d.getMonth() < 6 ? MILEAGE_RATE_2026_H1 : MILEAGE_RATE_2026_H2;
  return MILEAGE_RATE_2026_H2;
}

export function mileageDeduction(logs: MileageLog[], start: Date, end: Date): { miles: number; deduction: number } {
  let miles = 0;
  let deduction = 0;
  for (const log of logs) {
    const when = new Date(log.date);
    if (when < start || when >= end) continue;
    const trip = Math.max(0, log.miles || 0);
    miles += trip;
    deduction += trip * businessMileageRate(log.date);
  }
  return { miles: round2(miles), deduction: round2(deduction) };
}

export function federalIncomeTax(taxable: number, status: FilingStatus): number {
  const income = Math.max(0, taxable);
  let tax = 0;
  let prev = 0;
  for (const bracket of BRACKETS_2026[status]) {
    const slice = Math.min(income, bracket.upTo) - prev;
    if (slice > 0) tax += slice * bracket.rate;
    prev = bracket.upTo;
    if (income <= bracket.upTo) break;
  }
  return round2(tax);
}

export function estimateLiability(netProfit: number, status: FilingStatus): {
  seBase: number;
  seTax: number;
  federalIncomeTax: number;
  qbiDeduction: number;
  standardDeduction: number;
  taxableIncome: number;
  totalTax: number;
} {
  const profit = Math.max(0, netProfit);
  const seBase = round2(profit * 0.9235);
  const seTax = round2(seBase * 0.153);
  const halfSe = round2(seTax / 2);
  const agi = Math.max(0, profit - halfSe);
  const standardDeduction = STANDARD_DEDUCTION_2026[status];
  const beforeQbi = Math.max(0, agi - standardDeduction);
  const qualified = Math.max(0, profit - halfSe);
  const qbiDeduction = round2(Math.min(qualified * 0.2, beforeQbi * 0.2));
  const taxableIncome = round2(Math.max(0, beforeQbi - qbiDeduction));
  const incomeTax = federalIncomeTax(taxableIncome, status);
  return {
    seBase,
    seTax,
    federalIncomeTax: incomeTax,
    qbiDeduction,
    standardDeduction,
    taxableIncome,
    totalTax: round2(seTax + incomeTax),
  };
}

function inRange(iso: string | null | undefined, start: Date, end: Date): boolean {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) && t >= start.getTime() && t < end.getTime();
}

export function periodRange(key: PeriodKey, now: Date): { start: Date; end: Date } {
  const today = startOfDay(now);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (key === "today") return { start: today, end: tomorrow };
  if (key === "week") {
    const start = new Date(today);
    const mondayOffset = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - mondayOffset);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { start, end };
  }
  if (key === "month") {
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1),
      end: new Date(now.getFullYear(), now.getMonth() + 1, 1),
    };
  }
  return { start: new Date(now.getFullYear(), 0, 1), end: tomorrow };
}

function paidInvoiceFor(jobId: string, invoices: Invoice[]): Invoice | undefined {
  return invoices.find((invoice) => invoice.jobId === jobId && invoice.status === "paid");
}

function earnedAmount(job: Job, invoices: Invoice[]): number {
  const paid = paidInvoiceFor(job.id, invoices);
  return paid ? invoiceTotal(paid) : jobPay(job);
}

function earnedWhen(job: Job, invoices: Invoice[]): string | null {
  if (job.status !== "completed" && job.status !== "paid") return null;
  const paid = paidInvoiceFor(job.id, invoices);
  if (paid) return paid.paidAt || paid.createdAt;
  return job.completedAt || job.scheduledAt;
}

export function grossInRange(jobs: Job[], invoices: Invoice[], start: Date, end: Date): number {
  let sum = 0;
  for (const job of jobs) {
    const when = earnedWhen(job, invoices);
    if (!inRange(when, start, end)) continue;
    sum += earnedAmount(job, invoices);
  }
  for (const invoice of invoices) {
    if (invoice.jobId || invoice.status !== "paid") continue;
    if (!inRange(invoice.paidAt || invoice.createdAt, start, end)) continue;
    sum += invoiceTotal(invoice);
  }
  return round2(sum);
}

export function isOverdue(invoice: Invoice, now: Date): boolean {
  if (invoice.status === "paid") return false;
  const [year, month, day] = invoice.dueDate.split("-").map(Number);
  if (!year || !month || !day) return false;
  const due = new Date(year, month - 1, day + 1);
  return startOfDay(now).getTime() >= due.getTime();
}

export function nextQuarterlyDue(now: Date): Date {
  const year = now.getFullYear();
  const today = startOfDay(now);
  const candidates = [
    new Date(year, 0, 15),
    new Date(year, 3, 15),
    new Date(year, 5, 15),
    new Date(year, 8, 15),
    new Date(year + 1, 0, 15),
  ];
  return candidates.find((date) => date.getTime() >= today.getTime()) ?? candidates[candidates.length - 1];
}

function emptyCategories(): Record<ExpenseCategory, number> {
  return {
    tools: 0,
    materials: 0,
    fuel: 0,
    meals: 0,
    vehicle: 0,
    phone: 0,
    insurance: 0,
    subcontractors: 0,
    home_office: 0,
    other: 0,
  };
}

function deductionParts(expenses: Expense[], mileage: MileageLog[], start: Date, end: Date) {
  const byCategory = emptyCategories();
  let cash = 0;
  let mealsCash = 0;
  let nonVehicle = 0;
  let actualVehicle = 0;
  for (const expense of expenses) {
    if (!inRange(expense.date, start, end)) continue;
    const amount = Math.max(0, expense.amount || 0);
    byCategory[expense.category] = round2(byCategory[expense.category] + amount);
    cash += amount;
    if (expense.category === "meals") {
      mealsCash += amount;
      nonVehicle += amount * 0.5;
    } else if (isVehicleCategory(expense.category)) {
      actualVehicle += amount;
    } else {
      nonVehicle += amount;
    }
  }
  const miles = mileageDeduction(mileage, start, end);
  const vehicleMethod = miles.deduction >= actualVehicle ? "mileage" : "actual";
  const deductible = nonVehicle + (vehicleMethod === "mileage" ? miles.deduction : actualVehicle);
  return {
    byCategory,
    cash: round2(cash),
    mealsCash: round2(mealsCash),
    mealsDeduction: round2(mealsCash * 0.5),
    nonVehicle: round2(nonVehicle),
    actualVehicle: round2(actualVehicle),
    miles: miles.miles,
    mileageDeduction: miles.deduction,
    vehicleMethod,
    deductible: round2(deductible),
  } as const;
}

export function buildSnapshot(books: Books, now = new Date()): BooksSnapshot {
  const ytd = periodRange("ytd", now);
  const gross = {
    today: grossInRange(books.jobs, books.invoices, ...rangeOf("today", now)),
    week: grossInRange(books.jobs, books.invoices, ...rangeOf("week", now)),
    month: grossInRange(books.jobs, books.invoices, ...rangeOf("month", now)),
    ytd: grossInRange(books.jobs, books.invoices, ytd.start, ytd.end),
  };
  const parts = deductionParts(books.expenses, books.mileage, ytd.start, ytd.end);
  const netProfit = round2(gross.ytd - parts.deductible);
  const tax = estimateLiability(netProfit, books.profile.filingStatus);
  const without = estimateLiability(Math.max(0, gross.ytd), books.profile.filingStatus);
  const taxSavings = round2(Math.max(0, without.totalTax - tax.totalTax));
  const yearStart = new Date(now.getFullYear(), 0, 1).getTime();
  const yearEnd = new Date(now.getFullYear() + 1, 0, 1).getTime();
  const fraction = Math.min(1, Math.max(0, (now.getTime() - yearStart) / (yearEnd - yearStart)));
  const householdYtd = round2((books.profile.householdBillsMonthly || 0) * 12 * fraction);
  const trueTakeHome = round2(gross.ytd - parts.deductible - tax.totalTax);
  const leftAfterBills = round2(trueTakeHome - householdYtd);
  const unpaid = books.invoices.filter((invoice) => invoice.status !== "paid");
  const unpaidTotal = round2(unpaid.reduce((sum, invoice) => sum + invoiceTotal(invoice), 0));
  const overdueTotal = round2(
    unpaid.filter((invoice) => isOverdue(invoice, now)).reduce((sum, invoice) => sum + invoiceTotal(invoice), 0),
  );
  const paid = round2(
    books.taxPayments
      .filter((payment) => inRange(payment.paidOn, ytd.start, new Date(now.getFullYear() + 1, 0, 16)))
      .reduce((sum, payment) => sum + (payment.amount || 0), 0),
  );
  const installment = round2(tax.totalTax / 4);
  const due = nextQuarterlyDue(now);
  return {
    generatedAt: now.toISOString(),
    gross,
    cashExpensesYtd: parts.cash,
    deductibleYtd: parts.deductible,
    mealsCashYtd: parts.mealsCash,
    mealsDeductionYtd: parts.mealsDeduction,
    mileageMilesYtd: parts.miles,
    mileageDeductionYtd: parts.mileageDeduction,
    actualVehicleYtd: parts.actualVehicle,
    vehicleMethod: parts.vehicleMethod,
    byCategory: parts.byCategory,
    netProfitYtd: netProfit,
    seBase: tax.seBase,
    seTax: tax.seTax,
    federalIncomeTax: tax.federalIncomeTax,
    qbiDeduction: tax.qbiDeduction,
    standardDeduction: tax.standardDeduction,
    taxableIncome: tax.taxableIncome,
    totalTax: tax.totalTax,
    taxWithoutDeductions: without.totalTax,
    taxSavings,
    trueTakeHome,
    householdYtd,
    leftAfterBills,
    unpaidTotal,
    overdueTotal,
    quarter: {
      date: due,
      label: due.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      installment,
      paid,
      remaining: round2(Math.max(0, tax.totalTax - paid)),
    },
    effectiveTaxRate: gross.ytd > 0 ? tax.totalTax / gross.ytd : 0,
    filingStatus: books.profile.filingStatus,
  };
}

function rangeOf(key: PeriodKey, now: Date): [Date, Date] {
  const range = periodRange(key, now);
  return [range.start, range.end];
}

export function driveMinutes(miles: number): number {
  if (!Number.isFinite(miles) || miles <= 0) return 0;
  return Math.max(1, Math.round((miles / 32) * 60));
}

export const TAX_DISCLAIMER = "Informational guidance only—consult a CPA for filing.";
