import { useEffect, useMemo, useRef, useState } from "react";
import { FiCheck } from "react-icons/fi";

import { ErrorBanner, Modal, Spinner } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { MEAL_KEYS } from "@/features/planner/meals";
import {
  currentWeekStart,
  fetchCurrentWeekDays,
  saveRecipeToCurrentWeekSlot,
  weekDayLabels,
  weekRangeLabel,
} from "@/features/planner/quickAdd";
import type { Recipe } from "@/features/recipes/types";
import { useDateLocale } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/useT";
import type { DayPlan, MealKey } from "@/web/types";
import { ConfirmModal } from "@/web/components/ConfirmModal";

const CLOSE_DELAY_MS = 700;

type Slot = { dayIndex: number; meal: MealKey };
const slotId = ({ dayIndex, meal }: Slot) => `${dayIndex}-${meal}`;

/**
 * « Ajouter au planning » depuis une recette (AddRecipeToPlannerModal de l'app) :
 * choisit un jour et un repas de la semaine EN COURS seulement, écrit la recette
 * dans le créneau (`{ recipe, recipeId }`) et demande confirmation avant de
 * remplacer un créneau déjà occupé par autre chose.
 */
export function AddToPlannerModal({
  open,
  recipe,
  userId,
  onClose,
}: {
  open: boolean;
  recipe: Recipe | null;
  userId: string;
  onClose: () => void;
}) {
  const { t } = useT();
  const locale = useDateLocale();
  const [days, setDays] = useState<DayPlan[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [toReplace, setToReplace] = useState<Slot | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const weekStart = useMemo(() => currentWeekStart(), [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const dayMonthFormat = t("common:dateFormats.dayShortMonth");
  const labels = useMemo(() => weekDayLabels(weekStart, locale, dayMonthFormat), [weekStart, locale, dayMonthFormat]);
  const range = weekRangeLabel(weekStart, locale, dayMonthFormat);

  useEffect(() => {
    if (!open) {
      setDays(null);
      setError(null);
      setSaving(null);
      setSaved(null);
      setToReplace(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchCurrentWeekDays(userId)
      .then((result) => {
        if (!cancelled) setDays(result);
      })
      .catch((err) => {
        console.error("fetch current week for quick add", err);
        if (!cancelled) setError(t("recipes:addToPlanner.loadFailed"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, userId, t]);

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  const perform = async ({ dayIndex, meal }: Slot) => {
    if (!recipe) return;
    const id = slotId({ dayIndex, meal });
    setSaving(id);
    setError(null);
    try {
      const next = await saveRecipeToCurrentWeekSlot(userId, dayIndex, meal, recipe);
      setDays(next);
      setSaved(id);
      closeTimer.current = setTimeout(onClose, CLOSE_DELAY_MS);
    } catch (err) {
      console.error("save recipe to planner slot", err);
      setError(t("recipes:addToPlanner.saveFailed"));
    } finally {
      setSaving(null);
    }
  };

  const select = (slot: Slot) => {
    if (!recipe || !days) return;
    const occupant = days[slot.dayIndex]?.[slot.meal]?.recipe?.trim();
    if (occupant && occupant !== recipe.title) {
      setToReplace(slot);
      return;
    }
    void perform(slot);
  };

  const replacing = toReplace && recipe && days ? toReplace : null;

  return (
    <>
      <Modal open={open && !replacing} onClose={onClose} variant="sheet" title={t("recipes:addToPlanner.title")}>
        <p className="rb-hint">
          {t("recipes:addToPlanner.subtitle", { title: recipe?.title ?? t("recipes:view.kicker"), range })}
        </p>
        {error ? <ErrorBanner message={error} /> : null}
        {loading ? (
          <div className="rb-center">
            <Spinner />
          </div>
        ) : days ? (
          <ul className="rb-week">
            {labels.map((label, dayIndex) => (
              <li key={label.day} className="rb-week__day">
                <span className="rb-week__label">
                  <strong>{label.dayName}</strong>
                  <span>{label.dateLabel}</span>
                </span>
                <span className="rb-week__meals">
                  {MEAL_KEYS.map((meal) => {
                    const id = slotId({ dayIndex, meal });
                    const occupant = days[dayIndex]?.[meal]?.recipe?.trim();
                    return (
                      <button
                        key={meal}
                        type="button"
                        className={cx("rb-slot", occupant && "is-filled")}
                        disabled={saving === id || !!saved}
                        aria-label={`${label.dayName}, ${t(`common:meals.${meal}`)}, ${occupant || t("recipes:addToPlanner.free")}`}
                        onClick={() => select({ dayIndex, meal })}
                      >
                        <span className="rb-slot__meal">{t(`common:meals.${meal}`)}</span>
                        {saving === id ? (
                          <Spinner decorative size="sm" />
                        ) : saved === id ? (
                          <FiCheck aria-hidden="true" />
                        ) : (
                          <span className="rb-slot__occupant">{occupant || t("recipes:addToPlanner.free")}</span>
                        )}
                      </button>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </Modal>
      {replacing && recipe && days ? (
        <ConfirmModal
          title={t("recipes:addToPlanner.replaceTitle")}
          message={t("recipes:addToPlanner.replaceMessage", {
            occupant: days[replacing.dayIndex]?.[replacing.meal]?.recipe?.trim() ?? "",
            meal: t(`common:meals.${replacing.meal}`),
            day: labels[replacing.dayIndex]?.dayName ?? "",
            title: recipe.title,
          })}
          confirmLabel={t("common:actions.replace")}
          danger
          onCancel={() => setToReplace(null)}
          onConfirm={() => {
            const slot = replacing;
            setToReplace(null);
            void perform(slot);
          }}
        />
      ) : null}
    </>
  );
}
