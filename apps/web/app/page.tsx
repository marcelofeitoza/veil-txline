import { getPublicConfig } from "@veil/api/config";

import { VeilExperience } from "../components/veil-experience";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return <VeilExperience config={getPublicConfig()} />;
}
