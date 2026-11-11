import { FiCheck, FiTrash2 } from "react-icons/fi";

import { IconButton } from "@/components/ui";
import type { ShoppingListItem } from "@/features/shoppingList/types";
import { unitLabel } from "@/lib/i18n/labels";
import { useT } from "@/lib/i18n/useT";

/** Une ligne de la liste (ShoppingListItemRow de l'app) : case, nom, quantité, suppression. */
export function ShoppingRow({
  item,
  onToggle,
  onDelete,
}: {
  item: ShoppingListItem;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useT();
  const quantityLabel = [item.quantity, item.unit && unitLabel(t, item.unit)].filter(Boolean).join(" ");

  return (
    <li className={`sl-row${item.isChecked ? " is-checked" : ""}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={item.isChecked ? "true" : "false"}
        aria-label={t("shopping:row.check", { name: item.name })}
        className="sl-row__check"
        onClick={() => onToggle(item.id)}
      >
        {item.isChecked ? <FiCheck aria-hidden="true" /> : null}
      </button>
      <div className="sl-row__info">
        <span className="sl-row__name">{item.name}</span>
        {quantityLabel ? <span className="sl-row__quantity">{quantityLabel}</span> : null}
      </div>
      <IconButton
        variant="text"
        label={t("shopping:row.delete", { name: item.name })}
        icon={<FiTrash2 />}
        onClick={() => onDelete(item.id)}
      />
    </li>
  );
}
