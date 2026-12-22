import fs from "node:fs";

import type { BrowserContext, Route, WebSocketRoute } from "@playwright/test";

/**
 * Supabase simulé pour les tests Playwright : aucun appel réseau réel.
 *
 * - REST (PostgREST) : tables en mémoire, filtres `eq.` / `in.(…)`, `select`,
 *   `limit`, insertion, mise à jour, `HEAD` avec `count=exact`, RPC vides.
 * - Recettes et livres (lot 7) : `recipes` et `recipe_books` se comportent comme
 *   PostgREST pour l'insertion / la mise à jour / la suppression avec
 *   `Prefer: return=representation` (et `.single()`), le tri `order=`, la
 *   suppression d'un livre qui remet `recipes.book_id` à null (ON DELETE SET
 *   NULL) et des colonnes « absentes » (`missingColumns` → 42703). Stockage :
 *   l'envoi d'une photo (`/storage/v1/object/media/…`) est journalisé dans
 *   `uploads` et l'URL publique répond par une image. Edge function
 *   `recipe-html` : réponse pilotée par `recipeHtml`.
 * - Courses (lot 8) : `shopping_list_items` se comporte comme PostgREST (tri
 *   `order=`, insertion unitaire ou multiple avec `Prefer: return=representation`,
 *   mise à jour et suppression par filtre, `created_at` croissant), avec des
 *   méthodes pour écrire « comme quelqu'un d'autre » (`externalShopping*`).
 * - Realtime : protocole Phoenix v1 de supabase-js (`phx_join`, `heartbeat`,
 *   événements `postgres_changes`) ; toute écriture sur `weekly_menus` et sur
 *   `shopping_list_items` est diffusée aux sockets abonnés à la table, comme le
 *   ferait la base (REPLICA IDENTITY FULL : un DELETE porte la ligne entière).
 * - Profil et foyer (lot 9) : `households`, `household_members`, `household_invites` et
 *   `profiles` se comportent comme PostgREST (insertion / mise à jour / suppression
 *   avec `Prefer: return=representation` et `.single()`, unicité de `user_id`, du
 *   pseudo et d'une invitation en attente → 23505) avec les règles d'accès de la
 *   migration 20261026100000 : on n'écrit sa ligne de `household_members` qu'en tant
 *   qu'admin de son propre foyer, les autres arrivées passent par les RPC. RPC avec
 *   effet (`join_household_by_code`, `accept_household_invite`,
 *   `fetch_my_pending_invites`, `fetch_household_member_profiles`,
 *   `my_solo_content_counts`, `migrate_my_data_to_household`,
 *   `transfer_household_ownership`, `delete_my_household`, `detach_me_from_household`),
 *   journalisées dans `rpcCalls` ; `rpcFailures` / `missingRpc` les font échouer (ex. `join_household_by_code` :
 *   `{ code: "PT429", status: 429 }` après 10 échecs par heure ; le serveur ignore espaces et tirets du code). Edge
 *   function `delete-account` SIMULÉE (jamais la vraie) : `functionCalls`,
 *   `deleteAccountMode`. Session : `refreshMode` (ok / offline / expired) et `/logout`.
 * - Un même `FakeBackend` peut servir plusieurs contextes de navigateur (deux
 *   utilisateurs du même foyer) ou plusieurs pages d'un contexte (deux onglets).
 *
 * Ce n'est PAS le vrai Supabase : les règles RLS, les contraintes d'unicité et
 * la réplication réelle ne sont pas testées ici.
 */

type Row = Record<string, any>;

const readEnv = (name: string) => {
  const fromEnv = process.env[name];
  if (fromEnv) return fromEnv;
  const env = fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "";
  return env.match(new RegExp(`^${name}=(.*)$`, "m"))?.[1]?.trim() ?? "";
};

const supabaseUrl = readEnv("VITE_SUPABASE_URL") || "https://example.supabase.co";
export const SUPABASE_ORIGIN = new URL(supabaseUrl).origin;
const projectRef = new URL(supabaseUrl).hostname.split(".")[0];

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

export const fakeSession = (userId: string, email = "test@example.test") => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = {
    id: userId,
    aud: "authenticated",
    role: "authenticated",
    email,
    app_metadata: {},
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  return {
    access_token: `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ sub: userId, exp, role: "authenticated" })}.test`,
    refresh_token: "test-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: exp,
    user,
  };
};

export const storageKey = `sb-${projectRef}-auth-token`;

// JPEG 1×1 (servi pour toute URL publique du stockage).
const TINY_JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
  "base64",
);

type Gate = { release: () => void; applied: Promise<void> };
type InternalGate = Gate & { released: Promise<void>; applyDone: () => void };

export class FakeBackend {
  tables: Record<string, Row[]> = {
    weekly_menus: [],
    household_members: [],
    recipes: [],
    shopping_list_items: [],
    profiles: [],
    recipe_books: [],
    households: [],
    household_invites: [],
  };
  /** Journal des requêtes REST : `METHOD table`. */
  log: Array<{ method: string; table: string; query: string; body?: any; user: string }> = [];
  private sockets = new Set<{ userId: string; ws: WebSocketRoute; joins: Map<string, { id: number; table: string }> }>();
  private nextId = 1;
  private nextBindingId = 1;

  /** Les prochaines lectures de `weekly_menus` échouent (500). */
  failWeekReads = false;
  /** Les prochaines écritures de `weekly_menus` échouent (500), `n` fois. */
  failWeekWrites = 0;
  /** Les prochaines écritures de `shopping_list_items` échouent (500), `n` fois. */
  failShoppingWrites = 0;
  /** Les prochaines lectures de `shopping_list_items` échouent (500), `n` fois. */
  failShoppingReads = 0;
  /** Lectures de `shopping_list_items` : réponse retardée de `n` ms et, si défini, calquée sur cette photo (lecture « périmée »). */
  shoppingReadDelayMs = 0;
  shoppingReadSnapshot: Row[] | null = null;
  private holds: InternalGate[] = [];

  /** Colonnes « absentes » de la base (migration pas encore passée) : 42703 si une requête les cite. */
  missingColumns: Record<string, string[]> = {};
  /** Photos envoyées dans le stockage (chemin, type, octets). */
  uploads: Array<{ path: string; contentType: string; bytes: number }> = [];
  /** Le prochain envoi de photo échoue (500) ; `"bucket"` : bucket introuvable. */
  failNextUpload: false | true | "bucket" = false;
  /** Réponse de l'edge function `recipe-html` : le HTML d'une page, ou null pour une erreur. */
  recipeHtml: ((url: string) => string | null) | null = null;
  /** URLs envoyées à `recipe-html`. */
  recipeHtmlCalls: string[] = [];
  private clock = Date.parse("2026-10-20T10:00:00Z");

  /** Profil et foyer (lot 9). */
  rpcCalls: Array<{ name: string; args: any; user: string }> = [];
  /** RPC qui échouent : `{ code, status?, message? }` (une fois si `once`). */
  rpcFailures: Record<string, { code: string; status?: number; message?: string; once?: boolean }> = {};
  /** RPC « pas encore déployées » (PGRST202). */
  missingRpc = new Set<string>();
  functionCalls: Array<{ name: string; method: string; user: string; authorized: boolean; body?: any }> = [];
  /** Fausse edge function `recipe-media` : ok, en échec (500) ou non déployée (404). */
  recipeMediaMode: "ok" | "fail" | "missing" = "ok";
  /** Photos (URL) retirées du stockage par `recipe-media`, qu'aucune recette n'utilise plus. */
  removedMedia: string[] = [];
  /** Fichiers présents dans le stockage (URL publiques) : `purgeMine` retire ceux de recipes/<userId>/ qu'aucune recette n'utilise. */
  storedMedia: string[] = [];
  /** Réponse de la fausse edge function `delete-account`. */
  deleteAccountMode: "ok" | "fail" | "unauthorized" = "ok";
  /** Renouvellement de la session : ok, réseau coupé, ou session expirée. */
  refreshMode: "ok" | "offline" | "expired" = "ok";
  authCalls: Array<{ call: string; user: string }> = [];
  /** Appels de session et de fonction dans l'ordre (ex. « auth:refresh », « function:delete-account », « auth:logout »). */
  events: string[] = [];
  /** Adresses de connexion des sessions installées (clé : id utilisateur). */
  emails = new Map<string, string>();

  addMember(userId: string, householdId: string, pseudo?: string) {
    this.tables.household_members.push({ user_id: userId, household_id: householdId });
    this.tables.profiles.push({
      user_id: userId,
      pseudo: pseudo ?? userId,
      email: `${userId}@example.test`,
      avatar_url: null,
      onboarding_completed_at: "2026-10-01T10:00:00Z",
    });
  }

  weekRow(householdId: string, year: number, week: number): Row | undefined {
    return this.tables.weekly_menus.find(
      (row) => row.household_id === householdId && row.year === year && row.week_number === week,
    );
  }

  seedWeek(householdId: string, year: number, week: number, days: unknown, userId = "seed-user") {
    const existing = this.weekRow(householdId, year, week);
    if (existing) {
      existing.days = days;
      return existing;
    }
    const row = {
      id: `wm-${this.nextId++}`,
      user_id: userId,
      household_id: householdId,
      year,
      month: "octobre",
      week_number: week,
      days,
    };
    this.tables.weekly_menus.push(row);
    return row;
  }

  /** Écriture faite « par quelqu'un d'autre » (l'app, un autre membre) : mise à jour + diffusion. */
  externalWrite(householdId: string, year: number, week: number, days: unknown, userId = "someone-else", broadcast = true) {
    const existing = this.weekRow(householdId, year, week);
    if (existing) {
      existing.days = days;
      existing.user_id = userId;
      if (broadcast) this.broadcast("UPDATE", existing);
      return existing;
    }
    const row = this.seedWeek(householdId, year, week, days, userId);
    if (broadcast) this.broadcast("INSERT", row);
    return row;
  }

  /**
   * La prochaine écriture de `weekly_menus` est appliquée et diffusée tout de
   * suite, mais sa RÉPONSE est retenue jusqu'à `release()` : l'onglet reste
   * « en cours d'enregistrement » pendant que d'autres écrivent.
   */
  holdNextWriteResponse(): Gate {
    let release!: () => void;
    let applyDone!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    const applied = new Promise<void>((resolve) => (applyDone = resolve));
    const gate: InternalGate = { release, applied, released, applyDone };
    this.holds.push(gate);
    return gate;
  }

  broadcast(type: "INSERT" | "UPDATE" | "DELETE", row: Row, table = "weekly_menus") {
    for (const socket of this.sockets) {
      for (const [topic, binding] of socket.joins) {
        if (binding.table !== table) continue;
        // weekly_menus : un DELETE ne porte que l'id ; shopping_list_items (REPLICA IDENTITY FULL) : la ligne.
        const oldRecord = type !== "DELETE" ? {} : table === "weekly_menus" ? { id: row.id } : row;
        socket.ws.send(
          JSON.stringify({
            topic,
            event: "postgres_changes",
            payload: {
              ids: [binding.id],
              data: {
                schema: "public",
                table,
                commit_timestamp: new Date().toISOString(),
                type,
                record: type === "DELETE" ? {} : row,
                old_record: oldRecord,
                columns: [],
                errors: null,
              },
            },
            ref: null,
          }),
        );
      }
    }
  }

  /** Nombre d'écritures REST sur une table (insert + update). */
  writes(table: string) {
    return this.log.filter((entry) => entry.table === table && ["POST", "PATCH"].includes(entry.method));
  }

  // ---- REST ----

  private filterRows(table: string, params: URLSearchParams): Row[] {
    let rows = this.tables[table] ?? [];
    for (const [key, raw] of params) {
      if (["select", "limit", "order", "offset", "on_conflict", "columns"].includes(key)) continue;
      if (raw.startsWith("eq.")) {
        const wanted = raw.slice(3);
        rows = rows.filter((row) => String(row[key]) === wanted);
      } else if (raw.startsWith("neq.")) {
        const unwanted = raw.slice(4);
        rows = rows.filter((row) => String(row[key]) !== unwanted);
      } else if (raw === "is.null") {
        rows = rows.filter((row) => row[key] === null || row[key] === undefined);
      } else if (raw.startsWith("in.(")) {
        const wanted = raw.slice(4, -1).split(",");
        rows = rows.filter((row) => wanted.includes(String(row[key])));
      }
    }
    const limit = Number(params.get("limit") ?? "");
    return Number.isFinite(limit) && limit > 0 ? rows.slice(0, limit) : rows;
  }

  private project(rows: Row[], select: string | null) {
    if (!select || select === "*") return rows;
    const columns = select.split(",").map((column) => column.trim());
    return rows.map((row) => Object.fromEntries(columns.map((column) => [column, row[column] ?? null])));
  }

  async handleRest(route: Route, userId: string) {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    if (method === "OPTIONS") return route.fulfill({ status: 204 });

    const path = url.pathname;
    const table = path.split("/").pop() ?? "";
    let body: any;
    try {
      body = request.postDataJSON();
    } catch {
      body = undefined;
    }
    this.log.push({ method, table, query: url.search, body, user: userId });

    if (path.includes("/rpc/")) return this.handleRpc(route, table, body, userId);

    if (table === "weekly_menus") {
      if (method === "GET" && this.failWeekReads) return route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } });
      if (method !== "GET" && method !== "HEAD" && this.failWeekWrites > 0) {
        this.failWeekWrites -= 1;
        return route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } });
      }
    }

    if (table === "recipes" || table === "recipe_books") {
      return this.handleCookbookTable(route, table, method, url, body);
    }

    if (table === "shopping_list_items") {
      return this.handleShoppingTable(route, method, url, body);
    }

    if (["households", "household_members", "household_invites", "profiles"].includes(table)) {
      return this.handleHouseholdTable(route, table, method, url, body, userId);
    }

    if (method === "GET" || method === "HEAD") {
      const rows = this.filterRows(table, url.searchParams);
      if (method === "HEAD") {
        return route.fulfill({
          status: 200,
          headers: { "content-range": `*/${rows.length}`, "access-control-expose-headers": "Content-Range" },
        });
      }
      return route.fulfill({
        json: this.project(rows, url.searchParams.get("select")),
        headers: {
          "content-range": `0-${Math.max(rows.length - 1, 0)}/${rows.length}`,
          "access-control-expose-headers": "Content-Range",
        },
      });
    }

    if (method === "POST" && table === "weekly_menus") {
      const row = { id: `wm-${this.nextId++}`, ...body };
      this.tables.weekly_menus.push(row);
      this.broadcast("INSERT", row);
      await this.maybeHold();
      return route.fulfill({ status: 201, body: "" });
    }

    if (method === "PATCH" && table === "weekly_menus") {
      const rows = this.filterRows(table, url.searchParams);
      for (const row of rows) {
        Object.assign(row, body);
        this.broadcast("UPDATE", row);
      }
      await this.maybeHold();
      return route.fulfill({ status: 204, body: "" });
    }

    if (method === "POST" || method === "PATCH") {
      return route.fulfill({ status: 201, body: "" });
    }
    return route.fulfill({ json: [] });
  }

  private nextTimestamp() {
    this.clock += 1000;
    return new Date(this.clock).toISOString();
  }

  /** `recipes` et `recipe_books` : PostgREST simplifié (voir l'en-tête du fichier). */
  private async handleCookbookTable(route: Route, table: string, method: string, url: URL, body: any) {
    const request = route.request();
    const headers = request.headers();
    const wantsObject = (headers["accept"] ?? "").includes("vnd.pgrst.object+json");
    const wantsRepresentation = (headers["prefer"] ?? "").includes("return=representation");
    const missing = this.missingColumns[table] ?? [];
    const select = url.searchParams.get("select");
    const cited = [
      ...(select && select !== "*" ? select.split(",").map((column) => column.trim()) : []),
      ...(body && !Array.isArray(body) ? Object.keys(body) : Array.isArray(body) ? Object.keys(body[0] ?? {}) : []),
    ];
    if (cited.some((column) => missing.includes(column))) {
      return route.fulfill({ status: 400, json: { code: "42703", message: "column does not exist" } });
    }

    const respond = (rows: Row[], status: number) => {
      const projected = this.project(rows, select);
      if (wantsObject) {
        if (projected.length !== 1) {
          return route.fulfill({ status: 406, json: { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" } });
        }
        return route.fulfill({ status, json: projected[0] });
      }
      return route.fulfill({ status, json: projected });
    };

    if (method === "GET" || method === "HEAD") {
      let rows = [...this.filterRows(table, url.searchParams)];
      const order = url.searchParams.get("order");
      if (order) {
        const [column, direction] = order.split(".");
        rows.sort((a, b) => String(a[column] ?? "").localeCompare(String(b[column] ?? "")));
        if (direction === "desc") rows.reverse();
      }
      if (method === "HEAD") return route.fulfill({ status: 200 });
      return respond(rows, 200);
    }

    if (method === "POST") {
      const created = (Array.isArray(body) ? body : [body]).map((entry) => {
        const row: Row =
          table === "recipes"
            ? { is_favorite: false, book_id: null, image_urls: [], cover_image_url: null, ...entry }
            : { emoji: null, household_id: null, ...entry };
        row.id = row.id ?? `${table}-${this.nextId++}`;
        row.created_at = row.created_at ?? this.nextTimestamp();
        this.tables[table].push(row);
        return row;
      });
      return wantsRepresentation ? respond(created, 201) : route.fulfill({ status: 201, body: "" });
    }

    if (method === "PATCH") {
      const rows = this.filterRows(table, url.searchParams);
      for (const row of rows) Object.assign(row, body);
      return wantsRepresentation ? respond(rows, 200) : route.fulfill({ status: 204, body: "" });
    }

    if (method === "DELETE") {
      const rows = this.filterRows(table, url.searchParams);
      const ids = new Set(rows.map((row) => row.id));
      this.tables[table] = this.tables[table].filter((row) => !ids.has(row.id));
      // ON DELETE SET NULL : les recettes d'un livre supprimé reviennent au livre du foyer.
      if (table === "recipe_books") {
        for (const recipe of this.tables.recipes) if (ids.has(recipe.book_id)) recipe.book_id = null;
      }
      return route.fulfill({ status: 204, body: "" });
    }

    return route.fulfill({ json: [] });
  }

  // ---- Courses (lot 8) ----

  /** Ligne de `shopping_list_items` complétée comme le ferait la base. */
  private newShoppingRow(entry: Row): Row {
    const row: Row = {
      quantity: null,
      unit: null,
      is_checked: false,
      source: "manual",
      recipe_id: null,
      category: null,
      household_id: null,
      ...entry,
    };
    row.id = row.id ?? `shop-${this.nextId++}`;
    row.created_at = row.created_at ?? this.nextTimestamp();
    return row;
  }

  shoppingRows(): Row[] {
    return this.tables.shopping_list_items;
  }

  /** Ajout fait « par quelqu'un d'autre » (l'app, un autre membre) : insertion + diffusion. */
  externalShoppingInsert(entry: Row, broadcast = true) {
    const row = this.newShoppingRow(entry);
    this.tables.shopping_list_items.push(row);
    if (broadcast) this.broadcast("INSERT", row, "shopping_list_items");
    return row;
  }

  externalShoppingUpdate(id: string, patch: Row, broadcast = true) {
    const row = this.tables.shopping_list_items.find((entry) => entry.id === id);
    if (!row) throw new Error(`shopping_list_items ${id} introuvable`);
    Object.assign(row, patch);
    if (broadcast) this.broadcast("UPDATE", row, "shopping_list_items");
    return row;
  }

  externalShoppingDelete(id: string, broadcast = true) {
    const row = this.tables.shopping_list_items.find((entry) => entry.id === id);
    if (!row) throw new Error(`shopping_list_items ${id} introuvable`);
    this.tables.shopping_list_items = this.tables.shopping_list_items.filter((entry) => entry.id !== id);
    if (broadcast) this.broadcast("DELETE", row, "shopping_list_items");
  }

  private async handleShoppingTable(route: Route, method: string, url: URL, body: any) {
    const request = route.request();
    const headers = request.headers();
    const wantsObject = (headers["accept"] ?? "").includes("vnd.pgrst.object+json");
    const wantsRepresentation = (headers["prefer"] ?? "").includes("return=representation");
    const select = url.searchParams.get("select");

    const respond = (rows: Row[], status: number) => {
      const projected = this.project(rows, select);
      if (wantsObject) {
        if (projected.length !== 1) {
          return route.fulfill({ status: 406, json: { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" } });
        }
        return route.fulfill({ status, json: projected[0] });
      }
      return route.fulfill({ status, json: projected });
    };

    if (method === "GET" || method === "HEAD") {
      if (this.failShoppingReads > 0) {
        this.failShoppingReads -= 1;
        return route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } });
      }
      if (this.shoppingReadDelayMs > 0) {
        // Lecture « en vol » : la base est lue maintenant, la réponse arrive plus tard.
        const delay = this.shoppingReadDelayMs;
        const stale = this.shoppingReadSnapshot ? this.shoppingReadSnapshot.map((row) => ({ ...row })) : null;
        await new Promise((resolve) => setTimeout(resolve, delay));
        if (stale) return respond(stale, 200);
      }
      const rows = [...this.filterRows("shopping_list_items", url.searchParams)];
      // Plusieurs `order=` successifs (is_checked.asc, created_at.asc) : tri stable par colonne, dans l'ordre inverse.
      const orders = url.searchParams.getAll("order");
      for (const order of [...orders].reverse()) {
        const [column, direction] = order.split(".");
        rows.sort((a, b) => String(a[column] ?? "").localeCompare(String(b[column] ?? "")));
        if (direction === "desc") rows.reverse();
      }
      if (method === "HEAD") {
        return route.fulfill({
          status: 200,
          headers: { "content-range": `*/${rows.length}`, "access-control-expose-headers": "Content-Range" },
        });
      }
      return respond(rows, 200);
    }

    if (this.failShoppingWrites > 0) {
      this.failShoppingWrites -= 1;
      return route.fulfill({ status: 500, json: { code: "XX000", message: "boom" } });
    }

    if (method === "POST") {
      const created = (Array.isArray(body) ? body : [body]).map((entry) => {
        const row = this.newShoppingRow(entry);
        this.tables.shopping_list_items.push(row);
        this.broadcast("INSERT", row, "shopping_list_items");
        return row;
      });
      return wantsRepresentation ? respond(created, 201) : route.fulfill({ status: 201, body: "" });
    }

    if (method === "PATCH") {
      const rows = this.filterRows("shopping_list_items", url.searchParams);
      for (const row of rows) {
        Object.assign(row, body);
        this.broadcast("UPDATE", row, "shopping_list_items");
      }
      return wantsRepresentation ? respond(rows, 200) : route.fulfill({ status: 204, body: "" });
    }

    if (method === "DELETE") {
      const rows = this.filterRows("shopping_list_items", url.searchParams);
      const ids = new Set(rows.map((row) => row.id));
      this.tables.shopping_list_items = this.tables.shopping_list_items.filter((row) => !ids.has(row.id));
      for (const row of rows) this.broadcast("DELETE", row, "shopping_list_items");
      return route.fulfill({ status: 204, body: "" });
    }

    return route.fulfill({ json: [] });
  }


  // ---- Profil et foyer (lot 9) ----

  private profileOf(userId: string): Row | undefined {
    return this.tables.profiles.find((row) => row.user_id === userId);
  }

  private membershipOf(userId: string): Row | undefined {
    return this.tables.household_members.find((row) => row.user_id === userId);
  }

  private householdById(id: string): Row | undefined {
    return this.tables.households.find((row) => row.id === id);
  }

  /** Crée un foyer et son admin comme membre (état de départ des tests). */
  seedHousehold(id: string, name: string, ownerId: string, inviteCode = "ABC123") {
    this.tables.households.push({ id, name, owner_id: ownerId, invite_code: inviteCode, created_at: "2026-10-01T10:00:00Z" });
    if (!this.membershipOf(ownerId)) this.addMember(ownerId, id, ownerId);
    else this.membershipOf(ownerId)!.household_id = id;
  }

  seedInvite(entry: Row) {
    const row = { id: `inv-${this.nextId++}`, status: "pending", created_at: this.nextTimestamp(), ...entry };
    this.tables.household_invites.push(row);
    return row;
  }

  /** Foyer d'un contenu : lignes de l'utilisateur sans foyer (« solo »). */
  soloRows(table: string, userId: string) {
    return this.tables[table].filter((row) => row.user_id === userId && !row.household_id);
  }

  private pseudoTaken(pseudo: string, exceptUserId: string) {
    return this.tables.profiles.some(
      (row) => row.user_id !== exceptUserId && String(row.pseudo).toLowerCase() === String(pseudo).toLowerCase(),
    );
  }

  private async handleHouseholdTable(route: Route, table: string, method: string, url: URL, body: any, userId: string) {
    const request = route.request();
    const headers = request.headers();
    const wantsObject = (headers["accept"] ?? "").includes("vnd.pgrst.object+json");
    const wantsRepresentation = (headers["prefer"] ?? "").includes("return=representation");
    const select = url.searchParams.get("select");
    const error = (status: number, code: string, message = "error") =>
      route.fulfill({ status, json: { code, message } });

    const respond = (rows: Row[], status: number) => {
      const projected = this.project(rows, select);
      if (wantsObject) {
        if (projected.length !== 1) {
          return route.fulfill({
            status: 406,
            json: { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" },
          });
        }
        return route.fulfill({ status, json: projected[0] });
      }
      return route.fulfill({ status, json: projected });
    };

    if (method === "GET" || method === "HEAD") {
      const rows = [...this.filterRows(table, url.searchParams)];
      for (const order of [...url.searchParams.getAll("order")].reverse()) {
        const [column, direction] = order.split(".");
        rows.sort((a, b) => String(a[column] ?? "").localeCompare(String(b[column] ?? "")));
        if (direction === "desc") rows.reverse();
      }
      if (method === "HEAD") {
        return route.fulfill({
          status: 200,
          headers: { "content-range": `*/${rows.length}`, "access-control-expose-headers": "Content-Range" },
        });
      }
      return respond(rows, 200);
    }

    if (method === "POST") {
      const entries: Row[] = Array.isArray(body) ? body : [body];
      const created: Row[] = [];
      for (const entry of entries) {
        if (table === "households") {
          if (entry.owner_id !== userId) return error(403, "42501", "new row violates row-level security policy");
          const row = {
            id: `h-${this.nextId++}`,
            invite_code: `NEW${100 + this.nextId}`,
            created_at: this.nextTimestamp(),
            ...entry,
          };
          this.tables.households.push(row);
          created.push(row);
        } else if (table === "household_members") {
          // Migration 20261026100000 : seul l'admin s'inscrit lui-même, dans son propre foyer.
          const household = this.householdById(entry.household_id);
          if (!household || entry.user_id !== userId || household.owner_id !== userId) {
            return error(403, "42501", "new row violates row-level security policy");
          }
          if (this.membershipOf(entry.user_id)) return error(409, "23505", "duplicate key value");
          const row = { ...entry };
          this.tables.household_members.push(row);
          created.push(row);
        } else if (table === "household_invites") {
          const household = this.householdById(entry.household_id);
          if (!household || household.owner_id !== userId || entry.invited_by !== userId) {
            return error(403, "42501", "new row violates row-level security policy");
          }
          const duplicate = this.tables.household_invites.some(
            (row) =>
              row.household_id === entry.household_id &&
              row.status === "pending" &&
              String(row.email).toLowerCase() === String(entry.email).toLowerCase(),
          );
          if (duplicate) return error(409, "23505", "duplicate key value");
          const row = { id: `inv-${this.nextId++}`, status: "pending", created_at: this.nextTimestamp(), ...entry };
          this.tables.household_invites.push(row);
          created.push(row);
        } else {
          // profiles : upsert sur user_id, pseudo unique.
          if (entry.user_id !== userId) return error(403, "42501", "new row violates row-level security policy");
          if (entry.pseudo !== undefined && this.pseudoTaken(entry.pseudo, userId)) {
            return error(409, "23505", "duplicate key value violates unique constraint");
          }
          const existing = this.profileOf(userId);
          if (existing) {
            Object.assign(existing, entry);
            created.push(existing);
          } else {
            const row = { avatar_url: null, onboarding_completed_at: null, ...entry };
            this.tables.profiles.push(row);
            created.push(row);
          }
        }
      }
      return wantsRepresentation ? respond(created, 201) : route.fulfill({ status: 201, body: "" });
    }

    if (method === "PATCH") {
      const rows = this.filterRows(table, url.searchParams).filter((row) => {
        if (table === "households") return row.owner_id === userId;
        if (table === "profiles") return row.user_id === userId;
        if (table === "household_invites") {
          const household = this.householdById(row.household_id);
          const mine = String(row.email).toLowerCase() === (this.emails.get(userId) ?? "").toLowerCase();
          return (household?.owner_id === userId || mine) && row.status === "pending";
        }
        return false;
      });
      if (table === "profiles" && body?.pseudo !== undefined && this.pseudoTaken(body.pseudo, userId)) {
        return error(409, "23505", "duplicate key value violates unique constraint");
      }
      for (const row of rows) Object.assign(row, body);
      return wantsRepresentation ? respond(rows, 200) : route.fulfill({ status: 204, body: "" });
    }

    if (method === "DELETE") {
      const rows = this.filterRows(table, url.searchParams).filter((row) => {
        if (table === "household_members") {
          const household = this.householdById(row.household_id);
          return row.user_id === userId || household?.owner_id === userId;
        }
        return false;
      });
      this.tables.household_members = this.tables.household_members.filter((row) => !rows.includes(row));
      return route.fulfill({ status: 204, body: "" });
    }

    return route.fulfill({ json: [] });
  }

  /** Contenu du foyer rendu personnel, ou attribué à `toUser`. */
  private releaseHouseholdContent(householdId: string, toUser?: string) {
    for (const table of ["recipes", "recipe_books", "weekly_menus", "shopping_list_items"]) {
      for (const row of this.tables[table]) {
        if (row.household_id !== householdId) continue;
        if (!toUser) row.household_id = null;
        else row.user_id = toUser;
      }
    }
  }

  private async handleRpc(route: Route, name: string, args: any, userId: string) {
    this.rpcCalls.push({ name, args, user: userId });
    const fail = (status: number, code: string, message: string) =>
      route.fulfill({ status, json: { code, message, details: null, hint: null } });

    if (this.missingRpc.has(name)) {
      return fail(404, "PGRST202", `Could not find the function public.${name} in the schema cache`);
    }
    const planned = this.rpcFailures[name];
    if (planned) {
      if (planned.once) delete this.rpcFailures[name];
      return fail(planned.status ?? 400, planned.code, planned.message ?? "boom");
    }

    const email = (this.emails.get(userId) ?? "").toLowerCase();
    const mine = this.membershipOf(userId);

    switch (name) {
      case "fetch_my_pending_invites": {
        const rows = this.tables.household_invites
          .filter((row) => row.status === "pending" && String(row.email).toLowerCase() === email)
          .map((row) => ({
            id: row.id,
            household_id: row.household_id,
            household_name: this.householdById(row.household_id)?.name ?? "",
            invited_by_pseudo: this.profileOf(row.invited_by)?.pseudo ?? null,
            created_at: row.created_at,
          }));
        return route.fulfill({ json: rows });
      }
      case "fetch_household_member_profiles": {
        const ids = this.tables.household_members
          .filter((row) => row.household_id === args?.p_household_id)
          .map((row) => row.user_id);
        return route.fulfill({
          json: this.tables.profiles
            .filter((row) => ids.includes(row.user_id))
            .map((row) => ({ user_id: row.user_id, pseudo: row.pseudo, email: row.email, avatar_url: row.avatar_url ?? null })),
        });
      }
      case "join_household_by_code": {
        const household = this.tables.households.find(
          (row) => row.invite_code === String(args?.p_code ?? "").replace(/[\s-]/g, "").toUpperCase(),
        );
        if (!household) return route.fulfill({ json: null });
        if (mine) return fail(409, "23505", "Already in a household");
        this.tables.household_members.push({ household_id: household.id, user_id: userId });
        return route.fulfill({ json: household.id });
      }
      case "accept_household_invite": {
        const invite = this.tables.household_invites.find(
          (row) => row.id === args?.p_invite_id && row.status === "pending" && String(row.email).toLowerCase() === email,
        );
        if (!invite) return fail(404, "P0002", "Invite not found or no longer pending");
        if (mine) return fail(409, "23505", "Already in a household");
        this.tables.household_members.push({ household_id: invite.household_id, user_id: userId });
        Object.assign(invite, { status: "accepted", accepted_user_id: userId, responded_at: new Date().toISOString() });
        return route.fulfill({ json: invite.household_id });
      }
      case "my_solo_content_counts": {
        const count = (table: string) => this.soloRows(table, userId).length;
        return route.fulfill({
          json: {
            recipes: count("recipes"),
            books: count("recipe_books"),
            shopping: count("shopping_list_items"),
            menus: count("weekly_menus"),
          },
        });
      }
      case "migrate_my_data_to_household": {
        if (!mine || mine.household_id !== args?.p_household_id) {
          return fail(403, "42501", "You are not a member of this household");
        }
        const householdId = args.p_household_id as string;
        const moved = { recipes: 0, books: 0, shopping: 0, menus: 0, menus_skipped: 0 };
        for (const [table, key] of [
          ["recipes", "recipes"],
          ["recipe_books", "books"],
          ["shopping_list_items", "shopping"],
        ] as const) {
          for (const row of this.soloRows(table, userId)) {
            row.household_id = householdId;
            moved[key] += 1;
          }
        }
        for (const row of this.soloRows("weekly_menus", userId)) {
          // Le foyer a déjà un planning pour cette semaine : celui du foyer est gardé.
          if (this.weekRow(householdId, row.year, row.week_number)) moved.menus_skipped += 1;
          else {
            row.household_id = householdId;
            moved.menus += 1;
          }
        }
        return route.fulfill({ json: moved });
      }
      case "transfer_household_ownership": {
        const household = this.householdById(args?.p_household_id);
        if (!household || household.owner_id !== userId) return fail(403, "42501", "Only the household owner can transfer ownership");
        if (args.p_new_owner_id === userId) return fail(400, "22023", "Already the owner");
        const target = this.tables.household_members.find(
          (row) => row.household_id === household.id && row.user_id === args.p_new_owner_id,
        );
        if (!target) return fail(400, "22023", "The new owner must be a member of the household");
        household.owner_id = args.p_new_owner_id;
        return route.fulfill({ status: 204, body: "" });
      }
      case "delete_my_household": {
        const household = mine && this.householdById(mine.household_id);
        if (!household || household.owner_id !== userId) return fail(403, "42501", "Only the household owner can delete it");
        const members = this.tables.household_members.filter((row) => row.household_id === household.id);
        if (members.length > 1) return fail(400, "P0001", "The household still has other members");
        this.releaseHouseholdContent(household.id);
        this.tables.household_members = this.tables.household_members.filter((row) => row.household_id !== household.id);
        this.tables.household_invites = this.tables.household_invites.filter((row) => row.household_id !== household.id);
        this.tables.households = this.tables.households.filter((row) => row.id !== household.id);
        return route.fulfill({ status: 204, body: "" });
      }
      case "detach_me_from_household": {
        this.detachUser(userId);
        return route.fulfill({ status: 204, body: "" });
      }
      default:
        return route.fulfill({ json: [] });
    }
  }

  /** detach_me_from_household : contenu et rôle d'admin passent à un autre membre ; foyer supprimé si on est seul. */
  private detachUser(userId: string) {
    const mine = this.membershipOf(userId);
    if (!mine) return;
    const household = this.householdById(mine.household_id);
    const others = this.tables.household_members.filter(
      (row) => row.household_id === mine.household_id && row.user_id !== userId,
    );
    if (household) {
      if (others.length === 0) {
        this.releaseHouseholdContent(household.id);
        this.tables.household_invites = this.tables.household_invites.filter((row) => row.household_id !== household.id);
        this.tables.households = this.tables.households.filter((row) => row.id !== household.id);
      } else {
        for (const table of ["recipes", "recipe_books", "weekly_menus", "shopping_list_items"]) {
          for (const row of this.tables[table]) {
            if (row.household_id === household.id && row.user_id === userId) row.user_id = others[0].user_id;
          }
        }
        if (household.owner_id === userId) household.owner_id = others[0].user_id;
      }
    }
    this.tables.household_members = this.tables.household_members.filter((row) => row.user_id !== userId);
  }

  /** Comme `recipe-media` : suppression avec les droits de l'appelant, puis photos devenues inutiles. */
  private async handleRecipeMedia(route: Route, userId: string, authorized: boolean, body: any) {
    if (this.recipeMediaMode === "missing") return route.fulfill({ status: 404, json: { code: "NOT_FOUND", message: "Requested function was not found" } });
    if (!authorized) return route.fulfill({ status: 401, json: { error: "invalid_session" } });
    if (this.recipeMediaMode === "fail") return route.fulfill({ status: 500, json: { error: "delete_failed" } });
    const photosOf = (row: Row) => [...(row.image_urls ?? []), row.cover_image_url].filter(Boolean) as string[];
    const removeUnused = (urls: string[]) => {
      const inUse = new Set(this.tables.recipes.flatMap(photosOf));
      const unused = [...new Set(urls)].filter((url) => !inUse.has(url));
      this.removedMedia.push(...unused);
      return unused.length;
    };
    if (body?.action === "deleteRecipe") {
      const mine = this.membershipOf(userId);
      const [column, value] = mine ? ["household_id", mine.household_id] : ["user_id", userId];
      const deleted = this.tables.recipes.filter((row) => row.id === body.recipeId && row[column] === value);
      this.tables.recipes = this.tables.recipes.filter((row) => !deleted.includes(row));
      return route.fulfill({ json: { deleted: deleted.length, removed: removeUnused(deleted.flatMap(photosOf)) } });
    }
    if (body?.action === "purgeMine") {
      const marker = `/recipes/${userId}/`;
      const urls = new Set(this.storedMedia.filter((url) => url.includes(marker)));
      return route.fulfill({ json: { removed: removeUnused([...urls]) } });
    }
    return route.fulfill({ status: 400, json: { error: "invalid_action" } });
  }

  private async handleFunction(route: Route, name: string, userId: string) {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204 });
    const authorized = (request.headers()["authorization"] ?? "").startsWith("Bearer ");
    let body: any;
    try {
      body = request.postDataJSON() ?? undefined;
    } catch {
      body = undefined;
    }
    this.functionCalls.push({ name, method: request.method(), user: userId, authorized, body });
    this.events.push(`function:${name}`);
    if (name === "recipe-media") return this.handleRecipeMedia(route, userId, authorized, body);
    if (name !== "delete-account") return route.fulfill({ json: {} });
    if (!authorized || this.deleteAccountMode === "unauthorized") {
      return route.fulfill({ status: 401, json: { error: "invalid_session" } });
    }
    if (this.deleteAccountMode === "fail") return route.fulfill({ status: 500, json: { error: "delete_failed" } });
    // Comme la fonction : détache du foyer, supprime le contenu perso, le profil et le compte.
    this.detachUser(userId);
    for (const table of ["shopping_list_items", "weekly_menus", "recipes"]) {
      this.tables[table] = this.tables[table].filter((row) => row.user_id !== userId);
    }
    this.tables.profiles = this.tables.profiles.filter((row) => row.user_id !== userId);
    return route.fulfill({ json: { success: true } });
  }

  private async handleAuth(route: Route, userId: string) {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204 });
    if (url.pathname.endsWith("/token") && url.searchParams.get("grant_type") === "refresh_token") {
      this.authCalls.push({ call: "refresh", user: userId });
      this.events.push("auth:refresh");
      if (this.refreshMode === "offline") return route.abort("internetdisconnected");
      if (this.refreshMode === "expired") {
        return route.fulfill({
          status: 400,
          json: { error: "invalid_grant", error_description: "Invalid Refresh Token: Already Used" },
        });
      }
      return route.fulfill({ json: fakeSession(userId, this.emails.get(userId)) });
    }
    if (url.pathname.endsWith("/logout")) {
      this.authCalls.push({ call: "logout", user: userId });
      this.events.push("auth:logout");
      return route.fulfill({ status: 204, body: "" });
    }
    return route.fulfill({ json: {} });
  }

  private async maybeHold() {
    const gate = this.holds.shift();
    if (!gate) return;
    gate.applyDone();
    await gate.released;
  }

  // ---- Realtime (protocole Phoenix v1) ----

  handleSocket(ws: WebSocketRoute, userId: string) {
    const socket = { userId, ws, joins: new Map<string, { id: number; table: string }>() };
    this.sockets.add(socket);
    ws.onClose(() => this.sockets.delete(socket));
    ws.onMessage((raw) => {
      let message: any;
      try {
        message = JSON.parse(String(raw));
      } catch {
        return;
      }
      const reply = (payload: object) =>
        ws.send(
          JSON.stringify({
            topic: message.topic,
            event: "phx_reply",
            payload,
            ref: message.ref,
            join_ref: message.join_ref ?? null,
          }),
        );

      if (message.event === "heartbeat") return reply({ status: "ok", response: {} });
      if (message.event === "phx_join") {
        const bindings: any[] = message.payload?.config?.postgres_changes ?? [];
        const answered = bindings.map((binding) => ({ ...binding, id: this.nextBindingId++ }));
        if (answered[0]) socket.joins.set(message.topic, { id: answered[0].id, table: String(answered[0].table ?? "") });
        return reply({ status: "ok", response: { postgres_changes: answered } });
      }
      if (message.event === "phx_leave") {
        socket.joins.delete(message.topic);
        return reply({ status: "ok", response: {} });
      }
      if (message.event === "access_token") return reply({ status: "ok", response: {} });
    });
  }

  // ---- Stockage et edge function ----

  private async handleStorage(route: Route) {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204 });
    // Photo déjà envoyée : l'URL publique répond par une image (JPEG 1×1).
    if (url.pathname.includes("/object/public/")) {
      return route.fulfill({ status: 200, contentType: "image/jpeg", body: TINY_JPEG });
    }
    if (request.method() === "POST" || request.method() === "PUT") {
      if (this.failNextUpload) {
        const bucket = this.failNextUpload === "bucket";
        this.failNextUpload = false;
        return route.fulfill({
          status: bucket ? 404 : 500,
          json: bucket
            ? { statusCode: "404", error: "Bucket not found", message: "Bucket not found" }
            : { statusCode: "500", error: "boom", message: "boom" },
        });
      }
      const path = decodeURIComponent(url.pathname.split("/object/")[1] ?? "");
      this.uploads.push({
        path,
        contentType: request.headers()["content-type"] ?? "",
        bytes: request.postDataBuffer()?.length ?? 0,
      });
      return route.fulfill({ status: 200, json: { Id: `file-${this.nextId++}`, Key: path } });
    }
    return route.fulfill({ json: {} });
  }

  private async handleRecipeHtml(route: Route) {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204 });
    let target = "";
    try {
      target = String(request.postDataJSON()?.url ?? "");
    } catch {
      target = "";
    }
    this.recipeHtmlCalls.push(target);
    const html = this.recipeHtml?.(target) ?? null;
    if (html === null) return route.fulfill({ status: 502, json: { error: "unavailable" } });
    return route.fulfill({ json: { html } });
  }

  /** Branche REST + realtime d'un contexte de navigateur sur ce backend, connecté en tant que `userId`. */
  async install(context: BrowserContext, userId: string, email?: string) {
    const sessionEmail = email ?? this.emails.get(userId) ?? "test@example.test";
    this.emails.set(userId, sessionEmail);
    await context.route(`${SUPABASE_ORIGIN}/**`, (route) => {
      const url = route.request().url();
      if (url.includes("/rest/v1/")) return this.handleRest(route, userId);
      if (url.includes("/storage/v1/object/")) return this.handleStorage(route);
      if (url.includes("/functions/v1/recipe-html")) return this.handleRecipeHtml(route);
      if (url.includes("/functions/v1/")) {
        return this.handleFunction(route, new URL(url).pathname.split("/functions/v1/")[1] ?? "", userId);
      }
      if (url.includes("/auth/v1/")) return this.handleAuth(route, userId);
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204 });
      return route.fulfill({ json: {} });
    });
    await context.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => this.handleSocket(ws, userId));
    await context.addInitScript(
      ({ key, session }) => {
        window.localStorage.setItem(key, JSON.stringify(session));
      },
      { key: storageKey, session: fakeSession(userId, sessionEmail) },
    );
  }
}
