import { useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  addDays,
  addMonths,
  format,
  isSameWeek,
  isValid,
  parse,
  startOfMonth,
} from "date-fns";
import { useSearchParams } from "react-router";

import { Button, ErrorBanner, Skeleton } from "@/components/ui";
import { useAutoSave } from "@/features/planner/hooks/useAutoSave";
import { usePlannerData } from "@/features/planner/hooks/usePlannerData";
import { usePlannerRealtime } from "@/features/planner/hooks/usePlannerRealtime";
import { useWeekNavigation } from "@/features/planner/hooks/useWeekNavigation";
import {
  confirmedMeal,
  linkedMeal,
  noteMeal,
  plannedRecipeIds,
  recipeMeal,
  removedMeal,
  typedNoteMeal,
  unlinkedMeal,
  updateMealAt,
  weekProgress,
} from "@/features/planner/meals";
import { addWeekToShoppingList } from "@/features/shoppingList/fromPlanner";
import type { Recipe } from "@/features/recipes/types";
import { useDateLocale } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/useT";
import { MemberAvatarStack } from "@/web/components/MemberAvatars";
import { useHouseholdMembers } from "@/web/hooks/useHouseholdMembers";
import {
  DESKTOP_QUERY,
  useMediaQuery,
  WIDE_QUERY,
} from "@/web/hooks/useMediaQuery";
import type { Meal, MealKey } from "@/web/types";
import { DayStrip, FocusView, WeekList } from "./DayViews";
import type { MealHandlers, ViewMode } from "./handlers";
import { MealPicker } from "./MealPicker";
import { PlannerHeader } from "./PlannerHeader";
import { RecipePanel } from "./RecipePanel";
import { useRecipes } from "./useRecipes";
import { WeekGrid } from "./WeekGrid";
import { WeekPicker } from "./WeekPicker";

import "./planner.css";

const TOAST_MS = 3000;

export function PlannerPage({ session }: { session: Session }) {
  const { t } = useT();
  const locale = useDateLocale();
  const [searchParams] = useSearchParams();

  const nav = useWeekNavigation();
  const { selectedDate, setSelectedDate, referenceDate } = nav;

  // Arrivée depuis l'accueil (« Planifier le prochain repas ») : ouvre le jour voulu.
  // On réagit au paramètre lui-même, pas au seul montage.
  const targetDateParam = searchParams.get("date");
  useEffect(() => {
    if (!targetDateParam) return;
    const parsed = parse(targetDateParam, "yyyy-MM-dd", new Date());
    if (isValid(parsed)) setSelectedDate(parsed);
  }, [targetDateParam, setSelectedDate]);

  // Données, enregistrement automatique et temps réel (un seul état partagé).
  const data = usePlannerData(session, referenceDate);
  const {
    days,
    setDays,
    applyRemoteDays,
    status,
    editable,
    refresh,
    syncedRef,
    missedRemoteRef,
    expectedEchoesRef,
  } = data;
  const sync = useMemo(
    () => ({ syncedRef, missedRemoteRef, expectedEchoesRef, refresh }),
    [syncedRef, missedRemoteRef, expectedEchoesRef, refresh],
  );
  const autosave = useAutoSave(session, referenceDate, sync);
  const { save, saveStatus, hasLocalChangesRef } = autosave;
  usePlannerRealtime(
    session,
    referenceDate,
    applyRemoteDays,
    hasLocalChangesRef,
    sync,
  );

  const { recipes, recipesLoading, recipesError } = useRecipes(session);
  const { members } = useHouseholdMembers(session);

  // Fermer l'onglet avec des modifications non envoyées demande confirmation
  // (message du navigateur, pas de texte du site).
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasLocalChangesRef.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasLocalChangesRef]);

  // ---- état de l'interface ----
  // Ordinateur : semaine en grille et panneau de recettes (plus de bascule Jour / Semaine).
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const wide = useMediaQuery(WIDE_QUERY);
  const [viewMode, setViewMode] = useState<ViewMode>("focus");
  const [weekPickerOpen, setWeekPickerOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<{
    dayIndex: number;
    meal: MealKey;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );
  const showToast = (message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  };

  const progress = useMemo(() => weekProgress(days), [days]);
  const prioritizedIds = useMemo(() => plannedRecipeIds(days), [days]);

  // Chaque modification calcule la semaine suivante tout de suite et enregistre
  // exactement celle-là (le rendu courant n'a que l'ancienne).
  const updateMeal = (
    dayIndex: number,
    meal: MealKey,
    next: (current: Meal) => Meal,
  ) => {
    if (!editable) return;
    const nextDays = updateMealAt(days, dayIndex, meal, next);
    setDays(nextDays);
    save(nextDays);
  };

  const handlers: MealHandlers = {
    onAdd: (dayIndex, meal) => setPickerTarget({ dayIndex, meal }),
    onSaveNote: (dayIndex, meal, text) =>
      updateMeal(dayIndex, meal, (current) => noteMeal(current, text)),
    onRemove: (dayIndex, meal) => updateMeal(dayIndex, meal, removedMeal),
    onConfirm: (dayIndex, meal) => updateMeal(dayIndex, meal, confirmedMeal),
    onUnlink: (dayIndex, meal) => updateMeal(dayIndex, meal, unlinkedMeal),
    onLink: (dayIndex, meal, recipeId, title) =>
      updateMeal(dayIndex, meal, (current) =>
        linkedMeal(current, recipeId, title),
      ),
    onDropRecipe: (dayIndex, meal, recipe) => {
      updateMeal(dayIndex, meal, () => recipeMeal(recipe));
      setPickerTarget(null);
    },
    onMove: (from, to) => {
      if (!editable || (from.dayIndex === to.dayIndex && from.meal === to.meal))
        return;
      const a = days[from.dayIndex]?.[from.meal];
      const b = days[to.dayIndex]?.[to.meal];
      if (!a || !b) return;
      const nextDays = updateMealAt(
        updateMealAt(days, from.dayIndex, from.meal, () => b),
        to.dayIndex,
        to.meal,
        () => a,
      );
      setDays(nextDays);
      save(nextDays);
    },
  };

  const [addingToShopping, setAddingToShopping] = useState(false);
  const addWeekToShopping = async () => {
    if (addingToShopping) return;
    setAddingToShopping(true);
    try {
      const result = await addWeekToShoppingList(session.user.id, days);
      showToast(
        result.status === "none"
          ? t("shopping:toasts.noLinkedMeals")
          : result.status === "already"
            ? t("shopping:toasts.alreadyAll")
            : t("shopping:toasts.addedFromWeek", { count: result.count }),
      );
    } catch (error) {
      console.error("add week to shopping list", error);
      showToast(t("shopping:errors.generateFailed"));
    } finally {
      setAddingToShopping(false);
    }
  };

  const closePicker = () => setPickerTarget(null);

  // Clavier (ordinateur) : ← → change de semaine, Échap libère la case choisie.
  const navigateWeek = nav.handleNavigate;
  useEffect(() => {
    if (!desktop) return;
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      const element = event.target instanceof HTMLElement ? event.target : null;
      if (
        element?.closest(
          "input, textarea, select, [contenteditable], [role='dialog'], [role='alertdialog']",
        )
      )
        return;
      if (event.key === "ArrowLeft") navigateWeek("prev");
      else if (event.key === "ArrowRight") navigateWeek("next");
      else if (event.key === "Escape") setPickerTarget(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [desktop, navigateWeek]);

  const handleSelectRecipe = (recipe: Recipe) => {
    if (!pickerTarget) return;
    updateMeal(pickerTarget.dayIndex, pickerTarget.meal, () =>
      recipeMeal(recipe),
    );
    closePicker();
    showToast(t("planner:toasts.recipeAdded"));
  };

  const handleAddNote = (text: string) => {
    if (!pickerTarget) return;
    updateMeal(pickerTarget.dayIndex, pickerTarget.meal, () =>
      typedNoteMeal(text),
    );
    closePicker();
    showToast(t("planner:toasts.mealAdded"));
  };

  const pickerSubtitle = pickerTarget
    ? (() => {
        const raw = format(
          addDays(referenceDate, pickerTarget.dayIndex),
          t("common:dateFormats.weekdayDayShortMonth"),
          { locale },
        );
        return raw.charAt(0).toUpperCase() + raw.slice(1);
      })()
    : undefined;

  const slotLabel =
    pickerTarget && pickerSubtitle
      ? `${t(`common:meals.${pickerTarget.meal}`)} · ${pickerSubtitle}`
      : null;
  const pickerData = {
    recipes,
    recipesLoading,
    recipesError,
    prioritizedRecipeIds: prioritizedIds,
    onSelectRecipe: handleSelectRecipe,
    onAddNote: handleAddNote,
  };
  const panelOpen = desktop && (wide || !!pickerTarget);

  const handleSelectDay = (date: Date) => {
    setSelectedDate(date);
    setViewMode("focus");
  };

  const openWeekPicker = () => {
    nav.setCalendarMonth(startOfMonth(selectedDate));
    setWeekPickerOpen(true);
  };

  const isCurrentWeek = isSameWeek(selectedDate, new Date(), {
    weekStartsOn: 1,
  });
  const loadFailed = status === "error" || data.refreshFailed;

  const header = (
    <PlannerHeader
      weekNumber={data.weekNumber}
      weekRangeLabel={nav.weekRangeLabel}
      viewMode={viewMode}
      saveStatus={saveStatus}
      progress={progress}
      isCurrentWeek={isCurrentWeek}
      onWeekPickerOpen={openWeekPicker}
      onNavigateWeek={nav.handleNavigate}
      onGoToToday={nav.handleGoToToday}
      onSetViewMode={setViewMode}
      onRetrySave={autosave.retry}
      desktop={desktop}
      members={
        desktop && members.length > 0 ? (
          <MemberAvatarStack
            members={members}
            label={t("web:planner.membersAria")}
          />
        ) : null
      }
    />
  );

  const loading = (
    <div className="pl-loading" aria-busy="true">
      <Skeleton height={72} />
      <Skeleton height={160} />
    </div>
  );

  const dialogs = (
    <>
      <WeekPicker
        open={weekPickerOpen}
        selectedDate={selectedDate}
        referenceDate={referenceDate}
        calendarMonth={nav.calendarMonth}
        days={days}
        onClose={() => setWeekPickerOpen(false)}
        onMonthNavigate={(direction) =>
          nav.setCalendarMonth((current) =>
            addMonths(current, direction === "next" ? 1 : -1),
          )
        }
        onSelectDate={handleSelectDay}
      />

      {desktop ? null : (
        <MealPicker
          open={!!pickerTarget}
          title={t(`common:meals.${pickerTarget?.meal ?? "lunch"}`)}
          subtitle={pickerSubtitle}
          onClose={closePicker}
          {...pickerData}
        />
      )}

      <div className="pl-toast" role="status" aria-live="polite">
        {toast}
      </div>
    </>
  );

  if (desktop) {
    return (
      <div
        className={`pl-page pl-page--desktop ${panelOpen ? `pl-page--panel-${wide ? "side" : "band"}` : ""}`}
      >
        <div className="pl-main">
          {header}
          {loadFailed ? (
            <ErrorBanner
              message={t("planner:errors.weekLoadFailed")}
              onRetry={data.retry}
            />
          ) : null}
          {status === "loading" ? (
            loading
          ) : status === "ready" ? (
            <>
              <WeekGrid
                days={days}
                referenceDate={referenceDate}
                recipes={recipes}
                disabled={!editable}
                handlers={handlers}
                target={pickerTarget}
                compact={panelOpen && !wide}
              />
              <div className="pl-addbar">
                <Button
                  variant="secondary"
                  loading={addingToShopping}
                  disabled={!editable || progress.filled === 0}
                  onClick={() => void addWeekToShopping()}
                >
                  {t("web:planner.addToShopping")}
                </Button>
              </div>
            </>
          ) : null}
        </div>
        {panelOpen ? (
          <RecipePanel
            placement={wide ? "side" : "band"}
            slotLabel={slotLabel}
            hasTarget={!!pickerTarget}
            onClose={closePicker}
            {...pickerData}
          />
        ) : null}
        {dialogs}
      </div>
    );
  }

  return (
    <div className="pl-page">
      {header}

      {loadFailed ? (
        <ErrorBanner
          message={t("planner:errors.weekLoadFailed")}
          onRetry={data.retry}
        />
      ) : null}

      {status === "loading" ? (
        loading
      ) : status === "ready" ? (
        viewMode === "focus" ? (
          <>
            <DayStrip
              referenceDate={referenceDate}
              selectedDate={selectedDate}
              days={days}
              onSelectDate={setSelectedDate}
            />
            <FocusView
              days={days}
              referenceDate={referenceDate}
              selectedDate={selectedDate}
              recipes={recipes}
              disabled={!editable}
              handlers={handlers}
              dayLabel={nav.selectedDayLabel}
            />
          </>
        ) : (
          <WeekList
            days={days}
            referenceDate={referenceDate}
            recipes={recipes}
            disabled={!editable}
            handlers={handlers}
            onSelectDay={handleSelectDay}
          />
        )
      ) : null}

      {members.length > 0 ? (
        <footer className="pl-footer">
          <MemberAvatarStack
            members={members}
            label={t("web:planner.membersAria")}
          />
          <p>{t("profile:householdScreen.sharedWith")}</p>
        </footer>
      ) : null}

      {dialogs}
    </div>
  );
}
