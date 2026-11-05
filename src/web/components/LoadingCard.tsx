import { useT } from "@/lib/i18n/useT";

export function LoadingCard() {
  const { t } = useT();
  return (
    <article className="soft-panel" aria-busy="true">
      <div className="spinner small" />
      <p role="status">{t("common:loading")}</p>
    </article>
  );
}
