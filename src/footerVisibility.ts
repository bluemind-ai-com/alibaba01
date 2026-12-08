export function shouldShowFooter(path: string, orderingPage = false): boolean {
  const normalized = path.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  return !orderingPage && !/^\/(?:menu|cart|login|signup|register|checkout|payment|kassan|demo\/(?:checkout|order))(?:\/|$)/i.test(normalized);
}
