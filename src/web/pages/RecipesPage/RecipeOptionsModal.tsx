import { FiCalendar, FiRepeat, FiTrash2 } from "react-icons/fi";

import { Modal } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";

/**
 * Options d'une recette (l'Alert de la carte dans l'app, intitulée du titre) :
 * ajouter au planning, déplacer vers un autre livre, retirer de son livre.
 */
export function RecipeOptionsModal({
  open,
  title,
  canRemove,
  onAddToPlanner,
  onMove,
  onRemove,
  onClose,
}: {
  open: boolean;
  title: string;
  /** La recette est dans un livre personnalisé : « Retirer du livre » existe. */
  canRemove: boolean;
  onAddToPlanner: () => void;
  onMove: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const { t } = useT();
  return (
    <Modal open={open} onClose={onClose} variant="sheet" title={title}>
      <ul className="rb-list">
        <li>
          <button type="button" className="rb-row" onClick={onAddToPlanner}>
            <FiCalendar aria-hidden="true" />
            <span className="rb-row__title">{t("recipes:view.addToPlanner")}</span>
          </button>
        </li>
        <li>
          <button type="button" className="rb-row" onClick={onMove}>
            <FiRepeat aria-hidden="true" />
            <span className="rb-row__title">{t("recipes:card.moveToBook")}</span>
          </button>
        </li>
        {canRemove ? (
          <li>
            <button type="button" className="rb-row rb-row--danger" onClick={onRemove}>
              <FiTrash2 aria-hidden="true" />
              <span className="rb-row__title">{t("recipes:card.removeFromBook")}</span>
            </button>
          </li>
        ) : null}
      </ul>
    </Modal>
  );
}
