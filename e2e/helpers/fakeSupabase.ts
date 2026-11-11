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

    if (path.includes("/rpc/")) return route.fulfill({ json: [] });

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
  async install(context: BrowserContext, userId: string) {
    await context.route(`${SUPABASE_ORIGIN}/**`, (route) => {
      const url = route.request().url();
      if (url.includes("/rest/v1/")) return this.handleRest(route, userId);
      if (url.includes("/storage/v1/object/")) return this.handleStorage(route);
      if (url.includes("/functions/v1/recipe-html")) return this.handleRecipeHtml(route);
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204 });
      return route.fulfill({ json: {} });
    });
    await context.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => this.handleSocket(ws, userId));
    await context.addInitScript(
      ({ key, session }) => {
        window.localStorage.setItem(key, JSON.stringify(session));
      },
      { key: storageKey, session: fakeSession(userId) },
    );
  }
}
