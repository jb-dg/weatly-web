import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase";
import { routeFromPath, routeToPath } from "@/web/constants";
import type { Route } from "@/web/types";
import { consumeAuthRedirect } from "@/web/utils/auth";
import { fetchProfileAvatar } from "@/web/utils/profile";
import { TopNav } from "@/web/components/TopNav";
import { LoadingScreen } from "@/web/components/LoadingScreen";
import { Footer } from "@/web/components/Footer";
import { AuthPage } from "@/web/pages/AuthPage";
import { HomePage } from "@/web/pages/HomePage";
import { PlannerPage } from "@/web/pages/PlannerPage";
import { RecipesPage } from "@/web/pages/RecipesPage";
import { ShoppingListPage } from "@/web/pages/ShoppingListPage";
import { ProfilePage } from "@/web/pages/ProfilePage";

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [route, setRoute] = useState<Route>(() => routeFromPath(location.pathname));
  const [avatarUrl, setAvatarUrl] = useState("");

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setInitializing(false);
    });

    consumeAuthRedirect().finally(() => {
      supabase.auth.getSession().then(({ data: sessionData }) => {
        setSession(sessionData.session);
        setInitializing(false);
      });
    });

    const onPopState = () => setRoute(routeFromPath(location.pathname));
    window.addEventListener("popstate", onPopState);

    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setAvatarUrl("");
      return;
    }

    let cancelled = false;
    fetchProfileAvatar(session.user.id).then((url) => {
      if (!cancelled) setAvatarUrl(url);
    });

    return () => {
      cancelled = true;
    };
  }, [session]);

  const navigate = (nextRoute: Route) => {
    history.pushState(null, "", routeToPath[nextRoute]);
    setRoute(nextRoute);
  };

  if (initializing) {
    return <LoadingScreen label="Initialisation de Weatly" />;
  }

  if (!session) {
    return <AuthPage />;
  }

  return (
    <div className="app-shell">
      <div className="grain-overlay" />
      <TopNav route={route} onNavigate={navigate} session={session} avatarUrl={avatarUrl} />
      <main className="app-main">
        {route === "home" && <HomePage session={session} onNavigate={navigate} />}
        {route === "planner" && <PlannerPage session={session} />}
        {route === "recipes" && <RecipesPage session={session} />}
        {route === "shopping-list" && <ShoppingListPage session={session} />}
        {route === "profile" && <ProfilePage session={session} />}
      </main>
      <Footer />
    </div>
  );
}

export default App;
