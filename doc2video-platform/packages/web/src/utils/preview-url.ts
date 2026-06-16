/** Stable key for iframe reload — ignores rotating auth tokens. */
export function previewUrlStableKey(url: string): string {
  try {
    const u = new URL(url, window.location.origin);
    const chapter = u.searchParams.get("chapter") ?? "";
    const step = u.searchParams.get("step") ?? "";
    return `${u.pathname}|${chapter}|${step}`;
  } catch {
    return url;
  }
}
