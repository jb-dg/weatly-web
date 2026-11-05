import { Link } from "react-router";
import { FiShoppingCart } from "react-icons/fi";

import { useT } from "@/lib/i18n/useT";

/** Résumé des courses (ShoppingSummaryCard de l'app) : articles restant à acheter. */
export function ShoppingSummaryCard({ remaining, loading }: { remaining: number; loading: boolean }) {
  const { t } = useT();
  return (
    <Link className="hm-card hm-shopping" to="/shopping-list">
      <span className="hm-shopping__icon" aria-hidden="true">
        <FiShoppingCart />
      </span>
      <span className="hm-shopping__text">
        <strong>
          {loading
            ? "…"
            : remaining > 0
              ? t("home:shopping.remaining", { count: remaining })
              : t("home:shopping.upToDate")}
        </strong>
        <span>{t("home:shopping.seeList")}</span>
      </span>
    </Link>
  );
}
