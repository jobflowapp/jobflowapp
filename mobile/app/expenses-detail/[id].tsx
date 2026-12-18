import { Redirect, useLocalSearchParams } from "expo-router";

export default function ExpenseDetailRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const expenseId = Array.isArray(id) ? id[0] : id;
  if (!expenseId) return <Redirect href="/(tabs)/tax" />;
  return <Redirect href={{ pathname: "/expense/[id]", params: { id: expenseId } }} />;
}
