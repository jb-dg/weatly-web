import type { Session } from "@supabase/supabase-js";
import { Link } from "react-router";
import { Trans } from "react-i18next";
import { FiBookOpen } from "react-icons/fi";

import { difficultyLabel } from "@/lib/i18n/labels";
import { useT } from "@/lib/i18n/useT";
import { LoadingCard } from "@/web/components/LoadingCard";
import { DESKTOP_QUERY, useMediaQuery } from "@/web/hooks/useMediaQuery";
import { usePseudo } from "@/web/hooks/usePseudo";
import { ShoppingSummaryCard } from "./ShoppingSummaryCard";
import { useHomeData } from "./useHomeData";
import { WeekPlanCard } from "./WeekPlanCard";

import "./home.css";

export function HomePage({ session }: { session: Session }) {
  const { t } = useT();
  const home = useHomeData(session);
  // Ordinateur : 3 colonnes × 3 lignes, sans défilement ; en dessous, le carrousel de l'app (10 recettes).
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const recipes = desktop ? home.recentRecipes.slice(0, 9) : home.recentRecipes;

  // Le prénom est le pseudo du profil (comme l'app), « Chef » à défaut : jamais le début de l'e-mail.
  const { pseudo, loaded } = usePseudo(session.user.id);
  const name = pseudo || t("home:header.defaultName");

  return (
    <div className="page-stack hm-page">
      <section className="page-hero hm-hero">
        <h1>
          {loaded ? (
            <Trans t={t} i18nKey="home:header.greeting" values={{ name }} components={{ name: <span /> }} />
          ) : (
            // Le temps de lire le profil : pas de « Chef » qui clignote avant le pseudo.
            <span className="sr-only">{t("common:loading")}</span>
          )}
        </h1>
      </section>

      <div className="hm-grid">
        <WeekPlanCard
          weekStart={home.weekStart}
          todayIndex={home.todayIndex}
          today={home.today}
          loading={home.weekLoading}
          error={home.weekError}
          onRetry={home.retryWeek}
          progress={home.progress}
          missingMeals={home.missingMeals}
          nextMissing={home.nextMissing}
        />
        <ShoppingSummaryCard remaining={home.shoppingRemaining} loading={home.shoppingLoading} />
      </div>

      <section className="recipe-slider-section">
        <div className="section-header">
          <div>
            <p className="kicker">{t("web:home.notebookKicker")}</p>
            <h2>{t("home:recentRecipes.title")}</h2>
          </div>
          <Link className="text-button" to="/recipes">
            {t("home:recentRecipes.seeAll")}
          </Link>
        </div>
        {home.recipesLoading ? <LoadingCard /> : null}
        {!home.recipesLoading && !home.recentRecipes.length ? (
          <p className="muted-line">{t("home:recentRecipes.empty")}</p>
        ) : null}
        {home.recentRecipes.length ? (
          <div className="recipe-slider">
            {recipes.map((recipe) => (
              <Link
                key={recipe.id}
                to={`/recipes/${recipe.id}`}
                className="recipe-card recipe-card-button recipe-slider-item"
              >
                <div className="recipe-cover">
                  {recipe.coverImageUrl ? <img src={recipe.coverImageUrl} alt="" /> : <FiBookOpen />}
                </div>
                <div>
                  <span className="eyebrow">{difficultyLabel(t, recipe.difficulty)}</span>
                  <h2>{recipe.title}</h2>
                </div>
                <div className="chip-row">
                  <span>{t("recipes:card.servings", { count: recipe.servings })}</span>
                  {recipe.duration ? <span>{recipe.duration}</span> : null}
                </div>
              </Link>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
