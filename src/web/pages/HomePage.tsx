import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { differenceInCalendarDays, format, getISOWeek, startOfWeek } from "date-fns";
import { fr } from "date-fns/locale";
import { FiBookOpen } from "react-icons/fi";

import { fetchHouseholdScope } from "@/lib/households";
import { supabase } from "@/lib/supabase";
import { mapRecipe, type Recipe } from "@/features/recipes/types";
import { RECIPE_SELECT } from "@/web/constants";
import { defaultDays, loadWeek, saveWeek } from "@/web/utils/planner";
import type { DayPlan, MealKey, Route } from "@/web/types";
import { MealSlot } from "@/web/components/MealSlot";
import { LoadingCard } from "@/web/components/LoadingCard";

const RECENT_RECIPES_LIMIT = 10;

export function HomePage({
  session,
  onNavigate,
}: {
  session: Session;
  onNavigate: (route: Route) => void;
}) {
  const [days, setDays] = useState<DayPlan[]>(defaultDays);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [recentRecipes, setRecentRecipes] = useState<Recipe[]>([]);
  const [recipesLoading, setRecipesLoading] = useState(true);
  const weekStart = useMemo(() => startOfWeek(new Date(), { weekStartsOn: 1 }), []);

  useEffect(() => {
    loadWeek(session, weekStart).then((loaded) => {
      if (loaded) setDays(loaded);
    });
  }, [session, weekStart]);

  useEffect(() => {
    let cancelled = false;
    setRecipesLoading(true);
    (async () => {
      try {
        const scope = await fetchHouseholdScope(session.user.id);
        const { data, error } = await supabase
          .from("recipes")
          .select(RECIPE_SELECT)
          .eq(scope.filterColumn, scope.filterValue)
          .order("created_at", { ascending: false })
          .limit(RECENT_RECIPES_LIMIT);
        if (error) throw error;
        if (!cancelled) setRecentRecipes((data ?? []).map(mapRecipe));
      } catch (error) {
        console.error("load recent recipes", error);
      } finally {
        if (!cancelled) setRecipesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session.user.id]);

  const todayIndex = useMemo(
    () => Math.min(Math.max(differenceInCalendarDays(new Date(), weekStart), 0), 6),
    [weekStart],
  );
  const today = days[todayIndex];

  const total = days.length * 2;
  const filled = days.reduce(
    (sum, day) =>
      sum +
      (day.lunch.recipe.trim() ? 1 : 0) +
      (day.dinner.recipe.trim() ? 1 : 0),
    0,
  );
  const percent = Math.round((filled / total) * 100);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const persistToday = useCallback(
    async (nextDays: DayPlan[]) => {
      setSaving(true);
      setMessage("");
      try {
        await saveWeek(session, weekStart, nextDays);
        setMessage("Menu du jour sauvegardé.");
      } catch (error) {
        console.error(error);
        setMessage("Impossible de sauvegarder le menu du jour.");
      } finally {
        setSaving(false);
      }
    },
    [session, weekStart],
  );

  const updateTodayMeal = (meal: MealKey, recipe: string) => {
    setDays((current) => {
      const next = current.map((day, index) =>
        index === todayIndex ? { ...day, [meal]: { recipe } } : day,
      );
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void persistToday(next);
      }, 900);
      return next;
    });
  };

  return (
    <div className="page-stack">
      <section className="page-hero">
        <h1>Bonjour {session.user.email?.split("@")[0] ?? "Chef"}.</h1>
      </section>

      <div className="home-stats-row">
        <article className="date-card">
          <span className="eyebrow">{today.label}</span>
          <strong>{format(new Date(), "d MMM", { locale: fr })}</strong>
          <span>Semaine {getISOWeek(weekStart)}</span>
        </article>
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
        <article className="soft-panel stat-card">
          <div>
            <strong>{filled}</strong>
            <span>Repas prêts</span>
          </div>
          <div>
            <strong>{total - filled}</strong>
            <span>À planifier</span>
          </div>
        </article>
      </div>

      <section className="today-menu">
        <div className="section-header">
          <div>
            <p className="kicker">Aujourd'hui</p>
            <h2>Menu du jour</h2>
          </div>
        </div>
        {saving ? <p className="status-line">Sauvegarde...</p> : message ? <p className="status-line">{message}</p> : null}
        <article className="day-row">
          <div className="day-badge">
            <strong>{today.label.slice(0, 3)}</strong>
            <span>{format(new Date(), "d MMM", { locale: fr })}</span>
          </div>
          <div className="meal-card">
            <MealSlot
              label="Déjeuner"
              tone="light"
              value={today.lunch.recipe}
              onChange={(value) => updateTodayMeal("lunch", value)}
            />
            <MealSlot
              label="Dîner"
              tone="warm"
              value={today.dinner.recipe}
              onChange={(value) => updateTodayMeal("dinner", value)}
            />
          </div>
        </article>
      </section>

      <section className="recipe-slider-section">
        <div className="section-header">
          <div>
            <p className="kicker">Carnet</p>
            <h2>Dernières recettes ajoutées</h2>
          </div>
          <button className="text-button" type="button" onClick={() => onNavigate("recipes")}>
            Voir toutes les recettes
          </button>
        </div>
        {recipesLoading ? <LoadingCard /> : null}
        {!recipesLoading && !recentRecipes.length ? (
          <p className="muted-line">Aucune recette pour le moment.</p>
        ) : null}
        {recentRecipes.length ? (
          <div className="recipe-slider">
            {recentRecipes.map((recipe) => (
              <button
                key={recipe.id}
                type="button"
                className="recipe-card recipe-card-button recipe-slider-item"
                onClick={() => onNavigate("recipes")}
              >
                <div className="recipe-cover">
                  {recipe.coverImageUrl ? <img src={recipe.coverImageUrl} alt="" /> : <FiBookOpen />}
                </div>
                <div>
                  <span className="eyebrow">{recipe.difficulty}</span>
                  <h2>{recipe.title}</h2>
                </div>
                <div className="chip-row">
                  <span>{recipe.servings} pers.</span>
                  {recipe.duration ? <span>{recipe.duration}</span> : null}
                </div>
              </button>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
