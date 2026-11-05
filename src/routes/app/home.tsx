import { useSession } from "@/lib/auth/AuthProvider";
import { HomePage } from "@/web/pages/HomePage";

export default function HomeRoute() {
  return <HomePage session={useSession()} />;
}
