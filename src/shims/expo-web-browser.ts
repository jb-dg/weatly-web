export async function openAuthSessionAsync(url: string, _redirectUrl?: string) {
  window.location.assign(url);
  return { type: "opened" as "opened" | "success" | "cancel", url };
}
