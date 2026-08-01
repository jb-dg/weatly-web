import React, { createContext, useContext, type ReactNode } from "react";

export type RouteLocation = {
  path: string;
  params: Record<string, string>;
};

type RouterContextValue = {
  location: RouteLocation;
  push: (next: RouteLocation) => void;
  replace: (next: RouteLocation) => void;
  back: () => void;
  canGoBack: () => boolean;
};

const RouterContext = createContext<RouterContextValue | null>(null);

export const normalizePath = (path: string) => {
  const normalized = path.replace(/\/+$/, "") || "/";
  if (normalized === "/(tabs)") return "/";
  if (normalized.startsWith("/(tabs)/")) {
    return normalized.replace("/(tabs)", "");
  }
  return normalized;
};

export const resolveRoute = (
  href:
    | string
    | {
        pathname: string;
        params?: Record<string, string | number | boolean | undefined>;
      },
): RouteLocation => {
  if (typeof href === "string") {
    const url = new URL(href, window.location.origin);
    return {
      path: normalizePath(url.pathname),
      params: Object.fromEntries(url.searchParams),
    };
  }

  const params: Record<string, string> = {};
  Object.entries(href.params ?? {}).forEach(([key, value]) => {
    if (value !== undefined) {
      params[key] = String(value);
    }
  });

  let path = normalizePath(href.pathname);
  Object.entries(params).forEach(([key, value]) => {
    path = path.replace(`[${key}]`, encodeURIComponent(value));
  });

  return { path, params };
};

export const RouterProvider = ({
  value,
  children,
}: {
  value: RouterContextValue;
  children: ReactNode;
}) => <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;

export const useRouterContext = () => {
  const context = useContext(RouterContext);
  if (!context) {
    throw new Error("RouterProvider is missing.");
  }
  return context;
};
