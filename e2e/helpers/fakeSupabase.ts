import fs from "node:fs";

import type { BrowserContext, Route, WebSocketRoute } from "@playwright/test";

/**
 * Supabase simulé pour les tests Playwright : aucun appel réseau réel.
 *
 * - REST (PostgREST) : tables en mémoire, filtres `eq.` / `in.(…)`, `select`,
 *   `limit`, insertion, mise à jour, `HEAD` avec `count=exact`, RPC vides.
 * - Realtime : protocole Phoenix v1 de supabase-js (`phx_join`, `heartbeat`,
 *   événements `postgres_changes`) ; toute écriture sur `weekly_menus` est
 *   diffusée aux sockets abonnés, comme le ferait la base.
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

type Gate = { release: () => void; applied: Promise<void> };
type InternalGate = Gate & { released: Promise<void>; applyDone: () => void };

export class FakeBackend {
  tables: Record<string, Row[]> = {
    weekly_menus: [],
    household_members: [],
    recipes: [],
    shopping_list_items: [],
    profiles: [],
  };
  /** Journal des requêtes REST : `METHOD table`. */
  log: Array<{ method: string; table: string; query: string; body?: any; user: string }> = [];
  private sockets = new Set<{ userId: string; ws: WebSocketRoute; joins: Map<string, number> }>();
  private nextId = 1;
  private nextBindingId = 1;

  /** Les prochaines lectures de `weekly_menus` échouent (500). */
  failWeekReads = false;
  /** Les prochaines écritures de `weekly_menus` échouent (500), `n` fois. */
  failWeekWrites = 0;
  private holds: InternalGate[] = [];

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

  broadcast(type: "INSERT" | "UPDATE" | "DELETE", row: Row) {
    for (const socket of this.sockets) {
      for (const [topic, bindingId] of socket.joins) {
        socket.ws.send(
          JSON.stringify({
            topic,
            event: "postgres_changes",
            payload: {
              ids: [bindingId],
              data: {
                schema: "public",
                table: "weekly_menus",
                commit_timestamp: new Date().toISOString(),
                type,
                record: type === "DELETE" ? {} : row,
                old_record: type === "DELETE" ? { id: row.id } : {},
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

  private async maybeHold() {
    const gate = this.holds.shift();
    if (!gate) return;
    gate.applyDone();
    await gate.released;
  }

  // ---- Realtime (protocole Phoenix v1) ----

  handleSocket(ws: WebSocketRoute, userId: string) {
    const socket = { userId, ws, joins: new Map<string, number>() };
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
        if (answered[0]) socket.joins.set(message.topic, answered[0].id);
        return reply({ status: "ok", response: { postgres_changes: answered } });
      }
      if (message.event === "phx_leave") {
        socket.joins.delete(message.topic);
        return reply({ status: "ok", response: {} });
      }
      if (message.event === "access_token") return reply({ status: "ok", response: {} });
    });
  }

  /** Branche REST + realtime d'un contexte de navigateur sur ce backend, connecté en tant que `userId`. */
  async install(context: BrowserContext, userId: string) {
    await context.route(`${SUPABASE_ORIGIN}/**`, (route) => {
      const url = route.request().url();
      if (url.includes("/rest/v1/")) return this.handleRest(route, userId);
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
