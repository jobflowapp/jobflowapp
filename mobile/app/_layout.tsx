import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React from "react";

import { PrelixProvider } from "../lib/store";
import { theme } from "../lib/theme";

export default function RootLayout() {
  return (
    <PrelixProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.bg },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="paywall" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
      </Stack>
    </PrelixProvider>
  );
}
