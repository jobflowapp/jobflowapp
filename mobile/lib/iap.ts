import { Platform } from "react-native";

export const MONTHLY_PRODUCT_ID = "prelix_pro_monthly";
export const YEARLY_PRODUCT_ID = "prelix_pro_yearly";
export const TRIAL_DAYS = 7;

export const TERMS_URL = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
export const PRIVACY_URL = "https://jobflowapp.github.io/livyai-site/privacy.html";

export type PlanId = "monthly" | "yearly";

export type PlanOffer = {
  id: PlanId;
  productId: string;
  title: string;
  priceLabel: string;
  amount: number;
  period: "month" | "year";
  badge?: string;
  compare?: string;
  trialSentence: string;
  cta: string;
  disclosure: string;
  source: "appstore" | "fallback";
};

const FALLBACK_MONTHLY = { priceLabel: "$14.99", amount: 14.99 };
const FALLBACK_YEARLY = { priceLabel: "$99.99", amount: 99.99 };

function billedAs(priceLabel: string, period: "month" | "year"): string {
  return `${priceLabel}/${period}`;
}

export function buildOffer(input: {
  id: PlanId;
  productId: string;
  title: string;
  priceLabel: string;
  amount: number;
  period: "month" | "year";
  badge?: string;
  compare?: string;
  source: "appstore" | "fallback";
}): PlanOffer {
  const billed = billedAs(input.priceLabel, input.period);
  return {
    ...input,
    trialSentence: `7-day free trial, then ${billed} automatically billed`,
    cta: `Start 7-Day Free Trial — Then ${billed}`,
    disclosure: `7-day free trial. After the trial ends, ${billed} will be automatically billed to your Apple ID account. The subscription auto-renews unless canceled at least 24 hours before the end of the trial or the current period. Manage or cancel anytime in iOS Settings → Apple Account → Subscriptions.`,
  };
}

export function fallbackOffers(): PlanOffer[] {
  const save = savePercent(FALLBACK_MONTHLY.amount, FALLBACK_YEARLY.amount);
  return [
    buildOffer({
      id: "yearly",
      productId: YEARLY_PRODUCT_ID,
      title: "Prelix Pro Yearly",
      priceLabel: FALLBACK_YEARLY.priceLabel,
      amount: FALLBACK_YEARLY.amount,
      period: "year",
      badge: save ? `Best value · Save ${save}%` : "Best value",
      compare: "$8.33/mo",
      source: "fallback",
    }),
    buildOffer({
      id: "monthly",
      productId: MONTHLY_PRODUCT_ID,
      title: "Prelix Pro Monthly",
      priceLabel: FALLBACK_MONTHLY.priceLabel,
      amount: FALLBACK_MONTHLY.amount,
      period: "month",
      source: "fallback",
    }),
  ];
}

function savePercent(monthly: number, yearly: number): number | null {
  const full = monthly * 12;
  if (full <= 0 || yearly <= 0 || yearly >= full) return null;
  return Math.round((1 - yearly / full) * 100);
}

function perMonth(yearlyAmount: number): string | undefined {
  if (!Number.isFinite(yearlyAmount) || yearlyAmount <= 0) return undefined;
  const value = yearlyAmount / 12;
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mo`;
}

type StoreProduct = { id: string; displayPrice?: string; price?: number | null };

function asProducts(value: unknown): StoreProduct[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is StoreProduct => {
    return !!item && typeof item === "object" && typeof (item as StoreProduct).id === "string";
  });
}

export async function loadOffers(): Promise<{ offers: PlanOffer[]; storeReady: boolean }> {
  if (Platform.OS !== "ios") return { offers: fallbackOffers(), storeReady: false };
  try {
    const IAP = await import("expo-iap");
    const connected = await IAP.initConnection();
    if (connected === false) return { offers: fallbackOffers(), storeReady: false };
    const fetched = await IAP.fetchProducts({
      skus: [MONTHLY_PRODUCT_ID, YEARLY_PRODUCT_ID],
      type: "subs",
    });
    const products = asProducts(fetched);
    const monthly = products.find((product) => product.id === MONTHLY_PRODUCT_ID);
    const yearly = products.find((product) => product.id === YEARLY_PRODUCT_ID);
    if (!monthly && !yearly) return { offers: fallbackOffers(), storeReady: true };

    const monthlyAmount = typeof monthly?.price === "number" ? monthly.price : FALLBACK_MONTHLY.amount;
    const yearlyAmount = typeof yearly?.price === "number" ? yearly.price : FALLBACK_YEARLY.amount;
    const monthlyLabel = monthly?.displayPrice || FALLBACK_MONTHLY.priceLabel;
    const yearlyLabel = yearly?.displayPrice || FALLBACK_YEARLY.priceLabel;
    const save = savePercent(monthlyAmount, yearlyAmount);
    const source = monthly || yearly ? "appstore" : "fallback";
    return {
      storeReady: true,
      offers: [
        buildOffer({
          id: "yearly",
          productId: YEARLY_PRODUCT_ID,
          title: "Prelix Pro Yearly",
          priceLabel: yearlyLabel,
          amount: yearlyAmount,
          period: "year",
          badge: save ? `Best value · Save ${save}%` : "Best value",
          compare: perMonth(yearlyAmount),
          source,
        }),
        buildOffer({
          id: "monthly",
          productId: MONTHLY_PRODUCT_ID,
          title: "Prelix Pro Monthly",
          priceLabel: monthlyLabel,
          amount: monthlyAmount,
          period: "month",
          source,
        }),
      ],
    };
  } catch {
    return { offers: fallbackOffers(), storeReady: false };
  }
}

export async function purchasePlan(productId: string): Promise<{ ok: boolean; cancelled?: boolean; message: string }> {
  if (Platform.OS !== "ios") {
    return { ok: false, message: "Prelix Pro bills through the App Store on iPhone." };
  }
  try {
    const IAP = await import("expo-iap");
    await IAP.initConnection();
    return await new Promise((resolve) => {
      let settled = false;
      const done = (result: { ok: boolean; cancelled?: boolean; message: string }) => {
        if (settled) return;
        settled = true;
        updated.remove();
        failed.remove();
        resolve(result);
      };
      const updated = IAP.purchaseUpdatedListener(async (purchase) => {
        try {
          await IAP.finishTransaction({ purchase, isConsumable: false });
        } catch {
          // StoreKit will surface an unfinished transaction again on next launch.
        }
        const owned =
          purchase.productId === MONTHLY_PRODUCT_ID || purchase.productId === YEARLY_PRODUCT_ID;
        done({
          ok: owned,
          message: owned
            ? "Prelix Pro is active. The 7-day free trial and renewal terms are the ones shown on this screen."
            : "The App Store updated a purchase that is not Prelix Pro.",
        });
      });
      const failed = IAP.purchaseErrorListener((error) => {
        const cancelled = /cancel/i.test(`${error.code} ${error.message}`);
        done({
          ok: false,
          cancelled,
          message: cancelled
            ? "Purchase canceled. Tracking, invoices, and the tax estimator stay available."
            : error.message || "The App Store could not start the subscription.",
        });
      });
      IAP.requestPurchase({
        type: "subs",
        request: { apple: { sku: productId } },
      }).catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "StoreKit is not available in this preview.";
        done({
          ok: false,
          message: `${message} App Store prices are $14.99/month and $99.99/year, each with a 7-day free trial.`,
        });
      });
    });
  } catch {
    return {
      ok: false,
      message:
        "StoreKit is not available in this preview. On the App Store build, the button starts a 7-day free trial, then bills the price on the button to your Apple ID. You can keep using tracking for free.",
    };
  }
}

export async function restorePurchases(): Promise<{ ok: boolean; productId: string | null; message: string }> {
  if (Platform.OS !== "ios") {
    return { ok: false, productId: null, message: "Restore purchases on the iPhone App Store build." };
  }
  try {
    const IAP = await import("expo-iap");
    await IAP.initConnection();
    await IAP.restorePurchases();
    const purchases = await IAP.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
    const match = purchases.find(
      (purchase) => purchase.productId === MONTHLY_PRODUCT_ID || purchase.productId === YEARLY_PRODUCT_ID,
    );
    if (!match) {
      return {
        ok: false,
        productId: null,
        message: "No active Prelix Pro subscription was found for this Apple ID.",
      };
    }
    return { ok: true, productId: match.productId, message: "Purchases restored. Prelix Pro is active." };
  } catch {
    return {
      ok: false,
      productId: null,
      message: "Restore runs on the App Store build. This preview has no StoreKit connection, and tracking stays available.",
    };
  }
}
