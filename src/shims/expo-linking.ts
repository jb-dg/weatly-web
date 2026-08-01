export function createURL(path = "/") {
  return new URL(path, window.location.origin).toString();
}

export function parse(url: string) {
  const parsed = new URL(url, window.location.origin);
  return {
    hostname: parsed.hostname,
    path: parsed.pathname,
    queryParams: Object.fromEntries(parsed.searchParams),
  };
}

export async function getInitialURL() {
  return window.location.href;
}

export function addEventListener(
  _type: "url",
  listener: ({ url }: { url: string }) => void,
) {
  const onPopState = () => listener({ url: window.location.href });
  window.addEventListener("popstate", onPopState);
  return {
    remove: () => window.removeEventListener("popstate", onPopState),
  };
}

export async function openURL(url: string) {
  window.open(url, "_blank", "noopener,noreferrer");
}
