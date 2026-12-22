// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Le client Supabase (167 Ko) n'est chargé ni pour un visiteur sans session sur une
// page publique, ni jamais pendant le pré-rendu ; il l'est ailleurs ou avec une session.
const loaded = vi.hoisted(() => ({ supabase: vi.fn() }));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      // Le client est « chargé » quand l'état de la session lui est demandé.
      getSession: async () => {
        loaded.supabase();
        return { data: { session: null } };
      },
    },
  },
}));
vi.mock("@/lib/auth/consumeAuthRedirect", () => ({
  consumeAuthRedirect: async () => ({ recovery: false, failed: false, failure: null }),
}));

const renderAt = async (path: string) => {
  const { AuthProvider, useAuth } = await import("@/lib/auth/AuthProvider");
  const Status = () => <p>{useAuth().status}</p>;
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Status />
      </AuthProvider>
    </MemoryRouter>,
  );
};

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  window.localStorage.clear();
});

describe("chargement paresseux du client Supabase", () => {
  it("page publique sans session enregistrée : déconnecté, client non chargé", async () => {
    await renderAt("/privacy");
    await waitFor(() => expect(screen.getByText("signedOut")).toBeInTheDocument());
    expect(loaded.supabase).not.toHaveBeenCalled();
  });

  it("page publique avec une session enregistrée : le client est chargé", async () => {
    window.localStorage.setItem("sb-abc-auth-token", "{}");
    await renderAt("/en/support");
    await waitFor(() => expect(loaded.supabase).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText("signedOut")).toBeInTheDocument());
  });

  it("page privée ou connexion : le client est chargé", async () => {
    await renderAt("/login");
    await waitFor(() => expect(loaded.supabase).toHaveBeenCalled());
  });
});
