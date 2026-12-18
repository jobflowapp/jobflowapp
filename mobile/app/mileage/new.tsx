import { useLocalSearchParams } from "expo-router";

import { MileageEditor } from "../../components/editors";

export default function NewMileageScreen() {
  const params = useLocalSearchParams<{ jobId?: string }>();
  const jobId = Array.isArray(params.jobId) ? params.jobId[0] : params.jobId;
  return <MileageEditor jobId={jobId} />;
}
