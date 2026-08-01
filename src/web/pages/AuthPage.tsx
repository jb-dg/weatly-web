import { useState, type FormEvent } from "react";
import { FiLock } from "react-icons/fi";

import bookIcon from "@/assets/images/book-icon.png";
import { supabase } from "@/lib/supabase";

export function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");

    const result =
      mode === "signin"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });

    if (result.error) {
      setMessage(result.error.message);
    } else if (mode === "signup") {
      setMessage("Compte créé. Confirme ton email si Supabase le demande.");
    }

    setSubmitting(false);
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
            <p className="handwritten auth-note">Installe-toi.</p>
            <h1>
              Le prochain grand repas de ta famille commence ici.
            </h1>
            <p>
              Planifie la semaine, rassemble les recettes et prépare les courses
              dans une interface web simple, chaude et lisible.
            </p>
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
          <div className="paper-tag handwritten">
            {mode === "signin" ? "Bon retour !" : "Nouveau départ !"}
          </div>
          <div className="auth-card-heading">
            <div>
              <h2>{mode === "signin" ? "Connexion" : "Créer un compte"}</h2>
              <p>
                {mode === "signin"
                  ? "Reprends là où tu t'étais arrêté."
                  : "Prépare ton espace cuisine familial."}
              </p>
            </div>
          </div>
          <form className="form-stack" onSubmit={submit}>
            <label>
              Adresse email
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                placeholder="chef@weatly.app"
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
                required
              />
            </label>
            {message ? <p className="form-message">{message}</p> : null}
            <button className="primary-button" type="submit" disabled={submitting}>
              {submitting
                ? "Préparation..."
                : mode === "signin"
                  ? "Entrer en cuisine"
                  : "Créer ma table"}
            </button>
          </form>

          <div className="auth-divider">
            <span>Ou synchroniser</span>
          </div>

          <div className="social-grid">
            <button className="social-btn" type="button" disabled>
              Google
            </button>
            <button className="social-btn" type="button" disabled>
              Apple
            </button>
          </div>

          <p className="auth-switch">
            {mode === "signin" ? "Nouveau ici ?" : "Déjà inscrit ?"}
            <button
              type="button"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            >
              {mode === "signin" ? "Créer un compte" : "Se connecter"}
            </button>
          </p>
          <div className="security-note">
            <FiLock />
            <span>Connexion protégée pour ton foyer</span>
          </div>
        </section>
      </main>
    </div>
  );
}
