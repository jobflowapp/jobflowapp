import { useLocalSearchParams } from "expo-router";

import { ExpenseEditor } from "../../components/editors";

export default function ExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const expenseId = Array.isArray(id) ? id[0] : id;
  return <ExpenseEditor expenseId={expenseId} />;
}
