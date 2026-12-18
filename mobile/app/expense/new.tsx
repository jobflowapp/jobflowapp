import { useLocalSearchParams } from "expo-router";

import { ExpenseEditor } from "../../components/editors";
import type { ExpenseCategory } from "../../lib/models";

export default function NewExpenseScreen() {
  const params = useLocalSearchParams<{ category?: string }>();
  const raw = Array.isArray(params.category) ? params.category[0] : params.category;
  return <ExpenseEditor preset={raw as ExpenseCategory | undefined} />;
}
