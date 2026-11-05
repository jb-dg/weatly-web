import type { ReactNode } from "react";

import { cx } from "./cx";

/** Anneau de progression (semaine planifiée). `label` : nom accessible (texte déjà traduit). */
export function ProgressRing({
  value,
  max = 1,
  label,
  valueText,
  size = 72,
  strokeWidth = 8,
  children,
  className,
}: {
  value: number;
  max?: number;
  label: string;
  /** Texte lu à la place du pourcentage (ex. « 3 sur 7 »). */
  valueText?: string;
  size?: number;
  strokeWidth?: number;
  /** Contenu centré (nombre, icône). */
  children?: ReactNode;
  className?: string;
}) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div
      className={cx("ui-ring", className)}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(max, Math.max(0, value))}
      aria-valuetext={valueText}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          className="ui-ring__track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <circle
          className="ui-ring__bar"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children ? <div className="ui-ring__content">{children}</div> : null}
    </div>
  );
}
