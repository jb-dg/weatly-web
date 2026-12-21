import { useRef, useState, type FormEvent } from "react";
import { FiPlus } from "react-icons/fi";

import { Chip } from "@/components/ui";
import { CATEGORY_ORDER, categorizeItem, categoryLabel } from "@/features/shoppingList/categorizeItem";
import { useT } from "@/lib/i18n/useT";

/**
 * Barre d'ajout (AddItemBar de l'app) : nom, quantité, unité. Dès qu'un nom est
 * saisi, les rayons sont proposés avec celui deviné par `categorizeItem` déjà
 * choisi ; un choix explicite n'est plus écrasé par la suite de la saisie.
 */
export function AddItemBar({
  onSubmit,
}: {
  onSubmit: (name: string, quantity: string, unit: string, category: string) => Promise<boolean>;
}) {
  const { t } = useT();
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  // null = suit la déduction du nom ; renseigné dès qu'une puce est choisie.
  const [manualCategory, setManualCategory] = useState<string | null>(null);
  const category = manualCategory ?? categorizeItem(name);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    // Comme l'app, la saisie est vidée tout de suite (ajout optimiste du geste).
    const entry = { name, quantity, unit, category };
    setName("");
    setQuantity("");
    setUnit("");
    setManualCategory(null);
    nameRef.current?.focus();
    await onSubmit(entry.name, entry.quantity, entry.unit, entry.category);
  };

  return (
    <form className="sl-add" onSubmit={submit}>
      <div className="sl-add__fields">
        <input
          ref={nameRef}
          className="sl-add__input sl-add__input--name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t("shopping:addBar.namePlaceholder")}
          aria-label={t("shopping:addBar.namePlaceholder")}
          autoComplete="off"
        />
        <span className="sl-add__sep" aria-hidden="true" />
        <input
          className="sl-add__input sl-add__input--qty"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          placeholder={t("shopping:addBar.quantityPlaceholder")}
          aria-label={t("recipes:editor.quantity")}
          autoComplete="off"
        />
        <span className="sl-add__sep" aria-hidden="true" />
        <input
          className="sl-add__input sl-add__input--unit"
          value={unit}
          onChange={(event) => setUnit(event.target.value)}
          placeholder={t("shopping:addBar.unitPlaceholder")}
          aria-label={t("shopping:addBar.unitPlaceholder")}
          autoComplete="off"
        />
        <button
          type="submit"
          className="sl-add__submit"
          disabled={!name.trim()}
          aria-label={t("shopping:addBar.add")}
        >
          <FiPlus aria-hidden="true" />
        </button>
      </div>

      {name.trim() ? (
        <div className="sl-add__categories" role="group" aria-label={t("web:shopping.categoryAria")}>
          {CATEGORY_ORDER.map((option) => (
            <Chip
              key={option}
              className="sl-cchip"
              tone="accent"
              selected={option === category}
              onClick={() => setManualCategory(option)}
            >
              {categoryLabel(option)}
            </Chip>
          ))}
        </div>
      ) : null}
    </form>
  );
}
