import { domainsMatchOrRelated, getRegistrableDomain, isIpAddress, isPunycodeHostname } from "./domains";

const COMMON_SHORTENERS = new Set(["bit.ly", "tinyurl.com", "t.co", "is.gd", "ow.ly", "shorturl.at", "rebrand.ly"]);
const REDIRECT_PARAMETERS = /^(redirect|redir|url|target|dest|destination|continue|next|return|returnto)$/i;

export interface ParsedUrl {
  raw: string;
  normalized: string | null;
  hostname: string | null;
  protocol: string | null;
  path: string | null;
  fragment: string | null;
  isIp: boolean;
  isPunycode: boolean;
}

export function parseUrl(rawUrl: string, baseUrl = "https://mail.google.com"): ParsedUrl {
  // Ignore ASCII tabs/line breaks and surrounding spaces as URL parsing does.
  // Do not trim Unicode whitespace or remove spaces inside a destination.
  const input = rawUrl.replace(/[\t\n\r]/g, "").replace(/^ +| +$/g, "");
  if (/\s/.test(input)) {
    return { raw: rawUrl, normalized: null, hostname: null, protocol: null, path: null, fragment: null, isIp: false, isPunycode: false };
  }
  try {
    const url = new URL(input, baseUrl);
    return {
      raw: rawUrl,
      normalized: url.href,
      hostname: url.hostname || null,
      protocol: url.protocol.replace(":", "") || null,
      path: url.pathname || null,
      fragment: url.hash ? url.hash.slice(1) : null,
      isIp: isIpAddress(url.hostname),
      isPunycode: isPunycodeHostname(url.hostname),
    };
  } catch {
    return { raw: rawUrl, normalized: null, hostname: null, protocol: null, path: null, fragment: null, isIp: false, isPunycode: false };
  }
}

/** Inspect HTTP(S) userinfo locally; never expose the embedded credentials. */
export function hasEmbeddedUrlCredentials(rawUrl: string): boolean {
  const parsed = parseUrl(rawUrl);
  if (!parsed.normalized || !["http", "https"].includes(parsed.protocol ?? "")) return false;
  const url = new URL(parsed.normalized);
  return Boolean(url.username || url.password);
}

export function isCommonShortener(hostname: string | null): boolean {
  const domain = hostname ? getRegistrableDomain(hostname) : null;
  return domain !== null && COMMON_SHORTENERS.has(domain);
}

export function isLoginLikeUrl(url: ParsedUrl): boolean {
  const route = [url.path, url.fragment?.split("?")[0]].filter(Boolean).map((part) => {
    try {
      return decodeURIComponent(part!);
    } catch {
      // Malformed escapes must not interrupt analysis of the remaining URL.
      return part;
    }
  }).join("/");
  return /(?:^|[/-])(?:login|log-in|log_in|signin|sign-in|sign_in|verify|auth|authentication|account|password|credential|reset)(?=$|[./-])/i.test(route);
}

export function hasSuspiciousRedirectParameter(rawUrl: string, baseUrl = "https://mail.google.com"): boolean {
  try {
    const base = new URL(baseUrl);
    const url = new URL(rawUrl, base);
    const fragmentQuery = url.hash.includes("?")
      ? new URLSearchParams(url.hash.slice(url.hash.indexOf("?") + 1))
      : null;
    const params = [url.searchParams, fragmentQuery].filter((item): item is URLSearchParams => item !== null);
    return params.some((searchParams) => [...searchParams.entries()].some(([key, rawValue]) => {
      if (!REDIRECT_PARAMETERS.test(key)) return false;
      const value = rawValue.trim();
      // HTTP(S) URL parsing also accepts backslashes as authority separators.
      // Keep the original value for parsing and evidence; do not decode it again.
      if (!/^(?:https?:)?[\\/]{2}/i.test(value)) return false;
      try {
        const destination = new URL(value, url);
        return /^https?:$/.test(destination.protocol) && destination.origin !== url.origin;
      } catch {
        return false;
      }
    }));
  } catch {
    return false;
  }
}

export function visibleTextSuggestsDifferentDomain(displayText: string, destinationHostname: string | null): boolean {
  if (!destinationHostname) return false;
  const visibleUrlPattern = /^(?:https?:\/\/|www\.)[^\s]+|^(?:[a-z0-9-]+\.)+(?:[a-z]{2,}|xn--[a-z0-9-]{2,})(?:[/:?#]|\s|$)/i;
  const visibleText = displayText.trim();
  if (!visibleUrlPattern.test(visibleText)) return false;
  // A URL followed by a label still identifies the visible destination.
  const visibleUrl = (visibleText.split(/\s/, 1)[0] ?? "").replace(/[),.!?;:]+$/, "");
  const displayUrl = parseUrl(/^https?:\/\//i.test(visibleUrl) ? visibleUrl : `https://${visibleUrl}`);
  if (!displayUrl.hostname) return false;
  return !domainsMatchOrRelated(displayUrl.hostname, destinationHostname);
}

