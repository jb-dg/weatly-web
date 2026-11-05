import { useMemo } from "react";
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isSameWeek,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";

import { IconButton, Modal } from "@/components/ui";
import { MEAL_KEYS, isFilled } from "@/features/planner/meals";
import { useDateLocale } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/useT";
import type { DayPlan } from "@/web/types";

/**
 * Sélecteur de semaine (WeekPickerModal de l'app) : un calendrier du mois où
 * l'on choisit un jour, donc sa semaine. Les points ne s'affichent que pour la
 * semaine chargée (les autres ne sont pas connues).
 */
export function WeekPicker({
  open,
  selectedDate,
  referenceDate,
  calendarMonth,
  days,
  onClose,
  onMonthNavigate,
  onSelectDate,
}: {
  open: boolean;
  selectedDate: Date;
  referenceDate: Date;
  calendarMonth: Date;
  days: DayPlan[];
  onClose: () => void;
  onMonthNavigate: (direction: "prev" | "next") => void;
  onSelectDate: (date: Date) => void;
}) {
  const { t } = useT();
  const locale = useDateLocale();
  const monthYearFormat = t("common:dateFormats.monthYear");
  const fullDayFormat = t("common:dateFormats.weekdayDayMonth");

  const calendarLabel = useMemo(() => {
    // Seule la première lettre passe en capitale (« Août 2026 »).
    const raw = format(calendarMonth, monthYearFormat, { locale });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [calendarMonth, monthYearFormat, locale]);

  const weekDays = useMemo(() => {
    const base = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 7 }).map((_, index) => {
      const date = addDays(base, index);
      return {
        initial: format(date, "EEEEE", { locale }).toUpperCase(),
        full: format(date, "EEEE", { locale }),
      };
    });
  }, [locale]);

  const calendarWeeks = useMemo(() => {
    const start = startOfWeek(startOfMonth(calendarMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(calendarMonth), { weekStartsOn: 1 });
    const interval = eachDayOfInterval({ start, end });
    const weeks: Date[][] = [];
    for (let i = 0; i < interval.length; i += 7) weeks.push(interval.slice(i, i + 7));
    return weeks;
  }, [calendarMonth]);

  const markers = useMemo(() => {
    const result: Record<string, { filled: number; total: number }> = {};
    days.forEach((day, index) => {
      result[format(addDays(referenceDate, index), "yyyy-MM-dd")] = {
        filled: MEAL_KEYS.filter((key) => isFilled(day[key])).length,
        total: MEAL_KEYS.length,
      };
    });
    return result;
  }, [days, referenceDate]);

  const select = (date: Date) => {
    // Le jour touché lui-même, pas son lundi : « aller à ce jour ».
    onSelectDate(date);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={t("planner:weekPicker.title")} className="pl-calendar">
      <div className="pl-calendar__nav">
        <IconButton
          variant="text"
          label={t("planner:weekPicker.previousMonth")}
          icon={<FiChevronLeft />}
          onClick={() => onMonthNavigate("prev")}
        />
        <strong aria-live="polite">{calendarLabel}</strong>
        <IconButton
          variant="text"
          label={t("planner:weekPicker.nextMonth")}
          icon={<FiChevronRight />}
          onClick={() => onMonthNavigate("next")}
        />
      </div>
      <table className="pl-calendar__grid">
        <thead>
          <tr>
            {weekDays.map((day) => (
              <th key={day.full} scope="col" abbr={day.full}>
                {day.initial}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {calendarWeeks.map((week) => {
            const activeWeek = week.some((date) => isSameWeek(date, referenceDate, { weekStartsOn: 1 }));
            return (
              <tr key={format(week[0], "yyyy-MM-dd")} className={activeWeek ? "is-active-week" : undefined}>
                {week.map((date) => {
                  const selected = isSameDay(date, selectedDate);
                  const today = isToday(date);
                  const marker = markers[format(date, "yyyy-MM-dd")];
                  const showDot = activeWeek && !selected && !today;
                  const dotClass = marker?.filled
                    ? marker.filled >= marker.total
                      ? "is-full"
                      : "is-partial"
                    : "";
                  return (
                    <td key={format(date, "yyyy-MM-dd")}>
                      <button
                        type="button"
                        className={`pl-calendar__day ${isSameMonth(date, calendarMonth) ? "" : "is-outside"} ${
                          selected ? "is-selected" : ""
                        } ${today ? "is-today" : ""}`}
                        onClick={() => select(date)}
                        aria-label={format(date, fullDayFormat, { locale })}
                        aria-pressed={selected}
                        aria-current={today ? "date" : undefined}
                      >
                        <span>{format(date, "d", { locale })}</span>
                        {showDot ? <i className={`pl-calendar__dot ${dotClass}`} aria-hidden="true" /> : null}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Modal>
  );
}
