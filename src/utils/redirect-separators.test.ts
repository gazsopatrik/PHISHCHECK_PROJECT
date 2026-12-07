import { describe, expect, it } from "vitest";
import { hasSuspiciousRedirectParameter, parseUrl } from "./urls";
import { runLinkRules } from "../analysis/rules/link-rules";
import type { EmailMessage } from "../models/email";

const base = "https://trusted.example/route";
const redirectUrl = (value: string, fragment = false, key = "next") =>
  `${base}${fragment ? "#/login" : ""}?${key}=${encodeURIComponent(value)}`;

describe("redirect URL slash variants", () => {
  it.each([
    String.raw`\\other.example/login`,
    String.raw`/\other.example/login`,
    String.raw`\/other.example/login`,
    String.raw`https:\\other.example/login`,
    String.raw`https:/\other.example/login`,
    String.raw`http:\\other.example/login`,
  ])("detects a browser-parsed external destination in %s", (destination) => {
    expect(new URL(destination, base).hostname).toBe("other.example");
    for (const fragment of [false, true]) {
      expect(hasSuspiciousRedirectParameter(redirectUrl(destination, fragment))).toBe(true);
    }
  });

  it.each([
    String.raw`\\trusted.example/inbox`,
    String.raw`https:\\trusted.example/inbox`,
    String.raw`\inbox`,
    String.raw`/folder\item`,
    String.raw`javascript:\\other.example`,
    String.raw`https:\\`,
    "%5C%5Cother.example",
  ])("does not flag same-origin, relative, non-web or invalid destinations: %s", (destination) => {
    for (const fragment of [false, true]) {
      expect(hasSuspiciousRedirectParameter(redirectUrl(destination, fragment))).toBe(false);
    }
  });

  it("keeps parameter-name restrictions", () => {
    expect(hasSuspiciousRedirectParameter(redirectUrl(String.raw`\\other.example`, false, "message"))).toBe(false);
  });

  it("emits the existing redirect finding with unchanged evidence and input", () => {
    const rawHref = redirectUrl(String.raw`https:\\other.example/login`);
    const parsed = parseUrl(rawHref);
    const message: EmailMessage = {
      provider: "gmail", sender: null, recipients: [], subject: "", bodyText: "",
      bodyHtml: null, attachments: [], visibleWarnings: [], extractionWarnings: [],
      extractedAt: new Date(0).toISOString(),
      links: [{ id: "redirect-1", rawHref, displayText: "Open",
        normalizedUrl: parsed.normalized, hostname: parsed.hostname, protocol: parsed.protocol,
        isButton: false, sourceElementDescription: "a" }],
    };
    const before = structuredClone(message);
    const findings = runLinkRules(message, { brands: [] }).filter((f) => f.ruleId === "LINK_SUSPICIOUS_REDIRECT_PARAMETER");
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ severity: "medium", scoreContribution: 8,
      targetElementId: "redirect-1", evidence: { rawHref } });
    expect(message).toEqual(before);
  });
});
