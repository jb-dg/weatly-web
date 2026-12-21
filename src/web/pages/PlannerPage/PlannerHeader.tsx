import type { ReactNode } from "react";
import { FiCalendar, FiChevronLeft, FiChevronRight } from "react-icons/fi";

import { IconButton, ProgressRing, SaveStatusIndicator, SegmentedControl, type SaveStatus } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { ViewMode } from "./handlers";

type Progress = { filled: number; total: number; percent: number };

export function PlannerHeader({
  weekNumber,
  weekRangeLabel,
  viewMode,
  saveStatus,
  progress,
  onWeekPickerOpen,
  onNavigateWeek,
  onGoToToday,
  isCurrentWeek,
  onSetViewMode,
  onRetrySave,
  desktop,
  members,
}: {
  weekNumber: number;
  weekRangeLabel: string;
  viewMode: ViewMode;
  saveStatus: SaveStatus;
  progress: Progress;
  onWeekPickerOpen: () => void;
  onNavigateWeek: (direction: "prev" | "next") => void;
  onGoToToday: () => void;
  isCurrentWeek: boolean;
  onSetViewMode: (mode: ViewMode) => void;
  onRetrySave: () => void;
  /** Ordinateur (≥ 1024 px) : plus de bascule Jour / Semaine, titre et commandes sur une ligne. */
  desktop: boolean;
  members?: ReactNode;
}) {
  const { t } = useT();
  const weekLabel = t("planner:header.weekNumber", { number: weekNumber });
  return (
    <header className={desktop ? "pl-header pl-header--desktop" : "pl-header"}>
      <div className="pl-header__title-row">
        <h1>{t("common:tabs.planner")}</h1>
        {desktop ? null : (
          <SegmentedControl<ViewMode>
            ariaLabel={t("web:planner.viewAria")}
            value={viewMode}
            onChange={onSetViewMode}
            options={[
              { value: "focus", label: t("planner:header.dayView") },
              { value: "list", label: t("planner:header.weekView") },
            ]}
          />
        )}
      </div>

      <div className="pl-header__nav">
        <IconButton
          className="pl-arrow"
          label={t("planner:header.previousWeek")}
          icon={<FiChevronLeft />}
          onClick={() => onNavigateWeek("prev")}
        />
        <button type="button" className="pl-weeklabel" onClick={onWeekPickerOpen}>
          <span className="pl-weeklabel__top">
            <strong>{weekLabel}</strong>
            <FiCalendar aria-hidden="true" />
          </span>
          <span className="pl-weeklabel__range">{weekRangeLabel}</span>
          <span className="sr-only">{t("planner:header.changeWeek")}</span>
        </button>
        <IconButton
          className="pl-arrow"
          label={t("planner:header.nextWeek")}
          icon={<FiChevronRight />}
          onClick={() => onNavigateWeek("next")}
        />
        {isCurrentWeek ? null : (
          <button type="button" className="pl-today" onClick={onGoToToday}>
            {t("common:today")}
          </button>
        )}
      </div>

      <div className="pl-header__status">
        <ProgressRing
          size={44}
          strokeWidth={5}
          value={progress.filled}
          max={progress.total}
          label={weekLabel}
          valueText={t("home:week.progressLabel", { count: progress.filled, total: progress.total })}
        >
          <span className="pl-ring-text" aria-hidden="true">
            {progress.filled}/{progress.total}
          </span>
        </ProgressRing>
        {members}
        <SaveStatusIndicator status={saveStatus} onRetry={onRetrySave} />
      </div>
    </header>
  );
}
