import { useT } from "@/lib/i18n/useT";
import { FiArrowLeft, FiTrash2 } from "react-icons/fi";

import type { RecipeFormState, RecipeInput } from "@/features/recipes/types";
import { RecipeEditForm } from "./RecipeEditForm";

export function RecipeEditorPage({
  bookName,
  initialValues,
  uploadPathPrefix,
  onSubmit,
  onBack,
  onRequestDelete,
}: {
  bookName: string;
  initialValues: RecipeFormState;
  uploadPathPrefix: string;
  onSubmit: (values: RecipeInput) => Promise<void>;
  onBack: () => void;
  onRequestDelete: () => void;
}) {
  const { t } = useT();
  return (
    <section className="recipe-reader-page recipe-editor-page">
      <button className="reader-back-button" type="button" onClick={onBack}>
        <FiArrowLeft aria-hidden="true" /> {t("web:recipes.backTo", { book: bookName })}
      </button>
      <header className="recipe-reader-hero">
        <div className="recipe-reader-title">
          <p className="kicker">{t("web:recipes.editingKicker")}</p>
          <h1>{t("recipes:detail.editTitle")}</h1>
        </div>
        <button className="danger-button" type="button" onClick={onRequestDelete}>
          <FiTrash2 aria-hidden="true" /> {t("recipes:detail.delete")}
        </button>
      </header>
      <section className="editor-panel recipe-editor-panel full-page-editor">
        <RecipeEditForm
          initialValues={initialValues}
          submitLabel={t("common:actions.save")}
          uploadPathPrefix={uploadPathPrefix}
          onSubmit={onSubmit}
        />
      </section>
    </section>
  );
}
