import { useSession } from "@/lib/auth/AuthProvider";
import { ProfilePage } from "@/web/pages/ProfilePage";

export default function ProfileRoute() {
  return <ProfilePage session={useSession()} />;
}
