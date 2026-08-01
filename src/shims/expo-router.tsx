import React, { useCallback, useEffect } from "react";

import { resolveRoute, useRouterContext } from "./router";

type Href =
  | string
  | {
      pathname: string;
      params?: Record<string, string | number | boolean | undefined>;
    };

export function Redirect({ href }: { href: Href }) {
  const router = useRouter();

  useEffect(() => {
    router.replace(href);
  }, [href, router]);

  return null;
}

export function useRouter() {
  const router = useRouterContext();

  return {
    push: useCallback((href: Href) => router.push(resolveRoute(href)), [router]),
    replace: useCallback(
      (href: Href) => router.replace(resolveRoute(href)),
      [router],
    ),
    back: router.back,
    canGoBack: router.canGoBack,
  };
}

export function usePathname() {
  return useRouterContext().location.path;
}

export function useLocalSearchParams<T extends Record<string, unknown>>() {
  const { location } = useRouterContext();
  const params: Record<string, string> = { ...location.params };

  const recipeMatch = location.path.match(/^\/recipes\/([^/]+)$/);
  if (recipeMatch && recipeMatch[1] !== "create") {
    params.id = decodeURIComponent(recipeMatch[1]);
  }

  const bookMatch = location.path.match(/^\/recipes\/books\/([^/]+)$/);
  if (bookMatch) {
    params.bookId = decodeURIComponent(bookMatch[1]);
  }

  return params as T;
}

export function useFocusEffect(effect: () => void | (() => void)) {
  useEffect(effect, [effect]);
}

const Navigator = ({ children }: Record<string, any> & { children?: React.ReactNode }) => (
  <>{children}</>
);
Navigator.Screen = (_props: Record<string, any>) => null;

export const Stack = Navigator;
export const Tabs = Navigator;
