// The hosted version fetches relative to its deployment folder. Only the
// portable file supplies a catalog, keeping the normal menu bundle small.
declare const __DUSTLINE_ASSETS__: Record<string, string>
const catalog = typeof __DUSTLINE_ASSETS__ === 'undefined' ? undefined : __DUSTLINE_ASSETS__
export function assetURL(path: string) {
  return catalog?.[path] ?? import.meta.env.BASE_URL + path
}
