import { useEffect, useState } from "react";

import { cx } from "./cx";
import { Skeleton } from "./Spinner";

export type AvatarSize = "sm" | "md" | "lg";

/** Avatar : photo, sinon initiale du nom. `alt` vide par défaut (le nom est affiché à côté). */
export function Avatar({
  src,
  name,
  alt = "",
  size = "md",
  loading = false,
  className,
}: {
  src?: string | null;
  name: string;
  alt?: string;
  size?: AvatarSize;
  loading?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (loading) return <Skeleton className={cx("ui-avatar", `ui-avatar--${size}`, className)} />;
  const initial = (Array.from(name.trim())[0] ?? "").toUpperCase();
  const showImage = Boolean(src) && !failed;
  return (
    <span className={cx("ui-avatar", `ui-avatar--${size}`, className)}>
      {showImage ? (
        <img src={src ?? undefined} alt={alt} onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden={alt === "" ? "true" : undefined} aria-label={alt || undefined} role={alt ? "img" : undefined}>
          {initial}
        </span>
      )}
    </span>
  );
}
