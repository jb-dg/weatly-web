export enum SaveFormat {
  JPEG = "jpeg",
}

export async function manipulateAsync(
  uri: string,
  _actions?: unknown[],
  _options?: Record<string, unknown>,
) {
  return { uri };
}
