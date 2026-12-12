import { describe, expect, it } from "vitest";
import type { EmailMessage } from "../../models/email";
import { parseUrl } from "../../utils/urls";
import { runLinkRules } from "./link-rules";

function message(rawHref: string): EmailMessage {
  const parsed = parseUrl(rawHref);
  return {
    provider: "gmail", sender: null, recipients: [], subject: "", bodyText: "",
    bodyHtml: null, attachments: [], visibleWarnings: [], extractionWarnings: [],
    extractedAt: new Date(0).toISOString(),
    links: [{ id: "link-1", rawHref, displayText: "Open website",
      normalizedUrl: parsed.normalized, hostname: parsed.hostname,
      protocol: parsed.protocol, isButton: false, sourceElementDescription: "a" }],
  };
}
const credentialFindings = (email: EmailMessage) => runLinkRules(email, { brands: [] })
  .filter((finding) => finding.ruleId === "LINK_EMBEDDED_CREDENTIALS");

describe("embedded web URL credentials", () => {
  it.each([
    "https://trusted.example@other.example/",
    "http://username:secret@other.example/",
    "https://:secret@other.example/",
    "//trusted.example@other.example/",
    "https://trusted%2Eexample@other.example/",
    "https://user@trusted.example@other.example/",
  ])("identifies the actual destination in %s", (url) => {
    const email = message(url);
    const original = structuredClone(email);
    const findings = credentialFindings(email);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ category: "links", severity: "medium",
      scoreContribution: 12, targetElementId: "link-1" });
    expect(findings[0]?.evidence).toEqual({ actualHostname: "other.example" });
    expect(email).toEqual(original);
  });

  it.each([
    "https://other.example/", "https://other.example/@trusted.example",
    "https://other.example/?email=user@trusted.example", "https://other.example/#user@trusted.example",
    "mailto:user@trusted.example", "ftp://user:secret@other.example/",
    "https://@other.example/", "not a URL", "https://user@", "https://user name@other.example/",
  ])("does not flag absent credentials, other schemes or malformed URLs: %s", (url) => {
    expect(credentialFindings(message(url))).toEqual([]);
  });

  it("preserves existing HTTP login detection", () => {
    const findings = runLinkRules(message("http://trusted.example@other.example/login"), { brands: [] });
    expect(findings.map((finding) => finding.ruleId)).toContain("LINK_USES_HTTP_LOGIN");
    expect(findings.map((finding) => finding.ruleId)).toContain("LINK_EMBEDDED_CREDENTIALS");
  });
});

it("retains IP, HTTP login and credential indicators for a space-padded destination", () => {
  const email = message("  http://user:secret@192.0.2.1/login  ");
  const original = structuredClone(email);
  const findings = runLinkRules(email, { brands: [] });
  expect(findings.map((finding) => finding.ruleId)).toEqual(expect.arrayContaining([
    "LINK_EMBEDDED_CREDENTIALS", "LINK_USES_IP_ADDRESS", "LINK_USES_HTTP_LOGIN",
  ]));
  expect(credentialFindings(email)[0]?.evidence).toEqual({ actualHostname: "192.0.2.1" });
  expect(email).toEqual(original);
});
