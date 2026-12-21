import type { ComponentPropsWithRef, ReactNode } from "react";

import { cx } from "./cx";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "danger" | "danger-outline" | "text";
export type ButtonSize = "md" | "sm";

/** Classes d'un bouton, pour habiller un lien (`<Link>`) comme un bouton. */
export const buttonClassName = (
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  extra?: string,
) => cx("ui-button", `ui-button--${variant}`, size === "sm" && "ui-button--sm", extra);

export type ButtonProps = Omit<ComponentPropsWithRef<"button">, "children"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /**
   * Chargement : le bouton reste focalisable (aria-disabled, pas `disabled`),
   * ignore les clics et affiche un indicateur.
   */
  loading?: boolean;
  /** Texte affiché pendant le chargement à la place de `children` (ex. `common:saving`). */
  loadingLabel?: string;
  children?: ReactNode;
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  loadingLabel,
  type = "button",
  className,
  children,
  onClick,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      data-loading={loading || undefined}
      className={buttonClassName(variant, size, className)}
      onClick={loading ? (event) => event.preventDefault() : onClick}
    >
      {loading ? <Spinner decorative size="sm" /> : null}
      <span className="ui-button__label">{loading && loadingLabel ? loadingLabel : children}</span>
    </button>
  );
}

export type IconButtonProps = Omit<ComponentPropsWithRef<"button">, "children" | "aria-label"> & {
  /** Nom accessible (obligatoire : le bouton n'a pas de texte visible). */
  label: string;
  icon: ReactNode;
  variant?: "secondary" | "text";
  loading?: boolean;
};

export function IconButton({
  label,
  icon,
  variant = "secondary",
  loading = false,
  type = "button",
  className,
  onClick,
  ...rest
}: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      className={cx("ui-icon-button", `ui-icon-button--${variant}`, className)}
      onClick={loading ? (event) => event.preventDefault() : onClick}
    >
      {loading ? <Spinner decorative size="sm" /> : <span aria-hidden="true">{icon}</span>}
    </button>
  );
}
