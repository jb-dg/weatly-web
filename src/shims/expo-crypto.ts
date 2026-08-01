export enum CryptoDigestAlgorithm {
  SHA256 = "SHA-256",
}

export function getRandomBytes(length: number) {
  const bytes = new Uint8Array(length);
  window.crypto.getRandomValues(bytes);
  return bytes;
}

export async function digestStringAsync(
  algorithm: CryptoDigestAlgorithm,
  value: string,
) {
  const buffer = await window.crypto.subtle.digest(
    algorithm,
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
