export function isSameOrigin(requestOrigin: string | null, configuredOrigin: string | undefined) {
  if (!requestOrigin || !configuredOrigin) return false;

  try {
    return new URL(requestOrigin).origin === new URL(configuredOrigin).origin;
  } catch {
    return false;
  }
}
