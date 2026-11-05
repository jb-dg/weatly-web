import { useMemo, useState } from "react";
import { addDays, addWeeks, format, startOfMonth, startOfWeek } from "date-fns";

import { useDateLocale } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/useT";

// Port de cook-planner/features/planner/hooks/useWeekNavigation.ts : jour
// sélectionné, lundi de la semaine affichée, mois du calendrier.
export const useWeekNavigation = (initialDate?: Date) => {
  const [selectedDate, setSelectedDate] = useState(() => initialDate ?? new Date());
  const [calendarMonth, setCalendarMonth] = useState(() => startOfMonth(initialDate ?? new Date()));

  const referenceDate = useMemo(
    () => startOfWeek(selectedDate, { weekStartsOn: 1 }),
    [selectedDate],
  );

  const { t } = useT();
  const locale = useDateLocale();
  const dayMonthFormat = t("common:dateFormats.dayShortMonth");
  const selectedDayFormat = t("common:dateFormats.shortWeekdayDayShortMonth");

  const weekRangeLabel = useMemo(() => {
    const startLabel = format(referenceDate, dayMonthFormat, { locale });
    const endLabel = format(addDays(referenceDate, 6), dayMonthFormat, { locale });
    return `${startLabel} → ${endLabel}`;
  }, [referenceDate, dayMonthFormat, locale]);

  const selectedDayLabel = useMemo(() => {
    // Seule la première lettre passe en capitale (le mois reste en minuscules).
    const raw = format(selectedDate, selectedDayFormat, { locale });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [selectedDate, selectedDayFormat, locale]);

  // Le mois du calendrier suit le jour sélectionné (ajusté pendant le rendu),
  // mais peut ensuite être déplacé seul.
  const [prevSelectedDate, setPrevSelectedDate] = useState(selectedDate);
  if (prevSelectedDate !== selectedDate) {
    setPrevSelectedDate(selectedDate);
    setCalendarMonth(startOfMonth(selectedDate));
  }

  const handleNavigate = (direction: "prev" | "next") => {
    setSelectedDate((current) => addWeeks(current, direction === "next" ? 1 : -1));
  };

  const handleGoToToday = () => {
    setSelectedDate(new Date());
  };

  return {
    selectedDate,
    setSelectedDate,
    referenceDate,
    calendarMonth,
    setCalendarMonth,
    weekRangeLabel,
    selectedDayLabel,
    handleNavigate,
    handleGoToToday,
  };
};
