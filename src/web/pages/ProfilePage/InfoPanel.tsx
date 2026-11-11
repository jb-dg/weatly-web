import { FiCheck, FiImage } from "react-icons/fi";

import { Avatar, Button, TextField } from "@/components/ui";
import { PSEUDO_MAX, PSEUDO_MIN } from "@/lib/pseudo";
import { useT } from "@/lib/i18n/useT";
import { usePseudoAvailability } from "@/web/hooks/usePseudoAvailability";
import { Card } from "./parts";
import type { ProfileState } from "./useProfile";

// « Mes informations » : e-mail, photo et pseudo (avec disponibilité en direct), comme
// ProfileInfoContent de l'app.
export function InfoPanel({ state }: { state: ProfileState }) {
  const { t } = useT();
  const trimmed = state.pseudo.trim();
  const availability = usePseudoAvailability(state.pseudo, state.userId, trimmed === state.savedPseudo);
  const taken = availability === "taken";
  const error = state.pseudoError ?? (taken ? t("profile:pseudo.taken") : undefined);

  return (
    <Card>
      <div>
        <p className="pf-label">{t("profile:info.email")}</p>
        <p className="pf-value">{state.userEmail}</p>
      </div>

      <div className="pf-section">
        <p className="pf-label" id="pf-photo-label">
          {t("profile:info.photo")}
        </p>
        <div className="pf-photo" role="group" aria-labelledby="pf-photo-label">
          <Avatar src={state.avatarUrl} name={state.displayName} size="lg" />
          <Button
            variant="secondary"
            loading={state.uploadingAvatar}
            loadingLabel={t("common:sending")}
            onClick={() => void state.pickAvatar()}
          >
            <FiImage aria-hidden="true" /> {t("profile:info.choosePhoto")}
          </Button>
        </div>
      </div>

      <form
        className="pf-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!taken) void state.submitPseudo();
        }}
      >
        <TextField
          label={t("profile:info.pseudo")}
          placeholder={t("profile:info.pseudoPlaceholder")}
          hint={t("profile:info.pseudoHelper")}
          value={state.pseudo}
          onChange={(event) => state.setPseudo(event.target.value)}
          error={error}
          loading={availability === "checking" || state.loadingProfile}
          maxLength={PSEUDO_MAX}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="nickname"
          spellCheck={false}
          minLength={PSEUDO_MIN}
        />
        <p className="pf-ok" role="status">
          {availability === "available" ? (
            <>
              <FiCheck aria-hidden="true" /> {t("onboarding:pseudo.available")}
            </>
          ) : (
            state.pseudoSuccess
          )}
        </p>
        <Button
          type="submit"
          disabled={taken || state.loadingProfile}
          loading={state.savingPseudo}
          loadingLabel={t("common:saving")}
        >
          {t("common:actions.save")}
        </Button>
      </form>
    </Card>
  );
}
