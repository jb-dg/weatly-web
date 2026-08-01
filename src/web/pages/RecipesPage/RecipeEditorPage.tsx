import type { FormEvent } from "react";
import { FiArrowLeft } from "react-icons/fi";

import type { RecipeDraft } from "@/web/types";
import { RecipeForm } from "./RecipeForm";

export function RecipeEditorPage({
  mode,
  bookName,
  draft,
  setDraft,
  onSubmit,
  onBack,
}: {
  mode: "create" | "edit";
  bookName: string;
  draft: RecipeDraft;
  setDraft: (draft: RecipeDraft) => void;
  onSubmit: (event: FormEvent) => void;
  onBack: () => void;
}) {
  return (
    <section className="recipe-reader-page recipe-editor-page">
      <button className="reader-back-button" type="button" onClick={onBack}>
        <FiArrowLeft /> Retour à {bookName}
      </button>
      <header className="recipe-reader-hero">
        <div className="recipe-reader-title">
          <p className="kicker">{mode === "edit" ? "Modification" : "Nouvelle recette"}</p>
          <h1>{mode === "edit" ? "Modifier la recette" : "Ajouter une recette"}</h1>
        </div>
      </header>
      <section className="editor-panel recipe-editor-panel full-page-editor">
        <RecipeForm draft={draft} setDraft={setDraft} onSubmit={onSubmit} />
      </section>
    </section>
  );
}
