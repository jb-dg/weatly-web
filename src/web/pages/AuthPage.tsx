import { useState, type FormEvent } from "react";
import { FiLock } from "react-icons/fi";

import bookIcon from "@/assets/images/book-icon.png";
import { supabase } from "@/lib/supabase";
import { formatAuthError } from "@/web/utils/auth";

type OAuthProvider = "google" | "apple";

export function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [socialSubmitting, setSocialSubmitting] = useState<OAuthProvider | null>(null);

  const busy = submitting || !!socialSubmitting;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");

    const result =
      mode === "signin"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });

    if (result.error) {
      setMessage(formatAuthError(result.error));
    } else if (mode === "signup") {
      setMessage("Vérifie ta boîte mail pour confirmer ton compte.");
    }

    setSubmitting(false);
  };

  const signInWithProvider = async (provider: OAuthProvider) => {
    if (busy) return;
    setSocialSubmitting(provider);
    setMessage("");

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/` },
    });

    if (error) {
      setMessage(formatAuthError(error));
      setSocialSubmitting(null);
    }
    // On success the browser navigates away to the provider, so no further state update is needed.
  };

  return (
    <div className="auth-shell">
      <div className="grain-overlay" />
      <header className="auth-topbar">
        <div className="brand large">
          <span className="brand-mark">
            <img src={bookIcon} alt="" />
          </span>
          <span>Weatly</span>
        </div>
        <a className="auth-back-link" href="/">
          Retour à l'accueil
        </a>
      </header>

      <main className="auth-page">
        <div className="auth-glow auth-glow-left" />
        <div className="auth-glow auth-glow-right" />

        <section className="auth-hero">
          <div className="auth-copy">
            <p className="handwritten auth-note">Installe-toi confortablement.</p>
            <h1>
              Le prochain grand repas de ta famille commence ici.
            </h1>
            <p>Synchronise ta cuisine sur tous tes appareils.</p>
          </div>
          <div className="household-strip" aria-label="Foyer partagé">
            <div className="avatar-stack">
              <span>S</span>
              <span>J</span>
              <span>M</span>
            </div>
            <p>Synchronisé avec toute la cuisine.</p>
          </div>
        </section>

        <section className="auth-card">
          <div className="paper-tag handwritten">Bienvenue !</div>
          <div className="auth-card-heading">
            <div>
              <h2>{mode === "signin" ? "Connexion" : "Créer un compte"}</h2>
              <p>
                {mode === "signin"
                  ? "Gère tes menus, recettes et courses au même endroit."
                  : "Crée ton espace cuisine et invite ta famille."}
              </p>
            </div>
          </div>
          <form className="form-stack" onSubmit={submit}>
            <label>
              Adresse e-mail
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                placeholder="chef@weatly.app"
                disabled={busy}
                required
              />
            </label>
            <label>
              Mot de passe
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                minLength={6}
                placeholder="••••••••"
                disabled={busy}
                required
              />
            </label>
            {message ? <p className="form-message">{message}</p> : null}
            <button className="primary-button" type="submit" disabled={busy}>
              {submitting
                ? mode === "signin"
                  ? "Connexion..."
                  : "Création..."
                : mode === "signin"
                  ? "Se connecter"
                  : "Créer mon compte"}
            </button>
          </form>

          <div className="auth-divider">
            <span>Ou continuer avec</span>
          </div>

          <div className="social-grid">
            <button
              className="social-btn"
              type="button"
              onClick={() => void signInWithProvider("google")}
              disabled={busy}
            >
              {socialSubmitting === "google" ? "Connexion..." : "Google"}
            </button>
            <button
              className="social-btn"
              type="button"
              onClick={() => void signInWithProvider("apple")}
              disabled={busy}
            >
              {socialSubmitting === "apple" ? "Connexion..." : "Apple"}
            </button>
          </div>

          <p className="auth-switch">
            {mode === "signin" ? "Nouveau ici ?" : "Déjà un compte ?"}
            <button
              type="button"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              disabled={busy}
            >
              {mode === "signin" ? "Créer un compte" : "Se connecter"}
            </button>
          </p>
          <div className="security-note">
            <FiLock />
            <span>Sécurisé comme une recette de famille</span>
          </div>
        </section>
      </main>
    </div>
  );
}
