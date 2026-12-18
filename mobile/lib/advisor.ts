import { API_BASE_URL } from "./config";
import { money } from "./format";
import { EXPENSE_CATEGORIES, FILING_LABELS, type Books, type ExpenseCategory } from "./models";
import { TAX_DISCLAIMER, type BooksSnapshot, businessMileageRate } from "./tax";

export const STARTER_PROMPTS = [
  "How much should I set aside for taxes right now?",
  "What write-offs am I missing?",
  "Mileage vs. actual truck costs?",
  "Can I write off tools & work gear?",
  "What do I owe on the next quarterly estimate?",
  "How should I price my next job?",
] as const;

function dollars(n: number): string {
  return money(n);
}

function rateLabel(iso: string): string {
  const rate = businessMileageRate(iso);
  return `${Math.round(rate * 1000) / 10}¢`;
}

function categoryTotal(snap: BooksSnapshot, id: ExpenseCategory): number {
  return snap.byCategory[id] || 0;
}

function missingWriteOffs(snap: BooksSnapshot): string[] {
  const ideas: string[] = [];
  if (categoryTotal(snap, "phone") <= 0) {
    ideas.push("Phone and internet you use to run jobs, quotes, and invoices. Deduct the business share, not the family streaming.");
  }
  if (categoryTotal(snap, "insurance") <= 0) {
    ideas.push("Liability insurance, tool coverage, and workers comp premiums are ordinary business costs.");
  }
  if (categoryTotal(snap, "home_office") <= 0) {
    ideas.push("A home office used regularly and exclusively for the business. The simplified method is $5 per square foot, up to 300 sq ft.");
  }
  if (categoryTotal(snap, "tools") <= 0) {
    ideas.push("Tools, meters, PPE, and work boots that are not everyday clothes. Small tools are usually expensed; a CPA chooses Section 179 or depreciation for bigger gear.");
  }
  if (snap.mileageMilesYtd < 100 && snap.actualVehicleYtd <= 0) {
    ideas.push("The truck. You have almost no miles and no vehicle receipts, so the drive to job sites is not reducing your tax yet.");
  }
  if (categoryTotal(snap, "subcontractors") <= 0) {
    ideas.push("Helpers you pay. If you pay a subcontractor $600 or more, plan on a 1099-NEC. Their pay is your deduction, not your profit.");
  }
  if (categoryTotal(snap, "meals") <= 0) {
    ideas.push("Business meals are generally 50% deductible when you are traveling for work or meeting a client, and you keep the receipt.");
  }
  return ideas;
}

export function answerQuestion(question: string, snap: BooksSnapshot, books: Books): string {
  const q = question.toLowerCase();
  const filing = FILING_LABELS[snap.filingStatus];
  const method =
    snap.vehicleMethod === "mileage"
      ? `The mileage method is ahead for you: ${dollars(snap.mileageDeductionYtd)} on ${snap.mileageMilesYtd.toLocaleString("en-US")} miles, versus ${dollars(snap.actualVehicleYtd)} in fuel and truck receipts.`
      : `Actual truck costs are ahead for you: ${dollars(snap.actualVehicleYtd)} in fuel and truck receipts, versus ${dollars(snap.mileageDeductionYtd)} from the standard mileage rate.`;

  const header = [
    `Using your Prelix numbers for ${new Date(snap.generatedAt).getFullYear()}, filing as ${filing}.`,
    `Gross earned ${dollars(snap.gross.ytd)}. Deductible expenses ${dollars(snap.deductibleYtd)}. Estimated federal tax ${dollars(snap.totalTax)}. Unpaid invoices ${dollars(snap.unpaidTotal)}.`,
  ].join(" ");

  let body: string;

  if (q.includes("set aside") || q.includes("how much") && q.includes("tax")) {
    const monthly = snap.gross.month > 0 ? snap.gross.month * snap.effectiveTaxRate : snap.totalTax / 12;
    body = [
      `Set aside ${dollars(snap.totalTax)} for federal taxes on what you have earned so far this year.`,
      `Self-employment tax is ${dollars(snap.seTax)}. That is 15.3% of ${dollars(snap.seBase)}, which is 92.35% of your ${dollars(Math.max(0, snap.netProfitYtd))} net profit.`,
      `Estimated federal income tax is ${dollars(snap.federalIncomeTax)} after the ${dollars(snap.standardDeduction)} standard deduction and a simplified ${dollars(snap.qbiDeduction)} QBI deduction. Half of the self-employment tax is subtracted before income tax.`,
      `Your effective set-aside rate is ${Math.round(snap.effectiveTaxRate * 1000) / 10}% of gross. On this month's ${dollars(snap.gross.month)} that is about ${dollars(monthly)}.`,
      `True take-home after deductible expenses and this tax is ${dollars(snap.trueTakeHome)}. After ${dollars(books.profile.householdBillsMonthly)} a month in household bills (${dollars(snap.householdYtd)} year to date), about ${dollars(snap.leftAfterBills)} is left.`,
      `State income tax is not in this number. If your spouse has W-2 wages, the joint bracket can change. Log those with your CPA before you file.`,
    ].join("\n\n");
  } else if (q.includes("missing") || q.includes("write-off") || q.includes("write off") || q.includes("deduction")) {
    const logged = EXPENSE_CATEGORIES.filter((cat) => categoryTotal(snap, cat.id) > 0)
      .map((cat) => `${cat.label} ${dollars(categoryTotal(snap, cat.id))}`)
      .join(", ");
    const gaps = missingWriteOffs(snap);
    body = [
      `Write-offs already in Prelix: ${logged || "none yet"}.`,
      `Those deductions, including mileage, cut an estimated ${dollars(snap.taxSavings)} off the federal tax you would owe on the same gross with nothing written off.`,
      gaps.length
        ? `Still worth a look:\n${gaps.map((item) => `• ${item}`).join("\n")}`
        : "Every common contractor category has something logged. Keep receipts, and don't deduct the same truck cost twice.",
      method,
      "You cannot take the standard mileage rate and also deduct gas, repairs, insurance, or depreciation for the same vehicle. Tolls and parking can be extra either way. Everyday clothes are not a write-off. Boots, gloves, and high-vis gear usually are.",
    ].join("\n\n");
  } else if (q.includes("mileage") || q.includes("truck") || q.includes("vehicle") || q.includes("actual")) {
    body = [
      method,
      `2026 IRS business rates on your trips: ${rateLabel("2026-03-01")} per mile through June 30, and ${rateLabel("2026-08-01")} per mile from July 1. Prelix applies the rate that matches each log date.`,
      `The standard mileage rate already bundles gas, insurance, repairs, and depreciation. If you use it, do not also deduct the ${dollars(categoryTotal(snap, "fuel"))} in fuel or the ${dollars(categoryTotal(snap, "vehicle"))} in truck costs. Prelix picks whichever method lowers taxable profit and ignores the other for the tax math.`,
      `You still spent ${dollars(snap.cashExpensesYtd)} in cash this year. Mileage is a deduction, not a refund of the truck payment.`,
      "The actual-expense method needs a mileage log anyway, because only the business percentage of gas, insurance, and repairs counts. Switching methods after the vehicle's first year has extra rules. Pick one with your CPA and stay with it.",
    ].join("\n\n");
  } else if (q.includes("tool") || q.includes("gear") || q.includes("equipment")) {
    const tools = categoryTotal(snap, "tools");
    body = [
      tools > 0
        ? `You have ${dollars(tools)} logged under Tools & Equipment. Tools, meters, bits, and protective gear used in the business are ordinary and necessary expenses.`
        : "Nothing is logged under Tools & Equipment yet. Tools you buy for jobs are one of the cleanest 1099 write-offs.",
      "Small tools and supplies are usually deducted in the year you buy them. A compressor, a trailer, or a truck lift that lasts years may be depreciated or expensed under Section 179 or bonus depreciation. That choice affects the whole return, so let a CPA make it.",
      "Work clothes that you could wear to dinner are not deductible. Steel-toe boots, FR shirts, hard hats, and gloves required for the job generally are.",
      `Logged tools are already inside your ${dollars(snap.deductibleYtd)} of deductible expenses and part of the ${dollars(snap.taxSavings)} tax savings on this year's numbers.`,
    ].join("\n\n");
  } else if (q.includes("quarter") || q.includes("estimated") || q.includes("apr") || q.includes("voucher")) {
    body = [
      `Your next federal estimated-tax date is ${snap.quarter.label}.`,
      `A straight four-way split of this year's ${dollars(snap.totalTax)} estimate is ${dollars(snap.quarter.installment)} each quarter. You have logged ${dollars(snap.quarter.paid)} in estimates. About ${dollars(snap.quarter.remaining)} is still uncovered.`,
      "The usual due dates are April 15, June 15, September 15, and January 15 of the next year. Pay from the IRS Direct Pay or EFTPS account in the business owner's name, and keep the confirmation with the return.",
      "Underpaying can add a penalty even if you pay in full by April. A safe path many contractors use is to pay 100% of last year's total tax (110% if last year's AGI was over $150,000), split into four. This screen does not know last year's return.",
      snap.unpaidTotal > 0
        ? `You are also waiting on ${dollars(snap.unpaidTotal)} in unpaid invoices. Don't spend that money as if the tax is already covered.`
        : "No unpaid invoices are open right now.",
    ].join("\n\n");
  } else if (q.includes("price") || q.includes("pricing") || q.includes("bid") || q.includes("quote")) {
    const rate = snap.effectiveTaxRate;
    const expenseRatio = snap.gross.ytd > 0 ? snap.deductibleYtd / snap.gross.ytd : 0.25;
    const keep = Math.max(0.15, 1 - rate - expenseRatio);
    const bills = books.profile.householdBillsMonthly || 0;
    const grossNeeded = keep > 0 ? bills / keep : bills;
    body = [
      `On your year so far, about ${Math.round(rate * 100)}% of gross is federal tax and about ${Math.round(expenseRatio * 100)}% is deductible cost. A ${dollars(1000)} job throws off roughly ${dollars(1000 * rate)} for taxes and ${dollars(1000 * expenseRatio)} of the same cost mix.`,
      bills > 0
        ? `Household bills are ${dollars(bills)} a month. At this margin you need about ${dollars(grossNeeded)} of gross in a month before those bills are covered. That is a floor, not a bid.`
        : "Set a monthly household-bills number in Settings and Prelix will turn it into a gross-income floor.",
      "Price the job from the work, not from the leftover. Labor hours × a rate that includes tax, truck, and insurance, plus materials with a markup, plus a trip charge if the drive is real. The mileage deduction does not pay for the diesel.",
      `Next scheduled work is the best place to test it. What's still due from customers: ${dollars(snap.unpaidTotal)}.`,
    ].join("\n\n");
  } else if (q.includes("meal")) {
    body = [
      `Meals logged: ${dollars(snap.mealsCashYtd)} spent, ${dollars(snap.mealsDeductionYtd)} deductible. Business meals are generally 50%, not 100%.`,
      "The meal has to be ordinary for the work: travel between jobs, or a real client meeting. Groceries for the family and coffee you would have bought anyway do not qualify. Keep the receipt and a note of the job or the person.",
      "Entertainment, like tickets, is not a meal deduction.",
    ].join("\n\n");
  } else {
    body = [
      `True take-home after deductible expenses and federal tax is ${dollars(snap.trueTakeHome)}. Left after household bills: ${dollars(snap.leftAfterBills)}.`,
      `Tax to set aside: ${dollars(snap.totalTax)} (${dollars(snap.seTax)} self-employment + ${dollars(snap.federalIncomeTax)} income tax). Next estimate date: ${snap.quarter.label}, about ${dollars(snap.quarter.installment)}.`,
      method,
      `Tax savings from what you have logged: ${dollars(snap.taxSavings)}. What's due on open invoices: ${dollars(snap.unpaidTotal)}.`,
      "Ask about set-aside, missing write-offs, mileage versus actual truck costs, tools, meals, quarterly dates, or pricing a job. I will answer from these numbers.",
    ].join("\n\n");
  }

  return `${header}\n\n${body}\n\n${TAX_DISCLAIMER}`;
}

export type AdvisorSource = "device" | "cloud";

export async function askCloudAdvisor(question: string, snap: BooksSnapshot, books: Books): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`${API_BASE_URL}/ai/advise`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        question,
        context: {
          year: new Date(snap.generatedAt).getFullYear(),
          filingStatus: FILING_LABELS[snap.filingStatus],
          gross: snap.gross.ytd,
          monthGross: snap.gross.month,
          deductible: snap.deductibleYtd,
          cashExpenses: snap.cashExpensesYtd,
          netProfit: snap.netProfitYtd,
          seTax: snap.seTax,
          seBase: snap.seBase,
          incomeTax: snap.federalIncomeTax,
          totalTax: snap.totalTax,
          taxSavings: snap.taxSavings,
          takeHome: snap.trueTakeHome,
          leftAfterBills: snap.leftAfterBills,
          householdMonthly: books.profile.householdBillsMonthly,
          householdYtd: snap.householdYtd,
          unpaid: snap.unpaidTotal,
          overdue: snap.overdueTotal,
          miles: snap.mileageMilesYtd,
          mileageDeduction: snap.mileageDeductionYtd,
          actualVehicle: snap.actualVehicleYtd,
          vehicleMethod: snap.vehicleMethod,
          mealsCash: snap.mealsCashYtd,
          mealsDeduction: snap.mealsDeductionYtd,
          tools: categoryTotal(snap, "tools"),
          quarterLabel: snap.quarter.label,
          installment: snap.quarter.installment,
          taxPaid: snap.quarter.paid,
          taxRemaining: snap.quarter.remaining,
          effectiveRate: snap.effectiveTaxRate,
          categories: snap.byCategory,
        },
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { answer?: string };
    if (typeof data.answer === "string" && data.answer.includes("$")) return data.answer;
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
