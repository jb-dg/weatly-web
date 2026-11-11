import { useId } from "react";
import { FiClock, FiX } from "react-icons/fi";

import { formatDurationFromMinutes, parseDurationToMinutes } from "@/features/recipes/types";
import { useT } from "@/lib/i18n/useT";

const MINUTE_STEP = 5;
const MAX_MINUTES = 12 * 60;

const OPTIONS = Array.from({ length: MAX_MINUTES / MINUTE_STEP }, (_, index) => (index + 1) * MINUTE_STEP);

/**
 * Durée de préparation (DurationField de l'app) : par pas de 5 minutes, écrite
 * au même format que l'import d'un lien (« 1 h 30 min », « 2 h », « 45 min »).
 * Une durée existante qui n'est pas un multiple de 5 reste proposée telle quelle.
 * La croix efface la durée (la liste ne peut pas dire « aucune »).
 */
export function DurationField({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const { t } = useT();
  const id = useId();
  const minutes = parseDurationToMinutes(value);
  const options = minutes && !OPTIONS.includes(minutes) ? [...OPTIONS, minutes].sort((a, b) => a - b) : OPTIONS;
  // Texte libre sans durée lisible (« quinze minutes ») : affiché tel quel, sans option.
  const unparsed = !minutes && value.trim() ? value.trim() : "";

  return (
    <div className="ui-field rb-duration">
      <label className="ui-field__label" htmlFor={id}>
        {label}
      </label>
      <div className="ui-field__box">
        <FiClock aria-hidden="true" />
        <select
          id={id}
          className="ui-field__control"
          value={minutes ? String(minutes) : unparsed ? "free" : ""}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value ? formatDurationFromMinutes(Number(event.target.value)) : "")}
        >
          <option value="">{t("recipes:duration.add")}</option>
          {unparsed ? <option value="free" disabled>{unparsed}</option> : null}
          {options.map((option) => (
            <option key={option} value={option}>
              {formatDurationFromMinutes(option)}
            </option>
          ))}
        </select>
        {value.trim() ? (
          <button
            type="button"
            className="rb-duration__clear"
            aria-label={t("recipes:duration.remove")}
            disabled={disabled}
            onClick={() => onChange("")}
          >
            <FiX aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
