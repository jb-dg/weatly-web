import { addDays, format } from "date-fns";
import { Link } from "react-router";
import { FiBook, FiChevronRight, FiMoon, FiSun } from "react-icons/fi";

import { ProgressRing } from "@/components/ui";
import { MEAL_KEYS, isFilled } from "@/features/planner/meals";
import { useDateLocale } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/useT";
import type { DayPlan, MealKey } from "@/web/types";

const ICONS = { lunch: FiSun, dinner: FiMoon } as const;

/**
 * Semaine en cours, en lecture (WeekPlanCard de l'app) : avancement de la
 * semaine, repas d'aujourd'hui (une recette liée ouvre la recette) et un seul
 * lien d'action, vers le prochain créneau libre quand il y en a un.
 */
export function WeekPlanCard({
  weekStart,
  todayIndex,
  today,
  loading,
  error,
  onRetry,
  progress,
  missingMeals,
  nextMissing,
}: {
  weekStart: Date;
  todayIndex: number;
  today: DayPlan | undefined;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  progress: { filled: number; total: number; percent: number };
  missingMeals: number;
  nextMissing: { dayIndex: number; meal: MealKey } | null;
}) {
  const { t } = useT();
  const locale = useDateLocale();
  const todayDate = addDays(weekStart, todayIndex);
  const todayRaw = format(todayDate, t("common:dateFormats.weekdayDayMonth"), { locale });
  const todayLabel = todayRaw.charAt(0).toUpperCase() + todayRaw.slice(1);

  const title = loading
    ? t("home:week.computing")
    : error
      ? t("home:week.loadError")
      : missingMeals > 0
        ? t("home:week.missingMeals", { count: missingMeals })
        : t("home:week.complete");

  const plannerTarget = nextMissing
    ? `/planner?date=${format(addDays(weekStart, nextMissing.dayIndex), "yyyy-MM-dd")}&meal=${nextMissing.meal}`
    : "/planner";

  return (
    <section className="hm-card hm-week" aria-labelledby="hm-week-title">
      <div className="hm-week__head">
        <div>
          <p className="hm-eyebrow">{t("home:week.label")}</p>
          <h2 id="hm-week-title" className="hm-week__title" aria-live="polite">
            {title}
          </h2>
          {error ? (
            <button type="button" className="hm-link" onClick={onRetry}>
              {t("common:actions.retry")}
            </button>
          ) : null}
        </div>
        <ProgressRing
          size={88}
          strokeWidth={8}
          value={loading || error ? 0 : progress.filled}
          max={progress.total}
          label={t("home:week.label")}
          valueText={t("home:week.progressLabel", {
            count: loading || error ? 0 : progress.filled,
            total: progress.total,
          })}
        >
          <span className="hm-week__percent" aria-hidden="true">
            {loading || error ? 0 : progress.percent}%
          </span>
        </ProgressRing>
      </div>

      <hr className="hm-divider" />

      <div className="hm-week__today">
        <p className="hm-eyebrow">{t("home:week.today")}</p>
        <p className="hm-week__date">{todayLabel}</p>
      </div>

      <ul className="hm-meals">
        {MEAL_KEYS.map((key) => {
          const meal = today?.[key];
          const filled = !loading && !!meal && isFilled(meal);
          const linked = filled && !!meal?.recipeId;
          const Icon = ICONS[key];
          const inner = (
            <>
              <span className={`hm-meals__icon hm-meals__icon--${key}`} aria-hidden="true">
                <Icon />
              </span>
              <span className="hm-meals__text">
                <span className="hm-meals__label">{t(`common:meals.${key}`)}</span>
                <span className={`hm-meals__value ${filled ? "" : "is-empty"}`}>
                  {loading ? "…" : filled ? meal?.recipe : t("home:week.notPlanned")}
                </span>
              </span>
              {linked ? (
                <>
                  <FiBook aria-hidden="true" />
                  <FiChevronRight aria-hidden="true" />
                </>
              ) : filled ? (
                <span className="hm-meals__note">{t("common:meals.note")}</span>
              ) : null}
            </>
          );
          return (
            <li key={key}>
              {linked ? (
                <Link
                  className="hm-meals__row hm-meals__row--link"
                  to={`/recipes/${meal?.recipeId}`}
                  aria-label={t("home:week.openRecipe", { title: meal?.recipe ?? "" })}
                >
                  {inner}
                </Link>
              ) : (
                <div className="hm-meals__row">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>

      <Link className="hm-link" to={plannerTarget}>
        {!error && missingMeals > 0 ? t("home:week.planNext") : t("home:week.seePlanner")}
      </Link>
    </section>
  );
}
