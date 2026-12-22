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
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src]);
  if (loading) return <Skeleton className={cx("ui-avatar", `ui-avatar--${size}`, className)} />;
  const initial = (Array.from(name.trim())[0] ?? "").toUpperCase();
  const showImage = Boolean(src) && !failed;
  // L'initiale reste dessous tant que la photo n'est pas chargée (ou si elle ne
  // s'affiche pas) : jamais de disque vide.
  return (
    <span className={cx("ui-avatar", `ui-avatar--${size}`, className)}>
      <span
        aria-hidden={alt === "" || showImage ? "true" : undefined}
        aria-label={!showImage && alt ? alt : undefined}
        role={!showImage && alt ? "img" : undefined}
      >
        {initial}
      </span>
      {showImage ? (
        <img
          src={src ?? undefined}
          alt={alt}
          data-loaded={loaded ? "true" : undefined}
          ref={(img) => {
            if (img?.complete && img.naturalWidth > 0) setLoaded(true);
          }}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      ) : null}
    </span>
  );
}
