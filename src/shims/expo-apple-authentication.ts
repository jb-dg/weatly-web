export enum AppleAuthenticationScope {
  FULL_NAME = "FULL_NAME",
  EMAIL = "EMAIL",
}

export async function isAvailableAsync() {
  return false;
}

export async function signInAsync(_options?: Record<string, unknown>): Promise<any> {
  throw new Error("Apple authentication native is not available on web.");
}
