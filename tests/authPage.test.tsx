// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  resend: vi.fn(),
  updateUser: vi.fn(),
  signInWithOAuth: vi.fn(),
}));
vi.mock("@/lib/supabase", () => ({ supabase: { auth } }));

import i18n from "@/lib/i18n";
import { AuthPage } from "@/web/pages/AuthPage";

const ok = { data: {}, error: null };
const renderPage = (props: Parameters<typeof AuthPage>[0] = {}) =>
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <AuthPage {...props} />
      </MemoryRouter>
    </I18nextProvider>,
  );

vi.setConfig({ testTimeout: 30_000 });

beforeEach(async () => {
  vi.clearAllMocks();
  Object.values(auth).forEach((fn) => fn.mockResolvedValue(ok));
  await i18n.changeLanguage("fr");
});

describe("écran d'authentification", () => {
  it("connexion : erreurs de champ seulement après un envoi, puis appel Supabase", async () => {
    const user = userEvent.setup({ delay: null });
    renderPage();
    expect(screen.queryByText("L'email est requis.")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Se connecter" }));
    expect(screen.getByText("L'email est requis.")).toBeInTheDocument();
    expect(auth.signInWithPassword).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Email"), "toi@exemple.fr");
    await user.type(screen.getByLabelText("Mot de passe"), "abc12345");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "toi@exemple.fr", password: "abc12345" });
  });

  it("après la suppression d'un compte lié à Apple : explique, avec le lien, une seule fois", () => {
    sessionStorage.setItem("weatly:apple-revoke-help", "1");
    const { unmount } = renderPage();
    expect(screen.getByRole("status")).toHaveTextContent(
      "La connexion avec Apple n’a pas pu être retirée automatiquement. Tu peux la retirer depuis les réglages de ton compte Apple.",
    );
    expect(screen.getByRole("link", { name: "Voir comment faire" })).toHaveAttribute(
      "href",
      "https://support.apple.com/102571",
    );
    unmount();
    renderPage();
    expect(screen.queryByText("Compte supprimé")).toBeNull();
  });

  it("identifiants refusés : message de l'app et accès à la réinitialisation", async () => {
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: new Error("Invalid login credentials") });
    const user = userEvent.setup({ delay: null });
    renderPage();
    await user.type(screen.getByLabelText("Email"), "toi@exemple.fr");
    await user.type(screen.getByLabelText("Mot de passe"), "mauvais1");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Email ou mot de passe incorrect.");
    await user.click(screen.getByRole("button", { name: "Réinitialiser mon mot de passe" }));
    expect(screen.getByRole("heading", { name: /Mot de passe oublié/ })).toBeInTheDocument();
    // L'e-mail saisi est conservé d'un écran à l'autre.
    expect(screen.getByLabelText("Email")).toHaveValue("toi@exemple.fr");
  });

  it("Apple est masqué par défaut, Google est proposé", () => {
    renderPage();
    expect(screen.getByRole("button", { name: /Google/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Apple/ })).toBeNull();
  });

  it("inscription : règles cochées en direct, envoi bloqué puis écran « Vérifie tes mails »", async () => {
    const user = userEvent.setup({ delay: null });
    renderPage({ initialView: "signup" });
    await user.type(screen.getByLabelText("Email"), "toi@exemple.fr");
    await user.type(screen.getByLabelText("Mot de passe"), "abcdefgh");
    const rules = screen.getAllByRole("listitem");
    expect(rules[0]).toHaveAttribute("data-met");
    expect(rules[1]).not.toHaveAttribute("data-met");
    // État lu par les lecteurs d'écran, pas seulement la coche.
    expect(rules[0]).toHaveTextContent("Règle respectée");
    expect(rules[1]).toHaveTextContent("Règle manquante");

    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(auth.signUp).not.toHaveBeenCalled();
    expect(screen.getByText("Le mot de passe ne respecte pas encore les règles.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Mot de passe"), "1");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(auth.signUp).toHaveBeenCalledTimes(1);
    expect(auth.signUp.mock.calls[0][0].options.emailRedirectTo).toMatch(/\/auth\/callback$/);
    expect(await screen.findByRole("heading", { name: "Vérifie tes mails" })).toBeInTheDocument();
    expect(screen.getByText("toi@exemple.fr")).toBeInTheDocument();
  });

  it("compte déjà existant : message et lien vers la connexion", async () => {
    auth.signUp.mockResolvedValue({ data: {}, error: new Error("User already registered") });
    const user = userEvent.setup({ delay: null });
    renderPage({ initialView: "signup" });
    await user.type(screen.getByLabelText("Email"), "toi@exemple.fr");
    await user.type(screen.getByLabelText("Mot de passe"), "abc12345");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Un compte existe déjà avec cet email");
    await user.click(within(screen.getByRole("alert")).getByRole("button", { name: "Se connecter" }));
    expect(screen.getByRole("heading", { name: "Bon retour !" })).toBeInTheDocument();
  });

  it("mot de passe oublié : lien envoyé, renvoi bloqué 60 s puis possible", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });
      renderPage({ initialView: "forgot" });
      await user.type(screen.getByLabelText("Email"), "toi@exemple.fr");
      await user.click(screen.getByRole("button", { name: "Recevoir le lien" }));
      expect(await screen.findByRole("heading", { name: "Lien envoyé" })).toBeInTheDocument();
      expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("toi@exemple.fr", {
        redirectTo: expect.stringMatching(/\/auth\/callback$/),
      });
      const resend = screen.getByRole("button", { name: /Renvoyer/ });
      expect(resend).toBeDisabled();
      expect(resend).toHaveTextContent("Renvoyer (");
      // Une seconde à la fois : le minuteur suivant n'est posé qu'après le rendu.
      for (let second = 0; second < 61; second += 1) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
        });
      }
      await waitFor(() => expect(screen.getByRole("button", { name: "Renvoyer" })).toBeEnabled());
      await user.click(screen.getByRole("button", { name: "Renvoyer" }));
      expect(auth.resetPasswordForEmail).toHaveBeenCalledTimes(2);
      expect(await screen.findByText("Email renvoyé.")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("nouveau mot de passe : bouton bloqué tant que les règles manquent, puis updateUser", async () => {
    const user = userEvent.setup({ delay: null });
    renderPage({ initialView: "newPassword" });
    const submit = screen.getByRole("button", { name: "Enregistrer et me connecter" });
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText("Nouveau mot de passe"), "abcdefgh");
    expect(screen.getByText("Il manque une règle pour continuer.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Nouveau mot de passe"), "9");
    await user.click(submit);
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "abcdefgh9" });
  });

  it("même mot de passe que l'ancien : message de l'app", async () => {
    auth.updateUser.mockResolvedValue({
      data: {},
      error: new Error("New password should be different from the old password."),
    });
    const user = userEvent.setup({ delay: null });
    renderPage({ initialView: "newPassword" });
    await user.type(screen.getByLabelText("Nouveau mot de passe"), "abcdefgh9");
    await user.click(screen.getByRole("button", { name: "Enregistrer et me connecter" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Choisis un mot de passe différent de l'ancien.");
  });

  it("lien expiré : message sur l'écran de connexion", () => {
    renderPage({ linkFailure: "expired" });
    expect(screen.getByRole("alert")).toHaveTextContent(/expiré/);
  });

  it("échec Google/Apple : message distinct du lien expiré", () => {
    renderPage({ linkFailure: "signin" });
    expect(screen.getByRole("alert")).toHaveTextContent("Google ou Apple n'a pas abouti");
    expect(screen.getByRole("alert")).not.toHaveTextContent(/expiré/);
  });

  it("annulation : aucun message", () => {
    renderPage({ linkFailure: "cancelled" });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
