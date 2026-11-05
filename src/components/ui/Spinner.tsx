import { useT } from "@/lib/i18n/useT";

import { cx } from "./cx";

/**
 * Indicateur de chargement. `label` : texte lu par les lecteurs d'écran
 * (« Chargement… » de `common:loading` par défaut). `decorative` : masqué aux
 * technologies d'assistance quand le parent annonce déjà l'état (bouton en
 * chargement, par exemple).
 */
export function Spinner({
  label,
  decorative = false,
  size = "md",
  className,
}: {
  label?: string;
  decorative?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { t } = useT();
  const text = label ?? t("common:loading");
  if (decorative) {
    return <span className={cx("ui-spinner", `ui-spinner--${size}`, className)} aria-hidden="true" />;
  }
  return (
    <span className={cx("ui-spinner-wrap", className)} role="status">
      <span className={cx("ui-spinner", `ui-spinner--${size}`)} aria-hidden="true" />
      <span className="sr-only">{text}</span>
    </span>
  );
}

/** Bloc de chargement (squelette), décoratif. */
export function Skeleton({
  width,
  height,
  className,
}: {
  width?: string | number;
  height?: string | number;
  className?: string;
}) {
  return (
    <span
      className={cx("ui-skeleton", className)}
      aria-hidden="true"
      style={{ width, height }}
    />
  );
}
