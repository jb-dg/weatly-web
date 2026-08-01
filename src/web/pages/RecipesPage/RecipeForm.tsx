import type { FormEvent } from "react";

import type { RecipeDraft } from "@/web/types";

export function RecipeForm({
  draft,
  setDraft,
  onSubmit,
}: {
  draft: RecipeDraft;
  setDraft: (draft: RecipeDraft) => void;
  onSubmit: (event: FormEvent) => void;
}) {
  const update = (field: keyof RecipeDraft, value: string) =>
    setDraft({ ...draft, [field]: value });

  return (
    <form className="form-stack" onSubmit={onSubmit}>
      <label>
        Titre
        <input value={draft.title} onChange={(event) => update("title", event.target.value)} required />
      </label>
      <div className="form-row">
        <label>
          Durée
          <input value={draft.duration} onChange={(event) => update("duration", event.target.value)} />
        </label>
        <label>
          Portions
          <input value={draft.servings} onChange={(event) => update("servings", event.target.value)} />
        </label>
      </div>
      <label>
        Difficulté
        <select value={draft.difficulty} onChange={(event) => update("difficulty", event.target.value)}>
          <option>Facile</option>
          <option>Moyen</option>
          <option>Expert</option>
        </select>
      </label>
      <label>
        Note
        <textarea value={draft.description} onChange={(event) => update("description", event.target.value)} />
      </label>
      <label>
        Ingrédients
        <textarea
          value={draft.ingredientsText}
          onChange={(event) => update("ingredientsText", event.target.value)}
          placeholder="200 gr - farine&#10;2 - oeufs"
        />
      </label>
      <label>
        Étapes
        <textarea value={draft.stepsText} onChange={(event) => update("stepsText", event.target.value)} />
      </label>
      <label>
        Source
        <input value={draft.sourceUrl} onChange={(event) => update("sourceUrl", event.target.value)} />
      </label>
      <button className="primary-button" type="submit">
        Enregistrer
      </button>
    </form>
  );
}
