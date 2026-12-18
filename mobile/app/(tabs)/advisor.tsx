import React, { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Card, Header, Screen, tap } from "../../components/primitives";
import { STARTER_PROMPTS, answerQuestion, askCloudAdvisor } from "../../lib/advisor";
import { usePrelix } from "../../lib/store";
import { TAX_DISCLAIMER } from "../../lib/tax";
import { theme } from "../../lib/theme";

export default function AdvisorScreen() {
  const { books, snapshot } = usePrelix();
  const [question, setQuestion] = useState<string>(STARTER_PROMPTS[0]);
  const [answer, setAnswer] = useState("");
  const [source, setSource] = useState<"device" | "cloud" | "">("");
  const [busy, setBusy] = useState(false);

  async function ask(prompt: string) {
    const text = prompt.trim();
    if (!text) return;
    tap("select");
    setQuestion(text);
    setBusy(true);
    const local = answerQuestion(text, snapshot, books);
    setAnswer(local);
    setSource("device");
    const cloud = await askCloudAdvisor(text, snapshot, books);
    if (cloud) {
      setAnswer(cloud);
      setSource("cloud");
    }
    setBusy(false);
  }

  return (
    <Screen>
      <Header
        kicker="Prelix AI"
        title="Tax break advisor"
        subtitle="Answers use the income, expenses, mileage, invoices, and tax estimate on this phone."
      />
      <View style={styles.prompts}>
        {STARTER_PROMPTS.map((prompt) => (
          <Pressable key={prompt} onPress={() => ask(prompt)} style={styles.prompt}>
            <Text style={styles.promptText}>{prompt}</Text>
          </Pressable>
        ))}
      </View>
      <Card>
        <TextInput
          value={question}
          onChangeText={setQuestion}
          placeholder="Ask about a write-off, a bid, or quarterly tax"
          placeholderTextColor={theme.muted}
          multiline
          style={styles.input}
        />
        <Pressable onPress={() => ask(question)} style={styles.ask}>
          {busy ? <ActivityIndicator color="#062116" /> : <Text style={styles.askText}>Ask Prelix</Text>}
        </Pressable>
      </Card>
      {answer ? (
        <Card>
          <Text style={styles.source}>{source === "cloud" ? "Prelix cloud advisor" : "On-device advisor · works offline"}</Text>
          <Text style={styles.answer}>{answer}</Text>
        </Card>
      ) : (
        <Card>
          <Text style={styles.answer}>
            Try “How much should I set aside for taxes right now?” Prelix will use your {snapshot.gross.ytd > 0 ? "real totals" : "books"} and still answer if the server is down.
          </Text>
        </Card>
      )}
      <Text style={styles.disclaimer}>{TAX_DISCLAIMER}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  prompts: { gap: 8 },
  prompt: {
    backgroundColor: theme.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  promptText: { color: theme.text, fontWeight: "700", fontSize: 15, lineHeight: 20 },
  input: { color: theme.text, fontSize: 16, minHeight: 72, textAlignVertical: "top" },
  ask: { backgroundColor: theme.emerald, borderRadius: 14, minHeight: 48, alignItems: "center", justifyContent: "center" },
  askText: { color: "#062116", fontWeight: "800", fontSize: 16 },
  source: { color: theme.emerald, fontSize: 12, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" },
  answer: { color: theme.text, fontSize: 16, lineHeight: 24 },
  disclaimer: { color: theme.amber, fontWeight: "700", fontSize: 13, lineHeight: 19 },
});
