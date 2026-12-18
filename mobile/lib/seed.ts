import type { Books, Expense, ExpenseCategory, Invoice, Job, MileageLog, TaxPayment } from "./models";
import { jobPay } from "./models";

function at(day: string, time = "08:00"): string {
  return `${day}T${time}:00`;
}

function job(input: {
  id: string;
  title: string;
  clientName: string;
  siteAddress: string;
  status: Job["status"];
  payType: Job["payType"];
  rate: number;
  hours?: number;
  days?: number;
  scheduledAt: string;
  miles: number;
  notes?: string;
  email?: string;
  phone?: string;
}): Job {
  const completed = input.status === "completed" || input.status === "paid";
  const paid = input.status === "paid";
  return {
    id: input.id,
    title: input.title,
    clientName: input.clientName,
    clientEmail: input.email ?? "",
    clientPhone: input.phone ?? "",
    siteAddress: input.siteAddress,
    status: input.status,
    payType: input.payType,
    rate: input.rate,
    hours: input.hours ?? 0,
    days: input.days ?? (input.payType === "daily" ? 1 : 0),
    scheduledAt: input.scheduledAt,
    completedAt: completed ? input.scheduledAt : null,
    paidAt: paid ? input.scheduledAt : null,
    miles: input.miles,
    notes: input.notes ?? "",
    sample: true,
    remoteId: null,
    createdAt: input.scheduledAt,
    updatedAt: input.scheduledAt,
  };
}

function paidInvoice(job: Job, number: string): Invoice {
  return {
    id: `inv_${job.id}`,
    number,
    jobId: job.id,
    clientName: job.clientName,
    clientEmail: job.clientEmail,
    clientAddress: job.siteAddress,
    lines: [
      {
        id: `ln_${job.id}`,
        kind: "labor",
        description: job.title,
        quantity: 1,
        unitPrice: jobPay(job),
      },
    ],
    dueDate: job.scheduledAt.slice(0, 10),
    status: "paid",
    notes: "Paid. Thank you.",
    paidAt: job.paidAt,
    sample: true,
    remoteId: null,
    createdAt: job.scheduledAt,
    updatedAt: job.paidAt || job.scheduledAt,
  };
}

export function createSeedBooks(): Books {
  const jobs: Job[] = [
    job({
      id: "job_greenfield",
      title: "Apartment unit turns",
      clientName: "Greenfield Apartments",
      email: "ops@greenfieldapts.com",
      siteAddress: "900 Springdale Rd, Austin, TX 78702",
      status: "paid",
      payType: "daily",
      rate: 640,
      days: 10,
      scheduledAt: at("2026-01-20", "07:30"),
      miles: 360,
      notes: "Ten occupied-unit electrical turns. Devices, smokes, and panel labels.",
    }),
    job({
      id: "job_westpark",
      title: "New-construction rough-in",
      clientName: "Westpark Homes",
      email: "pm@westparkhomes.com",
      siteAddress: "1400 Westpark Dr, Austin, TX 78758",
      status: "paid",
      payType: "flat",
      rate: 8800,
      scheduledAt: at("2026-02-14", "07:00"),
      miles: 352,
      notes: "Rough-in for a spec house. Home-run to the garage panel.",
    }),
    job({
      id: "job_brooks",
      title: "Panel and whole-home surge",
      clientName: "Brooks Family",
      email: "brooks.family@email.com",
      siteAddress: "218 Cedar View, Austin, TX 78745",
      status: "paid",
      payType: "flat",
      rate: 4200,
      scheduledAt: at("2026-03-18", "08:30"),
      miles: 56,
    }),
    job({
      id: "job_meridian",
      title: "Subcontract rough-in",
      clientName: "Meridian Builders",
      email: "ap@meridianbuilders.com",
      siteAddress: "4500 E Riverside, Austin, TX 78741",
      status: "paid",
      payType: "flat",
      rate: 14400,
      scheduledAt: at("2026-04-09", "06:45"),
      miles: 624,
      notes: "Multi-week rough-in. Progress billed in one invoice.",
    }),
    job({
      id: "job_harbor",
      title: "Kitchen rewire",
      clientName: "Harbor Remodel",
      email: "hello@harborremodel.com",
      siteAddress: "88 Lake Austin Blvd, Austin, TX 78703",
      status: "paid",
      payType: "flat",
      rate: 9600,
      scheduledAt: at("2026-05-22", "08:00"),
      miles: 342,
    }),
    job({
      id: "job_school",
      title: "Summer tenant improvement",
      clientName: "Northloop Schools",
      email: "facilities@northloop.edu",
      siteAddress: "5100 Berkman Dr, Austin, TX 78723",
      status: "paid",
      payType: "flat",
      rate: 7250,
      scheduledAt: at("2026-06-11", "07:00"),
      miles: 322,
    }),
    job({
      id: "job_storage",
      title: "Roll-up door motors",
      clientName: "Citywide Storage",
      email: "manager@citywidestorage.com",
      siteAddress: "6700 Burnet Rd, Austin, TX 78757",
      status: "paid",
      payType: "flat",
      rate: 3150,
      scheduledAt: at("2026-07-16", "09:00"),
      miles: 90,
    }),
    job({
      id: "job_hoa",
      title: "Common-area lighting",
      clientName: "Riverside HOA",
      email: "board@riversidehoa.com",
      siteAddress: "1200 S Lamar, Austin, TX 78704",
      status: "paid",
      payType: "flat",
      rate: 5480,
      scheduledAt: at("2026-08-07", "08:00"),
      miles: 132,
    }),
    job({
      id: "job_trim",
      title: "New-construction trim",
      clientName: "Westpark Homes",
      email: "pm@westparkhomes.com",
      siteAddress: "1418 Westpark Dr, Austin, TX 78758",
      status: "paid",
      payType: "daily",
      rate: 720,
      days: 8,
      scheduledAt: at("2026-09-19", "07:00"),
      miles: 384,
    }),
    job({
      id: "job_ev",
      title: "EV charger installs",
      clientName: "Helen Cho",
      email: "helen.cho@email.com",
      phone: "(512) 555-0194",
      siteAddress: "3317 Windsor Rd, Austin, TX 78703",
      status: "paid",
      payType: "flat",
      rate: 6900,
      scheduledAt: at("2026-10-08", "08:30"),
      miles: 130,
      notes: "Three Level 2 chargers, dedicated circuits.",
    }),
    job({
      id: "job_cafe",
      title: "Hood and panel upgrade",
      clientName: "Amber Lane Cafe",
      email: "owner@amberlanecafe.com",
      siteAddress: "1600 S Congress Ave, Austin, TX 78704",
      status: "paid",
      payType: "flat",
      rate: 8150,
      scheduledAt: at("2026-11-12", "06:30"),
      miles: 246,
    }),
    job({
      id: "job_furnace",
      title: "Heat pump disconnect and circuit",
      clientName: "Mark Alvarez",
      email: "mark.alvarez@email.com",
      siteAddress: "904 E 38th St, Austin, TX 78705",
      status: "paid",
      payType: "flat",
      rate: 2480,
      scheduledAt: at("2026-12-02", "09:00"),
      miles: 22,
    }),
    job({
      id: "job_bath",
      title: "Bath exhaust and fan",
      clientName: "Kim Patel",
      email: "kim.patel@email.com",
      siteAddress: "4412 Avenue F, Austin, TX 78751",
      status: "paid",
      payType: "flat",
      rate: 1140,
      scheduledAt: at("2026-12-08", "10:00"),
      miles: 16,
    }),
    job({
      id: "job_dental",
      title: "Waiting-room outlets",
      clientName: "Northside Dental",
      email: "office@northsidedental.com",
      siteAddress: "2501 W Parmer Ln, Austin, TX 78727",
      status: "paid",
      payType: "flat",
      rate: 740,
      scheduledAt: at("2026-12-15", "08:00"),
      miles: 18,
    }),
    job({
      id: "job_priya",
      title: "Recessed lighting",
      clientName: "Priya Shah",
      email: "priya.shah@email.com",
      phone: "(512) 555-0177",
      siteAddress: "1904 E Oltorf St, Austin, TX 78741",
      status: "completed",
      payType: "flat",
      rate: 1860,
      scheduledAt: at("2026-12-16", "08:30"),
      miles: 14,
      notes: "Twelve 4-inch LEDs and a dimmer. Invoice sent, not collected.",
    }),
    job({
      id: "job_helen_today",
      title: "Outlet repair",
      clientName: "Helen Cho",
      email: "helen.cho@email.com",
      phone: "(512) 555-0194",
      siteAddress: "3317 Windsor Rd, Austin, TX 78703",
      status: "paid",
      payType: "flat",
      rate: 285,
      scheduledAt: at("2026-12-18", "07:15"),
      miles: 9,
      notes: "Replaced a burnt kitchen receptacle before the crew arrived.",
    }),
    job({
      id: "job_luis",
      title: "Water heater swap",
      clientName: "Luis Ortega",
      email: "luis.ortega@email.com",
      phone: "(512) 555-0112",
      siteAddress: "608 Chestnut Ave, Austin, TX 78702",
      status: "in_progress",
      payType: "hourly",
      rate: 85,
      hours: 5,
      scheduledAt: at("2026-12-18", "11:00"),
      miles: 11,
      notes: "On site now. Disconnect, new 50-amp whip, and permit closeout.",
    }),
    job({
      id: "job_dana",
      title: "Panel upgrade",
      clientName: "Dana Whitfield",
      email: "dana.whitfield@email.com",
      phone: "(512) 555-0160",
      siteAddress: "1842 Oak Ridge Dr, Austin, TX 78757",
      status: "scheduled",
      payType: "flat",
      rate: 860,
      scheduledAt: at("2026-12-19", "08:00"),
      miles: 14.2,
      notes: "200-amp panel. Customer will be home. Confirm utility disconnect.",
    }),
  ];

  const invoices: Invoice[] = jobs.filter((item) => item.status === "paid").map((item, index) => paidInvoice(item, `INV-${2401 + index}`));

  const priya = jobs.find((item) => item.id === "job_priya")!;
  invoices.push({
    id: "inv_priya",
    number: "INV-2416",
    jobId: priya.id,
    clientName: priya.clientName,
    clientEmail: priya.clientEmail,
    clientAddress: priya.siteAddress,
    lines: [
      { id: "ln_priya_labor", kind: "labor", description: "Recessed lighting labor", quantity: 1, unitPrice: 1460 },
      { id: "ln_priya_mat", kind: "materials", description: "LED cans, dimmer, wire", quantity: 1, unitPrice: 400 },
    ],
    dueDate: "2026-12-23",
    status: "unpaid",
    notes: "Due one week after the walkthrough.",
    paidAt: null,
    sample: true,
    remoteId: null,
    createdAt: at("2026-12-16", "16:00"),
    updatedAt: at("2026-12-16", "16:00"),
  });

  invoices.push({
    id: "inv_amber_change",
    number: "INV-2417",
    jobId: null,
    clientName: "Amber Lane Cafe",
    clientEmail: "owner@amberlanecafe.com",
    clientAddress: "1600 S Congress Ave, Austin, TX 78704",
    lines: [
      { id: "ln_amber_co", kind: "labor", description: "Change order — extra dedicated circuit", quantity: 1, unitPrice: 640 },
    ],
    dueDate: "2026-12-01",
    status: "unpaid",
    notes: "Change order from the November hood job. Past due.",
    paidAt: null,
    sample: true,
    remoteId: null,
    createdAt: at("2026-11-20", "15:00"),
    updatedAt: at("2026-11-20", "15:00"),
  });

  const expense = (
    id: string,
    category: ExpenseCategory,
    amount: number,
    merchant: string,
    note: string,
    date: string,
  ): Expense => ({
    id,
    category,
    amount,
    merchant,
    note,
    date: at(date, "12:00"),
    jobId: null,
    sample: true,
    remoteId: null,
    createdAt: at(date, "12:00"),
  });

  const expenses: Expense[] = [
    expense("ex_tools", "tools", 1840, "Austin Supply", "Impact kit, meter, and bits", "2026-02-03"),
    expense("ex_materials", "materials", 2460, "City Electric Supply", "Wire, breakers, and devices", "2026-04-18"),
    expense("ex_fuel", "fuel", 980, "HEB Fuel", "Truck gas, year to date receipts", "2026-11-02"),
    expense("ex_meals", "meals", 640, "Job-site meals", "Meals while traveling between jobs", "2026-08-21"),
    expense("ex_tires", "vehicle", 1260, "Discount Tire", "Truck tires", "2026-05-04"),
    expense("ex_phone", "phone", 960, "Carrier", "Phone and hotspot, business share", "2026-12-01"),
    expense("ex_ins", "insurance", 1680, "Contractor mutual", "General liability", "2026-01-08"),
    expense("ex_sub", "subcontractors", 900, "J. Morales", "Helper on the Harbor rewire", "2026-05-28"),
    expense("ex_office", "home_office", 480, "Home office", "Simplified home-office estimate", "2026-12-01"),
    expense("ex_other", "other", 120, "City of Austin", "Permit copies and parking", "2026-10-12"),
  ];

  const mile = (id: string, date: string, miles: number, purpose: string, jobId: string | null): MileageLog => ({
    id,
    jobId,
    date: at(date, "18:00"),
    miles,
    purpose,
    sample: true,
    remoteId: null,
    createdAt: at(date, "18:00"),
  });

  const mileage: MileageLog[] = [
    ...jobs
      .filter((item) => item.id !== "job_dana")
      .map((item) => mile(`mi_${item.id}`, item.scheduledAt.slice(0, 10), item.miles, item.title, item.id)),
    mile("mi_supply_jan", "2026-01-28", 280, "Supply house and estimates", null),
    mile("mi_supply_feb", "2026-02-25", 280, "Supply house and estimates", null),
    mile("mi_supply_mar", "2026-03-26", 280, "Supply house and estimates", null),
    mile("mi_supply_apr", "2026-04-24", 280, "Supply house and estimates", null),
    mile("mi_supply_may", "2026-05-27", 280, "Supply house and estimates", null),
    mile("mi_supply_jun", "2026-06-26", 280, "Supply house and estimates", null),
    mile("mi_supply_jul", "2026-07-29", 260, "Supply house and estimates", null),
    mile("mi_supply_aug", "2026-08-26", 260, "Supply house and estimates", null),
    mile("mi_supply_sep", "2026-09-25", 260, "Supply house and estimates", null),
    mile("mi_supply_oct", "2026-10-28", 260, "Supply house and estimates", null),
    mile("mi_supply_nov", "2026-11-24", 260, "Supply house and estimates", null),
    mile("mi_supply_dec", "2026-12-12", 180, "Supply house run", null),
  ];

  const taxPayments: TaxPayment[] = [
    { id: "tax_q1", amount: 2800, paidOn: at("2026-04-15", "09:00"), note: "Q1 estimated tax", sample: true },
    { id: "tax_q2", amount: 2800, paidOn: at("2026-06-15", "09:00"), note: "Q2 estimated tax", sample: true },
    { id: "tax_q3", amount: 2800, paidOn: at("2026-09-15", "09:00"), note: "Q3 estimated tax", sample: true },
  ];

  return {
    version: 1,
    profile: {
      ownerName: "Alex Rivera",
      businessName: "Rivera Electric",
      email: "alex@riveraelectric.com",
      phone: "(512) 555-0148",
      address: "418 W Annie St, Austin, TX 78704",
      filingStatus: "married_joint",
      householdBillsMonthly: 3200,
      showSampleBanner: true,
    },
    jobs,
    invoices,
    expenses,
    mileage,
    taxPayments,
    subscription: { isPro: false, productId: null, updatedAt: null },
  };
}
