import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { Trans } from "react-i18next";
import { FiArrowLeft, FiKey, FiLock } from "react-icons/fi";

import brandMark from "@/assets/images/brand-mark.png";
import { Button, ErrorBanner, TextField } from "@/components/ui";
import { APP_NAME } from "@/lib/appConfig";
import {
  APPLE_REVOKE_HELP_URL,
  clearAppleRevocation,
  hasAppleRevocationPending,
} from "@/lib/appleRevocation";
import { createAuthActions, type OAuthProvider } from "@/lib/auth/actions";
import { useAuth } from "@/lib/auth/AuthProvider";
import type { AuthLinkFailure } from "@/lib/auth/authRedirectError";
import { rememberRedirect } from "@/lib/auth/redirect";
import { LANGUAGE_PREFIX } from "@/seo/publicPages";
import i18n from "@/lib/i18n";
import { useT } from "@/lib/i18n/useT";
import { supabase } from "@/lib/supabase";
import {
  allPasswordRulesMet,
  validateEmail,
  validatePasswordPresence,
} from "@/lib/validation/auth";
import { authErrorKey, formatAuthError, type AuthErrorKey } from "@/web/utils/auth";

import { MailSent } from "./auth/MailSent";
import { PasswordField } from "./auth/PasswordField";
import { PasswordRules } from "./auth/PasswordRules";
import { SocialButtons } from "./auth/SocialButtons";
import "./auth/auth.css";

export type AuthView = "signin" | "signup" | "signupSent" | "forgot" | "forgotSent" | "newPassword";

type Notice = { message: string; key: AuthErrorKey | "linkExpired" | "signinFailed" | null };

// Connexion, inscription et mot de passe oublié en écrans distincts, comme
// dans l'app (AuthScreen) : un seul but par écran, erreurs de champ après une
// première tentative d'envoi seulement. « Nouveau mot de passe » s'ouvre depuis
// le lien de l'e-mail (route /auth/callback).
export function AuthPage({
  initialView = "signin",
  redirectTo = null,
  linkFailure = null,
}: {
  initialView?: "signin" | "signup" | "forgot" | "newPassword";
  /** Page à rouvrir après la connexion (déjà validée par safeRedirectPath). */
  redirectTo?: string | null;
  /** Pourquoi le retour d'URL (e-mail, Google, Apple) a échoué ; l'annulation n'affiche rien. */
  linkFailure?: AuthLinkFailure | null;
}) {
  const { t } = useT();
  const auth = useAuth();
  const actions = useMemo(() => createAuthActions(supabase.auth), []);
  const [view, setView] = useState<AuthView>(initialView);
  // Partagés entre écrans : l'e-mail saisi à la connexion est déjà là à
  // « Mot de passe oublié » et à « Créer un compte ».
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [socialBusy, setSocialBusy] = useState<OAuthProvider | null>(null);
  const [notice, setNotice] = useState<Notice | null>(
    linkFailure === "expired"
      ? { message: t("web:auth.linkExpired"), key: "linkExpired" }
      : linkFailure === "signin"
        ? { message: t("web:auth.socialFailed"), key: "signinFailed" }
        : null,
  );
  // Compte lié à Apple qui vient d'être supprimé : affiché une seule fois.
  const [appleHelp] = useState(hasAppleRevocationPending);
  useEffect(() => clearAppleRevocation(), []);
  const rulesId = useId();
  const cardRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  const busy = submitting || socialBusy !== null;
  const trimmedEmail = email.trim();

  // Au changement d'écran, le focus va au titre (lecteurs d'écran, clavier).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    cardRef.current?.querySelector<HTMLElement>("[data-auth-heading]")?.focus();
  }, [view]);

  const go = (next: AuthView) => {
    setView(next);
    setPassword("");
    setAttempted(false);
    setNotice(null);
  };

  const fail = (error: Error) => {
    setNotice({ message: formatAuthError(t, error), key: authErrorKey(error) });
  };

  const submitSignIn = async (event: FormEvent) => {
    event.preventDefault();
    setAttempted(true);
    if (validateEmail(email) || validatePasswordPresence(password)) return;
    setSubmitting(true);
    setNotice(null);
    const result = await actions.signIn({ email: trimmedEmail, password });
    setSubmitting(false);
    // Succès : la session arrive, la route renvoie vers la page demandée.
    if (!result.ok) fail(result.error);
  };

  const submitSignUp = async (event: FormEvent) => {
    event.preventDefault();
    setAttempted(true);
    if (validateEmail(email) || !allPasswordRulesMet(password)) return;
    setSubmitting(true);
    setNotice(null);
    rememberRedirect(redirectTo);
    const result = await actions.signUp({ email: trimmedEmail, password });
    setSubmitting(false);
    if (!result.ok) return fail(result.error);
    // Confirmation d'e-mail désactivée : Supabase connecte aussitôt et la route
    // prend le relais ; sinon, on dit d'aller lire ses mails.
    setPassword("");
    setView("signupSent");
  };

  const submitForgot = async (event: FormEvent) => {
    event.preventDefault();
    setAttempted(true);
    if (validateEmail(email)) return;
    setSubmitting(true);
    setNotice(null);
    rememberRedirect(redirectTo);
    const result = await actions.requestPasswordReset(trimmedEmail);
    setSubmitting(false);
    if (!result.ok) return fail(result.error);
    setView("forgotSent");
  };

  const submitNewPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!allPasswordRulesMet(password)) return;
    setSubmitting(true);
    setNotice(null);
    const result = await actions.updatePassword(password);
    setSubmitting(false);
    // Succès : USER_UPDATED retire le mode « nouveau mot de passe » et la route
    // ouvre l'app.
    if (!result.ok) fail(result.error);
  };

  const social = async (provider: OAuthProvider) => {
    if (busy) return;
    setSocialBusy(provider);
    setNotice(null);
    rememberRedirect(redirectTo);
    const result = await actions.signInWithProvider(provider);
    // En cas de succès le navigateur part chez le fournisseur : rien à mettre à jour.
    if (!result.ok) {
      setSocialBusy(null);
      fail(result.error);
    }
  };

  // Résultat d'un renvoi : null si parti, sinon le message traduit.
  const resend = (send: () => ReturnType<typeof actions.resendSignupConfirmation>) => async () => {
    const result = await send();
    return result.ok ? null : formatAuthError(t, result.error);
  };

  const banner = notice ? (
    <ErrorBanner
      message={notice.message}
      {...(notice.key === "auth:errors.wrongCredentials" && view === "signin"
        ? { onRetry: () => go("forgot"), retryLabel: t("auth:signIn.resetPasswordAction") }
        : notice.key === "auth:errors.accountExists" && view === "signup"
          ? { onRetry: () => go("signin"), retryLabel: t("auth:signUp.signInAction") }
          : {})}
    />
  ) : null;

  const emailField = (autoFocus = false) => (
    <TextField
      label={t("auth:fields.email")}
      type="email"
      value={email}
      onChange={(event) => setEmail(event.target.value)}
      placeholder={t("auth:fields.emailPlaceholder")}
      error={attempted ? (validateEmail(email) ?? undefined) : undefined}
      autoComplete="email"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      inputMode="email"
      autoFocus={autoFocus}
      disabled={busy}
    />
  );

  let card: ReactNode;
  let showTag = false;

  if (view === "signupSent") {
    card = (
      <>
        <MailSent
          title={t("auth:signUpSent.title")}
          intro={t("auth:signUpSent.intro")}
          email={trimmedEmail}
          note={t("web:auth.signUpSentNote")}
          tips={t("auth:signUpSent.tips", { appName: APP_NAME })}
          onResend={resend(() => actions.resendSignupConfirmation(trimmedEmail))}
          onChangeEmail={() => go("signup")}
        />
        <BackToSignIn onClick={() => go("signin")} />
      </>
    );
  } else if (view === "forgotSent") {
    card = (
      <>
        <MailSent
          title={t("auth:forgotSent.title")}
          // Même réponse que l'adresse ait un compte ou non : on ne révèle pas qui est inscrit.
          intro={t("auth:forgotSent.intro")}
          email={trimmedEmail}
          note={t("web:auth.forgotSentNote")}
          tips={t("auth:forgotSent.tips")}
          onResend={resend(() => actions.requestPasswordReset(trimmedEmail))}
          onChangeEmail={() => go("forgot")}
        />
        <BackToSignIn onClick={() => go("signin")} />
      </>
    );
  } else if (view === "newPassword") {
    const sessionEmail = auth.session?.user.email;
    const ready = allPasswordRulesMet(password);
    card = (
      <form className="auth-form" onSubmit={submitNewPassword} noValidate>
        <AuthHeading
          icon={<FiLock />}
          title={t("auth:newPassword.title")}
          text={
            sessionEmail
              ? t("auth:newPassword.text", { email: sessionEmail })
              : t("auth:newPassword.textNoEmail")
          }
        />
        {banner}
        <PasswordField
          label={t("auth:newPassword.label")}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder={t("auth:newPassword.placeholder")}
          autoComplete="new-password"
          autoFocus
          disabled={submitting}
          aria-describedby={rulesId}
        />
        <PasswordRules password={password} id={rulesId} />
        <Button type="submit" loading={submitting} disabled={!ready}>
          {t("auth:newPassword.submit")}
        </Button>
        {!ready && password ? <p className="auth-hint">{t("auth:newPassword.missingRule")}</p> : null}
      </form>
    );
  } else if (view === "forgot") {
    card = (
      <form className="auth-form" onSubmit={submitForgot} noValidate>
        <AuthHeading icon={<FiKey />} title={t("auth:forgot.title")} text={t("auth:forgot.text")} />
        {banner}
        {emailField(!email)}
        <Button type="submit" loading={submitting}>
          {t("auth:forgot.submit")}
        </Button>
        <p className="auth-switch">
          {t("auth:forgot.footerText")}
          <button type="button" onClick={() => go("signin")}>
            {t("auth:forgot.footerLink")}
          </button>
        </p>
      </form>
    );
  } else if (view === "signup") {
    showTag = true;
    card = (
      <form className="auth-form" onSubmit={submitSignUp} noValidate>
        <AuthHeading title={t("auth:signUp.title")} text={t("auth:signUp.text")} />
        <SocialButtons mode="signUp" busyProvider={socialBusy} disabled={busy} onPress={social} />
        {banner}
        {emailField()}
        <PasswordField
          label={t("auth:fields.password")}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder={t("auth:fields.newPasswordPlaceholder")}
          error={
            attempted && !allPasswordRulesMet(password) ? t("auth:validation.rulesNotMet") : undefined
          }
          autoComplete="new-password"
          disabled={busy}
          aria-describedby={rulesId}
        />
        <PasswordRules password={password} id={rulesId} />
        <Button type="submit" loading={submitting} disabled={socialBusy !== null}>
          {t("auth:signUp.submit")}
        </Button>
        <p className="auth-legal">
          <Trans
            t={t}
            i18nKey="auth:signUp.legal"
            values={{ appName: APP_NAME }}
            components={{
              privacyLink: (
                <a
                  href={`${LANGUAGE_PREFIX[i18n.language === "en" ? "en" : "fr"]}/privacy`}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              ),
            }}
          />
        </p>
        <p className="auth-switch">
          {t("auth:signUp.footerText")}
          <button type="button" onClick={() => go("signin")} disabled={busy}>
            {t("auth:signUp.footerLink")}
          </button>
        </p>
      </form>
    );
  } else {
    showTag = true;
    card = (
      <form className="auth-form" onSubmit={submitSignIn} noValidate>
        <AuthHeading
          script={t("auth:signIn.script")}
          title={t("auth:signIn.title")}
          text={t("auth:signIn.text")}
        />
        {appleHelp ? (
          <div className="auth-notice" role="status">
            <strong>{t("profile:account.appleRevoke.title")}</strong>
            <p>{t("profile:account.appleRevoke.message")}</p>
            <a href={APPLE_REVOKE_HELP_URL} target="_blank" rel="noopener noreferrer">
              {t("profile:account.appleRevoke.open")}
            </a>
          </div>
        ) : null}
        <SocialButtons mode="signIn" busyProvider={socialBusy} disabled={busy} onPress={social} />
        {banner}
        {emailField()}
        <PasswordField
          label={t("auth:fields.password")}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (notice?.key === "auth:errors.wrongCredentials") setNotice(null);
          }}
          placeholder={t("auth:fields.passwordPlaceholder")}
          error={attempted ? (validatePasswordPresence(password) ?? undefined) : undefined}
          autoComplete="current-password"
          disabled={busy}
        />
        <button type="button" className="auth-link" onClick={() => go("forgot")}>
          {t("auth:signIn.forgotLink")}
        </button>
        <Button type="submit" loading={submitting} disabled={socialBusy !== null}>
          {t("auth:signIn.submit")}
        </Button>
        <p className="auth-switch">
          {t("auth:signIn.footerText")}
          <button type="button" onClick={() => go("signup")} disabled={busy}>
            {t("auth:signIn.footerLink")}
          </button>
        </p>
      </form>
    );
  }

  return (
    <div className="auth-shell">
      <header className="auth-topbar">
        <div className="brand large">
          <span className="brand-mark">
            <img src={brandMark} alt="" width="30" height="30" />
          </span>
          <span>{APP_NAME}</span>
        </div>
        <Link className="auth-back-link" to="/">
          {t("web:auth.backHome")}
        </Link>
      </header>

      <main className="auth-page">
        <div className="auth-glow auth-glow-left" />
        <div className="auth-glow auth-glow-right" />

        <section className="auth-hero">
          <div className="auth-copy">
            <p className="handwritten auth-note">{t("auth:signIn.script")}</p>
            <h1>{t("web:auth.heroTitle")}</h1>
            <p>{t("web:auth.heroText")}</p>
          </div>
          <div className="household-strip" aria-label={t("web:landing.householdStripLabel")}>
            <div className="avatar-stack avatar-stack--decor" aria-hidden="true">
              <span className="member-avatar">S</span>
              <span className="member-avatar">J</span>
              <span className="member-avatar">M</span>
            </div>
            <p>{t("web:landing.householdStrip")}</p>
          </div>
        </section>

        <section className="auth-card" ref={cardRef}>
          {showTag ? <div className="paper-tag handwritten">{t("web:auth.tag")}</div> : null}
          {card}
          <div className="security-note">
            <FiLock aria-hidden="true" />
            <span>{t("web:auth.securityNote")}</span>
          </div>
        </section>
      </main>
    </div>
  );
}

function AuthHeading({
  icon,
  script,
  title,
  text,
}: {
  icon?: ReactNode;
  script?: string;
  title: string;
  text: string;
}) {
  return (
    <div className="auth-heading">
      {icon ? (
        <span className="auth-heading__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {script ? <p className="handwritten auth-heading__script">{script}</p> : null}
      <h2 className="auth-heading__title" data-auth-heading tabIndex={-1}>
        {title}
      </h2>
      <p className="auth-heading__text">{text}</p>
    </div>
  );
}

function BackToSignIn({ onClick }: { onClick: () => void }) {
  const { t } = useT();
  return (
    <button type="button" className="auth-link auth-link--center" onClick={onClick}>
      <FiArrowLeft aria-hidden="true" /> {t("auth:mailSent.backToSignIn")}
    </button>
  );
}
