import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({
  upserts: [] as unknown[],
  updates: [] as Array<{ payload: unknown; filter: [string, unknown] }>,
  next: { error: null as null | { code: string } },
  pick: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      upsert: (payload: unknown) => {
        hoisted.upserts.push(payload);
        return { select: () => ({ single: () => Promise.resolve({ error: hoisted.next.error }) }) };
      },
      update: (payload: unknown) => ({
        eq: (column: string, value: unknown) => {
          hoisted.updates.push({ payload, filter: [column, value] });
          return Promise.resolve({ error: hoisted.next.error });
        },
      }),
    }),
  },
}));
vi.mock("@/lib/mediaUpload", () => ({ pickAndUploadImage: hoisted.pick }));

import { pickAndSaveAvatar, savePseudo } from "@/lib/profileActions";

const user = { id: "u-1", email: "  Moi@Example.test " } as never;

beforeEach(() => {
  hoisted.upserts.length = 0;
  hoisted.updates.length = 0;
  hoisted.next.error = null;
  hoisted.pick.mockReset();
});

describe("pseudo", () => {
  it("refuse moins de 3 caractères sans appeler la base", async () => {
    expect(await savePseudo(user, " ab ")).toEqual({ ok: false, reason: "tooShort" });
    expect(hoisted.upserts).toHaveLength(0);
  });

  it("enregistre le pseudo rogné et l'e-mail normalisé (comme l'app)", async () => {
    expect(await savePseudo(user, "  chef_lucie ")).toEqual({ ok: true, pseudo: "chef_lucie" });
    expect(hoisted.upserts).toEqual([{ user_id: "u-1", pseudo: "chef_lucie", email: "moi@example.test" }]);
  });

  it("traduit l'unicité (23505) en « déjà pris », toute autre erreur en échec", async () => {
    hoisted.next.error = { code: "23505" };
    expect(await savePseudo(user, "chef_lucie")).toEqual({ ok: false, reason: "taken" });
    hoisted.next.error = { code: "XX000" };
    expect(await savePseudo(user, "chef_lucie")).toEqual({ ok: false, reason: "failed" });
  });
});

describe("photo de profil", () => {
  it("envoie sous profiles/<id>/avatar-… puis enregistre l'URL sur le profil", async () => {
    hoisted.pick.mockResolvedValueOnce("https://cdn.example.test/avatar.jpg");
    expect(await pickAndSaveAvatar("u-1")).toEqual({ ok: true, url: "https://cdn.example.test/avatar.jpg" });
    expect(hoisted.pick).toHaveBeenCalledWith({
      pathPrefix: "profiles/u-1",
      fileNamePrefix: "avatar",
      aspect: [1, 1],
    });
    expect(hoisted.updates).toEqual([
      { payload: { avatar_url: "https://cdn.example.test/avatar.jpg" }, filter: ["user_id", "u-1"] },
    ]);
  });

  it("n'écrit rien si l'utilisateur annule le choix", async () => {
    hoisted.pick.mockResolvedValueOnce(null);
    expect(await pickAndSaveAvatar("u-1")).toEqual({ ok: false, reason: "cancelled" });
    expect(hoisted.updates).toHaveLength(0);
  });

  it("distingue bucket introuvable et autre échec", async () => {
    hoisted.pick.mockRejectedValueOnce(new Error("media-bucket-not-found"));
    expect(await pickAndSaveAvatar("u-1")).toEqual({ ok: false, reason: "bucket" });
    hoisted.pick.mockRejectedValueOnce(new Error("boom"));
    expect(await pickAndSaveAvatar("u-1")).toEqual({ ok: false, reason: "failed" });
  });
});

describe("plus de reprise silencieuse des données solo", () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
    });

  it("aucun fichier du web ne rattache en silence recipes / weekly_menus à un foyer", () => {
    const offenders = walk("src").filter((file) => {
      const source = readFileSync(file, "utf8");
      return (
        source.includes("migrateOwnerDataToHousehold") ||
        (file.includes("ProfilePage") && /update\(\{\s*household_id:/.test(source))
      );
    });
    expect(offenders).toEqual([]);
  });
});
