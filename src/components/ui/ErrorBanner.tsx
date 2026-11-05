import { useT } from "@/lib/i18n/useT";

import { Button, IconButton } from "./Button";
import { cx } from "./cx";

/** Bandeau d'erreur annoncé aux lecteurs d'écran (role="alert"), avec réessai et fermeture facultatifs. */
export function ErrorBanner({
  message,
  onRetry,
  retryLabel,
  retrying = false,
  onDismiss,
  dismissLabel,
  className,
}: {
  message: string;
  onRetry?: () => void;
  /** `common:actions.retry` par défaut. */
  retryLabel?: string;
  retrying?: boolean;
  onDismiss?: () => void;
  /** `common:actions.close` par défaut. */
  dismissLabel?: string;
  className?: string;
}) {
  const { t } = useT();
  return (
    <div className={cx("ui-error-banner", className)} role="alert">
      <p className="ui-error-banner__message">{message}</p>
      <div className="ui-error-banner__actions">
        {onRetry ? (
          <Button variant="secondary" size="sm" loading={retrying} onClick={onRetry}>
            {retryLabel ?? t("common:actions.retry")}
          </Button>
        ) : null}
        {onDismiss ? (
          <IconButton
            variant="text"
            label={dismissLabel ?? t("common:actions.close")}
            icon="×"
            onClick={onDismiss}
          />
        ) : null}
      </div>
    </div>
  );
}
