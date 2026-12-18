import { useLocalSearchParams } from "expo-router";

import { MileageEditor } from "../../components/editors";

export default function MileageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mileageId = Array.isArray(id) ? id[0] : id;
  return <MileageEditor mileageId={mileageId} />;
}