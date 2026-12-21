import { FiX } from "react-icons/fi";

import { IconButton } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { useT } from "@/lib/i18n/useT";
import { MealPickerBody, type MealPickerData } from "./MealPicker";

/**
 * Panneau de recettes du Planning sur ordinateur : à droite à partir de 1440 px,
 * en bandeau en bas en dessous (il ne s'ouvre alors qu'avec une case choisie, et
 * laisse les sept jours visibles). C'est le sélecteur de l'app, hors de la feuille.
 */
export function RecipePanel({
  placement,
  slotLabel,
  hasTarget,
  onClose,
  ...data
}: MealPickerData & {
  placement: "side" | "band";
  /** « Déjeuner · Mer. 28 oct. » : la case qui attend une recette. */
  slotLabel: string | null;
  hasTarget: boolean;
  onClose: () => void;
}) {
  const { t } = useT();
  return (
    <aside className={cx("pl-panel", `pl-panel--${placement}`)} aria-labelledby="pl-panel-title">
      <header className="pl-panel__header">
        <div>
          <h2 id="pl-panel-title" className="pl-panel__title">
            {t("common:tabs.recipes")}
          </h2>
          {slotLabel ? <p className="pl-panel__slot">{slotLabel}</p> : null}
        </div>
        {hasTarget ? (
          <IconButton
            variant="text"
            label={t("common:actions.close")}
            icon={<FiX />}
            onClick={onClose}
          />
        ) : null}
      </header>
      {hasTarget ? null : (
        // TODO(contenu) : texte provisoire (docs/demandes-contenu.md), à valider par l'agent marketing.
        <p className="pl-panel__hint">{t("web:planner.panelHint")}</p>
      )}
      <div className="pl-panel__body">
        <MealPickerBody {...data} resetKey={slotLabel} selectable={hasTarget} draggableRows />
      </div>
    </aside>
  );
}
