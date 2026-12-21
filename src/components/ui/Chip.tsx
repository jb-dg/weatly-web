import type { ComponentPropsWithRef, ReactNode } from "react";

import { cx } from "./cx";

export type ChipProps = {
  children: ReactNode;
  /** Présent : la puce est un bouton à bascule (aria-pressed). */
  selected?: boolean;
  onClick?: ComponentPropsWithRef<"button">["onClick"];
  disabled?: boolean;
  tone?: "neutral" | "accent" | "soft";
  size?: "md" | "sm";
  className?: string;
};

/** Étiquette, ou filtre à bascule dès qu'un `onClick` est fourni. */
export function Chip({
  children,
  selected,
  onClick,
  disabled,
  tone = "neutral",
  size = "md",
  className,
}: ChipProps) {
  const classes = cx("ui-chip", `ui-chip--${tone}`, size === "sm" && "ui-chip--sm", selected && "is-selected", className);
  if (!onClick) {
    return <span className={classes}>{children}</span>;
  }
  return (
    <button
      type="button"
      className={classes}
      aria-pressed={selected ?? false}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
