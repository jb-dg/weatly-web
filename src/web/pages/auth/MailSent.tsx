import { useEffect, useState } from "react";
import { FiCheck, FiMail, FiRefreshCw } from "react-icons/fi";

import { Button } from "@/components/ui";
import { formatCountdown, RESEND_DELAY_S } from "@/lib/auth/mailSent";
import { useT } from "@/lib/i18n/useT";

// « Vérifie tes mails » (inscription) et « Lien envoyé » (mot de passe oublié) :
// l'écran ne dit qu'une chose, va lire tes mails. Renvoi possible après 60 s
// (Supabase limite de toute façon), puis changement d'adresse.
export function MailSent({
  title,
  intro,
  email,
  note,
  tips,
  onResend,
  onChangeEmail,
}: {
  title: string;
  intro: string;
  email: string;
  note: string;
  tips: string;
  /** Renvoie null si l'e-mail est parti, sinon le message d'erreur traduit. */
  onResend: () => Promise<string | null>;
  onChangeEmail: () => void;
}) {
  const { t } = useT();
  const [cooldown, setCooldown] = useState(RESEND_DELAY_S);
  const [resending, setResending] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; failed: boolean } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const resend = async () => {
    setResending(true);
    setFeedback(null);
    const error = await onResend();
    setResending(false);
    if (error === null) {
      setFeedback({ text: t("auth:mailSent.resent"), failed: false });
      setCooldown(RESEND_DELAY_S);
    } else {
      setFeedback({ text: error || t("auth:mailSent.resendFailed"), failed: true });
    }
  };

  return (
    <div className="auth-mail">
      <div className="auth-mail__hero">
        <span className="auth-mail__bubble" aria-hidden="true">
          <FiMail />
          <span className="auth-mail__check">
            <FiCheck />
          </span>
        </span>
        <h2 className="auth-heading__title" data-auth-heading tabIndex={-1}>
          {title}
        </h2>
        <p className="auth-heading__text">
          {intro}
          <br />
          <strong className="auth-mail__email">{email}</strong>
        </p>
      </div>
      <p className="auth-mail__note">{note}</p>

      <div className="auth-mail__help">
        <h3 className="auth-mail__help-title">{t("auth:mailSent.nothingReceived")}</h3>
        <p className="auth-heading__text">{tips}</p>
        <div className="auth-mail__actions">
          <Button
            variant="secondary"
            size="sm"
            disabled={cooldown > 0}
            loading={resending}
            onClick={() => void resend()}
          >
            <FiRefreshCw aria-hidden="true" />
            {resending
              ? t("auth:mailSent.sending")
              : cooldown > 0
                ? t("auth:mailSent.resendIn", { countdown: formatCountdown(cooldown) })
                : t("auth:mailSent.resend")}
          </Button>
          <Button variant="secondary" size="sm" onClick={onChangeEmail}>
            {t("auth:mailSent.changeEmail")}
          </Button>
        </div>
        <p
          className="auth-mail__feedback"
          role={feedback?.failed ? "alert" : "status"}
          data-failed={feedback?.failed || undefined}
        >
          {feedback?.text}
        </p>
      </div>
    </div>
  );
}
