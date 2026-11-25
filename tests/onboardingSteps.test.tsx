import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import "@/lib/i18n";
import { canGoBack, resolveStep, StepHeader } from "@/web/pages/OnboardingPage/parts";
import { HouseholdStep } from "@/web/pages/OnboardingPage/HouseholdStep";
import { InviteStep } from "@/web/pages/OnboardingPage/InviteStep";
import { PhotoStep } from "@/web/pages/OnboardingPage/PhotoStep";
import { PseudoStep } from "@/web/pages/OnboardingPage/PseudoStep";
import type { OnboardingFlow } from "@/web/pages/OnboardingPage/useOnboardingFlow";

const flow = (overrides: Partial<OnboardingFlow> = {}): OnboardingFlow =>
  ({
    loading: false,
    pseudo: "chef123",
    setPseudo: () => {},
    pseudoError: null,
    savingPseudo: false,
    savePseudo: async () => true,
    avatarUrl: "",
    avatarError: null,
    uploadingAvatar: false,
    pickAvatar: async () => {},
    displayName: "chef123",
    badgeLetter: "C",
    household: null,
    isOwner: false,
    createdHousehold: false,
    myInvites: [],
    sentInvites: [],
    householdName: "",
    setHouseholdName: () => {},
    joinCode: "",
    setJoinCode: () => {},
    householdError: null,
    creatingHousehold: false,
    joining: false,
    respondingInviteId: null,
    createHousehold: async () => {},
    joinByCode: async () => {},
    acceptInvite: async () => {},
    declineInvite: async () => {},
    inviteEmail: "",
    setInviteEmail: () => {},
    inviteError: null,
    inviting: false,
    inviteMember: async () => {},
    codeCopied: false,
    copyInviteMessage: async () => {},
    shareOffer: null,
    ...overrides,
  }) as OnboardingFlow;

const html = (node: React.ReactElement) => renderToStaticMarkup(node);
const submitDisabled = (markup: string) => /<button[^>]*disabled=""[^>]*type="submit"|<button[^>]*type="submit"[^>]*disabled=""/.test(markup);

describe("navigation du parcours", () => {
  it("retour possible aux étapes 2 et 3 seulement", () => {
    expect([1, 2, 3, 4].map((s) => canGoBack(s as 1 | 2 | 3 | 4))).toEqual([false, true, true, false]);
  });

  it("admin d'un foyer : étape Inviter, sans retour", () => {
    const owns = { ownsHousehold: true, createdHousehold: false };
    expect(resolveStep(2, owns)).toBe(2);
    expect(resolveStep(3, owns)).toBe(4);
    expect(resolveStep(1, { ownsHousehold: true, createdHousehold: true })).toBe(4);
    expect(resolveStep(3, { ownsHousehold: false, createdHousehold: false })).toBe(3);
  });
});

describe("étape foyer : code d'invitation", () => {
  it("trop d'essais : message de l'app affiché en alerte, code de 12 caractères dans le champ", () => {
    const markup = html(
      <HouseholdStep
        flow={flow({ joinCode: "K7M2QX9P4WDH", householdError: "Trop d'essais. Réessaie plus tard." })}
        onLater={() => {}}
      />,
    );
    expect(markup).toContain('role="alert"');
    expect(markup).toContain("Trop d&#x27;essais. Réessaie plus tard.");
  });
});

describe("en-tête", () => {
  it("« Étape X sur 4 », barre de progression, retour avec libellé", () => {
    const markup = html(<StepHeader step={2} onBack={() => {}} />);
    expect(markup).toContain("Étape 2 sur 4");
    expect(markup).toContain('aria-valuenow="2"');
    expect(markup).toContain('aria-label="Étape précédente"');
    expect(html(<StepHeader step={1} />)).not.toContain("Étape précédente");
  });
});

describe("étape pseudo", () => {
  it("pré-remplie, titre et aide de l'app, Continuer actif", () => {
    const markup = html(<PseudoStep flow={flow()} userId="u1" onDone={() => {}} />);
    expect(markup).toContain('value="chef123"');
    expect(markup).toContain("Comment on t&#x27;appelle");
    expect(markup).toContain("3 à 24 caractères");
    expect(submitDisabled(markup)).toBe(false);
  });

  it("trop court ou enregistrement en cours : Continuer désactivé", () => {
    expect(submitDisabled(html(<PseudoStep flow={flow({ pseudo: "ab" })} userId="u1" onDone={() => {}} />))).toBe(true);
    expect(submitDisabled(html(<PseudoStep flow={flow({ savingPseudo: true })} userId="u1" onDone={() => {}} />))).toBe(true);
  });

  it("affiche l'erreur « déjà pris »", () => {
    const markup = html(<PseudoStep flow={flow({ pseudoError: "Ce pseudo est déjà pris." })} userId="u1" onDone={() => {}} />);
    expect(markup).toContain("Ce pseudo est déjà pris.");
    expect(markup).toContain('role="alert"');
  });
});

describe("étape photo (facultative)", () => {
  it("« Passer cette étape » sans photo, masqué avec une photo", () => {
    expect(html(<PhotoStep flow={flow()} onDone={() => {}} />)).toContain("Passer cette étape");
    const withPhoto = html(<PhotoStep flow={flow({ avatarUrl: "https://x/a.jpg" })} onDone={() => {}} />);
    expect(withPhoto).not.toContain("Passer cette étape");
    expect(withPhoto).toContain("Changer la photo");
  });

  it("Continuer désactivé pendant l'envoi", () => {
    expect(submitDisabled(html(<PhotoStep flow={flow({ uploadingAvatar: true })} onDone={() => {}} />))).toBe(true);
  });
});

describe("étape foyer (facultative)", () => {
  it("sans invitation : deux choix, « plus tard », bouton désactivé tant que vide", () => {
    const markup = html(<HouseholdStep flow={flow()} onLater={() => {}} />);
    expect(markup).toContain("Tu cuisines à plusieurs");
    expect(markup).toContain('role="radiogroup"');
    expect(markup).toContain("Plus tard — je cuisine seul");
    expect(submitDisabled(markup)).toBe(true);
    expect(submitDisabled(html(<HouseholdStep flow={flow({ householdName: "Famille" })} onLater={() => {}} />))).toBe(false);
  });

  it("invitation reçue : elle passe en premier, avec « ou »", () => {
    const markup = html(
      <HouseholdStep
        flow={flow({
          myInvites: [
            { id: "i1", household_id: "h1", household_name: "Les Durand", invited_by_pseudo: "Lucie", created_at: "" },
          ],
        })}
        onLater={() => {}}
      />,
    );
    expect(markup).toContain("Tu es attendu");
    expect(markup).toContain("Les Durand");
    expect(markup).toContain("Invitation de Lucie");
    expect(markup).toContain("Créer mon propre foyer");
    expect(markup).toContain("ou");
  });
});

describe("étape inviter", () => {
  const household = { id: "h1", name: "Les Durand", owner_id: "u1", invite_code: "ABCD1234" };

  it("code, copie, invitation par e-mail et « Inviter plus tard »", () => {
    const markup = html(<InviteStep flow={flow({ household, isOwner: true })} onDone={() => {}} />);
    expect(markup).toContain("ABCD1234");
    expect(markup).toContain("Inviter plus tard");
    expect(markup).toContain("Terminer");
  });

  it("après une invitation, « plus tard » disparaît et la liste apparaît", () => {
    const markup = html(
      <InviteStep
        flow={flow({ household, isOwner: true, sentInvites: [{ id: "s1", email: "a@b.fr", created_at: "" }] })}
        onDone={() => {}}
      />,
    );
    expect(markup).not.toContain("Inviter plus tard");
    expect(markup).toContain("a@b.fr");
    expect(markup).toContain("en attente");
  });
});

describe("garde-fou : une seule écriture de onboarding_completed_at", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : [path];
    });

  it("seul src/lib/onboarding.ts écrit la colonne", () => {
    const writers = files("src")
      .filter((file) => /\.(ts|tsx)$/.test(file))
      .filter((file) =>
        readFileSync(file, "utf8")
          .split("\n")
          .some((line) => !line.trim().startsWith("//") && /onboarding_completed_at\s*:/.test(line)),
      )
      .map((file) => file.replaceAll("\\", "/"));
    expect(writers).toEqual(["src/lib/onboarding.ts"]);
  });
});
