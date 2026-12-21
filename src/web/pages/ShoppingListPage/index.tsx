import { useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { FiBook, FiRefreshCw } from "react-icons/fi";

import { Button, EmptyState, ErrorBanner, ProgressRing, Skeleton } from "@/components/ui";
import { CATEGORY_ORDER, categoryLabel, groupByCategory } from "@/features/shoppingList/categorizeItem";
import { useShoppingList } from "@/features/shoppingList/hooks/useShoppingList";
import { useT } from "@/lib/i18n/useT";
import { ConfirmModal } from "@/web/components/ConfirmModal";
import { AddItemBar } from "./AddItemBar";
import { RecipePicker } from "./RecipePicker";
import { ShoppingRow } from "./ShoppingRow";

import "./shopping.css";

/**
 * Courses (ShoppingListScreen + ShoppingListSplitView de l'app) : à gauche (sur
 * grand écran) l'en-tête, les actions, la barre d'ajout et « vider les cochés » ;
 * à droite la liste rangée par rayon. Temps réel, génération depuis la semaine
 * et fusion des ingrédients dans `features/shoppingList/`.
 */
export function ShoppingListPage({ session }: { session: Session }) {
  const { t } = useT();
  const list = useShoppingList(session);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const groups = useMemo(() => groupByCategory(list.items), [list.items]);
  const total = list.items.length;

  const subtitle = total
    ? t("shopping:summary", {
        items: t("shopping:itemsCount", { count: total }),
        checked: t("shopping:checkedCount", { count: list.checkedCount }),
      })
    : t("shopping:emptySubtitle");

  return (
    <div className="sl-page">
      <div className="sl-layout">
        <div className="sl-side">
          <header className="sl-header">
            <div>
              <h1>{t("common:tabs.shopping")}</h1>
              <p className="sl-header__subtitle">{subtitle}</p>
            </div>
            {total > 0 ? (
              <ProgressRing
                size={56}
                strokeWidth={6}
                value={list.checkedCount}
                max={total}
                label={t("common:tabs.shopping")}
                valueText={t("shopping:progressLabel", { count: list.checkedCount, total })}
              >
                <span className="sl-header__ring">{`${list.checkedCount}/${total}`}</span>
              </ProgressRing>
            ) : null}
          </header>

          <div className="sl-actions">
            <Button
              variant="secondary"
              loading={list.generating}
              loadingLabel={t("shopping:generating")}
              onClick={() => void list.generateFromWeek()}
              aria-label={t("shopping:fromWeekLabel")}
              disabled={list.loading}
            >
              <FiRefreshCw aria-hidden="true" /> {t("shopping:fromWeek")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setPickerOpen(true)}
              aria-label={t("shopping:fromRecipeLabel")}
              disabled={list.loading}
            >
              <FiBook aria-hidden="true" /> {t("shopping:fromRecipe")}
            </Button>
          </div>

          <AddItemBar onSubmit={list.addManualItem} />

          {list.error ? <ErrorBanner message={list.error} onRetry={() => void list.retry()} /> : null}
        </div>

        <section className="sl-main" aria-label={t("common:tabs.shopping")} aria-busy={list.loading || undefined}>
          {list.loading ? (
            <div className="sl-loading">
              <Skeleton height={28} />
              <Skeleton height={64} />
              <Skeleton height={64} />
            </div>
          ) : total ? (
            groups.map((group) => {
              // Pas le nom du rayon dans l'id (espaces, « & ») : une référence aria-labelledby se coupe aux espaces.
              const headingId = `sl-group-${CATEGORY_ORDER.indexOf(group.category)}`;
              return (
                <section key={group.category} className="sl-group" aria-labelledby={headingId}>
                  <h2 id={headingId} className="sl-group__caption">
                    {categoryLabel(group.category)} · {group.items.length}
                  </h2>
                  <ul className="sl-group__list">
                    {group.items.map((item) => (
                      <ShoppingRow key={item.id} item={item} onToggle={list.toggleChecked} onDelete={list.deleteItem} />
                    ))}
                  </ul>
                </section>
              );
            })
          ) : list.error ? null : (
            <EmptyState title={t("shopping:emptyTitle")} description={t("shopping:emptyText")} />
          )}
        </section>

        {list.checkedCount > 0 ? (
          <div className="sl-clear">
            <Button variant="danger-outline" onClick={() => setConfirmClearOpen(true)}>
              {t("shopping:clearChecked")}
            </Button>
          </div>
        ) : null}
      </div>

      <RecipePicker
        open={pickerOpen}
        recipes={list.recipes}
        loading={list.recipesLoading}
        onClose={() => setPickerOpen(false)}
        onSelectRecipe={list.addIngredientsFromRecipe}
      />

      {confirmClearOpen ? (
        <ConfirmModal
          title={t("shopping:clearConfirm.title")}
          message={t("shopping:clearConfirm.message")}
          confirmLabel={t("shopping:clearConfirm.confirm")}
          danger
          onConfirm={() => {
            setConfirmClearOpen(false);
            void list.clearCheckedItems();
          }}
          onCancel={() => setConfirmClearOpen(false)}
        />
      ) : null}

      <div className="sl-toast" role="status" aria-live="polite">
        {list.toast && list.toast.tone !== "error" ? list.toast.message : null}
      </div>
      <div className="sl-toast sl-toast--error" role="alert">
        {list.toast && list.toast.tone === "error" ? list.toast.message : null}
      </div>
    </div>
  );
}
