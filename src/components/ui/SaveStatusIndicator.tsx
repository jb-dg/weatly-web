import { useT } from "@/lib/i18n/useT";

import { Button } from "./Button";
import { cx } from "./cx";
import { Spinner } from "./Spinner";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Indicateur d'enregistrement automatique. La région `role="status"` existe
 * toujours (même au repos) pour que les changements d'état soient annoncés.
 * Libellés par défaut : `planner:saveStatus.*` ; `common:actions.retry` pour le réessai.
 */
export function SaveStatusIndicator({
  status,
  labels,
  onRetry,
  className,
}: {
  status: SaveStatus;
  labels?: Partial<Record<Exclude<SaveStatus, "idle">, string>>;
  onRetry?: () => void;
  className?: string;
}) {
  const { t } = useT();
  const text =
    status === "idle"
      ? ""
      : (labels?.[status] ??
        { saving: t("planner:saveStatus.saving"), saved: t("planner:saveStatus.saved"), error: t("planner:saveStatus.error") }[
          status
        ]);
  return (
    <div className={cx("ui-save-status", `is-${status}`, className)}>
      <span role="status" aria-live="polite" className="ui-save-status__text">
        {status === "saving" ? <Spinner decorative size="sm" /> : null}
        {status === "saved" ? <span aria-hidden="true">✓</span> : null}
        {text}
      </span>
      {status === "error" && onRetry ? (
        <Button variant="text" size="sm" onClick={onRetry}>
          {t("common:actions.retry")}
        </Button>
      ) : null}
    </div>
  );
}
