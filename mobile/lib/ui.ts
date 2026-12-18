import { theme } from "./theme";

/** Compatibility tokens for older components that still import COLORS. */
export const COLORS = {
  bg: theme.bg,
  card: theme.card,
  card2: theme.cardAlt,
  panel: theme.bgElevated,
  input: theme.bgElevated,
  text: theme.text,
  muted: theme.muted,
  border: theme.line,
  accent: theme.emerald,
  primary: theme.emerald,
  danger: theme.coral,
  red: theme.coral,
  success: theme.emerald,
  warning: theme.amber,
};

export const SPACING = { xs: 6, sm: 10, md: 14, lg: 18, xl: 24, screenX: 18 } as const;
export const RADIUS = { sm: 10, md: 14, lg: 18, xl: 22 } as const;
export const SHADOW = {
  sm: { shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  md: { shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  card: { shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
};
