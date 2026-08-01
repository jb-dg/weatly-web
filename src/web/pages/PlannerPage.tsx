import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { addDays, format, getISOWeek, startOfWeek } from "date-fns";
import { fr } from "date-fns/locale";
import {
  FiCalendar,
  FiCheck,
  FiEdit2,
  FiPlus,
  FiPrinter,
  FiShoppingBag,
} from "react-icons/fi";

import { defaultDays, loadWeek, saveWeek } from "@/web/utils/planner";
import type { DayPlan, MealKey } from "@/web/types";

export function PlannerPage({ session }: { session: Session }) {
  const [days, setDays] = useState<DayPlan[]>(defaultDays);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const weekStart = useMemo(() => startOfWeek(new Date(), { weekStartsOn: 1 }), []);

  useEffect(() => {
    loadWeek(session, weekStart).then((loaded) => {
      if (loaded) setDays(loaded);
    });
  }, [session, weekStart]);

  const updateMeal = (index: number, meal: MealKey, recipe: string) => {
    setDays((current) =>
      current.map((day, dayIndex) =>
        dayIndex === index ? { ...day, [meal]: { recipe } } : day,
      ),
    );
  };

  const save = async () => {
    setSaving(true);
    setMessage("");
    try {
      await saveWeek(session, weekStart, days);
      setMessage("Planning sauvegardé.");
    } catch (error) {
      console.error(error);
      setMessage("Impossible de sauvegarder le planning.");
    } finally {
      setSaving(false);
    }
  };
  const weekEnd = addDays(weekStart, 6);
  const initials = (session.user.email?.[0] ?? "W").toUpperCase();

  return (
    <section className="planner-page">
      <header className="planner-hero">
        <div>
          <div className="hero-meta">
            <span className="week-badge">Semaine {getISOWeek(weekStart)}</span>
            <span className="handwritten season-note">Menu de saison</span>
          </div>
          <h1>
            {format(weekStart, "d MMM", { locale: fr })} au{" "}
            {format(weekEnd, "d MMM yyyy", { locale: fr })}
          </h1>
        </div>
        <div className="planner-actions">
          <button className="secondary-button date-button" type="button">
            <FiCalendar /> Changer de date
          </button>
          <button className="primary-button square-button" type="button" onClick={save}>
            <FiCheck />
            <span className="sr-only">{saving ? "Sauvegarde" : "Sauvegarder"}</span>
          </button>
        </div>
      </header>
      {message ? <p className="status-line">{message}</p> : null}
      <div className="weekly-list">
        {days.map((day, index) => (
          <article className="day-row" key={day.label}>
            <div className="day-badge">
              <strong>{day.label.slice(0, 3)}</strong>
              <span>{format(addDays(weekStart, index), "d MMM", { locale: fr })}</span>
            </div>
            <div className="meal-card">
              <MealSlot
                label="Déjeuner"
                tone="light"
                value={day.lunch.recipe}
                onChange={(value) => updateMeal(index, "lunch", value)}
              />
              <MealSlot
                label="Dîner"
                tone="warm"
                value={day.dinner.recipe}
                onChange={(value) => updateMeal(index, "dinner", value)}
              />
            </div>
          </article>
        ))}
      </div>
      <footer className="planner-footer-actions">
        <div className="household-strip">
          <div className="avatar-stack">
            <span>{initials}</span>
            <span>F</span>
            <span>+</span>
          </div>
          <p>Partagé avec ton foyer.</p>
        </div>
        <div className="footer-button-row">
          <button className="secondary-button" type="button">
            <FiPrinter /> Imprimer le menu
          </button>
          <button className="primary-button compact" type="button">
            <FiShoppingBag /> Générer les courses
          </button>
        </div>
      </footer>
    </section>
  );
}

function MealSlot({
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
