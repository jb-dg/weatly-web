import { useSession } from "@/lib/auth/AuthProvider";
import { PlannerPage } from "@/web/pages/PlannerPage";

export default function PlannerRoute() {
  return <PlannerPage session={useSession()} />;
}
