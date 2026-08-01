import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import {
  addDays,
  format,
  getISOWeek,
  getYear,
  startOfWeek,
} from "date-fns";
import { fr } from "date-fns/locale";
import {
  FiArrowLeft,
  FiBookOpen,
  FiCalendar,
  FiChevronRight,
  FiCheck,
  FiEdit2,
  FiHome,
  FiLink,
  FiLock,
  FiLogOut,
  FiPlus,
  FiPrinter,
  FiRefreshCw,
  FiSettings,
  FiShoppingBag,
  FiShoppingCart,
  FiTrash2,
  FiUsers,
} from "react-icons/fi";

import bookIcon from "./assets/images/book-icon.png";
import { fetchHouseholdScope, type HouseholdScope } from "./lib/households";
import { ensureProfileRecord } from "./lib/profile";
import { supabase } from "./lib/supabase";
import { validateEmail } from "./lib/validation/auth";
import {
  planIngredientMerge,
  type MergeableIngredient,
  type MergeResult,
} from "./features/shoppingList/mergeIngredients";

type Route = "home" | "planner" | "recipes" | "shopping-list" | "profile";
type MealKey = "lunch" | "dinner";
type DayPlan = {
  label: string;
  lunch: { recipe: string };
  dinner: { recipe: string };
};
type Recipe = {
  id: string;
  title: string;
  duration: string;
  difficulty: string;
  servings: number;
  description: string;
  ingredients: Ingredient[];
  steps: RecipeStep[];
  source_url?: string | null;
  cover_image_url?: string | null;
};
type Ingredient = {
  id: string;
  name: string;
  quantity: string;
  unit: string;
};
type RecipeStep = {
  id: string;
  order: number;
  text: string;
};
type ShoppingItem = {
  id: string;
  name: string;
  quantity: string | null;
  unit: string | null;
  isChecked: boolean;
  source: "manual" | "recipe" | "planner";
  recipeId: string | null;
  createdAt: string;
};
type RecipeDraft = {
  title: string;
  duration: string;
  difficulty: string;
  servings: string;
  description: string;
  ingredientsText: string;
  stepsText: string;
  sourceUrl: string;
};
type CustomBook = {
  id: string;
  name: string;
  recipeIds: string[];
};
type RecipeBook = CustomBook & {
  isSystem: boolean;
};

const routeFromPath = (pathname: string): Route => {
  if (pathname.includes("planner")) return "planner";
  if (pathname.includes("recipes")) return "recipes";
  if (pathname.includes("shopping-list")) return "shopping-list";
  if (pathname.includes("profile")) return "profile";
  return "home";
};

const routeToPath: Record<Route, string> = {
  home: "/",
  planner: "/planner",
  recipes: "/recipes",
  "shopping-list": "/shopping-list",
  profile: "/profile",
};
const SYSTEM_BOOK_ID = "household-book";
const RECIPE_SELECT =
  "id,title,duration,difficulty,servings,description,ingredients,steps,source_url,cover_image_url";
const SHOPPING_ITEMS_SELECT =
  "id,name,quantity,unit,is_checked,source,recipe_id,created_at";
const SHOPPING_RECIPE_SELECT =
  "id,title,duration,difficulty,servings,description,ingredients,steps,source_url,cover_image_url";

const buildBooksStorageKey = (userId: string, householdId: string | null) =>
  `recipe-books:${householdId ?? `user-${userId}`}`;

const parseStoredBooks = (value: string | null): CustomBook[] => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.name === "string" &&
          Array.isArray(item.recipeIds),
      )
      .map((item) => ({
        id: item.id as string,
        name: item.name as string,
        recipeIds: (item.recipeIds as unknown[]).filter(
          (id): id is string => typeof id === "string",
        ),
      }));
  } catch {
    return [];
  }
};

const defaultDays = (): DayPlan[] =>
  ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"].map(
    (label) => ({
      label,
      lunch: { recipe: "" },
      dinner: { recipe: "" },
    }),
  );

const normalizeMeal = (meal: unknown): { recipe: string } => {
  if (typeof meal === "string") return { recipe: meal };
  if (meal && typeof meal === "object" && "recipe" in meal) {
    const recipe = (meal as { recipe?: unknown }).recipe;
    return { recipe: typeof recipe === "string" ? recipe : "" };
  }
  return { recipe: "" };
};

const normalizeDays = (value: unknown): DayPlan[] => {
  const fallback = defaultDays();
  if (!Array.isArray(value)) return fallback;

  return fallback.map((fallbackDay, index) => {
    const source = value[index];
    if (!source || typeof source !== "object") return fallbackDay;

    const day = source as {
      label?: unknown;
      name?: unknown;
      lunch?: unknown;
      dinner?: unknown;
    };
    const label =
      typeof day.label === "string" && day.label.trim()
        ? day.label
        : typeof day.name === "string" && day.name.trim()
          ? day.name
          : fallbackDay.label;

    return {
      label,
      lunch: normalizeMeal(day.lunch),
      dinner: normalizeMeal(day.dinner),
    };
  });
};

const emptyDraft: RecipeDraft = {
  title: "",
  duration: "",
  difficulty: "Facile",
  servings: "4",
  description: "",
  ingredientsText: "",
  stepsText: "",
  sourceUrl: "",
};

const parseIngredients = (value: string): Ingredient[] =>
  value
    .split(/\r?\n/)
    .map((line, index) => {
      const [quantity = "", name = ""] = line.split(" - ");
      return {
        id: String(Date.now() + index),
        quantity: name ? quantity.trim() : "",
        name: (name || quantity).trim(),
        unit: "unité",
      };
    })
    .filter((item) => item.name);

const parseSteps = (value: string): RecipeStep[] =>
  value
    .split(/\r?\n/)
    .map((text, index) => ({
      id: String(Date.now() + index),
      order: index + 1,
      text: text.replace(/^\s*\d+[.)]\s*/, "").trim(),
    }))
    .filter((step) => step.text);

const mapRecipe = (row: Record<string, any>): Recipe => ({
  id: String(row.id),
  title: row.title ?? "Recette",
  duration: row.duration ?? "",
  difficulty: row.difficulty ?? "Facile",
  servings: Number(row.servings ?? 4),
  description: row.description ?? "",
  ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
  steps: Array.isArray(row.steps) ? row.steps : [],
  source_url: row.source_url ?? null,
  cover_image_url: row.cover_image_url ?? null,
});

const mapShoppingItem = (row: Record<string, any>): ShoppingItem => ({
  id: String(row.id),
  name: row.name ?? "",
  quantity: row.quantity ?? null,
  unit: row.unit ?? null,
  isChecked: Boolean(row.is_checked),
  source: row.source ?? "manual",
  recipeId: row.recipe_id ?? null,
  createdAt: row.created_at ?? "",
});

const ingredientsFromRecipe = (recipe: Pick<Recipe, "ingredients">): MergeableIngredient[] =>
  recipe.ingredients
    .map((ingredient) => ({
      name: ingredient.name.trim(),
      quantity: ingredient.quantity?.trim() || null,
      unit: ingredient.unit?.trim() || null,
    }))
    .filter((ingredient) => ingredient.name);

async function fetchProfileAvatar(userId: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error("load profile avatar", error);
    return "";
  }
  return data?.avatar_url ?? "";
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [route, setRoute] = useState<Route>(() => routeFromPath(location.pathname));
  const [avatarUrl, setAvatarUrl] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitializing(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setInitializing(false);
    });

    const onPopState = () => setRoute(routeFromPath(location.pathname));
    window.addEventListener("popstate", onPopState);

    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setAvatarUrl("");
      return;
    }

    let cancelled = false;
    fetchProfileAvatar(session.user.id).then((url) => {
      if (!cancelled) setAvatarUrl(url);
    });

    return () => {
      cancelled = true;
    };
  }, [session]);

  const navigate = (nextRoute: Route) => {
    history.pushState(null, "", routeToPath[nextRoute]);
    setRoute(nextRoute);
  };

  if (initializing) {
    return <LoadingScreen label="Initialisation de Weatly" />;
  }

  if (!session) {
    return <AuthPage />;
  }

  return (
    <div className="app-shell">
      <div className="grain-overlay" />
      <TopNav route={route} onNavigate={navigate} session={session} avatarUrl={avatarUrl} />
      <main className="app-main">
        {route === "home" && <HomePage session={session} onNavigate={navigate} />}
        {route === "planner" && <PlannerPage session={session} />}
        {route === "recipes" && <RecipesPage session={session} />}
        {route === "shopping-list" && <ShoppingListPage session={session} />}
        {route === "profile" && <ProfilePage session={session} />}
      </main>
      <Footer />
    </div>
  );
}

function TopNav({
  route,
  onNavigate,
  session,
  avatarUrl,
}: {
  route: Route;
  onNavigate: (route: Route) => void;
  session: Session;
  avatarUrl: string;
}) {
  const initials = (session.user.email?.[0] ?? "W").toUpperCase();
  const links: Array<{ route: Route; label: string; icon: ReactNode }> = [
    { route: "home", label: "Accueil", icon: <FiHome /> },
    { route: "planner", label: "Planning", icon: <FiCalendar /> },
    { route: "recipes", label: "Recettes", icon: <FiBookOpen /> },
    { route: "shopping-list", label: "Courses", icon: <FiShoppingCart /> },
  ];

  return (
    <header className="topbar">
      <button className="brand" type="button" onClick={() => onNavigate("home")}>
        <span className="brand-mark">
          <img src={bookIcon} alt="" />
        </span>
        <span>Weatly</span>
      </button>
      <nav className="nav-pills" aria-label="Navigation principale">
        {links.map((link) => (
          <button
            key={link.route}
            type="button"
            className={`nav-pill ${route === link.route ? "is-active" : ""}`}
            onClick={() => onNavigate(link.route)}
          >
            <span className="nav-icon">{link.icon}</span>
            <span>{link.label}</span>
          </button>
        ))}
      </nav>
      <button
        className="kitchen-chip"
        type="button"
        aria-label="Ouvrir le profil"
        onClick={() => onNavigate("profile")}
      >
        <span className="avatar">{avatarUrl ? <img src={avatarUrl} alt="" /> : initials}</span>
        <span>{session.user.email?.split("@")[0] ?? "Chef"}'s Kitchen</span>
      </button>
    </header>
  );
}

function AuthPage() {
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

function HomePage({
  session,
  onNavigate,
}: {
  session: Session;
  onNavigate: (route: Route) => void;
}) {
  const [days, setDays] = useState<DayPlan[]>(defaultDays);
  const weekStart = useMemo(() => startOfWeek(new Date(), { weekStartsOn: 1 }), []);

  useEffect(() => {
    loadWeek(session, weekStart).then((loaded) => {
      if (loaded) setDays(loaded);
    });
  }, [session, weekStart]);

  const total = days.length * 2;
  const filled = days.reduce(
    (sum, day) =>
      sum +
      (day.lunch.recipe.trim() ? 1 : 0) +
      (day.dinner.recipe.trim() ? 1 : 0),
    0,
  );
  const percent = Math.round((filled / total) * 100);

  return (
    <div className="page-grid">
      <section className="page-hero">
        <p className="kicker">Semaine {getISOWeek(weekStart)}</p>
        <h1>
          {format(weekStart, "d MMM", { locale: fr })} au{" "}
          {format(addDays(weekStart, 6), "d MMM", { locale: fr })}
        </h1>
        <p>Bonjour {session.user.email?.split("@")[0] ?? "Chef"}.</p>
      </section>
      <section className="soft-panel progress-panel">
        <div>
          <span className="eyebrow">Semaine en cours</span>
          <h2>{percent}% planifiés</h2>
        </div>
        <strong>{filled}/{total}</strong>
        <div className="progress-track">
          <span style={{ width: `${percent}%` }} />
        </div>
        <button className="text-button" type="button" onClick={() => onNavigate("planner")}>
          Ouvrir mon planning
        </button>
      </section>
      <section className="stat-row">
        <article>
          <strong>{filled}</strong>
          <span>Repas prêts</span>
        </article>
        <article>
          <strong>{total - filled}</strong>
          <span>À planifier</span>
        </article>
        <article>
          <strong>{total}</strong>
          <span>Total</span>
        </article>
      </section>
    </div>
  );
}

function PlannerPage({ session }: { session: Session }) {
  const [days, setDays] = useState<DayPlan[]>(defaultDays);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const weekStart = useMemo(() => startOfWeek(new Date(), { weekStartsOn: 1 }), []);

  useEffect(() => {
    loadWeek(session, weekStart).then((loaded) => {
      if (loaded) setDays(loaded);
    });
  }, [session, weekStart]);

  const updateMeal = (index: number, meal: MealKey, recipe: string) => {
    setDays((current) =>
      current.map((day, dayIndex) =>
        dayIndex === index ? { ...day, [meal]: { recipe } } : day,
      ),
    );
  };

  const save = async () => {
    setSaving(true);
    setMessage("");
    try {
      await saveWeek(session, weekStart, days);
      setMessage("Planning sauvegardé.");
    } catch (error) {
      console.error(error);
      setMessage("Impossible de sauvegarder le planning.");
    } finally {
      setSaving(false);
    }
  };
  const weekEnd = addDays(weekStart, 6);
  const initials = (session.user.email?.[0] ?? "W").toUpperCase();

  return (
    <section className="planner-page">
      <header className="planner-hero">
        <div>
          <div className="hero-meta">
            <span className="week-badge">Semaine {getISOWeek(weekStart)}</span>
            <span className="handwritten season-note">Menu de saison</span>
          </div>
          <h1>
            {format(weekStart, "d MMM", { locale: fr })} au{" "}
            {format(weekEnd, "d MMM yyyy", { locale: fr })}
          </h1>
        </div>
        <div className="planner-actions">
          <button className="secondary-button date-button" type="button">
            <FiCalendar /> Changer de date
          </button>
          <button className="primary-button square-button" type="button" onClick={save}>
            <FiCheck />
            <span className="sr-only">{saving ? "Sauvegarde" : "Sauvegarder"}</span>
          </button>
        </div>
      </header>
      {message ? <p className="status-line">{message}</p> : null}
      <div className="weekly-list">
        {days.map((day, index) => (
          <article className="day-row" key={day.label}>
            <div className="day-badge">
              <strong>{day.label.slice(0, 3)}</strong>
              <span>{format(addDays(weekStart, index), "d MMM", { locale: fr })}</span>
            </div>
            <div className="meal-card">
              <MealSlot
                label="Déjeuner"
                tone="light"
                value={day.lunch.recipe}
                onChange={(value) => updateMeal(index, "lunch", value)}
              />
              <MealSlot
                label="Dîner"
                tone="warm"
                value={day.dinner.recipe}
                onChange={(value) => updateMeal(index, "dinner", value)}
              />
            </div>
          </article>
        ))}
      </div>
      <footer className="planner-footer-actions">
        <div className="household-strip">
          <div className="avatar-stack">
            <span>{initials}</span>
            <span>F</span>
            <span>+</span>
          </div>
          <p>Partagé avec ton foyer.</p>
        </div>
        <div className="footer-button-row">
          <button className="secondary-button" type="button">
            <FiPrinter /> Imprimer le menu
          </button>
          <button className="primary-button compact" type="button">
            <FiShoppingBag /> Générer les courses
          </button>
        </div>
      </footer>
    </section>
  );
}

function MealSlot({
  label,
  tone,
  value,
  onChange,
}: {
  label: string;
  tone: "light" | "warm";
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={`meal-slot ${value.trim() ? "is-filled" : ""} ${tone}`}>
      <span className="meal-slot-label">
        <span>{label}</span>
        {value.trim() ? <FiEdit2 /> : <FiPlus />}
      </span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={`Ajouter ${label.toLowerCase()}`}
      />
    </label>
  );
}

function RecipesPage({ session }: { session: Session }) {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [scope, setScope] = useState<HouseholdScope | null>(null);
  const [customBooks, setCustomBooks] = useState<CustomBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [booksLoading, setBooksLoading] = useState(true);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [isCreatingRecipe, setIsCreatingRecipe] = useState(false);
  const [openedRecipe, setOpenedRecipe] = useState<Recipe | null>(null);
  const [draft, setDraft] = useState<RecipeDraft>(emptyDraft);
  const [selectedBookId, setSelectedBookId] = useState(SYSTEM_BOOK_ID);
  const [bookName, setBookName] = useState("");
  const [bookError, setBookError] = useState("");
  const [bookCreatorOpen, setBookCreatorOpen] = useState(false);
  const [bookEditorOpen, setBookEditorOpen] = useState(false);
  const [bookEditorName, setBookEditorName] = useState("");
  const [bookEditorError, setBookEditorError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const nextScope = await fetchHouseholdScope(session.user.id);
      setScope(nextScope);
      const { data, error } = await supabase
        .from("recipes")
        .select(RECIPE_SELECT)
        .eq(nextScope.filterColumn, nextScope.filterValue)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setRecipes((data ?? []).map(mapRecipe));
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [session.user.id]);

  useEffect(() => {
    load();
  }, [load]);

  const booksStorageKey = useMemo(
    () => (scope ? buildBooksStorageKey(session.user.id, scope.householdId) : null),
    [scope, session.user.id],
  );

  useEffect(() => {
    if (!booksStorageKey) {
      setCustomBooks([]);
      setBooksLoading(false);
      return;
    }

    setBooksLoading(true);
    setCustomBooks(parseStoredBooks(localStorage.getItem(booksStorageKey)));
    setBooksLoading(false);
  }, [booksStorageKey]);

  useEffect(() => {
    if (!booksStorageKey || booksLoading) return;
    localStorage.setItem(booksStorageKey, JSON.stringify(customBooks));
  }, [booksStorageKey, booksLoading, customBooks]);

  const books = useMemo<RecipeBook[]>(() => {
    const recipeIds = new Set(recipes.map((recipe) => recipe.id));
    const systemBook: RecipeBook = {
      id: SYSTEM_BOOK_ID,
      name: scope?.householdId ? "Recettes du foyer" : "Toutes les recettes",
      recipeIds: recipes.map((recipe) => recipe.id),
      isSystem: true,
    };
    const sanitizedBooks = customBooks.map((book) => ({
      ...book,
      recipeIds: book.recipeIds.filter((recipeId) => recipeIds.has(recipeId)),
      isSystem: false,
    }));

    return [systemBook, ...sanitizedBooks];
  }, [customBooks, recipes, scope?.householdId]);

  useEffect(() => {
    if (!books.length) return;
    if (books.some((book) => book.id === selectedBookId)) return;
    setSelectedBookId(books[0].id);
  }, [books, selectedBookId]);

  const selectedBook = useMemo(
    () => books.find((book) => book.id === selectedBookId) ?? books[0] ?? null,
    [books, selectedBookId],
  );

  const recipesById = useMemo(
    () => new Map(recipes.map((recipe) => [recipe.id, recipe])),
    [recipes],
  );

  const displayedRecipes = useMemo(() => {
    if (!selectedBook) return [];
    return selectedBook.recipeIds
      .map((recipeId) => recipesById.get(recipeId))
      .filter((recipe): recipe is Recipe => !!recipe);
  }, [recipesById, selectedBook]);

  const createBook = (event: FormEvent) => {
    event.preventDefault();
    const name = bookName.trim();
    if (!name) {
      setBookError("Donne un nom au livre.");
      return;
    }
    if (books.some((book) => book.name.toLowerCase() === name.toLowerCase())) {
      setBookError("Ce livre existe déjà.");
      return;
    }

    const id = `book-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    setCustomBooks((current) => [{ id, name, recipeIds: [] }, ...current]);
    setSelectedBookId(id);
    setBookName("");
    setBookError("");
    setBookCreatorOpen(false);
  };

  const openBookCreator = () => {
    setBookName("");
    setBookError("");
    setBookCreatorOpen(true);
  };

  const deleteBook = (book: RecipeBook) => {
    if (book.isSystem) return;
    setCustomBooks((current) => current.filter((item) => item.id !== book.id));
    if (selectedBookId === book.id) {
      setSelectedBookId(SYSTEM_BOOK_ID);
    }
    setBookEditorOpen(false);
    setBookEditorName("");
    setBookEditorError("");
  };

  const openBookEditor = () => {
    if (!selectedBook || selectedBook.isSystem) return;
    setBookEditorName(selectedBook.name);
    setBookEditorError("");
    setBookEditorOpen(true);
  };

  const saveBookEditor = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedBook || selectedBook.isSystem) return;
    const name = bookEditorName.trim();
    if (!name) {
      setBookEditorError("Donne un nom au livre.");
      return;
    }
    const duplicate = books.some(
      (book) =>
        book.id !== selectedBook.id && book.name.toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      setBookEditorError("Ce nom de livre existe déjà.");
      return;
    }
    setCustomBooks((current) =>
      current.map((book) =>
        book.id === selectedBook.id ? { ...book, name } : book,
      ),
    );
    setBookEditorOpen(false);
    setBookEditorError("");
  };

  const startEdit = (recipe?: Recipe) => {
    if (!recipe) {
      setEditing(null);
      setOpenedRecipe(null);
      setIsCreatingRecipe(true);
      setDraft(emptyDraft);
      return;
    }
    setEditing(recipe);
    setOpenedRecipe(null);
    setIsCreatingRecipe(false);
    setDraft({
      title: recipe.title,
      duration: recipe.duration,
      difficulty: recipe.difficulty,
      servings: String(recipe.servings),
      description: recipe.description,
      ingredientsText: recipe.ingredients
        .map((item) => `${item.quantity || ""}${item.quantity ? " - " : ""}${item.name}`)
        .join("\n"),
      stepsText: recipe.steps.map((step) => step.text).join("\n"),
      sourceUrl: recipe.source_url ?? "",
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const scope = await fetchHouseholdScope(session.user.id);
    const payload = {
      user_id: session.user.id,
      household_id: scope.householdId,
      title: draft.title.trim(),
      duration: draft.duration.trim(),
      difficulty: draft.difficulty,
      servings: Number(draft.servings) || 4,
      description: draft.description.trim(),
      ingredients: parseIngredients(draft.ingredientsText),
      steps: parseSteps(draft.stepsText),
      source_url: draft.sourceUrl.trim() || null,
    };

    if (editing) {
      await supabase.from("recipes").update(payload).eq("id", editing.id);
    } else {
      const { data, error } = await supabase
        .from("recipes")
        .insert(payload)
        .select(RECIPE_SELECT)
        .single();
      if (error) throw error;
      const createdRecipe = mapRecipe(data);
      if (selectedBook && !selectedBook.isSystem) {
        setCustomBooks((current) =>
          current.map((book) =>
            book.id === selectedBook.id
              ? { ...book, recipeIds: [createdRecipe.id, ...book.recipeIds] }
              : book,
          ),
        );
      }
    }

    setDraft(emptyDraft);
    setEditing(null);
    setIsCreatingRecipe(false);
    await load();
  };

  const closeEditor = () => {
    setEditing(null);
    setIsCreatingRecipe(false);
    setDraft(emptyDraft);
  };

  if (openedRecipe) {
    return (
      <RecipeReader
        recipe={openedRecipe}
        bookName={selectedBook?.name ?? "ce livre"}
        onBack={() => setOpenedRecipe(null)}
        onEdit={() => startEdit(openedRecipe)}
      />
    );
  }

  if (isCreatingRecipe || editing) {
    return (
      <RecipeEditorPage
        mode={editing ? "edit" : "create"}
        bookName={selectedBook?.name ?? "ce livre"}
        draft={draft}
        setDraft={setDraft}
        onSubmit={submit}
        onBack={closeEditor}
      />
    );
  }

  return (
    <section className="recipes-layout">
      <aside className="recipe-books-menu">
        <section className="hero-surface recipe-books-hero">
          <div>
            <p className="eyebrow">Carnets</p>
            <h1>Livres de recettes</h1>
            <p>
              Choisis un livre pour afficher ses recettes à droite. Le livre du
              foyer regroupe tout.
            </p>
          </div>
          <div className="books-meta-row">
            <span className="count-chip">
              {books.length} livre{books.length > 1 ? "s" : ""}
            </span>
            <span>{recipes.length} recette{recipes.length > 1 ? "s" : ""}</span>
          </div>
          <button className="primary-button compact book-create-button" type="button" onClick={openBookCreator}>
            <FiBookOpen /> Créer un livre
          </button>
        </section>

        <nav className="books-list" aria-label="Livres de recettes">
          {booksLoading || loading ? <LoadingCard /> : null}
          {books.map((book) => (
            <button
              key={book.id}
              type="button"
              className={`book-menu-item ${selectedBook?.id === book.id ? "is-active" : ""}`}
              onClick={() => setSelectedBookId(book.id)}
            >
              <span>
                <span className="book-menu-eyebrow">
                  {book.isSystem ? "Système" : "Livre"}
                </span>
                <strong>{book.name}</strong>
              </span>
              <em>
                {book.recipeIds.length} recette{book.recipeIds.length > 1 ? "s" : ""}
              </em>
            </button>
          ))}
        </nav>
      </aside>

      <div className="page-stack recipes-content">
        <header className="section-header">
          <div>
            <p className="kicker">Recettes du livre</p>
            <h1>{selectedBook?.name ?? "Recettes"}</h1>
          </div>
          <div className="section-actions">
            {!selectedBook?.isSystem ? (
              <button className="secondary-button" type="button" onClick={openBookEditor}>
                <FiEdit2 /> Modifier le livre
              </button>
            ) : null}
            <button className="primary-button compact" type="button" onClick={() => startEdit()}>
              <FiPlus /> Nouvelle recette
            </button>
          </div>
        </header>
        {loading ? <LoadingCard /> : null}
        {!loading && !displayedRecipes.length ? (
          <article className="soft-panel empty-recipes">
            <FiBookOpen />
            <div>
              <h2>Aucune recette dans ce livre</h2>
              <p>
                Crée une recette pendant que ce livre est sélectionné pour
                l'ajouter directement ici.
              </p>
            </div>
          </article>
        ) : null}
        <div className="recipe-grid compact-recipes">
          {displayedRecipes.map((recipe) => (
            <article
              className="recipe-card recipe-card-button"
              key={recipe.id}
              role="button"
              tabIndex={0}
              onClick={() => setOpenedRecipe(recipe)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setOpenedRecipe(recipe);
                }
              }}
            >
              <div className="recipe-cover">
                {recipe.cover_image_url ? <img src={recipe.cover_image_url} alt="" /> : <FiBookOpen />}
              </div>
              <div>
                <span className="eyebrow">{recipe.difficulty}</span>
                <h2>{recipe.title}</h2>
              </div>
              <div className="chip-row">
                <span>{recipe.servings} pers.</span>
                {recipe.duration ? <span>{recipe.duration}</span> : null}
              </div>
            </article>
          ))}
        </div>

      </div>
      {bookEditorOpen && selectedBook && !selectedBook.isSystem ? (
        <BookEditorModal
          book={selectedBook}
          name={bookEditorName}
          error={bookEditorError}
          onNameChange={(value) => {
            setBookEditorName(value);
            if (bookEditorError) setBookEditorError("");
          }}
          onClose={() => setBookEditorOpen(false)}
          onSubmit={saveBookEditor}
          onDelete={() => deleteBook(selectedBook)}
        />
      ) : null}
      {bookCreatorOpen ? (
        <BookCreatorModal
          name={bookName}
          error={bookError}
          onNameChange={(value) => {
            setBookName(value);
            if (bookError) setBookError("");
          }}
          onClose={() => {
            setBookCreatorOpen(false);
            setBookError("");
          }}
          onSubmit={createBook}
        />
      ) : null}
    </section>
  );
}

function BookCreatorModal({
  name,
  error,
  onNameChange,
  onClose,
  onSubmit,
}: {
  name: string;
  error: string;
  onNameChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="book-editor-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-creator-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <div>
            <p className="kicker">Livre</p>
            <h2 id="book-creator-title">Créer un livre</h2>
          </div>
          <button className="icon-button modal-close-button" type="button" onClick={onClose}>
            ×
          </button>
        </header>
        <form className="form-stack" onSubmit={onSubmit}>
          <label>
            Nom du livre
            <input
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              autoFocus
              placeholder="Ex. Recettes italiennes"
            />
          </label>
          {error ? <p className="form-message">{error}</p> : null}
          <button className="primary-button compact" type="submit">
            <FiBookOpen /> Créer le livre
          </button>
        </form>
      </section>
    </div>
  );
}

function BookEditorModal({
  book,
  name,
  error,
  onNameChange,
  onClose,
  onSubmit,
  onDelete,
}: {
  book: RecipeBook;
  name: string;
  error: string;
  onNameChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
  onDelete: () => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="book-editor-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-editor-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <div>
            <p className="kicker">Livre</p>
            <h2 id="book-editor-title">Modifier le livre</h2>
          </div>
          <button className="icon-button modal-close-button" type="button" onClick={onClose}>
            ×
          </button>
        </header>
        <form className="form-stack" onSubmit={onSubmit}>
          <label>
            Nom du livre
            <input
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              autoFocus
            />
          </label>
          {error ? <p className="form-message">{error}</p> : null}
          <div className="book-editor-actions">
            <button className="primary-button compact" type="submit">
              Enregistrer
            </button>
            <button className="danger-button" type="button" onClick={onDelete}>
              <FiTrash2 /> Supprimer
            </button>
          </div>
        </form>
        <p className="book-editor-hint">
          Supprimer "{book.name}" retire seulement le livre. Les recettes restent
          dans le livre du foyer.
        </p>
      </section>
    </div>
  );
}

function RecipeEditorPage({
  mode,
  bookName,
  draft,
  setDraft,
  onSubmit,
  onBack,
}: {
  mode: "create" | "edit";
  bookName: string;
  draft: RecipeDraft;
  setDraft: (draft: RecipeDraft) => void;
  onSubmit: (event: FormEvent) => void;
  onBack: () => void;
}) {
  return (
    <section className="recipe-reader-page recipe-editor-page">
      <button className="reader-back-button" type="button" onClick={onBack}>
        <FiArrowLeft /> Retour à {bookName}
      </button>
      <header className="recipe-reader-hero">
        <div className="recipe-reader-title">
          <p className="kicker">{mode === "edit" ? "Modification" : "Nouvelle recette"}</p>
          <h1>{mode === "edit" ? "Modifier la recette" : "Ajouter une recette"}</h1>
        </div>
      </header>
      <section className="editor-panel recipe-editor-panel full-page-editor">
        <RecipeForm draft={draft} setDraft={setDraft} onSubmit={onSubmit} />
      </section>
    </section>
  );
}

function RecipeReader({
  recipe,
  bookName,
  onBack,
  onEdit,
}: {
  recipe: Recipe;
  bookName: string;
  onBack: () => void;
  onEdit: () => void;
}) {
  return (
    <section className="recipe-reader-page">
      <button className="reader-back-button" type="button" onClick={onBack}>
        <FiArrowLeft /> Retour à {bookName}
      </button>
      <header className="recipe-reader-hero">
        <div className="recipe-reader-title">
          <p className="kicker">Recette ouverte</p>
          <h1>{recipe.title}</h1>
          <div className="recipe-reader-meta">
            <span>{recipe.difficulty}</span>
            <span>{recipe.servings} pers.</span>
            {recipe.duration ? <span>{recipe.duration}</span> : null}
          </div>
        </div>
        <button className="secondary-button" type="button" onClick={onEdit}>
          <FiEdit2 /> Modifier
        </button>
      </header>
      {recipe.cover_image_url ? (
        <div className="recipe-reader-cover">
          <img src={recipe.cover_image_url} alt="" />
        </div>
      ) : null}
      <section className="soft-panel recipe-reader">
        <header className="recipe-reader-header">
          <div>
            <p className="kicker">Préparation</p>
            <h2>Détails de la recette</h2>
          </div>
        </header>
        {recipe.description ? <p className="recipe-reader-note">{recipe.description}</p> : null}
        <div className="recipe-reader-grid">
          <div>
            <h3>Ingrédients</h3>
            {recipe.ingredients.length ? (
              <ul>
                {recipe.ingredients.map((ingredient) => (
                  <li key={ingredient.id}>
                    {[ingredient.quantity, ingredient.unit, ingredient.name]
                      .filter(Boolean)
                      .join(" ")}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Aucun ingrédient renseigné.</p>
            )}
          </div>
          <div>
            <h3>Étapes</h3>
            {recipe.steps.length ? (
              <ol>
                {recipe.steps.map((step) => (
                  <li key={step.id}>{step.text}</li>
                ))}
              </ol>
            ) : (
              <p>Aucune étape renseignée.</p>
            )}
          </div>
        </div>
      </section>
    </section>
  );
}
function RecipeForm({
  draft,
  setDraft,
  onSubmit,
}: {
  draft: RecipeDraft;
  setDraft: (draft: RecipeDraft) => void;
  onSubmit: (event: FormEvent) => void;
}) {
  const update = (field: keyof RecipeDraft, value: string) =>
    setDraft({ ...draft, [field]: value });

  return (
    <form className="form-stack" onSubmit={onSubmit}>
      <label>
        Titre
        <input value={draft.title} onChange={(event) => update("title", event.target.value)} required />
      </label>
      <div className="form-row">
        <label>
          Durée
          <input value={draft.duration} onChange={(event) => update("duration", event.target.value)} />
        </label>
        <label>
          Portions
          <input value={draft.servings} onChange={(event) => update("servings", event.target.value)} />
        </label>
      </div>
      <label>
        Difficulté
        <select value={draft.difficulty} onChange={(event) => update("difficulty", event.target.value)}>
          <option>Facile</option>
          <option>Moyen</option>
          <option>Expert</option>
        </select>
      </label>
      <label>
        Note
        <textarea value={draft.description} onChange={(event) => update("description", event.target.value)} />
      </label>
      <label>
        Ingrédients
        <textarea
          value={draft.ingredientsText}
          onChange={(event) => update("ingredientsText", event.target.value)}
          placeholder="200 gr - farine&#10;2 - oeufs"
        />
      </label>
      <label>
        Étapes
        <textarea value={draft.stepsText} onChange={(event) => update("stepsText", event.target.value)} />
      </label>
      <label>
        Source
        <input value={draft.sourceUrl} onChange={(event) => update("sourceUrl", event.target.value)} />
      </label>
      <button className="primary-button" type="submit">
        Enregistrer
      </button>
    </form>
  );
}

function ShoppingListPage({ session }: { session: Session }) {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [scope, setScope] = useState<HouseholdScope | null>(null);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [loading, setLoading] = useState(true);
  const [recipesLoading, setRecipesLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [recipePickerOpen, setRecipePickerOpen] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const nextScope = await fetchHouseholdScope(session.user.id);
      setScope(nextScope);
      const { data, error: fetchError } = await supabase
        .from("shopping_list_items")
        .select(SHOPPING_ITEMS_SELECT)
        .eq(nextScope.filterColumn, nextScope.filterValue)
        .order("is_checked", { ascending: true })
        .order("created_at", { ascending: true });
      if (fetchError) throw fetchError;
      setItems((data ?? []).map(mapShoppingItem));
    } catch (loadError) {
      console.error("fetch shopping list items", loadError);
      setError("Impossible de charger la liste de courses.");
    }
  }, [session.user.id]);

  const loadRecipes = useCallback(async () => {
    try {
      const nextScope = await fetchHouseholdScope(session.user.id);
      const { data, error: fetchError } = await supabase
        .from("recipes")
        .select(SHOPPING_RECIPE_SELECT)
        .eq(nextScope.filterColumn, nextScope.filterValue)
        .order("title", { ascending: true });
      if (fetchError) throw fetchError;
      setRecipes((data ?? []).map(mapRecipe));
    } catch (loadError) {
      console.error("fetch recipes for shopping list", loadError);
    }
  }, [session.user.id]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setRecipesLoading(true);
    Promise.all([load(), loadRecipes()]).finally(() => {
      if (!cancelled) {
        setLoading(false);
        setRecipesLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [load, loadRecipes]);

  useEffect(() => {
    if (!scope) return;
    const channelName = `shopping_list_web_${scope.filterColumn}_${scope.filterValue}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "shopping_list_items" },
        (payload) => {
          const record = (payload.new ?? payload.old) as Record<string, any> | null;
          if (!record) return;
          if (scope.householdId) {
            if (record.household_id !== scope.householdId) return;
          } else if (record.user_id !== scope.filterValue) {
            return;
          }

          if (payload.eventType === "DELETE") {
            setItems((current) => current.filter((item) => item.id !== record.id));
            return;
          }

          const mapped = mapShoppingItem(record);
          setItems((current) =>
            current.some((item) => item.id === mapped.id)
              ? current.map((item) => (item.id === mapped.id ? mapped : item))
              : [...current, mapped],
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [scope]);

  const sortedItems = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.isChecked !== b.isChecked) return a.isChecked ? 1 : -1;
        return a.createdAt.localeCompare(b.createdAt);
      }),
    [items],
  );
  const checkedCount = items.filter((item) => item.isChecked).length;

  const addItem = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !scope) return;
    setMessage("");
    setError("");
    try {
      const { data, error: insertError } = await supabase
        .from("shopping_list_items")
        .insert({
          user_id: session.user.id,
          household_id: scope.householdId,
          name: name.trim(),
          quantity: quantity.trim() || null,
          unit: unit.trim() || null,
          source: "manual",
        })
        .select(SHOPPING_ITEMS_SELECT)
        .single();
      if (insertError) throw insertError;
      setItems((current) => [...current, mapShoppingItem(data)]);
      setName("");
      setQuantity("");
      setUnit("");
    } catch (addError) {
      console.error("add manual shopping list item", addError);
      setError("Impossible d'ajouter cet article.");
    }
  };

  const toggle = async (item: ShoppingItem) => {
    const nextChecked = !item.isChecked;
    setItems((current) =>
      current.map((currentItem) =>
        currentItem.id === item.id ? { ...currentItem, isChecked: nextChecked } : currentItem,
      ),
    );
    const { error: updateError } = await supabase
      .from("shopping_list_items")
      .update({ is_checked: nextChecked })
      .eq("id", item.id);
    if (updateError) {
      console.error("toggle shopping list item", updateError);
      setItems((current) =>
        current.map((currentItem) =>
          currentItem.id === item.id ? { ...currentItem, isChecked: item.isChecked } : currentItem,
        ),
      );
      setError("Impossible de mettre à jour cet article.");
    }
  };

  const remove = async (id: string) => {
    const previous = items;
    setItems((current) => current.filter((item) => item.id !== id));
    const { error: deleteError } = await supabase
      .from("shopping_list_items")
      .delete()
      .eq("id", id);
    if (deleteError) {
      console.error("delete shopping list item", deleteError);
      setItems(previous);
      setError("Impossible de supprimer cet article.");
    }
  };

  const clearChecked = async () => {
    if (!scope || !checkedCount) return;
    const confirmed = window.confirm("Vider les articles cochés ?");
    if (!confirmed) return;
    const previous = items;
    setItems((current) => current.filter((item) => !item.isChecked));
    const { error: deleteError } = await supabase
      .from("shopping_list_items")
      .delete()
      .eq(scope.filterColumn, scope.filterValue)
      .eq("is_checked", true);
    if (deleteError) {
      console.error("clear checked shopping list items", deleteError);
      setItems(previous);
      setError("Impossible de vider les articles cochés.");
    }
  };

  const applyMergePlan = async (
    plan: MergeResult<ShoppingItem>,
    source: "recipe" | "planner",
    recipeId: string | null,
  ) => {
    if (!scope) return 0;
    for (const update of plan.updates) {
      const { error: updateError } = await supabase
        .from("shopping_list_items")
        .update({ quantity: update.nextQuantity })
        .eq("id", update.existing.id);
      if (updateError) throw updateError;
    }
    if (plan.inserts.length) {
      const { error: insertError } = await supabase.from("shopping_list_items").insert(
        plan.inserts.map((ingredient) => ({
          household_id: scope.householdId,
          user_id: session.user.id,
          name: ingredient.name,
          quantity: ingredient.quantity,
          unit: ingredient.unit,
          source,
          recipe_id: recipeId,
        })),
      );
      if (insertError) throw insertError;
    }
    await load();
    return plan.updates.length + plan.inserts.length;
  };

  const addIngredientsFromRecipe = async (recipe: Recipe) => {
    const incoming = ingredientsFromRecipe(recipe);
    if (!incoming.length) {
      setMessage("Cette recette n'a pas d'ingrédients à ajouter.");
      setRecipePickerOpen(false);
      return;
    }
    try {
      const count = await applyMergePlan(planIngredientMerge(items, incoming), "recipe", recipe.id);
      setRecipePickerOpen(false);
      setMessage(
        count
          ? `Ingrédients de "${recipe.title}" ajoutés.`
          : "La liste contient déjà tous ces ingrédients.",
      );
    } catch (mergeError) {
      console.error("add ingredients from recipe", mergeError);
      setError("Impossible d'ajouter les ingrédients.");
    }
  };

  const generateFromWeek = async () => {
    if (!scope || generating) return;
    setGenerating(true);
    setMessage("");
    setError("");
    try {
      const referenceDate = new Date();
      const weekNumber = getISOWeek(referenceDate);
      const month = format(referenceDate, "MMMM", { locale: fr });
      const year = getYear(referenceDate);
      const { data, error: weekError } = await supabase
        .from("weekly_menus")
        .select("days")
        .eq(scope.filterColumn, scope.filterValue)
        .eq("year", year)
        .eq("week_number", weekNumber)
        .eq("month", month)
        .limit(1)
        .maybeSingle();
      if (weekError) throw weekError;

      const days = normalizeDays(data?.days);
      const recipesByTitle = new Map<string, Recipe>();
      recipes.forEach((recipe) => {
        const key = recipe.title.trim().toLowerCase();
        if (key && !recipesByTitle.has(key)) recipesByTitle.set(key, recipe);
      });
      const matchedRecipes = days.flatMap((day) =>
        (["lunch", "dinner"] as MealKey[])
          .map((meal) => recipesByTitle.get(day[meal].recipe.trim().toLowerCase()))
          .filter((recipe): recipe is Recipe => !!recipe),
      );

      if (!matchedRecipes.length) {
        setMessage("Aucune recette du planning ne correspond à tes recettes.");
        return;
      }

      const incoming = matchedRecipes.flatMap(ingredientsFromRecipe);
      const count = await applyMergePlan(planIngredientMerge(items, incoming), "planner", null);
      setMessage(
        count
          ? `${count} ingrédient${count > 1 ? "s" : ""} ajoutés depuis cette semaine.`
          : "La liste contient déjà tous ces ingrédients.",
      );
    } catch (generateError) {
      console.error("generate shopping list from week", generateError);
      setError("Impossible de générer la liste depuis le planning.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <section className="page-stack narrow">
      <header className="section-header">
        <div>
          <p className="kicker">Marché</p>
          <h1>Courses</h1>
          <p className="shopping-subtitle">
            {items.length
              ? `${items.length} article${items.length > 1 ? "s" : ""} · ${checkedCount} coché${checkedCount > 1 ? "s" : ""}`
              : "Ta liste est vide pour le moment."}
          </p>
        </div>
        <div className="section-actions">
          <button className="secondary-button" type="button" onClick={generateFromWeek} disabled={generating}>
            <FiRefreshCw /> {generating ? "Génération..." : "Depuis la semaine"}
          </button>
          <button className="secondary-button" type="button" onClick={() => setRecipePickerOpen(true)}>
            <FiBookOpen /> Depuis une recette
          </button>
        </div>
      </header>
      <form className="add-bar" onSubmit={addItem}>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Article" />
        <input value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="Quantité" />
        <input value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="Unité" />
        <button className="primary-button compact" type="submit">
          <FiPlus /> Ajouter
        </button>
      </form>
      {error ? <p className="form-message">{error}</p> : null}
      {message ? <p className="status-line">{message}</p> : null}
      {loading ? <LoadingCard /> : null}
      <div className="shopping-list">
        {!loading && !sortedItems.length ? (
          <article className="soft-panel empty-recipes">
            <FiShoppingCart />
            <div>
              <h2>Aucun article pour l'instant</h2>
              <p>Ajoute un article, importe une recette ou génère depuis le planning.</p>
            </div>
          </article>
        ) : null}
        {sortedItems.map((item) => (
          <article className={`shopping-row ${item.isChecked ? "is-checked" : ""}`} key={item.id}>
            <button type="button" className="check-button" onClick={() => toggle(item)}>
              {item.isChecked ? <FiCheck /> : null}
            </button>
            <div>
              <strong>{item.name}</strong>
              <span>{[item.quantity, item.unit].filter(Boolean).join(" ") || "À doser"}</span>
            </div>
            <button type="button" className="icon-button" onClick={() => remove(item.id)}>
              <FiTrash2 />
            </button>
          </article>
        ))}
      </div>
      {checkedCount > 0 ? (
        <button className="secondary-button clear-checked-button" type="button" onClick={clearChecked}>
          Vider les articles cochés
        </button>
      ) : null}
      {recipePickerOpen ? (
        <RecipePickerModal
          recipes={recipes}
          loading={recipesLoading}
          onClose={() => setRecipePickerOpen(false)}
          onSelectRecipe={addIngredientsFromRecipe}
        />
      ) : null}
    </section>
  );
}

function RecipePickerModal({
  recipes,
  loading,
  onClose,
  onSelectRecipe,
}: {
  recipes: Recipe[];
  loading: boolean;
  onClose: () => void;
  onSelectRecipe: (recipe: Recipe) => void;
}) {
  const [query, setQuery] = useState("");
  const filteredRecipes = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return recipes;
    return recipes.filter((recipe) => recipe.title.toLowerCase().includes(trimmed));
  }, [query, recipes]);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="book-editor-modal recipe-picker-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-picker-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <div>
            <p className="kicker">Courses</p>
            <h2 id="recipe-picker-title">Ajouter depuis une recette</h2>
          </div>
          <button className="icon-button modal-close-button" type="button" onClick={onClose}>
            ×
          </button>
        </header>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher une recette"
          autoFocus
        />
        {loading ? <LoadingCard /> : null}
        {!loading && !filteredRecipes.length ? (
          <article className="recipe-picker-empty">Aucune recette trouvée.</article>
        ) : null}
        <div className="recipe-picker-list">
          {filteredRecipes.map((recipe) => (
            <button
              className="recipe-picker-option"
              key={recipe.id}
              type="button"
              onClick={() => onSelectRecipe(recipe)}
            >
              <strong>{recipe.title}</strong>
              <span>
                {recipe.ingredients.length} ingrédient{recipe.ingredients.length > 1 ? "s" : ""}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

type ProfilePanel = "profile" | "create-household" | "join-household" | "manage-household";
type ProfileHousehold = {
  id: string;
  name: string;
  owner_id: string;
};
type ProfileHouseholdMember = {
  user_id: string;
  pseudo: string | null;
  isCurrentUser: boolean;
};

function ProfilePage({ session }: { session: Session }) {
  const [activePanel, setActivePanel] = useState<ProfilePanel>("profile");
  const [pseudo, setPseudo] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [savingPseudo, setSavingPseudo] = useState(false);
  const [household, setHousehold] = useState<ProfileHousehold | null>(null);
  const [householdMembers, setHouseholdMembers] = useState<ProfileHouseholdMember[]>([]);
  const [loadingHousehold, setLoadingHousehold] = useState(true);
  const [householdName, setHouseholdName] = useState("");
  const [householdMessage, setHouseholdMessage] = useState("");
  const [householdError, setHouseholdError] = useState("");
  const [creatingHousehold, setCreatingHousehold] = useState(false);
  const [joinPseudo, setJoinPseudo] = useState("");
  const [joiningHousehold, setJoiningHousehold] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitingMember, setInvitingMember] = useState(false);

  const displayName = pseudo || session.user.email?.split("@")[0] || "Chef";
  const badgeLetter = (displayName[0] ?? "W").toUpperCase();
  const isOwner = household?.owner_id === session.user.id;

  const loadProfile = useCallback(async () => {
    try {
      const syncedPseudo = await ensureProfileRecord(session.user);
      setPseudo(syncedPseudo);
      setAvatarUrl(await fetchProfileAvatar(session.user.id));
    } catch (error) {
      console.error("load web profile", error);
    }
  }, [session.user]);

  const migrateOwnerDataToHousehold = useCallback(
    async (householdId: string) => {
      const updates = [
        supabase
          .from("recipes")
          .update({ household_id: householdId })
          .eq("user_id", session.user.id)
          .is("household_id", null),
        supabase
          .from("weekly_menus")
          .update({ household_id: householdId })
          .eq("user_id", session.user.id)
          .is("household_id", null),
      ];

      try {
        const [recipesResult, menusResult] = await Promise.all(updates);
        if (recipesResult.error) throw recipesResult.error;
        if (menusResult.error) throw menusResult.error;
      } catch (error) {
        console.warn("migrate owner data to household failed", error);
      }
    },
    [session.user.id],
  );

  const loadHousehold = useCallback(async () => {
    setLoadingHousehold(true);
    setHouseholdError("");
    try {
      const { data: membership, error: membershipError } = await supabase
        .from("household_members")
        .select("household_id")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (membershipError) throw membershipError;

      if (!membership?.household_id) {
        setHousehold(null);
        setHouseholdMembers([]);
        return;
      }

      const { data: householdData, error: householdFetchError } = await supabase
        .from("households")
        .select("id,name,owner_id")
        .eq("id", membership.household_id)
        .single();
      if (householdFetchError) throw householdFetchError;
      setHousehold(householdData);

      if (householdData.owner_id === session.user.id) {
        await migrateOwnerDataToHousehold(membership.household_id);
      }

      const { data: memberRows, error: memberError } = await supabase
        .from("household_members")
        .select("user_id")
        .eq("household_id", membership.household_id);
      if (memberError) throw memberError;

      const memberIds = memberRows?.map((row) => row.user_id) ?? [];
      if (!memberIds.length) {
        setHouseholdMembers([]);
        return;
      }

      type MemberProfileRow = {
        user_id: string;
        pseudo: string | null;
        email: string | null;
      };

      let profiles: MemberProfileRow[] = [];
      const { data: rpcProfiles, error: rpcError } = await supabase.rpc(
        "fetch_household_member_profiles",
        { p_household_id: membership.household_id },
      );

      if (!rpcError && Array.isArray(rpcProfiles)) {
        profiles = rpcProfiles as MemberProfileRow[];
      } else {
        const { data: fallbackProfiles, error: profilesError } = await supabase
          .from("profiles")
          .select("user_id,pseudo,email")
          .in("user_id", memberIds);
        if (profilesError) throw profilesError;
        profiles = fallbackProfiles ?? [];
      }

      const profileByUserId = new Map(
        (profiles ?? []).map((profile) => [profile.user_id, profile]),
      );

      setHouseholdMembers(
        memberIds.map((userId) => {
          const profile = profileByUserId.get(userId);
          return {
            user_id: userId,
            pseudo: profile?.pseudo || profile?.email?.split("@")[0] || null,
            isCurrentUser: userId === session.user.id,
          };
        }),
      );
    } catch (error) {
      console.error("load profile household", error);
      setHouseholdError("Impossible de charger le foyer.");
      setHousehold(null);
      setHouseholdMembers([]);
    } finally {
      setLoadingHousehold(false);
    }
  }, [migrateOwnerDataToHousehold, session.user.id]);

  useEffect(() => {
    loadProfile();
    loadHousehold();
  }, [loadHousehold, loadProfile]);

  const savePseudo = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = pseudo.trim();
    if (trimmed.length < 3) {
      setProfileError("Au moins 3 caractères.");
      setProfileMessage("");
      return;
    }
    setSavingPseudo(true);
    setProfileError("");
    setProfileMessage("");
    try {
      const { error } = await supabase.from("profiles").upsert({
        user_id: session.user.id,
        pseudo: trimmed,
        email: session.user.email?.trim().toLowerCase(),
      });
      if (error) throw error;
      setPseudo(trimmed);
      setProfileMessage("Pseudo mis à jour.");
    } catch (error) {
      console.error("save pseudo", error);
      setProfileError("Impossible d'enregistrer le pseudo.");
    } finally {
      setSavingPseudo(false);
    }
  };

  const createHousehold = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = householdName.trim();
    if (!trimmed) {
      setHouseholdError("Renseigne un nom de foyer.");
      return;
    }
    if (household) {
      setHouseholdError("Tu fais déjà partie d'un foyer.");
      return;
    }
    setHouseholdError("");
    setHouseholdMessage("");
    setCreatingHousehold(true);
    try {
      const { data: created, error: createError } = await supabase
        .from("households")
        .insert({ name: trimmed, owner_id: session.user.id })
        .select("id,name,owner_id")
        .single();
      if (createError) throw createError;

      const { error: memberError } = await supabase
        .from("household_members")
        .insert({ household_id: created.id, user_id: session.user.id });
      if (memberError) throw memberError;

      setHouseholdName("");
      setHouseholdMessage("Foyer créé.");
      await loadHousehold();
      setActivePanel("manage-household");
    } catch (error) {
      console.error("create household", error);
      setHouseholdError("Impossible de créer le foyer.");
    } finally {
      setCreatingHousehold(false);
    }
  };

  const joinHousehold = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = joinPseudo.trim();
    if (trimmed.length < 3) {
      setHouseholdError("Renseigne le pseudo de l'administrateur.");
      return;
    }
    if (household) {
      setHouseholdError("Tu appartiens déjà à un foyer.");
      return;
    }
    setHouseholdError("");
    setHouseholdMessage("");
    setJoiningHousehold(true);
    try {
      const { data: ownerProfile, error: ownerError } = await supabase
        .from("profiles")
        .select("user_id")
        .eq("pseudo", trimmed)
        .maybeSingle();
      if (ownerError) throw ownerError;
      if (!ownerProfile) {
        setHouseholdError("Aucun foyer associé à ce pseudo.");
        return;
      }

      const { data: ownerHousehold, error: ownerHouseholdError } = await supabase
        .from("households")
        .select("id")
        .eq("owner_id", ownerProfile.user_id)
        .maybeSingle();
      if (ownerHouseholdError) throw ownerHouseholdError;
      if (!ownerHousehold) {
        setHouseholdError("Cet utilisateur n'a pas de foyer actif.");
        return;
      }

      const { data: alreadyMember, error: alreadyMemberError } = await supabase
        .from("household_members")
        .select("household_id")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (alreadyMemberError) throw alreadyMemberError;
      if (alreadyMember) {
        setHouseholdError("Tu appartiens déjà à un foyer.");
        return;
      }

      const { error: joinError } = await supabase
        .from("household_members")
        .insert({ household_id: ownerHousehold.id, user_id: session.user.id });
      if (joinError) throw joinError;

      setJoinPseudo("");
      setHouseholdMessage("Foyer rejoint.");
      await loadHousehold();
      setActivePanel("manage-household");
    } catch (error) {
      console.error("join household", error);
      setHouseholdError("Impossible de rejoindre le foyer.");
    } finally {
      setJoiningHousehold(false);
    }
  };

  const inviteMember = async (event: FormEvent) => {
    event.preventDefault();
    if (!household || !isOwner) return;
    const normalizedEmail = inviteEmail.trim().toLowerCase();
    const emailError = validateEmail(normalizedEmail);
    if (emailError) {
      setHouseholdError(emailError);
      setHouseholdMessage("");
      return;
    }
    if (normalizedEmail === session.user.email?.trim().toLowerCase()) {
      setHouseholdError("Tu es déjà dans ce foyer.");
      return;
    }
    setHouseholdError("");
    setHouseholdMessage("");
    setInvitingMember(true);
    try {
      let targetUserId: string | null = null;
      const { data: resolvedUserId, error: resolveError } = await supabase.rpc(
        "resolve_household_member_by_email",
        {
          p_household_id: household.id,
          p_email: normalizedEmail,
        },
      );

      if (!resolveError && typeof resolvedUserId === "string") {
        targetUserId = resolvedUserId;
      } else {
        const { data: targetProfile, error: targetError } = await supabase
          .from("profiles")
          .select("user_id")
          .ilike("email", normalizedEmail)
          .maybeSingle();
        if (targetError) throw targetError;
        targetUserId = targetProfile?.user_id ?? null;
      }

      if (!targetUserId) {
        setHouseholdError("Email introuvable. Vérifie l'adresse.");
        return;
      }

      const { data: existingMembership, error: membershipLookupError } =
        await supabase
          .from("household_members")
          .select("household_id")
          .eq("user_id", targetUserId)
          .maybeSingle();
      if (membershipLookupError) throw membershipLookupError;
      if (existingMembership) {
        setHouseholdError("Cet utilisateur appartient déjà à un foyer.");
        return;
      }

      const { error: inviteError } = await supabase
        .from("household_members")
        .insert({ household_id: household.id, user_id: targetUserId });
      if (inviteError) {
        if (inviteError.code === "23505") {
          setHouseholdError("Ce membre est déjà ajouté.");
          return;
        }
        throw inviteError;
      }

      await supabase.from("profiles").upsert(
        {
          user_id: targetUserId,
          email: normalizedEmail,
        },
        { onConflict: "user_id", ignoreDuplicates: true },
      );

      setInviteEmail("");
      setHouseholdMessage("Membre ajouté au foyer.");
      await loadHousehold();
    } catch (error) {
      console.error("invite member", error);
      setHouseholdError("Impossible d'ajouter ce membre.");
    } finally {
      setInvitingMember(false);
    }
  };

  const actions: Array<{
    id: ProfilePanel;
    icon: ReactNode;
    label: string;
    helper: string;
  }> = [
    {
      id: "profile",
      icon: <FiSettings />,
      label: "Mes Informations",
      helper: "Photo, pseudo et préférences",
    },
    {
      id: "create-household",
      icon: <FiHome />,
      label: "Créer un foyer",
      helper: "Pour démarrer un espace partagé",
    },
    {
      id: "join-household",
      icon: <FiLink />,
      label: "Rejoindre un foyer",
      helper: "Avec le pseudo de l'administrateur",
    },
    {
      id: "manage-household",
      icon: <FiUsers />,
      label: "Gérer mes membres",
      helper: "Inviter, consulter ou retirer quelqu'un",
    },
  ];

  return (
    <section className="profile-layout">
      <aside className="profile-menu">
        <div className="profile-menu-hero">
          <div className="profile-avatar">
            {avatarUrl ? <img src={avatarUrl} alt="" /> : badgeLetter}
          </div>
          <div>
            <p className="kicker">Profil</p>
            <h1>{displayName}</h1>
            <p>{session.user.email}</p>
          </div>
        </div>
        <nav className="profile-action-list" aria-label="Actions profil">
          {actions.map((action) => (
            <button
              key={action.id}
              className={`profile-action-row ${activePanel === action.id ? "is-active" : ""}`}
              type="button"
              onClick={() => {
                setActivePanel(action.id);
                setHouseholdError("");
                setHouseholdMessage("");
              }}
            >
              <span className="profile-action-icon">{action.icon}</span>
              <span>
                <strong>{action.label}</strong>
                <em>{action.helper}</em>
              </span>
              <FiChevronRight />
            </button>
          ))}
        </nav>
        <button className="danger-button profile-signout-button" type="button" onClick={() => supabase.auth.signOut()}>
          <FiLogOut /> Se déconnecter
        </button>
      </aside>

      <section className="profile-content">
        {activePanel === "profile" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">Mes Informations</p>
              <h1>Profil</h1>
            </div>
            <form className="form-stack" onSubmit={savePseudo}>
              <label>
                Email
                <input value={session.user.email ?? ""} disabled />
              </label>
              <label>
                Pseudo unique
                <input value={pseudo} onChange={(event) => setPseudo(event.target.value)} placeholder="ex: chef_lucie" />
              </label>
              {profileError ? <p className="form-message">{profileError}</p> : null}
              {profileMessage ? <p className="status-line">{profileMessage}</p> : null}
              <button className="primary-button compact" type="submit" disabled={savingPseudo}>
                {savingPseudo ? "Enregistrement..." : "Sauvegarder"}
              </button>
            </form>
          </article>
        ) : null}

        {activePanel === "create-household" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">Foyer</p>
              <h1>Créer un foyer</h1>
            </div>
            <form className="form-stack" onSubmit={createHousehold}>
              <label>
                Nom du foyer
                <input value={householdName} onChange={(event) => setHouseholdName(event.target.value)} placeholder="Famille Durand" />
              </label>
              {householdError ? <p className="form-message">{householdError}</p> : null}
              {householdMessage ? <p className="status-line">{householdMessage}</p> : null}
              <button className="primary-button compact" type="submit" disabled={creatingHousehold}>
                {creatingHousehold ? "Création..." : "Créer"}
              </button>
            </form>
          </article>
        ) : null}

        {activePanel === "join-household" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">Foyer</p>
              <h1>Rejoindre un foyer</h1>
            </div>
            <form className="form-stack" onSubmit={joinHousehold}>
              <label>
                Pseudo de l'administrateur
                <input value={joinPseudo} onChange={(event) => setJoinPseudo(event.target.value)} placeholder="chef_lucie" />
              </label>
              {householdError ? <p className="form-message">{householdError}</p> : null}
              {householdMessage ? <p className="status-line">{householdMessage}</p> : null}
              <button className="primary-button compact" type="submit" disabled={joiningHousehold}>
                {joiningHousehold ? "Connexion..." : "Rejoindre"}
              </button>
            </form>
          </article>
        ) : null}

        {activePanel === "manage-household" ? (
          <article className="soft-panel profile-panel">
            <div>
              <p className="kicker">Foyer</p>
              <h1>Gérer mes membres</h1>
            </div>
            <HouseholdPanel
              loading={loadingHousehold}
              household={household}
              members={householdMembers}
              isOwner={isOwner}
              inviteEmail={inviteEmail}
              setInviteEmail={setInviteEmail}
              onInvite={inviteMember}
              inviting={invitingMember}
              onOpenCreate={() => setActivePanel("create-household")}
              onOpenJoin={() => setActivePanel("join-household")}
            />
            {householdError ? <p className="form-message">{householdError}</p> : null}
            {householdMessage ? <p className="status-line">{householdMessage}</p> : null}
          </article>
        ) : null}
      </section>
    </section>
  );
}

function HouseholdPanel({
  loading,
  household,
  members,
  isOwner,
  inviteEmail,
  setInviteEmail,
  onInvite,
  inviting,
  onOpenCreate,
  onOpenJoin,
}: {
  loading: boolean;
  household: ProfileHousehold | null;
  members: ProfileHouseholdMember[];
  isOwner: boolean;
  inviteEmail: string;
  setInviteEmail: (value: string) => void;
  onInvite: (event: FormEvent) => void;
  inviting: boolean;
  onOpenCreate: () => void;
  onOpenJoin: () => void;
}) {
  if (loading) return <LoadingCard />;
  if (!household) {
    return (
      <div className="household-empty">
        <h2>Aucun foyer relié</h2>
        <p>Crée ou rejoins un foyer pour partager planning, recettes et courses.</p>
        <div className="household-empty-actions">
          <button className="secondary-button" type="button" onClick={onOpenCreate}>
            Créer un foyer
          </button>
          <button className="secondary-button" type="button" onClick={onOpenJoin}>
            Rejoindre
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="household-panel">
      <div className="household-summary">
        <div>
          <span className="eyebrow">Foyer actif</span>
          <h2>{household.name}</h2>
        </div>
        <div className="chip-row">
          <span>{isOwner ? "Admin" : "Membre"}</span>
          <span>{members.length} membre{members.length > 1 ? "s" : ""}</span>
        </div>
      </div>
      <div className="household-meta-row">
        <div>
          <span className="eyebrow">Planning</span>
          <strong>Synchronisé</strong>
        </div>
        <div>
          <span className="eyebrow">Partage</span>
          <strong>En temps réel</strong>
        </div>
      </div>
      <div className="member-list">
        {members.map((member) => (
          <div className="member-pill" key={member.user_id}>
            <span>{(member.pseudo ?? "?")[0]?.toUpperCase()}</span>
            <strong>{member.isCurrentUser ? "Moi" : member.pseudo ?? "Invité"}</strong>
          </div>
        ))}
      </div>
      {isOwner ? (
        <form className="form-stack" onSubmit={onInvite}>
          <label>
            Ajouter un membre par email
            <input value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="chef@weatly.app" />
          </label>
          <button className="secondary-button" type="submit" disabled={inviting}>
            {inviting ? "Ajout..." : "Inviter"}
          </button>
        </form>
      ) : (
        <p className="muted-line">Demande à l'admin du foyer pour ajouter quelqu'un.</p>
      )}
    </div>
  );
}

async function loadWeek(session: Session, weekStart: Date) {
  const scope = await fetchHouseholdScope(session.user.id);
  const { data, error } = await supabase
    .from("weekly_menus")
    .select("days")
    .eq(scope.filterColumn, scope.filterValue)
    .eq("year", getYear(weekStart))
    .eq("week_number", getISOWeek(weekStart))
    .limit(1)
    .maybeSingle();

  if (error && error.code !== "PGRST116") {
    console.error(error);
    return null;
  }

  return Array.isArray(data?.days) ? normalizeDays(data.days) : null;
}

async function saveWeek(session: Session, weekStart: Date, days: DayPlan[]) {
  const scope: HouseholdScope = await fetchHouseholdScope(session.user.id);
  const month = format(weekStart, "MMMM", { locale: fr });
  const year = getYear(weekStart);
  const week_number = getISOWeek(weekStart);
  const existing = await supabase
    .from("weekly_menus")
    .select("id")
    .eq(scope.filterColumn, scope.filterValue)
    .eq("year", year)
    .eq("week_number", week_number)
    .limit(1)
    .maybeSingle();

  const payload = {
    user_id: session.user.id,
    household_id: scope.householdId,
    year,
    month,
    week_number,
    days: normalizeDays(days),
  };

  if (existing.data?.id) {
    const { error } = await supabase
      .from("weekly_menus")
      .update(payload)
      .eq("id", existing.data.id);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from("weekly_menus").insert(payload);
  if (error) throw error;
}

function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="loading-screen">
      <div className="spinner" />
      <p>{label}</p>
    </main>
  );
}

function LoadingCard() {
  return (
    <article className="soft-panel">
      <div className="spinner small" />
      <p>Chargement...</p>
    </article>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <strong>Weatly</strong>
      <nav aria-label="Liens secondaires">
        <span>Privacy</span>
        <span>Help Center</span>
        <span>Settings</span>
      </nav>
      <span>© 2026 Weatly.</span>
    </footer>
  );
}

export default App;
