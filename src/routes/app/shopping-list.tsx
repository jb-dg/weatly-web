import { useSession } from "@/lib/auth/AuthProvider";
import { ShoppingListPage } from "@/web/pages/ShoppingListPage";

export default function ShoppingListRoute() {
  return <ShoppingListPage session={useSession()} />;
}
