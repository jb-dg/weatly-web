import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { addDays, format, getISOWeek, startOfWeek } from "date-fns";
import { fr } from "date-fns/locale";

import { defaultDays, loadWeek } from "@/web/utils/planner";
import type { DayPlan, Route } from "@/web/types";

export function HomePage({
  session,
  onNavigate,
}: {
  session: Session;
  onNavigate: (route: Route) => void;
}) {
  const [days, setDays] = useState<DayPlan[]>(defaultDays);
  const weekStart = useMemo(() => startOfWeek(new Date(), { weekStartsOn: 1 }), []);

  useEffect(() => {
    loadWeek(session, weekStart).then((loaded) => {
      if (loaded) setDays(loaded);
    });
  }, [session, weekStart]);

  const total = days.length * 2;
  const filled = days.reduce(
    (sum, day) =>
      sum +
      (day.lunch.recipe.trim() ? 1 : 0) +
      (day.dinner.recipe.trim() ? 1 : 0),
    0,
  );
  const percent = Math.round((filled / total) * 100);

  return (
    <div className="page-grid">
      <section className="page-hero">
        <p className="kicker">Semaine {getISOWeek(weekStart)}</p>
        <h1>
          {format(weekStart, "d MMM", { locale: fr })} au{" "}
          {format(addDays(weekStart, 6), "d MMM", { locale: fr })}
        </h1>
        <p>Bonjour {session.user.email?.split("@")[0] ?? "Chef"}.</p>
      </section>
      <section className="soft-panel progress-panel">
        <div>
          <span className="eyebrow">Semaine en cours</span>
          <h2>{percent}% planifiés</h2>
        </div>
        <strong>{filled}/{total}</strong>
        <div className="progress-track">
          <span style={{ width: `${percent}%` }} />
        </div>
        <button className="text-button" type="button" onClick={() => onNavigate("planner")}>
          Ouvrir mon planning
        </button>
      </section>
      <section className="stat-row">
        <article>
          <strong>{filled}</strong>
          <span>Repas prêts</span>
        </article>
        <article>
          <strong>{total - filled}</strong>
          <span>À planifier</span>
        </article>
        <article>
          <strong>{total}</strong>
          <span>Total</span>
        </article>
      </section>
    </div>
  );
}
