import { getDomain } from "tldts";

export function normalizeHostname(hostname: string): string | null {
  const normalized = hostname.trim().toLowerCase().replace(/^\.+|\.+$/g, "");
  // A hostname must not contain URL userinfo, a path, query, or fragment.
  if (!normalized || /[\s/@?#\\]/.test(normalized)) return null;
  try {
    const urlHostname = normalized.includes(":") && !normalized.startsWith("[") ? `[${normalized}]` : normalized;
    return new URL(`https://${urlHostname}`).hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  } catch {
    return null;
  }
}

export function isPunycodeHostname(hostname: string): boolean {
  return normalizeHostname(hostname)?.split(".").some((label) => label.startsWith("xn--")) ?? false;
}

export function isIpAddress(hostname: string): boolean {
  const normalized = normalizeHostname(hostname);
  if (!normalized) return false;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(normalized)) {
    return normalized.split(".").every((part) => Number(part) <= 255);
  }
  return normalized.includes(":");
}

export function getRegistrableDomain(hostname: string): string | null {
  const normalized = normalizeHostname(hostname);
  if (!normalized || isIpAddress(normalized)) return normalized;
  // Private suffixes separate independent tenants (for example github.io).
  // The PSL snapshot is bundled locally; no DNS or reputation request is made.
  return getDomain(normalized, { allowPrivateDomains: true }) ?? normalized;
}

export function domainsMatchOrRelated(left: string, right: string): boolean {
  const leftDomain = getRegistrableDomain(left);
  const rightDomain = getRegistrableDomain(right);
  return leftDomain !== null && leftDomain === rightDomain;
}

export function levenshteinDistance(left: string, right: string): number {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    let diagonal = previous[0] ?? 0;
    previous[0] = row;
    for (let column = 1; column <= right.length; column += 1) {
      const above = previous[column] ?? column;
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      previous[column] = Math.min(previous[column - 1]! + 1, above + 1, diagonal + cost);
      diagonal = above;
    }
  }
  return previous[right.length] ?? 0;
}
