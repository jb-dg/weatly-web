import { useEffect, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import { useNavigate, useSearchParams } from "react-router";

import { safeRedirectPath } from "@/lib/auth/redirect";
import { useT } from "@/lib/i18n/useT";
import { markOnboardingCompleted } from "@/lib/onboarding";
import { ConfirmModal } from "@/web/components/ConfirmModal";
import { LoadingScreen } from "@/web/components/LoadingScreen";
import { HouseholdStep } from "./HouseholdStep";
import { InviteStep } from "./InviteStep";
import { PhotoStep } from "./PhotoStep";
import { PseudoStep } from "./PseudoStep";
import { canGoBack, resolveStep, StepHeader, TOTAL_STEPS, type Step } from "./parts";
import { useOnboardingFlow } from "./useOnboardingFlow";
import "./onboarding.css";

const parseStep = (value: string | null): Step => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= TOTAL_STEPS ? (parsed as Step) : 1;
};

// Parcours de premier lancement, comme l'app : pseudo → photo (facultative) →
// foyer (facultatif) → inviter (seulement après avoir créé un foyer). L'étape est
// dans l'URL (?step=) : le retour du navigateur revient à l'étape précédente
// là où l'app l'autorise (étapes 2 et 3 seulement).
export function OnboardingPage({ session }: { session: Session }) {
  const { t } = useT();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const flow = useOnboardingFlow(session);
  const userId = session.user.id;
  const finishingRef = useRef(false);

  // Page demandée avant le parcours (lien profond), rouverte à la fin.
  const target = safeRedirectPath(params.get("redirect"));
  const destination = target && !target.startsWith("/onboarding") ? target : "/home";

  const goToStep = (next: Step, replace = false) => {
    const search = new URLSearchParams(params);
    search.set("step", String(next));
    void navigate({ search: `?${search.toString()}` }, { replace });
  };

  // La colonne n'est écrite qu'ici (fin ou « plus tard ») ; une erreur d'écriture
  // n'empêche pas d'entrer : le parcours se reproposera à la prochaine connexion.
  const finish = async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    try {
      await markOnboardingCompleted(userId);
    } catch (error) {
      console.warn("mark onboarding completed", error);
    }
    void navigate(destination, { replace: true });
  };

  // Un foyer apparu pendant l'étape foyer : admin d'un foyer neuf → inviter ;
  // foyer existant rejoint → terminé. Une fois le foyer créé, plus de retour.
  const requested = parseStep(params.get("step"));
  const ownsHousehold = !!flow.household && flow.isOwner;
  const joinedExisting = !flow.loading && requested === 3 && !!flow.household && !flow.isOwner;
  const step = resolveStep(requested, { ownsHousehold, createdHousehold: flow.createdHousehold });

  useEffect(() => {
    if (joinedExisting) void finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joinedExisting]);

  // Focus : champ de l'étape 1 (autoFocus), titre de l'étape pour les suivantes.
  useEffect(() => {
    if (flow.loading || step === 1) return;
    document.getElementById("onb-title")?.focus();
  }, [step, flow.loading]);

  if (flow.loading) return <LoadingScreen label={t("common:loading")} />;

  return (
    <main className="onb-shell">
      <div className="grain-overlay" />
      <div className="onb-card">
        <StepHeader step={step} onBack={canGoBack(step) ? () => goToStep((step - 1) as Step, true) : undefined} />
        {step === 1 ? (
          <PseudoStep flow={flow} userId={userId} onDone={() => goToStep(2)} />
        ) : step === 2 ? (
          <PhotoStep flow={flow} onDone={() => goToStep(3)} />
        ) : step === 3 ? (
          <HouseholdStep flow={flow} onLater={() => void finish()} />
        ) : (
          <InviteStep flow={flow} onDone={() => void finish()} />
        )}
      </div>

      {flow.shareOffer ? (
        <ConfirmModal
          title={t("profile:household.shareContent.title")}
          message={t("profile:household.shareContent.message", {
            content: [
              flow.shareOffer.counts.recipes > 0 &&
                t("profile:household.shareContent.recipes", { count: flow.shareOffer.counts.recipes }),
              flow.shareOffer.counts.books > 0 &&
                t("profile:household.shareContent.books", { count: flow.shareOffer.counts.books }),
              flow.shareOffer.counts.shopping > 0 &&
                t("profile:household.shareContent.shopping", { count: flow.shareOffer.counts.shopping }),
              flow.shareOffer.counts.menus > 0 &&
                t("profile:household.shareContent.menus", { count: flow.shareOffer.counts.menus }),
            ]
              .filter(Boolean)
              .join(", "),
          })}
          confirmLabel={t("profile:household.shareContent.share")}
          cancelLabel={t("profile:household.shareContent.keep")}
          onConfirm={() => flow.shareOffer?.resolve(true)}
          onCancel={() => flow.shareOffer?.resolve(false)}
        />
      ) : null}
    </main>
  );
}
