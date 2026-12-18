import { router } from "expo-router";
import React, { useState } from "react";
import { Alert } from "react-native";

import { Button, Card, Field, Header, Screen } from "../../components/primitives";
import { signup } from "../../lib/auth";
import { usePrelix } from "../../lib/store";

export default function SignupScreen() {
  const { syncNow } = usePrelix();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await signup(email.trim(), password, name.trim());
      await syncNow();
      router.replace("/(tabs)");
    } catch (error) {
      Alert.alert("Couldn't create the account", error instanceof Error ? error.message : "Try again later. The app still works offline.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Header kicker="Optional" title="Create account" subtitle="Used only for cloud backup." />
      <Card>
        <Field label="Name" value={name} onChangeText={setName} />
        <Field label="Email" value={email} onChangeText={setEmail} keyboard="email-address" />
        <Field label="Password" value={password} onChangeText={setPassword} secure />
        <Button label={busy ? "Creating…" : "Create account"} onPress={submit} disabled={busy} />
      </Card>
      <Button label="Back to the app" tone="ghost" onPress={() => router.replace("/(tabs)")} />
    </Screen>
  );
}
