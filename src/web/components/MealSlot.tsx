import { FiEdit2, FiPlus } from "react-icons/fi";

export function MealSlot({
  label,
  tone,
  value,
  onChange,
}: {
  label: string;
  tone: "light" | "warm";
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={`meal-slot ${value.trim() ? "is-filled" : ""} ${tone}`}>
      <span className="meal-slot-label">
        <span>{label}</span>
        {value.trim() ? <FiEdit2 /> : <FiPlus />}
      </span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={`Ajouter ${label.toLowerCase()}`}
      />
    </label>
  );
}
