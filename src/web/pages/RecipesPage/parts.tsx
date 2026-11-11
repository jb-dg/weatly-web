import { FiBook, FiHome, FiImage } from "react-icons/fi";

import type { Recipe } from "@/features/recipes/types";
import { cx } from "@/components/ui/cx";
import { difficultyKey, difficultyLabel } from "@/lib/i18n/labels";
import type { AppT } from "@/lib/i18n/useT";
import { formatDurationLabel } from "@/features/recipes/types";

/** Pastille d'un livre : emoji, sinon maison (livre du foyer) ou livre. */
export function BookIcon({
  emoji,
  isSystem,
  size = "md",
}: {
  emoji: string | null;
  isSystem: boolean;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <span className={cx("rb-bookicon", `rb-bookicon--${size}`, isSystem && "is-system")} aria-hidden="true">
      {isSystem ? <FiHome /> : emoji ? <span className="rb-bookicon__emoji">{emoji}</span> : <FiBook />}
    </span>
  );
}

/** Pastille de difficulté, teintée comme dans l'app (Facile = sauge, Moyen = accent, Expert = danger). */
export function DifficultyChip({ t, difficulty }: { t: AppT; difficulty: Recipe["difficulty"] }) {
  return (
    <span className={cx("rb-chip", "rb-chip--tone", `rb-tone--${difficultyKey(difficulty)}`)}>
      {difficultyLabel(t, difficulty)}
    </span>
  );
}

export function DurationChip({ duration }: { duration: string }) {
  return duration.trim() ? <span className="rb-chip">{formatDurationLabel(duration)}</span> : null;
}

/** Vignette d'une recette : couverture ou pastille « image ». `alt` vide quand le titre est affiché à côté. */
export function RecipeThumb({
  recipe,
  className,
  alt = "",
}: {
  recipe: Pick<Recipe, "coverImageUrl" | "imageUrls">;
  className?: string;
  alt?: string;
}) {
  const cover = recipe.coverImageUrl || recipe.imageUrls[0];
  return cover ? (
    <img className={className} src={cover} alt={alt} loading="lazy" />
  ) : (
    <span className={cx(className, "rb-thumb-empty")} aria-hidden="true">
      <FiImage />
    </span>
  );
}
