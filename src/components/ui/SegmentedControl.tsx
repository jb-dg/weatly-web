import { useId, type ReactNode } from "react";

import { cx } from "./cx";

export type SegmentedOption<V extends string> = {
  value: V;
  label: ReactNode;
  disabled?: boolean;
};

/**
 * Choix exclusif entre quelques options (vue jour / semaine…). Boutons radio
 * natifs : flèches du clavier, Tab et lecteurs d'écran gérés par le navigateur.
 */
export function SegmentedControl<V extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  disabled = false,
  className,
}: {
  options: SegmentedOption<V>[];
  value: V;
  onChange: (value: V) => void;
  /** Nom accessible du groupe. */
  ariaLabel: string;
  disabled?: boolean;
  className?: string;
}) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cx("ui-segmented", disabled && "is-disabled", className)}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className={cx("ui-segmented__option", option.value === value && "is-selected")}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            disabled={disabled || option.disabled}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
