import { router } from "expo-router";
import React, { useState } from "react";
import { Alert, StyleSheet, Text } from "react-native";

import { Button, Card, Field, Header, Screen } from "../../components/primitives";
import { login } from "../../lib/auth";
import { usePrelix } from "../../lib/store";
import { theme } from "../../lib/theme";

export default function LoginScreen() {
  const { syncNow } = usePrelix();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await login(email.trim(), password);
      const message = await syncNow();
      Alert.alert("Signed in", message);
      router.replace("/(tabs)");
    } catch (error) {
      Alert.alert("Couldn't sign in", error instanceof Error ? error.message : "Check the email and password. Your phone copy is unchanged.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Header kicker="Optional" title="Cloud sign in" subtitle="Prelix works without an account. Sign in only to back up to the server." />
      <Card>
        <Field label="Email" value={email} onChangeText={setEmail} keyboard="email-address" placeholder="you@email.com" />
        <Field label="Password" value={password} onChangeText={setPassword} placeholder="Password" secure />
        <Button label={busy ? "Signing in…" : "Sign in"} onPress={submit} disabled={busy} />
        <Button label="Create account" tone="ghost" onPress={() => router.push("/(auth)/signup")} />
      </Card>
      <Text style={styles.note}>If the server is cold, stay on this iPhone. Nothing here blocks the rest of the app.</Text>
      <Button label="Continue on this iPhone" tone="ghost" onPress={() => router.replace("/(tabs)")} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { color: theme.secondary, fontSize: 14, lineHeight: 20 },
});
