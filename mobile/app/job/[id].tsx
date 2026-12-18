import { useLocalSearchParams } from "expo-router";

import { JobEditor } from "../../components/editors";

export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const jobId = Array.isArray(id) ? id[0] : id;
  return <JobEditor jobId={jobId} />;
}
