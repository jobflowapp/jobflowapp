import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { Button, Card, Screen, tap } from "../components/primitives";
import {
  PRIVACY_URL,
  TERMS_URL,
  fallbackOffers,
  loadOffers,
  purchasePlan,
  restorePurchases,
  type PlanOffer,
} from "../lib/iap";
import { usePrelix } from "../lib/store";
import { theme } from "../lib/theme";

export default function PaywallScreen() {
  const { books, setSubscription } = usePrelix();
  const [offers, setOffers] = useState<PlanOffer[]>(fallbackOffers);
  const [selected, setSelected] = useState<PlanOffer>(fallbackOffers()[0]);
  const [storeReady, setStoreReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadOffers().then((result) => {
      if (cancelled) return;
      setOffers(result.offers);
      setSelected(result.offers[0]);
      setStoreReady(result.storeReady);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const plan = offers.find((offer) => offer.id === selected.id) ?? selected;

  async function subscribe() {
    setBusy(true);
    const result = await purchasePlan(plan.productId);
    setBusy(false);
    if (result.ok) {
      setSubscription(plan.productId);
      tap("success");
      Alert.alert("You're in", result.message);
      return;
    }
    Alert.alert(result.cancelled ? "Canceled" : "Subscription", result.message);
  }

  async function restore() {
    setBusy(true);
    const result = await restorePurchases();
    setBusy(false);
    if (result.ok && result.productId) setSubscription(result.productId);
    Alert.alert("Restore purchases", result.message);
  }

  return (
    <Screen>
      <Text style={styles.kicker}>Prelix Pro</Text>
      <Text style={styles.title}>Know what's left. Keep more of the job.</Text>
      <Text style={styles.body}>
        Core tracking, invoices, mileage, and the tax estimator stay available without subscribing
        {books.subscription.isPro ? ". Prelix Pro is active on this phone." : "."}
      </Text>

      {offers.map((offer) => {
        const on = offer.id === plan.id;
        return (
          <Pressable
            key={offer.id}
            onPress={() => {
              tap("select");
              setSelected(offer);
            }}
            style={[styles.plan, on && styles.planOn]}
            accessibilityRole="button"
            accessibilityLabel={`${offer.title}. ${offer.trialSentence}`}
          >
            <View style={styles.planTop}>
              <Text style={styles.planTitle}>{offer.title}</Text>
              {offer.badge ? <Text style={styles.badge}>{offer.badge}</Text> : null}
            </View>
            <Text style={styles.price}>
              {offer.priceLabel}
              <Text style={styles.period}>/{offer.period}</Text>
            </Text>
            {offer.compare ? <Text style={styles.compare}>{offer.compare}</Text> : null}
            <Text style={styles.trial}>{offer.trialSentence}</Text>
          </Pressable>
        );
      })}

      <Button label={busy ? "Contacting the App Store…" : plan.cta} onPress={subscribe} disabled={busy} />

      <View style={styles.disclosure}>
        <Text style={styles.disclosureText}>{plan.disclosure}</Text>
      </View>

      <Button label="Restore Purchases" tone="ghost" onPress={restore} disabled={busy} />

      <View style={styles.links}>
        <Text style={styles.link} onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)}>
          Terms of Use
        </Text>
        <Text style={styles.dot}>·</Text>
        <Text style={styles.link} onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}>
          Privacy Policy
        </Text>
      </View>
      <Text style={styles.meta}>
        {storeReady
          ? "Prices above are from the App Store when a product is available. The trial is 7 days."
          : "Showing App Store prices of $14.99/month and $99.99/year. StoreKit connects on the iOS App Store build."}
      </Text>
      <Card>
        <Text style={styles.body}>Product IDs for App Store Connect: prelix_pro_monthly and prelix_pro_yearly. Both are auto-renewable with a 7-day free trial.</Text>
      </Card>
      <Button label="Not now — keep tracking for free" tone="ghost" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  kicker: { color: theme.emerald, fontWeight: "800", letterSpacing: 1.2, textTransform: "uppercase", fontSize: 12 },
  title: { color: theme.text, fontSize: 32, fontWeight: "800", letterSpacing: -0.8 },
  body: { color: theme.secondary, fontSize: 15, lineHeight: 21 },
  plan: {
    backgroundColor: theme.card,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: theme.line,
    padding: 16,
    gap: 4,
  },
  planOn: { borderColor: theme.emerald, backgroundColor: "#102117" },
  planTop: { flexDirection: "row", justifyContent: "space-between", gap: 8, alignItems: "center" },
  planTitle: { color: theme.text, fontSize: 18, fontWeight: "800", flex: 1 },
  badge: { color: "#062116", backgroundColor: theme.amber, fontWeight: "800", fontSize: 11, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
  price: { color: theme.text, fontSize: 28, fontWeight: "800", fontVariant: ["tabular-nums"] },
  period: { fontSize: 16, color: theme.secondary, fontWeight: "700" },
  compare: { color: theme.amber, fontWeight: "800" },
  trial: { color: theme.text, fontSize: 15, lineHeight: 21, fontWeight: "700", marginTop: 6 },
  disclosure: {
    backgroundColor: theme.paper,
    borderRadius: 18,
    padding: 16,
  },
  disclosureText: { color: theme.paperInk, fontSize: 15, lineHeight: 22, fontWeight: "700" },
  links: { flexDirection: "row", justifyContent: "center", gap: 8, alignItems: "center" },
  link: { color: theme.blue, fontSize: 16, fontWeight: "800", textDecorationLine: "underline" },
  dot: { color: theme.muted },
  meta: { color: theme.secondary, fontSize: 13, lineHeight: 18, textAlign: "center" },
});
