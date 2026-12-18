import { useLocalSearchParams } from "expo-router";

import { InvoiceEditor } from "../../components/editors";

export default function InvoiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const invoiceId = Array.isArray(id) ? id[0] : id;
  return <InvoiceEditor invoiceId={invoiceId} />;
}
