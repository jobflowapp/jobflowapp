import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";

import { HapticTab } from "../../components/haptic-tab";
import { theme } from "../../lib/theme";

function icon(name: keyof typeof Ionicons.glyphMap) {
  return ({ color, size }: { color: string; size: number }) => <Ionicons name={name} size={size} color={color} />;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: theme.bg,
          borderTopColor: theme.line,
          paddingTop: 4,
        },
        tabBarActiveTintColor: theme.emerald,
        tabBarInactiveTintColor: theme.muted,
        tabBarLabelStyle: { fontWeight: "700", fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: icon("grid-outline") }} />
      <Tabs.Screen name="jobs" options={{ title: "Jobs", tabBarIcon: icon("briefcase-outline") }} />
      <Tabs.Screen name="invoices" options={{ title: "Due", tabBarIcon: icon("document-text-outline") }} />
      <Tabs.Screen name="tax" options={{ title: "Tax", tabBarIcon: icon("pie-chart-outline") }} />
      <Tabs.Screen name="advisor" options={{ title: "AI", tabBarIcon: icon("sparkles-outline") }} />
    </Tabs>
  );
}
